#!/usr/bin/env node
// EDSC (2026-12-01): Elastomeric Bearing Design Module (elastomeric_design_module.html), Geometry & Schematic tab, the pad schematic (display only).
// Headless Chromium, file://, made-up pads:
//   1. circular D 13, h_ri 0.375, 4 interior layers, covers 0.25, h_s 0.125, edge cover 0.25: n + 1 = 5 laminates, each inset by c_e at the
//      horizontal scale (both sides), elastomer body full width with vertical sides, laminate heights h_s and gaps h_ri at the vertical scale;
//      the dimension strings c, h_s, h_ri, c_e, total 2.625 and D; the caption states the vertical exaggeration; the Report figure is the same drawing.
//   2. rectangular 14 x 22, 5 layers: 6 laminates, plan L and W; 3. plain 9 x 14: no laminates, t = 0.500.
//   node tests/smoke/edm-schematic.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const t0 = Date.now(); let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
const { b, p, errs } = await openPage(path.join(REPO, 'elastomeric_design_module.html'), { vw: 390, vh: 900 });
try {
  await p.waitForFunction(() => typeof S === 'object' && LAST && window.katex);
  const run = (pt, geom, rpt) => p.evaluate(async ([pt, geom, rpt]) => {
    S = defaultState(); S.padType = pt; Object.assign(S.geom, geom); S.ui.tab = 'tab-in'; EDR.on = false; recalc();
    const sv = document.querySelector('#padSvg svg'), num = (e, a) => +e.getAttribute(a);
    const body = sv.querySelector('[data-edsc="body"]'), lams = [...sv.querySelectorAll('[data-edsc="lam"]')];
    const r = { k: EDSC.k, sx: EDSC.sx, sy: EDSC.sy, body: ['x', 'y', 'width', 'height'].map(a => num(body, a)), lams: lams.map(e => ['x', 'y', 'width', 'height'].map(a => num(e, a))),
      text: [...sv.querySelectorAll('text')].map(t => t.textContent), cap: document.querySelector('#padSvg').nextElementSibling.textContent,
      wide: sv.getBoundingClientRect().width <= document.getElementById('padSvg').clientWidth + 1, plan: !!sv.querySelector('[data-edsc="plan"]') };
    if (rpt) { EDR.on = true; renderAll(); await new Promise(z => setTimeout(z, 300)); const f = document.querySelector('#tab-rpt svg[data-edsc="svg"]');
      r.rpt = f ? f.querySelectorAll('[data-edsc="lam"]').length : -1; r.rptCap = /vertical scale exaggerated ×2\.08/.test(JSON.stringify(edrModel())); EDR.on = false; renderAll(); }
    return r; }, [pt, geom, rpt]);
  // 1. circular
  let r = await run('circRein', { D: 13, hri: 0.375, nLayer: 4, cover: 0.25, tSteel: 0.125, edge: 0.25 }, true);
  const [bx, by, bw, bh] = r.body;
  assert.equal(r.lams.length, 5, 'n + 1 laminates'); near(bw, 13 * r.sx, 0.02, 'body width = D'); near(bh, 2.625 * r.sy, 0.02, 'body height = total');
  r.lams.forEach(([x, y, w, h], i) => {
    near(x - bx, 0.25 * r.sx, 0.02, `laminate ${i + 1} inset left`); near(bx + bw - (x + w), 0.25 * r.sx, 0.02, `laminate ${i + 1} inset right`); near(h, 0.125 * r.sy, 0.02, `laminate ${i + 1} h_s`);
    near(y - by, 0.25 * r.sy + i * (0.125 + 0.375) * r.sy, 0.03, `laminate ${i + 1} position`); });
  near(by + bh - (r.lams[4][1] + r.lams[4][3]), 0.25 * r.sy, 0.02, 'bottom cover');
  const T = r.text.join(' | ');
  for (const re of [/c = 0\.250/, /hs = 0\.1250/, /hri = 0\.375/, /ce = 0\.250/, /total 2\.625/, /D = 13\.00/, /vertical scale exaggerated ×2\.08/]) assert.match(T, re);
  assert.match(r.cap, /vertical scale exaggerated ×2\.08 \(not to scale\)/); assert.ok(!/dimensions to scale/.test(r.cap)); assert.ok(r.wide, 'fits the 390 px page');
  assert.equal(r.rpt, 5, 'Report figure laminates'); assert.ok(r.rptCap, 'Report caption');
  ok(`circular D 13: 5 laminates inset 0.250 in each side, covers 0.250, h_s 0.125, h_ri 0.375, total 2.625; vertical ×${r.k.toFixed(2)} labelled; Report figure the same`);
  // 2. rectangular
  r = await run('rectRein', { L: 14, W: 22, hri: 0.375, nLayer: 5, cover: 0.25, tSteel: 0.1196, edge: 0.5 });
  assert.equal(r.lams.length, 6); near(r.lams[0][0] - r.body[0], 0.5 * r.sx, 0.02, 'inset 0.5'); assert.ok(r.plan);
  assert.match(r.text.join(' | '), /L = 14\.00 \(longitudinal\)/); assert.match(r.text.join(' | '), /W = 22\.00/);
  ok(`rectangular 14 x 22: 6 laminates, inset 0.500 in; plan L and W`);
  // 3. plain
  r = await run('plain', { L: 9, W: 14, hri: 0.5 });
  assert.equal(r.lams.length, 0); assert.match(r.text.join(' | '), /t = 0\.500/); near(r.body[3], 0.5 * r.sy, 0.02, 'plain thickness');
  ok('plain 9 x 14: no laminates, t = 0.500');
  assert.deepEqual(errs, [], 'console errors');
  console.log(`edm-schematic: ${n} checks OK (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
} finally { await b.close(); }
