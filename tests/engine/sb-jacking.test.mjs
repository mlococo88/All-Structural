// SBJACK (engineer 2026-12-29: "RIDOT also has a requirement for jacking diaphragms at the end of the beams … for elastomeric bearing replacement"; "build
// both jacking methods"; CLAUDE.md §4). Load: RIDOT BDM (April 2026) 3.2.3.1, 3.4.1.2 (m); AASHTO LRFD 10th Ed. Art. 3.4.3.1. A jack under the girder with a
// jacking stiffener: Arts. 6.10.11.2, 6.10.9; jacks under the end diaphragm: Arts. 6.10.9, D6.5.2, D6.5.3, 6.13. Made-up bridge, hand checks below.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';
import { FILES, E } from './gfx-fixture.mjs';

const W = loadShared(...FILES, E('ui/sub.js'), E('ui/constructibility.js'), E('ui/gfxa.js')), M = W.SBDModel, J = W.SBDJacking; W.SBDReportData.install();
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m || ''} ${a} vs ${b}`);
/* 60 ft simple span, 5 girders at 8 ft, PL 1 × 14 flanges, web 36 × 1/2, end diaphragms MC18x42.7 with 4 bolts; owner RIDOT (1/16 in of each web and stiffener left out) */
function bridge(o) {
  o = o || {}; const P = M.newProject(); P.spans = { ...P.spans, lengths: o.L || [60], continuity: o.L ? 'continuous' : 'simple' }; P.xs.bays = [8, 8, 8, 8]; P.xs.skews = P.spans.lengths.map(() => 0).concat(0); P.deck.haunch = 2; P.framing.splices = [];
  const Lt = P.spans.lengths.reduce((a, b) => a + b, 0); P.girders.forEach(g => { g.segments = [{ x0: 0, x1: Lt, D: 36, tw: 0.5, topB: 14, topT: 1, botB: 14, botT: 1 }]; });
  P.crossframes.dia = { ...P.crossframes.dia, on: o.xf ? 'no' : 'yes', shape: 'MC18x42.7', nb: 4, pitch: 3, ecc: 3.5, ...(o.dia || {}) }; P.ownerRules = { ...(P.ownerRules || {}), owner: o.owner || 'RIDOT' }; if (o.jk) P.jacking = o.jk; return P;
}
const shear = P => { const B = W.SBDShearUI.build({ P, g: 0 }); assert.ok(!B.err, B.err); return B; }, ck = (B, id) => B.jkC.find(c => c.id === id);
const frame = P => { const B = W.SBDFramingUI.build({ P, g: 0 }); assert.ok(!B.err, B.err); return { ...B, cfe: re => B.C.find(c => c.id === 'CFE').items.find(i => re.test(i.loc)), st: id => B.R.steps.find(s => s.id === id) }; };

test('SBJACK: the method in use: chosen, else the end diaphragm where it was on, else under the girder for an owner that requires jacking, else none', () => {
  const m = o => J.cfg(bridge(o)).m;
  assert.equal(m({ owner: 'AASHTO' }), 'none'); assert.equal(m({}), 'girder'); assert.equal(m({ dia: { end: 'yes' } }), 'dia'); assert.equal(m({ owner: 'AASHTO', dia: { end: 'yes' } }), 'dia');
  assert.equal(m({ dia: { end: 'yes' }, jk: { m: 'girder' } }), 'girder'); assert.equal(m({ jk: { m: 'none' } }), 'none');
  const c = J.cfg(bridge({ xf: 1, jk: { m: 'dia' } })); assert.equal(c.m, 'girder', 'cross-frames: no diaphragm to jack under'); assert.equal(c.was, 'dia');
  near(J.cfg(bridge()).x, 18, 0); near(J.cfg(bridge({ jk: { x: 24 } })).x, 24, 0); assert.equal(J.cfg(bridge({ jk: { traf: 'no' } })).open, true, 'RIDOT: always open to traffic'); assert.equal(J.cfg(bridge({ owner: 'AASHTO', jk: { m: 'girder', traf: 'no' } })).open, false);
});

test('SBJACK: hand check, the jack under the girder (RIDOT): load, jacking stiffener, web shear', () => {
  const P = bridge(), was = JSON.stringify(P), B = shear(P), r = B.JK.rows[0], s = B.JK.JS.rows[0]; assert.equal(JSON.stringify(P), was, 'the project is not written to'); assert.equal(B.JK.m, 'girder');
  // reactions DC 42.67, DW 5.33, LL+IM 81.49 kip; k_x = 60/(60 − 1.5) = 1.02564
  near(r.q.DC, 42.67, 0.01); near(r.q.DW, 5.325, 0.001); near(r.q.LL, 81.49, 0.01); near(r.off.k, 60 / 58.5, 1e-9);
  // R_D = 1.02564(1.1)[1.3(42.67) + 1.5(5.325)] = 71.60; R_L = 1.02564(1.1)(1.75)[1.2(81.49)] = 193.08; R_j = 264.7 kip
  near(r.RD, 71.60, 0.01); near(r.RL, 193.08, 0.03); near(r.Rj, 264.68, 0.03);
  // stiffener: one pair 7 × 7/8 less 1/16 = 13/16 in, clip 1 in, 14 in flange, web 7/16 in: b_eff = (14 − 0.4375)/2 − 1 = 5.781 in; (R_sb)_r = 1.4(2)(5.781)(0.8125)(50) = 657.6 kip
  near(s.Rsb, 657.6, 0.1); near(ck(B, 'JK3').items[0].r, 264.68 / 657.62, 1e-3);
  // column: A = 2(7)(0.8125) + 0.8125(0.4375) + 7.875(0.4375) = 15.18 in²; I = 0.8125(14.4375)³/12 = 203.8 in⁴; r_s = 3.665 in; KL/r_s = 27/3.665 = 7.37;
  // P_o = 50(15.176) = 758.8, P_e = π²(29,000)(15.176)/7.368² = 80,020; P_r = 0.95(0.658^0.00948)(758.8) = 718.0 kip
  near(s.Pr, 718.0, 0.1); near(ck(B, 'JK4').items[0].r, 0.3686, 1e-3);
  // welds: 0.6(0.80)(70)(0.707)(0.3125)(4)(36 − 2) = 1,009.6 kip; the 7 in plates pass the 14 in flange's edge: 7.00 > 6.78 in, N.G.
  near(ck(B, 'JK5').items[0].capacity, 1009.6, 0.1); assert.equal(ck(B, 'JK7').items[0].st, 'fail'); near(ck(B, 'JK7').items[0].r, 7 / 6.78125, 1e-6);
  // web: the panel from the jacking stiffener (1.50 ft) to the next brace, an end panel without tension field, C = 1: V_n = 0.58(50)(36)(0.4375) = 456.75 kip; V = V_u R_j/R_u
  const w = ck(B, 'JK9').items[0]; near(w.capacity, 456.75, 0.01); near(w.demand, r.pan.Vu * r.Rj / r.Ru, 1e-9); near(r.pan.p, 1.5, 1e-9); assert.equal(w.st, 'pass'); assert.equal(ck(B, 'JK10').items[0].st, 'na');
  // every item has its worked step; the steps' topics are complete; the assumptions are stated
  const S0 = J.girderSteps(B.JK, r), ids = new Set(B.JK.rows.flatMap(q => J.girderSteps(B.JK, q).map(t => t.id))); B.jkC.forEach(c => c.items.forEach(i => assert.ok(ids.has(i.step), i.step)));
  assert.equal(W.SharedSteps.group(S0, W.SBDShearUI.TOPICS.jk).reduce((a, g) => a + g.steps.length, 0), S0.length);
  assert.match(S0.find(q => q.id === 'jk0.RL').sub, /1\.0256\(1\.10\)\(1\.75\)\[1\.20\(81\.49\)/); assert.match(J.note(B.JK.C, B.JK.F), /RIDOT BDM 3\.2\.3\.1.*increased by 10%.*all girders of the bearing line jacked together.*flexure is not rechecked/);
});

test('SBJACK: AASHTO: 1.3 times the permanent load reaction, plus the live load reaction open to traffic; an entered load below the computed one is a REVIEW', () => {
  const B = shear(bridge({ owner: 'AASHTO', jk: { m: 'girder', traf: 'no', Rj: 50, x: 24, hc: 5 } })), r = B.JK.rows[0];
  near(r.RD, 60 / 58 * 1.3 * (r.q.DC + r.q.DW), 1e-9, '1.3 on DC and DW, k_x = 60/58'); assert.equal(r.RL, 0); near(r.Rj, 50, 0); assert.equal(ck(B, 'JK1').items[0].st, 'warn'); near(ck(B, 'JK1').items[0].demand, r.Rc, 1e-9);
  assert.equal(ck(B, 'JK10').items[0].st, 'warn', '5 in under the 6 in of RIDOT: a guide for another owner');
  const O = shear(bridge({ owner: 'AASHTO', jk: { m: 'girder' } })).JK.rows[0]; near(O.RL, 60 / 58.5 * 1.75 * (O.q.LL + O.q.PL), 1e-9); near(O.RD, 60 / 58.5 * 1.3 * (O.q.DC + O.q.DW), 1e-9);
  const N = shear(bridge({ owner: 'AASHTO' })); assert.equal(N.JK.m, 'none'); assert.ok(!N.jkC || !N.jkC.length, 'nothing added for an owner without the rule');
});

test('SBJACK: a continuous girder: (L/(L − x))² with the shorter span at the bearing; piers use the type B stiffener; plates that run into the bearing stiffener are a REVIEW', () => {
  const B = shear(bridge({ L: [80, 100], jk: { hc: 7 } })), R = B.JK.rows; assert.deepEqual(Array.from(R, r => r.type), ['A', 'B', 'A']); near(R[0].off.k, (80 / 78.5) ** 2, 1e-9); near(R[1].off.k, (80 / 78.5) ** 2, 1e-9); near(R[2].off.k, (100 / 98.5) ** 2, 1e-9);
  near(R[1].xj, 81.5, 1e-9, 'ahead of the pier'); near(R[2].xj, 178.5, 1e-9, 'ahead of the last bearing, inside the span'); assert.equal(ck(B, 'JK10').items[0].st, 'pass');
  const P = bridge({ jk: { x: 6 } }); P.stiffeners.bearing.types.A = { ...P.stiffeners.bearing.types.A, np: 2, sp: 12 }; const Q = shear(P); assert.equal(Q.JK.JS, null); assert.match(Q.JK.errors[0], /plates run into the type A bearing stiffener plates/);
  assert.equal(Q.jkC.length, 1); assert.equal(Q.jkC[0].status, 'warn'); assert.match(Q.jkC[0].items[0].loc, /^Not checked/);
});

test('SBJACK: hand check, the jacks under the end diaphragm: the largest of every line and bearing, the diaphragm, its web, bolts and welds', () => {
  const P = bridge({ jk: { m: 'dia' } }), D = J.dia(P), B = frame(P);
  // the exterior girder's whole reaction at the one jack beside it: 1.1[1.3(41.16) + 1.5(5.33)] + 1.1(1.75)(1.2)(73.80) = 67.65 + 170.47 = 238.1 kip; an interior girder's is half at each of two
  assert.equal(D.ext, true); assert.equal(D.h, 1); near(D.Rj, 1.1 * (1.3 * D.q0.DC + 1.5 * D.q0.DW) + 1.1 * 1.75 * 1.2 * D.q0.LL, 1e-9); near(D.Rj, 238.12, 0.02);
  // MC18x42.7 (d 18, t_f 0.625, t_w 0.450, b_f 3.95): M_j = 238.12(12) = 2,857 kip-in against φM_n = 50(59.63) = 2,981; V: 0.58(50)(16.75)(0.45) = 218.6 kip
  near(B.cfe(/^Jacking: flexure/).r, 0.958, 0.001); near(B.cfe(/^Jacking: shear/).r, 238.12 / 218.59, 0.001);
  // D6.5.2, the jack less than d from the diaphragm's end: 1.0(2.5(0.625) + 6)(50)(0.45) = 170.2 kip; D6.5.3, less than d/2: 0.80(0.4)(0.45)²[1 + (4(6)/18 − 0.2)(0.45/0.625)^1.5]√(29,000(50)(0.625)/0.45) = 155.6 kip
  near(B.st('cf.cfe.ck.jY').value, 238.12 / 170.16, 0.001); const cr = 0.8 * 0.4 * 0.45 ** 2 * (1 + (24 / 18 - 0.2) * (0.45 / 0.625) ** 1.5) * Math.sqrt(29000 * 50 * 0.625 / 0.45); near(cr, 155.6, 0.1); near(B.st('cf.cfe.ck.jC').value, 238.117 / cr, 0.001);
  // the connection plate's two 5/16 welds, L = 36 − 2 = 34 in: √((238.12/68)² + (3(238.12)(3.5)/34²)²) = 4.12 kip/in against 0.6(0.8)(70)(0.707)(0.3125) = 7.42
  near(B.st('cf.cfe.ck.jW').value, Math.hypot(238.117 / 68, 3 * 238.117 * 3.5 / 34 ** 2) / 7.4235, 0.001);
  // 4 bolts at 3 in take R_j and R_j(3.5) with the brace force: over their 25.98 kip
  assert.equal(B.cfe(/^Bolted connection: 4 bolts/).st, 'fail'); assert.ok(B.cfe(/^Bolted connection: 4 bolts/).demand > Math.hypot(238.117 / 4, 238.117 * 3.5 * 4.5 / 45));
  const ids = new Set(B.R.steps.map(s => s.id)); B.C.find(c => c.id === 'CFE').items.forEach(i => assert.ok(!i.step || ids.has(i.step), i.step));
  // an entered load is used, and a REVIEW below the computed one (before: 10 kip in, no comment)
  const Q = frame(bridge({ dia: { end: 'yes', Rj: 10, aj: 12 } })); near(Q.cfe(/^Jacking: flexure/).r, 0.958 * 10 / 238.12, 0.001); assert.ok(Q.C.find(c => c.id === 'CFE').items.some(i => /^Jacking load/.test(i.loc) && i.st === 'warn'));
});

test('SBJACK: the inputs: validation, and the fields of the end diaphragm kept where they were', () => {
  const er = jk => W.SBDModel.validate(bridge({ jk })).errors.map(e => e.path); assert.deepEqual(Array.from(er({ m: 'girder', x: 18, st: { np: 1, bt: 6, conn: 'cjp' } })), []);
  assert.deepEqual(Array.from(er({ m: 'x', x: -1, st: { np: 1.5, bt: 'a' } })), ['jacking.m', 'jacking.x', 'jacking.st.bt', 'jacking.st.np']);
  const P = bridge(), set = (f, v) => W.SBDShearUI.onChange({ dataset: { jk: f }, value: v }, P); set('m', 'dia'); assert.equal(P.crossframes.dia.end, 'yes'); set('dia.Rj', '240'); assert.equal(P.crossframes.dia.Rj, 240); set('m', 'girder'); assert.equal(P.crossframes.dia.end, 'no');
  set('st.bt', '6'); assert.deepEqual(JSON.parse(JSON.stringify(P.jacking)), { m: 'girder', st: { bt: 6 } }); set('st.bt', ''); set('m', ''); assert.equal(P.jacking, undefined, 'blank: removed');
});

test('SBJACK: the sheet JACKING FOR BEARING REPLACEMENT: both methods and papers, each line\'s own reactions; none without a method', () => {
  const go = (P, paper) => { const G = W.SBDDrawings.model(P), RS = W.SBDSheets.results(P, G); return W.SBDSheets.build(G, RS, { paper, date: '2026-12-29', only: ['jack'] }); };
  for (const [o, paper, n] of [[{}, 'D', 1], [{ jk: { m: 'dia' } }, 'D', 1], [{ L: [80, 100], jk: { hc: 7 } }, 'B', 3]]) { const R = go(bridge(o), paper); assert.equal(R.sheets.length, n, `${JSON.stringify(o)} ${paper}`); R.sheets.forEach(s => assert.ok(s.k <= 16, `scale ${s.k}`)); }
  assert.equal(go(bridge({ owner: 'AASHTO' }), 'D').sheets.length, 0);
  const P = bridge(), G = W.SBDDrawings.model(P), A = W.SBDSheets.results(P, G); assert.ok(A);
  // the table's rows: G1 with its own reactions; the governing row of the end diaphragm method is dia()'s load
  const PD = bridge({ jk: { m: 'dia' } }), an = W.SBDAnalysis.analyzeGirder(M.atLine(PD, 0, 0), 0), C = J.cfg(PD), L = J.lineLoads(PD, an, true, C, J.factors(PD, C)); near(Math.max(...L.map(v => v.Rj)), J.dia(PD).Rj, 1e-6);
});

test('SBJACK: the Report: the shear section\'s jacking subsection with a row per bearing, the assumptions and the steps; under the end diaphragm the load is worked in the Cross-frames section', () => {
  const rep = o => { const P = M.atLine(bridge(o), 0, 0), B = W.SBDReportData.compute(P, 0, { want: { shear: true, an: true, frm: true, cf: true } }); return W.SBDReportBuild.model(B, {}).sections; }, txt = s => JSON.stringify(s);
  const G = rep({}), s = G.find(q => q.id === 'shear'); assert.ok(s, G.map(q => q.id).join()); const t = txt(s); assert.match(t, /Jacking for bearing replacement/); assert.match(t, /increased by 10%/); assert.match(t, /flexure is not rechecked/); assert.match(t, /JK9 Girder web shear with the jacking load \(pass\)/); assert.match(t, /Jacking at Abut\. 1/); assert.match(t, /jk0\.Rc/);
  const D = rep({ jk: { m: 'dia' } }); assert.match(txt(D.find(q => q.id === 'shear')), /end diaphragm checks: Cross-frames section, check CFE/); const c = txt(D.find(q => q.id !== 'shear' && /cf\.jk\.Rc/.test(txt(q))) || D.map(q => q.id)); assert.match(c, /cf\.jk\.Rc/); assert.match(c, /crippling of the diaphragm web over the jack/); assert.match(c, /takes its whole reaction/);
  assert.doesNotMatch(txt(rep({ owner: 'AASHTO' }).find(q => q.id === 'shear')), /Jacking for bearing replacement/);
});
