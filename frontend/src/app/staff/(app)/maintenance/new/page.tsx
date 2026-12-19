'use client';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { api, q } from '../../../_lib/api';
import type { Vehicle } from '../../../_lib/types';
import { Field, Header, Icon, useLoad, useToast } from '../../../_ui/ui';
import { useStaff } from '../../../_ui/session';
import { useParam } from '../../../_ui/useParam';

const ISSUES = ['Battery', 'Brakes', 'Tyre / puncture', 'Lights', 'Motor', 'Body damage', 'Display', 'Charging', 'Other'];
const PRIORITY = ['Low', 'Medium', 'High'];

function NewTicket() {
  const { user } = useStaff();
  const toast = useToast();
  const vParam = useParam('v');
  const vehicles = useLoad(() => api.get<{ data: Vehicle[] }>(`/vehicles${q({ zone: user.zone, limit: 300 })}`), [user.zone]);
  const [code, setCode] = useState(vParam);
  const [issue, setIssue] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [desc, setDesc] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  const list = vehicles.data?.data ?? [];
  const v = list.find((x) => x.code === code);

  const submit = async () => {
    if (!code) return toast('Pick the vehicle.', true);
    if (!issue) return toast('Pick what’s wrong.', true);
    setBusy(true);
    try {
      const res = await api.post<{ data?: { ticket_id?: string } }>('/maintenance', {
        vehicle_code: code, vehicle_model: v?.evegah_model_name || v?.vehicle_model, vehicle_category: v?.vehicle_category,
        issue_category: issue, description: desc || `${issue} reported from the staff app`, priority, status: 'Scheduled', km_reading: 'Not recorded',
        zone: user.zone, assigned_technician: 'Unassigned', fault_type: 'Reported by staff', liability: 'Company / Fleet',
      });
      setDone(res.data?.ticket_id || 'Ticket created');
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  };

  if (done) return (
    <div className="done">
      <div className="burst"><Icon name="wrench" size={40} /></div>
      <h1 className="h1">Issue reported</h1>
      <p className="c2" style={{ margin: '6px 0 6px' }}>A job card is open for <b className="mono">{code}</b>.</p>
      <p className="mono sm c3" style={{ margin: '0 0 20px' }}>{done}</p>
      <div className="stack" style={{ width: '100%' }}>
        <Link className="btn" href="/staff/maintenance">See tickets</Link>
        <Link className="btn s" href="/staff">Back to home</Link>
      </div>
    </div>
  );

  return (
    <>
      <Header title="Report an issue" sub={user.zone} back={vParam ? '/staff/vehicles' : '/staff/maintenance'} />
      <div className="pad" style={{ marginTop: 16 }}>
        <Field label="Vehicle">
          <select value={code} onChange={(e) => setCode(e.target.value)} className="mono">
            <option value="">{vehicles.loading ? 'Loading…' : 'Select a vehicle'}</option>
            {list.map((x) => <option key={x.id} value={x.code}>{x.code}{x.registration_number ? ` · ${x.registration_number}` : ''}</option>)}
            {code && !v && !vehicles.loading ? <option value={code}>{code}</option> : null}
          </select>
        </Field>
        <h2 className="h3" style={{ marginBottom: 10 }}>What’s wrong?</h2>
        <div className="row" style={{ flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          {ISSUES.map((x) => <button key={x} type="button" className={`chip${issue === x ? ' on' : ''}`} onClick={() => setIssue(x)} aria-pressed={issue === x}>{x}</button>)}
        </div>
        <Field label="Priority">
          <div className="seg2">{PRIORITY.map((p) => <button key={p} type="button" className={priority === p ? 'on' : ''} onClick={() => setPriority(p)}>{p}</button>)}</div>
        </Field>
        <Field label="Details (optional)"><textarea value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="What did you or the rider notice?" /></Field>
      </div>
      <div className="ft"><button className="btn" onClick={submit} disabled={busy}>{busy ? 'Sending…' : 'Create ticket'}</button></div>
    </>
  );
}

export default function NewTicketPage() {
  return <Suspense fallback={null}><NewTicket /></Suspense>;
}
