'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '../../_lib/api';
import { dateTime, inr, num } from '../../_lib/format';
import type { Ticket } from '../../_lib/types';
import { Empty, Field, Header, Icon, Sheet, Skeleton, useLoad, useToast } from '../../_ui/ui';
import { useStaff } from '../../_ui/session';

const isOpen = (t: Ticket) => !/complete|closed|resolved|done/i.test(t.status || '');
const urgent = (t: Ticket) => /high|urgent|critical/i.test(t.priority || '');
const tone = (t: Ticket) => (!isOpen(t) ? 'ok' : urgent(t) ? 'er' : /progress/i.test(t.status || '') ? 'in' : 'wn');

export default function MaintenancePage() {
  const { user } = useStaff();
  const [tab, setTab] = useState<'open' | 'mine' | 'done'>('open');
  const [card, setCard] = useState<Ticket | null>(null);
  const res = useLoad(() => api.get<{ data: Ticket[] }>('/maintenance'), []);
  const all = (res.data?.data ?? []).filter((t) => !user.zone || !t.zone || t.zone === user.zone);
  const shown = all.filter((t) => (tab === 'done' ? !isOpen(t) : isOpen(t) && (tab === 'open' || t.assigned_technician === user.name)));
  const empty = { open: 'No open job cards.', mine: 'No job cards are assigned to you.', done: 'No finished job cards yet.' }[tab];

  return (
    <>
      <Header title="Job cards" sub={user.zone} back="/staff/vehicles">
        <div className="seg2" style={{ marginTop: 14 }} role="group" aria-label="Filter job cards">
          {([['open', `Open · ${all.filter(isOpen).length}`], ['mine', 'Mine'], ['done', 'Done']] as const).map(([k, l]) => (
            <button key={k} className={tab === k ? 'on' : ''} aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>
      </Header>
      <div className="pad stack" style={{ marginTop: 16 }}>
        <Link href="/staff/maintenance/new" className="btn o"><Icon name="plus" size={20} /> Report an issue</Link>
        {res.loading && !res.data ? <Skeleton /> : res.error ? <div className="bn er">{res.error}</div> : shown.length === 0 ? <Empty>{empty}</Empty> : shown.map((t) => (
          <button key={t.id} className="card tap" onClick={() => setCard(t)}>
            <span className="between">
              <b className="mono">{t.vehicle_code}</b>
              <span className={`bdg ${tone(t)}`}>{isOpen(t) && urgent(t) ? `${t.priority} · ${t.status}` : t.status || 'Scheduled'}</span>
            </span>
            <span className="h3" style={{ display: 'block', marginTop: 8 }}>{t.issue_category}</span>
            <span className="xs c3" style={{ display: 'block', marginTop: 2 }}>{t.assigned_technician || 'Unassigned'} · {dateTime(t.created_at)}</span>
          </button>
        ))}
      </div>
      <Sheet open={!!card} onClose={() => setCard(null)} title={card?.vehicle_code || ''}>
        {card ? <JobCard key={card.id} t={card} onSaved={() => { setCard(null); res.reload(); }} /> : null}
      </Sheet>
    </>
  );
}

function JobCard({ t, onSaved }: { t: Ticket; onSaved: () => void }) {
  const { user } = useStaff();
  const toast = useToast();
  const [parts, setParts] = useState(t.items ?? []);
  const [name, setName] = useState('');
  const [cost, setCost] = useState('');
  const [labour, setLabour] = useState(num(t.labor_cost) ? String(num(t.labor_cost)) : '');
  const [busy, setBusy] = useState(false);
  const working = /progress/i.test(t.status || '');
  const partsCost = parts.reduce((s, p) => s + num(p.qty) * num(p.cost), 0);
  const costs = { items: parts, parts_cost: partsCost, labor_cost: num(labour), total_cost: partsCost + num(labour) };
  const money = (v: string) => v.replace(/[^\d.]/g, '');

  const save = async (body: Record<string, unknown>, msg: string) => {
    setBusy(true);
    try {
      await api.put(`/maintenance/${encodeURIComponent(t.id)}`, body);
      toast(msg);
      onSaved();
    } catch (e) {
      toast((e as Error).message, true);
      setBusy(false);
    }
  };
  const add = () => {
    setParts([...parts, { name: name.trim(), qty: 1, cost: num(cost) }]);
    setName('');
    setCost('');
  };

  return (
    <>
      <div className="card tight">
        <div className="kv"><span>Job card</span><b className="mono">{t.job_card_number || t.ticket_id}</b></div>
        <div className="kv"><span>Issue</span><b>{t.issue_category}</b></div>
        <div className="kv"><span>Status</span><b>{t.status || 'Scheduled'}</b></div>
        <div className="kv"><span>Technician</span><b>{t.assigned_technician || 'Unassigned'}</b></div>
      </div>
      {t.description ? <p className="c2" style={{ margin: '12px 2px' }}>{t.description}</p> : null}

      {working || !isOpen(t) ? (
        <>
          <h3 className="h3" style={{ margin: '16px 0 8px' }}>Parts used</h3>
          <div className="card tight">
            {parts.length === 0 ? <div className="kv"><span>None</span></div> : parts.map((p, i) => (
              <div key={i} className="kv">
                <span>{p.name}{p.qty > 1 ? ` × ${p.qty}` : ''}</span>
                <b>{inr(num(p.qty) * num(p.cost))}
                  {working ? <button aria-label={`Remove ${p.name}`} onClick={() => setParts(parts.filter((_, j) => j !== i))} style={{ marginLeft: 10, padding: 6, verticalAlign: 'middle' }}><Icon name="x" size={16} /></button> : null}
                </b>
              </div>
            ))}
            <div className="kv"><span>Parts and labour</span><b>{inr(costs.total_cost)}</b></div>
          </div>
        </>
      ) : null}

      {working ? (
        <>
          <div className="split" style={{ marginTop: 12, alignItems: 'flex-end' }}>
            <Field label="Part"><input value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label="Cost (₹)"><input className="mono" value={cost} onChange={(e) => setCost(money(e.target.value))} inputMode="decimal" /></Field>
            <button className="btn s sm" style={{ minHeight: 52 }} disabled={!name.trim()} onClick={add}>Add</button>
          </div>
          <div style={{ marginTop: 12 }}><Field label="Labour (₹)"><input className="mono" value={labour} onChange={(e) => setLabour(money(e.target.value))} inputMode="decimal" /></Field></div>
          <div className="stack">
            <button className="btn" disabled={busy || !!name.trim()} onClick={() => save({ ...costs, status: 'Completed' }, `${t.vehicle_code} job completed.`)}>{name.trim() ? 'Add the part first' : 'Complete job'}</button>
            <button className="btn s" disabled={busy} onClick={() => save({ ...costs, status: 'Awaiting Spares' }, 'Marked as awaiting spares.')}>Waiting for spares</button>
          </div>
        </>
      ) : isOpen(t) ? (
        <button className="btn" style={{ marginTop: 16 }} disabled={busy} onClick={() => save({ status: 'In Progress', assigned_technician: user.name }, 'Job started.')}>{/await/i.test(t.status || '') ? 'Resume job' : 'Start job'}</button>
      ) : null}
    </>
  );
}
