/* HarvestOS frontend. All garden data lives in localStorage on this device. */
import { CROPS } from "/crops.js";
import { ZONES, sowWindow, indoorWindow, plantingStatus, cropsForMonth, monthName, fmt, addDays } from "/logic.js";

const $ = (id) => document.getElementById(id);
const store = {
  get(key, fallback) { try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} },
};
let zone = Number(store.get("hos-zone", 6));
if (!ZONES.includes(zone)) zone = 6;
let garden = store.get("hos-garden", { plantings: [], harvests: [] });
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
  const { sow, indoor } = cropsForMonth(CROPS, zone, now.getFullYear(), now.getMonth());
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
    const { sow, indoor } = cropsForMonth(CROPS, zone, year, m);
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

/* ---------- Export / import ---------- */
$("exportBtn").addEventListener("click", () => {
  const data = { exportedAt: new Date().toISOString(), zone, garden };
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
    garden = { plantings: data.garden.plantings, harvests: Array.isArray(data.garden.harvests) ? data.garden.harvests : [] };
    if (ZONES.includes(data.zone)) { zone = data.zone; store.set("hos-zone", zone); }
    save();
    renderAll();
    $("importNote").textContent = "Garden imported.";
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
}
$("year").textContent = new Date().getFullYear();
renderAddForm();
renderAll();
