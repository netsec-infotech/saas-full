'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import FranchiseShell from '@/components/franchise/FranchiseShell';
import { api } from '@/lib/api';

const FRANCHISE_ROLES = ['Franchise Manager', 'Franchise Admin', 'Zone Manager', 'Employee', 'Form Attendant', 'Maintenance Technician', 'Finance Accountant'];

export default function FranchiseUsersPage() {
  const params = useParams();
  const id = String(params?.id || '');
  const [users, setUsers] = useState<any[]>([]);
  const [form, setForm] = useState({ name: '', email: '', mobile: '', role: 'Employee', zone: '', password: '' });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const loadUsers = useCallback(async () => {
    try {
      const res = await api.get(`/franchises/${encodeURIComponent(id)}/users`);
      setUsers(res.data || []);
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || 'Failed to load users.' });
    }
  }, [id]);

  useEffect(() => {
    if (id) loadUsers();
  }, [id, loadUsers]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post(`/franchises/${encodeURIComponent(id)}/users`, form);
      setMsg({ ok: true, text: 'Franchise user added.' });
      setForm({ name: '', email: '', mobile: '', role: 'Employee', zone: '', password: '' });
      loadUsers();
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || 'Failed to add user.' });
    }
  };

  const toggleStatus = async (u: any) => {
    const next = u.status === 'Active' ? 'Inactive' : 'Active';
    try {
      await api.patch(`/franchises/${encodeURIComponent(id)}/users/${u.id}`, { status: next });
      loadUsers();
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || 'Failed to update user.' });
    }
  };

  return (
    <FranchiseShell id={id} activeSection="users">
      {(franchise) => (
        <div style={{ display: 'grid', gap: 18 }}>
          {msg && (
            <div style={{ padding: '11px 15px', borderRadius: 10, fontSize: 13, fontWeight: 700, background: msg.ok ? '#ECFDF5' : '#FEF2F2', color: msg.ok ? '#047857' : '#991B1B', border: `1px solid ${msg.ok ? '#A7F3D0' : '#FECACA'}` }}>
              {msg.text}
            </div>
          )}

          <form onSubmit={handleAdd} style={{ background: '#FFF', border: '1px solid #E2E8F0', borderRadius: 14, padding: 18, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
            <input required placeholder="Full Name *" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #E2E8F0' }} />
            <input required type="email" placeholder="Email *" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #E2E8F0' }} />
            <input placeholder="Mobile" value={form.mobile} onChange={e => setForm({ ...form, mobile: e.target.value })} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #E2E8F0' }} />
            <select value={form.role} onChange={e => setForm({ ...form, role: e.target.value })} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #E2E8F0' }}>
              {FRANCHISE_ROLES.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
            <input placeholder={`Zone (${franchise.zone || 'Default'})`} value={form.zone} onChange={e => setForm({ ...form, zone: e.target.value })} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #E2E8F0' }} />
            <input type="password" placeholder="Initial Password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #E2E8F0' }} />
            <button type="submit" style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: '#2A195C', color: '#FFF', fontWeight: 700, cursor: 'pointer' }}>+ Add Staff</button>
          </form>

          <div style={{ background: '#FFF', border: '1px solid #E2E8F0', borderRadius: 14, padding: 18 }}>
            <h3 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 800 }}>Franchise Users &amp; Staff ({users.length})</h3>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', textAlign: 'left', color: '#64748B', fontSize: 11.5 }}>
                  <th style={{ padding: 10 }}>Name</th>
                  <th style={{ padding: 10 }}>Email / Mobile</th>
                  <th style={{ padding: 10 }}>Role</th>
                  <th style={{ padding: 10 }}>Zone</th>
                  <th style={{ padding: 10 }}>Status</th>
                  <th style={{ padding: 10, textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                    <td style={{ padding: 10, fontWeight: 700 }}>{u.name}</td>
                    <td style={{ padding: 10 }}>{u.email} • {u.mobile || '—'}</td>
                    <td style={{ padding: 10 }}>{u.role}</td>
                    <td style={{ padding: 10 }}>{u.zone || '—'}</td>
                    <td style={{ padding: 10 }}>
                      <span style={{ padding: '3px 9px', borderRadius: 999, fontSize: 11, fontWeight: 700, background: u.status === 'Active' ? '#ECFDF5' : '#FEF2F2', color: u.status === 'Active' ? '#047857' : '#B91C1C' }}>
                        {u.status}
                      </span>
                    </td>
                    <td style={{ padding: 10, textAlign: 'right' }}>
                      <button onClick={() => toggleStatus(u)} style={{ padding: '4px 10px', borderRadius: 6, border: '1px solid #E2E8F0', background: '#FFF', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>
                        {u.status === 'Active' ? 'Deactivate' : 'Activate'}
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
