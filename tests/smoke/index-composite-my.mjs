#!/usr/bin/env node
// index.html (MIDAS MCT generator), IXMY (2026-12-22): Composite zone, Mn+ <= 1.3RhMy (AASHTO LRFD 10th Ed. Eq. 6.10.7.1.2-3).
// The FHWA-NHI-15-058 positive section (see tests/engine/index-published.test.mjs) on a 2 x 120 ft model with the synthetic rows of index-report.mjs:
//   - a zone saved before the inputs existed: Mn+ 7535.4 as before, and the zone card, the rating banner and the Report say the limit isn't checked;
//   - the span type and the staged moments typed on the card: Mn+ 6080.0, worked on the card and in the Report, and C and RF of the rating follow it;
//   - "Simple span": 7535.4 and no warning; the new fields are saved with the zone and survive a reload;
//   - the MCT text holds no capacity: it is the same in every case.
//   node tests/smoke/index-composite-my.mjs [--file index.html]
import path from 'path';
import assert from 'assert/strict';
import { CASES, open, step, subTab } from './index-report.mjs';
import { REPO } from '../lib.mjs';
const i = process.argv.indexOf('--file'), FILE = path.resolve(i > 0 ? process.argv[i + 1] : path.join(REPO, 'index.html'));
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
CASES.my = { ...CASES.lfr, cfg: { ...CASES.lfr.cfg, spans: [120, 120], sectionZones: [{ id: 'z0', startX: 0, endX: 240, type: 'catalog', name: 'W27X94' }],
  rating: { ...CASES.lfr.cfg.rating, method: 'LRFR', level: 'Inventory' } }, scale: 6,
  zones: [{ id: 'cc', startX: 0, endX: 240, type: 'composite', MnPos: 500, MnNeg: 500, Vn: 150, Fy: 50, ZxPos: 0, ZxNeg: 0, Aw: 0, SxPos: 0, SxNeg: 0, aremaComps: null, outToOut: 42,
    fc: 4, bEff: 117, ts: 8, th: 2.75, d: 55.625, tw: 0.5, bfTop: 14, tfTop: 0.75, bfBot: 14, tfBot: 0.875, Lb: 20 }] };
const o = await open(FILE, 'my'), p = o.p;
const card = () => p.evaluate(() => { const d = document.querySelector('[data-ixmy]').parentElement.parentElement; d.querySelectorAll('details').forEach(e => { e.open = true; }); return d.innerText; });
const all = () => p.evaluate(() => document.querySelector('#root').innerText);
const zone = () => p.evaluate(() => JSON.parse(localStorage.getItem('mct_cap_zones_v1'))[0]);
const mct = () => p.evaluate(() => generateMCT(JSON.parse(localStorage.getItem('mct_cfg_v3'))));
const model = async () => { await step(p, 'Report'); await p.waitForTimeout(2000);
  return p.evaluate(() => ({ cz: JSON.stringify(window.IDRP.model.sections.find(s => s.title === 'Capacity zones')), all: JSON.stringify(window.IDRP.model) })); };
const go = async () => { await step(p, 'AASHTO Rating'); await subTab(p, 'Inputs & Setup'); };
const type = async (f, v) => { await p.fill(`[data-ixmy] [data-f="${f}"]`, String(v)); await p.waitForTimeout(120); };
try {
  const m0 = await mct();
  await go(); let t = await card(), a = await all();
  assert.match(t, /Mn⁺ = 7535\.4 ft·k/); assert.match(t, /has NOT been checked.*If the span is continuous, Mn⁺ = 7535\.4 ft·k may be too high/s); assert.match(t, /this model has 2 spans/);
  assert.equal((a.match(/has NOT been checked/g) || []).length, 2, 'banner and card'); assert.match(a, /Zone 1: Mn⁺: the continuous-span limit/);
  let r = await model(); assert.ok(r.cz.includes('M_n+ = 7535.4 kip-ft') && r.cz.includes('has NOT been checked'));
  const rf0 = r.all; ok('zone without the new fields: Mn+ 7535.4 ft·k as before; card, rating banner and Report say the limit has not been checked');
  await go(); await p.selectOption('[data-ixmy] select', 'cont'); await p.waitForTimeout(200);
  assert.match(await card(), /This is a continuous span, so Mn⁺ = 7535\.4 ft·k may be too high/);
  for (const [f, v] of [['myDC1', 1208], ['myDC2', 192], ['myDW', 233]]) await type(f, v);
  t = await card(); a = await all();
  assert.match(t, /Mn⁺ = 6080\.0 ft·k/); assert.match(t, /1\.3×1\.0×4676\.9 = 6080\.0 ft·k; Mn⁺ = min\(7535\.4, 6080\.0\) = 6080\.0 ft·k/); assert.match(t, /S_ST = 1316\.2 in³ bottom/);
  assert.ok(!/has NOT been checked/.test(a)); assert.match(a, /M\+:6080/);
  ok('continuous span with M_DC1 1208, M_DC2 192, M_DW 233 ft·k typed: Mn+ 6080.0 ft·k (FHWA-NHI-15-058), worked on the card; no warning');
  r = await model(); assert.ok(r.cz.includes('M_n+ = 6080.0 kip-ft') && r.cz.includes('M_y = min(M_yc, M_yt) = 4676.9') && !r.cz.includes('7535.4 kip-ft'));
  assert.ok(r.all !== rf0 && /6080/.test(r.all.replace(r.cz, '')), 'the rating sections use the limited value'); ok('Report: the zone, its worked lines and the worked rating use 6080.0');
  assert.deepEqual((({ posSpan, myDC1, myDC2, myDW }) => ({ posSpan, myDC1, myDC2, myDW }))(await zone()), { posSpan: 'cont', myDC1: 1208, myDC2: 192, myDW: 233 });
  await p.reload(); await p.waitForFunction(() => document.querySelector('button[data-sp]') && typeof generateMCT === 'function', null, { timeout: 180000 }); await p.waitForTimeout(1200);
  await go(); t = await card(); assert.match(t, /Mn⁺ = 6080\.0 ft·k/); ok('saved with the zone and kept over a reload');
  await p.selectOption('[data-ixmy] select', 'simple'); await p.waitForTimeout(200); t = await card();
  assert.match(t, /Mn⁺ = 7535\.4 ft·k/); assert.match(t, /simple span, the 1\.3·Rh·My limit of Eq\. 6\.10\.7\.1\.2-3 does not apply/); assert.ok(!/NOT been checked/.test(await all()));
  assert.equal(await mct(), m0); assert.ok(!/7535|6080/.test(m0)); ok('simple span: 7535.4, no warning; the MCT text holds no capacity and is unchanged');
  assert.deepEqual(o.errs, []); console.log(`${n} checks passed`);
} finally { await o.b.close(); }
