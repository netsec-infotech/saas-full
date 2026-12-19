'use client';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { api } from '../../_lib/api';
import type { Vehicle } from '../../_lib/types';
import { BatteryPicker, VehiclePicker } from '../../_ui/pickers';
import { useActiveRide } from '../../_ui/rideHooks';
import { Empty, Field, Header, Icon, Skeleton, Thumb, useToast } from '../../_ui/ui';
import { useStaff } from '../../_ui/session';
import { useParam } from '../../_ui/useParam';

const REASONS = ['Breakdown', 'Damage', 'Low range', 'Brake issue', 'Rider request', 'Other'];

function Exchange() {
  const { user } = useStaff();
  const m = useParam('m');
  const toast = useToast();
  const res = useActiveRide(m);
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [veh, setVeh] = useState<Vehicle | null>(null);
  const [swapBatt, setSwapBatt] = useState(true);
  const [batt, setBatt] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const r = res.data?.data?.active_ride;
  if (res.loading && !res.data) return (<><Header title="Exchange vehicle" back={`/staff/ride?m=${m}`} /><div className="pad" style={{ marginTop: 16 }}><Skeleton /></div></>);
  if (!r) return (<><Header title="Exchange vehicle" back="/staff/rides" /><Empty>{res.error || 'This rider has no active ride.'}</Empty></>);

  const ready = !!reason && !!veh && (!swapBatt || !!batt);
  const submit = async () => {
    setBusy(true);
    try {
      await api.post('/rides/exchange', {
        rider_name: r.rider_name, mobile: r.mobile, old_vehicle_id: r.vehicle_id, new_vehicle_id: veh!.code,
        old_battery_id: r.battery_id, new_battery_id: swapBatt ? batt : r.battery_id, reason, notes: notes || undefined, operator: user.name,
      });
      setDone(true);
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  };

  if (done) return (
    <div className="done">
      <div className="burst"><Icon name="swap" size={40} /></div>
      <h1 className="h1">Vehicle exchanged</h1>
      <p className="c2" style={{ margin: '6px 0 20px' }}><b className="mono">{r.vehicle_id}</b> went to maintenance. {r.rider_name} now rides <b className="mono">{veh?.code}</b>.</p>
      <Link className="btn" href={`/staff/ride?m=${r.mobile}`}>Back to ride</Link>
    </div>
  );

  return (
    <>
      <Header title="Exchange vehicle" sub={r.rider_name} back={`/staff/ride?m=${r.mobile}`}>
        <div className="swapstage" style={{ marginTop: 14 }}>
          <div style={{ textAlign: 'center' }}><Thumb model={r.vehicle_model} code={r.vehicle_id} /><div className="xs mono c2" style={{ marginTop: 6 }}>{r.vehicle_id}</div></div>
          <span className="arrow"><Icon name="right" /></span>
          <div style={{ textAlign: 'center' }}>
            {veh ? <Thumb model={veh.evegah_model_name || veh.vehicle_model} code={veh.code} /> : <span className="thimg" style={{ background: 'rgba(255,255,255,.08)' }} />}
            <div className="xs mono c2" style={{ marginTop: 6 }}>{veh?.code || 'Pick below'}</div>
          </div>
        </div>
      </Header>

      <div className="pad" style={{ marginTop: 16 }}>
        <h2 className="h3" style={{ marginBottom: 10 }}>Why?</h2>
        <div className="row" style={{ flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          {REASONS.map((x) => <button key={x} type="button" className={`chip${reason === x ? ' on' : ''}`} onClick={() => setReason(x)} aria-pressed={reason === x}>{x}</button>)}
        </div>
        <Field label="Notes (optional)"><input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What’s wrong with the vehicle?" /></Field>

        <h2 className="h3" style={{ margin: '6px 0 10px' }}>New vehicle</h2>
        <VehiclePicker zone={user.zone} value={veh?.code || ''} onPick={setVeh} exclude={r.vehicle_id} />

        <label className="opt" style={{ marginTop: 6 }}>
          <input type="checkbox" checked={swapBatt} onChange={(e) => setSwapBatt(e.target.checked)} style={{ width: 22, height: 22, accentColor: 'var(--pri)' }} />
          <span className="sm">Give a fresh battery too (current: <b className="mono">{r.battery_id || '—'}</b>)</span>
        </label>
        {swapBatt ? <BatteryPicker zone={user.zone} value={batt} onPick={(b) => setBatt(b.battery_id)} exclude={r.battery_id || undefined} /> : null}
      </div>
      <div className="ft"><button className="btn" onClick={submit} disabled={!ready || busy}>{busy ? 'Exchanging…' : 'Confirm exchange'}</button></div>
    </>
  );
}

export default function ExchangePage() {
  return <Suspense fallback={null}><Exchange /></Suspense>;
}
