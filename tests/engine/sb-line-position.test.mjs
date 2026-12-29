// Steel Bridge (apps/steel-bridge), SBPOS (engineer 2026-12-29: "use the girder line and remove both fields"; CLAUDE.md §4): whether a girder is
// exterior is a fact of the line it is worked on (G1 or G_n), not of its girder type. Made-up bridge only: the app's built-in example (5 girders,
// 110 + 140 + 110 ft), ONE girder type on every line, 28° skew with staggered normal cross-frames.
// Hand check, G1, overhang brackets at x = 321.00 ft (AASHTO LRFD 10th Ed. Eq. 6.10.3.2.1-1, C6.10.3.4), plates 16 × 3/4, 60 × 9/16, 16 × 1 1/8:
//   w_u = 1.25(0.150 · 9/12 · 30/12) + 1.50(0.010 · 30/12 + 0.085 + 0.025 + 0.125 + 0.020 · 30/12) = 0.35156 + 0.46500 = 0.81656 klf
//   F_ℓ = w_u · 36/54 = 0.54438 klf, P_ℓ = 1.50(3.0)(36/54) = 3.000 kip; L_b = 23.63 ft
//   M_ℓ = F_ℓ L_b² / 12 + P_ℓ L_b / 8 = 0.54438(23.63²) + 3.000(23.63)(12)/8 = 303.97 + 106.34 = 410.30 kip-in; S_f = 0.75(16²)/6 = 32.00 in³: 12.822 ksi
//   A = 63.75 in², y_b = 28.213 in, I = 37,471.8 in⁴, S_xc = I / (61.875 − 28.213) = 1,113.2 in³
//   M_u = 1.25(895.93) + 1.50(120.58) = 1,300.79 kip-ft: f_bu = 1,300.79(12)/1,113.2 = 14.022 ksi
//   D_c = 32.912 in, r_t = 16/√(12(1 + 32.912(0.5625)/(3 · 16 · 0.75))) = 3.7535 in, F_cr = π²(29,000)/(283.56/3.7535)² = 50.15 ksi
//   AF = 0.85/(1 − 14.022/50.15) = 1.1799: f_ℓ = 15.129 ksi; f_bu + f_ℓ = 29.151 ksi ≤ φ_f R_h F_yc = 50.00 ksi: 0.5830
// Before: a type stored "interior" never ran this check on G1 or G5; a type stored "exterior" ran it on G2 to G4 as well.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const FILES = ['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'engine/welds.js', 'engine/autodesign.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js',
  'ui/splices.js', 'ui/constructibility.js', 'ui/welds.js', 'report/data.js', 'report/builders.js', 'report/summary.js'].map(E));
const W = loadShared(...FILES);
const M = W.SBDModel, FR = W.SBDFraming, C = W.SBDConstr, J = o => JSON.parse(JSON.stringify(o)), near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
const bridge = (pos, f) => { const P = M.defaultProject(); P.girders[0].position = pos; P.girders[0].lines = [0, 1, 2, 3, 4]; P.xs.skews = P.xs.skews.map(() => 28); P.framing.arrange = 'staggered'; if (f) f(P); return P; };
const cnOf = (P, j) => { const V = M.atLine(P, 0, j), R = W.SBDConstrUI.build({ P: V, g: 0, src: 'project' }); assert.ok(!R.err, R.err); return R; };

test('exterior / interior: the line of the view, whatever position the type stores', () => {
  for (const pos of ['interior', 'exterior']) { const P = bridge(pos);
    assert.deepEqual([0, 1, 2, 3, 4].map(j => { const V = M.atLine(P, 0, j); return M.posOf(V, V.girders[0]); }), ['exterior', 'interior', 'interior', 'interior', 'exterior'], pos);
    // C6.10.1 (skew > 20°, lines discontinuous over the whole span): interior 10 ksi, exterior 2.0 ksi
    assert.deepEqual([0, 1, 2, 3, 4].map(j => FR.design(M.atLine(P, 0, j), 0).flS.f0), [2, 10, 10, 10, 2], pos);
    assert.equal(P.girders[0].position, pos, 'the stored value is not written'); assert.match(M.exportJSON(P), new RegExp(`"position": ?"${pos}"`), 'and stays in the file (§5)'); }
  // without a cross-section: the stored position, as before
  assert.equal(M.isExtGirder({ girders: [] }, { position: 'exterior' }), true); assert.equal(M.isExtGirder({ girders: [] }, { position: 'interior' }), false);
  // a hand-off file's own statement still decides (o.ext)
  assert.equal(FR.design(bridge('interior'), 0, { ext: true }).flS.f0, 2);
});

test('overhang brackets OH1–OH5: on G1 and G5 only, the same results whatever position is stored; hand check at x = 321.00 ft', () => {
  const R = {}; for (const pos of ['interior', 'exterior']) R[pos] = [0, 1, 4].map(j => cnOf(bridge(pos), j));
  for (const pos of ['interior', 'exterior']) { const [a, b, c] = R[pos];
    assert.equal(a.ext, true); assert.equal(b.ext, false); assert.equal(c.ext, true); assert.equal(b.oh, null, `${pos}: no bracket rows on G2`); assert.equal(a.oh.rows.length, 3); assert.equal(c.oh.rows.length, 3); }
  const k = r => J([r.govAll.check.id, r.govAll.ratio, r.oh ? r.oh.rows.map(o => o.checks.map(q => q.ratio)) : null, r.rows.map(q => q.gov.ratio)]);
  for (const i of [0, 1, 2]) assert.deepEqual(k(R.interior[i]), k(R.exterior[i]), 'stored position without effect');
  const O = R.interior[0].oh, o = O.rows.find(q => Math.abs(q.x - 321) < 1e-6), ck = id => o.checks.find(q => q.id === id);
  near(O.wu, 0.81656, 1e-5, 'w_u'); near(O.Fl, 0.54438, 1e-5, 'F_ℓ'); near(O.Pl, 3, 1e-9, 'P_ℓ'); near(o.Lb, 23.63, 1e-6, 'L_b'); near(o.Ml, 410.30, 0.01, 'M_ℓ');
  near(o.Mu, 1300.79, 0.01, 'M_u'); near(o.fbu, 14.022, 0.001, 'f_bu'); near(o.AF, 1.1799, 0.0001, 'AF'); near(o.c.fl, 15.129, 0.001, 'f_ℓ');
  near(ck('OH1').demand, 29.151, 0.002, 'OH1 demand'); near(ck('OH1').capacity, 50, 1e-9, 'OH1 capacity'); near(ck('OH1').ratio, 0.5830, 0.0001, 'OH1');
});

test('Flexure on G2 with a type stored "exterior": the interior estimate, 10 ksi (was 2.0 ksi): GS6 at x = 43.00 ft 0.5985 (was 0.5368)', () => {
  // f_ℓ = 10(35.1688)/23.3595 = 15.055 ksi: M_u + f_ℓ S_xt / 3 = 5008.13 + 741.69 = 5749.82 kip-ft / 9606.46 = 0.5985 (Eq. 6.10.7.1.1-1)
  // before: f_ℓ = 2(35.1688)/23.3595 = 3.011 ksi: 5008.13 + 148.34 = 5156.47 / 9606.46 = 0.5368
  const P = bridge('exterior'), F = W.SBDFlexureUI.build({ P: M.atLine(P, 0, 1), g: 0, src: 'analysis', method: 'auto' }); assert.ok(!F.err, F.err);
  const r = F.rows.find(q => Math.abs(q.x - 43) < 1e-6), c = r.checks.find(q => q.id === 'GS6'); near(r.fl, 15.055, 0.001, 'f_ℓ'); near(c.demand, 5749.82, 0.01, 'demand'); near(c.ratio, 0.5985, 0.0001, 'GS6');
});

test('Auto design: the overhang can be sized when a type is on an exterior line; a new girder count keeps the last line last', () => {
  const v = W.SBDAutoDesign.VARS.find(q => q.id === 'oh');
  assert.equal(v.lockIf(bridge('interior')), '', 'one type on every line (was: Lock only, "no exterior girder")');
  assert.equal(v.dflt(bridge('interior')), 'lock', 'its default stays Lock, as before'); assert.equal(v.dflt(bridge('exterior')), 'auto', 'as before');
  assert.match(v.lockIf(bridge('exterior', P => { P.girders[0].lines = [1, 2, 3]; P.girders[0].line = 1; })), /no girder type on an exterior line/);
  const at = (line, nb) => { const P = M.defaultProject(); delete P.girders[0].lines; P.girders[0].line = line; return W.SBDAutoDesign.projectWith(P, { ...W.SBDAutoDesign.layoutOf(P), nb }).girders[0].line; };
  assert.equal(at(4, 4), 3, 'G5 of 5 is G4 of 4 (exterior)'); assert.equal(at(3, 4), 2, 'G4 of 5, interior, stays interior (was the exterior G4 of 4)'); assert.equal(at(4, 6), 5, 'G5 of 5 is G6 of 6 (was G5, interior)'); assert.equal(at(0, 4), 0); assert.equal(at(1, 6), 1);
});
