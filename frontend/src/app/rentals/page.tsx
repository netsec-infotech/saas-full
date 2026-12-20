'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Sidebar from '@/components/Sidebar';
import TopBar from '@/components/TopBar';
import { api } from '@/lib/api';
import { formatDateDDMMYYYY, formatDateTimeDDMMYYYY } from '@/utils/dateFormat';

const RENTALS_CSS = `
:root {
  --brand: #2A195C;
  --brand-600: #4338CA;
  --brand-50: #F5F3FF;
  --brand-100: #EDE9FE;
  --brand-200: #DDD6FE;
  --line: #EAECF4;
  --line-soft: #F2F4FA;
  --ink: #0F1129;
  --ink-mid: #4A4D66;
  --ink-lo: #8588A0;
  --ink-faint: #B8BAC9;
  --green: #10B981;
  --green-dark: #059669;
  --green-soft: #ECFDF5;
  --green-line: #A7F3D0;
  --amber: #F59E0B;
  --amber-soft: #FFFBEB;
  --amber-line: #FDE68A;
  --red: #EF4444;
  --red-soft: #FEF2F2;
  --red-line: #FECACA;
  --sky: #3B82F6;
  --sky-soft: #EFF6FF;
  --sky-line: #BFDBFE;
  --purple: #8B5CF6;
  --purple-soft: #FAF5FF;
  --purple-line: #DDD6FE;
  --radius: 12px;
  --radius-xl: 22px;
  --shadow-xs: 0 1px 2px rgba(15, 17, 41, 0.04);
  --shadow-sm: 0 1px 3px rgba(15, 17, 41, 0.04), 0 1px 2px rgba(15, 17, 41, 0.03);
}
.re-shell { display: flex; min-height: 100vh; background: #F8FAFC !important; font-family: 'Plus Jakarta Sans', sans-serif; color: #0F172A; }
.re-main { margin-left: 240px; display: flex; flex-direction: column; min-height: 100vh; width: calc(100% - 240px); background: #F8FAFC !important; }
.re-page { flex: 1; padding: 24px 32px 80px; display: flex; flex-direction: column; gap: 20px; max-width: 1760px; background: #F8FAFC !important; }
.re-title-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.re-h1 { font-size: 28px; font-weight: 900; color: var(--ink); margin: 0 0 6px; font-family: 'Outfit', sans-serif; letter-spacing: -0.6px; display: flex; align-items: center; gap: 12px; }
.re-h1-badge { font-size: 10px; font-weight: 800; background: linear-gradient(135deg, var(--brand-50), var(--brand-100)); color: var(--brand); padding: 4px 11px; border-radius: 20px; border: 1px solid var(--brand-200); letter-spacing: 0.5px; text-transform: uppercase; }
.re-sub { font-size: 13.5px; color: var(--ink-mid); margin: 0; font-weight: 500; }
.re-live-pill { display: inline-flex; align-items: center; gap: 7px; padding: 8px 14px; background: #fff; border: 1px solid var(--line); border-radius: 20px; font-size: 11.5px; font-weight: 800; color: var(--green-dark); box-shadow: var(--shadow-xs); }
.re-live-pill::before { content: ''; width: 7px; height: 7px; border-radius: 50%; background: var(--green); box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.18); }

.re-stats { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; margin-bottom: 4px; }
@media (max-width: 1100px) { .re-stats { grid-template-columns: repeat(2, 1fr); } .re-main { margin-left: 0; width: 100%; } }
.re-stat-card { background: #fff; border: 1.5px solid #E2E8F0; border-radius: 14px; padding: 16px; display: flex; align-items: center; gap: 14px; box-shadow: 0 1px 2px rgba(0,0,0,.02); cursor: pointer; transition: all .15s; }
.re-stat-card:hover { border-color: #CBD5E1; transform: translateY(-1px); box-shadow: 0 4px 12px rgba(0,0,0,0.04); }
.re-stat-card.active { border-color: var(--brand); box-shadow: 0 6px 18px rgba(42, 25, 92, 0.12); background: #FAF8FF; }
.re-stat-ic { width: 40px; height: 40px; border-radius: 10px; color: #fff; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.re-stat-info { min-width: 0; flex: 1; display: flex; flex-direction: column; }
.re-stat-lbl { font-size: 9.5px; color: #64748B; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 2px; }
.re-stat-val { font-size: 19px; font-weight: 800; color: #0F172A; line-height: 1.2; margin-bottom: 2px; font-family: 'Outfit', sans-serif; }
.re-stat-trend { font-size: 10px; font-weight: 600; display: flex; align-items: center; gap: 3px; }

.re-card { background: #fff; border: 1px solid var(--line); border-radius: var(--radius-xl); box-shadow: 0 8px 28px rgba(15, 17, 41, 0.05); overflow: hidden; display: flex; flex-direction: column; }
.re-filters-bar { display: flex; align-items: center; justify-content: space-between; padding: 20px 24px; background: linear-gradient(180deg, #FCFCFE 0%, #FFFFFF 100%); border-bottom: 1px solid var(--line-soft); gap: 16px; flex-wrap: wrap; }
.re-filters-left { display: flex; align-items: center; gap: 10px; flex: 1; flex-wrap: wrap; }
.re-search-wrapper { position: relative; display: flex; align-items: center; width: 100%; max-width: 340px; }
.re-search-ic { position: absolute; left: 15px; color: var(--ink-lo); display: flex; align-items: center; pointer-events: none; }
.re-input-search { width: 100%; padding: 11px 15px 11px 42px; border: 1.5px solid var(--line); border-radius: var(--radius); font-size: 13px; outline: none; color: var(--ink); background: #fff; font-weight: 500; box-shadow: var(--shadow-xs); }
.re-input-search:focus { border-color: var(--brand); box-shadow: 0 0 0 4px rgba(42, 25, 92, 0.08); }
.re-btn { display: inline-flex; align-items: center; gap: 8px; padding: 11px 17px; background: #fff; border: 1.5px solid var(--line); border-radius: var(--radius); font-size: 12.5px; font-weight: 700; color: var(--ink-mid); cursor: pointer; white-space: nowrap; box-shadow: var(--shadow-xs); text-decoration: none; }
.re-btn:hover { border-color: var(--brand-200); color: var(--brand); background: var(--brand-50); }
.re-btn-primary { background: linear-gradient(135deg, var(--brand) 0%, var(--brand-600) 100%); color: #fff; border-color: transparent; box-shadow: 0 5px 16px rgba(42, 25, 92, 0.28); }
.re-btn-primary:hover { color: #fff; background: linear-gradient(135deg, var(--brand) 0%, var(--brand-600) 100%); }
.re-select { padding: 11px 36px 11px 15px; border: 1.5px solid var(--line); border-radius: var(--radius); font-size: 12.5px; outline: none; background: #fff; font-weight: 700; color: var(--ink-mid); cursor: pointer; appearance: none; -webkit-appearance: none; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%238A8DA3' stroke-width='2.5' stroke-linecap='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 13px center; }
.re-filter-drawer { padding: 20px 24px; background: linear-gradient(180deg, #FAFBFF 0%, #F5F7FB 100%); border-bottom: 1px solid var(--line); display: flex; gap: 18px; align-items: flex-end; flex-wrap: wrap; }
.re-filter-group { display: flex; flex-direction: column; gap: 7px; }
.re-filter-lbl { font-size: 10.5px; font-weight: 800; color: var(--ink-lo); letter-spacing: 0.6px; text-transform: uppercase; }
.re-table-wrap { overflow-x: auto; width: 100%; }
.re-table { width: 100%; border-collapse: separate; border-spacing: 0; text-align: left; font-size: 12.5px; min-width: 1280px; }
.re-table thead th { font-size: 10px; font-weight: 800; color: var(--ink-lo); text-transform: uppercase; letter-spacing: 0.7px; padding: 16px 15px; border-bottom: 1.5px solid var(--line); background: linear-gradient(180deg, #FAFBFD 0%, #F5F7FB 100%); white-space: nowrap; position: sticky; top: 0; z-index: 1; }
.re-table tbody td { padding: 14px 15px; color: var(--ink-mid); border-bottom: 1px solid var(--line-soft); vertical-align: middle; white-space: nowrap; font-weight: 500; }
.re-table tbody tr:hover td { background: #FAFBFD; }
.re-badge-capsule { display: inline-flex; align-items: center; padding: 4px 10px; border-radius: 6px; font-size: 12px; font-weight: 700; font-family: ui-monospace, monospace; background: #F1F5F9; color: #1E293B; border: 1px solid #E2E8F0; }
.re-card-ft { display: flex; align-items: center; justify-content: space-between; padding: 18px 24px; border-top: 1px solid var(--line-soft); background: linear-gradient(180deg, #FFFFFF 0%, #FCFCFE 100%); gap: 16px; flex-wrap: wrap; }
.re-card-ft-lbl { font-size: 12.5px; color: var(--ink-lo); font-weight: 600; }
.re-card-ft-lbl strong { color: var(--ink); font-weight: 800; }
.re-pg { display: flex; align-items: center; gap: 5px; }
.re-pgb { min-width: 36px; height: 36px; padding: 0 10px; border: 1.5px solid var(--line); border-radius: 10px; background: #fff; font-size: 12.5px; font-weight: 700; color: var(--ink-mid); display: flex; align-items: center; justify-content: center; cursor: pointer; }
.re-pgb:disabled { opacity: 0.4; cursor: not-allowed; }
.re-pgb.cur { background: linear-gradient(135deg, var(--brand), var(--brand-600)); color: #fff; border-color: transparent; box-shadow: 0 4px 12px rgba(42, 25, 92, 0.28); font-weight: 800; }
`;

const TABS = [
  'All Rentals',
  'Active Rides',
  'Upcoming Rides',
  'Returned Rides',
  'Extended Rides',
  'Exchange Rides',
  'Pending Payment',
  'Completed Transactions',
  'Cancelled Rentals',
] as const;

type TabType = (typeof TABS)[number];

function fmtDt(val?: string | null) {
  if (!val) return '—';
  const d = new Date(val);
  if (isNaN(d.getTime())) return val;
  const iso = d.toISOString();
  const isMidnight =
    (d.getHours() === 0 && d.getMinutes() === 0 && d.getSeconds() === 0) ||
    iso.endsWith('00:00:00.000Z') ||
    iso.endsWith('18:30:00.000Z');
  if (isMidnight) {
    return formatDateDDMMYYYY(d);
  }
  return formatDateTimeDDMMYYYY(d);
}

function maskAadhaar(num?: string) {
  const digits = String(num || '').replace(/\D/g, '');
  if (digits.length < 4) return '—';
  return `XXXX XXXX ${digits.slice(-4)}`;
}

function getStatusBadgeStyle(status: string): React.CSSProperties {
  const s = status.toLowerCase();
  if (s === 'active' || s === 'completed') return { background: '#ECFDF5', color: '#059669', border: '1px solid #A7F3D0' };
  if (s === 'overdue' || s === 'cancelled' || s === 'payment pending') return { background: '#FEF2F2', color: '#DC2626', border: '1px solid #FECACA' };
  if (s === 'extended' || s === 'upcoming') return { background: '#EEF2FF', color: '#4338CA', border: '1px solid #C7D2FE' };
  if (s.includes('exchange') || s.includes('return initiated')) return { background: '#FFFBEB', color: '#B45309', border: '1px solid #FDE68A' };
  return { background: '#EFF6FF', color: '#1D4ED8', border: '1px solid #BFDBFE' };
}

export default function RentalsPage() {
  const [activeTab, setActiveTab] = useState<TabType>('All Rentals');
  const [search, setSearch] = useState('');
  const [activeZone, setActiveZone] = useState('All Zones');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showFiltersDrawer, setShowFiltersDrawer] = useState(false);
  const [modelFilter, setModelFilter] = useState('All Models');
  const [paymentFilter, setPaymentFilter] = useState('All');
  const [sortCol, setSortCol] = useState<string>('start_date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [rentals, setRentals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedRental, setSelectedRental] = useState<any | null>(null);
  const [revealAadhaar, setRevealAadhaar] = useState(false);
  const [waSendingId, setWaSendingId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const apiBase = (process.env.NEXT_PUBLIC_API_URL || '/api').replace(/\/$/, '');

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const fetchRentals = async (zoneOverride?: string, sOverride?: string, eOverride?: string, background = false) => {
    const z = zoneOverride ?? activeZone;
    const s = sOverride ?? startDate;
    const e = eOverride ?? endDate;
    const cacheKey = `evegah_rentals_v2_${z}_${s || 'all'}_${e || 'all'}`;

    // Instant stale-while-revalidate hydration from sessionStorage
    if (typeof window !== 'undefined' && !background) {
      try {
        const cached = sessionStorage.getItem(cacheKey);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setRentals(parsed);
            setLoading(false);
            setRefreshing(true);
          } else {
            setLoading(true);
          }
        } else {
          setLoading(true);
        }
      } catch (_) {
        setLoading(true);
      }
    } else if (background) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setErrorMsg(null);
    try {
      const params = new URLSearchParams({ limit: '500' });
      if (z && z !== 'All Zones') params.set('zone', z);
      if (s && e) {
        params.set('startDate', s);
        params.set('endDate', e);
      }
      const res: any = await api.get(`/rides/transactions?${params.toString()}`);
      const list = Array.isArray(res?.data) ? res.data : [];
      setRentals(list);
      if (typeof window !== 'undefined') {
        try {
          sessionStorage.setItem(cacheKey, JSON.stringify(list));
        } catch (_) {}
      }
    } catch (err: any) {
      if (!background) {
        console.warn('Failed to fetch rentals:', err?.message || err);
        setErrorMsg(err?.message || 'Failed to load rental transactions from backend.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const syncFilters = () => {
      const stored = localStorage.getItem('evegah_active_zone') || localStorage.getItem('evegah_selected_zone') || 'All Zones';
      const s = localStorage.getItem('evegah_filter_start_date') || '';
      const e = localStorage.getItem('evegah_filter_end_date') || '';
      setActiveZone(stored);
      setStartDate(s);
      setEndDate(e);
      setPage(1);
      fetchRentals(stored, s, e);
    };
    syncFilters();
    const silentSync = () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      const stored = localStorage.getItem('evegah_active_zone') || localStorage.getItem('evegah_selected_zone') || 'All Zones';
      const s = localStorage.getItem('evegah_filter_start_date') || '';
      const e = localStorage.getItem('evegah_filter_end_date') || '';
      fetchRentals(stored, s, e, true);
    };
    const poll = setInterval(silentSync, 15000);
    window.addEventListener('focus', silentSync);
    document.addEventListener('visibilitychange', silentSync);
    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel('evegah_live_sync');
      bc.onmessage = () => silentSync();
    }
    window.addEventListener('evegah_active_zone_changed', syncFilters);
    window.addEventListener('evegah_zone_changed', syncFilters);
    window.addEventListener('evegah_date_filter_changed', syncFilters);
    return () => {
      clearInterval(poll);
      window.removeEventListener('focus', silentSync);
      document.removeEventListener('visibilitychange', silentSync);
      if (bc) bc.close();
      window.removeEventListener('evegah_active_zone_changed', syncFilters);
      window.removeEventListener('evegah_zone_changed', syncFilters);
      window.removeEventListener('evegah_date_filter_changed', syncFilters);
    };
  }, []);

  const uniqueModels = useMemo(() => {
    return Array.from(new Set(rentals.map(r => r.vehicle_model).filter(Boolean))).sort();
  }, [rentals]);

  const kpiStats = useMemo(() => {
    const ACTIVE_STATUSES = ['active', 'overdue', 'extended', 'retained'];
    const total = rentals.length;
    const active = rentals.filter(r => ACTIVE_STATUSES.includes(String(r.rental_status).toLowerCase())).length;
    const returned = rentals.filter(r => ['returned', 'completed'].includes(String(r.rental_status).toLowerCase())).length;
    const extended = rentals.filter(r => r.is_extension || r.rental_type === 'Extend Ride' || String(r.rental_status).toLowerCase() === 'extended').length;
    const overdue = rentals.filter(r => String(r.rental_status).toLowerCase() === 'overdue').length;
    return { total, active, returned, extended, overdue };
  }, [rentals]);

  const filteredRentals = useMemo(() => {
    const list = rentals.filter((r) => {
      const st = String(r.rental_status || '').toLowerCase();
      const ps = String(r.payment_status || '').toLowerCase();
      if (activeTab === 'Active Rides' && !['active', 'overdue', 'extended', 'retained'].includes(st)) return false;
      if (activeTab === 'Upcoming Rides' && st !== 'upcoming') return false;
      if (activeTab === 'Returned Rides' && st !== 'returned' && st !== 'return initiated') return false;
      if (activeTab === 'Extended Rides' && !(r.is_extension || r.rental_type === 'Extend Ride' || st === 'extended')) return false;
      if (activeTab === 'Exchange Rides' && !st.includes('exchange')) return false;
      if (activeTab === 'Pending Payment' && ps !== 'pending' && ps !== 'partial' && st !== 'payment pending') return false;
      if (activeTab === 'Completed Transactions' && st !== 'completed' && st !== 'returned') return false;
      if (activeTab === 'Cancelled Rentals' && st !== 'cancelled') return false;

      if (modelFilter !== 'All Models' && r.vehicle_model !== modelFilter) return false;
      if (paymentFilter !== 'All' && ps !== paymentFilter.toLowerCase()) return false;

      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${r.ride_id} ${r.rider_id} ${r.rider_name} ${r.mobile} ${r.vehicle_number} ${r.vehicle_model} ${r.zone}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const av = a[sortCol];
      const bv = b[sortCol];
      if (['total_amount', 'amount_paid', 'outstanding_amount', 'late_penalty'].includes(sortCol)) {
        return sortDir === 'asc' ? Number(av || 0) - Number(bv || 0) : Number(bv || 0) - Number(av || 0);
      }
      if (['start_date', 'scheduled_return_date', 'actual_return_date'].includes(sortCol)) {
        const at = av ? new Date(av).getTime() : 0;
        const bt = bv ? new Date(bv).getTime() : 0;
        return sortDir === 'asc' ? at - bt : bt - at;
      }
      return sortDir === 'asc'
        ? String(av || '').localeCompare(String(bv || ''))
        : String(bv || '').localeCompare(String(av || ''));
    });
  }, [rentals, activeTab, modelFilter, paymentFilter, search, sortCol, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredRentals.length / pageSize));
  const pagedRentals = filteredRentals.slice((page - 1) * pageSize, page * pageSize);

  const toggleSort = (col: string) => {
    if (sortCol === col) setSortDir(d => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortCol(col); setSortDir('asc'); }
  };

  const renderSortTh = (label: string, col: string) => (
    <th onClick={() => toggleSort(col)} style={{ cursor: 'pointer', userSelect: 'none' }}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
        {label}
        <span style={{ fontSize: 10, color: sortCol === col ? '#2A195C' : '#94A3B8' }}>
          {sortCol === col ? (sortDir === 'asc' ? '▲' : '▼') : '↕'}
        </span>
      </span>
    </th>
  );

  const handleExportCSV = () => {
    const headers = ['Ride ID', 'Rider ID', 'Rider Name', 'Mobile', 'Vehicle Model', 'Vehicle No', 'Zone', 'Rental Type', 'Start Date', 'Scheduled Return', 'Actual Return', 'Duration', 'Rental Status', 'Payment Status', 'Total Amount', 'Add. Charges', 'Penalty', 'Amount Paid', 'Outstanding'];
    const rows = filteredRentals.map(r => [
      r.ride_id, r.rider_id, r.rider_name, r.mobile, r.vehicle_model, r.vehicle_number, r.zone, r.rental_type,
      fmtDt(r.start_date), fmtDt(r.scheduled_return_date), fmtDt(r.actual_return_date), r.duration_label,
      r.rental_status, r.payment_status, Number(r.total_amount).toFixed(2), Number(r.additional_charges).toFixed(2),
      Number(r.late_penalty).toFixed(2), Number(r.amount_paid).toFixed(2), Number(r.outstanding_amount).toFixed(2),
    ]);
    const csv = [headers, ...rows].map(row => row.map(c => `"${String(c || '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Evegah_Rentals_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSendWhatsApp = async (r: any) => {
    if (!r.mobile || r.mobile === '—') {
      showToast('No mobile number on this rental record.');
      return;
    }
    setWaSendingId(String(r.id));
    try {
      await api.post(`/rides/${encodeURIComponent(r.id)}/send-whatsapp`, {
        mobile: r.mobile,
        name: r.rider_name,
        invoice_no: r.ride_id,
        plan: r.package_name,
        amount: r.total_amount
      });
      showToast(`WhatsApp receipt sent to ${r.rider_name} (${r.mobile})`);
    } catch (err: any) {
      showToast(err?.message || 'WhatsApp API error — verify configuration.');
    } finally {
      setWaSendingId(null);
    }
  };

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: RENTALS_CSS }} />
      <div className="re-shell">
        <Sidebar activePath="/rentals" />
        <div className="re-main">
          <TopBar
            title="Rentals & Ride Transactions"
            subtitle="Complete lifecycle visibility across all active, upcoming, extended, returned & settled rides"
            onDateChange={(s, e) => {
              setStartDate(s);
              setEndDate(e);
              setPage(1);
              fetchRentals(activeZone, s, e);
            }}
          />

          {toastMsg && (
            <div style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 9999, background: '#0F172A', color: '#FFF', padding: '12px 18px', borderRadius: 10, fontSize: 13, fontWeight: 700, boxShadow: '0 8px 24px rgba(0,0,0,0.2)' }}>
              {toastMsg}
            </div>
          )}

          <div className="re-page">
            {/* Title Row matching Renter Directory */}
            <div className="re-title-row">
              <div>
                <h1 className="re-h1">
                  Rentals / Ride Transactions
                  <span className="re-h1-badge">{activeZone}</span>
                </h1>
                <p className="re-sub">Manage all ride lifecycles, receipts, WhatsApp dispatches, extensions, and settlements</p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button
                  type="button"
                  className="re-btn"
                  onClick={() => fetchRentals(activeZone, startDate, endDate, true)}
                  disabled={refreshing}
                >
                  {refreshing ? 'Refreshing...' : '↻ Refresh'}
                </button>
                <span className="re-live-pill">Live Synced ({filteredRentals.length})</span>
              </div>
            </div>

            {/* 5 KPI Metric Cards matching Renter Directory 100% */}
            <div className="re-stats">
              {[
                {
                  lbl: 'TOTAL RENTALS',
                  val: kpiStats.total.toLocaleString(),
                  trend: 'All ride records',
                  bg: '#2A195C',
                  trendColor: '#16A34A',
                  tab: 'All Rentals' as TabType,
                  ic: (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                      <circle cx="9" cy="7" r="4"/>
                      <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
                      <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
                    </svg>
                  )
                },
                {
                  lbl: 'ACTIVE RIDES',
                  val: kpiStats.active.toLocaleString(),
                  trend: 'In progress',
                  bg: '#10B981',
                  trendColor: '#16A34A',
                  tab: 'Active Rides' as TabType,
                  ic: (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
                    </svg>
                  )
                },
                {
                  lbl: 'OVERDUE RIDES',
                  val: kpiStats.overdue.toLocaleString(),
                  trend: 'Action required',
                  bg: '#F59E0B',
                  trendColor: '#F59E0B',
                  tab: 'Active Rides' as TabType,
                  ic: (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
                    </svg>
                  )
                },
                {
                  lbl: 'RETURNED',
                  val: kpiStats.returned.toLocaleString(),
                  trend: 'Completed',
                  bg: '#3B82F6',
                  trendColor: '#16A34A',
                  tab: 'Returned Rides' as TabType,
                  ic: (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                      <polyline points="22 4 12 14.01 9 11.01"/>
                    </svg>
                  )
                },
                {
                  lbl: 'EXTENDED',
                  val: kpiStats.extended.toLocaleString(),
                  trend: 'Extended duration',
                  bg: '#8B5CF6',
                  trendColor: '#8B5CF6',
                  tab: 'Extended Rides' as TabType,
                  ic: (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="4" width="18" height="18" rx="2"/>
                      <line x1="16" y1="2" x2="16" y2="6"/>
                      <line x1="8" y1="2" x2="8" y2="6"/>
                      <line x1="3" y1="10" x2="21" y2="10"/>
                    </svg>
                  )
                }
              ].map(s => (
                <div
                  className={`re-stat-card ${activeTab === s.tab ? 'active' : ''}`}
                  key={s.lbl}
                  onClick={() => { setActiveTab(s.tab); setPage(1); }}
                >
                  <div className="re-stat-ic" style={{ background: s.bg }}>
                    {s.ic}
                  </div>
                  <div className="re-stat-info">
                    <div className="re-stat-lbl">{s.lbl}</div>
                    <div className="re-stat-val">{s.val}</div>
                    <div className="re-stat-trend" style={{ color: s.trendColor }}>
                      <span style={{ fontSize: 8 }}>▲</span> {s.trend}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {errorMsg && (
              <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 12, padding: '14px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#DC2626', fontSize: 13, fontWeight: 700 }}>
                <span>{errorMsg}</span>
                <button type="button" onClick={() => fetchRentals()} className="re-btn" style={{ background: '#DC2626', color: '#FFF', borderColor: 'transparent' }}>Retry</button>
              </div>
            )}

            {/* Main Card matching Renter Directory 100% */}
            <div className="re-card">
              {/* Filters Bar */}
              <div className="re-filters-bar">
                <div className="re-filters-left">
                  <div className="re-search-wrapper">
                    <input
                      type="text"
                      placeholder="Search Ride ID, Rider ID, mobile, vehicle..."
                      className="re-input-search"
                      value={search}
                      onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                    />
                    <span className="re-search-ic">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                        <circle cx="11" cy="11" r="8"/>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"/>
                      </svg>
                    </span>
                  </div>

                  <button type="button" className="re-btn" onClick={() => setShowFiltersDrawer(!showFiltersDrawer)}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>
                    </svg>
                    Filters {showFiltersDrawer ? '▲' : '▼'}
                  </button>

                  <select
                    className="re-select"
                    value={activeTab}
                    onChange={(e) => { setActiveTab(e.target.value as TabType); setPage(1); }}
                  >
                    {TABS.map(tab => (
                      <option key={tab} value={tab}>{tab}</option>
                    ))}
                  </select>

                  <select
                    className="re-select"
                    value={paymentFilter}
                    onChange={(e) => { setPaymentFilter(e.target.value); setPage(1); }}
                  >
                    <option value="All">All Payments</option>
                    <option value="Paid">Paid</option>
                    <option value="Pending">Pending</option>
                    <option value="Partial">Partial</option>
                  </select>
                </div>

                <div style={{ display: 'flex', gap: 10, flexShrink: 0 }}>
                  <button type="button" className="re-btn" onClick={handleExportCSV}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                      <polyline points="7 10 12 15 17 10"/>
                      <line x1="12" y1="15" x2="12" y2="3"/>
                    </svg>
                    Export
                  </button>
                  <Link href="/new-rider" className="re-btn re-btn-primary">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                      <line x1="12" y1="5" x2="12" y2="19"/>
                      <line x1="5" y1="12" x2="19" y2="12"/>
                    </svg>
                    New Ride
                  </Link>
                </div>
              </div>

              {/* Filter Drawer (no duplicate Lifecycle/Payment selects) */}
              {showFiltersDrawer && (
                <div className="re-filter-drawer">
                  <div className="re-filter-group">
                    <span className="re-filter-lbl">Vehicle Model</span>
                    <select className="re-select" value={modelFilter} onChange={(e) => { setModelFilter(e.target.value); setPage(1); }}>
                      <option value="All Models">All Models</option>
                      {uniqueModels.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </div>
                  <button
                    type="button"
                    className="re-btn"
                    onClick={() => {
                      setSearch('');
                      setActiveTab('All Rentals');
                      setModelFilter('All Models');
                      setPaymentFilter('All');
                      setPage(1);
                    }}
                  >
                    Reset Filters
                  </button>
                </div>
              )}

              {/* Table */}
              <div className="re-table-wrap">
                <table className="re-table">
                  <thead>
                    <tr>
                      {renderSortTh('Ride ID', 'ride_id')}
                      {renderSortTh('Rider ID', 'rider_id')}
                      {renderSortTh('Rider Name', 'rider_name')}
                      <th>Mobile</th>
                      {renderSortTh('Vehicle Model', 'vehicle_model')}
                      {renderSortTh('Vehicle No', 'vehicle_number')}
                      {renderSortTh('Battery', 'battery_id')}
                      {renderSortTh('Zone', 'zone')}
                      <th>Type</th>
                      {renderSortTh('Booking Date & Time', 'booking_date')}
                      {renderSortTh('Start Date & Time', 'start_date')}
                      {renderSortTh('Scheduled Return', 'scheduled_return_date')}
                      <th>Actual Return</th>
                      <th>Duration</th>
                      {renderSortTh('Rental Status', 'rental_status')}
                      {renderSortTh('Payment Status', 'payment_status')}
                      {renderSortTh('Total Rent', 'total_amount')}
                      <th>Add. Charges</th>
                      <th>Penalty</th>
                      <th>Paid</th>
                      <th>Outstanding</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan={21} style={{ textAlign: 'center', padding: 48, color: '#64748B', fontWeight: 600 }}>Loading rental transactions...</td></tr>
                    ) : pagedRentals.length === 0 ? (
                      <tr><td colSpan={21} style={{ textAlign: 'center', padding: 48, color: '#94A3B8', fontWeight: 600 }}>No rental transactions found matching your filters.</td></tr>
                    ) : (
                      pagedRentals.map((r) => {
                        const st = String(r.rental_status || 'Active');
                        const stLow = st.toLowerCase();
                        return (
                          <tr
                            key={r.id}
                            onClick={() => { setSelectedRental(r); setRevealAadhaar(false); }}
                            style={{ cursor: 'pointer' }}
                          >
                            <td style={{ fontFamily: 'monospace', fontWeight: 800, color: '#2A195C' }}>{r.ride_id}</td>
                            <td style={{ fontFamily: 'monospace', color: '#475569' }}>{r.rider_id}</td>
                            <td style={{ fontWeight: 700, color: '#0F172A' }}>{r.rider_name}</td>
                            <td>{r.mobile}</td>
                            <td style={{ fontWeight: 600, color: '#1E293B' }}>{r.vehicle_model}</td>
                            <td><span className="re-badge-capsule">{r.vehicle_number}</span></td>
                            <td><span className="re-badge-capsule" style={{ background: '#ECFDF5', color: '#059669', borderColor: '#A7F3D0' }}>{r.battery_id || '—'}</span></td>
                            <td>{r.zone}</td>
                            <td>{r.rental_type}</td>
                            <td>{fmtDt(r.booking_date || r.created_at || r.start_date)}</td>
                            <td>{fmtDt(r.start_date)}</td>
                            <td>{fmtDt(r.scheduled_return_date)}</td>
                            <td>{fmtDt(r.actual_return_date)}</td>
                            <td>
                              <div style={{ fontWeight: 700, color: '#0F172A' }}>{r.duration_label}</div>
                              {r.package_name && <div style={{ fontSize: 11, color: '#64748B', fontWeight: 600 }}>{r.package_name}</div>}
                            </td>
                            <td>
                              <span style={{ ...getStatusBadgeStyle(st), padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 700 }}>{st}</span>
                            </td>
                            <td>
                              <span style={{
                                padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 700,
                                background: r.payment_status === 'Paid' ? '#ECFDF5' : '#FFFBEB',
                                color: r.payment_status === 'Paid' ? '#059669' : '#B45309',
                                border: r.payment_status === 'Paid' ? '1px solid #A7F3D0' : '1px solid #FDE68A'
                              }}>
                                {r.payment_status}
                              </span>
                            </td>
                            <td style={{ fontWeight: 700 }}>₹{Number(r.total_amount).toFixed(2)}</td>
                            <td>₹{Number(r.additional_charges).toFixed(2)}</td>
                            <td style={{ color: r.late_penalty > 0 ? '#DC2626' : '#64748B' }}>₹{Number(r.late_penalty).toFixed(2)}</td>
                            <td style={{ color: '#059669', fontWeight: 700 }}>₹{Number(r.amount_paid).toFixed(2)}</td>
                            <td style={{ color: r.outstanding_amount > 0 ? '#DC2626' : '#64748B', fontWeight: 700 }}>₹{Number(r.outstanding_amount).toFixed(2)}</td>
                            <td onClick={(e) => e.stopPropagation()}>
                              <div style={{ display: 'flex', gap: 6 }}>
                                <button
                                  type="button"
                                  onClick={() => { setSelectedRental(r); setRevealAadhaar(false); }}
                                  style={{ padding: '4px 9px', borderRadius: 6, border: '1px solid #CBD5E1', background: '#FFF', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                                >
                                  View
                                </button>
                                <a
                                  href={`${apiBase}/receipts/${encodeURIComponent(r.id)}?type=booking`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  style={{ padding: '4px 9px', borderRadius: 6, background: '#ECFDF5', color: '#059669', border: '1px solid #A7F3D0', fontSize: 11, fontWeight: 700, textDecoration: 'none' }}
                                >
                                  Receipt
                                </a>
                                <button
                                  type="button"
                                  disabled={waSendingId === String(r.id)}
                                  onClick={() => handleSendWhatsApp(r)}
                                  style={{ padding: '4px 9px', borderRadius: 6, border: 'none', background: '#25D366', color: '#FFF', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                                >
                                  {waSendingId === String(r.id) ? '...' : 'WhatsApp'}
                                </button>
                                {(stLow === 'active' || stLow === 'overdue' || stLow === 'extended') && (
                                  <>
                                    <Link href="/extend-ride" style={{ padding: '4px 9px', borderRadius: 6, background: '#EEF2FF', color: '#4338CA', fontSize: 11, fontWeight: 700, textDecoration: 'none' }}>Extend</Link>
                                    <Link href="/return-ride" style={{ padding: '4px 9px', borderRadius: 6, background: '#FFFBEB', color: '#B45309', fontSize: 11, fontWeight: 700, textDecoration: 'none' }}>Return</Link>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination Footer matching Renter Directory */}
              <div className="re-card-ft">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <span className="re-card-ft-lbl">
                    Showing <strong>{filteredRentals.length === 0 ? 0 : (page - 1) * pageSize + 1}–{Math.min(page * pageSize, filteredRentals.length)}</strong> of <strong>{filteredRentals.length}</strong> rentals
                    {refreshing && <span style={{ marginLeft: 8, color: '#4F46E5', fontWeight: 700 }}>• Syncing...</span>}
                  </span>
                  <select
                    value={pageSize}
                    onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
                    style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #CBD5E1', fontSize: 12, fontWeight: 600, color: '#334155' }}
                  >
                    <option value={10}>10 / page</option>
                    <option value={25}>25 / page</option>
                    <option value={50}>50 / page</option>
                  </select>
                </div>
                <div className="re-pg">
                  <button type="button" className="re-pgb" disabled={page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}>Prev</button>
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    const startP = Math.max(1, Math.min(page - 2, totalPages - 4));
                    const pNum = startP + i;
                    if (pNum > totalPages) return null;
                    return (
                      <button
                        key={pNum}
                        type="button"
                        className={`re-pgb${page === pNum ? ' cur' : ''}`}
                        onClick={() => setPage(pNum)}
                      >
                        {pNum}
                      </button>
                    );
                  })}
                  <button type="button" className="re-pgb" disabled={page >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>Next</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Rental Details Drawer */}
      {selectedRental && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', zIndex: 9999, display: 'flex', justifyContent: 'flex-end' }}
          onClick={() => setSelectedRental(null)}
        >
          <div
            style={{ width: '100%', maxWidth: 540, background: '#FFF', height: '100%', overflowY: 'auto', padding: '24px 26px', boxShadow: '-8px 0 30px rgba(0,0,0,0.15)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #E2E8F0', paddingBottom: 14, marginBottom: 18 }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Rental Transaction</div>
                <h2 style={{ margin: '2px 0 0', fontSize: 18, fontWeight: 800, color: '#2A195C', fontFamily: 'monospace' }}>{selectedRental.ride_id}</h2>
              </div>
              <button type="button" onClick={() => setSelectedRental(null)} style={{ width: 32, height: 32, borderRadius: '50%', border: '1px solid #E2E8F0', background: '#F8FAFC', fontWeight: 800, cursor: 'pointer' }}>✕</button>
            </div>

            <div style={{ marginBottom: 18, padding: 14, background: '#F8FAFC', borderRadius: 12, border: '1px solid #E2E8F0' }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: '#2A195C', marginBottom: 8, textTransform: 'uppercase' }}>Rider Information</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12.5 }}>
                <div><span style={{ color: '#64748B' }}>Name:</span> <b>{selectedRental.rider_name}</b></div>
                <div><span style={{ color: '#64748B' }}>Rider ID:</span> <b style={{ fontFamily: 'monospace' }}>{selectedRental.rider_id}</b></div>
                <div><span style={{ color: '#64748B' }}>Mobile:</span> <b>{selectedRental.mobile}</b></div>
                <div><span style={{ color: '#64748B' }}>KYC:</span> <b>{selectedRental.kyc_status}</b></div>
                <div style={{ gridColumn: 'span 2' }}>
                  <span style={{ color: '#64748B' }}>Aadhaar:</span>{' '}
                  <b>{revealAadhaar ? (selectedRental.aadhaar_number || '—') : maskAadhaar(selectedRental.aadhaar_number)}</b>
                  {selectedRental.aadhaar_number && (
                    <button type="button" onClick={() => setRevealAadhaar(v => !v)} style={{ marginLeft: 8, fontSize: 11, fontWeight: 700, color: '#2563EB', background: 'none', border: 'none', cursor: 'pointer' }}>
                      {revealAadhaar ? 'Mask' : 'Show Full'}
                    </button>
                  )}
                </div>
                <div style={{ gridColumn: 'span 2' }}><span style={{ color: '#64748B' }}>Address:</span> {selectedRental.address || '—'}</div>
              </div>
            </div>

            <div style={{ marginBottom: 18, padding: 14, background: '#F8FAFC', borderRadius: 12, border: '1px solid #E2E8F0' }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: '#2A195C', marginBottom: 8, textTransform: 'uppercase' }}>Ride Information</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12.5 }}>
                <div><span style={{ color: '#64748B' }}>Vehicle Model:</span> <b>{selectedRental.vehicle_model}</b></div>
                <div><span style={{ color: '#64748B' }}>Vehicle No:</span> <b>{selectedRental.vehicle_number}</b></div>
                <div><span style={{ color: '#64748B' }}>Zone:</span> <b>{selectedRental.zone}</b></div>
                <div><span style={{ color: '#64748B' }}>Package:</span> <b>{selectedRental.package_name}</b></div>
                <div><span style={{ color: '#64748B' }}>Start:</span> {fmtDt(selectedRental.start_date)}</div>
                <div><span style={{ color: '#64748B' }}>Scheduled Return:</span> {fmtDt(selectedRental.scheduled_return_date)}</div>
                <div><span style={{ color: '#64748B' }}>Actual Return:</span> {fmtDt(selectedRental.actual_return_date)}</div>
                <div><span style={{ color: '#64748B' }}>Duration:</span> <b>{selectedRental.duration_label}</b></div>
              </div>
            </div>

            <div style={{ marginBottom: 18, padding: 14, background: '#F8FAFC', borderRadius: 12, border: '1px solid #E2E8F0' }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: '#2A195C', marginBottom: 8, textTransform: 'uppercase' }}>Financial Information</div>
              {[
                ['Base Rental Price', `₹${Number(selectedRental.base_rent).toFixed(2)}`],
                ['Additional / Extension Charges', `₹${Number(selectedRental.additional_charges + selectedRental.extension_charges).toFixed(2)}`],
                ['Late Return Penalty', `₹${Number(selectedRental.late_penalty).toFixed(2)}`],
                ['Discount / Coupon', `-₹${Number(selectedRental.discount).toFixed(2)}`],
                ['Tax (Inclusive of GST)', '₹0.00'],
                ['Security Deposit', `₹${Number(selectedRental.deposit).toFixed(2)}`],
                ['Total Amount', `₹${Number(selectedRental.total_amount).toFixed(2)}`],
                ['Paid Amount', `₹${Number(selectedRental.amount_paid).toFixed(2)}`],
                ['Outstanding Amount', `₹${Number(selectedRental.outstanding_amount).toFixed(2)}`],
              ].map(([k, v]) => (
                <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px dashed #E2E8F0', fontSize: 12.5 }}>
                  <span style={{ color: '#475569' }}>{k}</span>
                  <span style={{ fontWeight: 700, color: '#0F172A' }}>{v}</span>
                </div>
              ))}
            </div>

            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: '#2A195C', marginBottom: 10, textTransform: 'uppercase' }}>Transaction History</div>
              {(selectedRental.history || []).map((h: any, idx: number) => (
                <div key={idx} style={{ display: 'flex', gap: 10, padding: '8px 0', borderBottom: '1px solid #F1F5F9', fontSize: 12.5 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#2A195C', marginTop: 5, flexShrink: 0 }} />
                  <div>
                    <div style={{ fontWeight: 700, color: '#0F172A' }}>{h.event}</div>
                    <div style={{ fontSize: 11.5, color: '#64748B' }}>{h.detail} • {fmtDt(h.time)}</div>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <a href={`${apiBase}/receipts/${encodeURIComponent(selectedRental.id)}?type=booking`} target="_blank" rel="noopener noreferrer" className="re-btn re-btn-primary">
                📄 Booking Receipt
              </a>
              <button type="button" onClick={() => handleSendWhatsApp(selectedRental)} className="re-btn" style={{ background: '#25D366', color: '#FFF', borderColor: 'transparent' }}>
                💬 Send WhatsApp
              </button>
              <Link href={`/renters/profile?id=${encodeURIComponent(selectedRental.id)}&mobile=${encodeURIComponent(selectedRental.mobile)}&tab=Documents`} className="re-btn">
                📁 View Documents
              </Link>
              <Link href="/return-ride" className="re-btn" style={{ background: '#FFFBEB', color: '#B45309', borderColor: '#FDE68A' }}>
                Return / Extend
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
