// Steel Bridge OHRH (2026-12-03, engineer decision): the Deck overhang checks use the computed R_h.
//   OHRH: the Deck overhang checks OH1–OH5 take the R_h computed at each row (as GS14 / GS15), not the entered one (default 1.0).
//     CHECK CASE: the built-in positive section (top 16 × 3/4, bottom 16 × 1 1/8, web 60 × 9/16), flanges HPS70W, web 50W: steel-section
//     R_h = 0.96238; OH1 capacity R_h F_yf = 0.96238(70) = 67.366 ksi (before 1.0(70) = 70.000 ksi).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const W = loadShared('units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js', ...['engine/model.js', 'engine/sections.js', 'engine/proportions.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'ui/sub.js', 'ui/flexure.js', 'ui/shear.js', 'ui/rating.js'].map(E));
const S = W.SBDSections, C = W.SBDConstr, M = W.SBDModel, J = o => JSON.parse(JSON.stringify(o));
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
const RH = (p, m) => S.hybrid(p, S.steelCore(p), m, 't');

test('OHRH: OH1–OH5 take the computed R_h of each row; the entered R_h is not used (a hand-off\'s given R_h still is)', () => {
  const row = { name: 'S1', x: 50, D: 60, tw: 0.5625, topB: 16, topT: 0.75, botB: 16, botT: 1.125, Lb: 20, MDC1: 1200, MCL: 150 };
  const p = { ...C.OH_DEF, Rh: 1.0 };
  const A = C.overhang([row], p, { Fyf: 70, Fyw: 50, Fyt: 70, Fyb: 70 }), r = A.rows[0];
  near(r.Rh, 0.96238, 1e-5, 'R_h computed'); near(r.checks.find(c => c.id === 'OH1').capacity, 0.96238 * 70, 1e-3, 'OH1 capacity 67.366');
  assert.ok(r.steps.some(s => s.id === 'oh.rh.Rh' && Math.abs(s.value - r.Rh) < 1e-12), 'worked R_h step');
  const B = C.overhang([row], { ...p, Rh: 0.5 }, { Fyf: 70, Fyw: 50, Fyt: 70, Fyb: 70 }); assert.equal(B.rows[0].Rh, r.Rh, 'entered R_h ignored');
  const H = C.overhang([row], p, { Fyf: 70, Fyw: 50 }); assert.equal(H.rows[0].Rh, 1); assert.equal(H.rows[0].checks.find(c => c.id === 'OH1').capacity, 70);   // hand-off path: as given
});
