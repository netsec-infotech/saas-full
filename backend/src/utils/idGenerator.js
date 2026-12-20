const db = require('../db');

let schemaReady = false;

async function ensureIdSchema() {
  if (schemaReady) return;
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS ride_id_sequences (
        seq_key VARCHAR(64) PRIMARY KEY,
        last_seq INTEGER NOT NULL DEFAULT 0
      )
    `);
    await db.query(`ALTER TABLE renters ADD COLUMN IF NOT EXISTS rider_id VARCHAR(64)`);
    await db.query(`ALTER TABLE renters ADD COLUMN IF NOT EXISTS ride_id VARCHAR(64)`);
    await db.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_renters_ride_id_unique ON renters (ride_id) WHERE ride_id IS NOT NULL`);
    schemaReady = true;
  } catch (err) {
    console.warn('ID schema init warning:', err.message);
  }
}

function formatDateYMD(dateInput) {
  const d = dateInput ? new Date(dateInput) : new Date();
  const safe = isNaN(d.getTime()) ? new Date() : d;
  const yyyy = safe.getFullYear();
  const mm = String(safe.getMonth() + 1).padStart(2, '0');
  const dd = String(safe.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Atomically generates the next sequential Ride ID:
 * EVR-YYYY-MM-DD-NR-001 (New Ride), RR (Retain), ER (Extend), RT (Return), EX (Exchange)
 */
async function generateNextRideId(rideType = 'NR', dateInput = null) {
  await ensureIdSchema();
  const allowedTypes = ['NR', 'RR', 'ER', 'RT', 'EX'];
  const rawType = String(rideType || 'NR').toUpperCase();
  const typeCode = allowedTypes.includes(rawType) ? rawType : 'NR';
  const ymd = formatDateYMD(dateInput);
  const seqKey = `EVR-${ymd}-${typeCode}`;

  // Seed sequence table from existing DB records if this key doesn't exist yet
  const existingMaxRes = await db.query(
    `SELECT COALESCE(MAX(seq_num), 0) AS max_seq FROM (
       SELECT NULLIF(regexp_replace(ride_id, '^.*-', ''), '')::int AS seq_num
       FROM renters WHERE ride_id LIKE $1 AND ride_id ~ '^EVR-\\d{4}-\\d{2}-\\d{2}-(NR|RR|ER|RT|EX)-\\d+$'
       UNION ALL
       SELECT NULLIF(regexp_replace(reservation_id, '^.*-', ''), '')::int AS seq_num
       FROM reservations WHERE reservation_id LIKE $1 AND reservation_id ~ '^EVR-\\d{4}-\\d{2}-\\d{2}-(NR|RR|ER|RT|EX)-\\d+$'
     ) t`,
    [`${seqKey}-%`]
  ).catch(() => ({ rows: [{ max_seq: 0 }] }));

  const seedVal = Number(existingMaxRes.rows[0]?.max_seq || 0);
  await db.query(
    `INSERT INTO ride_id_sequences (seq_key, last_seq) VALUES ($1, $2) ON CONFLICT (seq_key) DO NOTHING`,
    [seqKey, seedVal]
  );

  const res = await db.query(
    `UPDATE ride_id_sequences SET last_seq = last_seq + 1 WHERE seq_key = $1 RETURNING last_seq`,
    [seqKey]
  );

  const seq = Number(res.rows[0]?.last_seq || 1);
  return `${seqKey}-${String(seq).padStart(3, '0')}`;
}

/**
 * Resolves existing static Rider ID for a mobile number, or atomically generates a new unique Rider ID.
 */
async function resolveOrCreateRiderId(mobile, dateInput = null) {
  await ensureIdSchema();
  const cleanDigits = String(mobile || '').replace(/\D/g, '').slice(-10);
  if (cleanDigits.length === 10) {
    const existing = await db.query(
      `SELECT rider_id FROM renters
       WHERE regexp_replace(COALESCE(mobile, ''), '\\D', '', 'g') LIKE $1
         AND rider_id IS NOT NULL AND rider_id != ''
       ORDER BY created_at ASC LIMIT 1`,
      [`%${cleanDigits}`]
    ).catch(() => ({ rows: [] }));
    if (existing.rows[0]?.rider_id) {
      return existing.rows[0].rider_id;
    }
  }

  const ymd = formatDateYMD(dateInput);
  const seqKey = `RIDER-${ymd}`;
  const res = await db.query(
    `INSERT INTO ride_id_sequences (seq_key, last_seq) VALUES ($1, 1)
     ON CONFLICT (seq_key) DO UPDATE SET last_seq = ride_id_sequences.last_seq + 1
     RETURNING last_seq`,
    [seqKey]
  );
  const seq = Number(res.rows[0]?.last_seq || 1);
  return `EVR-${ymd}-${String(seq).padStart(3, '0')}`;
}

/**
 * Idempotently migrates existing renters & reservations that don't yet have standardized sequential IDs.
 */
async function migrateLegacyIds() {
  await ensureIdSchema();
  try {
    const rowsRes = await db.query(
      `SELECT id, mobile, booking_source, created_at, rental_start_date, rider_id, ride_id
       FROM renters
       WHERE ride_id IS NULL OR ride_id !~ '^EVR-\\d{4}-\\d{2}-\\d{2}-(NR|RR)-\\d+$'
       ORDER BY created_at ASC NULLS LAST, id ASC`
    );

    const seenMobiles = new Map();
    for (const r of rowsRes.rows) {
      const dt = r.rental_start_date || r.created_at || new Date();
      const isRetain = String(r.booking_source || '').toLowerCase().includes('retain');
      const typeCode = isRetain ? 'RR' : 'NR';
      const newRideId = await generateNextRideId(typeCode, dt);

      const cleanDigits = String(r.mobile || '').replace(/\D/g, '').slice(-10);
      let newRiderId = r.rider_id;
      if (!newRiderId || !String(newRiderId).startsWith('EVR-')) {
        if (cleanDigits.length === 10 && seenMobiles.has(cleanDigits)) {
          newRiderId = seenMobiles.get(cleanDigits);
        } else {
          newRiderId = await resolveOrCreateRiderId(r.mobile, dt);
        }
      }
      if (cleanDigits.length === 10 && !seenMobiles.has(cleanDigits)) {
        seenMobiles.set(cleanDigits, newRiderId);
      }

      await db.query(
        `UPDATE renters SET ride_id = $1, rider_id = COALESCE(NULLIF(rider_id, ''), $2) WHERE id = $3`,
        [newRideId, newRiderId, r.id]
      ).catch(() => {});
    }
  } catch (err) {
    console.warn('Legacy ID migration warning:', err.message);
  }
}

module.exports = {
  ensureIdSchema,
  generateNextRideId,
  resolveOrCreateRiderId,
  migrateLegacyIds,
};
