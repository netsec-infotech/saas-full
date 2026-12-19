'use client';
import Link from 'next/link';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { api } from '../../../_lib/api';
import { FULL_SOC, inr, num, tenDigits } from '../../../_lib/format';
import { enqueueSwap } from '../../../_lib/queue';
import type { ActiveRide } from '../../../_lib/types';
import { ScanSheet } from '../../../_ui/capture';
import { BatteryPicker, NEW_PAY, payBody, PayMethod, payReady, type Pay } from '../../../_ui/pickers';
import { BattGlyph, Field, Header, Icon, useToast } from '../../../_ui/ui';
import { useStaff } from '../../../_ui/session';
import { useParam } from '../../../_ui/useParam';

type Target = Pick<ActiveRide, 'rider_name' | 'mobile' | 'vehicle_id' | 'battery_id'>;
const TITLE = ['Find the vehicle', 'Battery coming out', 'Battery going in', 'Fee and confirm'];

/** The sticker may hold a link; the vehicle code is its last code-like part. */
const codeIn = (raw: string) => raw.trim().split(/[^A-Za-z0-9-]+/).filter(Boolean).pop() || '';
const percent = (v: string) => v.replace(/\D/g, '').slice(0, 3);

function Swap() {
  const { user } = useStaff();
  const toast = useToast();
  const mParam = tenDigits(useParam('m'));
  const [step, setStep] = useState(1);
  const [find, setFind] = useState('');
  const [scan, setScan] = useState(false);
  const [ride, setRide] = useState<Target | null>(null);
  const [offline, setOffline] = useState(false);
  const [looking, setLooking] = useState(false);
  const [oldId, setOldId] = useState('');
  const [oldSoc, setOldSoc] = useState('');
  const [newId, setNewId] = useState('');
  const [newSoc, setNewSoc] = useState('');
  const [lowOk, setLowOk] = useState(false);
  const [paid, setPaid] = useState(false);
  const [amount, setAmount] = useState('');
  const [pay, setPay] = useState<Pay>(NEW_PAY);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ id: string; queued: boolean } | null>(null);

  const lookup = async (raw: string) => {
    const digits = raw.replace(/\D/g, '');
    const id = /^[+\d\s-]+$/.test(raw) && digits.length >= 10 ? digits.slice(-10) : codeIn(raw).toUpperCase();
    if (!id) return toast('Enter a vehicle code or mobile number.', true);
    if (!navigator.onLine) {
      // No signal: record what is on the stickers and send it later
      setOffline(true);
      setRide({ rider_name: '', mobile: '', vehicle_id: id, battery_id: '' });
      return setStep(2);
    }
    setLooking(true);
    try {
      const res = await api.get<{ data?: { active_ride?: ActiveRide | null } }>(`/rides/active/${encodeURIComponent(id)}`);
      const r = res.data?.active_ride;
      if (!r) return toast(`${id} has no active ride.`, true);
      setOffline(false);
      setRide(r);
      setOldId(r.battery_id || '');
      setStep(2);
    } catch (e) {
      toast((e as { status?: number }).status === 404 ? `${id} has no active ride.` : (e as Error).message, true);
    } finally {
      setLooking(false);
    }
  };
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- opened from a ride: look it up straight away
    if (mParam.length === 10) lookup(mParam);
  }, [mParam]); // eslint-disable-line react-hooks/exhaustive-deps

  const soc = (v: string) => v !== '' && num(v) >= 0 && num(v) <= 100;
  const full = num(newSoc) >= FULL_SOC;
  const ready = step === 2 ? !!oldId.trim() && soc(oldSoc)
    : step === 3 ? !!newId.trim() && soc(newSoc) && (full || lowOk)
      : !paid || (num(amount) > 0 && payReady(pay));

  const next = () => {
    if (step === 3 && newId.trim().toUpperCase() === oldId.trim().toUpperCase()) return toast('That is the battery coming out. Pick another.', true);
    setStep(step + 1);
    window.scrollTo({ top: 0 });
  };

  const submit = async () => {
    const body = {
      rider_name: ride!.rider_name, rider_mobile: ride!.mobile, vehicle_number: ride!.vehicle_id,
      old_battery_id: oldId.trim(), old_battery_soc: Math.round(num(oldSoc)), new_battery_id: newId.trim(), new_battery_soc: Math.round(num(newSoc)),
      amount: paid ? num(amount) : 0, is_free: !paid, payment_mode: paid ? payBody(pay).payment_mode : 'Free', payment_ref: paid ? pay.utr.trim() : '',
      zone: user.zone, station: user.zone, operator: user.name, technician_name: user.name,
      notes: full ? 'Swapped from the staff app.' : `Swapped from the staff app. New battery below ${FULL_SOC}%, approved by ${user.name}.`,
    };
    setBusy(true);
    try {
      if (!navigator.onLine) {
        enqueueSwap(body);
        setDone({ id: '', queued: true });
      } else {
        const res = await api.post<{ swap?: { swap_id?: string } }>('/batteries/swap', body);
        setDone({ id: res.swap?.swap_id || '', queued: false });
      }
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  };

  const restart = () => {
    setDone(null); setStep(1); setFind(''); setRide(null); setOffline(false);
    setOldId(''); setOldSoc(''); setNewId(''); setNewSoc(''); setLowOk(false);
    setPaid(false); setAmount(''); setPay(NEW_PAY);
  };

  if (done) return (
    <div className="done">
      <div className="burst"><Icon name={done.queued ? 'clock' : 'check'} size={42} /></div>
      <h1 className="h1">{done.queued ? 'Saved on this phone' : 'Battery swapped'}</h1>
      <p className="c2" style={{ margin: '6px 0 20px' }}>
        {done.queued ? 'It will be sent when you’re back online. Stay signed in.' : <><b className="mono">{newId}</b> is now in <b className="mono">{ride?.vehicle_id}</b></>}
      </p>
      {done.id ? <p className="sm c3 mono" style={{ margin: '0 0 20px' }}>{done.id}</p> : null}
      <div className="stack" style={{ width: '100%' }}>
        <button className="btn" onClick={restart}>Next swap</button>
        <Link className="btn s" href="/staff">Home</Link>
      </div>
    </div>
  );

  return (
    <>
      <Header title={TITLE[step - 1]} sub={ride ? `${ride.rider_name ? `${ride.rider_name} · ` : ''}${ride.vehicle_id}` : 'Battery swap'} step={[step, 4]}
        back={step === 1 ? '/staff/battery' : () => setStep(step - 1)}>
        {step > 2 ? (
          <div className="swapstage" style={{ marginTop: 14 }}>
            <div className="glass"><div className="xs c2">Out</div><div className="mono sm ell">{oldId}</div><div className="h2">{oldSoc}%</div></div>
            <span className="arrow"><Icon name="right" /></span>
            <div className="glass"><div className="xs c2">In</div><div className="mono sm ell">{newId || '–'}</div><div className="h2">{newSoc ? `${newSoc}%` : '–'}</div></div>
          </div>
        ) : null}
      </Header>

      <div className="pad" style={{ marginTop: 16 }}>
        {offline ? <div className="bn wn" style={{ marginBottom: 14 }}>You’re offline. Read the codes off the stickers; the swap is sent later.</div> : null}

        {step === 1 ? (
          <>
            <button className="btn" onClick={() => setScan(true)}><Icon name="scan" size={20} /> Scan vehicle</button>
            <ScanSheet open={scan} title="Scan vehicle" onClose={() => setScan(false)} onCode={(raw) => { setScan(false); lookup(raw); }} />
            <form style={{ marginTop: 20 }} onSubmit={(e: FormEvent) => { e.preventDefault(); lookup(find); }}>
              <Field label="Vehicle code or rider mobile"><input className="mono" value={find} onChange={(e) => setFind(e.target.value)} autoCapitalize="characters" /></Field>
              <button className="btn s" disabled={looking || !find.trim()}>{looking ? 'Looking up…' : 'Find ride'}</button>
            </form>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <Field label="Battery code" hint={ride?.battery_id ? 'On record for this ride. Change it if the sticker differs.' : undefined}>
              <input className="mono" value={oldId} onChange={(e) => setOldId(e.target.value)} autoCapitalize="characters" />
            </Field>
            <Field label="Charge left (%)" hint="From the battery or vehicle display">
              <input className="mono" value={oldSoc} onChange={(e) => setOldSoc(percent(e.target.value))} inputMode="numeric" />
            </Field>
          </>
        ) : null}

        {step === 3 ? (
          <>
            {offline ? (
              <>
                <Field label="Battery code"><input className="mono" value={newId} onChange={(e) => setNewId(e.target.value)} autoCapitalize="characters" /></Field>
                <Field label="Charge (%)"><input className="mono" value={newSoc} onChange={(e) => setNewSoc(percent(e.target.value))} inputMode="numeric" /></Field>
              </>
            ) : (
              <BatteryPicker zone={user.zone} value={newId} exclude={oldId} onPick={(b) => { setNewId(b.battery_id); setNewSoc(String(Math.round(num(b.soc)))); setLowOk(false); }} />
            )}
            {newId && soc(newSoc) && !full ? (
              <label className="opt" style={{ background: 'var(--wnbg)', boxShadow: 'none' }}>
                <input type="checkbox" checked={lowOk} onChange={(e) => setLowOk(e.target.checked)} style={{ width: 22, height: 22, flex: 'none', accentColor: 'var(--pri)' }} />
                <span>This battery is at {newSoc}%, below the {FULL_SOC}% rule. Hand it out anyway.</span>
              </label>
            ) : null}
          </>
        ) : null}

        {step === 4 ? (
          <>
            <div className="seg2" role="group" aria-label="Swap fee" style={{ marginBottom: 16 }}>
              <button type="button" className={!paid ? 'on' : ''} aria-pressed={!paid} onClick={() => setPaid(false)}>Included in plan</button>
              <button type="button" className={paid ? 'on' : ''} aria-pressed={paid} onClick={() => setPaid(true)}>Paid swap</button>
            </div>
            {paid ? (
              <>
                <Field label="Swap fee (₹)"><input className="mono" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} inputMode="decimal" /></Field>
                {num(amount) ? <PayMethod pay={pay} setPay={setPay} amount={num(amount)} /> : null}
              </>
            ) : (
              <div className="card row"><BattGlyph soc={num(newSoc)} /><div>Fit <b className="mono">{newId}</b>, check the vehicle powers on, then confirm.</div></div>
            )}
          </>
        ) : null}
      </div>
      {step > 1 ? (
        <div className="ft">
          {step < 4 ? <button className="btn" onClick={next} disabled={!ready}>Continue</button>
            : <button className="btn" onClick={submit} disabled={!ready || busy}>{busy ? 'Saving…' : paid && num(amount) ? `Confirm swap · ${inr(amount)}` : 'Confirm swap'}</button>}
        </div>
      ) : null}
    </>
  );
}

export default function SwapPage() {
  return <Suspense fallback={null}><Swap /></Suspense>;
}
