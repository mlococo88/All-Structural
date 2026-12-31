#!/usr/bin/env node
// Pile Designer (apps/pile-designer), options of 2026-12-24 (PDMG, PDHW) and the case table (PDRC), on screen and in the Report.
//   micropile: "Marginal ground" ticked: Modules 01, 09 and 11 and the Report use and show 0.80 x the table factor; saved with the project; a changed
//     resistance factor clears the "Run all cases" table;
//   H-pile: "Add the pile's own weight" ticked: Module 01, Module 11, the figure, the case table and the Report use STL + gamma_DC W; off: field not written.
//   node tests/smoke/pile-options.mjs
import assert from 'assert/strict';
import { openPile, CASE } from './pile-group-uplift.mjs';
const clay = [{ topDepth: 0, type: 'clay', staticType: 'clay', Su: 1.2, su: 1200, alpha: 0.8, gamma: 120, eps50: 0.01, k: 100, kh: 150, nh: 60, phi: 0 }];
const tick = (o, l) => o.p.evaluate(x => document.querySelector(`input[aria-label="${x}"]`).click(), l).then(() => o.p.waitForTimeout(1200));
const saved = (o, k) => o.p.evaluate(([q, f]) => JSON.parse(localStorage.getItem(q))[f], [o.KEY, k]);
const rows = o => o.p.evaluate(() => [...document.querySelectorAll('tr')].map(r => r.textContent).filter(t => /^Str A.*[✓✗]$/.test(t)).join(' | '));
const runAll = async o => { await o.p.evaluate(() => [...document.querySelectorAll('button')].find(b => /^Run all cases/.test(b.textContent.trim())).click()); await o.p.waitForFunction(() => [...document.querySelectorAll('tr')].some(r => /^Str A.*[✓✗]$/.test(r.textContent)), null, { timeout: 60000 }); await o.p.waitForTimeout(500); };
// the page as rendered (openPile's all() also returns the text of the scripts), and the unknown commands KaTeX prints in red
const txt = o => o.p.evaluate(() => document.getElementById('root').textContent);
const red = o => o.p.evaluate(() => [...document.querySelectorAll('.katex *')].filter(e => getComputedStyle(e).color === 'rgb(204, 0, 0)').map(e => e.textContent).join(' '));
const group = async o => { await o.tab('group'); if (!/Evaluate group effects/.test(await txt(o))) await o.module(/^11Group Effects/); assert.match(await txt(o), /Evaluate group effects/); };
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };

async function micropile() {
  const o = await openPile({ pileType: 'micropile', pdaRev: 9, groupEnable: true, groupNrows: 2, groupNcols: 3, groupSpacingIn: 42, STL: 40, Tu: 20, soilLayers: clay, loadCases: [{ name: 'Str A', type: 'strength', STL: 40, Plat: 3, Mhead: 0 }], activeCase: 0 });
  try {
    assert.equal(await o.p.$('[data-pdmg]'), null); assert.equal(await saved(o, 'mpMarginal'), undefined); ok('micropile, option off: no note, field not written');
    await runAll(o); const before = await rows(o); assert.ok(before);
    await tick(o, 'Marginal ground'); assert.equal(await rows(o), ''); ok('the option clears the case table');
    const t = await txt(o); assert.match(t, /φgeo = 0\.80 × 0\.70 = 0\.56, φup = 0\.80 × 0\.60 = 0\.48/); assert.equal(await saved(o, 'mpMarginal'), true); ok('panel: the factors used; saved');
    if (!await o.p.$('[data-pdmg]')) await o.module(/^01Geotechnical/); assert.match(await o.p.$eval('[data-pdmg]', e => e.textContent), /20 % lower.*group block failure 0\.80 × 0\.60 = 0\.48/); ok('Module 01 states the assumption');
    const r = await o.report(); assert.match(r.t, /Resistance factor, marginal ground/); assert.match(r.t, /φ = 0\.60 × 0\.80, marginal ground/); assert.match(r.t, /Marginal ground, 20 % lower φ/); assert.equal(r.bad, 0); ok('Report: factor worked, group block, input row');
    await group(o); assert.match(await txt(o), /φ_?ug = 0\.40 \(Table 10\.5\.5\.2\.5-1, 0\.50 × 0\.80 for marginal ground/); assert.equal(await red(o), ''); ok('Module 11: group uplift at 0.40; no equation with an unknown symbol');
    await runAll(o); const b2 = await rows(o); assert.notEqual(b2, before); assert.ok(b2);
    await o.p.evaluate(() => { const L = [...document.querySelectorAll('label')].find(l => /^φgeo/.test(l.textContent.trim())) || [...document.querySelectorAll('.relative')].find(l => /^φgeo/.test(l.textContent.trim())), i = L.querySelector('input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, '0.55'); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); i.blur(); }); await o.p.waitForTimeout(1200);
    assert.equal(await saved(o, 'phiGeo'), 0.55); assert.equal(await rows(o), ''); ok('PDRC: a changed resistance factor clears the case table');
    assert.deepEqual(o.errs, []);
  } finally { await o.b.close(); }
}
async function hpile() {
  const o = await openPile({ ...CASE, hpShape: 'HP14X117', solverLembed: 60, STL: 300, Tu: 0, hpResMethod: 'dyn_qc', soilLayers: clay, loadCases: [{ name: 'Str A', type: 'strength', STL: 300, Plat: 5, Mhead: 0 }] });
  try {
    await o.module(/^01Geotechnical/); assert.match(await o.p.$eval('[data-pdhw]', e => e.textContent), /own weight is not added/); assert.equal(await saved(o, 'hpSelfWt'), undefined); ok('H-pile, option off: stated, field not written');
    await tick(o, "Add the pile's own weight"); let t = await txt(o); assert.match(t, /W = 7\.02 kip; load on the soil STL \+ γ_?DC W = 300\.0 \+ 1\.25 × 7\.02 = 308\.8 kip/); assert.equal(await saved(o, 'hpSelfWt'), true); ok('panel: W = 7.02 kip, load on the soil 308.8 kip');
    assert.match(await o.p.$eval('[data-pdhw]', e => e.textContent), /structural checks use STL/); assert.match(t, /STL \+ γ_?DC W 309 kip \(factored\)/); ok('Module 01 states the assumption; the figure line follows');
    const r = await o.report(); assert.match(r.t, /Pile weight, nominal section, pile head to toe/); assert.match(r.t, /Factored load on the soil/); assert.match(r.t, /Pile weight added to the load on the soil/); assert.equal(r.bad, 0); ok('Report: weight and load worked, input row');
    await group(o); assert.equal(await red(o), ''); t = await txt(o); assert.match(t, /The load per pile includes the pile weight/); assert.match(t, /group demand, \(STL \+ γ_?DC W\) × n\./); ok('Module 11: per pile and block against STL + γ_DC W');
    await runAll(o); const F = await o.p.evaluate(() => { return window.PileResultsXfer.build().p.geotechnical.field; });
    assert.ok(Math.abs(F.RnReq - (300 + 1.25 * 0.49 * 34.4 / 144 * 60) / 0.65) < 0.2, String(F.RnReq)); assert.match(F.basis, /includes the factored pile weight, W = 7\.02 kip/); ok('hand-off: required R_n = (300 + 8.78)/0.65 = 475.0 kip');
    assert.deepEqual(o.errs, []);
  } finally { await o.b.close(); }
}
await Promise.all([micropile(), hpile()]); console.log(`${n} checks passed`);
