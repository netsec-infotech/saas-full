const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const db = require('../db');
const { authenticate, requireRoles, enforceTenantScope } = require('../middleware/auth');

const clean = (val) => (val !== undefined && val !== null ? String(val).trim() : '');
const requireAdmin = requireRoles('Super Admin', 'super_admin', 'admin', 'Group Admin');

function isGlobalAdmin(req) {
  const role = String(req.userRole || req.user?.role || req.user?.evegahRole || '').toLowerCase();
  return role.includes('super') || role === 'admin' || role === 'group admin';
}

async function resolveFranchise(idOrCode) {
  const res = await db.query(
    'SELECT * FROM franchises WHERE id::text = $1 OR LOWER(code) = LOWER($1) LIMIT 1',
    [String(idOrCode)]
  );
  return res.rows[0] || null;
}

async function assertFranchiseAccess(req, res, idOrCode) {
  const franchise = await resolveFranchise(idOrCode);
  if (!franchise) {
    res.status(404).json({ status: 'error', message: 'Franchise not found' });
    return null;
  }
  if (!isGlobalAdmin(req) && req.franchiseId && String(req.franchiseId) !== String(franchise.id)) {
    res.status(403).json({
      status: 'error',
      code: 'TENANT_MISMATCH',
      message: 'Forbidden: Cross-franchise access denied.',
    });
    return null;
  }
  return franchise;
}

async function getFranchiseZoneNames(franchise) {
  const zRes = await db.query(
    `SELECT zone_name FROM franchise_zone_assignments WHERE franchise_id = $1 AND status = 'Active'`,
    [franchise.id]
  ).catch(() => ({ rows: [] }));
  const names = zRes.rows.map((r) => r.zone_name).filter(Boolean);
  if (franchise.zone && !names.some((n) => n.toLowerCase() === franchise.zone.toLowerCase())) {
    names.push(franchise.zone);
  }
  return names;
}

async function logFranchiseAudit(req, action, entityId, details) {
  await db.query(
    `INSERT INTO audit_logs (action, module, entity_id, details, user_name, created_at)
     VALUES ($1, 'Franchise', $2, $3::jsonb, $4, NOW())`,
    [action, String(entityId), JSON.stringify(details || {}), req.user?.name || req.userId || 'System']
  ).catch(() => {});
}

// ============================================================================
// 1. STATIC SUB-ROUTES (MUST BE BEFORE /:id)
// ============================================================================

// GET /api/franchises/stats - Real PostgreSQL Franchise Dashboard KPIs & Charts
router.get('/stats', authenticate, async (req, res) => {
  try {
    const { status, zone, plan, startDate, endDate } = req.query;
    const params = [];
    let where = 'WHERE 1=1';

    if (!isGlobalAdmin(req) && req.franchiseId) {
      params.push(req.franchiseId);
      where += ` AND id::text = $${params.length}`;
    }
    if (status && status !== 'All') {
      params.push(status);
      where += ` AND LOWER(status) = LOWER($${params.length})`;
    }
    if (zone && zone !== 'All' && zone !== 'All Zones') {
      params.push(`%${zone}%`);
      where += ` AND zone ILIKE $${params.length}`;
    }
    if (plan && plan !== 'All') {
      params.push(plan);
      where += ` AND LOWER(COALESCE(subscription_plan_name, '')) = LOWER($${params.length})`;
    }
    if (startDate) {
      params.push(startDate);
      where += ` AND created_at >= $${params.length}::date`;
    }
    if (endDate) {
      params.push(endDate);
      where += ` AND created_at < ($${params.length}::date + INTERVAL '1 day')`;
    }

    const frRes = await db.query(`SELECT * FROM franchises ${where} ORDER BY created_at DESC`, params);
    const franchises = frRes.rows;

    const [
      ownersRes,
      zonesRes,
      vehRes,
      rentalsRes,
      ridersRes,
      subRevRes,
      invRes,
      expiringRes,
      trendRes,
    ] = await Promise.all([
      db.query(`SELECT COUNT(DISTINCT COALESCE(owner_user_id::text, email, mobile))::int AS c FROM franchises ${where}`, params).catch(() => ({ rows: [{ c: 0 }] })),
      db.query(`SELECT COUNT(DISTINCT zone_name)::int AS c FROM franchise_zone_assignments WHERE status = 'Active'`).catch(() => ({ rows: [{ c: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS c FROM vehicles WHERE COALESCE(franchise_name, '') <> ''`).catch(() => ({ rows: [{ c: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS c FROM reservations WHERE status IN ('Active', 'Ongoing', 'Picked Up')`).catch(() => ({ rows: [{ c: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS c FROM renters`).catch(() => ({ rows: [{ c: 0 }] })),
      db.query(`SELECT COALESCE(SUM(price), 0)::numeric AS rev FROM franchise_subscriptions WHERE status = 'Active'`).catch(() => ({ rows: [{ rev: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS c FROM franchise_invoices WHERE status IN ('Issued', 'Pending', 'Overdue')`).catch(() => ({ rows: [{ c: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS c FROM franchise_subscriptions WHERE status = 'Active' AND expiry_date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '15 days'`).catch(() => ({ rows: [{ c: 0 }] })),
      db.query(`SELECT TO_CHAR(DATE_TRUNC('month', created_at), 'Mon YYYY') AS month, COUNT(*)::int AS count FROM franchises GROUP BY 1, DATE_TRUNC('month', created_at) ORDER BY DATE_TRUNC('month', created_at) ASC LIMIT 6`).catch(() => ({ rows: [] })),
    ]);

    const zoneDistribution = {};
    const vehicleDistribution = {};
    franchises.forEach((f) => {
      const z = f.zone || 'Unassigned';
      zoneDistribution[z] = (zoneDistribution[z] || 0) + 1;
      vehicleDistribution[f.name] = parseInt(f.assigned_vehicles || 0);
    });

    res.json({
      status: 'success',
      data: {
        kpis: {
          totalFranchises: franchises.length,
          activeFranchises: franchises.filter((f) => String(f.status || '').toLowerCase() === 'active').length,
          pendingApprovals: franchises.filter((f) => ['pending', 'submitted', 'under review'].includes(String(f.approval_status || f.status || '').toLowerCase())).length,
          suspendedFranchises: franchises.filter((f) => String(f.status || '').toLowerCase() === 'suspended').length,
          totalOwners: ownersRes.rows[0]?.c || 0,
          totalAssignedZones: Math.max(zonesRes.rows[0]?.c || 0, new Set(franchises.map((f) => f.zone).filter(Boolean)).size),
          totalAllocatedVehicles: Math.max(vehRes.rows[0]?.c || 0, franchises.reduce((s, f) => s + parseInt(f.assigned_vehicles || 0), 0)),
          activeFranchiseRentals: rentalsRes.rows[0]?.c || 0,
          totalFranchiseRiders: ridersRes.rows[0]?.c || 0,
          monthlySubscriptionRevenue: parseFloat(subRevRes.rows[0]?.rev || 0),
          pendingInvoices: invRes.rows[0]?.c || 0,
          expiringSubscriptions: expiringRes.rows[0]?.c || 0,
        },
        charts: {
          onboardingTrend: trendRes.rows,
          activeVsInactive: {
            active: franchises.filter((f) => String(f.status || '').toLowerCase() === 'active').length,
            inactive: franchises.filter((f) => String(f.status || '').toLowerCase() !== 'active').length,
          },
          zoneDistribution: Object.entries(zoneDistribution).map(([zoneName, count]) => ({ zone: zoneName, count })),
          vehicleDistribution: Object.entries(vehicleDistribution).map(([name, vehicles]) => ({ name, vehicles })),
        },
      },
    });
  } catch (err) {
    console.error('Franchise stats error:', err);
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// GET /api/franchises/plans - List configurable subscription plans
router.get('/plans', authenticate, async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM franchise_subscription_plans WHERE is_active = TRUE ORDER BY monthly_price ASC');
    res.json({ status: 'success', data: result.rows });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/franchises/plans - Create or update subscription plan (Super Admin)
router.post('/plans', authenticate, requireAdmin, async (req, res) => {
  try {
    const { code, name, monthly_price, annual_price, vehicle_limit, user_limit, zone_limit, trial_days, features } = req.body;
    if (!code || !name) return res.status(400).json({ status: 'error', message: 'Plan code and name are required' });
    const resPlan = await db.query(
      `INSERT INTO franchise_subscription_plans (code, name, monthly_price, annual_price, vehicle_limit, user_limit, zone_limit, trial_days, features)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb)
       ON CONFLICT (code) DO UPDATE SET
         name = EXCLUDED.name, monthly_price = EXCLUDED.monthly_price, annual_price = EXCLUDED.annual_price,
         vehicle_limit = EXCLUDED.vehicle_limit, user_limit = EXCLUDED.user_limit, zone_limit = EXCLUDED.zone_limit,
         trial_days = EXCLUDED.trial_days, features = EXCLUDED.features
       RETURNING *`,
      [
        clean(code).toUpperCase(), clean(name), parseFloat(monthly_price || 0), parseFloat(annual_price || 0),
        parseInt(vehicle_limit || 50), parseInt(user_limit || 10), parseInt(zone_limit || 3),
        parseInt(trial_days || 0), JSON.stringify(Array.isArray(features) ? features : []),
      ]
    );
    res.status(201).json({ status: 'success', data: resPlan.rows[0] });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// Existing Expense Routes (preserved backward-compatible)
router.get('/expenses/all', authenticate, enforceTenantScope('franchise_id'), async (req, res) => {
  try {
    let { franchise_id, category, search, start_date, end_date } = req.query;
    if (req.scopedFranchiseId) franchise_id = req.scopedFranchiseId;
    let query = 'SELECT * FROM franchise_expenses WHERE 1=1';
    const params = [];

    if (franchise_id) {
      params.push(franchise_id);
      query += ` AND franchise_id::text = $${params.length}`;
    }
    if (category && category !== 'All' && category !== 'All Categories') {
      params.push(category);
      query += ` AND category = $${params.length}`;
    }
    if (start_date) {
      params.push(start_date);
      query += ` AND expense_date >= $${params.length}`;
    }
    if (end_date) {
      params.push(end_date);
      query += ` AND expense_date <= $${params.length}`;
    }
    if (search) {
      params.push(`%${search}%`);
      query += ` AND (title ILIKE $${params.length} OR franchise_name ILIKE $${params.length} OR invoice_number ILIKE $${params.length})`;
    }

    query += ' ORDER BY expense_date DESC, created_at DESC';
    const result = await db.query(query, params);
    let totalExpense = 0;
    const categoryTotals = {};
    result.rows.forEach((r) => {
      const amt = parseFloat(r.amount || 0);
      totalExpense += amt;
      categoryTotals[r.category] = (categoryTotals[r.category] || 0) + amt;
    });

    res.json({ status: 'success', data: result.rows, summary: { totalExpense, count: result.rows.length, categoryTotals } });
  } catch (err) {
    res.status(500).json({ status: 'error', message: 'Failed to retrieve expenses: ' + err.message });
  }
});

router.post('/expenses', authenticate, enforceTenantScope('franchise_id'), async (req, res) => {
  try {
    let { franchise_id, franchise_name, category, title, description, vendor, amount, expense_date, payment_mode, invoice_number, attachment_url, notes, created_by } = req.body;
    if (req.scopedFranchiseId) franchise_id = req.scopedFranchiseId;
    const numAmount = parseFloat(amount);
    if (!category || !title || isNaN(numAmount) || numAmount <= 0) {
      return res.status(400).json({ status: 'error', message: 'Category, title, and a valid positive amount are required.' });
    }

    let resolvedFranchiseId = franchise_id || null;
    let resolvedFranchiseName = franchise_name || 'Gotri Central Hub';
    if (franchise_id) {
      const frRes = await db.query('SELECT id, name FROM franchises WHERE id::text = $1 LIMIT 1', [franchise_id]);
      if (frRes.rows[0]) {
        resolvedFranchiseId = frRes.rows[0].id;
        resolvedFranchiseName = frRes.rows[0].name;
      }
    } else {
      const frFallback = await db.query('SELECT id, name FROM franchises LIMIT 1');
      if (frFallback.rows[0]) {
        resolvedFranchiseId = frFallback.rows[0].id;
        resolvedFranchiseName = frFallback.rows[0].name;
      }
    }

    const insertRes = await db.query(
      `INSERT INTO franchise_expenses (
        franchise_id, franchise_name, category, title, description, vendor, amount,
        expense_date, payment_mode, invoice_number, attachment_url, notes, approval_status, created_by, submitted_by_user_id
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'Pending',$13,$14)
      RETURNING *`,
      [
        resolvedFranchiseId, resolvedFranchiseName, clean(category), clean(title),
        clean(description || ''), clean(vendor || ''), numAmount,
        expense_date || new Date().toISOString().split('T')[0], clean(payment_mode || 'UPI'),
        clean(invoice_number || `INV-${Date.now().toString().slice(-6)}`),
        clean(attachment_url || ''), clean(notes || ''),
        clean(created_by || req.user?.name || 'Admin'), req.userId && req.userId.length === 36 ? req.userId : null,
      ]
    );
    res.status(201).json({ status: 'success', message: 'Expense recorded successfully', data: insertRes.rows[0] });
  } catch (err) {
    res.status(500).json({ status: 'error', message: 'Failed to record expense: ' + err.message });
  }
});

router.delete('/expenses/:id', authenticate, requireRoles('admin', 'superadmin', 'franchise', 'franchisemanager'), async (req, res) => {
  try {
    const { id } = req.params;
    let query = 'DELETE FROM franchise_expenses WHERE id::text = $1';
    const params = [id];
    if (!isGlobalAdmin(req) && req.franchiseId) {
      query += ' AND franchise_id::text = $2';
      params.push(req.franchiseId);
    }
    query += ' RETURNING id';
    const deleteRes = await db.query(query, params);
    if (deleteRes.rows.length === 0) return res.status(404).json({ status: 'error', message: 'Expense record not found or access denied' });
    res.json({ status: 'success', message: 'Expense deleted successfully' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: 'Failed to delete expense' });
  }
});

// ============================================================================
// 2. FRANCHISE LIST & CREATE
// ============================================================================

router.get('/', authenticate, async (req, res) => {
  try {
    const { zone, search, status, plan, startDate, endDate, sortBy = 'created_at', sortOrder = 'DESC', page = 1, limit = 50 } = req.query;
    let query = `
      SELECT f.*,
        (SELECT COUNT(*)::int FROM franchise_zone_assignments fza WHERE fza.franchise_id = f.id AND fza.status = 'Active') AS active_zones_count,
        (SELECT COUNT(*)::int FROM vehicles v WHERE LOWER(COALESCE(v.franchise_name, '')) = LOWER(f.name) OR LOWER(COALESCE(v.zone, '')) = LOWER(COALESCE(f.zone, ''))) AS live_vehicles_count
      FROM franchises f WHERE 1=1`;
    const params = [];

    if (!isGlobalAdmin(req) && req.franchiseId) {
      params.push(req.franchiseId);
      query += ` AND f.id::text = $${params.length}`;
    }
    if (zone && zone !== 'All' && zone !== 'All Zones' && zone !== 'Multiple Zones') {
      params.push(`%${zone}%`);
      query += ` AND f.zone ILIKE $${params.length}`;
    }
    if (status && status !== 'All') {
      params.push(status);
      query += ` AND LOWER(f.status) = LOWER($${params.length})`;
    }
    if (plan && plan !== 'All') {
      params.push(plan);
      query += ` AND LOWER(COALESCE(f.subscription_plan_name, '')) = LOWER($${params.length})`;
    }
    if (startDate) {
      params.push(startDate);
      query += ` AND f.created_at >= $${params.length}::date`;
    }
    if (endDate) {
      params.push(endDate);
      query += ` AND f.created_at < ($${params.length}::date + INTERVAL '1 day')`;
    }
    if (search && clean(search)) {
      params.push(`%${clean(search)}%`);
      query += ` AND (f.name ILIKE $${params.length} OR f.code ILIKE $${params.length} OR f.owner_name ILIKE $${params.length} OR f.mobile ILIKE $${params.length} OR COALESCE(f.city,'') ILIKE $${params.length})`;
    }

    const allowedSorts = { created_at: 'f.created_at', name: 'f.name', status: 'f.status', city: 'f.city', assigned_vehicles: 'f.assigned_vehicles' };
    const col = allowedSorts[sortBy] || 'f.created_at';
    const dir = String(sortOrder).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const lim = Math.min(Math.max(parseInt(limit) || 50, 1), 200);
    const pg = Math.max(parseInt(page) || 1, 1);
    const offset = (pg - 1) * lim;

    const countRes = await db.query(`SELECT COUNT(*)::int AS total FROM (${query}) sub`, params);
    query += ` ORDER BY ${col} ${dir} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    const result = await db.query(query, [...params, lim, offset]);

    res.json({
      status: 'success',
      data: result.rows,
      count: result.rows.length,
      total: countRes.rows[0]?.total || result.rows.length,
      page: pg,
      limit: lim,
    });
  } catch (err) {
    console.error('Fetch franchises error:', err);
    res.status(500).json({ status: 'error', message: 'Failed to retrieve franchises: ' + err.message });
  }
});

router.post('/', authenticate, requireAdmin, async (req, res) => {
  try {
    const b = req.body || {};
    if (!clean(b.name) || !clean(b.owner_name) || !clean(b.mobile) || !clean(b.hub_address)) {
      return res.status(400).json({ status: 'error', message: 'Name, owner name, mobile number, and hub address are required.' });
    }

    // Duplicate prevention
    const dup = await db.query(
      `SELECT id FROM franchises WHERE LOWER(name) = LOWER($1) OR mobile = $2 LIMIT 1`,
      [clean(b.name), clean(b.mobile)]
    );
    if (dup.rows.length > 0) {
      return res.status(409).json({ status: 'error', message: 'Franchise with this name or mobile number already exists.' });
    }

    const code = b.code || `FR-${clean(b.city || 'HUB').slice(0, 4).toUpperCase()}-${Date.now().toString().slice(-4)}`;
    const insertRes = await db.query(
      `INSERT INTO franchises (
        code, name, legal_name, business_type, registration_number, gst_number, pan_number,
        owner_name, email, mobile, hub_address, city, state, zone,
        revenue_share, assigned_vehicles, assigned_batteries, operating_hours, status, approval_status
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
      RETURNING *`,
      [
        code, clean(b.name), clean(b.legal_name) || null, clean(b.business_type || 'LLP / Pvt Ltd'),
        clean(b.registration_number) || null, clean(b.gst_number).toUpperCase() || null, clean(b.pan_number).toUpperCase() || null,
        clean(b.owner_name), clean(b.email) || null, clean(b.mobile), clean(b.hub_address),
        clean(b.city || 'Vadodara'), clean(b.state || 'Gujarat'), clean(b.zone || 'Gotri Zone'),
        parseFloat(b.revenue_share || 80.0), parseInt(b.assigned_vehicles || 0), parseInt(b.assigned_batteries || 0),
        clean(b.operating_hours || '08:00 AM - 10:00 PM'), clean(b.status || 'Active'), clean(b.approval_status || 'Approved'),
      ]
    );
    await logFranchiseAudit(req, 'franchise_created', insertRes.rows[0].id, { name: b.name, code });
    res.status(201).json({ status: 'success', message: 'Franchise created successfully', data: insertRes.rows[0] });
  } catch (err) {
    res.status(500).json({ status: 'error', message: 'Failed to create franchise: ' + err.message });
  }
});

// ============================================================================
// 3. SINGLE FRANCHISE DETAIL, UPDATE & LIFECYCLE
// ============================================================================

router.get('/:id', authenticate, async (req, res) => {
  try {
    const franchise = await assertFranchiseAccess(req, res, req.params.id);
    if (!franchise) return;

    const zones = await getFranchiseZoneNames(franchise);
    const [vehRes, batRes, usrRes, subRes] = await Promise.all([
      db.query('SELECT COUNT(*)::int AS count FROM vehicles WHERE zone = ANY($1) OR LOWER(COALESCE(franchise_name,\'\')) = LOWER($2)', [zones.length ? zones : ['__none__'], franchise.name]).catch(() => ({ rows: [{ count: 0 }] })),
      db.query('SELECT COUNT(*)::int AS count FROM batteries WHERE zone = ANY($1)', [zones.length ? zones : ['__none__']]).catch(() => ({ rows: [{ count: 0 }] })),
      db.query('SELECT COUNT(*)::int AS count FROM users WHERE franchise_id = $1', [franchise.id]).catch(() => ({ rows: [{ count: 0 }] })),
      db.query('SELECT * FROM franchise_subscriptions WHERE franchise_id = $1 ORDER BY created_at DESC LIMIT 1', [franchise.id]).catch(() => ({ rows: [] })),
    ]);

    franchise.live_vehicles = vehRes.rows[0]?.count || 0;
    franchise.live_batteries = batRes.rows[0]?.count || 0;
    franchise.users_count = usrRes.rows[0]?.count || 0;
    franchise.assigned_zones = zones;
    franchise.active_subscription = subRes.rows[0] || null;

    res.json({ status: 'success', data: franchise });
  } catch (err) {
    res.status(500).json({ status: 'error', message: 'Failed to retrieve franchise details' });
  }
});

router.patch('/:id', authenticate, async (req, res) => {
  try {
    const franchise = await assertFranchiseAccess(req, res, req.params.id);
    if (!franchise) return;
    const b = req.body || {};
    const upd = await db.query(
      `UPDATE franchises SET
        name = COALESCE(NULLIF($1,''), name),
        legal_name = COALESCE($2, legal_name),
        owner_name = COALESCE(NULLIF($3,''), owner_name),
        email = COALESCE($4, email),
        mobile = COALESCE(NULLIF($5,''), mobile),
        hub_address = COALESCE(NULLIF($6,''), hub_address),
        city = COALESCE(NULLIF($7,''), city),
        state = COALESCE(NULLIF($8,''), state),
        operating_hours = COALESCE($9, operating_hours),
        revenue_share = COALESCE($10, revenue_share),
        gst_number = COALESCE($11, gst_number),
        pan_number = COALESCE($12, pan_number),
        updated_at = NOW()
      WHERE id = $13 RETURNING *`,
      [
        clean(b.name), b.legal_name !== undefined ? clean(b.legal_name) : null, clean(b.owner_name),
        b.email !== undefined ? clean(b.email) : null, clean(b.mobile), clean(b.hub_address),
        clean(b.city), clean(b.state), b.operating_hours !== undefined ? clean(b.operating_hours) : null,
        b.revenue_share !== undefined ? parseFloat(b.revenue_share) : null,
        b.gst_number !== undefined ? clean(b.gst_number).toUpperCase() : null,
        b.pan_number !== undefined ? clean(b.pan_number).toUpperCase() : null,
        franchise.id,
      ]
    );
    await logFranchiseAudit(req, 'franchise_updated', franchise.id, { fields: Object.keys(b) });
    res.json({ status: 'success', data: upd.rows[0] });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

for (const action of ['approve', 'reject', 'activate', 'suspend']) {
  router.post(`/:id/${action}`, authenticate, requireAdmin, async (req, res) => {
    try {
      const franchise = await resolveFranchise(req.params.id);
      if (!franchise) return res.status(404).json({ status: 'error', message: 'Franchise not found' });

      if (action === 'activate' && String(franchise.approval_status || '').toLowerCase() === 'rejected') {
        return res.status(400).json({ status: 'error', message: 'Rejected franchise must be approved before activation.' });
      }

      const nextStatus = action === 'suspend' ? 'Suspended' : action === 'reject' ? 'Rejected' : 'Active';
      const nextApproval = action === 'approve' ? 'Approved' : action === 'reject' ? 'Rejected' : franchise.approval_status;
      const reason = clean(req.body?.reason || '');

      const upd = await db.query(
        `UPDATE franchises SET
           status = $1,
           approval_status = $2,
           approved_by = CASE WHEN $3 IN ('approve','activate') THEN $4 ELSE approved_by END,
           approved_at = CASE WHEN $3 IN ('approve','activate') THEN NOW() ELSE approved_at END,
           rejection_reason = CASE WHEN $3 = 'reject' THEN $5 ELSE rejection_reason END,
           updated_at = NOW()
         WHERE id = $6 RETURNING *`,
        [nextStatus, nextApproval, action, req.user?.name || 'Super Admin', reason || null, franchise.id]
      );
      await logFranchiseAudit(req, `franchise_${action}`, franchise.id, { reason, nextStatus });
      res.json({ status: 'success', message: `Franchise ${action}d successfully`, data: upd.rows[0] });
    } catch (err) {
      res.status(500).json({ status: 'error', message: err.message });
    }
  });
}

// ============================================================================
// 4. ZONE ALLOCATION
// ============================================================================

router.get('/:id/zones', authenticate, async (req, res) => {
  try {
    const franchise = await assertFranchiseAccess(req, res, req.params.id);
    if (!franchise) return;

    const [assigned, allZones] = await Promise.all([
      db.query(
        `SELECT fza.*, z.city, z.state, z.status AS zone_status,
           (SELECT COUNT(*)::int FROM vehicles v WHERE LOWER(COALESCE(v.zone,'')) = LOWER(fza.zone_name)) AS vehicle_count,
           (SELECT COUNT(*)::int FROM reservations r WHERE LOWER(COALESCE(r.pickup_zone,'')) = LOWER(fza.zone_name) AND r.status IN ('Active','Ongoing','Picked Up')) AS active_rentals
         FROM franchise_zone_assignments fza
         LEFT JOIN zones z ON z.id = fza.zone_id OR LOWER(z.name) = LOWER(fza.zone_name)
         WHERE fza.franchise_id = $1 AND fza.status = 'Active'
         ORDER BY fza.is_primary DESC, fza.assigned_at DESC`,
        [franchise.id]
      ),
      db.query(
        `SELECT z.id, z.name, z.code, z.city, z.state, z.status,
           (SELECT f.name FROM franchise_zone_assignments fza JOIN franchises f ON f.id = fza.franchise_id
            WHERE LOWER(fza.zone_name) = LOWER(z.name) AND fza.status = 'Active' LIMIT 1) AS assigned_franchise_name
         FROM zones z ORDER BY z.name ASC`
      ),
    ]);

    res.json({ status: 'success', data: { assigned: assigned.rows, available: allZones.rows } });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

router.post('/:id/zones', authenticate, requireAdmin, async (req, res) => {
  const client = await db.getClient();
  try {
    const franchise = await resolveFranchise(req.params.id);
    if (!franchise) return res.status(404).json({ status: 'error', message: 'Franchise not found' });

    const { zone_id, zone_name, is_primary = false, zone_manager_id = null } = req.body || {};
    if (!zone_id && !zone_name) return res.status(400).json({ status: 'error', message: 'zone_id or zone_name is required' });

    await client.query('BEGIN');
    const zRes = await client.query(
      'SELECT id, name FROM zones WHERE ($1::int IS NOT NULL AND id = $1::int) OR LOWER(name) = LOWER($2) LIMIT 1',
      [zone_id ? parseInt(zone_id) : null, clean(zone_name)]
    );
    const targetZone = zRes.rows[0] || { id: zone_id ? parseInt(zone_id) : null, name: clean(zone_name) };

    // Conflict check: prevent assigning a zone already actively owned by another franchise
    const conflict = await client.query(
      `SELECT fza.franchise_id, f.name FROM franchise_zone_assignments fza
       JOIN franchises f ON f.id = fza.franchise_id
       WHERE LOWER(fza.zone_name) = LOWER($1) AND fza.status = 'Active' AND fza.franchise_id <> $2 LIMIT 1`,
      [targetZone.name, franchise.id]
    );
    if (conflict.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        status: 'error',
        message: `Zone "${targetZone.name}" is already allocated to franchise "${conflict.rows[0].name}".`,
      });
    }

    if (is_primary) {
      await client.query('UPDATE franchise_zone_assignments SET is_primary = FALSE WHERE franchise_id = $1', [franchise.id]);
      await client.query('UPDATE franchises SET zone = $1, updated_at = NOW() WHERE id = $2', [targetZone.name, franchise.id]);
    }

    const dupSame = await client.query(
      `SELECT id FROM franchise_zone_assignments WHERE franchise_id = $1 AND LOWER(zone_name) = LOWER($2) AND status = 'Active' LIMIT 1`,
      [franchise.id, targetZone.name]
    );
    let row;
    if (dupSame.rows.length > 0) {
      const upd = await client.query(
        `UPDATE franchise_zone_assignments SET is_primary = $1, zone_manager_id = COALESCE($2, zone_manager_id) WHERE id = $3 RETURNING *`,
        [Boolean(is_primary), zone_manager_id || null, dupSame.rows[0].id]
      );
      row = upd.rows[0];
    } else {
      const ins = await client.query(
        `INSERT INTO franchise_zone_assignments (franchise_id, zone_id, zone_name, is_primary, zone_manager_id, status, assigned_by)
         VALUES ($1, $2, $3, $4, $5, 'Active', $6) RETURNING *`,
        [franchise.id, targetZone.id, targetZone.name, Boolean(is_primary), zone_manager_id || null, req.user?.name || 'Super Admin']
      );
      row = ins.rows[0];
    }

    await client.query('COMMIT');
    await logFranchiseAudit(req, 'zone_assigned', franchise.id, { zone_name: targetZone.name, is_primary });
    res.status(201).json({ status: 'success', data: row });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    res.status(500).json({ status: 'error', message: err.message });
  } finally {
    client.release();
  }
});

router.delete('/:id/zones/:zoneId', authenticate, requireAdmin, async (req, res) => {
  try {
    const franchise = await resolveFranchise(req.params.id);
    if (!franchise) return res.status(404).json({ status: 'error', message: 'Franchise not found' });
    const upd = await db.query(
      `UPDATE franchise_zone_assignments SET status = 'Unassigned', unassigned_at = NOW()
       WHERE franchise_id = $1 AND (id::text = $2 OR zone_id::text = $2) AND status = 'Active' RETURNING *`,
      [franchise.id, req.params.zoneId]
    );
    if (upd.rows.length === 0) return res.status(404).json({ status: 'error', message: 'Zone assignment not found' });
    await logFranchiseAudit(req, 'zone_unassigned', franchise.id, { zone: upd.rows[0].zone_name });
    res.json({ status: 'success', message: 'Zone unassigned safely (historical rentals preserved)' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// ============================================================================
// 5. VEHICLE ALLOCATION
// ============================================================================

router.get('/:id/vehicles', authenticate, async (req, res) => {
  try {
    const franchise = await assertFranchiseAccess(req, res, req.params.id);
    if (!franchise) return;
    const zones = await getFranchiseZoneNames(franchise);
    const [assigned, available] = await Promise.all([
      db.query(
        `SELECT v.id, v.code, v.registration_number, v.evegah_model_name, v.vehicle_model,
                v.zone, v.vehicle_status, v.battery_id, v.battery_pct, v.renter_name, v.franchise_name, v.deployment_date
         FROM vehicles v
         WHERE LOWER(COALESCE(v.franchise_name,'')) = LOWER($1) OR v.zone = ANY($2)
         ORDER BY v.created_at DESC`,
        [franchise.name, zones.length ? zones : ['__none__']]
      ),
      db.query(
        `SELECT id, code, registration_number, evegah_model_name, zone, vehicle_status, franchise_name
         FROM vehicles
         WHERE LOWER(COALESCE(vehicle_status,'')) NOT IN ('in ride', 'on rent', 'maintenance', 'maintenance required')
         ORDER BY code ASC LIMIT 200`
      ),
    ]);
    res.json({ status: 'success', data: { assigned: assigned.rows, available: available.rows } });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

router.post('/:id/vehicles', authenticate, requireAdmin, async (req, res) => {
  const client = await db.getClient();
  try {
    const franchise = await resolveFranchise(req.params.id);
    if (!franchise) return res.status(404).json({ status: 'error', message: 'Franchise not found' });
    const { vehicle_id, vehicle_code, zone_name } = req.body || {};
    if (!vehicle_id && !vehicle_code) return res.status(400).json({ status: 'error', message: 'vehicle_id or vehicle_code is required' });

    await client.query('BEGIN');
    const vRes = await client.query(
      'SELECT * FROM vehicles WHERE ($1::text <> \'\' AND id::text = $1::text) OR LOWER(code) = LOWER($2) FOR UPDATE',
      [clean(vehicle_id), clean(vehicle_code)]
    );
    if (vRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ status: 'error', message: 'Vehicle not found' });
    }
    const veh = vRes.rows[0];
    const vStatus = String(veh.vehicle_status || '').toLowerCase();
    if (vStatus.includes('ride') || vStatus.includes('rent')) {
      await client.query('ROLLBACK');
      return res.status(409).json({ status: 'error', message: `Vehicle ${veh.code} is currently on an active rental and cannot be allocated.` });
    }
    if (vStatus.includes('maint')) {
      await client.query('ROLLBACK');
      return res.status(409).json({ status: 'error', message: `Vehicle ${veh.code} is under maintenance and cannot be allocated.` });
    }
    if (veh.franchise_name && veh.franchise_name.toLowerCase() !== franchise.name.toLowerCase()) {
      await client.query('ROLLBACK');
      return res.status(409).json({ status: 'error', message: `Vehicle ${veh.code} is already allocated to "${veh.franchise_name}". Use Transfer instead.` });
    }

    const targetZone = clean(zone_name) || franchise.zone || veh.zone;
    await client.query(
      `UPDATE vehicles SET franchise_name = $1, zone = COALESCE(NULLIF($2,''), zone), deployment_date = COALESCE(deployment_date, CURRENT_DATE), updated_at = NOW() WHERE id = $3`,
      [franchise.name, targetZone, veh.id]
    );
    await client.query(
      `INSERT INTO franchise_vehicle_assignments (franchise_id, vehicle_id, vehicle_code, zone_name, status, assigned_by)
       VALUES ($1, $2, $3, $4, 'Active', $5)`,
      [franchise.id, veh.id, veh.code, targetZone, req.user?.name || 'Super Admin']
    );
    await client.query(
      `UPDATE franchises SET assigned_vehicles = (SELECT COUNT(*)::int FROM vehicles WHERE LOWER(COALESCE(franchise_name,'')) = LOWER(name)) WHERE id = $1`,
      [franchise.id]
    );
    await client.query('COMMIT');
    await logFranchiseAudit(req, 'vehicle_allocated', franchise.id, { vehicle_code: veh.code, zone: targetZone });
    res.status(201).json({ status: 'success', message: `Vehicle ${veh.code} allocated to ${franchise.name}` });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    res.status(500).json({ status: 'error', message: err.message });
  } finally {
    client.release();
  }
});

router.post('/:id/vehicles/:vehicleId/transfer', authenticate, requireAdmin, async (req, res) => {
  const client = await db.getClient();
  try {
    const { target_franchise_id, reason } = req.body || {};
    if (!target_franchise_id) return res.status(400).json({ status: 'error', message: 'target_franchise_id is required' });

    await client.query('BEGIN');
    const targetFr = await resolveFranchise(target_franchise_id);
    if (!targetFr) {
      await client.query('ROLLBACK');
      return res.status(404).json({ status: 'error', message: 'Target franchise not found' });
    }
    const vRes = await client.query('SELECT * FROM vehicles WHERE id::text = $1 OR code = $1 FOR UPDATE', [req.params.vehicleId]);
    if (vRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ status: 'error', message: 'Vehicle not found' });
    }
    const veh = vRes.rows[0];
    if (['in ride', 'on rent'].includes(String(veh.vehicle_status || '').toLowerCase())) {
      await client.query('ROLLBACK');
      return res.status(409).json({ status: 'error', message: 'Cannot transfer a vehicle with an active rental.' });
    }

    await client.query(
      `UPDATE franchise_vehicle_assignments SET status = 'Transferred', unassigned_at = NOW(), transfer_reason = $1
       WHERE vehicle_id = $2 AND status = 'Active'`,
      [clean(reason) || 'Admin transfer', veh.id]
    );
    await client.query(
      `UPDATE vehicles SET franchise_name = $1, zone = COALESCE(NULLIF($2,''), zone), updated_at = NOW() WHERE id = $3`,
      [targetFr.name, targetFr.zone, veh.id]
    );
    await client.query(
      `INSERT INTO franchise_vehicle_assignments (franchise_id, vehicle_id, vehicle_code, zone_name, status, transfer_reason, assigned_by)
       VALUES ($1, $2, $3, $4, 'Active', $5, $6)`,
      [targetFr.id, veh.id, veh.code, targetFr.zone, clean(reason) || 'Transferred', req.user?.name || 'Super Admin']
    );
    await client.query('COMMIT');
    res.json({ status: 'success', message: `Vehicle ${veh.code} transferred to ${targetFr.name}` });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    res.status(500).json({ status: 'error', message: err.message });
  } finally {
    client.release();
  }
});

router.delete('/:id/vehicles/:vehicleId', authenticate, requireAdmin, async (req, res) => {
  try {
    const franchise = await resolveFranchise(req.params.id);
    if (!franchise) return res.status(404).json({ status: 'error', message: 'Franchise not found' });
    const vRes = await db.query('SELECT * FROM vehicles WHERE id::text = $1 OR code = $1 LIMIT 1', [req.params.vehicleId]);
    if (vRes.rows.length === 0) return res.status(404).json({ status: 'error', message: 'Vehicle not found' });
    const veh = vRes.rows[0];
    if (['in ride', 'on rent'].includes(String(veh.vehicle_status || '').toLowerCase())) {
      return res.status(409).json({ status: 'error', message: 'Cannot remove allocation while vehicle is on an active rental.' });
    }
    await db.query(`UPDATE vehicles SET franchise_name = NULL, updated_at = NOW() WHERE id = $1`, [veh.id]);
    await db.query(
      `UPDATE franchise_vehicle_assignments SET status = 'Unassigned', unassigned_at = NOW() WHERE franchise_id = $1 AND vehicle_id = $2 AND status = 'Active'`,
      [franchise.id, veh.id]
    );
    res.json({ status: 'success', message: `Vehicle ${veh.code} allocation removed` });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// ============================================================================
// 6. FRANCHISE USERS & EMPLOYEES
// ============================================================================

router.get('/:id/users', authenticate, async (req, res) => {
  try {
    const franchise = await assertFranchiseAccess(req, res, req.params.id);
    if (!franchise) return;
    const zones = await getFranchiseZoneNames(franchise);
    const result = await db.query(
      `SELECT id, name, email, mobile, role, zone, status, last_login, franchise_id, assigned_dashboard, created_at
       FROM users
       WHERE franchise_id = $1 OR (franchise_id IS NULL AND zone = ANY($2))
       ORDER BY created_at DESC`,
      [franchise.id, zones.length ? zones : ['__none__']]
    );
    res.json({ status: 'success', data: result.rows });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

router.post('/:id/users', authenticate, async (req, res) => {
  try {
    const franchise = await assertFranchiseAccess(req, res, req.params.id);
    if (!franchise) return;
    const { name, email, mobile, role = 'Employee', zone, password } = req.body || {};
    if (!clean(name) || !clean(email)) return res.status(400).json({ status: 'error', message: 'Name and email are required' });

    const dup = await db.query('SELECT id FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1', [clean(email)]);
    if (dup.rows.length > 0) return res.status(409).json({ status: 'error', message: 'User with this email already exists' });

    const { hashPassword } = require('../utils/password');
    const pwdHash = password ? await hashPassword(password) : null;
    const ins = await db.query(
      `INSERT INTO users (name, email, mobile, role, zone, status, password, franchise_id, assigned_dashboard)
       VALUES ($1,$2,$3,$4,$5,'Active',$6,$7,'Franchise Dashboard')
       RETURNING id, name, email, mobile, role, zone, status, franchise_id, created_at`,
      [clean(name), clean(email), clean(mobile) || null, clean(role), clean(zone) || franchise.zone, pwdHash, franchise.id]
    );
    await logFranchiseAudit(req, 'franchise_user_added', franchise.id, { email, role });
    res.status(201).json({ status: 'success', data: ins.rows[0] });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

router.patch('/:id/users/:userId', authenticate, async (req, res) => {
  try {
    const franchise = await assertFranchiseAccess(req, res, req.params.id);
    if (!franchise) return;
    const { role, zone, status, password } = req.body || {};
    let pwdSql = '';
    const params = [role || null, zone || null, status || null, req.params.userId, franchise.id];
    if (password && String(password).length >= 6) {
      const { hashPassword } = require('../utils/password');
      const pwdHash = await hashPassword(password);
      params.push(pwdHash);
      pwdSql = `, password = $${params.length}`;
    }
    const upd = await db.query(
      `UPDATE users SET
         role = COALESCE($1, role),
         zone = COALESCE($2, zone),
         status = COALESCE($3, status)
         ${pwdSql}
       WHERE id::text = $4 AND (franchise_id = $5 OR franchise_id IS NULL)
       RETURNING id, name, email, mobile, role, zone, status, franchise_id`,
      params
    );
    if (upd.rows.length === 0) return res.status(404).json({ status: 'error', message: 'User not found in this franchise' });
    res.json({ status: 'success', data: upd.rows[0] });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// ============================================================================
// 7. FINANCE, TRANSACTIONS & EXPENSE APPROVALS
// ============================================================================

router.get('/:id/finance', authenticate, async (req, res) => {
  try {
    const franchise = await assertFranchiseAccess(req, res, req.params.id);
    if (!franchise) return;
    const zones = await getFranchiseZoneNames(franchise);
    const zParam = zones.length ? zones : ['__none__'];

    const [rentalRes, payuRes, iciciRes, expRes, invRes, subRes] = await Promise.all([
      db.query(
        `SELECT COALESCE(SUM(COALESCE(rent_amount, total_amount, 0)), 0)::numeric AS rental_total,
                COALESCE(SUM(COALESCE(deposit_amount, 0)), 0)::numeric AS deposits_total
         FROM reservations
         WHERE pickup_zone = ANY($1) AND LOWER(COALESCE(payment_status, 'paid')) IN ('paid', 'success', 'verified')`,
        [zParam]
      ).catch(() => ({ rows: [{ rental_total: 0, deposits_total: 0 }] })),
      db.query(
        `SELECT COALESCE(SUM(CASE WHEN UPPER(status) = 'SUCCESS' THEN amount ELSE 0 END), 0)::numeric AS verified_payu,
                COALESCE(SUM(CASE WHEN UPPER(status) = 'REFUNDED' THEN amount ELSE 0 END), 0)::numeric AS refunds
         FROM payu_payments
         WHERE reservation_id IN (SELECT reservation_id FROM reservations WHERE pickup_zone = ANY($1))`,
        [zParam]
      ).catch(() => ({ rows: [{ verified_payu: 0, refunds: 0 }] })),
      db.query(
        `SELECT COALESCE(SUM(amount), 0)::numeric AS verified_qr
         FROM icici_payments
         WHERE UPPER(status) IN ('SUCCESS', 'CONFIRMED')
           AND reservation_id IN (SELECT reservation_id FROM reservations WHERE pickup_zone = ANY($1))`,
        [zParam]
      ).catch(() => ({ rows: [{ verified_qr: 0 }] })),
      db.query(
        `SELECT COALESCE(SUM(CASE WHEN LOWER(COALESCE(approval_status,'Approved')) <> 'rejected' THEN amount ELSE 0 END), 0)::numeric AS total_expenses,
                COALESCE(SUM(CASE WHEN LOWER(category) LIKE '%maint%' AND LOWER(COALESCE(approval_status,'Approved')) <> 'rejected' THEN amount ELSE 0 END), 0)::numeric AS maint_expenses
         FROM franchise_expenses WHERE franchise_id = $1`,
        [franchise.id]
      ).catch(() => ({ rows: [{ total_expenses: 0, maint_expenses: 0 }] })),
      db.query(
        `SELECT COALESCE(SUM(CASE WHEN status IN ('Issued','Pending','Overdue') THEN total_amount ELSE 0 END), 0)::numeric AS outstanding_invoices
         FROM franchise_invoices WHERE franchise_id = $1`,
        [franchise.id]
      ).catch(() => ({ rows: [{ outstanding_invoices: 0 }] })),
      db.query(
        `SELECT COALESCE(SUM(price), 0)::numeric AS subscription_charges FROM franchise_subscriptions WHERE franchise_id = $1`,
        [franchise.id]
      ).catch(() => ({ rows: [{ subscription_charges: 0 }] })),
    ]);

    const rentalCollection = parseFloat(rentalRes.rows[0]?.rental_total || 0);
    const depositsReceived = parseFloat(rentalRes.rows[0]?.deposits_total || 0);
    const verifiedPayu = parseFloat(payuRes.rows[0]?.verified_payu || 0);
    const verifiedQr = parseFloat(iciciRes.rows[0]?.verified_qr || 0);

    res.json({
      status: 'success',
      data: {
        verifiedPaymentCollection: Math.max(rentalCollection, verifiedPayu + verifiedQr),
        rentalCollection,
        depositsReceived,
        refunds: parseFloat(payuRes.rows[0]?.refunds || 0),
        operationalExpenses: parseFloat(expRes.rows[0]?.total_expenses || 0),
        maintenanceExpenses: parseFloat(expRes.rows[0]?.maint_expenses || 0),
        subscriptionCharges: parseFloat(subRes.rows[0]?.subscription_charges || 0),
        outstandingInvoices: parseFloat(invRes.rows[0]?.outstanding_invoices || 0),
        verifiedPayu,
        verifiedQr,
      },
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

router.get('/:id/transactions', authenticate, async (req, res) => {
  try {
    const franchise = await assertFranchiseAccess(req, res, req.params.id);
    if (!franchise) return;
    const zones = await getFranchiseZoneNames(franchise);
    const resTx = await db.query(
      `SELECT reservation_id AS reference_id, customer_name AS rider_name, mobile, pickup_zone AS zone,
              COALESCE(rent_amount, total_amount, 0) AS rent_amount, COALESCE(deposit_amount, 0) AS deposit_amount,
              payment_method, payment_status, status, created_at
       FROM reservations
       WHERE pickup_zone = ANY($1)
       ORDER BY created_at DESC LIMIT 150`,
      [zones.length ? zones : ['__none__']]
    );
    res.json({ status: 'success', data: resTx.rows });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

router.get('/:id/expenses', authenticate, async (req, res) => {
  try {
    const franchise = await assertFranchiseAccess(req, res, req.params.id);
    if (!franchise) return;
    const result = await db.query(
      'SELECT * FROM franchise_expenses WHERE franchise_id = $1 ORDER BY expense_date DESC, created_at DESC',
      [franchise.id]
    );
    res.json({ status: 'success', data: result.rows });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

router.post('/:id/expenses', authenticate, async (req, res) => {
  try {
    const franchise = await assertFranchiseAccess(req, res, req.params.id);
    if (!franchise) return;
    const { category, title, description, vendor, amount, expense_date, payment_mode, invoice_number, attachment_url, approval_status = 'Pending' } = req.body || {};
    const numAmount = parseFloat(amount);
    if (!category || !title || isNaN(numAmount) || numAmount <= 0) {
      return res.status(400).json({ status: 'error', message: 'Category, title, and positive amount are required' });
    }
    const ins = await db.query(
      `INSERT INTO franchise_expenses (
        franchise_id, franchise_name, category, title, description, vendor, amount,
        expense_date, payment_mode, invoice_number, attachment_url, approval_status, created_by, submitted_by_user_id
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
      [
        franchise.id, franchise.name, clean(category), clean(title), clean(description), clean(vendor),
        numAmount, expense_date || new Date().toISOString().split('T')[0], clean(payment_mode || 'Bank Transfer'),
        clean(invoice_number || `EXP-${Date.now().toString().slice(-6)}`), clean(attachment_url),
        approval_status === 'Draft' ? 'Draft' : 'Pending', req.user?.name || 'Staff',
        req.userId && req.userId.length === 36 ? req.userId : null,
      ]
    );
    res.status(201).json({ status: 'success', data: ins.rows[0] });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

router.post('/:id/expenses/:expenseId/approve', authenticate, requireRoles('Super Admin', 'super_admin', 'admin', 'Group Admin', 'Franchise Manager', 'Finance Accountant'), async (req, res) => {
  try {
    const franchise = await assertFranchiseAccess(req, res, req.params.id);
    if (!franchise) return;
    const expRes = await db.query('SELECT * FROM franchise_expenses WHERE id::text = $1 AND franchise_id = $2 LIMIT 1', [req.params.expenseId, franchise.id]);
    if (expRes.rows.length === 0) return res.status(404).json({ status: 'error', message: 'Expense not found' });
    const exp = expRes.rows[0];
    if (exp.submitted_by_user_id && req.userId && String(exp.submitted_by_user_id) === String(req.userId) && !isGlobalAdmin(req)) {
      return res.status(403).json({ status: 'error', message: 'Separation of duties: You cannot approve your own submitted expense.' });
    }
    const upd = await db.query(
      `UPDATE franchise_expenses SET approval_status = 'Approved', approved_by = $1, approved_at = NOW() WHERE id = $2 RETURNING *`,
      [req.user?.name || 'Approver', exp.id]
    );
    await logFranchiseAudit(req, 'expense_approved', franchise.id, { expense_id: exp.id, amount: exp.amount });
    res.json({ status: 'success', data: upd.rows[0] });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

router.post('/:id/expenses/:expenseId/reject', authenticate, requireRoles('Super Admin', 'super_admin', 'admin', 'Group Admin', 'Franchise Manager', 'Finance Accountant'), async (req, res) => {
  try {
    const franchise = await assertFranchiseAccess(req, res, req.params.id);
    if (!franchise) return;
    const upd = await db.query(
      `UPDATE franchise_expenses SET approval_status = 'Rejected', rejection_reason = $1, approved_by = $2, approved_at = NOW()
       WHERE id::text = $3 AND franchise_id = $4 RETURNING *`,
      [clean(req.body?.reason) || 'Rejected', req.user?.name || 'Approver', req.params.expenseId, franchise.id]
    );
    if (upd.rows.length === 0) return res.status(404).json({ status: 'error', message: 'Expense not found' });
    res.json({ status: 'success', data: upd.rows[0] });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// ============================================================================
// 8. SUBSCRIPTIONS & BILLING INVOICES
// ============================================================================

router.get('/:id/subscription', authenticate, async (req, res) => {
  try {
    const franchise = await assertFranchiseAccess(req, res, req.params.id);
    if (!franchise) return;
    const [subRes, plansRes] = await Promise.all([
      db.query('SELECT * FROM franchise_subscriptions WHERE franchise_id = $1 ORDER BY created_at DESC LIMIT 1', [franchise.id]),
      db.query('SELECT * FROM franchise_subscription_plans WHERE is_active = TRUE ORDER BY monthly_price ASC'),
    ]);
    res.json({ status: 'success', data: { current: subRes.rows[0] || null, plans: plansRes.rows } });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

router.post('/:id/subscription', authenticate, requireAdmin, async (req, res) => {
  const client = await db.getClient();
  try {
    const franchise = await resolveFranchise(req.params.id);
    if (!franchise) return res.status(404).json({ status: 'error', message: 'Franchise not found' });
    const { plan_id, billing_cycle = 'monthly', is_trial = false } = req.body || {};
    const pRes = await client.query('SELECT * FROM franchise_subscription_plans WHERE id = $1 LIMIT 1', [parseInt(plan_id)]);
    if (pRes.rows.length === 0) return res.status(404).json({ status: 'error', message: 'Subscription plan not found' });
    const plan = pRes.rows[0];
    const price = billing_cycle === 'annual' ? parseFloat(plan.annual_price) : parseFloat(plan.monthly_price);
    const days = is_trial ? (plan.trial_days || 14) : billing_cycle === 'annual' ? 365 : 30;

    await client.query('BEGIN');
    await client.query(`UPDATE franchise_subscriptions SET status = 'Superseded', updated_at = NOW() WHERE franchise_id = $1 AND status IN ('Active','Trial')`, [franchise.id]);
    const subRes = await client.query(
      `INSERT INTO franchise_subscriptions (
        franchise_id, plan_id, plan_name, billing_cycle, price, vehicle_limit, user_limit, zone_limit,
        features, status, start_date, next_billing_date, expiry_date
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,CURRENT_DATE,CURRENT_DATE + ($11 || ' days')::interval,CURRENT_DATE + ($11 || ' days')::interval)
      RETURNING *`,
      [
        franchise.id, plan.id, plan.name, billing_cycle, is_trial ? 0 : price,
        plan.vehicle_limit, plan.user_limit, plan.zone_limit, JSON.stringify(plan.features || []),
        is_trial ? 'Trial' : 'Active', days,
      ]
    );
    await client.query(
      `UPDATE franchises SET subscription_plan_id = $1, subscription_plan_name = $2, subscription_status = $3,
         subscription_start = CURRENT_DATE, subscription_expiry = CURRENT_DATE + ($4 || ' days')::interval, billing_cycle = $5, updated_at = NOW()
       WHERE id = $6`,
      [plan.id, plan.name, is_trial ? 'Trial' : 'Active', days, billing_cycle, franchise.id]
    );
    await client.query('COMMIT');
    await logFranchiseAudit(req, 'subscription_assigned', franchise.id, { plan: plan.name, billing_cycle, is_trial });
    res.status(201).json({ status: 'success', data: subRes.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    res.status(500).json({ status: 'error', message: err.message });
  } finally {
    client.release();
  }
});

router.post('/:id/subscription/renew', authenticate, requireAdmin, async (req, res) => {
  try {
    const franchise = await resolveFranchise(req.params.id);
    if (!franchise) return res.status(404).json({ status: 'error', message: 'Franchise not found' });
    const upd = await db.query(
      `UPDATE franchise_subscriptions
       SET status = 'Active',
           expiry_date = COALESCE(GREATEST(expiry_date, CURRENT_DATE), CURRENT_DATE) + CASE WHEN billing_cycle = 'annual' THEN INTERVAL '365 days' ELSE INTERVAL '30 days' END,
           next_billing_date = COALESCE(GREATEST(expiry_date, CURRENT_DATE), CURRENT_DATE) + CASE WHEN billing_cycle = 'annual' THEN INTERVAL '365 days' ELSE INTERVAL '30 days' END,
           updated_at = NOW()
       WHERE franchise_id = $1 AND status IN ('Active','Trial','Expired')
       RETURNING *`,
      [franchise.id]
    );
    if (upd.rows.length === 0) return res.status(404).json({ status: 'error', message: 'No subscription found to renew' });
    await db.query(`UPDATE franchises SET subscription_status = 'Active', subscription_expiry = $1 WHERE id = $2`, [upd.rows[0].expiry_date, franchise.id]);
    res.json({ status: 'success', data: upd.rows[0] });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

router.post('/:id/subscription/cancel', authenticate, requireAdmin, async (req, res) => {
  try {
    const franchise = await resolveFranchise(req.params.id);
    if (!franchise) return res.status(404).json({ status: 'error', message: 'Franchise not found' });
    const upd = await db.query(
      `UPDATE franchise_subscriptions SET status = 'Cancelled', auto_renew = FALSE, updated_at = NOW()
       WHERE franchise_id = $1 AND status IN ('Active','Trial') RETURNING *`,
      [franchise.id]
    );
    await db.query(`UPDATE franchises SET subscription_status = 'Cancelled' WHERE id = $1`, [franchise.id]);
    res.json({ status: 'success', message: 'Subscription cancelled', data: upd.rows[0] || null });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

router.get('/:id/invoices', authenticate, async (req, res) => {
  try {
    const franchise = await assertFranchiseAccess(req, res, req.params.id);
    if (!franchise) return;
    const invRes = await db.query('SELECT * FROM franchise_invoices WHERE franchise_id = $1 ORDER BY created_at DESC', [franchise.id]);
    res.json({ status: 'success', data: invRes.rows });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

router.post('/:id/invoices', authenticate, requireAdmin, async (req, res) => {
  try {
    const franchise = await resolveFranchise(req.params.id);
    if (!franchise) return res.status(404).json({ status: 'error', message: 'Franchise not found' });
    const { subtotal, tax_rate = 18, due_date, line_items = [], idempotency_key } = req.body || {};
    const subAmt = parseFloat(subtotal || 0);
    if (isNaN(subAmt) || subAmt <= 0) return res.status(400).json({ status: 'error', message: 'Valid positive subtotal is required' });

    if (idempotency_key) {
      const existing = await db.query('SELECT * FROM franchise_invoices WHERE idempotency_key = $1 LIMIT 1', [idempotency_key]);
      if (existing.rows.length > 0) return res.json({ status: 'success', data: existing.rows[0], deduplicated: true });
    }

    const taxAmt = parseFloat(((subAmt * parseFloat(tax_rate)) / 100).toFixed(2));
    const totalAmt = parseFloat((subAmt + taxAmt).toFixed(2));
    const invNo = `EVG-FR-${Date.now().toString().slice(-6)}`;
    const ins = await db.query(
      `INSERT INTO franchise_invoices (
        invoice_number, franchise_id, subtotal, tax_amount, total_amount, status, due_date, line_items, idempotency_key
      ) VALUES ($1,$2,$3,$4,$5,'Issued',$6,$7::jsonb,$8) RETURNING *`,
      [
        invNo, franchise.id, subAmt, taxAmt, totalAmt,
        due_date || new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
        JSON.stringify(Array.isArray(line_items) && line_items.length ? line_items : [{ description: `${franchise.subscription_plan_name || 'Subscription'} Billing`, amount: subAmt }]),
        idempotency_key || null,
      ]
    );
    res.status(201).json({ status: 'success', data: ins.rows[0] });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

router.get('/:id/invoices/:invoiceId/pdf', authenticate, async (req, res) => {
  try {
    const franchise = await assertFranchiseAccess(req, res, req.params.id);
    if (!franchise) return;
    const invRes = await db.query(
      'SELECT * FROM franchise_invoices WHERE (id::text = $1 OR invoice_number = $1) AND franchise_id = $2 LIMIT 1',
      [req.params.invoiceId, franchise.id]
    );
    if (invRes.rows.length === 0) return res.status(404).send('Invoice not found');
    const inv = invRes.rows[0];
    const items = Array.isArray(inv.line_items) ? inv.line_items : [];
    res.send(`<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Invoice ${inv.invoice_number}</title>
      <style>body{font-family:'Plus Jakarta Sans',sans-serif;padding:36px;color:#111827;background:#fff}.hdr{display:flex;justify-content:space-between;border-bottom:3px solid #2A195C;padding-bottom:16px;margin-bottom:24px}h1{color:#2A195C;margin:0}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{padding:10px;border-bottom:1px solid #E5E7EB;text-align:left}th{background:#F8FAFC;color:#64748B;font-size:12px}</style></head>
      <body><div class="hdr"><div><h1>Evegah Mobility Pvt. Ltd.</h1><div>SaaS Franchise Tax Invoice</div></div><div style="text-align:right"><strong>#${inv.invoice_number}</strong><div>Status: ${inv.status}</div><div>Due: ${inv.due_date || '—'}</div></div></div>
      <div><strong>Bill To:</strong> ${franchise.name} (${franchise.code}) • ${franchise.hub_address || ''}</div>
      <table><thead><tr><th>Description</th><th style="text-align:right">Amount (₹)</th></tr></thead><tbody>
      ${items.map(it => `<tr><td>${it.description || 'SaaS Charge'}</td><td style="text-align:right">₹${Number(it.amount || 0).toFixed(2)}</td></tr>`).join('')}
      <tr><td>GST / Tax</td><td style="text-align:right">₹${Number(inv.tax_amount).toFixed(2)}</td></tr>
      <tr><th>Total Payable</th><th style="text-align:right">₹${Number(inv.total_amount).toFixed(2)}</th></tr>
      </tbody></table></body></html>`);
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// ============================================================================
// 9. WHITE-LABEL & CUSTOM DOMAINS
// ============================================================================

router.get('/:id/white-label', authenticate, async (req, res) => {
  try {
    const franchise = await assertFranchiseAccess(req, res, req.params.id);
    if (!franchise) return;
    const wlRes = await db.query('SELECT * FROM franchise_white_label_settings WHERE franchise_id = $1 LIMIT 1', [franchise.id]);
    res.json({
      status: 'success',
      data: wlRes.rows[0] || {
        franchise_id: franchise.id,
        display_name: franchise.name,
        custom_domain: '',
        primary_color: '#2A195C',
        secondary_color: '#111827',
        background_color: '#F8FAFC',
        contact_email: franchise.email || '',
        contact_phone: franchise.mobile || '',
        address: franchise.hub_address || '',
        footer_text: `© ${new Date().getFullYear()} ${franchise.name}`,
        domain_verified: false,
      },
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

router.patch('/:id/white-label', authenticate, async (req, res) => {
  try {
    const franchise = await assertFranchiseAccess(req, res, req.params.id);
    if (!franchise) return;
    const b = req.body || {};
    const domain = clean(b.custom_domain).toLowerCase() || null;

    if (domain) {
      const domConflict = await db.query(
        'SELECT franchise_id FROM franchise_white_label_settings WHERE LOWER(custom_domain) = LOWER($1) AND franchise_id <> $2 LIMIT 1',
        [domain, franchise.id]
      );
      if (domConflict.rows.length > 0) {
        return res.status(409).json({ status: 'error', message: 'This custom domain is already claimed by another franchise.' });
      }
    }

    const upd = await db.query(
      `INSERT INTO franchise_white_label_settings (
        franchise_id, display_name, custom_domain, logo_url, favicon_url,
        primary_color, secondary_color, background_color, contact_email, contact_phone, address, footer_text, theme_config, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,NOW())
      ON CONFLICT (franchise_id) DO UPDATE SET
        display_name = EXCLUDED.display_name, custom_domain = EXCLUDED.custom_domain,
        logo_url = COALESCE(EXCLUDED.logo_url, franchise_white_label_settings.logo_url),
        favicon_url = COALESCE(EXCLUDED.favicon_url, franchise_white_label_settings.favicon_url),
        primary_color = EXCLUDED.primary_color, secondary_color = EXCLUDED.secondary_color,
        background_color = EXCLUDED.background_color, contact_email = EXCLUDED.contact_email,
        contact_phone = EXCLUDED.contact_phone, address = EXCLUDED.address, footer_text = EXCLUDED.footer_text,
        theme_config = EXCLUDED.theme_config,
        domain_verified = CASE WHEN franchise_white_label_settings.custom_domain IS DISTINCT FROM EXCLUDED.custom_domain THEN FALSE ELSE franchise_white_label_settings.domain_verified END,
        updated_at = NOW()
      RETURNING *`,
      [
        franchise.id, clean(b.display_name || franchise.name), domain, b.logo_url || null, b.favicon_url || null,
        clean(b.primary_color || '#2A195C'), clean(b.secondary_color || '#111827'), clean(b.background_color || '#F8FAFC'),
        clean(b.contact_email), clean(b.contact_phone), clean(b.address), clean(b.footer_text),
        JSON.stringify(b.theme_config || {}),
      ]
    );
    await logFranchiseAudit(req, 'white_label_updated', franchise.id, { domain });
    res.json({ status: 'success', data: upd.rows[0] });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

router.post('/:id/white-label/verify-domain', authenticate, async (req, res) => {
  try {
    const franchise = await assertFranchiseAccess(req, res, req.params.id);
    if (!franchise) return;
    const wlRes = await db.query('SELECT * FROM franchise_white_label_settings WHERE franchise_id = $1 LIMIT 1', [franchise.id]);
    const domain = clean(req.body?.custom_domain || wlRes.rows[0]?.custom_domain).toLowerCase();
    if (!domain) return res.status(400).json({ status: 'error', message: 'Custom domain must be configured first.' });

    const token = `evegah-verify-${crypto.createHash('sha256').update(`${franchise.id}:${domain}`).digest('hex').slice(0, 16)}`;
    let dnsVerified = false;
    try {
      const dns = require('dns').promises;
      const txtRecords = await dns.resolveTxt(domain).catch(() => []);
      dnsVerified = txtRecords.flat().some((t) => t.includes(token));
    } catch (_) {}

    await db.query(
      `UPDATE franchise_white_label_settings SET domain_verified = $1, updated_at = NOW() WHERE franchise_id = $2`,
      [dnsVerified, franchise.id]
    );

    res.json({
      status: 'success',
      data: {
        domain,
        verification_txt_record: token,
        cname_target: 'portal.evegah.cloud',
        domain_verified: dnsVerified,
        message: dnsVerified ? 'Domain DNS TXT record verified!' : `Add TXT record "${token}" on ${domain} to complete verification.`,
      },
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// ============================================================================
// 10. ANALYTICS, REPORTS & ACTIVITY LOGS
// ============================================================================

router.get('/:id/analytics', authenticate, async (req, res) => {
  try {
    const franchise = await assertFranchiseAccess(req, res, req.params.id);
    if (!franchise) return;
    const zones = await getFranchiseZoneNames(franchise);
    const zParam = zones.length ? zones : ['__none__'];

    const [ridersRes, rentalsRes, vehRes, swapsRes, maintRes, expRes, logsRes] = await Promise.all([
      db.query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE LOWER(COALESCE(ride_status,'')) = 'active')::int AS active FROM renters WHERE pickup_zone = ANY($1)`, [zParam]).catch(() => ({ rows: [{ total: 0, active: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status IN ('Active','Ongoing','Picked Up'))::int AS active, COUNT(*) FILTER (WHERE status IN ('Completed','Returned'))::int AS completed, COALESCE(SUM(CASE WHEN LOWER(COALESCE(payment_status,'paid')) IN ('paid','success','verified') THEN COALESCE(rent_amount, total_amount, 0) ELSE 0 END),0)::numeric AS revenue FROM reservations WHERE pickup_zone = ANY($1)`, [zParam]).catch(() => ({ rows: [{ total: 0, active: 0, completed: 0, revenue: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE LOWER(COALESCE(vehicle_status,'')) = 'available')::int AS available, COUNT(*) FILTER (WHERE LOWER(COALESCE(vehicle_status,'')) IN ('in ride','on rent'))::int AS on_rent, COALESCE(SUM(COALESCE(total_km_covered, 0)), 0)::numeric AS total_km FROM vehicles WHERE zone = ANY($1) OR LOWER(COALESCE(franchise_name,'')) = LOWER($2)`, [zParam, franchise.name]).catch(() => ({ rows: [{ total: 0, available: 0, on_rent: 0, total_km: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS total FROM battery_swaps WHERE station ILIKE ANY($1)`, [zParam.map((z) => `%${z}%`)]).catch(() => ({ rows: [{ total: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS total FROM maintenance_orders WHERE zone = ANY($1)`, [zParam]).catch(() => ({ rows: [{ total: 0 }] })),
      db.query(`SELECT COALESCE(SUM(amount), 0)::numeric AS total FROM franchise_expenses WHERE franchise_id = $1 AND LOWER(COALESCE(approval_status,'Approved')) <> 'rejected'`, [franchise.id]).catch(() => ({ rows: [{ total: 0 }] })),
      db.query(`SELECT * FROM audit_logs WHERE entity_id = $1 ORDER BY created_at DESC LIMIT 50`, [franchise.id]).catch(() => ({ rows: [] })),
    ]);

    const totalVeh = vehRes.rows[0]?.total || 0;
    const onRentVeh = vehRes.rows[0]?.on_rent || 0;
    const utilization = totalVeh > 0 ? parseFloat(((onRentVeh / totalVeh) * 100).toFixed(1)) : 0;
    const totalKm = parseFloat(vehRes.rows[0]?.total_km || 0);
    const co2SavedKg = parseFloat((totalKm * 0.12).toFixed(2));

    res.json({
      status: 'success',
      data: {
        totalRiders: ridersRes.rows[0]?.total || 0,
        activeRiders: ridersRes.rows[0]?.active || 0,
        totalRentals: rentalsRes.rows[0]?.total || 0,
        activeRentals: rentalsRes.rows[0]?.active || 0,
        completedRentals: rentalsRes.rows[0]?.completed || 0,
        totalVehicles: totalVeh,
        availableVehicles: vehRes.rows[0]?.available || 0,
        vehiclesOnRent: onRentVeh,
        vehicleUtilizationPct: utilization,
        batterySwaps: swapsRes.rows[0]?.total || 0,
        maintenanceCount: maintRes.rows[0]?.total || 0,
        verifiedCollection: parseFloat(rentalsRes.rows[0]?.revenue || 0),
        totalExpenses: parseFloat(expRes.rows[0]?.total || 0),
        co2SavedKg,
        activityLogs: logsRes.rows,
      },
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

module.exports = router;
