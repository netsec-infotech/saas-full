const express = require('express');
const router = express.Router();
const db = require('../db');
const { requireRoles } = require('../middleware/auth');

const requireSuperOrAdmin = requireRoles('Super Admin', 'super_admin', 'admin', 'Group Admin');

function parseFilters(query) {
  const { startDate, endDate, zone, franchiseId } = query || {};
  const cleanZone = zone && zone !== 'All Zones' && zone !== 'All' && zone !== 'Multiple Zones' ? String(zone).trim() : null;
  const zones = cleanZone ? cleanZone.split(',').map((z) => z.trim()).filter(Boolean) : [];
  return {
    startDate: startDate && /^\d{4}-\d{2}-\d{2}$/.test(String(startDate)) ? String(startDate) : null,
    endDate: endDate && /^\d{4}-\d{2}-\d{2}$/.test(String(endDate)) ? String(endDate) : null,
    zones,
    franchiseId: franchiseId ? String(franchiseId).trim() : null,
  };
}

function addZoneClause(params, column, zones) {
  if (!zones || zones.length === 0) return '';
  params.push(zones.map((z) => z.toLowerCase()));
  return ` AND LOWER(COALESCE(${column}, '')) = ANY($${params.length}::text[])`;
}

function addDateClause(params, column, startDate, endDate) {
  let sql = '';
  if (startDate) {
    params.push(startDate);
    sql += ` AND ${column} >= $${params.length}::date`;
  }
  if (endDate) {
    params.push(endDate);
    sql += ` AND ${column} < ($${params.length}::date + INTERVAL '1 day')`;
  }
  return sql;
}

// 1. GET /api/stats/super-admin/rider-analytics
router.get('/rider-analytics', requireSuperOrAdmin, async (req, res) => {
  try {
    const { startDate, endDate, zones } = parseFilters(req.query);
    const params = [];
    let where = 'WHERE 1=1';
    where += addZoneClause(params, 'zone', zones);
    where += addDateClause(params, 'created_at', startDate, endDate);

    const rowsRes = await db.query(
      `SELECT TO_CHAR(DATE(created_at AT TIME ZONE 'Asia/Kolkata'), 'YYYY-MM-DD') AS day,
              COUNT(DISTINCT CASE WHEN COALESCE(booking_source,'') NOT ILIKE '%retain%' AND COALESCE(ride_id,'') NOT ILIKE '%-RR-%' THEN COALESCE(NULLIF(mobile,''), id::text) END)::int AS new_riders,
              COUNT(DISTINCT CASE WHEN COALESCE(booking_source,'') ILIKE '%retain%' OR COALESCE(ride_id,'') ILIKE '%-RR-%' THEN COALESCE(NULLIF(mobile,''), id::text) END)::int AS retained_riders,
              COUNT(DISTINCT COALESCE(NULLIF(mobile,''), id::text))::int AS total_riders
       FROM renters ${where}
       GROUP BY 1
       ORDER BY 1 ASC
       LIMIT 90`,
      params
    );
    res.json({ status: 'success', data: rowsRes.rows });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 2. GET /api/stats/super-admin/rental-analytics
router.get('/rental-analytics', requireSuperOrAdmin, async (req, res) => {
  try {
    const { startDate, endDate, zones } = parseFilters(req.query);
    const params = [];
    let where = 'WHERE 1=1';
    where += addZoneClause(params, 'zone', zones);
    where += addDateClause(params, 'created_at', startDate, endDate);

    const rowsRes = await db.query(
      `SELECT TO_CHAR(DATE(created_at AT TIME ZONE 'Asia/Kolkata'), 'YYYY-MM-DD') AS day,
              COUNT(*) FILTER (WHERE COALESCE(ride_id,'') NOT ILIKE '%-RR-%' AND LOWER(COALESCE(status,'')) NOT LIKE '%extend%')::int AS new_rides,
              COUNT(*) FILTER (WHERE COALESCE(ride_id,'') ILIKE '%-RR-%' OR LOWER(COALESCE(status,'')) LIKE '%retain%')::int AS retain_rides,
              COUNT(*) FILTER (WHERE LOWER(COALESCE(status,'')) LIKE '%extend%')::int AS extended_rides,
              COUNT(*) FILTER (WHERE LOWER(COALESCE(status,'')) IN ('return','returned','completed'))::int AS returned_rides
       FROM renters ${where}
       GROUP BY 1
       ORDER BY 1 ASC
       LIMIT 90`,
      params
    );
    res.json({ status: 'success', data: rowsRes.rows });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 3. GET /api/stats/super-admin/vehicle-analytics
router.get('/vehicle-analytics', requireSuperOrAdmin, async (req, res) => {
  try {
    const { zones } = parseFilters(req.query);
    const params = [];
    let where = 'WHERE 1=1';
    where += addZoneClause(params, 'zone', zones);

    const r = await db.query(
      `SELECT
         COUNT(*) FILTER (WHERE LOWER(COALESCE(vehicle_status,'')) = 'available')::int AS available,
         COUNT(*) FILTER (WHERE LOWER(COALESCE(vehicle_status,'')) IN ('in ride','on rent','rented'))::int AS on_rent,
         COUNT(*) FILTER (WHERE LOWER(COALESCE(vehicle_status,'')) LIKE '%reserv%')::int AS reserved,
         COUNT(*) FILTER (WHERE LOWER(COALESCE(vehicle_status,'')) LIKE '%maint%')::int AS maintenance,
         COUNT(*) FILTER (WHERE LOWER(COALESCE(vehicle_status,'')) NOT IN ('available','in ride','on rent','rented') AND LOWER(COALESCE(vehicle_status,'')) NOT LIKE '%reserv%' AND LOWER(COALESCE(vehicle_status,'')) NOT LIKE '%maint%')::int AS inactive,
         COUNT(*)::int AS total
       FROM vehicles ${where}`,
      params
    );
    res.json({ status: 'success', data: r.rows[0] || { available: 0, on_rent: 0, reserved: 0, maintenance: 0, inactive: 0, total: 0 } });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 4. GET /api/stats/super-admin/zone-performance
router.get('/zone-performance', requireSuperOrAdmin, async (req, res) => {
  try {
    const { zones } = parseFilters(req.query);
    const params = [];
    let where = 'WHERE 1=1';
    where += addZoneClause(params, 'z.name', zones);

    const rowsRes = await db.query(
      `SELECT z.name AS zone_name,
              (SELECT COUNT(*)::int FROM vehicles v WHERE LOWER(COALESCE(v.zone,'')) = LOWER(z.name)) AS total_vehicles,
              (SELECT COUNT(*)::int FROM renters r WHERE LOWER(COALESCE(r.zone,'')) = LOWER(z.name) AND LOWER(COALESCE(r.status,'')) IN ('active','active ride','in ride','ongoing','retain ride')) AS active_rentals,
              (SELECT COUNT(DISTINCT COALESCE(NULLIF(r.mobile,''), r.id::text))::int FROM renters r WHERE LOWER(COALESCE(r.zone,'')) = LOWER(z.name)) AS total_riders,
              (SELECT COALESCE(SUM(COALESCE(r.rent, r.total, 0)),0)::numeric FROM renters r WHERE LOWER(COALESCE(r.zone,'')) = LOWER(z.name) AND LOWER(COALESCE(r.status,'')) NOT IN ('refunded','cancelled','canceled','draft')) AS verified_collection,
              ROUND((SELECT COALESCE(SUM(COALESCE(v.total_km_covered,0)),0) FROM vehicles v WHERE LOWER(COALESCE(v.zone,'')) = LOWER(z.name)) * 0.12, 2) AS co2_saved_kg
       FROM zones z ${where}
       ORDER BY verified_collection DESC, total_vehicles DESC
       LIMIT 20`,
      params
    );
    res.json({ status: 'success', data: rowsRes.rows });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 5. GET /api/stats/super-admin/franchise-performance
router.get('/franchise-performance', requireSuperOrAdmin, async (req, res) => {
  try {
    const rowsRes = await db.query(
      `SELECT f.id, f.code, f.name, f.zone, f.status, f.subscription_status,
              (SELECT COUNT(*)::int FROM vehicles v WHERE LOWER(COALESCE(v.franchise_name,'')) = LOWER(f.name) OR LOWER(COALESCE(v.zone,'')) = LOWER(COALESCE(f.zone,''))) AS active_vehicles,
              (SELECT COUNT(*)::int FROM renters r WHERE LOWER(COALESCE(r.zone,'')) = LOWER(COALESCE(f.zone,'')) AND LOWER(COALESCE(r.status,'')) IN ('active','active ride','in ride','ongoing','retain ride')) AS active_rentals,
              (SELECT COUNT(DISTINCT COALESCE(NULLIF(r.mobile,''), r.id::text))::int FROM renters r WHERE LOWER(COALESCE(r.zone,'')) = LOWER(COALESCE(f.zone,''))) AS total_riders,
              (SELECT COALESCE(SUM(COALESCE(r.rent, r.total, 0)),0)::numeric FROM renters r WHERE LOWER(COALESCE(r.zone,'')) = LOWER(COALESCE(f.zone,'')) AND LOWER(COALESCE(r.status,'')) NOT IN ('refunded','cancelled','canceled','draft')) AS verified_collection
       FROM franchises f
       ORDER BY verified_collection DESC, active_vehicles DESC
       LIMIT 20`
    );
    res.json({ status: 'success', data: rowsRes.rows });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 6. GET /api/stats/super-admin/payment-analytics (Verified Success Only)
router.get('/payment-analytics', requireSuperOrAdmin, async (req, res) => {
  try {
    const { startDate, endDate } = parseFilters(req.query);
    const p1 = [];
    const d1 = addDateClause(p1, 'created_at', startDate, endDate);
    const [payuRes, qrRes, cashRes] = await Promise.all([
      db.query(`SELECT COALESCE(SUM(amount),0)::numeric AS amt, COUNT(*)::int AS cnt FROM payu_payments WHERE UPPER(status) = 'SUCCESS' ${d1}`, p1).catch(() => ({ rows: [{ amt: 0, cnt: 0 }] })),
      db.query(`SELECT COALESCE(SUM(amount),0)::numeric AS amt, COUNT(*)::int AS cnt FROM icici_payments WHERE UPPER(status) IN ('SUCCESS','CONFIRMED') ${d1}`, p1).catch(() => ({ rows: [{ amt: 0, cnt: 0 }] })),
      db.query(`SELECT COALESCE(SUM(COALESCE(rent, 0)),0)::numeric AS amt, COUNT(*)::int AS cnt FROM renters WHERE LOWER(COALESCE(status,'')) NOT IN ('refunded','cancelled','canceled','draft') AND LOWER(COALESCE(payment_mode,'')) LIKE '%cash%' ${d1}`, p1).catch(() => ({ rows: [{ amt: 0, cnt: 0 }] })),
    ]);

    res.json({
      status: 'success',
      data: {
        payu: { amount: parseFloat(payuRes.rows[0]?.amt || 0), count: payuRes.rows[0]?.cnt || 0 },
        company_qr: { amount: parseFloat(qrRes.rows[0]?.amt || 0), count: qrRes.rows[0]?.cnt || 0 },
        cash: { amount: parseFloat(cashRes.rows[0]?.amt || 0), count: cashRes.rows[0]?.cnt || 0 },
        total_verified: parseFloat(payuRes.rows[0]?.amt || 0) + parseFloat(qrRes.rows[0]?.amt || 0) + parseFloat(cashRes.rows[0]?.amt || 0),
      },
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 7. GET /api/stats/super-admin/battery-analytics
router.get('/battery-analytics', requireSuperOrAdmin, async (req, res) => {
  try {
    const { startDate, endDate } = parseFilters(req.query);
    const params = [];
    let where = 'WHERE 1=1';
    where += addDateClause(params, 'created_at', startDate, endDate);

    const [trendRes, totalRes] = await Promise.all([
      db.query(
        `SELECT TO_CHAR(DATE(created_at AT TIME ZONE 'Asia/Kolkata'), 'YYYY-MM-DD') AS day, COUNT(*)::int AS swaps
         FROM battery_swaps ${where}
         GROUP BY 1 ORDER BY 1 ASC LIMIT 60`,
        params
      ).catch(() => ({ rows: [] })),
      db.query(`SELECT COUNT(*)::int AS total FROM battery_swaps`).catch(() => ({ rows: [{ total: 0 }] })),
    ]);
    res.json({ status: 'success', data: { total: totalRes.rows[0]?.total || 0, trend: trendRes.rows } });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 8. GET /api/stats/super-admin/co2-analytics
router.get('/co2-analytics', requireSuperOrAdmin, async (req, res) => {
  try {
    const { zones } = parseFilters(req.query);
    const params = [];
    let where = 'WHERE 1=1';
    where += addZoneClause(params, 'zone', zones);

    const byZone = await db.query(
      `SELECT COALESCE(NULLIF(zone,''), 'Unassigned') AS zone,
              ROUND(COALESCE(SUM(COALESCE(total_km_covered,0)),0) * 0.12, 2) AS co2_kg
       FROM vehicles ${where}
       GROUP BY 1 ORDER BY 2 DESC LIMIT 15`,
      params
    ).catch(() => ({ rows: [] }));
    const total = byZone.rows.reduce((s, r) => s + parseFloat(r.co2_kg || 0), 0);
    res.json({ status: 'success', data: { total_kg: parseFloat(total.toFixed(2)), by_zone: byZone.rows } });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 9. Recent Riders
router.get('/recent-riders', requireSuperOrAdmin, async (req, res) => {
  try {
    const r = await db.query(
      `SELECT id, rider_id, rider_name, RIGHT(REGEXP_REPLACE(COALESCE(mobile,''),'\\D','','g'), 4) AS mobile_last4,
              zone, status, created_at
       FROM renters ORDER BY created_at DESC LIMIT 10`
    );
    res.json({ status: 'success', data: r.rows });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 10. Recent Rentals
router.get('/recent-rentals', requireSuperOrAdmin, async (req, res) => {
  try {
    const r = await db.query(
      `SELECT id, ride_id, rider_name, vehicle_id, package_name, zone, rental_start_date, return_date, status, created_at
       FROM renters ORDER BY created_at DESC LIMIT 10`
    );
    res.json({ status: 'success', data: r.rows });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 11. Recent Verified Transactions
router.get('/recent-transactions', requireSuperOrAdmin, async (req, res) => {
  try {
    const r = await db.query(
      `SELECT tx_id, rider_name, reservation_id, 'PayU' AS method, amount, status, created_at
       FROM payu_payments WHERE UPPER(status) IN ('SUCCESS','REFUNDED')
       ORDER BY created_at DESC LIMIT 10`
    );
    res.json({ status: 'success', data: r.rows });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 12. Recent Franchises
router.get('/recent-franchises', requireSuperOrAdmin, async (req, res) => {
  try {
    const r = await db.query(
      `SELECT id, code, name, owner_name, zone, assigned_vehicles, subscription_plan_name, status, created_at
       FROM franchises ORDER BY created_at DESC LIMIT 10`
    );
    res.json({ status: 'success', data: r.rows });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 13. Operational Alerts
router.get('/operational-alerts', requireSuperOrAdmin, async (req, res) => {
  try {
    const [overdueRes, maintRes, pendingFrRes, failedPayRes, expiringSubRes] = await Promise.all([
      db.query(`SELECT COUNT(*)::int AS c FROM renters WHERE return_date < NOW() AND LOWER(COALESCE(status,'')) IN ('active','active ride','in ride','ongoing')`).catch(() => ({ rows: [{ c: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS c FROM vehicles WHERE LOWER(COALESCE(vehicle_status,'')) LIKE '%maint%'`).catch(() => ({ rows: [{ c: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS c FROM franchise_onboarding WHERE status IN ('Submitted','Under Review')`).catch(() => ({ rows: [{ c: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS c FROM payu_payments WHERE UPPER(status) IN ('FAILED','DROPPED') AND created_at >= NOW() - INTERVAL '7 days'`).catch(() => ({ rows: [{ c: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS c FROM franchise_subscriptions WHERE status = 'Active' AND expiry_date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '15 days'`).catch(() => ({ rows: [{ c: 0 }] })),
    ]);

    const alerts = [
      { id: 'overdue', title: 'Overdue Rentals', count: overdueRes.rows[0]?.c || 0, severity: 'high', href: '/rentals' },
      { id: 'maint', title: 'Vehicles Under Maintenance', count: maintRes.rows[0]?.c || 0, severity: 'medium', href: '/maintenance/all' },
      { id: 'pending_fr', title: 'Pending Franchise Approvals', count: pendingFrRes.rows[0]?.c || 0, severity: 'medium', href: '/super-admin/franchise-onboarding' },
      { id: 'failed_pay', title: 'Failed Payments (7 Days)', count: failedPayRes.rows[0]?.c || 0, severity: 'high', href: '/payment/history' },
      { id: 'exp_sub', title: 'Expiring Subscriptions (15 Days)', count: expiringSubRes.rows[0]?.c || 0, severity: 'medium', href: '/franchise' },
    ];
    res.json({ status: 'success', data: alerts });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

module.exports = router;
