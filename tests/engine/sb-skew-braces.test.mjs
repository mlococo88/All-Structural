// SBSKB (engineer 2026-12-30; CLAUDE.md §4): intermediate cross-frames and diaphragms set parallel to a skew (engine/crossframes.js), AASHTO LRFD 10th Ed.
// C6.7.4.2.2 (pp. 6-93, 6-97): M_br/cos θ, β_br cos²θ, S and L_d along the skew; at the supports S along the skew only. Before: the square values.
// Hand checks below, on the built-in inputs of the Cross-frames module with θ = 20°.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';
import { FILES, E } from './gfx-fixture.mjs';

const W = loadShared(...FILES, E('ui/sub.js'), E('ui/constructibility.js'), E('ui/framing.js'), E('ui/gfxa.js')), X = W.SBDCrossframes, J = o => JSON.parse(JSON.stringify(o));
W.SBDReportData.install();
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m || ''} ${a} vs ${b}`);
const run = (mut, th) => { const p = J(X.DEF); (mut || (() => {}))(p); if (th != null) p.skB = { th, thE: th }; const R = X.compute(p, null); assert.equal(R.errors.length, 0); return { R, C: X.checks(R) }; };
const con = R => R.combos.find(c => c.id === 'Con').f, ck = (C, id) => C.find(c => c.id === id), st = (R, id) => R.steps.find(s => s.id === id), c20 = Math.cos(20 * Math.PI / 180);
const proj = (skews, mut) => { const P = W.SBDModel.defaultProject(); P.xs.skews = skews; (mut || (() => {}))(P); const B = W.SBDFramingUI.build({ P, g: 0 }); assert.ok(!B.err, B.err); return B; };

test('SBSKB: hand check, cross-frames at θ = 20°: S = 114 in, h = 48 in, M_br = 583.84 kip-in', () => {
  // (SBPSB, 2026-12-31: h = 48 in is less than 0.8 of the girder depth, 49.50 in, so C = 3.6; before 2.4)
  // cos 20° = 0.939693. M_br/cos θ = 583.839/0.939693 = 621.309 kip-in; S/cos θ = 121.316 in; F_br = 621.309/48 = 12.9439 kip (square: 12.1633)
  // X: L_d = √(121.316² + 48²) = 130.467 in, 12.9439(130.467)/121.316 = 13.9203 kip (square: 13.198); K: L_d = √(60.658² + 48²) = 77.352 in, 2(12.9439)(77.352)/121.316 = 16.5063 kip (square: 15.902)
  // β_br: X A_dE S²h²/L_d³ cos²θ; K 2E S²h²/(8L_d³/A_d + S³/A_h) cos²θ, with A = 0.65(3.6094) = 2.3461 in² (L5x5x3/8, two leg rectangles), S = 121.316 in, cos²θ = 0.883022
  [['X', 130.467, 13.9203, 917347, 1076461], ['Kb', 77.3525, 16.5063, 742404, 850263], ['Kt', 77.3525, 16.5063, 742404, 850263]].forEach(([type, Ld, F, b, b0]) => { const t = p => { p.type = type; }, { R, C } = run(t, 20), Q = run(t).R;
    near(R.S, 114, 1e-9); near(R.SB.Mbr, 583.839, 0.001); near(R.SB.MbrS, 621.309, 0.001); near(R.SB.sk.S, 121.316, 0.001); near(R.SB.Lc, Ld, 0.001); near(R.SB.Ad, 2.34609, 1e-5);
    con(R).forEach(q => near(q.br, q.e.k === 'diag' ? F : 12.9439, 0.001, `${type} ${q.e.lbl}`)); near(R.SB.bbr, b, 2, type); near(Q.SB.bbr, b0, 2, type);
    // the square values where the skew clause has none: M_br itself, β_sec, β_g, β_T,req, wind
    ['Mbr', 'bsec', 'bg', 'bReq', 'C'].forEach(k => assert.equal(R.SB[k], Q.SB[k], k)); assert.equal(R.W.III.Fw, Q.W.III.Fw); near(R.SB.bT, 1 / (1 / R.SB.bbr + (isFinite(R.SB.bsec) ? 1 / R.SB.bsec : 0) + 1 / R.SB.bg), 1e-6);
    // the shear of the bay does not change: 2(M_br/cos θ)/(S/cos θ) = 2M_br/S (vertical part of the diagonals at one girder)
    const q = con(R).find(x => x.e.k === 'diag'); near((type === 'X' ? 2 : 1) * q.br * R.h / Ld, 2 * 583.839 / 114, 0.001);
    // steps and notes
    near(st(R, 'cf.sb.th').value, 20, 1e-12); near(st(R, 'cf.sb.MbrS').value, 621.309, 0.001); near(st(R, 'cf.sb.Sk').value, 121.316, 0.001); near(st(R, 'cf.sb.Fbr').value, 12.9439, 0.001); near(st(R, 'cf.sb.Fd').value, F, 0.001);
    assert.equal(st(R, 'cf.sb.Fd').sub, `${type === 'X' ? '' : '2'}(12.94)\\left(\\frac{${Ld.toFixed(2)}}{121.32}\\right)`); assert.match(st(R, 'cf.sb.bbr').eq, /\\cos\^\{2\}\\theta$/); assert.match(st(R, 'cf.sb.bbr').sub, /\\cos\^\{2\}\(20\.00°\)$/);
    ['CF7', 'CF8'].forEach(id => assert.match(ck(C, id).note, /C6\.7\.4\.2\.2\): the intermediate cross-frames are set parallel to a skew, up to θ = 20\.00°/)); });
});

test('SBSKB: hand check, diaphragms at θ = 20°: moment, shear, bolts and stiffness; the end diaphragm', () => {
  // M = 1.064178 M_br; V = 2M_br/S as square; β_br = 6EI/(S/cos θ) cos²θ = 0.829770(6EI/S); at the support 6EI/(S/cos θ) = 0.939693(6EI/S), M_br as square
  const on = p => { p.dia = { ...p.dia, on: 'yes', end: 'yes' }; }, A = run(on, 20), Q = run(on), D = A.R.DIA.i, D0 = Q.R.DIA.i, F = A.R.DIA.e, F0 = Q.R.DIA.e, M = A.R.SB.Mbr;
  near(D.Mbr, M / c20, 1e-9); near(D.Mbr / D0.Mbr, 1.064178, 1e-6); assert.equal(D.V, D0.V); near(D.V, 2 * M / 114, 1e-9); near(D.bbr / D0.bbr, 0.829770, 1e-6); near(D0.bbr, 6 * 29000 * D0.Ix / 114, 1e-6);
  near(D.M, M / c20 + D.V * (D.ec != null ? D.ec : D.ecc), 1e-9); assert.ok(D.fmax > D0.fmax); near(D.Mw, D0.Mw / c20, 1e-9); assert.ok(D.Mn < D0.Mn);   // SBSKL: L_b = S/cos θ (sb-skew-length.test.mjs; before: M_n as square); SBSKW: M_w = F_w d/cos θ (before: as square)
  near(F.bbr / F0.bbr, 0.939693, 1e-6); assert.equal(F.Mbr, F0.Mbr); assert.equal(F.fmax, F0.fmax); near(F.bT, 1 / (1 / F.bbr + (isFinite(F.est.bsec) ? 1 / F.est.bsec : 0) + 1 / A.R.SB.bg), 1e-6);
  const it = ck(A.C, 'CFD').items.find(i => /^Brace moment/.test(i.loc)); assert.match(it.loc, /M_br\/cos θ/); near(it.demand, M / c20, 1e-9); near(st(A.R, 'cf.cfd.bbr').value, D.bbr, 1e-9); assert.match(st(A.R, 'cf.cfe.bbr').label, /S along the bearing line/);
  assert.match(ck(A.C, 'CFD').note, /M_br\/cos θ = \d/); assert.match(ck(A.C, 'CFE').note, /are not applied at the supports/); assert.ok(!/M_br\/cos θ =/.test(ck(A.C, 'CFE').note)); assert.equal(st(A.R, 'cf.sb.bbr'), undefined);
});

test('SBSKB: the angle comes from the framing plan; square braces keep every value, step and note', () => {
  const Z = proj([0, 0, 0, 0]); assert.equal(Z.R.p.skB, undefined); assert.equal(Z.R.SB.sk, null); assert.equal(Z.R.SB.MbrS, Z.R.SB.Mbr); assert.equal(st(Z.R, 'cf.sb.th'), undefined); Z.C.forEach(c => assert.ok(!/Skew \(C6/.test(c.note || '')));
  const a = proj([18, 18, 18, 18]).R.p.skB; near(a.th, 18, 1e-6); near(a.thE, 18, 1e-6);   // parallel by 6.7.4.2.1
  const b = proj([30, 30, 30, 30]).R; assert.equal(b.p.skB.th, 0); near(b.p.skB.thE, 30, 1e-6); assert.equal(b.SB.sk, null); assert.equal(b.SB.MbrS, b.SB.Mbr);   // square to the girders: only the bearing lines
  near(proj([-30, -30, -30, -30], P => { P.framing = { ...W.SBDModel.defaultFraming(), ...(P.framing || {}), orient: 'parallel' }; }).R.p.skB.th, 30, 1e-6);   // chosen parallel
  const m = proj([10, -15, 5, 20]).R.p.skB; near(m.thE, 20, 1e-6); assert.ok(m.th > 5 && m.th < 20, `${m.th}`);   // unequal skews: the braces turn between the bearing lines
  // θ = 0 passed in: the same as none
  const n = run(null, 0).R, r = run().R; assert.deepEqual(J(n.steps), J(r.steps)); assert.equal(n.SB.bbr, r.SB.bbr);
});

test('SBSKB: the tab and the Report state it and work it', () => {
  const P = W.SBDModel.defaultProject(); P.xs.skews = [18, 18, 18, 18]; const B = W.SBDFramingUI.build({ P, g: 0 }), ids = new Set(B.R.steps.map(s => s.id)); B.C.forEach(c => c.items.forEach(i => assert.ok(!i.step || ids.has(i.step), i.step)));
  const secs = JSON.stringify(W.SBDReportBuild.model(W.SBDReportData.compute(P, 0, { want: { an: true, frm: true, cf: true } }), {}).sections);
  assert.ok(secs.includes('Brace moment of a skewed brace')); assert.ok(secs.includes('Girder spacing along the skew')); assert.ok(/set parallel to a skew, up to/.test(secs));
});
