'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import FranchiseShell from '@/components/franchise/FranchiseShell';
import { api } from '@/lib/api';
import { formatDateDDMMYYYY } from '@/utils/dateFormat';

export default function FranchiseBillingPage() {
  const params = useParams();
  const id = String(params?.id || '');
  const [invoices, setInvoices] = useState<any[]>([]);
  const [subtotal, setSubtotal] = useState('24999');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const loadInvoices = useCallback(async () => {
    try {
      const res = await api.get(`/franchises/${encodeURIComponent(id)}/invoices`);
      setInvoices(res.data || []);
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || 'Failed to load invoices.' });
    }
  }, [id]);

  useEffect(() => {
    if (id) loadInvoices();
  }, [id, loadInvoices]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post(`/franchises/${encodeURIComponent(id)}/invoices`, {
        subtotal: parseFloat(subtotal),
        idempotency_key: `inv-${id}-${Date.now()}`,
      });
      setMsg({ ok: true, text: 'Subscription tax invoice generated.' });
      loadInvoices();
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || 'Failed to generate invoice.' });
    }
  };

  const openPdf = (invoiceId: number) => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
    const token = typeof window !== 'undefined' ? localStorage.getItem('evegah_token') : '';
    fetch(`${apiUrl}/franchises/${encodeURIComponent(id)}/invoices/${invoiceId}/pdf`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then(r => r.text())
      .then(html => {
        const w = window.open('', '_blank');
        if (w) { w.document.write(html); w.document.close(); }
      })
      .catch(() => {});
  };

  return (
    <FranchiseShell id={id} activeSection="billing">
      {() => (
        <div style={{ display: 'grid', gap: 18 }}>
          {msg && (
            <div style={{ padding: '11px 15px', borderRadius: 10, fontSize: 13, fontWeight: 700, background: msg.ok ? '#ECFDF5' : '#FEF2F2', color: msg.ok ? '#047857' : '#991B1B', border: `1px solid ${msg.ok ? '#A7F3D0' : '#FECACA'}` }}>
              {msg.text}
            </div>
          )}

          <form onSubmit={handleGenerate} style={{ background: '#FFF', border: '1px solid #E2E8F0', borderRadius: 14, padding: 18, display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
            <label style={{ fontSize: 13, fontWeight: 700 }}>Subtotal (₹ excl. 18% GST):</label>
            <input required type="number" min="1" value={subtotal} onChange={e => setSubtotal(e.target.value)} style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #E2E8F0', width: 160 }} />
            <button type="submit" style={{ padding: '9px 16px', borderRadius: 8, border: 'none', background: '#2A195C', color: '#FFF', fontWeight: 700, cursor: 'pointer' }}>
              Generate Invoice
            </button>
          </form>

          <div style={{ background: '#FFF', border: '1px solid #E2E8F0', borderRadius: 14, padding: 18 }}>
            <h3 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 800 }}>Invoices ({invoices.length})</h3>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', textAlign: 'left', color: '#64748B', fontSize: 11.5 }}>
                  <th style={{ padding: 10 }}>Invoice #</th>
                  <th style={{ padding: 10 }}>Subtotal</th>
                  <th style={{ padding: 10 }}>GST (18%)</th>
                  <th style={{ padding: 10 }}>Total</th>
                  <th style={{ padding: 10 }}>Due Date</th>
                  <th style={{ padding: 10 }}>Status</th>
                  <th style={{ padding: 10, textAlign: 'right' }}>PDF</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map(inv => (
                  <tr key={inv.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                    <td style={{ padding: 10, fontFamily: "'JetBrains Mono', monospace", fontWeight: 700 }}>{inv.invoice_number}</td>
                    <td style={{ padding: 10, fontFamily: "'JetBrains Mono', monospace" }}>₹{Number(inv.subtotal).toFixed(2)}</td>
                    <td style={{ padding: 10, fontFamily: "'JetBrains Mono', monospace" }}>₹{Number(inv.tax_amount).toFixed(2)}</td>
                    <td style={{ padding: 10, fontFamily: "'JetBrains Mono', monospace", fontWeight: 700 }}>₹{Number(inv.total_amount).toFixed(2)}</td>
                    <td style={{ padding: 10, fontFamily: "'JetBrains Mono', monospace" }}>{formatDateDDMMYYYY(inv.due_date)}</td>
                    <td style={{ padding: 10 }}>{inv.status}</td>
                    <td style={{ padding: 10, textAlign: 'right' }}>
                      <button onClick={() => openPdf(inv.id)} style={{ padding: '5px 10px', borderRadius: 6, border: '1px solid #E2E8F0', background: '#FFF', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>
                        View / Print PDF
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </FranchiseShell>
  );
}
