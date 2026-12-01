'use client';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import Sidebar from '@/components/Sidebar';
import TopBar from '@/components/TopBar';
import { api } from '@/lib/api';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

const ATTENDANCE_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');

.ev-shell {
  display: flex;
  min-height: 100vh;
  background: #F8FAFC;
  font-family: 'Plus Jakarta Sans', sans-serif;
  color: #0F172A;
}

.ev-main {
  margin-left: 240px;
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  width: calc(100% - 240px);
  min-width: 0;
}

.ev-body {
  padding: 20px 24px 56px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

@media (max-width: 1024px) {
  .ev-main { margin-left: 0; width: 100%; }
  .ev-body { padding: 16px; }
}

.ar-stats-row {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 12px;
}

@media (max-width: 1200px) { .ar-stats-row { grid-template-columns: repeat(3, 1fr); } }
@media (max-width: 720px) { .ar-stats-row { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 480px) { .ar-stats-row { grid-template-columns: 1fr; } }

.ar-stat-card {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 14px;
  padding: 16px;
  display: flex;
  align-items: center;
  gap: 14px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.02);
}

.ar-stat-ic {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  color: #FFFFFF;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.ar-stat-info { min-width: 0; flex: 1; }
.ar-stat-lbl { font-size: 9.5px; color: #64748B; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 2px; }
.ar-stat-val { font-size: 20px; font-weight: 800; color: #0F172A; line-height: 1.2; margin-bottom: 2px; font-family: 'Outfit', sans-serif; }
.ar-stat-sub { font-size: 10.5px; color: #64748B; font-weight: 600; }

.att-tabs-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.att-seg {
  display: inline-flex;
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  padding: 4px;
  border-radius: 10px;
  gap: 4px;
}

.att-seg-btn {
  border: none;
  background: transparent;
  padding: 8px 14px;
  font-size: 12.5px;
  font-weight: 700;
  color: #64748B;
  border-radius: 7px;
  cursor: pointer;
}

.att-seg-btn.active {
  background: #2A195C;
  color: #FFFFFF;
}

.att-grid-2 {
  display: grid;
  grid-template-columns: 1.35fr 1fr;
  gap: 16px;
}

@media (max-width: 960px) {
  .att-grid-2 { grid-template-columns: 1fr; }
}

.sa-card {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 14px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.sa-card-hdr {
  padding: 14px 18px;
  border-bottom: 1px solid #E2E8F0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.sa-card-title {
  font-size: 15px;
  font-weight: 800;
  color: #0F172A;
  font-family: 'Outfit', sans-serif;
}

.sa-card-body { padding: 18px; }

.att-clock-face {
  background: #F8FAFC;
  border: 1.5px solid #E2E8F0;
  border-radius: 12px;
  padding: 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.att-time-big {
  font-size: 32px;
  font-weight: 800;
  color: #0F172A;
  font-family: 'Outfit', sans-serif;
  letter-spacing: -0.02em;
}

.att-interval-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  margin-top: 16px;
}

@media (max-width: 640px) {
  .att-interval-grid { grid-template-columns: repeat(2, 1fr); }
}

.att-interval-box {
  background: #F8FAFC;
  border: 1px solid #E2E8F0;
  border-radius: 10px;
  padding: 12px;
}

.att-interval-lbl { font-size: 10px; font-weight: 700; text-transform: uppercase; color: #64748B; }
.att-interval-val { font-size: 15px; font-weight: 800; color: #0F172A; margin-top: 4px; }

.att-btn-primary {
  background: #2A195C;
  color: #FFFFFF;
  border: none;
  border-radius: 9px;
  padding: 10px 18px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.att-btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }

.att-btn-danger {
  background: #DC2626;
  color: #FFFFFF;
  border: none;
  border-radius: 9px;
  padding: 10px 18px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.att-btn-secondary {
  background: #FFFFFF;
  color: #334155;
  border: 1.5px solid #CBD5E1;
  border-radius: 9px;
  padding: 9px 15px;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  text-decoration: none;
}

.emp-tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
}

.emp-tbl th {
  text-align: left;
  padding: 10px 14px;
  background: #F8FAFC;
  color: #64748B;
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  border-bottom: 1px solid #E2E8F0;
  white-space: nowrap;
}

.emp-tbl td {
  padding: 11px 14px;
  border-bottom: 1px solid #F1F5F9;
  color: #334155;
  vertical-align: middle;
}

.emp-tbl tr:last-child td { border-bottom: none; }

.emp-badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}

.att-summary-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 0;
  border-bottom: 1px solid #F1F5F9;
  font-size: 13px;
}

.att-summary-row:last-child { border-bottom: none; }
`;

export default function AttendancePage() {
  const [employeeName, setEmployeeName] = useState('');
  const [employeeId, setEmployeeId] = useState('EVG-EMP');
  const [employeeZone, setEmployeeZone] = useState('All Zones');
  const [employeeRole, setEmployeeRole] = useState('Operations Staff');

  const [clockStatus, setClockStatus] = useState<'clocked_in' | 'clocked_out' | 'on_break'>('clocked_out');
  const [currentTime, setCurrentTime] = useState('');
  const [currentDate, setCurrentDate] = useState('');
  const [clockInTime, setClockInTime] = useState('--:--');
  const [clockOutTime, setClockOutTime] = useState('--:--');
  const [selectedShift, setSelectedShift] = useState('Morning Shift (08:00 AM – 04:00 PM)');
  const [elapsedHours, setElapsedHours] = useState('00h 00m');
  const [breakTime, setBreakTime] = useState('00m');

  const [activeTab, setActiveTab] = useState<'attendance' | 'evaluation' | 'calendar'>('attendance');
  const [attendanceRecords, setAttendanceRecords] = useState<any[]>([]);
  const [zoneStats, setZoneStats] = useState<any>(null);
  const [swapCount, setSwapCount] = useState(0);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [loadingAction, setLoadingAction] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [apiSuccess, setApiSuccess] = useState<string | null>(null);
  const [logSearch, setLogSearch] = useState('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }));
      setCurrentDate(now.toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' }));
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  const loadAllAttendanceData = useCallback(async (empName: string, zoneVal: string) => {
    const hasToken = typeof window !== 'undefined' && Boolean(localStorage.getItem('evegah_token'));
    if (!hasToken || !empName) return;

    try {
      const [curJson, logsJson, statsRes, swapsRes] = await Promise.all([
        api.get(`/attendance/current?employee_name=${encodeURIComponent(empName)}`).catch(() => null),
        api.get(`/attendance/logs?employee_name=${encodeURIComponent(empName)}`).catch(() => null),
        api.get(`/stats/zone-admin?zone=${encodeURIComponent(zoneVal || 'All Zones')}`).catch(() => null),
        api.get(`/batteries/swap-history${zoneVal && zoneVal !== 'All Zones' ? `?zone=${encodeURIComponent(zoneVal)}` : ''}`).catch(() => null),
      ]);

      if (curJson?.status === 'success' && curJson.activeSession) {
        const s = curJson.activeSession;
        setCurrentSessionId(s.id);
        setClockStatus('clocked_in');
        const inDate = new Date(s.clock_in_time);
        setClockInTime(inDate.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }));
        const diffMins = Math.max(0, Math.round((Date.now() - inDate.getTime()) / 60000));
        setElapsedHours(`${String(Math.floor(diffMins / 60)).padStart(2, '0')}h ${String(diffMins % 60).padStart(2, '0')}m`);
      } else {
        setClockStatus('clocked_out');
        setClockInTime('--:--');
        setClockOutTime('--:--');
        setElapsedHours('00h 00m');
      }

      if (logsJson?.status === 'success' && Array.isArray(logsJson.data)) {
        const formatted = logsJson.data.map((r: any) => {
          const inD = new Date(r.clock_in_time);
          const outD = r.clock_out_time ? new Date(r.clock_out_time) : null;
          const mins = r.elapsed_minutes || (outD ? Math.max(0, Math.round((outD.getTime() - inD.getTime()) / 60000)) : 0);
          return {
            id: r.id,
            rawDate: r.clock_in_time,
            date: inD.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
            shift: r.shift || 'Standard Shift',
            in: inD.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
            out: outD ? outD.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }) : '--:--',
            minutes: mins,
            hours: mins > 0 ? `${(mins / 60).toFixed(1)} hrs` : 'Active',
            status: r.status === 'clocked_in' ? 'On Duty' : 'Completed',
            zone: r.zone || zoneVal || 'Hub',
          };
        });
        setAttendanceRecords(formatted);
      }

      if (statsRes?.status === 'success' && statsRes.data) {
        setZoneStats(statsRes.data);
      }
      if (Array.isArray(swapsRes?.data)) {
        setSwapCount(swapsRes.data.length);
      }
    } catch (e) {
      console.warn('Attendance data load error:', e);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncAndLoad = () => {
      const name = localStorage.getItem('evegah_user_name') || '';
      const zone = localStorage.getItem('evegah_active_zone') || localStorage.getItem('evegah_user_zone') || 'All Zones';
      const role = localStorage.getItem('evegah_user_role_name') || localStorage.getItem('evegah_role') || 'Operations Staff';
      const email = localStorage.getItem('evegah_user_email') || 'EVG-EMP';
      setEmployeeName(name);
      setEmployeeZone(zone);
      setEmployeeRole(role);
      setEmployeeId(email);
      if (name) {
        loadAllAttendanceData(name, zone);
      }
    };
    syncAndLoad();
    window.addEventListener('evegah_active_zone_changed', syncAndLoad);
    return () => window.removeEventListener('evegah_active_zone_changed', syncAndLoad);
  }, [loadAllAttendanceData]);

  const handleClockIn = async () => {
    if (!employeeName) return;
    setLoadingAction(true);
    setApiError(null);
    setApiSuccess(null);
    try {
      const data = await api.post('/attendance/clock-in', {
        employee_id: employeeId,
        employee_name: employeeName,
        employee_role: employeeRole,
        zone: employeeZone,
        shift: selectedShift,
        geofence_verified: true,
      });
      if (data?.status === 'success') {
        const inDate = new Date(data.data?.clock_in_time || Date.now());
        setClockInTime(inDate.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }));
        setClockStatus('clocked_in');
        setElapsedHours('00h 01m');
        setCurrentSessionId(data.data?.id || null);
        setApiSuccess(data.message || 'Clock-in recorded successfully.');
        loadAllAttendanceData(employeeName, employeeZone);
      } else {
        setApiError(data?.message || 'Failed to clock in');
      }
    } catch (err: any) {
      setApiError(err?.message || 'Failed to record clock-in.');
    } finally {
      setLoadingAction(false);
    }
  };

  const handleClockOut = async () => {
    if (!employeeName) return;
    setLoadingAction(true);
    setApiError(null);
    setApiSuccess(null);
    try {
      const data = await api.post('/attendance/clock-out', {
        id: currentSessionId,
        employee_name: employeeName,
      });
      if (data?.status === 'success') {
        const outDate = new Date(data.data?.clock_out_time || Date.now());
        setClockOutTime(outDate.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }));
        setClockStatus('clocked_out');
        setCurrentSessionId(null);
        setApiSuccess('Clock-out recorded successfully. Shift logged.');
        loadAllAttendanceData(employeeName, employeeZone);
      } else {
        setApiError(data?.message || 'Failed to clock out');
      }
    } catch (err: any) {
      setApiError(err?.message || 'Failed to record clock-out.');
    } finally {
      setLoadingAction(false);
    }
  };

  const handleToggleBreak = () => {
    if (clockStatus === 'on_break') {
      setClockStatus('clocked_in');
    } else {
      setClockStatus('on_break');
      setBreakTime('15m');
    }
  };

  const rentalsList = useMemo(() => (Array.isArray(zoneStats?.rentals) ? zoneStats.rentals : []), [zoneStats]);
  const returnsCount = useMemo(
    () => rentalsList.filter((r: any) => String(r.status || '').toLowerCase().includes('return') || String(r.status || '').toLowerCase() === 'completed').length,
    [rentalsList]
  );
  const totalMinutesLogged = useMemo(
    () => attendanceRecords.reduce((acc, r) => acc + (Number(r.minutes) || 0), 0),
    [attendanceRecords]
  );
  const totalHoursLogged = (totalMinutesLogged / 60).toFixed(1);
  const completionRate = rentalsList.length > 0 ? Math.round((returnsCount / rentalsList.length) * 100) : 0;

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    if (!q) return attendanceRecords;
    return attendanceRecords.filter((r) =>
      [r.date, r.shift, r.zone, r.status].some((v) => String(v || '').toLowerCase().includes(q))
    );
  }, [attendanceRecords, logSearch]);

  const handleExportStatement = () => {
    if (!filteredLogs.length) return;
    const rows = [
      ['Date', 'Shift', 'Clock In', 'Clock Out', 'Duration', 'Zone', 'Status'],
      ...filteredLogs.map((r) => [
        `"${r.date}"`,
        `"${r.shift}"`,
        `"${r.in}"`,
        `"${r.out}"`,
        `"${r.hours}"`,
        `"${r.zone}"`,
        `"${r.status}"`,
      ]),
    ];
    const blob = new Blob([rows.map((e) => e.join(',')).join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Attendance_Statement_${(employeeName || 'Employee').replace(/\s+/g, '_')}_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: ATTENDANCE_CSS }} />
      <div className="ev-shell">
        <Sidebar activePath="/attendance" />
        <div className="ev-main">
          <TopBar
            title="Attendance & Evaluation"
            subtitle={`Clock-In Interval, Evaluation & Monthly Statement • ${employeeZone}`}
          />

          <div className="ev-body">
            {/* 5 Zone Admin Style KPI Cards */}
            <div className="ar-stats-row">
              <div className="ar-stat-card">
                <div className="ar-stat-ic" style={{ background: clockStatus === 'clocked_in' ? '#10B981' : '#64748B' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                </div>
                <div className="ar-stat-info">
                  <div className="ar-stat-lbl">SHIFT STATUS</div>
                  <div className="ar-stat-val">{clockStatus === 'clocked_in' ? 'On Duty' : clockStatus === 'on_break' ? 'On Break' : 'Off Duty'}</div>
                  <div className="ar-stat-sub">Elapsed: {elapsedHours}</div>
                </div>
              </div>

              <div className="ar-stat-card">
                <div className="ar-stat-ic" style={{ background: '#2A195C' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                  </svg>
                </div>
                <div className="ar-stat-info">
                  <div className="ar-stat-lbl">SHIFTS LOGGED</div>
                  <div className="ar-stat-val">{attendanceRecords.length}</div>
                  <div className="ar-stat-sub">{totalHoursLogged} hrs total</div>
                </div>
              </div>

              <div className="ar-stat-card">
                <div className="ar-stat-ic" style={{ background: '#2563EB' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <circle cx="5.5" cy="17.5" r="3.5" />
                    <circle cx="18.5" cy="17.5" r="3.5" />
                    <path d="M5.5 17.5l4-8h4l2.5 8" />
                  </svg>
                </div>
                <div className="ar-stat-info">
                  <div className="ar-stat-lbl">RIDES DISPATCHED</div>
                  <div className="ar-stat-val">{rentalsList.length}</div>
                  <div className="ar-stat-sub">{returnsCount} returned</div>
                </div>
              </div>

              <div className="ar-stat-card">
                <div className="ar-stat-ic" style={{ background: '#059669' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <rect x="2" y="7" width="16" height="10" rx="2" />
                    <path d="M22 11v2" />
                  </svg>
                </div>
                <div className="ar-stat-info">
                  <div className="ar-stat-lbl">BATTERY SWAPS</div>
                  <div className="ar-stat-val">{swapCount}</div>
                  <div className="ar-stat-sub">Zone swaps</div>
                </div>
              </div>

              <div className="ar-stat-card">
                <div className="ar-stat-ic" style={{ background: '#F97316' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                    <polyline points="22 4 12 14.01 9 11.01" />
                  </svg>
                </div>
                <div className="ar-stat-info">
                  <div className="ar-stat-lbl">COMPLETION RATE</div>
                  <div className="ar-stat-val">{completionRate}%</div>
                  <div className="ar-stat-sub">Zone operations</div>
                </div>
              </div>
            </div>

            {/* Tabs & Back Link */}
            <div className="att-tabs-bar">
              <div className="att-seg">
                <button
                  type="button"
                  className={`att-seg-btn ${activeTab === 'attendance' ? 'active' : ''}`}
                  onClick={() => setActiveTab('attendance')}
                >
                  Clock-In Interval
                </button>
                <button
                  type="button"
                  className={`att-seg-btn ${activeTab === 'evaluation' ? 'active' : ''}`}
                  onClick={() => setActiveTab('evaluation')}
                >
                  Evaluation Dashboard
                </button>
                <button
                  type="button"
                  className={`att-seg-btn ${activeTab === 'calendar' ? 'active' : ''}`}
                  onClick={() => setActiveTab('calendar')}
                >
                  Monthly Log &amp; Statement
                </button>
              </div>

              <Link href="/employee-dashboard" className="att-btn-secondary">
                ← Back to Employee Dashboard
              </Link>
            </div>

            {apiError && (
              <div style={{ padding: '12px 16px', borderRadius: '10px', background: '#FEF2F2', border: '1.5px solid #FECACA', color: '#DC2626', fontSize: '13px', fontWeight: 600 }}>
                {apiError}
              </div>
            )}
            {apiSuccess && (
              <div style={{ padding: '12px 16px', borderRadius: '10px', background: '#ECFDF5', border: '1.5px solid #A7F3D0', color: '#059669', fontSize: '13px', fontWeight: 600 }}>
                {apiSuccess}
              </div>
            )}

            {/* TAB 1: CLOCK-IN INTERVAL */}
            {activeTab === 'attendance' && (
              <div className="att-grid-2">
                <div className="sa-card">
                  <div className="sa-card-hdr">
                    <span className="sa-card-title">Clock-In Interval Terminal</span>
                    <span className="emp-badge" style={{ background: clockStatus === 'clocked_in' ? '#ECFDF5' : '#F1F5F9', color: clockStatus === 'clocked_in' ? '#059669' : '#64748B' }}>
                      {clockStatus === 'clocked_in' ? '● Active Session' : clockStatus === 'on_break' ? '⏸ On Break' : '○ Not Clocked In'}
                    </span>
                  </div>
                  <div className="sa-card-body">
                    <div className="att-clock-face">
                      <div>
                        <div className="att-time-big">{currentTime || '--:--:--'}</div>
                        <div style={{ fontSize: '12.5px', color: '#64748B', fontWeight: 600, marginTop: '4px' }}>
                          {currentDate} • {employeeZone}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {clockStatus === 'clocked_out' ? (
                          <button type="button" className="att-btn-primary" disabled={loadingAction} onClick={handleClockIn}>
                            {loadingAction ? 'Clocking In...' : 'Clock In Now'}
                          </button>
                        ) : (
                          <>
                            <button type="button" className="att-btn-secondary" onClick={handleToggleBreak}>
                              {clockStatus === 'on_break' ? 'Resume Shift' : 'Take Break'}
                            </button>
                            <button type="button" className="att-btn-danger" disabled={loadingAction} onClick={handleClockOut}>
                              {loadingAction ? 'Clocking Out...' : 'Clock Out'}
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    <div style={{ marginTop: '14px' }}>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', marginBottom: '6px' }}>
                        Assigned Shift
                      </label>
                      <select
                        value={selectedShift}
                        onChange={(e) => setSelectedShift(e.target.value)}
                        style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '13px', fontWeight: 600 }}
                      >
                        <option>Morning Shift (08:00 AM – 04:00 PM)</option>
                        <option>Afternoon Shift (01:00 PM – 09:00 PM)</option>
                        <option>Full Day Hub Shift (09:00 AM – 06:00 PM)</option>
                      </select>
                    </div>

                    <div className="att-interval-grid">
                      <div className="att-interval-box">
                        <div className="att-interval-lbl">Clock In</div>
                        <div className="att-interval-val">{clockInTime}</div>
                      </div>
                      <div className="att-interval-box">
                        <div className="att-interval-lbl">Clock Out</div>
                        <div className="att-interval-val">{clockOutTime}</div>
                      </div>
                      <div className="att-interval-box">
                        <div className="att-interval-lbl">Elapsed Interval</div>
                        <div className="att-interval-val" style={{ color: '#2A195C' }}>{elapsedHours}</div>
                      </div>
                      <div className="att-interval-box">
                        <div className="att-interval-lbl">Break Time</div>
                        <div className="att-interval-val">{breakTime}</div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="sa-card">
                  <div className="sa-card-hdr">
                    <span className="sa-card-title">Operator Profile &amp; Shift Summary</span>
                  </div>
                  <div className="sa-card-body">
                    <div className="att-summary-row">
                      <span style={{ color: '#64748B', fontWeight: 600 }}>Employee Name</span>
                      <strong>{employeeName || '—'}</strong>
                    </div>
                    <div className="att-summary-row">
                      <span style={{ color: '#64748B', fontWeight: 600 }}>Role</span>
                      <strong>{employeeRole}</strong>
                    </div>
                    <div className="att-summary-row">
                      <span style={{ color: '#64748B', fontWeight: 600 }}>Assigned Zone</span>
                      <strong>{employeeZone}</strong>
                    </div>
                    <div className="att-summary-row">
                      <span style={{ color: '#64748B', fontWeight: 600 }}>Total Shifts Logged</span>
                      <strong>{attendanceRecords.length}</strong>
                    </div>
                    <div className="att-summary-row">
                      <span style={{ color: '#64748B', fontWeight: 600 }}>Total Hours Worked</span>
                      <strong style={{ color: '#2A195C' }}>{totalHoursLogged} hrs</strong>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: EVALUATION DASHBOARD */}
            {activeTab === 'evaluation' && (
              <div className="att-grid-2">
                <div className="sa-card">
                  <div className="sa-card-hdr">
                    <span className="sa-card-title">Logged Shift Hours Trend</span>
                    <span style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600 }}>
                      Recent {Math.min(10, attendanceRecords.length)} shifts
                    </span>
                  </div>
                  <div className="sa-card-body">
                    {attendanceRecords.length === 0 ? (
                      <div style={{ height: '220px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748B', fontSize: '13px', fontWeight: 600 }}>
                        No shift logs available to chart yet.
                      </div>
                    ) : (
                      <div style={{ height: '220px', position: 'relative' }}>
                        <Line
                          data={{
                            labels: attendanceRecords.slice(0, 10).reverse().map((r) => r.date),
                            datasets: [
                              {
                                label: 'Hours Worked',
                                data: attendanceRecords.slice(0, 10).reverse().map((r) => Number(((r.minutes || 0) / 60).toFixed(2))),
                                borderColor: '#2A195C',
                                backgroundColor: 'rgba(42, 25, 92, 0.1)',
                                fill: true,
                                tension: 0.35,
                              },
                            ],
                          }}
                          options={{
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: { legend: { display: true, position: 'top' } },
                            scales: { y: { beginAtZero: true } },
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div className="sa-card">
                  <div className="sa-card-hdr">
                    <span className="sa-card-title">Operational Evaluation Metrics</span>
                  </div>
                  <div className="sa-card-body">
                    <div className="att-summary-row">
                      <span style={{ color: '#64748B', fontWeight: 600 }}>Shifts Completed</span>
                      <strong>{attendanceRecords.filter((r) => r.status === 'Completed').length}</strong>
                    </div>
                    <div className="att-summary-row">
                      <span style={{ color: '#64748B', fontWeight: 600 }}>Total Hours Worked</span>
                      <strong>{totalHoursLogged} hrs</strong>
                    </div>
                    <div className="att-summary-row">
                      <span style={{ color: '#64748B', fontWeight: 600 }}>Rides Dispatched ({employeeZone})</span>
                      <strong>{rentalsList.length}</strong>
                    </div>
                    <div className="att-summary-row">
                      <span style={{ color: '#64748B', fontWeight: 600 }}>Returns Processed</span>
                      <strong>{returnsCount}</strong>
                    </div>
                    <div className="att-summary-row">
                      <span style={{ color: '#64748B', fontWeight: 600 }}>Battery Swaps</span>
                      <strong>{swapCount}</strong>
                    </div>
                    <div className="att-summary-row">
                      <span style={{ color: '#64748B', fontWeight: 600 }}>Return Completion Rate</span>
                      <strong style={{ color: '#059669' }}>{completionRate}%</strong>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: MONTHLY LOG & STATEMENT */}
            {activeTab === 'calendar' && (
              <div className="sa-card">
                <div className="sa-card-hdr">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span className="sa-card-title">Monthly Attendance Log &amp; Statement</span>
                    <span style={{ background: '#F1F5F9', color: '#334155', padding: '3px 9px', borderRadius: '999px', fontSize: '11px', fontWeight: 700 }}>
                      {filteredLogs.length} Records
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <input
                      type="text"
                      value={logSearch}
                      onChange={(e) => setLogSearch(e.target.value)}
                      placeholder="Filter by date, shift, zone..."
                      style={{ padding: '7px 11px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '12px', outline: 'none' }}
                    />
                    <button type="button" className="att-btn-secondary" onClick={handleExportStatement} disabled={!filteredLogs.length}>
                      Export CSV Statement
                    </button>
                  </div>
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <table className="emp-tbl">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Shift</th>
                        <th>Clock In</th>
                        <th>Clock Out</th>
                        <th>Duration</th>
                        <th>Zone</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredLogs.length === 0 ? (
                        <tr>
                          <td colSpan={7} style={{ textAlign: 'center', padding: '28px', color: '#64748B' }}>
                            No attendance records found for {employeeName || 'this employee'}.
                          </td>
                        </tr>
                      ) : (
                        filteredLogs.map((r, idx) => (
                          <tr key={r.id || idx}>
                            <td style={{ fontWeight: 700, color: '#0F172A' }}>{r.date}</td>
                            <td>{r.shift}</td>
                            <td style={{ fontWeight: 700, color: '#059669' }}>{r.in}</td>
                            <td style={{ fontWeight: 700, color: '#2A195C' }}>{r.out}</td>
                            <td style={{ fontWeight: 700 }}>{r.hours}</td>
                            <td>{r.zone}</td>
                            <td>
                              <span
                                className="emp-badge"
                                style={{
                                  background: r.status === 'On Duty' ? '#EFF6FF' : '#ECFDF5',
                                  color: r.status === 'On Duty' ? '#2563EB' : '#059669',
                                }}
                              >
                                {r.status}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
