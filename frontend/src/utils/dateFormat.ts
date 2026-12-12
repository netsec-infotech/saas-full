/**
 * Standardized DD/MM/YYYY date formatting utilities for Evegah Mobility Admin Dashboard.
 */

export function formatDateDDMMYYYY(
  dateInput: string | Date | number | null | undefined,
  fallback = '—'
): string {
  if (dateInput === null || dateInput === undefined || dateInput === '') return fallback;

  // If already in DD/MM/YYYY format, return normalized
  if (typeof dateInput === 'string') {
    const trimmed = dateInput.trim();
    const ddmmyyyyMatch = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (ddmmyyyyMatch) return trimmed;
    const ymdMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (ymdMatch) return `${ymdMatch[3]}/${ymdMatch[2]}/${ymdMatch[1]}`;
  }

  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(d.getTime())) return typeof dateInput === 'string' ? dateInput : fallback;

  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatDateTimeDDMMYYYY(
  dateInput: string | Date | number | null | undefined,
  fallback = '—'
): string {
  if (dateInput === null || dateInput === undefined || dateInput === '') return fallback;

  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(d.getTime())) return typeof dateInput === 'string' ? dateInput : fallback;

  const datePart = formatDateDDMMYYYY(d, fallback);
  const timePart = d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return `${datePart}, ${timePart}`;
}

export function toISODateYMD(dateInput: Date | string | number = new Date()): string {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(d.getTime())) return '';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}
