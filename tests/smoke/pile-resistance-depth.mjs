#!/usr/bin/env node
// Pile Designer.html, PDRD (2026-12-22, display only): the resistance-against-depth figure in Module 01 and in the Report (Figure 1-1), and the neutral
// plane diagram (Figure 1-2) when the neutral plane is computed. The values are checked by tests/engine/pile-resistance-depth.test.mjs.
//   node tests/smoke/pile-resistance-depth.mjs [--shot <dir>]
import assert from 'assert/strict';
import { openPile, CASE } from './pile-group-uplift.mjs';
const lay = (top, o) => ({ topDepth: top, phi: 30, k: 60, nh: 60, kh: 150, eps50: 0.02, su: 0, ...o }), SH = process.argv[2] === '--shot' ? process.argv[3] : null;
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const o = await openPile({ ...CASE, groupEnable: false, STL: 250, Tu: 0, solverLembed: 60, hpResMethod: 'dyn_qc', hpNP: 'show', hpNPQd: 120, hpNPTip: 30, loadCases: [{ name: 'Strength I', type: 'strength', STL: 250, Plat: 0, Mhead: 0 }],
  soilLayers: [lay(0, { type: 'clay', staticType: 'clay', Su: 0.5, alpha: 0.8, su: 500, gamma: 50 }), lay(30, { type: 'sand', staticType: 'sand', N60: 30, gamma: 60 })] }), p = o.p;
try {
  await o.tab('geo'); if (!(await p.$('[data-pdrd=module]'))) await o.module(/^01Geotechnical/);
  const s = await p.evaluate(() => { const m = document.querySelector('[data-pdrd=module]'); return { charts: m.querySelectorAll('svg[data-pdrd-plot]').length, lines: [...m.querySelectorAll('svg[data-pdrd-plot]')].map(v => v.querySelectorAll('polyline').length), t: m.innerText, bad: /NaN/.test(m.innerHTML) }; });
  assert.deepEqual([s.charts, s.lines, s.bad], [2, [2, 3], false]); assert.match(s.t, /toe modelled, 60\.0 ft/); assert.match(s.t, /STL 250 kip/); ok('Module 01: the neutral plane diagram and the resistance figure, no NaN');
  const v = await p.$$('[data-pdrd=module] svg[data-pdrd-plot]'); await v[1].scrollIntoViewIfNeeded(); const b = await v[1].boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height * 0.5); await p.waitForTimeout(200);
  const rd = await p.evaluate(() => [...document.querySelectorAll('[data-pdrd-read]')].pop().textContent); assert.match(rd, /^\d+\.\d ft: R\S* [\d,.]+; φR\S* [\d,.]+; R\S* [\d,.]+ kip$/); ok('pointer over the figure: ' + rd);
  if (SH) await (await p.$('[data-pdrd=module]')).screenshot({ path: SH + '/rd.png' });
  const r = await o.report(); assert.match(r.t, /Figure 1-1: resistance against depth/); assert.match(r.t, /Figure 1-2: neutral plane/); assert.equal(r.bad, 0);
  assert.equal(await p.evaluate(() => document.querySelectorAll('#pd-report-tab .rp-doc svg[data-pdrd-plot]').length), 2); ok('Report: Figures 1-1 and 1-2');
  if (SH) { const h = await p.$('#pd-report-tab .rp-doc svg[data-pdrd-plot]'); await h.screenshot({ path: SH + '/rd2.png' }); }
  assert.deepEqual(o.errs, []); console.log(`${n} checks passed`);
} finally { await o.b.close(); }
