// SBJACK2 (engineer 2026-12-29): the jacking stiffeners of a jack under the girder (engine/jacking.js marks) on the framing plan and the girder
// elevations, in the drawings' quantities, the steel bill of materials and the cost estimate, and the Revit export; nothing with the other methods.
// Made-up bridge: 60 ft simple span, 5 girders, 36 in web, one pair PL 7 x 3/4 at each jack, 18 in from the bearings.
//   Hand check, one girder: 2 jacking points x 2 plates = 4 plates; 4(7)(0.75)(36)(490/1728) = 214.4 lb; five girders 20 plates, 1071.9 lb.
//   Web fillet welds: 20 plates x 2 lines x (36 - 2(1)) = 1360 in = 113.3 ft; top flange: 20 x 2 x (7 - 1) = 240 in = 20 ft.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';
import { FILES, E } from './gfx-fixture.mjs';

const REV = ['revit-export.js', E('engine/revitexport.js')].filter(f => !FILES.includes(f));
const W = loadShared(...REV.slice(0, 1), ...FILES, ...REV.slice(1), E('ui/sub.js'), E('ui/constructibility.js')), M = W.SBDModel, J = W.SBDJacking, plain = v => JSON.parse(JSON.stringify(v)), same = (a, b, m) => assert.deepEqual(plain(a), plain(b), m), near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
W.SBDReportData.install();
function bridge(o = {}) {
  const P = M.newProject(), L = o.L || [60], Lt = L.reduce((a, b) => a + b, 0); P.spans = { ...P.spans, lengths: L, continuity: L.length > 1 ? 'continuous' : 'simple' }; P.xs.bays = [8, 8, 8, 8]; P.xs.skews = L.map(() => 0).concat(0); P.framing.splices = [];
  P.girders.forEach(g => { g.segments = [{ x0: 0, x1: Lt, D: 36, tw: 0.5, topB: 16, topT: 1, botB: 16, botT: 1 }]; }); P.ownerRules = { ...(P.ownerRules || {}), owner: o.owner || 'RIDOT' };
  Object.assign(P.stiffeners.bearing.types.A, { np: 1, bt: 7, tp: 0.75, c: 1, w: 0.3125, conn: 'milled' }); P.jacking = o.jk || { m: 'girder' }; return P;
}
const qty = P => { const G = W.SBDDrawings.model(P); return W.SBDSheets.quantities(G, W.SBDSheets.results(P, G)); };

test('SBJACK2 marks: one group per bearing line, ahead of the bearing (before it at the last); none for the other methods', () => {
  const m = J.marks(bridge()); same(m.map(q => [q.k, q.type, q.dx]), [[0, 'A', 1.5], [1, 'A', -1.5]]); same([m[0].t.np, m[0].t.bt, m[0].t.tp], [1, 7, 0.75]);
  const c = J.marks(bridge({ L: [80, 100], jk: { m: 'girder', x: 24, st: { np: 2, bt: 8, tp: 1, sp: 6 } } })); same(c.map(q => [q.k, q.type, q.dx]), [[0, 'A', 2], [1, 'B', 2], [2, 'A', -2]]); same([c[1].t.np, c[1].t.bt, c[1].t.sp], [2, 8, 6]);
  for (const jk of [{ m: 'none' }, { m: 'dia' }]) { const P = bridge({ jk }); P.crossframes.dia = { ...P.crossframes.dia, on: 'yes', shape: 'MC18x42.7' }; assert.equal(J.marks(P).length, 0, jk.m); }
  assert.equal(J.marks(bridge({ owner: 'AASHTO', jk: {} })).length, 0, 'no rule, no method: none');
  assert.equal(J.marks(bridge({ L: [2.5] })).length, 0, 'the jack not within half of the span: none');
});
test('SBJACK2 quantities: hand check of the plates and the welds; the rest unchanged', () => {
  const a = qty(bridge()), b = qty(bridge({ jk: { m: 'none' } })), row = (q, k) => q.rows.find(r => r[0] === k), wl = (q, k) => q.welds.find(r => r.k === k);
  same(row(a, 'JACKING STIFFENER PLATES').slice(1), ['20', 'EA']); assert.ok(!row(b, 'JACKING STIFFENER PLATES'));
  near(wl(a, 'JACKING STIFFENER-TO-WEB FILLET WELDS').Lft, 113.333, 0.01, 'web welds'); near(wl(a, 'JACKING STIFFENER-TO-TOP FLANGE FILLET WELDS').Lft, 20, 1e-9, 'top flange welds');
  same(a.rows.filter(r => !/JACKING/.test(r[0])), b.rows); same(a.welds.filter(r => !/JACKING/.test(r.k)), b.welds);
});
test('SBJACK2 drawings: 4 lines per girder more on the elevation, the tag; the jacking sheet no longer says they are left out', () => {
  const build = P => { const G = W.SBDDrawings.model(P); return JSON.stringify(W.SBDSheets.build(G, W.SBDSheets.results(P, G), { paper: 'D', date: '2026-12-29' })); };
  const a = build(bridge()), b = build(bridge({ jk: { m: 'none' } })); assert.match(a, /JACKING STIFF\. \(TYP\.\)/); assert.doesNotMatch(b, /JACKING STIFF\./); assert.doesNotMatch(a, /NOT SHOWN ON THE GIRDER ELEVATIONS/);
});
test('SBJACK2 bill of materials and estimate: 214.4 lb per girder with the bearing stiffeners', () => {
  const P = M.atLine(bridge(), 0, 0), B = W.SBDReportData.compute(P, 0, { want: { shear: true, an: true, frm: true, spl: true } }), t = JSON.stringify(W.SBDReportBuild.model(B, {}).sections);
  assert.match(t, /Jacking stiffener, abutment \(type A\)/); assert.match(t, /4 \(2 jacking points × 2, 1 pair\)/); assert.match(t, /Subtotal: bearing and jacking stiffeners/); assert.match(t, /"0\.214"/);
  assert.match(J.note(J.cfg(P), J.factors(P)), /are on the framing plan and the girder elevations and in the quantities/);
});
test('SBJACK2 Revit export: 4 more plates in each girder\'s stiffener set, 4(7)(0.75)(36)/1728 ft³, 18 in ahead of the bearings', () => {
  const set = P => { const r = W.SBDRevit.build(P, { tag: 'SB1', elev: 100 }); same(r.errors, []); return r.M.components.find(c => c.id === 'STF_G1'); }, vol = c => c.polys.reduce((a, q) => a + W.SharedRevitExport.volume(q), 0);
  const a = set(bridge()), b = set(bridge({ jk: { m: 'none' } })); assert.equal(+a.params.Pieces - +b.params.Pieces, 4); near(vol(a) - vol(b), 4 * 7 * 0.75 * 36 / 1728, 1e-6, 'volume');
});
