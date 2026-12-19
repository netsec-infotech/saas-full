"use client";
import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import Sidebar from "@/components/Sidebar";
import TopBar from "@/components/TopBar";
import { api, getBaseUrl } from "@/lib/api";

const SWAP_HISTORY_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Outfit:wght@500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');

.re-shell { display: flex; min-height: 100vh; background: #F8FAFC; font-family: 'Plus Jakarta Sans', sans-serif; color: #0F172A; }
.re-main { margin-left: 240px; display: flex; flex-direction: column; min-height: 100vh; width: calc(100% - 240px); min-width: 0; }
@media (max-width: 1024px) { .re-main { margin-left: 0; width: 100%; } }
.re-page { flex: 1; padding: 20px 24px 48px; display: flex; flex-direction: column; gap: 18px; }

.re-title-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.re-h1 { font-size: 22px; font-weight: 800; color: #0F172A; margin: 0 0 3px; font-family: 'Outfit', sans-serif; display: flex; align-items: center; gap: 10px; }
.re-h1-badge { font-size: 11px; font-weight: 700; background: #EEF2FF; color: #4F46E5; padding: 3px 10px; border-radius: 999px; }
.re-sub { font-size: 13px; color: #64748B; margin: 0; }

.re-stats { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; }
@media (max-width: 1150px) { .re-stats { grid-template-columns: repeat(3, 1fr); } }
@media (max-width: 720px) { .re-stats { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 480px) { .re-stats { grid-template-columns: 1fr; } }

.re-stat-card { background: #fff; border: 1.5px solid #E2E8F0; border-radius: 14px; padding: 16px; display: flex; align-items: center; gap: 14px; box-shadow: 0 1px 2px rgba(0,0,0,.02); cursor: pointer; transition: all .15s; }
.re-stat-card:hover { border-color: #CBD5E1; transform: translateY(-1px); box-shadow: 0 4px 12px rgba(15,23,42,.05); }
.re-stat-card.active { border-color: #2A195C; background: #FAF9FF; }
.re-stat-ic { width: 40px; height: 40px; border-radius: 10px; color: #fff; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.re-stat-info { min-width: 0; flex: 1; }
.re-stat-lbl { font-size: 9.5px; color: #64748B; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 2px; }
.re-stat-val { font-size: 19px; font-weight: 800; color: #0F172A; line-height: 1.2; margin-bottom: 2px; font-family: 'Outfit', sans-serif; }
.re-stat-trend { font-size: 10px; font-weight: 600; color: #64748B; }

.re-card { background: #fff; border: 1.5px solid #E2E8F0; border-radius: 14px; overflow: hidden; }
.re-filters-bar { padding: 14px 18px; border-bottom: 1px solid #E2E8F0; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; background: #FFF; }
.re-search-wrapper { position: relative; flex: 1 1 240px; }
.re-input-search { width: 100%; padding: 8px 12px 8px 34px; border: 1.5px solid #E2E8F0; border-radius: 9px; font-size: 13px; outline: none; box-sizing: border-box; }
.re-input-search:focus { border-color: #2A195C; }
.re-select { padding: 8px 12px; border: 1.5px solid #E2E8F0; border-radius: 9px; font-size: 12.5px; font-weight: 600; color: #334155; background: #fff; outline: none; }
.re-btn { padding: 8px 14px; border: 1.5px solid #E2E8F0; border-radius: 9px; background: #fff; color: #334155; font-size: 12.5px; font-weight: 700; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 6px; }
.re-btn:hover { border-color: #2A195C; color: #2A195C; }
.re-btn-primary { background: #2A195C; color: #fff; border-color: #2A195C; }
.re-btn-primary:hover { background: #1E1145; color: #fff; }

.re-table-wrap { overflow-x: auto; }
.re-table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
.re-table th { text-align: left; padding: 11px 16px; background: #F8FAFC; color: #64748B; font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; border-bottom: 1px solid #E2E8F0; white-space: nowrap; }
.re-table td { padding: 12px 16px; border-bottom: 1px solid #F1F5F9; color: #334155; vertical-align: middle; }
.re-table tr:hover td { background: #F8FAFC; }
.re-badge-capsule { background: #EEF2FF; color: #4F46E5; padding: 3px 9px; border-radius: 6px; font-weight: 700; font-size: 11.5px; white-space: nowrap; }

.re-card-ft { display: flex; align-items: center; justify-content: space-between; padding: 12px 18px; border-top: 1px solid #E2E8F0; background: #F8FAFC; flex-wrap: wrap; gap: 10px; }
.re-card-ft-lbl { font-size: 12.5px; color: #64748B; }
.re-pg { display: flex; gap: 4px; }
.re-pgb { padding: 5px 10px; border: 1px solid #CBD5E1; background: #fff; border-radius: 6px; font-size: 12px; font-weight: 700; color: #334155; cursor: pointer; }
.re-pgb.cur { background: #2A195C; color: #fff; border-color: #2A195C; }
.re-pgb:disabled { opacity: 0.5; cursor: not-allowed; }
`;

export default function BatterySwapHistoryPage() {
  const [activeZone, setActiveZone] = useState("All Zones");
  const [swaps, setSwaps] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  useEffect(() => {
    const syncZone = () => {
      const z =
        localStorage.getItem("evegah_active_zone") ||
        localStorage.getItem("evegah_selected_zone") ||
        localStorage.getItem("evegah_user_zone") ||
        "All Zones";
      setActiveZone(z);
      setPage(1);
    };
    syncZone();
    window.addEventListener("evegah_active_zone_changed", syncZone);
    window.addEventListener("evegah_zone_changed", syncZone);
    return () => {
      window.removeEventListener("evegah_active_zone_changed", syncZone);
      window.removeEventListener("evegah_zone_changed", syncZone);
    };
  }, []);

  const fetchSwaps = async (zoneVal: string) => {
    setLoading(true);
    try {
      const q = zoneVal && zoneVal !== "All Zones" ? `?zone=${encodeURIComponent(zoneVal)}` : "";
      const res: any = await api.get(`/batteries/swap-history${q}`);
      setSwaps(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      console.error("Failed to fetch swap history:", err);
      setSwaps([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSwaps(activeZone);
  }, [activeZone]);

  const kpis = useMemo(() => {
    const total = swaps.length;
    const completed = swaps.filter((s) => String(s.status || "").toLowerCase() === "completed").length;
    const payLater = swaps.filter((s) => String(s.payment_mode || "").toLowerCase().includes("later")).length;
    const totalRev = swaps.reduce((acc, s) => acc + (parseFloat(s.amount || 0) || 0), 0);
    const todayStr = new Date().toISOString().slice(0, 10);
    const todayCount = swaps.filter((s) => String(s.created_at || "").startsWith(todayStr)).length;
    return { total, completed, payLater, totalRev, todayCount };
  }, [swaps]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return swaps.filter((s) => {
      if (statusFilter !== "all" && String(s.status || "").toLowerCase() !== statusFilter.toLowerCase()) {
        return false;
      }
      if (paymentFilter !== "all") {
        const pm = String(s.payment_mode || "").toLowerCase();
        if (paymentFilter === "pay_later" && !pm.includes("later")) return false;
        if (paymentFilter === "paid" && pm.includes("later")) return false;
      }
      if (!q) return true;
      return `${s.swap_id} ${s.rider_name} ${s.rider_mobile} ${s.vehicle_number} ${s.old_battery_id} ${s.new_battery_id} ${s.zone}`
        .toLowerCase()
        .includes(q);
    });
  }, [swaps, search, statusFilter, paymentFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const exportCsv = () => {
    if (!filtered.length) return;
    const headers = [
      "Swap ID",
      "Rider Name",
      "Mobile",
      "Vehicle",
      "Removed Battery",
      "Added Battery",
      "New SOC",
      "Amount",
      "Payment Mode",
      "Zone",
      "Status",
      "Date",
    ];
    const rows = filtered.map((s) => [
      s.swap_id,
      s.rider_name,
      s.rider_mobile,
      s.vehicle_number,
      s.old_battery_id,
      s.new_battery_id,
      `${s.new_soc ?? 100}%`,
      s.amount,
      s.payment_mode,
      s.zone,
      s.status,
      s.created_at,
    ]);
    const csv = [headers, ...rows].map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Battery_Swap_History_${activeZone.replace(/\s+/g, "_")}_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: SWAP_HISTORY_CSS }} />
      <div className="re-shell">
        <Sidebar activePath="/battery/swap-history" />
        <div className="re-main">
          <TopBar
            title="Battery Swap Records"
            subtitle={`Complete Battery Exchange Ledger & Settlements • ${activeZone}`}
          />

          <div className="re-page">
            <div className="re-title-row">
              <div>
                <h1 className="re-h1">
                  Battery Swap History
                  <span className="re-h1-badge">{activeZone}</span>
                </h1>
                <p className="re-sub">Track all battery swaps, SOC exchanges, Pay Later settlements, and zone activity</p>
              </div>
              <Link href="/battery-swap" className="re-btn re-btn-primary">
                + New Battery Swap
              </Link>
            </div>

            {/* 5 Renter Directory Style KPI Cards */}
            <div className="re-stats">
              {[
                { key: "all", lbl: "TOTAL SWAPS", val: kpis.total, sub: "All recorded swaps", bg: "#2A195C" },
                { key: "completed", lbl: "COMPLETED", val: kpis.completed, sub: "Verified exchanges", bg: "#10B981" },
                { key: "today", lbl: "TODAY'S SWAPS", val: kpis.todayCount, sub: "Logged today", bg: "#3B82F6" },
                { key: "pay_later", lbl: "PAY LATER", val: kpis.payLater, sub: "Deferred to return", bg: "#F97316" },
                { key: "rev", lbl: "SWAP REVENUE", val: `₹${Math.round(kpis.totalRev).toLocaleString("en-IN")}`, sub: "Total swap fees", bg: "#059669" },
              ].map((c) => (
                <div
                  key={c.key}
                  className={`re-stat-card${(c.key === "pay_later" && paymentFilter === "pay_later") || (c.key === "completed" && statusFilter === "Completed") ? " active" : ""}`}
                  onClick={() => {
                    if (c.key === "pay_later") {
                      setPaymentFilter((p) => (p === "pay_later" ? "all" : "pay_later"));
                      setStatusFilter("all");
                    } else if (c.key === "completed") {
                      setStatusFilter((s) => (s === "Completed" ? "all" : "Completed"));
                      setPaymentFilter("all");
                    } else {
                      setStatusFilter("all");
                      setPaymentFilter("all");
                    }
                    setPage(1);
                  }}
                >
                  <div className="re-stat-ic" style={{ background: c.bg }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <rect x="2" y="7" width="16" height="10" rx="2" />
                      <path d="M22 11v2" />
                    </svg>
                  </div>
                  <div className="re-stat-info">
                    <div className="re-stat-lbl">{c.lbl}</div>
                    <div className="re-stat-val">{c.val}</div>
                    <div className="re-stat-trend">{c.sub}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Renter Directory Style Table Card */}
            <div className="re-card">
              <div className="re-filters-bar">
                <div className="re-search-wrapper">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" strokeWidth="2.2" style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)" }}>
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                  <input
                    type="text"
                    className="re-input-search"
                    placeholder="Search Swap ID, rider, vehicle, battery..."
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                  />
                </div>

                <select
                  className="re-select"
                  value={paymentFilter}
                  onChange={(e) => {
                    setPaymentFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="all">All Payment Modes</option>
                  <option value="paid">Paid Immediately</option>
                  <option value="pay_later">Pay Later (At Return)</option>
                </select>

                <select
                  className="re-select"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="all">All Statuses</option>
                  <option value="Completed">Completed</option>
                  <option value="Ongoing">Ongoing</option>
                  <option value="Failed">Failed</option>
                </select>

                <button type="button" className="re-btn" onClick={exportCsv}>
                  Export CSV
                </button>
              </div>

              <div className="re-table-wrap">
                <table className="re-table">
                  <thead>
                    <tr>
                      <th>Swap ID</th>
                      <th>Rider Name</th>
                      <th>Vehicle</th>
                      <th>Battery Removed</th>
                      <th>Battery Added</th>
                      <th>Zone</th>
                      <th>Amount</th>
                      <th>Payment Mode</th>
                      <th>Status</th>
                      <th>Date &amp; Time</th>
                      <th>Receipt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr>
                        <td colSpan={11} style={{ textAlign: "center", padding: 36, color: "#64748B", fontWeight: 600 }}>
                          Loading battery swap records...
                        </td>
                      </tr>
                    ) : paged.length === 0 ? (
                      <tr>
                        <td colSpan={11} style={{ textAlign: "center", padding: 36, color: "#94A3B8", fontWeight: 600 }}>
                          No battery swap records found in {activeZone}.
                        </td>
                      </tr>
                    ) : (
                      paged.map((s, idx) => {
                        const isPayLater = String(s.payment_mode || "").toLowerCase().includes("later");
                        return (
                          <tr key={s.id || idx}>
                            <td style={{ fontFamily: "monospace", fontWeight: 800, color: "#2A195C" }}>
                              {s.swap_id || `SWP-${s.id}`}
                            </td>
                            <td>
                              <div style={{ fontWeight: 700, color: "#0F172A" }}>{s.rider_name || "Rider"}</div>
                              <div style={{ fontSize: 11, color: "#64748B" }}>{s.rider_mobile || "—"}</div>
                            </td>
                            <td>
                              <span className="re-badge-capsule">{s.vehicle_number || "—"}</span>
                            </td>
                            <td style={{ color: "#DC2626", fontWeight: 700 }}>{s.old_battery_id || "—"}</td>
                            <td style={{ color: "#059669", fontWeight: 700 }}>{s.new_battery_id || "—"}</td>
                            <td>{s.zone || activeZone}</td>
                            <td style={{ fontWeight: 800 }}>₹{parseFloat(s.amount || 0).toLocaleString("en-IN")}</td>
                            <td>
                              <span
                                style={{
                                  padding: "3px 9px",
                                  borderRadius: 999,
                                  fontSize: 11,
                                  fontWeight: 700,
                                  background: isPayLater ? "#FFF7ED" : "#ECFDF5",
                                  color: isPayLater ? "#D97706" : "#059669",
                                  border: isPayLater ? "1px solid #FDE68A" : "1px solid #A7F3D0",
                                }}
                              >
                                {s.payment_mode || "UPI"}
                              </span>
                            </td>
                            <td>
                              <span
                                style={{
                                  padding: "3px 9px",
                                  borderRadius: 999,
                                  fontSize: 11,
                                  fontWeight: 700,
                                  background: "#ECFDF5",
                                  color: "#059669",
                                }}
                              >
                                {s.status || "Completed"}
                              </span>
                            </td>
                            <td>
                              {s.created_at
                                ? new Date(s.created_at).toLocaleString("en-IN", {
                                    day: "2-digit",
                                    month: "short",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })
                                : "—"}
                            </td>
                            <td>
                              <a
                                href={`${getBaseUrl()}/receipts/${encodeURIComponent(s.swap_id || s.id)}?type=batteryswap`}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{
                                  display: "inline-block",
                                  padding: "4px 10px",
                                  borderRadius: 6,
                                  background: "#ECFDF5",
                                  border: "1px solid #A7F3D0",
                                  color: "#065F46",
                                  fontSize: 11.5,
                                  fontWeight: 700,
                                  textDecoration: "none",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                Receipt
                              </a>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div className="re-card-ft">
                <span className="re-card-ft-lbl">
                  Showing <strong>{filtered.length === 0 ? 0 : (page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)}</strong> of <strong>{filtered.length}</strong> swaps
                </span>
                <div className="re-pg">
                  <button type="button" className="re-pgb" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                    Prev
                  </button>
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    const startP = Math.max(1, Math.min(page - 2, totalPages - 4));
                    const pNum = startP + i;
                    if (pNum > totalPages) return null;
                    return (
                      <button
                        key={pNum}
                        type="button"
                        className={`re-pgb${page === pNum ? " cur" : ""}`}
                        onClick={() => setPage(pNum)}
                      >
                        {pNum}
                      </button>
                    );
                  })}
                  <button type="button" className="re-pgb" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
                    Next
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
