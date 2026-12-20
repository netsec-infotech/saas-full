// Shared Evegah Franchise Design System matching Employee Dashboard + Expenses UI
export const FRANCHISE_UI_CSS = `
@import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;600;700&family=Outfit:wght@500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');

@keyframes frFadeUp {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}

@keyframes frSlideToast {
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: translateY(0); }
}

@keyframes frShimmer {
  0% { background-position: -200% 0; }
  100% { background-position: 200% 0; }
}

.fr-shell {
  display: flex;
  min-height: 100vh;
  background: #F8FAFC;
  font-family: 'Plus Jakarta Sans', sans-serif;
  color: #0F172A;
}

.fr-main {
  margin-left: 240px;
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  width: calc(100% - 240px);
  min-width: 0;
}

.fr-body {
  flex: 1;
  padding: 20px 24px 60px;
  display: flex;
  flex-direction: column;
  gap: 18px;
  max-width: 1480px;
  width: 100%;
  box-sizing: border-box;
  animation: frFadeUp 0.28s ease-out;
}

@media (max-width: 1024px) {
  .fr-main { margin-left: 0; width: 100%; }
  .fr-body { padding: 14px; }
}

/* Breadcrumb & Header */
.fr-bc { display: flex; align-items: center; gap: 6px; font-size: 12px; color: #64748B; font-weight: 600; }
.fr-bc a { color: #64748B; text-decoration: none; transition: color 0.15s; }
.fr-bc a:hover { color: #2A195C; }
.fr-bc-cur { color: #2A195C; font-weight: 700; }

.fr-welcome-card {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 14px;
  padding: 16px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.03);
}

.fr-h1 {
  margin: 0;
  font-size: 21px;
  font-weight: 800;
  color: #0F172A;
  font-family: 'Outfit', sans-serif;
  letter-spacing: -0.02em;
}

.fr-sub {
  margin: 3px 0 0;
  font-size: 12.5px;
  color: #64748B;
  font-weight: 500;
}

.fr-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }

.fr-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 9px 15px;
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 10px;
  font-size: 12.5px;
  font-weight: 700;
  color: #334155;
  cursor: pointer;
  text-decoration: none;
  transition: all 0.16s ease;
}
.fr-btn:hover { border-color: #2A195C; color: #2A195C; transform: translateY(-1px); }

.fr-btn-primary {
  background: #2A195C;
  color: #FFFFFF;
  border-color: #2A195C;
  box-shadow: 0 4px 12px rgba(42, 25, 92, 0.22);
}
.fr-btn-primary:hover { background: #3E2685; border-color: #3E2685; color: #FFFFFF; }

.fr-btn-danger {
  background: #FEF2F2;
  color: #B91C1C;
  border-color: #FECACA;
}
.fr-btn-danger:hover { background: #FEE2E2; border-color: #FCA5A5; color: #991B1B; }

.fr-btn-success {
  background: #ECFDF5;
  color: #047857;
  border-color: #A7F3D0;
}
.fr-btn-success:hover { background: #D1FAE5; border-color: #6EE7B7; color: #065F46; }

/* Expenses-Style 3-Column Hero Profile Card */
.fr-profile-card {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 16px;
  padding: 20px;
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.03);
  display: grid;
  grid-template-columns: 220px 1.6fr 1fr;
  gap: 24px;
  align-items: center;
  animation: frFadeUp 0.26s ease-out;
}
@media (max-width: 1100px) {
  .fr-profile-card { grid-template-columns: 1fr; }
}

.fr-hero-emblem {
  width: 100%;
  height: 128px;
  border-radius: 12px;
  background: linear-gradient(135deg, #2A195C 0%, #432B8C 100%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #FFFFFF;
  padding: 12px;
  text-align: center;
  box-shadow: 0 8px 18px rgba(42, 25, 92, 0.18);
}

.fr-details-col { display: grid; grid-template-columns: 1fr 1fr; gap: 9px 18px; }
@media (max-width: 640px) { .fr-details-col { grid-template-columns: 1fr; } }
.fr-detail-item { display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: #475569; }
.fr-detail-lbl { font-weight: 600; color: #64748B; min-width: 88px; }
.fr-detail-val { font-weight: 700; color: #0F172A; }

.fr-donut-card {
  display: flex;
  align-items: center;
  gap: 16px;
  border-left: 1.5px solid #F1F5F9;
  padding-left: 22px;
}
@media (max-width: 1100px) {
  .fr-donut-card { border-left: none; padding-left: 0; border-top: 1.5px solid #F1F5F9; padding-top: 14px; }
}

/* KPI Grid matching Employee Dashboard */
.fr-kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(195px, 1fr));
  gap: 14px;
}

.fr-kpi-card {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 14px;
  padding: 16px;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.02);
  transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
  animation: frFadeUp 0.3s ease-out both;
}
.fr-kpi-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 10px 22px rgba(42, 25, 92, 0.07);
  border-color: #CBD5E1;
}

.fr-kpi-ic {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 16px;
  font-weight: 800;
}
.ic-purple { background: #EEF2FF; color: #2A195C; }
.ic-green { background: #ECFDF5; color: #059669; }
.ic-amber { background: #FFFBEB; color: #D97706; }
.ic-red { background: #FEF2F2; color: #DC2626; }
.ic-blue { background: #EFF6FF; color: #2563EB; }
.ic-slate { background: #F1F5F9; color: #334155; }

.fr-kpi-info { min-width: 0; flex: 1; }
.fr-kpi-lbl { font-size: 10.5px; font-weight: 700; color: #64748B; text-transform: uppercase; letter-spacing: 0.04em; }
.fr-kpi-val { font-size: 22px; font-weight: 800; color: #0F172A; margin-top: 3px; line-height: 1.15; font-family: 'Outfit', sans-serif; }
.fr-kpi-sub { font-size: 10.5px; color: #64748B; margin-top: 3px; font-weight: 600; }

/* Charts Grid */
.fr-charts-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 16px;
}

.fr-card {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 14px;
  padding: 18px;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.02);
  animation: frFadeUp 0.32s ease-out both;
}

.fr-card-title {
  margin: 0 0 12px;
  font-size: 14.5px;
  font-weight: 800;
  color: #0F172A;
  font-family: 'Outfit', sans-serif;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

/* Filter Card */
.fr-filter-card {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 14px;
  padding: 14px 16px;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.02);
}

.fr-input, .fr-select {
  padding: 8px 12px;
  border: 1.5px solid #E2E8F0;
  border-radius: 9px;
  font-size: 12.5px;
  font-weight: 600;
  color: #0F172A;
  background: #FFFFFF;
  outline: none;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.fr-input:focus, .fr-select:focus {
  border-color: #2A195C;
  box-shadow: 0 0 0 3px rgba(42, 25, 92, 0.08);
}

/* Table Card */
.fr-tcard {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 14px;
  overflow: hidden;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.02);
  animation: frFadeUp 0.34s ease-out both;
}
.fr-tcard-hdr {
  padding: 14px 18px;
  border-bottom: 1.5px solid #F1F5F9;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.fr-dt { width: 100%; border-collapse: collapse; }
.fr-dt th {
  font-size: 10.5px;
  font-weight: 700;
  color: #475569;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  text-align: left;
  padding: 11px 15px;
  background: #F8FAFC;
  border-bottom: 1.5px solid #E2E8F0;
  white-space: nowrap;
}
.fr-dt td {
  padding: 12px 15px;
  font-size: 12.5px;
  color: #334155;
  border-bottom: 1px solid #F1F5F9;
  vertical-align: middle;
}
.fr-dt tr:last-child td { border-bottom: none; }
.fr-dt tbody tr:hover td { background: #F8FAFC; }

.fr-mono { font-family: 'JetBrains Mono', monospace; font-weight: 600; }

.fr-badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}
.fr-badge-active { background: #ECFDF5; color: #047857; border: 1px solid #A7F3D0; }
.fr-badge-pending { background: #FFFBEB; color: #B45309; border: 1px solid #FDE68A; }
.fr-badge-danger { background: #FEF2F2; color: #B91C1C; border: 1px solid #FECACA; }
.fr-badge-purple { background: #EEF2FF; color: #2A195C; border: 1px solid #C7D2FE; }

.fr-nav-tabs {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 12px;
  padding: 7px;
}
.fr-tab {
  padding: 7px 13px;
  border-radius: 8px;
  font-size: 12.5px;
  font-weight: 700;
  color: #475569;
  text-decoration: none;
  border: none;
  background: transparent;
  cursor: pointer;
  transition: all 0.15s;
}
.fr-tab:hover { background: #F1F5F9; color: #2A195C; }
.fr-tab.active { background: #2A195C; color: #FFFFFF; box-shadow: 0 2px 8px rgba(42, 25, 92, 0.22); }

.fr-skeleton {
  height: 82px;
  border-radius: 14px;
  background: linear-gradient(90deg, #E2E8F0 25%, #F1F5F9 50%, #E2E8F0 75%);
  background-size: 200% 100%;
  animation: frShimmer 1.3s infinite linear;
}

.fr-toast {
  position: fixed;
  bottom: 24px;
  right: 24px;
  background: #0F172A;
  color: #FFFFFF;
  padding: 12px 18px;
  border-radius: 10px;
  font-size: 12.5px;
  font-weight: 700;
  z-index: 9999;
  box-shadow: 0 10px 24px rgba(15, 23, 42, 0.28);
  animation: frSlideToast 0.24s cubic-bezier(0.16, 1, 0.3, 1);
}
.fr-toast-ok { border-left: 4px solid #10B981; }
.fr-toast-err { border-left: 4px solid #EF4444; }
`;
