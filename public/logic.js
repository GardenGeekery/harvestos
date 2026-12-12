// HarvestOS crop logic (pure functions, unit-tested).
// Frost dates are USDA-zone planning averages per zone (last spring /
// first autumn frost). Crop windows derive from these anchors; real
// gardens vary — the UI labels every date an estimate.

export const ZONES = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
export const LAST_FROST = { 3: "05-10", 4: "04-25", 5: "04-15", 6: "04-01", 7: "03-20", 8: "03-05", 9: "02-20", 10: "02-01", 11: "01-20", 12: "01-10", 13: "12-25" };
export const FIRST_FROST = { 3: "09-25", 4: "10-05", 5: "10-15", 6: "10-25", 7: "11-05", 8: "11-15", 9: "11-25", 10: "12-10", 11: "12-25", 12: "01-05", 13: "01-20" };

const DAY = 86400000;
export const addDays = (date, days) => new Date(date.getTime() + days * DAY);
export const fmt = (d) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export function frostDate(zone, year, table, overrideMMDD) {
  // Optional user override ("MM-DD") from a colder/warmer microclimate.
  const src = overrideMMDD && /^\d{2}-\d{2}$/.test(overrideMMDD) ? overrideMMDD : table[zone];
  const [m, day] = src.split("-").map(Number);
  const d = new Date(Date.UTC(year, m - 1, day));
  // Zones 12-13 first frost wraps into the next calendar year; last frost in Jan stays same year.
  if (table === FIRST_FROST && (zone === 12 || zone === 13) && !overrideMMDD) d.setUTCFullYear(year + 1);
  return d;
}

// Sow window for a crop in a zone-year: [start, end] Dates (direct sow / transplant window).
// opts.frostOverride: { last: "MM-DD", first: "MM-DD" } from user microclimate edits.
export function sowWindow(crop, zone, year, opts = {}) {
  if (crop.season === "fall") {
    const ff = frostDate(zone, year, FIRST_FROST, opts.frostOverride?.first);
    const [a, b] = crop.sowWeeksFromFirstFrost; // e.g. [-6, -4] weeks before first frost
    return [addDays(ff, a * 7), addDays(ff, b * 7)];
  }
  const lf = frostDate(zone, year, LAST_FROST, opts.frostOverride?.last);
  const [a, b] = crop.sowWeeksFromLastFrost;
  return [addDays(lf, a * 7), addDays(lf, b * 7)];
}

// Indoor seed-start window (only some crops).
export function indoorWindow(crop, zone, year, opts = {}) {
  if (!crop.indoorWeeksBeforeFrost) return null;
  const lf = frostDate(zone, year, LAST_FROST, opts.frostOverride?.last);
  const [a, b] = crop.indoorWeeksBeforeFrost;
  return [addDays(lf, a * 7), addDays(lf, b * 7)];
}

// Next succession-sowing date for crops that benefit from repeats
// (lettuce, beans, radish…). Returns Date or null.
export function successionDate(planting, crop) {
  if (!crop?.successionDays) return null;
  const planted = new Date(planting.datePlanted + "T12:00:00");
  if (Number.isNaN(planted.getTime())) return null;
  return addDays(planted, crop.successionDays);
}

// Rotation check: same crop family in the same bed within the previous
// 365 days (before the target planting). Returns the most recent conflicting
// planting + its crop, or null. cropById resolves planting.cropId → crop.
export function rotationConflict(plantings, cropById, target) {
  const bed = String(target.bed || "").trim().toLowerCase();
  if (!bed || !target.family) return null;
  const targetDate = new Date(target.datePlanted + "T12:00:00");
  if (Number.isNaN(targetDate.getTime())) return null;
  let best = null;
  for (const p of plantings) {
    if (p.id === target.id) continue;
    if (String(p.bed || "").trim().toLowerCase() !== bed) continue;
    const pc = cropById(p.cropId);
    if (!pc || pc.family !== target.family) continue;
    const pd = new Date(p.datePlanted + "T12:00:00");
    if (Number.isNaN(pd.getTime())) continue;
    const daysBefore = Math.round((targetDate - pd) / DAY);
    if (daysBefore <= 0 || daysBefore > 365) continue;
    if (!best || pd > best.date) best = { planting: p, crop: pc, date: pd, daysBefore };
  }
  return best;
}

// Indices of forecast days with frost risk (min temp ≤ 2 °C).
export function frostRiskDays(dailyMins) {
  const out = [];
  (dailyMins || []).forEach((t, i) => { if (Number.isFinite(t) && t <= 2) out.push(i); });
  return out;
}

export function harvestWindowFrom(plantedDate, crop) {
  const [lo, hi] = crop.harvestDays;
  return [addDays(plantedDate, lo), addDays(plantedDate, hi)];
}
export function germinationWindow(plantedDate, crop) {
  const [lo, hi] = crop.germDays;
  return [addDays(plantedDate, lo), addDays(plantedDate, hi)];
}

// Status of a planting today.
export function plantingStatus(planting, crop, today = new Date()) {
  const planted = new Date(planting.datePlanted + "T12:00:00");
  const [gLo, gHi] = germinationWindow(planted, crop);
  const [hLo, hHi] = harvestWindowFrom(planted, crop);
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (t < gLo) return { key: "germinating", label: "Germinating", detail: `Expected sprouts ${fmt(gLo)} – ${fmt(gHi)}` };
  if (t < hLo) return { key: "growing", label: "Growing", detail: `Harvest window opens ${fmt(hLo)}` };
  if (t <= hHi) return { key: "harvest", label: "Harvest window open", detail: `${fmt(hLo)} – ${fmt(hHi)}` };
  return { key: "past", label: "Past typical window", detail: `Typical window ended ${fmt(hHi)} — trust the plant, not the calendar` };
}

// Crops sowable in a given month for a zone (for the calendar + "plant now").
export function cropsForMonth(crops, zone, year, month /* 0-11 */, opts = {}) {
  const monthStart = new Date(Date.UTC(year, month, 1));
  const monthEnd = new Date(Date.UTC(year, month + 1, 0));
  const sow = [], indoor = [];
  for (const crop of crops) {
    // Check windows anchored this year and (for wrap zones) adjacent years.
    for (const y of [year - 1, year, year + 1]) {
      const [s, e] = sowWindow(crop, zone, y, opts);
      if (s <= monthEnd && e >= monthStart) { if (!sow.includes(crop)) sow.push(crop); break; }
    }
    const iw = indoorWindow(crop, zone, year, opts);
    if (iw && iw[0] <= monthEnd && iw[1] >= monthStart && !indoor.includes(crop)) indoor.push(crop);
  }
  return { sow, indoor };
}

export function monthName(m) {
  return ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][m];
}
