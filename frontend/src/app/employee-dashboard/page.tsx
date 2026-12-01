"use client";
import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import Sidebar from "@/components/Sidebar";
import TopBar from "@/components/TopBar";
import { api } from "@/lib/api";
import { Bar, Doughnut } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

type KpiDropdownKey =
  | "dispatches"
  | "battery-swaps"
  | "returns"
  | "ride-due"
  | "active-rides"
  | "fleet-status"
  | null;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function formatRideId(record: any, fallbackIdx = 0): string {
  const candidates = [record?.rider_code, record?.reservation_id, record?.ride_code];
  for (const c of candidates) {
    if (c && !UUID_REGEX.test(String(c).trim())) {
      return String(c).trim();
    }
  }
  const dt = record?.created_at || record?.start_date || record?.reservation_date;
  const d = dt ? new Date(dt) : new Date();
  const safeD = isNaN(d.getTime()) ? new Date() : d;
  const yyyy = safeD.getFullYear();
  const mm = String(safeD.getMonth() + 1).padStart(2, "0");
  const dd = String(safeD.getDate()).padStart(2, "0");
  const seq = String((fallbackIdx + 1)).padStart(3, "0");
  return `EVR-${yyyy}-${mm}-${dd}-${seq}`;
}

const resolveDateTime = (val: any, _timeSource?: any): Date | null => {
  if (!val) return null;
  const d = new Date(val);
  if (isNaN(d.getTime())) return null;
  return d;
};

const fmtDateTime = (val: any, _timeSource?: any) => {
  if (!val) return "—";
  const d = resolveDateTime(val);
  if (!d) return String(val);
  const iso = d.toISOString();
  const isMidnight =
    (d.getHours() === 0 && d.getMinutes() === 0 && d.getSeconds() === 0) ||
    iso.endsWith("00:00:00.000Z") ||
    iso.endsWith("18:30:00.000Z");
  if (isMidnight) {
    return d.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

const fmtCurrency = (val: any) => {
  const num = parseFloat(val || 0);
  if (isNaN(num)) return "₹0";
  return `₹${num.toLocaleString("en-IN")}`;
};

const statusBadgeStyle = (status: string): React.CSSProperties => {
  const s = (status || "").toLowerCase();
  if (
    s.includes("active") ||
    s.includes("completed") ||
    s.includes("paid") ||
    s.includes("success") ||
    s.includes("available") ||
    s.includes("confirmed") ||
    s.includes("verified")
  ) {
    return { background: "#ECFDF5", color: "#059669", border: "1px solid #A7F3D0" };
  }
  if (s.includes("due") || s.includes("overdue") || s.includes("fail") || s.includes("cancel")) {
    return { background: "#FEF2F2", color: "#DC2626", border: "1px solid #FECACA" };
  }
  if (s.includes("charg") || s.includes("pending") || s.includes("retain") || s.includes("review")) {
    return { background: "#EFF6FF", color: "#2563EB", border: "1px solid #BFDBFE" };
  }
  if (s.includes("maint")) {
    return { background: "#FFF7ED", color: "#D97706", border: "1px solid #FDE68A" };
  }
  return { background: "#F1F5F9", color: "#475569", border: "1px solid #CBD5E1" };
};

const EMP_DASH_CSS = `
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

.emp-welcome-card {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 14px;
  padding: 16px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.emp-welcome-title {
  margin: 0;
  font-size: 19px;
  font-weight: 800;
  color: #0F172A;
  font-family: 'Outfit', sans-serif;
  letter-spacing: -0.01em;
}

.emp-welcome-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 4px;
  flex-wrap: wrap;
  font-size: 12px;
  color: #64748B;
  font-weight: 600;
}

.emp-meta-pill {
  background: #F1F5F9;
  color: #334155;
  padding: 3px 9px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
}

.emp-shift-group {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.emp-shift-box {
  background: #F8FAFC;
  border: 1.5px solid #E2E8F0;
  border-radius: 10px;
  padding: 8px 14px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.emp-shift-lbl {
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #64748B;
}

.emp-shift-val {
  font-size: 13px;
  font-weight: 800;
  color: #0F172A;
  display: flex;
  align-items: center;
  gap: 6px;
}

.emp-btn-primary {
  background: #2A195C;
  color: #FFFFFF;
  border: none;
  border-radius: 9px;
  padding: 9px 15px;
  font-size: 12px;
  font-weight: 700;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}

.emp-btn-primary:hover { background: #1E1145; }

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
  cursor: pointer;
  transition: all 0.16s ease;
}

.ar-stat-card:hover {
  border-color: #CBD5E1;
  transform: translateY(-1px);
  box-shadow: 0 6px 16px rgba(15, 23, 42, 0.05);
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

.ar-stat-lbl {
  font-size: 9.5px;
  color: #64748B;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  margin-bottom: 2px;
}

.ar-stat-val {
  font-size: 20px;
  font-weight: 800;
  color: #0F172A;
  line-height: 1.2;
  margin-bottom: 3px;
  font-family: 'Outfit', sans-serif;
}

.ar-stat-trend {
  font-size: 10px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}

.emp-ops-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}

@media (max-width: 1100px) { .emp-ops-grid { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 600px) { .emp-ops-grid { grid-template-columns: 1fr; } }

.emp-ops-card {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 14px;
  padding: 15px 16px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 10px;
}

.emp-ops-card:hover { border-color: #6366F1; }

.emp-ops-top { display: flex; align-items: center; gap: 10px; }

.emp-ops-ic {
  width: 34px;
  height: 34px;
  border-radius: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.emp-ops-title {
  margin: 0;
  font-size: 13.5px;
  font-weight: 800;
  color: #0F172A;
  font-family: 'Outfit', sans-serif;
}

.emp-ops-desc {
  margin: 0;
  font-size: 11.5px;
  line-height: 1.45;
  color: #64748B;
}

.emp-ops-link {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  padding: 7px 11px;
  border-radius: 8px;
  background: #F8FAFC;
  border: 1px solid #E2E8F0;
  color: #2A195C;
  font-size: 12px;
  font-weight: 700;
  text-decoration: none;
}

.emp-ops-link:hover { background: #EEF2FF; border-color: #C7D2FE; }

/* Single Row Graphs (Always 2 columns on desktop/tablet) */
.emp-graphs-row {
  display: grid;
  grid-template-columns: 1.65fr 1fr;
  gap: 16px;
}

@media (max-width: 900px) {
  .emp-graphs-row { grid-template-columns: 1fr; }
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
  padding: 13px 18px;
  border-bottom: 1px solid #E2E8F0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.sa-card-title {
  font-size: 14.5px;
  font-weight: 800;
  color: #0F172A;
  font-family: 'Outfit', sans-serif;
}

.sa-card-sub {
  font-size: 11.5px;
  color: #64748B;
  font-weight: 500;
}

.sa-card-body { padding: 16px 18px; }

.emp-seg {
  display: inline-flex;
  background: #F1F5F9;
  padding: 3px;
  border-radius: 8px;
  gap: 2px;
}

.emp-seg-btn {
  border: none;
  background: transparent;
  padding: 5px 10px;
  font-size: 11.5px;
  font-weight: 700;
  color: #64748B;
  border-radius: 6px;
  cursor: pointer;
}

.emp-seg-btn.active {
  background: #FFFFFF;
  color: #2A195C;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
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

.emp-chip {
  background: #EEF2FF;
  color: #4F46E5;
  padding: 3px 8px;
  border-radius: 6px;
  font-weight: 700;
  font-size: 11.5px;
  white-space: nowrap;
}

.emp-badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}

.emp-link-btn {
  padding: 4px 10px;
  border-radius: 6px;
  border: 1px solid #CBD5E1;
  background: #FFFFFF;
  color: #2A195C;
  font-size: 11.5px;
  font-weight: 700;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
}

.emp-link-btn:hover { background: #EEF2FF; border-color: #6366F1; }

.emp-donut-wrap {
  position: relative;
  width: 165px;
  height: 165px;
  margin: 0 auto 10px;
}

.emp-donut-center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.emp-fleet-leg {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 10px;
  border-radius: 8px;
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
  color: #334155;
}

.emp-fleet-leg:hover { background: #F1F5F9; }

.emp-skeleton {
  height: 74px;
  border-radius: 14px;
  background: linear-gradient(90deg, #F1F5F9 25%, #E2E8F0 50%, #F1F5F9 75%);
  background-size: 200% 100%;
  animation: empPulse 1.4s infinite;
}

@keyframes empPulse {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
`;

function AnimatedCount({ value }: { value: string | number }) {
  const [displayValue, setDisplayValue] = useState<string | number>(value);
  useEffect(() => {
    const str = String(value);
    const numericMatch = str.match(/[\d.]+/g);
    if (!numericMatch) { setDisplayValue(value); return; }
    const target = parseFloat(numericMatch.join(""));
    if (isNaN(target)) { setDisplayValue(value); return; }
    const duration = 650;
    const startTime = performance.now();
    const animate = (now: number) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const ease = progress * (2 - progress);
      const current = Math.floor(ease * target);
      let formatted = String(current);
      if (str.includes("₹")) formatted = "₹" + current.toLocaleString("en-IN");
      else if (str.includes(",")) formatted = current.toLocaleString("en-US");
      else if (str.includes("%")) formatted = current + "%";
      setDisplayValue(formatted);
      if (progress < 1) requestAnimationFrame(animate);
      else setDisplayValue(value);
    };
    requestAnimationFrame(animate);
  }, [value]);
  return <>{displayValue}</>;
}

function getGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return "Good Morning";
  if (hr < 17) return "Good Afternoon";
  return "Good Evening";
}

function formatDurationSince(iso?: string | null): string {
  if (!iso) return "00h 00m 00s";
  const start = new Date(iso).getTime();
  if (isNaN(start)) return "00h 00m 00s";
  const diffSec = Math.max(0, Math.floor((Date.now() - start) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  return `${String(hrs).padStart(2, "0")}h ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
}

export default function EmployeeDashboard() {
  const [employeeName, setEmployeeName] = useState("");
  const [employeeRole, setEmployeeRole] = useState("Operations Executive");
  const [employeeEmail, setEmployeeEmail] = useState("");
  const [activeZone, setActiveZone] = useState("All Zones");

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [dateRangeText, setDateRangeText] = useState("This Month");

  const [loading, setLoading] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const [zoneStats, setZoneStats] = useState<any>(null);
  const [zonePricingData, setZonePricingData] = useState<any>(null);
  const [swapRows, setSwapRows] = useState<any[]>([]);
  const [draftApplications, setDraftApplications] = useState<any[]>([]);
  const [attendanceSession, setAttendanceSession] = useState<any>(null);
  const [shiftDuration, setShiftDuration] = useState<string>("00h 00m 00s");
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  const [chartView, setChartView] = useState<"today" | "week" | "month">("today");

  // Dropdown KPI table state (inline dropdown below KPIs)
  const [activeKpiDropdown, setActiveKpiDropdown] = useState<KpiDropdownKey>(null);
  const [kpiSearch, setKpiSearch] = useState("");
  const [kpiStatusFilter, setKpiStatusFilter] = useState("all");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncSession = () => {
      const name = localStorage.getItem("evegah_user_name") || "Employee";
      const roleName =
        localStorage.getItem("evegah_user_role_name") ||
        localStorage.getItem("evegah_role") ||
        "Operations Executive";
      const email = localStorage.getItem("evegah_user_email") || "";
      const zone =
        localStorage.getItem("evegah_active_zone") ||
        localStorage.getItem("evegah_selected_zone") ||
        localStorage.getItem("evegah_user_zone") ||
        "All Zones";
      setEmployeeName(name);
      setEmployeeRole(roleName);
      setEmployeeEmail(email);
      setActiveZone(zone);
    };
    syncSession();
    window.addEventListener("evegah_active_zone_changed", syncSession);
    window.addEventListener("evegah_zone_changed", syncSession);
    window.addEventListener("evegah_role_changed", syncSession);
    const handleDateEv = (e: any) => {
      if (e?.detail?.startDate && e?.detail?.endDate) {
        setStartDate(e.detail.startDate);
        setEndDate(e.detail.endDate);
        if (e.detail.dateRangeText) setDateRangeText(e.detail.dateRangeText);
      }
    };
    window.addEventListener("evegah_date_filter_changed", handleDateEv);
    return () => {
      window.removeEventListener("evegah_active_zone_changed", syncSession);
      window.removeEventListener("evegah_zone_changed", syncSession);
      window.removeEventListener("evegah_role_changed", syncSession);
      window.removeEventListener("evegah_date_filter_changed", handleDateEv);
    };
  }, []);

  const fetchDashboardData = useCallback(
    async (zoneVal: string, sDate: string, eDate: string, empName: string, silent = false) => {
      try {
        if (!silent) setLoading(true);
        setError(null);

        const params = new URLSearchParams();
        if (zoneVal) params.set("zone", zoneVal);
        if (sDate && eDate) {
          params.set("startDate", sDate);
          params.set("endDate", eDate);
        }

        const swapParams = new URLSearchParams();
        if (zoneVal && zoneVal !== "All Zones") swapParams.set("zone", zoneVal);

        const hasToken =
          typeof window !== "undefined" && Boolean(localStorage.getItem("evegah_token"));

        const [statsRes, swapsRes, draftsRes, attRes, pricingRes] = await Promise.all([
          api.get(`/stats/zone-admin?${params.toString()}`),
          api.get(`/batteries/swap-history?${swapParams.toString()}`).catch(() => ({ data: [] })),
          api.get(`/drafts`).catch(() => ({ drafts: [] })),
          hasToken && empName && empName !== "Employee"
            ? api
                .get(`/attendance/current?employee_name=${encodeURIComponent(empName)}`)
                .catch(() => ({ activeSession: null }))
            : Promise.resolve({ activeSession: null }),
          zoneVal && zoneVal !== "All Zones"
            ? api.get(`/zones/pricing?zone=${encodeURIComponent(zoneVal)}`).catch(() => null)
            : Promise.resolve(null),
        ]);

        if (!statsRes || statsRes.status !== "success" || !statsRes.data) {
          throw new Error(statsRes?.message || "Failed to load zone operational metrics.");
        }

        setZoneStats(statsRes.data);
        setZonePricingData(pricingRes?.data || null);
        setSwapRows(Array.isArray(swapsRes?.data) ? swapsRes.data : []);
        setDraftApplications(
          Array.isArray(draftsRes?.drafts)
            ? draftsRes.drafts
            : Array.isArray(statsRes.data?.draftRegistrations)
            ? statsRes.data.draftRegistrations
            : []
        );
        const session = attRes?.activeSession || null;
        setAttendanceSession(session);
        setShiftDuration(formatDurationSince(session?.clock_in_time));
        setLastSyncedAt(
          new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
        );
      } catch (err: any) {
        console.error("Employee dashboard load error:", err);
        if (!silent) {
          setError(err?.message || "Unable to fetch live dashboard data from backend.");
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!employeeName) return;
    const s =
      startDate ||
      (typeof window !== "undefined" ? localStorage.getItem("evegah_filter_start_date") || "" : "");
    const e =
      endDate ||
      (typeof window !== "undefined" ? localStorage.getItem("evegah_filter_end_date") || "" : "");
    fetchDashboardData(activeZone, s, e, employeeName, false);

    // Real-time silent auto-sync: 15s polling (when visible) + window focus + BroadcastChannel
    const silentRefresh = () => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      fetchDashboardData(activeZone, s, e, employeeName, true);
    };

    const pollTimer = setInterval(silentRefresh, 15000);
    window.addEventListener("focus", silentRefresh);
    document.addEventListener("visibilitychange", silentRefresh);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      bc = new BroadcastChannel("evegah_live_sync");
      bc.onmessage = () => fetchDashboardData(activeZone, s, e, employeeName, true);
    }

    return () => {
      clearInterval(pollTimer);
      window.removeEventListener("focus", silentRefresh);
      document.removeEventListener("visibilitychange", silentRefresh);
      if (bc) bc.close();
    };
  }, [activeZone, startDate, endDate, employeeName, fetchDashboardData]);

  useEffect(() => {
    const t = setInterval(() => {
      setNowTick(Date.now());
      if (attendanceSession?.clock_in_time) {
        setShiftDuration(formatDurationSince(attendanceSession.clock_in_time));
      }
    }, 1000);
    return () => clearInterval(t);
  }, [attendanceSession]);

  const handleDeleteDraft = async (draftId: string) => {
    if (!confirm(`Are you sure you want to discard draft ${draftId}?`)) return;
    try {
      await api.delete(`/drafts/${draftId}`);
      setDraftApplications((prev) => prev.filter((d) => d.draft_id !== draftId));
    } catch (_) {}
  };

  // Real datasets from API
  const rentalsList: any[] = useMemo(
    () => (Array.isArray(zoneStats?.rentals) ? zoneStats.rentals : []),
    [zoneStats]
  );

  const returnsList: any[] = useMemo(
    () =>
      rentalsList.filter((r) => {
        const st = String(r.status || "").toLowerCase();
        return st.includes("return") || st === "completed";
      }),
    [rentalsList]
  );

  const activeRidesList: any[] = useMemo(() => {
    const raw = Array.isArray(zoneStats?.activeRides) ? zoneStats.activeRides : [];
    return raw.filter((r: any) => {
      const st = String(r.status || "").toLowerCase().trim();
      return !["return", "returned", "completed", "cancelled"].includes(st);
    });
  }, [zoneStats]);

  // Ride Due list: combine backend riderPaymentDue + overdue active rides with zone-pricing delay & extra hour calculation
  const dueRidesList: any[] = useMemo(() => {
    const paymentDue: any[] = Array.isArray(zoneStats?.riderPaymentDue)
      ? zoneStats.riderPaymentDue
      : [];
    const nowMs = nowTick;
    const hourlyList: any[] = Array.isArray(zonePricingData?.hourlyPricing)
      ? zonePricingData.hourlyPricing
      : [];
    const pkgList: any[] = Array.isArray(zonePricingData?.packages)
      ? zonePricingData.packages
      : [];

    const enrichDue = (r: any) => {
      const retDateObj = resolveDateTime(r.return_date, r.created_at || r.start_date);
      const retMs = retDateObj ? retDateObj.getTime() : NaN;
      const diffMs = !isNaN(retMs) ? nowMs - retMs : 0;
      const isOverdue = !isNaN(retMs) && diffMs > 0;

      const absMin = Math.max(0, Math.floor(Math.abs(diffMs) / 60000));
      const dd = String(Math.floor(absMin / (60 * 24))).padStart(2, "0");
      const hh = String(Math.floor((absMin % (60 * 24)) / 60)).padStart(2, "0");
      const mm = String(absMin % 60).padStart(2, "0");
      const delayLabel = isNaN(retMs)
        ? "—"
        : isOverdue
        ? `${dd}D:${hh}H:${mm}M delay`
        : `Due in ${dd}D:${hh}H:${mm}M`;

      let extraCharge = 0;
      if (isOverdue) {
        const delayMins = Math.floor(diffMs / 60000);
        const hRule = hourlyList[0];
        const grace = Number(hRule?.gracePeriod || 0);
        const billableMins = Math.max(0, delayMins - grace);
        if (billableMins > 0) {
          const extra15 = Number(hRule?.extraPrice || 0);
          const baseHr = Number(hRule?.basePrice || 0);
          if (extra15 > 0) {
            extraCharge = Math.ceil(billableMins / 15) * extra15;
          } else if (baseHr > 0) {
            extraCharge = Math.ceil(billableMins / 60) * baseHr;
          } else if (pkgList.length > 0) {
            const p = pkgList[0];
            const perHr = Number(p.price || p.base_fare || 0) / Math.max(1, Number(p.duration_hours || 24));
            extraCharge = Math.round(Math.ceil(billableMins / 60) * perHr);
          }
        }
      }

      const baseDue = parseFloat(r.amount_due ?? r.pending_amount ?? 0) || 0;
      const swapDue = parseFloat(r.pending_swap_charges ?? 0) || 0;
      const calculatedDue = baseDue + extraCharge + swapDue;

      return {
        ...r,
        isOverdue,
        delayLabel,
        extraCharge,
        calculatedDue,
        amount_due: calculatedDue,
        due_status: isOverdue ? "Overdue" : r.due_status || "Due Soon",
      };
    };

    const overdueActive = activeRidesList
      .filter((r) => r.return_date && new Date(r.return_date).getTime() <= nowMs + 2 * 3600 * 1000)
      .map(enrichDue);

    const combined = paymentDue.map(enrichDue);
    overdueActive.forEach((oa) => {
      const exists = combined.some(
        (c) =>
          (c.mobile && oa.mobile && c.mobile === oa.mobile) ||
          (c.vehicle_id && oa.vehicle_id && c.vehicle_id === oa.vehicle_id)
      );
      if (!exists) combined.push(oa);
    });
    return combined;
  }, [zoneStats, activeRidesList, zonePricingData, nowTick]);

  const totalDueAmount = useMemo(
    () =>
      dueRidesList.reduce(
        (sum, r) => sum + (parseFloat(r.amount_due ?? r.fare ?? r.rent ?? 0) || 0),
        0
      ),
    [dueRidesList]
  );

  const recentReservations: any[] = useMemo(
    () => (Array.isArray(zoneStats?.recentReservations) ? zoneStats.recentReservations : []),
    [zoneStats]
  );

  const filteredSwaps: any[] = useMemo(() => {
    if (!startDate || !endDate) return swapRows;
    const sTime = new Date(`${startDate}T00:00:00`).getTime();
    const eTime = new Date(`${endDate}T23:59:59`).getTime();
    return swapRows.filter((sw) => {
      if (!sw.created_at) return true;
      const t = new Date(sw.created_at).getTime();
      return t >= sTime && t <= eTime;
    });
  }, [swapRows, startDate, endDate]);

  // Real Operational Analytics Graph aggregation
  const analyticsChart = useMemo(() => {
    const now = new Date();
    if (chartView === "today") {
      const hours = ["08:00", "10:00", "12:00", "14:00", "16:00", "18:00", "20:00", "22:00"];
      const dispatches = new Array(hours.length).fill(0);
      const swaps = new Array(hours.length).fill(0);
      const returns = new Array(hours.length).fill(0);

      const getBucket = (dt: any) => {
        const d = new Date(dt);
        if (isNaN(d.getTime())) return -1;
        const h = d.getHours();
        return Math.min(Math.max(Math.floor((h - 8) / 2), 0), hours.length - 1);
      };

      rentalsList.forEach((r) => {
        const b = getBucket(r.created_at || r.start_date);
        if (b >= 0) {
          dispatches[b] += 1;
          const st = String(r.status || "").toLowerCase();
          if (st.includes("return") || st === "completed") returns[b] += 1;
        }
      });

      filteredSwaps.forEach((sw) => {
        const b = getBucket(sw.created_at);
        if (b >= 0) swaps[b] += 1;
      });

      return { labels: hours, dispatches, swaps, returns };
    }

    const daysCount = chartView === "week" ? 7 : 15;
    const labels: string[] = [];
    const dispatches = new Array(daysCount).fill(0);
    const swaps = new Array(daysCount).fill(0);
    const returns = new Array(daysCount).fill(0);
    const keyMap = new Map<string, number>();

    for (let i = daysCount - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate()
      ).padStart(2, "0")}`;
      keyMap.set(key, labels.length);
      labels.push(d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }));
    }

    const getDayKey = (dt: any) => {
      const d = new Date(dt);
      if (isNaN(d.getTime())) return "";
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate()
      ).padStart(2, "0")}`;
    };

    rentalsList.forEach((r) => {
      const idx = keyMap.get(getDayKey(r.created_at || r.start_date));
      if (idx !== undefined) {
        dispatches[idx] += 1;
        const st = String(r.status || "").toLowerCase();
        if (st.includes("return") || st === "completed") returns[idx] += 1;
      }
    });

    filteredSwaps.forEach((sw) => {
      const idx = keyMap.get(getDayKey(sw.created_at));
      if (idx !== undefined) swaps[idx] += 1;
    });

    return { labels, dispatches, swaps, returns };
  }, [chartView, rentalsList, filteredSwaps]);

  // Fleet Status Breakdown from telemetryFleet (uses vehicle_status || status)
  const fleetBreakdown = useMemo(() => {
    const fleet: any[] = Array.isArray(zoneStats?.telemetryFleet) ? zoneStats.telemetryFleet : [];
    const counts = { Available: 0, "On Ride": 0, Charging: 0, Maintenance: 0, Unavailable: 0 };
    fleet.forEach((v) => {
      const st = String(v.vehicle_status || v.status || "").toLowerCase();
      if (st.includes("avail")) counts.Available += 1;
      else if (st.includes("active") || st.includes("ride") || st.includes("rent") || st.includes("use")) counts["On Ride"] += 1;
      else if (st.includes("charg")) counts.Charging += 1;
      else if (st.includes("maint") || st.includes("repair")) counts.Maintenance += 1;
      else counts.Unavailable += 1;
    });
    return { fleet, counts, total: fleet.length };
  }, [zoneStats]);

  const kpiCards = [
    {
      id: "dispatches" as KpiDropdownKey,
      label: "RIDES DISPATCHED",
      value: zoneStats?.kpis?.totalRentals?.value ?? rentalsList.length,
      sub: dateRangeText,
      bg: "#2A195C",
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <circle cx="5.5" cy="17.5" r="3.5" />
          <circle cx="18.5" cy="17.5" r="3.5" />
          <path d="M15 6a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm-3 5.5l3-5.5h3" />
          <path d="M5.5 17.5l4-8h4l2.5 8" />
        </svg>
      ),
    },
    {
      id: "battery-swaps" as KpiDropdownKey,
      label: "BATTERY SWAPS",
      value: filteredSwaps.length,
      sub: "Completed swaps",
      bg: "#10B981",
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <rect x="2" y="7" width="16" height="10" rx="2" />
          <path d="M22 11v2" />
          <path d="M9 10l-2 3h4l-2 3" />
        </svg>
      ),
    },
    {
      id: "returns" as KpiDropdownKey,
      label: "RETURNS PROCESSED",
      value: returnsList.length,
      sub: "Returned & inspected",
      bg: "#2563EB",
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
          <polyline points="22 4 12 14.01 9 11.01" />
        </svg>
      ),
    },
    {
      id: "ride-due" as KpiDropdownKey,
      label: "RIDE DUE",
      value: dueRidesList.length,
      sub: `${fmtCurrency(totalDueAmount)} pending`,
      bg: "#DC2626",
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      ),
    },
    {
      id: "active-rides" as KpiDropdownKey,
      label: "ACTIVE RIDES",
      value: activeRidesList.length,
      sub: "Vehicles on road",
      bg: "#F97316",
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
        </svg>
      ),
    },
  ];

  const toggleKpiDropdown = (key: KpiDropdownKey, statusFilter = "all") => {
    setKpiSearch("");
    setKpiStatusFilter(statusFilter);
    setActiveKpiDropdown((prev) => (prev === key && statusFilter === "all" ? null : key));
  };

  const activeDropdownConfig = useMemo(() => {
    if (!activeKpiDropdown) return null;
    const map: Record<string, { title: string; rows: any[] }> = {
      dispatches: { title: `Dispatched Ride Details — ${activeZone}`, rows: rentalsList },
      "battery-swaps": { title: `Battery Swap Details — ${activeZone}`, rows: filteredSwaps },
      returns: { title: `Return Ride Details — ${activeZone}`, rows: returnsList },
      "ride-due": { title: `Ride Due & Overdue Details — ${activeZone}`, rows: dueRidesList },
      "active-rides": { title: `Currently Active Rides — ${activeZone}`, rows: activeRidesList },
      "fleet-status": { title: `Zone Fleet Vehicles — ${activeZone}`, rows: fleetBreakdown.fleet },
    };
    const cfg = map[activeKpiDropdown];
    if (!cfg) return null;

    const q = kpiSearch.trim().toLowerCase();
    const filtered = cfg.rows.filter((r) => {
      if (kpiStatusFilter !== "all") {
        const st = String(r.vehicle_status || r.status || r.due_status || r.payment_status || "").toLowerCase();
        if (!st.includes(kpiStatusFilter.toLowerCase())) return false;
      }
      if (!q) return true;
      return Object.values(r).some(
        (v) => v !== null && v !== undefined && String(v).toLowerCase().includes(q)
      );
    });

    return { ...cfg, filtered };
  }, [
    activeKpiDropdown,
    activeZone,
    rentalsList,
    filteredSwaps,
    returnsList,
    dueRidesList,
    activeRidesList,
    fleetBreakdown.fleet,
    kpiSearch,
    kpiStatusFilter,
  ]);

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: EMP_DASH_CSS }} />
      <div className="ev-shell">
        <Sidebar activePath="/employee-dashboard" />
        <div className="ev-main">
          <TopBar
            title="Employee Dashboard"
            subtitle={`Hub Operations Desk • ${activeZone}`}
            hideZone={false}
            onDateChange={(s, e, txt) => {
              setStartDate(s);
              setEndDate(e);
              setDateRangeText(txt);
            }}
          />

          <div className="ev-body">
            {/* Welcome & Shift Status Bar */}
            <div className="emp-welcome-card">
              <div>
                <h1 className="emp-welcome-title">
                  {getGreeting()}, {employeeName || "Employee"}
                </h1>
                <div className="emp-welcome-meta">
                  <span className="emp-meta-pill">{employeeRole}</span>
                  <span>{activeZone}</span>
                  {employeeEmail && <span>• {employeeEmail}</span>}
                  <span style={{ color: "#059669", fontWeight: 700 }}>
                    • ● Live Auto-Sync{lastSyncedAt ? ` (${lastSyncedAt})` : ""}
                  </span>
                </div>
              </div>

              <div className="emp-shift-group">
                <div className="emp-shift-box">
                  <span className="emp-shift-lbl">Shift Status</span>
                  <span
                    className="emp-shift-val"
                    style={{ color: attendanceSession ? "#059669" : "#64748B" }}
                  >
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: "50%",
                        background: attendanceSession ? "#10B981" : "#94A3B8",
                      }}
                    />
                    {attendanceSession ? "On Duty" : "Off Duty"}
                  </span>
                </div>
                <div className="emp-shift-box">
                  <span className="emp-shift-lbl">Shift Duration</span>
                  <span className="emp-shift-val">{shiftDuration}</span>
                </div>
                <Link href="/attendance" className="emp-btn-primary">
                  Clock-In &amp; Evaluation →
                </Link>
              </div>
            </div>

            {error && (
              <div
                style={{
                  padding: "12px 16px",
                  borderRadius: "10px",
                  background: "#FEF2F2",
                  border: "1.5px solid #FECACA",
                  color: "#DC2626",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  fontSize: "13px",
                  fontWeight: 600,
                }}
              >
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => fetchDashboardData(activeZone, startDate, endDate, employeeName)}
                  className="emp-link-btn"
                  style={{ color: "#DC2626", borderColor: "#FCA5A5" }}
                >
                  Retry
                </button>
              </div>
            )}

            {/* 5 Zone Admin Style Clickable KPI Cards (immediate render with counter animation, no whole-page skeleton) */}
            <div className="ar-stats-row">
              {kpiCards.map((k) => {
                const isActive = activeKpiDropdown === k.id;
                return (
                  <div
                    key={String(k.id)}
                    className="ar-stat-card"
                    onClick={() => toggleKpiDropdown(k.id)}
                    style={{
                      border: isActive ? `2px solid ${k.bg}` : "1.5px solid #E2E8F0",
                      background: isActive ? "#FAF8FF" : "#FFFFFF",
                    }}
                    title={`Click to ${isActive ? "collapse" : "expand"} ${k.label} table`}
                  >
                    <div className="ar-stat-ic" style={{ background: k.bg }}>
                      {k.icon}
                    </div>
                    <div className="ar-stat-info">
                      <div className="ar-stat-lbl">{k.label}</div>
                      <div className="ar-stat-val">
                        <AnimatedCount value={k.value} />
                      </div>
                      <div className="ar-stat-trend" style={{ color: "#64748B" }}>
                        <span>{loading && !zoneStats ? "Syncing..." : k.sub}</span>
                        <span
                          style={{
                            fontSize: "9.5px",
                            fontWeight: 800,
                            padding: "2px 6px",
                            borderRadius: "4px",
                            background: isActive ? k.bg : "#F1F5F9",
                            color: isActive ? "#FFFFFF" : "#64748B",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {isActive ? "▲ Open" : "▼ Table"}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Inline Dropdown KPI Detail Table Panel */}
            {activeDropdownConfig && (
              <div
                className="sa-card"
                style={{ border: "2px solid #4F46E5", boxShadow: "0 10px 24px rgba(79, 70, 229, 0.1)" }}
              >
                <div className="sa-card-hdr" style={{ background: "#F8FAFC" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                    <span className="sa-card-title">{activeDropdownConfig.title}</span>
                    <span className="emp-meta-pill" style={{ background: "#2A195C", color: "#FFFFFF" }}>
                      {activeDropdownConfig.filtered.length} Records
                    </span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <input
                      type="text"
                      value={kpiSearch}
                      onChange={(e) => setKpiSearch(e.target.value)}
                      placeholder="Quick filter..."
                      style={{
                        padding: "6px 10px",
                        border: "1.5px solid #CBD5E1",
                        borderRadius: "8px",
                        fontSize: "12px",
                        outline: "none",
                        width: "180px",
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setActiveKpiDropdown(null)}
                      className="emp-link-btn"
                    >
                      ✕ Close
                    </button>
                  </div>
                </div>
                <div style={{ overflowX: "auto", maxHeight: "340px" }}>
                  <table className="emp-tbl">
                    <thead>
                      {activeKpiDropdown === "battery-swaps" ? (
                        <tr>
                          <th>Swap ID</th>
                          <th>Rider</th>
                          <th>Vehicle</th>
                          <th>Old Battery</th>
                          <th>New Battery</th>
                          <th>SOC</th>
                          <th>Swap Time</th>
                          <th>Status</th>
                        </tr>
                      ) : activeKpiDropdown === "fleet-status" ? (
                        <tr>
                          <th>Vehicle Code</th>
                          <th>Model</th>
                          <th>Zone</th>
                          <th>Battery SOC</th>
                          <th>Status</th>
                        </tr>
                      ) : (
                        <tr>
                          <th>Ride ID</th>
                          <th>Rider Name</th>
                          <th>Mobile</th>
                          <th>Vehicle</th>
                          <th>Package</th>
                          <th>Amount</th>
                          <th>Return / Time</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      )}
                    </thead>
                    <tbody>
                      {activeDropdownConfig.filtered.length === 0 ? (
                        <tr>
                          <td colSpan={9} style={{ textAlign: "center", padding: "24px", color: "#64748B" }}>
                            No records found in {activeZone}.
                          </td>
                        </tr>
                      ) : (
                        activeDropdownConfig.filtered.map((r: any, idx: number) => {
                          if (activeKpiDropdown === "battery-swaps") {
                            return (
                              <tr key={r.id || idx}>
                                <td style={{ fontWeight: 700, color: "#2A195C" }}>
                                  {r.swap_id || `SWP-${r.id || idx + 1}`}
                                </td>
                                <td style={{ fontWeight: 700, color: "#0F172A" }}>{r.rider_name || "Rider"}</td>
                                <td><span className="emp-chip">{r.vehicle_number || "—"}</span></td>
                                <td>{r.old_battery_id || "—"}</td>
                                <td style={{ fontWeight: 700, color: "#059669" }}>{r.new_battery_id || "—"}</td>
                                <td>{r.new_soc !== undefined && r.new_soc !== null ? `${r.new_soc}%` : "—"}</td>
                                <td>{fmtDateTime(r.created_at)}</td>
                                <td>
                                  <span className="emp-badge" style={statusBadgeStyle(r.status || "Completed")}>
                                    {r.status || "Completed"}
                                  </span>
                                </td>
                              </tr>
                            );
                          }
                          if (activeKpiDropdown === "fleet-status") {
                            const vStatus = r.vehicle_status || r.status || "Available";
                            return (
                              <tr key={r.id || idx}>
                                <td style={{ fontWeight: 700, color: "#2A195C" }}>
                                  {r.code || r.vehicle_number || "—"}
                                </td>
                                <td style={{ fontWeight: 700, color: "#0F172A" }}>
                                  {r.evegah_model_name || r.vehicle_model || r.model || "EV Scooter"}
                                </td>
                                <td>{r.zone || activeZone}</td>
                                <td>{r.battery_pct !== undefined && r.battery_pct !== null ? `${r.battery_pct}%` : r.battery_soc !== undefined && r.battery_soc !== null ? `${r.battery_soc}%` : "—"}</td>
                                <td>
                                  <span className="emp-badge" style={statusBadgeStyle(vStatus)}>
                                    {vStatus}
                                  </span>
                                </td>
                              </tr>
                            );
                          }
                          const st = r.due_status || r.status || "Active";
                          return (
                            <tr key={r.id || idx}>
                              <td style={{ fontWeight: 700, color: "#2A195C" }}>
                                {formatRideId(r, idx)}
                              </td>
                              <td style={{ fontWeight: 700, color: "#0F172A" }}>
                                {r.rider_name || r.customer_name || "Rider"}
                              </td>
                              <td>{r.mobile || "—"}</td>
                              <td>
                                <span className="emp-chip">
                                  {r.vehicle_number || r.vehicle_id || "—"}
                                </span>
                              </td>
                              <td>{r.package_name || r.package_type || "Rental"}</td>
                              <td style={{ fontWeight: 700 }}>
                                {fmtCurrency(r.amount_due ?? r.amount ?? r.total ?? r.fare ?? r.rent)}
                              </td>
                              <td>{fmtDateTime(r.return_date || r.created_at)}</td>
                              <td>
                                <span className="emp-badge" style={statusBadgeStyle(st)}>
                                  {st}
                                </span>
                              </td>
                              <td>
                                <div style={{ display: "flex", gap: "6px" }}>
                                  <Link href="/return-ride" className="emp-link-btn">Return</Link>
                                  <Link href="/extend-ride" className="emp-link-btn">Extend</Link>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 4-Card Hub Operations Action Desk */}
            <div className="emp-ops-grid">
              {[
                {
                  title: "New Ride Dispatch",
                  desc: "Register rider, complete KYC, select available EV and dispatch rental.",
                  action: "Start New Ride →",
                  href: "/new-rider",
                  bg: "#EEF2FF",
                  color: "#4F46E5",
                },
                {
                  title: "Retain & Extend Ride",
                  desc: "Renew ongoing rental package or extend duration with auto pricing.",
                  action: "Retain / Extend →",
                  href: "/retain-rider",
                  bg: "#EFF6FF",
                  color: "#2563EB",
                },
                {
                  title: "Rapid Battery Swap",
                  desc: "Record battery replacement, check SOC and assign charged pack.",
                  action: "Swap Battery →",
                  href: "/battery-swap",
                  bg: "#ECFDF5",
                  color: "#059669",
                },
                {
                  title: "Return Ride & Settlement",
                  desc: "Inspect vehicle, process return and settle pending ride dues.",
                  action: "Process Return →",
                  href: "/return-ride",
                  bg: "#FFF7ED",
                  color: "#D97706",
                },
              ].map((card) => (
                <div key={card.title} className="emp-ops-card">
                  <div>
                    <div className="emp-ops-top">
                      <div className="emp-ops-ic" style={{ background: card.bg, color: card.color }}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                        </svg>
                      </div>
                      <h3 className="emp-ops-title">{card.title}</h3>
                    </div>
                    <p className="emp-ops-desc" style={{ marginTop: "6px" }}>{card.desc}</p>
                  </div>
                  <Link href={card.href} className="emp-ops-link">
                    <span>{card.action}</span>
                  </Link>
                </div>
              ))}
            </div>

            {/* Single Row Graphs: Operational Activity Line Chart + Fleet Status Doughnut */}
            <div className="emp-graphs-row">
              <div className="sa-card">
                <div className="sa-card-hdr">
                  <div>
                    <div className="sa-card-title">Employee Operational Activity</div>
                    <div className="sa-card-sub">
                      Dispatches, battery swaps &amp; returns ({chartView === "today" ? "Hourly" : "Daily"})
                    </div>
                  </div>
                  <div className="emp-seg">
                    {(["today", "week", "month"] as const).map((v) => (
                      <button
                        key={v}
                        type="button"
                        className={`emp-seg-btn ${chartView === v ? "active" : ""}`}
                        onClick={() => setChartView(v)}
                      >
                        {v === "today" ? "Today" : v === "week" ? "This Week" : "This Month"}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="sa-card-body">
                  {loading && !zoneStats ? (
                    <div className="emp-skeleton" style={{ height: "210px" }} />
                  ) : rentalsList.length === 0 && filteredSwaps.length === 0 ? (
                    <div
                      style={{
                        height: "210px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "#64748B",
                        fontSize: "13px",
                        fontWeight: 600,
                      }}
                    >
                      No operational activity recorded in {activeZone} for {dateRangeText}.
                    </div>
                  ) : (
                    <div style={{ height: "210px", position: "relative" }}>
                      <Bar
                        data={{
                          labels: analyticsChart.labels,
                          datasets: [
                            {
                              label: "Rides Dispatched",
                              data: analyticsChart.dispatches,
                              backgroundColor: "#4F46E5",
                              borderRadius: 5,
                            },
                            {
                              label: "Battery Swaps",
                              data: analyticsChart.swaps,
                              backgroundColor: "#10B981",
                              borderRadius: 5,
                            },
                            {
                              label: "Returns Processed",
                              data: analyticsChart.returns,
                              backgroundColor: "#2563EB",
                              borderRadius: 5,
                            },
                          ],
                        }}
                        options={{
                          responsive: true,
                          maintainAspectRatio: false,
                          plugins: { legend: { display: true, position: "top" } },
                          scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="sa-card">
                <div className="sa-card-hdr">
                  <span className="sa-card-title">Fleet &amp; Operations Status</span>
                  <span className="emp-meta-pill">{fleetBreakdown.total} EVs</span>
                </div>
                <div className="sa-card-body">
                  {fleetBreakdown.total === 0 ? (
                    <div style={{ textAlign: "center", padding: "36px 12px", color: "#64748B", fontSize: "13px" }}>
                      No fleet telemetry records for {activeZone}.
                    </div>
                  ) : (
                    <>
                      <div className="emp-donut-wrap">
                        <Doughnut
                          data={{
                            labels: ["Available", "On Ride", "Charging", "Maintenance", "Unavailable"],
                            datasets: [
                              {
                                data: [
                                  fleetBreakdown.counts.Available,
                                  fleetBreakdown.counts["On Ride"],
                                  fleetBreakdown.counts.Charging,
                                  fleetBreakdown.counts.Maintenance,
                                  fleetBreakdown.counts.Unavailable,
                                ],
                                backgroundColor: ["#10B981", "#4F46E5", "#2563EB", "#F97316", "#94A3B8"],
                              },
                            ],
                          }}
                          options={{
                            responsive: true,
                            maintainAspectRatio: false,
                            cutout: "70%",
                            plugins: { legend: { display: false } },
                          }}
                        />
                        <div className="emp-donut-center">
                          <span style={{ fontSize: "20px", fontWeight: 800, color: "#0F172A" }}>
                            {fleetBreakdown.total}
                          </span>
                          <span style={{ fontSize: "11px", color: "#64748B", fontWeight: 600 }}>
                            Vehicles
                          </span>
                        </div>
                      </div>
                      {[
                        { label: "Available", color: "#10B981", count: fleetBreakdown.counts.Available, filter: "Available" },
                        { label: "On Ride", color: "#4F46E5", count: fleetBreakdown.counts["On Ride"], filter: "Active" },
                        { label: "Charging", color: "#2563EB", count: fleetBreakdown.counts.Charging, filter: "Charging" },
                        { label: "Maintenance", color: "#F97316", count: fleetBreakdown.counts.Maintenance, filter: "Maintenance" },
                      ].map((seg) => (
                        <div
                          key={seg.label}
                          className="emp-fleet-leg"
                          onClick={() => toggleKpiDropdown("fleet-status", seg.filter)}
                        >
                          <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <span style={{ width: 9, height: 9, borderRadius: "50%", background: seg.color }} />
                            {seg.label}
                          </span>
                          <strong>{seg.count}</strong>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Table 1: Ride Due Table */}
            <div className="sa-card">
              <div className="sa-card-hdr">
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span className="sa-card-title">Ride Due &amp; Overdue Rides</span>
                  <span className="emp-badge" style={statusBadgeStyle("Overdue")}>
                    {dueRidesList.length} Due ({fmtCurrency(totalDueAmount)})
                  </span>
                </div>
                <Link href="/return-ride" className="emp-link-btn">
                  Manage Returns →
                </Link>
              </div>
              <div style={{ overflowX: "auto" }}>
                <table className="emp-tbl">
                  <thead>
                    <tr>
                      <th>Rider &amp; Ride No</th>
                      <th>Mobile</th>
                      <th>Vehicle</th>
                      <th>Package</th>
                      <th>Start Ride Date</th>
                      <th>Return Due</th>
                      <th>Actual Delay</th>
                      <th>Due Amount</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dueRidesList.length === 0 ? (
                      <tr>
                        <td colSpan={10} style={{ textAlign: "center", padding: "24px", color: "#64748B" }}>
                          No due or overdue rides in {activeZone}.
                        </td>
                      </tr>
                    ) : (
                      dueRidesList.slice(0, 8).map((r: any, idx: number) => {
                        const st = r.due_status || r.payment_status || r.status || "Due";
                        return (
                          <tr key={r.id || idx}>
                            <td>
                              <div style={{ fontWeight: 700, color: "#0F172A" }}>
                                {r.rider_name || r.customer_name || "Rider"}
                              </div>
                              <div style={{ fontSize: "11px", fontFamily: "monospace", fontWeight: 700, color: "#4F46E5", marginTop: "2px" }}>
                                {formatRideId(r, idx)}
                              </div>
                            </td>
                            <td>{r.mobile || "—"}</td>
                            <td>
                              <span className="emp-chip">{r.vehicle_number || r.vehicle_id || "—"}</span>
                            </td>
                            <td>{r.package_name || r.package_type || "Rental"}</td>
                            <td>{fmtDateTime(r.start_date || r.rental_start_date || r.created_at, r.created_at)}</td>
                            <td>{fmtDateTime(r.return_date, r.created_at || r.start_date)}</td>
                            <td style={{ fontWeight: 800, color: r.isOverdue ? "#DC2626" : "#D97706", whiteSpace: "nowrap" }}>
                              {r.delayLabel || "—"}
                            </td>
                            <td style={{ fontWeight: 800, color: "#DC2626" }}>
                              {fmtCurrency(r.calculatedDue ?? r.amount_due ?? 0)}
                            </td>
                            <td>
                              <span className="emp-badge" style={statusBadgeStyle(st)}>
                                {st}
                              </span>
                            </td>
                            <td>
                              <div style={{ display: "flex", gap: "6px" }}>
                                <Link href="/return-ride" className="emp-link-btn">Return</Link>
                                <Link href="/extend-ride" className="emp-link-btn">Extend</Link>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Table 2: Currently Active Rides */}
            <div className="sa-card">
              <div className="sa-card-hdr">
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span className="sa-card-title">Currently Active Rides</span>
                  <span className="emp-meta-pill">{activeRidesList.length} Active</span>
                </div>
                <Link href="/rentals" className="emp-link-btn">
                  View All Active Rides →
                </Link>
              </div>
              <div style={{ overflowX: "auto" }}>
                <table className="emp-tbl">
                  <thead>
                    <tr>
                      <th>Ride ID</th>
                      <th>Rider</th>
                      <th>Mobile</th>
                      <th>Vehicle</th>
                      <th>Package</th>
                      <th>Dispatch Time</th>
                      <th>Expected Return</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeRidesList.length === 0 ? (
                      <tr>
                        <td colSpan={9} style={{ textAlign: "center", padding: "24px", color: "#64748B" }}>
                          No active rides in {activeZone}.
                        </td>
                      </tr>
                    ) : (
                      activeRidesList.slice(0, 8).map((r: any, idx: number) => (
                        <tr key={r.id || idx}>
                          <td style={{ fontWeight: 700, color: "#2A195C" }}>
                            {formatRideId(r, idx)}
                          </td>
                          <td style={{ fontWeight: 700, color: "#0F172A" }}>
                            {r.rider_name || r.customer_name || "Rider"}
                          </td>
                          <td>{r.mobile || "—"}</td>
                          <td>
                            <span className="emp-chip">{r.vehicle_number || r.vehicle_id || "—"}</span>
                          </td>
                          <td>{r.package_name || r.package_type || "Rental"}</td>
                          <td>{fmtDateTime(r.start_date || r.created_at, r.created_at)}</td>
                          <td>{fmtDateTime(r.return_date, r.created_at || r.start_date)}</td>
                          <td>
                            <span className="emp-badge" style={statusBadgeStyle(r.status || "Active Ride")}>
                              {r.status || "Active Ride"}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: "flex", gap: "6px" }}>
                              <Link href="/return-ride" className="emp-link-btn">Return</Link>
                              <Link href="/extend-ride" className="emp-link-btn">Extend</Link>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Table 3: Reservation Ride Table */}
            <div className="sa-card">
              <div className="sa-card-hdr">
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span className="sa-card-title">Reservation Rides</span>
                  <span className="emp-meta-pill">{recentReservations.length} Bookings</span>
                </div>
                <Link href="/renters/reserved" className="emp-link-btn">
                  All Reservations →
                </Link>
              </div>
              <div style={{ overflowX: "auto" }}>
                <table className="emp-tbl">
                  <thead>
                    <tr>
                      <th>Reservation ID</th>
                      <th>Customer Name</th>
                      <th>Mobile</th>
                      <th>Vehicle</th>
                      <th>Package</th>
                      <th>Fare</th>
                      <th>Deposit</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentReservations.length === 0 ? (
                      <tr>
                        <td colSpan={8} style={{ textAlign: "center", padding: "24px", color: "#64748B" }}>
                          No reservations found in {activeZone}.
                        </td>
                      </tr>
                    ) : (
                      recentReservations.slice(0, 8).map((r: any, idx: number) => (
                        <tr key={r.id || idx}>
                          <td style={{ fontWeight: 700, color: "#2A195C" }}>
                            {formatRideId(r, idx)}
                          </td>
                          <td style={{ fontWeight: 700, color: "#0F172A" }}>
                            {r.customer_name || r.rider_name || "Rider"}
                          </td>
                          <td>{r.mobile || "—"}</td>
                          <td>
                            <span className="emp-chip">{r.vehicle_number || "Unassigned"}</span>
                          </td>
                          <td>{r.package_type || "Daily"}</td>
                          <td style={{ fontWeight: 700 }}>{fmtCurrency(r.fare)}</td>
                          <td style={{ fontWeight: 700, color: "#059669" }}>{fmtCurrency(r.deposit)}</td>
                          <td>
                            <span className="emp-badge" style={statusBadgeStyle(r.status || "Confirmed")}>
                              {r.status || "Confirmed"}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Table 4: Draft Registrations Table */}
            <div className="sa-card">
              <div className="sa-card-hdr">
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span className="sa-card-title">Draft Registrations &amp; Pending KYC</span>
                  <span className="emp-meta-pill">{draftApplications.length} Drafts</span>
                </div>
                <Link href="/new-rider" className="emp-link-btn">
                  + New Rider →
                </Link>
              </div>
              <div style={{ overflowX: "auto" }}>
                <table className="emp-tbl">
                  <thead>
                    <tr>
                      <th>Draft ID</th>
                      <th>Applicant Name</th>
                      <th>Mobile</th>
                      <th>Package</th>
                      <th>KYC Status</th>
                      <th>Saved At</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {draftApplications.length === 0 ? (
                      <tr>
                        <td colSpan={7} style={{ textAlign: "center", padding: "24px", color: "#64748B" }}>
                          No pending draft registrations.
                        </td>
                      </tr>
                    ) : (
                      draftApplications.slice(0, 8).map((d: any, idx: number) => (
                        <tr key={d.draft_id || d.id || idx}>
                          <td style={{ fontWeight: 700, color: "#2A195C" }}>
                            {d.draft_id || formatRideId(d, idx)}
                          </td>
                          <td style={{ fontWeight: 700, color: "#0F172A" }}>
                            {d.rider_name || d.full_name || "Applicant"}
                          </td>
                          <td>{d.mobile || "—"}</td>
                          <td>{d.package_name || "Not Selected"}</td>
                          <td>
                            <span className="emp-badge" style={statusBadgeStyle(d.kyc_status || "Pending")}>
                              {d.kyc_status || "Pending"}
                            </span>
                          </td>
                          <td>{fmtDateTime(d.created_at || d.updated_at)}</td>
                          <td>
                            <div style={{ display: "flex", gap: "6px" }}>
                              <Link
                                href={`/new-rider?draft=${encodeURIComponent(d.draft_id || "")}`}
                                className="emp-link-btn"
                              >
                                Resume
                              </Link>
                              {d.draft_id && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteDraft(d.draft_id)}
                                  className="emp-link-btn"
                                  style={{ color: "#DC2626", borderColor: "#FECACA" }}
                                >
                                  Discard
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
