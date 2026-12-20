'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import FranchiseShell from '@/components/franchise/FranchiseShell';
import { api } from '@/lib/api';
import { formatDateTimeDDMMYYYY } from '@/utils/dateFormat';

export default function FranchiseFinancePage() {
  const params = useParams();
  const id = String(params?.id || '');
  const [fin, setFin] = useState<any>(null);
  const [txs, setTxs] = useState<any[]>([]);

  useEffect(() => {
    if (!id) return;
    api.get(`/franchises/${encodeURIComponent(id)}/finance`).then(r => setFin(r.data)).catch(() => {});
    api.get(`/franchises/${encodeURIComponent(id)}/transactions`).then(r => setTxs(r.data || [])).catch(() => {});
  }, [id]);

  return (
    <FranchiseShell id={id} activeSection="finance">
      {() => (
        <div style={{ display: 'grid', gap: 18 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 14 }}>
            {[
              { l: 'Verified Collection', v: fin?.verifiedPaymentCollection || 0, c: '#047857' },
              { l: 'Rental Collection', v: fin?.rentalCollection || 0, c: '#2A195C' },
              { l: 'Deposits Held (Not Revenue)', v: fin?.depositsReceived || 0, c: '#1D4ED8' },
              { l: 'Refunds Issued', v: fin?.refunds || 0, c: '#B45309' },
              { l: 'Operational Expenses', v: fin?.operationalExpenses || 0, c: '#DC2626' },
              { l: 'Maintenance Expenses', v: fin?.maintenanceExpenses || 0, c: '#DC2626' },
              { l: 'Subscription Charges', v: fin?.subscriptionCharges || 0, c: '#111827' },
              { l: 'Outstanding Invoices', v: fin?.outstandingInvoices || 0, c: '#B91C1C' },
            ].map(k => (
              <div key={k.l} style={{ background: '#FFF', border: '1px solid #E2E8F0', borderRadius: 12, padding: 16 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>{k.l}</div>
                <div style={{ fontSize: 21, fontWeight: 800, color: k.c, marginTop: 6, fontFamily: "'JetBrains Mono', monospace" }}>
                  ₹{Number(k.v).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
              </div>
            ))}
          </div>

          <div style={{ background: '#FFF', border: '1px solid #E2E8F0', borderRadius: 14, padding: 18 }}>
            <h3 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 800 }}>Read-Only Financial Transaction Ledger ({txs.length})</h3>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                <thead>
                  <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', textAlign: 'left', color: '#64748B', fontSize: 11 }}>
                    <th style={{ padding: 10 }}>Ref ID</th>
                    <th style={{ padding: 10 }}>Rider</th>
                    <th style={{ padding: 10 }}>Method</th>
                    <th style={{ padding: 10 }}>Rent</th>
                    <th style={{ padding: 10 }}>Deposit</th>
                    <th style={{ padding: 10 }}>Payment Status</th>
                    <th style={{ padding: 10 }}>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {txs.map((t, i) => (
                    <tr key={i} style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: 10, fontFamily: "'JetBrains Mono', monospace", fontWeight: 700 }}>{t.reference_id}</td>
                      <td style={{ padding: 10 }}>{t.rider_name} ({t.mobile})</td>
                      <td style={{ padding: 10 }}>{t.payment_method || 'Cash'}</td>
                      <td style={{ padding: 10, fontFamily: "'JetBrains Mono', monospace" }}>₹{Number(t.rent_amount || 0).toFixed(2)}</td>
                      <td style={{ padding: 10, fontFamily: "'JetBrains Mono', monospace" }}>₹{Number(t.deposit_amount || 0).toFixed(2)}</td>
                      <td style={{ padding: 10 }}>{t.payment_status || 'Paid'}</td>
                      <td style={{ padding: 10, fontFamily: "'JetBrains Mono', monospace" }}>{formatDateTimeDDMMYYYY(t.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </FranchiseShell>
  );
}
