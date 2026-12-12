import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sowWindow, indoorWindow, plantingStatus, cropsForMonth, frostDate, LAST_FROST, FIRST_FROST } from '../public/logic.js';
import { CROPS } from '../public/crops.js';

const byId = Object.fromEntries(CROPS.map((c) => [c.id, c]));
const iso = (d) => d.toISOString().slice(0, 10);

test('frost anchors per zone', () => {
  assert.equal(iso(frostDate(6, 2026, LAST_FROST)), '2026-04-01');
  assert.equal(iso(frostDate(3, 2026, LAST_FROST)), '2026-05-10');
  assert.equal(iso(frostDate(5, 2026, FIRST_FROST)), '2026-10-15');
  assert.equal(iso(frostDate(12, 2026, FIRST_FROST)), '2027-01-05'); // wraps into next year
});

test('tomato transplant window follows last frost (zone 6)', () => {
  const [s, e] = sowWindow(byId.tomato, 6, 2026);
  assert.equal(iso(s), '2026-04-01');
  assert.equal(iso(e), '2026-04-15');
  const [is2, ie] = indoorWindow(byId.tomato, 6, 2026);
  assert.equal(iso(is2), '2026-02-04'); // 8 weeks before Apr 1
  assert.equal(iso(ie), '2026-02-18');
});

test('garlic plants in autumn before first frost', () => {
  const [s, e] = sowWindow(byId.garlic, 5, 2026);
  assert.equal(iso(s), '2026-09-03'); // 6w before Oct 15
  assert.equal(iso(e), '2026-09-17'); // 4w before
});

test('planting status walks germinating → growing → harvest → past', () => {
  const p = { datePlanted: '2026-04-01' };
  assert.equal(plantingStatus(p, byId.tomato, new Date(2026, 3, 3)).key, 'germinating');
  assert.equal(plantingStatus(p, byId.tomato, new Date(2026, 4, 15)).key, 'growing');
  assert.equal(plantingStatus(p, byId.tomato, new Date(2026, 5, 20)).key, 'harvest'); // +70d = Jun 10
  assert.equal(plantingStatus(p, byId.tomato, new Date(2026, 8, 1)).key, 'past'); // +90d = Jun 30
});

test('cropsForMonth: peas sow in March zone 6, not April', () => {
  const mar = cropsForMonth(CROPS, 6, 2026, 2);
  const apr = cropsForMonth(CROPS, 6, 2026, 3);
  assert.ok(mar.sow.some((c) => c.id === 'peas'));
  assert.ok(!apr.sow.some((c) => c.id === 'peas'));
  assert.ok(apr.sow.some((c) => c.id === 'tomato'));
  assert.ok(apr.indoor.some((c) => c.id === 'kale') === false); // kale indoor window ends mid-Feb
});

test('dataset sanity: every crop has windows, units, sun guidance', () => {
  assert.ok(CROPS.length >= 20);
  for (const c of CROPS) {
    assert.ok(c.id && c.name && c.sun && c.spacing, c.id);
    assert.ok(Array.isArray(c.germDays) && c.germDays[0] < c.germDays[1], c.id);
    assert.ok(Array.isArray(c.harvestDays) && c.harvestDays[0] < c.harvestDays[1], c.id);
    assert.ok(c.season === 'spring' || c.season === 'fall', c.id);
  }
});
