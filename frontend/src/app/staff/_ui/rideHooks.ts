'use client';
import { api } from '../_lib/api';
import type { ActiveRide, ExtensionPlan } from '../_lib/types';
import { useLoad } from './ui';

export type ActiveRes = { data?: { active_ride?: ActiveRide | null; extension_plans?: ExtensionPlan[] } };

/** Active ride for a rider's mobile number (null when the rider has none). */
export function useActiveRide(mobile: string) {
  return useLoad(async () => {
    if (!mobile) return null;
    try {
      return await api.get<ActiveRes>(`/rides/active/${mobile}`);
    } catch (e) {
      if ((e as { status?: number }).status === 404) return null;
      throw e;
    }
  }, [mobile]);
}

/** Share of the rental period used so far (0–1), and whether it is past due. */
export function rideProgress(r: ActiveRide) {
  const start = new Date(r.rental_start_date || 0).getTime();
  const end = new Date(r.expected_return_date || r.return_date || 0).getTime();
  const now = Date.now();
  const pct = end > start ? Math.max(0, Math.min(1, (now - start) / (end - start))) : 0;
  const late = !!r.is_overdue || (end > 0 && now > end);
  const msLeft = end - now;
  const left = late
    ? `${Math.ceil(-msLeft / 36e5)} h overdue`
    : msLeft > 864e5
      ? `${Math.floor(msLeft / 864e5)} d ${Math.floor((msLeft % 864e5) / 36e5)} h left`
      : `${Math.max(0, Math.ceil(msLeft / 36e5))} h left`;
  return { pct, late, left };
}

/** A renewed ride is saved as a new record beside the old one; keep only the newest per vehicle. */
export const currentRides = (rows: ActiveRide[]) => {
  const seen = new Set<string>();
  return rows.filter((r) => !seen.has(r.vehicle_id) && !!seen.add(r.vehicle_id));
};
