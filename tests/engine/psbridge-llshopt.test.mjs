// apps/ps-bridge LLSH-OPT (2026-12-22; fixlog/ps-bridge.md): the pier factors of a continuous unit (engine/lldf-pier.js: L = ½(L_1 + L_2), AASHTO LRFD
// 10th Ed. Table C4.6.2.2.1-1) also with a live-load distribution option of the Cross-section tab on (engine/lldf-opt.js). Made-up bridge, PCI BT-72.
//   1. The hand check: 80-110-80 ft, 5 girders at 9 ft, skew 30°, "Exterior not less than interior" on, interior girder of span 2.
//   2. An interior girder takes the same pier moment factors with either option on as with none; the shear factor for the reaction follows the option.
//   3. An exterior girder with "Exterior not less than interior": the pier factors = the larger of its own and the interior girder's, both at L_pier.
//   4. A simple span with an option on: no pier factors, as before.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge'), page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const W = loadShared(...[...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => path.join(APP, m[1])));   // the page's own scripts, in its order
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`);
function cell(opt, k, g, L) {
  const P = W.PSBModel.newProject(); P.spans.lengths = (L || [80, 110, 80]).slice(); if (P.spans.lengths.length > 1) P.spans.continuity = 'composite'; P.xs.skews = P.spans.lengths.concat(0).map(() => 30);
  if (opt) P.xs.lldf = opt; P.types = W.PSBBridge.newTypes(P); W.PSBBridge.syncSpans(P); W.PSBBridge.fill(P);
  const inp = W.PSBDesign.cellInputs(P, k, g); return { inp, R: W.PSBHoldDown.compute(inp) };
}
const EXT = { skewV: 'ext', extMin: false }, MIN = { skewV: 'all', extMin: true }, muN = R => R.checks.find(c => /^Neg flexure/.test(c.n)).v;

test('LLSH-OPT hand check: the pier factor with "Exterior not less than interior" on (span 2, interior girder)', () => {
  const { inp, R } = cell(MIN, 2, 3), q = R.pierDF.sides[0]; near(inp.S, 9, 1e-12, 'S'); near(R.df.Kg, 2229523, 1, 'K_g');
  const k = 2229523 / (12 * 95 * 512), gM = 0.075 + (9 / 9.5) ** 0.6 * (9 / 95) ** 0.2 * k ** 0.1, rM = 1 - 0.25 * k ** 0.25 * (9 / 95) ** 0.5 * Math.tan(Math.PI / 6) ** 1.5;
  near(gM, 0.7659, 5e-5, 'g_M2 by hand'); near(rM, 0.9528, 5e-5, 'r_M by hand'); near(q.dfmP, gM * rM, 1e-6, 'DF_M,pier'); near(q.dfmP, 0.7298, 5e-5, 'DF_M,pier');
  near(R.cont.MLLn, 0.72976 * 2004.05, 0.05, 'M_LL,n = DF_M,pier x M_LL,lane'); near(R.cont.MLLn, 1462.5, 0.05, 'M_LL,n');
  near(muN(R), 3388.8 + 1.75 * (1462.48 - 1412.96), 0.1, 'M_u at the pier: the value before + 1.75 of the difference');
  console.log(`  LLSH-OPT: DF_M ${R.dfm.toFixed(4)}, DF_M,pier ${q.dfmP.toFixed(4)}; M_LL,n ${(R.dfm * 2004.05).toFixed(1)} → ${R.cont.MLLn.toFixed(1)}; M_u,pier 3388.8 → ${muN(R).toFixed(1)} kip-ft`);
});

test('LLSH-OPT interior girders: the pier moment factors do not depend on the options; the reaction factor follows the shear skew option', () => {
  for (const k of [0, 2]) { const R0 = cell(null, k, 3).R;
    for (const o of [EXT, MIN]) { const R = cell(o, k, 3).R; assert.equal(R.pierDF.sides.length, R0.pierDF.sides.length);
      R.pierDF.sides.forEach((q, i) => { const p = R0.pierDF.sides[i]; near(q.dfmP, p.dfmP, 1e-12, 'DF_M,pier'); near(q.dfvP, o === EXT ? p.dfvRaw : p.dfvP, 1e-12, 'DF_V,pier'); });
      near(muN(R), muN(R0), 1e-9, 'M_u at the pier'); near(R.cont.MLLn, R0.cont.MLLn, 1e-9, 'M_LL,n');
      const E = W.PSBBearing.llEnds(cell(o, k, 3).inp, R), gP = R.pierDF.sides[R.pierDF.sides.length - 1].dfvP;   // the reaction at the right pier (dfvEnd: given where it differs from the span's; without c_V the interior shear factor has no L in it)
      if (o === MIN) assert.ok(E.dfvEnd, 'the reaction takes the pier factor'); near(E.dfvEnd ? E.dfvEnd[1] : R.dfv, gP, 1e-12, 'reaction factor'); } }
});

test('LLSH-OPT exterior girder, "Exterior not less than interior": the larger of the two girders\' factors at L_pier', () => {
  for (const [ke, ki] of [[1, 0], [3, 2]]) { const E0 = cell(null, ke, 1).R, I0 = cell(null, ki, 3).R, E = cell(MIN, ke, 1).R;
    E.pierDF.sides.forEach((q, i) => { near(q.dfmP, Math.max(E0.pierDF.sides[i].dfmP, I0.pierDF.sides[i].dfmP), 1e-12, 'DF_M,pier'); near(q.dfvP, Math.max(E0.pierDF.sides[i].dfvP, I0.pierDF.sides[i].dfvP), 1e-12, 'DF_V,pier'); }); }
});

test('LLSH-OPT a simple span with an option on: no pier factors', () => {
  for (const o of [EXT, MIN]) assert.equal(cell(o, 0, 3, [80]).R.pierDF, undefined);
});
