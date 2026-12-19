'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState, type FormEvent } from 'react';
import { api, q } from '../../_lib/api';
import { date, tenDigits } from '../../_lib/format';
import type { ActiveRide } from '../../_lib/types';
import { matchCode, ScanSheet } from '../../_ui/capture';
import { Empty, Header, Icon, Skeleton, Thumb, useLoad, useToast } from '../../_ui/ui';
import { currentRides } from '../../_ui/rideHooks';
import { useStaff } from '../../_ui/session';

type Filter = 'all' | 'overdue' | 'today';

export default function RidesPage() {
  const { user } = useStaff();
  const router = useRouter();
  const toast = useToast();
  const [mobile, setMobile] = useState('');
  const [busy, setBusy] = useState(false);
  const [scan, setScan] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const rides = useLoad(() => api.get<{ data: ActiveRide[] }>(`/rides/active${q({ zone: user.zone })}`), [user.zone]);

  const all = useMemo(() => currentRides(rides.data?.data ?? []), [rides.data]);
  const list = useMemo(() => {
    const today = new Date().toDateString();
    if (filter === 'overdue') return all.filter((r) => r.is_overdue);
    if (filter === 'today') return all.filter((r) => new Date(r.expected_return_date || r.return_date || 0).toDateString() === today);
    return all;
  }, [all, filter]);

  /** Look a rider up by mobile: active ride → ride page; registered without a ride → retain; unknown → new ride. */
  const find = async (e: FormEvent) => {
    e.preventDefault();
    const m = tenDigits(mobile);
    if (m.length !== 10) return toast('Enter the rider’s 10-digit mobile number.', true);
    setBusy(true);
    try {
      const active = await api.get<{ data?: { active_ride?: ActiveRide | null } }>(`/rides/active/${m}`).catch(() => null);
      if (active?.data?.active_ride) return router.push(`/staff/ride?m=${m}`);
      const reg = await api.get<{ is_registered?: boolean }>(`/renters/check-mobile/${m}`);
      if (reg.is_registered) router.push(`/staff/new-ride?m=${m}&retain=1`);
      else router.push(`/staff/new-ride?m=${m}`);
    } catch (err) {
      toast((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  };

  const overdue = all.filter((r) => r.is_overdue).length;

  return (
    <>
      <Header title="On ride" sub={user.zone}>
        <form onSubmit={find} style={{ marginTop: 14 }}>
          <div className="fld search" style={{ marginBottom: 10 }}>
            <Icon name="search" size={20} />
            <input value={mobile} onChange={(e) => setMobile(e.target.value)} inputMode="numeric" placeholder="Rider mobile number" aria-label="Rider mobile number" className="mono" />
          </div>
          <button className="btn h" disabled={busy}>{busy ? 'Looking up…' : 'Find rider'}</button>
        </form>
        
      </Header>

      <div className="pad" style={{ marginTop: 16 }}>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn o" onClick={() => setScan(true)}><Icon name="scan" size={20} /> Scan vehicle</button>
          <Link href="/staff/new-ride" className="btn o"><Icon name="plus" size={20} /> Register</Link>
        </div>
        <ScanSheet open={scan} title="Scan vehicle" onClose={() => setScan(false)} onCode={(raw) => {
          const hit = matchCode(raw, all, (r) => [r.vehicle_id, r.registration_number]);
          setScan(false);
          if (hit) router.push(`/staff/ride?m=${hit.mobile}`);
          else toast(`${raw.slice(0, 40)} has no ride in ${user.zone}.`, true);
        }} />
      </div>

      <div className="sec"><h2 className="h2">Active rides <span className="mono c3">{all.length}</span></h2></div>
      <div className="chips">
        <button className={`chip${filter === 'all' ? ' on' : ''}`} onClick={() => setFilter('all')}>All</button>
        <button className={`chip${filter === 'today' ? ' on' : ''}`} onClick={() => setFilter('today')}>Due today</button>
        <button className={`chip${filter === 'overdue' ? ' on' : ''}`} onClick={() => setFilter('overdue')}>Overdue{overdue ? ` · ${overdue}` : ''}</button>
      </div>
      <div className="pad stack" style={{ marginTop: 10 }}>
        {rides.loading && !rides.data ? <Skeleton /> : rides.error ? <div className="bn er">{rides.error}</div> : list.length === 0 ? (
          <Empty>{filter === 'all' ? 'No active rides in your zone.' : 'Nothing here.'}</Empty>
        ) : list.map((r) => (
          <Link key={r.id} href={`/staff/ride?m=${r.mobile}`} className="card tap row" style={{ padding: 12 }}>
            <Thumb model={r.vehicle_model} code={r.vehicle_id} />
            <div className="grow">
              <div className="between"><b className="ell">{r.rider_name}</b>{r.is_overdue ? <span className="bdg er">Overdue</span> : <span className="bdg in">On rent</span>}</div>
              <div className="xs c3 mono ell">{r.mobile} · {r.vehicle_id}</div>
              <div className="xs c2">Due {date(r.expected_return_date || r.return_date)}</div>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
