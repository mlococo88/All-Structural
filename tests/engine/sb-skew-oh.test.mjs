// SBOSK (2026-12-31; CLAUDE.md §4): skewed braces and the deck overhang brackets' torsion (engine/crossframes.js): a brace at θ from square to the girders
// carries M_oh/cos θ about its own axis (statics; AASHTO LRFD 10th Ed. C6.7.4.2.2 gives the same form for M_br); before: M_oh. The bay shear 1.5M_oh/S
// does not change. And the part of the wind force along the girder, F_w tan θ, with its bottom flange stress, shown (Art. 6.7.4.2.1). Made-up bridge.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';
import { FILES, E } from './gfx-fixture.mjs';

const W = loadShared(...FILES, E('ui/sub.js'), E('ui/constructibility.js'), E('ui/framing.js'), E('ui/gfxa.js')), M = W.SBDModel, C = W.SBDConstr;
W.SBDReportData.install();
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m || ''} ${a} vs ${b}`), c20 = Math.cos(20 * Math.PI / 180);
/* the bridge of sb-bracket-torsion.test.mjs: 60 ft simple span, 5 girders at 8 ft (S = 96 in), flanges 14 × 1, web 21 × 1/2, braces at 20 ft, M_oh = 749.9 kip-in */
function bridge(sk, o) {
  const P = M.newProject(); o = o || {}; P.spans = { ...P.spans, lengths: [60], continuity: 'simple' }; P.xs.bays = [8, 8, 8, 8]; P.xs.skews = [sk, sk]; P.deck.haunch = 2; P.framing.splices = []; if (o.par) P.framing.orient = 'parallel';
  P.girders.forEach(g => { g.segments = [{ x0: 0, x1: 60, D: 21, tw: 0.5, topB: 14, topT: 1, botB: 14, botT: 1 }]; });
  P.crossframes.dia = { ...P.crossframes.dia, on: o.xf ? 'no' : 'yes', shape: 'MC12x31', nb: 3, pitch: 3, ecc: 3.5 }; if (o.type) P.crossframes.type = o.type;
  P.constr = { oh: { ...C.OH_DEF, tor: o.tor || 'brace' } }; return P;
}
const build = P => { const B = W.SBDFramingUI.build({ P, g: 0 }); assert.ok(!B.err, B.err); return B; };
const ck = (B, id) => B.C.find(c => c.id === id), it = (c, re) => c.items.find(q => re.test(q.loc)), st = (B, id) => B.R.steps.find(s => s.id === id);

test('SBOSK: hand check, diaphragm at θ = 20°: M_oh/cos θ, the shear as square, the bolts', () => {
  // M_oh/cos θ = 749.925/0.939693 = 798.05 kip-in (before 749.93); M_br/cos θ = 170.17/0.939693 = 181.09; together 979.15 (before 931.02)
  // V = (2(170.17) + 1.5(749.925))/96 = 15.263 kip, as square; bolts (3 at 3 in, Σy² = 18 in²): M = 979.15 + 15.263(3.5) = 1,032.57;
  // f = √((15.263/3)² + (1,032.57(3)/18)²) = 172.17 kip (before: M = 984.44, f = 164.15)
  const B = build(bridge(20, { par: 1 })), D = B.R.DIA.i, e = B.R.DIA.e; near(B.R.SB.Mbr, 170.17, 0.01); near(B.I.p.ohT.M, 749.925, 1e-3); near(D.Moh, 798.05, 0.01); near(D.Mcn, 979.15, 0.01); near(D.V, 15.263, 0.001); near(D.fmax, 172.17, 0.01);
  near(D.Moh, 749.925 / c20, 1e-6); near(D.V, (2 * B.R.SB.Mbr + 1.5 * 749.925) / 96, 1e-6);
  // the bearing line, half of L_b: 455.96/cos 20° = 485.23; M_br as square there (C6.7.4.2.2: intermediate braces)
  near(e.Moh, 485.23, 0.01); near(e.Mcn, B.R.SB.Mbr + 485.23, 0.01);
  const m = it(ck(B, 'CFD'), /^Brace moment/); assert.match(m.loc, /M_br\/cos θ and overhang bracket torsion M_oh\/cos θ/); near(m.demand, 979.15, 0.01);
  near(st(B, 'cf.oh.MS').value, 798.05, 0.01); assert.equal(st(B, 'cf.oh.MS').sub, '\\frac{749.9}{\\cos(20.00°)}'); near(st(B, 'cf.oh.MeS').value, 485.23, 0.01); near(st(B, 'cf.oh.Mc').value, 979.15, 0.01); near(st(B, 'cf.oh.V').value, 15.263, 0.001);
  assert.match(ck(B, 'CFD').note, /at θ = 20\.00° from square to the girders carries M_oh\/cos θ = 798 kip-in/); assert.match(ck(B, 'CFE').note, /M_oh\/cos θ = 485 kip-in/); assert.ok(!B.C.some(c => /not divided by cos/.test(c.note || '')));
  const ids = new Set(B.R.steps.map(s => s.id)); B.C.forEach(c => c.items.forEach(i => assert.ok(!i.step || ids.has(i.step), i.step)));
});

test('SBOSK: hand check, cross-frames at θ = 20°: chords M_oh/(h cos θ), diagonals 1.5M_oh L_d/(S h) with L_d along the skew', () => {
  // h = 16 in: chord 798.05/16 = 49.88 kip (before 46.87); X: L_d = √((96/0.939693)² + 16²) = 103.41 in: 1.5(749.925)/96 (103.41/16) = 75.73 kip (before 71.28)
  // K: L_d = √((48/0.939693)² + 16²) = 53.53 in: 39.20 kip (before 37.06)
  [['X', 75.73], ['Kb', 39.20], ['Kt', 39.20]].forEach(([type, F]) => { const B = build(bridge(20, { par: 1, xf: 1, type })), f = B.R.combos.find(q => q.id === 'Con').f; near(B.R.h, 16, 1e-9); f.forEach(q => near(q.oh, q.e.k === 'diag' ? F : 49.88, 0.01, `${type} ${q.e.lbl}`));
    near(st(B, 'cf.oh.Fc').value, 49.88, 0.01); near(st(B, 'cf.oh.Fd').value, F, 0.01); assert.match(ck(B, 'CF7').note, /Chords: M_oh\/\(h cos θ\)/);
    // the vertical part of the diagonal's force is the bay shear, as square
    const d = f.find(q => q.e.k === 'diag'); near(d.oh * 16 / d.e.Lm, 1.5 * 749.925 / 96, 1e-6); });
});

test('SBOSK: the intermediate braces square, the bearing lines at 30°: only the end diaphragm is changed; the cross-frame members take the larger angle', () => {
  const B = build(bridge(30)), o = B.I.p.ohT; assert.equal(B.R.p.skB.th, 0); near(B.R.p.skB.thE, 30, 1e-6); near(B.R.DIA.i.Moh, o.M, 1e-9); near(B.R.DIA.e.Moh, o.Me / Math.cos(Math.PI / 6), 1e-6); assert.equal(st(B, 'cf.oh.MS'), undefined); near(st(B, 'cf.oh.MeS').value, B.R.DIA.e.Moh, 1e-9);
  const X = build(bridge(30, { xf: 1 })); X.R.combos.find(q => q.id === 'Con').f.filter(q => q.e.k !== 'diag').forEach(q => near(q.oh, o.M / Math.cos(Math.PI / 6) / X.R.h, 1e-6));
});

test('SBOSK: F_w tan θ and its bottom flange stress; square or no brackets: nothing added', () => {
  // F_w tan 20° on the 14 × 1 in bottom flange: F_w(0.36397)/14
  const B = build(bridge(20, { par: 1 })), T = B.R.TAN, Fw = Math.max(B.R.W.III.Fw, B.R.W.V.Fw); near(T.F, Fw * 0.363970, 1e-5); near(T.f, T.F / 14, 1e-12); near(st(B, 'cf.tan.F').value, T.F, 1e-12); near(st(B, 'cf.tan.f').value, T.f, 1e-12); assert.ok(T.f < 0.1);
  ['CFD', 'CFE'].forEach(id => assert.match(ck(B, id).note, /Art\. 6\.7\.4\.2\.1 asks for its effect to be considered at a skewed end unit: taken by the bottom flange alone it is 0\.0\d\d ksi/));
  const Z = build(bridge(0)); assert.equal(Z.R.TAN, null); assert.equal(Z.I.p.tanF, undefined); ['cf.tan.F', 'cf.tan.f', 'cf.oh.MS', 'cf.oh.MeS'].forEach(i => assert.equal(st(Z, i), undefined, i)); near(Z.R.DIA.i.Moh, 749.925, 1e-3); assert.ok(!Z.C.some(c => /M_oh\/cos θ|tan θ/.test(c.note || '')));
  const t = build(bridge(20, { par: 1, tor: 'temp' })); assert.equal(t.R.DIA.i.Moh, undefined); assert.equal(st(t, 'cf.oh.MS'), undefined);
  const secs = JSON.stringify(W.SBDReportBuild.model(W.SBDReportData.compute(bridge(20, { par: 1 }), 0, { want: { an: true, frm: true, cf: true } }), {}).sections); assert.ok(secs.includes('Bracket torsion about the axis of a diaphragm')); assert.ok(secs.includes('stress in the least bottom flange'));
});
