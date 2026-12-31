#!/usr/bin/env node
// Pile Designer (apps/pile-designer), lateral basis (2026-12-31, PDLE / PDSL / PDLS), on the live page:
//   1. HP12x53, sand, 10 ft of scour, V = 5 kip: p-y moment 80.0 kip-ft (= a 10 ft stickup); 60.2 with "keep the overburden" ticked, and the box is saved only when ticked;
//   2. linear estimate: Module 02's M_max is the moment of the checks and of the active row of "Run all cases"; each service row has its own head deflection;
//   3. typed M_max: the service row is "not checked", on screen and in the Report; the hand-off sends it as null; 0 console errors.
//   node tests/smoke/pile-lateral-basis.mjs
import assert from 'assert/strict';
import { openPile } from './pile-group-uplift.mjs';
const sand = { topDepth: 0, type: 'sand', staticType: 'sand', N60: 20, gamma: 60, phi: 32, k: 60, nh: 60, kh: 150, su: 0, eps50: 0.02 };
const HP = { pileType: 'hpile', pdaRev: 10, hpPhiRev: 2, hpShape: 'HP12X53', hpD: 11.8, hpBf: 12, hpTf: 0.435, hpTw: 0.435, hpCapEmbed: 24, solverFree: 0, solverLembed: 70, scourDepth: 10, solverHead: 'free', hpSptBasis: 'N60', soilLayers: [sand],
  STL: 100, Plat: 5, activeCase: 0, loadCases: [{ name: 'S1', type: 'strength', STL: 100, Plat: 5, Mhead: 0 }, { name: 'Svc', type: 'service', STL: 70, Plat: 3, Mhead: 0 }] };
let n = 0; const ok = m => { n++; console.log('  ok  ', m); }, num = s => parseFloat(String(s).replace(/,/g, ''));
const run = async (o, p) => { await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /^Run all cases/.test(x.textContent.trim())); b.click(); }); await p.waitForFunction(() => [...document.querySelectorAll('tr')].some(t => /^Svc \(svc\)/.test(t.innerText)), null, { timeout: 60000 });
  return p.evaluate(() => [...document.querySelectorAll('tr')].filter(t => /^(S1|Svc \(svc\))\t/.test(t.innerText)).map(t => t.innerText.split('\t').map(x => x.trim()))); };
await Promise.all([
  (async () => { const o = await openPile({ ...HP, lateralSource: 'py' }), p = o.p; try {
    let r = await run(o, p); assert.equal(num(r[0][1]), 80); await p.evaluate(() => document.querySelector('input[aria-label="Keep the overburden above the scour line"]').click()); await p.waitForTimeout(2500);
    r = await run(o, p); assert.equal(num(r[0][1]), 60.2); const f = await p.evaluate(k => JSON.parse(localStorage.getItem(k)).scourKeepOB, o.KEY); assert.equal(f, true); ok('scour 10 ft: 80.0 kip-ft from the lowered ground line, 60.2 with the overburden kept');
    const rep = await o.report(); assert.ok(/still measured from the original grade/.test(rep.t), 'Report: scour option'); assert.equal(rep.bad, 0); assert.deepEqual(o.errs, []); ok('the Report states the option'); } finally { await o.b.close(); } })(),
  (async () => { const o = await openPile({ ...HP, lateralSource: 'solver' }), p = o.p; try {
    const r = await run(o, p); await o.tab('lat'); await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /^Expand all/.test(x.textContent.trim())); b.click(); }); await p.waitForTimeout(1000); const t = await o.all(), m = r[0][1]; assert.ok(num(m) > 40, m); assert.ok(num(r[0][2]) > num(r[1][2]) && num(r[1][2]) > 0, 'deflections'); assert.ok(t.includes('Keep ' + m + ' kip·ft as a typed Mmax'), 'Module 02 shows ' + m);
    const rep = await o.report(); const fl = (rep.t.match(/Flexure \(elastic\)[\d.]+ kip·ft([\d.]+) kip·ft/) || [])[1]; assert.equal(num(fl).toFixed(1), m, 'Report, flexure demand'); assert.equal(rep.bad, 0); assert.deepEqual(o.errs, []); ok('linear estimate: ' + m + ' kip-ft in Module 02, the case table and the Report check'); } finally { await o.b.close(); } })(),
  (async () => { const o = await openPile({ ...HP, lateralSource: 'input', Mmax: 44 }), p = o.p; try {
    const r = await run(o, p); assert.match(r[1][r[1].length - 1], /not checked/); assert.match(await p.evaluate(() => document.querySelector('[data-pdle="cases"]').textContent), /service cases are not checked/);
    const q = await p.evaluate(() => window.PileResultsXfer.build().p.cases.map(c => [c.py.source, c.checks.pass === null])); assert.deepEqual(q, [['entered', false], ['entered', true]]); assert.deepEqual(o.errs, []); ok('typed M_max: the service row is not checked'); } finally { await o.b.close(); } })()
]);
console.log(`${n} checks passed`);
