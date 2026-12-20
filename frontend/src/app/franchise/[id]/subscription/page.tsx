'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import FranchiseShell from '@/components/franchise/FranchiseShell';
import { api } from '@/lib/api';
import { formatDateDDMMYYYY } from '@/utils/dateFormat';

export default function FranchiseSubscriptionPage() {
  const params = useParams();
  const id = String(params?.id || '');
  const [current, setCurrent] = useState<any>(null);
  const [plans, setPlans] = useState<any[]>([]);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const loadSub = useCallback(async () => {
    try {
      const res = await api.get(`/franchises/${encodeURIComponent(id)}/subscription`);
      setCurrent(res.data?.current || null);
      setPlans(res.data?.plans || []);
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || 'Failed to load subscription.' });
    }
  }, [id]);

  useEffect(() => {
    if (id) loadSub();
  }, [id, loadSub]);

  const handleAssign = async (planId: number, isTrial = false) => {
    try {
      await api.post(`/franchises/${encodeURIComponent(id)}/subscription`, { plan_id: planId, billing_cycle: billingCycle, is_trial: isTrial });
      setMsg({ ok: true, text: isTrial ? 'Trial subscription activated.' : 'Subscription plan updated.' });
      loadSub();
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || 'Failed to update subscription.' });
    }
  };

  const handleLifecycle = async (act: 'renew' | 'cancel') => {
    if (!confirm(`Confirm subscription ${act}?`)) return;
    try {
      await api.post(`/franchises/${encodeURIComponent(id)}/subscription/${act}`, {});
      setMsg({ ok: true, text: `Subscription ${act}ed.` });
      loadSub();
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || `Failed to ${act} subscription.` });
    }
  };

  return (
    <FranchiseShell id={id} activeSection="subscription">
      {() => (
        <div style={{ display: 'grid', gap: 18 }}>
          {msg && (
            <div style={{ padding: '11px 15px', borderRadius: 10, fontSize: 13, fontWeight: 700, background: msg.ok ? '#ECFDF5' : '#FEF2F2', color: msg.ok ? '#047857' : '#991B1B', border: `1px solid ${msg.ok ? '#A7F3D0' : '#FECACA'}` }}>
              {msg.text}
            </div>
          )}

          <div style={{ background: '#FFF', border: '1px solid #E2E8F0', borderRadius: 14, padding: 20 }}>
            <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 800 }}>Current Subscription</h3>
            {current ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 14 }}>
                <div style={{ fontSize: 13, display: 'grid', gap: 4 }}>
                  <div><strong>Plan:</strong> {current.plan_name} ({current.billing_cycle}) — <span style={{ color: '#047857', fontWeight: 700 }}>{current.status}</span></div>
                  <div><strong>Price:</strong> ₹{Number(current.price || 0).toLocaleString('en-IN')} | <strong>Limits:</strong> {current.vehicle_limit} EVs / {current.user_limit} Users / {current.zone_limit} Zones</div>
                  <div><strong>Start:</strong> {formatDateDDMMYYYY(current.start_date)} | <strong>Expiry:</strong> {formatDateDDMMYYYY(current.expiry_date)}</div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button onClick={() => handleLifecycle('renew')} style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: '#2A195C', color: '#FFF', fontWeight: 700, cursor: 'pointer' }}>Renew</button>
                  <button onClick={() => handleLifecycle('cancel')} style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid #FECACA', background: '#FEF2F2', color: '#B91C1C', fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
                </div>
              </div>
            ) : (
              <div style={{ color: '#64748B', fontSize: 13 }}>No active subscription assigned yet. Select a plan below.</div>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            {(['monthly', 'annual'] as const).map(c => (
              <button key={c} onClick={() => setBillingCycle(c)} style={{
                padding: '8px 14px', borderRadius: 8, fontWeight: 700, fontSize: 12.5, cursor: 'pointer',
                border: billingCycle === c ? '1.5px solid #2A195C' : '1px solid #E2E8F0',
                background: billingCycle === c ? '#2A195C' : '#FFF', color: billingCycle === c ? '#FFF' : '#475569',
              }}>
                {c === 'monthly' ? 'Monthly Cycle' : 'Annual Cycle'}
              </button>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
            {plans.map(p => {
              const price = billingCycle === 'annual' ? p.annual_price : p.monthly_price;
              return (
                <div key={p.id} style={{ background: '#FFF', border: '1px solid #E2E8F0', borderRadius: 14, padding: 18, display: 'grid', gap: 10 }}>
                  <div style={{ fontWeight: 800, fontSize: 16, color: '#2A195C' }}>{p.name}</div>
                  <div style={{ fontSize: 24, fontWeight: 800, fontFamily: "'JetBrains Mono', monospace" }}>
                    ₹{Number(price || 0).toLocaleString('en-IN')} <span style={{ fontSize: 12, color: '#64748B' }}>/{billingCycle}</span>
                  </div>
                  <div style={{ fontSize: 12.5, color: '#475569' }}>
                    {p.vehicle_limit} Vehicles • {p.user_limit} Users • {p.zone_limit} Zones
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                    <button onClick={() => handleAssign(p.id, false)} style={{ flex: 1, padding: '8px 12px', borderRadius: 8, border: 'none', background: '#2A195C', color: '#FFF', fontWeight: 700, cursor: 'pointer' }}>
                      Select Plan
                    </button>
                    <button onClick={() => handleAssign(p.id, true)} style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #E2E8F0', background: '#FFF', fontWeight: 700, cursor: 'pointer' }}>
                      Trial
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </FranchiseShell>
  );
}
