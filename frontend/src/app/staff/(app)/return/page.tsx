'use client';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { api } from '../../_lib/api';
import { dateTime, inr, num } from '../../_lib/format';
import { CHECKS, DEFAULT_PENALTY } from '../../_lib/inspection';
import { Shot } from '../../_ui/capture';
import { NEW_PAY, payBody, PayMethod, payReady, type Pay } from '../../_ui/pickers';
import { rideProgress, useActiveRide } from '../../_ui/rideHooks';
import { Empty, Field, Header, Icon, Skeleton, Thumb, useToast } from '../../_ui/ui';
import { useStaff } from '../../_ui/session';
import { useParam } from '../../_ui/useParam';

type Fail = { penalty: string; photo: string; remarks: string };
const digits = (v: string) => v.replace(/[^\d.]/g, '');

function Return() {
  const { user } = useStaff();
  const m = useParam('m');
  const toast = useToast();
  const res = useActiveRide(m);
  const [step, setStep] = useState<'inspect' | 'settle'>('inspect');
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [fails, setFails] = useState<Record<string, Fail>>({});
  const [missing, setMissing] = useState(false);
  const [lateFee, setLateFee] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [pay, setPay] = useState<Pay>(NEW_PAY);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ refund: number; collected: number; status: string } | null>(null);

  const r = res.data?.data?.active_ride;
  if (res.loading && !res.data) return (<><Header title="Return" back={`/staff/ride?m=${m}`} /><div className="pad" style={{ marginTop: 16 }}><Skeleton /></div></>);
  if (!r) return (<><Header title="Return" back="/staff/rides" /><Empty>{res.error || 'This rider has no active ride to return.'}</Empty></>);

  const p = rideProgress(r);
  const failed = CHECKS.filter(([i]) => fails[i]);
  const left = CHECKS.filter(([i]) => !checked[i] && !fails[i]).length;
  const damage = failed.reduce((s, [i]) => s + num(fails[i].penalty), 0);
  const deposit = num(r.deposit);
  const deductions = damage + num(lateFee);
  const refund = Math.max(0, deposit - deductions);
  const owe = Math.max(0, deductions - deposit);
  const final = status ?? (failed.length ? 'Maintenance Required' : 'Available');

  const pass = (i: string) => {
    setChecked((c) => ({ ...c, [i]: true }));
    setFails((x) => Object.fromEntries(Object.entries(x).filter(([k]) => k !== i)));
  };
  const fail = (i: string, patch: Partial<Fail> = {}) =>
    setFails((x) => ({ ...x, [i]: { ...(x[i] || { penalty: String(DEFAULT_PENALTY), photo: '', remarks: '' }), ...patch } }));

  const toSettle = () => {
    if (left) return toast(`${left} check${left > 1 ? 's' : ''} left.`, true);
    if (failed.some(([i]) => !fails[i].photo)) {
      setMissing(true);
      return toast('Add a photo for each failed check.', true);
    }
    setStep('settle');
    window.scrollTo({ top: 0 });
  };

  const submit = async () => {
    setBusy(true);
    try {
      const service = final === 'Maintenance Required';
      const remarks = [
        notes.trim(),
        num(lateFee) ? `Late fee ${inr(lateFee)}` : '',
        owe ? `Collected ${inr(owe)} by ${pay.method}${pay.utr ? ` (UTR ${pay.utr.trim()})` : ''}` : '',
      ].filter(Boolean).join('. ');
      await api.post('/rides/return', {
        rider_name: r.rider_name, mobile: r.mobile, vehicle_id: r.vehicle_id,
        return_condition: final, refund_deposit: refund, refund_status: 'PENDING_ADMIN_APPROVAL',
        damage_detected: failed.length > 0, damage_cost: damage, damage_category: failed.map(([i]) => i).join(', ') || undefined,
        inspection_items: CHECKS.map(([item, criteria], n) => ({
          sr_no: n + 1, item, criteria, response: fails[item] ? 'Fail' : 'Pass',
          penalty: num(fails[item]?.penalty), remarks: fails[item]?.remarks || '', photo_ref: fails[item]?.photo || '',
        })),
        total_penalty: deductions, final_vehicle_status: final,
        maintenance_required: service ? 'Yes' : 'No', maintenance_priority: service ? (failed.length > 2 ? 'High' : 'Medium') : 'NA – Not Applicable',
        assigned_technician: service ? 'Unassigned' : undefined,
        final_remarks: remarks || undefined, ...(owe ? payBody(pay) : {}), inspector_name: user.name,
      });
      setDone({ refund, collected: owe, status: final });
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  };

  if (done) return (
    <div className="done">
      <div className="burst"><Icon name="check" size={44} /></div>
      <h1 className="h1">Ride closed</h1>
      <p className="c2" style={{ margin: '6px 0 16px' }}><b className="mono">{r.vehicle_id}</b> · {done.status === 'Available' ? 'back in the fleet' : done.status.toLowerCase()}</p>
      <div className="card tight" style={{ width: '100%', textAlign: 'left' }}>
        <div className="kv"><span>Deposit refund</span><b>{inr(done.refund)}</b></div>
        {done.collected ? <div className="kv"><span>Collected from rider</span><b>{inr(done.collected)}</b></div> : null}
      </div>
      {done.refund ? <p className="sm c2" style={{ margin: '12px 0 0' }}>The refund is waiting for admin approval.</p> : null}
      <Link className="btn" href="/staff/rides" style={{ marginTop: 18 }}>Done</Link>
    </div>
  );

  return (
    <>
      <Header title={step === 'inspect' ? 'Inspect vehicle' : 'Settle deposit'} sub={r.rider_name} step={[step === 'inspect' ? 1 : 2, 2]}
        back={step === 'inspect' ? `/staff/ride?m=${r.mobile}` : () => setStep('inspect')}>
        <div className="row" style={{ marginTop: 12 }}>
          <Thumb model={r.vehicle_model} code={r.vehicle_id} />
          <div className="grow"><b className="mono">{r.vehicle_id}</b><div className="xs c2">Due {dateTime(r.expected_return_date || r.return_date)}</div></div>
          <span className={`bdg ${p.late ? 'er' : 'ok'}`}>{p.late ? p.left : 'On time'}</span>
        </div>
      </Header>

      {step === 'inspect' ? (
        <div className="pad" style={{ marginTop: 16 }}>
          <div className="between" style={{ marginBottom: 10 }}>
            <h2 className="h3">{left ? `${left} of ${CHECKS.length} left` : failed.length ? `${failed.length} failed` : 'All passed'}</h2>
            {left ? <button className="btn s sm" onClick={() => setChecked(Object.fromEntries(CHECKS.map(([i]) => [i, true])))}>Pass the rest</button> : null}
          </div>
          <div className="card tight">
            {CHECKS.map(([i, criteria]) => (
              <div key={i} className="check" style={{ display: 'block' }}>
                <div className="between">
                  <span className="grow"><span className="h3" style={{ display: 'block' }}>{i}</span><span className="xs c3">{criteria}</span></span>
                  <div className="seg2" role="group" aria-label={i} style={{ width: 132 }}>
                    <button type="button" className={checked[i] && !fails[i] ? 'on' : ''} onClick={() => pass(i)} aria-pressed={!!checked[i] && !fails[i]}>Pass</button>
                    <button type="button" className={fails[i] ? 'on bad' : ''} onClick={() => fail(i)} aria-pressed={!!fails[i]}>Fail</button>
                  </div>
                </div>
                {fails[i] ? (
                  <div style={{ margin: '12px 0 6px' }}>
                    <div className="shots" style={{ alignItems: 'start' }}>
                      <Shot label="Damage photo" value={fails[i].photo} error={missing && !fails[i].photo} onChange={(photo) => fail(i, { photo })} />
                      <Field label="Penalty (₹)"><input className="mono" value={fails[i].penalty} onChange={(e) => fail(i, { penalty: digits(e.target.value) })} inputMode="decimal" /></Field>
                    </div>
                    <div style={{ marginTop: 8 }}><Field label="What’s wrong"><input value={fails[i].remarks} onChange={(e) => fail(i, { remarks: e.target.value })} /></Field></div>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="pad" style={{ marginTop: 16 }}>
          {p.late ? <Field label="Late return fee (₹)" hint={p.left}><input className="mono" value={lateFee} onChange={(e) => setLateFee(digits(e.target.value))} inputMode="decimal" /></Field> : null}
          <div className="card">
            <div className="kv"><span>Deposit held</span><b>{inr(deposit)}</b></div>
            {failed.map(([i]) => <div key={i} className="kv"><span>{i}</span><b>− {inr(fails[i].penalty)}</b></div>)}
            {num(lateFee) ? <div className="kv"><span>Late return</span><b>− {inr(lateFee)}</b></div> : null}
            <div className="tot"><span className="h3">{owe ? 'Collect from rider' : 'Refund to rider'}</span><b>{inr(owe || refund)}</b></div>
          </div>
          <h2 className="h3" style={{ margin: '18px 0 10px' }}>Vehicle goes to</h2>
          <div className="seg2" role="group" aria-label="Vehicle goes to">
            {([['Available', 'Available'], ['Maintenance Required', 'Service'], ['On Hold', 'On hold']] as const).map(([v, l]) => (
              <button key={v} type="button" className={final === v ? 'on' : ''} aria-pressed={final === v} onClick={() => setStatus(v)}>{l}</button>
            ))}
          </div>
          <div style={{ marginTop: 16 }}><Field label="Remarks (optional)"><input value={notes} onChange={(e) => setNotes(e.target.value)} /></Field></div>
          {owe ? <><h2 className="h3" style={{ margin: '4px 0 10px' }}>Collect {inr(owe)}</h2><PayMethod pay={pay} setPay={setPay} amount={owe} /></> : null}
        </div>
      )}
      <div className="ft">
        {step === 'inspect' ? <button className="btn" onClick={toSettle}>Continue to deposit</button>
          : <button className="btn" onClick={submit} disabled={busy || (owe > 0 && !payReady(pay))}>{busy ? 'Closing ride…' : 'Close ride'}</button>}
      </div>
    </>
  );
}

export default function ReturnPage() {
  return <Suspense fallback={null}><Return /></Suspense>;
}
