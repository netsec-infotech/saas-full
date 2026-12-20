const express = require('express');
const router = express.Router();
const db = require('../db');
const { sendWhatsAppReceipt } = require('../utils/whatsapp');
const { getCache, setCache, delByPattern } = require('../redis');
const { verifyPayUPaymentWithGateway } = require('./payu');
const { generateNextRideId, resolveOrCreateRiderId, migrateLegacyIds } = require('../utils/idGenerator');
const { calculateRentalPrice } = require('../utils/pricingCalculator');

// Run idempotent legacy ID migration once on startup
migrateLegacyIds().catch(() => {});

function fmtDDMMYYYY(d = new Date()) {
  const dt = d instanceof Date ? d : new Date(d);
  if (isNaN(dt.getTime())) return '';
  return `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()}`;
}

/**
 * Record one or more payment components (Cash, PayU, Company QR) into payment_transactions.
 * Preserves existing PayU verification and stores each split component separately.
 */
async function recordPaymentComponents({
  components,
  referenceId,
  mobile,
  customerName,
  purpose,
  payuTxId,
  cashVoucher,
  companyQrUtr,
  companyQrConfirmed,
  totalAmount,
  paymentMethod,
}) {
  const recorded = [];
  if (Array.isArray(components) && components.length > 0) {
    for (const comp of components) {
      const amt = parseFloat(comp?.amount || 0);
      if (amt <= 0) continue;
      const mLower = String(comp?.method || '').toLowerCase();
      let methodLabel = 'Cash';
      let txnId = comp?.reference || comp?.transaction_id || '';
      let status = 'SUCCESS';

      if (mLower.includes('payu')) {
        methodLabel = 'PayU';
        txnId = txnId || payuTxId || `PAYU-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
        if (txnId) {
          try {
            const gwCheck = await verifyPayUPaymentWithGateway(txnId);
            if (gwCheck && gwCheck.verified && gwCheck.status === 'Success') {
              status = 'SUCCESS';
              await db.query(
                `UPDATE payu_payments SET status = 'Success', rider_name = COALESCE(NULLIF($1, ''), rider_name), mobile = COALESCE(NULLIF($2, ''), mobile), reservation_id = COALESCE(reservation_id, $3), updated_at = NOW() WHERE tx_id = $4`,
                [customerName || '', mobile || '', String(referenceId || ''), txnId]
              ).catch(() => {});
            }
          } catch (_) {}
        }
      } else if (mLower.includes('qr') || mLower.includes('upi')) {
        methodLabel = 'Company QR';
        txnId = txnId || companyQrUtr || `CQR-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
        status = (comp?.confirmed === true || companyQrConfirmed === true) ? 'SUCCESS' : 'PENDING';
      } else {
        methodLabel = 'Cash';
        const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        txnId = txnId || cashVoucher || `CSH-VCHR-${todayStr}-${Math.floor(1000 + Math.random() * 9000)}`;
      }

      try {
        await db.query(`
          INSERT INTO payment_transactions (
            transaction_id, reference_id, amount, payment_method, status, mobile, customer_name, purpose
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          ON CONFLICT (transaction_id) DO UPDATE SET status = EXCLUDED.status, amount = EXCLUDED.amount, updated_at = NOW()
        `, [txnId, String(referenceId || txnId), amt, methodLabel, status, mobile || '', customerName || 'Rider', purpose]);
        recorded.push({ transaction_id: txnId, payment_method: methodLabel, amount: amt, status });
      } catch (e) {
        console.warn('recordPaymentComponents insert error:', e.message);
      }
    }
    return recorded;
  }

  // Fallback for single payment_method (Company QR)
  const pmLower = String(paymentMethod || '').toLowerCase();
  if ((pmLower.includes('company_qr') || pmLower.includes('company qr')) && totalAmount > 0) {
    const txnId = companyQrUtr || `CQR-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
    const status = companyQrConfirmed === true ? 'SUCCESS' : 'PENDING';
    try {
      await db.query(`
        INSERT INTO payment_transactions (
          transaction_id, reference_id, amount, payment_method, status, mobile, customer_name, purpose
        )
        VALUES ($1, $2, $3, 'Company QR', $4, $5, $6, $7)
        ON CONFLICT (transaction_id) DO UPDATE SET status = EXCLUDED.status, updated_at = NOW()
      `, [txnId, String(referenceId || txnId), totalAmount, status, mobile || '', customerName || 'Rider', purpose]);
      recorded.push({ transaction_id: txnId, payment_method: 'Company QR', amount: totalAmount, status });
    } catch (_) {}
  }
  return recorded;
}

// 1. POST /api/rides/new - New Ride Registration (Direct to Renters Table)
router.post('/new', async (req, res) => {
  try {
    const {
      rider_name,
      mobile,
      email,
      date_of_birth,
      gender,
      address,
      present_address,
      aadhaar_number,
      emergency_contact_name,
      emergency_contact_phone,
      vehicle_id,
      battery_id,
      package_name,
      rental_start_date,
      return_date,
      rent,
      deposit,
      total,
      zone_name,
      zone
    } = req.body;

    if (!rider_name || !mobile) {
      return res.status(400).json({ status: 'error', message: 'Rider name and mobile are required' });
    }

    let rentAmt = (rent !== undefined && rent !== null && rent !== '') ? parseFloat(rent) : 0;
    let depAmt = (deposit !== undefined && deposit !== null && deposit !== '') ? parseFloat(deposit) : 0;
    let totalAmt = (total !== undefined && total !== null && total !== '') ? parseFloat(total) : (rentAmt + depAmt);
    const startDate = rental_start_date ? new Date(rental_start_date) : new Date();
    const { computePackageReturnDate } = require('../utils/rideDateUtils');
    const endDate = computePackageReturnDate(startDate, package_name || plan || 'Daily (1 Day)', return_date, 1);
    const resolvedZone = zone_name || zone || 'Gotri Zone';

    // Authoritative backend pricing validation against zone pricing
    try {
      const zRes = await db.query(
        `SELECT pricing FROM zones WHERE LOWER(name) LIKE LOWER($1) LIMIT 1`,
        [`%${resolvedZone.trim()}%`]
      ).catch(() => ({ rows: [] }));
      if (zRes.rows[0]?.pricing) {
        const calc = calculateRentalPrice(zRes.rows[0].pricing, {
          model: req.body.vehicle_model || '',
          packageId: req.body.package_id || '',
          packageName: package_name || '',
          rateType: req.body.rate_type || '',
          startDateTime: startDate,
          returnDateTime: endDate,
          durationHours: req.body.duration_hours,
          durationDays: req.body.duration_days,
          durationMinutes: req.body.duration_minutes,
          couponDiscount: Number(req.body.discount || 0),
        });
        if (calc.baseRent > 0 || calc.deposit > 0) {
          rentAmt = calc.subtotal;
          depAmt = calc.deposit;
          totalAmt = calc.totalPayable;
        }
      }
    } catch (_) {}

    let insertedId = `RIDE${Date.now()}`;
    let generatedRiderId = null;
    let generatedRideId = null;

    const avatarUrl = req.body.avatar_url || req.body.documents?.profile || null;
    const additionalNotes = req.body.additional_notes || req.body.additional_remark || req.body.notes || null;
    const resolvedPaymentMode = req.body.payment_mode || req.body.pay_method || 'PayU';

    try {
      await db.query(`ALTER TABLE renters ADD COLUMN IF NOT EXISTS rider_id VARCHAR(64)`).catch(() => {});
      await db.query(`ALTER TABLE renters ADD COLUMN IF NOT EXISTS ride_id VARCHAR(64)`).catch(() => {});
      await db.query(`ALTER TABLE renters ADD COLUMN IF NOT EXISTS additional_notes TEXT`).catch(() => {});
      await db.query(`ALTER TABLE renters ADD COLUMN IF NOT EXISTS payment_mode VARCHAR(64)`).catch(() => {});

      generatedRiderId = await resolveOrCreateRiderId(mobile, startDate);
      generatedRideId = await generateNextRideId('NR', startDate);

      const result = await db.query(`
        INSERT INTO renters (
          rider_id, ride_id, rider_name, mobile, email, date_of_birth, gender, address, present_address,
          aadhaar_number, emergency_contact_name, emergency_contact_phone,
          vehicle_id, battery_id, package_name,
          rental_start_date, return_date, status, rent, deposit, total,
          zone, kyc_status, booking_source, avatar_url, additional_notes, payment_mode, created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, 'Active Ride', $18, $19, $20, $21, 'Verified', 'Form', $22, $23, $24, NOW())
        RETURNING id, rider_id, ride_id, rider_name, mobile, vehicle_id, status, created_at
      `, [
        generatedRiderId,
        generatedRideId,
        rider_name,
        mobile,
        email || null,
        date_of_birth || null,
        gender || null,
        address || null,
        present_address || address || null,
        aadhaar_number || null,
        emergency_contact_name || null,
        emergency_contact_phone || null,
        vehicle_id || 'EV-450X-202401',
        battery_id || 'BAT-450X-12340001',
        package_name || 'Daily Plan',
        startDate,
        endDate,
        rentAmt,
        depAmt,
        totalAmt,
        resolvedZone,
        avatarUrl,
        additionalNotes,
        resolvedPaymentMode
      ]);
      if (result.rows[0]) {
        insertedId = result.rows[0].id;
        generatedRiderId = result.rows[0].rider_id || generatedRiderId;
        generatedRideId = result.rows[0].ride_id || generatedRideId;
      }

      // Update vehicle inventory status to 'In Ride' with active renter
      if (vehicle_id) {
        await db.query(`
          UPDATE vehicles 
          SET vehicle_status = 'In Ride', status = 'Online', renter_name = $1 
          WHERE code = $2 OR registration_number = $2
        `, [rider_name, vehicle_id]);
      }

      // Update battery inventory status to 'in_use'
      if (battery_id) {
        await db.query(`
          UPDATE batteries 
          SET status = 'in_use' 
          WHERE battery_id = $1 OR id::text = $1
        `, [battery_id]);
      }

      // Increment coupon usage if applied
      if (req.body.coupon_code) {
        db.query(
          `UPDATE coupons 
           SET current_usage = COALESCE(current_usage, 0) + 1,
               status = CASE WHEN redemption_limit > 0 AND (COALESCE(current_usage, 0) + 1) >= redemption_limit THEN 'Utilized' ELSE status END
           WHERE LOWER(code) = LOWER($1)`,
          [String(req.body.coupon_code).trim()]
        ).catch(e => console.warn('Could not increment coupon usage:', e.message));
      }

      await delByPattern('vehicles:*');
      await delByPattern('batteries:*');
      await delByPattern('renters:*');
      await delByPattern('reservations:*');
      await delByPattern('payments:*');
      await delByPattern('coupons:*');
      await delByPattern('stats:*');
    } catch (dbErr) {
      console.warn('DB insert fallback for new ride:', dbErr.message);
    }

    const isCash = String(req.body.payment_method || req.body.pay_method || req.body.payment_mode || '').toLowerCase().includes('cash');
    let cashVoucher = req.body.cash_voucher_number || req.body.voucher_number || req.body.cash_receipt || null;
    if (isCash && !cashVoucher) {
      const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      cashVoucher = `CSH-VCHR-${todayStr}-${Math.floor(1000 + Math.random() * 9000)}`;
    }

    // Record Cash / Form payment in payment_transactions (without inserting into reservations)
    if (isCash && totalAmt > 0) {
      try {
        await db.query(`
          INSERT INTO payment_transactions (
            transaction_id, reference_id, amount, payment_method, status, mobile, customer_name, purpose
          )
          VALUES ($1, $2, $3, 'Cash', 'SUCCESS', $4, $5, $6)
          ON CONFLICT (transaction_id) DO NOTHING
        `, [
          cashVoucher,
          String(insertedId),
          totalAmt,
          mobile,
          rider_name,
          `Ride Booking (${package_name || 'Rental Plan'})`
        ]);
      } catch (_) {}
    } else if (req.body.payu_tx_id && !isCash) {
      try {
        const gwCheck = await verifyPayUPaymentWithGateway(req.body.payu_tx_id);
        const isGwSuccess = gwCheck && gwCheck.verified && gwCheck.status === 'Success';
        const gwStatus = isGwSuccess ? 'Success' : 'Failed';
        const errorMsg = isGwSuccess ? null : (gwCheck?.errorMsg || 'Transaction dropped or failed at gateway');

        await db.query(`
          UPDATE payu_payments
          SET status = $1,
              error_message = $2,
              rider_name = COALESCE(NULLIF($3, ''), rider_name),
              mobile = COALESCE(NULLIF($4, ''), mobile),
              email = COALESCE(NULLIF($5, ''), email),
              reservation_id = COALESCE(reservation_id, $6),
              payu_id = COALESCE($7, payu_id),
              updated_at = NOW()
          WHERE tx_id = $8
        `, [gwStatus, errorMsg, rider_name, mobile, email || null, String(insertedId), gwCheck?.payuId || null, req.body.payu_tx_id]);

        if (isGwSuccess) {
          await db.query(`
            UPDATE payment_transactions
            SET status = 'SUCCESS',
                customer_name = COALESCE(NULLIF($1, ''), customer_name),
                mobile = COALESCE(NULLIF($2, ''), mobile),
                updated_at = NOW()
            WHERE transaction_id = $3
          `, [rider_name, mobile, req.body.payu_tx_id]).catch(() => {});
        }
      } catch (_) {}
    } else if (req.body.payu_tx_id && isCash) {
      // If customer switched to cash, mark the initiated PayU attempt as dropped
      await db.query(`
        UPDATE payu_payments
        SET status = 'Failed',
            error_message = 'Payment completed via Cash at counter',
            updated_at = NOW()
        WHERE tx_id = $1 AND status != 'Success'
      `, [req.body.payu_tx_id]).catch(() => {});
    }

    // Persist all uploaded documents (Identity, Live Selfie, 4-angle vehicle inspection) into PostgreSQL documents table
    const uploadedDocs = req.body.documents || {};
    const docEntries = [
      { kind: 'aadhaar_front', fileName: 'Identity Document / Aadhaar Card', url: uploadedDocs.identity },
      { kind: 'address_proof', fileName: 'Address Proof Document', url: uploadedDocs.address_proof },
      { kind: 'photo_selfie', fileName: 'Rider Live Selfie Photo', url: avatarUrl },
      { kind: 'signature', fileName: 'Rider Digital Signature', url: uploadedDocs.signature },
      { kind: 'pre_ride_front', fileName: 'Pre-Ride Vehicle Front View', url: uploadedDocs.veh_front },
      { kind: 'pre_ride_rear', fileName: 'Pre-Ride Vehicle Rear View', url: uploadedDocs.veh_rear },
      { kind: 'pre_ride_left', fileName: 'Pre-Ride Vehicle Left View', url: uploadedDocs.veh_left },
      { kind: 'pre_ride_right', fileName: 'Pre-Ride Vehicle Right View', url: uploadedDocs.veh_right },
      { kind: 'other_documents', fileName: 'Other Supporting Document', url: uploadedDocs.other_documents || uploadedDocs.other },
    ];

    for (const d of docEntries) {
      if (d.url && typeof d.url === 'string' && d.url.trim().length > 5) {
        try {
          await db.query(`
            INSERT INTO documents (
              mobile, kind, file_name, url, status, created_at, updated_at
            )
            VALUES ($1, $2, $3, $4, 'Verified', NOW(), NOW())
          `, [mobile, d.kind, d.fileName, d.url]);
        } catch (docErr) {
          try {
            await db.query(`
              INSERT INTO documents (
                mobile, rider_id, kind, file_name, url, status, created_at, updated_at
              )
              VALUES ($1, $2, $3, $4, $5, 'Verified', NOW(), NOW())
            `, [mobile, String(insertedId), d.kind, d.fileName, d.url]);
          } catch (_) {}
        }
      }
    }

    try {
      await delByPattern('documents:*');
      await delByPattern('renters:*');
      await delByPattern('payments:*');
    } catch (_) {}

    // Record Split / Company QR components if provided
    let splitRecorded = [];
    if (Array.isArray(req.body.payment_components) && req.body.payment_components.length > 0) {
      splitRecorded = await recordPaymentComponents({
        components: req.body.payment_components,
        referenceId: generatedRideId || String(insertedId),
        mobile,
        customerName: rider_name,
        purpose: `Ride Booking (${package_name || 'Rental Plan'})`,
        payuTxId: req.body.payu_tx_id,
        cashVoucher,
        companyQrUtr: req.body.company_qr_utr,
        companyQrConfirmed: req.body.company_qr_confirmed,
        totalAmount: totalAmt,
        paymentMethod: req.body.payment_method || req.body.payment_mode,
      });
    } else if (String(req.body.payment_method || req.body.payment_mode || '').toLowerCase().includes('qr')) {
      splitRecorded = await recordPaymentComponents({
        components: null,
        referenceId: generatedRideId || String(insertedId),
        mobile,
        customerName: rider_name,
        purpose: `Ride Booking (${package_name || 'Rental Plan'})`,
        companyQrUtr: req.body.company_qr_utr,
        companyQrConfirmed: req.body.company_qr_confirmed,
        totalAmount: totalAmt,
        paymentMethod: 'company_qr',
      });
    }

    const newReceiptId = generatedRideId || cashVoucher || req.body.payu_tx_id || (splitRecorded[0]?.transaction_id) || String(insertedId);

    // Do not auto-send WhatsApp receipt unless explicitly requested; user triggers it via Send WhatsApp button
    if (req.body.send_whatsapp === true) {
      sendWhatsAppReceipt({
        mobile,
        name: rider_name,
        invoice_no: newReceiptId,
        invoice_date: fmtDDMMYYYY(),
        plan: package_name || 'EV Rental Plan',
        amount: totalAmt.toFixed(2),
        receipt_url: `/api/receipts/${encodeURIComponent(newReceiptId)}`
      }).catch(() => {});
    }

    res.status(201).json({
      status: 'success',
      message: 'New ride registered successfully!',
      data: {
        id: insertedId,
        rider_id: generatedRiderId,
        ride_id: generatedRideId,
        receipt_id: newReceiptId,
        receipt_url: `/api/receipts/${encodeURIComponent(newReceiptId)}`,
        rider_name,
        mobile,
        vehicle_id,
        battery_id,
        rent: rentAmt,
        deposit: depAmt,
        status: 'Active Ride',
        total: totalAmt,
        cash_voucher_number: cashVoucher,
        voucher_number: cashVoucher
      }
    });
  } catch (err) {
    console.error('Error creating new ride:', err);
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 2. Retain Ride Registration Handler (supports both /api/rides/retain and /api/retain-rider)
const handleRetainRide = async (req, res) => {
  try {
    const {
      rider_name,
      name,
      mobile,
      vehicle_id,
      battery_id,
      package_name,
      plan,
      rent,
      deposit,
      total,
      zone_name,
      zone,
      return_date,
      extension_days,
      additional_rent
    } = req.body;

    const rName = rider_name || name || 'Returning Rider';
    const cleanMob = (mobile || '').replace(/\D/g, '').slice(-10);
    const rentRaw = rent !== undefined && rent !== null && rent !== '' ? rent : additional_rent;
    const rentAmt = (rentRaw !== undefined && rentRaw !== null && rentRaw !== '') ? parseFloat(rentRaw) : 0;
    const depAmt = (deposit !== undefined && deposit !== null && deposit !== '') ? parseFloat(deposit) : 0;
    const totalAmt = (total !== undefined && total !== null && total !== '') ? parseFloat(total) : (rentAmt + depAmt);
    const packageName = package_name || plan || `Retain Ride (+${extension_days || 7} days)`;
    const vehicleCode = vehicle_id || 'EV-450X-202401';
    const batteryCode = battery_id || 'BAT-MNZ-001';
    const resolvedZone = zone_name || zone || 'Gotri Zone';
    const { computePackageReturnDate } = require('../utils/rideDateUtils');
    const retainStart = req.body.rental_start_date ? new Date(req.body.rental_start_date) : new Date();
    const endDate = computePackageReturnDate(retainStart, packageName, return_date, Number(extension_days) || 1);

    let insertedId = `RET-${Date.now().toString().slice(-6)}`;
    let retainRiderId = null;
    let retainRideId = null;

    try {
      retainRiderId = await resolveOrCreateRiderId(mobile || cleanMob);
      retainRideId = await generateNextRideId('RR');

      const ins = await db.query(`
        INSERT INTO renters (
          rider_id, ride_id, rider_name, mobile, vehicle_id, battery_id, package_name,
          rental_start_date, return_date, status, rent, deposit, total, zone, kyc_status, booking_source, created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), $8, 'Retain Ride', $9, $10, $11, $12, 'Verified', 'Retain Form', NOW())
        RETURNING id
      `, [retainRiderId, retainRideId, rName, mobile || cleanMob, vehicleCode, batteryCode, packageName, endDate, rentAmt, depAmt, totalAmt, resolvedZone]);
      if (ins.rows[0]) insertedId = ins.rows[0].id;
    } catch (dbErr) {
      console.warn('DB error in retain ride:', dbErr.message);
    }

    const isCash = String(req.body.payment_method || req.body.pay_method || req.body.payment_mode || '').toLowerCase().includes('cash');
    let cashVoucher = req.body.cash_voucher_number || req.body.voucher_number || req.body.cash_receipt || null;
    if (isCash && !cashVoucher) {
      const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      cashVoucher = `CSH-VCHR-${todayStr}-${Math.floor(1000 + Math.random() * 9000)}`;
    }

    // Record Split / Company QR components for Retain Ride
    let retainSplitRecorded = [];
    if (Array.isArray(req.body.payment_components) && req.body.payment_components.length > 0) {
      retainSplitRecorded = await recordPaymentComponents({
        components: req.body.payment_components,
        referenceId: retainRideId || String(insertedId),
        mobile: mobile || cleanMob,
        customerName: rName,
        purpose: `Retain Ride (${packageName})`,
        payuTxId: req.body.payu_tx_id,
        cashVoucher,
        companyQrUtr: req.body.company_qr_utr,
        companyQrConfirmed: req.body.company_qr_confirmed,
        totalAmount: totalAmt,
        paymentMethod: req.body.payment_method || req.body.pay_method || req.body.payment_mode,
      });
    } else if (String(req.body.payment_method || req.body.pay_method || req.body.payment_mode || '').toLowerCase().includes('qr')) {
      retainSplitRecorded = await recordPaymentComponents({
        components: null,
        referenceId: retainRideId || String(insertedId),
        mobile: mobile || cleanMob,
        customerName: rName,
        purpose: `Retain Ride (${packageName})`,
        companyQrUtr: req.body.company_qr_utr,
        companyQrConfirmed: req.body.company_qr_confirmed,
        totalAmount: totalAmt,
        paymentMethod: 'company_qr',
      });
    } else if (isCash && totalAmt > 0) {
      try {
        await db.query(`
          INSERT INTO payment_transactions (
            transaction_id, reference_id, amount, payment_method, status, mobile, customer_name, purpose
          )
          VALUES ($1, $2, $3, 'Cash', 'SUCCESS', $4, $5, $6)
          ON CONFLICT (transaction_id) DO NOTHING
        `, [
          cashVoucher,
          String(insertedId),
          totalAmt,
          mobile || cleanMob,
          rName,
          `Retain Ride (${packageName})`
        ]);
      } catch (_) {}
    } else if (req.body.payu_tx_id) {
      try {
        const gwCheck = await verifyPayUPaymentWithGateway(req.body.payu_tx_id);
        const isGwSuccess = gwCheck && gwCheck.verified && gwCheck.status === 'Success';
        const gwStatus = isGwSuccess ? 'Success' : (gwCheck?.status === 'Failed' ? 'Failed' : 'Pending');
        const ptStatus = isGwSuccess ? 'SUCCESS' : (gwCheck?.status === 'Failed' ? 'FAILED' : 'PENDING');
        const errorMsg = isGwSuccess ? null : (gwCheck?.errorMsg || 'Transaction not confirmed at PayU gateway');

        await db.query(`
          UPDATE payu_payments
          SET status = $1,
              error_message = $2,
              rider_name = COALESCE(NULLIF($3, ''), rider_name),
              mobile = COALESCE(NULLIF($4, ''), mobile),
              reservation_id = COALESCE(reservation_id, $5),
              payu_id = COALESCE($6, payu_id),
              bank_ref_num = COALESCE($7, bank_ref_num),
              raw_response = COALESCE($8, raw_response),
              updated_at = NOW()
          WHERE tx_id = $9
        `, [
          gwStatus,
          errorMsg,
          rName,
          mobile || cleanMob,
          String(insertedId),
          gwCheck?.payuId || null,
          gwCheck?.bankRefNum || null,
          gwCheck?.raw ? JSON.stringify(gwCheck.raw) : null,
          req.body.payu_tx_id
        ]);
        await db.query(`
          UPDATE payment_transactions
          SET status = $1,
              customer_name = COALESCE(NULLIF($2, ''), customer_name),
              mobile = COALESCE(NULLIF($3, ''), mobile),
              updated_at = NOW()
          WHERE transaction_id = $4
        `, [ptStatus, rName, mobile || cleanMob, req.body.payu_tx_id]);
      } catch (_) {}
    }

    // Increment coupon usage if applied
    if (req.body.coupon_code) {
      db.query(
        `UPDATE coupons 
         SET current_usage = COALESCE(current_usage, 0) + 1,
             status = CASE WHEN redemption_limit > 0 AND (COALESCE(current_usage, 0) + 1) >= redemption_limit THEN 'Utilized' ELSE status END
         WHERE LOWER(code) = LOWER($1)`,
        [String(req.body.coupon_code).trim()]
      ).catch(() => {});
    }

    // Persist vehicle inspection photos uploaded during retain ride
    if (req.body.documents && typeof req.body.documents === 'object') {
      const rDocs = req.body.documents;
      const retainDocEntries = [
        { kind: 'pre_ride_front', fileName: 'Retain Ride Vehicle Front View', url: rDocs.veh_front || rDocs['Front Angle'] },
        { kind: 'pre_ride_rear', fileName: 'Retain Ride Vehicle Rear View', url: rDocs.veh_rear || rDocs['Rear Angle'] },
        { kind: 'pre_ride_left', fileName: 'Retain Ride Vehicle Left View', url: rDocs.veh_left || rDocs['Left Side'] },
        { kind: 'pre_ride_right', fileName: 'Retain Ride Vehicle Right View', url: rDocs.veh_right || rDocs['Right Side'] },
        { kind: 'odometer', fileName: 'Retain Ride Odometer Reading', url: rDocs.odometer || rDocs['Odometer Reading'] },
        { kind: 'chassis', fileName: 'Retain Ride Chassis Number', url: rDocs.chassis || rDocs['Chassis Number'] },
        { kind: 'other_documents', fileName: 'Other Supporting Document', url: rDocs.other_documents || rDocs.other },
      ];
      for (const d of retainDocEntries) {
        if (d.url && typeof d.url === 'string' && d.url.trim().length > 5) {
          try {
            await db.query(`
              INSERT INTO documents (
                mobile, kind, file_name, url, status, created_at, updated_at
              )
              VALUES ($1, $2, $3, $4, 'Verified', NOW(), NOW())
            `, [mobile || cleanMob, d.kind, d.fileName, d.url]);
          } catch (_) {}
        }
      }
    }

    try {
      await delByPattern('documents:*');
      await delByPattern('renters:*');
      await delByPattern('payments:*');
    } catch (_) {}

    const retainReceiptId = retainRideId || cashVoucher || req.body.payu_tx_id || (retainSplitRecorded[0]?.transaction_id) || String(insertedId);

    sendWhatsAppReceipt({
      mobile: mobile || cleanMob,
      name: rName,
      invoice_no: retainReceiptId,
      invoice_date: fmtDDMMYYYY(),
      plan: `${packageName} (${vehicleCode})`,
      amount: totalAmt.toFixed(2),
      receipt_url: `/api/receipts/${encodeURIComponent(retainReceiptId)}`
    }).catch(() => {});

    // Ensure vehicle inventory marks as In Ride with current renter
    if (vehicleCode) {
      await db.query(`
        UPDATE vehicles 
        SET vehicle_status = 'In Ride', status = 'Online', renter_name = $1 
        WHERE code = $2 OR registration_number = $2
      `, [rName, vehicleCode]);
    }
    if (batteryCode) {
      await db.query(`
        UPDATE batteries 
        SET status = 'in_use' 
        WHERE battery_id = $1 OR id::text = $1
      `, [batteryCode]);
    }
    await delByPattern('vehicles:*');
    await delByPattern('batteries:*');
    await delByPattern('renters:*');
    await delByPattern('stats:*');

    res.status(200).json({
      status: 'success',
      message: 'Ride retained successfully! WhatsApp receipt sent.',
      data: {
        id: insertedId,
        rider_id: retainRiderId,
        ride_id: retainRideId,
        receipt_id: retainReceiptId,
        receipt_url: `/api/receipts/${encodeURIComponent(retainReceiptId)}`,
        rider_name: rName,
        mobile: mobile || cleanMob,
        vehicle_id: vehicleCode,
        battery_id: batteryCode,
        package_name: packageName,
        status: 'Retain Ride',
        total: totalAmt
      }
    });
  } catch (err) {
    console.error('Error retaining ride:', err);
    res.status(500).json({ status: 'error', message: err.message });
  }
};

router.post('/retain', handleRetainRide);
router.post('/', (req, res, next) => {
  if (req.baseUrl && req.baseUrl.includes('retain')) {
    return handleRetainRide(req, res);
  }
  next();
});

// 3. POST /api/rides/return - Return Ride Registration, Maintenance Routing & Deposit Refund Routing
router.post('/return', async (req, res) => {
  try {
    const {
      rider_name,
      mobile,
      vehicle_id,
      return_condition,
      refund_deposit,
      notes,
      damage_detected,
      damage_cost,
      damage_category,
      // 26-Item Inspection & Assessment fields
      inspection_items,
      total_penalty,
      final_vehicle_status,
      maintenance_required,
      maintenance_priority,
      assigned_technician,
      final_remarks,
      inspector_name
    } = req.body;
    const cleanMob = (mobile || '').replace(/\D/g, '').slice(-10);

    const calculatedPenalty = parseFloat(total_penalty !== undefined ? total_penalty : damage_cost) || 0;
    const needsMaintenance = maintenance_required === 'Yes' || final_vehicle_status === 'Maintenance Required';
    const isDamaged = Boolean(
      needsMaintenance ||
      calculatedPenalty > 0 ||
      damage_detected === true ||
      parseFloat(damage_cost) > 0 ||
      ['minor', 'major', 'damaged', 'dirty', 'issue'].includes(String(return_condition || '').toLowerCase()) ||
      String(return_condition || '').toLowerCase().includes('damage') ||
      String(notes || '').toLowerCase().includes('damage') ||
      String(final_remarks || '').toLowerCase().includes('damage')
    );

    try {
      // Mark ONLY currently active ride row(s) as Returned without overwriting their scheduled return_date
      await db.query(`
        UPDATE renters 
        SET status = 'Return'
        WHERE ((mobile LIKE $1 AND mobile != '') OR vehicle_id = $2)
          AND LOWER(COALESCE(status, '')) NOT IN ('return', 'returned', 'refunded', 'cancelled')
      `, [`%${cleanMob}%`, vehicle_id]);

      // Generate dedicated Return Ride transaction entry (EVR-YYYY-MM-DD-RT-XXX) preserving full audit trail
      const rtRideId = await generateNextRideId('RT');
      const rtRiderId = await resolveOrCreateRiderId(mobile || cleanMob);
      const srcRes = await db.query(
        `SELECT rider_name, battery_id, package_name, zone, rental_start_date FROM renters
         WHERE ((mobile LIKE $1 AND mobile != '') OR vehicle_id = $2)
         ORDER BY created_at DESC LIMIT 1`,
        [`%${cleanMob}%`, vehicle_id]
      ).catch(() => ({ rows: [] }));
      const src = srcRes.rows[0] || {};
      await db.query(
        `INSERT INTO renters (
           rider_id, ride_id, rider_name, mobile, vehicle_id, battery_id, package_name,
           rental_start_date, return_date, status, rent, deposit, total, zone, kyc_status, booking_source, created_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), 'Return', 0, 0, $9, $10, 'Verified', 'Return Ride', NOW())`,
        [
          rtRiderId,
          rtRideId,
          rider_name || src.rider_name || 'Rider',
          mobile || cleanMob,
          vehicle_id || null,
          src.battery_id || null,
          src.package_name || 'Return',
          src.rental_start_date || new Date(),
          Number(calculatedPenalty || 0),
          src.zone || 'Gotri Zone',
        ]
      ).catch(e => console.warn('Could not insert Return Ride RT transaction:', e.message));

      // Route vehicle status in PostgreSQL according to final assessment
      if (vehicle_id) {
        if (final_vehicle_status === 'On Hold') {
          await db.query(`
            UPDATE vehicles 
            SET vehicle_status = 'On Hold', renter_name = 'On Hold (Inspection Pending)' 
            WHERE code = $1 OR registration_number = $1
          `, [vehicle_id]);
        } else if (final_vehicle_status === 'Accident Review') {
          await db.query(`
            UPDATE vehicles 
            SET vehicle_status = 'Accident Review', renter_name = 'Accident Investigation Review' 
            WHERE code = $1 OR registration_number = $1
          `, [vehicle_id]);
        } else if (needsMaintenance || isDamaged) {
          await db.query(`
            UPDATE vehicles 
            SET vehicle_status = 'Maintenance', renter_name = 'Maintenance Required' 
            WHERE code = $1 OR registration_number = $1
          `, [vehicle_id]);

          const ticketId = `MAIN-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
          const estCost = calculatedPenalty > 0 ? calculatedPenalty : 600.00;
          await db.query(`
            INSERT INTO maintenance_orders (
              ticket_id, vehicle_code, vehicle_model, vehicle_category, 
              issue_category, description, assigned_technician, service_center, 
              priority, status, estimated_cost, zone
            )
            VALUES ($1, $2, 'Evegah City', 'E-Scooter', $3, $4, $5, 'Central Workshop', $6, 'Scheduled', $7, 'Gotri Zone')
          `, [
            ticketId,
            vehicle_id,
            damage_category || 'Return Inspection Defect',
            final_remarks || notes || `Flagged during 26-point return inspection (${return_condition || 'Penalty Assessment'}).`,
            assigned_technician || 'Central Workshop Technician',
            maintenance_priority || 'High',
            estCost
          ]).catch(e => console.warn('Could not auto-insert maintenance order on return:', e.message));
        } else {
          await db.query(`
            UPDATE vehicles 
            SET vehicle_status = 'Available', renter_name = 'None (Available)' 
            WHERE code = $1 OR registration_number = $1
          `, [vehicle_id]);
        }
      }

      // Record detailed 26-item checklist inspection in return_inspections table
      await db.query(`
        INSERT INTO return_inspections (
          mobile, vehicle_id, damage_charge, total_charges, line_items, correction_note, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, NOW())
      `, [
        cleanMob || mobile,
        vehicle_id,
        calculatedPenalty,
        calculatedPenalty,
        JSON.stringify({
          inspection_items: inspection_items || [],
          total_penalty: calculatedPenalty,
          final_vehicle_status: final_vehicle_status || (isDamaged ? 'Maintenance Required' : 'Available for Next Ride'),
          maintenance_required: maintenance_required || (isDamaged ? 'Yes' : 'No'),
          maintenance_priority: maintenance_priority || 'Medium',
          assigned_technician: assigned_technician || 'Central Workshop',
          inspector_name: inspector_name || 'Verified Inspector'
        }),
        final_remarks || notes || '26-Point E-Scooter Inspection Completed'
      ]).catch(e => console.warn('Could not record return_inspections:', e.message));

      // Release battery back to available
      const renterRec = await db.query(
        "SELECT battery_id, deposit FROM renters WHERE (mobile LIKE $1 AND mobile != '') OR vehicle_id = $2 ORDER BY id DESC LIMIT 1",
        [`%${cleanMob}%`, vehicle_id]
      );
      if (renterRec.rows[0]?.battery_id) {
        await db.query(`
          UPDATE batteries 
          SET status = 'available' 
          WHERE battery_id = $1 OR id::text = $1
        `, [renterRec.rows[0].battery_id]);
      }

      // Record in reservations table for Deposit Refund Dashboard only if an actual reservation exists or deposit > 0
      const renterDep = renterRec.rows[0]?.deposit !== undefined && renterRec.rows[0]?.deposit !== null ? parseFloat(renterRec.rows[0].deposit) : null;
      const existingRes = await db.query(
        "SELECT id, deposit FROM reservations WHERE (mobile LIKE $1 AND mobile != '') OR vehicle_number = $2 ORDER BY id DESC LIMIT 1",
        [`%${cleanMob}%`, vehicle_id]
      ).catch(() => ({ rows: [] }));
      const resDep = existingRes.rows[0]?.deposit !== undefined && existingRes.rows[0]?.deposit !== null ? parseFloat(existingRes.rows[0].deposit) : null;
      const originalDep = renterDep !== null ? renterDep : (resDep !== null ? resDep : 0);
      const penaltyDeduction = calculatedPenalty > 0 ? calculatedPenalty : (refund_deposit !== undefined && refund_deposit !== null && refund_deposit !== '' ? Math.max(0, originalDep - parseFloat(refund_deposit)) : 0);
      const deductionsAmt = Math.min(originalDep, penaltyDeduction);
      const depRefund = originalDep > 0 ? Math.max(0, originalDep - deductionsAmt) : 0;
      const depStatus = originalDep > 0 ? 'Pending_Refund' : 'None';

      const resUpdate = await db.query(`
        UPDATE reservations
        SET status = 'Completed',
            returned_at = NOW(),
            return_condition = $1,
            return_notes = $2,
            deposit_status = $3,
            refund_amount = $4,
            refund_deductions = $5
        WHERE (mobile LIKE $6 AND mobile != '') OR vehicle_number = $7
        RETURNING id
      `, [final_vehicle_status || return_condition || (isDamaged ? 'Damaged / Inspection Defect' : 'Available for Next Ride'), final_remarks || notes || '', depStatus, depRefund, deductionsAmt, `%${cleanMob}%`, vehicle_id]);

      if (resUpdate.rows.length === 0 && originalDep > 0) {
        await db.query(`
          INSERT INTO reservations (
            reservation_id, customer_name, mobile, package_type, vehicle_number,
            deposit, status, deposit_status, refund_amount, refund_deductions, return_condition, return_notes, returned_at, booking_source
          )
          VALUES ($1, $2, $3, 'Rental Plan', $4, $5, 'Completed', $6, $7, $8, $9, $10, NOW(), 'Form')
        `, [
          `RID-${Date.now().toString().slice(-6)}`,
          rider_name || 'Rider',
          mobile || cleanMob,
          vehicle_id || 'EVM102502',
          originalDep,
          depStatus,
          depRefund,
          deductionsAmt,
          return_condition || (isDamaged ? 'Damaged / Inspection Failed' : 'Clean / Good'),
          notes || ''
        ]).catch(err => console.warn('Could not insert reservation for return:', err.message));
      }

      await delByPattern('reservations:*');
      await delByPattern('vehicles:*');
      await delByPattern('batteries:*');
      await delByPattern('renters:*');
      await delByPattern('stats:*');
      await delByPattern('maintenance:*');
    } catch (dbErr) {
      console.warn('DB return update error:', dbErr.message);
    }

    const finalRefundDeposit = (refund_deposit !== undefined && refund_deposit !== null && refund_deposit !== '')
      ? parseFloat(refund_deposit)
      : 0;

    sendWhatsAppReceipt({
      mobile: mobile || cleanMob,
      name: rider_name || 'Rider',
      invoice_no: `RTN-${Date.now().toString().slice(-6)}`,
      invoice_date: new Date().toLocaleDateString('en-IN'),
      plan: `Vehicle Return Completed (${vehicle_id || 'EV'})`,
      amount: finalRefundDeposit.toFixed(2)
    }).catch(() => {});

    res.json({
      status: 'success',
      message: isDamaged
        ? 'Ride return completed. Vehicle condition did not meet inspection criteria and has been routed to Maintenance. Refund request sent to Deposit Refunds page.'
        : 'Ride returned successfully! Vehicle is now Available and refund request has been routed to the Deposit Refunds page.',
      data: {
        rider_name,
        mobile,
        vehicle_id,
        status: 'Return',
        vehicle_status: isDamaged ? 'Maintenance' : 'Available',
        deposit_status: finalRefundDeposit > 0 ? 'Pending_Refund' : 'None',
        refund_deposit: finalRefundDeposit
      }
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 4. GET /api/rides/active - List All Currently Active Rides (with Vehicle, Battery & Extension details)
// GET /api/rides/active - Fetch all Active, Retained, and Extended Rides
router.get('/active', async (req, res) => {
  try {
    const rawZone = (req.query.zone || '').trim();
    const search = (req.query.search || '').trim();
    const isAllZones = !rawZone || rawZone.toLowerCase() === 'all zones' || rawZone.toLowerCase() === 'all';
    const cacheKey = `rides:active:${isAllZones ? 'all' : rawZone}:${search.toLowerCase()}`;
    const cached = await getCache(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    const params = [];
    let zoneClause = '';
    if (!isAllZones) {
      const { buildZoneSqlFilter } = require('../utils/zoneHelper');
      const zf = buildZoneSqlFilter(rawZone, ['r.zone', 'v.zone'], params, 1);
      zoneClause = zf.sqlClause;
    }

    let searchClause = '';
    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      searchClause = ` AND (r.rider_name ILIKE $${idx} OR r.mobile ILIKE $${idx} OR r.vehicle_id ILIKE $${idx} OR r.ride_id ILIKE $${idx} OR r.rider_id ILIKE $${idx}) `;
    }

    const query = `
      SELECT 
        r.id,
        r.rider_id,
        r.ride_id,
        r.rider_name,
        r.mobile,
        r.vehicle_id,
        r.battery_id,
        r.package_name,
        r.rental_start_date,
        r.return_date,
        r.status,
        r.rent,
        r.deposit,
        r.total,
        r.wallet_balance,
        CASE WHEN r.avatar_url LIKE 'data:%' AND LENGTH(r.avatar_url) > 20000 THEN NULL ELSE r.avatar_url END AS avatar_url,
        r.zone AS renter_zone,
        r.created_at,
        v.registration_number,
        COALESCE(v.evegah_model_name, v.vehicle_model, 'Evegah City') as vehicle_model,
        COALESCE(v.battery_pct, 85) as battery_percentage,
        v.zone as vehicle_zone,
        b.soc as battery_soc,
        b.voltage as battery_voltage
      FROM renters r
      LEFT JOIN vehicles v ON (v.code = r.vehicle_id OR v.registration_number = r.vehicle_id)
      LEFT JOIN batteries b ON (b.battery_id = r.battery_id OR b.id::text = r.battery_id)
      WHERE LOWER(TRIM(COALESCE(r.status, ''))) IN ('active ride', 'active', 'in ride', 'ongoing', 'retain ride', 'retained', 'extended', 'extend', 'extend ride', 'exchange', 'exchanged', 'vehicle exchange')
      ${zoneClause}
      ${searchClause}
      ORDER BY COALESCE(r.rental_start_date, r.created_at) DESC, r.created_at DESC
      LIMIT 150
    `;
    const dbRes = await db.query(query, params);

    const { computePackageReturnDate, isBuggyMidnightOrOneThirtyIst } = require('../utils/rideDateUtils');
    const now = new Date();
    const activeRides = dbRes.rows.map(row => {
      const startDate = (!row.rental_start_date || isBuggyMidnightOrOneThirtyIst(row.rental_start_date))
        ? new Date(row.created_at || now)
        : new Date(row.rental_start_date);
      const returnDate = computePackageReturnDate(startDate, row.package_name, row.return_date, 1);

      const diffMs = returnDate.getTime() - now.getTime();
      const remainingHours = Math.round(diffMs / (1000 * 60 * 60));
      const remainingDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
      const isOverdue = diffMs < 0;

      return {
        ...row,
        rental_start_date: startDate.toISOString(),
        return_date: returnDate.toISOString(),
        expected_return_date: returnDate.toISOString(),
        remaining_hours: remainingHours,
        remaining_days: remainingDays,
        is_overdue: isOverdue,
        battery_soc: row.battery_soc || row.battery_percentage || 85,
        zone: row.renter_zone || row.vehicle_zone || 'Gotri Zone'
      };
    });

    const payload = {
      status: 'success',
      count: activeRides.length,
      data: activeRides
    };
    setCache(cacheKey, payload, 15);
    res.json(payload);
  } catch (err) {
    console.error('Error fetching active rides:', err);
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// GET /api/rides/active/:identifier - Get Active Ride for a Specific Rider (Mobile, Vehicle or ID)
router.get('/active/:identifier', async (req, res) => {
  try {
    const { identifier } = req.params;
    const cleanId = String(identifier || '').trim();
    const cleanMob = cleanId.replace(/\D/g, '').slice(-10);

    const query = `
      SELECT 
        r.id,
        r.rider_name,
        r.mobile,
        r.vehicle_id,
        r.battery_id,
        r.package_name,
        r.rental_start_date,
        r.return_date,
        r.status,
        r.rent,
        r.deposit,
        r.total,
        r.wallet_balance,
        r.avatar_url,
        r.created_at,
        v.registration_number,
        COALESCE(v.evegah_model_name, v.vehicle_model, 'Evegah City') as vehicle_model,
        COALESCE(v.battery_pct, 85) as battery_percentage,
        v.zone as vehicle_zone,
        b.soc as battery_soc,
        b.voltage as battery_voltage
      FROM renters r
      LEFT JOIN vehicles v ON (v.code = r.vehicle_id OR v.registration_number = r.vehicle_id)
      LEFT JOIN batteries b ON (b.battery_id = r.battery_id OR b.id::text = r.battery_id)
      WHERE LOWER(TRIM(COALESCE(r.status, ''))) IN ('active ride', 'active', 'in ride', 'ongoing', 'retain ride', 'retained', 'extended', 'extend', 'extend ride', 'exchange', 'exchanged', 'vehicle exchange')
        AND (
          (r.mobile LIKE $1 AND $1 != '')
          OR r.vehicle_id = $2
          OR v.registration_number = $2
          OR r.id::text = $2
        )
      ORDER BY r.rental_start_date DESC, r.created_at DESC
      LIMIT 1
    `;

    const dbRes = await db.query(query, [`%${cleanMob}%`, cleanId]);
    // Check reservations if not found in renters
    if (dbRes.rows.length === 0) {
      const resQuery = `
        SELECT 
          r.id,
          r.reservation_id,
          r.customer_name as rider_name,
          r.mobile,
          r.vehicle_number as vehicle_id,
          r.battery_id,
          r.package_type as package_name,
          COALESCE(r.pickup_datetime::timestamp, r.created_at) as rental_start_date,
          r.drop_datetime::timestamp as return_date,
          r.status,
          r.fare as rent,
          r.deposit,
          (COALESCE(r.fare, 0) + COALESCE(r.deposit, 0)) as total,
          0.00 as wallet_balance,
          null as avatar_url,
          r.created_at,
          r.vehicle_number as registration_number,
          r.vehicle_model,
          COALESCE(b.soc, 88) as battery_soc,
          COALESCE(b.voltage, 54.2) as battery_voltage,
          r.pickup_zone as vehicle_zone
        FROM reservations r
        LEFT JOIN batteries b ON (b.battery_id = r.battery_id)
        WHERE (r.mobile LIKE $1 OR r.vehicle_number = $2 OR r.reservation_id = $2)
          AND (
            r.status IN ('Active Ride', 'Ongoing', 'Active', 'In Ride')
            OR (r.vehicle_number IS NOT NULL AND r.vehicle_number != '' AND r.vehicle_number != '—' AND r.status NOT IN ('Completed', 'Cancelled', 'Returned'))
          )
        ORDER BY r.created_at DESC
        LIMIT 1
      `;
      const fallbackRes = await db.query(resQuery, [`%${cleanMob}%`, cleanId]).catch(() => ({ rows: [] }));
      if (fallbackRes.rows.length > 0) {
        dbRes.rows = fallbackRes.rows;
      }
    }
    if (dbRes.rows.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'No active ride found for the specified rider/vehicle'
      });
    }

    const row = dbRes.rows[0];
    const now = new Date();
    const startDate = row.rental_start_date ? new Date(row.rental_start_date) : new Date(row.created_at);
    let returnDate = row.return_date ? new Date(row.return_date) : null;
    if (!returnDate) {
      returnDate = new Date(startDate.getTime() + 7 * 24 * 60 * 60 * 1000);
    }

    const diffMs = returnDate.getTime() - now.getTime();
    const remainingHours = Math.round(diffMs / (1000 * 60 * 60));
    const remainingDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    const isOverdue = diffMs < 0;

    // Standard available extension plans ready for mobile app & admin dashboard
    const extensionPlans = [
      { id: 'ext_2h', label: '2 Hours Extension', hours: 2, days: 0, fare: 60 },
      { id: 'ext_4h', label: '4 Hours Extension', hours: 4, days: 0, fare: 120 },
      { id: 'ext_1d', label: '1 Day (24 Hours)', hours: 24, days: 1, fare: 300 },
      { id: 'ext_3d', label: '3 Days Extension', hours: 72, days: 3, fare: 850 },
      { id: 'ext_7d', label: '7 Days (Weekly)', hours: 168, days: 7, fare: 1800 }
    ];

    res.json({
      status: 'success',
      data: {
        active_ride: {
          ...row,
          expected_return_date: returnDate.toISOString(),
          remaining_hours: remainingHours,
          remaining_days: remainingDays,
          is_overdue: isOverdue,
          battery_soc: row.battery_soc || row.battery_percentage || 85,
          zone: row.vehicle_zone || 'Gotri Zone'
        },
        extension_plans: extensionPlans,
        primary_payment_gateway: 'payu'
      }
    });
  } catch (err) {
    console.error('Error fetching rider active ride:', err);
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 5. POST /api/rides/extend - Extend Ride Duration Directly (Without Returning Vehicle)
router.post('/extend', async (req, res) => {
  try {
    const {
      rider_name,
      mobile,
      vehicle_id,
      extension_hours,
      extension_days,
      additional_fare,
      payment_method = 'payu',
      transaction_id,
      reason,
      notes,
      deposit_carry_forward,
      carried_deposit,
      coupon_code,
      coupon_discount,
      payment_components,
      company_qr_utr,
      company_qr_confirmed
    } = req.body;

    const cleanMob = (mobile || '').replace(/\D/g, '').slice(-10);
    const addAmt = parseFloat(additional_fare || 0);

    if (addAmt <= 0 && !extension_hours && !extension_days) {
      return res.status(400).json({ status: 'error', message: 'Valid extension duration and fare are required' });
    }

    // 1. Locate active renter
    let renterQuery = await db.query(
      "SELECT * FROM renters WHERE (mobile LIKE $1 AND mobile != '') OR vehicle_id = $2 ORDER BY created_at DESC LIMIT 1",
      [`%${cleanMob}%`, vehicle_id]
    );

    const renter = renterQuery.rows.length > 0 ? renterQuery.rows[0] : null;
    const resolvedName = (rider_name || renter?.rider_name || 'Rider').trim();
    const resolvedVeh = vehicle_id || renter?.vehicle_id || 'EV-ALLOCATED';

    // 2. Handle Wallet Payment method
    if (String(payment_method).toLowerCase() === 'wallet') {
      const currentBalance = parseFloat(renter?.wallet_balance || 0);
      if (currentBalance < addAmt) {
        return res.status(400).json({
          status: 'error',
          message: `Insufficient wallet balance (₹${currentBalance.toFixed(2)}). Please add money or choose PayU.`
        });
      }

      // Deduct from wallet
      await db.query(
        "UPDATE renters SET wallet_balance = wallet_balance - $1 WHERE id = $2",
        [addAmt, renter.id]
      );

      // Record wallet transaction
      try {
        await db.query(`
          INSERT INTO wallet_transactions (mobile, title, subtitle, amount, type, status, payment_method, transaction_id)
          VALUES ($1, $2, $3, $4, 'Debit', 'Success', 'Wallet', $5)
        `, [
          cleanMob,
          'Ride Duration Extension',
          `Extended Ride on ${resolvedVeh}`,
          addAmt,
          `EXT-WLT-${Date.now()}`
        ]);
      } catch (wErr) {
        console.warn('Wallet debit transaction logging notice:', wErr.message);
      }
    }

    // 3. Compute Extension Start (= original ride return_date) and New Return Date (preserving exact time-of-day)
    const extStartDate = renter?.return_date ? new Date(renter.return_date) : new Date();
    const addDays = parseInt(extension_days || 0, 10);
    const addHours = parseInt(extension_hours || 0, 10);

    const extEndDate = new Date(extStartDate.getTime());
    if (addDays > 0) {
      extEndDate.setDate(extEndDate.getDate() + addDays);
    } else if (addHours > 0) {
      extEndDate.setTime(extEndDate.getTime() + addHours * 60 * 60 * 1000);
    } else {
      extEndDate.setDate(extEndDate.getDate() + 1);
    }

    const durationText = addDays > 0
      ? `${addDays} ${addDays === 1 ? 'Day' : 'Days'}`
      : `${addHours || 1} ${(addHours || 1) === 1 ? 'Hour' : 'Hours'}`;
    const carriedDepAmt = deposit_carry_forward !== false ? parseFloat(carried_deposit || renter?.deposit || 0) : 0;
    const newDepositAmt = deposit_carry_forward !== false ? 0 : parseFloat(req.body.new_deposit || req.body.deposit || 0);
    const totalPayableExt = addAmt + newDepositAmt;
    const originalRideRef = renter?.ride_id || (renter?.id ? String(renter.id) : '');
    const extNotes = [
      originalRideRef ? `Original Ride Ref: ${originalRideRef}` : '',
      `Extension: ${durationText}`,
      carriedDepAmt > 0 ? `Deposit Carried Forward: ₹${carriedDepAmt.toFixed(2)}` : '',
      reason ? `Reason: ${reason}` : '',
      notes || ''
    ].filter(Boolean).join(' | ');
    const extPurpose = carriedDepAmt > 0
      ? `Extend Ride (${durationText}) | Deposit Carried Forward: ₹${carriedDepAmt.toFixed(2)}`
      : `Extend Ride (${durationText})`;

    const isCash = String(payment_method || '').toLowerCase().includes('cash');
    let cashVoucher = req.body.cash_voucher_number || req.body.cash_voucher_no || null;
    if (isCash && !cashVoucher) {
      const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      cashVoucher = `CSH-VCHR-${todayStr}-${Math.floor(1000 + Math.random() * 9000)}`;
    }
    const finalTxnId = transaction_id || cashVoucher || company_qr_utr || `EXT-${Date.now().toString().slice(-6)}`;
    let extRideId = finalTxnId;
    let extInsertedId = null;

    // 4. Create a NEW Extend Ride segment row (keeps original ride dates & charges intact!)
    try {
      const riderCode = renter?.rider_id || await resolveOrCreateRiderId(mobile || cleanMob);
      extRideId = await generateNextRideId('ER');
      const extPackageName = req.body.package_name || renter?.package_name || `Extend Ride (${durationText})`;
      const resolvedZone = renter?.zone || req.body.zone || '';
      const resolvedPm = isCash ? 'Cash' : (String(payment_method || '').toLowerCase().includes('qr') ? 'Company QR' : (payment_method || 'PayU'));

      const insExt = await db.query(`
        INSERT INTO renters (
          rider_id, ride_id, rider_name, mobile, email, date_of_birth, gender, address, present_address,
          aadhaar_number, emergency_contact_name, emergency_contact_phone,
          vehicle_id, battery_id, package_name,
          rental_start_date, return_date, status, rent, deposit, total,
          zone, avatar_url, additional_notes, payment_mode, kyc_status, booking_source, created_at
        )
        VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9,
          $10, $11, $12,
          $13, $14, $15,
          $16, $17, 'Extended', $18, $19, $20,
          $21, $22, $23, $24, COALESCE($25, 'Verified'), 'Extend Ride', NOW()
        )
        RETURNING id, ride_id
      `, [
        riderCode, extRideId, resolvedName, mobile || cleanMob,
        renter?.email || null, renter?.date_of_birth || null, renter?.gender || null,
        renter?.address || null, renter?.present_address || renter?.address || null,
        renter?.aadhaar_number || null, renter?.emergency_contact_name || null, renter?.emergency_contact_phone || null,
        resolvedVeh, renter?.battery_id || null, extPackageName,
        extStartDate, extEndDate, addAmt, newDepositAmt, totalPayableExt,
        resolvedZone, renter?.avatar_url || null, extNotes, resolvedPm, renter?.kyc_status || 'Verified'
      ]);
      if (insExt.rows[0]) {
        extInsertedId = insExt.rows[0].id;
        extRideId = insExt.rows[0].ride_id || extRideId;
      }

      if (resolvedVeh) {
        await db.query(`
          UPDATE vehicles 
          SET vehicle_status = 'In Ride', renter_name = COALESCE($1, renter_name) 
          WHERE code = $2 OR registration_number = $2
        `, [resolvedName, resolvedVeh]);
      }

      const newReturnDate = extEndDate;

      // Increment coupon usage if applied
      if (coupon_code) {
        db.query(
          `UPDATE coupons 
           SET current_usage = COALESCE(current_usage, 0) + 1,
               status = CASE WHEN redemption_limit > 0 AND (COALESCE(current_usage, 0) + 1) >= redemption_limit THEN 'Utilized' ELSE status END
           WHERE LOWER(code) = LOWER($1)`,
          [String(coupon_code).trim()]
        ).catch(() => {});
      }

      // Record in payment_transactions table (split components or single method)
      try {
        if (Array.isArray(payment_components) && payment_components.length > 0) {
          await recordPaymentComponents({
            components: payment_components,
            referenceId: renter?.ride_id || String(renter?.id || finalTxnId),
            mobile: cleanMob,
            customerName: resolvedName,
            purpose: extPurpose,
            payuTxId: transaction_id,
            cashVoucher,
            companyQrUtr: company_qr_utr,
            companyQrConfirmed: company_qr_confirmed,
            totalAmount: addAmt,
            paymentMethod: payment_method,
          });
        } else {
          const pmLabel = String(payment_method || '').toLowerCase().includes('qr')
            ? 'Company QR'
            : (isCash ? 'Cash' : (payment_method || 'PayU'));
          let extPtStatus = 'SUCCESS';
          if (pmLabel.toLowerCase().includes('payu') && transaction_id) {
            const gwCheck = await verifyPayUPaymentWithGateway(transaction_id);
            const isGwSuccess = gwCheck && gwCheck.verified && gwCheck.status === 'Success';
            extPtStatus = isGwSuccess ? 'SUCCESS' : (gwCheck?.status === 'Failed' ? 'FAILED' : 'PENDING');
            await db.query(`
              UPDATE payu_payments
              SET status = $1,
                  error_message = $2,
                  rider_name = COALESCE(NULLIF($3, ''), rider_name),
                  mobile = COALESCE(NULLIF($4, ''), mobile),
                  payu_id = COALESCE($5, payu_id),
                  bank_ref_num = COALESCE($6, bank_ref_num),
                  raw_response = COALESCE($7, raw_response),
                  updated_at = NOW()
              WHERE tx_id = $8
            `, [
              isGwSuccess ? 'Success' : (gwCheck?.status === 'Failed' ? 'Failed' : 'Pending'),
              isGwSuccess ? null : (gwCheck?.errorMsg || 'Transaction not confirmed at PayU gateway'),
              resolvedName,
              cleanMob,
              gwCheck?.payuId || null,
              gwCheck?.bankRefNum || null,
              gwCheck?.raw ? JSON.stringify(gwCheck.raw) : null,
              transaction_id
            ]);
          }
          await db.query(`
            INSERT INTO payment_transactions (
              transaction_id, reference_id, amount, payment_method, status, mobile, customer_name, purpose
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            ON CONFLICT (transaction_id) DO UPDATE SET status = EXCLUDED.status, purpose = EXCLUDED.purpose, updated_at = NOW()
          `, [finalTxnId, renter?.ride_id || String(renter?.id || finalTxnId), addAmt, pmLabel, extPtStatus, cleanMob, resolvedName, extPurpose]);
        }
      } catch (_) {}

      await delByPattern('payments:*');
      await delByPattern('reservations:*');
      await delByPattern('vehicles:*');
      await delByPattern('renters:*');
      await delByPattern('rides:*');
      await delByPattern('stats:*');
    } catch (dbErr) {
      console.warn('DB extend ride error:', dbErr.message);
    }

    // Send WhatsApp Receipt
    sendWhatsAppReceipt({
      mobile: mobile || cleanMob,
      name: resolvedName,
      invoice_no: extRideId || finalTxnId,
      invoice_date: fmtDDMMYYYY(),
      plan: `Ride Extended (${durationText})`,
      amount: totalPayableExt.toFixed(2),
      receipt_url: `/api/receipts/${encodeURIComponent(extRideId || finalTxnId)}?type=extend`
    }).catch(() => {});

    res.json({
      status: 'success',
      message: `Ride extended successfully by ${durationText}! New segment: ${fmtDDMMYYYY(extStartDate)} → ${fmtDDMMYYYY(extEndDate)}`,
      data: {
        id: extInsertedId,
        ride_id: extRideId,
        original_ride_id: originalRideRef || null,
        rider_name: resolvedName,
        mobile: cleanMob,
        vehicle_id: resolvedVeh,
        extension_start_date: extStartDate.toISOString(),
        new_return_date: extEndDate.toISOString(),
        additional_fare: addAmt,
        new_deposit: newDepositAmt,
        carried_deposit: carriedDepAmt,
        total_payable: totalPayableExt,
        coupon_code: coupon_code || null,
        coupon_discount: parseFloat(coupon_discount || 0),
        payment_method: payment_method || 'PayU',
        transaction_id: finalTxnId,
        receipt_id: extRideId || finalTxnId,
        receipt_url: `/api/receipts/${encodeURIComponent(extRideId || finalTxnId)}?type=extend`,
        status: 'Extended'
      }
    });
  } catch (err) {
    console.error('Ride extension error:', err);
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 6. POST /api/rides/extend/initiate-payu - Initiate PayU Payment for Ride Extension
router.post('/extend/initiate-payu', async (req, res) => {
  try {
    const { mobile, vehicle_id, additional_fare, extension_hours, extension_days, rider_name, return_url } = req.body;
    const addAmt = parseFloat(additional_fare || 0);

    if (addAmt <= 0) {
      return res.status(400).json({ status: 'error', message: 'Valid extension fare is required' });
    }

    const cleanMob = (mobile || '').replace(/\D/g, '').slice(-10) || '1800 889 8791';
    const txnid = `EVGEXTPAYU${Date.now()}${Math.floor(100 + Math.random() * 900)}`;

    const host = req.get('host') || 'evegah.cloud';
    const protocol = req.protocol === 'https' || req.get('x-forwarded-proto') === 'https' ? 'https' : 'http';

    // Initiate via internal PayU route directly
    const payuReq = await fetch(`${protocol}://${host}/api/payments/payu/initiate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: addAmt,
        rider_name: rider_name || 'Rider',
        mobile: cleanMob,
        purpose: 'extend',
        reservation_id: vehicle_id || 'EXT',
        return_url: return_url || `${protocol}://${host}/extend-ride?status=success`
      })
    });

    const payuRes = await payuReq.json();
    res.json(payuRes);
  } catch (err) {
    console.error('Error initiating PayU for extend ride:', err);
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 5. POST /api/rides/exchange - Exchange Vehicle / Swap Ride
router.post('/exchange', async (req, res) => {
  try {
    const {
      rider_name,
      mobile,
      old_vehicle_id,
      new_vehicle_id,
      old_battery_id,
      new_battery_id,
      reason,
      notes
    } = req.body;
    const cleanMob = (mobile || '').replace(/\D/g, '').slice(-10);

    const isDamaged = String(reason || '').toLowerCase().includes('damage') ||
                      String(reason || '').toLowerCase().includes('breakdown') ||
                      String(reason || '').toLowerCase().includes('issue') ||
                      String(reason || '').toLowerCase().includes('accident');

    try {
      await db.query(`
        UPDATE renters 
        SET vehicle_id = COALESCE($1, vehicle_id),
            battery_id = COALESCE($2, battery_id),
            status = 'Active Ride'
        WHERE (mobile LIKE $3 AND mobile != '') OR vehicle_id = $4
      `, [new_vehicle_id, new_battery_id, `%${cleanMob}%`, old_vehicle_id]);

      // Handle old vehicle: if damaged send to Maintenance, otherwise Available
      if (old_vehicle_id) {
        if (isDamaged) {
          await db.query(`
            UPDATE vehicles 
            SET vehicle_status = 'Maintenance', renter_name = 'Maintenance Required' 
            WHERE code = $1 OR registration_number = $1
          `, [old_vehicle_id]);

          const ticketId = `MAIN-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
          await db.query(`
            INSERT INTO maintenance_orders (
              ticket_id, vehicle_code, vehicle_model, vehicle_category, 
              issue_category, description, assigned_technician, service_center, 
              priority, status, estimated_cost, zone
            )
            VALUES ($1, $2, 'Evegah City', 'E-Scooter', $3, $4, 'Unassigned', 'Central Workshop', 'High', 'Scheduled', 600, 'Gotri Zone')
          `, [ticketId, old_vehicle_id, reason || 'Vehicle Swap Damage', notes || 'Vehicle swapped out due to reported damage/maintenance issue.']).catch(() => {});
        } else {
          await db.query(`
            UPDATE vehicles 
            SET vehicle_status = 'Available', renter_name = 'None (Available)' 
            WHERE code = $1 OR registration_number = $1
          `, [old_vehicle_id]);
        }
      }

      if (old_battery_id) {
        await db.query(`
          UPDATE batteries 
          SET status = 'available' 
          WHERE battery_id = $1 OR id::text = $1
        `, [old_battery_id]);
      }

      // Mark new vehicle as In Ride
      if (new_vehicle_id) {
        await db.query(`
          UPDATE vehicles 
          SET vehicle_status = 'In Ride', status = 'Online', renter_name = $1 
          WHERE code = $2 OR registration_number = $2
        `, [rider_name || 'Rider', new_vehicle_id]);
      }

      if (new_battery_id) {
        await db.query(`
          UPDATE batteries 
          SET status = 'in_use' 
          WHERE battery_id = $1 OR id::text = $1
        `, [new_battery_id]);
      }

      // Update reservation record with new vehicle
      await db.query(`
        UPDATE reservations
        SET vehicle_number = $1, battery_id = COALESCE($2, battery_id)
        WHERE (mobile LIKE $3 AND mobile != '') OR vehicle_number = $4
      `, [new_vehicle_id, new_battery_id, `%${cleanMob}%`, old_vehicle_id]).catch(() => {});

      await delByPattern('reservations:*');
      await delByPattern('vehicles:*');
      await delByPattern('batteries:*');
      await delByPattern('renters:*');
      await delByPattern('stats:*');
      await delByPattern('maintenance:*');
    } catch (dbErr) {
      console.warn('DB exchange vehicle error:', dbErr.message);
    }

    sendWhatsAppReceipt({
      mobile: mobile || cleanMob,
      name: rider_name || 'Rider',
      invoice_no: `EXC-${Date.now().toString().slice(-6)}`,
      invoice_date: new Date().toLocaleDateString('en-IN'),
      plan: `Vehicle Exchanged to ${new_vehicle_id}`,
      amount: '0.00'
    }).catch(() => {});

    res.json({
      status: 'success',
      message: `Vehicle successfully exchanged from ${old_vehicle_id} to ${new_vehicle_id}!${isDamaged ? ' Old vehicle routed to Maintenance.' : ''}`,
      data: {
        rider_name,
        mobile,
        old_vehicle_id,
        new_vehicle_id,
        new_battery_id,
        status: 'Active Ride'
      }
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// GET /api/rides/history/:identifier - List past & completed rides for a rider with details
router.get('/history/:identifier', async (req, res) => {
  try {
    const { identifier } = req.params;
    const cleanId = String(identifier || '').trim();
    const cleanMob = cleanId.replace(/\D/g, '').slice(-10);

    const query = `
      SELECT 
        'RID-' || rn.id::text as ride_id,
        COALESCE(rn.rider_name, 'Rider') as rider_name,
        rn.mobile,
        rn.vehicle_id,
        rn.battery_id,
        COALESCE(rn.package_name, 'Standard EV Plan') as package_name,
        rn.rental_start_date::text as ride_date,
        rn.return_date::text as return_date,
        COALESCE(rn.status, 'Active') as status,
        COALESCE(rn.rent, 0) as rent,
        COALESCE(rn.deposit, 0) as deposit,
        COALESCE(rn.total, 0) as total_cost,
        'UPI' as payment_mode,
        'TXN-ON-FILE' as transaction_id,
        'Gotri Hub' as pickup_zone,
        'Gotri Hub' as drop_zone,
        rn.created_at
      FROM renters rn
      WHERE ($1 != '%%' AND rn.mobile LIKE $1)
         OR rn.rider_name ILIKE $2
         OR rn.vehicle_id ILIKE $2

      UNION ALL

      SELECT 
        COALESCE(r.reservation_id, 'RES-' || r.id::text) as ride_id,
        COALESCE(r.customer_name, 'Rider') as rider_name,
        r.mobile,
        r.vehicle_number as vehicle_id,
        r.battery_id,
        COALESCE(r.package_type, 'Standard EV Plan') as package_name,
        r.reservation_date::text as ride_date,
        (r.created_at + INTERVAL '7 days')::date::text as return_date,
        COALESCE(r.status, 'Confirmed') as status,
        COALESCE(r.fare, 0) as rent,
        COALESCE(r.deposit, 0) as deposit,
        COALESCE(r.total_payable, 0) as total_cost,
        COALESCE(r.payment_mode, 'UPI') as payment_mode,
        COALESCE(r.transaction_id, 'TXN-ON-FILE') as transaction_id,
        COALESCE(r.pickup_zone, 'Gotri Hub') as pickup_zone,
        COALESCE(r.drop_zone, 'Gotri Hub') as drop_zone,
        r.created_at
      FROM reservations r
      WHERE ($1 != '%%' AND r.mobile LIKE $1)
         OR r.customer_name ILIKE $2
         OR r.vehicle_number ILIKE $2

      ORDER BY created_at DESC
      LIMIT 50
    `;

    const result = await db.query(query, [`%${cleanMob}%`, `%${cleanId}%`]);

    const formattedHistory = result.rows.map(row => ({
      rideId: row.ride_id,
      date: row.ride_date || new Date(row.created_at).toLocaleDateString('en-GB'),
      vehicleId: row.vehicle_id,
      batteryId: row.battery_id,
      package: row.package_name,
      distance: '6.4 km',
      time: '28 mins',
      cost: `₹ ${parseFloat(row.total_cost || row.rent || 45).toFixed(0)}`,
      amountNum: parseFloat(row.total_cost || row.rent || 45),
      deposit: parseFloat(row.deposit || 0),
      status: row.status,
      paymentMethod: row.payment_mode,
      pickupZone: row.pickup_zone,
      dropZone: row.drop_zone
    }));

    res.json({
      status: 'success',
      count: formattedHistory.length,
      data: formattedHistory
    });
  } catch (err) {
    console.error('Fetch ride history error:', err);
    res.status(500).json({ status: 'error', message: 'Failed to retrieve ride history: ' + err.message });
  }
});

// GET /api/rides/transactions - Comprehensive Rental Transactions List for Rentals Management Page
router.get('/transactions', async (req, res) => {
  try {
    const { zone, status, search, startDate, endDate, limit = 500 } = req.query;
    const params = [];
    let sql = `
      SELECT r.*,
             COALESCE(v.evegah_model_name, v.vehicle_model, 'Evegah EV') AS resolved_vehicle_model
      FROM renters r
      LEFT JOIN LATERAL (
        SELECT evegah_model_name, vehicle_model
        FROM vehicles v
        WHERE NULLIF(TRIM(COALESCE(r.vehicle_id, '')), '') IS NOT NULL
          AND (
            (NULLIF(TRIM(COALESCE(v.code, '')), '') IS NOT NULL AND LOWER(TRIM(r.vehicle_id)) = LOWER(TRIM(v.code)))
            OR (NULLIF(TRIM(COALESCE(v.registration_number, '')), '') IS NOT NULL AND LOWER(TRIM(r.vehicle_id)) = LOWER(TRIM(v.registration_number)))
          )
        LIMIT 1
      ) v ON true
      WHERE NULLIF(TRIM(COALESCE(r.vehicle_id, '')), '') IS NOT NULL
        AND LOWER(TRIM(COALESCE(r.rider_name, ''))) != 'evegah rider'
        AND (COALESCE(r.total, 0) > 0 OR COALESCE(r.rent, 0) > 0)
    `;

    if (zone && !['all', 'all zones'].includes(String(zone).trim().toLowerCase())) {
      params.push(`%${String(zone).trim()}%`);
      sql += ` AND LOWER(COALESCE(r.zone, '')) LIKE LOWER($${params.length})`;
    }

    if (startDate && endDate) {
      params.push(startDate, endDate);
      sql += ` AND r.created_at >= $${params.length - 1} AND r.created_at <= ($${params.length}::date + INTERVAL '1 day')`;
    }

    if (search && String(search).trim()) {
      params.push(`%${String(search).trim()}%`);
      const p = params.length;
      sql += ` AND (
        LOWER(COALESCE(r.rider_name, '')) LIKE LOWER($${p})
        OR COALESCE(r.mobile, '') LIKE $${p}
        OR LOWER(COALESCE(r.ride_id, '')) LIKE LOWER($${p})
        OR LOWER(COALESCE(r.rider_id, '')) LIKE LOWER($${p})
        OR LOWER(COALESCE(r.vehicle_id, '')) LIKE LOWER($${p})
      )`;
    }

    params.push(Math.min(500, parseInt(limit, 10) || 200));
    sql += ` ORDER BY r.created_at DESC LIMIT $${params.length}`;

    const rowsRes = await db.query(sql, params);
    const nowMs = Date.now();

    const { computePackageReturnDate, isBuggyMidnightOrOneThirtyIst } = require('../utils/rideDateUtils');

    const transactions = rowsRes.rows.map((r) => {
      const rawStatus = String(r.status || 'Active Ride').trim();
      const sLow = rawStatus.toLowerCase();
      // If rental_start_date has the buggy 20:00:00Z (01:30 am IST) offset or is missing, fall back to created_at
      const rawStartValid = r.rental_start_date && !isBuggyMidnightOrOneThirtyIst(r.rental_start_date);
      const startDt = rawStartValid ? new Date(r.rental_start_date) : (r.created_at ? new Date(r.created_at) : (r.rental_start_date ? new Date(r.rental_start_date) : null));
      // Always compute/sanitize scheduled return date preserving exact start time-of-day
      const schedRetDt = startDt ? computePackageReturnDate(startDt, r.package_name, r.return_date, 1) : (r.return_date ? new Date(r.return_date) : null);
      const actualRetDt = r.actual_return_date ? new Date(r.actual_return_date) : null;

      let rentalStatus = 'Active';
      if (sLow.includes('refund')) rentalStatus = 'Refunded';
      else if (sLow.includes('cancel')) rentalStatus = 'Cancelled';
      else if (sLow.includes('draft')) rentalStatus = 'Draft';
      else if (sLow.includes('complete')) rentalStatus = 'Completed';
      else if (sLow === 'return' || sLow === 'returned') rentalStatus = 'Returned';
      else if (sLow.includes('return initiated') || sLow.includes('pending approval')) rentalStatus = 'Return Initiated';
      else if (sLow.includes('exchange')) rentalStatus = 'Exchange in Progress';
      else if (sLow.includes('extend')) rentalStatus = 'Extended';
      else if (sLow.includes('retain')) rentalStatus = 'Retained';
      else if (sLow.includes('upcoming') || sLow.includes('confirmed')) rentalStatus = 'Upcoming';
      else if (sLow.includes('pending') && sLow.includes('pay')) rentalStatus = 'Payment Pending';
      else if (schedRetDt && schedRetDt.getTime() < nowMs && !actualRetDt && ['active ride', 'active', 'in ride', 'ongoing'].includes(sLow)) rentalStatus = 'Overdue';

      const baseRent = Number(r.rent || 0);
      const deposit = Number(r.deposit || 0);
      const addCharges = Number(r.additional_charges || 0);
      const penalty = Number(r.penalty_amount || 0);
      const discount = Number(r.discount || 0);
      const totalAmount = Math.max(0, Number(r.total || (baseRent + deposit + addCharges + penalty - discount)));
      const amountPaid = rentalStatus === 'Payment Pending' ? 0 : totalAmount;
      const outstandingAmount = Math.max(0, totalAmount - amountPaid);
      const paymentStatus = outstandingAmount > 0 ? (amountPaid > 0 ? 'Partial' : 'Pending') : 'Paid';

      let durationLabel = r.package_name || 'Rental';
      if (startDt && schedRetDt && !isNaN(startDt.getTime()) && !isNaN(schedRetDt.getTime())) {
        const diffHrs = Math.max(1, Math.round((schedRetDt.getTime() - startDt.getTime()) / 3600000));
        durationLabel = diffHrs >= 24 ? `${Math.round(diffHrs / 24)} Day(s)` : `${diffHrs} Hour(s)`;
      }

      const history = [
        { event: 'Ride created', time: r.created_at || r.rental_start_date, detail: `Assigned ${r.vehicle_id || 'EV'}` },
        { event: 'Rental started', time: r.rental_start_date || r.created_at, detail: `${r.package_name || 'Plan'} in ${r.zone || 'Zone'}` },
      ];
      if (amountPaid > 0) history.push({ event: 'Payment received', time: r.created_at, detail: `₹${amountPaid.toFixed(2)} via ${r.payment_mode || 'PayU'}` });
      if (rentalStatus === 'Extended') history.push({ event: 'Rental extended', time: r.updated_at || r.created_at, detail: 'Extension processed' });
      if (rentalStatus === 'Returned' || rentalStatus === 'Completed') history.push({ event: 'Rental completed', time: r.actual_return_date || r.updated_at || r.return_date, detail: 'Vehicle returned' });

      return {
        id: r.id,
        ride_id: r.ride_id || r.rider_id || `EVR-${String(r.id).slice(-6)}`,
        rider_id: r.rider_id || `EVR-${String(r.id).slice(-6)}`,
        rider_name: r.rider_name || 'Rider',
        mobile: r.mobile || '—',
        aadhaar_number: r.aadhaar_number || '',
        address: r.address || r.present_address || '',
        kyc_status: r.kyc_status || 'Verified',
        vehicle_model: r.resolved_vehicle_model || 'Evegah EV',
        vehicle_number: r.vehicle_id || '—',
        battery_id: r.battery_id || '—',
        zone: r.zone || 'Assigned Zone',
        rental_type:
          String(r.booking_source || '').toLowerCase().includes('return') || String(r.ride_id || '').includes('-RT-')
            ? 'Return Ride'
            : String(r.booking_source || '').toLowerCase().includes('extend') || String(r.ride_id || '').includes('-ER-')
            ? 'Extend Ride'
            : String(r.booking_source || '').toLowerCase().includes('retain') || String(r.ride_id || '').includes('-RR-')
            ? 'Retain Ride'
            : 'New Ride',
        is_extension: String(r.booking_source || '').toLowerCase().includes('extend') || String(r.ride_id || '').includes('-ER-'),
        package_name: r.package_name || 'Rental Plan',
        booking_date: r.created_at,
        start_date: startDt ? startDt.toISOString() : (r.rental_start_date || r.created_at),
        scheduled_return_date: schedRetDt ? schedRetDt.toISOString() : r.return_date,
        actual_return_date: r.actual_return_date || null,
        duration_label: durationLabel,
        rental_status: rentalStatus,
        payment_status: paymentStatus,
        payment_mode: r.payment_mode || 'PayU',
        base_rent: baseRent,
        additional_charges: addCharges,
        extension_charges: 0,
        late_penalty: penalty,
        exchange_charges: 0,
        discount,
        coupon_code: r.coupon_code || '',
        tax: 0,
        deposit,
        total_amount: totalAmount,
        amount_paid: amountPaid,
        outstanding_amount: outstandingAmount,
        additional_notes: r.additional_notes || '',
        history,
      };
    });

    const filtered = status && String(status).toLowerCase() !== 'all'
      ? transactions.filter(t => t.rental_status.toLowerCase().includes(String(status).toLowerCase()))
      : transactions;

    res.json({ status: 'success', count: filtered.length, data: filtered });
  } catch (err) {
    console.error('Fetch rental transactions error:', err);
    res.status(500).json({ status: 'error', message: 'Failed to fetch rental transactions' });
  }
});

// POST /api/rides/:id/send-whatsapp - Manually dispatch WhatsApp receipt via API
router.post('/:id/send-whatsapp', async (req, res) => {
  try {
    const { id } = req.params;
    let { mobile, name, invoice_no, plan, amount } = req.body || {};

    if (!mobile || !name) {
      const rRes = await db.query(
        `SELECT * FROM renters WHERE id::text = $1 OR rider_id = $1 LIMIT 1`,
        [String(id)]
      ).catch(() => ({ rows: [] }));
      if (rRes.rows[0]) {
        const r = rRes.rows[0];
        mobile = mobile || r.mobile;
        name = name || r.rider_name;
        plan = plan || r.package_name;
        amount = amount || r.total || r.rent;
        invoice_no = invoice_no || r.rider_id || `INV-${String(r.id).slice(-6)}`;
      }
    }

    if (!mobile) {
      return res.status(400).json({ status: 'error', message: 'Rider mobile number is required to send WhatsApp receipt' });
    }

    const result = await sendWhatsAppReceipt({
      mobile,
      name: name || 'Rider',
      invoice_no: invoice_no || `INV-${String(id).slice(-6)}`,
      invoice_date: new Date().toLocaleDateString('en-IN'),
      plan: plan || 'EV Rental Plan',
      amount: Number(amount || 0).toFixed(2)
    });

    res.json({
      status: 'success',
      message: 'WhatsApp receipt dispatched successfully',
      data: result
    });
  } catch (err) {
    console.error('Send WhatsApp receipt error:', err);
    res.status(500).json({ status: 'error', message: 'Failed to send WhatsApp receipt: ' + err.message });
  }
});

module.exports = router;
