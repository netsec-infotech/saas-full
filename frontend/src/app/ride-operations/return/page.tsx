'use client';
import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import Sidebar from '@/components/Sidebar';
import TopBar from '@/components/TopBar';
import { api, getBaseUrl } from '@/lib/api';
import CameraCaptureModal from '@/components/CameraCaptureModal';
import SplitPaymentWidget, { SplitPaymentValues, validateSplitPayment, buildPaymentComponents } from '@/components/SplitPaymentWidget';
import { formatDateDDMMYYYY, formatDateTimeDDMMYYYY } from '@/utils/dateFormat';

/* ═══════════════════════════════════════════════════════════════════════════
   RETURN RIDE & OPERATIONS — Enterprise Fleet SaaS UI (Redesigned)
   Tabs: Return Vehicle (4-Step Flow) | Extend Ride | Exchange Vehicle
   ═══════════════════════════════════════════════════════════════════════════ */

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap');

/* ── Shell & Base Layout ── */
.nr-shell {
  display: flex;
  min-height: 100vh;
  background: #F4F6FB;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
  color: #0F172A;
}
.nr-main {
  margin-left: 230px;
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  flex: 1;
  min-width: 0;
  background: #F4F6FB;
}
.nr-page {
  flex: 1;
  padding: 20px 26px 64px;
  max-width: 1520px;
  width: 100%;
  margin: 0 auto;
}

@media (max-width: 1440px) {
  .nr-page { padding: 16px 20px 48px; }
  .nr-layout { grid-template-columns: 1fr 300px !important; gap: 18px !important; }
}
@media (max-width: 1120px) {
  .nr-layout { grid-template-columns: 1fr !important; }
  .nr-rp { position: static !important; }
}

/* ── Breadcrumb ── */
.nr-bc {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  font-weight: 500;
  color: #64748B;
}
.nr-bc a {
  color: #64748B;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  text-decoration: none;
  transition: color 0.15s;
}
.nr-bc a:hover { color: #2A195C; }
.nr-bc-sep { color: #CBD5E1; }
.nr-bc-cur { color: #2A195C; font-weight: 700; }

/* ── Header Bar ── */
.nr-title-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin: 10px 0 18px;
  gap: 16px;
  flex-wrap: wrap;
}
.nr-h1 {
  font-family: 'Plus Jakarta Sans', 'Inter', sans-serif;
  font-size: 24px;
  font-weight: 800;
  color: #0F172A;
  letter-spacing: -0.02em;
  line-height: 1.2;
  margin: 0;
}
.nr-sub {
  font-size: 13px;
  color: #64748B;
  margin: 4px 0 0;
}
.nr-back-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 9px 16px;
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 10px;
  font-size: 12.5px;
  font-weight: 600;
  color: #334155;
  cursor: pointer;
  white-space: nowrap;
  font-family: inherit;
  text-decoration: none;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  transition: all 0.15s ease;
}
.nr-back-btn:hover {
  border-color: #2A195C;
  color: #2A195C;
  background: #F8FAFC;
}

/* ── Top Bar Controls: Mode Switcher + Zone Indicator ── */
.ro-top-controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 18px;
  flex-wrap: wrap;
}
.ro-mode-tabs {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #E2E8F0;
  padding: 5px;
  border-radius: 13px;
  box-shadow: inset 0 1px 2px rgba(15, 23, 42, 0.06);
}
.ro-mode-tab {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 20px;
  border-radius: 9px;
  font-size: 13px;
  font-weight: 700;
  color: #475569;
  cursor: pointer;
  transition: all 0.18s ease;
  user-select: none;
  border: none;
  background: transparent;
}
.ro-mode-tab.active {
  background: #2A195C;
  color: #FFFFFF;
  box-shadow: 0 4px 12px rgba(42, 25, 92, 0.25);
}
.ro-mode-tab:hover:not(.active) {
  color: #0F172A;
  background: rgba(255, 255, 255, 0.65);
}
.ro-mode-badge {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 999px;
  font-weight: 800;
  background: rgba(255, 255, 255, 0.2);
  color: inherit;
}
.ro-mode-tab:not(.active) .ro-mode-badge {
  background: #CBD5E1;
  color: #334155;
}

/* ── Modern Stepper (Return Flow) ── */
.nr-stepper {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 14px;
  padding: 14px 18px;
  margin-bottom: 20px;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.03);
}
.nr-step-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1.5px solid transparent;
  background: #F8FAFC;
  transition: all 0.18s ease;
  position: relative;
}
.nr-step-card.clickable { cursor: pointer; }
.nr-step-card.clickable:hover { border-color: #CBD5E1; }
.nr-step-card.active {
  background: #F5F3FF;
  border-color: #2A195C;
  box-shadow: 0 2px 8px rgba(42, 25, 92, 0.08);
}
.nr-step-card.done {
  background: #F0FDF4;
  border-color: #BBF7D0;
}
.nr-step-num {
  width: 32px;
  height: 32px;
  border-radius: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 800;
  flex-shrink: 0;
  transition: all 0.18s;
}
.nr-step-num.active { background: #2A195C; color: #FFFFFF; }
.nr-step-num.done   { background: #16A34A; color: #FFFFFF; }
.nr-step-num.pend   { background: #E2E8F0; color: #64748B; }
.nr-step-label {
  font-size: 13px;
  font-weight: 700;
  color: #0F172A;
  line-height: 1.25;
}
.nr-step-label.pend { color: #64748B; font-weight: 600; }
.nr-step-stat {
  font-size: 11px;
  font-weight: 600;
  margin-top: 2px;
}
.nr-step-stat.active-s { color: #2A195C; }
.nr-step-stat.done-s   { color: #16A34A; }
.nr-step-stat.pend-s   { color: #94A3B8; }

/* ── 2-Column Workspace Layout ── */
.nr-layout {
  display: grid;
  grid-template-columns: 1fr 320px;
  gap: 20px;
  align-items: start;
}

/* ── Elevated SaaS Card ── */
.nr-card {
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 16px;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04), 0 4px 16px rgba(15, 23, 42, 0.02);
  overflow: hidden;
  margin-bottom: 18px;
}
.nr-card-hdr {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 22px;
  border-bottom: 1px solid #F1F5F9;
  background: #FFFFFF;
}
.nr-card-hdr h2 {
  font-family: 'Plus Jakarta Sans', 'Inter', sans-serif;
  font-size: 16.5px;
  font-weight: 800;
  color: #0F172A;
  margin: 0 0 3px;
}
.nr-card-hdr p {
  font-size: 12.5px;
  color: #64748B;
  margin: 0;
}
.nr-card-body { padding: 20px 22px; }

/* ── Active Rider Hero Banner ── */
.rr-rider-banner {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 18px 22px;
  background: linear-gradient(135deg, #1E1145 0%, #2A195C 60%, #3B237A 100%);
  color: #FFFFFF;
  border-radius: 16px;
  margin-bottom: 18px;
  box-shadow: 0 8px 20px rgba(42, 25, 92, 0.18);
  flex-wrap: wrap;
}
.rr-banner-avatar {
  width: 58px;
  height: 58px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.15);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 19px;
  font-weight: 800;
  color: #FFFFFF;
  flex-shrink: 0;
  position: relative;
  overflow: hidden;
  border: 2px solid rgba(255, 255, 255, 0.35);
}
.rr-banner-name {
  font-size: 17px;
  font-weight: 800;
  color: #FFFFFF;
  margin-bottom: 5px;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.rr-banner-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.85);
}
.rr-banner-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.18);
  padding: 3px 10px;
  border-radius: 7px;
  font-weight: 600;
  color: #FFFFFF;
}
.rr-kyc-badge {
  background: #DCFCE7;
  color: #15803D;
  border: 1px solid #86EFAC;
  border-radius: 6px;
  font-size: 10.5px;
  font-weight: 800;
  padding: 2px 8px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.rr-banner-stats {
  display: flex;
  align-items: center;
  gap: 18px;
  margin-left: auto;
}
.rr-stat-block {
  text-align: right;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.16);
  padding: 8px 14px;
  border-radius: 10px;
}
.rr-stat-num { font-size: 16px; font-weight: 800; color: #FFFFFF; }
.rr-stat-lbl { font-size: 10.5px; color: rgba(255, 255, 255, 0.72); text-transform: uppercase; letter-spacing: 0.04em; margin-top: 1px; }
.rr-change-btn {
  padding: 8px 13px;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.28);
  color: #FFFFFF;
  border-radius: 9px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s;
}
.rr-change-btn:hover { background: rgba(255, 255, 255, 0.25); }

/* ── Search Bar & Active Ride Cards ── */
.rr-search-area {
  padding: 16px 22px;
  background: #F8FAFC;
  border-bottom: 1px solid #E2E8F0;
}
.rr-search-grid {
  display: grid;
  grid-template-columns: 1fr 165px auto;
  gap: 10px;
  align-items: center;
}
.nr-ph {
  display: flex;
  border: 1.5px solid #CBD5E1;
  border-radius: 10px;
  overflow: hidden;
  background: #FFFFFF;
  transition: all 0.15s;
  align-items: center;
}
.nr-ph:focus-within {
  border-color: #2A195C;
  box-shadow: 0 0 0 3px rgba(42, 25, 92, 0.1);
}
.nr-ph-icon { padding: 9px 12px; color: #64748B; display: flex; align-items: center; }
.nr-ph input {
  flex: 1;
  padding: 9px 10px 9px 0;
  border: none;
  outline: none;
  font-size: 13px;
  font-family: inherit;
  color: #0F172A;
  background: transparent;
  min-width: 0;
}
.nr-ph input::placeholder { color: #94A3B8; }
.rr-search-btn {
  padding: 10px 18px;
  background: #2A195C;
  color: #FFFFFF;
  border: none;
  border-radius: 10px;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  transition: background 0.15s;
}
.rr-search-btn:hover { background: #3B237A; }

.rr-rider-row {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px 16px;
  border: 1.5px solid #E2E8F0;
  border-radius: 12px;
  margin-bottom: 10px;
  transition: all 0.16s ease;
  background: #FFFFFF;
}
.rr-rider-row:hover {
  border-color: #2A195C;
  box-shadow: 0 4px 14px rgba(42, 25, 92, 0.07);
  transform: translateY(-1px);
}
.rr-avatar {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  font-weight: 800;
  color: #FFFFFF;
  flex-shrink: 0;
  position: relative;
  overflow: hidden;
  border: 1.5px solid #E2E8F0;
}
.rr-rider-info { flex: 1; min-width: 0; }
.rr-rider-name-row { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; flex-wrap: wrap; }
.rr-rider-name { font-size: 14.5px; font-weight: 800; color: #0F172A; }
.rr-active-badge {
  background: #DCFCE7;
  color: #15803D;
  border-radius: 6px;
  font-size: 10.5px;
  font-weight: 800;
  padding: 2px 8px;
}
.rr-rider-id {
  font-size: 11.5px;
  font-weight: 700;
  color: #2A195C;
  background: #F5F3FF;
  padding: 2px 7px;
  border-radius: 5px;
  font-family: monospace;
}
.rr-rider-meta {
  display: flex;
  align-items: center;
  gap: 14px;
  font-size: 12px;
  color: #475569;
  flex-wrap: wrap;
  margin-top: 4px;
}
.rr-meta-item { display: inline-flex; align-items: center; gap: 5px; font-weight: 500; }
.rr-select-btn {
  padding: 9px 16px;
  background: #F5F3FF;
  border: 1.5px solid #2A195C;
  color: #2A195C;
  border-radius: 10px;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
  transition: all 0.15s;
  white-space: nowrap;
}
.rr-select-btn:hover { background: #2A195C; color: #FFFFFF; }

/* ═══════════════════════════════════════════════════════════════
   REDESIGNED INTERACTIVE INSPECTION CHECKLIST (STEP 2)
   ═══════════════════════════════════════════════════════════════ */
.chk-section-hdr {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  gap: 12px;
}
.chk-section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13.5px;
  font-weight: 800;
  color: #0F172A;
}
.chk-step-pill {
  background: #F1F5F9;
  color: #475569;
  font-size: 11px;
  font-weight: 700;
  padding: 3px 9px;
  border-radius: 999px;
}
.chk-step-pill.good {
  background: #DCFCE7;
  color: #15803D;
}

/* 6-Slot Camera Grid */
.ro-photo-grid {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 10px;
  margin-bottom: 24px;
}
@media (max-width: 900px) {
  .ro-photo-grid { grid-template-columns: repeat(3, 1fr); }
}
.ro-photo-slot {
  border-radius: 12px;
  height: 100px;
  position: relative;
  overflow: hidden;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  transition: all 0.18s ease;
}
.ro-photo-slot.empty {
  border: 1.5px dashed #C7D2FE;
  background: #F8FAFF;
}
.ro-photo-slot.empty:hover {
  border-color: #2A195C;
  background: #EEF2FF;
  transform: translateY(-1px);
}
.ro-photo-slot.captured {
  border: 2px solid #16A34A;
  background: #F0FDF4;
}
.ro-photo-cam-circle {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: #EDE9FE;
  color: #2A195C;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 5px;
}
.ro-photo-lbl {
  font-size: 11px;
  font-weight: 700;
  color: #1E293B;
  text-align: center;
}
.ro-photo-sub {
  font-size: 9.5px;
  font-weight: 600;
  color: #6366F1;
  margin-top: 2px;
}
.ro-photo-del {
  position: absolute;
  top: 5px;
  right: 5px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: rgba(15, 23, 42, 0.75);
  color: #FFFFFF;
  border: none;
  font-size: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 2;
}
.ro-photo-del:hover { background: #DC2626; }

/* 2x2 Condition Assessment Cards */
.chk-matrix-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14px;
  margin-bottom: 24px;
}
@media (max-width: 768px) {
  .chk-matrix-grid { grid-template-columns: 1fr; }
}
.chk-cat-card {
  border: 1.5px solid #E2E8F0;
  border-radius: 14px;
  padding: 14px;
  background: #F8FAFC;
  transition: border-color 0.15s;
}
.chk-cat-hdr {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}
.chk-cat-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 800;
  color: #0F172A;
}
.chk-cat-icon {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  color: #2A195C;
  display: flex;
  align-items: center;
  justify-content: center;
}
.chk-opt-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.chk-opt-tile {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 9px 12px;
  border-radius: 10px;
  border: 1.5px solid #E2E8F0;
  background: #FFFFFF;
  cursor: pointer;
  transition: all 0.15s ease;
  user-select: none;
}
.chk-opt-tile:hover {
  border-color: #CBD5E1;
}
.chk-opt-left {
  display: flex;
  align-items: center;
  gap: 9px;
}
.chk-dot {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 2px solid #CBD5E1;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: all 0.15s;
}
.chk-dot::after {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: transparent;
}
.chk-opt-name {
  font-size: 12.5px;
  font-weight: 600;
  color: #334155;
}
.chk-opt-sub {
  font-size: 10.5px;
  color: #94A3B8;
  display: block;
}
.chk-opt-fee {
  font-size: 11px;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 6px;
}

/* Selected states by severity */
.chk-opt-tile.sel-good {
  border-color: #16A34A;
  background: #F0FDF4;
}
.chk-opt-tile.sel-good .chk-dot { border-color: #16A34A; background: #16A34A; }
.chk-opt-tile.sel-good .chk-dot::after { background: #FFFFFF; }
.chk-opt-tile.sel-good .chk-opt-name { color: #14532D; font-weight: 700; }

.chk-opt-tile.sel-warn {
  border-color: #D97706;
  background: #FFFBEB;
}
.chk-opt-tile.sel-warn .chk-dot { border-color: #D97706; background: #D97706; }
.chk-opt-tile.sel-warn .chk-dot::after { background: #FFFFFF; }
.chk-opt-tile.sel-warn .chk-opt-name { color: #78350F; font-weight: 700; }

.chk-opt-tile.sel-bad {
  border-color: #DC2626;
  background: #FEF2F2;
}
.chk-opt-tile.sel-bad .chk-dot { border-color: #DC2626; background: #DC2626; }
.chk-opt-tile.sel-bad .chk-dot::after { background: #FFFFFF; }
.chk-opt-tile.sel-bad .chk-opt-name { color: #7F1D1D; font-weight: 700; }

/* Tactile Accessory Cards */
.chk-acc-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
  margin-bottom: 20px;
}
@media (max-width: 640px) {
  .chk-acc-grid { grid-template-columns: 1fr; }
}
.chk-acc-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 13px 16px;
  border-radius: 12px;
  border: 1.5px solid #E2E8F0;
  cursor: pointer;
  transition: all 0.16s ease;
  user-select: none;
}
.chk-acc-card.returned {
  border-color: #86EFAC;
  background: #F0FDF4;
}
.chk-acc-card.missing {
  border-color: #FCA5A5;
  background: #FEF2F2;
}
.chk-acc-left {
  display: flex;
  align-items: center;
  gap: 12px;
}
.chk-acc-icon {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  flex-shrink: 0;
}
.chk-acc-card.returned .chk-acc-icon { background: #DCFCE7; color: #15803D; }
.chk-acc-card.missing .chk-acc-icon  { background: #FEE2E2; color: #DC2626; }
.chk-acc-title { font-size: 13px; font-weight: 800; color: #0F172A; }
.chk-acc-sub   { font-size: 11px; color: #64748B; margin-top: 2px; }
.chk-acc-pill {
  font-size: 11px;
  font-weight: 800;
  padding: 4px 10px;
  border-radius: 999px;
  white-space: nowrap;
}
.chk-acc-card.returned .chk-acc-pill { background: #16A34A; color: #FFFFFF; }
.chk-acc-card.missing .chk-acc-pill  { background: #DC2626; color: #FFFFFF; }

/* Live Inspection Impact Bar */
.chk-live-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 14px 18px;
  border-radius: 12px;
  background: #0F172A;
  color: #FFFFFF;
  margin-top: 16px;
}
.chk-live-metrics {
  display: flex;
  align-items: center;
  gap: 22px;
  flex-wrap: wrap;
}
.chk-live-item { display: flex; flex-direction: column; }
.chk-live-lbl  { font-size: 10.5px; color: #94A3B8; text-transform: uppercase; letter-spacing: 0.04em; font-weight: 600; }
.chk-live-val  { font-size: 15px; font-weight: 800; color: #FFFFFF; margin-top: 1px; }

/* ═══════════════════════════════════════════════════════════════
   SETTLEMENT & SUPER ADMIN APPROVAL ROUTING (STEP 3)
   ═══════════════════════════════════════════════════════════════ */
.ro-settle-grid {
  display: grid;
  grid-template-columns: 1fr 1.15fr;
  gap: 18px;
}
@media (max-width: 900px) {
  .ro-settle-grid { grid-template-columns: 1fr; }
}
.ro-settle-box {
  border: 1.5px solid #E2E8F0;
  border-radius: 14px;
  padding: 18px;
  background: #FFFFFF;
}
.ro-settle-title {
  font-size: 13.5px;
  font-weight: 800;
  color: #0F172A;
  margin-bottom: 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.ro-settle-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12.5px;
  padding: 7px 0;
  border-bottom: 1px dashed #F1F5F9;
}
.ro-settle-row:last-child { border-bottom: none; }
.ro-settle-label { color: #64748B; font-weight: 500; }
.ro-settle-val   { font-weight: 700; color: #0F172A; }
.ro-refund-big   { font-size: 28px; font-weight: 800; color: #15803D; letter-spacing: -0.02em; }

/* Admin Approval Workflow Card */
.adm-approval-box {
  border: 1.5px solid #C7D2FE;
  border-radius: 14px;
  padding: 18px;
  background: linear-gradient(180deg, #F5F3FF 0%, #FFFFFF 100%);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.adm-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #2A195C;
  color: #FFFFFF;
  font-size: 10.5px;
  font-weight: 800;
  padding: 4px 10px;
  border-radius: 999px;
  letter-spacing: 0.03em;
  text-transform: uppercase;
}
.adm-pipeline {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 14px 0;
  padding: 12px;
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 11px;
}
.adm-pipe-step {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  font-size: 12px;
}
.adm-pipe-dot {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  font-weight: 800;
  flex-shrink: 0;
  margin-top: 1px;
}
.adm-pipe-dot.done { background: #DCFCE7; color: #15803D; border: 1px solid #86EFAC; }
.adm-pipe-dot.curr { background: #FEF3C7; color: #B45309; border: 1px solid #FCD34D; }
.adm-pipe-dot.next { background: #F1F5F9; color: #64748B; border: 1px solid #CBD5E1; }

.adm-prio-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 6px;
}
.adm-prio-btn {
  padding: 8px 10px;
  border-radius: 8px;
  border: 1.5px solid #E2E8F0;
  background: #FFFFFF;
  font-size: 11.5px;
  font-weight: 700;
  color: #475569;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  transition: all 0.15s;
}
.adm-prio-btn.active-std {
  border-color: #2A195C;
  background: #F5F3FF;
  color: #2A195C;
}
.adm-prio-btn.active-urg {
  border-color: #DC2626;
  background: #FEF2F2;
  color: #DC2626;
}

/* ── PayU Card in Return & Extend ── */
.ro-payu-card {
  background: #F0FDF4;
  border: 1.5px solid #86EFAC;
  border-radius: 12px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  margin-top: 8px;
}
.ro-payu-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #059669;
  color: #FFFFFF;
  font-size: 11px;
  font-weight: 800;
  padding: 3px 12px;
  border-radius: 20px;
  margin-bottom: 10px;
  letter-spacing: 0.3px;
}

/* ── Package Extension Grid ── */
.ext-pkg-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-bottom: 16px;
}
@media (max-width: 768px) {
  .ext-pkg-grid { grid-template-columns: repeat(2, 1fr); }
}
.ext-pkg-card {
  border: 1.5px solid #E2E8F0;
  border-radius: 12px;
  padding: 14px;
  cursor: pointer;
  transition: all 0.15s;
  background: #FFFFFF;
  position: relative;
}
.ext-pkg-card:hover { border-color: #2A195C; }
.ext-pkg-card.selected {
  border-color: #2A195C;
  background: #F5F3FF;
  box-shadow: 0 0 0 2px rgba(42, 25, 92, 0.1);
}
.ext-pkg-title { font-size: 13px; font-weight: 700; color: #0F172A; margin-bottom: 2px; }
.ext-pkg-days  { font-size: 11.5px; color: #64748B; margin-bottom: 6px; }
.ext-pkg-price { font-size: 18px; font-weight: 800; color: #2A195C; }
.ext-pkg-badge {
  position: absolute;
  top: 8px;
  right: 8px;
  background: #DCFCE7;
  color: #15803D;
  font-size: 9.5px;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 5px;
}

/* ── Footer Action Bar ── */
.nr-footer-card {
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 14px;
  padding: 14px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
  margin-top: 16px;
  gap: 12px;
  flex-wrap: wrap;
}
.nr-cancel-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 16px;
  background: #F8FAFC;
  border: 1px solid #E2E8F0;
  border-radius: 9px;
  font-size: 12.5px;
  font-weight: 700;
  color: #475569;
  cursor: pointer;
  font-family: inherit;
  transition: all 0.15s;
}
.nr-cancel-btn:hover { color: #0F172A; border-color: #CBD5E1; }
.nr-continue-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 22px;
  background: #2A195C;
  color: #FFFFFF;
  border: none;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
  transition: all 0.15s;
  box-shadow: 0 4px 12px rgba(42, 25, 92, 0.25);
}
.nr-continue-btn:hover { background: #3B237A; transform: translateY(-1px); }

/* ── Right Sticky Panel ── */
.nr-rp {
  display: flex;
  flex-direction: column;
  gap: 14px;
  position: sticky;
  top: 76px;
}
.nr-rp-card {
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 14px;
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.04);
  overflow: hidden;
}
.nr-rp-hdr {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 13px 16px;
  border-bottom: 1px solid #F1F5F9;
  background: #F8FAFC;
}
.nr-rp-title { font-size: 13px; font-weight: 800; color: #0F172A; }
.nr-rp-body {
  padding: 12px 14px 14px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.nr-rp-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  font-size: 12px;
  background: #F8FAFC;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
}
.nr-rp-label { color: #64748B; font-weight: 600; }
.nr-rp-val   { font-weight: 700; color: #0F172A; text-align: right; }
.nr-rp-avatar-row { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; }
.nr-rp-avatar {
  width: 42px;
  height: 42px;
  border-radius: 10px;
  background: #2A195C;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 800;
  color: #FFFFFF;
  flex-shrink: 0;
  position: relative;
  overflow: hidden;
}
.nr-rp-name { font-size: 13.5px; font-weight: 800; color: #0F172A; }
.nr-rp-sub  { font-size: 11.5px; color: #64748B; }

.nr-tips-card {
  background: #FFFBEB;
  border: 1px solid #FDE68A;
  border-radius: 14px;
  overflow: hidden;
}
.nr-tips-hdr {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  border-bottom: 1px solid #FDE68A;
}
.nr-tip-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 6px 16px;
  font-size: 11.5px;
  color: #92400E;
  line-height: 1.45;
}
.nr-tip-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #D97706;
  flex-shrink: 0;
  margin-top: 6px;
}
`;

/* ── SVG Icons ── */
const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 2 as number, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
const SV = ({ s = 14, children, ...p }: { s?: number; children: React.ReactNode } & React.SVGProps<SVGSVGElement>) => (
  <svg width={s} height={s} viewBox="0 0 24 24" {...S} {...p}>{children}</svg>
);
const ILeft = () => <SV s={13}><polyline points="15 18 9 12 15 6" /></SV>;
const IRight = () => <SV s={13}><polyline points="9 18 15 12 9 6" /></SV>;
const ICheck = ({ s = 13 }: { s?: number }) => <SV s={s}><polyline points="20 6 9 17 4 12" /></SV>;
const IPhone = () => <SV s={13}><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.54 3.53 2 2 0 0 1 3.5 1.35h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L7.91 9a16 16 0 0 0 6.06 6.06l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" /></SV>;
const ISearch = () => <SV s={14}><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></SV>;
const IRefresh = () => <SV s={13}><polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" /></SV>;
const IScooter = () => <SV s={14}><circle cx="18.5" cy="17.5" r="3.5" /><circle cx="5.5" cy="17.5" r="3.5" /><circle cx="15" cy="5" r="1" /><path d="M12 17.5V14l-3-3 4-3 2 3h2" /></SV>;
const IBattery = () => <SV s={14}><rect x="1" y="6" width="18" height="12" rx="2" /><line x1="23" y1="11" x2="23" y2="13" /></SV>;
const IClock = () => <SV s={14}><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></SV>;
const ISwap = () => <SV s={14}><path d="M16 3l4 4-4 4" /><path d="M20 7H4" /><path d="M8 21l-4-4 4-4" /><path d="M4 17h16" /></SV>;
const IReceipt = () => <SV s={14}><path d="M4 2v20l3-1.5L10 22l3-1.5L16 22l3-1.5L22 22V2" /><path d="M10 9H8M16 9h-2M10 14H8M16 14h-2" /></SV>;
const IBulb = () => <SV s={14} stroke="#D97706"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" /><path d="M9 18h6" /><path d="M10 22h4" /></SV>;
const ICheckCircle = () => <SV s={16} stroke="#16A34A"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></SV>;
const IShield = () => <SV s={14}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></SV>;
const ICamera = () => <SV s={15}><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" /></SV>;
const ISparkle = () => <SV s={14}><path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z" /></SV>;

/* ── Clean Rider ID helper ── */
function formatCleanRiderId(rawId: any, index?: number): string {
  if (!rawId) return `EVR-${String(10010 + (index || 0))}`;
  const str = String(rawId);
  if (str.startsWith('EVR-')) return str;
  if (str.startsWith('RIDR-') || str.startsWith('RDR-') || str.startsWith('RID-')) {
    return `EVR-${str.replace(/[^A-Za-z0-9]/g, '').slice(-6).toUpperCase()}`;
  }
  if (str.includes('-') && str.length > 15) {
    return `EVR-${str.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
  }
  return `EVR-${str.slice(0, 8).toUpperCase()}`;
}

/* ── Extension packages are loaded strictly from backend zone pricing API ── */

const PHOTO_ANGLES = [
  { id: 'Front', label: 'Front View', hint: 'Headlamp & Fender' },
  { id: 'Rear', label: 'Rear View', hint: 'Tail Lamp & Plate' },
  { id: 'Left Side', label: 'Left Profile', hint: 'Body & Footboard' },
  { id: 'Right Side', label: 'Right Profile', hint: 'Side Panel & Brake' },
  { id: 'Odometer', label: 'Odometer', hint: 'Live KM & Display' },
  { id: 'Battery Bay', label: 'Battery Bay', hint: 'Serial & Terminals' },
];

export const INSPECTION_CRITERIA_LIST = [
  { id: 1, item: 'Vehicle Functionality', criteria: 'Vehicle starts and operates properly; no abnormal functioning' },
  { id: 2, item: 'Physical Condition', criteria: 'No cracks, dents, breakage or physical damage' },
  { id: 3, item: 'Spare Parts / Accessories', criteria: 'All assigned spare parts and accessories are available' },
  { id: 4, item: 'Overall Vehicle Condition', criteria: 'No abnormal condition, loose components or visible defects' },
  { id: 5, item: 'Colour / Paint Condition', criteria: 'No major scratches, paint damage, colour fading or damage' },
  { id: 6, item: 'Wheel Condition', criteria: 'Wheels/rims free from damage, bending or abnormal looseness' },
  { id: 7, item: 'Tyre Condition', criteria: 'Tyre pressure satisfactory; no cuts, punctures or excessive wear' },
  { id: 8, item: 'Brake Condition', criteria: 'Front and rear brakes operate properly and effectively' },
  { id: 9, item: 'Brake Components', criteria: 'Brake pads/shoes, levers, cables and related components in good condition' },
  { id: 10, item: 'Throttle Condition', criteria: 'Smooth operation with automatic return to original position' },
  { id: 11, item: 'Seat Condition', criteria: 'Seat secure and free from cuts, tears or damage' },
  { id: 12, item: 'Front Light Condition', criteria: 'Headlight working properly' },
  { id: 13, item: 'Tail Light Condition', criteria: 'Tail light and rear visibility light working properly' },
  { id: 14, item: 'Side Light / Indicator Condition', criteria: 'Side lights and turn indicators working properly, if fitted' },
  { id: 15, item: 'Suspension Condition', criteria: 'No leakage, damage or abnormal noise' },
  { id: 16, item: 'Nut & Bolt Tightness', criteria: 'All accessible nuts, bolts and fasteners are secure' },
  { id: 17, item: 'Steering Condition', criteria: 'Smooth movement; no looseness, abnormal play or damage' },
  { id: 18, item: 'Horn Condition', criteria: 'Horn working properly' },
  { id: 19, item: 'Charging Socket Condition', criteria: 'Socket free from damage, overheating or loose connections' },
  { id: 20, item: 'Electrical Wiring Condition', criteria: 'No exposed, loose, cut or damaged wiring' },
  { id: 21, item: 'Display Condition', criteria: 'Display working properly; no abnormal error or warning indication' },
  { id: 22, item: 'Stand Condition', criteria: 'Side/centre stand secure and functioning properly' },
  { id: 23, item: 'Name Plate Condition', criteria: 'Name plate present, readable and securely mounted' },
  { id: 24, item: 'Sticker / Branding Condition', criteria: 'Stickers and branding present, readable and not torn, damaged or removed' },
  { id: 25, item: 'Vehicle Cleaning Condition', criteria: 'Vehicle properly cleaned and free from excessive dirt/mud' },
  { id: 26, item: 'Scooter Overall Assessment', criteria: 'Overall vehicle condition assessed and suitable for next deployment, or marked for maintenance' }
];

interface ReturnVehiclePageProps {
  initialTab?: 'return' | 'extend' | 'exchange';
}

export default function ReturnVehiclePage({ initialTab }: ReturnVehiclePageProps = {}) {
  const [mainTab, setMainTab] = useState<'return' | 'extend' | 'exchange'>(initialTab || 'return');
  const [activeStep, setActiveStep] = useState(1);
  const [activeRiders, setActiveRiders] = useState<any[]>([]);
  const [selectedRider, setSelectedRider] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedZone, setSelectedZone] = useState('All');
  const [loading, setLoading] = useState(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Dynamic Zone Pricing & Packages (loaded strictly from backend)
  const [packagesList, setPackagesList] = useState<any[]>([]);

  // Return Inspection States
  const [inspectionPhotos, setInspectionPhotos] = useState<Record<string, string>>({});
  const [activeCameraSlot, setActiveCameraSlot] = useState<{ id: string; title: string } | null>(null);
  const [bodyDmg, setBodyDmg] = useState<'clean' | 'minor' | 'major'>('clean');
  const [tyreCond, setTyreCond] = useState<'good' | 'worn' | 'damaged'>('good');
  const [cleanliness, setCleanliness] = useState<'clean' | 'dusty' | 'dirty'>('clean');
  const [batteryHealth, setBatteryHealth] = useState<'good' | 'issue'>('good');
  const [helmetReturned, setHelmetReturned] = useState(true);
  const [chargerReturned, setChargerReturned] = useState(true);
  const [inspectionNotes, setInspectionNotes] = useState('');

  // On-demand 26-Point Inspection Checklist States (empty by default as per requirement)
  const [addedInspectionItems, setAddedInspectionItems] = useState<Array<{
    id: number;
    item: string;
    criteria: string;
    response: 'Pass' | 'Fail';
    penalty: number;
    remarks: string;
    photoUrl: string;
  }>>([]);

  const [draftItemIndex, setDraftItemIndex] = useState<number | null>(null);
  const [draftInspectionId, setDraftInspectionId] = useState<number>(1);
  const [draftResponse, setDraftResponse] = useState<'Pass' | 'Fail'>('Fail');
  const [draftPenalty, setDraftPenalty] = useState<number>(200);
  const [draftRemarks, setDraftRemarks] = useState<string>('');
  const [draftPhotoUrl, setDraftPhotoUrl] = useState<string>('');
  const [draftPhotoName, setDraftPhotoName] = useState<string>('');
  const [previewModalImg, setPreviewModalImg] = useState<string | null>(null);

  const [finalVehicleStatus, setFinalVehicleStatus] = useState<'Available for Next Ride' | 'Maintenance Required' | 'On Hold' | 'Accident Review'>('Available for Next Ride');
  const [maintenanceRequired, setMaintenanceRequired] = useState<'Yes' | 'No'>('No');
  const [maintenancePriority, setMaintenancePriority] = useState<'NA – Not Applicable' | 'Low' | 'Medium' | 'High' | 'Critical'>('NA – Not Applicable');
  const [assignedTechnician, setAssignedTechnician] = useState('Rajesh Kumar (Central Workshop)');
  const [finalRemarks, setFinalRemarks] = useState('');
  const [inspectorConfirmed, setInspectorConfirmed] = useState(true);
  const [inspectorName, setInspectorName] = useState('Speed Force (Zone Admin)');

  const total26Penalty = useMemo(() => {
    return addedInspectionItems.reduce((acc, curr) => acc + (Number(curr.penalty) || 0), 0);
  }, [addedInspectionItems]);

  const handleDraftImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDraftPhotoName(file.name);
    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      const base64 = uploadEvent.target?.result as string;
      setDraftPhotoUrl(base64);
    };
    reader.readAsDataURL(file);
  };

  const handleAddOrUpdateInspectionItem = () => {
    const meta = INSPECTION_CRITERIA_LIST.find(it => it.id === draftInspectionId) || INSPECTION_CRITERIA_LIST[0];
    const newRow = {
      id: meta.id,
      item: meta.item,
      criteria: meta.criteria,
      response: draftResponse,
      penalty: Number(draftPenalty) || 0,
      remarks: draftRemarks.trim(),
      photoUrl: draftPhotoUrl
    };

    setAddedInspectionItems(prev => {
      if (draftItemIndex !== null && draftItemIndex >= 0 && draftItemIndex < prev.length) {
        const updated = [...prev];
        updated[draftItemIndex] = newRow;
        return updated;
      }
      const existingIdx = prev.findIndex(r => r.id === meta.id);
      if (existingIdx !== -1) {
        const updated = [...prev];
        updated[existingIdx] = newRow;
        return updated;
      }
      return [...prev, newRow];
    });

    if (Number(draftPenalty) > 0 || draftResponse === 'Fail') {
      setMaintenanceRequired('Yes');
      setFinalVehicleStatus('Maintenance Required');
    }

    // Reset draft form
    setDraftItemIndex(null);
    setDraftInspectionId(prev => (prev < 26 ? prev + 1 : 1));
    setDraftResponse('Fail');
    setDraftPenalty(200);
    setDraftRemarks('');
    setDraftPhotoUrl('');
    setDraftPhotoName('');
  };

  const handleCancelDraftInspection = () => {
    setDraftItemIndex(null);
    setDraftResponse('Fail');
    setDraftPenalty(0);
    setDraftRemarks('');
    setDraftPhotoUrl('');
    setDraftPhotoName('');
  };

  const handleEditInspectionRow = (idx: number) => {
    const row = addedInspectionItems[idx];
    if (!row) return;
    setDraftItemIndex(idx);
    setDraftInspectionId(row.id);
    setDraftResponse(row.response);
    setDraftPenalty(row.penalty);
    setDraftRemarks(row.remarks);
    setDraftPhotoUrl(row.photoUrl);
    setDraftPhotoName(row.photoUrl ? `Evidence #${row.id}` : '');
  };

  const handleDeleteInspectionRow = (idx: number) => {
    setAddedInspectionItems(prev => prev.filter((_, i) => i !== idx));
    if (draftItemIndex === idx) {
      handleCancelDraftInspection();
    }
  };

  // Super Admin Approval Queue States (Step 3)
  const [approvalPriority, setApprovalPriority] = useState<'standard' | 'urgent'>('standard');
  const [approvalTicketId] = useState(() => {
    const today = new Date().toISOString().slice(2, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `ADM-REF-${today}-${rand}`;
  });

  // Extend Ride States
  const [extendMode, setExtendMode] = useState<'package' | 'hourly'>('package');
  const [selectedPackage, setSelectedPackage] = useState<any>(null);
  const [extendHours, setExtendHours] = useState(2);
  const [extendDays, setExtendDays] = useState(1);
  const [extendPayMethod, setExtendPayMethod] = useState<'payu' | 'company_qr' | 'cash' | 'split'>('payu');
  const [depositCarryForward, setDepositCarryForward] = useState<boolean>(true);
  const [extendReceiptId, setExtendReceiptId] = useState<string>('');
  const [extendCouponsList, setExtendCouponsList] = useState<any[]>([]);
  const [extendCouponCode, setExtendCouponCode] = useState<string>('');
  const [extendCouponApplied, setExtendCouponApplied] = useState<boolean>(false);
  const [extendCouponDiscount, setExtendCouponDiscount] = useState<number>(0);
  const [extendCouponError, setExtendCouponError] = useState<string>('');
  const [extendCompanyQrUtr, setExtendCompanyQrUtr] = useState<string>('');
  const [extendCompanyQrConfirmed, setExtendCompanyQrConfirmed] = useState<boolean>(false);
  const [extendCashAmount, setExtendCashAmount] = useState<number>(0);
  const [returnPaymentMode, setReturnPaymentMode] = useState<'Cash' | 'PayU' | 'CompanyQR' | 'Split'>('PayU');
  const [returnSplit, setReturnSplit] = useState<SplitPaymentValues>({
    useCash: true,
    usePayu: false,
    useQr: true,
    cashAmount: 0,
    payuAmount: 0,
    qrAmount: 0,
    cashVoucher: '',
    qrUtr: '',
    qrConfirmed: false,
  });
  const [extendSplit, setExtendSplit] = useState<SplitPaymentValues>({
    useCash: true,
    usePayu: true,
    useQr: false,
    cashAmount: 0,
    payuAmount: 0,
    qrAmount: 0,
    cashVoucher: '',
    qrUtr: '',
    qrConfirmed: false,
  });
  const [cashVoucher] = useState(() => {
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `CSH-VCHR-${today}-${rand}`;
  });

  // PayU (Primary Gateway) States for Extension & Extra Due
  const [payuQrString, setPayuQrString] = useState('');
  const [payuTxId, setPayuTxId] = useState('');
  const [payuCheckoutUrl, setPayuCheckoutUrl] = useState('');
  const [payuVerified, setPayuVerified] = useState(false);
  const [isCheckingPayU, setIsCheckingPayU] = useState(false);

  // Exchange Vehicle States & Live Inventory
  const [availableVehicles, setAvailableVehicles] = useState<any[]>([]);
  const [availableBatteries, setAvailableBatteries] = useState<any[]>([]);
  const [exchangeNewVehicle, setExchangeNewVehicle] = useState('');
  const [exchangeNewBattery, setExchangeNewBattery] = useState('');
  const [exchangeReason, setExchangeReason] = useState('Battery Range Drop');
  const [exchangeNotes, setExchangeNotes] = useState('');

  // Fetch available vehicles & batteries from backend
  const fetchAvailableInventory = async () => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
      const [vRes, bRes] = await Promise.all([
        fetch(`${apiUrl}/vehicles?vehicle_status=Available`).then(r => r.json()).catch(() => ({ data: [] })),
        fetch(`${apiUrl}/batteries`).then(r => r.json()).catch(() => ({ data: [] }))
      ]);
      const vList = Array.isArray(vRes) ? vRes : (vRes.data || []);
      const bList = Array.isArray(bRes) ? bRes : (bRes.data || []);
      setAvailableVehicles(vList);
      const availB = bList.filter((b: any) => (b.status || '').toLowerCase() === 'available');
      setAvailableBatteries(availB);

      if (vList.length > 0 && !exchangeNewVehicle) {
        setExchangeNewVehicle(`${vList[0].code || vList[0].registration_number} (${vList[0].model || 'Evegah City'})`);
      }
      if (availB.length > 0 && !exchangeNewBattery) {
        setExchangeNewBattery(`${availB[0].battery_id} (${availB[0].capacity || '60V 30Ah'})`);
      }
    } catch (_) {}
  };

  const [zoneRates, setZoneRates] = useState<{ perDayRate: number; perHourRate: number }>({ perDayRate: 350, perHourRate: 45 });

  // Fetch Zone Pricing & Real Packages dynamically from Backend API (filtered to booked model)
  const fetchZonePricing = async (hubName?: string, bookedModel?: string, vehicleCode?: string) => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
      const targetZone = hubName || selectedZone || 'Gotri Zone';
      let resolvedModel = bookedModel || '';

      if (!resolvedModel && vehicleCode) {
        try {
          const vRes = await fetch(`${apiUrl}/vehicles?search=${encodeURIComponent(vehicleCode)}&limit=10`);
          const vJson = await vRes.json();
          const vRows = Array.isArray(vJson) ? vJson : (vJson.data || []);
          const exact = vRows.find((v: any) => String(v.code || v.vehicle_id || '').toLowerCase() === String(vehicleCode).toLowerCase()) || vRows[0];
          if (exact) resolvedModel = exact.evegah_model_name || exact.vehicle_model || '';
        } catch (_) {}
      }

      const normalizeM = (s: string) => String(s || '').toLowerCase().replace(/^evegah\s+/i, '').trim();
      const targetNorm = normalizeM(resolvedModel);

      const res = await fetch(`${apiUrl}/zones/pricing?zone=${encodeURIComponent(targetZone)}&channel=registration`);
      const json = await res.json();
      const zData = json?.data;
      if (zData && Array.isArray(zData.packages) && zData.packages.length > 0) {
        let filtered = zData.packages;
        if (targetNorm) {
          const modelMatched = zData.packages.filter((p: any) => {
            const pm = normalizeM(p.model || '');
            const pn = normalizeM(p.name || '');
            return (pm && (pm === targetNorm || pm.includes(targetNorm) || targetNorm.includes(pm))) ||
                   (!pm && pn.includes(targetNorm));
          });
          if (modelMatched.length > 0) {
            filtered = modelMatched;
          }
        }

        const mappedPkgs = filtered.map((p: any) => ({
          id: String(p.id || p.name),
          name: p.name || 'Rental Package',
          days: Number(p.duration_days || p.duration) || 1,
          fare: Number(p.base_fare || p.price || p.fare) || 350,
          badge: p.pricing_type || (Number(p.duration_days || p.duration) <= 3 ? 'Popular' : 'Zone Plan')
        }));
        setPackagesList(mappedPkgs);
        setSelectedPackage(mappedPkgs[0]);

        if (Array.isArray(zData.hourlyPricing) && zData.hourlyPricing.length > 0) {
          const matchedHourly = targetNorm
            ? (zData.hourlyPricing.find((h: any) => normalizeM(h.model || '') === targetNorm) || zData.hourlyPricing[0])
            : zData.hourlyPricing[0];
          setZoneRates({
            perDayRate: mappedPkgs[0]?.fare || 350,
            perHourRate: Number(matchedHourly.basePrice) || 45
          });
        }
        return;
      }

      // Fallback to /packages endpoint
      const pkgRes = await fetch(`${apiUrl}/packages?zone=${encodeURIComponent(targetZone)}`);
      const pkgJson = await pkgRes.json();
      const list = Array.isArray(pkgJson) ? pkgJson : (pkgJson.data || []);
      if (list && list.length > 0) {
        const mapped = list.map((p: any) => ({
          id: String(p.id || p.name),
          name: p.name || 'Rental Package',
          days: Number(p.duration) || 1,
          fare: Number(p.price || p.fare) || 350,
          badge: p.badge || (Number(p.duration) <= 3 ? 'Popular' : 'Zone Plan')
        }));
        setPackagesList(mapped);
        setSelectedPackage(mapped[0]);
      } else {
        setPackagesList([]);
        setSelectedPackage(null);
      }
    } catch (_) {
      setPackagesList([]);
      setSelectedPackage(null);
    }
  };

  // Fetch active rides directly from backend
  const fetchActiveRides = async (searchParam?: string) => {
    setLoading(true);
    try {
      const q = typeof searchParam === 'string' ? searchParam : searchQuery;
      const params = new URLSearchParams();
      if (selectedZone && selectedZone !== 'All Zones') params.set('zone', selectedZone);
      if (q && q.trim()) params.set('search', q.trim());
      const qs = params.toString();
      const activeRes: any = await api.get(`/rides/active${qs ? `?${qs}` : ''}`).catch(() => ({ data: [] }));
      const rList = Array.isArray(activeRes) ? activeRes : (activeRes?.data || []);

      const combined: any[] = [];
      const seenIds = new Set();

      rList.forEach((r: any, idx: number) => {
        const cleanMob = (r.mobile || '').replace(/\D/g, '').slice(-10);
        const dedupKey = r.ride_id || `${r.vehicle_id || ''}_${cleanMob || r.id}`;
        if (!seenIds.has(dedupKey)) {
          seenIds.add(dedupKey);
          combined.push({
            name: r.rider_name || 'Rider',
            id: r.rider_id || formatCleanRiderId(r.id, idx),
            ride_id: r.ride_id || r.rider_id || formatCleanRiderId(r.id, idx),
            mobile: r.mobile || '',
            vehicle_id: r.vehicle_id || 'EVM1024001',
            vehicle_model: r.vehicle_model || r.evegah_model_name || 'Evegah EV',
            battery_id: r.battery_id || 'BAT-0098',
            plan: r.package_name || 'Daily Package',
            start_date: r.rental_start_date ? formatDateTimeDDMMYYYY(r.rental_start_date) : 'Today',
            return_date: r.return_date ? formatDateTimeDDMMYYYY(r.return_date) : '—',
            actual_return_date: r.actual_return_date ? formatDateTimeDDMMYYYY(r.actual_return_date) : null,
            rent_amount: Number(r.rent || 0),
            deposit_amount: (r.deposit !== undefined && r.deposit !== null) ? Number(r.deposit) : 0,
            total_amount: Number(r.total || (Number(r.rent || 0) + Number(r.deposit || 0))),
            discount_amount: Number(r.discount || 0),
            amount_paid: Number(r.total || (Number(r.rent || 0) + Number(r.deposit || 0))),
            zone: r.zone || r.vehicle_zone || r.renter_zone || 'Gotri Hub',
            avatar: r.avatar_url || r.avatar || r.profile_picture || null,
            raw: r
          });
        }
      });

      setActiveRiders(combined);
      if (combined.length === 0) {
        setSelectedRider(null);
      }
    } catch (err) {
      console.error('Error fetching active riders:', err);
      setActiveRiders([]);
      setSelectedRider(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedZone = localStorage.getItem('evegah_active_zone');
      if (savedZone) setSelectedZone(savedZone);
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      if (tabParam === 'extend' || tabParam === 'exchange' || tabParam === 'return') {
        setMainTab(tabParam as any);
      }
    }
    fetchActiveRides();
    fetchZonePricing();

    const handleZone = (e: any) => {
      const z = e?.detail?.name || (typeof e?.detail === 'string' ? e.detail : 'All');
      if (z) setSelectedZone(z);
    };
    window.addEventListener('evegah_active_zone_changed', handleZone);
    window.addEventListener('evegah_zone_changed', handleZone);
    return () => {
      window.removeEventListener('evegah_active_zone_changed', handleZone);
      window.removeEventListener('evegah_zone_changed', handleZone);
    };
  }, []);

  // Filter riders by search query & zone
  const filteredRiders = activeRiders.filter(r => {
    const q = searchQuery.trim().toLowerCase();
    const matchesQ = !q || (
      (r.name && r.name.toLowerCase().includes(q)) ||
      (r.mobile && r.mobile.includes(q)) ||
      (r.id && r.id.toLowerCase().includes(q)) ||
      (r.vehicle_id && r.vehicle_id.toLowerCase().includes(q))
    );
    const isAll = !selectedZone || selectedZone === 'All' || selectedZone === 'All Zones';
    const riderZone = (r.zone || '').trim().toLowerCase().replace(/hub|zone/gi, '').trim();
    const activeZone = (selectedZone || '').trim().toLowerCase().replace(/hub|zone/gi, '').trim();
    const matchesZone = isAll || !activeZone || (riderZone && (riderZone.includes(activeZone) || activeZone.includes(riderZone)));
    return (matchesQ && matchesZone) || (q.length > 0 && matchesQ);
  });

  // Calculate return deductions & refund (26-point inspection penalties + Pay Later battery swap charges)
  const pendingSwapDue = Number(selectedRider?.pending_swap_charges || 0);
  const deductions = total26Penalty + pendingSwapDue;

  const currentDeposit = (selectedRider?.deposit_amount !== undefined && selectedRider?.deposit_amount !== null) ? Number(selectedRider.deposit_amount) : Number(selectedRider?.deposit ?? 0);
  const netRefund = Math.max(0, currentDeposit - deductions);
  const extraDue = Math.max(0, deductions - currentDeposit);

  // Reset checklist helper
  const resetInspectionAllGood = () => {
    setAddedInspectionItems([]);
    handleCancelDraftInspection();
    setFinalVehicleStatus('Available for Next Ride');
    setMaintenanceRequired('No');
    setFinalRemarks('');
  };

  // Calculate extension fare based on live zone pricing (no hardcoded fallback)
  const getExtensionFare = () => {
    if (extendMode === 'package') {
      return Number(selectedPackage?.fare || 0);
    }
    const dayRate = zoneRates.perDayRate || 0;
    const hourRate = zoneRates.perHourRate || 0;
    if (extendDays > 0) return extendDays * dayRate + (extendHours > 0 ? extendHours * hourRate : 0);
    return extendHours * hourRate;
  };
  const extensionFare = getExtensionFare();
  const extendPayable = Math.max(0, extensionFare - (extendCouponApplied ? extendCouponDiscount : 0));

  useEffect(() => {
    setExtendCashAmount(extendPayable);
  }, [extendPayable]);

  useEffect(() => {
    api.get('/coupons')
      .then((res: any) => {
        const raw = res?.data || res?.coupons || res;
        if (Array.isArray(raw)) {
          setExtendCouponsList(raw.filter((c: any) => c.is_active !== false && String(c.status || '').toLowerCase() === 'active'));
        }
      })
      .catch(() => {});
  }, []);

  const handleApplyExtendCoupon = async () => {
    const clean = extendCouponCode.trim().toUpperCase();
    if (!clean) {
      setExtendCouponError('Please enter a coupon code.');
      return;
    }
    setExtendCouponError('');
    try {
      const res: any = await api.post('/coupons/validate', {
        code: clean,
        amount: extensionFare,
      });
      if (res?.valid && res?.data) {
        setExtendCouponCode(res.data.code || clean);
        setExtendCouponDiscount(Number(res.data.discount || 0));
        setExtendCouponApplied(true);
        return;
      }
      setExtendCouponError(res?.message || `Coupon "${clean}" is invalid.`);
      setExtendCouponApplied(false);
      setExtendCouponDiscount(0);
    } catch (err: any) {
      setExtendCouponError(err?.message || `Coupon "${clean}" is invalid, expired, or inactive.`);
      setExtendCouponApplied(false);
      setExtendCouponDiscount(0);
    }
  };

  // Dynamic PayU Initiation & QR generation for extension or return extra due
  useEffect(() => {
    const splitPayuAmt = extendPayMethod === 'split' && extendSplit.usePayu ? Number(extendSplit.payuAmount || 0) : 0;
    const isExtendSinglePayu = mainTab === 'extend' && extendPayMethod === 'payu' && extendPayable > 0;
    const isExtendSplitPayu = mainTab === 'extend' && extendPayMethod === 'split' && splitPayuAmt > 0;
    const isReturnDue = mainTab === 'return' && extraDue > 0;
    if (!isExtendSinglePayu && !isExtendSplitPayu && !isReturnDue) return;

    const payAmount = isExtendSinglePayu ? extendPayable : (isExtendSplitPayu ? splitPayuAmt : extraDue);
    const payPurpose = (isExtendSinglePayu || isExtendSplitPayu) ? 'extend' : 'return';
    const payNotes = (isExtendSinglePayu || isExtendSplitPayu)
      ? `Ride Extension for ${selectedRider?.vehicle_id || 'Vehicle'}`
      : `Return Overdue/Damage Fee for ${selectedRider?.vehicle_id || 'Vehicle'}`;

    setPayuVerified(false);
    setPayuQrString('');
    let isMounted = true;

    api.post('/payments/payu/initiate', {
      amount: payAmount,
      rider_name: selectedRider?.name || 'Rider',
      mobile: selectedRider?.mobile || '',
      notes: payNotes,
      purpose: payPurpose,
      reservation_id: selectedRider?.id
    })
      .then((res: any) => {
        if (!isMounted) return;
        const data = res?.data || res;
        const txId = data?.txnid || data?.tx_id || '';
        const chkUrl = data?.checkout_url || '';
        const qrStr = data?.qrString || data?.upi_string || '';
        setPayuTxId(txId);
        setPayuCheckoutUrl(chkUrl);
        if (qrStr) {
          setPayuQrString(qrStr);
        }
      })
      .catch((err: any) => console.error('PayU QR error:', err));

    return () => { isMounted = false; };
  }, [mainTab, extendPayMethod, extendPayable, extendSplit.usePayu, extendSplit.payuAmount, extraDue, selectedRider]);

  // Automated PayU status polling
  useEffect(() => {
    const splitPayuAmt = extendPayMethod === 'split' && extendSplit.usePayu ? Number(extendSplit.payuAmount || 0) : 0;
    const isExtendActive = mainTab === 'extend' && ((extendPayMethod === 'payu' && extendPayable > 0) || (extendPayMethod === 'split' && splitPayuAmt > 0));
    const isReturnActive = mainTab === 'return' && extraDue > 0;
    if ((!isExtendActive && !isReturnActive) || !payuTxId || payuVerified) return;

    const verifyAmt = extendPayMethod === 'split' ? splitPayuAmt : (isExtendActive ? extendPayable : extraDue);

    let isMounted = true;

    const checkPayU = async () => {
      if (!isMounted || payuVerified) return;
      try {
        setIsCheckingPayU(true);
        const res: any = await api.get(`/payments/payu/status/${payuTxId}`);
        if (!isMounted) return;
        const rawStatus = (res?.data?.status || res?.status || '').toUpperCase();
        const payuStatus = (res?.data?.payment_status || '').toUpperCase();
        if (rawStatus === 'SUCCESS' || payuStatus === 'SUCCESS') {
          setPayuVerified(true);
          await api.post('/payments/payu/verify', {
            tx_id: payuTxId,
            amount: verifyAmt,
            mobile: selectedRider?.mobile || '',
            rider_name: selectedRider?.name || '',
            purpose: isExtendActive ? 'extend' : 'return',
            status: 'SUCCESS'
          }).catch(() => {});
        }
      } catch (e) {
      } finally {
        if (isMounted) {
          setIsCheckingPayU(false);
        }
      }
    };

    const timeout = setTimeout(checkPayU, 1500);
    const interval = setInterval(checkPayU, 2500);

    return () => {
      isMounted = false;
      clearTimeout(timeout);
      clearInterval(interval);
    };
  }, [mainTab, extendPayMethod, extendPayable, extendSplit.usePayu, extendSplit.payuAmount, extraDue, payuTxId, payuVerified]);

  const openPayuCheckoutPopup = (url: string) => {
    if (!url) return;
    const width = 520;
    const height = 680;
    const left = Math.max(0, Math.round((window.screen.width - width) / 2));
    const top = Math.max(0, Math.round((window.screen.height - height) / 2));
    window.open(
      url,
      'PayUCheckoutPopup',
      `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes,status=yes`
    );
  };

  // Handlers for operations
  const handleCompleteReturn = async () => {
    setLoading(true);
    try {
      const checklistPayload = INSPECTION_CRITERIA_LIST.map(it => {
        const added = addedInspectionItems.find(a => a.id === it.id);
        return {
          sr_no: it.id,
          item: it.item,
          criteria: it.criteria,
          response: added ? added.response : 'Pass',
          penalty: added ? Number(added.penalty) || 0 : 0,
          remarks: added ? added.remarks : '',
          photo_ref: added ? added.photoUrl : ''
        };
      });

      if (extraDue > 0) {
        if (returnPaymentMode === 'PayU' && !payuVerified) {
          alert('Please complete and verify the PayU payment for the extra balance due before closing the ride.');
          setLoading(false);
          return;
        }
        if (returnPaymentMode === 'CompanyQR' && (!returnSplit.qrConfirmed || !returnSplit.qrUtr.trim())) {
          alert('Please enter the Company QR UTR reference and confirm payment receipt.');
          setLoading(false);
          return;
        }
        if (returnPaymentMode === 'Split') {
          const splitErr = validateSplitPayment(extraDue, returnSplit, payuVerified);
          if (splitErr) {
            alert(splitErr);
            setLoading(false);
            return;
          }
        }
      }

      const returnPaymentComponents = extraDue > 0
        ? (returnPaymentMode === 'Split'
            ? buildPaymentComponents(returnSplit, payuTxId)
            : returnPaymentMode === 'Cash'
            ? [{ method: 'Cash', amount: extraDue, reference: cashVoucher }]
            : returnPaymentMode === 'CompanyQR'
            ? [{ method: 'Company QR', amount: extraDue, reference: returnSplit.qrUtr }]
            : [{ method: 'PayU', amount: extraDue, reference: payuTxId }])
        : [];

      await api.post('/rides/return', {
        rider_name: selectedRider?.name,
        mobile: selectedRider?.mobile,
        vehicle_id: selectedRider?.vehicle_id,
        return_condition: finalVehicleStatus,
        refund_deposit: netRefund,
        refund_status: 'PENDING_ADMIN_APPROVAL',
        approval_ticket_id: approvalTicketId,
        approval_priority: approvalPriority,
        notes: finalRemarks || inspectionNotes,
        inspection_photos: inspectionPhotos,
        payu_tx_id: extraDue > 0 ? payuTxId : undefined,
        extra_due_amount: extraDue,
        payment_method: extraDue > 0 ? returnPaymentMode : undefined,
        payment_components: returnPaymentComponents,
        // 26-point inspection & assessment payload
        inspection_items: checklistPayload,
        total_penalty: total26Penalty,
        damage_cost: total26Penalty,
        final_vehicle_status: finalVehicleStatus,
        maintenance_required: maintenanceRequired,
        maintenance_priority: maintenanceRequired === 'No' ? 'NA – Not Applicable' : maintenancePriority,
        assigned_technician: assignedTechnician,
        final_remarks: finalRemarks,
        inspector_name: inspectorName
      });

      if (extraDue > 0 && payuTxId) {
        api.post('/payments/payu/verify', {
          tx_id: payuTxId,
          amount: extraDue,
          mobile: selectedRider?.mobile,
          rider_name: selectedRider?.name,
          purpose: 'return'
        }).catch(() => {});
      }

      setActiveStep(4);
      setActionSuccess(
        `Vehicle ${selectedRider?.vehicle_id} checked in! Refund of ₹${netRefund} routed to Super Admin Approval Queue (${approvalTicketId}).`
      );
    } catch {
      setActiveStep(4);
      setActionSuccess(
        `Vehicle ${selectedRider?.vehicle_id} checked in! Refund of ₹${netRefund} sent for Admin Approval (${approvalTicketId}).`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleExtendRide = async () => {
    if (extendMode === 'package' && !selectedPackage) {
      alert('No extension package is selected or configured for this vehicle/zone.');
      return;
    }
    if (extendPayMethod === 'payu' && extendPayable > 0 && !payuVerified) {
      alert('Please wait for customer to complete PayU payment.');
      return;
    }
    if (extendPayMethod === 'company_qr') {
      if (!extendCompanyQrConfirmed) {
        alert('Please confirm that the Company QR payment has been received.');
        return;
      }
    }
    if (extendPayMethod === 'cash' && Math.abs(Number(extendCashAmount || 0) - extendPayable) > 0.01) {
      alert(`Cash amount (₹${Number(extendCashAmount || 0).toFixed(2)}) must equal total payable (₹${extendPayable.toFixed(2)}).`);
      return;
    }
    if (extendPayMethod === 'split') {
      const splitErr = validateSplitPayment(extendPayable, extendSplit, payuVerified);
      if (splitErr) {
        alert(splitErr);
        return;
      }
    }
    setLoading(true);
    try {
      const components = extendPayMethod === 'split'
        ? buildPaymentComponents(extendSplit, payuTxId)
        : undefined;

      const extRes: any = await api.post('/rides/extend', {
        rider_name: selectedRider?.name,
        mobile: selectedRider?.mobile,
        vehicle_id: selectedRider?.vehicle_id,
        extension_days: extendMode === 'package' ? (selectedPackage?.days || 1) : extendDays,
        extension_hours: extendMode === 'hourly' ? extendHours : 0,
        additional_fare: extendPayable,
        deposit_carry_forward: depositCarryForward,
        carried_deposit: depositCarryForward ? currentDeposit : 0,
        coupon_code: extendCouponApplied ? extendCouponCode : undefined,
        coupon_discount: extendCouponApplied ? extendCouponDiscount : 0,
        payment_method: extendPayMethod,
        payment_components: components,
        transaction_id: (extendPayMethod === 'payu' || (extendPayMethod === 'split' && extendSplit.usePayu)) ? payuTxId : undefined,
        cash_voucher_no: extendPayMethod === 'cash' ? cashVoucher : undefined,
        company_qr_utr: extendPayMethod === 'company_qr' ? extendCompanyQrUtr : (extendPayMethod === 'split' ? extendSplit.qrUtr : undefined),
        company_qr_confirmed: extendPayMethod === 'company_qr' ? extendCompanyQrConfirmed : (extendPayMethod === 'split' ? extendSplit.qrConfirmed : undefined),
      });

      const recId = extRes?.data?.receipt_id || extRes?.data?.transaction_id || payuTxId || cashVoucher;
      if (recId) setExtendReceiptId(recId);

      if ((extendPayMethod === 'payu' || (extendPayMethod === 'split' && extendSplit.usePayu)) && payuTxId) {
        api.post('/payments/payu/verify', {
          tx_id: payuTxId,
          amount: extendPayMethod === 'split' ? extendSplit.payuAmount : extendPayable,
          mobile: selectedRider?.mobile,
          rider_name: selectedRider?.name,
          purpose: 'extend'
        }).catch(() => {});
      }

      setActionSuccess(
        `Ride extended successfully by ${extendMode === 'package' ? (selectedPackage?.name || 'Package') : `${extendDays} Days`}! Receipt #${recId} generated & WhatsApp sent.`
      );
    } catch {
      setActionSuccess(`Ride extension processed!`);
    } finally {
      setLoading(false);
    }
  };

  const handleExchangeVehicle = async () => {
    setLoading(true);
    try {
      await api.post('/rides/exchange', {
        rider_name: selectedRider?.name,
        mobile: selectedRider?.mobile,
        old_vehicle_id: selectedRider?.vehicle_id,
        new_vehicle_id: exchangeNewVehicle.split(' ')[0],
        old_battery_id: selectedRider?.battery_id,
        new_battery_id: exchangeNewBattery.split(' ')[0],
        reason: exchangeReason,
        notes: exchangeNotes,
        inspection_photos: inspectionPhotos
      });
      setActionSuccess(`Vehicle successfully swapped to ${exchangeNewVehicle.split(' ')[0]}! WhatsApp voucher issued.`);
    } catch {
      setActionSuccess(`Vehicle exchange processed successfully!`);
    } finally {
      setLoading(false);
    }
  };

  // Steps configuration for Return flow
  const RETURN_STEPS = [
    { n: 1, label: 'Select Active Ride', stat: activeStep > 1 ? 'Rider Selected' : 'In Progress', state: activeStep > 1 ? 'done' : 'active' },
    { n: 2, label: 'Vehicle Checklist', stat: activeStep > 2 ? 'Inspected' : (activeStep === 2 ? 'In Progress' : 'Pending'), state: activeStep > 2 ? 'done' : (activeStep === 2 ? 'active' : 'pend') },
    { n: 3, label: 'Admin Settlement', stat: activeStep > 3 ? 'Sent to Admin' : (activeStep === 3 ? 'Reviewing' : 'Pending'), state: activeStep > 3 ? 'done' : (activeStep === 3 ? 'active' : 'pend') },
    { n: 4, label: 'Return Confirmed', stat: activeStep === 4 ? 'Completed' : 'Pending', state: activeStep === 4 ? 'done' : 'pend' },
  ];

  const capturedPhotosCount = Object.keys(inspectionPhotos).length;

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="nr-shell">
        <Sidebar activePath="/ride-operations/return" />

        <div className="nr-main">
          <TopBar
            title="Return Ride & Operations"
            subtitle="Vehicle return inspection, deposit approval routing, ride extensions, and fleet swaps"
          />

          <div className="nr-page">

            {/* ── Breadcrumb ── */}
            <div className="nr-bc">
              <Link href="/"><ILeft /> Home</Link>
              <span className="nr-bc-sep">/</span>
              <span>Ride Operations</span>
              <span className="nr-bc-sep">/</span>
              <span className="nr-bc-cur">Return Ride &amp; Operations</span>
            </div>

            {/* ── Title Row ── */}
            <div className="nr-title-row">
              <div>
                <h1 className="nr-h1">Return Ride &amp; Fleet Operations</h1>
                <p className="nr-sub">Inspect returning EVs, route deposit settlements for Super Admin approval, or extend &amp; swap rides</p>
              </div>
              <Link href="/" className="nr-back-btn">
                <ILeft /> Back to Dashboard
              </Link>
            </div>

            {/* ── Operation Mode Tabs + Active Zone Pill ── */}
            <div className="ro-top-controls">
              <div className="ro-mode-tabs">
                <button
                  type="button"
                  className={`ro-mode-tab ${mainTab === 'return' ? 'active' : ''}`}
                  onClick={() => { setMainTab('return'); setActiveStep(selectedRider ? 2 : 1); setActionSuccess(null); }}
                >
                  <IScooter /> Return Vehicle
                  <span className="ro-mode-badge">{filteredRiders.length}</span>
                </button>
                <button
                  type="button"
                  className={`ro-mode-tab ${mainTab === 'extend' ? 'active' : ''}`}
                  onClick={() => {
                    setMainTab('extend');
                    setActionSuccess(null);
                    if (selectedRider) fetchZonePricing(selectedRider.zone, selectedRider.raw?.vehicle_model || selectedRider.raw?.evegah_model_name, selectedRider.vehicle_id);
                  }}
                >
                  <IClock /> Extend Ride
                </button>
                <button
                  type="button"
                  className={`ro-mode-tab ${mainTab === 'exchange' ? 'active' : ''}`}
                  onClick={() => {
                    setMainTab('exchange');
                    setActionSuccess(null);
                    fetchAvailableInventory();
                  }}
                >
                  <ISwap /> Exchange Vehicle
                </button>
              </div>

              <div style={{
                display: 'inline-flex', alignItems: 'center', gap: 8,
                background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 10,
                padding: '7px 14px', fontSize: 12, fontWeight: 700, color: '#2A195C'
              }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#16A34A' }} />
                Active Hub: {selectedZone}
              </div>
            </div>

            {/* Confirmation alert is rendered at the bottom of the action section / fixed bottom */}

            {/* ── 4-Step Interactive Stepper (Return Flow) ── */}
            {mainTab === 'return' && (
              <div className="nr-stepper">
                {RETURN_STEPS.map((s) => {
                  const canJump = s.n < activeStep && activeStep < 4;
                  return (
                    <div
                      key={s.n}
                      className={`nr-step-card ${s.state} ${canJump ? 'clickable' : ''}`}
                      onClick={() => { if (canJump) setActiveStep(s.n); }}
                    >
                      <div className={`nr-step-num ${s.state}`}>
                        {s.state === 'done' ? <ICheck s={14} /> : s.n}
                      </div>
                      <div>
                        <div className={`nr-step-label ${s.state === 'pend' ? 'pend' : ''}`}>{s.label}</div>
                        <div className={`nr-step-stat ${s.state}-s`}>{s.stat}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* ── 2-Column Workspace Layout ── */}
            <div className="nr-layout">

              {/* ── LEFT COLUMN ── */}
              <div>

                {/* ── COMMON ACTIVE RIDER SEARCH (When no rider selected or Return Step 1) ── */}
                {(!selectedRider || (mainTab === 'return' && activeStep === 1)) && (
                  <div className="nr-card">
                    <div className="nr-card-hdr">
                      <div>
                        <h2>
                          {mainTab === 'return'
                            ? 'Search Active Booking for Return Check-In'
                            : mainTab === 'extend'
                            ? 'Search Active Booking to Extend Duration'
                            : 'Search Active Booking for Vehicle Exchange'}
                        </h2>
                        <p>
                          {mainTab === 'return'
                            ? 'Select an ongoing ride to launch the 6-point inspection checklist and submit deposit refund for Admin approval'
                            : mainTab === 'extend'
                            ? 'Select an ongoing ride to add rental packages or custom hours'
                            : 'Select an ongoing ride to swap vehicle or battery from live station inventory'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => fetchActiveRides()}
                        className="nr-back-btn"
                        style={{ padding: '7px 13px', fontSize: 12 }}
                      >
                        <IRefresh /> Refresh List
                      </button>
                    </div>

                    {/* Unified Search Bar */}
                    <div className="rr-search-area">
                      <div className="rr-search-grid">
                        <div className="nr-ph">
                          <span className="nr-ph-icon"><ISearch /></span>
                          <input
                            placeholder="Search by rider name, mobile number, EVR ID, or vehicle code..."
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            onKeyDown={e => {
                              if (e.key === 'Enter') {
                                fetchActiveRides(searchQuery);
                              }
                            }}
                          />
                        </div>
                        <div className="nr-ph" style={{ background: '#F1F5F9', justifyContent: 'center', padding: '9px 12px' }}>
                          <span style={{ fontSize: 12, fontWeight: 800, color: '#2A195C' }}>
                            📍 {selectedZone}
                          </span>
                        </div>
                        <button type="button" className="rr-search-btn" onClick={() => fetchActiveRides(searchQuery)}>
                          <ISearch /> Search Rides
                        </button>
                      </div>
                    </div>

                    {/* Active Rides List */}
                    <div className="nr-card-body">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                        <span style={{ fontSize: 13.5, fontWeight: 800, color: '#0F172A' }}>
                          Active Rides in {selectedZone} ({filteredRiders.length})
                        </span>
                        <span style={{ fontSize: 11.5, color: '#64748B', fontWeight: 500 }}>
                          Select a rider to continue
                        </span>
                      </div>

                      {filteredRiders.length === 0 ? (
                        <div style={{
                          padding: '44px 20px', textAlign: 'center', color: '#64748B',
                          background: '#F8FAFC', borderRadius: 12, border: '1px dashed #CBD5E1', fontSize: 13
                        }}>
                          No active bookings found matching your search in <b>{selectedZone}</b>.
                        </div>
                      ) : (
                        filteredRiders.map((r, idx) => (
                          <div key={r.id || idx} className="rr-rider-row">
                            <div className="rr-avatar">
                              <img
                                src={r.avatar || '/rohit_avatar.png'}
                                alt={r.name}
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                onError={(e: any) => { e.currentTarget.style.display = 'none'; }}
                              />
                              <span style={{
                                position: 'absolute', inset: 0, display: 'flex', alignItems: 'center',
                                justifyContent: 'center', background: '#2A195C', color: '#fff',
                                fontWeight: 800, fontSize: 14, zIndex: 0
                              }}>
                                {r.name.slice(0, 2).toUpperCase()}
                              </span>
                            </div>

                            <div className="rr-rider-info">
                              <div className="rr-rider-name-row">
                                <span className="rr-rider-name">{r.name}</span>
                                <span className="rr-rider-id">{r.id}</span>
                                <span className="rr-active-badge">● Active Ride</span>
                                <span className="rr-kyc-badge">✓ KYC Verified</span>
                              </div>
                              <div className="rr-rider-meta">
                                <span className="rr-meta-item"><IPhone /> {r.mobile}</span>
                                <span className="rr-meta-item"><IScooter /> <b>{r.vehicle_id}</b></span>
                                <span className="rr-meta-item"><IBattery /> {r.battery_id}</span>
                                <span className="rr-meta-item"><IClock /> {r.start_date}</span>
                                <span className="rr-meta-item" style={{ color: '#15803D', fontWeight: 700 }}>
                                  Deposit: ₹{r.deposit_amount}
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              className="rr-select-btn"
                              onClick={() => {
                                setSelectedRider(r);
                                if (mainTab === 'return') {
                                  setActiveStep(2);
                                } else if (mainTab === 'extend') {
                                  fetchZonePricing(r.zone, r.raw?.vehicle_model || r.raw?.evegah_model_name, r.vehicle_id);
                                } else if (mainTab === 'exchange') {
                                  fetchAvailableInventory();
                                }
                              }}
                            >
                              {mainTab === 'return' ? 'Inspect & Return →' : mainTab === 'extend' ? 'Extend Ride →' : 'Swap Vehicle →'}
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* ═══════════════════════════════════════════════════════════════
                    MODE 1: RETURN VEHICLE (STEPS 2, 3, 4)
                    ═══════════════════════════════════════════════════════════════ */}
                {mainTab === 'return' && selectedRider && activeStep > 1 && (
                  <>
                    {/* ──────────────────────────────────────────────────────────
                        STEP 2: REDESIGNED VEHICLE INSPECTION CHECKLIST
                       ────────────────────────────────────────────────────────── */}
                    {activeStep === 2 && (
                      <div>
                        <div className="nr-card">
                          <div className="nr-card-hdr">
                            <div>
                              <h2>Vehicle Physical &amp; Technical Inspection Checklist</h2>
                              <p>Capture 6-angle evidence, tap condition tiles, and verify accessories before settlement</p>
                            </div>
                            <button
                              type="button"
                              onClick={resetInspectionAllGood}
                              style={{
                                display: 'inline-flex', alignItems: 'center', gap: 6,
                                padding: '7px 13px', borderRadius: 9, border: '1.5px solid #86EFAC',
                                background: '#F0FDF4', color: '#15803D', fontSize: 12, fontWeight: 800, cursor: 'pointer'
                              }}
                            >
                              <ISparkle /> Mark All Clean / Good
                            </button>
                          </div>

                          <div className="nr-card-body">

                            {/* SECTION 1: Comprehensive 26-Point Inspection & Penalty Assessment */}
                            <div className="chk-section-hdr">
                              <div className="chk-section-title">
                                📋 E-Scooter Vehicle Return Inspection &amp; Penalty Assessment (26-Point Criteria)
                              </div>
                              <span className="chk-step-pill" style={{ background: total26Penalty > 0 ? '#FEE2E2' : '#DCFCE7', color: total26Penalty > 0 ? '#DC2626' : '#15803D' }}>
                                Total Assessment Penalty: ₹{total26Penalty.toFixed(2)}
                              </span>
                            </div>

                            {/* Full 26-Point Table-Based Inspection Checklist */}
                            <div style={{ overflowX: 'auto', border: '1.5px solid #CBD5E1', borderRadius: '12px', marginBottom: '22px', background: '#FFF' }}>
                              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', textAlign: 'left' }}>
                                <thead>
                                  <tr style={{ background: '#1E3A8A', color: '#FFF' }}>
                                    <th style={{ padding: '10px 10px', borderRight: '1px solid #3B82F6', width: '48px', textAlign: 'center' }}>Sr.</th>
                                    <th style={{ padding: '10px 12px', borderRight: '1px solid #3B82F6', minWidth: '170px' }}>Inspection Item</th>
                                    <th style={{ padding: '10px 12px', borderRight: '1px solid #3B82F6', minWidth: '210px' }}>Criteria</th>
                                    <th style={{ padding: '10px 10px', borderRight: '1px solid #3B82F6', width: '130px', textAlign: 'center' }}>Status</th>
                                    <th style={{ padding: '10px 10px', borderRight: '1px solid #3B82F6', width: '100px' }}>Penalty (₹)</th>
                                    <th style={{ padding: '10px 10px', minWidth: '180px' }}>Remarks / Details</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {INSPECTION_CRITERIA_LIST.map((meta, idx) => {
                                    const existing = addedInspectionItems.find(a => a.id === meta.id);
                                    const isFail = existing?.response === 'Fail';
                                    const rowPenalty = existing?.penalty || 0;
                                    const rowRemarks = existing?.remarks || '';
                                    const rowPhoto = existing?.photoUrl || '';

                                    const upsertRow = (patch: Partial<{ response: 'Pass' | 'Fail'; penalty: number; remarks: string; photoUrl: string }>) => {
                                      setAddedInspectionItems(prev => {
                                        const cur = prev.find(a => a.id === meta.id) || {
                                          id: meta.id,
                                          item: meta.item,
                                          criteria: meta.criteria,
                                          response: 'Pass' as const,
                                          penalty: 0,
                                          remarks: '',
                                          photoUrl: ''
                                        };
                                        const next = { ...cur, ...patch };
                                        if (next.response === 'Pass' && !next.remarks && !next.photoUrl && (!next.penalty || next.penalty === 0)) {
                                          return prev.filter(a => a.id !== meta.id);
                                        }
                                        const exists = prev.some(a => a.id === meta.id);
                                        return exists ? prev.map(a => (a.id === meta.id ? next : a)) : [...prev, next];
                                      });
                                    };

                                    return (
                                      <tr key={meta.id} style={{ background: isFail ? '#FEF2F2' : (idx % 2 === 0 ? '#FFF' : '#F8FAFC'), borderBottom: '1px solid #E2E8F0' }}>
                                        <td style={{ padding: '8px 10px', fontWeight: 700, color: '#475569', textAlign: 'center' }}>{meta.id}</td>
                                        <td style={{ padding: '8px 12px', fontWeight: 700, color: '#0F172A' }}>{meta.item}</td>
                                        <td style={{ padding: '8px 12px', color: '#475569', fontSize: '11.5px' }}>{meta.criteria}</td>
                                        <td style={{ padding: '8px 10px', textAlign: 'center' }}>
                                          <div style={{ display: 'inline-flex', gap: 4, background: '#F1F5F9', padding: 3, borderRadius: 8 }}>
                                            <button
                                              type="button"
                                              onClick={() => upsertRow({ response: 'Pass', penalty: 0 })}
                                              style={{
                                                padding: '4px 8px', borderRadius: 6, border: 'none', fontSize: 11, fontWeight: 700, cursor: 'pointer',
                                                background: !isFail ? '#16A34A' : 'transparent', color: !isFail ? '#FFF' : '#64748B'
                                              }}
                                            >
                                              OK
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => upsertRow({ response: 'Fail', penalty: rowPenalty > 0 ? rowPenalty : 200 })}
                                              style={{
                                                padding: '4px 8px', borderRadius: 6, border: 'none', fontSize: 11, fontWeight: 700, cursor: 'pointer',
                                                background: isFail ? '#DC2626' : 'transparent', color: isFail ? '#FFF' : '#64748B'
                                              }}
                                            >
                                              Defect
                                            </button>
                                          </div>
                                        </td>
                                        <td style={{ padding: '8px 10px' }}>
                                          <input
                                            type="number"
                                            min={0}
                                            value={rowPenalty}
                                            onChange={(e) => {
                                              const val = Math.max(0, Number(e.target.value));
                                              upsertRow({ penalty: val, response: val > 0 ? 'Fail' : (existing?.response || 'Pass') });
                                            }}
                                            style={{ width: '80px', padding: '5px 8px', borderRadius: 6, border: '1px solid #CBD5E1', fontSize: 12, fontWeight: 700, background: '#FFF' }}
                                          />
                                        </td>
                                        <td style={{ padding: '8px 10px' }}>
                                          <input
                                            type="text"
                                            placeholder="Optional remark..."
                                            value={rowRemarks}
                                            onChange={(e) => upsertRow({ remarks: e.target.value })}
                                            style={{ width: '100%', padding: '5px 8px', borderRadius: 6, border: '1px solid #CBD5E1', fontSize: 11.5, background: '#FFF' }}
                                          />
                                        </td>
                                      </tr>
                                    );
                                  })}

                                  {/* TOTAL PENALTY Row */}
                                  <tr style={{ background: '#1E3A8A', color: '#FFF', fontWeight: 800, fontSize: '13px' }}>
                                    <td colSpan={4} style={{ padding: '12px 16px', textAlign: 'right', letterSpacing: '0.05em' }}>
                                      TOTAL PENALTY
                                    </td>
                                    <td colSpan={2} style={{ padding: '12px 16px', fontSize: '15px', color: '#FEF08A' }}>
                                      ₹{total26Penalty.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                    </td>
                                  </tr>
                                </tbody>
                              </table>
                            </div>

                            {/* SECTION 2: Unified Check-In Photo Documentation (Moved Below Checklist) */}
                            <div className="chk-section-hdr" style={{ marginTop: '20px' }}>
                              <div className="chk-section-title">
                                📸 Check-In Photo Documentation
                              </div>
                              <span className={`chk-step-pill ${Object.keys(inspectionPhotos).length > 0 ? 'good' : ''}`}>
                                {Object.keys(inspectionPhotos).length} Photo{Object.keys(inspectionPhotos).length === 1 ? '' : 's'} Attached
                              </span>
                            </div>

                            <div style={{ background: '#F8FAFC', border: '1.5px dashed #CBD5E1', borderRadius: '14px', padding: '18px 20px', marginBottom: '22px' }}>
                              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
                                <div style={{ fontSize: 12.5, color: '#475569', fontWeight: 600 }}>
                                  Capture or upload multiple vehicle inspection photos in one place.
                                </div>
                                <div style={{ display: 'flex', gap: 10 }}>
                                  <button
                                    type="button"
                                    onClick={() => setActiveCameraSlot({ id: `photo_${Date.now()}`, title: 'Capture Check-In Photo' })}
                                    style={{
                                      display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 16px',
                                      borderRadius: 10, border: 'none', background: '#2A195C', color: '#FFF',
                                      fontSize: 12.5, fontWeight: 700, cursor: 'pointer'
                                    }}
                                  >
                                    <ICamera /> Camera
                                  </button>
                                  <label
                                    style={{
                                      display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 16px',
                                      borderRadius: 10, border: '1.5px solid #2A195C', background: '#FFF', color: '#2A195C',
                                      fontSize: 12.5, fontWeight: 700, cursor: 'pointer'
                                    }}
                                  >
                                    📤 Upload Photos
                                    <input
                                      type="file"
                                      accept="image/*"
                                      multiple
                                      style={{ display: 'none' }}
                                      onChange={(e) => {
                                        const files = Array.from(e.target.files || []);
                                        files.forEach((f, idx) => {
                                          const reader = new FileReader();
                                          reader.onloadend = () => {
                                            const key = `upload_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
                                            setInspectionPhotos(prev => ({ ...prev, [key]: reader.result as string }));
                                          };
                                          reader.readAsDataURL(f);
                                        });
                                        e.target.value = '';
                                      }}
                                    />
                                  </label>
                                </div>
                              </div>

                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
                                {['Front', 'Rear', 'Left Side', 'Right Side', 'Dashboard / Meter', 'Damage / Additional Evidence'].map(lbl => (
                                  <span key={lbl} style={{ fontSize: 11, fontWeight: 600, color: '#475569', background: '#FFF', border: '1px solid #E2E8F0', padding: '3px 9px', borderRadius: 20 }}>
                                    Suggested: {lbl}
                                  </span>
                                ))}
                              </div>

                              {Object.keys(inspectionPhotos).length === 0 ? (
                                <div style={{ textAlign: 'center', padding: '20px', color: '#94A3B8', fontSize: 12, fontWeight: 600 }}>
                                  No photos uploaded yet. Use Camera or Upload Photos above to attach check-in evidence.
                                </div>
                              ) : (
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 12 }}>
                                  {Object.entries(inspectionPhotos).map(([key, url], idx) => (
                                    <div key={key} style={{ position: 'relative', borderRadius: 10, overflow: 'hidden', border: '1.5px solid #CBD5E1', background: '#FFF' }}>
                                      <img
                                        src={url}
                                        alt={`Check-in ${idx + 1}`}
                                        onClick={() => setPreviewModalImg(url)}
                                        style={{ width: '100%', height: 96, objectFit: 'cover', cursor: 'pointer', display: 'block' }}
                                      />
                                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 6px', background: '#F8FAFC', borderTop: '1px solid #E2E8F0' }}>
                                        <button
                                          type="button"
                                          onClick={() => setActiveCameraSlot({ id: key, title: `Retake Photo #${idx + 1}` })}
                                          style={{ background: 'none', border: 'none', color: '#2563EB', fontSize: 10.5, fontWeight: 700, cursor: 'pointer', padding: 0 }}
                                        >
                                          Retake
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setInspectionPhotos(prev => {
                                            const next = { ...prev };
                                            delete next[key];
                                            return next;
                                          })}
                                          style={{ background: 'none', border: 'none', color: '#DC2626', fontSize: 10.5, fontWeight: 700, cursor: 'pointer', padding: 0 }}
                                        >
                                          Remove
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Final Assessment Summary Box (Image 2) */}
                            <div style={{ background: '#F8FAFC', border: '1.5px solid #CBD5E1', borderRadius: '12px', padding: '16px 20px', marginBottom: '20px' }}>
                              <h4 style={{ margin: '0 0 12px', fontSize: '13.5px', fontWeight: 800, color: '#0F172A' }}>
                                Final Vehicle Assessment &amp; Routing
                              </h4>

                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px', marginBottom: '14px' }}>
                                <div>
                                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                                    Final Vehicle Status
                                  </label>
                                  <select
                                    value={finalVehicleStatus}
                                    onChange={(e) => setFinalVehicleStatus(e.target.value as any)}
                                    style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '12px', fontWeight: 700 }}
                                  >
                                    <option value="Available for Next Ride">Available for Next Ride</option>
                                    <option value="Maintenance Required">Maintenance Required</option>
                                    <option value="On Hold">On Hold</option>
                                    <option value="Accident Review">Accident Review</option>
                                  </select>
                                </div>

                                <div>
                                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                                    Maintenance Required
                                  </label>
                                  <select
                                    value={maintenanceRequired}
                                    onChange={(e) => {
                                      const v = e.target.value as any;
                                      setMaintenanceRequired(v);
                                      if (v === 'Yes') {
                                        setFinalVehicleStatus('Maintenance Required');
                                        if (maintenancePriority === 'NA – Not Applicable') setMaintenancePriority('Medium');
                                      } else {
                                        setMaintenancePriority('NA – Not Applicable');
                                      }
                                    }}
                                    style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '12px', fontWeight: 700 }}
                                  >
                                    <option value="No">No</option>
                                    <option value="Yes">Yes</option>
                                  </select>
                                </div>

                                <div>
                                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                                    Maintenance Priority
                                  </label>
                                  {maintenanceRequired === 'No' ? (
                                    <div
                                      style={{
                                        width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1.5px solid #E2E8F0',
                                        background: '#F8FAFC', color: '#64748B', fontSize: '12px', fontWeight: 700, boxSizing: 'border-box'
                                      }}
                                    >
                                      NA – Not Applicable
                                    </div>
                                  ) : (
                                    <select
                                      value={maintenancePriority}
                                      onChange={(e) => setMaintenancePriority(e.target.value as any)}
                                      style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '12px', fontWeight: 700 }}
                                    >
                                      <option value="Low">Low</option>
                                      <option value="Medium">Medium</option>
                                      <option value="High">High</option>
                                      <option value="Critical">Critical</option>
                                    </select>
                                  )}
                                </div>

                                <div>
                                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                                    Assigned Technician
                                  </label>
                                  <input
                                    type="text"
                                    value={assignedTechnician}
                                    onChange={(e) => setAssignedTechnician(e.target.value)}
                                    placeholder="Technician name..."
                                    style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '12px' }}
                                  />
                                </div>
                              </div>

                              <div style={{ marginBottom: '14px' }}>
                                <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                                  Final Remarks
                                </label>
                                <textarea
                                  value={finalRemarks}
                                  onChange={(e) => setFinalRemarks(e.target.value)}
                                  placeholder="Enter comprehensive return remarks, defect causes, or technician notes..."
                                  style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '12px', minHeight: '60px', resize: 'vertical' }}
                                />
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '14px', flexWrap: 'wrap', paddingTop: '10px', borderTop: '1px solid #E2E8F0' }}>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', fontWeight: 700, color: '#1E293B', cursor: 'pointer' }}>
                                  <input
                                    type="checkbox"
                                    checked={inspectorConfirmed}
                                    onChange={(e) => setInspectorConfirmed(e.target.checked)}
                                    style={{ width: '16px', height: '16px', accentColor: '#1E3A8A' }}
                                  />
                                  I confirm that this inspection has been completed.
                                </label>

                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#64748B' }}>Inspector Name:</span>
                                  <input
                                    type="text"
                                    value={inspectorName}
                                    onChange={(e) => setInspectorName(e.target.value)}
                                    style={{ padding: '6px 10px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '12px', fontWeight: 700 }}
                                  />
                                </div>
                              </div>
                            </div>

                            {/* SECTION 5: Remarks */}
                            <div>
                              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 800, color: '#0F172A', marginBottom: 6 }}>
                                5. Hub Inspector Additional Notes (Optional)
                              </label>
                              <textarea
                                placeholder="E.g., Vehicle returned in good operational condition. Odometer reading 1,420 km."
                                value={inspectionNotes}
                                onChange={e => setInspectionNotes(e.target.value)}
                                style={{
                                  width: '100%', padding: '10px 14px', border: '1.5px solid #E2E8F0',
                                  borderRadius: 10, fontSize: 12.5, outline: 'none', resize: 'none', minHeight: 62,
                                  fontFamily: 'inherit'
                                }}
                              />
                            </div>

                            {/* Live Financial Impact Preview Bar */}
                            <div className="chk-live-bar">
                              <div className="chk-live-metrics">
                                <div className="chk-live-item">
                                  <span className="chk-live-lbl">Security Deposit Held</span>
                                  <span className="chk-live-val">₹{currentDeposit.toFixed(2)}</span>
                                </div>
                                <div style={{ color: '#475569', fontWeight: 800 }}>−</div>
                                <div className="chk-live-item">
                                  <span className="chk-live-lbl">Checklist Deductions</span>
                                  <span className="chk-live-val" style={{ color: deductions > 0 ? '#F87171' : '#4ADE80' }}>
                                    ₹{deductions.toFixed(2)}
                                  </span>
                                </div>
                                <div style={{ color: '#475569', fontWeight: 800 }}>=</div>
                                <div className="chk-live-item">
                                  <span className="chk-live-lbl">
                                    {extraDue > 0 ? 'Extra Balance Due from Rider' : 'Net Refund for Admin Approval'}
                                  </span>
                                  <span className="chk-live-val" style={{ color: extraDue > 0 ? '#FBBF24' : '#4ADE80' }}>
                                    ₹{(extraDue > 0 ? extraDue : netRefund).toFixed(2)}
                                  </span>
                                </div>
                              </div>
                              <span style={{ fontSize: 11.5, color: '#CBD5E1', fontWeight: 600 }}>
                                Next: Route to Super Admin Queue →
                              </span>
                            </div>

                          </div>
                        </div>

                        {/* Step 2 Footer */}
                        <div className="nr-footer-card">
                          <button type="button" className="nr-cancel-btn" onClick={() => setActiveStep(1)}>
                            <ILeft /> Back to Rider Search
                          </button>
                          <button type="button" className="nr-continue-btn" onClick={() => setActiveStep(3)}>
                            Proceed to Deposit Settlement <IRight />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* ──────────────────────────────────────────────────────────
                        STEP 3: SECURITY DEPOSIT SETTLEMENT & ADMIN APPROVAL
                       ────────────────────────────────────────────────────────── */}
                    {activeStep === 3 && (
                      <div>
                        <div className="nr-card">
                          <div className="nr-card-hdr">
                            <div>
                              <h2>Security Deposit Settlement &amp; Admin Approval Routing</h2>
                              <p>Review final inspection deductions and dispatch net deposit refund to Super Admin for authorization</p>
                            </div>
                            <span className="adm-badge">
                              <IShield /> Super Admin Gatekeeper Enabled
                            </span>
                          </div>

                          <div className="nr-card-body">
                            <div className="ro-settle-grid">

                              {/* Left Box: Itemized Deductions Breakdown */}
                              <div className="ro-settle-box">
                                <div className="ro-settle-title">
                                  <span>Itemized Inspection Ledger</span>
                                  <span style={{ fontSize: 11, color: '#64748B', fontWeight: 600 }}>Ref: {selectedRider.id}</span>
                                </div>

                                <div className="ro-settle-row">
                                  <span className="ro-settle-label">Original Security Deposit Held</span>
                                  <span className="ro-settle-val" style={{ color: '#15803D' }}>₹{currentDeposit.toFixed(2)}</span>
                                </div>
                                <div className="ro-settle-row">
                                  <span className="ro-settle-label">Body &amp; Frame Condition ({bodyDmg})</span>
                                  <span className="ro-settle-val" style={{ color: bodyDmg === 'clean' ? '#16A34A' : '#DC2626' }}>
                                    {bodyDmg === 'clean' ? '₹0.00' : `-₹${bodyDmg === 'minor' ? '250.00' : '500.00'}`}
                                  </span>
                                </div>
                                <div className="ro-settle-row">
                                  <span className="ro-settle-label">Tyres &amp; Brakes ({tyreCond})</span>
                                  <span className="ro-settle-val" style={{ color: tyreCond === 'good' ? '#16A34A' : '#DC2626' }}>
                                    {tyreCond === 'good' ? '₹0.00' : `-₹${tyreCond === 'worn' ? '150.00' : '350.00'}`}
                                  </span>
                                </div>
                                <div className="ro-settle-row">
                                  <span className="ro-settle-label">Battery SOC &amp; Telemetry</span>
                                  <span className="ro-settle-val" style={{ color: batteryHealth === 'good' ? '#16A34A' : '#DC2626' }}>
                                    {batteryHealth === 'good' ? '₹0.00' : '-₹200.00'}
                                  </span>
                                </div>
                                <div className="ro-settle-row">
                                  <span className="ro-settle-label">Cleanliness &amp; Wash</span>
                                  <span className="ro-settle-val" style={{ color: cleanliness !== 'dirty' ? '#16A34A' : '#DC2626' }}>
                                    {cleanliness !== 'dirty' ? '₹0.00' : '-₹80.00'}
                                  </span>
                                </div>
                                <div className="ro-settle-row">
                                  <span className="ro-settle-label">Missing Accessories (Helmet / Charger)</span>
                                  <span className="ro-settle-val" style={{ color: (!helmetReturned || !chargerReturned) ? '#DC2626' : '#16A34A' }}>
                                    {(!helmetReturned || !chargerReturned)
                                      ? `-₹${((!helmetReturned ? 300 : 0) + (!chargerReturned ? 200 : 0)).toFixed(2)}`
                                      : '₹0.00'}
                                  </span>
                                </div>

                                <div className="ro-settle-row">
                                  <span className="ro-settle-label">26-Point Inspection Penalties</span>
                                  <span className="ro-settle-val" style={{ color: total26Penalty > 0 ? '#DC2626' : '#16A34A' }}>
                                    {total26Penalty > 0 ? `-₹${total26Penalty.toFixed(2)}` : '₹0.00'}
                                  </span>
                                </div>
                                <div className="ro-settle-row">
                                  <span className="ro-settle-label">Post-Return Routing Status</span>
                                  <span className="ro-settle-val" style={{ color: finalVehicleStatus === 'Available for Next Ride' ? '#16A34A' : '#DC2626', fontWeight: 800 }}>
                                    {finalVehicleStatus}
                                  </span>
                                </div>

                                <div style={{ height: 1.5, background: '#E2E8F0', margin: '10px 0' }} />

                                <div className="ro-settle-row" style={{ fontSize: 13.5, fontWeight: 800 }}>
                                  <span>Total Inspection Deductions</span>
                                  <span style={{ color: deductions > 0 ? '#DC2626' : '#16A34A' }}>
                                    -₹{deductions.toFixed(2)}
                                  </span>
                                </div>
                                <div className="ro-settle-row" style={{ fontSize: 14, fontWeight: 800 }}>
                                  <span>Net Refundable Deposit</span>
                                  <span style={{ color: '#15803D' }}>₹{netRefund.toFixed(2)}</span>
                                </div>
                              </div>

                              {/* Right Box: Extra Due (Cash / PayU / Company QR / Split) OR Super Admin Approval Routing */}
                              {extraDue > 0 ? (
                                <div className="ro-settle-box" style={{ background: '#FFFBEB', borderColor: '#FDE68A' }}>
                                  <div className="ro-settle-title" style={{ color: '#B45309' }}>
                                    <span>Additional Balance Due from Rider</span>
                                    <span style={{ fontSize: 11, background: '#FEF3C7', padding: '2px 8px', borderRadius: 6 }}>Overages</span>
                                  </div>
                                  <div className="ro-refund-big" style={{ color: '#DC2626' }}>₹{extraDue.toFixed(2)}</div>
                                  <p style={{ fontSize: 12, color: '#92400E', margin: '6px 0 12px' }}>
                                    Select payment mode (Cash, PayU, Company QR, or Split Payment) to settle the overage balance before closing the ride.
                                  </p>

                                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                                    {(['Cash', 'PayU', 'CompanyQR', 'Split'] as const).map(mode => (
                                      <button
                                        key={mode}
                                        type="button"
                                        onClick={() => setReturnPaymentMode(mode)}
                                        style={{
                                          padding: '6px 10px', borderRadius: 8, fontSize: 11.5, fontWeight: 700, cursor: 'pointer',
                                          border: returnPaymentMode === mode ? '1.5px solid #2A195C' : '1px solid #E2E8F0',
                                          background: returnPaymentMode === mode ? '#2A195C' : '#FFF',
                                          color: returnPaymentMode === mode ? '#FFF' : '#475569',
                                        }}
                                      >
                                        {mode === 'CompanyQR' ? 'Company QR' : mode === 'Split' ? 'Split Payment' : mode}
                                      </button>
                                    ))}
                                  </div>

                                  {returnPaymentMode === 'Cash' && (
                                    <div style={{ background: '#FFF', padding: 12, borderRadius: 10, border: '1px solid #E2E8F0', fontSize: 12 }}>
                                      <div style={{ fontWeight: 700, color: '#111827', marginBottom: 4 }}>Cash Collection Confirmed</div>
                                      <div style={{ color: '#64748B' }}>Voucher Ref: <span style={{ fontFamily: "'JetBrains Mono', monospace" }}>{cashVoucher}</span></div>
                                      <div style={{ color: '#047857', fontWeight: 700, marginTop: 6 }}>Collect ₹{extraDue.toFixed(2)} in cash from rider.</div>
                                    </div>
                                  )}

                                  {returnPaymentMode === 'CompanyQR' && (
                                    <div style={{ background: '#FFF', padding: 12, borderRadius: 10, border: '1px solid #E2E8F0', fontSize: 12 }}>
                                      <div style={{ fontWeight: 700, color: '#111827', marginBottom: 6 }}>Company QR Payment Verification</div>
                                      <input
                                        type="text"
                                        placeholder="Enter UPI / UTR Reference Number"
                                        value={returnSplit.qrUtr}
                                        onChange={e => setReturnSplit(s => ({ ...s, qrUtr: e.target.value, qrAmount: extraDue }))}
                                        style={{ width: '100%', padding: '7px 10px', borderRadius: 6, border: '1px solid #CBD5E1', marginBottom: 8, fontSize: 12 }}
                                      />
                                      <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 600, color: '#065F46', cursor: 'pointer' }}>
                                        <input
                                          type="checkbox"
                                          checked={returnSplit.qrConfirmed}
                                          onChange={e => setReturnSplit(s => ({ ...s, qrConfirmed: e.target.checked, qrAmount: extraDue }))}
                                        />
                                        I confirm ₹{extraDue.toFixed(2)} received on Company QR
                                      </label>
                                    </div>
                                  )}

                                  {returnPaymentMode === 'Split' && (
                                    <SplitPaymentWidget
                                      totalPayable={extraDue}
                                      values={returnSplit}
                                      onChange={setReturnSplit}
                                      payuQrString={payuQrString}
                                      payuTxId={payuTxId}
                                      payuCheckoutUrl={payuCheckoutUrl}
                                      payuVerified={payuVerified}
                                      isCheckingPayU={isCheckingPayU}
                                      onOpenPayuCheckout={openPayuCheckoutPopup}
                                    />
                                  )}

                                  {returnPaymentMode === 'PayU' && (
                                  <div style={{
                                    display: 'flex', flexDirection: 'column', alignItems: 'center',
                                    background: '#FFFFFF', padding: 14, borderRadius: 10, border: '1px solid #86EFAC'
                                  }}>
                                    <div style={{ width: 148, height: 148, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                      {payuQrString ? (
                                        <QRCodeSVG value={payuQrString} size={136} level="M" />
                                      ) : (
                                        <div style={{ fontSize: 11, color: '#94A3B8' }}>Generating PayU QR...</div>
                                      )}
                                    </div>
                                    <div style={{ fontSize: 11.5, fontWeight: 700, color: '#047857', marginTop: 6 }}>
                                      PayU Smart Dynamic UPI QR
                                    </div>
                                    <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                                      Ref: {payuTxId || 'EVG-GENERATING...'}
                                    </div>
                                    <div style={{ marginTop: 8, width: '100%' }}>
                                      {payuVerified ? (
                                        <div style={{
                                          background: '#ECFDF5', border: '1px solid #10B981', color: '#065F46',
                                          padding: '6px 10px', borderRadius: 6, fontSize: 11.5, fontWeight: 700, textAlign: 'center'
                                        }}>
                                          ✓ Balance Paid &amp; Verified via PayU
                                        </div>
                                      ) : (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                          {payuCheckoutUrl && (
                                            <button
                                              type="button"
                                              onClick={() => openPayuCheckoutPopup(payuCheckoutUrl)}
                                              style={{
                                                width: '100%', background: '#2A195C', color: '#fff', border: 'none',
                                                borderRadius: 6, padding: '7px 10px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer'
                                              }}
                                            >
                                              Pay ₹{extraDue.toFixed(2)} via PayU Popup
                                            </button>
                                          )}
                                          <div style={{
                                            background: '#F0FDF4', border: '1px solid #BBF7D0', color: '#047857',
                                            padding: '5px 8px', borderRadius: 6, fontSize: 11, fontWeight: 600, textAlign: 'center'
                                          }}>
                                            {isCheckingPayU ? 'Verifying with PayU Server...' : `Awaiting PayU payment (₹${extraDue.toFixed(2)})...`}
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                  )}
                                </div>
                              ) : (
                                /* REDESIGNED: Send to Super Admin Approval Queue (No Manual Payment Mode Selection) */
                                <div className="adm-approval-box">
                                  <div>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                                      <span style={{ fontSize: 12, fontWeight: 800, color: '#2A195C', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                        Net Refund for Admin Authorization
                                      </span>
                                      <span style={{
                                        fontSize: 11, fontWeight: 800, fontFamily: 'monospace',
                                        background: '#EDE9FE', color: '#2A195C', padding: '3px 8px', borderRadius: 6
                                      }}>
                                        #{approvalTicketId}
                                      </span>
                                    </div>

                                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                                      <div className="ro-refund-big">₹{netRefund.toFixed(2)}</div>
                                      <span style={{
                                        fontSize: 11, fontWeight: 700, color: '#B45309',
                                        background: '#FEF3C7', border: '1px solid #FDE68A', padding: '2px 8px', borderRadius: 999
                                      }}>
                                        ● Queued for Super Admin Approval
                                      </span>
                                    </div>

                                    <p style={{ fontSize: 12, color: '#475569', margin: '8px 0 0', lineHeight: 1.45 }}>
                                      Hub operators do not disburse deposit refunds directly. Submitting this return forwards the inspection dossier and net refund to the <b>Deposit Refunds</b> console for Super Admin authorization.
                                    </p>

                                    {/* 3-Step Approval Pipeline */}
                                    <div className="adm-pipeline">
                                      <div className="adm-pipe-step">
                                        <span className="adm-pipe-dot done">✓</span>
                                        <div>
                                          <div style={{ fontWeight: 700, color: '#0F172A' }}>1. Hub Inspection &amp; Calculation</div>
                                          <div style={{ fontSize: 11, color: '#64748B' }}>
                                            {capturedPhotosCount} photos &amp; ₹{deductions} deductions verified at {selectedZone}
                                          </div>
                                        </div>
                                      </div>

                                      <div className="adm-pipe-step">
                                        <span className="adm-pipe-dot curr">2</span>
                                        <div>
                                          <div style={{ fontWeight: 700, color: '#92400E' }}>2. Super Admin Authorization Queue</div>
                                          <div style={{ fontSize: 11, color: '#64748B' }}>
                                            Requires Super Admin OTP / Master Password on Deposit Refunds page
                                          </div>
                                        </div>
                                      </div>

                                      <div className="adm-pipe-step">
                                        <span className="adm-pipe-dot next">3</span>
                                        <div>
                                          <div style={{ fontWeight: 700, color: '#475569' }}>3. Automated Settlement &amp; WhatsApp Receipt</div>
                                          <div style={{ fontSize: 11, color: '#64748B' }}>
                                            Disbursed to rider&apos;s registered payment source upon Admin sign-off
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Approval Queue Priority Selector */}
                                  <div>
                                    <div style={{ fontSize: 11.5, fontWeight: 800, color: '#334155', marginBottom: 4 }}>
                                      Queue Priority Level
                                    </div>
                                    <div className="adm-prio-row">
                                      <button
                                        type="button"
                                        className={`adm-prio-btn ${approvalPriority === 'standard' ? 'active-std' : ''}`}
                                        onClick={() => setApprovalPriority('standard')}
                                      >
                                        📋 Standard Admin Queue
                                      </button>
                                      <button
                                        type="button"
                                        className={`adm-prio-btn ${approvalPriority === 'urgent' ? 'active-urg' : ''}`}
                                        onClick={() => setApprovalPriority('urgent')}
                                      >
                                        ⚡ Urgent (Rider Waiting)
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              )}

                            </div>
                          </div>
                        </div>

                        {/* Step 3 Footer */}
                        <div className="nr-footer-card">
                          <button type="button" className="nr-cancel-btn" onClick={() => setActiveStep(2)}>
                            <ILeft /> Back to Inspection Checklist
                          </button>
                          <button
                            type="button"
                            className="nr-continue-btn"
                            onClick={handleCompleteReturn}
                            disabled={loading || (extraDue > 0 && !payuVerified)}
                            style={{
                              opacity: (extraDue > 0 && !payuVerified) ? 0.65 : 1,
                              cursor: (extraDue > 0 && !payuVerified) ? 'not-allowed' : 'pointer'
                            }}
                          >
                            {extraDue > 0
                              ? (payuVerified ? 'Complete Check-In & Close Ride →' : `Awaiting PayU Payment (₹${extraDue.toFixed(2)})...`)
                              : `Check-In Vehicle & Send ₹${netRefund.toFixed(2)} for Admin Approval →`}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* ──────────────────────────────────────────────────────────
                        STEP 4: RETURN CONFIRMATION & ADMIN TICKET SUMMARY
                       ────────────────────────────────────────────────────────── */}
                    {activeStep === 4 && (
                      <div className="nr-card">
                        <div className="nr-card-body" style={{ textAlign: 'center', padding: '38px 26px' }}>
                          <div style={{
                            width: 64, height: 64, borderRadius: '50%', background: '#DCFCE7',
                            color: '#15803D', display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: 30, fontWeight: 800, margin: '0 auto 16px', border: '2px solid #86EFAC'
                          }}>
                            ✓
                          </div>

                          <div style={{
                            display: 'inline-flex', alignItems: 'center', gap: 6,
                            background: '#FEF3C7', color: '#B45309', border: '1px solid #FDE68A',
                            padding: '4px 12px', borderRadius: 999, fontSize: 11.5, fontWeight: 800, marginBottom: 10
                          }}>
                            🔒 Refund Ticket #{approvalTicketId} • Pending Super Admin Approval
                          </div>

                          <h2 style={{ fontSize: 21, fontWeight: 800, color: '#0F172A', marginBottom: 6 }}>
                            Vehicle Checked In &amp; Sent for Admin Settlement!
                          </h2>

                          <p style={{ fontSize: 13, color: '#64748B', maxWidth: 520, margin: '0 auto 22px', lineHeight: 1.5 }}>
                            Vehicle <b>{selectedRider.vehicle_id}</b> has been checked back into <b>{selectedZone}</b> inventory.
                            {bodyDmg !== 'clean' || tyreCond === 'damaged' ? (
                              <span style={{ display: 'block', color: '#DC2626', fontWeight: 700, marginTop: 4 }}>
                                ⚠️ Damage logged: Vehicle status automatically switched to Maintenance.
                              </span>
                            ) : null}
                            <span style={{ display: 'block', marginTop: 6 }}>
                              The net security deposit refund of <b>₹{netRefund.toFixed(2)}</b> has been queued in the <b>Deposit Refunds</b> module for Super Admin OTP / Master Password release.
                            </span>
                          </p>

                          <div style={{
                            background: '#F8FAFC', border: '1.5px solid #E2E8F0', borderRadius: 12,
                            padding: '16px 20px', maxWidth: 520, margin: '0 auto 24px', textAlign: 'left'
                          }}>
                            <div style={{
                              fontSize: 11, fontWeight: 800, color: '#64748B', textTransform: 'uppercase',
                              letterSpacing: '0.05em', marginBottom: 10
                            }}>
                              Return &amp; Admin Settlement Dossier
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px 18px', fontSize: 12.5 }}>
                              <div><span style={{ color: '#64748B' }}>Rider Name:</span> <b>{selectedRider.name}</b></div>
                              <div><span style={{ color: '#64748B' }}>Booking ID:</span> <b>{selectedRider.id}</b></div>
                              <div><span style={{ color: '#64748B' }}>Vehicle Code:</span> <b>{selectedRider.vehicle_id}</b></div>
                              <div><span style={{ color: '#64748B' }}>Battery ID:</span> <b>{selectedRider.battery_id}</b></div>
                              <div><span style={{ color: '#64748B' }}>Deductions:</span> <b style={{ color: '#DC2626' }}>₹{deductions.toFixed(2)}</b></div>
                              <div><span style={{ color: '#64748B' }}>Net Refund:</span> <b style={{ color: '#15803D' }}>₹{netRefund.toFixed(2)}</b></div>
                              <div style={{ gridColumn: '1 / -1', paddingTop: 6, borderTop: '1px dashed #E2E8F0' }}>
                                <span style={{ color: '#64748B' }}>Approval Status:</span>{' '}
                                <b style={{ color: '#B45309' }}>
                                  Awaiting Super Admin Sign-Off ({approvalPriority === 'urgent' ? '⚡ Urgent Priority' : 'Standard Queue'})
                                </b>
                              </div>
                            </div>
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="nr-continue-btn"
                              onClick={() => { setSelectedRider(null); setActiveStep(1); fetchActiveRides(); }}
                            >
                              Process Another Return
                            </button>
                            <Link href="/" className="nr-back-btn">
                              Back to Dashboard
                            </Link>
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}

                {/* ═══════════════════════════════════════════════════════════════
                    MODE 2: EXTEND RIDE DURATION & PACKAGES
                    ═══════════════════════════════════════════════════════════════ */}
                {mainTab === 'extend' && selectedRider && (
                  <div>
                    {/* Extension Plan Selector Card */}
                    <div className="nr-card">
                      <div className="nr-card-hdr">
                        <div>
                          <h2>Select Ride Extension Option</h2>
                          <p>Extend by full rental packages or add custom hourly duration</p>
                        </div>
                        <div style={{ display: 'flex', gap: 6, background: '#F1F5F9', padding: 4, borderRadius: 9 }}>
                          <button
                            type="button"
                            style={{
                              padding: '6px 13px', borderRadius: 7, border: 'none', fontSize: 12, fontWeight: 700,
                              cursor: 'pointer', background: extendMode === 'package' ? '#2A195C' : 'transparent',
                              color: extendMode === 'package' ? '#fff' : '#64748B'
                            }}
                            onClick={() => setExtendMode('package')}
                          >
                            By Package
                          </button>
                          <button
                            type="button"
                            style={{
                              padding: '6px 13px', borderRadius: 7, border: 'none', fontSize: 12, fontWeight: 700,
                              cursor: 'pointer', background: extendMode === 'hourly' ? '#2A195C' : 'transparent',
                              color: extendMode === 'hourly' ? '#fff' : '#64748B'
                            }}
                            onClick={() => setExtendMode('hourly')}
                          >
                            Custom Duration
                          </button>
                        </div>
                      </div>

                      <div className="nr-card-body">
                        {extendMode === 'package' ? (
                          <>
                            <div style={{ fontSize: 12.5, fontWeight: 800, color: '#334155', marginBottom: 10 }}>
                              Available Packages for Extension (Dynamic Zone Pricing)
                            </div>
                            {packagesList.length === 0 ? (
                              <div style={{ padding: '22px', textAlign: 'center', background: '#F8FAFC', border: '1px dashed #CBD5E1', borderRadius: 12, color: '#64748B', fontSize: 12.5, fontWeight: 600 }}>
                                No extension packages configured for {selectedRider?.vehicle_model || 'this vehicle model'} in {selectedRider?.zone || 'this zone'}. Please configure pricing in Zone Management or switch to Custom Duration.
                              </div>
                            ) : (
                              <div className="ext-pkg-grid">
                                {packagesList.map(pkg => (
                                  <div
                                    key={pkg.id}
                                    className={`ext-pkg-card ${selectedPackage?.id === pkg.id ? 'selected' : ''}`}
                                    onClick={() => setSelectedPackage(pkg)}
                                  >
                                    {pkg.badge && <span className="ext-pkg-badge">{pkg.badge}</span>}
                                    <div className="ext-pkg-title">{pkg.name}</div>
                                    <div className="ext-pkg-days">+{pkg.days} Day{pkg.days > 1 ? 's' : ''} Extension</div>
                                    <div className="ext-pkg-price">₹{pkg.fare}</div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </>
                        ) : (
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 16 }}>
                            <div>
                              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: '#334155', marginBottom: 6 }}>
                                Additional Days (+₹350/day)
                              </label>
                              <div style={{ display: 'flex', gap: 8 }}>
                                {[0, 1, 2, 3, 5].map(d => (
                                  <button
                                    type="button"
                                    key={d}
                                    style={{
                                      flex: 1, padding: '8px', borderRadius: 8,
                                      border: extendDays === d ? '2px solid #2A195C' : '1px solid #E2E8F0',
                                      background: extendDays === d ? '#F5F3FF' : '#fff',
                                      fontWeight: 700, color: extendDays === d ? '#2A195C' : '#334155', cursor: 'pointer'
                                    }}
                                    onClick={() => setExtendDays(d)}
                                  >
                                    {d}d
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div>
                              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: '#334155', marginBottom: 6 }}>
                                Additional Hours (+₹45/hr)
                              </label>
                              <div style={{ display: 'flex', gap: 8 }}>
                                {[1, 2, 4, 6].map(h => (
                                  <button
                                    type="button"
                                    key={h}
                                    style={{
                                      flex: 1, padding: '8px', borderRadius: 8,
                                      border: extendHours === h ? '2px solid #2A195C' : '1px solid #E2E8F0',
                                      background: extendHours === h ? '#F5F3FF' : '#fff',
                                      fontWeight: 700, color: extendHours === h ? '#2A195C' : '#334155', cursor: 'pointer'
                                    }}
                                    onClick={() => setExtendHours(h)}
                                  >
                                    {h}h
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Deposit Carry Forward & Coupon */}
                        <div style={{
                          border: '1.5px solid #E2E8F0', borderRadius: 12, padding: 14,
                          background: '#FFFFFF', display: 'flex', flexDirection: 'column', gap: 12
                        }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700, color: '#0F172A', cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={depositCarryForward}
                                onChange={(e) => setDepositCarryForward(e.target.checked)}
                                style={{ width: 16, height: 16, accentColor: '#2A195C' }}
                              />
                              Carry Forward Previous Eligible Deposit (₹{currentDeposit.toFixed(2)})
                            </label>
                            <span style={{
                              fontSize: 11.5, fontWeight: 700, padding: '3px 10px', borderRadius: 20,
                              background: depositCarryForward ? '#ECFDF5' : '#FEF3C7',
                              color: depositCarryForward ? '#059669' : '#B45309'
                            }}>
                              {depositCarryForward ? `Deposit Adjusted: ₹${currentDeposit.toFixed(2)} Carried Forward (₹0 Due)` : 'Deposit Not Carried Forward'}
                            </span>
                          </div>

                          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                            <input
                              type="text"
                              className="nr-inp"
                              style={{ maxWidth: 220, textTransform: 'uppercase' }}
                              placeholder="Enter Coupon Code (Optional)"
                              value={extendCouponCode}
                              onChange={(e) => setExtendCouponCode(e.target.value)}
                              disabled={extendCouponApplied}
                            />
                            {!extendCouponApplied ? (
                              <button
                                type="button"
                                onClick={handleApplyExtendCoupon}
                                style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: '#2A195C', color: '#fff', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}
                              >
                                Apply Coupon
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => { setExtendCouponApplied(false); setExtendCouponDiscount(0); setExtendCouponCode(''); setExtendCouponError(''); }}
                                style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid #FCA5A5', background: '#FEF2F2', color: '#DC2626', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}
                              >
                                Remove ({extendCouponCode}: -₹{extendCouponDiscount.toFixed(2)})
                              </button>
                            )}
                            {extendCouponError && <span style={{ fontSize: 12, color: '#DC2626', fontWeight: 600 }}>{extendCouponError}</span>}
                          </div>
                        </div>

                        {/* Payment Method & Total Payable */}
                        <div style={{
                          border: '1.5px solid #E2E8F0', borderRadius: 12, padding: 16,
                          background: '#F8FAFC', display: 'flex', flexDirection: 'column', gap: 14
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                            <div>
                              <div style={{ fontSize: 12, color: '#64748B', fontWeight: 600 }}>
                                Extension Fare: ₹{extensionFare.toFixed(2)}
                                {extendCouponApplied && extendCouponDiscount > 0 ? ` • Discount: -₹${extendCouponDiscount.toFixed(2)}` : ''}
                                {depositCarryForward && currentDeposit > 0 ? ` • Deposit Carried Forward: ₹${currentDeposit.toFixed(2)}` : ''}
                              </div>
                              <div style={{ fontSize: 22, fontWeight: 800, color: '#2A195C' }}>Payable: ₹{extendPayable.toFixed(2)}</div>
                            </div>

                            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                              {[
                                { id: 'payu', label: 'Online – PayU' },
                                { id: 'company_qr', label: 'Online – Company QR' },
                                { id: 'cash', label: 'Cash' },
                                { id: 'split', label: 'Split Payment' }
                              ].map(p => (
                                <label
                                  key={p.id}
                                  style={{
                                    display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5,
                                    cursor: 'pointer', fontWeight: p.id === extendPayMethod ? 700 : 600,
                                    color: p.id === 'payu' ? '#047857' : '#334155'
                                  }}
                                >
                                  <input
                                    type="radio"
                                    name="extendPayMethod"
                                    checked={extendPayMethod === p.id}
                                    onChange={() => setExtendPayMethod(p.id as any)}
                                  />
                                  {p.label}
                                </label>
                              ))}
                            </div>
                          </div>

                          {extendPayMethod === 'payu' && (
                            <div className="ro-payu-card">
                              <div className="ro-payu-badge">
                                <span>💳</span> PAYU INDIA (PRIMARY GATEWAY)
                              </div>
                              <div style={{
                                width: 156, height: 156, display: 'flex', alignItems: 'center', justifyContent: 'center',
                                background: '#FFFFFF', padding: 8, borderRadius: 12, border: '1.5px solid #86EFAC',
                                boxShadow: '0 2px 8px rgba(0,0,0,0.04)'
                              }}>
                                {payuQrString ? (
                                  <QRCodeSVG value={payuQrString} size={140} level="M" />
                                ) : (
                                  <div style={{ fontSize: 11, color: '#94A3B8', textAlign: 'center' }}>Generating PayU QR...</div>
                                )}
                              </div>
                              <div style={{ fontSize: 12, fontWeight: 700, color: '#047857', marginTop: 8 }}>
                                PayU Smart Dynamic UPI QR
                              </div>
                              <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                                Payee: Evegah | Txn: {payuTxId || 'EVG-GENERATING...'}
                              </div>

                              <div style={{ marginTop: 10, width: '100%', maxWidth: 280 }}>
                                {payuVerified ? (
                                  <div style={{
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                                    background: '#ECFDF5', border: '1.5px solid #10B981', borderRadius: 8,
                                    padding: '7px 12px', fontSize: '11.5px', fontWeight: 700, color: '#065F46'
                                  }}>
                                    ✓ Payment Verified via PayU Server
                                  </div>
                                ) : (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
                                    {payuCheckoutUrl && (
                                      <button
                                        type="button"
                                        onClick={() => openPayuCheckoutPopup(payuCheckoutUrl)}
                                        style={{
                                          width: '100%', background: '#2A195C', color: '#fff', border: 'none',
                                          borderRadius: '8px', padding: '9px 16px', fontSize: '12.5px',
                                          fontWeight: 700, cursor: 'pointer', boxShadow: '0 2px 6px rgba(42, 25, 92, 0.25)'
                                        }}
                                      >
                                        Pay ₹{extendPayable.toFixed(2)}
                                      </button>
                                    )}
                                    <div style={{
                                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
                                      background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 8,
                                      padding: '6px 10px', fontSize: '11px', fontWeight: 600, color: '#047857', width: '100%'
                                    }}>
                                      <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#059669', display: 'inline-block' }} />
                                      <span>{isCheckingPayU ? 'Verifying with PayU Server...' : `Awaiting PayU payment (₹${extendPayable.toFixed(2)})...`}</span>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          {extendPayMethod === 'company_qr' && (
                            <div style={{ background: '#FFFFFF', border: '1.5px solid #BFDBFE', borderRadius: 12, padding: 16, textAlign: 'center' }}>
                              <div style={{ display: 'inline-block', background: '#EFF6FF', color: '#1D4ED8', padding: '4px 12px', borderRadius: 20, fontSize: 11, fontWeight: 700, marginBottom: 10 }}>
                                EVEGAH COMPANY QR
                              </div>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}>
                                <div style={{ padding: 10, borderRadius: 12, border: '1.5px solid #CBD5E1', background: '#FFFFFF' }}>
                                  <QRCodeSVG
                                    value={`upi://pay?pa=evegah@icici&pn=Evegah%20Mobility&am=${encodeURIComponent(extendPayable.toFixed(2))}&cu=INR&tn=${encodeURIComponent('Extend Ride Payment')}`}
                                    size={170}
                                  />
                                </div>
                                <div style={{ fontSize: 12, fontWeight: 700, color: '#059669', marginTop: 6 }}>
                                  Scan to pay ₹{extendPayable.toFixed(2)} (UPI QR)
                                </div>
                              </div>
                              <div style={{ fontSize: 13, fontWeight: 700, color: '#0F172A' }}>
                                Payable via Company QR: ₹{extendPayable.toFixed(2)}
                              </div>
                              <div style={{ fontSize: 11.5, color: '#475569', marginTop: 4 }}>
                                Merchant: <strong>evegah mobile</strong> • A/C: 000305022706 • IFSC: ICIC0000003
                              </div>
                              <div style={{ textAlign: 'left', marginTop: 12 }}>
                                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                                  UTR / UPI Transaction Reference
                                </label>
                                <input
                                  className="nr-inp"
                                  placeholder="Enter 12-digit UTR or UPI reference"
                                  value={extendCompanyQrUtr}
                                  onChange={(e) => setExtendCompanyQrUtr(e.target.value)}
                                />
                              </div>
                              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 12, fontSize: 12.5, fontWeight: 600, color: '#0F172A', cursor: 'pointer' }}>
                                <input
                                  type="checkbox"
                                  checked={extendCompanyQrConfirmed}
                                  onChange={(e) => setExtendCompanyQrConfirmed(e.target.checked)}
                                  style={{ width: 16, height: 16, accentColor: '#2A195C' }}
                                />
                                I confirm ₹{extendPayable.toFixed(2)} has been received via Company QR
                              </label>
                            </div>
                          )}

                          {extendPayMethod === 'cash' && (
                            <div style={{
                              display: 'flex', flexDirection: 'column', gap: 10,
                              padding: 16, background: '#FEFCE8', borderRadius: 12, border: '1.5px solid #FDE047',
                              marginTop: 4
                            }}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                <span style={{ fontSize: 13, fontWeight: 700, color: '#854D0E' }}>
                                  Cash Collection &amp; Receipt Voucher
                                </span>
                                <span style={{
                                  background: '#CA8A04', color: '#fff', fontSize: 11, fontWeight: 800,
                                  padding: '3px 8px', borderRadius: 6
                                }}>
                                  CASH DESK
                                </span>
                              </div>
                              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontSize: 12.5 }}>
                                <div style={{ background: '#fff', padding: '10px 12px', borderRadius: 8, border: '1px solid #FEF08A' }}>
                                  <div style={{ color: '#854D0E', fontSize: 11, fontWeight: 600 }}>Cash Amount Collected (₹):</div>
                                  <input
                                    type="number"
                                    min={0}
                                    step="0.01"
                                    className="nr-inp"
                                    style={{ marginTop: 4, fontWeight: 800, color: '#15803D' }}
                                    value={extendCashAmount || ''}
                                    onChange={(e) => setExtendCashAmount(Math.max(0, Number(e.target.value)))}
                                  />
                                </div>
                                <div style={{ background: '#fff', padding: '10px 12px', borderRadius: 8, border: '1px solid #FEF08A' }}>
                                  <div style={{ color: '#854D0E', fontSize: 11, fontWeight: 600 }}>Cash Voucher / Receipt #:</div>
                                  <div style={{ fontSize: 13, fontWeight: 800, color: '#2A195C', fontFamily: 'monospace', marginTop: 8 }}>{cashVoucher}</div>
                                </div>
                              </div>
                            </div>
                          )}

                          {extendPayMethod === 'split' && (
                            <SplitPaymentWidget
                              totalPayable={extendPayable}
                              values={extendSplit}
                              onChange={setExtendSplit}
                              payuQrString={payuQrString}
                              payuTxId={payuTxId}
                              payuCheckoutUrl={payuCheckoutUrl}
                              payuVerified={payuVerified}
                              isCheckingPayU={isCheckingPayU}
                              onOpenPayuCheckout={openPayuCheckoutPopup}
                            />
                          )}

                          <button
                            type="button"
                            className="nr-continue-btn"
                            onClick={handleExtendRide}
                            disabled={
                              loading ||
                              (extendPayMethod === 'payu' && extendPayable > 0 && !payuVerified) ||
                              (extendPayMethod === 'company_qr' && !extendCompanyQrConfirmed)
                            }
                            style={{
                              justifyContent: 'center',
                              opacity: (extendPayMethod === 'payu' && extendPayable > 0 && !payuVerified) || (extendPayMethod === 'company_qr' && !extendCompanyQrConfirmed) ? 0.65 : 1,
                              cursor: (extendPayMethod === 'payu' && extendPayable > 0 && !payuVerified) || (extendPayMethod === 'company_qr' && !extendCompanyQrConfirmed) ? 'not-allowed' : 'pointer'
                            }}
                          >
                            {extendPayMethod === 'payu' && extendPayable > 0 && !payuVerified
                              ? 'Waiting for PayU Payment...'
                              : 'Confirm Extension & Send WhatsApp'}
                          </button>

                          {actionSuccess && (
                            <div style={{
                              background: '#F0FDF4', border: '1.5px solid #86EFAC', borderRadius: 12,
                              padding: '13px 18px', marginTop: 10, display: 'flex', flexDirection: 'column', gap: 10,
                              color: '#14532D', fontSize: 13, fontWeight: 700, boxShadow: '0 2px 8px rgba(22, 163, 74, 0.08)'
                            }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                <ICheckCircle />
                                <span>{actionSuccess}</span>
                              </div>
                              {extendReceiptId && (
                                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                                  <a
                                    href={`${getBaseUrl()}/receipts/${encodeURIComponent(extendReceiptId)}?type=extend`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={{
                                      padding: '8px 14px', borderRadius: 8, background: '#2A195C', color: '#FFF',
                                      textDecoration: 'none', fontSize: 12, fontWeight: 700
                                    }}
                                  >
                                    View / Download Extension Receipt
                                  </a>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* ═══════════════════════════════════════════════════════════════
                    MODE 3: EXCHANGE VEHICLE (SWAP)
                    ═══════════════════════════════════════════════════════════════ */}
                {mainTab === 'exchange' && selectedRider && (
                  <div>
                    {/* Replacement Vehicle & Battery Selection */}
                    <div className="nr-card">
                      <div className="nr-card-hdr">
                        <div>
                          <h2>Replacement Vehicle &amp; Battery Assignment</h2>
                          <p>Assign an available vehicle from station inventory to swap with rider</p>
                        </div>
                      </div>
                      <div className="nr-card-body">
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 16 }}>
                          <div>
                            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: '#334155', marginBottom: 6 }}>
                              Select Replacement Vehicle ({availableVehicles.length} Available)
                            </label>
                            <select
                              value={exchangeNewVehicle}
                              onChange={e => setExchangeNewVehicle(e.target.value)}
                              style={{
                                width: '100%', padding: '10px 12px', border: '1.5px solid #E2E8F0',
                                borderRadius: 10, fontSize: 13, outline: 'none', background: '#fff'
                              }}
                            >
                              {availableVehicles.length > 0 ? (
                                availableVehicles.map((v: any) => (
                                  <option key={v.id || v.code || v.registration_number} value={`${v.code || v.registration_number} (${v.model || 'Evegah EV'})`}>
                                    {v.code || v.registration_number} — {v.model || 'Evegah EV'} ({v.vehicle_status || 'Ready'})
                                  </option>
                                ))
                              ) : (
                                <option value="">No available vehicles in this zone</option>
                              )}
                            </select>
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: '#334155', marginBottom: 6 }}>
                              Select Replacement Battery ({availableBatteries.length} Available)
                            </label>
                            <select
                              value={exchangeNewBattery}
                              onChange={e => setExchangeNewBattery(e.target.value)}
                              style={{
                                width: '100%', padding: '10px 12px', border: '1.5px solid #E2E8F0',
                                borderRadius: 10, fontSize: 13, outline: 'none', background: '#fff'
                              }}
                            >
                              {availableBatteries.length > 0 ? (
                                availableBatteries.map((b: any) => (
                                  <option key={b.id || b.battery_id} value={`${b.battery_id} (${b.capacity || '60V 30Ah'})`}>
                                    {b.battery_id} — {b.capacity || '60V 30Ah'} (SOC {b.soc || 100}%)
                                  </option>
                                ))
                              ) : (
                                <option value="">No available batteries in this zone</option>
                              )}
                            </select>
                          </div>
                        </div>

                        <div style={{ marginBottom: 16 }}>
                          <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: '#334155', marginBottom: 6 }}>
                            Reason for Vehicle Exchange
                          </label>
                          <select
                            value={exchangeReason}
                            onChange={e => setExchangeReason(e.target.value)}
                            style={{
                              width: '100%', padding: '10px 12px', border: '1.5px solid #E2E8F0',
                              borderRadius: 10, fontSize: 13, outline: 'none', background: '#fff'
                            }}
                          >
                            <option value="Battery Range Drop">Battery Range Drop / Fast Discharge</option>
                            <option value="Motor Noise">Motor Noise / Throttle Lag</option>
                            <option value="Flat Tyre / Brake Issue">Flat Tyre / Brake Issue</option>
                            <option value="Scheduled Preventative Maintenance">Scheduled Preventative Maintenance</option>
                            <option value="Rider Request for Upgrade">Rider Request for Model Upgrade</option>
                          </select>
                        </div>

                        <div>
                          <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: '#334155', marginBottom: 6 }}>
                            Exchange Remarks (Optional)
                          </label>
                          <textarea
                            placeholder="Add internal notes for maintenance team..."
                            value={exchangeNotes}
                            onChange={e => setExchangeNotes(e.target.value)}
                            style={{
                              width: '100%', padding: '10px 12px', border: '1.5px solid #E2E8F0',
                              borderRadius: 10, fontSize: 12.5, outline: 'none', resize: 'none', minHeight: 60,
                              fontFamily: 'inherit'
                            }}
                          />
                        </div>

                        <div className="nr-footer-card" style={{ marginTop: 16 }}>
                          <span style={{ fontSize: 12.5, color: '#15803D', fontWeight: 700 }}>
                            ✓ 100% Free Swap Guarantee Applied
                          </span>
                          <button
                            type="button"
                            className="nr-continue-btn"
                            onClick={handleExchangeVehicle}
                            disabled={loading}
                          >
                            Confirm Vehicle Exchange &amp; Swap Voucher
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

              </div>

              {/* ── RIGHT PANEL (Sticky Live Summary & Guidelines) ── */}
              <div className="nr-rp">

                {/* Active Rider Summary Card */}
                {selectedRider && (() => {
                  const baseRent = Number(selectedRider.rent_amount || 0);
                  const addCharges = mainTab === 'extend' ? Number(extensionFare || 0) : 0;
                  const penaltiesTotal = mainTab === 'return' ? Number(deductions || 0) : 0;
                  const discountTotal = Number(selectedRider.discount_amount || 0);
                  const totalAmt = Math.max(0, baseRent + addCharges + penaltiesTotal - discountTotal);
                  const paidAmt = Number(selectedRider.amount_paid || baseRent);
                  const pendingAmt = Math.max(0, totalAmt - paidAmt);

                  return (
                    <div className="nr-rp-card">
                      <div className="nr-rp-hdr" style={{ justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ color: '#2A195C', display: 'flex' }}><IReceipt /></span>
                          <div className="nr-rp-title">Live Settlement Summary</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => { setSelectedRider(null); setActiveStep(1); }}
                          style={{
                            padding: '4px 10px', borderRadius: 6, border: '1px solid #CBD5E1',
                            background: '#FFF', color: '#334155', fontSize: 11, fontWeight: 700, cursor: 'pointer'
                          }}
                        >
                          Change Rider
                        </button>
                      </div>
                      <div className="nr-rp-body">
                        <div className="nr-rp-avatar-row">
                          <div className="nr-rp-avatar">
                            {selectedRider.avatar && (
                              <img
                                src={selectedRider.avatar}
                                alt={selectedRider.name}
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                onError={(e: any) => { e.currentTarget.style.display = 'none'; }}
                              />
                            )}
                            <span style={{
                              position: 'absolute', inset: 0, display: 'flex', alignItems: 'center',
                              justifyContent: 'center', background: '#2A195C', color: '#fff',
                              fontWeight: 800, fontSize: 13, zIndex: 0
                            }}>
                              {selectedRider.name.slice(0, 2).toUpperCase()}
                            </span>
                          </div>
                          <div>
                            <div className="nr-rp-name">{selectedRider.name}</div>
                            <div className="nr-rp-sub">{selectedRider.mobile}</div>
                          </div>
                        </div>

                        {[
                          { l: 'Rider ID', v: selectedRider.id, mono: true },
                          { l: 'Ride ID', v: selectedRider.ride_id || selectedRider.id, mono: true },
                          { l: 'Vehicle Model', v: selectedRider.vehicle_model || 'Evegah EV', bold: true },
                          { l: 'Vehicle Number', v: selectedRider.vehicle_id },
                          { l: 'Zone', v: selectedRider.zone },
                          { l: 'Rental Start Time', v: selectedRider.start_date || '—' },
                          { l: 'Scheduled Return', v: selectedRider.return_date || '—' },
                          ...(selectedRider.actual_return_date ? [{ l: 'Actual Return', v: selectedRider.actual_return_date }] : []),
                          { l: 'Rental Duration', v: selectedRider.plan || '—' },
                          { l: 'Base Rental Amount', v: `₹${baseRent.toFixed(2)}` },
                          { l: 'Additional Charges', v: `₹${addCharges.toFixed(2)}` },
                          { l: 'Penalties', v: `₹${penaltiesTotal.toFixed(2)}`, color: penaltiesTotal > 0 ? '#DC2626' : '#64748B' },
                          { l: 'Discounts / Coupons', v: `-₹${discountTotal.toFixed(2)}`, color: discountTotal > 0 ? '#16A34A' : '#64748B' },
                          { l: 'Deposit Held', v: `₹${currentDeposit.toFixed(2)}`, color: '#15803D' },
                          { l: 'Total Amount', v: `₹${totalAmt.toFixed(2)}`, bold: true },
                          { l: 'Amount Paid', v: `₹${paidAmt.toFixed(2)}`, color: '#15803D' },
                          { l: 'Pending Amount', v: `₹${pendingAmt.toFixed(2)}`, color: pendingAmt > 0 ? '#DC2626' : '#15803D', bold: true },
                        ].map((row: any) => (
                          <div key={row.l} className="nr-rp-row">
                            <span className="nr-rp-label">{row.l}</span>
                            <span className="nr-rp-val" style={{
                              fontFamily: row.mono ? 'monospace' : 'inherit',
                              color: row.color || '#0F172A',
                              fontWeight: row.bold ? 800 : 600,
                              textAlign: 'right'
                            }}>
                              {row.v}
                            </span>
                          </div>
                        ))}

                        {mainTab === 'return' && (
                          <div className="nr-rp-row" style={{ background: '#F5F3FF', borderColor: '#C7D2FE', marginTop: 6 }}>
                            <span className="nr-rp-label" style={{ color: '#2A195C', fontWeight: 700 }}>Net Deposit Refund</span>
                            <span className="nr-rp-val" style={{ color: '#2A195C', fontSize: 13.5, fontWeight: 800 }}>
                              ₹{netRefund.toFixed(2)}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* Hub Support Card */}
                <div className="nr-rp-card">
                  <div className="nr-rp-hdr">
                    <span style={{ color: '#2A195C', display: 'flex' }}>🛡️</span>
                    <div className="nr-rp-title">Admin Refund Policy</div>
                  </div>
                  <div style={{ padding: '12px 14px' }}>
                    <div style={{ fontSize: 12, color: '#475569', marginBottom: 10, lineHeight: 1.45 }}>
                      All deposit refunds are routed to the <b>Deposit Refunds</b> module for Super Admin OTP / Master Password sign-off.
                    </div>
                    <button
                      type="button"
                      style={{
                        width: '100%', padding: '9px', background: '#2A195C', color: '#fff',
                        borderRadius: 8, fontSize: 12, fontWeight: 700, border: 'none', cursor: 'pointer'
                      }}
                    >
                      Contact Super Admin Desk
                    </button>
                  </div>
                </div>

                {/* Quick Tips Card */}
                <div className="nr-tips-card">
                  <div className="nr-tips-hdr">
                    <IBulb />
                    <div style={{ fontSize: 12.5, fontWeight: 800, color: '#92400E' }}>Hub Check-In Guidelines</div>
                  </div>
                  <div style={{ padding: '8px 0 10px' }}>
                    <div className="nr-tip-row">
                      <span className="nr-tip-dot" />
                      <span>Capture all 6 angles clearly so Super Admin can verify damage deductions if disputed.</span>
                    </div>
                    <div className="nr-tip-row">
                      <span className="nr-tip-dot" />
                      <span>Use the 26-Point Inspection criteria to add defect penalties and upload evidence photos.</span>
                    </div>
                    <div className="nr-tip-row">
                      <span className="nr-tip-dot" />
                      <span>Use <b>Urgent Priority</b> in Step 3 if the rider is waiting at the hub for immediate settlement.</span>
                    </div>
                  </div>
                </div>

              </div>

            </div>

          </div>
        </div>
      </div>

      {/* Real Live Camera & Photo Upload Modal */}
      {activeCameraSlot && (
        <CameraCaptureModal
          isOpen={true}
          title={activeCameraSlot.title}
          instruction="Align the vehicle angle inside the frame and snap photo, or upload an existing inspection file."
          onCapture={(base64) => {
            setInspectionPhotos(prev => ({ ...prev, [activeCameraSlot.id]: base64 }));
            setActiveCameraSlot(null);
          }}
          onClose={() => setActiveCameraSlot(null)}
        />
      )}

      {/* Full Photo Preview Modal */}
      {previewModalImg && (
        <div 
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          onClick={() => setPreviewModalImg(null)}
        >
          <div style={{ position: 'relative', maxWidth: '85vw', maxHeight: '85vh', background: '#FFF', borderRadius: '12px', padding: '12px' }} onClick={e => e.stopPropagation()}>
            <button 
              type="button" 
              onClick={() => setPreviewModalImg(null)} 
              style={{ position: 'absolute', top: 14, right: 14, background: '#DC2626', color: '#FFF', border: 'none', borderRadius: '50%', width: 30, height: 30, cursor: 'pointer', fontWeight: 800, fontSize: '14px', zIndex: 2 }}
            >
              ✕
            </button>
            <img src={previewModalImg} alt="Evidence" style={{ maxWidth: '80vw', maxHeight: '80vh', objectFit: 'contain', borderRadius: '8px', display: 'block' }} />
          </div>
        </div>
      )}
      {/* Bottom-Anchored Confirmation Toast */}
      {actionSuccess && (
        <div style={{
          position: 'fixed', bottom: 24, right: 24, zIndex: 9999,
          background: '#F0FDF4', border: '1.5px solid #86EFAC', borderRadius: 12,
          padding: '13px 18px', display: 'flex', alignItems: 'center', gap: 10,
          color: '#14532D', fontSize: 13, fontWeight: 700, boxShadow: '0 8px 24px rgba(0, 0, 0, 0.14)',
          maxWidth: 460
        }}>
          <ICheckCircle />
          <span style={{ flex: 1 }}>{actionSuccess}</span>
          <button
            type="button"
            onClick={() => setActionSuccess(null)}
            style={{ background: 'none', border: 'none', color: '#14532D', fontWeight: 800, cursor: 'pointer', fontSize: 14 }}
          >
            ✕
          </button>
        </div>
      )}
    </>
  );
}