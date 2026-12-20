'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import FranchiseShell from '@/components/franchise/FranchiseShell';
import { api } from '@/lib/api';
import { formatDateDDMMYYYY } from '@/utils/dateFormat';

export default function FranchiseVehiclesPage() {
  const params = useParams();
  const id = String(params?.id || '');
  const [assigned, setAssigned] = useState<any[]>([]);
  const [available, setAvailable] = useState<any[]>([]);
  const [allFranchises, setAllFranchises] = useState<any[]>([]);
  const [selectedVeh, setSelectedVeh] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [vRes, fRes] = await Promise.all([
        api.get(`/franchises/${encodeURIComponent(id)}/vehicles`),
        api.get('/franchises').catch(() => ({ data: [] })),
      ]);
      setAssigned(vRes.data?.assigned || []);
      setAvailable(vRes.data?.available || []);
      setAllFranchises(fRes.data || []);
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || 'Failed to load vehicles.' });
    }
  }, [id]);

  useEffect(() => {
    if (id) loadData();
  }, [id, loadData]);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVeh) return;
    try {
      await api.post(`/franchises/${encodeURIComponent(id)}/vehicles`, { vehicle_code: selectedVeh });
      setMsg({ ok: true, text: `Vehicle ${selectedVeh} allocated.` });
      setSelectedVeh('');
      loadData();
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || 'Allocation failed.' });
    }
  };

  const handleRemove = async (vehId: string, code: string) => {
    if (!confirm(`Remove vehicle ${code} allocation?`)) return;
    try {
      await api.delete(`/franchises/${encodeURIComponent(id)}/vehicles/${encodeURIComponent(vehId)}`);
      setMsg({ ok: true, text: `Vehicle ${code} unassigned.` });
      loadData();
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || 'Failed to remove vehicle.' });
    }
  };

  const handleTransfer = async (vehId: string, code: string) => {
    const target = prompt(`Enter target Franchise ID or Code to transfer ${code}:\n` + allFranchises.filter(f => f.id !== id).map(f => `${f.code} (${f.name})`).join('\n'));
    if (!target) return;
    const match = allFranchises.find(f => f.code.toLowerCase() === target.trim().toLowerCase() || f.id === target.trim());
    try {
      await api.post(`/franchises/${encodeURIComponent(id)}/vehicles/${encodeURIComponent(vehId)}/transfer`, {
        target_franchise_id: match?.id || target.trim(),
        reason: 'Operational fleet rebalancing',
      });
      setMsg({ ok: true, text: `Vehicle ${code} transferred.` });
      loadData();
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || 'Transfer failed.' });
    }
  };

  return (
    <FranchiseShell id={id} activeSection="vehicles">
      {() => (
        <div style={{ display: 'grid', gap: 18 }}>
          {msg && (
            <div style={{ padding: '11px 15px', borderRadius: 10, fontSize: 13, fontWeight: 700, background: msg.ok ? '#ECFDF5' : '#FEF2F2', color: msg.ok ? '#047857' : '#991B1B', border: `1px solid ${msg.ok ? '#A7F3D0' : '#FECACA'}` }}>
              {msg.text}
            </div>
          )}

          <form onSubmit={handleAssign} style={{ background: '#FFF', border: '1px solid #E2E8F0', borderRadius: 14, padding: 18, display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <select value={selectedVeh} onChange={e => setSelectedVeh(e.target.value)} style={{ padding: '9px 12px', borderRadius: 8, border: '1px solid #E2E8F0', minWidth: 280, fontSize: 13 }}>
              <option value="">Select Available Vehicle to Allocate...</option>
              {available.map(v => (
                <option key={v.id} value={v.code}>
                  {v.code} • {v.evegah_model_name || 'EV'} ({v.vehicle_status}) {v.franchise_name ? `[${v.franchise_name}]` : ''}
                </option>
              ))}
            </select>
            <button type="submit" style={{ padding: '9px 16px', borderRadius: 8, border: 'none', background: '#2A195C', color: '#FFF', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
              Allocate Vehicle
            </button>
          </form>

          <div style={{ background: '#FFF', border: '1px solid #E2E8F0', borderRadius: 14, padding: 18 }}>
            <h3 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 800 }}>Allocated Fleet ({assigned.length})</h3>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                <thead>
                  <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', textAlign: 'left', color: '#64748B', fontSize: 11 }}>
                    <th style={{ padding: 10 }}>Vehicle ID</th>
                    <th style={{ padding: 10 }}>Model</th>
                    <th style={{ padding: 10 }}>Zone</th>
                    <th style={{ padding: 10 }}>Status</th>
                    <th style={{ padding: 10 }}>Battery</th>
                    <th style={{ padding: 10 }}>Current Rider</th>
                    <th style={{ padding: 10 }}>Deployed</th>
                    <th style={{ padding: 10, textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {assigned.map(v => (
                    <tr key={v.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: 10, fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, color: '#2A195C' }}>{v.code}</td>
                      <td style={{ padding: 10 }}>{v.evegah_model_name || v.vehicle_model || '—'}</td>
                      <td style={{ padding: 10 }}>{v.zone || '—'}</td>
                      <td style={{ padding: 10 }}>{v.vehicle_status}</td>
                      <td style={{ padding: 10, fontFamily: "'JetBrains Mono', monospace" }}>{v.battery_id || '—'} ({v.battery_pct ?? '--'}%)</td>
                      <td style={{ padding: 10 }}>{v.renter_name || '—'}</td>
                      <td style={{ padding: 10, fontFamily: "'JetBrains Mono', monospace" }}>{formatDateDDMMYYYY(v.deployment_date)}</td>
                      <td style={{ padding: 10, textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <button onClick={() => handleTransfer(v.id, v.code)} style={{ padding: '4px 9px', borderRadius: 6, border: '1px solid #E2E8F0', background: '#FFF', fontWeight: 700, fontSize: 11.5, marginRight: 6, cursor: 'pointer' }}>Transfer</button>
                        <button onClick={() => handleRemove(v.id, v.code)} style={{ padding: '4px 9px', borderRadius: 6, border: '1px solid #FECACA', background: '#FEF2F2', color: '#B91C1C', fontWeight: 700, fontSize: 11.5, cursor: 'pointer' }}>Remove</button>
                      </td>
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
