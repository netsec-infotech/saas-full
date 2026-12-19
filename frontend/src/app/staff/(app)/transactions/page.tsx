'use client';
import { useMemo, useState } from 'react';
import { api, q } from '../../_lib/api';
import { dateTime, inr, num } from '../../_lib/format';
import type { Transaction } from '../../_lib/types';
import { Empty, Header, Skeleton, Thumb, useLoad } from '../../_ui/ui';
import { useStaff } from '../../_ui/session';

type Range = 'today' | 'week' | 'all';

export default function TransactionsPage() {
  const { user } = useStaff();
  const [range, setRange] = useState<Range>('today');
  const res = useLoad(() => api.get<{ data: Transaction[] }>(`/rides/transactions${q({ zone: user.zone, limit: 200 })}`), [user.zone]);

  const shown = useMemo(() => {
    const all = res.data?.data ?? [];
    const now = new Date();
    const since = range === 'today' ? new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() : range === 'week' ? now.getTime() - 7 * 864e5 : 0;
    return all.filter((t) => new Date(t.start_date || 0).getTime() >= since);
  }, [res.data, range]);
  const collected = shown.reduce((s, t) => s + num(t.amount_paid ?? t.total_amount), 0);
  const deposits = shown.reduce((s, t) => s + num(t.deposit), 0);

  return (
    <>
      <Header title="Payments" sub={user.zone} back="/staff/profile">
        <div className="seg2" style={{ marginTop: 14 }}>
          {([['today', 'Today'], ['week', '7 days'], ['all', 'All']] as [Range, string][]).map(([k, l]) => (
            <button key={k} className={range === k ? 'on' : ''} onClick={() => setRange(k)}>{l}</button>
          ))}
        </div>
        <div className="grid2" style={{ marginTop: 12 }}>
          <div className="stat"><div className="v">{inr(collected)}</div><div className="l">Collected · {shown.length} rides</div></div>
          <div className="stat"><div className="v">{inr(deposits)}</div><div className="l">Of which deposits</div></div>
        </div>
      </Header>
      <div className="pad stack" style={{ marginTop: 16 }}>
        {res.loading && !res.data ? <Skeleton /> : res.error ? <div className="bn er">{res.error}</div> : shown.length === 0 ? <Empty>No payments in this period.</Empty> : shown.map((t) => (
          <div key={t.id} className="card row" style={{ padding: 12 }}>
            <Thumb model={t.vehicle_model} code={t.vehicle_number} />
            <div className="grow">
              <div className="between"><b className="ell">{t.rider_name}</b><b className="mono">{inr(t.amount_paid ?? t.total_amount)}</b></div>
              <div className="xs c3 mono ell">{t.ride_id || t.vehicle_number}</div>
              <div className="between xs c2" style={{ marginTop: 4 }}>
                <span>{t.rental_type || 'Ride'} · {dateTime(t.start_date)}</span>
                <span className={`bdg ${/paid/i.test(t.payment_status || '') ? 'ok' : 'wn'}`}>{t.payment_status || 'Pending'}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
