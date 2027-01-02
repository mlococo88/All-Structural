// The components and cladding wind engine (apps/cc-wind/engine) against published worked examples to ASCE 7-16:
//   1. D. A. Fanella, Solutions Manual to Structural Loads (2018 IBC and ASCE/SEI 7-16), Problem 5.2: a wall, and a joist of a gable roof (V 107 mph, Exposure C, h 36 ft, slope 14.04 degrees);
//   2. the same book, the masonry building of 35 ft (V 130 mph, Exposure C): a wall, and a monoslope roof;
//   3. W. L. Coulbourne, ASCE 7-22 Changes to Component and Cladding Wind Provisions, STRUCTURE, October 2022: the velocity pressure of its example (ASCE 7-22, Exposure B);
//   4. this repository's ASCE 7-16 Load Generator: the velocity pressure pinned in asce7-published.test.mjs.
// The book reads the coefficients from the figures to 0.05 or so; the app works them, so a pressure may differ by up to 0.5 psf. The tables of the standard give K_z to 0.01; the app
// works it from its equation, so q may differ by 0.005 (0.00256 K_d V^2) = 0.18 psf at 130 mph, and by the rounding of the printed result. Only inputs and results are used here.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';

const A = '../apps/cc-wind/engine/', W = loadShared('steps.js', ...['model', 'coef', 'wind', 'comps', 'run'].map(f => A + f + '.js')), M = W.CWModel, near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
const run = (site, bldg, comps, crit) => { const P = M.defaults(); Object.assign(P.site, { rc: 'II', exp: 'C', elev: 0 }, site); Object.assign(P.bldg, bldg); Object.assign(P.crit, crit); P.comps = comps.map(c => M.comp(c)); const r = W.CWRun.run(M.normalize(P)); assert.equal(r.issues.length, 0); return r; };
const row = (r, i, z) => r.C[i].rows.find(q => String(q.z) === String(z));
const GABLE = [1, 2, 3].map((z, i) => ({ name: 'z' + z, kind: 'ent', cp: 0.3, cn: [-0.5, -1, -1.8][i], gi: true, src: 'Fig. 30.3-2B, as the book reads it' }));

test('Problem 5.2: the wall, zones 4 and 5', () => {
  const r = run({ V: 107 }, { B: 148, L: 256, h: 36, theta: 14.04 }, [{ kind: 'wall', z: 36, am: 'span', L: 20, w: 5 }]); near(r.W.kz(36).v, 1.02, 0.005, 'K_h'); near(r.W.qh, 25.4, 0.05, 'q_h'); near(r.C[0].A, 133.3, 0.05, 'area'); near(r.D.a, 14.4, 1e-9, 'a');
  const a = row(r, 0, 4), b = row(r, 0, 5); [[a.gp, 0.8], [a.gn, -0.9], [b.gp, 0.8], [b.gn, -1]].forEach(([x, y]) => near(x, y, 0.005, 'GC_p')); near(a.pos, 24.9, 0.1, 'zone 4, toward'); near(a.neg, -27.4, 0.1, 'zone 4, away'); near(b.pos, 24.9, 0.1, 'zone 5, toward'); near(b.neg, -30, 0.1, 'zone 5, away');
});
test('Problem 5.2: the joist of the gable roof, with the coefficients of the book entered', () => {
  const r = run({ V: 107 }, { B: 148, L: 256, h: 36, theta: 14.04 }, GABLE); [-17.3, -30, -50.3].forEach((p, i) => { const q = r.C[i].rows[0]; near(q.neg, p, 0.1, `zone ${i + 1}`); near(q.pos0, 12.2, 0.1, 'toward the roof'); assert.equal(q.pos, 16, 'not below 16 psf'); });
});
test('the masonry building: the wall without the 10 % reduction, and the monoslope roof with the coefficients entered', () => {
  const r = run({ V: 130 }, { B: 60, L: 100, h: 35, theta: 5 }, [{ kind: 'wall', z: 35, am: 'ent', A: 75 }].concat([-1.1, -1.2, -1.5, -1.6].map(cn => ({ kind: 'ent', cp: 0.3, cn, gi: true, src: 'book' }))), { red: false }); near(r.W.kz(35).v, 1.01, 0.005, 'K_h'); near(r.W.qh, 37.1, 0.24, 'q_h'); near(r.D.a, 6, 1e-9, 'a');
  const k = 37.1 / r.W.qh, a = row(r, 0, 4), b = row(r, 0, 5); near(k * a.pos, 38.2, 0.5, 'toward'); near(k * a.neg, -41.9, 0.5, 'zone 4'); near(k * b.neg, -47.1, 0.5, 'zone 5'); [-47.5, -51.2, -62.3, -66].forEach((p, i) => near(k * r.C[i + 1].rows[0].neg, p, 0.1, `roof ${i}`));
});
test('the velocity pressure of the Load Generator: V 130 mph, Exposure C, 40 ft, 38.2 psf', () => { near(run({ V: 130 }, { B: 60, L: 100, h: 40 }, [{ kind: 'wall', am: 'min' }]).W.qh, 38.2, 0.24, 'q'); });
/* 110 mph, Exposure B, h 20 ft, 897 ft above sea level: 15.8 psf in the article, with K_d; in ASCE 7-22 K_d is in the pressure: 0.85 q_h */
test('ASCE 7-22: the velocity pressure of the example in STRUCTURE, 15.8 psf', () => { const P = M.defaults(); P.ed = '7-22'; Object.assign(P.site, { V: 110, exp: 'B', elev: 897 }); P.bldg.h = 20; near(0.85 * W.CWRun.run(M.normalize(P)).W.qh, 15.8, 0.05, 'q_h K_d'); });
