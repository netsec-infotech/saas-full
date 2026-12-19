'use client';
import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { api, canBook, q } from '../_lib/api';
import { initials, isToday, LOW_SOC, num, time, vehicleKind } from '../_lib/format';
import { queued } from '../_lib/queue';
import type { ActiveRide, AttendanceSession, Battery, Ticket, Vehicle } from '../_lib/types';
import { Empty, Icon, Ring, Skeleton, useLoad, useToast } from '../_ui/ui';
import { currentRides } from '../_ui/rideHooks';
import { useStaff } from '../_ui/session';

type Swap = { id: number | string; operator?: string; created_at?: string };

function getPosition(): Promise<{ lat?: number; lng?: number }> {
  return new Promise((resolve) => {
    if (!('geolocation' in navigator)) return resolve({});
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve({}),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 },
    );
  });
}

function Need({ href, icon, tone, title, sub }: { href: string; icon: string; tone: 'er' | 'wn' | 'in'; title: ReactNode; sub: ReactNode }) {
  return (
    <Link href={href} className="need">
      <span className={`th ${tone}`}><Icon name={icon} size={20} /></span>
      <span className="grow"><span className="h3 ell" style={{ display: 'block' }}>{title}</span><span className="xs c2 ell" style={{ display: 'block' }}>{sub}</span></span>
      <Icon name="right" size={18} />
    </Link>
  );
}

export default function StaffHome() {
  const { user } = useStaff();
  const toast = useToast();
  const [view, setView] = useState<'vehicles' | 'batteries'>('vehicles');
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(0);
  const zone = user.zone;

  const shift = useLoad(() => api.get<{ activeSession: AttendanceSession | null }>(`/attendance/current${q({ user_id: user.id, employee_name: user.name })}`), [user.id]);
  const fleet = useLoad(() => api.get<{ data: Vehicle[] }>(`/vehicles${q({ zone, limit: 300 })}`), [zone]);
  const bank = useLoad(() => api.get<Battery[] | { data: Battery[] }>(`/batteries${q({ zone, limit: 300 })}`), [zone]);
  const rides = useLoad(() => api.get<{ data: ActiveRide[] }>(`/rides/active${q({ zone })}`), [zone]);
  const jobs = useLoad(() => api.get<{ data: Ticket[] }>('/maintenance'), []);
  const swaps = useLoad(() => api.get<{ data: Swap[] }>(`/batteries/swap-history${q({ zone })}`), [zone]);

  useEffect(() => {
    const read = () => setWaiting(queued().length);
    read();
    window.addEventListener('staff-queue', read);
    return () => window.removeEventListener('staff-queue', read);
  }, []);

  const vehicles = fleet.data?.data ?? [];
  const batteries = bank.data ? (Array.isArray(bank.data) ? bank.data : bank.data.data || []) : [];
  const count = (k: string) => vehicles.filter((v) => vehicleKind(v.vehicle_status) === k).length;
  const held = batteries.filter((b) => /in.?use|assigned|rented/i.test(b.status || ''));
  const ready = batteries.filter((b) => /available|charged|ready/i.test(b.status || ''));
  const charging = batteries.filter((b) => /charging/i.test(b.status || ''));
  const hero = view === 'vehicles'
    ? { n: count('available'), of: vehicles.length, loading: fleet.loading && !fleet.data, error: fleet.error, rows: [['On rent', count('ride')], ['Inspect', count('inspect')], ['Idle', count('idle')]] }
    : { n: ready.length, of: batteries.length, loading: bank.loading && !bank.data, error: bank.error, rows: [['With riders', held.length], ['Charging', charging.length], [`Under ${LOW_SOC}%`, batteries.filter((b) => num(b.soc) < LOW_SOC).length]] };

  const session = shift.data?.activeSession && !shift.data.activeSession.clock_out_time ? shift.data.activeSession : null;
  const hours = session ? num(session.elapsed_minutes) / 60 : 0;

  const clock = async () => {
    setBusy(true);
    try {
      if (session) {
        await api.post('/attendance/clock-out', { user_id: user.id, employee_name: user.name });
        toast('Clocked out.');
      } else {
        const pos = await getPosition();
        const res = await api.post<{ geofence?: { verified: boolean; reason?: string } }>('/attendance/clock-in', {
          user_id: user.id, employee_name: user.name, employee_role: user.role, zone, ...pos,
        });
        if (pos.lat === undefined) toast('Clocked in without location. Allow location so your hub can be confirmed.', true);
        else if (res.geofence && !res.geofence.verified) toast(`Clocked in outside your hub. ${res.geofence.reason || ''}`, true);
        else toast('Clocked in at your hub.');
      }
      shift.reload();
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  };

  const live = currentRides(rides.data?.data ?? []);
  const overdue = live.filter((r) => r.is_overdue);
  const dueToday = live.filter((r) => !r.is_overdue && isToday(r.expected_return_date || r.return_date));
  const socOf = new Map(batteries.map((b) => [b.battery_id, num(b.soc)]));
  const lowOnRoad = live.filter((r) => r.battery_id && (socOf.get(r.battery_id) ?? 100) < LOW_SOC);
  const myJobs = (jobs.data?.data ?? []).filter((t) => (!t.zone || t.zone === zone) && !/complete|closed|resolved|done/i.test(t.status || ''));
  const urgent = myJobs.filter((t) => t.assigned_technician === user.name || /high|urgent|critical/i.test(t.priority || ''));
  const needs = overdue.length + dueToday.length + lowOnRoad.length + urgent.length + (waiting ? 1 : 0);
  const loadingNeeds = (rides.loading && !rides.data) || (jobs.loading && !jobs.data);
  const needError = rides.error || jobs.error || bank.error;
  const mySwaps = (swaps.data?.data ?? []).filter((s) => isToday(s.created_at) && s.operator === user.name).length;
  const serviced = (jobs.data?.data ?? []).filter((t) => (!t.zone || t.zone === zone) && /complete|resolved/i.test(t.status || '') && isToday(t.updated_at)).length;
  const book = canBook(user);

  return (
    <>
      <header className="cluster">
        <div className="topbar">
          <Link href="/staff/profile" className="av" aria-label="Your profile">{initials(user.name)}</Link>
          <div className="grow"><h1 className="h2 ell">{user.name}</h1><div className="xs c2">{user.role}</div></div>
          <span className="pill"><Icon name="pin" size={14} />{zone || 'No zone'}</span>
        </div>
        <div className="seg2" style={{ marginTop: 16 }} role="group" aria-label="Show availability for">
          <button className={view === 'vehicles' ? 'on' : ''} aria-pressed={view === 'vehicles'} onClick={() => setView('vehicles')}>Vehicles</button>
          <button className={view === 'batteries' ? 'on' : ''} aria-pressed={view === 'batteries'} onClick={() => setView('batteries')}>Batteries</button>
        </div>
        {hero.error ? <div className="bn er" style={{ marginTop: 16 }}>{hero.error}</div> : (
          <div className="row" style={{ marginTop: 20, gap: 20 }}>
            <Ring value={hero.n} max={hero.of} display={hero.loading ? '–' : String(hero.n)} label={hero.loading ? 'loading' : `of ${hero.of} available now`} />
            <dl className="grow stack" style={{ margin: 0 }}>
              {hero.rows.map(([l, n]) => (
                <div key={l}><dt className="xs c2">{l}</dt><dd className="h1" style={{ margin: 0 }}>{hero.loading ? '–' : n}</dd></div>
              ))}
            </dl>
          </div>
        )}
      </header>

      <div className="pad" style={{ marginTop: 16 }}>
        <div className="card between" style={{ padding: 12 }}>
          <div className="row grow">
            <span className="ib" style={{ background: 'var(--lt)', color: 'var(--pri)' }}><Icon name="clock" size={20} /></span>
            <div className="grow">
              <div className="h3">{session ? 'On shift' : 'Off shift'}</div>
              <div className="xs c2">{session ? `${hours.toFixed(1)} h · since ${time(session.clock_in_time)}` : shift.error || 'Clock in to start'}</div>
            </div>
          </div>
          <button className={`btn sm${session ? ' s' : ''}`} onClick={clock} disabled={busy || (shift.loading && !shift.data)}>{busy ? 'Wait…' : session ? 'Clock out' : 'Clock in'}</button>
        </div>
      </div>

      <div className="pad tiles" style={{ marginTop: 16 }}>
        {book ? <Link href="/staff/new-ride" className="tile"><span className="th"><Icon name="plus" /></span>Register</Link> : null}
        {book ? <Link href="/staff/rides" className="tile"><span className="th"><Icon name="search" /></span>Find rider</Link> : null}
        <Link href="/staff/battery/swap" className="tile"><span className="th"><Icon name="swap" /></span>Swap</Link>
        {book ? null : <Link href="/staff/maintenance" className="tile"><span className="th"><Icon name="receipt" /></span>Job cards</Link>}
        <Link href="/staff/maintenance/new" className="tile"><span className="th"><Icon name="wrench" /></span>Report</Link>
      </div>

      <div className="sec"><h2 className="h2">Needs attention</h2>{needs ? <span className="bdg wn">{needs}</span> : null}</div>
      <div className="pad stack">
        {loadingNeeds ? <Skeleton h={64} /> : (
          <>
            {needError ? <div className="bn er">Some alerts could not load. {needError}</div> : null}
            {waiting ? <Need href="/staff/battery" icon="swap" tone="in" title={`${waiting} swap${waiting > 1 ? 's' : ''} waiting to send`} sub="Sent when you’re back online" /> : null}
            {overdue.slice(0, 4).map((r) => <Need key={r.id} href={`/staff/ride?m=${r.mobile}`} icon="alert" tone="er" title={`${r.rider_name} is overdue`} sub={<><span className="mono">{r.vehicle_id}</span> · {Math.abs(num(r.remaining_hours))} h late</>} />)}
            {overdue.length > 4 ? <Link href="/staff/rides" className="btn s">See all {overdue.length} overdue rides</Link> : null}
            {lowOnRoad.slice(0, 3).map((r) => <Need key={`b${r.id}`} href={`/staff/battery/swap?m=${r.mobile}`} icon="battery" tone="er" title={`${r.rider_name} needs a swap`} sub={<><span className="mono">{r.battery_id}</span> at {socOf.get(r.battery_id!)}%</>} />)}
            {dueToday.slice(0, 3).map((r) => <Need key={r.id} href={`/staff/ride?m=${r.mobile}`} icon="clock" tone="wn" title={`${r.rider_name} returns today`} sub={<><span className="mono">{r.vehicle_id}</span> · due {time(r.expected_return_date || r.return_date)}</>} />)}
            {urgent.slice(0, 3).map((t) => <Need key={t.id} href="/staff/maintenance" icon="wrench" tone="wn" title={t.issue_category} sub={<><span className="mono">{t.vehicle_code}</span> · {t.status}</>} />)}
            {!needs && !needError ? <Empty>Nothing needs you right now.</Empty> : null}
          </>
        )}
      </div>

      <div className="sec"><h2 className="h2">Today</h2></div>
      <div className="pad grid3">
        <div className="stat"><div className="v">{swaps.loading && !swaps.data ? '–' : mySwaps}</div><div className="l">Your swaps</div></div>
        <div className="stat"><div className="v">{jobs.loading && !jobs.data ? '–' : serviced}</div><div className="l">Serviced</div></div>
        <div className="stat"><div className="v">{hours.toFixed(1)}</div><div className="l">Shift hours</div></div>
      </div>
    </>
  );
}
