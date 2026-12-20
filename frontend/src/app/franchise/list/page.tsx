'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import Sidebar from '@/components/Sidebar';
import TopBar from '@/components/TopBar';
import { api } from '@/lib/api';
import { formatDateDDMMYYYY } from '@/utils/dateFormat';
import { FRANCHISE_UI_CSS } from '@/components/franchise/franchiseTheme';

export default function FranchiseListPage() {
  const [franchises, setFranchises] = useState<any[]>([]);
  const [zones, setZones] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ ok: boolean; msg: string } | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [zoneFilter, setZoneFilter] = useState('All');
  const [planFilter, setPlanFilter] = useState('All');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortOrder, setSortOrder] = useState<'ASC' | 'DESC'>('DESC');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 15;

  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: '', owner_name: '', email: '', mobile: '', hub_address: '', city: 'Vadodara', state: 'Gujarat', zone: '', gst_number: '', pan_number: '' });

  const showToast = (ok: boolean, msg: string) => {
    setToast({ ok, msg });
    setTimeout(() => setToast(null), 3500);
  };

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), limit: String(limit), sortBy, sortOrder });
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter !== 'All') qs.set('status', statusFilter);
      if (zoneFilter !== 'All') qs.set('zone', zoneFilter);
      if (planFilter !== 'All') qs.set('plan', planFilter);

      const [res, zRes, pRes] = await Promise.all([
        api.get(`/franchises?${qs.toString()}`),
        api.get('/zones').catch(() => ({ data: [] })),
        api.get('/franchises/plans').catch(() => ({ data: [] })),
      ]);
      setFranchises(res.data || []);
      setTotal(res.total || (res.data || []).length);
      setZones(zRes.data || []);
      setPlans(pRes.data || []);
    } catch (err: any) {
      showToast(false, err?.message || 'Failed to load franchises.');
    } finally {
      setLoading(false);
    }
  }, [page, sortBy, sortOrder, search, statusFilter, zoneFilter, planFilter]);

  useEffect(() => {
    const t = setTimeout(loadList, 200);
    return () => clearTimeout(t);
  }, [loadList]);

  const handleLifecycle = async (id: string, action: 'approve' | 'reject' | 'activate' | 'suspend', name: string) => {
    if (!confirm(`Confirm ${action.toUpperCase()} for franchise "${name}"?`)) return;
    try {
      const reason = action === 'reject' ? (prompt('Enter rejection reason:') || 'Rejected by Admin') : undefined;
      await api.post(`/franchises/${id}/${action}`, reason ? { reason } : {});
      showToast(true, `Franchise ${action}d successfully.`);
      loadList();
    } catch (err: any) {
      showToast(false, err?.message || `Failed to ${action} franchise.`);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await api.post('/franchises', form);
      showToast(true, 'Franchise created successfully!');
      setShowCreate(false);
      setForm({ name: '', owner_name: '', email: '', mobile: '', hub_address: '', city: 'Vadodara', state: 'Gujarat', zone: '', gst_number: '', pan_number: '' });
      loadList();
    } catch (err: any) {
      showToast(false, err?.message || 'Failed to create franchise.');
    } finally {
      setCreating(false);
    }
  };

  const exportExcel = () => {
    const rows = franchises.map(f => ({
      'Franchise ID': f.code, 'Franchise Name': f.name, Owner: f.owner_name,
      Email: f.email || '', Mobile: f.mobile, City: f.city, State: f.state,
      Zone: f.zone, Vehicles: f.live_vehicles_count ?? f.assigned_vehicles ?? 0,
      Plan: f.subscription_plan_name || 'Growth', 'Sub Status': f.subscription_status || 'Active',
      'Onboarding Date': formatDateDDMMYYYY(f.created_at), Status: f.status,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Franchises');
    XLSX.writeFile(wb, `evegah_franchises_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const activeCount = franchises.filter(f => f.status === 'Active').length;
  const pendingCount = franchises.filter(f => f.status === 'Pending').length;
  const suspendedCount = franchises.filter(f => f.status === 'Suspended').length;
  const totalVeh = franchises.reduce((s, f) => s + Number(f.live_vehicles_count ?? f.assigned_vehicles ?? 0), 0);

  return (
    <div className="fr-shell">
      <style dangerouslySetInnerHTML={{ __html: FRANCHISE_UI_CSS }} />
      <Sidebar activePath="/franchise/list" />
      <div className="fr-main">
        <TopBar title="Franchise Directory" subtitle="Manage franchise tenants, lifecycle approvals, zones & billing" />

        <main className="fr-body">
          <div className="fr-bc">
            <Link href="/">Home</Link><span>/</span><Link href="/franchise">Franchise</Link><span>/</span><span className="fr-bc-cur">Directory</span>
          </div>

          <div className="fr-welcome-card">
            <div>
              <h1 className="fr-h1">Franchise Management ({total})</h1>
              <p className="fr-sub">Enterprise multi-tenant directory backed by PostgreSQL</p>
            </div>
            <div className="fr-actions">
              <button className="fr-btn" onClick={exportExcel}>Export Excel</button>
              <Link href="/super-admin/franchise-onboarding" className="fr-btn">6-Step Onboarding</Link>
              <button className="fr-btn fr-btn-primary" onClick={() => setShowCreate(true)}>+ Quick Add Franchise</button>
            </div>
          </div>

          <div className="fr-kpi-grid">
            <div className="fr-kpi-card"><div className="fr-kpi-ic ic-purple">🏢</div><div className="fr-kpi-info"><div className="fr-kpi-lbl">Total</div><div className="fr-kpi-val">{total}</div><div className="fr-kpi-sub">All tenants</div></div></div>
            <div className="fr-kpi-card"><div className="fr-kpi-ic ic-green">✓</div><div className="fr-kpi-info"><div className="fr-kpi-lbl">Active</div><div className="fr-kpi-val">{activeCount}</div><div className="fr-kpi-sub">Operating</div></div></div>
            <div className="fr-kpi-card"><div className="fr-kpi-ic ic-amber">⏳</div><div className="fr-kpi-info"><div className="fr-kpi-lbl">Pending</div><div className="fr-kpi-val">{pendingCount}</div><div className="fr-kpi-sub">Awaiting review</div></div></div>
            <div className="fr-kpi-card"><div className="fr-kpi-ic ic-red">!</div><div className="fr-kpi-info"><div className="fr-kpi-lbl">Suspended</div><div className="fr-kpi-val">{suspendedCount}</div><div className="fr-kpi-sub">Restricted</div></div></div>
            <div className="fr-kpi-card"><div className="fr-kpi-ic ic-blue">🛵</div><div className="fr-kpi-info"><div className="fr-kpi-lbl">Fleet</div><div className="fr-kpi-val">{totalVeh}</div><div className="fr-kpi-sub">Allocated EVs</div></div></div>
          </div>

          <div className="fr-filter-card">
            <input className="fr-input" style={{ flex: 1, minWidth: 220 }} value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Search name, code, owner, phone, city..." />
            <select className="fr-select" value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}>
              <option value="All">All Statuses</option><option value="Active">Active</option><option value="Pending">Pending</option><option value="Suspended">Suspended</option><option value="Rejected">Rejected</option>
            </select>
            <select className="fr-select" value={zoneFilter} onChange={e => { setZoneFilter(e.target.value); setPage(1); }}>
              <option value="All">All Zones</option>{zones.map((z: any) => <option key={z.id || z.name} value={z.name}>{z.name}</option>)}
            </select>
            <select className="fr-select" value={planFilter} onChange={e => { setPlanFilter(e.target.value); setPage(1); }}>
              <option value="All">All Plans</option>{plans.map((p: any) => <option key={p.id} value={p.name}>{p.name}</option>)}
            </select>
            <select className="fr-select" value={`${sortBy}:${sortOrder}`} onChange={e => { const [c, d] = e.target.value.split(':'); setSortBy(c); setSortOrder(d as any); }}>
              <option value="created_at:DESC">Newest First</option><option value="name:ASC">Name (A–Z)</option><option value="assigned_vehicles:DESC">Most Vehicles</option>
            </select>
          </div>

          <div className="fr-tcard">
            <div style={{ overflowX: 'auto' }}>
              <table className="fr-dt">
                <thead>
                  <tr>
                    <th>Franchise ID</th><th>Name &amp; City</th><th>Owner &amp; Contact</th><th>Zone</th><th>Vehicles</th><th>Subscription</th><th>Onboarded</th><th>Status</th><th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={9} style={{ textAlign: 'center', padding: 36, color: '#64748B' }}>Loading franchises...</td></tr>
                  ) : franchises.length === 0 ? (
                    <tr><td colSpan={9} style={{ textAlign: 'center', padding: 36, color: '#64748B' }}>No franchises found.</td></tr>
                  ) : franchises.map(f => (
                    <tr key={f.id}>
                      <td className="fr-mono" style={{ color: '#2A195C' }}>{f.code}</td>
                      <td><strong>{f.name}</strong><div style={{ fontSize: 11, color: '#64748B' }}>{f.city}, {f.state}</div></td>
                      <td><div style={{ fontWeight: 600 }}>{f.owner_name}</div><div style={{ fontSize: 11, color: '#64748B' }}>{f.mobile}{f.email ? ` • ${f.email}` : ''}</div></td>
                      <td>{f.zone || '—'}</td>
                      <td className="fr-mono">{f.live_vehicles_count ?? f.assigned_vehicles ?? 0}</td>
                      <td><span className="fr-badge fr-badge-purple">{f.subscription_plan_name || 'Growth'}</span></td>
                      <td className="fr-mono">{formatDateDDMMYYYY(f.created_at)}</td>
                      <td><span className={`fr-badge ${f.status === 'Active' ? 'fr-badge-active' : f.status === 'Suspended' ? 'fr-badge-danger' : 'fr-badge-pending'}`}>{f.status}</span></td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <Link href={`/franchise/${f.id}`} className="fr-btn fr-btn-primary" style={{ padding: '5px 10px', fontSize: 11.5, marginRight: 6 }}>View</Link>
                        <Link href={`/franchise/${f.id}/zones`} className="fr-btn" style={{ padding: '5px 8px', fontSize: 11.5, marginRight: 6 }}>Zones</Link>
                        {f.status === 'Active' ? (
                          <button onClick={() => handleLifecycle(f.id, 'suspend', f.name)} className="fr-btn fr-btn-danger" style={{ padding: '5px 8px', fontSize: 11.5 }}>Suspend</button>
                        ) : (
                          <button onClick={() => handleLifecycle(f.id, 'activate', f.name)} className="fr-btn fr-btn-success" style={{ padding: '5px 8px', fontSize: 11.5 }}>Activate</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderTop: '1.5px solid #F1F5F9', background: '#FAFBFD', fontSize: 12.5 }}>
              <span style={{ color: '#64748B', fontWeight: 600 }}>Page {page} of {totalPages}</span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="fr-btn" style={{ padding: '5px 12px' }} disabled={page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}>Prev</button>
                <button className="fr-btn" style={{ padding: '5px 12px' }} disabled={page >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>Next</button>
              </div>
            </div>
          </div>

          {showCreate && (
            <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', backdropFilter: 'blur(2px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }} onClick={() => setShowCreate(false)}>
              <form onSubmit={handleCreate} className="fr-card" style={{ maxWidth: 540, width: '92%', display: 'grid', gap: 12 }} onClick={e => e.stopPropagation()}>
                <h3 className="fr-card-title">Quick Add Franchise</h3>
                <input className="fr-input" required placeholder="Franchise Name *" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <input className="fr-input" required placeholder="Owner Full Name *" value={form.owner_name} onChange={e => setForm({ ...form, owner_name: e.target.value })} />
                  <input className="fr-input" required placeholder="Mobile Number *" value={form.mobile} onChange={e => setForm({ ...form, mobile: e.target.value })} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <input className="fr-input" placeholder="Email" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
                  <select className="fr-select" value={form.zone} onChange={e => setForm({ ...form, zone: e.target.value })}>
                    <option value="">Select Primary Zone</option>
                    {zones.map((z: any) => <option key={z.id || z.name} value={z.name}>{z.name}</option>)}
                  </select>
                </div>
                <input className="fr-input" required placeholder="Hub Address *" value={form.hub_address} onChange={e => setForm({ ...form, hub_address: e.target.value })} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <input className="fr-input" placeholder="City" value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} />
                  <input className="fr-input" placeholder="State" value={form.state} onChange={e => setForm({ ...form, state: e.target.value })} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                  <button type="button" className="fr-btn" onClick={() => setShowCreate(false)}>Cancel</button>
                  <button type="submit" disabled={creating} className="fr-btn fr-btn-primary">{creating ? 'Saving...' : 'Create Franchise'}</button>
                </div>
              </form>
            </div>
          )}

          {toast && <div className={`fr-toast ${toast.ok ? 'fr-toast-ok' : 'fr-toast-err'}`}>{toast.msg}</div>}
        </main>
      </div>
    </div>
  );
}
