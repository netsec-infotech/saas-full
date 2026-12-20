'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import Sidebar from '@/components/Sidebar';
import TopBar from '@/components/TopBar';
import { api } from '@/lib/api';
import { formatDateDDMMYYYY } from '@/utils/dateFormat';
import { FRANCHISE_UI_CSS } from '@/components/franchise/franchiseTheme';

const STEPS = ['Business Info', 'Franchise Owner', 'Zone Allocation', 'Subscription Plan', 'Documents', 'Review & Submit'];

export default function FranchiseOnboardingPage() {
  const [step, setStep] = useState(0);
  const [apps, setApps] = useState<any[]>([]);
  const [zones, setZones] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ ok: boolean; msg: string } | null>(null);

  const showToast = (ok: boolean, msg: string) => {
    setToast({ ok, msg });
    setTimeout(() => setToast(null), 3500);
  };

  const [form, setForm] = useState<any>({
    franchise_name: '', legal_name: '', business_type: 'Pvt Ltd', registration_number: '',
    gst_number: '', pan_number: '', business_email: '', contact_number: '', alternate_mobile: '',
    website: '', hub_address: '', city: 'Vadodara', state: 'Gujarat', country: 'India', pincode: '',
    owner_name: '', owner_email: '', owner_mobile: '', owner_alternate_mobile: '', owner_address: '',
    owner_kyc_status: 'Verified', selected_zones: [] as any[], subscription_plan_id: '', billing_cycle: 'monthly',
    documents: [] as { type: string; fileName: string; sizeKb: number }[],
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, zRes, pRes] = await Promise.all([
        api.get('/franchise-onboarding'),
        api.get('/zones').catch(() => ({ data: [] })),
        api.get('/franchises/plans').catch(() => ({ data: [] })),
      ]);
      setApps(aRes.data || []);
      setZones(zRes.data || []);
      setPlans(pRes.data || []);
      if ((pRes.data || []).length > 0 && !form.subscription_plan_id) {
        setForm((prev: any) => ({ ...prev, subscription_plan_id: String(pRes.data[0].id) }));
      }
    } catch (err: any) {
      showToast(false, err?.message || 'Failed to load onboarding data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const validateStep = () => {
    if (step === 0) {
      if (!form.franchise_name.trim() || !form.business_email.trim() || !form.contact_number.trim()) {
        return 'Franchise name, business email, and contact number are required.';
      }
      if (form.gst_number && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/i.test(form.gst_number.trim())) {
        return 'Invalid GST number format (expected 15-character GSTIN).';
      }
      if (form.pan_number && !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/i.test(form.pan_number.trim())) {
        return 'Invalid PAN format (expected 10-character PAN).';
      }
    }
    if (step === 1 && (!form.owner_name.trim() || !form.owner_email.trim() || !form.owner_mobile.trim())) {
      return 'Owner full name, email, and mobile number are required.';
    }
    if (step === 2 && form.selected_zones.length === 0) {
      return 'Please select at least one operating zone.';
    }
    return '';
  };

  const handleSubmitApplication = async (submitNow: boolean) => {
    const err = validateStep();
    if (err && submitNow) { showToast(false, err); return; }
    setSaving(true);
    try {
      const created = await api.post('/franchise-onboarding', {
        ...form,
        subscription_plan_id: form.subscription_plan_id ? parseInt(form.subscription_plan_id) : null,
        step_data: form,
        status: submitNow ? 'Submitted' : 'Draft',
      });
      if (submitNow && created.data?.id) {
        await api.post(`/franchise-onboarding/${created.data.id}/submit`, {});
      }
      showToast(true, submitNow ? 'Onboarding application submitted for review!' : 'Onboarding draft saved!');
      setStep(0);
      loadAll();
    } catch (e: any) {
      showToast(false, e?.message || 'Submission failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleReviewAction = async (id: string, action: 'approve' | 'reject') => {
    if (!confirm(`Confirm ${action.toUpperCase()} for this onboarding application?`)) return;
    try {
      const reason = action === 'reject' ? (prompt('Enter rejection reason:') || 'Incomplete documentation') : undefined;
      await api.post(`/franchise-onboarding/${id}/${action}`, reason ? { reason } : {});
      showToast(true, action === 'approve' ? 'Application approved & franchise tenant activated!' : 'Application rejected.');
      loadAll();
    } catch (e: any) {
      showToast(false, e?.message || 'Action failed.');
    }
  };

  const toggleZone = (z: any) => {
    const exists = form.selected_zones.some((s: any) => s.name === z.name);
    setForm({
      ...form,
      selected_zones: exists
        ? form.selected_zones.filter((s: any) => s.name !== z.name)
        : [...form.selected_zones, { id: z.id, name: z.name }],
    });
  };

  const selectedPlan = plans.find((p: any) => String(p.id) === String(form.subscription_plan_id));

  return (
    <div className="fr-shell">
      <style dangerouslySetInnerHTML={{ __html: FRANCHISE_UI_CSS }} />
      <Sidebar activePath="/super-admin/franchise-onboarding" />
      <div className="fr-main">
        <TopBar title="Franchise Onboarding" subtitle="6-step enterprise franchise registration, KYC & tenant provisioning" />

        <main className="fr-body">
          <div className="fr-bc">
            <Link href="/">Home</Link><span>/</span><Link href="/franchise">Franchise</Link><span>/</span><span className="fr-bc-cur">Onboarding</span>
          </div>

          <div className="fr-welcome-card">
            <div>
              <h1 className="fr-h1">6-Step Franchise Onboarding</h1>
              <p className="fr-sub">Approve applications atomically to provision tenant, owner user, zones &amp; SaaS subscription</p>
            </div>
            <Link href="/franchise/list" className="fr-btn">Back to Directory</Link>
          </div>

          <div className="fr-card">
            <div className="fr-nav-tabs" style={{ marginBottom: 18 }}>
              {STEPS.map((label, i) => (
                <button key={label} type="button" onClick={() => setStep(i)} className={`fr-tab${step === i ? ' active' : ''}`}>
                  {i + 1}. {label}
                </button>
              ))}
            </div>

            {step === 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 12 }}>
                <input className="fr-input" placeholder="Franchise Name *" value={form.franchise_name} onChange={e => setForm({ ...form, franchise_name: e.target.value })} />
                <input className="fr-input" placeholder="Legal Business Name" value={form.legal_name} onChange={e => setForm({ ...form, legal_name: e.target.value })} />
                <input className="fr-input" placeholder="Business Type (LLP / Pvt Ltd)" value={form.business_type} onChange={e => setForm({ ...form, business_type: e.target.value })} />
                <input className="fr-input" placeholder="Registration / CIN Number" value={form.registration_number} onChange={e => setForm({ ...form, registration_number: e.target.value })} />
                <input className="fr-input" placeholder="GST Number (15 chars)" value={form.gst_number} onChange={e => setForm({ ...form, gst_number: e.target.value.toUpperCase() })} />
                <input className="fr-input" placeholder="PAN Number (10 chars)" value={form.pan_number} onChange={e => setForm({ ...form, pan_number: e.target.value.toUpperCase() })} />
                <input className="fr-input" placeholder="Business Email *" type="email" value={form.business_email} onChange={e => setForm({ ...form, business_email: e.target.value })} />
                <input className="fr-input" placeholder="Contact Number *" value={form.contact_number} onChange={e => setForm({ ...form, contact_number: e.target.value })} />
                <input className="fr-input" placeholder="Hub Address" value={form.hub_address} onChange={e => setForm({ ...form, hub_address: e.target.value })} />
                <input className="fr-input" placeholder="City" value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} />
                <input className="fr-input" placeholder="State" value={form.state} onChange={e => setForm({ ...form, state: e.target.value })} />
                <input className="fr-input" placeholder="Pincode" value={form.pincode} onChange={e => setForm({ ...form, pincode: e.target.value })} />
              </div>
            )}

            {step === 1 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 12 }}>
                <input className="fr-input" placeholder="Owner Full Name *" value={form.owner_name} onChange={e => setForm({ ...form, owner_name: e.target.value })} />
                <input className="fr-input" placeholder="Owner Email *" type="email" value={form.owner_email} onChange={e => setForm({ ...form, owner_email: e.target.value })} />
                <input className="fr-input" placeholder="Owner Mobile *" value={form.owner_mobile} onChange={e => setForm({ ...form, owner_mobile: e.target.value })} />
                <input className="fr-input" placeholder="Alternate Mobile" value={form.owner_alternate_mobile} onChange={e => setForm({ ...form, owner_alternate_mobile: e.target.value })} />
                <input className="fr-input" placeholder="Owner Residential Address" value={form.owner_address} onChange={e => setForm({ ...form, owner_address: e.target.value })} />
                <select className="fr-select" value={form.owner_kyc_status} onChange={e => setForm({ ...form, owner_kyc_status: e.target.value })}>
                  <option value="Verified">KYC Verified</option>
                  <option value="Pending">KYC Pending</option>
                </select>
              </div>
            )}

            {step === 2 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                {zones.map((z: any) => {
                  const checked = form.selected_zones.some((s: any) => s.name === z.name);
                  return (
                    <button key={z.id || z.name} type="button" onClick={() => toggleZone(z)} className={`fr-btn${checked ? ' fr-btn-primary' : ''}`}>
                      {checked ? '✓ ' : ''}{z.name} ({z.city || 'Zone'})
                    </button>
                  );
                })}
              </div>
            )}

            {step === 3 && (
              <div>
                <div style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
                  {(['monthly', 'annual'] as const).map(c => (
                    <button key={c} type="button" onClick={() => setForm({ ...form, billing_cycle: c })} className={`fr-btn${form.billing_cycle === c ? ' fr-btn-primary' : ''}`}>
                      {c === 'monthly' ? 'Monthly Billing' : 'Annual Billing'}
                    </button>
                  ))}
                </div>
                <div className="fr-charts-grid">
                  {plans.map((p: any) => {
                    const active = String(form.subscription_plan_id) === String(p.id);
                    const price = form.billing_cycle === 'annual' ? p.annual_price : p.monthly_price;
                    return (
                      <div key={p.id} onClick={() => setForm({ ...form, subscription_plan_id: String(p.id) })} className="fr-card" style={{ cursor: 'pointer', borderColor: active ? '#2A195C' : '#E2E8F0', background: active ? '#FAF5FF' : '#FFF' }}>
                        <div style={{ fontWeight: 800, fontSize: 15, color: '#2A195C' }}>{p.name}</div>
                        <div className="fr-mono" style={{ fontSize: 22, fontWeight: 800, margin: '6px 0' }}>₹{Number(price || 0).toLocaleString('en-IN')} <span style={{ fontSize: 12, color: '#64748B' }}>/{form.billing_cycle}</span></div>
                        <div style={{ fontSize: 12, color: '#475569' }}>Up to {p.vehicle_limit} EVs • {p.user_limit} Users • {p.zone_limit} Zones</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 4 && (
              <div style={{ display: 'grid', gap: 10 }}>
                {['Business Registration', 'GST Certificate', 'PAN Document', 'Owner Identity Proof', 'Signed Franchise Agreement'].map(docType => (
                  <div key={docType} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderRadius: 10, border: '1.5px solid #E2E8F0', background: '#F8FAFC' }}>
                    <span style={{ fontWeight: 700, fontSize: 13 }}>{docType}</span>
                    <input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={e => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setForm((prev: any) => ({
                        ...prev,
                        documents: [...prev.documents.filter((d: any) => d.type !== docType), { type: docType, fileName: f.name, sizeKb: Math.round(f.size / 1024) }],
                      }));
                    }} />
                  </div>
                ))}
              </div>
            )}

            {step === 5 && (
              <div style={{ display: 'grid', gap: 8, fontSize: 13, background: '#F8FAFC', padding: 16, borderRadius: 12, border: '1.5px solid #E2E8F0' }}>
                <div><strong>Franchise:</strong> {form.franchise_name} ({form.city}, {form.state})</div>
                <div><strong>GST / PAN:</strong> {form.gst_number || '—'} / {form.pan_number || '—'}</div>
                <div><strong>Owner:</strong> {form.owner_name} ({form.owner_email} • {form.owner_mobile})</div>
                <div><strong>Zones:</strong> {form.selected_zones.map((z: any) => z.name).join(', ') || 'None'}</div>
                <div><strong>Plan:</strong> {selectedPlan?.name || 'Growth'} ({form.billing_cycle})</div>
                <div><strong>Documents Attached:</strong> {form.documents.length} file(s)</div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 18 }}>
              <button type="button" className="fr-btn" disabled={step === 0} onClick={() => setStep(s => Math.max(0, s - 1))}>← Previous</button>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" className="fr-btn" disabled={saving} onClick={() => handleSubmitApplication(false)}>Save Draft</button>
                {step < STEPS.length - 1 ? (
                  <button type="button" className="fr-btn fr-btn-primary" onClick={() => { const err = validateStep(); if (err) showToast(false, err); else setStep(s => s + 1); }}>Next Step →</button>
                ) : (
                  <button type="button" className="fr-btn fr-btn-success" disabled={saving} onClick={() => handleSubmitApplication(true)}>{saving ? 'Submitting...' : 'Submit Application'}</button>
                )}
              </div>
            </div>
          </div>

          <div className="fr-tcard">
            <div className="fr-tcard-hdr">
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, fontFamily: "'Outfit', sans-serif" }}>Onboarding Applications Queue</h3>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="fr-dt">
                <thead>
                  <tr><th>App No</th><th>Franchise</th><th>Owner</th><th>Date</th><th>Status</th><th style={{ textAlign: 'right' }}>Review Actions</th></tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={6} style={{ padding: 24, textAlign: 'center', color: '#64748B' }}>Loading applications...</td></tr>
                  ) : apps.length === 0 ? (
                    <tr><td colSpan={6} style={{ padding: 24, textAlign: 'center', color: '#64748B' }}>No onboarding applications yet.</td></tr>
                  ) : apps.map(a => (
                    <tr key={a.id}>
                      <td className="fr-mono" style={{ color: '#2A195C' }}>{a.application_no}</td>
                      <td><strong>{a.franchise_name}</strong></td>
                      <td>{a.owner_name} ({a.owner_mobile || a.contact_number})</td>
                      <td className="fr-mono">{formatDateDDMMYYYY(a.created_at)}</td>
                      <td><span className={`fr-badge ${a.status === 'Approved' ? 'fr-badge-active' : a.status === 'Rejected' ? 'fr-badge-danger' : 'fr-badge-purple'}`}>{a.status}</span></td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {a.status !== 'Approved' && (
                          <>
                            <button onClick={() => handleReviewAction(a.id, 'approve')} className="fr-btn fr-btn-success" style={{ padding: '5px 10px', fontSize: 11.5, marginRight: 6 }}>Approve &amp; Activate</button>
                            <button onClick={() => handleReviewAction(a.id, 'reject')} className="fr-btn fr-btn-danger" style={{ padding: '5px 10px', fontSize: 11.5 }}>Reject</button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {toast && <div className={`fr-toast ${toast.ok ? 'fr-toast-ok' : 'fr-toast-err'}`}>{toast.msg}</div>}
        </main>
      </div>
    </div>
  );
}
