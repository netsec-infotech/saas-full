/**
 * Authoritative Zone-Based Rental Pricing Calculator
 * Single source of truth for Rental creation, Extension, Return, Payment & Invoice.
 */

function normalizeModelName(name) {
  return String(name || '').toLowerCase().replace(/^evegah\s+/i, '').trim();
}

function modelMatches(ruleModel, targetModel) {
  const r = normalizeModelName(ruleModel);
  const t = normalizeModelName(targetModel);
  if (!r || r === 'all models' || r === 'all') return true;
  if (!t) return true;
  return r === t || r.includes(t) || t.includes(r);
}

function computeDurationMinutes(startDateTime, returnDateTime) {
  if (!startDateTime || !returnDateTime) return null;
  const s = new Date(startDateTime);
  const e = new Date(returnDateTime);
  if (isNaN(s.getTime()) || isNaN(e.getTime())) return null;
  return Math.max(0, Math.round((e.getTime() - s.getTime()) / 60000));
}

function calculateRentalPrice(pricingObj = {}, opts = {}) {
  const {
    model = '',
    packageId = '',
    packageName = '',
    rateType = '',
    startDateTime = null,
    returnDateTime = null,
    durationHours = null,
    durationDays = null,
    durationMinutes = null,
    couponDiscount = 0,
    lateReturnMinutes = 0,
  } = opts;

  const pObj = typeof pricingObj === 'string' ? JSON.parse(pricingObj || '{}') : (pricingObj || {});
  const minuteList = Array.isArray(pObj.minutePricing) ? pObj.minutePricing.filter(m => m.status !== false) : [];
  const hourlyList = Array.isArray(pObj.hourlyPricing) ? pObj.hourlyPricing.filter(h => h.status !== false) : [];
  const packageList = Array.isArray(pObj.packages) ? pObj.packages : [];

  const matchedHourly = hourlyList.find(h => modelMatches(h.model, model)) || null;
  const matchedMinute = minuteList.find(m => modelMatches(m.model, model)) || null;
  const matchedPkg = packageList.find(p => {
    if (packageId && String(p.id) === String(packageId)) return true;
    if (packageName && String(p.name || p.title || '').toLowerCase() === String(packageName).toLowerCase() && modelMatches(p.model, model)) return true;
    return false;
  }) || packageList.find(p => modelMatches(p.model, model)) || null;

  const computedMins = computeDurationMinutes(startDateTime, returnDateTime);
  const effectiveMins = durationMinutes != null ? Number(durationMinutes) : computedMins;

  let resolvedRateType = rateType;
  if (!resolvedRateType) {
    if (String(packageId).startsWith('minute_') || (matchedMinute && String(packageName).toLowerCase().includes('minute'))) {
      resolvedRateType = 'minute';
    } else if (String(packageId).startsWith('hourly_') || String(packageName).toLowerCase().includes('hour') || (!matchedPkg && matchedHourly)) {
      resolvedRateType = 'hourly';
    } else {
      resolvedRateType = 'package';
    }
  }

  let baseRent = 0;
  let extraTimeCharge = 0;
  let deposit = Number(pObj.securityDeposit || 0);
  let gracePeriodMinutes = Number(matchedHourly?.gracePeriod || 15);
  let extra15MinRate = Number(matchedHourly?.extraPrice || 0);
  let hourlyRate = Number(matchedHourly?.basePrice || 0);
  let billedHours = Number(durationHours || 0);
  let billedDays = Number(durationDays || 0);

  if (resolvedRateType === 'minute' && matchedMinute) {
    const ratePerMin = Number(matchedMinute.ratePerMinute || 0);
    const unlockFee = Number(matchedMinute.unlockFee || 0);
    const minMins = Number(matchedMinute.minMinutes || 10);
    const mins = Math.max(minMins, Number(effectiveMins || minMins));
    baseRent = unlockFee + ratePerMin * mins;
    deposit = Number(matchedMinute.deposit ?? deposit);
  } else if (resolvedRateType === 'hourly' && matchedHourly) {
    hourlyRate = Number(matchedHourly.basePrice || 0);
    extra15MinRate = Number(matchedHourly.extraPrice || 0);
    gracePeriodMinutes = Number(matchedHourly.gracePeriod ?? 15);
    deposit = Number(matchedHourly.deposit ?? deposit);

    let hrs = Number(durationHours || 0);
    if (!hrs && effectiveMins != null && effectiveMins > 0) {
      const wholeHrs = Math.floor(effectiveMins / 60);
      const remMins = effectiveMins % 60;
      if (wholeHrs === 0) {
        hrs = 1;
      } else if (remMins <= gracePeriodMinutes) {
        hrs = wholeHrs;
      } else if (extra15MinRate > 0) {
        hrs = wholeHrs;
        extraTimeCharge = Math.ceil((remMins - gracePeriodMinutes) / 15) * extra15MinRate;
      } else {
        hrs = wholeHrs + 1;
      }
    }
    billedHours = Math.max(1, hrs || 1);
    baseRent = hourlyRate * billedHours;
  } else if (matchedPkg) {
    const pkgPrice = Number(matchedPkg.price || matchedPkg.base_fare || 0);
    const pkgDays = Number(matchedPkg.duration || matchedPkg.duration_days || 1);
    const pkgHours = Number(matchedPkg.duration_hours || pkgDays * 24);
    deposit = Number(matchedPkg.deposit ?? deposit);
    billedDays = pkgDays;
    billedHours = pkgHours;
    baseRent = pkgPrice;

    // If actual duration exceeds package duration + grace period, add additional time charge
    if (effectiveMins != null && effectiveMins > pkgHours * 60 + gracePeriodMinutes) {
      const overMins = effectiveMins - pkgHours * 60 - gracePeriodMinutes;
      if (extra15MinRate > 0) {
        extraTimeCharge = Math.ceil(overMins / 15) * extra15MinRate;
      } else if (hourlyRate > 0) {
        extraTimeCharge = Math.ceil(overMins / 60) * hourlyRate;
      }
    }
  }

  let lateReturnPenalty = 0;
  const lateMins = Number(lateReturnMinutes || 0);
  if (lateMins > gracePeriodMinutes) {
    const chargeableLate = lateMins - gracePeriodMinutes;
    if (extra15MinRate > 0) {
      lateReturnPenalty = Math.ceil(chargeableLate / 15) * extra15MinRate;
    } else if (hourlyRate > 0) {
      lateReturnPenalty = Math.ceil(chargeableLate / 60) * hourlyRate;
    }
  }

  const discount = Math.min(baseRent + extraTimeCharge, Math.max(0, Number(couponDiscount || 0)));
  const tax = 0; // Price is inclusive of GST
  const subtotal = baseRent + extraTimeCharge;
  const totalPayable = Math.max(0, subtotal + lateReturnPenalty - discount + deposit);

  return {
    rateType: resolvedRateType,
    model,
    baseRent: Number(baseRent.toFixed(2)),
    extraTimeCharge: Number(extraTimeCharge.toFixed(2)),
    lateReturnPenalty: Number(lateReturnPenalty.toFixed(2)),
    deposit: Number(deposit.toFixed(2)),
    discount: Number(discount.toFixed(2)),
    tax,
    subtotal: Number(subtotal.toFixed(2)),
    totalPayable: Number(totalPayable.toFixed(2)),
    billedHours,
    billedDays,
    hourlyRate,
    extra15MinRate,
    gracePeriodMinutes,
    gstIncluded: true,
  };
}

module.exports = {
  calculateRentalPrice,
  normalizeModelName,
  modelMatches,
};
