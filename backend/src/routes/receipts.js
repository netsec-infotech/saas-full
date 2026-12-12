const express = require('express');
const router = express.Router();
const db = require('../db');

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
  const d = new Date(val);
  if (isNaN(d.getTime())) return String(val);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const datePart = `${dd}/${mm}/${yyyy}`;
  const iso = d.toISOString();
  const isMidnight =
    (d.getHours() === 0 && d.getMinutes() === 0 && d.getSeconds() === 0) ||
    iso.endsWith('00:00:00.000Z') ||
    iso.endsWith('18:30:00.000Z');
  if (isMidnight) {
    return datePart;
  }
  const timePart = d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return `${datePart}, ${timePart}`;
}

function computeDurationLabel(start, end, pkgName) {
  if (start && end) {
    const s = new Date(start);
    const e = new Date(end);
    if (!isNaN(s.getTime()) && !isNaN(e.getTime()) && e > s) {
      const mins = Math.round((e.getTime() - s.getTime()) / 60000);
      if (mins < 60) return `${mins} Mins`;
      const hrs = Math.round(mins / 60);
      if (hrs < 24) return `${hrs} Hour${hrs > 1 ? 's' : ''}`;
      const days = Math.round((hrs / 24) * 10) / 10;
      return `${days} Day${days > 1 ? 's' : ''}`;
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

      const isRetain = String(r.status || '').toLowerCase().includes('retain') || String(r.booking_source || '').toLowerCase().includes('retain');
      return {
        type: 'renter',
        receipt_kind: isRetain ? 'Retain Ride Receipt' : 'Ride Rental Receipt',
        invoice_no: r.ride_id || r.rider_id || `INV-${String(r.id).slice(-6)}`,
        ride_id: r.ride_id || r.rider_id || String(r.id),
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
        pickup_time: r.rental_start_date || r.created_at,
        drop_time: r.return_date,
        actual_return_time: r.actual_return_date || null,
        duration_label: computeDurationLabel(r.rental_start_date || r.created_at, r.return_date, r.package_name),
        fare: baseRent,
        additional_time_charges: addTime,
        extension_charges: extCharges,
        late_return_penalty: latePenalty,
        exchange_charges: exchangeCharges,
        discount,
        coupon_discount: couponDiscount,
        tax: 0,
        deposit,
        total,
        amount_paid: amountPaid,
        outstanding_amount: outstanding,
        signature_url: signatureUrl,
        payment_mode: r.payment_mode || 'Paid',
        payment_status: outstanding > 0 ? 'Pending' : 'Paid',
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
        drop_time: r.drop_datetime,
        actual_return_time: r.actual_return_datetime || null,
        duration_label: computeDurationLabel(r.pickup_datetime, r.drop_datetime, r.package_type),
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

      // Extract optional metadata encoded in purpose e.g. "Extend Ride (+2 Days) | Deposit Carried Forward: ₹1000"
      const depMatch = String(pt.purpose || '').match(/Deposit Carried Forward:\s*₹?([\d,.]+)/i);
      const carriedDeposit = depMatch ? parseFloat(depMatch[1].replace(/,/g, '')) : 0;
      const durMatch = String(pt.purpose || '').match(/\(([^)]+)\)/);
      const extDuration = durMatch ? durMatch[1] : 'Extension';

      return {
        type: 'transaction',
        receipt_kind: isExtend ? 'Extend Ride Receipt' : (isRetain ? 'Retain Ride Receipt' : 'Transaction Receipt'),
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
        payment_type: isExtend ? 'Ride Extension' : (isRetain ? 'Retain Ride' : (pt.purpose || 'Rental Payment')),
        pickup_zone: pt.zone || 'Assigned Zone',
        pickup_time: pt.rental_start_date || pt.created_at,
        drop_time: pt.return_date || null,
        actual_return_time: null,
        duration_label: isExtend ? extDuration : computeDurationLabel(pt.rental_start_date, pt.return_date, pt.purpose),
        fare: isExtend ? 0 : amt,
        additional_time_charges: 0,
        extension_charges: isExtend ? amt : 0,
        late_return_penalty: 0,
        exchange_charges: 0,
        discount: 0,
        coupon_discount: 0,
        tax: 0,
        deposit: 0,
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

  // 2. Try finding in payu_payments table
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

  const isExtendReceipt = data.receipt_kind === 'Extend Ride Receipt' || requestedType === 'extend';
  const chargeRows = isExtendReceipt
    ? [
        { label: `Extension Rental Charges (${data.duration_label || 'Extension'})`, amount: data.extension_charges || data.total, show: true },
        { label: 'Coupon Discount', amount: -data.coupon_discount, show: data.coupon_discount > 0, isNeg: true },
        {
          label: 'Deposit Adjustment (Carried Forward from Original Ride)',
          amount: 0,
          show: (data.carried_deposit || 0) > 0,
          customVal: `Carried Forward (₹${Number(data.carried_deposit || 0).toFixed(2)})`
        },
        { label: 'Additional Security Deposit', amount: data.deposit, show: true },
        { label: 'Tax (Price is inclusive of GST)', amount: data.tax, show: true, customVal: 'Inclusive of GST' },
      ].filter(r => r.show)
    : [
        { label: 'Base Rental Amount', amount: data.fare, show: true },
        { label: 'Additional Time Charges', amount: data.additional_time_charges, show: data.additional_time_charges > 0 },
        { label: 'Extension Charges', amount: data.extension_charges, show: data.extension_charges > 0 },
        { label: 'Late Return Penalty', amount: data.late_return_penalty, show: data.late_return_penalty > 0 },
        { label: 'Exchange Charges', amount: data.exchange_charges, show: data.exchange_charges > 0 },
        { label: 'Discount', amount: -data.discount, show: data.discount > 0, isNeg: true },
        { label: 'Coupon Discount', amount: -data.coupon_discount, show: data.coupon_discount > 0, isNeg: true },
        { label: 'Tax (Price is inclusive of GST)', amount: data.tax, show: true, customVal: 'Inclusive of GST' },
        { label: 'Security Deposit (100% Refundable)', amount: data.deposit, show: data.deposit > 0 },
      ].filter(r => r.show);

  const whatsappText = encodeURIComponent(
    `Hello ${data.customer_name}, here is your official Evegah Mobility Pvt. Ltd. receipt.\nReceipt No: ${data.invoice_no}\nRide ID: ${data.ride_id}\nVehicle: ${data.vehicle_model} (${data.vehicle_number})\nTotal Paid: ₹${data.amount_paid.toFixed(2)}\nSupport: 8980966376 / 18008898791`
  );

  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Receipt ${escapeHtml(data.invoice_no)} | Evegah Mobility Pvt. Ltd.</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background: #F1F5F9;
      color: #0F172A;
      padding: 24px 12px;
      display: flex;
      justify-content: center;
    }
    .receipt {
      background: #FFFFFF;
      max-width: 760px;
      width: 100%;
      border-radius: 16px;
      padding: 28px 32px;
      box-shadow: 0 12px 36px rgba(15, 23, 42, 0.08);
      border: 1px solid #E2E8F0;
    }
    .hdr {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      border-bottom: 2px solid #2A195C;
      padding-bottom: 18px;
      margin-bottom: 18px;
      flex-wrap: wrap;
    }
    .brand-wrap { display: flex; align-items: center; gap: 14px; }
    .brand-logo { height: 46px; width: auto; object-fit: contain; }
    .company-name { font-size: 20px; font-weight: 900; color: #2A195C; letter-spacing: -0.3px; }
    .tagline { font-size: 11.5px; font-weight: 700; color: #059669; text-transform: uppercase; letter-spacing: 0.6px; margin-top: 2px; }
    .contact-line { font-size: 11.5px; color: #475569; margin-top: 5px; line-height: 1.5; }
    .rcpt-meta { text-align: right; }
    .badge-paid {
      display: inline-block; padding: 5px 12px; border-radius: 20px;
      background: #ECFDF5; color: #059669; border: 1px solid #A7F3D0;
      font-size: 11.5px; font-weight: 800; margin-bottom: 8px;
    }
    .rcpt-no { font-size: 13px; font-weight: 800; color: #0F172A; font-family: monospace; }
    .rcpt-dt { font-size: 11.5px; color: #64748B; margin-top: 2px; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 18px; }
    .info-box {
      background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 14px 16px;
    }
    .box-title {
      font-size: 11px; font-weight: 800; color: #2A195C; text-transform: uppercase;
      letter-spacing: 0.6px; margin-bottom: 8px; border-bottom: 1px solid #E2E8F0; padding-bottom: 5px;
    }
    .kv { display: flex; justify-content: space-between; gap: 10px; font-size: 12px; padding: 3px 0; }
    .kv-l { color: #64748B; }
    .kv-v { font-weight: 700; color: #0F172A; text-align: right; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 12.5px; }
    th {
      background: #2A195C; color: #FFFFFF; padding: 10px 14px; text-align: left;
      font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px;
    }
    th.amt, td.amt { text-align: right; }
    td { padding: 9px 14px; border-bottom: 1px solid #E2E8F0; }
    .totals-wrap {
      background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 12px 16px; margin-bottom: 16px;
    }
    .tot-row { display: flex; justify-content: space-between; font-size: 13px; padding: 4px 0; }
    .tot-row.grand { font-size: 15.5px; font-weight: 900; color: #2A195C; border-top: 1.5px solid #CBD5E1; margin-top: 6px; padding-top: 8px; }
    .note-box {
      background: #FFFBEB; border: 1px solid #FDE68A; border-radius: 10px;
      padding: 11px 14px; font-size: 12px; color: #78350F; margin-bottom: 16px;
    }
    .sig-row {
      display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 18px;
      padding-top: 14px; border-top: 1px dashed #CBD5E1;
    }
    .sig-box {
      border: 1px solid #E2E8F0; border-radius: 10px; padding: 10px 14px; background: #FAFBFF;
      min-height: 82px; display: flex; flex-direction: column; justify-content: space-between;
    }
    .sig-img { max-height: 52px; max-width: 180px; object-fit: contain; }
    .sig-lbl { font-size: 11px; font-weight: 700; color: #64748B; border-top: 1px solid #E2E8F0; padding-top: 5px; margin-top: 6px; }
    .terms-footer {
      margin-top: 16px; padding-top: 12px; border-top: 1px solid #E2E8F0;
      font-size: 11px; color: #64748B; line-height: 1.55; text-align: center;
    }
    .actions { display: flex; gap: 10px; margin-top: 20px; flex-wrap: wrap; }
    .btn {
      flex: 1; min-width: 140px; padding: 11px 16px; border-radius: 10px; font-size: 13px; font-weight: 800;
      text-align: center; cursor: pointer; text-decoration: none; border: none;
    }
    .btn-primary { background: #2A195C; color: #FFF; }
    .btn-green { background: #25D366; color: #FFF; }
    .btn-sec { background: #F1F5F9; color: #334155; border: 1px solid #CBD5E1; }
    @media (max-width: 640px) {
      .grid-2, .sig-row { grid-template-columns: 1fr; }
      .rcpt-meta { text-align: left; }
    }
    @media print {
      body { background: #FFF; padding: 0; }
      .receipt { box-shadow: none; border: none; padding: 0; max-width: 100%; }
      .actions { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="receipt">
    <div class="hdr">
      <div class="brand-wrap">
        <div style="display:flex;align-items:center;gap:8px;padding:6px 12px;border-radius:10px;background:#F5F3FF;border:1px solid #DDD6FE;">
          <svg width="28" height="28" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect width="36" height="36" rx="9" fill="#2A195C"/>
            <path d="M20.5 7L11 20H17.5L15.5 29L25 16H18.5L20.5 7Z" fill="#10B981" stroke="#FFFFFF" stroke-width="1.2" stroke-linejoin="round"/>
          </svg>
          <span style="font-size:20px;font-weight:900;letter-spacing:-0.03em;color:#2A195C;">evegah</span>
        </div>
        <div>
          <div class="company-name">Evegah Mobility Pvt. Ltd.</div>
          <div class="tagline">India's Smartest Rental Mobility</div>
          <div class="contact-line">
            Mobile: <strong>8980966376</strong> &nbsp;|&nbsp; Toll-Free: <strong>18008898791</strong><br />
            Vadodara, Gujarat &nbsp;|&nbsp; GSTIN: 24AAACE1234F1Z5
          </div>
        </div>
      </div>
      <div class="rcpt-meta">
        <span class="badge-paid">✓ ${(requestedType === 'transaction' || data.type === 'transaction' || data.type === 'payu') ? 'TRANSACTION RECEIPT' : 'RIDE BOOKING RECEIPT'} • ${escapeHtml(data.payment_status.toUpperCase())}</span>
        <div class="rcpt-no">Receipt #: ${escapeHtml(data.invoice_no)}</div>
        ${data.tx_id ? `<div class="rcpt-dt">Transaction ID: <strong style="font-family:monospace;">${escapeHtml(data.tx_id)}</strong></div>` : ''}
        <div class="rcpt-dt">Date: ${escapeHtml(formattedDate)}</div>
        <div class="rcpt-dt">Payment Mode: ${escapeHtml(data.payment_mode)}</div>
      </div>
    </div>

    <div class="grid-2">
      <div class="info-box">
        <div class="box-title">Rider Information</div>
        <div class="kv"><span class="kv-l">Rider Name</span><span class="kv-v">${escapeHtml(data.customer_name)}</span></div>
        <div class="kv"><span class="kv-l">Rider ID</span><span class="kv-v" style="font-family:monospace;">${escapeHtml(data.rider_id || '—')}</span></div>
        <div class="kv"><span class="kv-l">Mobile Number</span><span class="kv-v">+91 ${escapeHtml(data.mobile || '—')}</span></div>
        <div class="kv"><span class="kv-l">Aadhaar Number</span><span class="kv-v">${escapeHtml(aadhaarDisplay || '—')}</span></div>
        ${data.address ? `<div class="kv"><span class="kv-l">Address</span><span class="kv-v" style="max-width:210px;">${escapeHtml(data.address)}</span></div>` : ''}
      </div>

      <div class="info-box">
        <div class="box-title">Ride Information</div>
        <div class="kv"><span class="kv-l">Ride ID</span><span class="kv-v" style="font-family:monospace;">${escapeHtml(data.ride_id)}</span></div>
        <div class="kv"><span class="kv-l">Vehicle Model</span><span class="kv-v">${escapeHtml(data.vehicle_model)}</span></div>
        <div class="kv"><span class="kv-l">Vehicle Number</span><span class="kv-v">${escapeHtml(data.vehicle_number)}</span></div>
        <div class="kv"><span class="kv-l">Zone</span><span class="kv-v">${escapeHtml(data.pickup_zone)}</span></div>
        <div class="kv"><span class="kv-l">Rental Package</span><span class="kv-v">${escapeHtml(data.plan)} (${escapeHtml(data.duration_label)})</span></div>
        <div class="kv"><span class="kv-l">Start Date &amp; Time</span><span class="kv-v">${escapeHtml(fmtDateTime(data.pickup_time))}</span></div>
        <div class="kv"><span class="kv-l">Scheduled Return</span><span class="kv-v">${escapeHtml(fmtDateTime(data.drop_time))}</span></div>
        ${data.actual_return_time ? `<div class="kv"><span class="kv-l">Actual Return</span><span class="kv-v">${escapeHtml(fmtDateTime(data.actual_return_time))}</span></div>` : ''}
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Payment Description</th>
          <th class="amt">Amount (₹)</th>
        </tr>
      </thead>
      <tbody>
        ${chargeRows.map(r => `
        <tr>
          <td>${escapeHtml(r.label)}</td>
          <td class="amt" style="font-weight:700;${r.isNeg ? 'color:#16A34A;' : ''}">
            ${r.customVal ? escapeHtml(r.customVal) : `${r.amount < 0 ? '-' : ''}₹${Math.abs(r.amount).toFixed(2)}`}
          </td>
        </tr>
        `).join('')}
      </tbody>
    </table>

    <div class="totals-wrap">
      <div class="tot-row grand">
        <span>Total Amount</span>
        <span>₹${data.total.toFixed(2)}</span>
      </div>
      <div class="tot-row">
        <span>Amount Paid</span>
        <span style="font-weight:800;color:#15803D;">₹${data.amount_paid.toFixed(2)}</span>
      </div>
      <div class="tot-row">
        <span>Outstanding Amount</span>
        <span style="font-weight:800;color:${data.outstanding_amount > 0 ? '#DC2626' : '#475569'};">₹${data.outstanding_amount.toFixed(2)}</span>
      </div>
    </div>

    ${data.additional_notes ? `
    <div class="note-box">
      <strong style="display:block;font-size:11px;text-transform:uppercase;margin-bottom:3px;">Additional Note / Remark</strong>
      ${escapeHtml(data.additional_notes)}
    </div>
    ` : ''}

    <div class="sig-row">
      <div class="sig-box">
        <div style="min-height:48px;display:flex;align-items:center;">
          ${data.signature_url ? `<img src="${escapeHtml(data.signature_url)}" alt="Rider Signature" class="sig-img" />` : '<span style="font-size:11px;color:#94A3B8;">(Signed at check-in)</span>'}
        </div>
        <div class="sig-lbl">Rider Signature &nbsp;•&nbsp; Date: ${escapeHtml(formattedDate)}</div>
      </div>
      <div class="sig-box">
        <div style="min-height:48px;display:flex;align-items:center;font-weight:800;color:#2A195C;font-size:13px;">
          Evegah Mobility Pvt. Ltd.
        </div>
        <div class="sig-lbl">Authorized Representative</div>
      </div>
    </div>

    <div class="terms-footer">
      This rental transaction is subject to Evegah Mobility Pvt. Ltd.'s approved
      <a href="/settings/documents" style="color:#2A195C;font-weight:700;">Privacy Policy</a> and
      <a href="/settings/documents" style="color:#2A195C;font-weight:700;">Terms &amp; Conditions</a>.
      By completing this rental transaction, the rider acknowledges and agrees to the applicable policies and rental terms.
      <div style="margin-top:8px;font-weight:700;color:#475569;font-size:11px;">
        This receipt is system-generated and does not require a physical signature.
      </div>
    </div>

    <div class="actions">
      <button onclick="window.print()" class="btn btn-primary">🖨️ Print / Download PDF</button>
      <a href="https://wa.me/91${escapeHtml(String(data.mobile || '').replace(/\D/g, '').slice(-10))}?text=${whatsappText}" target="_blank" rel="noopener noreferrer" class="btn btn-green">💬 Share on WhatsApp</a>
      <button onclick="navigator.share ? navigator.share({title:'Evegah Receipt', text:'Receipt #${escapeHtml(data.invoice_no)}', url:window.location.href}) : navigator.clipboard.writeText(window.location.href).then(()=>alert('Receipt link copied!'))" class="btn btn-sec">🔗 Copy Link</button>
    </div>
  </div>
</body>
</html>`);
});

module.exports = router;
