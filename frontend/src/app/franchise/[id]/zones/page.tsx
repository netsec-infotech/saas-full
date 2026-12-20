'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import FranchiseShell from '@/components/franchise/FranchiseShell';
import { api } from '@/lib/api';

export default function FranchiseZonesPage() {
  const params = useParams();
  const id = String(params?.id || '');
  const [assigned, setAssigned] = useState<any[]>([]);
  const [available, setAvailable] = useState<any[]>([]);
  const [selectedZone, setSelectedZone] = useState('');
  const [isPrimary, setIsPrimary] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const loadZones = useCallback(async () => {
    try {
      const res = await api.get(`/franchises/${encodeURIComponent(id)}/zones`);
      setAssigned(res.data?.assigned || []);
      setAvailable(res.data?.available || []);
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || 'Failed to load zones.' });
    }
  }, [id]);

  useEffect(() => {
    if (id) loadZones();
  }, [id, loadZones]);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedZone) return;
    setMsg(null);
    try {
      await api.post(`/franchises/${encodeURIComponent(id)}/zones`, { zone_name: selectedZone, is_primary: isPrimary });
      setMsg({ ok: true, text: `Zone "${selectedZone}" assigned.` });
      setSelectedZone('');
      setIsPrimary(false);
      loadZones();
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || 'Zone assignment failed.' });
    }
  };

  const handleRemove = async (zoneAssignId: number, name: string) => {
    if (!confirm(`Remove zone "${name}" from this franchise? Historical rentals will be preserved.`)) return;
    try {
      await api.delete(`/franchises/${encodeURIComponent(id)}/zones/${zoneAssignId}`);
      setMsg({ ok: true, text: `Zone "${name}" unassigned.` });
      loadZones();
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || 'Failed to remove zone.' });
    }
  };

  return (
    <FranchiseShell id={id} activeSection="zones">
      {() => (
        <div style={{ display: 'grid', gap: 18 }}>
          {msg && (
            <div style={{ padding: '11px 15px', borderRadius: 10, fontSize: 13, fontWeight: 700, background: msg.ok ? '#ECFDF5' : '#FEF2F2', color: msg.ok ? '#047857' : '#991B1B', border: `1px solid ${msg.ok ? '#A7F3D0' : '#FECACA'}` }}>
              {msg.text}
            </div>
          )}

          <form onSubmit={handleAssign} style={{ background: '#FFF', border: '1px solid #E2E8F0', borderRadius: 14, padding: 18, display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
            <select value={selectedZone} onChange={e => setSelectedZone(e.target.value)} style={{ padding: '9px 12px', borderRadius: 8, border: '1px solid #E2E8F0', minWidth: 260, fontSize: 13 }}>
              <option value="">Select Zone to Assign...</option>
              {available.map(z => (
                <option key={z.id} value={z.name}>
                  {z.name} ({z.city || 'Hub'}) {z.assigned_franchise_name ? `— Assigned to ${z.assigned_franchise_name}` : ''}
                </option>
              ))}
            </select>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600 }}>
              <input type="checkbox" checked={isPrimary} onChange={e => setIsPrimary(e.target.checked)} />
              Set as Primary Operating Zone
            </label>
            <button type="submit" style={{ padding: '9px 16px', borderRadius: 8, border: 'none', background: '#2A195C', color: '#FFF', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
              Assign Zone
            </button>
          </form>

          <div style={{ background: '#FFF', border: '1px solid #E2E8F0', borderRadius: 14, padding: 18 }}>
            <h3 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 800 }}>Assigned Zones ({assigned.length})</h3>
            {assigned.length === 0 ? (
              <div style={{ color: '#64748B', fontSize: 13 }}>No zones explicitly assigned yet.</div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', textAlign: 'left', color: '#64748B', fontSize: 11.5 }}>
                    <th style={{ padding: 10 }}>Zone Name</th>
                    <th style={{ padding: 10 }}>Primary</th>
                    <th style={{ padding: 10 }}>Vehicles</th>
                    <th style={{ padding: 10 }}>Active Rentals</th>
                    <th style={{ padding: 10 }}>Status</th>
                    <th style={{ padding: 10, textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {assigned.map(z => (
                    <tr key={z.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: 10, fontWeight: 700 }}>{z.zone_name}</td>
                      <td style={{ padding: 10 }}>{z.is_primary ? '✓ Primary' : 'Secondary'}</td>
                      <td style={{ padding: 10, fontFamily: "'JetBrains Mono', monospace" }}>{z.vehicle_count ?? 0}</td>
                      <td style={{ padding: 10, fontFamily: "'JetBrains Mono', monospace" }}>{z.active_rentals ?? 0}</td>
                      <td style={{ padding: 10 }}>{z.zone_status || z.status}</td>
                      <td style={{ padding: 10, textAlign: 'right' }}>
                        <button onClick={() => handleRemove(z.id, z.zone_name)} style={{ padding: '5px 10px', borderRadius: 6, border: '1px solid #FECACA', background: '#FEF2F2', color: '#B91C1C', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </FranchiseShell>
  );
}
