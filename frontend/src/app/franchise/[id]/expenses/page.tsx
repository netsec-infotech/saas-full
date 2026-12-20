'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import FranchiseShell from '@/components/franchise/FranchiseShell';
import { api } from '@/lib/api';
import { formatDateDDMMYYYY } from '@/utils/dateFormat';

const CATEGORIES = ['Employee Salaries', 'Office Rent', 'Electricity', 'Vehicle Maintenance', 'Battery Maintenance', 'Marketing', 'Operations', 'Logistics', 'Other'];

export default function FranchiseExpensesPage() {
  const params = useParams();
  const id = String(params?.id || '');
  const [expenses, setExpenses] = useState<any[]>([]);
  const [form, setForm] = useState({ category: 'Operations', title: '', vendor: '', amount: '', expense_date: '', invoice_number: '', description: '' });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const loadExpenses = useCallback(async () => {
    try {
      const res = await api.get(`/franchises/${encodeURIComponent(id)}/expenses`);
      setExpenses(res.data || []);
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || 'Failed to load expenses.' });
    }
  }, [id]);

  useEffect(() => {
    if (id) loadExpenses();
  }, [id, loadExpenses]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post(`/franchises/${encodeURIComponent(id)}/expenses`, form);
      setMsg({ ok: true, text: 'Expense submitted for approval.' });
      setForm({ category: 'Operations', title: '', vendor: '', amount: '', expense_date: '', invoice_number: '', description: '' });
      loadExpenses();
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || 'Failed to submit expense.' });
    }
  };

  const handleAction = async (expId: string, act: 'approve' | 'reject') => {
    try {
      await api.post(`/franchises/${encodeURIComponent(id)}/expenses/${expId}/${act}`, {});
      setMsg({ ok: true, text: `Expense ${act}d.` });
      loadExpenses();
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || `Failed to ${act} expense.` });
    }
  };

  return (
    <FranchiseShell id={id} activeSection="expenses">
      {() => (
        <div style={{ display: 'grid', gap: 18 }}>
          {msg && (
            <div style={{ padding: '11px 15px', borderRadius: 10, fontSize: 13, fontWeight: 700, background: msg.ok ? '#ECFDF5' : '#FEF2F2', color: msg.ok ? '#047857' : '#991B1B', border: `1px solid ${msg.ok ? '#A7F3D0' : '#FECACA'}` }}>
              {msg.text}
            </div>
          )}

          <form onSubmit={handleCreate} style={{ background: '#FFF', border: '1px solid #E2E8F0', borderRadius: 14, padding: 18, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
            <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #E2E8F0' }}>
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <input required placeholder="Expense Title *" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #E2E8F0' }} />
            <input required type="number" min="1" step="0.01" placeholder="Amount (₹) *" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #E2E8F0' }} />
            <input placeholder="Vendor" value={form.vendor} onChange={e => setForm({ ...form, vendor: e.target.value })} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #E2E8F0' }} />
            <input type="date" value={form.expense_date} onChange={e => setForm({ ...form, expense_date: e.target.value })} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #E2E8F0' }} />
            <input placeholder="Invoice No" value={form.invoice_number} onChange={e => setForm({ ...form, invoice_number: e.target.value })} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #E2E8F0' }} />
            <button type="submit" style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: '#2A195C', color: '#FFF', fontWeight: 700, cursor: 'pointer' }}>+ Add Expense</button>
          </form>

          <div style={{ background: '#FFF', border: '1px solid #E2E8F0', borderRadius: 14, padding: 18 }}>
            <h3 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 800 }}>Franchise Expenses ({expenses.length})</h3>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
              <thead>
                <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', textAlign: 'left', color: '#64748B', fontSize: 11 }}>
                  <th style={{ padding: 10 }}>Date</th>
                  <th style={{ padding: 10 }}>Category</th>
                  <th style={{ padding: 10 }}>Title &amp; Vendor</th>
                  <th style={{ padding: 10 }}>Amount</th>
                  <th style={{ padding: 10 }}>Status</th>
                  <th style={{ padding: 10, textAlign: 'right' }}>Approval</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map(ex => (
                  <tr key={ex.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                    <td style={{ padding: 10, fontFamily: "'JetBrains Mono', monospace" }}>{formatDateDDMMYYYY(ex.expense_date)}</td>
                    <td style={{ padding: 10 }}>{ex.category}</td>
                    <td style={{ padding: 10 }}><strong>{ex.title}</strong> {ex.vendor ? `(${ex.vendor})` : ''}</td>
                    <td style={{ padding: 10, fontFamily: "'JetBrains Mono', monospace", fontWeight: 700 }}>₹{Number(ex.amount || 0).toFixed(2)}</td>
                    <td style={{ padding: 10 }}>{ex.approval_status || ex.status || 'Pending'}</td>
                    <td style={{ padding: 10, textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {(ex.approval_status || 'Pending') === 'Pending' && (
                        <>
                          <button onClick={() => handleAction(ex.id, 'approve')} style={{ padding: '4px 9px', borderRadius: 6, border: 'none', background: '#047857', color: '#FFF', fontWeight: 700, fontSize: 11.5, marginRight: 6, cursor: 'pointer' }}>Approve</button>
                          <button onClick={() => handleAction(ex.id, 'reject')} style={{ padding: '4px 9px', borderRadius: 6, border: '1px solid #FECACA', background: '#FEF2F2', color: '#B91C1C', fontWeight: 700, fontSize: 11.5, cursor: 'pointer' }}>Reject</button>
                        </>
                      )}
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
