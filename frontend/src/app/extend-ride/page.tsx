'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import Link from 'next/link';
import Sidebar from '@/components/Sidebar';
import TopBar from '@/components/TopBar';
import { api } from '@/lib/api';
import { QRCodeSVG } from 'qrcode.react';
import { formatDateTimeDDMMYYYY } from '@/utils/dateFormat';
import SplitPaymentWidget, {
  SplitPaymentValues,
  validateSplitPayment,
  buildPaymentComponents,
} from '@/components/SplitPaymentWidget';
import { FRANCHISE_UI_CSS } from '@/components/franchise/franchiseTheme';

interface ActiveRide {
  id: string;
  ride_id?: string;
  rider_id?: string;
  rider_name?: string;
  name?: string;
  mobile?: string;
  email?: string;
  zone?: string;
  franchise_name?: string;
  kyc_status?: string;
  vehicle_id?: string;
  vehicle_number?: string;
  vehicle_model?: string;
  battery_id?: string;
  package_name?: string;
  rental_start_date?: string;
  created_at?: string;
  return_date?: string;
  rent?: number;
  deposit?: number;
  status?: string;
  payment_status?: string;
}

interface PackageOption {
  id: string;
  label: string;
  durationType: 'hourly' | 'daily' | 'weekly' | 'monthly';
  durationValue: number;
  price: number;
  deposit: number;
}

const STEPS = [
  'Rider Details',
  'Extension Details',
  'Payment',
  'Review & Receipt',
];

function computeExtendedReturn(baseDateStr: string | undefined, pkg: PackageOption | null): Date {
  const base = baseDateStr ? new Date(baseDateStr) : new Date();
  const safe = isNaN(base.getTime()) ? new Date() : base;
  const end = new Date(safe.getTime());
  if (!pkg) {
    end.setDate(end.getDate() + 1);
    return end;
  }
  if (pkg.durationType === 'hourly') end.setHours(end.getHours() + (pkg.durationValue || 1));
  else if (pkg.durationType === 'weekly') end.setDate(end.getDate() + 7 * (pkg.durationValue || 1));
  else if (pkg.durationType === 'monthly') end.setDate(end.getDate() + 30 * (pkg.durationValue || 1));
  else end.setDate(end.getDate() + (pkg.durationValue || 1));
  return end;
}

function parseZonePricingPackages(pricingRaw: any, vehicleModel?: string): PackageOption[] {
  const out: PackageOption[] = [];
  const p = pricingRaw?.pricing || pricingRaw || {};
  const knownModels = ['mink', 'city', 'fly', 'pro', 'king', 'nemo'];
  const curModelLow = String(vehicleModel || '').toLowerCase();
  const curModelKey = knownModels.find(m => curModelLow.includes(m)) || '';

  const matchesModel = (name: string, explicitModel?: string) => {
    if (!curModelKey) return true;
    const expLow = String(explicitModel || '').trim().toLowerCase();
    if (expLow && expLow !== 'all' && expLow !== 'all models') {
      return expLow.includes(curModelKey) || curModelLow.includes(expLow);
    }
    const text = String(name || '').toLowerCase();
    const mentioned = knownModels.filter(m => text.includes(m));
    if (mentioned.length === 0) return false;
    return mentioned.includes(curModelKey);
  };

  const addPkg = (item: any, fallbackType: PackageOption['durationType'] = 'daily') => {
    const price = Number(item.price ?? item.rate ?? item.amount ?? item.rent ?? 0);
    if (price <= 0) return;
    const name = String(item.name || item.label || item.package_name || 'Package').trim();
    if (!matchesModel(name, item.model || item.vehicle_model)) return;

    const dHours = Number(item.duration_hours ?? item.hours ?? 0);
    const dDays = Number(item.duration_days ?? item.days ?? item.duration ?? 0);

    let durationType: PackageOption['durationType'] = fallbackType;
    let durationValue = 1;
    if (dDays >= 28) {
      durationType = 'monthly';
      durationValue = Math.max(1, Math.round(dDays / 30));
    } else if (dDays >= 7 && dDays % 7 === 0) {
      durationType = 'weekly';
      durationValue = Math.max(1, Math.round(dDays / 7));
    } else if (dDays >= 1) {
      durationType = 'daily';
      durationValue = dDays;
    } else if (dHours >= 1) {
      durationType = 'hourly';
      durationValue = dHours;
    } else {
      const low = name.toLowerCase();
      const numMatch = low.match(/(\d+)/);
      const num = numMatch ? Math.max(1, parseInt(numMatch[1], 10)) : 1;
      if (low.includes('hour') || low.includes('hr')) { durationType = 'hourly'; durationValue = num; }
      else if (low.includes('week') || low.includes('offer')) { durationType = 'weekly'; durationValue = 1; }
      else if (low.includes('month')) { durationType = 'monthly'; durationValue = num; }
      else { durationType = 'daily'; durationValue = num; }
    }

    const modelTag = item.model ? ` [${item.model}]` : '';
    const durTag = dDays > 0 ? `${dDays}d` : dHours > 0 ? `${dHours}h` : `${durationValue}${durationType[0]}`;
    const key = `${name.toLowerCase()}|${price}|${durTag}`;
    if (out.some(o => o.id === key)) return;

    out.push({
      id: key,
      label: `${name}${modelTag} (${durTag}) — ₹${price.toLocaleString('en-IN')}`,
      durationType,
      durationValue,
      price,
      deposit: Number(item.deposit ?? item.securityDeposit ?? item.security_deposit ?? p.deposit ?? p.securityDeposit ?? 0),
    });
  };

  // Strict single source of truth: ONLY live zone pricing packages for the rider's zone & vehicle model
  if (Array.isArray(p.packages)) p.packages.forEach((it: any) => addPkg(it, 'daily'));
  if (Array.isArray(p.hourlyPricing)) p.hourlyPricing.forEach((it: any) => addPkg(it, 'hourly'));
  if (Array.isArray(p.dailyPricing)) p.dailyPricing.forEach((it: any) => addPkg(it, 'daily'));
  if (Array.isArray(p.weeklyPricing)) p.weeklyPricing.forEach((it: any) => addPkg(it, 'weekly'));
  if (Array.isArray(p.monthlyPricing)) p.monthlyPricing.forEach((it: any) => addPkg(it, 'monthly'));

  return out;
}

export default function ExtendRidePage() {
  const recentRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [activeRides, setActiveRides] = useState<ActiveRide[]>([]);
  const [allTx, setAllTx] = useState<any[]>([]);
  const [loadingRides, setLoadingRides] = useState(true);

  // Search & selection
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRide, setSelectedRide] = useState<ActiveRide | null>(null);

  // Live backend packages (zero hardcoded prices!)
  const [packages, setPackages] = useState<PackageOption[]>([]);
  const [loadingPackages, setLoadingPackages] = useState(false);
  const [selectedPkgId, setSelectedPkgId] = useState('');
  const [carryForwardDeposit, setCarryForwardDeposit] = useState(true);
  const [additionalCharges, setAdditionalCharges] = useState<number>(0);
  const [remarks, setRemarks] = useState('');

  // Coupon
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponApplied, setCouponApplied] = useState(false);
  const [couponMsg, setCouponMsg] = useState('');

  // Payment — DEFAULT: Company QR (never prematurely triggers PayU!)
  const [paymentMode, setPaymentMode] = useState<'CompanyQR' | 'Cash' | 'PayU' | 'Split'>('CompanyQR');
  const [cashVoucher] = useState(() => `CSH-EXT-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`);
  const [qrUtr, setQrUtr] = useState('');
  const [qrConfirmed, setQrConfirmed] = useState(false);
  const [payuTxId, setPayuTxId] = useState('');
  const [payuCheckoutUrl, setPayuCheckoutUrl] = useState('');
  const [payuVerified, setPayuVerified] = useState(false);
  const [payuLoading, setPayuLoading] = useState(false);
  const [splitValues, setSplitValues] = useState<SplitPaymentValues>({
    useCash: true,
    usePayu: false,
    useQr: true,
    cashAmount: 0,
    payuAmount: 0,
    qrAmount: 0,
    cashVoucher: '',
    qrUtr: '',
    qrConfirmed: false,
  });

  // Confirmation & submission
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successData, setSuccessData] = useState<any>(null);

  // Recent extensions filter
  const [extSearch, setExtSearch] = useState('');

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

  const loadInitialData = useCallback(async () => {
    setLoadingRides(true);
    try {
      const [activeRes, txRes] = await Promise.all([
        api.get('/rides/active').catch(() => ({ data: [] })),
        api.get('/rides/transactions?limit=250').catch(() => ({ data: [] })),
      ]);
      const list = Array.isArray(activeRes) ? activeRes : (activeRes.data || []);
      setActiveRides(list);
      const txs = Array.isArray(txRes) ? txRes : (txRes.data || []);
      setAllTx(txs);
    } finally {
      setLoadingRides(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Load real backend pricing whenever selectedRide changes
  useEffect(() => {
    if (!selectedRide) {
      setPackages([]);
      setSelectedPkgId('');
      return;
    }
    const zone = selectedRide.zone || 'Gotri Zone';
    setLoadingPackages(true);
    setErrorMsg('');
    api.get(`/zones/pricing?zone=${encodeURIComponent(zone)}&channel=registration`)
      .then((pricingRes) => {
        const parsed = parseZonePricingPackages(pricingRes?.data || pricingRes, selectedRide.vehicle_model);
        setPackages(parsed);
        setSelectedPkgId(parsed[0]?.id || '');
      })
      .catch(() => {
        setPackages([]);
        setErrorMsg('Failed to load zone extension pricing from backend.');
      })
      .finally(() => setLoadingPackages(false));
  }, [selectedRide]);

  // Live KPIs unified with /rentals and /vehicles/active (GET /api/rides/active)
  const kpis = useMemo(() => {
    const now = Date.now();
    const todayStr = new Date().toISOString().slice(0, 10);
    const ACTIVE_STATUSES = ['active', 'overdue', 'extended', 'retained'];
    const active = activeRides.length;
    const todayExt = allTx.filter(t =>
      (t.is_extension || t.rental_status === 'Extended' || String(t.ride_id || '').includes('-ER-') || String(t.ride_id || '').includes('-EX-')) &&
      String(t.booking_date || t.start_date || t.created_at || '').slice(0, 10) === todayStr
    ).length;
    const upcoming24h = allTx.filter(t => {
      if (!ACTIVE_STATUSES.includes(String(t.rental_status || '').toLowerCase()) || !t.scheduled_return_date) return false;
      const diff = new Date(t.scheduled_return_date).getTime() - now;
      return diff > 0 && diff <= 24 * 3600 * 1000;
    }).length;
    const overdue = allTx.filter(t => String(t.rental_status || '').toLowerCase() === 'overdue').length;
    return { active, todayExt, upcoming24h, overdue };
  }, [activeRides, allTx]);

  const filteredRides = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeRides.slice(0, 12);
    return activeRides.filter(r =>
      String(r.rider_name || r.name || '').toLowerCase().includes(q) ||
      String(r.mobile || '').toLowerCase().includes(q) ||
      String(r.rider_id || r.ride_id || '').toLowerCase().includes(q) ||
      String(r.vehicle_id || r.vehicle_number || '').toLowerCase().includes(q)
    ).slice(0, 20);
  }, [activeRides, searchQuery]);

  const recentExtensions = useMemo(() => {
    const list = allTx.filter(t =>
      t.is_extension || t.rental_status === 'Extended' || String(t.ride_id || '').includes('-ER-') || String(t.ride_id || '').includes('-EX-') || String(t.rental_type || '').toLowerCase().includes('extend')
    );
    const q = extSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(t =>
      String(t.ride_id || '').toLowerCase().includes(q) ||
      String(t.rider_name || '').toLowerCase().includes(q) ||
      String(t.vehicle_number || '').toLowerCase().includes(q)
    );
  }, [allTx, extSearch]);

  const selectedPkg = useMemo(() => packages.find(p => p.id === selectedPkgId) || null, [packages, selectedPkgId]);

  // Exact Deposit Carry Forward calculation (WORKING TOGGLE!)
  const extensionRent = Number(selectedPkg?.price || 0);
  const existingDepositAmount = Number(selectedRide?.deposit || selectedPkg?.deposit || 0);
  const depositPayable = carryForwardDeposit ? 0 : existingDepositAmount;
  const totalPayable = Math.max(0, extensionRent + Number(additionalCharges || 0) - couponDiscount + depositPayable);

  const originalStartStr = selectedRide?.rental_start_date || selectedRide?.created_at;
  const originalReturnStr = selectedRide?.return_date || originalStartStr;
  const newReturnDate = useMemo(() => computeExtendedReturn(originalReturnStr, selectedPkg), [originalReturnStr, selectedPkg]);

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    setCouponMsg('');
    try {
      const res = await api.post('/coupons/validate', {
        code: couponCode.trim(),
        amount: extensionRent,
        zone: selectedRide?.zone,
        mobile: selectedRide?.mobile,
      });
      const disc = Number(res.data?.discount || 0);
      setCouponDiscount(disc);
      setCouponApplied(true);
      setCouponMsg(`Applied! Saved ₹${disc.toFixed(2)}`);
    } catch (err: any) {
      setCouponDiscount(0);
      setCouponApplied(false);
      setCouponMsg(err?.message || 'Invalid coupon code.');
    }
  };

  const handleInitiatePayU = async () => {
    if (!selectedRide || totalPayable <= 0) return;
    setPayuLoading(true);
    setErrorMsg('');
    try {
      const res = await api.post('/payments/payu/initiate', {
        amount: totalPayable,
        rider_name: selectedRide.rider_name || selectedRide.name || 'Rider',
        mobile: selectedRide.mobile || '',
        email: selectedRide.email || `${selectedRide.mobile || 'rider'}@evegah.com`,
        purpose: 'extend',
        zone: selectedRide.zone,
      });
      const txId = res.data?.tx_id || res.tx_id;
      const checkoutUrl = res.data?.checkout_url || res.data?.action_url;
      setPayuTxId(txId || '');
      setPayuCheckoutUrl(checkoutUrl || '');
      if (checkoutUrl) window.open(checkoutUrl, '_blank', 'width=520,height=720');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to initiate PayU payment.');
    } finally {
      setPayuLoading(false);
    }
  };

  const handleVerifyPayU = async () => {
    if (!payuTxId) return;
    try {
      const res = await api.get(`/payments/payu/status/${encodeURIComponent(payuTxId)}`);
      if (String(res.data?.status || res.status || '').toLowerCase() === 'success') {
        setPayuVerified(true);
      } else {
        setErrorMsg('PayU payment is not yet confirmed as Success.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not verify PayU payment.');
    }
  };

  const handleConfirmExtend = async () => {
    if (!selectedRide || !selectedPkg) {
      setErrorMsg('Please select a rider and an extension package.');
      return;
    }
    if (paymentMode === 'CompanyQR' && totalPayable > 0 && (!qrConfirmed || !qrUtr.trim())) {
      setErrorMsg('Please enter the Company QR UTR reference and confirm payment receipt.');
      return;
    }
    if (paymentMode === 'PayU' && totalPayable > 0 && !payuVerified) {
      setErrorMsg('Please verify PayU payment before confirming extension.');
      return;
    }
    if (paymentMode === 'Split' && totalPayable > 0) {
      const err = validateSplitPayment(totalPayable, splitValues, payuVerified);
      if (err) {
        setErrorMsg(err);
        return;
      }
    }
    if (!confirmChecked) {
      setErrorMsg('Please tick the confirmation checkbox before submitting.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      const paymentComponents =
        paymentMode === 'Split'
          ? buildPaymentComponents(splitValues, payuTxId)
          : paymentMode === 'CompanyQR'
          ? [{ method: 'Company QR', amount: totalPayable, reference: qrUtr.trim(), verified: true }]
          : paymentMode === 'Cash'
          ? [{ method: 'Cash', amount: totalPayable, reference: cashVoucher, verified: true }]
          : [{ method: 'PayU', amount: totalPayable, reference: payuTxId, verified: payuVerified }];

      const extHours = selectedPkg.durationType === 'hourly' ? selectedPkg.durationValue : 0;
      const extDays =
        selectedPkg.durationType === 'monthly'
          ? selectedPkg.durationValue * 30
          : selectedPkg.durationType === 'weekly'
          ? selectedPkg.durationValue * 7
          : selectedPkg.durationType === 'daily'
          ? selectedPkg.durationValue
          : 0;

      const payload = {
        ride_id: selectedRide.ride_id || selectedRide.id,
        rider_id: selectedRide.rider_id,
        rider_name: selectedRide.rider_name || selectedRide.name,
        mobile: selectedRide.mobile,
        vehicle_id: selectedRide.vehicle_id || selectedRide.vehicle_number,
        battery_id: selectedRide.battery_id,
        zone: selectedRide.zone,
        package_name: selectedPkg.label.split(' — ')[0],
        extension_type: selectedPkg.durationType,
        extension_value: selectedPkg.durationValue,
        extension_hours: extHours,
        extension_days: extDays,
        new_return_date: newReturnDate.toISOString(),
        additional_fare: totalPayable,
        extension_rent: extensionRent,
        additional_charges: Number(additionalCharges || 0),
        coupon_code: couponApplied ? couponCode.trim() : undefined,
        coupon_discount: couponApplied ? couponDiscount : 0,
        deposit_carry_forward: carryForwardDeposit,
        carry_forward_deposit: carryForwardDeposit,
        carried_deposit: carryForwardDeposit ? existingDepositAmount : 0,
        deposit_carried_forward: carryForwardDeposit ? existingDepositAmount : 0,
        deposit: depositPayable,
        total_amount: totalPayable,
        payment_method: paymentMode === 'CompanyQR' ? 'Company QR' : paymentMode,
        payment_components: paymentComponents,
        company_qr_utr: paymentMode === 'CompanyQR' ? qrUtr.trim() : undefined,
        company_qr_confirmed: paymentMode === 'CompanyQR' ? qrConfirmed : undefined,
        qr_utr: paymentMode === 'CompanyQR' ? qrUtr.trim() : undefined,
        transaction_id:
          paymentMode === 'PayU'
            ? payuTxId
            : paymentMode === 'CompanyQR'
            ? qrUtr.trim()
            : cashVoucher,
        payu_tx_id: paymentMode === 'PayU' ? payuTxId : undefined,
        cash_voucher_number: paymentMode === 'Cash' ? cashVoucher : undefined,
        notes: remarks,
        remarks,
      };

      const res = await api.post('/rides/extend', payload);
      setSuccessData({
        extensionRef: res.data?.ride_id || res.ride_id || res.data?.id || selectedRide.ride_id || selectedRide.id,
        riderName: selectedRide.rider_name || selectedRide.name,
        vehicle: selectedRide.vehicle_id || selectedRide.vehicle_number,
        newReturn: newReturnDate.toISOString(),
        amountPaid: totalPayable,
        paymentMode: paymentMode === 'CompanyQR' ? 'Company QR' : paymentMode,
      });
      loadInitialData();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to extend ride.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetFlow = () => {
    setSuccessData(null);
    setSelectedRide(null);
    setStep(0);
    setQrUtr('');
    setQrConfirmed(false);
    setConfirmChecked(false);
    setCouponCode('');
    setCouponDiscount(0);
    setCouponApplied(false);
    setCouponMsg('');
    setAdditionalCharges(0);
    setRemarks('');
    setErrorMsg('');
    setPaymentMode('CompanyQR');
  };

  return (
    <div className="fr-shell">
      <style dangerouslySetInnerHTML={{ __html: FRANCHISE_UI_CSS }} />
      <Sidebar activePath="/extend-ride" />
      <div className="fr-main">
        <TopBar title="Extend Ride" subtitle="Extend an existing rider rental period without creating a new registration" />

        <main className="fr-body">
          {/* Breadcrumb */}
          <div className="fr-bc">
            <Link href="/">Dashboard</Link><span>/</span><span>Ride Operations</span><span>/</span><span className="fr-bc-cur">Extend Ride</span>
          </div>

          {/* Header Card */}
          <div className="fr-welcome-card">
            <div>
              <h1 className="fr-h1">Extend Ride</h1>
              <p className="fr-sub">Extend an existing active rental using live zone pricing, working deposit carry-forward &amp; Company QR default</p>
            </div>
            <div className="fr-actions">
              <button className="fr-btn" onClick={() => recentRef.current?.scrollIntoView({ behavior: 'smooth' })}>
                Recent Extensions ({recentExtensions.length})
              </button>
            </div>
          </div>

          {/* 4 Employee Dashboard-Style KPI Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
            {[
              { label: 'ACTIVE RENTALS', value: kpis.active, sub: 'Live vehicles on road', bg: '#2A195C', icon: '⚡' },
              { label: "TODAY'S EXTENSIONS", value: kpis.todayExt, sub: 'Extensions processed today', bg: '#10B981', icon: '↻' },
              { label: 'UPCOMING RETURNS', value: kpis.upcoming24h, sub: 'Due within next 24h', bg: '#2563EB', icon: '📅' },
              { label: 'OVERDUE RENTALS', value: kpis.overdue, sub: 'Past scheduled return', bg: '#EF4444', icon: '⏱' },
            ].map(card => (
              <div key={card.label} style={{
                background: '#FFFFFF', border: '1.5px solid #E2E8F0', borderRadius: 14, padding: '16px 18px',
                display: 'flex', alignItems: 'center', gap: 14, boxShadow: '0 1px 3px rgba(15,23,42,0.03)',
              }}>
                <div style={{
                  width: 44, height: 44, borderRadius: 11, background: card.bg, color: '#FFFFFF',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 19, flexShrink: 0,
                  boxShadow: '0 4px 10px rgba(15,23,42,0.12)',
                }}>
                  {card.icon}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 10.5, fontWeight: 700, color: '#64748B', letterSpacing: '0.05em' }}>{card.label}</div>
                  <div style={{ fontSize: 24, fontWeight: 800, color: '#0F172A', fontFamily: "'Outfit', sans-serif", lineHeight: 1.15 }}>{card.value}</div>
                  <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>{card.sub}</div>
                </div>
              </div>
            ))}
          </div>

          {/* 5-Step Horizontal Stepper */}
          <div className="fr-nav-tabs" style={{ justifyContent: 'space-between' }}>
            {STEPS.map((label, idx) => (
              <button
                key={label}
                type="button"
                className={`fr-tab${step === idx ? ' active' : ''}`}
                disabled={idx > 0 && !selectedRide}
                onClick={() => setStep(idx)}
                style={{ opacity: idx > 0 && !selectedRide ? 0.5 : 1 }}
              >
                {idx < step ? '✓ ' : `${idx + 1}. `}{label}
              </button>
            ))}
          </div>

          {errorMsg && (
            <div className="fr-card" style={{ background: '#FEF2F2', borderColor: '#FECACA', color: '#991B1B', fontWeight: 700, fontSize: 13 }}>
              {errorMsg}
            </div>
          )}

          {/* SUCCESS SCREEN */}
          {successData ? (
            <div className="fr-card" style={{ textAlign: 'center', padding: 36 }}>
              <div style={{ width: 60, height: 60, borderRadius: '50%', background: '#ECFDF5', color: '#047857', fontSize: 28, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>✓</div>
              <h2 className="fr-h1" style={{ marginBottom: 6 }}>Ride Extended Successfully!</h2>
              <p className="fr-sub" style={{ marginBottom: 18 }}>
                Ref: <strong className="fr-mono">{successData.extensionRef}</strong> • {successData.riderName} • {successData.vehicle} • New Return: <strong>{formatDateTimeDDMMYYYY(successData.newReturn)}</strong>
              </p>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                <a
                  href={`${apiUrl}/receipts/${encodeURIComponent(successData.extensionRef)}?type=extend`}
                  target="_blank"
                  rel="noreferrer"
                  className="fr-btn fr-btn-primary"
                >
                  Download Extension Receipt PDF
                </a>
                <button
                  type="button"
                  className="fr-btn fr-btn-success"
                  onClick={() => api.post(`/rides/${encodeURIComponent(successData.extensionRef)}/send-whatsapp`, {}).catch(() => {})}
                >
                  Send WhatsApp Receipt
                </button>
                <button type="button" className="fr-btn" onClick={resetFlow}>
                  Start Another Extension
                </button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.55fr) minmax(300px, 1fr)', gap: 18, alignItems: 'start' }}>
              {/* LEFT WORKFLOW CARD */}
              <div className="fr-card" style={{ display: 'grid', gap: 16 }}>
                {/* STEP 0: RIDER SEARCH */}
                {step === 0 && (
                  <>
                    <h3 className="fr-card-title">1. Search &amp; Select Active Rider</h3>
                    <input
                      className="fr-input"
                      placeholder="Search by Rider Name, Mobile, Ride ID, or Vehicle ID..."
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                    />
                    {loadingRides ? (
                      <div className="fr-skeleton" />
                    ) : filteredRides.length === 0 ? (
                      <div style={{ padding: 20, textAlign: 'center', color: '#64748B', fontSize: 13 }}>No active rides matched your search.</div>
                    ) : (
                      <div style={{ display: 'grid', gap: 8, maxHeight: 420, overflowY: 'auto' }}>
                        {filteredRides.map((r, i) => {
                          const active = selectedRide?.ride_id === r.ride_id && selectedRide?.id === r.id;
                          return (
                            <div
                              key={r.ride_id || r.id || i}
                              onClick={() => { setSelectedRide(r); setStep(1); setErrorMsg(''); }}
                              style={{
                                padding: '12px 14px', borderRadius: 12, cursor: 'pointer',
                                border: active ? '2px solid #2A195C' : '1.5px solid #E2E8F0',
                                background: active ? '#FAF5FF' : '#FFFFFF',
                                display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10,
                              }}
                            >
                              <div>
                                <div style={{ fontWeight: 800, color: '#111827', fontSize: 13.5 }}>{r.rider_name || r.name || 'Rider'}</div>
                                <div style={{ fontSize: 11.5, color: '#64748B' }}>{r.mobile} • <span className="fr-mono">{r.ride_id || r.rider_id}</span> • {r.zone || 'Zone'}</div>
                              </div>
                              <div style={{ textAlign: 'right' }}>
                                <span className="fr-badge fr-badge-purple">{r.vehicle_id || r.vehicle_number || 'EV'}</span>
                                <div style={{ fontSize: 11, color: '#64748B', marginTop: 3 }}>{r.package_name || 'Rental'}</div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}

                {/* STEP 1: EXTENSION DETAILS (DIRECTLY AFTER SELECTING RIDER!) */}
                {step === 1 && selectedRide && (
                  <>
                    <h3 className="fr-card-title">2. Extension Details ({selectedRide.vehicle_model || 'Current Model'})</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 10, fontSize: 12.5, background: '#F8FAFC', padding: 12, borderRadius: 10, border: '1.5px solid #E2E8F0' }}>
                      <div><strong>Ride:</strong> <span className="fr-mono">{selectedRide.ride_id || selectedRide.id}</span></div>
                      <div><strong>Rider:</strong> {selectedRide.rider_name || selectedRide.name}</div>
                      <div><strong>Vehicle:</strong> <span className="fr-mono">{selectedRide.vehicle_id || selectedRide.vehicle_number}</span></div>
                      <div><strong>Model:</strong> {selectedRide.vehicle_model || '—'}</div>
                      <div><strong>Zone:</strong> {selectedRide.zone || '—'}</div>
                      <div><strong>Original Return:</strong> {formatDateTimeDDMMYYYY(originalReturnStr)}</div>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 6 }}>
                        Select Extension Package ({selectedRide.vehicle_model || selectedRide.zone || 'Model'}) *
                      </label>
                      {loadingPackages ? (
                        <div className="fr-skeleton" style={{ height: 42 }} />
                      ) : packages.length === 0 ? (
                        <div style={{ padding: 12, borderRadius: 8, background: '#FFFBEB', border: '1px solid #FDE68A', fontSize: 12.5, color: '#92400E' }}>
                          No configured pricing packages found for {selectedRide.vehicle_model || selectedRide.zone}. Please configure pricing in Zone Management.
                        </div>
                      ) : (
                        <select
                          className="fr-select"
                          style={{ width: '100%', padding: '10px 12px', fontSize: 13.5 }}
                          value={selectedPkgId}
                          onChange={e => setSelectedPkgId(e.target.value)}
                        >
                          {packages.map(p => (
                            <option key={p.id} value={p.id}>{p.label}</option>
                          ))}
                        </select>
                      )}
                    </div>

                    {/* Working Deposit Carry Forward Toggle */}
                    <label style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
                      padding: '12px 14px', borderRadius: 12, cursor: 'pointer',
                      border: carryForwardDeposit ? '1.5px solid #A7F3D0' : '1.5px solid #E2E8F0',
                      background: carryForwardDeposit ? '#ECFDF5' : '#F8FAFC',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <input
                          type="checkbox"
                          checked={carryForwardDeposit}
                          onChange={e => setCarryForwardDeposit(e.target.checked)}
                          style={{ width: 17, height: 17, accentColor: '#2A195C' }}
                        />
                        <div>
                          <div style={{ fontWeight: 800, fontSize: 13, color: '#0F172A' }}>Carry Forward Existing Security Deposit</div>
                          <div style={{ fontSize: 11.5, color: '#475569' }}>
                            {carryForwardDeposit
                              ? `Already paid deposit (₹${existingDepositAmount.toFixed(2)}) is excluded from Total Payable.`
                              : `Unchecked: ₹${existingDepositAmount.toFixed(2)} security deposit IS ADDED to Total Payable.`}
                          </div>
                        </div>
                      </div>
                      <span className={`fr-badge ${carryForwardDeposit ? 'fr-badge-active' : 'fr-badge-pending'}`}>
                        {carryForwardDeposit ? '₹0.00 Due' : `+₹${existingDepositAmount.toFixed(0)}`}
                      </span>
                    </label>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      <div>
                        <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 4 }}>Additional Charges (₹)</label>
                        <input className="fr-input" type="number" min="0" style={{ width: '100%' }} value={additionalCharges} onChange={e => setAdditionalCharges(Math.max(0, Number(e.target.value)))} />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 4 }}>Remarks (Optional)</label>
                        <input className="fr-input" style={{ width: '100%' }} placeholder="e.g. Rider requested extension" value={remarks} onChange={e => setRemarks(e.target.value)} />
                      </div>
                    </div>

                    {/* Visual Timeline */}
                    <div style={{ background: '#F8FAFC', border: '1.5px solid #E2E8F0', borderRadius: 12, padding: 14, display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, fontSize: 12 }}>
                      <div><div style={{ color: '#64748B', fontWeight: 700 }}>RENTAL START</div><div className="fr-mono">{formatDateTimeDDMMYYYY(originalStartStr)}</div></div>
                      <div><div style={{ color: '#64748B', fontWeight: 700 }}>ORIGINAL RETURN</div><div className="fr-mono">{formatDateTimeDDMMYYYY(originalReturnStr)}</div></div>
                      <div style={{ background: '#EEF2FF', padding: '6px 10px', borderRadius: 8 }}><div style={{ color: '#2A195C', fontWeight: 800 }}>NEW RETURN (EXTENDED)</div><div className="fr-mono" style={{ color: '#2A195C' }}>{formatDateTimeDDMMYYYY(newReturnDate.toISOString())}</div></div>
                    </div>

                    {/* Coupon */}
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input className="fr-input" style={{ flex: 1 }} placeholder="Coupon code (optional)" value={couponCode} onChange={e => setCouponCode(e.target.value)} />
                      <button type="button" className="fr-btn" onClick={handleApplyCoupon}>Apply Coupon</button>
                    </div>
                    {couponMsg && <div style={{ fontSize: 12, fontWeight: 700, color: couponApplied ? '#047857' : '#B91C1C' }}>{couponMsg}</div>}

                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <button className="fr-btn" onClick={() => setStep(0)}>← Change Rider</button>
                      <button className="fr-btn fr-btn-primary" disabled={!selectedPkg} onClick={() => setStep(2)}>Continue to Payment →</button>
                    </div>
                  </>
                )}

                {/* STEP 2: PAYMENT (DEFAULT COMPANY QR!) */}
                {step === 2 && selectedRide && (
                  <>
                    <h3 className="fr-card-title">3. Payment Method</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 10 }}>
                      {([
                        ['CompanyQR', 'Company QR'],
                        ['Cash', 'Cash'],
                        ['PayU', 'PayU'],
                        ['Split', 'Split Payment'],
                      ] as const).map(([mode, label]) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setPaymentMode(mode)}
                          className={`fr-btn${paymentMode === mode ? ' fr-btn-primary' : ''}`}
                          style={{ justifyContent: 'center', padding: '12px 10px' }}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    {paymentMode === 'CompanyQR' && (
                      <div style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap', padding: 16, borderRadius: 12, border: '1.5px solid #BFDBFE', background: '#EFF6FF' }}>
                        <div style={{ padding: 10, borderRadius: 12, border: '2px solid #FFFFFF', background: '#FFFFFF', boxShadow: '0 4px 12px rgba(0,0,0,0.08)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                          <QRCodeSVG
                            value={`upi://pay?pa=evegah@icici&pn=Evegah%20Mobility&am=${encodeURIComponent(totalPayable.toFixed(2))}&cu=INR&tn=${encodeURIComponent(`Extend Ride ${selectedRide?.ride_id || selectedRide?.vehicle_id || ''}`)}`}
                            size={150}
                          />
                          <span style={{ fontSize: 11.5, fontWeight: 800, color: '#059669', marginTop: 6 }}>Scan to pay ₹{totalPayable.toFixed(2)} (UPI QR)</span>
                        </div>
                        <div style={{ flex: 1, minWidth: 220, display: 'grid', gap: 10 }}>
                          <div style={{ fontWeight: 800, color: '#2A195C', fontSize: 15 }}>Scan ICICI UPI QR to Pay ₹{totalPayable.toFixed(2)}</div>
                          <div style={{ fontSize: 12, color: '#475569' }}>UPI ID: <strong>evegah@icici</strong> • Merchant: Evegah Mobility</div>
                          <input className="fr-input" placeholder="Enter UPI / UTR Reference Number *" value={qrUtr} onChange={e => setQrUtr(e.target.value)} />
                          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>
                            <input type="checkbox" checked={qrConfirmed} onChange={e => setQrConfirmed(e.target.checked)} style={{ width: 16, height: 16, accentColor: '#2A195C' }} />
                            I confirm ₹{totalPayable.toFixed(2)} received via Company QR
                          </label>
                        </div>
                      </div>
                    )}

                    {paymentMode === 'Cash' && (
                      <div style={{ padding: 16, borderRadius: 12, border: '1.5px solid #E2E8F0', background: '#F8FAFC', fontSize: 13 }}>
                        <div><strong>Cash Voucher:</strong> <span className="fr-mono">{cashVoucher}</span></div>
                        <div style={{ marginTop: 6, color: '#047857', fontWeight: 700 }}>Collect ₹{totalPayable.toFixed(2)} in cash from rider before confirming.</div>
                      </div>
                    )}

                    {paymentMode === 'PayU' && (
                      <div style={{ padding: 16, borderRadius: 12, border: '1.5px solid #E2E8F0', background: '#F8FAFC', display: 'grid', gap: 10 }}>
                        <div style={{ fontSize: 13, fontWeight: 700 }}>PayU Checkout is initiated only when you click below:</div>
                        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                          <button type="button" disabled={payuLoading} onClick={handleInitiatePayU} className="fr-btn fr-btn-primary">
                            {payuLoading ? 'Opening PayU...' : `Initiate PayU Checkout (₹${totalPayable.toFixed(2)})`}
                          </button>
                          {payuTxId && !payuVerified && (
                            <button type="button" onClick={handleVerifyPayU} className="fr-btn fr-btn-success">Verify PayU Status</button>
                          )}
                        </div>
                        {payuTxId && <div className="fr-mono" style={{ fontSize: 12 }}>Txn Ref: {payuTxId} — {payuVerified ? '✓ Verified Success' : 'Pending Verification'}</div>}
                      </div>
                    )}

                    {paymentMode === 'Split' && (
                      <SplitPaymentWidget
                        totalPayable={totalPayable}
                        values={splitValues}
                        onChange={setSplitValues}
                        payuTxId={payuTxId}
                        payuCheckoutUrl={payuCheckoutUrl}
                        payuVerified={payuVerified}
                        onOpenPayuCheckout={(url) => window.open(url, '_blank', 'width=520,height=720')}
                      />
                    )}

                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <button className="fr-btn" onClick={() => setStep(1)}>← Back</button>
                      <button className="fr-btn fr-btn-primary" onClick={() => setStep(3)}>Review &amp; Confirm →</button>
                    </div>
                  </>
                )}

                {/* STEP 3: REVIEW & CONFIRM */}
                {step === 3 && selectedRide && selectedPkg && (
                  <>
                    <h3 className="fr-card-title">4. Review &amp; Confirm Extension</h3>
                    <div style={{ background: '#F8FAFC', border: '1.5px solid #E2E8F0', borderRadius: 12, padding: 16, display: 'grid', gap: 8, fontSize: 13 }}>
                      <div><strong>Rider:</strong> {selectedRide.rider_name || selectedRide.name} ({selectedRide.mobile})</div>
                      <div><strong>Vehicle:</strong> {selectedRide.vehicle_id || selectedRide.vehicle_number}</div>
                      <div><strong>Original Return:</strong> {formatDateTimeDDMMYYYY(originalReturnStr)}</div>
                      <div><strong>New Extended Return:</strong> <strong style={{ color: '#2A195C' }}>{formatDateTimeDDMMYYYY(newReturnDate.toISOString())}</strong></div>
                      <div><strong>Package:</strong> {selectedPkg.label}</div>
                      <div><strong>Deposit Status:</strong> {carryForwardDeposit ? `Already Paid & Carried Forward (₹${existingDepositAmount.toFixed(2)} excluded from total)` : `New Deposit Included (+₹${existingDepositAmount.toFixed(2)})`}</div>
                      <div><strong>Payment Mode:</strong> {paymentMode === 'CompanyQR' ? `Company QR (UTR: ${qrUtr || '—'})` : paymentMode}</div>
                    </div>

                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
                      <input type="checkbox" checked={confirmChecked} onChange={e => setConfirmChecked(e.target.checked)} style={{ width: 17, height: 17, accentColor: '#2A195C' }} />
                      I confirm the extension dates, pricing, and payment details are verified.
                    </label>

                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <button className="fr-btn" onClick={() => setStep(2)}>← Back</button>
                      <button className="fr-btn fr-btn-primary" disabled={submitting} onClick={handleConfirmExtend}>
                        {submitting ? 'Submitting...' : 'CONFIRM EXTEND RIDE'}
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* RIGHT STICKY LIVE SUMMARY CARD */}
              <div className="fr-card" style={{ position: 'sticky', top: 20, display: 'grid', gap: 10 }}>
                <h3 className="fr-card-title">Extension Summary</h3>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                  <span style={{ color: '#64748B' }}>Selected Package</span>
                  <strong>{selectedPkg ? selectedPkg.label.split(' — ')[0] : '—'}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                  <span style={{ color: '#64748B' }}>Extension Rent</span>
                  <span className="fr-mono">₹{extensionRent.toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                  <span style={{ color: '#64748B' }}>Security Deposit</span>
                  <span className="fr-mono" style={{ color: carryForwardDeposit ? '#047857' : '#B45309' }}>
                    {carryForwardDeposit ? '₹0.00 (Carried)' : `+₹${depositPayable.toFixed(2)}`}
                  </span>
                </div>
                {Number(additionalCharges || 0) > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                    <span style={{ color: '#64748B' }}>Additional Charges</span>
                    <span className="fr-mono">+₹{Number(additionalCharges).toFixed(2)}</span>
                  </div>
                )}
                {couponDiscount > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#047857' }}>
                    <span>Coupon Discount</span>
                    <span className="fr-mono">-₹{couponDiscount.toFixed(2)}</span>
                  </div>
                )}
                <div style={{ borderTop: '1.5px solid #E2E8F0', paddingTop: 12, marginTop: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 800, fontSize: 14.5 }}>Total Payable</span>
                  <span className="fr-mono" style={{ fontWeight: 800, fontSize: 22, color: '#2A195C' }}>₹{totalPayable.toFixed(2)}</span>
                </div>
              </div>
            </div>
          )}

          {/* RECENT EXTENSIONS TABLE */}
          <div ref={recentRef} className="fr-tcard">
            <div className="fr-tcard-hdr">
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, fontFamily: "'Outfit', sans-serif" }}>Recent Extensions ({recentExtensions.length})</h3>
              <input className="fr-input" placeholder="Search extension ID, rider, vehicle..." value={extSearch} onChange={e => setExtSearch(e.target.value)} style={{ minWidth: 240 }} />
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="fr-dt">
                <thead>
                  <tr>
                    <th>Extension ID</th><th>Rider</th><th>Vehicle</th><th>Start</th><th>New Return</th><th>Duration</th><th>Amount</th><th>Status</th><th style={{ textAlign: 'right' }}>Receipt</th>
                  </tr>
                </thead>
                <tbody>
                  {recentExtensions.length === 0 ? (
                    <tr><td colSpan={9} style={{ textAlign: 'center', padding: 28, color: '#64748B' }}>No extension records found.</td></tr>
                  ) : recentExtensions.slice(0, 20).map(ext => (
                    <tr key={ext.id}>
                      <td className="fr-mono" style={{ color: '#2A195C' }}>{ext.ride_id}</td>
                      <td><strong>{ext.rider_name}</strong><div style={{ fontSize: 11, color: '#64748B' }}>{ext.mobile}</div></td>
                      <td className="fr-mono">{ext.vehicle_number}</td>
                      <td className="fr-mono">{formatDateTimeDDMMYYYY(ext.start_date)}</td>
                      <td className="fr-mono">{formatDateTimeDDMMYYYY(ext.scheduled_return_date)}</td>
                      <td>{ext.duration_label}</td>
                      <td className="fr-mono">₹{Number(ext.base_rent || ext.total_amount || 0).toFixed(2)}</td>
                      <td><span className="fr-badge fr-badge-purple">{ext.rental_status}</span></td>
                      <td style={{ textAlign: 'right' }}>
                        <a href={`${apiUrl}/receipts/${encodeURIComponent(ext.ride_id || ext.id)}?type=extend`} target="_blank" rel="noreferrer" className="fr-btn" style={{ padding: '5px 10px', fontSize: 11.5 }}>PDF</a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
