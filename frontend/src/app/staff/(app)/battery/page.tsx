'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { api, q } from '../../_lib/api';
import { dateTime, FULL_SOC, inr, LOW_SOC } from '../../_lib/format';
import type { Battery } from '../../_lib/types';
import { BattGlyph, Empty, Header, Icon, Ring, Skeleton, useLoad } from '../../_ui/ui';
import { useStaff } from '../../_ui/session';

type Swap = { id: number | string; swap_id: string; rider_name?: string; vehicle_number?: string; old_battery_id?: string; new_battery_id: string; amount?: string | number; created_at?: string };
type Filter = 'all' | 'ready' | 'low' | 'out';

export default function BatteryPage() {
  const { user } = useStaff();
  const [filter, setFilter] = useState<Filter>('all');
  const list = useLoad(() => api.get<Battery[] | { data: Battery[] }>(`/batteries${q({ zone: user.zone, limit: 300 })}`), [user.zone]);
  const swaps = useLoad(() => api.get<{ data: Swap[] }>(`/batteries/swap-history${q({ zone: user.zone, limit: 10 })}`), [user.zone]);

  const all = useMemo(() => {
    const raw = list.data ? (Array.isArray(list.data) ? list.data : list.data.data || []) : [];
    return [...raw].sort((a, b) => (b.soc ?? 0) - (a.soc ?? 0));
  }, [list.data]);
  const isOut = (b: Battery) => !!b.vehicle_number || /assigned|in.?use|rented/i.test(b.status || '');
  const ready = all.filter((b) => !isOut(b) && (b.soc ?? 0) >= FULL_SOC);
  const low = all.filter((b) => !isOut(b) && (b.soc ?? 0) < LOW_SOC);
  const shown = filter === 'ready' ? ready : filter === 'low' ? low : filter === 'out' ? all.filter(isOut) : all;
  const avg = all.length ? Math.round(all.reduce((s, b) => s + (b.soc ?? 0), 0) / all.length) : 0;

  return (
    <>
      <Header title="Batteries" sub={user.zone}>
        <div style={{ marginTop: 10 }}>
          <Ring value={avg} max={100} display={`${avg}%`} label={`average charge, ${all.length} batteries`} />
        </div>
        <div className="grid3" style={{ marginTop: 6 }}>
          <div className="stat"><div className="v">{ready.length}</div><div className="l">Ready ({FULL_SOC}%+)</div></div>
          <div className="stat"><div className="v">{low.length}</div><div className="l">Under {LOW_SOC}%</div></div>
          <div className="stat"><div className="v">{all.filter(isOut).length}</div><div className="l">With riders</div></div>
        </div>
      </Header>

      <div className="pad" style={{ marginTop: 16 }}>
        <Link href="/staff/battery/swap" className="btn"><Icon name="battery" /> Swap a battery</Link>
      </div>

      <div className="sec"><h2 className="h2">Recent swaps</h2></div>
      <div className="pad">
        {swaps.loading && !swaps.data ? <Skeleton h={56} n={2} /> : (swaps.data?.data ?? []).length === 0 ? <Empty>No swaps recorded yet.</Empty> : (
          <div className="card tight">
            {(swaps.data?.data ?? []).slice(0, 5).map((s) => (
              <div key={s.id} className="li">
                <span className="ib l" style={{ boxShadow: 'none', background: 'var(--lt)' }}><Icon name="swap" size={18} /></span>
                <div className="grow">
                  <b className="sm ell" style={{ display: 'block' }}>{s.rider_name || 'Walk-in'} · <span className="mono">{s.vehicle_number || '—'}</span></b>
                  <span className="xs c3 mono ell" style={{ display: 'block' }}>{s.old_battery_id || '—'} → {s.new_battery_id}</span>
                </div>
                <div style={{ textAlign: 'right' }}><b className="mono sm">{Number(s.amount) ? inr(s.amount) : 'Free'}</b><div className="xs c3">{dateTime(s.created_at)}</div></div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="sec"><h2 className="h2">All batteries</h2></div>
      <div className="chips">
        {([['all', 'All'], ['ready', 'Ready'], ['low', 'Low'], ['out', 'With riders']] as [Filter, string][]).map(([k, l]) => (
          <button key={k} className={`chip${filter === k ? ' on' : ''}`} onClick={() => setFilter(k)}>{l}</button>
        ))}
      </div>
      <div className="pad" style={{ marginTop: 10 }}>
        {list.loading && !list.data ? <Skeleton h={60} /> : list.error ? <div className="bn er">{list.error}</div> : shown.length === 0 ? <Empty>No batteries here.</Empty> : (
          <div className="card tight">
            {shown.map((b) => (
              <div key={b.id} className="li">
                <BattGlyph soc={b.soc ?? 0} />
                <div className="grow">
                  <b className="mono sm">{b.battery_id}</b>
                  <div className="xs c3 ell">{isOut(b) ? `With ${b.rider_name || b.vehicle_number}` : b.status}{b.health ? ` · health ${b.health}%` : ''}</div>
                </div>
                <b className="mono">{b.soc ?? 0}%</b>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
