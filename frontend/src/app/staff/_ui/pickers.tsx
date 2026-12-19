'use client';
/* eslint-disable @next/next/no-img-element -- static QR image */
import { useMemo, useState } from 'react';
import { api, q } from '../_lib/api';
import { inr } from '../_lib/format';
import type { Battery, Vehicle } from '../_lib/types';
import { matchCode, ScanSheet } from './capture';
import { BattGlyph, Cells, Empty, Field, Icon, Skeleton, Thumb, useLoad, useToast } from './ui';

/** Available vehicles in a zone, as selectable cards. */
export function VehiclePicker({ zone, value, onPick, exclude }: { zone: string; value: string; onPick: (v: Vehicle) => void; exclude?: string }) {
  const toast = useToast();
  const [scan, setScan] = useState(false);
  const res = useLoad(() => api.get<{ data: Vehicle[] }>(`/vehicles${q({ zone, status: 'Available', limit: 100 })}`), [zone]);
  const list = useMemo(
    () => (res.data?.data ?? []).filter((v) => v.code !== exclude && /available/i.test(v.vehicle_status || 'Available')),
    [res.data, exclude],
  );
  if (res.loading && !res.data) return <Skeleton />;
  if (res.error) return <div className="bn er">{res.error}</div>;
  if (!list.length) return <Empty>No vehicles are available in {zone || 'this zone'} right now.</Empty>;
  return (
    <div>
      <button type="button" className="btn o" style={{ marginBottom: 10 }} onClick={() => setScan(true)}><Icon name="scan" size={20} /> Scan vehicle</button>
      <ScanSheet open={scan} title="Scan vehicle" onClose={() => setScan(false)} onCode={(raw) => {
        const hit = matchCode(raw, list, (x) => [x.code, x.registration_number]);
        setScan(false);
        if (hit) onPick(hit);
        else toast(`${raw.slice(0, 40)} is not ready to hand out in ${zone}.`, true);
      }} />
      {list.map((v) => {
        const soc = v.battery_soc ?? v.battery_pct ?? 0;
        return (
          <button key={v.id} type="button" className={`opt${value === v.code ? ' on' : ''}`} onClick={() => onPick(v)} aria-pressed={value === v.code}>
            <Thumb model={v.vehicle_model || v.evegah_model_name} code={v.code} />
            <span className="grow">
              <b className="mono" style={{ display: 'block' }}>{v.code}</b>
              <span className="xs c3">{v.evegah_model_name || v.vehicle_model || 'Vehicle'}{v.registration_number ? ` · ${v.registration_number}` : ''}</span>
              <span style={{ display: 'block', marginTop: 6 }}><Cells pct={soc} small /></span>
            </span>
            <span className="radio" />
          </button>
        );
      })}
    </div>
  );
}

/** Batteries ready to hand out in a zone, fullest first. */
export function BatteryPicker({ zone, value, onPick, exclude }: { zone: string; value: string; onPick: (b: Battery) => void; exclude?: string }) {
  const toast = useToast();
  const [scan, setScan] = useState(false);
  const res = useLoad(() => api.get<Battery[] | { data: Battery[] }>(`/batteries${q({ zone, limit: 200 })}`), [zone]);
  const list = useMemo(() => {
    const raw = res.data ? (Array.isArray(res.data) ? res.data : res.data.data || []) : [];
    return raw
      .filter((b) => b.battery_id !== exclude && /available|charged|ready/i.test(b.status || '') && !b.vehicle_number)
      .sort((a, b) => (b.soc ?? 0) - (a.soc ?? 0));
  }, [res.data, exclude]);
  if (res.loading && !res.data) return <Skeleton h={64} />;
  if (res.error) return <div className="bn er">{res.error}</div>;
  if (!list.length) return <Empty>No charged batteries are free in {zone || 'this zone'}.</Empty>;
  return (
    <div>
      <button type="button" className="btn o" style={{ marginBottom: 10 }} onClick={() => setScan(true)}><Icon name="scan" size={20} /> Scan battery</button>
      <ScanSheet open={scan} title="Scan battery" onClose={() => setScan(false)} onCode={(raw) => {
        const hit = matchCode(raw, list, (x) => [x.battery_id]);
        setScan(false);
        if (hit) onPick(hit);
        else toast(`${raw.slice(0, 40)} is not ready to hand out in ${zone}.`, true);
      }} />
      {list.map((b) => (
        <button key={b.id} type="button" className={`opt${value === b.battery_id ? ' on' : ''}`} onClick={() => onPick(b)} aria-pressed={value === b.battery_id}>
          <BattGlyph soc={b.soc ?? 0} />
          <span className="grow">
            <b className="mono" style={{ display: 'block' }}>{b.battery_id}</b>
            <span className="xs c3">{b.health ? `Health ${b.health}%` : 'Ready'}{b.cycles ? ` · ${b.cycles} cycles` : ''}</span>
          </span>
          <b className="mono">{b.soc ?? 0}%</b>
          <span className="radio" />
        </button>
      ))}
    </div>
  );
}

export type Pay = { method: 'Cash' | 'Company QR'; utr: string; confirmed: boolean };
export const NEW_PAY: Pay = { method: 'Cash', utr: '', confirmed: false };
export const payReady = (p: Pay) => p.confirmed && (p.method === 'Cash' || p.utr.trim().length >= 6);

/** Payment fields in the form the backend records them (Cash voucher or Company QR with UTR). */
export const payBody = (p: Pay) =>
  p.method === 'Cash'
    ? { payment_method: 'cash', payment_mode: 'Cash' }
    : { payment_method: 'company_qr', payment_mode: 'Company QR', company_qr_utr: p.utr.trim(), company_qr_confirmed: true };

/** Collect money: cash, or the company UPI QR shown on this phone for the rider to scan. */
export function PayMethod({ pay, setPay, amount }: { pay: Pay; setPay: (p: Pay) => void; amount: number }) {
  return (
    <>
      <div className="seg2" role="group" aria-label="Payment method">
        {(['Cash', 'Company QR'] as const).map((m) => (
          <button key={m} type="button" className={pay.method === m ? 'on' : ''} onClick={() => setPay({ ...pay, method: m, confirmed: false })} aria-pressed={pay.method === m}>{m}</button>
        ))}
      </div>
      {pay.method === 'Company QR' ? (
        <div className="card" style={{ marginTop: 12 }}>
          <img src="/evegah-icici-qr.jpg" alt="Evegah UPI QR code" style={{ display: 'block', width: '100%', maxWidth: 260, margin: '0 auto 12px', borderRadius: 12 }} />
          <p className="sm c2" style={{ textAlign: 'center', margin: '0 0 12px' }}>Rider scans and pays <b>{inr(amount)}</b></p>
          <Field label="UPI reference (UTR)" hint="12 digits, shown in the rider’s app after paying">
            <input className="mono" value={pay.utr} onChange={(e) => setPay({ ...pay, utr: e.target.value })} inputMode="numeric" />
          </Field>
        </div>
      ) : null}
      <label className="opt" style={{ marginTop: 12 }}>
        <input type="checkbox" checked={pay.confirmed} onChange={(e) => setPay({ ...pay, confirmed: e.target.checked })} style={{ width: 22, height: 22, flex: 'none', accentColor: 'var(--pri)' }} />
        <span>{pay.method === 'Cash' ? <>I have received <b>{inr(amount)}</b> in cash</> : <>I can see <b>{inr(amount)}</b> received on the company account</>}</span>
      </label>
    </>
  );
}
