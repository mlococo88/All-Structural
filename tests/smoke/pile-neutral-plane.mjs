#!/usr/bin/env node
// Pile Designer (apps/pile-designer), PDNP (2026-12-22): the optional neutral plane and drag load (AASHTO LRFD 10th Ed. Arts. 3.11.8, 10.7.3.7) on screen and in the Report.
//   1. H-pile without the option: no neutral plane in Module 01;
//   2. "Compute and use" chosen, Q_d 120 kip and 30 % of the tip typed: z_NP 32.56 ft and DR 65.6 kip (tests/engine/pile-neutral-plane.test.mjs), worked in
//      Module 01 with the load / resistance table; Module 03 takes the DR; the Report has the steps and the table; the choice is saved; 0 console errors.
//   node tests/smoke/pile-neutral-plane.mjs
import assert from 'assert/strict';
import { openPile, CASE } from './pile-group-uplift.mjs';
const lay = (top, o) => ({ topDepth: top, phi: 30, k: 60, nh: 60, kh: 150, eps50: 0.02, su: 0, ...o });
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const o = await openPile({ ...CASE, groupEnable: false, STL: 250, Tu: 0, solverLembed: 60, loadCases: [{ name: 'Strength I', type: 'strength', STL: 250, Plat: 0, Mhead: 0 }],
  soilLayers: [lay(0, { type: 'clay', staticType: 'clay', Su: 0.5, alpha: 0.8, su: 500, gamma: 50 }), lay(30, { type: 'sand', staticType: 'sand', N60: 30, gamma: 60 })] }), p = o.p;
const put = async (l, v) => { await p.evaluate(([l, v]) => { const f = [...document.querySelectorAll('[data-pdnp=in] label, [data-pdnp=in] div')].filter(x => x.textContent.startsWith(l) && x.querySelector('input[type=number]')).pop(), i = f.querySelector('input[type=number]');
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, String(v)); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); }, [l, v]); await p.waitForTimeout(700); };
try {
  await o.tab('geo'); await o.module(/^01Geotechnical/); assert.equal(await p.$('[data-pdnp=out]'), null); ok('without the option: nothing in Module 01');
  await p.evaluate(() => { const s = document.querySelector('select[aria-label="Neutral plane"]'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, 'use'); s.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(900);
  await put('Permanent load', 120); await put('Tip mobilized', 30);
  if (!(await p.$('[data-pdnp=out]'))) await o.module(/^01Geotechnical/);
  let t = await p.evaluate(() => document.querySelector('[data-pdnp=out]').innerText); assert.match(t, /= 65\.6 kip → z = 32\.56 ft/); assert.match(t, /neutral plane/); assert.match(t, /is used in Module 03/);
  assert.match(await p.evaluate(() => document.querySelector('[data-pdnp=in]').innerText), /Neutral plane 32\.6 ft below grade; DR = 65\.6 kip per pile \(used\)/); ok('chosen and typed: z_NP 32.56 ft, DR 65.6 kip, worked in Module 01');
  if (process.argv[2] === '--shot') { await (await p.$('[data-pdnp=out]')).screenshot({ path: process.argv[3] }); }
  assert.match(await o.all(), /Axial \+ drag load/); await o.tab('struct'); await o.module(/^03Structural Axial/); assert.match(await o.all(), /computed: neutral plane at 32\.6 ft, worked in Module 01/); ok('Module 03: STL + 1.10 DR with the computed DR');
  const r = await o.report(); assert.match(r.t, /Neutral plane and drag load/); assert.match(r.t, /Neutral plane: nominal load and resistance along the pile/); assert.equal(r.bad, 0); ok('Report: steps, table and notes, no unresolved text');
  const f = await p.evaluate(k => { const v = JSON.parse(localStorage.getItem(k)); return [v.hpNP, v.hpNPQd, v.hpNPTip, 'hpNPRigid' in v]; }, o.KEY); assert.deepEqual(f, ['use', 120, 30, false]); ok('saved; untouched fields not written');
  assert.deepEqual(o.errs, []); console.log(`${n} checks passed`);
} finally { await o.b.close(); }
