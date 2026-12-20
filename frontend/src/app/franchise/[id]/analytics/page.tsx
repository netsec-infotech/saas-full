'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import * as XLSX from 'xlsx';
import FranchiseShell from '@/components/franchise/FranchiseShell';
import { api } from '@/lib/api';

export default function FranchiseAnalyticsPage() {
  const params = useParams();
  const id = String(params?.id || '');
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (!id) return;
    api.get(`/franchises/${encodeURIComponent(id)}/analytics`).then(r => setData(r.data)).catch(() => {});
  }, [id]);

  const exportExcel = (franchiseName: string) => {
    if (!data) return;
    const rows = [
      { Metric: 'Total Riders', Value: data.totalRiders },
      { Metric: 'Active Riders', Value: data.activeRiders },
      { Metric: 'Total Rentals', Value: data.totalRentals },
      { Metric: 'Active Rentals', Value: data.activeRentals },
      { Metric: 'Completed Rentals', Value: data.completedRentals },
      { Metric: 'Available Vehicles', Value: data.availableVehicles },
      { Metric: 'Vehicles on Rent', Value: data.vehiclesOnRent },
      { Metric: 'Vehicle Utilization (%)', Value: data.vehicleUtilizationPct },
      { Metric: 'Battery Swaps', Value: data.batterySwaps },
      { Metric: 'Maintenance Count', Value: data.maintenanceCount },
      { Metric: 'Verified Payment Collection (INR)', Value: data.verifiedCollection },
      { Metric: 'Total Expenses (INR)', Value: data.totalExpenses },
      { Metric: 'CO2 Saved (kg)', Value: data.co2SavedKg },
    ];
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Analytics');
    XLSX.writeFile(wb, `${franchiseName.replace(/\s+/g, '_')}_analytics.xlsx`);
  };

  return (
    <FranchiseShell id={id} activeSection="analytics">
      {(franchise) => (
        <div style={{ display: 'grid', gap: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Franchise Operations &amp; CO2 Analytics</h3>
            <button onClick={() => exportExcel(franchise.name)} style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid #E2E8F0', background: '#FFF', fontWeight: 700, cursor: 'pointer' }}>
              Export Excel Report
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 14 }}>
            {[
              { l: 'Total Riders', v: data?.totalRiders ?? 0 },
              { l: 'Active Riders', v: data?.activeRiders ?? 0 },
              { l: 'Total Rentals', v: data?.totalRentals ?? 0 },
              { l: 'Active Rentals', v: data?.activeRentals ?? 0 },
              { l: 'Completed Rentals', v: data?.completedRentals ?? 0 },
              { l: 'Available Vehicles', v: data?.availableVehicles ?? 0 },
              { l: 'Vehicles on Rent', v: data?.vehiclesOnRent ?? 0 },
              { l: 'Vehicle Utilization', v: `${data?.vehicleUtilizationPct ?? 0}%` },
              { l: 'Battery Swaps', v: data?.batterySwaps ?? 0 },
              { l: 'Maintenance Orders', v: data?.maintenanceCount ?? 0 },
              { l: 'Verified Collection', v: `₹${Number(data?.verifiedCollection || 0).toLocaleString('en-IN')}` },
              { l: 'Expenses', v: `₹${Number(data?.totalExpenses || 0).toLocaleString('en-IN')}` },
              { l: 'CO2 Saved (0.12 kg/km)', v: `${data?.co2SavedKg ?? 0} kg` },
            ].map(k => (
              <div key={k.l} style={{ background: '#FFF', border: '1px solid #E2E8F0', borderRadius: 12, padding: 16 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>{k.l}</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: '#2A195C', marginTop: 6, fontFamily: "'JetBrains Mono', monospace" }}>{k.v}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </FranchiseShell>
  );
}
