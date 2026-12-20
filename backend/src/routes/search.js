const express = require('express');
const router = express.Router();
const db = require('../db');

/**
 * GET /api/search?q=<query>&limit=5
 * Unified global search across authorized Riders, Vehicles, Reservations/Rides, Transactions, and Batteries.
 */
router.get('/', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (q.length < 2) {
      return res.json({
        status: 'success',
        query: q,
        results: { riders: [], vehicles: [], rides: [], transactions: [], batteries: [] },
      });
    }

    const limit = Math.min(Math.max(parseInt(req.query.limit) || 5, 1), 15);
    const pattern = `%${q}%`;

    // Enforce zone scoping for non-admin users if req.userZone is set
    const role = String(req.userRole || '').toLowerCase();
    const isGlobalRole = role.includes('super') || role === 'admin' || role === 'group admin';
    const userZone = !isGlobalRole && req.userZone && req.userZone !== 'All Zones' ? req.userZone.trim() : null;

    const [ridersRes, vehiclesRes, ridesRes, txRes, batRes] = await Promise.all([
      db.query(
        `SELECT id, rider_id, full_name, mobile, pickup_zone AS zone, ride_status
         FROM renters
         WHERE (full_name ILIKE $1 OR mobile ILIKE $1 OR rider_id ILIKE $1 OR ride_id ILIKE $1)
           ${userZone ? 'AND LOWER(COALESCE(pickup_zone, \'\')) = LOWER($3)' : ''}
         ORDER BY created_at DESC
         LIMIT $2`,
        userZone ? [pattern, limit, userZone] : [pattern, limit]
      ).catch(() => ({ rows: [] })),

      db.query(
        `SELECT id, code, registration_number, model, zone, vehicle_status
         FROM vehicles
         WHERE (code ILIKE $1 OR COALESCE(registration_number, '') ILIKE $1 OR COALESCE(model, '') ILIKE $1 OR COALESCE(renter_name, '') ILIKE $1)
           ${userZone ? 'AND LOWER(COALESCE(zone, \'\')) = LOWER($3)' : ''}
         ORDER BY created_at DESC
         LIMIT $2`,
        userZone ? [pattern, limit, userZone] : [pattern, limit]
      ).catch(() => ({ rows: [] })),

      db.query(
        `SELECT id, reservation_id, customer_name, mobile, vehicle_number, pickup_zone AS zone, status
         FROM reservations
         WHERE (reservation_id ILIKE $1 OR customer_name ILIKE $1 OR mobile ILIKE $1 OR COALESCE(vehicle_number, '') ILIKE $1)
           ${userZone ? 'AND LOWER(COALESCE(pickup_zone, \'\')) = LOWER($3)' : ''}
         ORDER BY created_at DESC
         LIMIT $2`,
        userZone ? [pattern, limit, userZone] : [pattern, limit]
      ).catch(() => ({ rows: [] })),

      db.query(
        `SELECT tx_id, rider_name, mobile, amount, status, purpose, created_at
         FROM payu_payments
         WHERE (tx_id ILIKE $1 OR COALESCE(rider_name, '') ILIKE $1 OR COALESCE(mobile, '') ILIKE $1 OR COALESCE(reservation_id, '') ILIKE $1)
           AND UPPER(status) IN ('SUCCESS', 'REFUNDED')
         ORDER BY created_at DESC
         LIMIT $2`,
        [pattern, limit]
      ).catch(() => ({ rows: [] })),

      db.query(
        `SELECT battery_id, serial_no, zone, status, soc
         FROM batteries
         WHERE (battery_id ILIKE $1 OR COALESCE(serial_no, '') ILIKE $1)
           ${userZone ? 'AND LOWER(COALESCE(zone, \'\')) = LOWER($3)' : ''}
         ORDER BY created_at DESC
         LIMIT $2`,
        userZone ? [pattern, limit, userZone] : [pattern, limit]
      ).catch(() => ({ rows: [] })),
    ]);

    res.json({
      status: 'success',
      query: q,
      results: {
        riders: ridersRes.rows,
        vehicles: vehiclesRes.rows,
        rides: ridesRes.rows,
        transactions: txRes.rows,
        batteries: batRes.rows,
      },
    });
  } catch (err) {
    console.error('Global search error:', err);
    res.status(500).json({ status: 'error', message: err.message });
  }
});

module.exports = router;
