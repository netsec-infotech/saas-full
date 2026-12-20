const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const db = require('../db');

// Load official Evegah logo once at startup as a base64 data URI so it always renders (local, prod, PDF/print)
let EVEGAH_LOGO_DATA_URI = '';
try {
  const candidates = [
    path.join(__dirname, '../../public/evegah_logo_clean.png'),
    path.join(__dirname, '../../public/assets/evegah_logo_clean.png'),
    path.join(__dirname, '../../../frontend/public/evegah_logo_clean.png'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      const buf = fs.readFileSync(p);
      EVEGAH_LOGO_DATA_URI = `data:image/png;base64,${buf.toString('base64')}`;
      break;
    }
  }
} catch (_) {}

function maskAadhaar(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length < 4) return raw ? 'XXXX XXXX' : '';
  return `XXXX XXXX ${digits.slice(-4)}`;
}

function escapeHtml(val) {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtDateTime(val) {
  if (!val) return '—';
  if (typeof val === 'string') {
    const ymd = val.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (ymd) return `${ymd[3]}/${ymd[2]}/${ymd[1]}`;
  }
  const d = new Date(val);
  if (isNaN(d.getTime())) return String(val);
  const iso = d.toISOString();
  const datePart = d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
  const isMidnight =
    iso.endsWith('00:00:00.000Z') ||
    iso.endsWith('18:30:00.000Z');
  if (isMidnight) {
    return datePart;
  }
  const istParts = d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  });
  if (istParts === '12:00 am' || istParts === '00:00') {
    return datePart;
  }
  return `${datePart}, ${istParts}`;
}

function computeDurationLabel(start, end, pkgName) {
  if (start && end) {
    const s = new Date(start);
    const e = new Date(end);
    if (!isNaN(s.getTime()) && !isNaN(e.getTime()) && e > s) {
      const mins = Math.round((e.getTime() - s.getTime()) / 60000);
      if (mins < 60) return `${mins} Min${mins !== 1 ? 's' : ''}`;
      const hrs = Math.round(mins / 60);
      if (hrs < 24) return `${hrs} Hour${hrs !== 1 ? 's' : ''}`;
      const days = Math.max(1, Math.round(hrs / 24));
      return `${days} Day${days !== 1 ? 's' : ''}`;
    }
  }
  return pkgName || 'Rental Plan';
}

// Helper to fetch receipt data for any booking, transaction, or payment ID
async function findReceiptData(identifier) {
  if (!identifier) return null;
  const cleanId = String(identifier).trim();

  // 0. Try finding in renters table (New Ride / Retain Ride bookings)
  try {
    const renterResult = await db.query(
      `SELECT r.*, COALESCE(v.evegah_model_name, v.vehicle_model, 'Evegah Smart EV') AS resolved_model
       FROM renters r
       LEFT JOIN vehicles v
         ON LOWER(TRIM(COALESCE(r.vehicle_id, ''))) = LOWER(TRIM(COALESCE(v.code, '')))
         OR LOWER(TRIM(COALESCE(r.vehicle_id, ''))) = LOWER(TRIM(COALESCE(v.registration_number, '')))
       WHERE r.id::text = $1 OR r.ride_id = $1 OR r.rider_id = $1
       LIMIT 1`,
      [cleanId]
    );
    if (renterResult.rows.length > 0) {
      const r = renterResult.rows[0];
      const baseRent = parseFloat(r.rent || 0);
      const deposit = parseFloat(r.deposit || 0);
      const addTime = parseFloat(r.additional_charges || 0);
      const extCharges = parseFloat(r.extension_charges || 0);
      const latePenalty = parseFloat(r.penalty_amount || 0);
      const exchangeCharges = parseFloat(r.exchange_charges || 0);
      const discount = parseFloat(r.discount || 0);
      const couponDiscount = parseFloat(r.coupon_discount || 0);
      const total = parseFloat(r.total || Math.max(0, baseRent + addTime + extCharges + latePenalty + exchangeCharges + deposit - discount - couponDiscount));
      const amountPaid = String(r.status || '').toLowerCase().includes('pending') ? 0 : total;
      const outstanding = Math.max(0, total - amountPaid);

      // Fetch captured rider digital signature if present
      let signatureUrl = null;
      const cleanMob = String(r.mobile || '').replace(/\D/g, '').slice(-10);
      const sigRes = await db.query(
        `SELECT url FROM documents
         WHERE (rider_id::text = $1 OR ($2 != '' AND mobile LIKE $3))
           AND LOWER(COALESCE(kind, '')) LIKE '%signature%'
         ORDER BY created_at DESC LIMIT 1`,
        [String(r.id), cleanMob, `%${cleanMob}%`]
      ).catch(() => ({ rows: [] }));
      if (sigRes.rows[0]?.url) signatureUrl = sigRes.rows[0].url;

      const rideIdUpper = String(r.ride_id || '').toUpperCase();
      const isRetain = rideIdUpper.includes('-RR-') || String(r.status || '').toLowerCase().includes('retain') || String(r.booking_source || '').toLowerCase().includes('retain');
      const isNewRideId = rideIdUpper.includes('-NR-');
      const isExtendRenter = !isNewRideId && !isRetain && String(r.status || '').toLowerCase().includes('extend');
      const notesStr = String(r.additional_notes || '');
      const carriedMatch = notesStr.match(/Deposit Carried Forward:\s*₹?([\d,.]+)/i);
      const isDepositAlreadyPaid = isRetain && (deposit === 0 || Boolean(carriedMatch) || notesStr.toLowerCase().includes('carry forward') || notesStr.toLowerCase().includes('already paid'));
      const carriedDepositVal = carriedMatch ? parseFloat(carriedMatch[1].replace(/,/g, '')) : 0;
      const payableDeposit = isDepositAlreadyPaid ? 0 : deposit;
      const computedNewTotal = isDepositAlreadyPaid
        ? Math.max(0, baseRent + addTime + extCharges + latePenalty + exchangeCharges - discount - couponDiscount)
        : Math.max(0, parseFloat(r.total || 0) || (baseRent + addTime + extCharges + latePenalty + exchangeCharges + payableDeposit - discount - couponDiscount));
      const finalAmountPaid = String(r.status || '').toLowerCase().includes('pending') ? 0 : computedNewTotal;
      const finalOutstanding = Math.max(0, computedNewTotal - finalAmountPaid);

      return {
        type: 'renter',
        receipt_kind: isRetain ? 'Retain Ride Receipt' : (isExtendRenter ? 'Extend Ride Receipt' : 'New Ride Booking Receipt'),
        receipt_category: isRetain ? 'retain' : (isExtendRenter ? 'extend' : 'new_ride'),
        invoice_no: r.ride_id || r.rider_id || `INV-${String(r.id).slice(-6)}`,
        ride_id: r.ride_id || r.rider_id || String(r.id),
        original_ride_id: r.rider_id || '',
        rider_id: r.rider_id || '',
        date: r.created_at || r.rental_start_date || new Date(),
        customer_name: r.rider_name || 'Evegah Rider',
        mobile: r.mobile || '',
        email: r.email || '',
        aadhaar_number: r.aadhaar_number || '',
        address: r.present_address || r.address || '',
        additional_notes: r.additional_notes || '',
        vehicle_model: r.resolved_model || 'Evegah Smart EV',
        vehicle_number: r.vehicle_id || 'EV-DEFAULT',
        battery_id: r.battery_id || '',
        plan: r.package_name || 'Rental Plan',
        pickup_zone: r.zone || 'Gotri Zone',
        pickup_time: (r.rental_start_date && !require('../utils/rideDateUtils').isBuggyMidnightOrOneThirtyIst(r.rental_start_date)) ? r.rental_start_date : r.created_at,
        drop_time: require('../utils/rideDateUtils').computePackageReturnDate((r.rental_start_date && !require('../utils/rideDateUtils').isBuggyMidnightOrOneThirtyIst(r.rental_start_date)) ? r.rental_start_date : r.created_at, r.package_name, r.return_date),
        actual_return_time: r.actual_return_date || null,
        duration_label: computeDurationLabel((r.rental_start_date && !require('../utils/rideDateUtils').isBuggyMidnightOrOneThirtyIst(r.rental_start_date)) ? r.rental_start_date : r.created_at, require('../utils/rideDateUtils').computePackageReturnDate((r.rental_start_date && !require('../utils/rideDateUtils').isBuggyMidnightOrOneThirtyIst(r.rental_start_date)) ? r.rental_start_date : r.created_at, r.package_name, r.return_date), r.package_name),
        fare: baseRent,
        additional_time_charges: addTime,
        extension_charges: extCharges,
        late_return_penalty: latePenalty,
        exchange_charges: exchangeCharges,
        discount,
        coupon_discount: couponDiscount,
        tax: 0,
        deposit: payableDeposit,
        deposit_already_paid: isDepositAlreadyPaid,
        carried_deposit: carriedDepositVal,
        total: computedNewTotal,
        amount_paid: finalAmountPaid,
        outstanding_amount: finalOutstanding,
        signature_url: signatureUrl,
        payment_mode: (r.payment_mode && r.payment_mode.toLowerCase() !== 'paid') ? r.payment_mode : (r.payment_method || 'Cash'),
        flexi_pickup: Boolean(r.flexi_pickup || r.is_flexi_pickup),
        flexi_drop: Boolean(r.flexi_drop || r.is_flexi_drop),
        flexi_pickup_address: r.flexi_pickup_address || '',
        flexi_drop_address: r.flexi_drop_address || '',
        payment_status: finalOutstanding > 0 ? 'Pending' : 'Paid',
        status: r.status || 'Active Ride',
      };
    }
  } catch (err) {
    console.warn('Receipt lookup renters error:', err.message);
  }

  // 1. Try finding in reservations table
  try {
    const resResult = await db.query(
      `SELECT * FROM reservations
       WHERE reservation_id = $1 OR id::text = $1 OR transaction_id = $1 OR cash_voucher_number = $1
       LIMIT 1`,
      [cleanId]
    );
    if (resResult.rows.length > 0) {
      const r = resResult.rows[0];
      const fare = parseFloat(r.fare || r.total_amount || 0);
      const deposit = parseFloat(r.deposit || r.deposit_amount || 0);
      const total = parseFloat(r.total_payable || (fare + deposit) || 0);
      const amountPaid = r.payment_status === 'Paid' ? total : 0;

      return {
        type: 'reservation',
        invoice_no: r.cash_voucher_number || r.transaction_id || r.reservation_id,
        ride_id: r.reservation_id,
        rider_id: r.rider_id || '',
        date: r.created_at || r.pickup_datetime || new Date(),
        customer_name: r.customer_name || 'Evegah Rider',
        mobile: r.mobile || '',
        email: r.email || '',
        aadhaar_number: r.aadhaar_number || '',
        address: r.address || '',
        additional_notes: r.return_notes || '',
        vehicle_model: r.vehicle_model || 'Evegah Smart EV',
        vehicle_number: r.vehicle_number || 'EV-DEFAULT',
        plan: `${r.package_type || 'Daily'} Plan`,
        pickup_zone: r.pickup_zone || 'Gotri Zone',
        pickup_time: r.pickup_datetime,
        drop_time: require('../utils/rideDateUtils').computePackageReturnDate(r.pickup_datetime, r.package_type, r.drop_datetime),
        actual_return_time: r.actual_return_datetime || null,
        duration_label: computeDurationLabel(r.pickup_datetime, require('../utils/rideDateUtils').computePackageReturnDate(r.pickup_datetime, r.package_type, r.drop_datetime), r.package_type),
        flexi_pickup: Boolean(r.flexi_pickup || r.is_flexi_pickup),
        flexi_drop: Boolean(r.flexi_drop || r.is_flexi_drop),
        flexi_pickup_address: r.flexi_pickup_address || '',
        flexi_drop_address: r.flexi_drop_address || '',
        fare,
        additional_time_charges: 0,
        extension_charges: 0,
        late_return_penalty: 0,
        exchange_charges: 0,
        discount: 0,
        coupon_discount: 0,
        tax: 0,
        deposit,
        total,
        amount_paid: amountPaid,
        outstanding_amount: Math.max(0, total - amountPaid),
        signature_url: null,
        payment_mode: r.payment_mode || r.payment_method || 'PayU India',
        payment_status: r.payment_status || 'Paid',
        status: r.status || 'Confirmed',
      };
    }
  } catch (err) {
    console.warn('Receipt lookup reservations error:', err.message);
  }

  // 1b. Try finding in payment_transactions table (Cash / Form / Gateway Transactions)
  try {
    const ptResult = await db.query(
      `SELECT pt.*, r.rider_id, r.ride_id, r.aadhaar_number, r.address, r.present_address,
              r.vehicle_id AS renter_vehicle_id, r.zone, r.package_name, r.rental_start_date, r.return_date,
              r.additional_notes, COALESCE(v.evegah_model_name, v.vehicle_model, 'Evegah Smart EV') AS resolved_model
       FROM payment_transactions pt
       LEFT JOIN renters r ON (pt.reference_id = r.id::text OR pt.reference_id = r.ride_id OR (pt.mobile IS NOT NULL AND pt.mobile = r.mobile))
       LEFT JOIN vehicles v ON LOWER(TRIM(COALESCE(r.vehicle_id, ''))) = LOWER(TRIM(COALESCE(v.code, '')))
       WHERE pt.transaction_id = $1 OR pt.reference_id = $1 OR pt.id::text = $1
       ORDER BY pt.created_at DESC LIMIT 1`,
      [cleanId]
    );
    if (ptResult.rows.length > 0) {
      const pt = ptResult.rows[0];
      const amt = parseFloat(pt.amount || 0);
      const isSuccess = String(pt.status || '').toUpperCase() === 'SUCCESS' || String(pt.status || '').toLowerCase() === 'paid';
      const purposeLower = String(pt.purpose || '').toLowerCase();
      const isExtend = purposeLower.includes('extend') || String(pt.transaction_id || '').startsWith('EXT-');
      const isRetain = purposeLower.includes('retain') || String(pt.transaction_id || '').startsWith('RET-');
      const isSwap = purposeLower.includes('swap') || String(pt.transaction_id || '').startsWith('SWP-');

      // Extract optional metadata encoded in purpose e.g. "Extend Ride (+2 Days) | Deposit Carried Forward: ₹1000"
      const depMatch = String(pt.purpose || '').match(/Deposit Carried Forward:\s*₹?([\d,.]+)/i);
      const carriedDeposit = depMatch ? parseFloat(depMatch[1].replace(/,/g, '')) : 0;
      const durMatch = String(pt.purpose || '').match(/\(([^)]+)\)/);
      const extDuration = durMatch ? durMatch[1] : 'Extension';

      return {
        type: 'transaction',
        receipt_kind: isSwap ? 'Battery Swap Receipt' : (isExtend ? 'Extend Ride Receipt' : (isRetain ? 'Retain Ride Receipt' : 'New Ride Booking Receipt')),
        receipt_category: isSwap ? 'batteryswap' : (isExtend ? 'extend' : (isRetain ? 'retain' : 'new_ride')),
        tx_id: pt.transaction_id,
        invoice_no: pt.transaction_id || `TXN-${pt.id}`,
        ride_id: pt.ride_id || pt.reference_id || pt.transaction_id,
        original_ride_id: pt.ride_id || pt.reference_id || '',
        rider_id: pt.rider_id || '',
        date: pt.created_at || new Date(),
        customer_name: pt.customer_name || 'Evegah Rider',
        mobile: pt.mobile || '',
        email: '',
        aadhaar_number: pt.aadhaar_number || '',
        address: pt.present_address || pt.address || '',
        additional_notes: pt.additional_notes || '',
        vehicle_model: pt.resolved_model || 'Evegah Smart EV',
        vehicle_number: pt.renter_vehicle_id || 'N/A',
        plan: pt.purpose || pt.package_name || 'Payment Transaction',
        payment_type: isSwap ? 'Battery Swap' : (isExtend ? 'Ride Extension' : (isRetain ? 'Retain Ride' : (pt.purpose || 'Rental Payment'))),
        pickup_zone: pt.zone || 'Assigned Zone',
        pickup_time: pt.rental_start_date || pt.created_at,
        drop_time: pt.return_date || null,
        actual_return_time: null,
        duration_label: isExtend ? extDuration : computeDurationLabel(pt.rental_start_date, pt.return_date, pt.purpose),
        fare: isExtend || isSwap ? 0 : amt,
        additional_time_charges: 0,
        extension_charges: isExtend ? amt : 0,
        swap_fee: isSwap ? amt : 0,
        late_return_penalty: 0,
        exchange_charges: 0,
        discount: 0,
        coupon_discount: 0,
        tax: 0,
        deposit: 0,
        deposit_already_paid: carriedDeposit > 0 || (isRetain && amt >= 0),
        carried_deposit: carriedDeposit,
        total: amt,
        amount_paid: isSuccess ? amt : 0,
        outstanding_amount: isSuccess ? 0 : amt,
        signature_url: null,
        payment_mode: pt.payment_method || 'Cash',
        payment_status: isSuccess ? 'Paid' : (pt.status || 'Pending'),
        status: pt.status || 'Success',
      };
    }
  } catch (err) {
    console.warn('Receipt lookup payment_transactions error:', err.message);
  }

  // 2. Try finding in battery_swaps table (BMS database)
  try {
    const queryFn = typeof db.bmsQuery === 'function' ? db.bmsQuery.bind(db) : db.query.bind(db);
    const swapRes = await queryFn(
      `SELECT * FROM battery_swaps
       WHERE swap_id = $1 OR id::text = $1 OR payment_ref = $1
       ORDER BY created_at DESC LIMIT 1`,
      [cleanId]
    );
    if (swapRes.rows.length > 0) {
      const s = swapRes.rows[0];
      const amt = parseFloat(s.amount || 0);
      const isFree = amt <= 0 || String(s.payment_mode || '').toLowerCase() === 'free';
      const isPayLater = String(s.payment_mode || '').toLowerCase().includes('later');
      return {
        type: 'batteryswap',
        receipt_kind: 'Battery Swap Receipt',
        receipt_category: 'batteryswap',
        invoice_no: s.swap_id || `SWP-${s.id}`,
        tx_id: s.payment_ref || s.swap_id || '',
        ride_id: s.swap_id || `SWP-${s.id}`,
        rider_id: '',
        date: s.created_at || new Date(),
        customer_name: s.rider_name || 'Evegah Rider',
        mobile: s.rider_mobile || '',
        email: '',
        aadhaar_number: '',
        address: '',
        additional_notes: s.notes || '',
        vehicle_model: 'Evegah Smart EV',
        vehicle_number: s.vehicle_number || 'N/A',
        old_battery_id: s.old_battery_id || '—',
        old_battery_soc: s.old_battery_soc ?? '—',
        new_battery_id: s.new_battery_id || '—',
        new_battery_soc: s.new_battery_soc ?? '—',
        operator: s.operator || 'Hub Technician',
        station: s.station || s.zone || 'Evegah Swap Station',
        swap_duration: s.duration || '—',
        swap_type: s.swap_type || (isFree ? 'Free Swap' : 'Standard Swap'),
        plan: s.swap_type || 'Battery Swap Service',
        pickup_zone: s.zone || s.station || 'Evegah Hub',
        pickup_time: s.created_at,
        drop_time: null,
        actual_return_time: null,
        duration_label: s.duration || 'Battery Exchange',
        fare: 0,
        swap_fee: amt,
        additional_time_charges: 0,
        extension_charges: 0,
        late_return_penalty: 0,
        exchange_charges: 0,
        discount: 0,
        coupon_discount: 0,
        tax: 0,
        deposit: 0,
        deposit_already_paid: false,
        carried_deposit: 0,
        total: amt,
        amount_paid: isFree || isPayLater ? 0 : amt,
        outstanding_amount: isPayLater ? amt : 0,
        signature_url: null,
        payment_mode: isFree ? 'Free Swap' : (s.payment_mode || 'Cash'),
        payment_status: isFree ? 'Free' : (isPayLater ? 'Pay Later' : 'Paid'),
        status: s.status || 'Completed',
      };
    }
  } catch (err) {
    console.warn('Receipt lookup battery_swaps error:', err.message);
  }

  // 3. Try finding in payu_payments table
  try {
    const payuResult = await db.query(
      `SELECT * FROM payu_payments WHERE tx_id = $1 OR payu_id = $1 LIMIT 1`,
      [cleanId]
    );
    if (payuResult.rows.length > 0) {
      const p = payuResult.rows[0];
      const amount = parseFloat(p.amount || 0);
      return {
        type: 'payu',
        invoice_no: p.tx_id,
        ride_id: p.reservation_id || p.tx_id,
        rider_id: '',
        date: p.created_at || new Date(),
        customer_name: p.rider_name || 'Evegah Rider',
        mobile: p.mobile || '',
        email: p.email || '',
        aadhaar_number: '',
        address: '',
        additional_notes: '',
        vehicle_model: 'Evegah Fleet Scooter',
        vehicle_number: 'N/A',
        plan: p.purpose || 'EV Ride Payment',
        pickup_zone: 'Vadodara Hub',
        pickup_time: p.created_at,
        drop_time: null,
        actual_return_time: null,
        duration_label: '—',
        fare: amount,
        additional_time_charges: 0,
        extension_charges: 0,
        late_return_penalty: 0,
        exchange_charges: 0,
        discount: 0,
        coupon_discount: 0,
        tax: 0,
        deposit: 0,
        total: amount,
        amount_paid: p.status === 'Success' ? amount : 0,
        outstanding_amount: p.status === 'Success' ? 0 : amount,
        signature_url: null,
        payment_mode: 'PayU India Secure Checkout',
        payment_status: p.status === 'Success' ? 'Paid' : p.status,
        status: p.status === 'Success' ? 'Completed' : p.status,
      };
    }
  } catch (err) {
    console.warn('Receipt lookup payu error:', err.message);
  }

  return null;
}

// GET /api/receipts/:id - Returns official printable HTML receipt or JSON
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  const isJson = req.query.format === 'json' || req.headers.accept?.includes('application/json');
  const showFullAadhaar = req.query.full_aadhaar === '1';
  const requestedType = String(req.query.type || '').toLowerCase();

  const data = await findReceiptData(id);

  if (!data) {
    if (isJson) {
      return res.status(404).json({ status: 'error', message: 'Invoice or Receipt not found' });
    }
    return res.status(404).send(`<!DOCTYPE html><html><head><meta charset="utf-8" /><title>Receipt Not Found</title></head><body style="font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#f8fafc;"><div style="background:#fff;padding:32px;border-radius:16px;text-align:center;box-shadow:0 4px 20px rgba(0,0,0,0.08);"><h2>Receipt Not Found</h2><p>No confirmed record for ID: <b>${escapeHtml(id)}</b></p><a href="javascript:window.history.back()">Go Back</a></div></body></html>`);
  }

  if (isJson) {
    return res.json({ status: 'success', data });
  }

  const formattedDate = fmtDateTime(data.date);
  const aadhaarDisplay = showFullAadhaar && data.aadhaar_number ? data.aadhaar_number : maskAadhaar(data.aadhaar_number);

  // Resolve exact receipt category (new_ride | retain | extend | exchange | batteryswap)
  let category = data.receipt_category || 'new_ride';
  if (['new_ride', 'new-ride', 'new', 'booking', 'ride', 'rental'].includes(requestedType)) category = 'new_ride';
  else if (['retain', 'retain-ride', 'retain_ride'].includes(requestedType)) category = 'retain';
  else if (['extend', 'extend-ride', 'extend_ride'].includes(requestedType)) category = 'extend';
  else if (['exchange', 'vehicle-exchange', 'vehicle_exchange'].includes(requestedType)) category = 'exchange';
  else if (['batteryswap', 'battery-swap', 'battery_swap', 'swap'].includes(requestedType)) category = 'batteryswap';

  // Unified Evegah Brand Theme: Logo Purple (#2A195C), Black (#111827), and Ash Gray (#64748B / #F3F4F6)
  const BRAND_THEME = {
    primary: '#2A195C',
    accent: '#111827',
    soft: '#F3F4F6',
    border: '#E5E7EB',
    gradient: 'linear-gradient(120deg, #2A195C 0%, #111827 100%)',
  };
  const THEMES = {
    new_ride: {
      badge: 'NEW RIDE BOOKING RECEIPT',
      subtitle: 'Official Vehicle Dispatch & Deposit Receipt',
      ...BRAND_THEME,
    },
    retain: {
      badge: 'RETAIN RIDE RECEIPT',
      subtitle: 'Ride Renewal & Continuation Receipt',
      ...BRAND_THEME,
    },
    extend: {
      badge: 'EXTEND RIDE RECEIPT',
      subtitle: 'Duration Extension Segment Receipt (Original Ride Billed Separately)',
      ...BRAND_THEME,
    },
    exchange: {
      badge: 'VEHICLE EXCHANGE RECEIPT',
      subtitle: 'Vehicle Replacement & Fleet Swap Receipt',
      ...BRAND_THEME,
    },
    batteryswap: {
      badge: 'BATTERY SWAP RECEIPT',
      subtitle: 'Battery Exchange & Hub Service Receipt',
      ...BRAND_THEME,
    },
  };
  const theme = THEMES[category] || THEMES.new_ride;

  const isSwapReceipt = category === 'batteryswap';
  const isExtendReceipt = category === 'extend';
  const isRetainReceipt = category === 'retain';
  const isExchangeReceipt = category === 'exchange';
  const exchangeOldVehicle = req.query.old_vehicle || data.old_vehicle_id || data.previous_vehicle || '—';
  const exchangeNewVehicle = req.query.new_vehicle || data.vehicle_number || '—';
  const exchangeReason = req.query.reason || data.exchange_reason || 'Operational / Maintenance Swap';
  const hasDepositAlreadyPaid = Boolean(
    data.deposit_already_paid ||
    (isExtendReceipt && (data.deposit || 0) <= 0) ||
    (isRetainReceipt && (data.deposit || 0) <= 0) ||
    Number(data.carried_deposit || 0) > 0
  );
  const carriedDepositAmt = Number(data.carried_deposit || 0);

  // Build charge rows strictly excluding carried-forward deposit from the total
  let chargeRows = [];
  if (isSwapReceipt) {
    const swapFee = Number(data.swap_fee ?? data.total ?? 0);
    chargeRows = [
      { label: `Battery Swap Service Fee (${data.swap_type || 'Standard Swap'})`, amount: swapFee, show: true, customVal: swapFee <= 0 ? 'FREE SWAP' : undefined },
      { label: 'Tax (GST)', amount: 0, show: true, customVal: 'Inclusive of GST' },
    ];
  } else if (isExtendReceipt) {
    const extAmt = Number(data.extension_charges || data.total || 0);
    chargeRows = [
      { label: `Extension Rental Charge (${data.duration_label || 'Extended Duration'})`, amount: extAmt, show: true },
      { label: 'Coupon Discount', amount: -Number(data.coupon_discount || 0), show: Number(data.coupon_discount || 0) > 0, isNeg: true },
      { label: 'Additional Security Deposit (New)', amount: Number(data.deposit || 0), show: Number(data.deposit || 0) > 0 },
      { label: 'Tax (GST)', amount: 0, show: true, customVal: 'Inclusive of GST' },
    ].filter(r => r.show);
  } else if (isExchangeReceipt) {
    const exFee = Number(data.exchange_charges || 0);
    chargeRows = [
      { label: `Vehicle Exchange (${exchangeOldVehicle} → ${exchangeNewVehicle})`, amount: exFee, show: true, customVal: exFee <= 0 ? 'NO EXTRA CHARGE' : undefined },
      { label: 'Tax (GST)', amount: 0, show: true, customVal: 'Inclusive of GST' },
    ];
  } else if (isRetainReceipt) {
    chargeRows = [
      { label: `Retain Ride Rental Charge (${data.plan || 'Retention Plan'})`, amount: Number(data.fare || 0), show: true },
      { label: 'Discount / Coupon', amount: -(Number(data.discount || 0) + Number(data.coupon_discount || 0)), show: (Number(data.discount || 0) + Number(data.coupon_discount || 0)) > 0, isNeg: true },
      { label: 'New Security Deposit', amount: Number(data.deposit || 0), show: Number(data.deposit || 0) > 0 },
      { label: 'Tax (GST)', amount: 0, show: true, customVal: 'Inclusive of GST' },
    ].filter(r => r.show);
  } else {
    chargeRows = [
      { label: `Base Rental Amount (${data.plan || 'Rental Plan'})`, amount: Number(data.fare || 0), show: true },
      { label: 'Additional Time Charges', amount: Number(data.additional_time_charges || 0), show: Number(data.additional_time_charges || 0) > 0 },
      { label: 'Extension Charges', amount: Number(data.extension_charges || 0), show: Number(data.extension_charges || 0) > 0 },
      { label: 'Late Return Penalty', amount: Number(data.late_return_penalty || 0), show: Number(data.late_return_penalty || 0) > 0 },
      { label: 'Exchange Charges', amount: Number(data.exchange_charges || 0), show: Number(data.exchange_charges || 0) > 0 },
      { label: 'Discount', amount: -Number(data.discount || 0), show: Number(data.discount || 0) > 0, isNeg: true },
      { label: 'Coupon Discount', amount: -Number(data.coupon_discount || 0), show: Number(data.coupon_discount || 0) > 0, isNeg: true },
      { label: 'Security Deposit (100% Refundable)', amount: Number(data.deposit || 0), show: Number(data.deposit || 0) > 0 },
      { label: 'Tax (GST)', amount: 0, show: true, customVal: 'Inclusive of GST' },
    ].filter(r => r.show);
  }

  // Strictly compute total WITHOUT carried-forward deposit
  const displayTotal = hasDepositAlreadyPaid && !isSwapReceipt
    ? Math.max(0, Number(data.total || 0))
    : Number(data.total || 0);
  const displayPaid = Number(data.amount_paid || 0);
  const displayOutstanding = Math.max(0, Number(data.outstanding_amount || 0));

  const logoHtml = EVEGAH_LOGO_DATA_URI
    ? `<img src="${EVEGAH_LOGO_DATA_URI}" alt="Evegah Logo" class="brand-logo" />`
    : `<div class="brand-fallback"><svg width="26" height="26" viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="${theme.primary}"/><path d="M20.5 7L11 20H17.5L15.5 29L25 16H18.5L20.5 7Z" fill="#10B981" stroke="#FFF" stroke-width="1.2" stroke-linejoin="round"/></svg></div>`;

  const whatsappText = encodeURIComponent(
    isSwapReceipt
      ? `Hello ${data.customer_name}, here is your official Evegah Battery Swap Receipt.\nSwap ID: ${data.invoice_no}\nVehicle: ${data.vehicle_number}\nReturned: ${data.old_battery_id} (${data.old_battery_soc}%)\nIssued: ${data.new_battery_id} (${data.new_battery_soc}%)\nAmount: ₹${displayTotal.toFixed(2)}\nSupport: 8980966376 / 18008898791`
      : `Hello ${data.customer_name}, here is your official Evegah ${theme.badge}.\nReceipt No: ${data.invoice_no}\nRide Ref: ${data.ride_id}\nVehicle: ${data.vehicle_model} (${data.vehicle_number})\nTotal Paid: ₹${displayPaid.toFixed(2)}${hasDepositAlreadyPaid ? '\nNote: Security deposit is already paid & carried forward (not added to this total).' : ''}\nSupport: 8980966376 / 18008898791`
  );

  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(theme.badge)} #${escapeHtml(data.invoice_no)} | Evegah Mobility Pvt. Ltd.</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    @page { size: A4; margin: 0mm; }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      color-adjust: exact !important;
    }
    html, body {
      width: 100%;
      min-height: 100vh;
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: #F1F5F9;
      color: #0F172A;
      -webkit-font-smoothing: antialiased;
    }
    body {
      padding: 0;
      display: flex;
      justify-content: center;
      align-items: flex-start;
    }
    .mono { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, monospace; }
    .receipt {
      background: #FFFFFF;
      width: 100%;
      max-width: 1020px;
      min-height: 100vh;
      overflow: hidden;
      box-shadow: 0 10px 40px rgba(15, 23, 42, 0.08);
      border-left: 1px solid #E2E8F0;
      border-right: 1px solid #E2E8F0;
      display: flex;
      flex-direction: column;
    }
    .accent-bar {
      background: ${theme.gradient};
      color: #FFFFFF;
      padding: 14px 28px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
    }
    .accent-bar-left { font-size: 12px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; }
    .accent-bar-sub { font-size: 11px; font-weight: 500; opacity: 0.9; margin-top: 2px; }
    .status-pill {
      background: rgba(255,255,255,0.18);
      border: 1px solid rgba(255,255,255,0.35);
      color: #FFFFFF;
      padding: 5px 12px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.04em;
    }
    .body-pad { padding: 26px 28px 28px; }
    .hdr {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      border-bottom: 1.5px solid #E2E8F0;
      padding-bottom: 18px;
      margin-bottom: 20px;
      flex-wrap: wrap;
    }
    .brand-wrap { display: flex; align-items: center; gap: 14px; }
    .brand-logo { height: 48px; width: auto; max-width: 150px; object-fit: contain; display: block; }
    .brand-fallback { width: 42px; height: 42px; display: flex; align-items: center; justify-content: center; border-radius: 10px; background: ${theme.soft}; }
    .company-name { font-size: 18px; font-weight: 800; color: ${theme.primary}; letter-spacing: -0.02em; }
    .tagline { font-size: 10.5px; font-weight: 700; color: #059669; text-transform: uppercase; letter-spacing: 0.08em; margin-top: 1px; }
    .contact-line { font-size: 11px; color: #64748B; margin-top: 4px; line-height: 1.45; }
    .rcpt-meta { text-align: right; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 10px 14px; min-width: 220px; }
    .rcpt-no { font-size: 12.5px; font-weight: 700; color: #0F172A; }
    .rcpt-dt { font-size: 11px; color: #475569; margin-top: 3px; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 18px; }
    .info-box {
      background: #FAFBFD; border: 1px solid #E2E8F0; border-radius: 12px; padding: 14px 16px;
    }
    .box-title {
      font-size: 10.5px; font-weight: 800; color: ${theme.primary}; text-transform: uppercase;
      letter-spacing: 0.07em; margin-bottom: 8px; border-bottom: 1px solid #E2E8F0; padding-bottom: 5px;
    }
    .kv { display: flex; justify-content: space-between; gap: 10px; font-size: 11.8px; padding: 3.5px 0; }
    .kv-l { color: #64748B; font-weight: 500; }
    .kv-v { font-weight: 700; color: #0F172A; text-align: right; }
    .swap-card {
      background: linear-gradient(135deg, #ECFDF5 0%, #FFFBEB 100%);
      border: 1.5px solid #A7F3D0;
      border-radius: 14px;
      padding: 16px 20px;
      margin-bottom: 18px;
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: center;
      gap: 14px;
    }
    .swap-side {
      background: #FFFFFF;
      border: 1px solid #E2E8F0;
      border-radius: 12px;
      padding: 12px 14px;
      text-align: center;
    }
    .swap-lbl { font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.07em; margin-bottom: 5px; }
    .swap-id { font-size: 15px; font-weight: 700; color: #0F172A; }
    .soc-pill {
      display: inline-block; margin-top: 6px; padding: 3px 10px; border-radius: 999px;
      font-size: 11px; font-weight: 800;
    }
    .soc-red { background: #FEE2E2; color: #DC2626; }
    .soc-green { background: #DCFCE7; color: #059669; }
    .swap-arrow { font-size: 24px; font-weight: 800; color: #059669; }
    .deposit-banner {
      background: #F0FDF4;
      border: 1.5px dashed #86EFAC;
      border-radius: 12px;
      padding: 12px 16px;
      margin-bottom: 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    .deposit-banner-title { font-size: 12px; font-weight: 800; color: #166534; }
    .deposit-banner-sub { font-size: 11px; color: #15803D; margin-top: 2px; line-height: 1.4; }
    .deposit-banner-tag {
      background: #DCFCE7; color: #166534; border: 1px solid #86EFAC;
      padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 800; white-space: nowrap;
    }
    table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 12.5px; border: 1px solid #E2E8F0; border-radius: 12px; overflow: hidden; }
    th {
      background: ${theme.soft}; color: ${theme.primary}; padding: 10px 14px; text-align: left;
      font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em;
      border-bottom: 1.5px solid ${theme.border};
    }
    th.amt, td.amt { text-align: right; }
    td { padding: 10px 14px; border-bottom: 1px solid #F1F5F9; font-weight: 500; }
    tr:last-child td { border-bottom: none; }
    .totals-wrap {
      background: ${theme.soft}; border: 1.5px solid ${theme.border}; border-radius: 12px; padding: 13px 16px; margin-bottom: 16px;
    }
    .tot-row { display: flex; justify-content: space-between; font-size: 12.5px; padding: 4px 0; color: #334155; font-weight: 600; }
    .tot-row.grand { font-size: 16px; font-weight: 800; color: ${theme.primary}; border-bottom: 1px dashed ${theme.border}; margin-bottom: 6px; padding-bottom: 8px; }
    .note-box {
      background: #FFFBEB; border: 1px solid #FDE68A; border-radius: 10px;
      padding: 11px 14px; font-size: 11.5px; color: #78350F; margin-bottom: 16px;
    }
    .sig-row {
      display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 16px;
      padding-top: 14px; border-top: 1px dashed #CBD5E1;
    }
    .sig-box {
      border: 1px solid #E2E8F0; border-radius: 10px; padding: 10px 14px; background: #FAFBFD;
      min-height: 78px; display: flex; flex-direction: column; justify-content: space-between;
    }
    .sig-img { max-height: 48px; max-width: 170px; object-fit: contain; }
    .sig-lbl { font-size: 10.5px; font-weight: 700; color: #64748B; border-top: 1px solid #E2E8F0; padding-top: 5px; margin-top: 6px; }
    .terms-footer {
      margin-top: 16px; padding-top: 12px; border-top: 1px solid #E2E8F0;
      font-size: 10.5px; color: #64748B; line-height: 1.55; text-align: center;
    }
    .actions { display: flex; gap: 10px; margin-top: 18px; flex-wrap: wrap; }
    .btn {
      flex: 1; min-width: 140px; padding: 11px 16px; border-radius: 10px; font-size: 12.5px; font-weight: 800;
      text-align: center; cursor: pointer; text-decoration: none; border: none; font-family: inherit;
    }
    .btn-primary { background: ${theme.primary}; color: #FFF; }
    .btn-green { background: #16A34A; color: #FFF; }
    .btn-sec { background: #F1F5F9; color: #334155; border: 1px solid #CBD5E1; }
    @media (max-width: 640px) {
      .grid-2, .sig-row, .swap-card { grid-template-columns: 1fr; }
      .swap-arrow { transform: rotate(90deg); text-align: center; }
      .rcpt-meta { text-align: left; width: 100%; }
    }
    body.pdf-mode {
      display: block !important;
      padding: 0 !important;
      margin: 0 !important;
      background: #FFFFFF !important;
    }
    .receipt.pdf-exporting {
      width: 794px !important;
      max-width: 794px !important;
      min-height: 0 !important;
      height: auto !important;
      margin: 0 !important;
      padding: 0 !important;
      box-shadow: none !important;
      border: none !important;
      border-radius: 0 !important;
      overflow: visible !important;
    }
    .receipt.pdf-exporting .accent-bar { padding: 14px 24px !important; }
    .receipt.pdf-exporting .body-pad { padding: 18px 24px 18px !important; }
    .receipt.pdf-exporting .hdr { padding-bottom: 12px !important; margin-bottom: 14px !important; }
    .receipt.pdf-exporting .grid-2 { gap: 12px !important; margin-bottom: 12px !important; }
    .receipt.pdf-exporting .info-box { padding: 11px 14px !important; }
    .receipt.pdf-exporting .kv { font-size: 11px !important; padding: 2.5px 0 !important; }
    .receipt.pdf-exporting .deposit-banner { padding: 10px 14px !important; margin-bottom: 12px !important; }
    .receipt.pdf-exporting table { margin-bottom: 12px !important; font-size: 11.5px !important; }
    .receipt.pdf-exporting th, .receipt.pdf-exporting td { padding: 8px 12px !important; }
    .receipt.pdf-exporting .totals-wrap { padding: 10px 14px !important; margin-bottom: 12px !important; }
    .receipt.pdf-exporting .note-box { padding: 9px 12px !important; margin-bottom: 12px !important; font-size: 10.5px !important; }
    .receipt.pdf-exporting .sig-row { margin-top: 12px !important; padding-top: 10px !important; gap: 12px !important; }
    .receipt.pdf-exporting .sig-box { min-height: 64px !important; padding: 8px 12px !important; }
    .receipt.pdf-exporting .terms-footer { margin-top: 10px !important; padding-top: 8px !important; font-size: 9.8px !important; }
    @media print {
      @page { size: A4; margin: 0mm; }
      html, body {
        background: #FFFFFF !important;
        padding: 0 !important;
        margin: 0 !important;
        width: 100% !important;
        height: auto !important;
      }
      .receipt {
        box-shadow: none !important;
        border: none !important;
        border-radius: 0 !important;
        width: 100% !important;
        max-width: 100% !important;
        min-height: 100vh !important;
        margin: 0 !important;
      }
      .accent-bar { padding: 16px 28px !important; }
      .body-pad { padding: 24px 28px 20px !important; }
      .actions { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="receipt">
    <div class="accent-bar">
      <div>
        <div class="accent-bar-left">${escapeHtml(theme.badge)}</div>
        <div class="accent-bar-sub">${escapeHtml(theme.subtitle)}</div>
      </div>
      <span class="status-pill">✓ ${escapeHtml(String(data.payment_status || 'PAID').toUpperCase())}</span>
    </div>

    <div class="body-pad">
      <div class="hdr">
        <div class="brand-wrap">
          ${logoHtml}
          <div>
            <div class="company-name">Evegah Mobility Pvt. Ltd.</div>
            <div class="tagline">India's Smartest Rental Mobility</div>
            <div class="contact-line">
              Helpline: <strong>8980966376</strong> &nbsp;|&nbsp; Toll-Free: <strong>18008898791</strong><br />
              Vadodara, Gujarat &nbsp;|&nbsp; GSTIN: 24AAACE1234F1Z5
            </div>
          </div>
        </div>
        <div class="rcpt-meta">
          <div class="rcpt-no mono"># ${escapeHtml(data.invoice_no)}</div>
          ${data.tx_id && data.tx_id !== data.invoice_no ? `<div class="rcpt-dt">Txn Ref: <strong class="mono">${escapeHtml(data.tx_id)}</strong></div>` : ''}
          <div class="rcpt-dt">Date: <strong>${escapeHtml(formattedDate)}</strong></div>
          <div class="rcpt-dt">Mode: <strong>${escapeHtml(data.payment_mode)}</strong></div>
        </div>
      </div>

      ${isSwapReceipt ? `
      <div class="swap-card">
        <div class="swap-side">
          <div class="swap-lbl" style="color:#DC2626;">Returned Battery</div>
          <div class="swap-id mono">${escapeHtml(data.old_battery_id || '—')}</div>
          <span class="soc-pill soc-red">SOC: ${escapeHtml(data.old_battery_soc)}%</span>
        </div>
        <div class="swap-arrow">→</div>
        <div class="swap-side">
          <div class="swap-lbl" style="color:#059669;">Issued Battery</div>
          <div class="swap-id mono">${escapeHtml(data.new_battery_id || '—')}</div>
          <span class="soc-pill soc-green">SOC: ${escapeHtml(data.new_battery_soc)}%</span>
        </div>
      </div>

      <div class="grid-2">
        <div class="info-box">
          <div class="box-title">Rider Details</div>
          <div class="kv"><span class="kv-l">Rider Name</span><span class="kv-v">${escapeHtml(data.customer_name)}</span></div>
          <div class="kv"><span class="kv-l">Mobile Number</span><span class="kv-v">+91 ${escapeHtml(data.mobile || '—')}</span></div>
          <div class="kv"><span class="kv-l">Vehicle Number</span><span class="kv-v mono">${escapeHtml(data.vehicle_number)}</span></div>
        </div>
        <div class="info-box">
          <div class="box-title">Swap Service Details</div>
          <div class="kv"><span class="kv-l">Swap ID</span><span class="kv-v mono">${escapeHtml(data.invoice_no)}</span></div>
          <div class="kv"><span class="kv-l">Station / Zone</span><span class="kv-v">${escapeHtml(data.station || data.pickup_zone)}</span></div>
          <div class="kv"><span class="kv-l">Technician</span><span class="kv-v">${escapeHtml(data.operator || 'Hub Staff')}</span></div>
          <div class="kv"><span class="kv-l">Swap Type</span><span class="kv-v">${escapeHtml(data.swap_type || 'Standard Swap')}</span></div>
        </div>
      </div>
      ` : `
      <div class="grid-2">
        <div class="info-box">
          <div class="box-title">Rider Information</div>
          <div class="kv"><span class="kv-l">Rider Name</span><span class="kv-v">${escapeHtml(data.customer_name)}</span></div>
          <div class="kv"><span class="kv-l">Rider ID</span><span class="kv-v mono">${escapeHtml(data.rider_id || '—')}</span></div>
          <div class="kv"><span class="kv-l">Mobile Number</span><span class="kv-v">+91 ${escapeHtml(data.mobile || '—')}</span></div>
          <div class="kv"><span class="kv-l">Aadhaar</span><span class="kv-v">${escapeHtml(aadhaarDisplay || '—')}</span></div>
          ${data.address ? `<div class="kv"><span class="kv-l">Address</span><span class="kv-v" style="max-width:200px;">${escapeHtml(data.address)}</span></div>` : ''}
        </div>

        <div class="info-box">
          <div class="box-title">${isExchangeReceipt ? 'Vehicle Exchange Details' : (isExtendReceipt ? 'Extension Ride Details' : (isRetainReceipt ? 'Retained Ride Details' : 'Ride & Vehicle Details'))}</div>
          <div class="kv"><span class="kv-l">${isExtendReceipt || isRetainReceipt || isExchangeReceipt ? 'Original / Ride Ref' : 'Ride ID'}</span><span class="kv-v mono">${escapeHtml(data.original_ride_id || data.ride_id)}</span></div>
          ${isExchangeReceipt ? `
          <div class="kv"><span class="kv-l">Previous Vehicle</span><span class="kv-v mono">${escapeHtml(exchangeOldVehicle)}</span></div>
          <div class="kv"><span class="kv-l">New Vehicle</span><span class="kv-v mono">${escapeHtml(exchangeNewVehicle)}</span></div>
          <div class="kv"><span class="kv-l">Exchange Reason</span><span class="kv-v">${escapeHtml(exchangeReason)}</span></div>
          ` : `
          <div class="kv"><span class="kv-l">Vehicle Model</span><span class="kv-v">${escapeHtml(data.vehicle_model)}</span></div>
          <div class="kv"><span class="kv-l">Vehicle Number</span><span class="kv-v mono">${escapeHtml(data.vehicle_number)}</span></div>
          `}
          ${data.battery_id ? `<div class="kv"><span class="kv-l">Battery ID</span><span class="kv-v mono">${escapeHtml(data.battery_id)}</span></div>` : ''}
          <div class="kv"><span class="kv-l">Zone / Hub</span><span class="kv-v">${escapeHtml(data.pickup_zone)}</span></div>
          <div class="kv"><span class="kv-l">${isExtendReceipt ? 'Extension Package' : 'Package / Duration'}</span><span class="kv-v">${escapeHtml(isExtendReceipt ? (data.duration_label || 'Extension') : `${data.plan} (${data.duration_label})`)}</span></div>
          <div class="kv"><span class="kv-l">${isExchangeReceipt ? 'Exchange Date' : 'Booking Date'}</span><span class="kv-v">${escapeHtml(formattedDate)}</span></div>
          <div class="kv"><span class="kv-l">Start Date</span><span class="kv-v">${escapeHtml(fmtDateTime(data.pickup_time))}</span></div>
          <div class="kv"><span class="kv-l">Return Date</span><span class="kv-v">${escapeHtml(fmtDateTime(data.drop_time))}</span></div>
          ${(data.flexi_pickup || data.flexi_drop) ? `
          <div class="kv"><span class="kv-l">Flexi Pick &amp; Drop</span><span class="kv-v" style="color:#2A195C;font-weight:700;">${[data.flexi_pickup ? 'Flexi Pickup' : '', data.flexi_drop ? 'Flexi Drop' : ''].filter(Boolean).join(' • ')}</span></div>
          ${data.flexi_pickup && data.flexi_pickup_address ? `<div class="kv"><span class="kv-l">Pickup Address</span><span class="kv-v" style="max-width:200px;">${escapeHtml(data.flexi_pickup_address)}</span></div>` : ''}
          ${data.flexi_drop && data.flexi_drop_address ? `<div class="kv"><span class="kv-l">Drop Address</span><span class="kv-v" style="max-width:200px;">${escapeHtml(data.flexi_drop_address)}</span></div>` : ''}
          ` : ''}
        </div>
      </div>
      `}

      ${hasDepositAlreadyPaid && !isSwapReceipt ? `
      <div class="deposit-banner">
        <div>
          <div class="deposit-banner-title">✓ Security Deposit — Already Paid (Carried Forward)</div>
          <div class="deposit-banner-sub">
            ${carriedDepositAmt > 0 ? `Your refundable security deposit of <strong>₹${carriedDepositAmt.toFixed(2)}</strong> is already paid from your previous ride and carried forward.` : 'Your refundable security deposit is already paid from your previous ride and carried forward.'}
            It is <strong>not added</strong> to this transaction total.
          </div>
        </div>
        <span class="deposit-banner-tag">Already Paid • ₹0.00 Due</span>
      </div>
      ` : ''}

      <table>
        <thead>
          <tr>
            <th>${isSwapReceipt ? 'Service Description' : 'Payment Description'}</th>
            <th class="amt">Amount (₹)</th>
          </tr>
        </thead>
        <tbody>
          ${chargeRows.map(r => `
          <tr>
            <td>${escapeHtml(r.label)}</td>
            <td class="amt mono" style="font-weight:700;${r.isNeg ? 'color:#16A34A;' : ''}">
              ${r.customVal ? escapeHtml(r.customVal) : `${r.amount < 0 ? '-' : ''}₹${Math.abs(r.amount).toFixed(2)}`}
            </td>
          </tr>
          `).join('')}
        </tbody>
      </table>

      <div class="totals-wrap">
        <div class="tot-row grand">
          <span>Total Payable ${hasDepositAlreadyPaid && !isSwapReceipt ? '(Excl. Carried Deposit)' : ''}</span>
          <span class="mono">₹${displayTotal.toFixed(2)}</span>
        </div>
        <div class="tot-row">
          <span>Amount Paid</span>
          <span class="mono" style="font-weight:800;color:#15803D;">₹${displayPaid.toFixed(2)}</span>
        </div>
        <div class="tot-row">
          <span>Outstanding Balance</span>
          <span class="mono" style="font-weight:800;color:${displayOutstanding > 0 ? '#DC2626' : '#475569'};">₹${displayOutstanding.toFixed(2)}</span>
        </div>
      </div>

      ${data.additional_notes ? `
      <div class="note-box">
        <strong style="display:block;font-size:10.5px;text-transform:uppercase;margin-bottom:3px;letter-spacing:0.05em;">Additional Note / Remark</strong>
        ${escapeHtml(data.additional_notes)}
      </div>
      ` : ''}

      <div class="sig-row">
        <div class="sig-box">
          <div style="min-height:44px;display:flex;align-items:center;">
            ${data.signature_url ? `<img src="${escapeHtml(data.signature_url)}" alt="Rider Signature" class="sig-img" />` : `<span style="font-size:11px;color:#94A3B8;">${isSwapReceipt ? '(Verified at Swap Hub)' : '(Signed at check-in)'}</span>`}
          </div>
          <div class="sig-lbl">Rider Signature &nbsp;•&nbsp; ${escapeHtml(formattedDate)}</div>
        </div>
        <div class="sig-box">
          <div style="min-height:44px;display:flex;align-items:center;font-weight:800;color:${theme.primary};font-size:13px;">
            Evegah Mobility Pvt. Ltd.
          </div>
          <div class="sig-lbl">${isSwapReceipt ? escapeHtml(data.operator || 'Authorized Swap Operator') : 'Authorized Representative'}</div>
        </div>
      </div>

      <div class="terms-footer">
        This ${isSwapReceipt ? 'battery swap transaction' : 'rental transaction'} is subject to Evegah Mobility Pvt. Ltd.'s approved
        <a href="/settings/documents" style="color:${theme.primary};font-weight:700;">Privacy Policy</a> and
        <a href="/settings/documents" style="color:${theme.primary};font-weight:700;">Terms &amp; Conditions</a>.
        <div style="margin-top:6px;font-weight:700;color:#475569;">
          This receipt is system-generated and does not require a physical signature.
        </div>
      </div>

      <div class="actions" id="receipt-actions">
        <button type="button" id="download-pdf-btn" onclick="downloadReceiptPDF()" class="btn btn-primary">⬇ Download PDF</button>
        <a href="https://wa.me/91${escapeHtml(String(data.mobile || '').replace(/\D/g, '').slice(-10))}?text=${whatsappText}" target="_blank" rel="noopener noreferrer" class="btn btn-green">💬 Share on WhatsApp</a>
        <button type="button" onclick="navigator.share ? navigator.share({title:'Evegah ${escapeHtml(theme.badge)}', text:'Receipt #${escapeHtml(data.invoice_no)}', url:window.location.href}) : navigator.clipboard.writeText(window.location.href).then(()=>alert('Receipt link copied!'))" class="btn btn-sec">🔗 Copy Link</button>
      </div>
    </div>
  </div>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js" crossorigin="anonymous"></script>
  <script>
    function downloadReceiptPDF() {
      var btn = document.getElementById('download-pdf-btn');
      var actions = document.getElementById('receipt-actions');
      var el = document.querySelector('.receipt');
      if (!el) return;
      var prevScrollY = window.scrollY || 0;
      window.scrollTo(0, 0);
      if (btn) { btn.disabled = true; btn.innerText = 'Generating PDF...'; }
      if (actions) actions.style.display = 'none';
      document.body.classList.add('pdf-mode');
      el.classList.add('pdf-exporting');

      var cleanup = function() {
        el.classList.remove('pdf-exporting');
        document.body.classList.remove('pdf-mode');
        if (actions) actions.style.display = 'flex';
        if (btn) { btn.disabled = false; btn.innerText = '⬇ Download PDF'; }
        window.scrollTo(0, prevScrollY);
      };

      var filename = 'Evegah_${escapeHtml(category)}_${escapeHtml(String(data.invoice_no || 'receipt').replace(/[^a-zA-Z0-9_-]/g, '_'))}.pdf';
      var opt = {
        margin: 0,
        filename: filename,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          logging: false,
          scrollX: 0,
          scrollY: 0,
          x: 0,
          y: 0,
          width: 794,
          windowWidth: 794,
          backgroundColor: '#FFFFFF'
        },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      };

      if (window.html2pdf) {
        // Capture strictly as a single canvas and place at (0, 0) on EXACTLY 1 A4 page (210 x 297 mm)
        var worker = window.html2pdf().set(opt).from(el);
        worker.toCanvas().get('canvas').then(function(canvas) {
          var imgData = canvas.toDataURL('image/jpeg', 0.98);
          return worker.toPdf().get('pdf').then(function(pdf) {
            // Remove any extra pages created by html2pdf
            while (pdf.internal.getNumberOfPages() > 1) {
              pdf.deletePage(pdf.internal.getNumberOfPages());
            }
            pdf.setPage(1);
            var pageW = 210;
            var pageH = 297;
            // Clear page 1 with pure white and draw crisp full-width receipt starting strictly at top (0, 0)
            pdf.setFillColor(255, 255, 255);
            pdf.rect(0, 0, pageW, pageH, 'F');
            var imgH = (canvas.height * pageW) / canvas.width;
            var drawW = pageW;
            var drawH = imgH;
            if (drawH > pageH) {
              drawH = pageH;
              drawW = (canvas.width * pageH) / canvas.height;
            }
            var offsetX = (pageW - drawW) / 2;
            pdf.addImage(imgData, 'JPEG', offsetX, 0, drawW, drawH, undefined, 'FAST');
            pdf.save(filename);
          });
        }).then(cleanup).catch(function(err) {
          console.error('PDF generation failed:', err);
          cleanup();
        });
      } else {
        cleanup();
        alert('PDF generator is still loading. Please try again in a moment.');
      }
    }
  </script>
</body>
</html>`);
});

module.exports = router;
