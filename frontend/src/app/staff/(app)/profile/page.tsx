'use client';
import Link from 'next/link';
import { api, q } from '../../_lib/api';
import { date, initials, time } from '../../_lib/format';
import type { AttendanceSession } from '../../_lib/types';
import { Empty, Header, Icon, Ring, Skeleton, useLoad } from '../../_ui/ui';
import { useStaff } from '../../_ui/session';

const hrs = (s: AttendanceSession) => {
  const end = s.clock_out_time ? new Date(s.clock_out_time).getTime() : Date.now();
  return Math.max(0, (end - new Date(s.clock_in_time).getTime()) / 36e5);
};

export default function ProfilePage() {
  const { user, signOut } = useStaff();
  const logs = useLoad(() => api.get<{ data: AttendanceSession[] }>(`/attendance/logs${q({ user_id: user.id, employee_name: user.name, limit: 30 })}`), [user.id]);
  const list = logs.data?.data ?? [];
  const weekAgo = Date.now() - 7 * 864e5;
  const week = list.filter((s) => new Date(s.clock_in_time).getTime() >= weekAgo);
  const weekHours = week.reduce((s, x) => s + hrs(x), 0);

  return (
    <>
      <Header title="Profile">
        <div className="row" style={{ marginTop: 14 }}>
          <span className="av" style={{ width: 56, height: 56, fontSize: 20 }}>{initials(user.name)}</span>
          <div className="grow">
            <div className="h2 ell">{user.name}</div>
            <div className="xs c2 ell">{user.role} · {user.zone || 'No zone'}</div>
          </div>
        </div>
        <div className="row" style={{ marginTop: 16 }}>
          <Ring small value={Math.min(weekHours, 48)} max={48} display={weekHours.toFixed(0)} label="hours this week" />
          <div className="grow stack">
            <div className="glass between"><span className="sm c2">Shifts (7 days)</span><b className="mono h2">{week.length}</b></div>
            <div className="glass between"><span className="sm c2">Mobile</span><b className="mono sm">{user.mobile || '—'}</b></div>
          </div>
        </div>
      </Header>

      <div className="pad stack" style={{ marginTop: 16 }}>
        <Link href="/staff/transactions" className="card tap row"><span className="ib l"><Icon name="receipt" size={20} /></span><b className="grow">Payments collected</b><Icon name="right" size={18} /></Link>
        <Link href="/staff/maintenance" className="card tap row"><span className="ib l"><Icon name="wrench" size={20} /></span><b className="grow">Maintenance tickets</b><Icon name="right" size={18} /></Link>
      </div>

      <div className="sec"><h2 className="h2">Recent shifts</h2></div>
      <div className="pad">
        {logs.loading && !logs.data ? <Skeleton h={56} /> : logs.error ? <div className="bn er">{logs.error}</div> : list.length === 0 ? <Empty>No shifts yet.</Empty> : (
          <div className="card tight">
            {list.slice(0, 10).map((s) => (
              <div key={s.id} className="li">
                <div className="grow">
                  <b className="sm">{date(s.clock_in_time)}</b>
                  <div className="xs c3">{time(s.clock_in_time)} – {s.clock_out_time ? time(s.clock_out_time) : 'now'}{s.geofence_verified === false ? ' · outside hub' : ''}</div>
                </div>
                <b className="mono">{hrs(s).toFixed(1)} h</b>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="pad" style={{ marginTop: 18 }}>
        <button className="btn er" onClick={signOut}><Icon name="logout" /> Sign out</button>
        <p className="xs c3" style={{ textAlign: 'center', marginTop: 12 }}>{user.email}</p>
      </div>
    </>
  );
}
