#!/usr/bin/env node
// EDNB (2026-12-01): Elastomeric Bearing Design Module, n of the Method B equations [AASHTO LRFD 10th Ed. Arts. 14.7.5.3.3, 14.7.5.4]: the interior
// layers + ½ per exterior (cover) layer equal to or greater than h_ri/2; not with bonded external plates (covers bonded on both faces); Method A
// and plain pads unchanged; the pre-2009 informational uplift step keeps n = n_int. Headless Chromium, file://, made-up pads:
//   circular D 13, h_ri 0.375, 4 interior layers, covers 0.25, θ_LL 0.0154, seat slope 0.005, owner AASHTO (θ_tol 0.005), Method B:
//   n = 4 + 0.5 + 0.5 = 5.0; γ_r,st = 0.375(13/0.375)²(0.0100/5.0) = 0.901; γ_r,cy = 1.388; restraint θ_s/n = 0.03695/5.0 = 0.00739 (D/C 1.067);
//   the worked n block and the substitutions on screen, the Report steps; covers 0.15 in → n 4; bonded plates → n 4; Method A → n 4 and the note.
//   node tests/smoke/edm-method-b-n.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const t0 = Date.now(); let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
const { b, p, errs } = await openPage(path.join(REPO, 'elastomeric_design_module.html'));
try {
  await p.waitForFunction(() => typeof S === 'object' && LAST && window.katex);
  const run = (o) => p.evaluate(async o => {
    S = defaultState(); S.owner = 'AASHTO'; S.padType = 'circRein'; S.method = o.m || 'B'; Object.assign(S.geom, { D: 13, hri: 0.375, nLayer: 4, cover: o.c || 0.25 });
    Object.assign(S.loads, { thetaLL: 0.0154, seatSlope: 0.005 }); Object.assign(S.tog, { rotTol: 0.005, combLimit: 5.0, hsMin: 0.0747, bonded: !!o.bonded }); S.ui.tab = 'tab-des'; EDR.on = false; recalc();
    await new Promise(z => setTimeout(z, 200));
    const tex = [...document.querySelectorAll('#tab-des .ktx')].map(k => k.dataset.tex).join(' | '), txt = document.getElementById('tab-des').innerText;
    return { nB: LAST.nB, st: LAST.strain, res: LAST.res, tex, txt, ke: document.querySelectorAll('#tab-des .katex-error').length, mj: JSON.stringify(edrModel()) }; }, o);
  let r = await run({});
  assert.equal(r.nB.nB, 5); assert.equal(r.nB.cq, true);
  near(r.st.gr_st, 0.375 * (13 / 0.375) ** 2 * 0.01 / 5, 1e-9, 'γ_r,st'); near(r.st.gr_cy, 0.375 * (13 / 0.375) ** 2 * 0.0154 / 5, 1e-9, 'γ_r,cy');
  near(r.res.lhs, (0.01 + 1.75 * 0.0154) / 5, 1e-12, 'θ_s/n'); near(r.res.dc, 1.0666, 5e-4, 'restraint D/C');
  for (const re of [/n = n_\{int\} \+ \\tfrac\{1\}\{2\}\\,N_\{cov\} = 4 \+ 0\.5 \+ 0\.5 = 5\.0/, /top cover: \} c = 0\.250 \; \\ge \; .*0\.188.*qualifies/, /\\dfrac\{0\.0100\}\{5\.0\} = 0\.901/, /\\dfrac\{0\.0154\}\{5\.0\} = 1\.388/, /\\dfrac\{0\.0370\}\{5\.0\} = 0\.00739/])
    assert.match(r.tex, re);
  assert.match(r.txt, /n for the Method B equations/); assert.equal(r.ke, 0);
  for (const id of ['rot.nint', 'rot.cov', 'rot.n']) assert.ok(r.mj.includes('"id":"' + id + '"'), 'Report step ' + id);
  assert.match(r.mj, /\\\\frac\{0\.0100\}\{5\.0\}/);
  ok(`Method B: n = 4 + ½ + ½ = 5; γ_r,st ${r.st.gr_st.toFixed(3)}, γ_r,cy ${r.st.gr_cy.toFixed(3)}, restraint D/C ${r.res.dc.toFixed(3)}; worked on screen and in the Report`);
  r = await run({ c: 0.15 }); assert.equal(r.nB.nB, 4); assert.match(r.tex, /does not qualify/);
  r = await run({ bonded: true }); assert.equal(r.nB.nB, 4); assert.match(r.tex, /bonded on both faces/);
  ok('covers 0.15 in < h_ri/2 → n = 4; bonded external plates → n = 4 (covers bonded on both faces)');
  r = await run({ m: 'A' }); assert.equal(r.nB.nB, 4); assert.equal(r.nB.mB, false); assert.match(r.txt, /older-edition \(pre-2009\) form, so the 10th Ed\. ½-per-cover increase of n is not applied/);
  assert.ok(!/n for the Method B equations/.test(r.txt));
  ok('Method A: n unchanged; the pre-2009 uplift step notes n = n_int');
  assert.deepEqual(errs, [], 'console errors');
  console.log(`edm-method-b-n: ${n} checks OK (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
} finally { await b.close(); }
