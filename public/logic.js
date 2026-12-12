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

export function frostDate(zone, year, table) {
  const [m, day] = table[zone].split("-").map(Number);
  const d = new Date(Date.UTC(year, m - 1, day));
  // Zones 12-13 first frost wraps into the next calendar year; last frost in Jan stays same year.
  if (table === FIRST_FROST && (zone === 12 || zone === 13)) d.setUTCFullYear(year + 1);
  if (table === LAST_FROST && zone === 13) d.setUTCFullYear(year); // Dec 25 same year (mild-winter zones)
  return d;
}

// Sow window for a crop in a zone-year: [start, end] Dates (direct sow / transplant window).
export function sowWindow(crop, zone, year) {
  if (crop.season === "fall") {
    const ff = frostDate(zone, year, FIRST_FROST);
    const [a, b] = crop.sowWeeksFromFirstFrost; // e.g. [-6, -4] weeks before first frost
    return [addDays(ff, a * 7), addDays(ff, b * 7)];
  }
  const lf = frostDate(zone, crop.season === "spring" || !crop.season ? year : year, LAST_FROST);
  const [a, b] = crop.sowWeeksFromLastFrost;
  return [addDays(lf, a * 7), addDays(lf, b * 7)];
}

// Indoor seed-start window (only some crops).
export function indoorWindow(crop, zone, year) {
  if (!crop.indoorWeeksBeforeFrost) return null;
  const lf = frostDate(zone, year, LAST_FROST);
  const [a, b] = crop.indoorWeeksBeforeFrost;
  return [addDays(lf, a * 7), addDays(lf, b * 7)];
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
export function cropsForMonth(crops, zone, year, month /* 0-11 */) {
  const monthStart = new Date(Date.UTC(year, month, 1));
  const monthEnd = new Date(Date.UTC(year, month + 1, 0));
  const sow = [], indoor = [];
  for (const crop of crops) {
    // Check windows anchored this year and (for wrap zones) adjacent years.
    for (const y of [year - 1, year, year + 1]) {
      const [s, e] = sowWindow(crop, zone, y);
      if (s <= monthEnd && e >= monthStart) { if (!sow.includes(crop)) sow.push(crop); break; }
    }
    const iw = indoorWindow(crop, zone, year);
    if (iw && iw[0] <= monthEnd && iw[1] >= monthStart && !indoor.includes(crop)) indoor.push(crop);
  }
  return { sow, indoor };
}

export function monthName(m) {
  return ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][m];
}
