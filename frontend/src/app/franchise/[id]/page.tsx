'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import FranchiseShell from '@/components/franchise/FranchiseShell';
import { api } from '@/lib/api';
import { formatDateTimeDDMMYYYY } from '@/utils/dateFormat';

export default function FranchiseDetailPage() {
  const params = useParams();
  const id = String(params?.id || '');
  const [tab, setTab] = useState<'overview' | 'business' | 'owner' | 'riders' | 'rentals' | 'logs' | 'settings'>('overview');
  const [analytics, setAnalytics] = useState<any>(null);
  const [txs, setTxs] = useState<any[]>([]);
  const [editForm, setEditForm] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!id) return;
    api.get(`/franchises/${encodeURIComponent(id)}/analytics`).then(r => setAnalytics(r.data)).catch(() => {});
    api.get(`/franchises/${encodeURIComponent(id)}/transactions`).then(r => setTxs(r.data || [])).catch(() => {});
  }, [id]);

  return (
    <FranchiseShell id={id} activeSection="overview">
      {(franchise, reload) => {
        const formVal = editForm || {
          name: franchise.name || '',
          legal_name: franchise.legal_name || '',
          owner_name: franchise.owner_name || '',
          email: franchise.email || '',
          mobile: franchise.mobile || '',
          hub_address: franchise.hub_address || '',
          city: franchise.city || '',
          state: franchise.state || '',
          gst_number: franchise.gst_number || '',
          pan_number: franchise.pan_number || '',
          operating_hours: franchise.operating_hours || '',
          revenue_share: franchise.revenue_share || 80,
        };

        const handleSave = async (e: React.FormEvent) => {
          e.preventDefault();
          setSaving(true);
          setMsg('');
          try {
            await api.patch(`/franchises/${franchise.id}`, formVal);
            setMsg('Franchise profile updated successfully.');
            setEditForm(null);
            reload();
          } catch (err: any) {
            setMsg(err?.message || 'Update failed.');
          } finally {
            setSaving(false);
          }
        };

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Expenses-Style KPI Row */}
            <div className="fr-kpi-grid">
              {[
                { l: 'Live Vehicles', v: franchise.live_vehicles ?? 0, icon: '🛵', cls: 'ic-purple' },
                { l: 'Live Batteries', v: franchise.live_batteries ?? 0, icon: '⚡', cls: 'ic-green' },
                { l: 'Team Staff', v: franchise.users_count ?? 0, icon: '👤', cls: 'ic-blue' },
                { l: 'Total Riders', v: analytics?.totalRiders ?? 0, icon: '👥', cls: 'ic-slate' },
                { l: 'Active Rentals', v: analytics?.activeRentals ?? 0, icon: '↻', cls: 'ic-green' },
                { l: 'Verified Collection', v: `₹${Number(analytics?.verifiedCollection || 0).toLocaleString('en-IN')}`, icon: '₹', cls: 'ic-purple' },
              ].map(k => (
                <div key={k.l} className="fr-kpi-card">
                  <div className={`fr-kpi-ic ${k.cls}`}>{k.icon}</div>
                  <div className="fr-kpi-info">
                    <div className="fr-kpi-lbl">{k.l}</div>
                    <div className="fr-kpi-val">{k.v}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="fr-nav-tabs">
              {([
                ['overview', 'Overview'],
                ['business', 'Business Details'],
                ['owner', 'Owner Details'],
                ['riders', 'Riders'],
                ['rentals', 'Rentals'],
                ['logs', 'Activity Logs'],
                ['settings', 'Settings'],
              ] as const).map(([k, lbl]) => (
                <button key={k} onClick={() => setTab(k)} className={`fr-tab${tab === k ? ' active' : ''}`}>{lbl}</button>
              ))}
            </div>

            {tab === 'overview' && (
              <div className="fr-tcard">
                <div className="fr-tcard-hdr">
                  <h3 style={{ margin: 0, fontSize: 14.5, fontWeight: 800, fontFamily: "'Outfit', sans-serif" }}>Recent Franchise Rentals &amp; Payments</h3>
                  <span className="fr-badge fr-badge-purple">{txs.length} Records</span>
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <table className="fr-dt">
                    <thead><tr><th>Ref ID</th><th>Rider</th><th>Zone</th><th>Rent</th><th>Deposit</th><th>Status</th><th>Date</th></tr></thead>
                    <tbody>
                      {txs.length === 0 ? (
                        <tr><td colSpan={7} style={{ textAlign: 'center', padding: 28, color: '#64748B' }}>No rentals recorded for this franchise zone yet.</td></tr>
                      ) : txs.slice(0, 15).map((t, idx) => (
                        <tr key={idx}>
                          <td className="fr-mono" style={{ color: '#2A195C' }}>{t.reference_id}</td>
                          <td><strong>{t.rider_name}</strong><div style={{ fontSize: 11, color: '#64748B' }}>{t.mobile}</div></td>
                          <td>{t.zone}</td>
                          <td className="fr-mono">₹{Number(t.rent_amount || 0).toFixed(2)}</td>
                          <td className="fr-mono">₹{Number(t.deposit_amount || 0).toFixed(2)}</td>
                          <td><span className="fr-badge fr-badge-active">{t.status}</span></td>
                          <td className="fr-mono">{formatDateTimeDDMMYYYY(t.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'business' && (
              <div className="fr-card" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14, fontSize: 13 }}>
                <div><strong>Franchise Code:</strong> <span className="fr-mono">{franchise.code}</span></div>
                <div><strong>Legal Name:</strong> {franchise.legal_name || franchise.name}</div>
                <div><strong>Business Type:</strong> {franchise.business_type || 'LLP / Pvt Ltd'}</div>
                <div><strong>GSTIN:</strong> <span className="fr-mono">{franchise.gst_number || '—'}</span></div>
                <div><strong>PAN:</strong> <span className="fr-mono">{franchise.pan_number || '—'}</span></div>
                <div><strong>Hub Address:</strong> {franchise.hub_address}</div>
                <div><strong>City / State:</strong> {franchise.city}, {franchise.state}</div>
                <div><strong>Primary Zone:</strong> {franchise.zone}</div>
              </div>
            )}

            {tab === 'owner' && (
              <div className="fr-card" style={{ display: 'grid', gap: 10, fontSize: 13 }}>
                <div><strong>Owner Name:</strong> {franchise.owner_name}</div>
                <div><strong>Email:</strong> {franchise.email || '—'}</div>
                <div><strong>Mobile:</strong> <span className="fr-mono">{franchise.mobile}</span></div>
                <div><strong>KYC Status:</strong> <span className="fr-badge fr-badge-active">{franchise.owner_kyc_status || 'Verified'}</span></div>
                <div><strong>Linked User ID:</strong> <span className="fr-mono">{franchise.owner_user_id || 'Not linked'}</span></div>
              </div>
            )}

            {(tab === 'riders' || tab === 'rentals') && (
              <div className="fr-tcard">
                <div className="fr-tcard-hdr">
                  <h3 style={{ margin: 0, fontSize: 14.5, fontWeight: 800 }}>Franchise {tab === 'riders' ? 'Riders' : 'Rentals'} ({txs.length})</h3>
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <table className="fr-dt">
                    <thead><tr><th>Ref ID</th><th>Rider</th><th>Zone</th><th>Rent</th><th>Status</th><th>Date</th></tr></thead>
                    <tbody>
                      {txs.map((t, idx) => (
                        <tr key={idx}>
                          <td className="fr-mono">{t.reference_id}</td>
                          <td><strong>{t.rider_name}</strong> ({t.mobile})</td>
                          <td>{t.zone}</td>
                          <td className="fr-mono">₹{Number(t.rent_amount || 0).toFixed(2)}</td>
                          <td><span className="fr-badge fr-badge-purple">{t.status}</span></td>
                          <td className="fr-mono">{formatDateTimeDDMMYYYY(t.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'logs' && (
              <div className="fr-tcard">
                <div className="fr-tcard-hdr"><h3 style={{ margin: 0, fontSize: 14.5, fontWeight: 800 }}>Activity Audit Logs</h3></div>
                <table className="fr-dt">
                  <thead><tr><th>Action</th><th>Performed By</th><th style={{ textAlign: 'right' }}>Timestamp</th></tr></thead>
                  <tbody>
                    {(analytics?.activityLogs || []).length === 0 ? (
                      <tr><td colSpan={3} style={{ padding: 24, textAlign: 'center', color: '#64748B' }}>No audit logs recorded yet.</td></tr>
                    ) : analytics.activityLogs.map((l: any) => (
                      <tr key={l.id}>
                        <td><strong>{l.action}</strong></td>
                        <td>{l.user_name || 'System'}</td>
                        <td className="fr-mono" style={{ textAlign: 'right' }}>{formatDateTimeDDMMYYYY(l.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === 'settings' && (
              <form onSubmit={handleSave} className="fr-card" style={{ display: 'grid', gap: 12, maxWidth: 680 }}>
                <h3 className="fr-card-title">Edit Franchise Settings</h3>
                {msg && <div style={{ fontSize: 13, fontWeight: 700, color: '#047857' }}>{msg}</div>}
                <input className="fr-input" value={formVal.name} onChange={e => setEditForm({ ...formVal, name: e.target.value })} placeholder="Franchise Name" />
                <input className="fr-input" value={formVal.owner_name} onChange={e => setEditForm({ ...formVal, owner_name: e.target.value })} placeholder="Owner Name" />
                <input className="fr-input" value={formVal.hub_address} onChange={e => setEditForm({ ...formVal, hub_address: e.target.value })} placeholder="Hub Address" />
                <input className="fr-input" value={formVal.operating_hours} onChange={e => setEditForm({ ...formVal, operating_hours: e.target.value })} placeholder="Operating Hours" />
                <button type="submit" disabled={saving} className="fr-btn fr-btn-primary" style={{ width: 'fit-content' }}>
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </form>
            )}
          </div>
        );
      }}
    </FranchiseShell>
  );
}
