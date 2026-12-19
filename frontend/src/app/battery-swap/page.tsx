"use client";
import React, { useState, useMemo, useEffect, useRef } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import Sidebar from "@/components/Sidebar";
import TopBar from "@/components/TopBar";
import { api, getBaseUrl } from "@/lib/api";
import { Doughnut } from "react-chartjs-2";
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from "chart.js";

ChartJS.register(ArcElement, Tooltip, Legend);

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Outfit:wght@500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');

.bs-shell { display: flex; min-height: 100vh; background: #F8FAFC; font-family: 'Plus Jakarta Sans', sans-serif; color: #0F172A; }
.bs-main { margin-left: 240px; display: flex; flex-direction: column; min-height: 100vh; width: calc(100% - 240px); min-width: 0; }
@media (max-width: 1024px) { .bs-main { margin-left: 0; width: 100%; } }

.bs-page { padding: 18px 24px 48px; display: flex; flex-direction: column; gap: 18px; }
@media (max-width: 720px) { .bs-page { padding: 14px; } }

.bs-hdr-row { display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; }
.bs-hdr-left { display: flex; align-items: center; gap: 12px; }
.bs-hdr-ic { width: 42px; height: 42px; border-radius: 11px; background: #5B21B6; color: #fff; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.bs-h1 { margin: 0; font-size: 21px; font-weight: 800; color: #0F172A; font-family: 'Outfit', sans-serif; }
.bs-sub { margin: 2px 0 0; font-size: 12.5px; color: #64748B; }

.bs-grid-main { display: grid; grid-template-columns: 1.55fr 1fr; gap: 18px; align-items: start; }
@media (max-width: 1080px) { .bs-grid-main { grid-template-columns: 1fr; } }

.bs-col { display: flex; flex-direction: column; gap: 18px; }
.bs-card { background: #FFF; border: 1.5px solid #E2E8F0; border-radius: 14px; padding: 18px 20px; display: flex; flex-direction: column; gap: 14px; }
.bs-card-hdr { display: flex; align-items: center; justify-content: space-between; gap: 10px; border-bottom: 1px solid #F1F5F9; padding-bottom: 12px; }
.bs-card-title { font-size: 15px; font-weight: 800; color: #0F172A; margin: 0; font-family: 'Outfit', sans-serif; display: flex; align-items: center; gap: 8px; }

/* 3-Step Indicator */
.bs-steps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; align-items: center; padding: 6px 0 4px; }
.bs-step { display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 700; color: #64748B; }
.bs-step.active { color: #2A195C; }
.bs-step.done { color: #059669; }
.bs-step-num { width: 24px; height: 24px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 800; background: #F1F5F9; color: #64748B; flex-shrink: 0; }
.bs-step.active .bs-step-num { background: #2A195C; color: #FFF; }
.bs-step.done .bs-step-num { background: #10B981; color: #FFF; }

/* Inputs & Autocomplete */
.bs-two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
@media (max-width: 720px) { .bs-two-col { grid-template-columns: 1fr; } }
.bs-field { display: flex; flex-direction: column; gap: 6px; position: relative; }
.bs-lbl { font-size: 11.5px; font-weight: 700; color: #475569; }
.bs-search-box { position: relative; }
.bs-inp { width: 100%; padding: 9px 12px 9px 34px; border: 1.5px solid #CBD5E1; border-radius: 9px; font-size: 13px; font-weight: 600; color: #0F172A; outline: none; background: #fff; box-sizing: border-box; }
.bs-inp:focus { border-color: #2A195C; }
.bs-inp-plain { width: 100%; padding: 9px 12px; border: 1.5px solid #CBD5E1; border-radius: 9px; font-size: 13px; font-weight: 600; color: #0F172A; outline: none; background: #fff; box-sizing: border-box; }
.bs-search-ic { position: absolute; left: 11px; top: 50%; transform: translateY(-50%); color: #94A3B8; pointer-events: none; }

.bs-dd { position: absolute; top: calc(100% + 4px); left: 0; right: 0; background: #FFF; border: 1.5px solid #CBD5E1; border-radius: 10px; box-shadow: 0 12px 24px rgba(15, 23, 42, 0.12); z-index: 60; max-height: 220px; overflow-y: auto; }
.bs-dd-item { padding: 9px 12px; cursor: pointer; display: flex; align-items: center; justify-content: space-between; gap: 8px; border-bottom: 1px solid #F1F5F9; font-size: 12.5px; }
.bs-dd-item:last-child { border-bottom: none; }
.bs-dd-item:hover { background: #F5F3FF; }

.bs-bat-pill { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 9px 12px; border-radius: 9px; border: 1.5px solid #E2E8F0; background: #F8FAFC; font-size: 13px; font-weight: 700; }
.bs-bat-pill.depleted { background: #FFF8F8; border-color: #FECACA; }
.bs-bat-pill.charged { background: #F0FDF4; border-color: #BBF7D0; }
.bs-soc-tag { padding: 3px 8px; border-radius: 6px; font-size: 11px; font-weight: 800; }
.bs-soc-tag.red { background: #FEE2E2; color: #DC2626; }
.bs-soc-tag.green { background: #DCFCE7; color: #059669; }

/* Payment */
.bs-pay-grid { display: grid; grid-template-columns: 140px 1fr; gap: 14px; align-items: center; }
@media (max-width: 640px) { .bs-pay-grid { grid-template-columns: 1fr; } }
.bs-charge-box { background: #F8FAFC; border: 1.5px solid #E2E8F0; border-radius: 10px; padding: 10px 12px; }
.bs-pay-methods { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
@media (max-width: 520px) { .bs-pay-methods { grid-template-columns: 1fr; } }
.bs-pay-opt { padding: 9px 11px; border: 1.5px solid #E2E8F0; border-radius: 9px; display: flex; align-items: center; justify-content: space-between; gap: 8px; cursor: pointer; font-size: 12px; font-weight: 700; color: #334155; background: #FFF; }
.bs-pay-opt.active { border-color: #2A195C; background: #FAF8FF; color: #2A195C; }

.bs-btn-primary { width: 100%; padding: 11px 18px; background: #2A195C; color: #FFF; border: none; border-radius: 9px; font-size: 13.5px; font-weight: 700; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; }
.bs-btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }
.bs-btn-secondary { padding: 8px 14px; background: #FFFFFF; color: #2A195C; border: 1.5px solid #CBD5E1; border-radius: 8px; font-size: 12.5px; font-weight: 700; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 6px; }

/* Donut Inventory */
.bs-donut-wrap { position: relative; width: 155px; height: 155px; flex-shrink: 0; }
.bs-donut-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; pointer-events: none; }
.bs-inv-row { display: flex; align-items: center; gap: 18px; flex-wrap: wrap; }
.bs-inv-leg { flex: 1; min-width: 170px; display: flex; flex-direction: column; gap: 8px; }
.bs-inv-item { display: flex; align-items: center; justify-content: space-between; font-size: 12.5px; font-weight: 600; color: #334155; }

/* Recent Swaps Table */
.bs-seg { display: inline-flex; background: #F1F5F9; padding: 3px; border-radius: 8px; gap: 2px; }
.bs-seg-btn { border: none; background: transparent; padding: 5px 10px; font-size: 11.5px; font-weight: 700; color: #64748B; border-radius: 6px; cursor: pointer; }
.bs-seg-btn.active { background: #2A195C; color: #FFF; }
.bs-tbl { width: 100%; border-collapse: collapse; font-size: 12.5px; }
.bs-tbl th { text-align: left; padding: 10px 14px; background: #F8FAFC; color: #64748B; font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; border-bottom: 1px solid #E2E8F0; white-space: nowrap; }
.bs-tbl td { padding: 11px 14px; border-bottom: 1px solid #F1F5F9; color: #334155; vertical-align: middle; }
.bs-tbl tr:last-child td { border-bottom: none; }
.bs-badge { display: inline-flex; padding: 3px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; white-space: nowrap; }
`;

export default function BatterySwapPage() {
  const [activeZone, setActiveZone] = useState("All Zones");
  const [activeRiders, setActiveRiders] = useState<any[]>([]);
  const [batteries, setBatteries] = useState<any[]>([]);
  const [recentSwaps, setRecentSwaps] = useState<any[]>([]);

  // Searchable Rider & Battery inputs
  const [riderQuery, setRiderQuery] = useState("");
  const [riderDdOpen, setRiderDdOpen] = useState(false);
  const [selectedRider, setSelectedRider] = useState<any>(null);

  const [batteryQuery, setBatteryQuery] = useState("");
  const [batteryDdOpen, setBatteryDdOpen] = useState(false);
  const [selectedNewBat, setSelectedNewBat] = useState<any>(null);

  const nowTimeHHMM = () => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  };

  const [vehicleIdInput, setVehicleIdInput] = useState("");
  const [batteryReturnInput, setBatteryReturnInput] = useState("");
  const [returnBatterySoc, setReturnBatterySoc] = useState<string>("");
  const [swapBatterySoc, setSwapBatterySoc] = useState<string>("");
  const [pricingType, setPricingType] = useState<"free" | "manual">("manual");
  const [swapCharge, setSwapCharge] = useState("150");
  const [timeIn, setTimeIn] = useState(nowTimeHHMM);
  const [timeOut, setTimeOut] = useState(nowTimeHHMM);
  const [technicianName, setTechnicianName] = useState("");
  const [notes, setNotes] = useState("");
  const [paymentMode, setPaymentMode] = useState<"Cash" | "UPI QR" | "PayU QR" | "Pay Later">("Cash");
  const [qrGenerated, setQrGenerated] = useState(false);
  const [swapRangeFilter, setSwapRangeFilter] = useState<"today" | "week" | "month">("today");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successSwap, setSuccessSwap] = useState<any>(null);

  const riderRef = useRef<HTMLDivElement>(null);
  const batRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (riderRef.current && !riderRef.current.contains(e.target as Node)) setRiderDdOpen(false);
      if (batRef.current && !batRef.current.contains(e.target as Node)) setBatteryDdOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  useEffect(() => {
    const syncZone = () => {
      const z =
        localStorage.getItem("evegah_active_zone") ||
        localStorage.getItem("evegah_selected_zone") ||
        localStorage.getItem("evegah_user_zone") ||
        "All Zones";
      setActiveZone(z);
      const tech = localStorage.getItem("evegah_user_name") || "";
      if (tech) setTechnicianName((prev) => prev || tech);
    };
    syncZone();
    window.addEventListener("evegah_active_zone_changed", syncZone);
    window.addEventListener("evegah_zone_changed", syncZone);
    return () => {
      window.removeEventListener("evegah_active_zone_changed", syncZone);
      window.removeEventListener("evegah_zone_changed", syncZone);
    };
  }, []);

  // Load default swap price from Settings -> Battery & Swapping
  useEffect(() => {
    api
      .get("/settings")
      .then((res: any) => {
        const price = res?.data?.battery_swapping?.swap_price;
        if (price !== undefined && price !== null) {
          setSwapCharge(String(price));
        }
      })
      .catch(() => {});
  }, []);

  const fetchSwapData = async (zoneVal: string) => {
    try {
      const zParam = zoneVal && zoneVal !== "All Zones" ? `&zone=${encodeURIComponent(zoneVal)}` : "";
      const swapZ = zoneVal && zoneVal !== "All Zones" ? `?zone=${encodeURIComponent(zoneVal)}` : "";
      const [rentersRes, batRes, historyRes] = await Promise.all([
        api.get(`/renters?limit=250${zParam}`).catch(() => ({ data: [] })),
        api.get(`/batteries?limit=300${zParam}`).catch(() => []),
        api.get(`/batteries/swap-history${swapZ}`).catch(() => ({ data: [] })),
      ]);

      const rawRenters: any[] = Array.isArray(rentersRes?.renters)
        ? rentersRes.renters
        : Array.isArray(rentersRes?.data)
        ? rentersRes.data
        : Array.isArray(rentersRes)
        ? rentersRes
        : [];
      const activeOnly = rawRenters.filter((r) => {
        const st = String(r.status || "").toLowerCase();
        return (
          (st.includes("active") || st.includes("ongoing") || st.includes("in ride")) &&
          String(r.rider_name || "").toLowerCase() !== "evegah rider"
        );
      });
      setActiveRiders(activeOnly);

      const rawBats: any[] = Array.isArray(batRes) ? batRes : Array.isArray(batRes?.data) ? batRes.data : [];
      setBatteries(rawBats);
      setRecentSwaps(Array.isArray(historyRes?.data) ? historyRes.data : []);
    } catch (err) {
      console.error("Battery swap data error:", err);
    }
  };

  useEffect(() => {
    fetchSwapData(activeZone);
  }, [activeZone]);

  const matchingRiders = useMemo(() => {
    const q = riderQuery.trim().toLowerCase();
    if (!q) return activeRiders.slice(0, 15);
    return activeRiders
      .filter((r) =>
        `${r.rider_name || ""} ${r.mobile || ""} ${r.vehicle_id || ""} ${r.ride_id || ""} ${r.rider_id || ""}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 15);
  }, [activeRiders, riderQuery]);

  const availableBatteries = useMemo(
    () => batteries.filter((b) => String(b.status || "").toLowerCase() === "available"),
    [batteries]
  );

  const matchingBatteries = useMemo(() => {
    const q = batteryQuery.trim().toLowerCase();
    if (!q) return availableBatteries.slice(0, 20);
    return availableBatteries
      .filter((b) => `${b.battery_id || ""} ${b.zone || ""}`.toLowerCase().includes(q))
      .slice(0, 20);
  }, [availableBatteries, batteryQuery]);

  const removedBatteryObj = useMemo(() => {
    const oldId = selectedRider?.battery_id;
    if (!oldId) return null;
    return (
      batteries.find((b) => b.battery_id === oldId) || {
        battery_id: oldId,
        soc: 18,
      }
    );
  }, [selectedRider, batteries]);

  // Inventory Donut Breakdown
  const inventoryStats = useMemo(() => {
    const total = batteries.length;
    let charged = 0;
    let medium = 0;
    let low = 0;
    let inUse = 0;
    batteries.forEach((b) => {
      const st = String(b.status || "").toLowerCase();
      const soc = Number(b.soc ?? 100);
      if (st === "in_use" || st.includes("use")) inUse += 1;
      else if (soc >= 80) charged += 1;
      else if (soc >= 40) medium += 1;
      else low += 1;
    });
    return { total, charged, medium, low, inUse };
  }, [batteries]);

  const filteredRecentSwaps = useMemo(() => {
    const now = Date.now();
    const cutoffMs =
      swapRangeFilter === "today"
        ? 24 * 3600 * 1000
        : swapRangeFilter === "week"
        ? 7 * 24 * 3600 * 1000
        : 30 * 24 * 3600 * 1000;
    return recentSwaps
      .filter((s) => {
        if (!s.created_at) return true;
        return now - new Date(s.created_at).getTime() <= cutoffMs;
      })
      .slice(0, 8);
  }, [recentSwaps, swapRangeFilter]);

  const handleCompleteSwap = async () => {
    if (!selectedRider && !vehicleIdInput.trim()) {
      setErrorMsg("Please search and select an active rider or enter a Vehicle ID.");
      return;
    }
    if (!batteryReturnInput.trim()) {
      setErrorMsg("Please select the Return Battery.");
      return;
    }
    const retSocNum = Number(returnBatterySoc);
    if (![10, 20, 30, 40, 50].includes(retSocNum)) {
      setErrorMsg("Please select a valid Return Battery SOC (10%, 20%, 30%, 40%, or 50%).");
      return;
    }
    if (!selectedNewBat) {
      setErrorMsg("Please select a charged replacement battery.");
      return;
    }
    const swpSocNum = Number(swapBatterySoc);
    if (![50, 60, 70, 80, 90, 100].includes(swpSocNum)) {
      setErrorMsg("Please select a valid Swap Battery SOC (50%, 60%, 70%, 80%, 90%, or 100%).");
      return;
    }
    if (!timeIn || !timeOut) {
      setErrorMsg("Please enter Time In and Time Out.");
      return;
    }
    if (!technicianName.trim()) {
      setErrorMsg("Please enter Technician Name.");
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessSwap(null);

    const finalAmount = pricingType === "free" ? 0 : parseFloat(swapCharge) || 0;

    try {
      const operatorName =
        technicianName.trim() ||
        (typeof window !== "undefined" ? localStorage.getItem("evegah_user_name") || "Staff" : "Staff");
      const res = await api.post("/batteries/swap", {
        renter_id: selectedRider?.id || "",
        rider_name: selectedRider?.rider_name || "Rider",
        rider_mobile: selectedRider?.mobile || "",
        vehicle_number: vehicleIdInput.trim() || selectedRider?.vehicle_id || "",
        old_battery_id: batteryReturnInput.trim() || selectedRider?.battery_id || "",
        old_battery_soc: retSocNum,
        new_battery_id: selectedNewBat.battery_id,
        new_battery_soc: swpSocNum,
        amount: finalAmount,
        is_free: pricingType === "free",
        time_in: timeIn,
        time_out: timeOut,
        technician_name: operatorName,
        payment_mode: pricingType === "free" ? "Free" : paymentMode,
        pay_later: pricingType !== "free" && paymentMode === "Pay Later",
        zone: selectedRider?.zone || activeZone,
        operator: operatorName,
        notes:
          pricingType === "free"
            ? `${notes ? notes + " | " : ""}Free Battery Swap`
            : paymentMode === "Pay Later"
            ? `${notes ? notes + " | " : ""}Pay Later — added ₹${finalAmount} to Return Settlement`
            : notes || "Battery swapped at hub",
      });

      if (res?.status === "success") {
        setSuccessSwap(res.swap);
        setQrGenerated(false);
        setNotes("");
        setSelectedNewBat(null);
        setBatteryQuery("");
        setReturnBatterySoc("");
        setSwapBatterySoc("");
        fetchSwapData(activeZone);
        if (typeof BroadcastChannel !== "undefined") {
          const bc = new BroadcastChannel("evegah_live_sync");
          bc.postMessage({ type: "battery_swap", zone: activeZone });
          bc.close();
        }
      } else {
        setErrorMsg(res?.error || res?.message || "Failed to complete battery swap.");
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to record battery swap.");
    } finally {
      setSubmitting(false);
    }
  };

  const upiString = `upi://pay?pa=evegah@icici&pn=Evegah%20Mobility&am=${encodeURIComponent(
    swapCharge || "0"
  )}&cu=INR&tn=${encodeURIComponent(`BatterySwap-${selectedRider?.vehicle_id || "EV"}`)}`;

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="bs-shell">
        <Sidebar activePath="/battery-swap" />
        <div className="bs-main">
          <TopBar
            title="Battery Swap"
            subtitle={`Replace depleted battery with a fully charged one • ${activeZone}`}
          />

          <div className="bs-page">
            {/* Page Header (No KPI Cards) */}
            <div className="bs-hdr-row">
              <div className="bs-hdr-left">
                <div className="bs-hdr-ic">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                  </svg>
                </div>
                <div>
                  <h1 className="bs-h1">Battery Swap</h1>
                  <p className="bs-sub">Search active rider by name, mobile, or vehicle and assign a charged battery</p>
                </div>
              </div>
              <Link href="/battery/swap-history" className="bs-btn-secondary">
                View All Swaps →
              </Link>
            </div>

            {errorMsg && (
              <div style={{ padding: "11px 14px", borderRadius: 10, background: "#FEF2F2", border: "1.5px solid #FECACA", color: "#DC2626", fontSize: 13, fontWeight: 600 }}>
                {errorMsg}
              </div>
            )}

            {successSwap && (
              <div style={{ padding: "12px 16px", borderRadius: 10, background: "#ECFDF5", border: "1.5px solid #A7F3D0", color: "#059669", fontSize: 13, fontWeight: 700, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <span>
                  ✓ Swap {successSwap.swap_id} completed ({successSwap.old_battery_id || "Old"} → {successSwap.new_battery_id})
                  {paymentMode === "Pay Later" ? ` • ₹${swapCharge} added to Return Settlement` : ""}
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                  <a
                    href={`${getBaseUrl()}/receipts/${encodeURIComponent(successSwap.swap_id)}?type=batteryswap`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      padding: "6px 12px",
                      borderRadius: 8,
                      background: "#065F46",
                      color: "#FFFFFF",
                      textDecoration: "none",
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    📄 Download Swap Receipt
                  </a>
                  <Link href="/battery/swap-history" style={{ color: "#047857", textDecoration: "underline" }}>
                    Open Swap History
                  </Link>
                </div>
              </div>
            )}

            {/* Main 2-Column Layout */}
            <div className="bs-grid-main">
              {/* LEFT COLUMN */}
              <div className="bs-col">
                {/* Card 1: Perform Battery Swap */}
                <div className="bs-card">
                  <div className="bs-card-hdr">
                    <h2 className="bs-card-title">Perform Battery Swap</h2>
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: "#4F46E5", background: "#EEF2FF", padding: "3px 10px", borderRadius: 999 }}>
                      {activeRiders.length} Active Rides
                    </span>
                  </div>

                  {/* 3-Step Indicator */}
                  <div className="bs-steps">
                    <div className={`bs-step ${selectedRider ? "done" : "active"}`}>
                      <span className="bs-step-num">{selectedRider ? "✓" : "1"}</span>
                      <span>Find Rider / Vehicle</span>
                    </div>
                    <div className={`bs-step ${selectedRider && selectedNewBat ? "done" : selectedRider ? "active" : ""}`}>
                      <span className="bs-step-num">{selectedRider && selectedNewBat ? "✓" : "2"}</span>
                      <span>Verify Battery</span>
                    </div>
                    <div className={`bs-step ${selectedRider && selectedNewBat ? "active" : ""}`}>
                      <span className="bs-step-num">3</span>
                      <span>Assign &amp; Complete</span>
                    </div>
                  </div>

                  <div className="bs-two-col">
                    {/* Searchable Rider / Mobile / Vehicle */}
                    <div className="bs-field" ref={riderRef}>
                      <label className="bs-lbl">Rider Name / Mobile / Vehicle *</label>
                      <div className="bs-search-box">
                        <svg className="bs-search-ic" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                          <circle cx="11" cy="11" r="8" />
                          <line x1="21" y1="21" x2="16.65" y2="16.65" />
                        </svg>
                        <input
                          type="text"
                          className="bs-inp"
                          placeholder="Type rider name, mobile or vehicle..."
                          value={riderQuery}
                          onFocus={() => setRiderDdOpen(true)}
                          onChange={(e) => {
                            setRiderQuery(e.target.value);
                            setRiderDdOpen(true);
                          }}
                        />
                      </div>
                      {riderDdOpen && (
                        <div className="bs-dd">
                          {matchingRiders.length === 0 ? (
                            <div className="bs-dd-item" style={{ color: "#64748B" }}>
                              No matching active rides in {activeZone}
                            </div>
                          ) : (
                            matchingRiders.map((r) => (
                              <div
                                key={r.id}
                                className="bs-dd-item"
                                onClick={() => {
                                  setSelectedRider(r);
                                  setRiderQuery(`${r.rider_name} • ${r.mobile || ""}`);
                                  setVehicleIdInput(r.vehicle_id || "");
                                  setBatteryReturnInput(r.battery_id || "");
                                  setRiderDdOpen(false);
                                }}
                              >
                                <div>
                                  <div style={{ fontWeight: 700, color: "#0F172A" }}>{r.rider_name}</div>
                                  <div style={{ fontSize: 11, color: "#64748B" }}>
                                    {r.mobile || "—"} • {r.vehicle_id || "No Vehicle"}
                                  </div>
                                </div>
                                <span style={{ fontSize: 11, fontWeight: 700, color: "#4F46E5", background: "#EEF2FF", padding: "2px 7px", borderRadius: 6 }}>
                                  {r.battery_id || "No Bat"}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>

                    {/* Vehicle ID */}
                    <div className="bs-field">
                      <label className="bs-lbl">Vehicle ID *</label>
                      <input
                        type="text"
                        className="bs-inp-plain"
                        placeholder="e.g. EVC6026039"
                        value={vehicleIdInput}
                        onChange={(e) => setVehicleIdInput(e.target.value)}
                      />
                    </div>

                    {/* Battery Return (Depleted) */}
                    <div className="bs-field">
                      <label className="bs-lbl">Battery Return (Depleted) *</label>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <select
                          className="bs-inp-plain"
                          value={batteryReturnInput}
                          onChange={(e) => setBatteryReturnInput(e.target.value)}
                        >
                          {!selectedRider ? (
                            <option value="">-- Select a rider first --</option>
                          ) : !selectedRider.battery_id ? (
                            <option value="">-- No battery assigned to this rider --</option>
                          ) : (
                            <>
                              <option value="">-- Select Assigned Battery --</option>
                              {(() => {
                                const assignedBat = batteries.find((b) => b.battery_id === selectedRider.battery_id);
                                return (
                                  <option value={selectedRider.battery_id}>
                                    {selectedRider.battery_id} (Assigned to {selectedRider.rider_name}{assignedBat?.zone ? ` • ${assignedBat.zone}` : ""})
                                  </option>
                                );
                              })()}
                            </>
                          )}
                        </select>
                        <select
                          className="bs-inp-plain"
                          style={{ maxWidth: 135 }}
                          value={returnBatterySoc}
                          onChange={(e) => setReturnBatterySoc(e.target.value)}
                          aria-label="Return Battery SOC"
                        >
                          <option value="">Return SOC *</option>
                          {[10, 20, 30, 40, 50].map((v) => (
                            <option key={v} value={String(v)}>
                              {v}%
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Battery Swap (Charged) */}
                    <div className="bs-field" ref={batRef}>
                      <label className="bs-lbl">Battery Swap (Charged) *</label>
                      <div className="bs-search-box">
                        <svg className="bs-search-ic" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                          <circle cx="11" cy="11" r="8" />
                          <line x1="21" y1="21" x2="16.65" y2="16.65" />
                        </svg>
                        <input
                          type="text"
                          className="bs-inp"
                          placeholder="Search available charged battery ID..."
                          value={batteryQuery}
                          onFocus={() => setBatteryDdOpen(true)}
                          onChange={(e) => {
                            setBatteryQuery(e.target.value);
                            setBatteryDdOpen(true);
                          }}
                        />
                      </div>
                      {batteryDdOpen && (
                        <div className="bs-dd">
                          {matchingBatteries.length === 0 ? (
                            <div className="bs-dd-item" style={{ color: "#64748B" }}>
                              No available batteries in {activeZone}
                            </div>
                          ) : (
                            matchingBatteries.map((b) => (
                              <div
                                key={b.battery_id}
                                className="bs-dd-item"
                                onClick={() => {
                                  setSelectedNewBat(b);
                                  setBatteryQuery(b.battery_id);
                                  const rawSoc = Number(b.soc || 0);
                                  const allowed = [50, 60, 70, 80, 90, 100];
                                  if (allowed.includes(rawSoc)) {
                                    setSwapBatterySoc(String(rawSoc));
                                  } else if (rawSoc >= 50) {
                                    setSwapBatterySoc(String(Math.min(100, Math.max(50, Math.round(rawSoc / 10) * 10))));
                                  } else {
                                    setSwapBatterySoc("");
                                  }
                                  setBatteryDdOpen(false);
                                }}
                              >
                                <span style={{ fontWeight: 700, color: "#0F172A" }}>{b.battery_id}</span>
                                <span className="bs-soc-tag green">SOC: {b.soc ?? 100}%</span>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>

                    {/* Selected Battery (Charged) & Swap SOC */}
                    <div className="bs-field">
                      <label className="bs-lbl">Swap Battery SOC *</label>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <div className="bs-bat-pill charged" style={{ flex: 1 }}>
                          <span>{selectedNewBat?.battery_id || "Select new battery"}</span>
                        </div>
                        <select
                          className="bs-inp-plain"
                          style={{ maxWidth: 135 }}
                          value={swapBatterySoc}
                          onChange={(e) => setSwapBatterySoc(e.target.value)}
                          aria-label="Swap Battery SOC"
                        >
                          <option value="">Swap SOC *</option>
                          {[50, 60, 70, 80, 90, 100].map((v) => (
                            <option key={v} value={String(v)}>
                              {v}%
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Time In */}
                    <div className="bs-field">
                      <label className="bs-lbl">Time In *</label>
                      <input
                        type="time"
                        className="bs-inp-plain"
                        value={timeIn}
                        onChange={(e) => setTimeIn(e.target.value)}
                      />
                    </div>

                    {/* Time Out */}
                    <div className="bs-field">
                      <label className="bs-lbl">Time Out *</label>
                      <input
                        type="time"
                        className="bs-inp-plain"
                        value={timeOut}
                        onChange={(e) => setTimeOut(e.target.value)}
                      />
                    </div>

                    {/* Technician Name */}
                    <div className="bs-field" style={{ gridColumn: "1 / -1" }}>
                      <label className="bs-lbl">Technician Name *</label>
                      <input
                        type="text"
                        className="bs-inp-plain"
                        placeholder="Enter technician name"
                        value={technicianName}
                        onChange={(e) => setTechnicianName(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                {/* Card 2: Payment & Settlement */}
                <div className="bs-card">
                  <div className="bs-card-hdr">
                    <h2 className="bs-card-title">Payment &amp; Settlement</h2>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div className="bs-seg">
                        <button
                          type="button"
                          className={`bs-seg-btn ${pricingType === "free" ? "active" : ""}`}
                          onClick={() => { setPricingType("free"); setQrGenerated(false); }}
                        >
                          Free (₹0)
                        </button>
                        <button
                          type="button"
                          className={`bs-seg-btn ${pricingType === "manual" ? "active" : ""}`}
                          onClick={() => setPricingType("manual")}
                        >
                          Price Manual
                        </button>
                      </div>
                      <Link href="/settings?tab=Battery%20%26%20Swapping" style={{ fontSize: 11.5, fontWeight: 700, color: "#4F46E5", textDecoration: "none" }}>
                        Settings →
                      </Link>
                    </div>
                  </div>

                  <div className="bs-pay-grid">
                    <div className="bs-charge-box">
                      <div style={{ fontSize: 11, fontWeight: 700, color: "#64748B", textTransform: "uppercase" }}>
                        {pricingType === "free" ? "Free Swap" : "Manual Price"}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 4 }}>
                        <span style={{ fontSize: 18, fontWeight: 800 }}>₹</span>
                        <input
                          type="number"
                          disabled={pricingType === "free"}
                          value={pricingType === "free" ? "0" : swapCharge}
                          onChange={(e) => setSwapCharge(e.target.value)}
                          style={{ width: "100%", border: "none", background: "transparent", fontSize: 20, fontWeight: 800, color: "#0F172A", outline: "none", fontFamily: "'Outfit', sans-serif" }}
                        />
                      </div>
                    </div>

                    {pricingType === "manual" ? (
                      <div className="bs-pay-methods">
                        {(["Cash", "UPI QR", "PayU QR", "Pay Later"] as const).map((mode) => (
                          <div
                            key={mode}
                            className={`bs-pay-opt ${paymentMode === mode ? "active" : ""}`}
                            onClick={() => {
                              setPaymentMode(mode);
                              setQrGenerated(false);
                            }}
                          >
                            <span>
                              {mode === "Pay Later"
                                ? "Pay Later (Return)"
                                : mode === "UPI QR"
                                ? "ICICI UPI QR"
                                : mode === "PayU QR"
                                ? "PayU QR"
                                : "Cash"}
                            </span>
                            <input type="radio" checked={paymentMode === mode} readOnly />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div style={{ padding: "10px 14px", borderRadius: 9, background: "#ECFDF5", border: "1px solid #A7F3D0", color: "#059669", fontSize: 12.5, fontWeight: 700 }}>
                        ✓ Complimentary / Free Battery Swap (₹0.00)
                      </div>
                    )}
                  </div>

                  {pricingType === "manual" && paymentMode === "Pay Later" && (
                    <div style={{ padding: "9px 12px", borderRadius: 8, background: "#FFF7ED", border: "1px solid #FDE68A", color: "#B45309", fontSize: 12, fontWeight: 600 }}>
                      ₹{swapCharge || 0} will be added to {selectedRider?.rider_name || "the rider"}&apos;s Return Ride settlement due automatically.
                    </div>
                  )}

                  {pricingType === "manual" && (paymentMode === "UPI QR" || paymentMode === "PayU QR") && (
                    <div style={{ border: "1.5px dashed #CBD5E1", borderRadius: 10, padding: 14, textAlign: "center", background: "#F8FAFC" }}>
                      {!qrGenerated ? (
                        <button type="button" className="bs-btn-secondary" onClick={() => setQrGenerated(true)}>
                          Generate {paymentMode}
                        </button>
                      ) : (
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                          <QRCodeSVG value={upiString} size={135} />
                          <span style={{ fontSize: 11.5, fontWeight: 700, color: "#059669" }}>
                            Scan to pay ₹{swapCharge || 0} ({paymentMode})
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 220px", gap: 12, alignItems: "center" }}>
                    <input
                      type="text"
                      className="bs-inp-plain"
                      placeholder="Optional swap remarks..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                    <button
                      type="button"
                      className="bs-btn-primary"
                      disabled={submitting || (!selectedRider && !vehicleIdInput.trim()) || !selectedNewBat}
                      onClick={handleCompleteSwap}
                    >
                      {submitting
                        ? "Processing..."
                        : pricingType === "free"
                        ? "Complete Free Swap"
                        : paymentMode === "Pay Later"
                        ? "Complete (Pay Later)"
                        : "Complete Swap & Collect"}
                    </button>
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN */}
              <div className="bs-col">
                {/* Battery Inventory Donut */}
                <div className="bs-card">
                  <div className="bs-card-hdr">
                    <h2 className="bs-card-title">Battery Inventory ({activeZone})</h2>
                    <Link href="/battery/inventory" style={{ fontSize: 12, fontWeight: 700, color: "#4F46E5", textDecoration: "none" }}>
                      View All →
                    </Link>
                  </div>

                  <div className="bs-inv-row">
                    <div className="bs-donut-wrap">
                      <Doughnut
                        data={{
                          labels: ["Charged (>80%)", "Medium (40-80%)", "Low (<40%)", "In Use (On Ride)"],
                          datasets: [
                            {
                              data: [
                                inventoryStats.charged,
                                inventoryStats.medium,
                                inventoryStats.low,
                                inventoryStats.inUse,
                              ],
                              backgroundColor: ["#10B981", "#3B82F6", "#F59E0B", "#7C3AED"],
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
                      <div className="bs-donut-center">
                        <span style={{ fontSize: 22, fontWeight: 800, color: "#0F172A" }}>{inventoryStats.total}</span>
                        <span style={{ fontSize: 11, color: "#64748B", fontWeight: 600 }}>Total Batteries</span>
                      </div>
                    </div>

                    <div className="bs-inv-leg">
                      {[
                        { lbl: "Charged (>80%)", val: inventoryStats.charged, color: "#10B981" },
                        { lbl: "Medium (40-80%)", val: inventoryStats.medium, color: "#3B82F6" },
                        { lbl: "Low (<40%)", val: inventoryStats.low, color: "#F59E0B" },
                        { lbl: "In Use (On Ride)", val: inventoryStats.inUse, color: "#7C3AED" },
                      ].map((row) => (
                        <div key={row.lbl} className="bs-inv-item">
                          <span style={{ display: "flex", alignItems: "center", gap: 7 }}>
                            <span style={{ width: 8, height: 8, borderRadius: "50%", background: row.color }} />
                            {row.lbl}
                          </span>
                          <strong>{row.val}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Swap Guidelines */}
                <div className="bs-card">
                  <div className="bs-card-hdr">
                    <h2 className="bs-card-title">Swap Guidelines</h2>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 9, fontSize: 12.5, color: "#334155", fontWeight: 600 }}>
                    <div>✓ Verify rider &amp; assigned vehicle number before swap.</div>
                    <div>✓ Issue only charged batteries (SOC ≥ 80%).</div>
                    <div>✓ Place depleted battery into the zone charging bay.</div>
                    <div>✓ Collect swap fee or select Pay Later for return settlement.</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Card: Recent Battery Swaps */}
            <div className="bs-card">
              <div className="bs-card-hdr">
                <h2 className="bs-card-title">Recent Battery Swaps</h2>
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <div className="bs-seg">
                    {(["today", "week", "month"] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        className={`bs-seg-btn ${swapRangeFilter === r ? "active" : ""}`}
                        onClick={() => setSwapRangeFilter(r)}
                      >
                        {r === "today" ? "Today" : r === "week" ? "This Week" : "This Month"}
                      </button>
                    ))}
                  </div>
                  <Link href="/battery/swap-history" style={{ fontSize: 12, fontWeight: 700, color: "#4F46E5", textDecoration: "none" }}>
                    View All Swaps →
                  </Link>
                </div>
              </div>

              <div style={{ overflowX: "auto" }}>
                <table className="bs-tbl">
                  <thead>
                    <tr>
                      <th>Swap ID</th>
                      <th>Rider</th>
                      <th>Vehicle Number</th>
                      <th>Old Battery</th>
                      <th>New Battery</th>
                      <th>Payment</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th>Swap Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRecentSwaps.length === 0 ? (
                      <tr>
                        <td colSpan={9} style={{ textAlign: "center", padding: 24, color: "#64748B" }}>
                          No battery swaps recorded in {activeZone} for this period.
                        </td>
                      </tr>
                    ) : (
                      filteredRecentSwaps.map((s, idx) => {
                        const isPayLater = String(s.payment_mode || "").toLowerCase().includes("later");
                        return (
                          <tr key={s.id || idx}>
                            <td style={{ fontFamily: "monospace", fontWeight: 800, color: "#4F46E5" }}>
                              {s.swap_id || `SWP-${s.id}`}
                            </td>
                            <td style={{ fontWeight: 700, color: "#0F172A" }}>{s.rider_name || "Rider"}</td>
                            <td style={{ fontWeight: 700 }}>{s.vehicle_number || "—"}</td>
                            <td style={{ color: "#DC2626", fontWeight: 700 }}>{s.old_battery_id || "—"}</td>
                            <td style={{ color: "#059669", fontWeight: 700 }}>{s.new_battery_id || "—"}</td>
                            <td>
                              <span
                                className="bs-badge"
                                style={{
                                  background: isPayLater ? "#FFF7ED" : "#ECFDF5",
                                  color: isPayLater ? "#D97706" : "#059669",
                                }}
                              >
                                {s.payment_mode || "Paid"}
                              </span>
                            </td>
                            <td style={{ fontWeight: 800 }}>₹{parseFloat(s.amount || 0).toLocaleString("en-IN")}</td>
                            <td>
                              <span className="bs-badge" style={{ background: "#ECFDF5", color: "#059669" }}>
                                {s.status || "Completed"}
                              </span>
                            </td>
                            <td>
                              {s.created_at
                                ? new Date(s.created_at).toLocaleTimeString("en-IN", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })
                                : "—"}
                            </td>
                          </tr>
                        );
                      })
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
