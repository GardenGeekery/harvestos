/* HarvestOS frontend. All garden data lives in localStorage on this device. */
import { CROPS } from "/crops.js";
import { ZONES, LAST_FROST, FIRST_FROST, frostDate, sowWindow, indoorWindow, plantingStatus, cropsForMonth, monthName, fmt, addDays, successionDate, rotationConflict, frostRiskDays } from "/logic.js";

const $ = (id) => document.getElementById(id);
const store = {
  get(key, fallback) { try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} },
};
let zone = Number(store.get("hos-zone", 6));
if (!ZONES.includes(zone)) zone = 6;
let garden = store.get("hos-garden", { plantings: [], harvests: [] });
let seeds = store.get("hos-seeds", []);
function frostOpts() {
  const o = store.get("hos-frost", {});
  const ov = {};
  if (o.last) ov.last = o.last;
  if (o.first) ov.first = o.first;
  return Object.keys(ov).length ? { frostOverride: ov } : {};
}
function saveSeeds() { store.set("hos-seeds", seeds); }
const cropById = Object.fromEntries(CROPS.map((c) => [c.id, c]));
const todayISO = () => new Date().toISOString().slice(0, 10);

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
function save() { store.set("hos-garden", garden); }

/* ---------- Zone ---------- */
function renderZone() {
  const sel = $("zoneSelect");
  sel.innerHTML = "";
  for (const z of ZONES) {
    const o = el("option", null, `USDA zone ${z}`);
    o.value = String(z);
    if (z === zone) o.selected = true;
    sel.append(o);
  }
}
$("zoneSelect").addEventListener("change", (e) => {
  zone = Number(e.target.value);
  store.set("hos-zone", zone);
  renderAll();
});

/* ---------- This week / plant now ---------- */
function renderNow() {
  const now = new Date();
  const { sow, indoor } = cropsForMonth(CROPS, zone, now.getFullYear(), now.getMonth(), frostOpts());
  const sowNow = $("sowNow");
  sowNow.textContent = "";
  $("nowTitle").textContent = `Plant now — ${monthName(now.getMonth())}, zone ${zone}`;
  if (!sow.length && !indoor.length) {
    sowNow.append(el("p", "muted", "Nothing in the starter dataset starts this month in your zone. Check the calendar below for next month."));
  }
  const makeChip = (crop, kind) => {
    const b = el("button", "chip", `${crop.name} · ${kind}`);
    b.type = "button";
    b.title = `Log a ${crop.name} planting dated today`;
    b.addEventListener("click", () => { addPlanting(crop.id, todayISO(), ""); $("garden").scrollIntoView({ behavior: "smooth" }); });
    return b;
  };
  sow.forEach((c) => sowNow.append(makeChip(c, "sow outside")));
  indoor.forEach((c) => sowNow.append(makeChip(c, "start indoors")));

  const attention = $("attention");
  attention.textContent = "";
  const items = [];
  for (const p of garden.plantings) {
    const crop = cropById[p.cropId];
    if (!crop) continue;
    const st = plantingStatus(p, crop, now);
    if (st.key === "harvest" || st.key === "past") items.push({ p, crop, st });
  }
  if (!items.length) {
    attention.append(el("p", "muted", "Nothing needs picking right now. Plantings in their growth phase will appear here when their harvest window opens."));
  }
  for (const { p, crop, st } of items) {
    const row = el("div", "attention-row");
    const left = el("span", null, `${crop.name} — planted ${fmt(new Date(p.datePlanted + "T12:00:00"))}: ${st.detail}`);
    const btn = el("button", "mini", "Log harvest");
    btn.type = "button";
    btn.addEventListener("click", () => { toggleHarvestForm(p.id); $("garden").scrollIntoView({ behavior: "smooth" }); });
    row.append(left, btn);
    attention.append(row);
  }
}

/* ---------- Calendar ---------- */
function renderCalendar() {
  const grid = $("calendarGrid");
  grid.textContent = "";
  const year = new Date().getFullYear();
  const nowM = new Date().getMonth();
  for (let m = 0; m < 12; m++) {
    const { sow, indoor } = cropsForMonth(CROPS, zone, year, m, frostOpts());
    const card = el("article", "month-card" + (m === nowM ? " current" : ""));
    const h = el("h3", null, monthName(m) + (m === nowM ? " · now" : ""));
    card.append(h);
    if (sow.length) {
      card.append(el("p", "cal-label", "Sow outside"));
      const ul = el("ul", "cal-list");
      sow.forEach((c) => ul.append(el("li", null, c.name)));
      card.append(ul);
    }
    if (indoor.length) {
      card.append(el("p", "cal-label", "Start indoors"));
      const ul = el("ul", "cal-list");
      indoor.forEach((c) => ul.append(el("li", null, c.name)));
      card.append(ul);
    }
    if (!sow.length && !indoor.length) card.append(el("p", "muted small", "—"));
    grid.append(card);
  }
}

/* ---------- Plantings ---------- */
function addPlanting(cropId, datePlanted, bed) {
  garden.plantings.push({ id: "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), cropId, datePlanted, bed: bed || "", notes: "" });
  // Use one seed unit when inventory has stock for this crop.
  const inv = seeds.find((s) => s.cropId === cropId && s.qty > 0);
  if (inv) { inv.qty -= 1; saveSeeds(); }
  save();
  renderAll();
}
function toggleHarvestForm(plantingId) {
  const form = document.querySelector(`[data-harvest-form="${plantingId}"]`);
  if (form) form.hidden = !form.hidden;
}

function renderPlantings() {
  const list = $("plantingsList");
  list.textContent = "";
  $("gardenEmpty").hidden = garden.plantings.length > 0;
  const sorted = [...garden.plantings].sort((a, b) => a.datePlanted.localeCompare(b.datePlanted));
  for (const p of sorted) {
    const crop = cropById[p.cropId];
    if (!crop) continue;
    const st = plantingStatus(p, crop, new Date());
    const card = el("article", "planting-card");
    const head = el("div", "planting-head");
    const title = el("h3", null, crop.name + (p.bed ? ` · ${p.bed}` : ""));
    const pill = el("span", "pill pill-" + st.key, st.label);
    head.append(title, pill);
    card.append(head);
    card.append(el("p", "muted", `Planted ${fmt(new Date(p.datePlanted + "T12:00:00"))} · ${st.detail}`));
    card.append(el("p", "muted small", `${crop.sun} · spacing ${crop.spacing}${crop.perennialNote ? " · " + crop.perennialNote : ""}`));
    const succ = successionDate(p, crop);
    if (succ) card.append(el("p", "tip-line", `Succession: sow the next batch around ${fmt(succ)}.`));
    const comp = (crop.companions || []).map((id) => cropById[id]?.name).filter(Boolean);
    if (comp.length) card.append(el("p", "tip-line", `Companion-friendly: ${comp.join(", ")}.`));
    const anti = (crop.antagonists || []).map((id) => cropById[id]?.name).filter(Boolean);
    if (anti.length) card.append(el("p", "tip-line", `Keep apart from: ${anti.join(", ")}.`));
    const rot = rotationConflict(garden.plantings, (id) => cropById[id], { ...p, family: crop.family });
    if (rot) {
      const pill = el("span", "pill pill-rot", "Rotation note");
      const note = el("p", "tip-line", `${rot.crop.name} (same ${crop.family} family) grew in “${p.bed}” ${rot.daysBefore} days ago. Many growers rotate families yearly to break soil-pest cycles.`);
      const row = el("div", "planting-head");
      row.append(pill);
      card.append(row, note);
    }

    const harvests = garden.harvests.filter((h) => h.plantingId === p.id);
    if (harvests.length) {
      const ul = el("ul", "harvest-list");
      for (const h of harvests) {
        const li = el("li", null, `${fmt(new Date(h.date + "T12:00:00"))} — ${h.amount} ${h.unit}`);
        const del = el("button", "mini danger", "Remove");
        del.type = "button";
        del.addEventListener("click", () => { garden.harvests = garden.harvests.filter((x) => x.id !== h.id); save(); renderAll(); });
        li.append(" ");
        li.append(del);
        ul.append(li);
      }
      card.append(ul);
    }

    const actions = el("div", "planting-actions");
    const logBtn = el("button", "mini", "Log harvest");
    logBtn.type = "button";
    logBtn.addEventListener("click", () => toggleHarvestForm(p.id));
    const delBtn = el("button", "mini danger", "Remove planting");
    delBtn.type = "button";
    delBtn.addEventListener("click", () => {
      if (!confirm(`Remove this ${crop.name} planting and its harvest log?`)) return;
      garden.plantings = garden.plantings.filter((x) => x.id !== p.id);
      garden.harvests = garden.harvests.filter((x) => x.plantingId !== p.id);
      save();
      renderAll();
    });
    actions.append(logBtn, delBtn);
    card.append(actions);

    const form = el("form", "harvest-form");
    form.hidden = true;
    form.setAttribute("data-harvest-form", p.id);
    const amt = el("input"); amt.type = "number"; amt.min = "0"; amt.step = "any"; amt.required = true; amt.placeholder = "Amount"; amt.setAttribute("aria-label", "Harvest amount");
    const unit = el("select"); unit.setAttribute("aria-label", "Harvest unit");
    ["pieces", "heads", "g", "kg", "bunches", "litres"].forEach((u) => { const o = el("option", null, u); o.value = u; if (u === crop.unit) o.selected = true; unit.append(o); });
    const date = el("input"); date.type = "date"; date.value = todayISO(); date.setAttribute("aria-label", "Harvest date");
    const add = el("button", "mini primary-mini", "Save harvest"); add.type = "submit";
    form.append(amt, unit, date, add);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const amount = Number(amt.value);
      if (!(amount > 0)) return;
      garden.harvests.push({ id: "h" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), plantingId: p.id, date: date.value || todayISO(), amount, unit: unit.value });
      save();
      renderAll();
    });
    const notesBox = el("div", "planting-notes");
    const notesTa = el("textarea");
    notesTa.value = p.notes || "";
    notesTa.placeholder = "Journal note (variety, weather, what worked…)";
    notesTa.rows = 2;
    notesTa.setAttribute("aria-label", `Journal note for ${crop.name}`);
    const notesBtn = el("button", "mini", "Save note");
    notesBtn.type = "button";
    notesBtn.addEventListener("click", () => { p.notes = notesTa.value.trim(); save(); notesBtn.textContent = "Saved ✓"; setTimeout(() => { notesBtn.textContent = "Save note"; }, 1600); });
    notesBox.append(notesTa, notesBtn);
    if (p.notes) card.append(el("p", "tip-line", `Note: ${p.notes}`));
    card.append(notesBox);
    card.append(form);
    list.append(card);
  }
}

/* ---------- Add-planting form ---------- */
function renderAddForm() {
  const sel = $("newCrop");
  sel.textContent = "";
  for (const c of [...CROPS].sort((a, b) => a.name.localeCompare(b.name))) {
    const o = el("option", null, c.name);
    o.value = c.id;
    sel.append(o);
  }
  $("newDate").value = todayISO();
}
$("addForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const cropId = $("newCrop").value;
  const date = $("newDate").value || todayISO();
  addPlanting(cropId, date, $("newBed").value.trim());
});

/* ---------- Export / import (lossless v2; v1 files still import) ---------- */
function validMD(v) {
  const m = /^(\d{2})-(\d{2})$/.exec(String(v || "").trim());
  if (!m) return false;
  const month = Number(m[1]); const day = Number(m[2]);
  if (month < 1 || month > 12 || day < 1) return false;
  const maxDay = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  return day <= maxDay;
}
$("exportBtn").addEventListener("click", () => {
  const data = { version: 2, exportedAt: new Date().toISOString(), zone, garden, seeds, frost: store.get("hos-frost", {}) };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = el("a");
  a.href = url;
  a.download = "harvestos-garden.json";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
});
$("importFile").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!data || !Array.isArray(data.garden?.plantings)) throw new Error("bad file");
    const kept = [];
    let skipped = 0;
    for (const p of data.garden.plantings) {
      if (p && typeof p === "object" && cropById[p.cropId] && typeof p.datePlanted === "string" && p.id) {
        kept.push({ id: String(p.id), cropId: p.cropId, datePlanted: p.datePlanted, bed: String(p.bed || ""), notes: String(p.notes || "") });
      } else skipped++;
    }
    const keptIds = new Set(kept.map((p) => p.id));
    const harvestsIn = Array.isArray(data.garden.harvests) ? data.garden.harvests : [];
    const keptHarvests = harvestsIn.filter((h) => h && keptIds.has(h.plantingId) && Number.isFinite(Number(h.amount)));
    garden = { plantings: kept, harvests: keptHarvests };
    if (ZONES.includes(data.zone)) { zone = data.zone; store.set("hos-zone", zone); }
    const parts = [`Garden imported: ${kept.length} planting(s) kept`];
    if (skipped) parts.push(`${skipped} skipped (unknown or malformed)`);
    if (harvestsIn.length - keptHarvests.length) parts.push(`${harvestsIn.length - keptHarvests.length} harvest record(s) skipped`);
    if (Array.isArray(data.seeds)) {
      const keptSeeds = data.seeds.filter((s) => s && typeof s === "object" && cropById[s.cropId]);
      seeds = keptSeeds.map((s) => ({ id: String(s.id || "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)), cropId: s.cropId, qty: Math.max(0, Number(s.qty) || 0), ...(typeof s.expiry === "string" && s.expiry ? { expiry: s.expiry } : {}) }));
      saveSeeds();
      parts.push(`seeds restored (${seeds.length})`);
    }
    if (data.frost && typeof data.frost === "object") {
      const o = {};
      if (validMD(data.frost.last)) o.last = data.frost.last;
      if (validMD(data.frost.first)) o.first = data.frost.first;
      store.set("hos-frost", o);
      parts.push("frost dates restored");
    }
    save();
    renderAll();
    $("importNote").textContent = parts.join("; ") + ".";
  } catch {
    $("importNote").textContent = "That file doesn't look like a HarvestOS export.";
  }
  e.target.value = "";
});

function renderAll() {
  renderZone();
  renderNow();
  renderCalendar();
  renderPlantings();
  renderSeeds();
  renderCropRef();
}
$("year").textContent = new Date().getFullYear();
renderAddForm();
renderAll();
// Deep link from Garden Geekery plant pages: ?crop=<id> preselects that crop
// in the add-planting form (validated against the known crop list).
const cropParam = new URLSearchParams(location.search).get("crop");
if (cropParam && cropById[cropParam]) {
  const sel = $("newCrop");
  if (sel) { sel.value = cropParam; sel.scrollIntoView({ behavior: "smooth", block: "center" }); }
}
/* HarvestOS S24: frost overrides, seed inventory, crop reference, weather. */
function initFrostOverrides() {
  const saved = store.get("hos-frost", {});
  const lastEl = $("frostLast"), firstEl = $("frostFirst"), note = $("frostNote");
  if (saved.last) lastEl.value = saved.last;
  if (saved.first) firstEl.value = saved.first;
  const valid = (v) => v.trim() === "" || validMD(v.trim());
  $("frostSave").addEventListener("click", () => {
    const last = lastEl.value.trim(), first = firstEl.value.trim();
    if (!valid(last) || !valid(first)) { note.textContent = "Use MM-DD format (e.g. 04-15)."; return; }
    const o = {};
    if (last) o.last = last;
    if (first) o.first = first;
    store.set("hos-frost", o);
    note.textContent = "Frost dates saved â€” calendar updated.";
    renderAll();
  });
  $("frostReset").addEventListener("click", () => {
    store.set("hos-frost", {});
    lastEl.value = ""; firstEl.value = "";
    note.textContent = "Reset to zone averages.";
    renderAll();
  });
}

function renderSeeds() {
  const list = $("seedsList");
  if (!list) return;
  list.textContent = "";
  $("seedsEmpty").hidden = seeds.length > 0;
  const today = todayISO();
  const sorted = [...seeds].sort((a, b) => (cropById[a.cropId]?.name || "").localeCompare(cropById[b.cropId]?.name || ""));
  for (const s of sorted) {
    const crop = cropById[s.cropId];
    if (!crop) continue;
    const card = el("article", "planting-card");
    const head = el("div", "planting-head");
    head.append(el("h3", null, crop.name));
    const flags = [];
    if (s.qty <= 0) flags.push(el("span", "pill pill-past", "Out of stock"));
    if (s.expiry && s.expiry < today) flags.push(el("span", "pill pill-rot", "Sow-by passed " + fmt(new Date(s.expiry + "T12:00:00"))));
    else if (s.expiry && s.expiry.slice(0, 7) >= today.slice(0, 7) && s.expiry <= today.slice(0, 4) + "-12-31") {
      const days = Math.round((new Date(s.expiry) - new Date(today)) / 86400000);
      if (days >= 0 && days <= 60) flags.push(el("span", "pill pill-rot", `Use within ${days}d`));
    }
    head.append(...flags);
    card.append(head);
    card.append(el("p", "muted", `${s.qty} unit(s) on hand${s.expiry ? " Â· sow by " + fmt(new Date(s.expiry + "T12:00:00")) : ""}`));
    const actions = el("div", "planting-actions");
    const minus = el("button", "mini", "âˆ’1"); minus.type = "button";
    minus.addEventListener("click", () => { s.qty = Math.max(0, s.qty - 1); saveSeeds(); renderSeeds(); });
    const plus = el("button", "mini", "+1"); plus.type = "button";
    plus.addEventListener("click", () => { s.qty += 1; saveSeeds(); renderSeeds(); });
    const del = el("button", "mini danger", "Remove"); del.type = "button";
    del.addEventListener("click", () => { seeds = seeds.filter((x) => x.id !== s.id); saveSeeds(); renderSeeds(); });
    actions.append(minus, plus, del);
    card.append(actions);
    list.append(card);
  }
}
function initSeeds() {
  const sel = $("seedCrop");
  if (!sel) return;
  sel.textContent = "";
  for (const c of [...CROPS].sort((a, b) => a.name.localeCompare(b.name))) {
    const o = el("option", null, c.name);
    o.value = c.id;
    sel.append(o);
  }
  $("seedForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const cropId = sel.value;
    const qty = Math.max(0, Number($("seedQty").value) || 0);
    const expiry = $("seedExpiry").value || "";
    const existing = seeds.find((s) => s.cropId === cropId && s.expiry === expiry);
    if (existing) existing.qty += qty;
    else seeds.push({ id: "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), cropId, qty, expiry });
    saveSeeds();
    renderSeeds();
    $("seedQty").value = "1";
    $("seedExpiry").value = "";
  });
}

function renderCropRef() {
  const grid = $("cropRef");
  if (!grid) return;
  grid.textContent = "";
  const year = new Date().getFullYear();
  const sorted = [...CROPS].sort((a, b) => a.name.localeCompare(b.name));
  for (const crop of sorted) {
    const card = el("article", "month-card");
    card.append(el("h3", null, crop.name));
    const meta = el("p", "muted small", `${crop.family || ""} Â· ${crop.sun} Â· spacing ${crop.spacing}`);
    card.append(meta);
    try {
      const [s, e] = sowWindow(crop, zone, year, frostOpts());
      card.append(el("p", "small", `Sow window ${year}: ${fmt(s)} â€“ ${fmt(e)}`));
    } catch {}
    const comp = (crop.companions || []).map((id) => cropById[id]?.name).filter(Boolean);
    if (comp.length) card.append(el("p", "small", `Companions: ${comp.join(", ")}`));
    const anti = (crop.antagonists || []).map((id) => cropById[id]?.name).filter(Boolean);
    if (anti.length) card.append(el("p", "small", `Avoid near: ${anti.join(", ")}`));
    if (crop.successionDays) card.append(el("p", "small", `Succession every ~${crop.successionDays} days`));
    card.append(el("p", "small muted", `Germination ${crop.germDays[0]}â€“${crop.germDays[1]}d Â· harvest ${crop.harvestDays[0]}â€“${crop.harvestDays[1]}d`));
    grid.append(card);
  }
}

async function loadWeather(lat, lon) {
  const status = $("weatherStatus");
  status.textContent = "Fetching forecastâ€¦";
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_min,temperature_2m_max,precipitation_probability_max&timezone=auto&forecast_days=7`;
  const r = await fetch(url);
  if (!r.ok) throw new Error("Weather service unavailable.");
  const j = await r.json();
  const days = (j.daily?.time || []).map((t, i) => ({
    date: t,
    min: j.daily.temperature_2m_min?.[i],
    max: j.daily.temperature_2m_max?.[i],
    precip: j.daily.precipitation_probability_max?.[i],
  }));
  store.set("hos-weather", { at: new Date().toISOString(), lat, lon, days });
  renderWeather(days, true);
}
function renderWeather(days, fresh) {
  const grid = $("weatherGrid");
  const status = $("weatherStatus");
  grid.textContent = "";
  const risk = frostRiskDays(days.map((d) => d.min));
  const hasTender = garden.plantings.some((p) => cropById[p.cropId]?.tender);
  if (risk.length && hasTender) {
    status.textContent = `Frost risk (${risk.length} night${risk.length > 1 ? "s" : ""} â‰¤2Â°C in next 7 days) â€” protect tender crops (tomato, pepper, cucumberâ€¦).`;
    status.className = "seed-flag-soon";
  } else if (risk.length) {
    status.textContent = `Frost possible on ${risk.length} upcoming night${risk.length > 1 ? "s" : ""} (â‰¤2Â°C). No tender crops currently planted.`;
    status.className = "";
  } else {
    status.textContent = fresh ? "No frost risk in the next 7 days." : "";
    status.className = "";
  }
  for (const d of days) {
    const card = el("article", "month-card wx-card");
    const date = new Date(d.date + "T12:00:00");
    card.append(el("p", "wx-day", date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })));
    card.append(el("p", "wx-temp", `${Math.round(d.min)}Â° â€“ ${Math.round(d.max)}Â°C`));
    card.append(el("p", "muted small", d.precip == null ? "Rain â€”" : `Rain ${Math.round(d.precip)}%`));
    if (Number.isFinite(d.min) && d.min <= 2) card.append(el("p", "small seed-flag-soon", "Frost risk"));
    grid.append(card);
  }
}
function initWeather() {
  const btn = $("weatherBtn");
  if (!btn) return;
  const cached = store.get("hos-weather", null);
  if (cached?.days?.length) renderWeather(cached.days, false);
  btn.addEventListener("click", () => {
    if (!("geolocation" in navigator)) { $("weatherStatus").textContent = "This browser has no geolocation â€” type coordinates above instead."; return; }
    $("weatherStatus").textContent = "Asking your browser for locationâ€¦";
    navigator.geolocation.getCurrentPosition(
      (pos) => { loadWeather(pos.coords.latitude, pos.coords.longitude).catch(() => { $("weatherStatus").textContent = "Forecast failed â€” check connection and retry."; }); },
      () => { $("weatherStatus").textContent = "Location permission denied â€” type coordinates above instead."; },
      { timeout: 10000 }
    );
  });
  $("weatherManualBtn").addEventListener("click", () => {
    const lat = Number($("wxLat").value), lon = Number($("wxLon").value);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) { $("weatherStatus").textContent = "Enter valid latitude and longitude."; return; }
    loadWeather(lat, lon).catch(() => { $("weatherStatus").textContent = "Forecast failed â€” check coordinates and connection."; });
  });
}

initFrostOverrides();
initSeeds();
initWeather();

/* Printable season plan: a summary header (print-only) with the frost dates
   actually in effect, followed by the garden, calendar, and seed sections
   (see @media print in styles.css). Filled from live state at print time so
   Ctrl+P gets the same summary as the button. */
function fillPrintSummary() {
  const box = $("printSummary");
  if (!box) return;
  const year = new Date().getFullYear();
  const ov = frostOpts().frostOverride || {};
  const last = frostDate(zone, year, LAST_FROST, ov.last);
  const first = frostDate(zone, year, FIRST_FROST, ov.first);
  box.textContent = "";
  const h = el("div", null, "HarvestOS — Season plan");
  h.style.fontSize = "18px"; h.style.fontWeight = "700";
  const line = (t) => el("div", null, t);
  const distinctCrops = new Set(garden.plantings.map((p) => p.cropId)).size;
  const seedUnits = seeds.reduce((n, s) => n + (Number(s.qty) || 0), 0);
  box.append(h,
    line(`USDA zone ${zone} · Last frost ${fmt(last)} · First frost ${fmt(first)}${ov.last || ov.first ? " (your frost overrides applied)" : " (zone averages)"}`),
    line(`${garden.plantings.length} planting(s) across ${distinctCrops} crop(s) · ${seedUnits} seed unit(s) on hand · Printed ${fmt(new Date())}`),
    line("Planning estimates from frost averages and typical crop timing — your microclimate wins. Data lives only on this device; export a JSON backup regularly."));
}
$("printBtn").addEventListener("click", () => { fillPrintSummary(); window.print(); });
window.addEventListener("beforeprint", fillPrintSummary);

