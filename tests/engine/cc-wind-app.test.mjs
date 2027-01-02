// The Components and Cladding Wind app (apps/cc-wind) without a browser: the whole of engine/run.js and what the screens are fed by.
//   1. hand checks: the fin, the roof, steeper roofs, overhangs, canopies, the parapet, a tower, a hill, ASCE 7-22, each written out in the test;
//   2. the coefficient lines against the equations published for them;
//   3. a wide range of projects: no NaN, no step shown twice, every step on the tab its link opens, every step string valid KaTeX, valid DXF files;
//   4. the pressures move the right way; 5. the saved project; 6. the page's files exist.
// The published examples: cc-wind-published.test.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { loadShared, test, ROOT } from './harness.mjs';

const A = '../apps/cc-wind/', W = loadShared('steps.js', 'report.js', 'dxf.js', ...['model', 'coef', 'wind', 'comps', 'run', 'drawings', 'notes'].map(f => A + 'engine/' + f + '.js'), A + 'report/builders.js');
const M = W.CWModel, G = W.CWRun, B = W.CWReport, C = W.CWCoef, near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`), J = v => JSON.parse(JSON.stringify(v));
const katex = createRequire(import.meta.url)(path.join(ROOT, 'tests/libs/katex@0.16.9/dist/katex.min.js')), line = x => { W.katex = katex; try { return W.SharedSteps.line(x, true); } finally { delete W.katex; } };
const run = f => { const P = M.defaults(); f(P); const r = G.run(M.normalize(P)); assert.deepEqual(J(r.issues), []); return r; }, cmp = o => M.comp(o), row = (r, i, z) => r.C[i].rows.find(q => String(q.z) === String(z)), val = r => new Map(G.steps(r).map(s => [s.id, s.value]));

/* V 115 mph, Exposure C, h 45 ft, ASCE 7-16: K_h = 2.01 (45/900)^(2/9.5) = 1.0698; q_h = 0.00256 (1.0698)(0.85)(115^2) = 30.79 psf */
const Q45 = 0.00256 * 2.01 * (45 / 900) ** (2 / 9.5) * 0.85 * 115 ** 2;
test('a fin, by hand: net 1.0 + 1.4 at the corners, its parts at 75 degrees', () => {
  const r = run(() => {}), f = r.C[0]; near(Q45, 30.79, 0.01, 'q_h by hand'); near(r.W.qh, Q45, 1e-9, 'q_h'); near(f.A, 8, 1e-9, 'area 4 x 2'); near(row(r, 0, 4).pos, 2.1 * Q45, 1e-9, 'zone 4'); near(row(r, 0, 5).pos, 2.4 * Q45, 1e-9, 'zone 5'); near(f.pos.pos, 73.9, 0.05, 'zone 5, psf'); near(f.neg.neg, -f.pos.pos, 1e-9, 'both ways'); near(f.along, 71.4, 0.05, '73.9 sin 75'); near(f.out, 19.1, 0.05, '73.9 cos 75'); near(Math.hypot(f.along, f.out), f.pos.pos, 1e-9, 'parts');
  /* A 50 ft2: (1.1766 - 0.1766 x 1.699) + (1.7532 - 0.3532 x 1.699) = 0.8766 + 1.1532 = 2.030 */
  near(run(P => { P.comps = [cmp({ kind: 'fin', am: 'ent', A: 50, z: 40 })]; }).C[0].pos.gp, 2.03, 0.001, 'net at 50 ft2'); near(run(P => { P.comps = [cmp({ kind: 'fin', fm: 'ent', cf: 1.75, z: 40, src: 'test' })]; }).C[0].pos.pos, 1.75 * Q45, 1e-9, 'entered');
  const top = run(P => { P.comps = [cmp({ kind: 'fin', am: 'min', z: 60 })]; }); near(top.C[0].pos.pos, 2.4 * top.W.q(60), 1e-9, 'above the roof: q at its top'); assert.ok(top.W.q(60) > top.W.qh);
});
test('a wall: the 10 % reduction belongs to slopes of 10 degrees or less and to h of 60 ft or less', () => {
  const at = f => row(run(P => { P.comps = [cmp({ kind: 'wall', am: 'min' })]; f(P); }), 0, 5).gn; near(at(() => {}), -1.26, 1e-9, 'flat'); near(at(P => { P.bldg.theta = 10; }), -1.26, 1e-9, '10 degrees'); near(at(P => { P.bldg.theta = 11; }), -1.4, 1e-9, '11 degrees'); near(at(P => { P.crit.red = false; }), -1.4, 1e-9, 'not used'); near(at(P => { P.bldg.h = 61; }), -1.8, 1e-9, 'above 60 ft');
  /* L 20, w 2: the width is 20/3 */ near(run(P => { P.comps = [cmp({ kind: 'wall', L: 20, w: 2 })]; }).C[0].A, 400 / 3, 1e-9, 'L/3');
});
test('the flat roof and the parapet, by hand', () => {
  const two = [cmp({ kind: 'roof', am: 'min' }), cmp({ kind: 'par', am: 'min' })], r = run(P => { P.bldg.h = 30; P.bldg.hp = 32; P.comps = two; }), q = r.W.qh, qp = r.W.q(32); assert.equal(r.D.zone1p, true, '80 ft is more than 2.4 x 30'); [['1′', 0.9], [1, 1.7], [2, 2.3], [3, 3.2]].forEach(([z, g]) => near(row(r, 0, z).neg, -(g + 0.18) * q, 1e-9, `zone ${z}`)); near(row(r, 0, 1).pos0, 0.48 * q, 1e-9, 'toward'); assert.equal(row(r, 0, 1).pos, 16);
  near(row(r, 1, '42').pos, 3.3 * qp, 1e-9, 'case A, 1.0 + 2.3'); near(row(r, 1, '53').pos, 4.2 * qp, 1e-9, 'case A at the corners, 1.0 + 3.2'); near(row(r, 1, '42').neg, -2.1 * qp, 1e-9, 'case B'); near(row(r, 1, '53').neg, -2.4 * qp, 1e-9, 'case B at the corners');
  /* a parapet 3 ft high: zone 3 as zone 2, and the wall values toward the roof in zones 2 and 3 */
  const t = run(P => { P.bldg.h = 30; P.bldg.hp = 33; P.comps = two; }); near(row(t, 0, 3).neg, -2.48 * t.W.qh, 1e-9, 'zone 3'); near(row(t, 0, 3).pos, 1.18 * t.W.qh, 1e-9, 'zone 3, toward'); near(row(t, 0, 1).pos0, 0.48 * t.W.qh, 1e-9, 'zone 1 is not changed'); near(row(t, 1, '53').pos, 3.3 * t.W.q(33), 1e-9, 'parapet at the corners');
  const s = run(P => { P.bldg.theta = 50; P.comps = [cmp({ kind: 'roof' }), cmp({ kind: 'wall' })]; }); assert.match(s.C[0].err, /45°.*50\.0°/); assert.equal(s.status, 'part'); assert.ok(s.remarks.some(x => /not worked/.test(x))); assert.equal(s.C[1].err, null);
  const o = run(P => { P.bldg.hp = 0; P.comps = [cmp({ kind: 'par' })]; }); assert.match(o.C[0].err, /not above the roof/);
});
/* V 115 mph, Exposure C, h 30 ft: K_h = 2.01 (30/900)^(2/9.5) = 0.982; q_h = 28.27 psf */
const Q30 = 0.00256 * 2.01 * (30 / 900) ** (2 / 9.5) * 0.85 * 115 ** 2, lg = Math.log10;
test('steeper roofs, by hand', () => {
  const at = (ed, b, A) => run(P => { P.ed = ed; Object.assign(P.bldg, { h: 30, hp: 0, B: 60, L: 100 }, b); P.comps = [cmp({ kind: 'roof', am: 'ent', A })]; }), g = (r, z) => row(r, 0, z).gn; near(Q30, 28.27, 0.01, 'q_h by hand');
  /* gable, 25 degrees, 20 ft2, zone 3r: -3.6 + 1.8 log(20/4)/log(50/4) = -2.453; p = 28.27 (-2.453 - 0.18) = -74.4 psf */
  let r = at('7-16', { theta: 25 }, 20); near(g(r, '3r'), -2.453, 0.001, '3r'); near(row(r, 0, '3r').neg, -74.4, 0.05, '3r, psf'); near(g(r, '2e'), -1.5, 1e-9, '2e'); near(r.D.a, 6, 1e-9, 'a');
  /* the steps of slope: 7 and 20 and 27 belong to the flatter side */
  [[7, 'roofLow'], [7.1, 'g20-16'], [20, 'g20-16'], [20.1, 'g27-16'], [27, 'g27-16'], [27.1, 'g45-16'], [45, 'g45-16']].forEach(([theta, s]) => assert.equal(at('7-16', { theta }, 20).D.R.set, s, String(theta)));
  /* hip, 15 degrees, h/b = 30/46.15 = 0.65, half way from 0.5 to 0.8: zone 1 at 20 ft2 (1.3 + 1.8)/2 = 1.55; zone 3 at 10 ft2 (1.8 + 2.6)/2 = 2.2 */
  const H = (B, A) => at('7-16', { theta: 15, roof: 'hip', B }, A); near(g(H(30 / 0.65, 20), 1), -1.55, 1e-9, 'half way'); near(g(H(30 / 0.65, 10), 3), -2.2, 1e-9, 'zone 3'); near(g(H(30 / 0.45, 20), 1), -1.3, 1e-9, '0.45'); near(g(H(30 / 0.9, 20), 1), -1.8, 1e-9, '0.9'); near(g(H(200, 20), 1), -1.3, 1e-9, 'the smaller side is L: 30/100');
  /* hip, 35 degrees, zone 3: 1.25 - 0.108 x 35 = -2.53 up to 9 - 0.135 x 35 = 4.3, not below 5 ft2; -1 from 50 ft2; at 20 ft2 -2.53 + 1.53 log 4 = -1.609. Zone 2r: 1 - 0.082 x 35 = -1.87 at 7, -1 at 100: -1.87 + 0.87 log(20/7)/log(100/7) = -1.527 */
  r = at('7-16', { theta: 35, roof: 'hip' }, 20); near(g(r, 3), -2.53 + 1.53 * lg(4), 1e-9, 'zone 3'); near(g(r, 3), -1.609, 0.001, 'zone 3'); near(g(r, '2r'), -1.527, 0.001, 'zone 2r');
  /* ASCE 7-22, hip, 36 degrees, half way from 27 to 45: zone 3 at 10 ft2 (2.0 + 2.4)/2 = 2.2 */
  near(g(at('7-22', { theta: 36, roof: 'hip' }, 10), 3), -2.2, 1e-9, '7-22, 36 degrees'); near(g(at('7-22', { theta: 15 }, 10), 2), -2.7, 1e-9, '7-22, gable, zone 2');
  /* the curve toward the roof is the same in both: one step, not an interpolation of equal numbers */ const ids = G.steps(at('7-22', { theta: 36, roof: 'hip' }, 30)).map(s => s.id); assert.ok(ids.includes('c1.3a') && !ids.includes('c1.3a1') && ids.includes('c1.3b1') && ids.includes('c1.3b2'));
  /* one slope, above 3 up to 10 degrees */ assert.equal(at('7-16', { theta: 3, roof: 'mono' }, 10).D.R.set, 'roofLow'); near(g(at('7-22', { theta: 9, roof: 'mono' }, 10), '3′'), -2.6, 1e-9, 'zone 3′'); assert.match(at('7-16', { theta: 12, roof: 'mono' }, 10).C[0].err, /10°.*12\.0°/);
  /* above 60 ft: 10 degrees or less has the figure of tall buildings, steeper roofs those of the lower ones */ assert.equal(at('7-16', { h: 80, theta: 10 }, 10).D.R.set, 'roofHigh'); assert.equal(at('7-16', { h: 80, theta: 11 }, 10).D.R.set, 'g20-16');
});
test('overhangs, by hand', () => {
  const at = (ed, b, A) => run(P => { P.ed = ed; Object.assign(P.bldg, { h: 30, hp: 0, B: 60, L: 100 }, b); P.comps = [cmp({ kind: 'over', am: 'ent', A })]; });
  /* flat, 10 ft2: both faces together 3.2 at the corners and 2.3 along the edges; (3.2 + 0.18) 28.27 = 95.5 psf */
  let r = at('7-16', { theta: 2 }, 10); near(row(r, 0, 3).neg, -3.38 * Q30, 1e-9, 'corner'); near(row(r, 0, 3).neg, -95.5, 0.05, 'corner, psf'); near(row(r, 0, 2).gn, -2.3, 1e-9, 'edge'); near(row(r, 0, 3).pos0, 0.3 * Q30, 1e-9, 'downward, without internal pressure');
  r = at('7-16', { theta: 15 }, 10); near(row(r, 0, '3r').gn, -4.7, 1e-9, 'gable, 3r'); assert.deepEqual(J(r.C[0].rows.map(q => q.z)), ['2e', '2n', '3e', '3r'], 'no zone inside the roof');
  /* ASCE 7-22: the roof above, 3.6, and the wall below, 1.0 */ r = at('7-22', { theta: 15 }, 10); near(row(r, 0, 3).gn, -4.6, 1e-9, '7-22'); near(row(r, 0, 3).neg, -4.78 * 0.85 * r.W.qh, 1e-9, '7-22, psf');
  assert.match(at('7-16', { theta: 15, roof: 'hip' }, 10).C[0].err, /30\.3-2F/); assert.match(at('7-16', { theta: 35, roof: 'hip' }, 10).C[0].err, /30\.3-2I/); near(row(at('7-16', { theta: 24, roof: 'hip' }, 200), 0, 3).gn, -1.5, 1e-9, 'hip, 24 degrees');
});
test('attached canopies, by hand', () => {
  const at = (z, b, o) => run(P => { Object.assign(P.bldg, { h: 30, hp: 0, B: 60, L: 100 }, b); P.comps = [cmp(Object.assign({ kind: 'can', z, am: 'min' }, o))]; }), up = r => -row(r, 0, 'n').gn;
  /* flat roof: h_e = h = 30 ft. h_c 27: 0.9, 1.37; 26: 0.867, 0.88; 15: 0.5, 0.57. Downward 0.9 x 28.27 = 25.4 psf, no internal pressure */
  near(up(at(27)), 1.37, 1e-9, '0.9'); near(up(at(26)), 0.88, 1e-9, '0.87'); near(up(at(15)), 0.57, 1e-9, '0.5'); near(row(at(15), 0, 'n').pos, 25.4, 0.05, 'downward'); near(row(at(27), 0, 'n').neg, -1.37 * Q30, 1e-9, 'upward');
  /* gable, 20 degrees, ridge along the 100 ft side: h_e = 30 - 0.5 x 30 tan 20 = 24.54 ft; h_c 20: 0.815 */
  const r = at(20, { theta: 20, ridge: 'L' }); near(r.E.he, 24.54, 0.005, 'h_e'); near(up(r), 0.88, 1e-9, '0.815'); near(up(at(20, { theta: 20, ridge: 'L', he: 21 })), 1.37, 1e-9, 'h_e entered'); assert.match(at(25, { theta: 20, ridge: 'L' }).C[0].err, /above the eave/); assert.match(at(15, { h: 61 }).C[0].err, /60 ft or less/);
  /* two surfaces; area 6 x 5 = 30 ft2: upper 1.12 - 0.40 log 3 = 0.929 */ const t = at(15, {}, { am: 'span', b: 6, w: 5, two: true }); near(t.C[0].A, 30, 1e-9, 'area'); near(-row(t, 0, 'u').gn, 0.929, 0.0005, 'upper'); assert.equal(t.C[0].rows.length, 3); assert.equal(r.C[0].rows.length, 1);
});
test('a tower of 160 ft: q at the height of the component toward the wall, q_h away from it', () => {
  const r = run(P => { P.bldg.h = 160; P.comps = [cmp({ kind: 'wall', am: 'min', z: 80 }), cmp({ kind: 'roof', am: 'min' }), cmp({ kind: 'fin', am: 'min', z: 100 })]; }), q = z => 0.00256 * 2.01 * (z / 900) ** (2 / 9.5) * 0.85 * 115 ** 2; near(r.W.qh, q(160), 1e-9, 'q_h'); near(row(r, 0, 4).pos, 0.9 * q(80) + 0.18 * q(160), 1e-9, 'toward'); near(row(r, 0, 5).neg, -1.98 * q(160), 1e-9, 'away'); [[1, 1.4], [2, 2.3], [3, 3.2]].forEach(([z, g]) => near(row(r, 1, z).neg, -(g + 0.18) * q(160), 1e-9, `roof zone ${z}`)); assert.equal(row(r, 1, 1).pos, 16); near(row(r, 2, 5).pos, 2.7 * q(160), 1e-9, 'fin'); near(r.D.a, 8, 1e-9, 'a');
});
test('ASCE 7-22: the boundary layer constants, and K_d in the pressure', () => {
  const r = run(P => { P.ed = '7-22'; }), q = 0.00256 * 2.41 * (45 / 2460) ** (2 / 9.8) * 115 ** 2; near(r.W.qh, q, 1e-9, 'q_h without K_d'); near(row(r, 0, 5).pos, 2.4 * 0.85 * q, 1e-9, 'fin'); near(row(r, 1, 4).neg, (0.9 * (-1.1 + 0.3 * Math.log10(4) / Math.log10(50)) - 0.18) * 0.85 * q, 1e-9, 'wall, A 40');
  /* the constants of the two editions at 15 ft, Exposure B, C and D: 0.57, 0.85, 1.03, both editions within 0.02 */
  ['B', 'C', 'D'].forEach((e, i) => ['7-16', '7-22'].forEach(ed => near(W.CWWind.site(Object.assign(M.defaults(), { ed, site: Object.assign(M.defaults().site, { exp: e }) })).kz(10).v, [0.57, 0.85, 1.03][i], 0.02, `${ed} ${e}`)));
});
/* a hill 100 ft high, L_h 200 ft, at the crest, Exposure C: K_1 = 1.05 x 0.5 = 0.525; K_2 = 1; K_3 = e^(-4 x 45/200) = 0.4066; K_zt = (1 + 0.21346)^2 = 1.4725 */
test('a hill, by hand; a low or flat one is not counted', () => {
  const H = o => P => Object.assign(P.site, { topo: 'hill', H: 100, Lh: 200, x: 0 }, o), v = val(run(H({}))); near(v.get('q.h.Kzt'), 1.4725, 0.0005, 'K_zt'); near(v.get('q.h.q'), 1.4725 * Q45, 0.02, 'q_h'); near(val(run(H({ H: 300 }))).get('q.h.K1'), 0.525, 1e-9, 'H/L_h not above 0.5'); near(val(run(H({ H: 300 }))).get('q.h.K3'), Math.exp(-4 * 45 / 600), 1e-9, '2H in place of L_h');
  [[{ H: 30 }, /below 0\.2/], [{ H: 14, Lh: 40 }, /below 15 ft/], [{ H: 50, Lh: 100, exp: 'B' }, /below 60 ft/]].forEach(([o, re]) => { const r = run(H(o)); assert.equal(r.W.kzt(45).v, 1); assert.ok(r.remarks.some(t => re.test(t)), String(re)); });
  near(run(P => { P.site.elev = 5000; }).W.Ke, 0.834, 0.001, 'K_e at 5000 ft'); near(val(run(P => { Object.assign(P.site, { topo: 'escarp', H: 100, Lh: 200, x: 100, side: 'down' }); })).get('q.h.K2'), 1 - 100 / 800, 1e-9, 'escarpment, downwind');
});
/* the lines against the equations of the guide to ASCE 7-10 (walls above 60 ft), and others found in print: c + m log A */
test('the coefficient lines against the equations in print', () => {
  [['wallLow', 'pos', 4, 1.1766, -0.1766], ['wallLow', 'neg', 4, -1.2766, 0.1766], ['wallLow', 'neg', 5, -1.7532, 0.3532], ['wallHigh', 'pos', 4, 1.1792, -0.2146], ['wallHigh', 'neg', 4, -1.0861, 0.1431], ['wallHigh', 'neg', 5, -2.5445, 0.5723], ['roofLow', 'neg', 2, -2.8297, 0.5297], ['roofLow', 'pos', 1, 0.4, -0.1], ['roofHigh', 'neg', 1, -1.6943, 0.2943], ['roofHigh', 'neg', 2, -2.712, 0.412], ['roofHigh', 'neg', 3, -3.73, 0.53]].forEach(([s, d, z, c, m]) => { const e = C.eq(C.SETS[s][d][z])[0]; near(e[2], c, 0.0006, `${s} ${d} ${z} c`); near(e[3], m, 0.0006, `${s} ${d} ${z} m`); });
  const p = C.SETS.wallLow.neg[5]; near(C.at(p, 1).v, -1.4, 0, 'small'); near(C.at(p, 10).v, -1.4, 0, '10'); near(C.at(p, 500).v, -0.8, 0, '500'); near(C.at(p, 9999).v, -0.8, 0, 'large'); near(C.at(p, Math.sqrt(5000)).v, -1.1, 1e-9, 'middle of the log scale');
});

/* ---------- a wide range ---------- */
const KS = [{ kind: 'fin', am: 'span', b: 2, L: 5, ang: 30 }, { kind: 'fin', am: 'min', at: 'h', ang: 90, z: 400 }, { kind: 'fin', fm: 'ent', cf: 1.9, src: 'test' }, { kind: 'wall', am: 'span' }, { kind: 'wall', am: 'ent', A: 800, zone: 'corner' }, { kind: 'roof', am: 'ent', A: 60 }, { kind: 'roof', am: 'min', zone: 'edge' }, { kind: 'par', am: 'ent', A: 25 }, { kind: 'ent', cp: 0.3, cn: -2, q: 'z', z: 12, src: 'test' }, { kind: 'ent', cp: 0, cn: 0, gi: false }], range = [];
['7-16', '7-22'].forEach(ed => ['B', 'C', 'D'].forEach((exp, i) => [20, 45, 60, 61, 400].forEach((h, j) => { const P = M.defaults(); P.ed = ed; Object.assign(P.site, { exp, V: 95 + 30 * i, elev: 2000 * i, topo: ['none', 'hill', 'escarp', 'ridge', 'hill'][j], H: 120, side: j % 2 ? 'up' : 'down', x: 60 }); Object.assign(P.bldg, { h, hp: h + [0, 2, 4][(i + j) % 3], theta: [0, 6, 9, 25][(i + j) % 4], encl: ['enc', 'popen', 'part', 'open'][(i + 2 * j) % 4], B: 40 + 90 * i, L: 200 }); P.comps = KS.map(c => cmp(c)); range.push([`${ed} ${exp} ${h}`, M.normalize(P)]); })));
/* steeper roofs, overhangs and canopies: every figure of both editions */
const KR = [{ kind: 'roof', am: 'span' }, { kind: 'roof', am: 'min', zone: 'edge' }, { kind: 'over', am: 'span', L: 4, w: 2 }, { kind: 'over', am: 'ent', A: 90, zone: 'corner' }, { kind: 'can', am: 'span', z: 9, b: 6, w: 5, two: true }, { kind: 'can', am: 'ent', A: 300, z: 20 }, { kind: 'fin', am: 'span', b: 1, L: 4, z: 9 }];
['7-16', '7-22'].forEach(ed => [['gable', [5, 15, 24, 40]], ['hip', [6, 15, 24, 35, 45]], ['mono', [2, 8, 20]]].forEach(([roof, T]) => T.forEach((theta, i) => { const P = M.defaults(); P.ed = ed; Object.assign(P.bldg, { h: [25, 42, 58, 70][i % 4], hp: 0, B: 60, L: 90, theta, roof, ridge: i % 2 ? 'B' : 'L' }); P.comps = KR.map(c => cmp(c)); range.push([`${ed} ${roof} ${theta}`, M.normalize(P)]); })));
test('54 projects, every roof, every kind of component: no NaN, every step shown once, on the tab its link opens, and typeset; valid drawings', () => {
  const bad = [], seen = new Set(), BAD = /NaN|undefined|Infinity|\[object/, tex = (s, w) => { if (!s || seen.has(s)) return; seen.add(s); try { katex.renderToString(s, { ...W.SharedSteps.katexOpt, throwOnError: true }); } catch (e) { bad.push(`${w}: ${s} (${e.message.slice(0, 80)})`); } }; let n = 0;
  range.forEach(([at, P]) => {
    const r = G.run(P), ids = new Set(), all = G.steps(r), model = B.model(r); assert.deepEqual(J(r.issues), [], at); if (BAD.test(JSON.stringify(model))) bad.push(`${at}: report: ${JSON.stringify(model).match(/.{0,60}(NaN|undefined|Infinity|\[object).{0,20}/)[0]}`);
    B.TABS.forEach(([t]) => B.cards(r, t).forEach(c => c.items.forEach(q => { if (q.type !== 'steps') return; q.steps.forEach(x => { n++; if (ids.has(x.id)) bad.push(`${at}: ${x.id} twice`); ids.add(x.id); if (!Number.isFinite(x.value) && typeof x.value !== 'string') bad.push(`${at}: ${x.id} = ${x.value}`); if (B.tabOf(x.id) !== t) bad.push(`${at}: ${x.id} opens ${B.tabOf(x.id)}, is on ${t}`); tex(x.sym, x.id); tex(x.eq, x.id); tex(x.sub, x.id); if (/katex-error/.test(line(x))) bad.push(`${at}: ${x.id} does not typeset`); }); })));
    all.forEach(x => { if (!ids.has(x.id)) bad.push(`${at}: ${x.id} is worked but not shown`); ((x.note || '').match(/§([\w.]+\w)/g) || []).forEach(t => { if (!ids.has(t.slice(1))) bad.push(`${at}: ${x.id} refers to ${t}`); }); });
    r.C.forEach(q => { if (q.err) return; q.rows.forEach(w => { if (!ids.has(w.kp) || !ids.has(w.kn)) bad.push(`${at}: ${q.k} ${w.z}: no step`); if (!(w.pos >= 16 - 1e-9) || !(w.neg <= -16 + 1e-9)) bad.push(`${at}: ${q.k} ${w.z} below the least pressure`); const v = new Map(all.map(s => [s.id, s.value])); near(Math.abs(v.get(w.kp)), Math.abs(w.pos), 1e-9, `${at} ${w.kp}`); near(Math.abs(v.get(w.kn)), Math.abs(w.neg), 1e-9, `${at} ${w.kn}`); }); });
    ['D', 'B'].forEach(paper => { const b = W.CWDraw.build(r, { paper }), v = W.SharedDxf.validate(b.D.toDXF()); assert.ok(v.ok, `${at} ${paper}: ${v.errors.slice(0, 2)}`); assert.equal(b.sheets.length, 2); }); [W.CWDraw.figZones(r), W.CWDraw.figProfile(r)].concat(r.C.map(q => W.CWDraw.figCurve(r, q) + (q.kind === 'fin' ? W.CWDraw.figFin(r, q) : ''))).forEach(s => { if (BAD.test(s)) bad.push(`${at}: figure`); });
  }); assert.deepEqual(bad.slice(0, 8), []); assert.ok(n > 1500, String(n));
});
test('the pressures move the right way', () => {
  const f = g => run(P => { P.comps = KS.slice(0, 1).concat(KS.slice(3, 4)).map(c => cmp(c)); g(P); }).C.map(q => [q.pos.pos, -q.neg.neg]), a = f(() => {}), up = (g, m) => f(g).forEach((v, i) => v.forEach((x, j) => assert.ok(x > a[i][j] + 1e-9, `${m} ${i} ${j}`))); up(P => { P.site.V = 130; }, 'speed'); up(P => { P.site.exp = 'D'; }, 'exposure'); up(P => { P.bldg.h = 55; }, 'height'); const e = f(P => { P.site.elev = 4000; }); assert.ok(e[0][0] < a[0][0]);
  let last = 1e9; [5, 10, 20, 50, 100, 300, 500, 900].forEach(A => { const v = run(P => { P.comps = [cmp({ kind: 'fin', am: 'ent', A, z: 40 })]; }).C[0].pos.pos; assert.ok(v <= last + 1e-9); last = v; }); near(last, 1.5 * Q45, 1e-9, 'large area: 0.7 + 0.8'); [10, 45, 90].forEach(ang => near(run(P => { P.comps = [cmp({ kind: 'fin', am: 'min', z: 40, ang })]; }).C[0].pos.pos, 2.4 * Q45, 1e-9, 'the angle does not change the net pressure'));
});
test('the inputs that cannot be worked are named; the assumptions and symbols are there', () => {
  const is = f => { const P = M.defaults(); f(P); return G.run(P).issues.join(' '); }; assert.match(is(P => { P.comps = []; }), /Add a component/); assert.match(is(P => { P.site.V = 20; }), /wind speed/); assert.match(is(P => { P.comps[0].b = 0; }), /Vertical fins: enter its span/); assert.match(is(P => { P.comps.push(cmp({ kind: 'ent', cn: 1 })); }), /negative/);
  range.forEach(([, P]) => { const o = W.CWNotes.of(P); ['basis', 'q', 'zones', 'fin', 'cc', 'coef', 'drawings'].forEach(k => { assert.ok(o[k].length, k); o[k].forEach(t => assert.ok(!/undefined|NaN|false|pending engineer/i.test(t), t)); }); W.CWNotes.symbols(P).forEach(([s]) => katex.renderToString(s, { throwOnError: true })); });
  /* what is not worked has no note on how it is */ const cc = (roof, theta, h, ed) => { const P = M.defaults(); P.ed = ed; Object.assign(P.bldg, { roof, theta, h }); P.comps = ['over', 'can'].map(kind => cmp({ kind })); return W.CWNotes.of(M.normalize(P)).cc.join(' '); }; assert.doesNotMatch(cc('hip', 35, 30, '7-16'), /overhang/i); assert.match(cc('hip', 35, 30, '7-22'), /are added/); assert.match(cc('gable', 25, 30, '7-16'), /both faces together/); assert.match(cc('gable', 2, 30, '7-22'), /Canopy/); assert.doesNotMatch(cc('gable', 2, 80, '7-22'), /Canopy|Overhang/);
  const r = run(P => { P.ed = '7-22'; P.site.rc = 'IV'; P.bldg.encl = 'open'; P.comps.push(cmp({ kind: 'ent' })); }); ['tornado', 'open', 'where the entered'].forEach(t => assert.ok(r.remarks.some(q => q.includes(t)), t));
});
test('the report lists the heights in use: the roof at h, the parapet at its top', () => {
  const r = run(P => { P.bldg.h = 30; P.bldg.hp = 34; P.comps = [cmp({ kind: 'roof', z: 99 }), cmp({ kind: 'par', z: 99 }), cmp({ kind: 'wall', z: 21 })]; }), t = B.inputs(r).find(q => q.id === 'ic').items[0].rows.map(q => q[4].t); assert.deepEqual(J(t), ['30.0', '34.0', '21.0']);
});
test('the saved project: round trip, fields kept, another file refused', () => {
  const P = M.normalize(M.defaults()); P.title.name = 'A'; P.comps.push(cmp(KS[8])); assert.deepEqual(J(M.fromFile(J(M.toFile(P))).project), J(P)); const Q = J(P); Q.later = { a: 1 }; Q.comps[0].later = 2; Q.site.exp = 'Z'; delete Q.comps[1].w; const N = M.normalize(Q); assert.deepEqual([J(N.later), N.comps[0].later, N.site.exp, N.comps[1].w], [{ a: 1 }, 2, 'C', 5]); assert.throws(() => M.fromFile({ format: 'x' }), /not a Components/); assert.throws(() => M.normalize({ schema: 'ccwind.project', v: 2 }), /newer version/); assert.ok(Object.values(M.KEYS).every(k => k.startsWith('ccwind.')));
  const st = { d: {}, getItem(k) { return this.d[k] || null; }, setItem(k, v) { this.d[k] = v; } }; assert.ok(M.save(st, P)); assert.deepEqual(J(M.load(st).project), J(P)); st.d[M.KEYS.current] = '{bad'; assert.equal(M.load(st).unreadable, true); assert.equal(st.d[M.KEYS.unreadable], '{bad');
});
test('the page loads every file of the app, and each exists', () => {
  const d = path.join(ROOT, 'apps/cc-wind'), h = fs.readFileSync(path.join(d, 'index.html'), 'utf8'), f = [...h.matchAll(/'((?:\.\.\/\.\.\/shared|engine|ui|report)\/[\w-]+\.(?:js|css))'/g)].map(m => m[1]); f.forEach(q => assert.ok(fs.existsSync(path.join(d, q)), q)); ['engine', 'ui', 'report'].forEach(k => fs.readdirSync(path.join(d, k)).forEach(q => assert.ok(f.includes(`${k}/${q}`), `${k}/${q} is not loaded`))); assert.ok(!/type="module"/.test(h));
});
