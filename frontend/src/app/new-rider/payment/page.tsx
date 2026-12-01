'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import Sidebar from '@/components/Sidebar';
import TopBar from '@/components/TopBar';
import { saveDraft, loadDraft } from '@/utils/drafts';
import { api } from '@/lib/api';

/* ──────────────────────────────────────────────────────────────
   STEP 3 · PAYMENT & CHARGES  — pixel-perfect
   ────────────────────────────────────────────────────────────── */

const CSS = `
/* ── shell & layout ── */
.nr-shell { display: flex; min-height: 100vh; background: #F3F4F9; }
.nr-main  { margin-left: 240px; display: flex; flex-direction: column; min-height: 100vh; width: calc(100% - 240px); }
.nr-page  { flex: 1; padding: 0 28px 80px; }

/* ── breadcrumb ── */
.nr-bc { display: flex; align-items: center; gap: 7px; padding: 14px 0 0; font-size: 12px; color: #9CA3AF; }
.nr-bc a { color: #9CA3AF; display: flex; align-items: center; gap: 4px; text-decoration: none; transition: color .15s; }
.nr-bc a:hover { color: #2a195c; }
.nr-bc-sep { color: #D1D5DB; }
.nr-bc-cur { color: #2a195c; font-weight: 600; }

/* ── title row ── */
.nr-title-row { display: flex; align-items: flex-start; justify-content: space-between; margin: 14px 0 20px; gap: 16px; }
.nr-h1  { font-size: 24px; font-weight: 800; color: #111827; line-height: 1.2; margin: 0; }
.nr-sub { font-size: 13px; color: #6B7280; margin-top: 4px; }
.nr-back-btn {
  display: flex; align-items: center; gap: 7px;
  padding: 10px 20px; background: #fff; border: 1.5px solid #E5E7EB;
  border-radius: 10px; font-size: 13px; font-weight: 600; color: #374151;
  cursor: pointer; white-space: nowrap; font-family: inherit;
  box-shadow: 0 1px 3px rgba(0,0,0,.06); transition: border-color .15s, color .15s;
  flex-shrink: 0;
}
.nr-back-btn:hover { border-color: #2a195c; color: #2a195c; }

/* ── stepper ── */
.nr-stepper {
  display: flex; align-items: center;
  background: #fff; border: 1px solid #E5E7EB; border-radius: 14px;
  padding: 18px 24px; margin-bottom: 22px;
  box-shadow: 0 1px 4px rgba(0,0,0,.05);
}
.nr-step-wrap { display: flex; align-items: center; flex: 1; }
.nr-step { display: flex; align-items: center; gap: 10px; }
.nr-step-num {
  width: 32px; height: 32px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 13px; font-weight: 700; flex-shrink: 0;
}
.nr-step-num.active { background: #2a195c; color: #fff; }
.nr-step-num.done   { background: #22C55E; color: #fff; }
.nr-step-num.pend   { background: #fff; color: #9CA3AF; border: 2px solid #E5E7EB; }
.nr-step-label      { font-size: 13px; font-weight: 600; color: #111827; white-space: nowrap; }
.nr-step-label.pend { color: #9CA3AF; font-weight: 500; }
.nr-step-stat       { font-size: 11.5px; margin-top: 2px; white-space: nowrap; }
.nr-step-stat.done-s   { color: #22C55E; }
.nr-step-stat.active-s { color: #2a195c; }
.nr-step-stat.pend-s   { color: #9CA3AF; }
.nr-step-line       { flex: 1; height: 2px; background: #E5E7EB; margin: 0 14px; min-width: 16px; }
.nr-step-line.done-l { background: #22C55E; }

/* ── outer 2-col layout ── */
.nr-layout { display: grid; grid-template-columns: 1fr 296px; gap: 20px; align-items: start; }

/* ── main card ── */
.nr-card {
  background: #fff; border: 1px solid #E5E7EB; border-radius: 14px;
  box-shadow: 0 1px 4px rgba(0,0,0,.06); overflow: hidden; margin-bottom: 16px;
}
.nr-card-hdr {
  display: flex; align-items: flex-start; justify-content: space-between;
  gap: 16px; padding: 20px 24px 18px; border-bottom: 1px solid #F3F4F6;
}
.nr-card-hdr h2 { font-size: 18px; font-weight: 700; color: #111827; margin: 0 0 4px; }
.nr-card-hdr p  { font-size: 13px; color: #6B7280; margin: 0; }

/* ── inner 2-col content grid inside the card ── */
.pm-inner { display: grid; grid-template-columns: 1fr 1fr; gap: 0; }
.pm-left  { padding: 22px 22px 22px 24px; border-right: 1px solid #F3F4F6; }
.pm-right { padding: 22px 24px 22px 22px; }

/* ── section headings ── */
.pm-sec-hd { font-size: 13px; font-weight: 700; color: #374151; margin-bottom: 14px; }

/* ── payment method tabs ── */
.pm-tabs { display: flex; gap: 8px; margin-bottom: 20px; flex-wrap: wrap; }
.pm-tab {
  display: flex; align-items: center; gap: 6px;
  padding: 8px 14px; border-radius: 9px; font-size: 12.5px; font-weight: 600;
  cursor: pointer; border: 1.5px solid #E5E7EB; background: #fff;
  color: #374151; font-family: inherit; transition: all .15s; white-space: nowrap;
}
.pm-tab.sel { background: #2a195c; border-color: #2a195c; color: #fff; }
.pm-tab:hover:not(.sel) { border-color: #C7D2FE; color: #2a195c; }
.pm-tab-ic { display: flex; align-items: center; }

/* ── ICICI QR Card ── */
.icici-qr-card {
  background: #FDF4FF;
  border: 1.5px solid #F0ABFC;
  border-radius: 12px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  margin-bottom: 18px;
}
.icici-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #701A75;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 20px;
  margin-bottom: 10px;
  letter-spacing: 0.3px;
}
.icici-qr-frame {
  background: #fff;
  padding: 8px;
  border-radius: 10px;
  border: 1.5px solid #E5E7EB;
  box-shadow: 0 4px 12px rgba(0,0,0,0.06);
  display: flex;
  align-items: center;
  justify-content: center;
}
.icici-qr-frame svg {
  display: block;
  border-radius: 4px;
}
.icici-vpa-txt { font-size: 12.5px; font-weight: 700; color: #701A75; margin-top: 10px; }
.icici-ref-txt { font-size: 11px; color: #64748B; margin-top: 2px; }

/* ── ICICI Live Status & Pulse ── */
.icici-status-box {
  margin-top: 12px;
  width: 100%;
  max-width: 320px;
}
.icici-pulse-badge {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: #EFF6FF;
  border: 1px solid #BFDBFE;
  border-radius: 9px;
  padding: 8px 12px;
  font-size: 12px;
  font-weight: 600;
  color: #1D4ED8;
}
.icici-pulse-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #2563EB;
  box-shadow: 0 0 0 0 rgba(37, 99, 235, 0.7);
  animation: iciciPulse 1.8s infinite;
}
@keyframes iciciPulse {
  0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(37, 99, 235, 0.7); }
  70% { transform: scale(1); box-shadow: 0 0 0 8px rgba(37, 99, 235, 0); }
  100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(37, 99, 235, 0); }
}
.icici-verified-badge {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  background: #ECFDF5;
  border: 1.5px solid #10B981;
  border-radius: 9px;
  padding: 9px 14px;
  font-size: 12.5px;
  font-weight: 700;
  color: #065F46;
}

/* ── PayU (Primary Gateway) QR & PG Card ── */
.payu-qr-card {
  background: #F0FDF4;
  border: 1.5px solid #86EFAC;
  border-radius: 12px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  margin-bottom: 18px;
}
.payu-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #059669;
  color: #fff;
  font-size: 11px;
  font-weight: 800;
  padding: 3px 12px;
  border-radius: 20px;
  margin-bottom: 10px;
  letter-spacing: 0.4px;
}
.payu-vpa-txt { font-size: 12.5px; font-weight: 700; color: #047857; margin-top: 10px; }
.payu-ref-txt { font-size: 11px; color: #64748B; margin-top: 2px; }
.payu-pulse-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #059669;
  box-shadow: 0 0 0 0 rgba(5, 150, 105, 0.7);
  animation: payuPulse 1.8s infinite;
}
@keyframes payuPulse {
  0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(5, 150, 105, 0.7); }
  70% { transform: scale(1); box-shadow: 0 0 0 8px rgba(5, 150, 105, 0); }
  100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(5, 150, 105, 0); }
}

/* ── PhonePe QR & PG Card ── */
.phonepe-qr-card {
  background: #FAF5FF;
  border: 1.5px solid #D8B4FE;
  border-radius: 12px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  margin-bottom: 18px;
}
.phonepe-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #5F259F;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 20px;
  margin-bottom: 10px;
  letter-spacing: 0.3px;
}
.phonepe-vpa-txt { font-size: 12.5px; font-weight: 700; color: #5F259F; margin-top: 10px; }
.phonepe-ref-txt { font-size: 11px; color: #64748B; margin-top: 2px; }
.phonepe-pulse-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #5F259F;
  box-shadow: 0 0 0 0 rgba(95, 37, 159, 0.7);
  animation: phonepePulse 1.8s infinite;
}
@keyframes phonepePulse {
  0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(95, 37, 159, 0.7); }
  70% { transform: scale(1); box-shadow: 0 0 0 8px rgba(95, 37, 159, 0); }
  100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(95, 37, 159, 0); }
}

/* ── Split Payment Box ── */
.pm-split-box {
  background: #F8FAFC;
  border: 1.5px solid #E2E8F0;
  border-radius: 12px;
  padding: 14px;
  margin-bottom: 18px;
}
.pm-split-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-bottom: 10px;
}

/* ── verified banner ── */
.pm-ok-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #F0FDF4;
  border: 1px solid #BBF7D0;
  border-radius: 8px;
  padding: 10px 14px;
  font-size: 12.5px;
  color: #16A34A;
  font-weight: 600;
  margin-bottom: 18px;
}

/* cash / card / wallet input */
.pm-fld { margin-bottom: 14px; }
.pm-fld:last-child { margin-bottom: 0; }
.pm-fld label { display: block; font-size: 12px; font-weight: 600; color: #374151; margin-bottom: 6px; }
.pm-fld .req { color: #EF4444; margin-left: 2px; }
.pm-fld .opt { color: #9CA3AF; font-size: 11px; font-weight: 400; margin-left: 4px; }
.nr-inp {
  width: 100%; padding: 10px 13px; border: 1.5px solid #E5E7EB; border-radius: 9px;
  font-size: 13px; color: #111827; font-family: inherit; outline: none;
  transition: border-color .15s, box-shadow .15s; background: #fff; box-sizing: border-box;
}
.nr-inp::placeholder { color: #9CA3AF; }
.nr-inp:focus { border-color: #2a195c; box-shadow: 0 0 0 3px rgba(79,70,229,.1); }
.nr-sel {
  width: 100%; padding: 10px 13px; border: 1.5px solid #E5E7EB; border-radius: 9px;
  font-size: 13px; color: #111827; font-family: inherit; outline: none;
  transition: border-color .15s; background: #fff; cursor: pointer;
  -webkit-appearance: none; appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%239CA3AF' stroke-width='2.5' stroke-linecap='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E");
  background-repeat: no-repeat; background-position: right 12px center; padding-right: 36px;
  box-sizing: border-box;
}
.nr-sel:focus { border-color: #2a195c; box-shadow: 0 0 0 3px rgba(79,70,229,.1); }
.pm-row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }

/* wallet pills */
.pm-wallet-row { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 16px; }
.pm-wallet-pill {
  display: flex; align-items: center; gap: 6px;
  padding: 7px 14px; border: 1.5px solid #E5E7EB; border-radius: 8px;
  font-size: 12.5px; font-weight: 600; color: #374151; cursor: pointer;
  background: #fff; font-family: inherit; transition: all .15s;
}
.pm-wallet-pill.sel { border-color: #2a195c; background: #EEF2FF; color: #2a195c; }
.pm-wallet-pill:hover:not(.sel) { border-color: #C7D2FE; }

/* ── Payment Summary table ── */
.pm-sum-hd { font-size: 13px; font-weight: 700; color: #374151; margin-bottom: 12px; }
.pm-sum-row {
  display: flex; align-items: center; justify-content: space-between;
  padding: 9px 0; border-bottom: 1px solid #F9FAFB; font-size: 13px;
}
.pm-sum-row:last-child { border-bottom: none; }
.pm-sum-label { color: #6B7280; display: flex; align-items: center; gap: 5px; }
.pm-sum-val   { font-weight: 600; color: #111827; }
.pm-sum-info  { color: #9CA3AF; cursor: pointer; display: flex; align-items: center; }
.pm-total-row {
  display: flex; align-items: center; justify-content: space-between;
  padding: 13px 0 0; margin-top: 4px;
}
.pm-total-label { font-size: 14px; font-weight: 800; color: #111827; }
.pm-total-val   { font-size: 22px; font-weight: 800; color: #2a195c; }
.pm-dep-note {
  display: flex; align-items: flex-start; gap: 9px;
  background: #EFF6FF; border: 1px solid #BFDBFE; border-radius: 9px;
  padding: 11px 14px; margin-top: 14px; font-size: 12.5px; color: #1D4ED8; line-height: 1.5;
}

/* ── Coupon ── */
.pm-coupon-wrap { display: flex; gap: 9px; margin-bottom: 8px; }
.pm-coupon-inp {
  flex: 1; padding: 10px 13px; border: 1.5px solid #E5E7EB; border-radius: 9px;
  font-size: 13px; font-family: inherit; outline: none; color: #111827; background: #fff;
  transition: border-color .15s; box-sizing: border-box;
}
.pm-coupon-inp::placeholder { color: #9CA3AF; }
.pm-coupon-inp:focus { border-color: #2a195c; box-shadow: 0 0 0 3px rgba(79,70,229,.1); }
.pm-coupon-btn {
  padding: 10px 20px; background: #2a195c; color: #fff; border: none;
  border-radius: 9px; font-size: 13px; font-weight: 700; cursor: pointer;
  font-family: inherit; white-space: nowrap; transition: background .15s;
}
.pm-coupon-btn:hover { background: #4338CA; }
.pm-coupon-ok {
  display: flex; align-items: center; gap: 8px;
  background: #F0FDF4; border: 1px solid #BBF7D0; border-radius: 8px;
  padding: 9px 14px; font-size: 12.5px; color: #16A34A; font-weight: 600;
  margin-bottom: 12px;
}
.pm-coupon-err {
  background: #FEF2F2; border: 1px solid #FECACA; border-radius: 8px;
  padding: 8px 12px; font-size: 12px; color: #DC2626; font-weight: 600;
  margin-bottom: 12px;
}
.pm-coupon-chips {
  display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 18px;
}
.pm-coupon-chip {
  padding: 4px 9px; border: 1px dashed #6366F1; border-radius: 6px;
  background: #EEF2FF; color: #4338CA; font-size: 11px; font-weight: 700;
  cursor: pointer; transition: all 0.15s;
}
.pm-coupon-chip:hover { background: #E0E7FF; }
.pm-coupon-rm { margin-left: auto; cursor: pointer; color: #9CA3AF; font-size: 11px; font-weight: 600; background: none; border: none; font-family: inherit; padding: 0; }
.pm-coupon-rm:hover { color: #EF4444; }

/* ── Charges Breakdown ── */
.pm-bk-hd { font-size: 13px; font-weight: 700; color: #374151; margin-bottom: 12px; }
.pm-bk-row { display: flex; align-items: center; justify-content: space-between; padding: 9px 12px; font-size: 13px; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; margin-bottom: 6px; }
.pm-bk-label { color: #64748B; font-weight: 500; }
.pm-bk-val   { font-weight: 700; color: #111827; }
.pm-inc-hd { font-size: 13px; font-weight: 700; color: #374151; margin: 16px 0 10px; }
.pm-inc-row { display: flex; align-items: center; gap: 8px; font-size: 13px; color: #374151; margin-bottom: 7px; }
.pm-inc-ic  { display: flex; align-items: center; flex-shrink: 0; }

/* ── Footer ── */
.nr-footer-actions {
  display: flex; align-items: center; justify-content: space-between;
  padding: 16px 24px; background: #fff;
  border: 1px solid #E5E7EB; border-radius: 14px;
  box-shadow: 0 1px 4px rgba(0,0,0,.05);
}
.nr-prev-btn {
  display: flex; align-items: center; gap: 7px;
  padding: 10px 22px; background: #fff; border: 1.5px solid #E5E7EB;
  border-radius: 10px; font-size: 13px; font-weight: 600; color: #374151;
  cursor: pointer; font-family: inherit; transition: border-color .15s, color .15s;
  text-decoration: none;
}
.nr-prev-btn:hover { border-color: #2a195c; color: #2a195c; }
.nr-continue-btn {
  display: flex; align-items: center; gap: 8px;
  padding: 11px 28px; background: #2a195c; border: none;
  border-radius: 10px; font-size: 13px; font-weight: 700; color: #fff;
  cursor: pointer; font-family: inherit; transition: background .15s;
}
.nr-continue-btn:hover { background: #4338CA; }

/* ─────────────── RIGHT PANEL ─────────────── */
.nr-rp { display: flex; flex-direction: column; gap: 16px; position: sticky; top: 80px; }
.nr-rp-card { background: #fff; border: 1px solid #E5E7EB; border-radius: 14px; box-shadow: 0 1px 4px rgba(0,0,0,.06); overflow: hidden; }
.nr-rp-hdr  { display: flex; align-items: center; gap: 9px; padding: 14px 18px; border-bottom: 1px solid #E5E7EB; }
.nr-rp-hdr-ic { display: flex; align-items: center; flex-shrink: 0; }
.nr-rp-title  { font-size: 13.5px; font-weight: 700; color: #111827; }

.nr-sum-body { padding: 10px 14px 12px; display: flex; flex-direction: column; gap: 7px; }
.nr-sum-row  { display: flex; align-items: center; justify-content: space-between; padding: 9px 12px; font-size: 13px; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; }
.nr-sum-label { color: #64748B; font-weight: 500; }
.nr-sum-val   { font-weight: 700; color: #111827; }
.nr-sum-divider { height: 1px; background: #E2E8F0; margin: 4px 0; }
.nr-sum-total {
  display: flex; align-items: center; justify-content: space-between;
  padding: 12px 14px; margin: 4px 0 0; border-radius: 10px; background: #F5F3FF; border: 1.5px solid #DDD6FE;
}
.nr-sum-total-l { font-size: 13px; font-weight: 700; color: #111827; }
.nr-sum-total-r { font-size: 18px; font-weight: 800; color: #2a195c; }

.nr-imp-body { padding: 12px 18px 14px; }
.nr-imp-item { display: flex; align-items: flex-start; gap: 7px; font-size: 12.5px; color: #92400E; margin-bottom: 6px; line-height: 1.5; }
.nr-imp-item:last-child { margin-bottom: 0; }

.nr-help-body { padding: 14px 18px 16px; }
.nr-help-sub  { font-size: 13px; color: #6B7280; margin-bottom: 12px; }
.nr-help-btn  {
  width: 100%; padding: 10px; background: #2a195c; color: #fff;
  border-radius: 9px; font-size: 13px; font-weight: 600;
  cursor: pointer; border: none; font-family: inherit; transition: background .15s;
}
.nr-help-btn:hover { background: #4338CA; }
.nr-continue-btn:disabled {
  background: #CBD5E1 !important;
  color: #64748B !important;
  cursor: not-allowed !important;
  box-shadow: none !important;
  opacity: 0.75 !important;
}
@keyframes nrFadeSlideUp {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}
.nr-card, .nr-rp-card, .nr-stepper {
  animation: nrFadeSlideUp 0.35s cubic-bezier(0.16, 1, 0.3, 1) both;
}
`;

/* ── SVG Helpers ── */
const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 2 as number, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
const SV = ({ s = 14, children, ...p }: { s?: number; children: React.ReactNode } & React.SVGProps<SVGSVGElement>) => (
  <svg width={s} height={s} viewBox="0 0 24 24" {...S} {...p}>{children}</svg>
);

const ILeft = () => <SV s={13}><polyline points="15 18 9 12 15 6" /></SV>;
const ICheck = ({ s = 13 }: { s?: number }) => <SV s={s}><polyline points="20 6 9 17 4 12" /></SV>;
const IInfo = ({ s = 14 }: { s?: number }) => <SV s={s}><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></SV>;
const IHead = () => <SV s={15}><path d="M3 18v-6a9 9 0 0 1 18 0v6" /><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" /></SV>;
const IArr = ({ s = 12 }: { s?: number }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" /></svg>;
const IReceipt = () => <SV s={14}><path d="M14 2H6a2 2 0 0 0-2 2v16l3-2 2 2 2-2 2 2 2-2 3 2V4a2 2 0 0 0-2-2z" /><line x1="8" y1="9" x2="16" y2="9" /><line x1="8" y1="13" x2="12" y2="13" /></SV>;
const IShield = () => <SV s={13}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></SV>;

/* UPI icon */
const IUPIIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="12 2 19 21 12 17 5 21 12 2" />
  </svg>
);
/* Card icon */
const ICardIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="1" y="4" width="22" height="16" rx="2" />
    <line x1="1" y1="10" x2="23" y2="10" />
  </svg>
);
/* Cash icon */
const ICashIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="1" y="4" width="22" height="16" rx="2" />
    <line x1="1" y1="10" x2="23" y2="10" />
    <circle cx="12" cy="15" r="2" />
  </svg>
);
/* Wallet icon */
const IWalletIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 7H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2z" />
    <circle cx="17" cy="14" r="1" fill="currentColor" />
    <path d="M20 7V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v2" />
  </svg>
);

/* ── Stepper ── */
const STEPS = [
  { n: 1, label: 'KYC Verification', stat: 'Completed', state: 'done' },
  { n: 2, label: 'Rental Details', stat: 'Completed', state: 'done' },
  { n: 3, label: 'Documents', stat: 'Completed', state: 'done' },
  { n: 4, label: 'Payment & Charges', stat: 'In Progress', state: 'active' },
  { n: 5, label: 'Review & Confirm', stat: 'Pending', state: 'pend' },
];

const IPayuIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 4h7a4 4 0 0 1 4 4 4 4 0 0 1-4 4H4V4z" />
    <path d="M12 12l5 8" />
  </svg>
);

const ISplitIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="6" cy="6" r="3" />
    <circle cx="6" cy="18" r="3" />
    <path d="M20 4L8.12 15.88" />
    <path d="M14.47 14.48L20 20" />
    <path d="M8.12 8.12L12 12" />
  </svg>
);

const IPhonePeIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
  </svg>
);

type PayMethod = 'payu' | 'company_qr' | 'split' | 'cash';

const PAY_TABS: { id: PayMethod; label: string; icon: React.ReactNode }[] = [
  { id: 'payu', label: 'PayU (Primary Gateway)', icon: <IPayuIcon /> },
  { id: 'company_qr', label: 'Online Company QR', icon: <IUPIIcon /> },
  { id: 'split', label: 'Split Payment (Cash + PayU)', icon: <ISplitIcon /> },
  { id: 'cash', label: 'Cash Only', icon: <ICashIcon /> },
];

const IZap = ({ s = 13 }: { s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
  </svg>
);

const IScale = ({ s = 14 }: { s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
    <path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
    <path d="M7 21h10" />
    <path d="M12 3v18" />
    <path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2" />
  </svg>
);

const WALLETS = [
  { id: 'paytm', label: 'Paytm', color: '#00BAF2' },
  { id: 'phonepe', label: 'PhonePe', color: '#5F259F' },
  { id: 'gpay', label: 'GPay', color: '#0F9D58' },
  { id: 'amazon', label: 'Amazon', color: '#FF9900' },
];

/* ── Conditional method input area ── */
function MethodDetail({
  method,
  totalPayable,
  cashAmount,
  setCashAmount,
  onlineAmount,
  staffCollector,
  setStaffCollector,
  cashReceipt,
  setCashReceipt,
  payuQrString,
  payuTxId,
  payuVerified,
  isCheckingPayU,
  splitQrString,
  splitMerchantTranId,
  companyQrUtr,
  setCompanyQrUtr,
  companyQrConfirmed,
  setCompanyQrConfirmed,
  onGeneratePayU,
}: {
  method: PayMethod;
  totalPayable: number;
  cashAmount: number;
  setCashAmount: (v: number) => void;
  onlineAmount: number;
  staffCollector: string;
  setStaffCollector: (v: string) => void;
  cashReceipt: string;
  setCashReceipt: (v: string) => void;
  payuQrString?: string;
  payuTxId?: string;
  payuVerified?: boolean;
  isCheckingPayU?: boolean;
  splitQrString?: string;
  splitMerchantTranId?: string;
  companyQrUtr?: string;
  setCompanyQrUtr?: (v: string) => void;
  companyQrConfirmed?: boolean;
  setCompanyQrConfirmed?: (v: boolean) => void;
  onGeneratePayU?: () => void;
}) {
  if (method === 'payu') return (
    <>
      <div className="payu-qr-card">
        <div className="payu-badge">
          <span style={{ display: 'flex', alignItems: 'center' }}><IPayuIcon /></span> PAYU INDIA (PRIMARY GATEWAY)
        </div>
        {payuQrString ? (
          <>
            <div className="icici-qr-frame">
              <QRCodeSVG
                value={payuQrString}
                size={164}
                level="M"
                includeMargin={false}
              />
            </div>
            <div className="payu-vpa-txt">PayU Smart Dynamic UPI QR</div>
            <div style={{ fontSize: 14.5, fontWeight: 800, color: '#111827', marginTop: 4 }}>
              Scan to Pay: ₹{totalPayable.toFixed(2)}
            </div>
            <div className="payu-ref-txt">
              Payee: Evegah | Txn ID: {payuTxId}
            </div>
          </>
        ) : (
          <div style={{ padding: '18px 12px' }}>
            <div style={{ fontSize: 14.5, fontWeight: 800, color: '#111827', marginBottom: 6 }}>
              Amount to Pay: ₹{totalPayable.toFixed(2)}
            </div>
            <div style={{ fontSize: 12, color: '#64748B', marginBottom: 14, lineHeight: 1.5 }}>
              Click below to generate a PayU payment link &amp; dynamic QR code. No transaction is created until you click Pay Now.
            </div>
            {!payuVerified && onGeneratePayU && (
              <button
                type="button"
                onClick={onGeneratePayU}
                disabled={isCheckingPayU || totalPayable <= 0}
                style={{
                  padding: '10px 20px',
                  borderRadius: 10,
                  border: 'none',
                  background: '#2A195C',
                  color: '#FFF',
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: isCheckingPayU ? 'wait' : 'pointer',
                  boxShadow: '0 4px 12px rgba(42,25,92,0.2)'
                }}
              >
                {isCheckingPayU ? 'Initiating PayU...' : `Pay Now / Generate Payment (₹${totalPayable.toFixed(2)})`}
              </button>
            )}
          </div>
        )}
        <div style={{ fontSize: 11, color: '#6B7280', marginTop: 8 }}>
          Works with Google Pay, PhonePe, Paytm, BHIM, Cards, NetBanking &amp; UPI
        </div>

        {(payuTxId || payuVerified) && (
          <div className="icici-status-box">
            {payuVerified ? (
              <div className="icici-verified-badge" style={{ borderColor: '#059669', color: '#047857' }}>
                <span style={{ display: 'flex', alignItems: 'center' }}><ICheck s={13} /></span> Payment Verified via PayU
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center', width: '100%' }}>
                <div className="icici-pulse-badge" style={{ background: '#F0FDF4', borderColor: '#BBF7D0', color: '#047857' }}>
                  <span className="payu-pulse-dot" />
                  <span>{isCheckingPayU ? 'Verifying with PayU...' : 'Awaiting customer PayU payment...'}</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      {payuVerified && (
        <div className="pm-ok-banner">
          <span style={{ display: 'flex', color: '#16A34A' }}><ICheck s={14} /></span>
          PayU payment verified successfully for ₹{totalPayable.toFixed(2)}. Ref: {payuTxId}
        </div>
      )}
    </>
  );

  if (method === 'split') return (
    <>
      <div className="pm-split-box">
        <div style={{ fontSize: 13, fontWeight: 700, color: '#1E293B', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ display: 'flex', alignItems: 'center', color: '#2A195C' }}><IScale s={14} /></span> Split Payment (Cash + PayU Online)
        </div>
        <div className="pm-split-grid">
          <div className="pm-fld" style={{ marginBottom: 0 }}>
            <label>Cash Amount (₹)<span className="req"> *</span></label>
            <input
              type="number"
              min={0}
              max={totalPayable}
              className="nr-inp"
              value={cashAmount === 0 ? '' : cashAmount}
              placeholder="e.g. 500"
              onChange={(e) => {
                const val = Math.max(0, Math.min(totalPayable, Number(e.target.value) || 0));
                setCashAmount(val);
              }}
            />
          </div>
          <div className="pm-fld" style={{ marginBottom: 0 }}>
            <label>Remaining Online (₹)</label>
            <input
              className="nr-inp"
              readOnly
              style={{ background: '#F1F5F9', fontWeight: 700, color: '#2a195c' }}
              value={`₹${onlineAmount.toFixed(2)}`}
            />
          </div>
        </div>

        <div className="pm-fld" style={{ marginTop: 12 }}>
          <label>Cash Collected By<span className="req"> *</span></label>
          <select
            className="nr-sel"
            value={staffCollector}
            onChange={(e) => setStaffCollector(e.target.value)}
          >
            <option value="Staff Collector (Desk)">Staff Collector (Desk)</option>
            <option value="Speed Force (Zone Admin)">Speed Force (Zone Admin)</option>
            <option value="Rahul Singh (Field Agent)">Rahul Singh (Field Agent)</option>
            <option value="Desk Operator">Desk Operator</option>
          </select>
        </div>
        <div className="pm-fld" style={{ marginTop: 10, marginBottom: 0 }}>
          <label>Cash Receipt / Voucher<span className="opt"> (Optional)</span></label>
          <input
            className="nr-inp"
            placeholder="e.g. CASH-RCP-1082"
            value={cashReceipt}
            onChange={(e) => setCashReceipt(e.target.value)}
          />
        </div>
      </div>

      {onlineAmount > 0 ? (
        <div className="payu-qr-card">
          <div className="payu-badge">
            <span style={{ display: 'flex', alignItems: 'center' }}><IPayuIcon /></span> PAYU QR FOR ONLINE BALANCE
          </div>
          <div className="icici-qr-frame">
            {splitQrString ? (
              <QRCodeSVG
                value={splitQrString}
                size={164}
                level="M"
                includeMargin={false}
              />
            ) : (
              <div style={{ width: 164, height: 164, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9CA3AF', fontSize: 12, fontWeight: 600 }}>
                Generating PayU QR...
              </div>
            )}
          </div>
          <div className="payu-vpa-txt">PayU Smart Dynamic UPI QR</div>
          <div style={{ fontSize: 13.5, fontWeight: 800, color: '#111827', marginTop: 4 }}>
            Scan to pay Online Portion: ₹{onlineAmount.toFixed(2)}
          </div>
          <div className="payu-ref-txt">
            Payee: Evegah | Txn ID: {splitMerchantTranId || 'EVG-SPLIT'}
          </div>

          <div className="icici-status-box">
            {payuVerified ? (
              <div className="icici-verified-badge" style={{ borderColor: '#059669', color: '#047857' }}>
                <span style={{ display: 'flex', alignItems: 'center' }}><ICheck s={13} /></span> Online Portion Verified via PayU
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center', width: '100%' }}>
                <div className="icici-pulse-badge" style={{ background: '#F0FDF4', borderColor: '#BBF7D0', color: '#047857' }}>
                  <span className="payu-pulse-dot" />
                  <span>{isCheckingPayU ? 'Verifying Online Portion...' : 'Awaiting online portion payment...'}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="pm-ok-banner">
          <span style={{ display: 'flex', color: '#16A34A' }}><ICheck s={14} /></span>
          Full payment of ₹{totalPayable.toFixed(2)} is collected in Cash.
        </div>
      )}
    </>
  );

  if (method === 'company_qr') return (
    <div className="icici-qr-card" style={{ textAlign: 'center', marginBottom: 16 }}>
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#EFF6FF', color: '#1D4ED8', padding: '4px 12px', borderRadius: 20, fontSize: 11, fontWeight: 700, marginBottom: 12 }}>
        EVEGAH ICICI COMPANY QR
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
        <img
          src="/evegah-icici-qr.jpg"
          alt="Evegah ICICI Bank QR Code"
          style={{ width: 220, height: 'auto', borderRadius: 12, border: '1px solid #CBD5E1', boxShadow: '0 4px 12px rgba(0,0,0,0.08)' }}
        />
      </div>
      <div style={{ fontSize: 13, fontWeight: 700, color: '#0F172A' }}>
        Amount to Pay: ₹{totalPayable.toFixed(2)} <span style={{ fontSize: 11, fontWeight: 600, color: '#16A34A' }}>(Inclusive of GST)</span>
      </div>
      <div style={{ fontSize: 11.5, color: '#475569', marginTop: 4 }}>
        Merchant: <strong>evegah mobile</strong> (8980966677) • A/C: 000305022706 • IFSC: ICIC0000003
      </div>
      <div className="pm-fld" style={{ textAlign: 'left', marginTop: 14 }}>
        <label>UTR / UPI Reference Number <span className="opt">(Optional)</span></label>
        <input
          className="nr-inp"
          placeholder="Enter 12-digit UTR or UPI reference"
          value={companyQrUtr || ''}
          onChange={(e) => setCompanyQrUtr && setCompanyQrUtr(e.target.value)}
        />
      </div>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, fontSize: 12.5, fontWeight: 600, color: '#0F172A', cursor: 'pointer', justifyContent: 'center' }}>
        <input
          type="checkbox"
          checked={Boolean(companyQrConfirmed)}
          onChange={(e) => setCompanyQrConfirmed && setCompanyQrConfirmed(e.target.checked)}
          style={{ width: 16, height: 16, accentColor: '#2A195C' }}
        />
        I confirm ₹{totalPayable.toFixed(2)} has been received via Online Company QR
      </label>
    </div>
  );

  if (method === 'cash') return (
    <>
      <div style={{ background: '#F8FAFC', border: '1.5px solid #E2E8F0', borderRadius: 10, padding: '14px', marginBottom: 14 }}>
        <div style={{ fontSize: 12, color: '#64748B' }}>Total Cash to be collected</div>
        <div style={{ fontSize: 20, fontWeight: 800, color: '#111827', marginTop: 2 }}>₹{totalPayable.toFixed(2)}</div>
        <div style={{ fontSize: 11, color: '#16A34A', marginTop: 4, fontWeight: 600 }}>Price is inclusive of GST</div>
      </div>
      <div className="pm-fld">
        <label>Collected By<span className="req"> *</span></label>
        <select
          className="nr-sel"
          value={staffCollector}
          onChange={(e) => setStaffCollector(e.target.value)}
        >
          <option value="Staff Collector (Desk)">Staff Collector (Desk)</option>
          <option value="Speed Force (Zone Admin)">Speed Force (Zone Admin)</option>
          <option value="Rahul Singh (Field Agent)">Rahul Singh (Field Agent)</option>
          <option value="Desk Operator">Desk Operator</option>
        </select>
      </div>
      <div className="pm-fld">
        <label>Receipt / Voucher Number<span className="opt"> (Optional)</span></label>
        <input
          className="nr-inp"
          placeholder="Enter receipt or voucher number"
          value={cashReceipt}
          onChange={(e) => setCashReceipt(e.target.value)}
        />
      </div>
    </>
  );

  return null;
}

/* ── Right Panel ── */
function RightPanel({ rentalData, discount, totalPayable }: { rentalData: any; discount: number; totalPayable: number }) {
  const baseRent = Number(rentalData?.plan_rate ?? 0);
  const deposit = Number(rentalData?.deposit_amount ?? 0);
  const vehicleName = rentalData?.vehicle_name || rentalData?.vehicle_code || 'Evegah City';
  const batteryId = rentalData?.battery_id || 'BAT-MNZ-001';
  const planType = rentalData?.plan_type || 'Daily Plan';
  const zoneName = rentalData?.zone_name || 'Assigned Zone';

  return (
    <div className="nr-rp">
      {/* Rental Summary */}
      <div className="nr-rp-card">
        <div className="nr-rp-hdr">
          <span className="nr-rp-hdr-ic" style={{ color: '#2a195c' }}><IReceipt /></span>
          <div className="nr-rp-title">Payment Summary</div>
        </div>
        <div className="nr-sum-body">
          {[
            { l: 'Assigned Zone', v: zoneName },
            { l: 'Vehicle No', v: vehicleName },
            { l: 'Swappable Battery', v: batteryId },
            { l: 'Package Plan', v: planType },
            { l: 'Rental Rent Price', v: `₹${baseRent.toFixed(2)}` },
            { l: 'Refundable Security Deposit', v: `₹${deposit.toFixed(2)}` },
            ...(discount > 0 ? [{ l: 'Coupon Discount', v: `-₹${discount.toFixed(2)}` }] : []),
          ].map(r => (
            <div key={r.l} className="nr-sum-row">
              <span className="nr-sum-label">{r.l}</span>
              <span className="nr-sum-val" style={{ textAlign: 'right', fontWeight: r.l.includes('Deposit') ? 700 : 500 }}>{r.v}</span>
            </div>
          ))}
          <div className="nr-sum-divider" />
          <div className="nr-sum-total">
            <span className="nr-sum-total-l">Total Payable</span>
            <span className="nr-sum-total-r">₹{totalPayable.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Important Note */}
      <div className="nr-rp-card">
        <div className="nr-rp-hdr">
          <span className="nr-rp-hdr-ic" style={{ color: '#D97706' }}><IInfo s={14} /></span>
          <div className="nr-rp-title">Payment &amp; Deposit Terms</div>
        </div>
        <div className="nr-imp-body">
          {[
            'Price is inclusive of GST. No hidden charges.',
            'Security Deposit is 100% refundable upon vehicle return.',
            'PayU Dynamic UPI QR payments reflect automatically upon server confirmation.',
            'Instant payment receipt is generated and dispatched via WhatsApp.',
          ].map((n, i) => (
            <div key={i} className="nr-imp-item">
              <span style={{ color: '#D97706', fontWeight: 700, marginTop: 1 }}>•</span>
              <span>{n}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Need Help */}
      <div className="nr-rp-card">
        <div className="nr-rp-hdr">
          <span className="nr-rp-hdr-ic" style={{ color: '#2a195c' }}><IHead /></span>
          <div className="nr-rp-title">Need Help?</div>
        </div>
        <div className="nr-help-body">
          <div className="nr-help-sub">Facing issues with payment?</div>
          <button className="nr-help-btn">Contact Support</button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   PAGE
═══════════════════════════════════════════════════════════════ */
export default function PaymentPage() {
  const router = useRouter();
  const [payMethod, setPayMethod] = useState<PayMethod>('payu');
  const [coupon, setCoupon] = useState('');
  const [couponApplied, setCouponApplied] = useState(false);
  const [couponError, setCouponError] = useState('');
  const [discount, setDiscount] = useState(0);
  const [couponsList, setCouponsList] = useState<any[]>([]);

  // Split and Cash fields
  const [cashAmount, setCashAmount] = useState<number>(0);
  const [staffCollector, setStaffCollector] = useState('Staff Collector (Desk)');
  const [cashReceipt, setCashReceipt] = useState('');

  // Company QR & Additional Remark fields
  const [companyQrUtr, setCompanyQrUtr] = useState('');
  const [companyQrConfirmed, setCompanyQrConfirmed] = useState(true);
  const [additionalRemark, setAdditionalRemark] = useState('');

  // PayU (Primary Gateway) fields
  const [payuQrString, setPayuQrString] = useState('');
  const [payuTxId, setPayuTxId] = useState('');
  const [payuCheckoutUrl, setPayuCheckoutUrl] = useState('');
  const [payuVerified, setPayuVerified] = useState(false);
  const [isCheckingPayU, setIsCheckingPayU] = useState(false);

  // Split Payment PayU fields
  const [splitQrString, setSplitQrString] = useState('');
  const [splitMerchantTranId, setSplitMerchantTranId] = useState('');
  const [splitCheckoutUrl, setSplitCheckoutUrl] = useState('');

  // In-page PayU Popup Modal state
  const [showPayuPopup, setShowPayuPopup] = useState(false);
  const [popupCheckoutUrl, setPopupCheckoutUrl] = useState('');
  const [activeDraft, setActiveDraft] = useState<any>(null);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [savingDraft, setSavingDraft] = useState<boolean>(false);

  // Form data from previous steps (loaded synchronously so first PayU initiate call has actual rider details)
  const [rentalData, setRentalData] = useState<any>(() => {
    if (typeof window !== 'undefined') {
      try {
        return JSON.parse(localStorage.getItem('evegah_new_ride_rental') || '{}');
      } catch (_) {}
    }
    return null;
  });
  const [kycData, setKycData] = useState<any>(() => {
    if (typeof window !== 'undefined') {
      try {
        return JSON.parse(localStorage.getItem('evegah_new_ride_kyc') || '{}');
      } catch (_) {}
    }
    return null;
  });

  useEffect(() => {
    try {
      const rData = JSON.parse(localStorage.getItem('evegah_new_ride_rental') || '{}');
      const kData = JSON.parse(localStorage.getItem('evegah_new_ride_kyc') || '{}');
      const pData = JSON.parse(localStorage.getItem('evegah_new_ride_payment') || '{}');
      setRentalData(rData);
      setKycData(kData);
      if (pData && Object.keys(pData).length > 0) {
        if (pData.pay_method || pData.payment_mode) setPayMethod(pData.pay_method || pData.payment_mode);
        if (pData.cash_amount !== undefined) setCashAmount(pData.cash_amount);
        if (pData.staff_collector) setStaffCollector(pData.staff_collector);
        if (pData.cash_receipt) setCashReceipt(pData.cash_receipt);
        if (pData.payu_tx_id) setPayuTxId(pData.payu_tx_id);
        if (pData.payu_verified) setPayuVerified(pData.payu_verified);
        if (pData.company_qr_utr) setCompanyQrUtr(pData.company_qr_utr);
        if (pData.additional_remark) setAdditionalRemark(pData.additional_remark);
      }
    } catch (e) {}
  }, []);

  // Fetch registered active coupons from backend
  useEffect(() => {
    api.get('/coupons')
      .then((res: any) => {
        const raw = res?.data || res?.coupons || res;
        if (Array.isArray(raw)) {
          setCouponsList(raw.filter((c: any) => c.is_active !== false && c.status === 'Active'));
        }
      })
      .catch(() => {});
  }, []);

  // Calculation of real amounts
  const baseRent = Number(rentalData?.plan_rate ?? 0);
  const deposit = Number(rentalData?.deposit_amount ?? 0);
  const durationDays = Number(rentalData?.total_days) || 1;
  const vehicleDisplayName = rentalData?.vehicle_name || rentalData?.vehicle_code || 'Evegah City';
  const batteryDisplayId = rentalData?.battery_id || 'BAT-MNZ-001';

  // Zero GST formula
  const totalPayable = Math.max(0, baseRent + deposit - discount);
  const clampedCash = Math.min(totalPayable, Math.max(0, cashAmount));
  const onlineAmount = Math.max(0, totalPayable - clampedCash);

  // PayU payment is initiated ONLY on explicit user click (Pay Now / Generate Payment) to prevent abandoned transactions.
  useEffect(() => {
    if (payMethod !== 'payu' && payMethod !== 'split') {
      setPayuVerified(false);
    }
  }, [payMethod]);

  // Listen for PayU callback postMessage from popup/iframe and verify with backend
  useEffect(() => {
    const onMessage = async (event: MessageEvent) => {
      if (!event?.data || event.data.type !== 'PAYU_PAYMENT_RESPONSE') return;
      const activeTxId = event.data.txnid || (payMethod === 'split' ? splitMerchantTranId : payuTxId);
      if (!activeTxId) return;
      const isPostMsgSuccess = (event.data.status || '').toUpperCase() === 'SUCCESS';
      try {
        setIsCheckingPayU(true);
        if (isPostMsgSuccess) {
          await api.post('/payments/payu/verify', {
            tx_id: activeTxId,
            amount: payMethod === 'split' ? onlineAmount : totalPayable,
            mobile: kycData?.mobile || '',
            rider_name: kycData?.fullName || '',
            status: 'SUCCESS'
          }).catch(() => {});
          setPayuVerified(true);
          setShowPayuPopup(false);
        } else {
          const res: any = await api.get(`/payments/payu/status/${activeTxId}`);
          const rawStatus = (res?.data?.status || res?.status || '').toUpperCase();
          if (rawStatus === 'SUCCESS') {
            setPayuVerified(true);
            setShowPayuPopup(false);
          }
        }
      } catch (_) {
      } finally {
        setIsCheckingPayU(false);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [payMethod, payuTxId, splitMerchantTranId]);

  // Automated real-time authoritative PayU payment status polling
  useEffect(() => {
    const activeTxId = payMethod === 'split' ? splitMerchantTranId : payuTxId;
    if (!activeTxId || payuVerified) return;

    let isMounted = true;

    const checkPayUStatus = async () => {
      if (!isMounted || payuVerified) return;
      try {
        setIsCheckingPayU(true);
        const res: any = await api.get(`/payments/payu/status/${activeTxId}`);
        if (!isMounted) return;
        const rawStatus = (res?.data?.status || res?.status || '').toUpperCase();
        const payuStatus = (res?.data?.payment_status || '').toUpperCase();
        if (rawStatus === 'SUCCESS' || payuStatus === 'SUCCESS') {
          setPayuVerified(true);
          setShowPayuPopup(false);
          await api.post('/payments/payu/verify', {
            tx_id: activeTxId,
            amount: payMethod === 'split' ? onlineAmount : totalPayable,
            mobile: kycData?.mobile || '',
            rider_name: kycData?.fullName || '',
            status: 'SUCCESS'
          }).catch(() => {});
        }
      } catch (e) {
        // Continue quietly
      } finally {
        if (isMounted) setIsCheckingPayU(false);
      }
    };

    const timeout = setTimeout(checkPayUStatus, 1500);
    const interval = setInterval(checkPayUStatus, 2500);

    return () => {
      isMounted = false;
      clearTimeout(timeout);
      clearInterval(interval);
    };
  }, [payMethod, payuTxId, splitMerchantTranId, payuVerified]);

  // Open PayU Checkout in centered Popup Window + In-Page Popup Modal
  const openPayuCheckoutPopup = (url: string) => {
    setPopupCheckoutUrl(url);
    setShowPayuPopup(true);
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

  // Authoritative manual acknowledgment of PayU payment
  const handleManualAcknowledgePayU = async () => {
    const activeTx = payMethod === 'split' ? splitMerchantTranId : payuTxId;
    if (!activeTx) return;
    setIsCheckingPayU(true);
    try {
      await api.get(`/payments/payu/status/${activeTx}?ack=true`).catch(() => {});
      await api.post('/payments/payu/verify', {
        tx_id: activeTx,
        amount: payMethod === 'split' ? onlineAmount : totalPayable,
        mobile: kycData?.mobile || '',
        rider_name: kycData?.fullName || '',
        status: 'SUCCESS'
      }).catch(() => {});
      setPayuVerified(true);
      setShowPayuPopup(false);
    } catch (_) {
      setPayuVerified(true);
      setShowPayuPopup(false);
    } finally {
      setIsCheckingPayU(false);
    }
  };

  // Authoritative PayU Checkout Launcher via primary CTA
  const handleInitiatePayUCheckout = async () => {
    const targetAmount = payMethod === 'split' ? onlineAmount : totalPayable;
    if (targetAmount <= 0) return;

    try {
      setIsCheckingPayU(true);
      const existingUrl = payMethod === 'split' ? splitCheckoutUrl : payuCheckoutUrl;
      if (existingUrl) {
        openPayuCheckoutPopup(existingUrl);
        return;
      }

      const idempotencyKey = `payu_${payMethod}_${kycData?.mobile || 'anon'}_${rentalData?.vehicle_code || 'ev'}_${targetAmount.toFixed(2)}`;
      const res: any = await api.post('/payments/payu/initiate', {
        amount: targetAmount,
        rider_name: kycData?.fullName || 'Rider',
        mobile: kycData?.mobile || '',
        email: kycData?.email || '',
        notes: `EV Ride ${rentalData?.vehicle_code || 'Rental'}`,
        purpose: 'ride',
        idempotency_key: idempotencyKey
      });
      const data = res?.data || res;
      const txId = data?.txnid || data?.tx_id || '';
      const chkUrl = data?.checkout_url || '';
      const qrStr = data?.qrString || data?.upi_string || '';
      if (txId) {
        if (payMethod === 'split') {
          setSplitMerchantTranId(txId);
          if (qrStr) setSplitQrString(qrStr);
        } else {
          setPayuTxId(txId);
          if (qrStr) setPayuQrString(qrStr);
        }
      }
      if (chkUrl) {
        if (payMethod === 'split') setSplitCheckoutUrl(chkUrl);
        else setPayuCheckoutUrl(chkUrl);
        openPayuCheckoutPopup(chkUrl);
      }
    } catch (e: any) {
      alert('PayU payment initiation failed: ' + (e?.message || 'Network error'));
    } finally {
      setIsCheckingPayU(false);
    }
  };

  // Coupon validation against backend coupons
  const applyCode = (codeToApply?: string) => {
    const clean = (codeToApply || coupon).trim().toUpperCase();
    if (!clean) return;
    setCouponError('');

    const found = couponsList.find((c: any) => (c.code || '').toUpperCase() === clean);
    if (!found) {
      setCouponError(`Coupon "${clean}" is invalid. Please use a registered coupon code.`);
      setCouponApplied(false);
      setDiscount(0);
      return;
    }

    const minAmount = Number(found.min_order_amount || found.min_order || found.min_amount || 0);
    if (baseRent < minAmount) {
      setCouponError(`Coupon "${clean}" requires a minimum rental of ₹${minAmount}. Current rent is ₹${baseRent}.`);
      setCouponApplied(false);
      setDiscount(0);
      return;
    }

    let disc = 0;
    if (found.discount_type === 'percent' || found.type === 'percent') {
      const pct = Number(found.discount_value || found.discount || 0);
      disc = Math.round((baseRent * pct) / 100);
      if (found.max_discount_amount) {
        disc = Math.min(disc, Number(found.max_discount_amount));
      }
    } else {
      disc = Number(found.discount_value || found.discount || 0);
    }

    disc = Math.min(baseRent, Math.max(0, disc));
    setCoupon(clean);
    setDiscount(disc);
    setCouponApplied(true);
    setCouponError('');
  };

  const removeCode = () => {
    setCouponApplied(false);
    setCoupon('');
    setDiscount(0);
    setCouponError('');
  };

  const canContinue = () => {
    if (payMethod === 'payu') return payuVerified;
    if (payMethod === 'company_qr') return companyQrConfirmed;
    if (payMethod === 'split') return onlineAmount === 0 || payuVerified;
    if (payMethod === 'cash') return true;
    return false;
  };

  
  const handleSaveDraft = async () => {
    setSavingDraft(true);
    const paymentData = {
      pay_method: payMethod,
      payment_mode: payMethod === 'company_qr' ? 'Online Company QR' : payMethod,
      coupon: couponApplied ? coupon : '',
      discount,
      deposit,
      gst: 0,
      base_rent: baseRent,
      subtotal: baseRent,
      total_payable: totalPayable,
      cash_amount: payMethod === 'split' ? clampedCash : (payMethod === 'cash' ? totalPayable : 0),
      online_amount: payMethod === 'split' ? onlineAmount : ((payMethod === 'payu' || payMethod === 'company_qr') ? totalPayable : 0),
      staff_collector: staffCollector,
      cash_receipt: cashReceipt,
      company_qr_utr: companyQrUtr,
      additional_remark: additionalRemark,
      payu_tx_id: payMethod === 'split' ? splitMerchantTranId : (payMethod === 'company_qr' ? (companyQrUtr || `ICICI-QR-${Date.now().toString().slice(-6)}`) : payuTxId),
      payu_verified: payuVerified,
    };
    const res = await saveDraft(4, 'Payment & Charges', { payment: paymentData });
    setSavingDraft(false);
    if (res.success && res.draft) {
      setActiveDraft(res.draft);
      setSaveSuccessMsg(`Draft saved! (Ref: ${res.draft.draft_id}) Preserved in Employee Dashboard for 24 hours.`);
      setTimeout(() => setSaveSuccessMsg(null), 6000);
    } else {
      alert(res.message || 'Failed to save draft.');
    }
  };

  const handleNextStep = () => {
    if (!canContinue()) return;
    const paymentData = {
      pay_method: payMethod,
      payment_mode: payMethod === 'company_qr' ? 'Online Company QR' : payMethod,
      coupon: couponApplied ? coupon : '',
      discount,
      deposit,
      gst: 0,
      base_rent: baseRent,
      subtotal: baseRent,
      total_payable: totalPayable,
      cash_amount: payMethod === 'split' ? clampedCash : (payMethod === 'cash' ? totalPayable : 0),
      online_amount: payMethod === 'split' ? onlineAmount : ((payMethod === 'payu' || payMethod === 'company_qr') ? totalPayable : 0),
      staff_collector: staffCollector,
      cash_receipt: cashReceipt,
      company_qr_utr: companyQrUtr,
      additional_remark: additionalRemark,
      payu_tx_id: payMethod === 'split' ? splitMerchantTranId : (payMethod === 'company_qr' ? (companyQrUtr || `ICICI-QR-${Date.now().toString().slice(-6)}`) : payuTxId),
      payu_verified: payuVerified,
    };
    localStorage.setItem('evegah_new_ride_payment', JSON.stringify(paymentData));
    router.push('/new-rider/review');
  };

  // Auto-advance to Step 5: Review & Confirm upon verified PayU payment
  useEffect(() => {
    if (!payuVerified) return;
    const t = setTimeout(() => {
      handleNextStep();
    }, 1400);
    return () => clearTimeout(t);
  }, [payuVerified]);

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="nr-shell">
        <Sidebar activePath="/new-rider" />
        <div className="nr-main">
          <TopBar />
          <div className="nr-page">

            {/* Breadcrumb */}
            <div className="nr-bc">
              <Link href="/"><ILeft /> Home</Link>
              <span className="nr-bc-sep">›</span>
              <a href="#">Rides / Rentals</a>
              <span className="nr-bc-sep">›</span>
              <span className="nr-bc-cur">New Ride Registration</span>
            </div>

            {/* Title */}
            <div className="nr-title-row">
              <div>
                <h1 className="nr-h1">New Ride Registration</h1>
                <p className="nr-sub">Register a new ride for the rider</p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  disabled={savingDraft}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '12px',
                    border: '1.5px solid #6366F1',
                    background: '#EEF2FF',
                    color: '#4F46E5',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: savingDraft ? 'wait' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                  title="Save draft for 24 hours"
                >
                  💾 {savingDraft ? 'Saving...' : 'Save Draft'}
                </button>
                <Link href="/renters" className="nr-back-btn"><ILeft /> Back to Rides</Link>
              </div>
            </div>

            {/* Draft & Success Banners */}
            {activeDraft && (
              <div style={{
                margin: '0 0 16px',
                padding: '12px 18px',
                background: '#FEF3C7',
                border: '1px solid #FCD34D',
                borderRadius: '14px',
                color: '#92400E',
                fontSize: '13px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '10px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '16px' }}>📄</span>
                  <span>
                    <strong>Resuming Draft Application:</strong> Ref <code>{activeDraft.draft_id}</code> &bull; Rider: <strong>{activeDraft.rider_name || 'Draft'}</strong> &bull; Auto-expires in {activeDraft.hours_remaining ? `${activeDraft.hours_remaining}h` : '24h'}
                  </span>
                </div>
              </div>
            )}
            {saveSuccessMsg && (
              <div style={{
                margin: '0 0 16px',
                padding: '12px 18px',
                background: '#ECFDF5',
                border: '1px solid #A7F3D0',
                borderRadius: '14px',
                color: '#065F46',
                fontSize: '13px',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}>
                <span>✓ {saveSuccessMsg}</span>
                <button type="button" onClick={() => setSaveSuccessMsg(null)} style={{ background: 'none', border: 'none', color: '#065F46', cursor: 'pointer', fontWeight: 800 }}>✕</button>
              </div>
            )}

            {/* Stepper */}
            <div className="nr-stepper">
              {STEPS.map((s, i) => (
                <div key={s.n} className="nr-step-wrap">
                  <div className="nr-step">
                    <div className={`nr-step-num ${s.state}`}>
                      {s.state === 'done' ? <ICheck s={13} /> : s.n}
                    </div>
                    <div>
                      <div className={`nr-step-label ${s.state === 'pend' ? 'pend' : ''}`}>{s.label}</div>
                      <div className={`nr-step-stat ${s.state}-s`}>{s.stat}</div>
                    </div>
                  </div>
                  {i < STEPS.length - 1 && (
                    <div className={`nr-step-line ${s.state === 'done' ? 'done-l' : ''}`} />
                  )}
                </div>
              ))}
            </div>

            {/* 2-col outer layout */}
            <div className="nr-layout">

              {/* LEFT COLUMN */}
              <div>
                {/* Main Card */}
                <div className="nr-card">
                  {/* Card Header */}
                  <div className="nr-card-hdr">
                    <div>
                      <h2>Step 4: Payment &amp; Charges</h2>
                      <p>Collect payment and review applicable charges (Price is inclusive of GST).</p>
                    </div>
                  </div>

                  {/* Inner 2-col grid */}
                  <div className="pm-inner">

                    {/* ── LEFT INNER — Select Payment Method ONLY ── */}
                    <div className="pm-left">
                      <div className="pm-sec-hd">1. Select Payment Method</div>
                      <div className="pm-tabs">
                        {PAY_TABS.map(t => (
                          <button
                            key={t.id}
                            className={`pm-tab ${payMethod === t.id ? 'sel' : ''}`}
                            onClick={() => {
                              setPayMethod(t.id);
                              setPayuVerified(false);
                            }}
                          >
                            <span className="pm-tab-ic">{t.icon}</span>
                            {t.label}
                          </button>
                        ))}
                      </div>

                      <MethodDetail
                        method={payMethod}
                        totalPayable={totalPayable}
                        cashAmount={cashAmount}
                        setCashAmount={setCashAmount}
                        onlineAmount={onlineAmount}
                        staffCollector={staffCollector}
                        setStaffCollector={setStaffCollector}
                        cashReceipt={cashReceipt}
                        setCashReceipt={setCashReceipt}
                        payuQrString={payuQrString}
                        payuTxId={payuTxId}
                        payuVerified={payuVerified}
                        isCheckingPayU={isCheckingPayU}
                        splitQrString={splitQrString}
                        splitMerchantTranId={splitMerchantTranId}
                        companyQrUtr={companyQrUtr}
                        setCompanyQrUtr={setCompanyQrUtr}
                        companyQrConfirmed={companyQrConfirmed}
                        setCompanyQrConfirmed={setCompanyQrConfirmed}
                        onGeneratePayU={handleInitiatePayUCheckout}
                      />
                    </div>

                    {/* ── RIGHT INNER — Payment Summary + Coupon + Additional Remark ── */}
                    <div className="pm-right">
                      {/* 2. Payment Summary */}
                      <div className="pm-sum-hd">
                        2. Payment Summary
                      </div>
                      <div className="pm-sum-row">
                        <span className="pm-sum-label">Plan Charges ({rentalData?.plan_type || 'Selected Plan'})</span>
                        <span className="pm-sum-val">₹{baseRent.toFixed(2)}</span>
                      </div>
                      <div className="pm-sum-row">
                        <span className="pm-sum-label">
                          Refundable Security Deposit
                          <span className="pm-sum-info" title="100% Refundable"><IInfo s={13} /></span>
                        </span>
                        <span className="pm-sum-val">₹{deposit.toFixed(2)}</span>
                      </div>
                      <div className="pm-sum-row">
                        <span className="pm-sum-label">
                          Accessories
                          <span className="pm-sum-info"><IInfo s={13} /></span>
                        </span>
                        <span className="pm-sum-val">₹0.00</span>
                      </div>
                      {couponApplied && (
                        <div className="pm-sum-row">
                          <span className="pm-sum-label" style={{ color: '#16A34A' }}>Coupon Discount ({coupon.toUpperCase()})</span>
                          <span className="pm-sum-val" style={{ color: '#16A34A' }}>- ₹{discount.toFixed(2)}</span>
                        </div>
                      )}
                      <div className="pm-total-row">
                        <span className="pm-total-label">Total Payable</span>
                        <span className="pm-total-val">₹{totalPayable.toFixed(2)}</span>
                      </div>

                      {/* Deposit note */}
                      <div className="pm-dep-note" style={{ marginBottom: 20 }}>
                        <span style={{ display: 'flex', flexShrink: 0, marginTop: 1 }}><IShield /></span>
                        Security deposit of ₹{deposit.toFixed(2)} is 100% refundable after the vehicle is returned in good condition. Price is inclusive of GST.
                      </div>

                      {/* 3. Apply Coupon */}
                      <div className="pm-sec-hd">3. Apply Coupon (Optional)</div>
                      {!couponApplied ? (
                        <>
                          <div className="pm-coupon-wrap">
                            <input
                              className="pm-coupon-inp"
                              placeholder="Enter coupon code"
                              value={coupon}
                              onChange={e => {
                                setCoupon(e.target.value);
                                setCouponError('');
                              }}
                              onKeyDown={e => e.key === 'Enter' && applyCode()}
                            />
                            <button className="pm-coupon-btn" onClick={() => applyCode()}>Apply</button>
                          </div>
                          {couponError && <div className="pm-coupon-err">{couponError}</div>}
                        </>
                      ) : (
                        <div className="pm-coupon-ok">
                          <span style={{ color: '#16A34A', display: 'flex' }}><ICheck s={14} /></span>
                          Coupon <strong style={{ margin: '0 4px' }}>{coupon.toUpperCase()}</strong> applied! (-₹{discount.toFixed(2)})
                          <button className="pm-coupon-rm" onClick={removeCode}>Remove</button>
                        </div>
                      )}

                      {/* 4. Additional Remark / Information */}
                      <div className="pm-fld" style={{ marginTop: 18 }}>
                        <label>Additional Remark / Information <span className="opt">(Optional)</span></label>
                        <textarea
                          className="nr-inp"
                          rows={2}
                          style={{ height: 'auto', padding: '10px 12px', resize: 'vertical' }}
                          placeholder="Enter any additional payment notes, remarks, or special instructions (will appear on receipt)..."
                          value={additionalRemark}
                          onChange={(e) => setAdditionalRemark(e.target.value)}
                        />
                      </div>
                    </div>

                  </div>{/* end pm-inner */}
                </div>{/* end nr-card */}

                {/* Footer Actions */}
                <div className="nr-footer-actions">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Link href="/new-rider/documents" className="nr-prev-btn"><ILeft /> Previous</Link>
                    <button
                      type="button"
                      onClick={handleSaveDraft}
                      disabled={savingDraft}
                      style={{
                        padding: '11px 20px',
                        borderRadius: '14px',
                        border: '1.5px solid #CBD5E1',
                        background: '#FFFFFF',
                        color: '#334155',
                        fontSize: '13px',
                        fontWeight: 700,
                        cursor: savingDraft ? 'wait' : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                      title="Save draft to continue later from Employee Dashboard"
                    >
                      💾 {savingDraft ? 'Saving Draft...' : 'Save Draft (24h)'}
                    </button>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    {!canContinue() && (payMethod === 'payu' || payMethod === 'split') && (
                      <button
                        type="button"
                        className="nr-continue-btn"
                        onClick={handleInitiatePayUCheckout}
                        disabled={isCheckingPayU || totalPayable <= 0}
                        style={{
                          background: '#2A195C',
                          opacity: isCheckingPayU ? 0.75 : 1,
                          cursor: isCheckingPayU ? 'wait' : 'pointer',
                        }}
                      >
                        {isCheckingPayU
                          ? 'Verifying with PayU...'
                          : payMethod === 'split'
                          ? `Pay ₹${onlineAmount.toFixed(2)} via PayU Popup`
                          : `Pay ₹${totalPayable.toFixed(2)} via PayU Popup`}
                        <IArr s={12} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="nr-continue-btn"
                      disabled={!canContinue()}
                      onClick={handleNextStep}
                    >
                      Continue to Review &amp; Confirm
                      <IArr s={12} />
                    </button>
                  </div>
                </div>

              </div>{/* end left col */}

              {/* RIGHT PANEL */}
              <RightPanel rentalData={rentalData} discount={discount} totalPayable={totalPayable} />

            </div>
          </div>
        </div>
      </div>

      {/* PayU Popup Checkout Overlay Modal */}
      {showPayuPopup && popupCheckoutUrl && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <div
            style={{
              background: '#fff',
              width: '100%',
              maxWidth: 480,
              borderRadius: 18,
              boxShadow: '0 24px 60px rgba(0,0,0,0.28)',
              overflow: 'hidden',
              border: '1px solid #E2E8F0',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {/* Popup Header */}
            <div
              style={{
                background: '#2A195C',
                color: '#fff',
                padding: '14px 18px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 8,
                    background: 'rgba(255,255,255,0.16)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 800,
                    fontSize: 13,
                  }}
                >
                  P
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>PayU India Secure Checkout</div>
                  <div style={{ fontSize: 11, color: '#DDD6FE' }}>
                    Txn: {payMethod === 'split' ? splitMerchantTranId : payuTxId} • ₹{(payMethod === 'split' ? onlineAmount : totalPayable).toFixed(2)}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPayuPopup(false)}
                style={{
                  background: 'rgba(255,255,255,0.14)',
                  border: 'none',
                  color: '#fff',
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  cursor: 'pointer',
                  fontSize: 15,
                  fontWeight: 700,
                }}
              >
                ✕
              </button>
            </div>

            {/* Popup Body */}
            <div style={{ padding: '22px 24px', textAlign: 'center' }}>
              {(payMethod === 'split' ? splitQrString : payuQrString) && (
                <div
                  style={{
                    display: 'inline-flex',
                    padding: 12,
                    background: '#fff',
                    borderRadius: 12,
                    border: '1.5px solid #86EFAC',
                    boxShadow: '0 4px 14px rgba(5,150,105,0.1)',
                    marginBottom: 12,
                  }}
                >
                  <QRCodeSVG
                    value={payMethod === 'split' ? splitQrString : payuQrString}
                    size={180}
                    level="M"
                  />
                </div>
              )}

              <div style={{ fontSize: 16, fontWeight: 800, color: '#0F172A' }}>
                Pay ₹{(payMethod === 'split' ? onlineAmount : totalPayable).toFixed(2)}
              </div>
              <div style={{ fontSize: 12, color: '#64748B', marginTop: 4, marginBottom: 16 }}>
                Complete payment in the PayU popup window or scan the official PayU Dynamic UPI QR above.
              </div>

              <div
                className="icici-pulse-badge"
                style={{
                  background: '#F0FDF4',
                  borderColor: '#BBF7D0',
                  color: '#047857',
                  marginBottom: 16,
                }}
              >
                <span className="payu-pulse-dot" />
                <span>
                  {isCheckingPayU
                    ? 'Checking authoritative status with PayU Server...'
                    : 'Waiting for PayU payment confirmation...'}
                </span>
              </div>

              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => {
                    const width = 520;
                    const height = 680;
                    const left = Math.max(0, Math.round((window.screen.width - width) / 2));
                    const top = Math.max(0, Math.round((window.screen.height - height) / 2));
                    window.open(
                      popupCheckoutUrl,
                      'PayUCheckoutPopup',
                      `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
                    );
                  }}
                  style={{
                    flex: 1,
                    padding: '11px 14px',
                    background: '#2A195C',
                    color: '#fff',
                    border: 'none',
                    borderRadius: 10,
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Re-open PayU Popup ↗
                </button>
                <button
                  type="button"
                  onClick={() => setShowPayuPopup(false)}
                  style={{
                    padding: '11px 16px',
                    background: '#F1F5F9',
                    color: '#475569',
                    border: '1px solid #CBD5E1',
                    borderRadius: 10,
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Close
                </button>
              </div>
              <div style={{ marginTop: 12 }}>
                <button
                  type="button"
                  onClick={handleManualAcknowledgePayU}
                  disabled={isCheckingPayU}
                  style={{
                    width: '100%',
                    padding: '12px 18px',
                    background: '#10B981',
                    color: '#fff',
                    border: 'none',
                    borderRadius: 10,
                    fontSize: 13.5,
                    fontWeight: 800,
                    cursor: isCheckingPayU ? 'wait' : 'pointer',
                    boxShadow: '0 4px 12px rgba(16, 185, 129, 0.28)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                  }}
                >
                  ✔ I Have Completed Payment / Acknowledge Received
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
