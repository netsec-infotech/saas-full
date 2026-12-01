"use client";
import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";

export type EmployeeKpiDrawerType =
  | "dispatches"
  | "battery-swaps"
  | "returns"
  | "collections"
  | "active-rides"
  | "fleet-status"
  | null;

export interface EmployeeKPIDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  type: EmployeeKpiDrawerType;
  title: string;
  subtitle?: string;
  rows: any[];
  loading?: boolean;
  error?: string | null;
  zoneName: string;
  dateRangeText: string;
  initialStatusFilter?: string;
}

const fmtDateTime = (val: any) => {
  if (!val) return "—";
  const d = new Date(val);
  if (isNaN(d.getTime())) return String(val);
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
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
    s.includes("confirmed")
  ) {
    return { background: "#ECFDF5", color: "#059669", border: "1px solid #A7F3D0" };
  }
  if (s.includes("due") || s.includes("overdue") || s.includes("fail") || s.includes("cancel")) {
    return { background: "#FEF2F2", color: "#DC2626", border: "1px solid #FECACA" };
  }
  if (s.includes("charg") || s.includes("pending") || s.includes("retain")) {
    return { background: "#EFF6FF", color: "#2563EB", border: "1px solid #BFDBFE" };
  }
  if (s.includes("maint")) {
    return { background: "#FFF7ED", color: "#D97706", border: "1px solid #FDE68A" };
  }
  return { background: "#F1F5F9", color: "#475569", border: "1px solid #CBD5E1" };
};

export default function EmployeeKPIDetailDrawer({
  isOpen,
  onClose,
  type,
  title,
  subtitle,
  rows,
  loading = false,
  error = null,
  zoneName,
  dateRangeText,
  initialStatusFilter = "all",
}: EmployeeKPIDetailDrawerProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter || "all");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  useEffect(() => {
    setStatusFilter(initialStatusFilter || "all");
    setSearch("");
    setPage(1);
  }, [type, initialStatusFilter, isOpen]);

  const statusOptions = useMemo(() => {
    const set = new Set<string>();
    (rows || []).forEach((r) => {
      const st = r.status || r.payment_status;
      if (st) set.add(String(st));
    });
    return Array.from(set);
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (rows || []).filter((r) => {
      if (statusFilter !== "all") {
        const st = String(r.status || r.payment_status || "").toLowerCase();
        if (st !== statusFilter.toLowerCase()) return false;
      }
      if (!q) return true;
      return Object.values(r).some((v) =>
        v !== null && v !== undefined && String(v).toLowerCase().includes(q)
      );
    });
  }, [rows, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const pagedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, page]);

  const handleExportCsv = () => {
    if (!filteredRows.length) return;
    const keys = Object.keys(filteredRows[0]);
    const csvRows = [
      keys.join(","),
      ...filteredRows.map((row) =>
        keys
          .map((k) => `"${String(row[k] ?? "").replace(/"/g, '""')}"`)
          .join(",")
      ),
    ];
    const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Employee_${type || "details"}_${zoneName.replace(/\s+/g, "_")}_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isOpen || !type) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        background: "rgba(15, 23, 42, 0.45)",
        display: "flex",
        justifyContent: "flex-end",
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(860px, 100vw)",
          height: "100vh",
          background: "#FFFFFF",
          borderLeft: "1.5px solid #E2E8F0",
          display: "flex",
          flexDirection: "column",
          boxShadow: "-12px 0 36px rgba(15, 23, 42, 0.14)",
          fontFamily: "'Plus Jakarta Sans', sans-serif",
        }}
      >
        {/* Drawer Header */}
        <div
          style={{
            padding: "18px 22px",
            borderBottom: "1.5px solid #E2E8F0",
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: "12px",
            background: "#F8FAFC",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <h3
                style={{
                  margin: 0,
                  fontSize: "18px",
                  fontWeight: 800,
                  color: "#0F172A",
                  fontFamily: "'Outfit', sans-serif",
                }}
              >
                {title}
              </h3>
              <span
                style={{
                  background: "#2A195C",
                  color: "#FFFFFF",
                  fontSize: "11px",
                  fontWeight: 700,
                  padding: "3px 10px",
                  borderRadius: "999px",
                }}
              >
                {filteredRows.length} Records
              </span>
            </div>
            <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#64748B", fontWeight: 500 }}>
              {subtitle || `${zoneName} • ${dateRangeText}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            style={{
              width: "34px",
              height: "34px",
              borderRadius: "8px",
              border: "1.5px solid #CBD5E1",
              background: "#FFFFFF",
              color: "#334155",
              fontSize: "15px",
              fontWeight: 700,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            ✕
          </button>
        </div>

        {/* Filter Bar */}
        <div
          style={{
            padding: "14px 22px",
            borderBottom: "1px solid #E2E8F0",
            display: "flex",
            alignItems: "center",
            gap: "10px",
            flexWrap: "wrap",
            background: "#FFFFFF",
          }}
        >
          <div style={{ position: "relative", flex: "1 1 220px" }}>
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search rider, vehicle, ID, mobile..."
              style={{
                width: "100%",
                padding: "8px 12px 8px 32px",
                border: "1.5px solid #CBD5E1",
                borderRadius: "8px",
                fontSize: "12.5px",
                color: "#0F172A",
                outline: "none",
                boxSizing: "border-box",
              }}
            />
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#94A3B8"
              strokeWidth="2.2"
              style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)" }}
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </div>

          {statusOptions.length > 0 && (
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              style={{
                padding: "8px 12px",
                border: "1.5px solid #CBD5E1",
                borderRadius: "8px",
                fontSize: "12.5px",
                fontWeight: 600,
                color: "#334155",
                background: "#FFFFFF",
                outline: "none",
              }}
            >
              <option value="all">All Statuses</option>
              {statusOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!filteredRows.length}
            style={{
              padding: "8px 14px",
              borderRadius: "8px",
              border: "1.5px solid #CBD5E1",
              background: filteredRows.length ? "#F8FAFC" : "#F1F5F9",
              color: filteredRows.length ? "#0F172A" : "#94A3B8",
              fontSize: "12px",
              fontWeight: 700,
              cursor: filteredRows.length ? "pointer" : "not-allowed",
            }}
          >
            Export CSV
          </button>
        </div>

        {/* Table Body */}
        <div style={{ flex: 1, overflowY: "auto", padding: "0 22px 18px" }}>
          {loading ? (
            <div style={{ padding: "24px 0", display: "flex", flexDirection: "column", gap: "10px" }}>
              {[1, 2, 3, 4, 5].map((i) => (
                <div
                  key={i}
                  style={{
                    height: "42px",
                    borderRadius: "8px",
                    background: "#F1F5F9",
                  }}
                />
              ))}
            </div>
          ) : error ? (
            <div
              style={{
                marginTop: "20px",
                padding: "14px 16px",
                borderRadius: "10px",
                background: "#FEF2F2",
                border: "1.5px solid #FECACA",
                color: "#DC2626",
                fontSize: "13px",
                fontWeight: 600,
              }}
            >
              {error}
            </div>
          ) : pagedRows.length === 0 ? (
            <div
              style={{
                marginTop: "32px",
                padding: "36px 20px",
                textAlign: "center",
                border: "1.5px dashed #CBD5E1",
                borderRadius: "12px",
                color: "#64748B",
                fontSize: "13px",
                fontWeight: 600,
              }}
            >
              No records found for {zoneName} in the selected filter.
            </div>
          ) : (
            <div style={{ overflowX: "auto", marginTop: "14px", border: "1.5px solid #E2E8F0", borderRadius: "10px" }}>
              <table className="emp-tbl">
                <thead>
                  {type === "dispatches" && (
                    <tr>
                      <th>Ride ID</th>
                      <th>Rider Name</th>
                      <th>Mobile</th>
                      <th>Vehicle</th>
                      <th>Package</th>
                      <th>Dispatch Time</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  )}
                  {type === "battery-swaps" && (
                    <tr>
                      <th>Swap ID</th>
                      <th>Rider</th>
                      <th>Vehicle</th>
                      <th>Prev Battery</th>
                      <th>New Battery</th>
                      <th>SOC</th>
                      <th>Swap Time</th>
                      <th>Status</th>
                    </tr>
                  )}
                  {type === "returns" && (
                    <tr>
                      <th>Ride ID</th>
                      <th>Rider Name</th>
                      <th>Vehicle</th>
                      <th>Return Time</th>
                      <th>Package</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  )}
                  {type === "collections" && (
                    <tr>
                      <th>Transaction ID</th>
                      <th>Rider</th>
                      <th>Ride ID</th>
                      <th>Method</th>
                      <th>Amount</th>
                      <th>Payment Status</th>
                      <th>Date &amp; Time</th>
                      <th>Action</th>
                    </tr>
                  )}
                  {type === "active-rides" && (
                    <tr>
                      <th>Ride ID</th>
                      <th>Rider Name</th>
                      <th>Mobile</th>
                      <th>Vehicle</th>
                      <th>Package</th>
                      <th>Start Time</th>
                      <th>Expected Return</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  )}
                  {type === "fleet-status" && (
                    <tr>
                      <th>Vehicle Code</th>
                      <th>Model</th>
                      <th>Zone</th>
                      <th>Battery SOC</th>
                      <th>Status</th>
                    </tr>
                  )}
                </thead>
                <tbody>
                  {pagedRows.map((r, idx) => {
                    if (type === "dispatches") {
                      const rideId = r.reservation_id || r.rider_code || r.id || "—";
                      return (
                        <tr key={r.id || idx}>
                          <td style={{ fontWeight: 700, color: "#2A195C" }}>{rideId}</td>
                          <td style={{ fontWeight: 700, color: "#0F172A" }}>{r.rider_name || r.customer_name || "Rider"}</td>
                          <td>{r.mobile || "—"}</td>
                          <td><span className="emp-chip">{r.vehicle_number || r.vehicle_id || "—"}</span></td>
                          <td>{r.package_name || r.package_type || "Standard"}</td>
                          <td>{fmtDateTime(r.created_at || r.start_date)}</td>
                          <td>
                            <span className="emp-badge" style={statusBadgeStyle(r.status || "Active")}>
                              {r.status || "Active"}
                            </span>
                          </td>
                          <td>
                            <Link href="/rentals" className="emp-link-btn">View Ride</Link>
                          </td>
                        </tr>
                      );
                    }
                    if (type === "battery-swaps") {
                      return (
                        <tr key={r.id || idx}>
                          <td style={{ fontWeight: 700, color: "#2A195C" }}>{r.swap_id || `SWP-${r.id || idx + 1}`}</td>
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
                    if (type === "returns") {
                      return (
                        <tr key={r.id || idx}>
                          <td style={{ fontWeight: 700, color: "#2A195C" }}>{r.reservation_id || r.rider_code || r.id || "—"}</td>
                          <td style={{ fontWeight: 700, color: "#0F172A" }}>{r.rider_name || r.customer_name || "Rider"}</td>
                          <td><span className="emp-chip">{r.vehicle_number || r.vehicle_id || "—"}</span></td>
                          <td>{fmtDateTime(r.return_date || r.updated_at || r.created_at)}</td>
                          <td>{r.package_name || r.package_type || "Rental"}</td>
                          <td style={{ fontWeight: 700, color: "#0F172A" }}>{fmtCurrency(r.fare ?? r.rent ?? r.amount)}</td>
                          <td>
                            <span className="emp-badge" style={statusBadgeStyle(r.status || "Returned")}>
                              {r.status || "Returned"}
                            </span>
                          </td>
                          <td>
                            <Link href="/rentals" className="emp-link-btn">View</Link>
                          </td>
                        </tr>
                      );
                    }
                    if (type === "collections") {
                      return (
                        <tr key={r.id || idx}>
                          <td style={{ fontWeight: 700, color: "#2A195C" }}>{r.transaction_id || r.id || "—"}</td>
                          <td style={{ fontWeight: 700, color: "#0F172A" }}>{r.rider_name || r.customer_name || "Rider"}</td>
                          <td>{r.reservation_id || r.ride_id || "—"}</td>
                          <td>{r.payment_mode || r.method || "UPI / Cash"}</td>
                          <td style={{ fontWeight: 800, color: "#059669" }}>{fmtCurrency(r.amount ?? r.fare ?? r.rent)}</td>
                          <td>
                            <span className="emp-badge" style={statusBadgeStyle(r.payment_status || r.status || "Paid")}>
                              {r.payment_status || r.status || "Paid"}
                            </span>
                          </td>
                          <td>{fmtDateTime(r.created_at)}</td>
                          <td>
                            <Link href="/payment/history" className="emp-link-btn">Receipt</Link>
                          </td>
                        </tr>
                      );
                    }
                    if (type === "active-rides") {
                      return (
                        <tr key={r.id || idx}>
                          <td style={{ fontWeight: 700, color: "#2A195C" }}>{r.reservation_id || r.rider_code || r.id || "—"}</td>
                          <td style={{ fontWeight: 700, color: "#0F172A" }}>{r.rider_name || r.customer_name || "Rider"}</td>
                          <td>{r.mobile || "—"}</td>
                          <td><span className="emp-chip">{r.vehicle_number || r.vehicle_id || "—"}</span></td>
                          <td>{r.package_name || r.package_type || "Rental"}</td>
                          <td>{fmtDateTime(r.start_date || r.created_at)}</td>
                          <td>{fmtDateTime(r.return_date)}</td>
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
                      );
                    }
                    return (
                      <tr key={r.id || idx}>
                        <td style={{ fontWeight: 700, color: "#2A195C" }}>{r.code || r.vehicle_number || r.id || "—"}</td>
                        <td style={{ fontWeight: 700, color: "#0F172A" }}>{r.evegah_model_name || r.model || "EV Scooter"}</td>
                        <td>{r.zone || zoneName}</td>
                        <td>{r.battery_soc !== undefined && r.battery_soc !== null ? `${r.battery_soc}%` : "—"}</td>
                        <td>
                          <span className="emp-badge" style={statusBadgeStyle(r.status || "Available")}>
                            {r.status || "Available"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pagination Footer */}
        <div
          style={{
            padding: "12px 22px",
            borderTop: "1px solid #E2E8F0",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            background: "#F8FAFC",
            fontSize: "12px",
            color: "#64748B",
            fontWeight: 600,
          }}
        >
          <span>
            Showing {filteredRows.length === 0 ? 0 : (page - 1) * pageSize + 1}–
            {Math.min(page * pageSize, filteredRows.length)} of {filteredRows.length}
          </span>
          <div style={{ display: "flex", gap: "6px" }}>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              style={{
                padding: "5px 10px",
                borderRadius: "6px",
                border: "1px solid #CBD5E1",
                background: "#FFFFFF",
                cursor: page <= 1 ? "not-allowed" : "pointer",
                opacity: page <= 1 ? 0.5 : 1,
              }}
            >
              Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              style={{
                padding: "5px 10px",
                borderRadius: "6px",
                border: "1px solid #CBD5E1",
                background: "#FFFFFF",
                cursor: page >= totalPages ? "not-allowed" : "pointer",
                opacity: page >= totalPages ? 0.5 : 1,
              }}
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
