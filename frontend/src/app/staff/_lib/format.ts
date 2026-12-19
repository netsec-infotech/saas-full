export const inr = (n: number | string | null | undefined) => {
  const v = typeof n === 'string' ? parseFloat(n) : n ?? 0;
  return '₹' + (Number.isFinite(v) ? v : 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });
};

export const num = (n: number | string | null | undefined) => {
  const v = typeof n === 'string' ? parseFloat(n) : n ?? 0;
  return Number.isFinite(v) ? (v as number) : 0;
};

export const date = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '—';

export const dateTime = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—';

export const time = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '—';

export const tenDigits = (s: string) => s.replace(/\D/g, '').slice(-10);

export const initials = (name?: string) =>
  (name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

export const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

/** Model → product image (Pro kick scooter vs Mink moped). */
export const productImage = (model?: string | null, code?: string | null) =>
  /pro|kick/i.test(model || '') || /^EVC/i.test(code || '') ? '/staff-assets/pro.png' : '/staff-assets/mink.png';

export const socTone = (soc?: number | null) => ((soc ?? 0) <= 25 ? 'low' : (soc ?? 0) <= 55 ? 'mid' : '');

export const addDays = (d: Date, days: number) => new Date(d.getTime() + days * 864e5);
export const addHours = (d: Date, hours: number) => new Date(d.getTime() + hours * 36e5);

export type VehicleKind = 'available' | 'ride' | 'inspect' | 'idle';
export const VEHICLE_LABEL: Record<VehicleKind, string> = { available: 'Available', ride: 'On rent', inspect: 'Inspect', idle: 'Idle' };
export const VEHICLE_TONE: Record<VehicleKind, string> = { available: 'ok', ride: 'in', inspect: 'wn', idle: '' };
/** Fold the backend's vehicle statuses into the four states staff act on. */
export const vehicleKind = (status?: string | null): VehicleKind => {
  const s = (status || '').toLowerCase();
  if (/maint|repair|service|damag|hold|accident|inspect/.test(s)) return 'inspect';
  if (/ride|rent|assign|booked/.test(s)) return 'ride';
  return /available/.test(s) ? 'available' : 'idle';
};

export const LOW_SOC = 20;
export const FULL_SOC = 95;
export const isToday = (iso?: string | null) => !!iso && new Date(iso).toDateString() === new Date().toDateString();
