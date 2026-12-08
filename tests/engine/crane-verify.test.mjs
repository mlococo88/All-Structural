// Crane Pick Analyzer (apps/crane-pick): verification against published worked examples (overnight run 2026-12-08, pending/crane-pick.md
// "Verification against published worked examples"). Node only. Each case cites its source; the numbers are the source's inputs, the
// arithmetic below is ours (the source's text is not copied).
//   node tests/engine/run.mjs crane-verify
//
// V1. Mat sizing by required bearing area (load spread guide of a UK crane-mat supplier, "How We Size a Crane Mat: The Load Spread
//     Calculation, Worked Through", https://www.brilliantideasltd.co.uk/guides/load-spread-calculation-guide; read 2026-12-08 through a web
//     search summary only: the page itself could not be reached from the session, so its numbers are pinned as summarised there):
//     outrigger reaction 50 t, allowable ground bearing pressure 100 kPa; the force 50 × 9.81 = 490.5 kN, the required area
//     490.5 / 100 = 4.905 m² (the same rule as the CICA / CANZ guidance: A = P / q_a).
//     In the tool's units: P = 490,500 N / 4.4482216 N/lb = 110,268.8 lb; q_a = 100,000 Pa / 47.880259 Pa/psf = 2,088.54 psf;
//     A = 4.905 m² × 10.763910 ft²/m² = 52.797 ft² → a square mat of side √52.797 = 7.2662 ft.
//     Tool (engine/ground.js bearing, a float f = 6 ft, a 12 in timber mat with spread 1 : 1, the mat's weight left out (γ = 0, as the
//     source)): a = 6 √π / 2 = 5.3174 ft, a + 2kt = 7.3174 ft > 7.2662 ft → B_e = L_e = 7.2662 ft (the mat governs), A_e = 52.797 ft²,
//     q_g = P / A_e = 2,088.5 psf = 100.0 kPa: the source's allowable pressure, as it should be (match).
//     Difference noted (not an error): the tool adds the mat's own weight γ t (default timber 50 pcf × 1 ft = 50 psf here) to q_g;
//     the source leaves it out. With it the tool's q_g is 2,138.5 psf (102.4 kPa), 2.4 % above: conservative, stated in the tool's step.
import assert from 'node:assert/strict';
import path from 'node:path';
import { test, loadShared, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps', 'crane-pick', 'engine');
const W = loadShared('steps.js', 'boussinesq.js', path.join(APP, 'geo.js'), path.join(APP, 'osha.js'), path.join(APP, 'cranes.js'), path.join(APP, 'lift.js'), path.join(APP, 'elev.js'), path.join(APP, 'ground.js'));
const GR = W.CranePickGround;
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m || ''}: ${a} vs ${b} (tol ${tol})`);

test('V1. published mat-sizing example: 50 t reaction, 100 kPa allowable -> 4.905 m2; the tool gives q_g = 100 kPa on that area', () => {
  const N_PER_LB = 4.4482216152605, PA_PER_PSF = 47.880258980, FT2_PER_M2 = 1 / (0.3048 * 0.3048);
  const P = 50 * 9.81 * 1000 / N_PER_LB, qa = 100000 / PA_PER_PSF, Areq = (50 * 9.81 / 100) * FT2_PER_M2, side = Math.sqrt(Areq);
  near(P, 110268.8, 0.1, 'P (lb)'); near(qa, 2088.54, 0.01, 'q_a (psf)'); near(Areq, 52.797, 0.001, 'A (ft2)'); near(side, 7.2662, 1e-4, 'side (ft)');
  const S = { kind: 'wheeled', f: 6 };
  const b = GR.bearing(P, S, GR.matOf({ ground: { mat: { type: 'timber', B: side, L: side, t: 12, gamma: 0, k: 1 } } }), 'v1');
  near(b.a, 5.3174, 1e-4, 'a'); near(b.Be, side, 1e-9, 'B_e = B (mat governs)'); near(b.A, Areq, 1e-6, 'A_e');
  near(b.qg, qa, 0.01, 'q_g = q_a'); near(b.qg * PA_PER_PSF / 1000, 100.0, 1e-3, 'q_g in kPa');
  // the tool's default: the mat's weight added (timber 50 pcf assumed): +50 psf, 2.4 % above the source (conservative)
  const b2 = GR.bearing(P, S, GR.matOf({ ground: { mat: { type: 'timber', B: side, L: side, t: 12, k: 1 } } }), 'v1b');
  near(b2.qg - b.qg, 50, 1e-6, 'gamma t'); near(b2.qg / qa, 1.0239, 1e-4);
});
