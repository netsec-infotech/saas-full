'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Sidebar from '@/components/Sidebar';
import TopBar from '@/components/TopBar';
import { formatDateTimeDDMMYYYY } from '@/utils/dateFormat';

interface WaLog {
  id: string;
  action: string;
  module: string;
  entity_id: string;
  details: any;
  user_name?: string;
  created_at: string;
}

export default function WhatsAppNotificationsLogsPage() {
  const [logs, setLogs] = useState<WaLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | 'sent' | 'failed'>('all');
  const [search, setSearch] = useState('');
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [selectedLog, setSelectedLog] = useState<WaLog | null>(null);

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ status: statusFilter, search, limit: '150' });
      const res = await fetch(`${apiUrl}/notifications/whatsapp-logs?${qs.toString()}`);
      const json = await res.json();
      if (json.status === 'success') {
        setLogs(json.data || []);
      }
    } catch (err) {
      console.error('Failed to load WhatsApp logs:', err);
    } finally {
      setLoading(false);
    }
  }, [apiUrl, statusFilter, search]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const handleRetry = async (log: WaLog) => {
    setRetryingId(log.id);
    setToast(null);
    try {
      const res = await fetch(`${apiUrl}/notifications/whatsapp-retry/${encodeURIComponent(log.id)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force: log.action === 'whatsapp_sent' }),
      });
      const json = await res.json();
      if (res.ok && json.status === 'success') {
        setToast({ type: 'ok', msg: 'WhatsApp message retried and delivered.' });
        loadLogs();
      } else {
        setToast({ type: 'err', msg: json.message || 'Retry failed. Check WhatsApp Cloud API credentials.' });
      }
    } catch (err: any) {
      setToast({ type: 'err', msg: err.message || 'Network error retrying WhatsApp delivery.' });
    } finally {
      setRetryingId(null);
    }
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#F8FAFC', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      <Sidebar activePath="/settings/notifications" />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <TopBar title="WhatsApp Delivery Logs" subtitle="Monitor official WhatsApp Business Cloud API delivery & retry failures" />

        <main style={{ padding: '24px 28px', maxWidth: 1320, width: '100%', margin: '0 auto' }}>
          {toast && (
            <div style={{
              marginBottom: 16, padding: '12px 16px', borderRadius: 10, fontSize: 13, fontWeight: 600,
              background: toast.type === 'ok' ? '#ECFDF5' : '#FEF2F2',
              color: toast.type === 'ok' ? '#065F46' : '#991B1B',
              border: `1px solid ${toast.type === 'ok' ? '#A7F3D0' : '#FECACA'}`,
            }}>
              {toast.msg}
            </div>
          )}

          <div style={{ background: '#FFF', borderRadius: 14, border: '1px solid #E2E8F0', padding: 20 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
              <div style={{ display: 'flex', gap: 8 }}>
                {(['all', 'sent', 'failed'] as const).map(st => (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    style={{
                      padding: '8px 14px', borderRadius: 8, fontSize: 12.5, fontWeight: 700, cursor: 'pointer',
                      border: statusFilter === st ? '1px solid #2A195C' : '1px solid #E2E8F0',
                      background: statusFilter === st ? '#2A195C' : '#FFF',
                      color: statusFilter === st ? '#FFF' : '#475569',
                    }}
                  >
                    {st === 'all' ? 'All Logs' : st === 'sent' ? 'Delivered' : 'Failed'}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 10 }}>
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search mobile, Ride ID, or error..."
                  style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 13, minWidth: 260 }}
                />
                <button
                  onClick={loadLogs}
                  style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid #E2E8F0', background: '#F8FAFC', fontWeight: 700, fontSize: 12.5, cursor: 'pointer' }}
                >
                  Refresh
                </button>
              </div>
            </div>

            {loading ? (
              <div style={{ padding: 40, textAlign: 'center', color: '#64748B', fontSize: 13 }}>Loading WhatsApp delivery logs...</div>
            ) : logs.length === 0 ? (
              <div style={{ padding: 40, textAlign: 'center', color: '#64748B', fontSize: 13 }}>No WhatsApp delivery logs found for this filter.</div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', textAlign: 'left', color: '#475569', fontSize: 11.5, textTransform: 'uppercase' }}>
                      <th style={{ padding: '10px 12px' }}>Timestamp</th>
                      <th style={{ padding: '10px 12px' }}>Recipient / Ref</th>
                      <th style={{ padding: '10px 12px' }}>Status</th>
                      <th style={{ padding: '10px 12px' }}>Reason / Message ID</th>
                      <th style={{ padding: '10px 12px', textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map(log => {
                      const d = typeof log.details === 'string' ? (() => { try { return JSON.parse(log.details); } catch { return {}; } })() : (log.details || {});
                      const isSent = log.action === 'whatsapp_sent';
                      const reasonOrId = isSent
                        ? (d.messageId || d.api_response?.messageId || 'Delivered via WhatsApp Cloud API')
                        : (d.error || d.reason || d.api_response?.error || 'Delivery failed');
                      return (
                        <tr key={log.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                          <td style={{ padding: '12px', fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: '#475569' }}>
                            {formatDateTimeDDMMYYYY(log.created_at)}
                          </td>
                          <td style={{ padding: '12px', fontWeight: 600, color: '#111827' }}>
                            {d.mobile || d.to || log.entity_id || '—'}
                            {d.rideId ? <div style={{ fontSize: 11, color: '#64748B', fontFamily: "'JetBrains Mono', monospace" }}>{d.rideId}</div> : null}
                          </td>
                          <td style={{ padding: '12px' }}>
                            <span style={{
                              padding: '4px 10px', borderRadius: 999, fontSize: 11.5, fontWeight: 700,
                              background: isSent ? '#ECFDF5' : '#FEF2F2',
                              color: isSent ? '#047857' : '#B91C1C',
                            }}>
                              {isSent ? 'Delivered' : 'Failed'}
                            </span>
                          </td>
                          <td style={{ padding: '12px', color: '#475569', maxWidth: 360 }}>
                            {String(reasonOrId).slice(0, 120)}
                          </td>
                          <td style={{ padding: '12px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                            <button
                              onClick={() => setSelectedLog(log)}
                              style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #E2E8F0', background: '#FFF', fontSize: 12, fontWeight: 600, marginRight: 8, cursor: 'pointer' }}
                            >
                              Details
                            </button>
                            {!isSent && (
                              <button
                                onClick={() => handleRetry(log)}
                                disabled={retryingId === log.id}
                                style={{ padding: '6px 12px', borderRadius: 6, border: 'none', background: '#2A195C', color: '#FFF', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                              >
                                {retryingId === log.id ? 'Retrying...' : 'Retry'}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </main>

        {selectedLog && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }} onClick={() => setSelectedLog(null)}>
            <div style={{ background: '#FFF', borderRadius: 14, padding: 24, maxWidth: 600, width: '92%', maxHeight: '80vh', overflow: 'auto' }} onClick={e => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#111827' }}>WhatsApp Payload & API Response</h3>
                <button onClick={() => setSelectedLog(null)} style={{ border: 'none', background: 'transparent', fontSize: 18, cursor: 'pointer' }}>×</button>
              </div>
              <pre style={{ background: '#F8FAFC', padding: 14, borderRadius: 10, fontSize: 12, fontFamily: "'JetBrains Mono', monospace", overflowX: 'auto' }}>
                {JSON.stringify(selectedLog, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
