'use client';
import Link from 'next/link';
import { Suspense } from 'react';
import { canBook } from '../../_lib/api';
import { dateTime, inr } from '../../_lib/format';
import { Cells, Empty, Header, Icon, Skeleton, Thumb } from '../../_ui/ui';
import { rideProgress, useActiveRide } from '../../_ui/rideHooks';
import { useStaff } from '../../_ui/session';
import { useParam } from '../../_ui/useParam';

function RideDetail() {
  const m = useParam('m');
  const book = canBook(useStaff().user);
  const res = useActiveRide(m);
  const r = res.data?.data?.active_ride;

  if (res.loading && !res.data) return (<><Header title="Ride" back="/staff/rides" /><div className="pad" style={{ marginTop: 16 }}><Skeleton h={120} /></div></>);
  if (res.error) return (<><Header title="Ride" back="/staff/rides" /><div className="pad" style={{ marginTop: 16 }}><div className="bn er">{res.error}</div></div></>);
  if (!r) return (
    <>
      <Header title="No active ride" back="/staff/rides" />
      <Empty>This rider has no active ride.<br /><br /><Link className="btn s" href={`/staff/new-ride?m=${m}&retain=1`}>Start a ride for this rider</Link></Empty>
    </>
  );

  const p = rideProgress(r);
  const soc = r.battery_soc ?? 0;
  const enc = encodeURIComponent(r.mobile);

  return (
    <>
      <Header title={r.rider_name} sub={r.ride_id || 'Active ride'} back="/staff/rides"
        right={<a className="ib" href={`tel:${r.mobile}`} aria-label={`Call ${r.rider_name}`}><Icon name="phone" size={20} /></a>}>
        <Thumb large model={r.vehicle_model} code={r.vehicle_id} />
        <div className="between" style={{ marginTop: 6 }}>
          <div>
            <div className="h2 mono">{r.vehicle_id}</div>
            <div className="xs c2">{r.vehicle_model || 'Vehicle'}{r.registration_number ? ` · ${r.registration_number}` : ''}</div>
          </div>
          {p.late ? <span className="bdg er">Overdue</span> : <span className="bdg ok">On ride</span>}
        </div>
        <div className="glass" style={{ marginTop: 14 }}>
          <div className="between xs c2" style={{ marginBottom: 8 }}><span>Battery {r.battery_id || ''}</span><b className="mono" style={{ color: '#fff' }}>{soc}%</b></div>
          <Cells pct={soc} />
        </div>
        <div className="glass" style={{ marginTop: 10 }}>
          <div className="between xs c2" style={{ marginBottom: 8 }}><span>Due {dateTime(r.expected_return_date || r.return_date)}</span><b className="mono" style={{ color: p.late ? '#FFB4AB' : '#fff' }}>{p.left}</b></div>
          <div className="track"><i className={p.late ? 'late' : ''} style={{ width: `${p.pct * 100}%` }} /></div>
        </div>
      </Header>

      <div className="sec"><h2 className="h2">Actions</h2></div>
      <div className="pad grid2">
        {book ? <>
        <Link href={`/staff/extend?m=${enc}`} className="qa"><span className="th"><Icon name="extend" /></span><b>Extend</b><span className="xs c3">Add hours or days</span></Link>
        <Link href={`/staff/new-ride?m=${enc}&retain=1`} className="qa"><span className="th"><Icon name="retain" /></span><b>Renew plan</b><span className="xs c3">Start a new package</span></Link>
        <Link href={`/staff/exchange?m=${enc}`} className="qa"><span className="th"><Icon name="swap" /></span><b>Exchange</b><span className="xs c3">Give a different vehicle</span></Link>
        </> : null}
        <Link href={`/staff/battery/swap?m=${enc}`} className="qa"><span className="th"><Icon name="battery" /></span><b>Swap battery</b><span className="xs c3">Fresh battery, same vehicle</span></Link>
        {book ? <Link href={`/staff/return?m=${enc}`} className="qa"><span className="th p"><Icon name="return" /></span><b>Return</b><span className="xs c3">Inspect and settle</span></Link> : null}
      </div>

      <div className="sec"><h2 className="h2">Details</h2></div>
      <div className="pad">
        <div className="card tight">
          <div className="kv"><span>Mobile</span><b>{r.mobile}</b></div>
          <div className="kv"><span>Plan</span><b>{r.package_name || '—'}</b></div>
          <div className="kv"><span>Started</span><b>{dateTime(r.rental_start_date)}</b></div>
          <div className="kv"><span>Rent paid</span><b>{inr(r.rent)}</b></div>
          <div className="kv"><span>Deposit held</span><b>{inr(r.deposit)}</b></div>
          <div className="kv"><span>Zone</span><b>{r.zone || '—'}</b></div>
        </div>
      </div>
    </>
  );
}

export default function RidePage() {
  return <Suspense fallback={null}><RideDetail /></Suspense>;
}
