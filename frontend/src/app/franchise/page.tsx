'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import Sidebar from '@/components/Sidebar';
import TopBar from '@/components/TopBar';
import { api } from '@/lib/api';
import { FRANCHISE_UI_CSS } from '@/components/franchise/franchiseTheme';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

export default function FranchiseDashboardPage() {
  const [kpis, setKpis] = useState<any>(null);
  const [charts, setCharts] = useState<any>(null);
  const [franchises, setFranchises] = useState<any[]>([]);
  const [zones, setZones] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [statusFilter, setStatusFilter] = useState('All');
  const [zoneFilter, setZoneFilter] = useState('All');
  const [planFilter, setPlanFilter] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== 'All') qs.set('status', statusFilter);
      if (zoneFilter !== 'All') qs.set('zone', zoneFilter);
      if (planFilter !== 'All') qs.set('plan', planFilter);
      if (startDate) qs.set('startDate', startDate);
      if (endDate) qs.set('endDate', endDate);

      const [statsRes, listRes, zonesRes, plansRes] = await Promise.all([
        api.get(`/franchises/stats?${qs.toString()}`),
        api.get(`/franchises?${qs.toString()}&limit=10`),
        api.get('/zones').catch(() => ({ data: [] })),
        api.get('/franchises/plans').catch(() => ({ data: [] })),
      ]);

      setKpis(statsRes.data?.kpis || null);
      setCharts(statsRes.data?.charts || null);
      setFranchises(listRes.data || []);
      setZones(zonesRes.data || []);
      setPlans(plansRes.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load franchise dashboard.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, zoneFilter, planFilter, startDate, endDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const kpiCards = kpis ? [
    { label: 'Total Franchises', value: kpis.totalFranchises, sub: 'All hubs', icon: '🏢', cls: 'ic-purple' },
    { label: 'Active Franchises', value: kpis.activeFranchises, sub: 'Operational', icon: '✓', cls: 'ic-green' },
    { label: 'Pending Approvals', value: kpis.pendingApprovals, sub: 'Review queue', icon: '⏳', cls: 'ic-amber' },
    { label: 'Suspended', value: kpis.suspendedFranchises, sub: 'Restricted', icon: '!', cls: 'ic-red' },
    { label: 'Franchise Owners', value: kpis.totalOwners, sub: 'Linked users', icon: '👤', cls: 'ic-slate' },
    { label: 'Assigned Zones', value: kpis.totalAssignedZones, sub: 'Active zones', icon: '📍', cls: 'ic-blue' },
    { label: 'Allocated EVs', value: kpis.totalAllocatedVehicles, sub: 'Across hubs', icon: '🛵', cls: 'ic-purple' },
    { label: 'Active Rentals', value: kpis.activeFranchiseRentals, sub: 'Ongoing rides', icon: '⚡', cls: 'ic-green' },
    { label: 'Total Riders', value: kpis.totalFranchiseRiders, sub: 'Registered', icon: '👥', cls: 'ic-blue' },
    { label: 'Monthly Sub Rev', value: `₹${Number(kpis.monthlySubscriptionRevenue || 0).toLocaleString('en-IN')}`, sub: 'Recurring MRR', icon: '₹', cls: 'ic-purple' },
    { label: 'Pending Invoices', value: kpis.pendingInvoices, sub: 'Awaiting pay', icon: '📄', cls: 'ic-amber' },
    { label: 'Expiring Soon', value: kpis.expiringSubscriptions, sub: 'Next 15 days', icon: '⚠', cls: 'ic-red' },
  ] : [];

  const vehChartData = {
    labels: (charts?.vehicleDistribution || []).map((v: any) => v.name),
    datasets: [{
      label: 'Allocated EVs',
      data: (charts?.vehicleDistribution || []).map((v: any) => v.vehicles),
      backgroundColor: '#2A195C',
      borderRadius: 8,
    }],
  };

  const trendChartData = {
    labels: (charts?.onboardingTrend || []).map((m: any) => m.month),
    datasets: [{
      label: 'Onboarded Hubs',
      data: (charts?.onboardingTrend || []).map((m: any) => m.count),
      backgroundColor: '#10B981',
      borderRadius: 8,
    }],
  };

  const activeDonutData = {
    labels: ['Active', 'Inactive / Pending'],
    datasets: [{
      data: [charts?.activeVsInactive?.active || 0, charts?.activeVsInactive?.inactive || 0],
      backgroundColor: ['#10B981', '#E2E8F0'],
      borderWidth: 0,
    }],
  };

  return (
    <div className="fr-shell">
      <style dangerouslySetInnerHTML={{ __html: FRANCHISE_UI_CSS }} />
      <Sidebar activePath="/franchise" />
      <div className="fr-main">
        <TopBar title="Franchise Dashboard" subtitle="Enterprise multi-tenant franchise operations, fleet & subscriptions" />

        <main className="fr-body">
          <div className="fr-bc">
            <Link href="/">Home</Link>
            <span>/</span>
            <span className="fr-bc-cur">Franchise Dashboard</span>
          </div>

          <div className="fr-welcome-card">
            <div>
              <h1 className="fr-h1">Franchise Ecosystem Overview</h1>
              <p className="fr-sub">Live PostgreSQL metrics, fleet utilization, and SaaS subscription health across all franchise hubs</p>
            </div>
            <div className="fr-actions">
              <Link href="/franchise/expenses" className="fr-btn">Expenses Ledger</Link>
              <Link href="/franchise/list" className="fr-btn">Franchise Directory</Link>
              <Link href="/super-admin/franchise-onboarding" className="fr-btn fr-btn-primary">+ Onboard Franchise</Link>
            </div>
          </div>

          {/* Filter Card */}
          <div className="fr-filter-card">
            <select className="fr-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Pending">Pending</option>
              <option value="Suspended">Suspended</option>
              <option value="Rejected">Rejected</option>
            </select>
            <select className="fr-select" value={zoneFilter} onChange={e => setZoneFilter(e.target.value)}>
              <option value="All">All Zones</option>
              {zones.map((z: any) => <option key={z.id || z.name} value={z.name}>{z.name}</option>)}
            </select>
            <select className="fr-select" value={planFilter} onChange={e => setPlanFilter(e.target.value)}>
              <option value="All">All Plans</option>
              {plans.map((p: any) => <option key={p.id} value={p.name}>{p.name}</option>)}
            </select>
            <input className="fr-input" type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
            <input className="fr-input" type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
            <button className="fr-btn" onClick={() => { setStatusFilter('All'); setZoneFilter('All'); setPlanFilter('All'); setStartDate(''); setEndDate(''); }}>
              Reset
            </button>
          </div>

          {error && (
            <div className="fr-card" style={{ background: '#FEF2F2', borderColor: '#FECACA', color: '#991B1B', fontWeight: 700 }}>{error}</div>
          )}

          {/* 12 Employee-Dashboard Style KPI Cards */}
          {loading ? (
            <div className="fr-kpi-grid">
              {Array.from({ length: 12 }).map((_, i) => <div key={i} className="fr-skeleton" />)}
            </div>
          ) : (
            <div className="fr-kpi-grid">
              {kpiCards.map((c, idx) => (
                <div key={c.label} className="fr-kpi-card" style={{ animationDelay: `${idx * 25}ms` }}>
                  <div className={`fr-kpi-ic ${c.cls}`}>{c.icon}</div>
                  <div className="fr-kpi-info">
                    <div className="fr-kpi-lbl">{c.label}</div>
                    <div className="fr-kpi-val">{c.value}</div>
                    <div className="fr-kpi-sub">{c.sub}</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Chart.js Graphs */}
          <div className="fr-charts-grid">
            <div className="fr-card">
              <h3 className="fr-card-title">Franchise Vehicle Distribution</h3>
              <div style={{ height: 220 }}>
                <Bar data={vehChartData} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }} />
              </div>
            </div>
            <div className="fr-card">
              <h3 className="fr-card-title">Onboarding Trend</h3>
              <div style={{ height: 220 }}>
                <Bar data={trendChartData} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }} />
              </div>
            </div>
            <div className="fr-card">
              <h3 className="fr-card-title">Active vs Inactive Hubs</h3>
              <div style={{ height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Doughnut data={activeDonutData} options={{ responsive: true, maintainAspectRatio: false, cutout: '68%', plugins: { legend: { position: 'bottom' } } }} />
              </div>
            </div>
          </div>

          {/* Live Franchise Table */}
          <div className="fr-tcard">
            <div className="fr-tcard-hdr">
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, fontFamily: "'Outfit', sans-serif" }}>Franchise Hubs</h3>
              <Link href="/franchise/list" style={{ fontSize: 12.5, fontWeight: 700, color: '#2A195C', textDecoration: 'none' }}>View Directory →</Link>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="fr-dt">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Franchise Hub</th>
                    <th>Owner</th>
                    <th>Primary Zone</th>
                    <th>Vehicles</th>
                    <th>Plan</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Workspace</th>
                  </tr>
                </thead>
                <tbody>
                  {franchises.length === 0 ? (
                    <tr><td colSpan={8} style={{ textAlign: 'center', padding: 28, color: '#64748B' }}>No franchises found matching filters.</td></tr>
                  ) : franchises.map((f: any) => (
                    <tr key={f.id}>
                      <td className="fr-mono" style={{ color: '#2A195C' }}>{f.code}</td>
                      <td><strong>{f.name}</strong><div style={{ fontSize: 11, color: '#64748B' }}>{f.city}, {f.state}</div></td>
                      <td>{f.owner_name}</td>
                      <td>{f.zone || '—'}</td>
                      <td className="fr-mono">{f.live_vehicles_count ?? f.assigned_vehicles ?? 0}</td>
                      <td><span className="fr-badge fr-badge-purple">{f.subscription_plan_name || 'Growth'}</span></td>
                      <td><span className={`fr-badge ${f.status === 'Active' ? 'fr-badge-active' : 'fr-badge-danger'}`}>{f.status}</span></td>
                      <td style={{ textAlign: 'right' }}>
                        <Link href={`/franchise/${f.id}`} className="fr-btn" style={{ padding: '6px 12px', fontSize: 12 }}>Manage</Link>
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
