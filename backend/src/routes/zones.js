const express = require('express');
const router = express.Router();
const db = require('../db');
const { getCache, setCache, delByPattern } = require('../redis');
const { calculateRentalPrice } = require('../utils/pricingCalculator');

// Ensure zone schema columns exist
(async () => {
  try {
    await db.query('ALTER TABLE zones ADD COLUMN IF NOT EXISTS phone VARCHAR(50) DEFAULT \'+91 98765 43210\'');
    await db.query('ALTER TABLE zones ADD COLUMN IF NOT EXISTS open_time VARCHAR(20) DEFAULT \'06:00 AM\'');
    await db.query('ALTER TABLE zones ADD COLUMN IF NOT EXISTS close_time VARCHAR(20) DEFAULT \'11:00 PM\'');
    await db.query('ALTER TABLE zones ADD COLUMN IF NOT EXISTS is_24_hours BOOLEAN DEFAULT false');
    await db.query('ALTER TABLE zones ALTER COLUMN image_url TYPE TEXT');
  } catch (e) {
    console.error('Migration error for zones columns:', e);
  }
})();

const MOCK_ZONES = [
  {
    id: 1,
    name: 'Manjalpur Zone - Vadodara',
    code: 'ZONE-MJ-001',
    locality: 'Manjalpur',
    city: 'Vadodara',
    address: 'Manjalpur, Vadodara, Gujarat',
    phone: '+91 8980966677',
    lat: 22.2684,
    lng: 73.1952,
    image_url: '',
    center: { lat: 22.2684, lng: 73.1952 },
    points: [{ lat: 22.2684, lng: 73.1952 }],
    pricing: {
      pricingModel: 'Package Based',
      packages: [
        { id: 1, name: '3 Days City Pass', model: 'Evegah City', duration: 3, price: 899, deposit: 1000 },
        { id: 2, name: '5 Days City Pass', model: 'Evegah City', duration: 5, price: 1399, deposit: 1000 },
        { id: 3, name: '7 Days City Pass', model: 'Evegah City', duration: 7, price: 1899, deposit: 1500 },
        { id: 4, name: '10 Days City Pass', model: 'Evegah City', duration: 10, price: 2499, deposit: 2000 }
      ],
      modelPackages: {
        'Evegah City': [
          { id: 101, name: '3 Days City Pass', model: 'Evegah City', duration: 3, price: 899, deposit: 1000 },
          { id: 102, name: '5 Days City Pass', model: 'Evegah City', duration: 5, price: 1399, deposit: 1000 },
          { id: 103, name: '7 Days City Pass', model: 'Evegah City', duration: 7, price: 1899, deposit: 1500 },
          { id: 104, name: '10 Days City Pass', model: 'Evegah City', duration: 10, price: 2499, deposit: 2000 }
        ],
        'Evegah Mink': [
          { id: 201, name: '3 Days Cargo Pass', model: 'Evegah Mink', duration: 3, price: 1199, deposit: 1500 },
          { id: 202, name: '7 Days Cargo Pass', model: 'Evegah Mink', duration: 7, price: 2499, deposit: 2000 },
          { id: 203, name: '15 Days Cargo Pass', model: 'Evegah Mink', duration: 15, price: 4499, deposit: 2500 }
        ],
        'Evegah Pro': [
          { id: 301, name: '3 Days Pro Speed Pass', model: 'Evegah Pro', duration: 3, price: 1499, deposit: 2000 },
          { id: 302, name: '7 Days Pro Speed Pass', model: 'Evegah Pro', duration: 7, price: 2999, deposit: 2500 }
        ],
        'Evegah Fly': [
          { id: 401, name: '3 Days Moped Pass', model: 'Evegah Fly', duration: 3, price: 699, deposit: 800 },
          { id: 402, name: '7 Days Moped Pass', model: 'Evegah Fly', duration: 7, price: 1399, deposit: 1000 }
        ]
      }
    }
  },
  {
    id: 2,
    name: 'Gotri Zone',
    code: 'ZONE-GT-002',
    locality: 'Gotri',
    city: 'Vadodara',
    address: 'Gotri Main Road, Vadodara, Gujarat',
    phone: '+91 98765 43210',
    lat: 22.3168,
    lng: 73.1415,
    image_url: '',
    center: { lat: 22.3168, lng: 73.1415 },
    points: [{ lat: 22.3168, lng: 73.1415 }],
    pricing: {
      pricingModel: 'Package Based',
      packages: [
        { id: 1, name: '3 Days City Pass', model: 'Evegah City', duration: 3, price: 899, deposit: 1000 },
        { id: 2, name: '5 Days City Pass', model: 'Evegah City', duration: 5, price: 1399, deposit: 1000 },
        { id: 3, name: '7 Days City Pass', model: 'Evegah City', duration: 7, price: 1899, deposit: 1500 },
        { id: 4, name: '10 Days City Pass', model: 'Evegah City', duration: 10, price: 2499, deposit: 2000 }
      ],
      modelPackages: {
        'Evegah City': [
          { id: 101, name: '3 Days City Pass', model: 'Evegah City', duration: 3, price: 899, deposit: 1000 },
          { id: 102, name: '5 Days City Pass', model: 'Evegah City', duration: 5, price: 1399, deposit: 1000 },
          { id: 103, name: '7 Days City Pass', model: 'Evegah City', duration: 7, price: 1899, deposit: 1500 },
          { id: 104, name: '10 Days City Pass', model: 'Evegah City', duration: 10, price: 2499, deposit: 2000 }
        ],
        'Evegah Mink': [
          { id: 201, name: '3 Days Cargo Pass', model: 'Evegah Mink', duration: 3, price: 1199, deposit: 1500 },
          { id: 202, name: '7 Days Cargo Pass', model: 'Evegah Mink', duration: 7, price: 2499, deposit: 2000 },
          { id: 203, name: '15 Days Cargo Pass', model: 'Evegah Mink', duration: 15, price: 4499, deposit: 2500 }
        ],
        'Evegah Pro': [
          { id: 301, name: '3 Days Pro Speed Pass', model: 'Evegah Pro', duration: 3, price: 1499, deposit: 2000 },
          { id: 302, name: '7 Days Pro Speed Pass', model: 'Evegah Pro', duration: 7, price: 2999, deposit: 2500 }
        ],
        'Evegah Fly': [
          { id: 401, name: '3 Days Moped Pass', model: 'Evegah Fly', duration: 3, price: 699, deposit: 800 },
          { id: 402, name: '7 Days Moped Pass', model: 'Evegah Fly', duration: 7, price: 1399, deposit: 1000 }
        ]
      }
    }
  },
  {
    id: 3,
    name: 'Aatapi Zone',
    code: 'ZONE-AT-003',
    locality: 'Ajwa Road',
    city: 'Vadodara',
    address: 'Evegah Aatapi Wonderland, Ajwa Rd, Vadodara',
    phone: '+91 8980966098',
    lat: 22.3615,
    lng: 73.3524,
    image_url: '',
    center: { lat: 22.3615, lng: 73.3524 },
    points: [{ lat: 22.3615, lng: 73.3524 }],
    pricing: {
      pricingModel: 'Hourly Based',
      hourlyPricing: [{ id: 1, model: 'Evegah City', basePrice: 80, extraPrice: 10 }],
      packages: [
        { id: 1, name: 'Day Pass', duration: 1, price: 350 },
        { id: 2, name: 'Weekend Pass', duration: 2, price: 650 }
      ]
    }
  },
  {
    id: 4,
    name: 'KPGU Zone',
    code: 'ZONE-KPG-004',
    locality: 'KPGU Campus',
    city: 'Vadodara',
    address: 'KPGU, Manjalpur, Vadodara, Gujarat',
    phone: '+91 98765 43210',
    lat: 22.2510,
    lng: 73.2140,
    image_url: '',
    center: { lat: 22.2510, lng: 73.2140 },
    points: [{ lat: 22.2510, lng: 73.2140 }],
    pricing: {
      pricingModel: 'Package Based',
      packages: [
        { id: 1, name: '3 Days Starter', duration: 3, price: 799 },
        { id: 2, name: '7 Days Value', duration: 7, price: 1699 }
      ]
    }
  },
  {
    id: 5,
    name: 'Moti Daman Zone',
    code: 'ZONE-DMN-005',
    locality: 'Moti Daman',
    city: 'Daman',
    address: 'Moti Daman, Daman, Dadra Nagar & Haveli',
    phone: '+91 98765 43210',
    lat: 20.4075,
    lng: 72.8335,
    image_url: '',
    center: { lat: 20.4075, lng: 72.8335 },
    points: [{ lat: 20.4075, lng: 72.8335 }],
    pricing: {
      pricingModel: 'Hourly Based',
      packages: [
        { id: 1, name: 'Coastal Day Pass', duration: 1, price: 450 },
        { id: 2, name: 'Beach Weekend 3D', duration: 3, price: 1199 }
      ]
    }
  }
];

// Helper to identify maintenance service centers
const isServiceCenter = (z) => {
  const t = (z.type || '').toLowerCase();
  const n = (z.name || '').toLowerCase();
  return t.includes('service') || t.includes('maintenance') || n.includes('service center');
};

// GET /api/zones
router.get('/', async (req, res) => {
  const { type, context } = req.query;
  const cacheKey = `zones:list:${type || 'default'}:${context || 'all'}`;

  const cached = await getCache(cacheKey);
  if (cached) {
    return res.json(cached);
  }

  try {
    const result = await db.query('SELECT * FROM zones ORDER BY created_at DESC');
    const rows = result.rows && result.rows.length > 0 ? result.rows : MOCK_ZONES;

    let finalData;
    if (type === 'service' || type === 'maintenance') {
      // Return exclusively maintenance service centers
      finalData = rows.filter(z => isServiceCenter(z));
    } else if (type === 'all') {
      // Return all zones including service centers (for zone management admin)
      finalData = rows;
    } else {
      // By default (and for operational, registration, and rider mobile app):
      // Evegah Service Center must NEVER be visible
      finalData = rows.filter(z => !isServiceCenter(z));
    }

    let bikeCountsMap = {};
    try {
      const bikeCountsRes = await db.query("SELECT zone, COUNT(*)::int as count FROM vehicles WHERE LOWER(vehicle_status) = 'available' GROUP BY zone");
      bikeCountsRes.rows.forEach(r => {
        if (r.zone) bikeCountsMap[r.zone.trim().toLowerCase()] = r.count;
      });
    } catch (_) {}

    finalData = finalData.map(z => {
      const zNameKey = (z.name || '').trim().toLowerCase();
      const bikeCount = bikeCountsMap[zNameKey] || 0;
      return {
        ...z,
        bike_count: bikeCount,
        available_vehicles: bikeCount
      };
    });

    const payload = {
      status: 'success',
      data: finalData
    };
    await setCache(cacheKey, payload, 60);
    res.json(payload);
  } catch (err) {
    console.warn('Failed to get zones from DB, returning MOCK_ZONES fallback:', err.message);
    let finalData;
    if (type === 'service' || type === 'maintenance') {
      finalData = MOCK_ZONES.filter(z => isServiceCenter(z));
    } else if (type === 'all') {
      finalData = MOCK_ZONES;
    } else {
      finalData = MOCK_ZONES.filter(z => !isServiceCenter(z));
    }

    const payload = {
      status: 'success',
      data: finalData
    };
    await setCache(cacheKey, payload, 60);
    res.json(payload);
  }
});

// GET /api/zones/pricing?zone=Daman%20SF&channel=registration|rider_app|all
router.get('/pricing', async (req, res) => {
  try {
    const { zone, zone_id, channel } = req.query;
    const isVisibleForChannel = (item) => {
      const vis = (item && (item.visibility || item.channel)) || 'both';
      if (!channel || channel === 'all' || vis === 'both') return true;
      return vis === channel;
    };
    let query = 'SELECT * FROM zones WHERE 1=1';
    const params = [];
    if (zone_id) {
      params.push(zone_id);
      query += ' AND id = $' + params.length + ' LIMIT 1';
    } else if (zone) {
      const zTrim = zone.trim();
      params.push('%' + zTrim + '%');
      params.push(zTrim);
      query += ' AND name ILIKE $1 ORDER BY (LOWER(TRIM(name)) = LOWER(TRIM($2))) DESC, LENGTH(name) ASC, id ASC LIMIT 1';
    } else {
      query += ' LIMIT 1';
    }

    const result = await db.query(query, params);
    if (result.rows.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Zone not found'
      });
    }

    const z = result.rows[0];
    let pricingObj = typeof z.pricing === 'string' ? JSON.parse(z.pricing) : (z.pricing || {});

    let packages = [];

    // 1. Map minute pricing options
    if (Array.isArray(pricingObj.minutePricing) && pricingObj.minutePricing.length > 0) {
      pricingObj.minutePricing.forEach((m, idx) => {
        if (m.status !== false && isVisibleForChannel(m)) {
          const rate = parseFloat(m.ratePerMinute || 0);
          const unlock = parseFloat(m.unlockFee || 0);
          const minMins = parseInt(m.minMinutes || 10, 10);
          const minBaseRent = unlock + (rate * minMins);
          packages.push({
            id: m.id ? `minute_${m.id}` : `minute_${idx + 1}`,
            name: `${m.model || 'Standard EV'} Minute Pass (₹${rate.toFixed(2)}/min)`,
            pricing_type: 'Minute',
            rate_type: 'minute',
            duration: 1,
            duration_days: 1,
            duration_hours: 1,
            duration_minutes: minMins,
            rate_per_minute: rate,
            unlock_fee: unlock,
            min_minutes: minMins,
            price: minBaseRent,
            base_fare: minBaseRent,
            deposit: parseFloat(m.deposit !== undefined && m.deposit !== null ? m.deposit : 0),
            deposit_amount: parseFloat(m.deposit !== undefined && m.deposit !== null ? m.deposit : 0),
            model: m.model,
            visibility: m.visibility || m.channel || 'both',
            is_minute: true
          });
        }
      });
    }

    // 2. Map hourly pricing options
    if (Array.isArray(pricingObj.hourlyPricing) && pricingObj.hourlyPricing.length > 0) {
      pricingObj.hourlyPricing.forEach((h, idx) => {
        if (h.status !== false && isVisibleForChannel(h)) {
          packages.push({
            id: h.id ? `hourly_${h.id}` : `hourly_${idx + 1}`,
            name: `${h.model || 'Standard EV'} Hourly (${h.roundingRule || 'Per Hour'})`,
            pricing_type: 'Hourly',
            rate_type: 'hourly',
            duration: 1,
            duration_days: 1,
            duration_hours: 1,
            price: parseFloat(h.basePrice || 0),
            base_fare: parseFloat(h.basePrice || 0),
            extra_price: parseFloat(h.extraPrice || 0),
            deposit: parseFloat(h.deposit !== undefined && h.deposit !== null ? h.deposit : 0),
            deposit_amount: parseFloat(h.deposit !== undefined && h.deposit !== null ? h.deposit : 0),
            model: h.model,
            roundingRule: h.roundingRule,
            visibility: h.visibility || h.channel || 'both',
            is_hourly: true
          });
        }
      });
    }

    // 3. Map multi-day / package pricing options
    if (Array.isArray(pricingObj.packages) && pricingObj.packages.length > 0) {
      pricingObj.packages.forEach((p, idx) => {
        if (!isVisibleForChannel(p)) return;
        const pNameLow = String(p.name || p.title || '').toLowerCase();
        const isHalfDay = pNameLow.includes('half day') || pNameLow.includes('half-day') || pNameLow.includes('12 hour') || pNameLow.includes('12h');
        const rawDur = parseFloat(p.duration || p.duration_days || 0);
        const days = isHalfDay ? 0.5 : (rawDur > 0 ? rawDur : 1);
        const hours = p.duration_hours ? parseFloat(p.duration_hours) : (isHalfDay ? 12 : days * 24);
        packages.push({
          id: p.id || `pkg_${idx + 1}`,
          name: p.name || p.title || (days === 0.5 ? 'Half Day Pass' : `${days} Day Pass`),
          pricing_type: 'Package',
          rate_type: 'package',
          duration: days,
          duration_days: days,
          duration_hours: hours,
          price: parseFloat(p.price || p.base_fare || 0),
          base_fare: parseFloat(p.price || p.base_fare || 0),
          deposit: parseFloat(p.deposit !== undefined && p.deposit !== null ? p.deposit : (pricingObj.securityDeposit || 0)),
          deposit_amount: parseFloat(p.deposit !== undefined && p.deposit !== null ? p.deposit : (pricingObj.securityDeposit || 0)),
          model: p.model || 'All Models',
          visibility: p.visibility || p.channel || 'both'
        });
      });
    }

    const defaultDeposit = packages.length > 0 ? packages[0].deposit_amount : parseFloat(pricingObj.securityDeposit || 0);

    res.json({
      status: 'success',
      data: {
        zone_id: z.id,
        zone_name: z.name,
        pricing_model: pricingObj.pricingModel || (pricingObj.pricingModels ? pricingObj.pricingModels.join(' & ') : 'Package & Hourly Based'),
        pricing_models: pricingObj.pricingModels || (pricingObj.pricingModel ? [pricingObj.pricingModel] : ['Package Based', 'Hourly Based']),
        minutePricing: pricingObj.minutePricing || [],
        hourlyPricing: pricingObj.hourlyPricing || [],
        packages: packages,
        security_deposit: defaultDeposit
      }
    });
  } catch (err) {
    console.error('Error fetching zone pricing:', err);
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/zones/calculate-price - Authoritative server-side rental price calculation
router.post('/calculate-price', async (req, res) => {
  try {
    const {
      zone,
      zone_id,
      model,
      packageId,
      packageName,
      rateType,
      startDateTime,
      returnDateTime,
      durationHours,
      durationDays,
      durationMinutes,
      couponCode,
      lateReturnMinutes,
    } = req.body || {};

    let query = 'SELECT * FROM zones WHERE 1=1';
    const params = [];
    if (zone_id) {
      params.push(zone_id);
      query += ' AND id = $' + params.length;
    } else if (zone) {
      params.push('%' + String(zone).trim() + '%');
      query += ' AND name ILIKE $' + params.length;
    }
    query += ' LIMIT 1';

    const result = await db.query(query, params);
    if (result.rows.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Zone not found for pricing calculation' });
    }

    const z = result.rows[0];
    const pricingObj = typeof z.pricing === 'string' ? JSON.parse(z.pricing || '{}') : (z.pricing || {});

    // Validate coupon discount on backend if couponCode provided
    let couponDiscount = Number(req.body.couponDiscount || 0);
    if (couponCode) {
      const cRes = await db.query(
        `SELECT * FROM coupons WHERE LOWER(code) = LOWER($1) AND LOWER(COALESCE(status, 'active')) = 'active' LIMIT 1`,
        [String(couponCode).trim()]
      ).catch(() => ({ rows: [] }));
      if (cRes.rows[0]) {
        const c = cRes.rows[0];
        const preCalc = calculateRentalPrice(pricingObj, {
          model, packageId, packageName, rateType, startDateTime, returnDateTime, durationHours, durationDays, durationMinutes,
        });
        if (c.discount_type === 'percent' || c.type === 'percent') {
          couponDiscount = Math.round((preCalc.subtotal * Number(c.discount_value || c.discount || 0)) / 100);
          if (c.max_discount_amount) couponDiscount = Math.min(couponDiscount, Number(c.max_discount_amount));
        } else {
          couponDiscount = Number(c.discount_value || c.discount || 0);
        }
      }
    }

    const breakdown = calculateRentalPrice(pricingObj, {
      model,
      packageId,
      packageName,
      rateType,
      startDateTime,
      returnDateTime,
      durationHours,
      durationDays,
      durationMinutes,
      couponDiscount,
      lateReturnMinutes,
    });

    return res.json({ status: 'success', data: breakdown });
  } catch (err) {
    console.error('Price calculation error:', err);
    return res.status(500).json({ status: 'error', message: 'Failed to calculate rental price' });
  }
});

router.post('/', async (req, res) => {
  await Promise.all([delByPattern('zones:*'), delByPattern('vehicles:*')]);
  const {
    name,
    code,
    country,
    state,
    city,
    locality,
    type,
    priority,
    status,
    timezone,
    description,
    start_date,
    end_date,
    max_vehicles,
    notes,
    map_link,
    points,
    address,
    image_url,
    image,
    banner,
    phone,
    open_time,
    close_time,
    is_24_hours,
    pricing
  } = req.body;

  const finalImage = image_url || image || banner || '';

  try {
    const result = await db.query(`
      INSERT INTO zones (name, code, country, state, city, locality, type, priority, status, timezone, description, start_date, end_date, max_vehicles, notes, map_link, points, address, image_url, phone, open_time, close_time, is_24_hours, pricing)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24)
      RETURNING *
    `, [name, code, country, state, city, locality, type, priority, status || 'active', timezone, description, start_date || null, end_date || null, max_vehicles || 0, notes, map_link, JSON.stringify(points), address || '', finalImage, phone || '+91 98765 43210', open_time || '06:00 AM', close_time || '11:00 PM', is_24_hours || false, JSON.stringify(pricing || {})]);

    res.json({
      status: 'success',
      message: 'Zone added successfully',
      data: result.rows[0]
    });
  } catch (err) {
    console.error('Failed to insert zone into DB:', err);
    res.status(500).json({
      status: 'error',
      message: err.message
    });
  }
});

// PUT /api/zones/:id (Edit zone)
router.put('/:id', async (req, res) => {
  await Promise.all([delByPattern('zones:*'), delByPattern('vehicles:*')]);
  const { id } = req.params;
  const {
    name,
    code,
    country,
    state,
    city,
    locality,
    type,
    priority,
    status,
    timezone,
    description,
    start_date,
    end_date,
    max_vehicles,
    notes,
    map_link,
    points,
    address,
    image_url,
    image,
    banner,
    phone,
    open_time,
    close_time,
    is_24_hours,
    pricing
  } = req.body;

  const finalImage = image_url || image || banner || '';

  try {
    const result = await db.query(`
      UPDATE zones 
      SET name = $1, code = $2, country = $3, state = $4, city = $5, locality = $6, type = $7, priority = $8, status = $9, timezone = $10, description = $11, start_date = $12, end_date = $13, max_vehicles = $14, notes = $15, map_link = $16, points = $17, address = $18, image_url = $19, phone = $20, open_time = $21, close_time = $22, is_24_hours = $23, pricing = $24
      WHERE id = $25
      RETURNING *
    `, [name, code, country, state, city, locality, type, priority, status || 'active', timezone, description, start_date || null, end_date || null, max_vehicles || 0, notes, map_link, JSON.stringify(points), address || '', finalImage, phone || '+91 98765 43210', open_time || '06:00 AM', close_time || '11:00 PM', is_24_hours || false, JSON.stringify(pricing || {}), id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Zone not found'
      });
    }

    res.json({
      status: 'success',
      message: 'Zone updated successfully',
      data: result.rows[0]
    });
  } catch (err) {
    console.error('Failed to update zone in DB:', err);
    res.status(500).json({
      status: 'error',
      message: err.message
    });
  }
});

// DELETE /api/zones/:id (Delete zone)
router.delete('/:id', async (req, res) => {
  await Promise.all([delByPattern('zones:*'), delByPattern('vehicles:*')]);
  const { id } = req.params;
  try {
    const result = await db.query('DELETE FROM zones WHERE id = $1 RETURNING *', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Zone not found'
      });
    }
    res.json({
      status: 'success',
      message: 'Zone deleted successfully'
    });
  } catch (err) {
    console.error('Failed to delete zone from DB:', err);
    res.status(500).json({
      status: 'error',
      message: err.message
    });
  }
});

module.exports = router;
