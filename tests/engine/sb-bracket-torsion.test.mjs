// SBOHB (engineer 2026-12-29: the overhang brackets' torsion in the cross-frame and diaphragm checks; CLAUDE.md §4): M_oh = (w_u L_b + γ_CL P_fm)a at each
// brace of the exterior girder (engine/constructibility.js ohTorsion), added to M_br in the checks (engine/crossframes.js). AASHTO LRFD 10th Ed.
// C6.10.3.4.1 (the effect of the bracket reactions on the cross-frame forces), C6.7.4.2.2 (brace forces with the other construction loads'
// first-order effects). Default (engineer 2026-12-29): temporary ties and struts of the contractor's design. Made-up bridge, hand check below.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';
import { FILES, E } from './gfx-fixture.mjs';

const W = loadShared(...FILES, E('ui/sub.js'), E('ui/constructibility.js'), E('ui/framing.js'), E('ui/gfxa.js')), M = W.SBDModel, C = W.SBDConstr, X = W.SBDCrossframes;
W.SBDReportData.install();
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m || ''} ${a} vs ${b}`);
/* 60 ft simple span, 5 girders at 8 ft (S = 96 in), PL 1 × 14 flanges, web 21 × 1/2, braces at 20 ft; the bracket inputs are the defaults (a 36 in, P_fm 3 kip);
   the braces carry the torsion (tor 'brace') unless o.oh.tor is 'temp', the default: nothing saved */
function bridge(o) {
  const P = M.newProject(); o = o || {}; P.spans = { ...P.spans, lengths: o.L || [60], continuity: o.cont || 'simple' }; P.xs.bays = [8, 8, 8, 8]; P.xs.skews = P.spans.lengths.map(() => 0).concat(0); P.deck.haunch = 2; P.framing.splices = [];
  const Lt = P.spans.lengths.reduce((a, b) => a + b, 0); P.girders.forEach(g => { g.segments = [{ x0: 0, x1: Lt, D: 21, tw: 0.5, topB: 14, topT: 1, botB: 14, botT: 1 }]; });
  P.crossframes.dia = { ...P.crossframes.dia, on: o.xf ? 'no' : 'yes', shape: 'MC12x31', nb: 3, pitch: 3, ecc: 3.5 }; if (o.type) P.crossframes.type = o.type;
  P.constr = { oh: { ...C.OH_DEF, tor: 'brace', ...(o.oh || {}) } }; if (P.constr.oh.tor === 'temp') delete P.constr.oh.tor; return P;
}
const build = P => { const B = W.SBDFramingUI.build({ P, g: 0 }); assert.ok(!B.err, B.err); assert.ok(!B.R.errors || !B.R.errors.length, String(B.R.errors)); return B; };
const ck = (B, id) => B.C.find(c => c.id === id), it = (c, re) => c.items.find(q => re.test(q.loc)), step = (B, id) => B.R.steps.find(s => s.id === id);

test('SBOHB: hand check: the torsion, the diaphragm\'s moment and shear and its bolts', () => {
  const B = build(bridge()), T = B.I.p.ohT, D = B.R.DIA.i, De = B.R.DIA.e;
  // w_u = 1.25(0.28125) + 1.50(0.310) = 0.81656 kip/ft; M_oh = [0.81656(20) + 1.50(3.00)](36) = (16.331 + 4.500)(36) = 749.9 kip-in
  near(T.Lb, 20, 1e-9, 'L_b'); near(T.wu, 0.81656, 1e-5, 'w_u'); near(T.M, 749.925, 1e-3, 'M_oh');
  // a bearing line of simple spans, half of L_b: (8.1656 + 4.500)(36) = 456.0 kip-in
  near(T.Me, 455.96, 0.01, 'M_oh at a bearing');
  // the same couple as the flange forces of OH1–OH5, whatever h_b: (F_ℓ L_b + P_ℓ)h_b
  [24, 54].forEach(hb => { const L = C.ohLoads({ hb }); near((L.Fl * 20 + L.Pl) * hb, T.M, 1e-6, `couple, h_b = ${hb}`); });
  // V = [2(M_br) + 1.5(749.9)]/96; one line of 3 bolts at 3 in: Σy² = 18 in², M = M_br + M_oh + V(3.5), f = √((V/3)² + (3M/18)²)
  const Mbr = B.R.SB.Mbr, V = (2 * Mbr + 1.5 * 749.925) / 96, Mb = Mbr + 749.925 + V * 3.5, f = Math.hypot(V / 3, Mb * 3 / 18); near(Mbr, 169.99, 0.01, 'M_br'); near(V, 15.259, 0.001); near(f, 162.30, 0.01);
  const c = ck(B, 'CFD'), m = it(c, /^Brace moment/), v = it(c, /^Shear from the brace/), b = it(c, /^Bolted connection: 3 bolts/);
  assert.match(m.loc, /overhang bracket torsion M_oh \(6\.7\.4\.2\.2, C6\.10\.3\.4\.1\)/); near(m.demand, 919.91, 0.01); near(v.demand, V, 1e-9); near(b.demand, f, 1e-9); near(D.Mcn, m.demand, 1e-9);
  // φR_n of a 7/8 in A325 bolt, threads included: 0.80(0.45)(0.6013)(120) = 25.98 kip: 162.30/25.98 = 6.25 N.G. (before, M_br alone: 30.42/25.98 = 1.17)
  near(b.capacity, 25.977, 0.001); near(b.r, 6.248, 0.001); assert.equal(b.st, 'fail');
  near(it(ck(B, 'CFE'), /^Brace moment/).demand, 169.99 + 455.96, 0.02); near(De.Moh, 455.96, 0.01);
  // worked: the load, the torsion, the bearing line's, the sum, the shear; every item's step is there
  assert.match(step(B, 'cf.oh.M').sub, /0\.8166\(20\.00\).*1\.500\(3\.00\).*36\.00/); near(step(B, 'cf.oh.Mc').value, 919.91, 0.01); near(step(B, 'cf.oh.V').value, V, 1e-9); near(step(B, 'cf.oh.Me').value, 455.96, 0.01);
  const ids = new Set(B.R.steps.map(s => s.id)); [c, ck(B, 'CFE')].forEach(q => q.items.forEach(i => assert.ok(!i.step || ids.has(i.step), i.step)));
  assert.match(c.note, /Overhang bracket torsion .*M_oh = 750 kip-in.*Assumptions: .*tributary length.*neglected \(conservative\).*1\.5M_oh\/S/); assert.match(ck(B, 'CFE').note, /half of the spacing L_b/);
});

test('SBOHB: temporary ties and struts, the default: every result as with M_br alone, the torsion stated and not checked', () => {
  const N = bridge(); delete N.constr; assert.equal(C.torCarry((N.constr || {}).oh), 'temp', 'nothing saved'); assert.equal(build(N).I.p.ohT.on, false); assert.equal(C.torCarry({ tor: 'brace' }), 'brace'); assert.equal(C.torCarry({ hb: 40 }), 'temp');
  const P = bridge({ oh: { tor: 'temp' } }), was = JSON.stringify(P), B = build(P), A = build(bridge()); assert.equal(JSON.stringify(P), was, 'the project is not written to');
  const p0 = { ...A.I.p }; delete p0.ohT; const R0 = X.compute(p0, X.envOf(P)), C0 = X.checks(R0), c0 = id => C0.find(c => c.id === id);
  ['CFD', 'CFE'].forEach(id => { const a = ck(B, id).items.filter(i => !/^Overhang bracket torsion/.test(i.loc)), b = c0(id).items; assert.deepEqual(a.map(i => [i.loc, i.r, i.st, i.demand, i.capacity]), b.map(i => [i.loc, i.r, i.st, i.demand, i.capacity]));
    const t = it(ck(B, id), /^Overhang bracket torsion/); assert.equal(t.st, 'na'); assert.equal(t.lbl, 'Note: not checked'); assert.equal(t.step, 'cf.oh.M'); });
  near(it(ck(B, 'CFD'), /^Bolted connection: 3 bolts/).r, 1.171, 0.001, 'before'); assert.match(ck(B, 'CFD').note, /is NOT applied to the diaphragms.*temporary ties and struts/);
  assert.match(step(B, 'cf.oh.M').label, /not applied here/); assert.equal(step(B, 'cf.oh.Mc'), undefined);
  assert.match(C.torText(B.I.p.ohT), /750 kip-in.*not checked in this app/); assert.match(C.torText(A.I.p.ohT), /750 kip-in.*worked and checked with them/);
});

test('SBOHB: cross-frames: chords M_oh/h, diagonals 1.5M_oh L_d/(S h), added to the constructibility forces; "Replace computed" leaves them out', () => {
  ['X', 'Kb', 'Kt'].forEach(type => { const P = bridge({ xf: 1, type }), B = build(P), R = B.R, T = B.I.p.ohT, cb = R.combos.find(q => q.id === 'Con'), S = R.S, h = R.h; near(S, 96, 1e-9); near(T.M, 749.925, 1e-3);
    cb.f.forEach(q => { const L = q.e.L, f = q.e.k === 'diag' ? 1.5 * T.M / S * L / h : T.M / h; near(q.oh, f, 1e-9, `${type} ${q.e.lbl}`); near(q.T, q.br + f, 1e-9); near(q.Cc, q.br + f, 1e-9); });
    // X, h = 16 in: chord 749.9/16 = 46.87 kip; diagonal L_d = √(96² + 16²) = 97.32 in: 1.5(749.9)/96 × 97.32/16 = 71.28 kip
    if (type === 'X') { near(h, 16, 1e-9); near(step(B, 'cf.oh.Fc').value, 46.87, 0.01); near(step(B, 'cf.oh.Fd').value, 71.28, 0.01); assert.match(ck(B, 'CF7').note, /includes the overhang bracket torsion M_oh = 750 kip-in/); }
    const p = { ...B.I.p, userMode: { ...(B.I.p.userMode || {}), Con: 'replace' } }, Q = X.compute(p, X.envOf(P)); Q.combos.find(q => q.id === 'Con').f.forEach(q => assert.equal(q.T, 0)); });
  // without the torsion (temporary ties and struts): the forces of M_br alone, as before
  const B = build(bridge({ xf: 1, oh: { tor: 'temp' } })); B.R.combos.find(q => q.id === 'Con').f.forEach(q => { assert.equal(q.oh, 0); near(q.T, q.br, 1e-12); });
});

test('SBOHB: a continuous bridge: the full L_b at the bearing lines; no bracket load, no torsion; the owner\'s η on both factors', () => {
  const T = C.ohTorsion(bridge({ L: [60, 60], cont: 'continuous' }), 20); assert.equal(T.half, false); near(T.Me, T.M, 1e-12);
  const Z = bridge({ oh: { a: 36, wOH: 0, wScreed: 0, wRail: 0, wWalk: 0, qCL: 0, bCL: 0, Pfm: 0 } }), B = build(Z); assert.equal(B.I.p.ohT, undefined); assert.equal(it(ck(B, 'CFD'), /^Brace moment/).loc, 'Brace moment M_br (6.7.4.2.2)');
  const G = C.projFactors(bridge()); near(T.gd, G.cdc, 1e-12); near(T.gc, G.ccl, 1e-12);
});

test('SBOHB: the Report (both sections) and the overhang sheet state who resists the torsion', () => {
  const rep = P0 => { const P = M.atLine(P0, 0, 0), B = W.SBDReportData.compute(P, 0, { want: { cn: true, an: true, frm: true, cf: true } }); return W.SBDReportBuild.model(B, {}).sections; };
  const all = s => JSON.stringify(s); for (const tor of ['brace', 'temp']) { const P = bridge({ oh: { ...(tor === 'temp' ? { tor } : {}) } }), secs = rep(P), sub = secs.find(s => s.id === 'cn').subs.find(s => /^Overhang brackets/.test(s.title));
    const n = sub.items.find(i => i.type === 'note' && /Bracket torsion: M_oh/.test(i.text)); assert.ok(n, tor); assert.match(n.text, tor === 'temp' ? /not checked in this app; the deck overhang sheet states it/ : /worked and checked with them/);
    const t = all(secs); assert.match(t, tor === 'temp' ? /is NOT applied to the diaphragms/ : /tributary length, the largest spacing L_b/); assert.ok(t.includes('Torsion from the deck overhang brackets'), 'the worked step');
    const G = W.SBDDrawings.model(P), sh = paper => JSON.stringify(W.SBDSheets.build(G, W.SBDSheets.results(P, G), { paper, date: '2026-12-29' }));
    if (tor === 'temp') { const d = sh('D'); assert.match(d, /THE CONTRACTOR SHALL DESIGN AND PROVIDE TEMPORARY TIES AND STRUTS/); assert.match(d, /62\.49 KIP-FT AT EACH DIAPHRAGM/); }   // 749.9/12
    else assert.doesNotMatch(sh('D'), /TEMPORARY TIES AND STRUTS/); }
});
