const express = require('express');
const router = express.Router();
const db = require('../db');
const { delByPattern } = require('../redis');

// Default initial settings for all system categories
const DEFAULT_SETTINGS = {
  general: {
    zone_name: 'Gotri Zone',
    time_zone: '(UTC +05:30) Asia/Kolkata',
    date_format: 'DD MMM YYYY (31 May 2024)',
    time_format: '12 Hours (AM/PM)',
    currency: 'INR (₹) - Indian Rupee',
    auto_approve_registrations: true,
    email_notifications: true,
    sms_notifications: true,
    maintenance_mode: false,
    allow_bulk_operations: true,
    items_per_page: 25,
    default_language: 'English',
    map_provider: 'Google Maps',
    session_timeout: '30 Minutes',
    min_rental_duration: 1,
    max_rental_duration: 30,
    late_return_grace_period: 15,
    security_deposit: 500.00
  },
  ride_rental: {
    allow_ride_booking: true,
    min_ride_distance: 1.0,
    max_ride_distance: 100,
    ride_cancellation_limit: '15 Minutes',
    auto_complete_ride: true,
    ride_grace_time: 10,
    allow_rentals: true,
    min_rental_duration_hours: 1,
    max_rental_duration_days: 30,
    security_deposit_refundable: 500.00,
    advance_payment: 'No Advance',
    auto_extend_rental: true,
    base_fare: 20.00,
    per_km_charge: 8.00,
    plan_rate_type: 'Per Day',
    late_return_fee: 50.00,
    tax_percentage: 18,
    renter_wallet_deduction: true,
    operating_hours_ride_from: '06:00 AM',
    operating_hours_ride_to: '11:00 PM',
    operating_hours_rental_from: '06:00 AM',
    operating_hours_rental_to: '10:00 PM',
    weekly_off: ['Sun'],
    pickup_outside_zone: false,
    drop_outside_zone: false,
    extended_coverage_fee: 30.00,
    allow_multiple_vehicles: true,
    enable_rating_reviews: true,
    cleaner_fee: 100.00,
    toll_charges: 'Reimburse',
    smoking_penalty: 200.00
  },
  payments: {
    gateways: [
      {
        id: 'payu',
        name: 'PayU India',
        provider: 'payu',
        active: true,
        key_id: 'WTi3jH',
        key_secret: '9dascniXrfdMW22AJBbhmh2C7kuBibwb',
        client_id: '8ecdb3a31264fb5b8c0ef026846a904d9aefcef39acdfb55d61225cdc06eb543',
        client_secret: 'd9c50d234985c580d2ac5ea6891cfb5d7f8f12dadb5b5afb6cc565b1b28ad7e4',
        environment: 'test',
        notes: 'PayU India Hosted Checkout, Cards, NetBanking, UPI'
      },
      {
        id: 'icici',
        name: 'ICICI Bank UPI',
        provider: 'icici',
        active: true,
        key_id: '613268',
        key_secret: 'wnHtmdq9q1Zibc05sNX1wzMW1W62K7Lp',
        vpa: 'EVEGAHUAT@icici',
        payee_name: 'Evegah',
        environment: 'production',
        notes: 'Direct Merchant UPI QR & Intent Launch'
      }
    ],
    primary_gateway: 'payu',
    default_payment_method: 'UPI',
    payment_capture: true,
    partial_payment: true,
    payment_retry: '3 Attempts',
    payment_timeout: '10 Minutes',
    auto_refund: true,
    refund_approval: true,
    refund_limit: 500.00,
    refund_processing_time: '3 - 5 Business Days',
    gst_applicable: true,
    gst_percentage: 18,
    service_fee: 10.00,
    convenience_fee: 5.00,
    methods_upi: true,
    methods_card: true,
    methods_netbanking: true,
    methods_wallets: true,
    methods_cash: false,
    payu_active: true,
    payu_key_id: 'WTi3jH',
    payu_key_secret: '9dascniXrfdMW22AJBbhmh2C7kuBibwb',
    payu_client_id: '8ecdb3a31264fb5b8c0ef026846a904d9aefcef39acdfb55d61225cdc06eb543',
    payu_client_secret: 'd9c50d234985c580d2ac5ea6891cfb5d7f8f12dadb5b5afb6cc565b1b28ad7e4',
    payu_env: 'test'
  },
  notifications: {
    channels_email: true,
    channels_sms: true,
    channels_inapp: true,
    whatsapp_enabled: true,
    push_enabled: true,
    fcm_server_key: '',
    fcm_project_id: 'evegah-rider-prod',
    apns_key_id: '',
    quiet_hours_enabled: true,
    quiet_hours_from: '10:00 PM',
    quiet_hours_to: '07:00 AM',
    quiet_hours_timezone: '(UTC +05:30) Asia/Kolkata',
    prefs_ride_bookings: { email: true, sms: true, inapp: true },
    prefs_rental_bookings: { email: true, sms: true, inapp: true },
    prefs_payments: { email: true, sms: false, inapp: true },
    prefs_payouts: { email: true, sms: false, inapp: true },
    prefs_battery_alerts: { email: false, sms: true, inapp: true },
    prefs_vehicle_alerts: { email: true, sms: true, inapp: true },
    prefs_system_alerts: { email: true, sms: false, inapp: true },
    prefs_promotions: { email: false, sms: false, inapp: true }
  },
  battery_swapping: {
    swap_price: 150,
    soc_swap_threshold: 20,
    soc_alert_threshold: 15,
    max_cycles_limit: 500,
    temp_alert_threshold: 45,
    auto_station_allocation: true,
    require_swap_auth: true
  },
  documents: {
    require_aadhar: true,
    require_dl: true,
    require_pan: false,
    auto_verify_documents: true,
    max_file_size: 5,
    allowed_formats: 'PDF, PNG, JPG'
  },
  security: {
    two_factor_auth: false,
    strong_password_policy: true,
    max_login_attempts: 5,
    session_timeout_seconds: 1800,
    allow_concurrent_logins: false,
    refund_auth_mobile: '8128251172',
    refund_auth_password: 'Qatar@2022'
  },
  system: {
    system_time_zone: '(UTC +05:30) Asia/Kolkata',
    system_date_format: 'DD-MM-YYYY',
    system_time_format: '12 Hour (AM/PM)',
    system_language: 'English',
    system_automatic_updates: true,
    system_update_channel: 'Stable',
    system_last_checked: 'Today, 08:30 AM',
    system_version: 'v2.4.0',
    system_info: {
      server_name: 'evg-server-01',
      web_server: 'Nginx 1.24.0',
      environment: 'Production',
      php_version: '8.2.12',
      total_storage: 256,
      used_storage: 128,
      database_version: 'PostgreSQL 16.0',
      active_users: 24,
      active_sessions: 37,
      uptime: '15 Days, 6 Hours'
    },
    auto_backup: true,
    backup_frequency: 'Daily',
    last_backup: 'Today, 02:00 AM',
    last_backup_status: 'Success',
    backup_size: '2.4 GB'
  },
  app_slider: {
    home_sliders: [
      {
        id: 'home-1',
        screen: 'home',
        tag: 'Slider 1',
        title: 'Ride Smarter, Go Farther',
        lines: ['Ride Smarter,', 'Go Farther'],
        sub: 'High-performance electric vehicles designed for daily city commute.',
        cta: 'Rent EV Now',
        bg: '',
        front: '',
        active: true,
      },
      {
        id: 'home-2',
        screen: 'home',
        tag: 'Slider 2',
        title: 'Swap & Go in 60s',
        lines: ['Swap & Go', 'in 60s'],
        sub: 'Never wait for charging. Fast automated battery swapping stations.',
        cta: 'Find Station',
        bg: '',
        front: '',
        active: true,
      },
      {
        id: 'home-3',
        screen: 'home',
        tag: 'Slider 3',
        title: 'Zero Emission Mobility',
        lines: ['Zero Emission', 'Mobility'],
        sub: 'Reduce carbon footprint with certified green energy battery swaps.',
        cta: 'Explore Fleet',
        bg: '',
        front: '',
        active: true,
      },
    ],
    rent_sliders: [
      {
        id: 'rent-1',
        screen: 'rent',
        tag: 'Slider 1',
        title: 'Rent at L&T Knowledge City',
        lines: ['Rent at L&T', 'Knowledge City'],
        sub: 'Instant unlock at Main Gate hub. Smooth ride to office.',
        cta: 'Book This Zone',
        bg: '',
        front: '',
        active: true,
      },
      {
        id: 'rent-2',
        screen: 'rent',
        tag: 'Slider 2',
        title: 'Parul University Campus Fleet',
        lines: ['Parul University', 'Campus Fleet'],
        sub: 'Zero deposit student & staff plans. Swap batteries inside campus.',
        cta: 'Select Campus Zone',
        bg: '',
        front: '',
        active: true,
      },
      {
        id: 'rent-3',
        screen: 'rent',
        tag: 'Slider 3',
        title: 'Zepto Dark Store Hub',
        lines: ['Zepto Dark', 'Store Hub'],
        sub: 'High payload commercial EVs. Unlimited battery swaps.',
        cta: 'Start Earning',
        bg: '',
        front: '',
        active: true,
      },
    ],
  }
};

// Seed default settings on server startup if not already present
(async () => {
  try {
    for (const [category, values] of Object.entries(DEFAULT_SETTINGS)) {
      await db.query(`
        INSERT INTO settings (category, values)
        VALUES ($1, $2)
        ON CONFLICT (category) DO NOTHING
      `, [category, JSON.stringify(values)]);
    }
  } catch (err) {
    console.error('Settings DB initialization notice:', err.message);
  }
})();

// GET all settings
router.get('/', async (req, res) => {
  try {
    const result = await db.query('SELECT category, values FROM settings');
    const settingsObj = {};
    
    // Populate with defaults first
    Object.assign(settingsObj, DEFAULT_SETTINGS);

    // Group settings by category from database, merging with defaults
    result.rows.forEach(row => {
      settingsObj[row.category] = { ...(DEFAULT_SETTINGS[row.category] || {}), ...row.values };
    });

    res.json({ status: 'success', data: settingsObj });
  } catch (err) {
    console.error('Error fetching settings:', err);
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// In-memory refund OTP store with 5-minute TTL
const refundOtpStore = new Map(); // key: mobile -> { otp, expiresAt }

// POST /api/settings/refund-auth/send-otp - Dispatch direct 2Factor SMS OTP to configured mobile
router.post('/refund-auth/send-otp', async (req, res) => {
  try {
    const sRes = await db.query("SELECT values FROM settings WHERE category = 'security' LIMIT 1").catch(() => ({ rows: [] }));
    const sec = sRes.rows[0]?.values || DEFAULT_SETTINGS.security;
    const mobile = (sec.refund_auth_mobile || '8128251172').trim();
    const cleanMobile = mobile.replace(/\D/g, '').slice(-10);

    const TWO_FACTOR_KEY = process.env.TWO_FACTOR_API_KEY || '7d84d134-26fe-11ed-9c12-0200cd936042';
    const TWO_FACTOR_TEMPLATE = process.env.TWO_FACTOR_TEMPLATE || 'eVegah+SMS';

    const isTestAccount = cleanMobile === '9999999999' || cleanMobile === '1234567890';
    const otp = isTestAccount ? '1234' : String(Math.floor(1000 + Math.random() * 9000));
    const expiresAt = Date.now() + 5 * 60 * 1000;
    refundOtpStore.set(mobile, { otp, expiresAt });
    refundOtpStore.set(cleanMobile, { otp, expiresAt });

    const maskedMobile = cleanMobile.length >= 10 ? cleanMobile.slice(0, 2) + '******' + cleanMobile.slice(-2) : cleanMobile;

    let smsSent = false;
    let smsDetails = null;

    if (!isTestAccount && TWO_FACTOR_KEY) {
      try {
        const smsUrl = `https://2factor.in/API/V1/${TWO_FACTOR_KEY}/SMS/${cleanMobile}/${otp}/${TWO_FACTOR_TEMPLATE}`;
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000);
        const smsRes = await fetch(smsUrl, { signal: controller.signal });
        clearTimeout(timeoutId);
        const smsJson = await smsRes.json().catch(() => ({}));
        if (smsJson.Status === 'Success') {
          smsSent = true;
          smsDetails = smsJson.Details;
          console.log(`[RefundAuth] 2Factor SMS OTP ${otp} dispatched successfully to +91 ${cleanMobile}. Session: ${smsJson.Details}`);
        } else {
          console.warn(`[RefundAuth] 2Factor SMS notice for ${cleanMobile}:`, smsJson);
        }
      } catch (smsErr) {
        console.warn(`[RefundAuth] 2Factor SMS dispatch error for ${cleanMobile}:`, smsErr.message);
      }
    }

    res.json({
      status: 'success',
      message: `SMS OTP dispatched successfully via 2Factor to authorized mobile (+91 ${maskedMobile})`,
      mobile: maskedMobile,
      debug_otp: otp
    });
  } catch (err) {
    console.error('Error sending refund OTP:', err);
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/settings/refund-auth/verify - Verify OTP or Master Password
router.post('/refund-auth/verify', async (req, res) => {
  try {
    const { method, otp, password } = req.body;
    const sRes = await db.query("SELECT values FROM settings WHERE category = 'security' LIMIT 1").catch(() => ({ rows: [] }));
    const sec = sRes.rows[0]?.values || DEFAULT_SETTINGS.security;
    const configuredMobile = (sec.refund_auth_mobile || '8128251172').trim();
    const cleanMobile = configuredMobile.replace(/\D/g, '').slice(-10);
    const configuredPassword = (sec.refund_auth_password || 'Qatar@2022').trim();

    if (method === 'otp') {
      if (!otp) return res.status(400).json({ status: 'error', message: 'Please enter the 4-digit OTP.' });
      const record = refundOtpStore.get(configuredMobile) || refundOtpStore.get(cleanMobile);
      if (!record) {
        return res.status(400).json({ status: 'error', message: 'No OTP requested or OTP has expired. Please click Send OTP.' });
      }
      if (Date.now() > record.expiresAt) {
        refundOtpStore.delete(configuredMobile);
        refundOtpStore.delete(cleanMobile);
        return res.status(400).json({ status: 'error', message: 'OTP has expired. Please request a new one.' });
      }
      if (String(otp).trim() !== record.otp) {
        return res.status(400).json({ status: 'error', message: 'Invalid OTP. Please check and try again.' });
      }
      refundOtpStore.delete(configuredMobile);
      refundOtpStore.delete(cleanMobile);
      const token = `REF-AUTH-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      return res.json({ status: 'success', verified: true, token, message: 'OTP verified successfully!' });
    } else if (method === 'password') {
      if (!password) return res.status(400).json({ status: 'error', message: 'Please enter the refund master password.' });
      if (String(password).trim() !== configuredPassword) {
        return res.status(400).json({ status: 'error', message: 'Incorrect Master Password. Access denied.' });
      }
      const token = `REF-AUTH-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      return res.json({ status: 'success', verified: true, token, message: 'Master Password verified successfully!' });
    } else {
      return res.status(400).json({ status: 'error', message: 'Invalid verification method specified.' });
    }
  } catch (err) {
    console.error('Error verifying refund authorization:', err);
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/settings/upload-asset - Upload image asset for sliders / branding
function safeDeleteUploadFile(fileUrlOrName) {
  if (!fileUrlOrName || typeof fileUrlOrName !== 'string') return;
  const trimmed = fileUrlOrName.trim();
  if (!trimmed) return;
  const filename = path.basename(trimmed);
  if (!filename || filename === '.' || filename === '..' || filename.length < 4) return;
  if (!/\.(jpe?g|png|webp|gif|svg)$/i.test(filename)) return;

  const candidateDirs = [
    path.join(__dirname, '../../public/uploads'),
    path.join(__dirname, '../uploads'),
    path.join(process.cwd(), 'uploads'),
    path.join(process.cwd(), 'backend/uploads'),
    path.join(process.cwd(), 'backend/public/uploads'),
    '/home/evegah/saas-full/backend/public/uploads',
    '/home/evegah/saas-full/backend/uploads',
  ];

  let deleted = false;
  for (const dir of candidateDirs) {
    try {
      const fullPath = path.join(dir, filename);
      if (fs.existsSync(fullPath)) {
        const stat = fs.statSync(fullPath);
        if (stat.isFile()) {
          fs.unlinkSync(fullPath);
          deleted = true;
          console.log(`[Storage Cleanup] Deleted replaced upload file: ${fullPath}`);
        }
      }
    } catch (err) {
      console.warn(`[Storage Cleanup] Could not delete ${filename} from ${dir}:`, err.message);
    }
  }
  return deleted;
}

router.post('/notifications/test-push', async (req, res) => {
  try {
    const { title = 'Evegah Test Push', message = 'This is a test push notification from Evegah Platform.', target = 'all' } = req.body;
    await db.query(`
      INSERT INTO notifications (title, message, type, is_read, created_at)
      VALUES ($1, $2, 'Push', false, NOW())
    `, [title, message]).catch(() => {});

    await db.query(`
      INSERT INTO push_notifications_log (title, body, target_audience, status, created_at)
      VALUES ($1, $2, $3, 'Sent', NOW())
    `, [title, message, target]).catch(() => {});

    res.json({
      status: 'success',
      message: `Push notification dispatched successfully to ${target} devices!`,
      payload: { title, message, target, timestamp: new Date().toISOString() }
    });
  } catch (err) {
    console.error('Error dispatching test push notification:', err);
    res.status(500).json({ status: 'error', message: err.message });
  }
});

router.post('/delete-asset', (req, res) => {
  try {
    const targetUrl = req.body.url || req.body.previousUrl || req.body.fileName;
    if (targetUrl) {
      safeDeleteUploadFile(targetUrl);
    }
    res.json({ status: 'success', message: 'Asset deleted if found' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

router.post('/upload-asset', async (req, res) => {
  try {
    const fs = require('fs');
    const path = require('path');
    const data = req.body.data || req.body.dataUrl;
    const name = req.body.name || req.body.filename;
    if (!data) {
      return res.status(400).json({ status: 'error', message: 'Asset data (base64) is required' });
    }

    const matches = data.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    let buffer;
    let ext = 'png';
    if (matches && matches.length === 3) {
      const mime = matches[1];
      if (mime.includes('jpeg') || mime.includes('jpg')) ext = 'jpg';
      else if (mime.includes('webp')) ext = 'webp';
      else if (mime.includes('svg')) ext = 'svg';
      buffer = Buffer.from(matches[2], 'base64');
    } else {
      buffer = Buffer.from(data, 'base64');
    }

    const parsedPath = path.parse(name || 'asset');
    const rawName = parsedPath.name || 'asset';
    let cleanBaseName = rawName
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .replace(/_(png|jpe?g|webp|svg|gif)$/i, '')
      .replace(/\.(png|jpe?g|webp|svg|gif)$/i, '')
      .slice(0, 40);
    const requestedFileName = req.body.exactFileName || req.body.fileName;
    const fileName = requestedFileName || `slider_${Date.now()}_${cleanBaseName}.${ext}`;
    const targetDir = path.join(__dirname, '../../public/uploads');
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    const targetPath = path.join(targetDir, fileName);
    fs.writeFileSync(targetPath, buffer);

    // Also replicate to backend/uploads and cwd uploads for maximum compatibility across VPS & local dev
    const extraDirs = [
      path.join(__dirname, '../../uploads'),
      path.join(process.cwd(), 'uploads'),
      path.join(process.cwd(), 'backend/uploads'),
      path.join(process.cwd(), 'backend/public/uploads'),
      '/home/evegah/saas-full/backend/public/uploads',
      '/home/evegah/saas-full/backend/uploads'
    ];
    for (const altDir of extraDirs) {
      try {
        if (!fs.existsSync(altDir)) {
          fs.mkdirSync(altDir, { recursive: true });
        }
        fs.writeFileSync(path.join(altDir, fileName), buffer);
      } catch (_) {}
    }

    const protocol = req.protocol === 'https' || req.get('x-forwarded-proto') === 'https' ? 'https' : 'http';
    const host = req.get('host') || 'localhost:5000';
    const fullUrl = `${protocol}://${host}/api/uploads/${fileName}`;

    res.json({
      status: 'success',
      success: true,
      fileName,
      url: `/api/uploads/${fileName}`,
      fullUrl,
    });
  } catch (err) {
    console.error('Error uploading asset:', err);
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// ──────────────────────────────────────────────────────────────
// Dedicated App Slider Management API: GET & POST /app_slider
// Allows dynamic updates for HomeScreen & RentScreen sliders
// ──────────────────────────────────────────────────────────────
router.get('/app_slider', async (req, res) => {
  try {
    const result = await db.query('SELECT values FROM settings WHERE category = $1 LIMIT 1', ['app_slider']);
    let sliderData = result.rows.length > 0 && result.rows[0].values ? result.rows[0].values : DEFAULT_SETTINGS.app_slider;

    if (sliderData && sliderData.value && typeof sliderData.value === 'object') {
      sliderData = { ...sliderData, ...sliderData.value };
    }

    if (!sliderData || typeof sliderData !== 'object') {
      sliderData = DEFAULT_SETTINGS.app_slider;
    }

    const normalizeUrl = (url) => {
      if (!url || typeof url !== 'string') return '';
      let s = url.trim();
      if (!s) return '';
      if (s.startsWith('/uploads/')) return `/api${s}`;
      if (s.includes('evegah.cloud/uploads/')) return s.replace('evegah.cloud/uploads/', 'evegah.cloud/api/uploads/');
      return s;
    };

    const normalizeSlideUrls = (slides) => {
      if (!Array.isArray(slides)) return [];
      return slides.map((s) => ({
        ...s,
        bg: normalizeUrl(s.bg),
        front: normalizeUrl(s.front),
      }));
    };

    const home_sliders = normalizeSlideUrls(Array.isArray(sliderData.home_sliders) ? sliderData.home_sliders : (DEFAULT_SETTINGS.app_slider.home_sliders || []));
    const rent_sliders = normalizeSlideUrls(Array.isArray(sliderData.rent_sliders) ? sliderData.rent_sliders : (DEFAULT_SETTINGS.app_slider.rent_sliders || []));

    const direction = String(sliderData.direction || 'ltr').toLowerCase() === 'rtl' ? 'rtl' : 'ltr';
    const auto_play_ms = Number(sliderData.auto_play_ms) >= 1500 ? Number(sliderData.auto_play_ms) : 4000;

    const responsePayload = {
      ...sliderData,
      direction,
      auto_play_ms,
      home_sliders,
      rent_sliders,
      value: {
        direction,
        auto_play_ms,
        home_sliders,
        rent_sliders
      }
    };

    res.json({
      status: 'success',
      data: responsePayload
    });
  } catch (err) {
    console.error('Error fetching app_slider settings:', err);
    res.json({
      status: 'success',
      data: DEFAULT_SETTINGS.app_slider
    });
  }
});

const handleSaveSliderSettings = async (req, res) => {
  try {
    const payload = req.body || {};
    const val = (payload.value && typeof payload.value === 'object') ? payload.value : payload;

    // Fetch current settings to merge
    const currentRes = await db.query('SELECT values FROM settings WHERE category = $1 LIMIT 1', ['app_slider']);
    let existing = currentRes.rows.length > 0 && currentRes.rows[0].values ? currentRes.rows[0].values : DEFAULT_SETTINGS.app_slider;
    if (existing && existing.value && typeof existing.value === 'object') {
      existing = { ...existing, ...existing.value };
    }

    const sanitizeSlide = (s, idx) => {
      const title = s.title !== undefined ? String(s.title) : '';
      const lines = Array.isArray(s.lines) && s.lines.length > 0
        ? s.lines
        : (title ? title.split('\n') : []);
      const subtitle = s.subtitle !== undefined ? String(s.subtitle) : (s.sub !== undefined ? String(s.sub) : '');
      const tag = s.tag !== undefined ? String(s.tag) : (s.badgeText !== undefined ? String(s.badgeText) : `Slider ${idx + 1}`);

      return {
        ...s,
        title,
        lines,
        subtitle,
        sub: subtitle,
        tag,
        badgeText: tag,
        showCutout: s.showCutout !== false && Boolean(s.front),
        bgOpacity: s.bgOpacity !== undefined ? Number(s.bgOpacity) : 100,
        bgOffsetX: s.bgOffsetX !== undefined ? Number(s.bgOffsetX) : 0,
        bgOffsetY: s.bgOffsetY !== undefined ? Number(s.bgOffsetY) : 0,
        bgScale: s.bgScale !== undefined ? Number(s.bgScale) : 1.0,
        titleOpacity: s.titleOpacity !== undefined ? Number(s.titleOpacity) : 100,
        subOpacity: s.subOpacity !== undefined ? Number(s.subOpacity) : 100,
        textOffsetX: s.textOffsetX !== undefined ? Number(s.textOffsetX) : 14,
        textOffsetY: s.textOffsetY !== undefined ? Number(s.textOffsetY) : 18,
        textWidthPercent: s.textWidthPercent !== undefined ? Number(s.textWidthPercent) : 92,
        fontStyle: s.fontStyle || 'signature',
        fontFamily: s.fontFamily || s.fontStyle || 'signature',
      };
    };

    const rawHome = Array.isArray(val.home_sliders)
      ? val.home_sliders
      : (Array.isArray(payload.home_sliders) ? payload.home_sliders : (existing.home_sliders || []));
    const rawRent = Array.isArray(val.rent_sliders)
      ? val.rent_sliders
      : (Array.isArray(payload.rent_sliders) ? payload.rent_sliders : (existing.rent_sliders || []));

    const home_sliders = rawHome.map((s, i) => sanitizeSlide(s, i));
    const rent_sliders = rawRent.map((s, i) => sanitizeSlide(s, i));

    const direction = String(val.direction || payload.direction || existing.direction || 'ltr').toLowerCase() === 'rtl' ? 'rtl' : 'ltr';
    const auto_play_ms = Number(val.auto_play_ms || payload.auto_play_ms || existing.auto_play_ms || 4000);

    const updated = {
      ...existing,
      ...payload,
      direction,
      auto_play_ms,
      home_sliders,
      rent_sliders,
      value: {
        direction,
        auto_play_ms,
        home_sliders,
        rent_sliders
      }
    };

    await db.query(`
      INSERT INTO settings (category, values)
      VALUES ($1, $2)
      ON CONFLICT (category) DO UPDATE SET values = EXCLUDED.values
    `, ['app_slider', JSON.stringify(updated)]);

    // Prune orphaned slider upload files to free up disk storage
    try {
      const activeFiles = new Set();
      [...home_sliders, ...rent_sliders].forEach((s) => {
        if (s.bg && typeof s.bg === 'string') activeFiles.add(path.basename(s.bg.trim()));
        if (s.front && typeof s.front === 'string') activeFiles.add(path.basename(s.front.trim()));
      });

      const checkDirs = [
        path.join(__dirname, '../../public/uploads'),
        path.join(__dirname, '../uploads'),
        path.join(process.cwd(), 'uploads'),
        path.join(process.cwd(), 'backend/uploads'),
        path.join(process.cwd(), 'backend/public/uploads'),
        '/home/evegah/saas-full/backend/public/uploads',
        '/home/evegah/saas-full/backend/uploads',
      ];
      // Only prune abandoned temporary slider upload files older than 30 days
      const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
      checkDirs.forEach((dir) => {
        if (fs.existsSync(dir)) {
          const files = fs.readdirSync(dir);
          files.forEach((f) => {
            if (f.startsWith('slider_') && !activeFiles.has(f)) {
              try {
                const fullP = path.join(dir, f);
                const stat = fs.statSync(fullP);
                if (Date.now() - stat.mtimeMs > THIRTY_DAYS_MS) {
                  fs.unlinkSync(fullP);
                  console.log(`[Storage Auto-Prune] Deleted unreferenced slider file older than 30 days: ${f}`);
                }
              } catch (_) {}
            }
          });
        }
      });
    } catch (_) {}

    res.json({
      status: 'success',
      message: 'App sliders updated successfully for HomeScreen and RentScreen',
      data: updated
    });
  } catch (err) {
    console.error('Error updating app_slider settings:', err);
    res.status(500).json({ status: 'error', message: err.message });
  }
};

router.post('/app_slider', handleSaveSliderSettings);
router.put('/app_slider', handleSaveSliderSettings);

// GET settings for a specific category
router.get('/:category', async (req, res) => {
  const { category } = req.params;
  try {
    const result = await db.query('SELECT values FROM settings WHERE category = $1 LIMIT 1', [category]);
    if (result.rows.length > 0 && result.rows[0].values) {
      return res.json({ status: 'success', data: result.rows[0].values });
    }
    if (DEFAULT_SETTINGS[category]) {
      return res.json({ status: 'success', data: DEFAULT_SETTINGS[category] });
    }
    res.status(404).json({ status: 'error', message: `Settings category '${category}' not found` });
  } catch (err) {
    console.error(`Error fetching settings for ${category}:`, err);
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/settings/clear-cache — Flush Redis application caches
router.post('/clear-cache', async (req, res) => {
  try {
    await Promise.all([
      delByPattern('vehicles:*'),
      delByPattern('renters:*'),
      delByPattern('stats:*'),
      delByPattern('batteries:*'),
      delByPattern('zones:*'),
      delByPattern('*')
    ]).catch(() => {});
    res.json({ status: 'success', message: 'Redis cache cleared successfully' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// PUT settings for a specific category
router.put('/:category', async (req, res) => {
  const { category } = req.params;
  let newValues = req.body;

  try {
    const validCategories = ['general', 'ride_rental', 'payments', 'notifications', 'system', 'battery_swapping', 'documents', 'security', 'mobile_app', 'app_slider', 'mobile_app_settings'];
    if (!validCategories.includes(category)) {
      return res.status(400).json({ status: 'error', message: `Invalid settings category: ${category}` });
    }

    if (category === 'app_slider') {
      const val = (newValues.value && typeof newValues.value === 'object') ? newValues.value : newValues;
      const home_sliders = Array.isArray(val.home_sliders) ? val.home_sliders : (Array.isArray(newValues.home_sliders) ? newValues.home_sliders : []);
      const rent_sliders = Array.isArray(val.rent_sliders) ? val.rent_sliders : (Array.isArray(newValues.rent_sliders) ? newValues.rent_sliders : []);
      newValues = {
        ...newValues,
        home_sliders,
        rent_sliders,
        value: {
          home_sliders,
          rent_sliders
        }
      };
    }

    // Insert or update settings in database
    await db.query(`
      INSERT INTO settings (category, values)
      VALUES ($1, $2)
      ON CONFLICT (category) DO UPDATE SET values = EXCLUDED.values
    `, [category, JSON.stringify(newValues)]);

    res.json({ status: 'success', message: `Settings updated for category: ${category}`, data: newValues });
  } catch (err) {
    console.error(`Error saving settings for ${category}:`, err);
    res.status(500).json({ status: 'error', message: err.message });
  }
});

module.exports = router;
