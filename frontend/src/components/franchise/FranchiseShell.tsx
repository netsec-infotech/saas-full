'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import Sidebar from '@/components/Sidebar';
import TopBar from '@/components/TopBar';
import { api } from '@/lib/api';
import { FRANCHISE_UI_CSS } from './franchiseTheme';

interface FranchiseShellProps {
  id: string;
  activeSection: 'overview' | 'zones' | 'vehicles' | 'users' | 'finance' | 'expenses' | 'subscription' | 'billing' | 'white-label' | 'analytics';
  children: (franchise: any, reloadFranchise: () => void) => React.ReactNode;
}

export default function FranchiseShell({ id, activeSection, children }: FranchiseShellProps) {
  const [franchise, setFranchise] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadFranchise = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/franchises/${encodeURIComponent(id)}`);
      setFranchise(res.data);
    } catch (err: any) {
      setError(err?.message || 'Failed to load franchise profile.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadFranchise();
  }, [loadFranchise]);

  const navItems = [
    { key: 'overview', label: 'Overview & Profile', href: `/franchise/${id}` },
    { key: 'zones', label: 'Zones', href: `/franchise/${id}/zones` },
    { key: 'vehicles', label: 'Vehicles', href: `/franchise/${id}/vehicles` },
    { key: 'users', label: 'Users & Staff', href: `/franchise/${id}/users` },
    { key: 'finance', label: 'Finance', href: `/franchise/${id}/finance` },
    { key: 'expenses', label: 'Expenses', href: `/franchise/${id}/expenses` },
    { key: 'subscription', label: 'Subscription', href: `/franchise/${id}/subscription` },
    { key: 'billing', label: 'Billing & Invoices', href: `/franchise/${id}/billing` },
    { key: 'white-label', label: 'White Label', href: `/franchise/${id}/white-label` },
    { key: 'analytics', label: 'Analytics', href: `/franchise/${id}/analytics` },
  ] as const;

  const badgeCls = franchise?.status === 'Active' ? 'fr-badge fr-badge-active' : franchise?.status === 'Suspended' ? 'fr-badge fr-badge-danger' : 'fr-badge fr-badge-pending';
  const liveVeh = Number(franchise?.live_vehicles || 0);
  const liveBat = Number(franchise?.live_batteries || 0);
  const vehTotal = Math.max(liveVeh, Number(franchise?.assigned_vehicles || 0), 1);
  const pct = Math.min(100, Math.round((liveVeh / vehTotal) * 100));
  const r = 38;
  const c = 2 * Math.PI * r;
  const dash = (pct / 100) * c;

  return (
    <div className="fr-shell">
      <style dangerouslySetInnerHTML={{ __html: FRANCHISE_UI_CSS }} />
      <Sidebar activePath="/franchise/list" />
      <div className="fr-main">
        <TopBar
          title={franchise ? franchise.name : 'Franchise Workspace'}
          subtitle={franchise ? `${franchise.code} • ${franchise.city || ''}, ${franchise.state || ''}` : 'Loading tenant workspace...'}
        />

        <main className="fr-body">
          <div className="fr-bc">
            <Link href="/">Home</Link>
            <span>/</span>
            <Link href="/franchise">Franchise</Link>
            <span>/</span>
            <Link href="/franchise/list">Directory</Link>
            <span>/</span>
            <span className="fr-bc-cur">{franchise?.name || id}</span>
          </div>

          {/* Expenses-Style 3-Column Franchise Hero Profile Card */}
          {franchise && (
            <div className="fr-profile-card">
              <div className="fr-hero-emblem">
                <div style={{ fontSize: 11, fontWeight: 700, opacity: 0.8, letterSpacing: '0.08em', textTransform: 'uppercase' }}>Evegah Hub Tenant</div>
                <div style={{ fontSize: 20, fontWeight: 800, fontFamily: "'Outfit', sans-serif", margin: '6px 0' }}>{franchise.code}</div>
                <span className={badgeCls} style={{ background: '#FFFFFF', color: franchise.status === 'Active' ? '#047857' : '#B91C1C', border: 'none' }}>
                  {franchise.status}
                </span>
              </div>

              <div className="fr-details-col">
                <div className="fr-detail-item"><span className="fr-detail-lbl">Hub Name</span><span className="fr-detail-val">{franchise.name}</span></div>
                <div className="fr-detail-item"><span className="fr-detail-lbl">Owner</span><span className="fr-detail-val">{franchise.owner_name}</span></div>
                <div className="fr-detail-item"><span className="fr-detail-lbl">Contact</span><span className="fr-detail-val fr-mono">{franchise.mobile}</span></div>
                <div className="fr-detail-item"><span className="fr-detail-lbl">Primary Zone</span><span className="fr-detail-val">{franchise.zone || '—'}</span></div>
                <div className="fr-detail-item"><span className="fr-detail-lbl">City / State</span><span className="fr-detail-val">{franchise.city}, {franchise.state}</span></div>
                <div className="fr-detail-item"><span className="fr-detail-lbl">SaaS Plan</span><span className="fr-detail-val">{franchise.subscription_plan_name || 'Growth'} ({franchise.subscription_status || 'Active'})</span></div>
                <div className="fr-detail-item"><span className="fr-detail-lbl">Rev Share</span><span className="fr-detail-val fr-mono">{franchise.revenue_share ?? 80}%</span></div>
                <div className="fr-detail-item"><span className="fr-detail-lbl">Hours</span><span className="fr-detail-val">{franchise.operating_hours || '08:00 AM - 10:00 PM'}</span></div>
              </div>

              <div className="fr-donut-card">
                <svg width="92" height="92" viewBox="0 0 92 92">
                  <circle cx="46" cy="46" r={r} fill="none" stroke="#EEF2FF" strokeWidth="10" />
                  <circle
                    cx="46" cy="46" r={r} fill="none" stroke="#2A195C" strokeWidth="10"
                    strokeDasharray={`${dash} ${c}`} strokeLinecap="round"
                    transform="rotate(-90 46 46)"
                    style={{ transition: 'stroke-dasharray 0.6s ease' }}
                  />
                  <text x="46" y="44" textAnchor="middle" fontSize="14" fontWeight="800" fill="#0F172A" fontFamily="Outfit, sans-serif">{liveVeh}</text>
                  <text x="46" y="57" textAnchor="middle" fontSize="9" fontWeight="700" fill="#64748B">EVs Live</text>
                </svg>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#2A195C' }} />
                    <span style={{ color: '#64748B' }}>Vehicles:</span>
                    <strong className="fr-mono">{liveVeh}</strong>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#10B981' }} />
                    <span style={{ color: '#64748B' }}>Batteries:</span>
                    <strong className="fr-mono">{liveBat}</strong>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#F59E0B' }} />
                    <span style={{ color: '#64748B' }}>Staff:</span>
                    <strong className="fr-mono">{franchise.users_count ?? 0}</strong>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Section Navigation Pills */}
          <div className="fr-nav-tabs">
            {navItems.map(item => (
              <Link key={item.key} href={item.href} className={`fr-tab${activeSection === item.key ? ' active' : ''}`}>
                {item.label}
              </Link>
            ))}
          </div>

          {loading ? (
            <div className="fr-kpi-grid">
              {Array.from({ length: 6 }).map((_, i) => <div key={i} className="fr-skeleton" />)}
            </div>
          ) : error ? (
            <div className="fr-card" style={{ background: '#FEF2F2', borderColor: '#FECACA', color: '#991B1B', fontWeight: 700 }}>
              {error}
            </div>
          ) : franchise ? (
            children(franchise, loadFranchise)
          ) : null}
        </main>
      </div>
    </div>
  );
}
