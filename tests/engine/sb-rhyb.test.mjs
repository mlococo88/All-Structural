// Steel Bridge RHYB / OHRH (2026-12-03, engineer decisions):
//   RHYB: engine/sections.js hybrid() follows AASHTO LRFD 10th Ed. Art. 6.10.1.10.1: R_h = 1.0 only for a homogeneous section or a web at
//     least as strong as BOTH flanges (before: whenever F_yw ≥ the weaker flange); f_n = F_y of the D_n-side flange where it yields first,
//     else the elastic stress in it at first yield of the opposite flange, f_n = F_y,o c_n / c_o (c: outer fibre to the NA).
//     HAND CHECK 1 (steel section, top 16 × 1.5, web 60 × 9/16, bottom 16 × 3/4 in; top 50, web 50, bottom 70 ksi):
//       A = 24 + 33.75 + 12 = 69.75 in²; ȳ = (12(0.375) + 33.75(30.75) + 24(61.5))/69.75 = 2518.3125/69.75 = 36.1048 in;
//       inside faces: top 0.75 + 60 − 36.1048 = 24.6452, bottom 36.1048 − 0.75 = 35.3548 → D_n = 35.3548 in (bottom), A_fn = 12 in²;
//       β = 2(35.3548)(0.5625)/12 = 3.31452; c_n = 36.1048, c_o = 62.25 − 36.1048 = 26.1452;
//       bottom first? 70/36.1048 = 1.9388 > 50/26.1452 = 1.9124: no, the top flange yields first → f_n = 50(36.1048)/26.1452 = 69.0469 ksi;
//       ρ = 50/69.0469 = 0.72415; R_h = (12 + 3.31452(3(0.72415) − 0.72415³))/(12 + 2(3.31452)) = 17.94189/18.62903 = 0.96312
//       (before: F_yw = 50 ≥ min(50, 70): R_h = 1.0).
//     HAND CHECK 2 (top 16 × 3/4, bottom 16 × 1 1/8; top 70, web 50, bottom 50): ȳ = 28.2132, D_n = 32.9118 (top), β = 3.08548;
//       c_n = 33.6618, c_o = 28.2132; top first? 70/33.6618 = 2.0795 > 50/28.2132 = 1.7722: no → f_n = 50(33.6618)/28.2132 = 59.656 ksi;
//       ρ = 0.83814; R_h = 0.98737 (before 1.0).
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

test('RHYB: R_h by Art. 6.10.1.10.1 with one flange stronger than the web (hand checks 1 and 2); homogeneous and strong webs stay 1.0', () => {
  const p1 = { D: 60, tw: 0.5625, topB: 16, topT: 1.5, botB: 16, botT: 0.75 }, h1 = RH(p1, { Fyt: 50, Fyb: 70, Fyw: 50 });
  near(S.steelCore(p1).yb, 36.1048, 1e-4, 'ybar'); near(h1.Dn, 35.3548, 1e-4, 'D_n'); near(h1.beta, 3.31452, 1e-5, 'beta'); near(h1.fn, 69.0469, 1e-4, 'f_n'); near(h1.rho, 0.72415, 1e-5, 'rho'); near(h1.Rh, 0.96312, 1e-5, 'R_h');
  const fs = h1.steps.find(s => s.id === 'rh.t.fn'); assert.ok(fs, 'f_n step'); assert.match(fs.label, /opposite \(top\) flange yields first/);
  const p2 = { D: 60, tw: 0.5625, topB: 16, topT: 0.75, botB: 16, botT: 1.125 }, h2 = RH(p2, { Fyt: 70, Fyb: 50, Fyw: 50 });
  near(h2.fn, 59.656, 1e-3, 'f_n 2'); near(h2.rho, 0.83814, 1e-5, 'rho 2'); near(h2.Rh, 0.98737, 1e-5, 'R_h 2');
  // the D_n-side flange yields first: f_n = its F_y (as before, bit for bit)
  const h3 = RH(p2, { Fyt: 70, Fyb: 70, Fyw: 50 }); assert.equal(h3.fn, 70); near(h3.Rh, (12 + h3.beta * (3 * (50 / 70) - (50 / 70) ** 3)) / (12 + 2 * h3.beta), 1e-15, 'R_h 3');
  // homogeneous; web at least as strong as both flanges; web = the stronger, weaker on the D_n side: 1.0
  for (const m of [{ Fyt: 50, Fyb: 50, Fyw: 50 }, { Fyt: 50, Fyb: 50, Fyw: 70 }, { Fyt: 50, Fyb: 70, Fyw: 70 }]) assert.equal(RH(p1, m).Rh, 1);
  assert.match(RH(p1, { Fyt: 50, Fyb: 50, Fyw: 50 }).steps[0].label, /homogeneous/); assert.match(RH(p1, { Fyt: 50, Fyb: 50, Fyw: 70 }).steps[0].label, /at least as strong as both flanges/);
  // a section where the weaker flange (= web) is on the D_n side and yields first: ρ = 1, R_h = 1.0 by the formula
  assert.equal(RH(p2, { Fyt: 50, Fyb: 70, Fyw: 50 }).Rh, 1);
});

test('RHYB: results that move on a project (default bridge, top 50W, bottom HPS70W, web 50W): R_h and the Service II checks', () => {
  const P = J(M.defaultProject()); P.materials.steel = { top: '50W', bot: 'HPS70W', web: '50W' };
  const F = W.SBDFlexureUI.build({ P, g: 0, src: 'analysis' }), r = F.rows.find(q => Math.abs(q.x - 55) < 1e-6);
  // positive region, short-term composite: D_n on the bottom (HPS70W) side, the bottom flange yields first: f_n = 70, ρ = 50/70
  near(r.Rh, 0.96013, 1e-5, 'R_h at 55 ft (was 1.0)');
  near(r.checks.find(c => c.id === 'GS12' && c.key === 'svb').ratio, 0.3861, 1e-4, 'Service II bottom (was 0.3707)');
});
