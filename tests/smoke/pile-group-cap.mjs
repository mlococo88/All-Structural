#!/usr/bin/env node
// Pile Designer (apps/pile-designer), axial, group and cap review of 2026-12-31 (fix log: PDGB, PDLP, PDPD, PDKL, PDCF), on screen and in the Report.
//   1. a listed group with a compression and an uplift side: two rows for the case, the listed-pile layout, spacing minimum, punching and CFST notes;
//   2. a fixed head with too little embedment and KL/r above 120: both listed as NG in the summary and the report. 0 console errors, no unresolved text.
//   node tests/smoke/pile-group-cap.mjs
import assert from 'assert/strict';
import { openPile } from './pile-group-uplift.mjs';
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const G = { pileType: 'micropile', pdaRev: 11, groupEnable: true, groupNrows: 3, groupNcols: 3, groupSpacingIn: 48, capEmbed: 12, he1: 1, cfstEnable: true, fcGrout: 6500, groupPushAuto: true,
  loadPoints: [{ id: 1, name: 'L', x: 3, y: 3, z: 0 }], groupCases: [{ id: 1, name: 'S1', type: 'strength', mags: { 1: { P: 270, Vx: 0, Vy: 0, Mx: 0, My: 1200 } } }],
  groupPiles: [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 6, y: 0 }, { x: 0, y: 4 }, { x: 6, y: 4 }] };
let o = await openPile(G);
try {
  const app = () => o.p.evaluate(() => document.querySelector('#root').textContent), expand = async () => { await o.p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(q => /^Expand all$/.test(q.textContent.trim())); if (b) b.click(); }); await o.p.waitForTimeout(1000); };
  let t = await app(); assert.match(t, /Group ▦ S1 · P5/); assert.match(t, /Group ▦ S1 · P1 \(uplift\)/); ok('one case, two rows: compression and uplift');
  t = ''; for (const id of ['geo', 'struct', 'cap', 'group']) { await o.tab(id); await expand(); t += await app(); }   // PDSP: each on its own tab (the hidden print report that held them all is no longer on the page)
  assert.match(t, /5 listed piles, outer piles 6\.00 × 4\.00 ft apart \(x × y\), smallest spacing = 5\.1× .*\(36\.0 in, P1–P2\)/); assert.match(t, /Listed piles: the axial group checks use/); assert.match(t, /max\(30 in, 3D\).* provided 36\.0 in\./); assert.match(t, /most uplifted pile P1 \(-77\.5 kip\) in a second row/); ok('Module 11: listed layout, notes');
  assert.match(t, /Shear depth: h and de are the concrete above the pile head/); assert.match(t, /Ls = pile head above grade \+ design scour/); ok('Modules 05b and 07: assumptions stated');
  const r = await o.report(); assert.equal(r.bad, 0); assert.match(r.t, /5 listed piles, outer piles/); assert.match(r.t, /most uplifted pile P1/); assert.match(r.t, /Concrete above the pile head/); assert.match(r.t, /Column length\. /); assert.match(r.t, /Euler load/); assert.match(r.t, /Slenderness KL\/r \(unsupported length\)/); ok('Report: the same, worked');
  assert.deepEqual(o.errs, []);
} finally { await o.b.close(); }
o = await openPile({ pileType: 'micropile', pdaRev: 11, solverHead: 'fixed', capEmbed: 6, solverFree: 15, Lcased: 30, loadCases: [{ name: 'S', type: 'strength', STL: 20, Plat: 0, Mhead: 0 }], activeCase: 0 });
try {
  const t = await o.p.evaluate(() => document.querySelector('#root').textContent); assert.match(t, /Slenderness KL\/r2\d\d, limit 120NG/); assert.match(t, /Head fixity embedmentprovided 6\.0 in, required 14\.0 inNG/); ok('KL/r and head fixity are NG in the summary');
  const r = await o.report(); assert.equal(r.bad, 0); assert.match(r.t, /Slenderness KL\/r \(unsupported length\)120\.0217\.7/); ok('Report: KL/r row'); assert.deepEqual(o.errs, []);
} finally { await o.b.close(); }
console.log(`${n} checks passed`);
