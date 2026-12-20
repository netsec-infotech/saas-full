'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import FranchiseShell from '@/components/franchise/FranchiseShell';
import { api } from '@/lib/api';

export default function FranchiseWhiteLabelPage() {
  const params = useParams();
  const id = String(params?.id || '');
  const [form, setForm] = useState<any>({
    display_name: '',
    custom_domain: '',
    primary_color: '#2A195C',
    secondary_color: '#111827',
    background_color: '#F8FAFC',
    contact_email: '',
    contact_phone: '',
    address: '',
    footer_text: '',
    domain_verified: false,
  });
  const [verifyInfo, setVerifyInfo] = useState<any>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const loadConfig = useCallback(async () => {
    try {
      const res = await api.get(`/franchises/${encodeURIComponent(id)}/white-label`);
      if (res.data) setForm((prev: any) => ({ ...prev, ...res.data }));
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || 'Failed to load white-label settings.' });
    }
  }, [id]);

  useEffect(() => {
    if (id) loadConfig();
  }, [id, loadConfig]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      const res = await api.patch(`/franchises/${encodeURIComponent(id)}/white-label`, form);
      setForm((prev: any) => ({ ...prev, ...res.data }));
      setMsg({ ok: true, text: 'White-label branding saved to PostgreSQL.' });
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || 'Failed to save branding.' });
    }
  };

  const handleVerifyDomain = async () => {
    try {
      const res = await api.post(`/franchises/${encodeURIComponent(id)}/white-label/verify-domain`, { custom_domain: form.custom_domain });
      setVerifyInfo(res.data);
      loadConfig();
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || 'Domain verification check failed.' });
    }
  };

  return (
    <FranchiseShell id={id} activeSection="white-label">
      {() => (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 18 }}>
          <form onSubmit={handleSave} style={{ background: '#FFF', border: '1px solid #E2E8F0', borderRadius: 14, padding: 20, display: 'grid', gap: 12 }}>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>Tenant Branding &amp; Custom Domain</h3>
            {msg && (
              <div style={{ padding: '10px 12px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, background: msg.ok ? '#ECFDF5' : '#FEF2F2', color: msg.ok ? '#047857' : '#991B1B' }}>
                {msg.text}
              </div>
            )}
            <input placeholder="Franchise Display Name" value={form.display_name || ''} onChange={e => setForm({ ...form, display_name: e.target.value })} style={{ padding: '9px 12px', borderRadius: 8, border: '1px solid #E2E8F0' }} />
            <div style={{ display: 'flex', gap: 8 }}>
              <input placeholder="Custom Domain (e.g. hub.myfranchise.in)" value={form.custom_domain || ''} onChange={e => setForm({ ...form, custom_domain: e.target.value })} style={{ flex: 1, padding: '9px 12px', borderRadius: 8, border: '1px solid #E2E8F0' }} />
              <button type="button" onClick={handleVerifyDomain} style={{ padding: '9px 12px', borderRadius: 8, border: '1px solid #2A195C', background: '#EEF2FF', color: '#2A195C', fontWeight: 700, cursor: 'pointer' }}>
                Verify DNS
              </button>
            </div>
            {verifyInfo && (
              <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 8, padding: 10, fontSize: 12 }}>
                <div><strong>Status:</strong> {verifyInfo.domain_verified ? 'Verified' : 'Pending DNS TXT'}</div>
                <div><strong>TXT Record:</strong> <code>{verifyInfo.verification_txt_record}</code></div>
                <div><strong>CNAME Target:</strong> <code>{verifyInfo.cname_target}</code></div>
              </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              <label style={{ fontSize: 12 }}>Primary <input type="color" value={form.primary_color || '#2A195C'} onChange={e => setForm({ ...form, primary_color: e.target.value })} style={{ width: '100%' }} /></label>
              <label style={{ fontSize: 12 }}>Secondary <input type="color" value={form.secondary_color || '#111827'} onChange={e => setForm({ ...form, secondary_color: e.target.value })} style={{ width: '100%' }} /></label>
              <label style={{ fontSize: 12 }}>Background <input type="color" value={form.background_color || '#F8FAFC'} onChange={e => setForm({ ...form, background_color: e.target.value })} style={{ width: '100%' }} /></label>
            </div>
            <input placeholder="Contact Email" value={form.contact_email || ''} onChange={e => setForm({ ...form, contact_email: e.target.value })} style={{ padding: '9px 12px', borderRadius: 8, border: '1px solid #E2E8F0' }} />
            <input placeholder="Contact Phone" value={form.contact_phone || ''} onChange={e => setForm({ ...form, contact_phone: e.target.value })} style={{ padding: '9px 12px', borderRadius: 8, border: '1px solid #E2E8F0' }} />
            <input placeholder="Footer Text" value={form.footer_text || ''} onChange={e => setForm({ ...form, footer_text: e.target.value })} style={{ padding: '9px 12px', borderRadius: 8, border: '1px solid #E2E8F0' }} />
            <button type="submit" style={{ padding: '10px 16px', borderRadius: 8, border: 'none', background: '#2A195C', color: '#FFF', fontWeight: 700, cursor: 'pointer' }}>
              Save Branding
            </button>
          </form>

          {/* Live Preview */}
          <div style={{ background: form.background_color || '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 14, padding: 20 }}>
            <div style={{ background: form.primary_color || '#2A195C', color: '#FFF', padding: 16, borderRadius: 10, marginBottom: 16 }}>
              <div style={{ fontSize: 17, fontWeight: 800 }}>{form.display_name || 'Franchise Portal Preview'}</div>
              <div style={{ fontSize: 12, opacity: 0.85 }}>{form.custom_domain || 'portal.evegah.cloud'}</div>
            </div>
            <div style={{ background: '#FFF', border: '1px solid #E2E8F0', borderRadius: 10, padding: 16, color: form.secondary_color || '#111827', fontSize: 13 }}>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>Live Portal Theme Preview</div>
              <div style={{ color: '#64748B' }}>Support: {form.contact_email || 'support@evegah.cloud'} • {form.contact_phone || '—'}</div>
              <div style={{ marginTop: 12, fontSize: 11.5, color: '#64748B', borderTop: '1px solid #F1F5F9', paddingTop: 8 }}>{form.footer_text || '© Evegah Mobility'}</div>
            </div>
          </div>
        </div>
      )}
    </FranchiseShell>
  );
}
