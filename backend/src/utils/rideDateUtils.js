/**
 * Single-source-of-truth package duration & return date calculator (UTC-safe, preserves exact start time-of-day).
 * Eliminates the date-only / 20:00Z (01:30 am IST) shift bug across Hourly, Daily, Weekly, and Monthly packages.
 */
function parseDurationMs(packageName, fallbackDays = 1) {
  const pkg = String(packageName || '').toLowerCase();
  const numMatch = pkg.match(/(\d+(?:\.\d+)?)/);
  const num = numMatch ? parseFloat(numMatch[1]) : 0;

  if (pkg.includes('hour') || pkg.includes('hr')) {
    const hrs = num > 0 ? num : 2;
    return hrs * 60 * 60 * 1000;
  }
  if (pkg.includes('month') || pkg.includes('30')) {
    const months = pkg.includes('30') && !pkg.includes('month') ? 1 : (num > 0 && num <= 12 ? num : 1);
    return months * 30 * 24 * 60 * 60 * 1000;
  }
  if (pkg.includes('week') || pkg.includes('7 day') || pkg.includes('offer')) {
    const weeks = pkg.includes('7 day') || pkg.includes('offer') ? 1 : (num > 0 && num <= 52 ? num : 1);
    return weeks * 7 * 24 * 60 * 60 * 1000;
  }
  if (pkg.includes('day') || pkg.includes('daily')) {
    const days = num > 0 ? num : fallbackDays;
    return days * 24 * 60 * 60 * 1000;
  }
  return Math.max(1, fallbackDays) * 24 * 60 * 60 * 1000;
}

function isBuggyMidnightOrOneThirtyIst(val) {
  if (!val) return true;
  if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val.trim())) return true;
  const d = new Date(val);
  if (isNaN(d.getTime())) return true;
  const utcH = d.getUTCHours();
  const utcM = d.getUTCMinutes();
  const utcS = d.getUTCSeconds();
  // 20:00:00Z = 01:30 am IST (classic wrong offset bug); 00:00:00Z or 18:30:00Z = date-only midnight
  return (
    (utcH === 20 && utcM === 0 && utcS === 0) ||
    (utcH === 0 && utcM === 0 && utcS === 0) ||
    (utcH === 18 && utcM === 30 && utcS === 0)
  );
}

function computePackageReturnDate(startVal, packageName, explicitReturnVal = null, fallbackDays = 1) {
  const start = startVal ? new Date(startVal) : new Date();
  const safeStart = isNaN(start.getTime()) ? new Date() : start;
  const durationMs = parseDurationMs(packageName, fallbackDays);

  const pkgLow = String(packageName || '').toLowerCase();
  const isMultiHourOrDayPkg =
    pkgLow.includes('day') ||
    pkgLow.includes('daily') ||
    pkgLow.includes('week') ||
    pkgLow.includes('month');

  if (explicitReturnVal && !isBuggyMidnightOrOneThirtyIst(explicitReturnVal)) {
    const exp = new Date(explicitReturnVal);
    if (!isNaN(exp.getTime()) && exp.getTime() > safeStart.getTime()) {
      const diffMs = exp.getTime() - safeStart.getTime();
      // Guard against early refund/return overwriting scheduled return_date on Day/Week/Month packages
      if (!isMultiHourOrDayPkg || diffMs >= 6 * 60 * 60 * 1000) {
        return exp;
      }
    }
  }
  return new Date(safeStart.getTime() + durationMs);
}

module.exports = {
  parseDurationMs,
  isBuggyMidnightOrOneThirtyIst,
  computePackageReturnDate,
};
