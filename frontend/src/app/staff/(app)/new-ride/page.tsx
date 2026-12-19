'use client';
import Link from 'next/link';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { api, q } from '../../_lib/api';
import { addDays, addHours, dateTime, inr, num, tenDigits } from '../../_lib/format';
import type { Package, Vehicle } from '../../_lib/types';
import { Shot, SignaturePad } from '../../_ui/capture';
import { BatteryPicker, NEW_PAY, payBody, PayMethod, payReady, VehiclePicker, type Pay } from '../../_ui/pickers';
import { useActiveRide } from '../../_ui/rideHooks';
import { Empty, Field, Header, Icon, Skeleton, Thumb, useLoad, useToast } from '../../_ui/ui';
import { useStaff } from '../../_ui/session';
import { useParam } from '../../_ui/useParam';

type Rider = {
  rider_name: string; mobile: string; email: string; gender: string; date_of_birth: string; address: string;
  aadhaar_number: string; emergency_contact_name: string; emergency_contact_phone: string;
};
const EMPTY: Rider = { rider_name: '', mobile: '', email: '', gender: '', date_of_birth: '', address: '', aadhaar_number: '', emergency_contact_name: '', emergency_contact_phone: '' };
type Step = 'rider' | 'docs' | 'condition' | 'vehicle' | 'plan' | 'pay';
const TITLE: Record<Step, string> = { rider: 'Rider details', docs: 'Documents', condition: 'Vehicle condition', vehicle: 'Vehicle and battery', plan: 'Choose a plan', pay: 'Review and pay' };
const KYC: [string, string, boolean][] = [['identity', 'Aadhaar front', true], ['address_proof', 'Aadhaar back', true], ['other_documents', 'Driving licence', false], ['profile', 'Rider photo', true]];
const ANGLES: [string, string][] = [['veh_front', 'Front'], ['veh_rear', 'Rear'], ['veh_left', 'Left side'], ['veh_right', 'Right side']];
type Done = { ride_id?: string; rider_id?: string; voucher_number?: string; total?: number };

function NewRide() {
  const { user } = useStaff();
  const toast = useToast();
  const mParam = tenDigits(useParam('m'));
  const retain = useParam('retain') === '1';
  const zone = user.zone;

  const current = useActiveRide(retain ? mParam : '');
  const ride = current.data?.data?.active_ride || null; // renewing a plan on a ride that is still running
  const steps: Step[] = !retain ? ['rider', 'docs', 'vehicle', 'plan', 'pay'] : ride ? ['condition', 'plan', 'pay'] : ['rider', 'vehicle', 'condition', 'plan', 'pay'];
  const [at, setAt] = useState(0);
  const step = steps[Math.min(at, steps.length - 1)];
  const [docs, setDocs] = useState<Record<string, string>>({});
  const [missing, setMissing] = useState(false);
  const [signature, setSignature] = useState('');
  const [pay, setPay] = useState<Pay>(NEW_PAY);
  const [rider, setRider] = useState<Rider>({ ...EMPTY, mobile: mParam });
  const [errors, setErrors] = useState<Partial<Record<keyof Rider, string>>>({});
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [battery, setBattery] = useState('');
  const [pkgId, setPkgId] = useState('');
  const [hours, setHours] = useState(2);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);

  // Returning rider: prefill saved details
  useEffect(() => {
    if (!retain || !mParam) return;
    api.get<{ is_registered?: boolean; renter?: Partial<Rider> }>(`/renters/check-mobile/${mParam}`)
      .then((r) => r.renter && setRider((x) => ({ ...x, rider_name: r.renter!.rider_name || x.rider_name, email: r.renter!.email || '' })))
      .catch(() => {});
  }, [retain, mParam]);

  const pricing = useLoad(() => api.get<{ data: { packages: Package[] } }>(`/zones/pricing${q({ zone, channel: 'registration' })}`), [zone]);
  const model = ride?.vehicle_model || vehicle?.evegah_model_name || vehicle?.vehicle_model || '';
  const vehicleCode = ride?.vehicle_id || vehicle?.code || '';
  const batteryCode = ride?.battery_id || battery;
  const packages = useMemo(
    () => (pricing.data?.data.packages ?? []).filter((p) => !model || !p.model || /all/i.test(p.model) || p.model.toLowerCase() === model.toLowerCase()),
    [pricing.data, model],
  );
  const pkg = packages.find((p) => p.id === pkgId) || null;
  const hourly = pkg?.rate_type === 'hourly';
  const extra = (pkg as (Package & { extra_price?: number }) | null)?.extra_price ?? pkg?.price ?? 0;
  const rent = pkg ? (hourly ? pkg.price + Math.max(0, hours - 1) * extra : pkg.price) : 0;
  const deposit = ride ? num(ride.deposit) : pkg?.deposit ?? 0; // a renewal keeps the deposit already held
  const total = ride ? rent : rent + deposit;
  const start = useMemo(() => {
    const now = new Date();
    const due = ride ? new Date(ride.expected_return_date || ride.return_date || now) : now;
    return due > now ? due : now; // renewals run on from the current due date
  }, [ride]);
  const end = pkg ? (hourly ? addHours(start, hours) : addDays(start, pkg.duration_days || 1)) : null;

  const set = (k: keyof Rider) => (e: { target: { value: string } }) => setRider((r) => ({ ...r, [k]: e.target.value }));

  const validRider = () => {
    const e: typeof errors = {};
    if (tenDigits(rider.mobile).length !== 10) e.mobile = 'Enter a 10-digit mobile number.';
    if (!rider.rider_name.trim()) e.rider_name = 'Enter the rider’s full name.';
    if (!retain) {
      if (rider.email && !/^\S+@\S+\.\S+$/.test(rider.email)) e.email = 'Check the email address.';
      if (rider.aadhaar_number.replace(/\D/g, '').length !== 12) e.aadhaar_number = 'Aadhaar has 12 digits.';
      if (!rider.address.trim()) e.address = 'Enter the rider’s address.';
      if (!rider.emergency_contact_name.trim()) e.emergency_contact_name = 'Required.';
      if (tenDigits(rider.emergency_contact_phone).length !== 10) e.emergency_contact_phone = 'Enter a 10-digit number.';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const next = async () => {
    if (step === 'rider') {
      if (!validRider()) return;
      if (!retain) {
        setBusy(true);
        try {
          const reg = await api.get<{ is_registered?: boolean }>(`/renters/check-mobile/${tenDigits(rider.mobile)}`);
          if (reg.is_registered) return setErrors({ mobile: 'This number is already registered. Use Find rider on the On ride tab.' });
        } catch (e) {
          return toast((e as Error).message, true);
        } finally {
          setBusy(false);
        }
      }
    }
    if (step === 'docs' && KYC.some(([k, , need]) => need && !docs[k])) { setMissing(true); return toast('Take the required photos first.', true); }
    if (step === 'condition' && [...ANGLES.map(([k]) => k), 'odometer'].some((k) => !docs[k])) { setMissing(true); return toast('Take all five vehicle photos.', true); }
    if (step === 'vehicle') {
      if (!vehicle || !battery) return toast('Pick a vehicle and a battery.', true);
      if (!retain && ANGLES.some(([k]) => !docs[k])) { setMissing(true); return toast('Take all four vehicle photos.', true); }
    }
    if (step === 'plan' && !pkg) return toast('Pick a plan.', true);
    setMissing(false);
    setAt((i) => i + 1);
    window.scrollTo({ top: 0 });
  };

  const submit = async () => {
    setBusy(true);
    try {
      const res = await api.post<{ data?: Done }>(retain ? '/rides/retain' : '/rides/new', {
        ...rider,
        rider_name: (ride?.rider_name || rider.rider_name).trim(),
        mobile: tenDigits(rider.mobile),
        aadhaar_number: rider.aadhaar_number.replace(/\D/g, ''),
        vehicle_id: vehicleCode, vehicle_model: model, battery_id: batteryCode,
        package_name: hourly ? `${pkg!.name} × ${hours} h` : pkg!.name, package_id: pkg!.id,
        rental_start_date: start.toISOString(), return_date: end!.toISOString(),
        rent, deposit, total, zone, zone_name: zone, ...payBody(pay),
        avatar_url: docs.profile, documents: { ...docs, signature }, send_whatsapp: true, created_by: user.name,
      });
      setDone({ ...(res.data || {}), total });
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  };

  const shot = (k: string, label: string, need = true) => (
    <Shot key={k} label={need ? label : `${label} (optional)`} front={k === 'profile'} value={docs[k]} error={missing && need && !docs[k]} onChange={(v) => setDocs((d) => ({ ...d, [k]: v }))} />
  );
  const conditionShots = <div className="shots">{ANGLES.map(([k, l]) => shot(k, l))}{retain ? shot('odometer', 'Odometer') : null}</div>;

  if (done) {
    return (
      <div className="done">
        <div className="burst"><Icon name="check" size={44} /></div>
        <h1 className="h1">{ride ? 'Plan renewed' : 'Ride started'}</h1>
        <p className="c2" style={{ margin: '6px 0 20px' }}>{ride?.rider_name || rider.rider_name} is on <b className="mono">{vehicleCode}</b></p>
        <div className="card tight" style={{ width: '100%', textAlign: 'left' }}>
          {done.ride_id ? <div className="kv"><span>Ride ID</span><b>{done.ride_id}</b></div> : null}
          {done.voucher_number ? <div className="kv"><span>Receipt</span><b>{done.voucher_number}</b></div> : null}
          <div className="kv"><span>Collected</span><b>{inr(total)} · {pay.method}</b></div>
          <div className="kv"><span>Return by</span><b>{dateTime(end?.toISOString())}</b></div>
        </div>
        <div className="stack" style={{ width: '100%', marginTop: 18 }}>
          <Link className="btn" href={`/staff/ride?m=${tenDigits(rider.mobile)}`}>View ride</Link>
          <Link className="btn s" href="/staff">Back to home</Link>
        </div>
      </div>
    );
  }

  if (retain && current.loading && !current.data) return (<><Header title="Renew plan" back /><div className="pad" style={{ marginTop: 16 }}><Skeleton /></div></>);
  return (
    <>
      <Header title={TITLE[step]} sub={ride ? `Renew · ${ride.rider_name}` : retain ? 'Returning rider' : 'New ride'} step={[at + 1, steps.length]}
        back={at === 0 ? true : () => setAt((i) => i - 1)} />

      <div className="pad" style={{ marginTop: 16 }}>
        {step === 'rider' ? (
          <>
            {retain ? <div className="bn ok" style={{ marginBottom: 14 }}>Returning rider: their details are already on file.</div> : null}
            <Field label="Mobile number" error={errors.mobile}><input className="mono" value={rider.mobile} onChange={set('mobile')} inputMode="numeric" autoComplete="tel" /></Field>
            <Field label="Full name (as on Aadhaar)" error={errors.rider_name}><input value={rider.rider_name} onChange={set('rider_name')} autoComplete="name" /></Field>
            {retain ? null : (
              <>
                <Field label="Aadhaar number" error={errors.aadhaar_number} hint="Check it against the physical card."><input className="mono" value={rider.aadhaar_number} onChange={set('aadhaar_number')} inputMode="numeric" maxLength={14} /></Field>
                <div className="grid2">
                  <Field label="Gender"><select value={rider.gender} onChange={set('gender')}><option value="">Select</option><option>Male</option><option>Female</option><option>Other</option></select></Field>
                  <Field label="Date of birth"><input type="date" value={rider.date_of_birth} onChange={set('date_of_birth')} /></Field>
                </div>
                <Field label="Email (optional)" error={errors.email}><input value={rider.email} onChange={set('email')} inputMode="email" autoComplete="email" /></Field>
                <Field label="Address" error={errors.address}><textarea value={rider.address} onChange={set('address')} autoComplete="street-address" /></Field>
                <Field label="Emergency contact name" error={errors.emergency_contact_name}><input value={rider.emergency_contact_name} onChange={set('emergency_contact_name')} /></Field>
                <Field label="Emergency contact mobile" error={errors.emergency_contact_phone}><input className="mono" value={rider.emergency_contact_phone} onChange={set('emergency_contact_phone')} inputMode="numeric" /></Field>
              </>
            )}
          </>
        ) : null}

        {step === 'docs' ? (
          <>
            <p className="c2" style={{ margin: '0 0 12px' }}>Photograph the original documents, not copies.</p>
            <div className="shots">{KYC.map(([k, l, need]) => shot(k, l, need))}</div>
          </>
        ) : null}

        {step === 'condition' ? (
          <>
            <p className="c2" style={{ margin: '0 0 12px' }}>Check <b className="mono">{vehicleCode}</b> before the new plan starts.</p>
            {conditionShots}
          </>
        ) : null}

        {step === 'vehicle' ? (
          <>
            <h2 className="h3" style={{ marginBottom: 10 }}>Vehicle</h2>
            <VehiclePicker zone={zone} value={vehicle?.code || ''} onPick={(v) => { setVehicle(v); setPkgId(''); }} />
            <h2 className="h3" style={{ margin: '18px 0 10px' }}>Battery</h2>
            <BatteryPicker zone={zone} value={battery} onPick={(b) => setBattery(b.battery_id)} />
            {retain ? null : <><h2 className="h3" style={{ margin: '18px 0 10px' }}>Condition at handover</h2>{conditionShots}</>}
          </>
        ) : null}

        {step === 'plan' ? (
          pricing.loading && !pricing.data ? <Skeleton /> : pricing.error ? <div className="bn er">{pricing.error}</div> : packages.length === 0 ? (
            <Empty>No plans are set up for {model || 'this vehicle'} in {zone}. Ask your zone admin to add pricing.</Empty>
          ) : (
            <>
              {packages.map((p) => (
                <button key={p.id} type="button" className={`opt${pkgId === p.id ? ' on' : ''}`} onClick={() => setPkgId(p.id)} aria-pressed={pkgId === p.id}>
                  <span className="grow">
                    <b style={{ display: 'block' }}>{p.name}</b>
                    <span className="xs c3">{p.rate_type === 'hourly' ? 'Per hour' : `${p.duration_days || 1} day${(p.duration_days || 1) > 1 ? 's' : ''}`} · deposit {inr(p.deposit)}</span>
                  </span>
                  <b className="mono">{inr(p.price)}</b>
                  <span className="radio" />
                </button>
              ))}
              {hourly ? (
                <Field label="Hours">
                  <div className="seg2">{[1, 2, 4, 6, 8, 12].map((h) => <button type="button" key={h} className={hours === h ? 'on' : ''} onClick={() => setHours(h)}>{h}</button>)}</div>
                </Field>
              ) : null}
              {pkg && end ? <div className="bn" style={{ marginTop: 4 }}>Return by <b className="mono">&nbsp;{dateTime(end.toISOString())}</b></div> : null}
            </>
          )
        ) : null}

        {step === 'pay' && pkg ? (
          <>
            <div className="card row" style={{ padding: 12, marginBottom: 12 }}>
              <Thumb model={model} code={vehicleCode} />
              <div className="grow"><b>{ride?.rider_name || rider.rider_name}</b><div className="xs c3 mono">{vehicleCode} · {batteryCode}</div></div>
            </div>
            <div className="card">
              <div className="kv"><span>{hourly ? `${pkg.name} × ${hours} h` : pkg.name}</span><b>{inr(rent)}</b></div>
              <div className="kv"><span>{ride ? 'Deposit already held' : 'Refundable deposit'}</span><b>{inr(deposit)}</b></div>
              <div className="kv"><span>Return by</span><b>{dateTime(end?.toISOString())}</b></div>
              <div className="tot"><span className="h3">Collect now</span><b>{inr(total)}</b></div>
            </div>
            <h2 className="h3" style={{ margin: '18px 0 10px' }}>Payment method</h2>
            <PayMethod pay={pay} setPay={setPay} amount={total} />
            <h2 className="h3" style={{ margin: '18px 0 6px' }}>Rider signature</h2>
            <p className="sm c2" style={{ margin: '0 0 10px' }}>The rider agrees to the rental terms, the plan above and the vehicle’s condition.</p>
            <SignaturePad value={signature} onChange={setSignature} />
          </>
        ) : null}
      </div>

      <div className="ft">
        {step !== 'pay' ? (
          <button className="btn" onClick={next} disabled={busy}>{busy ? 'Checking…' : 'Continue'}</button>
        ) : (
          <button className="btn" onClick={submit} disabled={!payReady(pay) || !signature || busy}>{busy ? 'Saving…' : `${ride ? 'Renew plan' : 'Start ride'} · ${inr(total)}`}</button>
        )}
      </div>
    </>
  );
}

export default function NewRidePage() {
  return <Suspense fallback={null}><NewRide /></Suspense>;
}
