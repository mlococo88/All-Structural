// SBSKW (engineer 2026-12-31; CLAUDE.md §4): the wind force of a skewed cross-frame or diaphragm along its own line (engine/crossframes.js). F_w = W L_b acts
// square to the girders at the bottom flange (AASHTO LRFD 10th Ed. Art. 4.6.2.7.1, Eq. C4.6.2.7.1-4), so a brace at θ carries F_w/cos θ. Before: F_w on the square truss.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';
import { FILES, E } from './gfx-fixture.mjs';

const W = loadShared(...FILES, E('ui/sub.js'), E('ui/constructibility.js'), E('ui/framing.js'), E('ui/gfxa.js')), X = W.SBDCrossframes, J = o => JSON.parse(JSON.stringify(o));
W.SBDReportData.install();
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m || ''} ${a} vs ${b}`);
const run = (mut, th, thE) => { const p = J(X.DEF); (mut || (() => {}))(p); if (th != null) p.skB = { th, thE: thE == null ? th : thE }; const R = X.compute(p, null); assert.equal(R.errors.length, 0); return { R, C: X.checks(R) }; };
const ck = (C, id) => C.find(c => c.id === id), st = (R, id) => R.steps.find(s => s.id === id), c20 = Math.cos(Math.PI / 9);
const dia = shape => p => { p.dia = { ...p.dia, on: 'yes', shape, end: 'yes' }; };

test('SBSKW: hand check, X cross-frame at θ = 20° (S = 114 in, h = 48 in, one angle size)', () => {
  // F_w = 0.14647(25) = 3.6617 kip; F_w/cos θ = 3.8967 kip. S/cos θ = 121.316, L_d = 130.467 in. Top work points held; the girder webs rigid; per unit EA:
  // k_b = 1/121.316 = 0.0082429; k_d cos² = 121.316²/130.467³ = 0.0066273. u_2/u_1 = k_b/(k_b + k_d cos²) = 0.55432
  // bottom chord share k_b(u_1 − u_2) = 0.35664, diagonal 1 horizontal 0.64336; × 1/cos θ = 1.064178: chord 0.37953; diagonals 0.68465(130.467/121.316) = 0.73629, 0.37953(1.07543) = 0.40816
  // (square: 0.35937, 0.69511, 0.38992)
  const { R, C } = run(null, 20), Q = run().R, u = R.frames.map(e => e.unit), q = Q.frames.map(e => e.unit);
  near(R.W.III.Fw, 3.66167, 1e-5); assert.equal(R.W.III.Fw, Q.W.III.Fw); [0, -0.37954, -0.73628, 0.40817].forEach((v, i) => near(u[i], v, 2e-5)); [0, -0.35937, -0.69511, 0.38992].forEach((v, i) => near(q[i], v, 1e-5));
  const kb = 1 / 121.31627, kd = 121.31627 ** 2 / 130.46704 ** 3, r = kb / (kb + kd), ch = kb * (1 - r) / (kb + kd - kb * r); near(-u[1], ch / c20, 1e-3); near(-u[2], (1 - ch) / c20 * 130.46704 / 121.31627, 1e-3);
  // the shear in the bay is F_w h/S, as square: the vertical parts of the two diagonals
  near((-u[2] + u[3]) * 48 / 130.46704, 48 / 114, 1e-6); near((-q[2] + q[3]) * 48 / 123.69317, 48 / 114, 1e-6);
  near(R.combos.find(c => c.id === 'StrIII').f[2].w, 0.73628 * 3.66167, 1e-3);   // 2.696 kip (square 2.545)
  near(st(R, 'cf.wIII.Fth').value, 3.89666, 1e-4); assert.match(st(R, 'cf.wIII.Fth').note, /F_w tan θ = 1\.33 kip/); assert.equal(st(Q, 'cf.wIII.Fth'), undefined);
  assert.match(st(R, 'cf.tr2').note, /^Length 130\.47 in\. f_w: the truss along the skew \(S\/cos θ = 121\.32 in\)/);
  ['CF1', 'CF2'].forEach(id => assert.match(ck(C, id).note, /a cross-frame at θ = 20\.00° carries F_w\/cos θ along its own line/)); assert.ok(!/wind forces take the square spacing/.test(ck(C, 'CF7').note));
});

test('SBSKW: K-frames: the loaded chord takes F_w/cos θ, the diagonals the unchanged bay shear', () => {
  // the bay shear is F_w h/S = 48/114 = 0.42105 per kip; one diagonal in each half of the bay carries it: 0.42105 L_d/h, L_d = √(60.658² + 48²) = 77.3525 in: 0.67853 (square L_d = 74.5185 in: 0.65367)
  [['Kb', [0, -1.064178, 0, 0.678531, -0.678531]], ['Kt', [0.532089, -0.532089, -0.532089, -0.678531, 0.678531]]].forEach(([type, want]) => { const u = run(p => { p.type = type; }, 20).R.frames.map(e => e.unit), q = run(p => { p.type = type; }).R.frames.map(e => e.unit);
    want.forEach((v, i) => near(u[i], v, 1e-5, `${type} ${i}`)); q.forEach((v, i) => near(u[i], v * (i < 3 ? 1 / c20 : 77.35253 / 74.51846), 1e-5, `${type} ${i}`)); });
});

test('SBSKW: hand check, W21x44 diaphragm at θ = 20°: P, M_w, bolts; the shear as square', () => {
  // F_w/cos θ = 3.6617/0.939693 = 3.8967 kip; M_w = 3.8967(62.5) = 243.54 kip-in (square 228.85); V_w = 2(243.54)/121.316 = 4.015 kip (as square 2(228.85)/114)
  // bolts (4 at 3 in, Σy² = 45 in², y_max = 4.5 in, e = 3.5 in): M = 243.54 + 4.015(3.5) = 257.59 kip-in; f = √((4.015/4)² + (257.59(4.5)/45 + 3.8967/4)²) = √(1.004² + 26.734²) = 26.75 kip (square 25.23)
  // axial with flexure: 3.8967/(2(316.55)) + 243.54/2755.2 = 0.00615 + 0.08839 = 0.0945
  const { R, C } = run(dia('W21x44'), 20), Q = run(dia('W21x44')).R; [['i', 'CFD'], ['e', 'CFE']].forEach(([k, id]) => { const d = R.DIA[k], q = Q.DIA[k], s = id.toLowerCase();
    near(d.Fw, 3.89666, 1e-5); assert.equal(d.FwB, q.Fw); near(d.Mw, 243.5415, 1e-3); near(q.Mw, 228.8542, 1e-3); near(d.Vw, 4.01499, 1e-5); near(d.Vw, 2 * d.Mw / d.SL, 1e-9); assert.equal(d.Vw, q.Vw);
    near(d.Mc, 257.594, 0.001); near(d.fw, 26.7524, 1e-4); near(q.fw, 25.2261, 1e-4); near(d.AX.ia, 0.09455, 1e-5); near(d.AX.pr, 3.89666 / 316.5548, 1e-6);
    near(st(R, `cf.${s}.Fwt`).value, 3.89666, 1e-5); assert.equal(st(R, `cf.${s}.Mw`).eq, 'F_{w,\\theta}d'); assert.equal(st(Q, `cf.${s}.Mw`).eq, 'F_{w}d'); assert.equal(st(Q, `cf.${s}.Fwt`), undefined);
    near(ck(C, id).items.find(i => /flexure M_w = F_w d\/cos θ/.test(i.loc)).demand, 243.54, 0.01); near(ck(C, id).items.find(i => /axial compression P = F_w\/cos θ/.test(i.loc)).demand, 3.8967, 1e-3); assert.match(ck(C, id).note, /the diaphragm carries F_w\/cos θ along its own line/); });
});

test('SBSKW: each diaphragm at its own angle; square braces as before; entered Strength forces', () => {
  const D = run(dia('W21x44'), 0, 30).R.DIA, Q = run(dia('W21x44')).R; assert.equal(D.i.Fw, Q.DIA.i.Fw); assert.equal(D.i.fw, Q.DIA.i.fw); near(D.e.Fw, Q.DIA.e.Fw / Math.cos(Math.PI / 6), 1e-12);
  assert.equal(Q.DIA.i.Vw, 2 * Q.DIA.i.Mw / Q.S);
  const a = run(null, 0), b = run(); assert.deepEqual(J(a.R.steps), J(b.R.steps)); assert.deepEqual(J(a.C), J(b.C)); b.C.forEach(c => assert.ok(!/Skew/.test(c.note || ''), c.id));
  near(run(null, 10, 25).R.frames[1].unit, run(null, 25, 0).R.frames[1].unit, 1e-12);   // one set of members: the larger angle
  const U = run(p => { p.user = { ...p.user, StrI: { top: 5, bot: 5, diag: 5 }, modeI: 'replace' }; }, 20); if (U.R.UM && U.R.UM.StrI === 'replace') assert.ok(!/Skew, wind/.test(ck(U.C, 'CF1').note));
});

test('SBSKW: the tab and the Report state it and work it', () => {
  const P = W.SBDModel.defaultProject(); P.xs.skews = [18, 18, 18, 18]; const B = W.SBDFramingUI.build({ P, g: 0 }), ids = new Set(B.R.steps.map(s => s.id)); B.C.forEach(c => c.items.forEach(i => assert.ok(!i.step || ids.has(i.step), i.step)));
  const secs = JSON.stringify(W.SBDReportBuild.model(W.SBDReportData.compute(P, 0, { want: { an: true, frm: true, cf: true } }), {}).sections);
  assert.ok(secs.includes('Wind force along a skewed cross-frame')); assert.ok(/Skew, wind \(Art/.test(secs));
});
