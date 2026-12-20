const express = require('express');
const router = express.Router();
const db = require('../db');
const { requireRoles } = require('../middleware/auth');

const clean = (val) => (val !== undefined && val !== null ? String(val).trim() : '');
const requireAdmin = requireRoles('Super Admin', 'super_admin', 'admin', 'Group Admin');

// GET /api/franchise-onboarding - List onboarding applications
router.get('/', requireAdmin, async (req, res) => {
  try {
    const { status, search } = req.query;
    let query = 'SELECT * FROM franchise_onboarding WHERE 1=1';
    const params = [];
    if (status && status !== 'All') {
      params.push(status);
      query += ` AND LOWER(status) = LOWER($${params.length})`;
    }
    if (search && clean(search)) {
      params.push(`%${clean(search)}%`);
      query += ` AND (franchise_name ILIKE $${params.length} OR application_no ILIKE $${params.length} OR owner_name ILIKE $${params.length} OR owner_email ILIKE $${params.length})`;
    }
    query += ' ORDER BY created_at DESC';
    const result = await db.query(query, params);
    res.json({ status: 'success', data: result.rows, count: result.rows.length });
  } catch (err) {
    console.error('Fetch onboarding list error:', err);
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// GET /api/franchise-onboarding/:id - Get single onboarding application
router.get('/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.query(
      'SELECT * FROM franchise_onboarding WHERE id::text = $1 OR application_no = $1 LIMIT 1',
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Onboarding application not found' });
    }
    res.json({ status: 'success', data: result.rows[0] });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/franchise-onboarding - Create onboarding draft/application
router.post('/', requireAdmin, async (req, res) => {
  try {
    const b = req.body || {};
    if (!clean(b.franchise_name)) {
      return res.status(400).json({ status: 'error', message: 'Franchise name is required.' });
    }
    const appNo = `ONB-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
    const insertRes = await db.query(
      `INSERT INTO franchise_onboarding (
        application_no, franchise_name, legal_name, business_type, registration_number,
        gst_number, pan_number, business_email, contact_number, city, state,
        owner_name, owner_email, owner_mobile, selected_zones, subscription_plan_id,
        documents, step_data, status, submitted_by
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::jsonb,$16,$17::jsonb,$18::jsonb,$19,$20)
      RETURNING *`,
      [
        appNo,
        clean(b.franchise_name),
        clean(b.legal_name) || null,
        clean(b.business_type) || 'LLP / Pvt Ltd',
        clean(b.registration_number) || null,
        clean(b.gst_number).toUpperCase() || null,
        clean(b.pan_number).toUpperCase() || null,
        clean(b.business_email) || null,
        clean(b.contact_number) || null,
        clean(b.city) || null,
        clean(b.state) || null,
        clean(b.owner_name) || null,
        clean(b.owner_email) || null,
        clean(b.owner_mobile) || null,
        JSON.stringify(Array.isArray(b.selected_zones) ? b.selected_zones : []),
        b.subscription_plan_id ? parseInt(b.subscription_plan_id) : null,
        JSON.stringify(Array.isArray(b.documents) ? b.documents : []),
        JSON.stringify(b.step_data || b),
        clean(b.status) || 'Draft',
        req.user?.name || req.userId || 'Admin',
      ]
    );
    res.status(201).json({ status: 'success', data: insertRes.rows[0] });
  } catch (err) {
    console.error('Create onboarding error:', err);
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// PATCH /api/franchise-onboarding/:id - Update onboarding application
router.patch('/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const b = req.body || {};
    const existing = await db.query('SELECT * FROM franchise_onboarding WHERE id::text = $1 OR application_no = $1 LIMIT 1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Application not found' });
    }
    const row = existing.rows[0];
    const upd = await db.query(
      `UPDATE franchise_onboarding SET
        franchise_name = COALESCE(NULLIF($1, ''), franchise_name),
        legal_name = COALESCE($2, legal_name),
        business_type = COALESCE($3, business_type),
        registration_number = COALESCE($4, registration_number),
        gst_number = COALESCE($5, gst_number),
        pan_number = COALESCE($6, pan_number),
        business_email = COALESCE($7, business_email),
        contact_number = COALESCE($8, contact_number),
        city = COALESCE($9, city),
        state = COALESCE($10, state),
        owner_name = COALESCE($11, owner_name),
        owner_email = COALESCE($12, owner_email),
        owner_mobile = COALESCE($13, owner_mobile),
        selected_zones = COALESCE($14::jsonb, selected_zones),
        subscription_plan_id = COALESCE($15, subscription_plan_id),
        documents = COALESCE($16::jsonb, documents),
        step_data = COALESCE($17::jsonb, step_data),
        updated_at = NOW()
      WHERE id = $18
      RETURNING *`,
      [
        clean(b.franchise_name),
        b.legal_name !== undefined ? clean(b.legal_name) : null,
        b.business_type !== undefined ? clean(b.business_type) : null,
        b.registration_number !== undefined ? clean(b.registration_number) : null,
        b.gst_number !== undefined ? clean(b.gst_number).toUpperCase() : null,
        b.pan_number !== undefined ? clean(b.pan_number).toUpperCase() : null,
        b.business_email !== undefined ? clean(b.business_email) : null,
        b.contact_number !== undefined ? clean(b.contact_number) : null,
        b.city !== undefined ? clean(b.city) : null,
        b.state !== undefined ? clean(b.state) : null,
        b.owner_name !== undefined ? clean(b.owner_name) : null,
        b.owner_email !== undefined ? clean(b.owner_email) : null,
        b.owner_mobile !== undefined ? clean(b.owner_mobile) : null,
        b.selected_zones ? JSON.stringify(b.selected_zones) : null,
        b.subscription_plan_id ? parseInt(b.subscription_plan_id) : null,
        b.documents ? JSON.stringify(b.documents) : null,
        b.step_data ? JSON.stringify(b.step_data) : null,
        row.id,
      ]
    );
    res.json({ status: 'success', data: upd.rows[0] });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/franchise-onboarding/:id/submit
router.post('/:id/submit', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const upd = await db.query(
      `UPDATE franchise_onboarding SET status = 'Submitted', submitted_at = NOW(), updated_at = NOW()
       WHERE (id::text = $1 OR application_no = $1) AND status IN ('Draft', 'Rejected')
       RETURNING *`,
      [id]
    );
    if (upd.rows.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Draft application not found or already submitted' });
    }
    res.json({ status: 'success', message: 'Application submitted for review', data: upd.rows[0] });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/franchise-onboarding/:id/approve - Atomic transaction creating Franchise, Owner link, Zones & Subscription
router.post('/:id/approve', requireAdmin, async (req, res) => {
  const client = await db.getClient();
  try {
    await client.query('BEGIN');
    const appRes = await client.query(
      'SELECT * FROM franchise_onboarding WHERE id::text = $1 OR application_no = $1 FOR UPDATE',
      [req.params.id]
    );
    if (appRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ status: 'error', message: 'Onboarding application not found' });
    }
    const app = appRes.rows[0];
    if (app.status === 'Approved' && app.franchise_id) {
      await client.query('ROLLBACK');
      return res.status(409).json({ status: 'error', message: 'Application already approved' });
    }

    const stepData = typeof app.step_data === 'string' ? JSON.parse(app.step_data || '{}') : (app.step_data || {});
    const zonesArr = Array.isArray(app.selected_zones) ? app.selected_zones : [];
    const primaryZone = zonesArr[0]?.name || zonesArr[0] || stepData.zone || 'Gotri Zone';

    // 1. Duplicate check on franchises
    const dupCheck = await client.query(
      `SELECT id FROM franchises WHERE LOWER(name) = LOWER($1) OR ($2 <> '' AND mobile = $2) LIMIT 1`,
      [app.franchise_name, clean(app.contact_number || app.owner_mobile)]
    );
    if (dupCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ status: 'error', message: 'A franchise with this name or contact already exists.' });
    }

    // 2. Link or create owner user without duplicates
    let ownerUserId = null;
    const ownerEmail = clean(app.owner_email || app.business_email);
    const ownerMob = clean(app.owner_mobile || app.contact_number);
    if (ownerEmail || ownerMob) {
      const uRes = await client.query(
        `SELECT id FROM users WHERE ($1 <> '' AND LOWER(email) = LOWER($1)) OR ($2 <> '' AND mobile = $2) LIMIT 1`,
        [ownerEmail, ownerMob]
      );
      if (uRes.rows.length > 0) {
        ownerUserId = uRes.rows[0].id;
      } else if (ownerEmail) {
        const newU = await client.query(
          `INSERT INTO users (name, email, mobile, role, zone, status, assigned_dashboard)
           VALUES ($1, $2, $3, 'Franchise Manager', $4, 'Active', 'Franchise Dashboard')
           RETURNING id`,
          [app.owner_name || app.franchise_name, ownerEmail, ownerMob || null, primaryZone]
        );
        ownerUserId = newU.rows[0].id;
      }
    }

    // 3. Resolve subscription plan
    let plan = null;
    if (app.subscription_plan_id) {
      const pRes = await client.query('SELECT * FROM franchise_subscription_plans WHERE id = $1', [app.subscription_plan_id]);
      plan = pRes.rows[0] || null;
    }
    if (!plan) {
      const pRes = await client.query("SELECT * FROM franchise_subscription_plans WHERE code = 'GROWTH' LIMIT 1");
      plan = pRes.rows[0] || { id: null, name: 'Growth Mobility', monthly_price: 24999, vehicle_limit: 100, user_limit: 20, zone_limit: 5, features: [] };
    }

    const code = `FR-${clean(app.city || 'EVG').slice(0, 4).toUpperCase()}-${Date.now().toString().slice(-4)}`;
    const frRes = await client.query(
      `INSERT INTO franchises (
        code, name, legal_name, business_type, registration_number, gst_number, pan_number,
        owner_name, email, mobile, alternate_mobile, website, hub_address, city, state, country, pincode,
        zone, owner_user_id, owner_alternate_mobile, owner_address, owner_kyc_status,
        subscription_plan_id, subscription_plan_name, subscription_status, subscription_start,
        subscription_expiry, billing_cycle, status, approval_status, approved_by, approved_at
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,'Active',CURRENT_DATE,CURRENT_DATE + INTERVAL '30 days',$25,'Active','Approved',$26,NOW()
      ) RETURNING *`,
      [
        code, app.franchise_name, app.legal_name, app.business_type || 'LLP / Pvt Ltd', app.registration_number,
        app.gst_number, app.pan_number, app.owner_name || 'Owner', ownerEmail || null,
        ownerMob || '0000000000', clean(stepData.alternate_mobile) || null, clean(stepData.website) || null,
        clean(stepData.hub_address || app.city || 'Main Hub'), clean(app.city || 'Vadodara'),
        clean(app.state || 'Gujarat'), clean(stepData.country || 'India'), clean(stepData.pincode) || null,
        primaryZone, ownerUserId, clean(stepData.owner_alternate_mobile) || null, clean(stepData.owner_address) || null,
        clean(stepData.owner_kyc_status || 'Verified'), plan.id || null, plan.name,
        clean(stepData.billing_cycle || 'monthly'), req.user?.name || req.userId || 'Super Admin',
      ]
    );
    const franchise = frRes.rows[0];

    if (ownerUserId) {
      await client.query('UPDATE users SET franchise_id = $1 WHERE id = $2', [franchise.id, ownerUserId]);
    }

    // 4. Assign zones
    for (let i = 0; i < zonesArr.length; i++) {
      const zName = typeof zonesArr[i] === 'string' ? zonesArr[i] : zonesArr[i].name;
      const zId = typeof zonesArr[i] === 'object' ? zonesArr[i].id : null;
      if (!zName) continue;
      await client.query(
        `INSERT INTO franchise_zone_assignments (franchise_id, zone_id, zone_name, is_primary, status, assigned_by)
         VALUES ($1, $2, $3, $4, 'Active', $5)`,
        [franchise.id, zId, zName, i === 0, req.user?.name || 'Super Admin']
      );
    }

    // 5. Create subscription record
    await client.query(
      `INSERT INTO franchise_subscriptions (
        franchise_id, plan_id, plan_name, billing_cycle, price, vehicle_limit, user_limit, zone_limit,
        features, status, start_date, next_billing_date, expiry_date
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,'Active',CURRENT_DATE,CURRENT_DATE + INTERVAL '30 days',CURRENT_DATE + INTERVAL '30 days')`,
      [
        franchise.id, plan.id || null, plan.name, clean(stepData.billing_cycle || 'monthly'),
        parseFloat(plan.monthly_price || 0), parseInt(plan.vehicle_limit || 100),
        parseInt(plan.user_limit || 20), parseInt(plan.zone_limit || 5),
        JSON.stringify(plan.features || []),
      ]
    );

    // 6. Update onboarding status
    await client.query(
      `UPDATE franchise_onboarding SET status = 'Approved', franchise_id = $1, reviewed_by = $2, reviewed_at = NOW(), updated_at = NOW()
       WHERE id = $3`,
      [franchise.id, req.user?.name || 'Super Admin', app.id]
    );

    await client.query(
      `INSERT INTO audit_logs (action, module, entity_id, details, user_name, created_at)
       VALUES ('franchise_onboarding_approved', 'Franchise', $1, $2::jsonb, $3, NOW())`,
      [franchise.id, JSON.stringify({ application_no: app.application_no, code: franchise.code }), req.user?.name || 'Super Admin']
    ).catch(() => {});

    await client.query('COMMIT');
    res.json({ status: 'success', message: 'Franchise onboarding approved and tenant activated', data: franchise });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Approve onboarding error:', err);
    res.status(500).json({ status: 'error', message: err.message });
  } finally {
    client.release();
  }
});

// POST /api/franchise-onboarding/:id/reject
router.post('/:id/reject', requireAdmin, async (req, res) => {
  try {
    const { reason } = req.body || {};
    const upd = await db.query(
      `UPDATE franchise_onboarding
       SET status = 'Rejected', review_notes = $1, reviewed_by = $2, reviewed_at = NOW(), updated_at = NOW()
       WHERE id::text = $3 OR application_no = $3
       RETURNING *`,
      [clean(reason) || 'Rejected during review', req.user?.name || 'Super Admin', req.params.id]
    );
    if (upd.rows.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Application not found' });
    }
    res.json({ status: 'success', message: 'Onboarding application rejected', data: upd.rows[0] });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

module.exports = router;
