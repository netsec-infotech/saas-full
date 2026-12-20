'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { api } from '@/lib/api';
import { formatDateTimeDDMMYYYY } from '@/utils/dateFormat';
import DashboardKpiCard from './DashboardKpiCard';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Tooltip, Legend, Filler);

interface Props {
  zone?: string;
  startDate?: string;
  endDate?: string;
}

export default function SuperAdminAnalyticsPanel({ zone, startDate, endDate }: Props) {
  const [loading, setLoading] = useState(true);
  const [riderData, setRiderData] = useState<any[]>([]);
  const [rentalData, setRentalData] = useState<any[]>([]);
  const [vehData, setVehData] = useState<any>(null);
  const [zonePerf, setZonePerf] = useState<any[]>([]);
  const [frPerf, setFrPerf] = useState<any[]>([]);
  const [payData, setPayData] = useState<any>(null);
  const [batData, setBatData] = useState<any>(null);
  const [co2Data, setCo2Data] = useState<any>(null);
  const [recentRiders, setRecentRiders] = useState<any[]>([]);
  const [recentRentals, setRecentRentals] = useState<any[]>([]);
  const [recentTx, setRecentTx] = useState<any[]>([]);
  const [recentFr, setRecentFr] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [activeTable, setActiveTable] = useState<'riders' | 'rentals' | 'tx' | 'franchises' | 'alerts'>('riders');

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (zone && zone !== 'All Zones') qs.set('zone', zone);
      if (startDate) qs.set('startDate', startDate);
      if (endDate) qs.set('endDate', endDate);
      const q = qs.toString() ? `?${qs.toString()}` : '';

      const [
        r1, r2, r3, r4, r5, r6, r7, r8, t1, t2, t3, t4, t5,
      ] = await Promise.all([
        api.get(`/stats/super-admin/rider-analytics${q}`).catch(() => ({ data: [] })),
        api.get(`/stats/super-admin/rental-analytics${q}`).catch(() => ({ data: [] })),
        api.get(`/stats/super-admin/vehicle-analytics${q}`).catch(() => ({ data: null })),
        api.get(`/stats/super-admin/zone-performance${q}`).catch(() => ({ data: [] })),
        api.get(`/stats/super-admin/franchise-performance${q}`).catch(() => ({ data: [] })),
        api.get(`/stats/super-admin/payment-analytics${q}`).catch(() => ({ data: null })),
        api.get(`/stats/super-admin/battery-analytics${q}`).catch(() => ({ data: null })),
        api.get(`/stats/super-admin/co2-analytics${q}`).catch(() => ({ data: null })),
        api.get('/stats/super-admin/recent-riders').catch(() => ({ data: [] })),
        api.get('/stats/super-admin/recent-rentals').catch(() => ({ data: [] })),
        api.get('/stats/super-admin/recent-transactions').catch(() => ({ data: [] })),
        api.get('/stats/super-admin/recent-franchises').catch(() => ({ data: [] })),
        api.get('/stats/super-admin/operational-alerts').catch(() => ({ data: [] })),
      ]);

      setRiderData(r1.data || []);
      setRentalData(r2.data || []);
      setVehData(r3.data || null);
      setZonePerf(r4.data || []);
      setFrPerf(r5.data || []);
      setPayData(r6.data || null);
      setBatData(r7.data || null);
      setCo2Data(r8.data || null);
      setRecentRiders(t1.data || []);
      setRecentRentals(t2.data || []);
      setRecentTx(t3.data || []);
      setRecentFr(t4.data || []);
      setAlerts(t5.data || []);
    } finally {
      setLoading(false);
    }
  }, [zone, startDate, endDate]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const cardStyle: React.CSSProperties = {
    background: '#FFFFFF',
    border: '1.5px solid #E2E8F0',
    borderRadius: 14,
    padding: 18,
    boxShadow: '0 1px 3px rgba(15,23,42,0.03)',
  };
  const titleStyle: React.CSSProperties = {
    margin: '0 0 12px',
    fontSize: 14.5,
    fontWeight: 800,
    color: '#0F172A',
    fontFamily: "'Outfit', 'Plus Jakarta Sans', sans-serif",
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, marginTop: 18 }}>
      {/* Shared Zone Admin / Employee-style Clickable Operational KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))', gap: 14 }}>
        <DashboardKpiCard label="Verified Collection" value={`₹${Number(payData?.total_verified || 0).toLocaleString('en-IN')}`} subtitle="Cash + PayU + QR" icon="₹" iconBg="#ECFDF5" iconColor="#059669" href="/payment/history" loading={loading} />
        <DashboardKpiCard label="Available EVs" value={vehData?.available ?? 0} subtitle={`of ${vehData?.total ?? 0} fleet`} icon="🛵" iconBg="#EEF2FF" iconColor="#2A195C" href="/vehicles/all" loading={loading} />
        <DashboardKpiCard label="Vehicles On Rent" value={vehData?.on_rent ?? 0} subtitle="Live rides" icon="⚡" iconBg="#EFF6FF" iconColor="#2563EB" href="/rentals" loading={loading} />
        <DashboardKpiCard label="Maintenance EVs" value={vehData?.maintenance ?? 0} subtitle="Service required" icon="🛠" iconBg="#FFFBEB" iconColor="#D97706" href="/maintenance/all" loading={loading} />
        <DashboardKpiCard label="Total Battery Swaps" value={batData?.total ?? 0} subtitle="All hubs" icon="↻" iconBg="#F5F3FF" iconColor="#5B21B6" href="/battery/swap-history" loading={loading} />
        <DashboardKpiCard label="CO2 Savings" value={`${Number(co2Data?.total_kg || 0).toLocaleString('en-IN')} kg`} subtitle="0.12 kg/km" icon="🌿" iconBg="#ECFDF5" iconColor="#047857" href="/co2-saving" loading={loading} />
      </div>

      {/* 8 Live Backend Analytics Charts */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
        <div style={cardStyle}>
          <h3 style={titleStyle}>1. Rider Registration Overview</h3>
          <div style={{ height: 220 }}>
            <Line
              data={{
                labels: riderData.map(r => r.day),
                datasets: [
                  { label: 'New Riders', data: riderData.map(r => r.new_riders), borderColor: '#2A195C', backgroundColor: 'rgba(42,25,92,0.1)', fill: true, tension: 0.35 },
                  { label: 'Retained Riders', data: riderData.map(r => r.retained_riders), borderColor: '#10B981', backgroundColor: 'rgba(16,185,129,0.08)', fill: true, tension: 0.35 },
                ],
              }}
              options={{ responsive: true, maintainAspectRatio: false }}
            />
          </div>
        </div>

        <div style={cardStyle}>
          <h3 style={titleStyle}>2. Rental Operations</h3>
          <div style={{ height: 220 }}>
            <Line
              data={{
                labels: rentalData.map(r => r.day),
                datasets: [
                  { label: 'New Rides', data: rentalData.map(r => r.new_rides), borderColor: '#2A195C', tension: 0.35 },
                  { label: 'Retain Rides', data: rentalData.map(r => r.retain_rides), borderColor: '#2563EB', tension: 0.35 },
                  { label: 'Extended', data: rentalData.map(r => r.extended_rides), borderColor: '#F59E0B', tension: 0.35 },
                  { label: 'Returned', data: rentalData.map(r => r.returned_rides), borderColor: '#10B981', tension: 0.35 },
                ],
              }}
              options={{ responsive: true, maintainAspectRatio: false }}
            />
          </div>
        </div>

        <div style={cardStyle}>
          <h3 style={titleStyle}>3. Vehicle Utilization Analytics</h3>
          <div style={{ height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Doughnut
              data={{
                labels: ['Available', 'On Rent', 'Reserved', 'Maintenance', 'Inactive'],
                datasets: [{
                  data: [vehData?.available || 0, vehData?.on_rent || 0, vehData?.reserved || 0, vehData?.maintenance || 0, vehData?.inactive || 0],
                  backgroundColor: ['#10B981', '#2A195C', '#3B82F6', '#F59E0B', '#94A3B8'],
                  borderWidth: 2,
                  borderColor: '#FFF',
                }],
              }}
              options={{ responsive: true, maintainAspectRatio: false, cutout: '66%', plugins: { legend: { position: 'bottom' } } }}
            />
          </div>
        </div>

        <div style={cardStyle}>
          <h3 style={titleStyle}>4. Zone-wise Performance (Verified ₹)</h3>
          <div style={{ height: 220 }}>
            <Bar
              data={{
                labels: zonePerf.map(z => z.zone_name),
                datasets: [{ label: 'Collection (₹)', data: zonePerf.map(z => Number(z.verified_collection || 0)), backgroundColor: '#2A195C', borderRadius: 6 }],
              }}
              options={{ indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }}
            />
          </div>
        </div>

        <div style={cardStyle}>
          <h3 style={titleStyle}>5. Franchise Performance Overview</h3>
          <div style={{ height: 220 }}>
            <Bar
              data={{
                labels: frPerf.map(f => f.name),
                datasets: [
                  { label: 'Active Vehicles', data: frPerf.map(f => f.active_vehicles), backgroundColor: '#2A195C', borderRadius: 6 },
                  { label: 'Active Rentals', data: frPerf.map(f => f.active_rentals), backgroundColor: '#10B981', borderRadius: 6 },
                ],
              }}
              options={{ responsive: true, maintainAspectRatio: false }}
            />
          </div>
        </div>

        <div style={cardStyle}>
          <h3 style={titleStyle}>6. Payment Collection Overview (Verified)</h3>
          <div style={{ height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Doughnut
              data={{
                labels: ['PayU', 'Company QR', 'Cash'],
                datasets: [{
                  data: [payData?.payu?.amount || 0, payData?.company_qr?.amount || 0, payData?.cash?.amount || 0],
                  backgroundColor: ['#2A195C', '#3B82F6', '#10B981'],
                  borderWidth: 2,
                  borderColor: '#FFF',
                }],
              }}
              options={{ responsive: true, maintainAspectRatio: false, cutout: '66%', plugins: { legend: { position: 'bottom' } } }}
            />
          </div>
        </div>

        <div style={cardStyle}>
          <h3 style={titleStyle}>7. Battery Swap Activity</h3>
          <div style={{ height: 220 }}>
            <Bar
              data={{
                labels: (batData?.trend || []).map((b: any) => b.day),
                datasets: [{ label: 'Swaps', data: (batData?.trend || []).map((b: any) => b.swaps), backgroundColor: '#5B21B6', borderRadius: 6 }],
              }}
              options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }}
            />
          </div>
        </div>

        <div style={cardStyle}>
          <h3 style={titleStyle}>8. Environmental Impact (CO₂ Saved kg)</h3>
          <div style={{ height: 220 }}>
            <Bar
              data={{
                labels: (co2Data?.by_zone || []).map((z: any) => z.zone),
                datasets: [{ label: 'CO₂ (kg)', data: (co2Data?.by_zone || []).map((z: any) => Number(z.co2_kg || 0)), backgroundColor: '#059669', borderRadius: 6 }],
              }}
              options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }}
            />
          </div>
        </div>
      </div>

      {/* 5 Live Operational Tables (Tabbed to avoid crowding) */}
      <div style={{ ...cardStyle, padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '12px 16px', borderBottom: '1.5px solid #F1F5F9', display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          {([
            ['riders', `Recent Riders (${recentRiders.length})`],
            ['rentals', `Recent Rentals (${recentRentals.length})`],
            ['tx', `Verified Transactions (${recentTx.length})`],
            ['franchises', `Franchise Overview (${recentFr.length})`],
            ['alerts', `Operational Alerts (${alerts.reduce((s, a) => s + Number(a.count || 0), 0)})`],
          ] as const).map(([key, lbl]) => (
            <button
              key={key}
              onClick={() => setActiveTable(key)}
              style={{
                padding: '7px 12px', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer',
                background: activeTable === key ? '#2A195C' : '#F8FAFC',
                color: activeTable === key ? '#FFFFFF' : '#475569',
                border: activeTable === key ? '1px solid #2A195C' : '1px solid #E2E8F0',
              }}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
            {activeTable === 'riders' && (
              <>
                <thead><tr style={{ background: '#F8FAFC', color: '#64748B', fontSize: 11, textAlign: 'left' }}><th style={{ padding: 11 }}>Rider ID</th><th style={{ padding: 11 }}>Name</th><th style={{ padding: 11 }}>Mobile</th><th style={{ padding: 11 }}>Zone</th><th style={{ padding: 11 }}>Status</th><th style={{ padding: 11 }}>Registered</th></tr></thead>
                <tbody>{recentRiders.map(r => (
                  <tr key={r.id} style={{ borderTop: '1px solid #F1F5F9' }}>
                    <td style={{ padding: 11, fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, color: '#2A195C' }}>{r.rider_id || '—'}</td>
                    <td style={{ padding: 11, fontWeight: 600 }}>{r.rider_name}</td>
                    <td style={{ padding: 11, fontFamily: "'JetBrains Mono', monospace" }}>XXXXXX{r.mobile_last4 || '0000'}</td>
                    <td style={{ padding: 11 }}>{r.zone || '—'}</td>
                    <td style={{ padding: 11 }}>{r.status}</td>
                    <td style={{ padding: 11, fontFamily: "'JetBrains Mono', monospace" }}>{formatDateTimeDDMMYYYY(r.created_at)}</td>
                  </tr>
                ))}</tbody>
              </>
            )}
            {activeTable === 'rentals' && (
              <>
                <thead><tr style={{ background: '#F8FAFC', color: '#64748B', fontSize: 11, textAlign: 'left' }}><th style={{ padding: 11 }}>Ride ID</th><th style={{ padding: 11 }}>Rider</th><th style={{ padding: 11 }}>Vehicle</th><th style={{ padding: 11 }}>Package</th><th style={{ padding: 11 }}>Zone</th><th style={{ padding: 11 }}>Status</th></tr></thead>
                <tbody>{recentRentals.map(r => (
                  <tr key={r.id} style={{ borderTop: '1px solid #F1F5F9' }}>
                    <td style={{ padding: 11, fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, color: '#2A195C' }}>{r.ride_id || '—'}</td>
                    <td style={{ padding: 11, fontWeight: 600 }}>{r.rider_name}</td>
                    <td style={{ padding: 11, fontFamily: "'JetBrains Mono', monospace" }}>{r.vehicle_id || '—'}</td>
                    <td style={{ padding: 11 }}>{r.package_name || '—'}</td>
                    <td style={{ padding: 11 }}>{r.zone || '—'}</td>
                    <td style={{ padding: 11 }}>{r.status}</td>
                  </tr>
                ))}</tbody>
              </>
            )}
            {activeTable === 'tx' && (
              <>
                <thead><tr style={{ background: '#F8FAFC', color: '#64748B', fontSize: 11, textAlign: 'left' }}><th style={{ padding: 11 }}>Txn ID</th><th style={{ padding: 11 }}>Rider</th><th style={{ padding: 11 }}>Method</th><th style={{ padding: 11 }}>Amount</th><th style={{ padding: 11 }}>Status</th><th style={{ padding: 11 }}>Date</th></tr></thead>
                <tbody>{recentTx.map(t => (
                  <tr key={t.tx_id} style={{ borderTop: '1px solid #F1F5F9' }}>
                    <td style={{ padding: 11, fontFamily: "'JetBrains Mono', monospace", fontWeight: 700 }}>{t.tx_id}</td>
                    <td style={{ padding: 11 }}>{t.rider_name || '—'}</td>
                    <td style={{ padding: 11 }}>{t.method}</td>
                    <td style={{ padding: 11, fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, color: '#059669' }}>₹{Number(t.amount || 0).toFixed(2)}</td>
                    <td style={{ padding: 11 }}>{t.status}</td>
                    <td style={{ padding: 11, fontFamily: "'JetBrains Mono', monospace" }}>{formatDateTimeDDMMYYYY(t.created_at)}</td>
                  </tr>
                ))}</tbody>
              </>
            )}
            {activeTable === 'franchises' && (
              <>
                <thead><tr style={{ background: '#F8FAFC', color: '#64748B', fontSize: 11, textAlign: 'left' }}><th style={{ padding: 11 }}>Code</th><th style={{ padding: 11 }}>Franchise</th><th style={{ padding: 11 }}>Owner</th><th style={{ padding: 11 }}>Zone</th><th style={{ padding: 11 }}>Status</th><th style={{ padding: 11, textAlign: 'right' }}>Open</th></tr></thead>
                <tbody>{recentFr.map(f => (
                  <tr key={f.id} style={{ borderTop: '1px solid #F1F5F9' }}>
                    <td style={{ padding: 11, fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, color: '#2A195C' }}>{f.code}</td>
                    <td style={{ padding: 11, fontWeight: 600 }}>{f.name}</td>
                    <td style={{ padding: 11 }}>{f.owner_name}</td>
                    <td style={{ padding: 11 }}>{f.zone || '—'}</td>
                    <td style={{ padding: 11 }}>{f.status}</td>
                    <td style={{ padding: 11, textAlign: 'right' }}><Link href={`/franchise/${f.id}`} style={{ color: '#2A195C', fontWeight: 700, textDecoration: 'none' }}>View →</Link></td>
                  </tr>
                ))}</tbody>
              </>
            )}
            {activeTable === 'alerts' && (
              <>
                <thead><tr style={{ background: '#F8FAFC', color: '#64748B', fontSize: 11, textAlign: 'left' }}><th style={{ padding: 11 }}>Operational Condition</th><th style={{ padding: 11 }}>Severity</th><th style={{ padding: 11 }}>Count</th><th style={{ padding: 11, textAlign: 'right' }}>Action</th></tr></thead>
                <tbody>{alerts.map(a => (
                  <tr key={a.id} style={{ borderTop: '1px solid #F1F5F9' }}>
                    <td style={{ padding: 11, fontWeight: 700 }}>{a.title}</td>
                    <td style={{ padding: 11, textTransform: 'uppercase', fontSize: 11, fontWeight: 700, color: a.severity === 'high' ? '#B91C1C' : '#B45309' }}>{a.severity}</td>
                    <td style={{ padding: 11, fontFamily: "'JetBrains Mono', monospace", fontWeight: 800 }}>{a.count}</td>
                    <td style={{ padding: 11, textAlign: 'right' }}><Link href={a.href} style={{ color: '#2A195C', fontWeight: 700, textDecoration: 'none' }}>Inspect →</Link></td>
                  </tr>
                ))}</tbody>
              </>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}
