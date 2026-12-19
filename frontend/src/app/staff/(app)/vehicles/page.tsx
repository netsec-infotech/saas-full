'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { api, q } from '../../_lib/api';
import { VEHICLE_LABEL, VEHICLE_TONE, vehicleKind, type VehicleKind } from '../../_lib/format';
import type { Vehicle } from '../../_lib/types';
import { matchCode, ScanSheet } from '../../_ui/capture';
import { Cells, Empty, Header, Icon, Ring, Sheet, Skeleton, Thumb, useLoad, useToast } from '../../_ui/ui';
import { useStaff } from '../../_ui/session';

type Filter = 'all' | VehicleKind;
const kind = (v: Vehicle) => vehicleKind(v.vehicle_status);
const LABEL: Record<Filter, string> = { all: 'All', ...VEHICLE_LABEL };

export default function VehiclesPage() {
  const { user } = useStaff();
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<Vehicle | null>(null);
  const [scan, setScan] = useState(false);
  const toast = useToast();
  const res = useLoad(() => api.get<{ data: Vehicle[] }>(`/vehicles${q({ zone: user.zone, limit: 300 })}`), [user.zone]);

  const all = useMemo(() => res.data?.data ?? [], [res.data]);
  const counts = useMemo(() => {
    const c = { all: all.length, available: 0, ride: 0, inspect: 0, idle: 0 } as Record<Filter, number>;
    all.forEach((v) => c[kind(v)]++);
    return c;
  }, [all]);
  const shown = all.filter((v) => (filter === 'all' || kind(v) === filter) &&
    (!search || `${v.code} ${v.registration_number || ''} ${v.renter_name || ''}`.toLowerCase().includes(search.toLowerCase())));

  return (
    <>
      <Header title="Vehicles" sub={user.zone} right={<Link href="/staff/maintenance" className="ib" aria-label="Maintenance tickets"><Icon name="wrench" size={20} /></Link>}>
        <div className="row" style={{ marginTop: 12, alignItems: 'center' }}>
          <Ring small value={counts.available} max={counts.all} display={String(counts.available)} label={`of ${counts.all} available`} />
          <div className="grow stack">
            <div className="glass between"><span className="sm c2">On rent</span><b className="mono h2">{counts.ride}</b></div>
            <div className="glass between"><span className="sm c2">Inspect</span><b className="mono h2">{counts.inspect}</b></div>
          </div>
        </div>
      </Header>

      <div className="pad" style={{ marginTop: 16 }}>
        <div className="fld search" style={{ marginBottom: 0 }}>
          <Icon name="search" size={20} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Vehicle, plate or rider" aria-label="Search vehicles" />
        </div>
        <button className="btn o" style={{ marginTop: 10 }} onClick={() => setScan(true)}><Icon name="scan" size={20} /> Scan vehicle</button>
        <ScanSheet open={scan} title="Scan vehicle" onClose={() => setScan(false)} onCode={(raw) => {
          const hit = matchCode(raw, all, (v) => [v.code, v.registration_number]);
          setScan(false);
          if (hit) setOpen(hit);
          else toast(`${raw.slice(0, 40)} is not in ${user.zone}.`, true);
        }} />
      </div>
      <div className="chips" style={{ marginTop: 12 }}>
        {(Object.keys(LABEL) as Filter[]).map((k) => (
          <button key={k} className={`chip${filter === k ? ' on' : ''}`} onClick={() => setFilter(k)}>{LABEL[k]} · {counts[k]}</button>
        ))}
      </div>
      <div className="pad stack" style={{ marginTop: 10 }}>
        {res.loading && !res.data ? <Skeleton /> : res.error ? <div className="bn er">{res.error}</div> : shown.length === 0 ? <Empty>No vehicles match.</Empty> : shown.map((v) => {
          const k = kind(v);
          return (
            <button key={v.id} className="card tap row" style={{ padding: 12 }} onClick={() => setOpen(v)}>
              <Thumb model={v.evegah_model_name || v.vehicle_model} code={v.code} />
              <span className="grow">
                <span className="between"><b className="mono">{v.code}</b><span className={`bdg ${VEHICLE_TONE[k]}`}>{LABEL[k]}</span></span>
                <span className="xs c3" style={{ display: 'block' }}>{v.evegah_model_name || v.vehicle_model}{v.registration_number ? ` · ${v.registration_number}` : ''}</span>
                <span style={{ display: 'block', marginTop: 6 }}><Cells small pct={v.battery_soc ?? v.battery_pct ?? 0} /></span>
              </span>
            </button>
          );
        })}
      </div>

      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.code || ''}>
        {open ? (
          <>
            <Thumb large model={open.evegah_model_name || open.vehicle_model} code={open.code} />
            <div className="card tight" style={{ marginTop: 12 }}>
              <div className="kv"><span>Model</span><b>{open.evegah_model_name || open.vehicle_model || '—'}</b></div>
              <div className="kv"><span>Number plate</span><b>{open.registration_number || '—'}</b></div>
              <div className="kv"><span>Status</span><b>{open.vehicle_status || '—'}</b></div>
              <div className="kv"><span>Battery</span><b>{open.battery_soc ?? open.battery_pct ?? 0}%</b></div>
              <div className="kv"><span>Rider</span><b>{open.renter_name && !/none/i.test(open.renter_name) ? open.renter_name : '—'}</b></div>
              <div className="kv"><span>Total km</span><b>{Number(open.total_km_covered || 0).toLocaleString('en-IN')}</b></div>
            </div>
            <Link className="btn o" style={{ marginTop: 14 }} href={`/staff/maintenance/new?v=${encodeURIComponent(open.code)}`}><Icon name="wrench" /> Report an issue</Link>
          </>
        ) : null}
      </Sheet>
    </>
  );
}
