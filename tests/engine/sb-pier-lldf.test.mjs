// SHLL-1 (2026-12-17; pending/steel-bridge.md note "CTBC", engineer 2026-12-17: only the negative moment and the interior reaction take the
// average span): Steel Bridge (apps/steel-bridge/engine/analysis.js llWith, gVsup). AASHTO LRFD 10th Ed. Table C4.6.2.2.1-1.
//   1. Positive LL+IM moment inside a pier region: the span's g_M (before: the pier's g_M at L = ½(L₁ + L₂)). Negative moment: unchanged.
//   2. LL+IM reaction at an interior support: the pier region's g_V at L = ½(L₁ + L₂) (before: the larger g_V of the two adjacent spans).
// Hand check: the built-in example (110 + 140 + 110 ft, continuous, girder type 1 on its design line G2, interior), 30° skew at every support.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const W = loadShared('units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', ...['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/rating.js'].map(E));
const M = W.SBDModel, A = W.SBDAnalysis;
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
const run = sk => { const P = M.defaultProject(); if (sk) P.xs.skews = [sk, sk, sk, sk]; const R = A.analyzeGirder(P, 0); assert.ok(!(R.errors || []).length, (R.errors || [])[0]); return { P, R }; };
const spanAt = (R, i) => { const x = R.x[i]; let k = 0; while (k < R.sup.length - 2 && x > R.sup[k + 1] + 1e-9) k++; return k; };

test('SHLL-1: positive moment in the pier region takes the span g_M; negative moment the pier g_M (no skew)', () => {
  const { R } = run(0); assert.ok(R.cont);
  near(R.df.spans[0].gM, 0.7080, 5e-5, 'g_M span 1'); near(R.df.spans[1].gM, 0.6639, 5e-5, 'g_M span 2'); near(R.df.piers[0].gM, 0.7156, 5e-5, 'g_M pier 1 (L = 125 ft)');
  let n = 0; R.x.forEach((x, i) => { const k = spanAt(R, i);
    assert.equal(R.ll.gM[i], R.df.spans[k].gM, `g_M⁺ at ${x}`); near(R.ll.Mpos[i], R.df.spans[k].gM * R.ll.perLane.Mmax[i], 1e-9, `M⁺ at ${x}`);
    if (R.dfRegion[i] >= 1) { n++; assert.equal(R.ll.gMn[i], R.df.piers[R.dfRegion[i] - 1].gM, `g_M⁻ at ${x}`); } else assert.equal(R.ll.gMn[i], R.df.spans[k].gM);
    near(R.ll.Mneg[i], R.ll.gMn[i] * R.ll.perLane.Mmin[i], 1e-9, `M⁻ at ${x}`); });
  assert.ok(n > 10, 'pier-region stations');
  // x = 130 ft (span 2, pier region 1): before 0.7156 × 776.4 = 555.6 kip-ft; after 0.6639 × 776.4 = 515.4 kip-ft
  const i = R.x.findIndex(x => Math.abs(x - 130) < 1e-6); assert.ok(R.dfRegion[i] >= 1);
  near(R.ll.Mpos[i], 515.4, 0.05, 'M⁺ at 130 ft'); near(R.ll.perLane.Mmax[i] * 0.7156, 555.6, 0.1, 'before');
  near(R.ll.Mneg[R.supIdx[1]], -2320.2, 0.05, 'M⁻ at pier 1 unchanged');
  // no skew: I-girder g_V does not depend on L: the pier g_V equals the spans'; the reactions are unchanged
  assert.equal(R.llR.map(r => r.max.toFixed(2)).join(), '107.84,215.26,215.26,107.84');
});

test('SHLL-1: interior reaction takes the pier g_V at L = ½(L₁ + L₂) (30° skew, hand check)', () => {
  const { R } = run(30);
  // g_V (no skew) = 0.9180 (G2, interior). r_V = 1 + 0.20(12 L t_s³ / K_g)^0.3 tan θ (Table 4.6.2.2.3c-1), t_s = 8 in, θ = 30°:
  //   span 2: L = 140 ft, K_g = 936,395 in⁴: (12(140)(512)/936,395)^0.3 = 0.91859^0.3 = 0.97485; r_V = 1 + 0.2(0.97485)(0.57735) = 1.11257; g_V = 1.0213
  //   pier 1: L = 125 ft, K_g = 1,548,178 in⁴ (pier section): 0.49606^0.3 = 0.81033; r_V = 1.09357; g_V = 0.9180 × 1.09357 = 1.0039
  near(R.df.spans[1].gV, 1.0213, 5e-5, 'g_V span 2'); near(R.df.piers[0].gV, 1.0039, 5e-5, 'g_V pier 1');
  // R_LL+IM at support 2: per lane 234.49 kip; before max(1.0141, 1.0213)(234.49) = 239.49; after 1.0039(234.49) = 235.40 kip
  near(R.llR[1].perLane.max, 234.49, 0.005, 'per lane'); near(R.llR[1].max, 235.40, 0.005, 'R_LL+IM support 2'); assert.ok(R.llR[1].gvP);
  near(R.llR[0].max, 119.13, 0.005, 'end support: the end span g_V (unchanged)'); assert.ok(!R.llR[0].gvP);
  assert.equal(A.gVsup(R.df, 1, 3), R.df.piers[0].gV); assert.equal(A.gVsup(R.df, 0, 3), R.df.spans[0].gV);
  // factors with no pier g_V (explicit or entered): the larger span g_V, as before
  assert.equal(A.gVsup({ spans: [{ gV: 1 }, { gV: 1.2 }], piers: [{ gM: 0.7, gV: null }] }, 1, 2), 1.2);
});

test('SHLL-1: rating vehicles: negative moment with the pier g_M, positive with the span g_M', () => {
  const { R } = run(0), per = { Mmax: R.ll.perLane.Mmax, Mmin: R.ll.perLane.Mmin, VRmax: R.ll.perLane.VRmax, VRmin: R.ll.perLane.VRmin, VLmax: R.ll.perLane.VLmax, VLmin: R.ll.perLane.VLmin };
  const o = W.SBDRating.vehicleLL(R, { perLane: per }, { df: 'multi', cat: 'design' });
  R.x.forEach((x, i) => { near(o.ll.Mpos[i], R.ll.Mpos[i], 1e-9, `rating M⁺ at ${x}`); near(o.ll.Mneg[i], R.ll.Mneg[i], 1e-9, `rating M⁻ at ${x}`); });
});

test('SHLL-E: pier region = between the points of contraflexure under a uniform load on all spans: two equal 100 ft spans: 75.00 and 125.00 ft', () => {
  // constant section: M_w(x) = w x (3L/8 − x/2) = 0 at x = 3L/4 = 75 ft
  const P = M.defaultProject(); P.spans.lengths = [100, 100]; P.xs.skews = [0, 0, 0]; P.girders.forEach(g => { g.segments = [{ ...g.segments[0], x0: 0, x1: 200 }]; });
  const R = A.analyzeGirder(P, 0); assert.ok(!(R.errors || []).length, (R.errors || [])[0]); near(R.cflex[0].xl, 75, 0.01, 'left'); near(R.cflex[0].xr, 125, 0.01, 'right');
});

test('SHLL-E: built-in example: contraflexure at 78.61 and 141.96 ft (was the permanent loads\': 78 to 143); M⁻ at 142 ft −786.7 → −729.8 kip-ft', () => {
  const { R } = run(0), at = x => R.x.findIndex(v => Math.abs(v - x) < 1e-6), i = at(142);
  near(R.cflex[0].xl, 78.61, 0.01, 'left'); near(R.cflex[0].xr, 141.96, 0.01, 'right');
  assert.ok(R.region[i] === 1 && R.dfRegion[i] !== 1); near(R.ll.perLane.Mmin[i], -1099.3, 0.05, 'per lane');
  near(0.7156 * R.ll.perLane.Mmin[i], -786.7, 0.1, 'before'); near(R.ll.Mneg[i], -729.8, 0.05, 'after');   // 0.6639(1099.3)
  R.supIdx.slice(1, -1).forEach((c, k) => assert.equal(R.ll.gMn[c], R.df.piers[k].gM));   // at the piers: the pier factor, as before
});

test('SHLL-E: the shared rules: L per effect, the support factor, the taper', () => {
  const L = W.SharedLLDF, s = [110, 140, 110];
  assert.deepEqual([L.useL(s, 'M+', 1), L.useL(s, 'V', 0), L.useL(s, 'M-', 1), L.useL(s, 'R', 2), L.useL(s, 'R', 0), L.useL(s, 'R', 3)].join(), '140,110,125,125,110,110');
  assert.equal(L.pierRun([5, -1, -2, -3, 4], 3, -1).join(), '3,2,1'); assert.equal(L.pierRun([5, -1], 0, 1).length, 0);
  assert.equal(L.supportG(1, [0.8, 0.9], [0.85]), 0.85); assert.equal(L.supportG(1, [0.8, 0.9], [null]), 0.9); assert.equal(L.supportG(2, [0.8, 0.9], [0.85]), 0.9);
  near(L.skewTaper(1.2, 0, 0, 100), 1, 1e-12, 'support'); near(L.skewTaper(1.2, 25, 0, 100), 1.1 / 1.2, 1e-12, 'quarter'); near(L.skewTaper(1.2, 50, 0, 100), 1 / 1.2, 1e-12, 'mid-span');
});

test('SHLL-W: the rule in words (USE_L) says what useL returns, and lldf.html shows it in its steps and Report', () => {
  const L = W.SharedLLDF, T = L.USE_L.text, s = [110, 140, 110];
  assert.equal(L.USE_L.ref, 'Table C4.6.2.2.1-1');
  assert.match(T, /^Positive moment and shear use the span's own L, also inside a pier region\./); assert.equal(L.useL(s, 'M+', 1), s[1]); assert.equal(L.useL(s, 'V', 1), s[1]);
  assert.match(T, /reaction at that support use the average of the two adjacent spans/); assert.equal(L.useL(s, 'M-', 1), 125); assert.equal(L.useL(s, 'R', 1), 125);
  assert.match(T, /Negative moment elsewhere uses the span; the reaction at an end support, the end span\.$/); assert.equal(L.useL(s, 'M-span', 1), 140); assert.equal(L.useL(s, 'R', 3), 110);
  const h = fs.readFileSync(path.join(ROOT, 'lldf.html'), 'utf8'); assert.equal((h.match(/SharedLLDF\.USE_L\.text/g) || []).length, 4); assert.ok(!/C4\.6\.2\.2\.1-2/.test(h));
});

test('LLTW: 90 % two-truck case for M⁻ only between the contraflexure points of a uniform load (3.6.1.3.1): built-in example, x = 78 ft −1511.8 → −1442.3 kip-ft per lane', () => {
  const { R } = run(0), i = R.x.findIndex(v => Math.abs(v - 78) < 1e-6);   // the point is at 78.61 ft; the permanent-load moment is negative from 78 ft
  R.x.forEach((x, k) => assert.equal(R.ll.perLane.twoM[k], R.dfRegion[k] >= 1, `two-truck case at ${x}`));
  assert.ok(R.region[i] === 1 && !R.ll.perLane.twoM[i]); near(R.ll.perLane.Mmin[i], -1442.3, 0.05, 'per lane');
  near(R.ll.Mneg[i], -1021.2, 0.05, 'M⁻ at 78 ft'); near(0.7080 * 1511.8, 1070.4, 0.1, 'before');
  near(R.ll.perLane.Mmin[R.supIdx[1]] * R.df.piers[0].gM, -2320.2, 0.05, 'M⁻ at pier 1 unchanged');
});
