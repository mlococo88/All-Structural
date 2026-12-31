// SBPSB (engineer 2026-12-31; CLAUDE.md §4): the stability bracing stiffness of AASHTO LRFD 10th Ed. Art. 6.7.4.2.2 (engine/crossframes.js):
// required stiffness C L/(φ_sb n E I_yeff)(M_u/C_b)², C = 2.4 (Eq. -2) or 3.6 (Eq. -3), φ_sb = 0.80 (Art. 6.5.4.2); before: 2.4 and 3.6/0.75, no φ_sb;
// the 0.8 test against the girder depth; before: the web depth; β_sec by Eq. -12, the web above and below the brace in series; before: one term over h_o.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';
import { FILES, E } from './gfx-fixture.mjs';

const W = loadShared(...FILES, E('ui/sub.js'), E('ui/constructibility.js'), E('ui/framing.js'), E('ui/gfxa.js')), X = W.SBDCrossframes, J = o => JSON.parse(JSON.stringify(o));
W.SBDReportData.install();
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m || ''} ${a} vs ${b}`);
const run = (mut, env) => { const p = J(X.DEF); (mut || (() => {}))(p); const R = X.compute(p, env || null); assert.equal(R.errors.length, 0); return { R, S: R.SB, C: X.checks(R) }; };
const ck = (C, id) => C.find(c => c.id === id), st = (R, id) => R.steps.find(s => s.id === id), sys = C => ck(C, 'CF8').items.find(i => i.loc === 'System, β_T');
const dia = shape => p => { p.dia = { ...p.dia, on: 'yes', shape, end: 'yes' }; };
// built-in inputs: D = 60, t_w = 0.5625, t_c = 0.75, t_t = 1.125 (girder depth 61.875 in, 0.8 of it 49.50), I_yeff = 574.98 in⁴, L = 1,320 in, n = 3, M_u = 24,984 kip-in,
// C_b = 1.0, L_b = 300 in, h_o = 60.9375 in; connection plate 5 × 1/2 one side

test('SBPSB: hand check, required stiffness, C = 2.4 and 3.6 over φ_sb = 0.80; the equation numbers', () => {
  // 1,320(24,984)²/(3(29,000)(574.98)) = 16,471.2; × 2.4/0.80 = 49,413 (before 39,531); × 3.6/0.80 = 74,120 (before 3.6/0.75: 79,062)
  const a = run(p => { p.h = 52; }), b = run(p => { p.h = 48; }); assert.equal(a.S.C, 2.4); assert.equal(b.S.C, 3.6); assert.equal(a.S.phS, 0.8);
  near(a.S.bReq, 49413.5, 1); near(b.S.bReq, 74120.2, 1); near(a.S.Mbr, 389.226, 1e-3); near(b.S.Mbr, 583.839, 1e-3);
  assert.match(st(a.R, 'cf.sb.Mbr').ref, /6\.7\.4\.2\.2-14$/); assert.match(st(b.R, 'cf.sb.Mbr').ref, /6\.7\.4\.2\.2-15$/);
  assert.match(st(a.R, 'cf.sb.bReq').ref, /6\.7\.4\.2\.2-2; φ_sb Art\. 6\.5\.4\.2$/); assert.match(st(b.R, 'cf.sb.bReq').ref, /6\.7\.4\.2\.2-3; /);
  assert.equal(st(a.R, 'cf.sb.bReq').sub, '\\frac{2.4(1{,}320)}{0.80(3)(29{,}000)(574.98)}\\left(\\frac{24{,}984}{1.00}\\right)^{2}');
});

test('SBPSB: the 0.8 test takes the girder depth, web and flanges: 0.8(61.875) = 49.50 in', () => {
  const at = h => run(p => { p.h = h; }).S; assert.equal(at(49.5).full, true); assert.equal(at(49.5).bsec, Infinity); assert.equal(at(49.4).full, false); assert.ok(isFinite(at(49.4).bsec));
  assert.equal(at(48).full, false);   // before: 48 ≥ 0.8(60)
  const n = run(p => { p.h = 52; p.sb.full = 'no'; }).S; assert.equal(n.C, 3.6); assert.ok(isFinite(n.bsec));   // plates not full depth or not attached: Eq. -3 and Eq. -12 (before: C = 3.6 with β_sec infinite)
});

test('SBPSB: hand check, β_sec of Eq. -12, W21x44 diaphragm (d = 20.7 in) on a 60 in web', () => {
  // h_t = (60 + 1.125 − 0.75 − 20.7)/2 = 19.8375 in; h_b = (60 + 0.75 − 1.125 − 20.7)/2 = 19.4625 in; t_s b_s³/12 = 0.5(125)/12 = 5.2083
  // above: 3.3(29,000)/19.8375 (60/19.8375)² (1.5(19.8375)(0.17798)/12 + 5.2083) = 4,824.2(9.1481)(5.6497) = 249,331; below: 4,917.1(9.5040)(5.6413) = 263,633
  // in series 128,141 kip-in/rad (before: 3.3(29,000)/60.9375 (1.5(60.9375)(0.17798)/12 + 5.2083) = 10,309)
  // β_br = 6(29,000)(826.22)/114 = 1,261,070; β_g = 471,577; β_T = 93,306 ≥ 74,120: 0.794, pass (before 10,008 against 79,062: 7.90, fail)
  const { R, S, C } = run(dia('W21x44')), w = S.WD; near(w.hT, 19.8375, 1e-9); near(w.hB, 19.4625, 1e-9); near(w.bsT, 249331, 1); near(w.bsB, 263633, 1); near(S.bsec, 128141, 1);
  near(R.DIA.i.bT, 93306, 1); ['CFD', 'CFE'].forEach(id => { const i = ck(C, id).items.find(q => /^Torsional brace system/.test(q.loc)); assert.equal(i.st, 'pass'); near(i.r, 0.7944, 1e-4); assert.match(ck(C, id).note, /divided by φ_sb = 0\.80/); });
  near(st(R, 'cf.sb.hT').value, 19.8375, 1e-9); near(st(R, 'cf.sb.bsB').value, 263633, 1); near(st(R, 'cf.cfe.bsec').value, 128141, 1); assert.match(st(R, 'cf.sb.bsT').ref, /-12$/);
});

test('SBPSB: hand check, β_sec of a cross-frame h = 40 in between work points', () => {
  // h_t = (60 + 0.375 − 40)/2 = 10.1875, h_b = 9.8125; above 3.3(29,000)/10.1875 (5.8896)² (0.22664 + 5.2083) = 1,770,962; below 1,978,819; in series 934,565 (before 10,309)
  // β_T = (1/802,273 + 1/934,565 + 1/471,577)⁻¹ = 225,376 ≥ 74,120: 0.329 (before 7.94)
  const { S, C } = run(p => { p.h = 40; }); near(S.WD.hT, 10.1875, 1e-9); near(S.WD.hB, 9.8125, 1e-9); near(S.WD.bsT, 1770962, 2); near(S.bsec, 934565, 1); near(S.bT, 225376, 1); near(sys(C).r, 0.3289, 1e-4); assert.equal(sys(C).st, 'pass');
  assert.match(ck(C, 'CF8').note, /for the web above and the web below the cross-frame \(its depth between work points\), in series/); assert.ok(!/confirm the coefficient|0\.75/.test(ck(C, 'CF8').note));
});

test('SBPSB: a pair of plates, copes, a brace that reaches a flange', () => {
  const w = (hm, CP, ts, bs) => { const S = { Dg: 60, tt: 1.125, tc: 0.75, tw: 0.5625 }; return X.webDist(S, hm, CP, ts, bs); };
  near(w(20.7, null, 0.5, 10).bsT, 4824.196 * (60 / 19.8375) ** 2 * (1.5 * 19.8375 * 0.5625 ** 3 / 12 + 0.5 * 1000 / 12), 5);   // both plates: b_s = 10 in
  const c = w(20.7, { cT: 1.5, cB: 1 }, 0.5, 5); near(c.hT, 21.3375, 1e-9); near(c.hB, 20.4625, 1e-9);
  const f = w(61, null, 0.5, 5); assert.equal(f.bsT, Infinity); assert.equal(f.bsB, Infinity); assert.equal(f.bsec, Infinity); const g = w(60, null, 0.5, 5); assert.ok(isFinite(g.bsT)); assert.equal(g.bsB, Infinity); near(g.bsec, g.bsT, 1e-6 * g.bsT);
});

test('SBPSB: "Automatic" takes the depth of the brace used, the diaphragm where there is one; tab and Report', () => {
  const P = W.SBDModel.defaultProject(), B = W.SBDFramingUI.build({ P, g: 0 }), S = B.R.SB; assert.equal(S.full, S.hBr >= 0.8 * (S.Dg + S.tc + S.tt)); assert.equal(B.R.p.sb.full, 'yes');
  const Q = W.SBDModel.defaultProject(); Q.crossframes = { ...(Q.crossframes || {}), dia: { ...((Q.crossframes || {}).dia || {}), on: 'yes', shape: 'W21x44', end: 'yes' } }; const D = W.SBDFramingUI.build({ P: Q, g: 0 }), ids = new Set(D.R.steps.map(s => s.id));
  assert.equal(D.R.SB.full, false); D.C.forEach(c => c.items.forEach(i => assert.ok(!i.step || ids.has(i.step), i.step)));
  const secs = JSON.stringify(W.SBDReportBuild.model(W.SBDReportData.compute(Q, 0, { want: { an: true, frm: true, cf: true } }), {}).sections); assert.ok(secs.includes('eb distortion stiffness above the brace')); assert.ok(secs.includes('6.7.4.2.2-3; φ_sb Art. 6.5.4.2'));
});
