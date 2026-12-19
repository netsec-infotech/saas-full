'use client';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { api } from '../../_lib/api';
import { addHours, dateTime, inr } from '../../_lib/format';
import { NEW_PAY, payBody, PayMethod, payReady, type Pay } from '../../_ui/pickers';
import { rideProgress, useActiveRide } from '../../_ui/rideHooks';
import { Empty, Header, Icon, Skeleton, Thumb, useToast } from '../../_ui/ui';
import { useParam } from '../../_ui/useParam';

function Extend() {
  const m = useParam('m');
  const toast = useToast();
  const res = useActiveRide(m);
  const [planId, setPlanId] = useState('');
  const [pay, setPay] = useState<Pay>(NEW_PAY);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ new_return_date?: string; transaction_id?: string } | null>(null);

  const r = res.data?.data?.active_ride;
  const plans = res.data?.data?.extension_plans ?? [];
  if (res.loading && !res.data) return (<><Header title="Extend ride" back={`/staff/ride?m=${m}`} /><div className="pad" style={{ marginTop: 16 }}><Skeleton /></div></>);
  if (!r) return (<><Header title="Extend ride" back="/staff/rides" /><Empty>{res.error || 'This rider has no active ride to extend.'}</Empty></>);

  const plan = plans.find((p) => p.id === planId);
  const due = new Date(r.expected_return_date || r.return_date || Date.now());
  const newDue = plan ? addHours(due, plan.hours || plan.days * 24) : null;
  const p = rideProgress(r);
  const span = Math.max(1, due.getTime() - new Date(r.rental_start_date || due).getTime());
  const addPct = plan ? Math.min(40, ((plan.hours * 36e5) / (span + plan.hours * 36e5)) * 100) : 0;

  const submit = async () => {
    if (!plan) return;
    setBusy(true);
    try {
      const out = await api.post<{ data?: { new_return_date?: string; transaction_id?: string } }>('/rides/extend', {
        rider_name: r.rider_name, mobile: r.mobile, vehicle_id: r.vehicle_id,
        extension_hours: plan.days ? 0 : plan.hours, extension_days: plan.days || 0, additional_fare: plan.fare,
        ...payBody(pay), reason: plan.label,
      });
      setDone(out.data || {});
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  };

  if (done) return (
    <div className="done">
      <div className="burst"><Icon name="check" size={44} /></div>
      <h1 className="h1">Ride extended</h1>
      <p className="c2" style={{ margin: '6px 0 20px' }}>New return time for {r.rider_name}:</p>
      <div className="mono h1">{dateTime(done.new_return_date || newDue?.toISOString())}</div>
      <div className="stack" style={{ width: '100%', marginTop: 24 }}>
        <Link className="btn" href={`/staff/ride?m=${r.mobile}`}>Back to ride</Link>
      </div>
    </div>
  );

  return (
    <>
      <Header title="Extend ride" sub={r.rider_name} back={`/staff/ride?m=${r.mobile}`}>
        <div className="row" style={{ marginTop: 12 }}>
          <Thumb model={r.vehicle_model} code={r.vehicle_id} />
          <div className="grow"><b className="mono">{r.vehicle_id}</b><div className="xs c2">Due {dateTime(due.toISOString())} · {p.left}</div></div>
        </div>
        <div className="glass" style={{ marginTop: 12 }}>
          <div className="track">
            <i style={{ width: `${p.pct * (100 - addPct)}%` }} />
            {plan ? <i className="b" style={{ left: `${100 - addPct}%`, width: `${addPct}%` }} /> : null}
          </div>
          <div className="between xs c2" style={{ marginTop: 8 }}>
            <span>Now due {dateTime(due.toISOString())}</span>
            {newDue ? <b className="mono" style={{ color: '#fff' }}>→ {dateTime(newDue.toISOString())}</b> : null}
          </div>
        </div>
      </Header>

      <div className="pad" style={{ marginTop: 16 }}>
        <h2 className="h3" style={{ marginBottom: 10 }}>How long?</h2>
        {plans.length === 0 ? <Empty>No extension plans are available.</Empty> : plans.map((pl) => (
          <button key={pl.id} type="button" className={`opt${planId === pl.id ? ' on' : ''}`} onClick={() => setPlanId(pl.id)} aria-pressed={planId === pl.id}>
            <span className="grow"><b>{pl.label}</b></span>
            <b className="mono">{inr(pl.fare)}</b>
            <span className="radio" />
          </button>
        ))}
        {plan ? (
          <>
            <h2 className="h3" style={{ margin: '18px 0 10px' }}>Payment · {inr(plan.fare)}</h2>
            <PayMethod pay={pay} setPay={setPay} amount={plan.fare} />
          </>
        ) : null}
      </div>
      <div className="ft">
        <button className="btn" onClick={submit} disabled={!plan || !payReady(pay) || busy}>{busy ? 'Extending…' : plan ? `Extend · ${inr(plan.fare)}` : 'Pick a duration'}</button>
      </div>
    </>
  );
}

export default function ExtendPage() {
  return <Suspense fallback={null}><Extend /></Suspense>;
}
