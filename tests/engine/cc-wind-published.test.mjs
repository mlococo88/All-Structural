// The components and cladding wind engine (apps/cc-wind/engine) against published worked examples to ASCE 7-16:
//   1. D. A. Fanella, Solutions Manual to Structural Loads (2018 IBC and ASCE/SEI 7-16), Problem 5.2: a wall, and a joist of a gable roof (V 107 mph, Exposure C, h 36 ft, slope 14.04 degrees);
//   2. the same book, the masonry building of 35 ft (V 130 mph, Exposure C), Problem 5.8: a wall, and a monoslope roof, its joists and its deck;
//   3. W. L. Coulbourne, ASCE 7-22 Changes to Component and Cladding Wind Provisions, STRUCTURE, October 2022: the velocity pressure of its example (ASCE 7-22, Exposure B);
//      and its roof coefficients of a hip roof (ASCE 7-22 and ASCE 7-16);
//   4. the component and cladding tables of the International Residential Code for roofs above 7 degrees: 2021 (from ASCE 7-16) and 2024 (from ASCE 7-22), 20 and 18 zones at four areas;
//   5. an attached canopy worked by Meca Enterprises with ASCE 7-16 (50 ft2);
//   6. this repository's ASCE 7-16 Load Generator: the velocity pressure pinned in asce7-published.test.mjs.
// The book reads the coefficients from the figures to 0.05 or so; the app works them, so a pressure may differ by up to 0.5 psf. The tables of the standard give K_z to 0.01; the app
// works it from its equation, so q may differ by 0.005 (0.00256 K_d V^2) = 0.18 psf at 130 mph, and by the rounding of the printed result. Only inputs and results are used here.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';

const A = '../apps/cc-wind/engine/', W = loadShared('steps.js', ...['model', 'coef', 'wind', 'comps', 'run'].map(f => A + f + '.js')), M = W.CWModel, near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
const run = (site, bldg, comps, crit, ed) => { const P = M.defaults(); if (ed) P.ed = ed; Object.assign(P.site, { rc: 'II', exp: 'C', elev: 0 }, site); Object.assign(P.bldg, bldg); Object.assign(P.crit, crit); P.comps = comps.map(c => M.comp(c)); const r = W.CWRun.run(M.normalize(P)); assert.equal(r.issues.length, 0); return r; };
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
/* the same two roofs, with the coefficients of the app */
test('Problem 5.2: the joist of the gable roof (456.3 ft2), worked by the app', () => {
  const r = run({ V: 107 }, { B: 148, L: 256, h: 36, theta: 14.04 }, [{ kind: 'roof', am: 'span', L: 37, w: 8 }]); near(r.C[0].A, 456.3, 0.05, 'area'); [['1', -17.3], ['2e', -17.3], ['2n', -30], ['2r', -30], ['3e', -30], ['3r', -50.3]].forEach(([z, p]) => { const q = row(r, 0, z); near(q.neg0, p, 0.1, `zone ${z}`); near(q.pos0, 12.2, 0.1, `zone ${z}, toward`); });
});
test('Problem 5.8: the monoslope roof, its joists (1,200 ft2) and its deck (33.3 ft2), worked by the app', () => {
  const r = run({ V: 130 }, { B: 60, L: 100, h: 35, theta: 5, roof: 'mono' }, [{ kind: 'roof', am: 'span', L: 60, w: 5 }, { kind: 'roof', am: 'span', L: 10, w: 2 }]), k = 37.1 / r.W.qh, J = { 1: -47.5, 2: -51.2, '2′': -62.3, 3: -51.2, '3′': -66 }, D = { 1: -1.1, 2: -1.25, '2′': -1.55, 3: -1.5, '3′': -2.1 };
  near(r.C[0].A, 1200, 1e-9, 'joist'); near(r.C[1].A, 33.3, 0.05, 'deck'); Object.keys(J).forEach(z => { near(k * row(r, 0, z).neg0, J[z], 0.1, `joist, zone ${z}`); near(k * row(r, 0, z).pos0, 14.1, 0.1, 'joist, toward: 37.1 (0.2 + 0.18); the book prints 13.7'); near(row(r, 1, z).gn, D[z], 0.025, `deck, zone ${z}: the book reads the figure to 0.05`); near(row(r, 1, z).gp, 0.25, 0.005, 'deck, toward'); });
});
/* [roof, slope, pressure toward the roof, { zones: pressure away from it }] in psf, at 10, 20, 50 and 100 ft2: V 180 mph, h 30 ft, Exposure B (K_h 0.70), times 0.6 */
const IRC21 = [
  ['gable', 15, [21.6, 19.4, 16.4, 14.2], { '1 2e': [-64.6, -64.6, -39.4, -20.2], '2n 2r 3e': [-94.2, -81.4, -64.2, -51.3], '3r': [-112.0, -96.0, -74.7, -58.7] }],
  ['gable', 24, [26.1, 22.5, 17.8, 14.2], { '1 2e': [-49.9, -49.8, -42.4, -36.5], '2n 2r 3e': [-79.4, -69.6, -56.6, -46.8], '3r': [-94.2, -79.4, -58.7, -58.7] }],
  ['gable', 35, [32.0, 28.5, 23.7, 20.2], { '1 2e 2r': [-58.7, -49.8, -37.9, -29.0], '2n 3r': [-64.6, -57.8, -48.6, -41.8], '3e': [-79.4, -70.5, -58.7, -49.8] }],
  ['hip', 15, [26.1, 22.5, 17.8, 14.2], { '1': [-58.7, -58.7, -45.3, -35.0], '2r': [-76.5, -68.9, -58.8, -51.3], '2e 3': [-82.4, -74.1, -63.1, -54.8] }],
  ['hip', 24, [26.1, 22.5, 17.8, 14.2], { '1': [-46.8, -41.5, -34.4, -29.0], '2e 2r 3': [-64.6, -57.8, -48.6, -41.8] }],
  ['hip', 45, [24.9, 21.7, 17.4, 14.2], { '1': [-49.8, -44.2, -36.7, -31.1], '2e': [-59.3, -46.8, -29.0, -29.0], '2r': [-75.0, -63.0, -47.0, -35.0], '3': [-80.0, -60.2, -35.0, -35.0] }]
];
const IRC24 = [
  ['gable', 15, [23.1, 21.1, 18.3, 16.3], { '1': [-64.6, -55.5, -43.6, -34.5], '2': [-85.4, -73.7, -58.3, -46.6], '3': [-112.0, -96.0, -74.7, -58.7] }],
  ['gable', 24, [23.1, 21.1, 18.3, 16.3], { '1': [-49.8, -45.0, -38.6, -33.8], '2': [-79.4, -67.8, -52.5, -40.9], '3': [-94.2, -80.0, -61.1, -46.8] }],
  ['gable', 35, [32.0, 29.3, 25.6, 22.9], { '1': [-58.7, -49.8, -38.0, -29.0], '2': [-64.6, -57.7, -48.7, -41.8], '3': [-79.4, -69.1, -55.5, -45.3] }],
  ['hip', 15, [26.1, 22.5, 17.8, 14.2], { '1': [-58.7, -51.8, -42.8, -35.9], '2': [-76.5, -68.9, -58.9, -51.4], '3': [-82.4, -74.2, -63.3, -55.1] }],
  ['hip', 24, [26.1, 22.5, 17.8, 14.2], { '1': [-46.8, -41.5, -34.4, -29.0], '2': [-64.6, -55.7, -43.9, -35.0], '3': [-64.6, -55.7, -43.9, -35.0] }],
  ['hip', 45, [26.1, 22.5, 17.8, 14.2], { '1': [-49.8, -42.7, -33.2, -26.1], '2': [-58.7, -49.8, -38.0, -29.0], '3': [-76.5, -64.0, -47.5, -35.0] }]
];

const AREAS = [10, 20, 50, 100], QI = 0.6 * 0.00256 * 0.7 * 0.85 * 180 ** 2, each = (T, ed, f) => T.forEach(([roof, theta, pos, Z]) => { const r = run({ V: 180, exp: 'B' }, { B: 30, L: 100, h: 30, theta, roof }, AREAS.map(A => ({ kind: 'roof', am: 'ent', A })), {}, ed); Object.keys(Z).forEach(k => k.split(' ').forEach(z => AREAS.forEach((A, i) => { const q = row(r, i, z); f(`${ed} ${roof} ${theta} zone ${z}, ${A} ft2`, roof + theta, z, A, q.gp, pos[i] / QI - 0.18, q.gn, Z[k][i] / QI + 0.18); }))); });
test('the 2024 International Residential Code: ASCE 7-22 gable and hip roofs, within 0.005', () => { let n = 0; each(IRC24, '7-22', (at, r, z, A, gp, tp, gn, tn) => { n++; near(gp, tp, 0.005, at + ', toward'); near(gn, tn, 0.005, at + ', away'); }); assert.equal(n, 72); });
/* the table of 2021 follows the lines as they are drawn. The app uses the numbers printed at the bends, so it differs where the line is off them:
   gable above 20 up to 27: toward the roof the figure falls from 0.7 at 2 ft2 (the table: from 10 ft2), and zone 3r from -3.6 at 4 ft2 (the table: about 4.5);
   hip of 45: the app is at or above the suction of the table */
test('the 2021 International Residential Code: ASCE 7-16 gable and hip roofs, within 0.035 but for the figure\'s own numbers', () => {
  let n = 0; each(IRC21, '7-16', (at, r, z, A, gp, tp, gn, tn) => { n++; if (r === 'gable24') { near(gp, A >= 100 ? 0.3 : 0.7 - 0.4 * Math.log10(A / 2) / Math.log10(50), 1e-9, at + ', toward'); assert.ok(gp <= tp + 0.001, at); } else near(gp, tp, 0.035, at + ', toward'); if (r === 'hip45') assert.ok(gn <= tn + 0.005 && gn >= tn - 0.31, `${at}: ${gn} vs ${tn}`); else if (r === 'gable24' && z === '3r') near(gn, tn, 0.055, at); else near(gn, tn, 0.035, at + ', away'); }); assert.equal(n, 120);
});
test('the hip roof of 35 degrees in STRUCTURE: zone 3 at 20 ft2 is -1.82 (ASCE 7-22); the small areas take 1.25 - 0.108 x 35 = -2.53 (ASCE 7-16)', () => { const at = (ed, A) => row(run({}, { B: 60, L: 100, h: 20, theta: 35, roof: 'hip' }, [{ kind: 'roof', am: 'ent', A }], {}, ed), 0, 3).gn; near(at('7-22', 20), -1.82, 0.005, '7-22'); near(at('7-16', 4), -2.53, 1e-9, '7-16'); });
/* 50 ft2, h_c/h_e between 0.5 and 0.9: net +0.725 and -0.710, upper -0.82, lower -0.695, toward +0.66. The app rounds the curves to the larger side */
test('an attached canopy of 50 ft2: the coefficients of the example, never below them by more than 0.001', () => { const r = run({}, { B: 60, L: 100, h: 30, theta: 0 }, [{ kind: 'can', z: 20, am: 'ent', A: 50, two: true }]), v = z => row(r, 0, z); [[v('n').gp, 0.725], [-v('n').gn, 0.71], [-v('u').gn, 0.82], [-v('l').gn, 0.695], [v('u').gp, 0.66], [v('l').gp, 0.66]].forEach(([a, b], i) => assert.ok(a >= b - 0.001 && a <= b + 0.025, `${i}: ${a} vs ${b}`)); });
test('the velocity pressure of the Load Generator: V 130 mph, Exposure C, 40 ft, 38.2 psf', () => { near(run({ V: 130 }, { B: 60, L: 100, h: 40 }, [{ kind: 'wall', am: 'min' }]).W.qh, 38.2, 0.24, 'q'); });
/* 110 mph, Exposure B, h 20 ft, 897 ft above sea level: 15.8 psf in the article, with K_d; in ASCE 7-22 K_d is in the pressure: 0.85 q_h */
test('ASCE 7-22: the velocity pressure of the example in STRUCTURE, 15.8 psf', () => { const P = M.defaults(); P.ed = '7-22'; Object.assign(P.site, { V: 110, exp: 'B', elev: 897 }); P.bldg.h = 20; near(0.85 * W.CWRun.run(M.normalize(P)).W.qh, 15.8, 0.05, 'q_h K_d'); });
