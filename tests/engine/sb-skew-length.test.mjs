// SBSKL (engineer 2026-12-30; CLAUDE.md §4): the true length of a skewed cross-frame member and diaphragm in its buckling and slenderness checks
// (engine/crossframes.js), AASHTO LRFD 10th Ed. Arts. 6.9.4.4, 6.9.3, 6.8.4, 6.10.8.2.3a, 6.12.2.2.5, 6.9.4.1. Before: the square girder spacing S.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';
import { FILES, E } from './gfx-fixture.mjs';

const W = loadShared(...FILES, E('ui/sub.js'), E('ui/constructibility.js'), E('ui/framing.js'), E('ui/gfxa.js')), X = W.SBDCrossframes, J = o => JSON.parse(JSON.stringify(o));
W.SBDReportData.install();
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m || ''} ${a} vs ${b}`);
const run = (mut, th, thE) => { const p = J(X.DEF); (mut || (() => {}))(p); if (th != null) p.skB = { th, thE: thE == null ? th : thE }; const R = X.compute(p, null); assert.equal(R.errors.length, 0); return { R, C: X.checks(R) }; };
const ck = (C, id) => C.find(c => c.id === id), st = (R, id) => R.steps.find(s => s.id === id), PI2E = Math.PI ** 2 * 29000;
const dia = shape => p => { p.dia = { ...p.dia, on: 'yes', shape, end: 'yes' }; };
const proj = (skews, mut) => { const P = W.SBDModel.defaultProject(); P.xs.skews = skews; (mut || (() => {}))(P); const B = W.SBDFramingUI.build({ P, g: 0 }); assert.ok(!B.err, B.err); return { P, ...B }; };

test('SBSKL: hand check, X cross-frame members at θ = 20° (L5x5x3/8, S = 114 in, h = 48 in)', () => {
  // S/cos θ = 114/0.939693 = 121.316 in; diagonal √(121.316² + 48²) = 130.467 in (square 114, 123.693); A = 3.6094 in², r_x = 1.5565, r_z = 0.9898 in, QF_yA = 127.72 kip
  // chord: ℓ/r_x = 77.94 ≤ 80: 72 + 0.75(77.94) = 130.46; P_e = π²E(3.6094)/130.46² = 60.70 ≥ 0.44P_o = 56.20: P_n = 0.658^(127.72/60.70)(127.72) = 52.94, P_r = 50.30 kip (square 52.71)
  // diagonal: ℓ/r_x = 83.82 > 80: 32 + 1.25(83.82) = 136.77; P_e = 55.22 < 56.20: P_n = 0.877(55.22) = 48.43, P_r = 46.01 kip (square 49.52)
  // slenderness ℓ/r_z: 122.57 and 131.82 (square 115.18, 124.97), limit 140
  const { R, C } = run(null, 20), Q = run().R, m = R.mem, q = Q.mem;
  near(m.top.L, 121.316, 0.001); near(m.bot.L, 121.316, 0.001); near(m.diag.L, 130.467, 0.001); near(q.top.L, 114, 1e-9); near(q.diag.L, 123.693, 0.001);
  near(m.top.KLr, 130.46, 0.01); near(m.top.Pr, 50.30, 0.01); near(q.top.Pr, 52.71, 0.01); near(m.diag.KLr, 136.77, 0.01); near(m.diag.Pr, 46.01, 0.01); near(q.diag.Pr, 49.52, 0.01);
  near(m.top.slC, 122.57, 0.01); near(m.diag.slC, 131.82, 0.01); near(q.diag.slC, 124.97, 0.01);
  const kl = 32 + 1.25 * Math.hypot(114 / Math.cos(Math.PI / 9), 48) / m.diag.rx; near(m.diag.Pr, 0.95 * 0.877 * PI2E * m.diag.A / kl ** 2, 1e-9);
  // the wind forces and the tension, bolt and weld resistances do not change
  R.frames.forEach((e, i) => { assert.equal(e.unit, Q.frames[i].unit); assert.equal(e.L, Q.frames[i].L); }); ['Pyr', 'Pur', 'boltR', 'brgR'].forEach(k => assert.equal(m.diag[k], q.diag[k], k));
  near(ck(C, 'CF1').items[2].capacity, 46.01, 0.01); near(ck(C, 'CF3').items[2].demand, 131.82, 0.01);
  near(st(R, 'cf.diag.L').value, 130.467, 0.001); near(st(R, 'cf.top.L').value, 121.316, 0.001); assert.equal(st(R, 'cf.top.L').sub, '\\frac{114.00}{\\cos(20.00°)}');
  ['CF1', 'CF3'].forEach(id => assert.match(ck(C, id).note, /S\/cos θ = 121\.32 in/)); assert.ok(!/member lengths of the other checks/.test(ck(C, 'CF7').note)); assert.match(ck(C, 'CF7').note, /wind forces take the square spacing S/);
});

test('SBSKL: K-frames: half the skewed spacing in the split chord and the diagonals', () => {
  // S/(2cos θ) = 60.658 in; diagonal √(60.658² + 48²) = 77.352 in
  [['Kb', 121.316, 60.658], ['Kt', 60.658, 121.316]].forEach(([type, top, bot]) => { const { R } = run(p => { p.type = type; }, 20), m = R.mem;
    near(m.top.L, top, 0.001, type); near(m.bot.L, bot, 0.001, type); near(m.diag.L, 77.3525, 0.001, type); ['top', 'bot', 'diag'].forEach(k => near(st(R, `cf.${k}.L`).value, m[k].L, 1e-9));
    assert.equal(st(R, `cf.${type === 'Kb' ? 'bot' : 'top'}.L`).sub, '\\frac{114.00}{2\\cos(20.00°)}'); });
});

test('SBSKL: hand check, W21x44 diaphragm at θ = 20°: L_b = 121.32 in, Kℓ = 114.32 in', () => {
  // L_p = 42.09, L_r = 169.99 in: F_nc = [1 − (1 − 25/50)(121.32 − 42.09)/(169.99 − 42.09)](50) = 34.51 ksi (square 35.94); M_n = 34.51(79.83) = 2755 kip-in (square 2869)
  // Kℓ = 121.32 − 2(3.5) = 114.32 in (square 107); Kℓ/r_y = 114.32/1.2717 = 89.89 (square 84.14); P_ey = π²E(12.78)/89.89² = 452.7 kip (square 516.7); P_r = 316.6 kip (square 335.8)
  const D = run(dia('W21x44'), 20).R, D0 = run(dia('W21x44')).R; ['i', 'e'].forEach(k => { const d = D.DIA[k], q = D0.DIA[k];
    near(d.Fnc, 34.514, 0.001, k); near(q.Fnc, 35.944, 0.001, k); near(d.Mn, 2755.2, 0.1, k); near(q.Mn, 2869.4, 0.1, k); near(d.Fnc, (1 - 0.5 * (121.3163 - d.lt.Lp) / (d.lt.Lr - d.lt.Lp)) * 50, 1e-4);
    near(d.AX.KL, 114.316, 0.001); near(q.AX.KL, 107, 1e-9); near(d.AX.sl, 89.89, 0.01); near(q.AX.sl, 84.14, 0.01); near(d.AX.Pey, 452.66, 0.01); near(d.AX.Pr, 316.55, 0.01); near(q.AX.Pr, 335.83, 0.01);
    assert.equal(d.Vn, q.Vn); assert.equal(d.Mw, q.Mw); assert.equal(d.Vw, q.Vw); assert.equal(d.AX.Pt, q.AX.Pt); });
  ['cfd', 'cfe'].forEach(k => { near(st(D, `cf.${k}.Lb`).value, 121.316, 0.001); near(st(D, `cf.${k}.ax.L`).value, 114.316, 0.001); assert.equal(st(D, `cf.${k}.ax.L`).sub, '1.0(121.32 - 2(3.50))'); assert.match(st(D, `cf.${k}.Mn`).label, /L_b = S\/cos θ = 121\.32 in/); assert.equal(st(D0, `cf.${k}.Lb`), undefined); });
});

test('SBSKL: a channel: M_n of 6.12.2.2.5 at L_b = S/cos θ', () => {
  // C15x33.9: M_p = 2524, 0.7F_yS_x = 1462.6 kip-in, L_p = 42.25, L_r = 140.98 in: M_n = 2524 − (2524 − 1462.6)(121.32 − 42.25)/(140.98 − 42.25) = 1674 kip-in (square 1753)
  const R = run(dia('C15x33.9'), 20).R, d = R.DIA.i, q = run(dia('C15x33.9')).R.DIA.i, H = d.CH; near(d.Mn, 1674.0, 0.1); near(q.Mn, 1752.7, 0.1);
  near(d.Mn, H.Mp - (H.Mp - 0.7 * 50 * d.Sx) * (121.31627 - H.Lp) / (H.Lr - H.Lp), 0.01); near(d.AX.sl, 114.69, 0.01); assert.ok(d.AX.Pr < q.AX.Pr);
  assert.match(st(R, 'cf.cfd.Mn').label, /L_b = S\/cos θ = 121\.32 in/); assert.match(st(R, 'cf.cfd.Mn').note, /L_b = S\/cos θ and C_b = 1\.0 \(braced/);
});

test('SBSKL: each brace takes its own angle: intermediate, bearing lines, the larger for cross-frame members', () => {
  const { R, C } = run(null, 10, 25); near(R.skM.th, 25, 1e-12); near(R.mem.top.L, 114 / Math.cos(25 * Math.PI / 180), 1e-9); near(run(null, 25, 10).R.mem.top.L, R.mem.top.L, 1e-12);
  assert.match(ck(C, 'CF1').note, /θ = 25\.00° .* intermediate cross-frames \(10\.00°\) and the ones at the bearing lines \(25\.00°\)/);
  const D = run(dia('W21x44'), 0, 30), Q = run(dia('W21x44')).R.DIA; assert.equal(D.R.DIA.i.Mn, Q.i.Mn); assert.equal(D.R.DIA.i.AX.KL, 107); near(D.R.DIA.e.AX.KL, 114 / Math.cos(Math.PI / 6) - 7, 1e-9); assert.ok(D.R.DIA.e.Mn < Q.e.Mn);
  assert.ok(!/Skew: /.test(ck(D.C, 'CFD').note)); assert.match(ck(D.C, 'CFE').note, /along the bearing line, up to θ = 30\.00°/);
  // the stability bracing switch does not change the lengths
  const off = run(p => { dia('W21x44')(p); p.sb = { ...p.sb, on: 'no' }; }, 20).R; assert.ok(!off.SB); near(off.DIA.i.AX.KL, 114.316, 0.001); near(run(p => { p.sb = { ...p.sb, on: 'no' }; }, 20).R.mem.top.L, 121.316, 0.001);
});

test('SBSKL: square braces keep every value, step and note; the project, tab and Report', () => {
  const a = run(null, 0).R, b = run().R; assert.deepEqual(J(a.steps), J(b.steps)); assert.equal(b.skM, null); b.frames.forEach(e => assert.equal(e.Lm, e.L)); assert.equal(st(b, 'cf.top.L'), undefined); assert.equal(b.mem.top.L, 114);
  const Z = proj([0, 0, 0, 0]); Z.C.forEach(c => assert.ok(!/Skew: /.test(c.note || ''), c.id)); assert.ok(!Z.R.steps.some(s => /^cf\.(top|bot|diag)\.L$|^cf\.cf[de]\.Lb$/.test(s.id)));
  const B = proj([30, 30, 30, 30]); near(B.R.skM.th, 30, 1e-6); near(B.R.mem.top.L, B.R.S / Math.cos(Math.PI / 6), 1e-6);   // intermediates square, the frames on the bearing lines at 30°
  const ids = new Set(B.R.steps.map(s => s.id)); B.C.forEach(c => c.items.forEach(i => assert.ok(!i.step || ids.has(i.step), i.step)));
  const secs = JSON.stringify(W.SBDReportBuild.model(W.SBDReportData.compute(B.P, 0, { want: { an: true, frm: true, cf: true } }), {}).sections);
  assert.ok(secs.includes('length between work points along the skew')); assert.ok(/Skew: ℓ is the length of the member/.test(secs));
});
