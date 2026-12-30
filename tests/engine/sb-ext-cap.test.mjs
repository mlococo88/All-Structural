// SBEXC (engineer 2026-12-29: "Yes, add the capacity check"; CLAUDE.md §4): AASHTO LRFD 10th Ed. Art. 2.5.2.7.1, the exterior girder's
// load-carrying capacity not less than the interior girder's (apps/steel-bridge/ui/extcap.js). The steel is compared: the exterior girder's plates
// in the interior girder's place (its deck width, brace points, moments, web panels). Made-up bridges, hand checks in the comments.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';
import { FILES, E } from './gfx-fixture.mjs';

const W = loadShared(...FILES, E('ui/constructibility.js'), E('ui/sub.js'), E('ui/extcap.js'), E('report/summary.js')), M = W.SBDModel, X = W.SBDExtCap, SM = W.SBDSummary;
const near = (a, b, t = 0.05) => assert.ok(Math.abs(a - b) <= t, `${a} vs ${b}`);
W.SBDReportData.install();
/* 60 ft simple span, 5 girders at 8 ft (b_eff 96 in interior), 8 in slab on a 2 in haunch, f'c 4 ksi, Fy 50, unstiffened webs */
const seg = (D, tw, tt, tb) => [{ x0: 0, x1: 60, D, tw, topB: 14, topT: tt, botB: 14, botT: tb }];
function bridge(ext, int) {
  const P = M.newProject(); P.spans = { ...P.spans, lengths: [60], continuity: 'simple' }; P.xs.bays = [8, 8, 8, 8]; P.xs.skews = [0, 0]; P.deck.ts = 8; P.deck.haunch = 2; P.materials.concrete.fc = 4;
  P.framing.splices = []; P.stiffeners = P.stiffeners || M.defaultStiffeners(); P.stiffeners.layout.web = 'unstiffened';
  const e = P.girders.findIndex(g => g.lines.includes(0)), i = P.girders.findIndex(g => g.lines.includes(1)); P.girders[i].segments = int; P.girders[e].segments = ext; return { P, e, i };
}
const INT = seg(24, 0.5, 1, 1.25);

test('SBEXC: hand check, a thinner web and a thicker bottom flange outside: more moment, less shear', () => {
  const { P, e, i } = bridge(seg(24, 0.4375, 1, 1.5), INT), R = X.check(P, e), p = R.pairs[0];
  assert.equal(p.err, undefined); assert.deepEqual([R.same, R.ok, p.ii, p.j, p.miss, p.gn], [false, false, i, 1, 0, null]);
  // interior: steel 14 + 12 + 17.5 = 43.5 in² × 50 = 2,175 kip < 0.85(4)(96)(8) = 2,611.2: PNA in the slab, D_p = 8(2,175/2,611.2) = 6.664 in; D_t = 26.25 + 10 = 36.25 in
  // M_p = [6.664²(2,611.2)/16 + 700(3.836) + 600(16.336) + 875(28.961)]/12 = 3,756.3 kip-ft; M_n = 3,756.3[1.07 − 0.7(6.664/36.25)] = 3,535.9 kip-ft
  near(p.gp.i, 3535.9);
  // the exterior plates, same deck: 700 + 525 + 1,050 = 2,275 kip, D_p = 6.970 in, D_t = 36.50 in, M_p = 4,086.2, M_n = 4,086.2[1.07 − 0.7(6.970/36.50)] = 3,826.0 kip-ft
  near(p.gp.e, 3826.0); near(p.gp.k, 1.0821, 0.0001);
  // shear, C = 1.0 (D/t_w = 48 and 54.9 ≤ 1.12√(29,000 × 5/50) = 60.3): 0.58(50)(24)(0.5) = 348.0; 0.58(50)(24)(0.4375) = 304.5 kip; 0.875
  near(p.gv.i, 348.0); near(p.gv.e, 304.5); near(p.gv.k, 0.875, 1e-9); near(R.gov.k, 0.875, 1e-9);
  const st = X.steps(p, R).flatMap(g => g.steps); assert.deepEqual(Array.from(st, s => s.id), ['gp', 'gv'].flatMap(k => ['i', 'e', 'k'].map(q => `xc.${i}.${k}.${q}`)));
  near(st.find(s => s.id === `xc.${i}.gp.e`).value, 3826.0); assert.equal(st.find(s => s.id === `xc.${i}.gv.k`).ref, 'AASHTO LRFD 10th Ed. Art. 2.5.2.7.1');
  assert.ok(X.worked(p, 'gp').some(s => s.id === 'pl.pos.Mp') && X.worked(p, 'gv').some(s => s.id === 'sh.pan.Vn') && !X.worked(p, 'gv').some(s => /Vu/.test(s.id)));
  assert.doesNotMatch(X.card(R), /Largest D\/C/);   // SBXMIN (2026-12-30, engineer): a capacity check only, no demand beside it
  assert.match(X.card(R), /REVIEW/); assert.match(X.card(R), /Art\. 4\.6\.2\.2\.1 repeats it as a resistance/); assert.match(X.card(R), new RegExp(`id="st-xc\\.${i}\\.gv\\.k"`));
});

test('SBEXC: the exterior deck width and the exterior loads do not enter (the user\'s point: after a widening it has the interior deck)', () => {
  const E1 = seg(24, 0.5, 1, 1.5), a = bridge(E1, INT), b = bridge(E1, INT);
  b.P.xs.ohL = b.P.xs.ohR = 1.5; b.P.xs.lldf = { ...(b.P.xs.lldf || {}), extMin: true };
  assert.ok(M.beffOf(b.P, b.P.girders[b.e], 0) < M.beffOf(a.P, a.P.girders[a.e], 0) - 5, 'the exterior deck width of today is narrower');
  const p = X.check(a.P, a.e).pairs[0], q = X.check(b.P, b.e).pairs[0]; near(p.gp.k, q.gp.k, 1e-6); near(p.gp.e, q.gp.e, 1e-3); assert.ok(p.gp.k > 1 && X.check(a.P, a.e).ok);
});

test('SBEXC: the same steel: met without a calculation, not counted in the Summary; interior types and two-girder bridges: nothing', () => {
  const { P, e, i } = bridge(JSON.parse(JSON.stringify(INT)), INT), R = X.check(P, e);
  assert.deepEqual([R.same, R.ok, R.pairs], [true, true, undefined]); assert.equal(X.check(P, i), null); assert.match(X.card(R), /same steel as the interior girders/);
  // a type on every line; the same plates cut into two equal pieces
  const Q = JSON.parse(JSON.stringify(P)); Q.girders = [Q.girders[i]]; Q.girders[0].lines = [0, 1, 2, 3, 4]; assert.equal(X.check(Q, 0).same, true);
  P.girders[e].segments = [{ ...INT[0], x1: 20 }, { ...INT[0], x0: 20 }]; assert.equal(X.check(P, e).same, true);
  const T = JSON.parse(JSON.stringify(P)); T.xs.nb = 2; T.xs.bays = [8]; T.girders.forEach(g => { g.lines = [0, 1]; }); assert.equal(X.check(T, 0), null);
  assert.deepEqual(Array.from(SM.xcapOf([{ gi: e, label: 'x' }])), []);
});

test('SBEXC: plate changes at different places: every location of either girder is compared, on both sides of each change', () => {
  const two = (x, tb) => [{ x0: 0, x1: x, D: 24, tw: 0.5, topB: 14, topT: 1, botB: 14, botT: 1 }, { x0: x, x1: 60 - x, D: 24, tw: 0.5, topB: 14, topT: 1, botB: 14, botT: tb }, { x0: 60 - x, x1: 60, D: 24, tw: 0.5, topB: 14, topT: 1, botB: 14, botT: 1 }];
  const { P, e } = bridge(two(15.3, 1.5), two(12.7, 1.5)), p = X.check(P, e).pairs[0];   // the exterior thick plate starts 2.6 ft later
  assert.equal(p.miss, 0); const at = x => p.rows.find(r => Math.abs(r.x - x) < 0.004);
  near(at(12.69).k, 1, 1e-9); assert.ok(at(12.71).k < 0.9); assert.ok(at(15.29).k < 0.9); near(at(15.31).k, 1, 1e-9); near(at(30).k, 1, 1e-9);
  near(p.gp.k, at(12.71).k, 1e-6); assert.ok(p.gp.x > 12.7 && p.gp.x < 47.3);
});

test('SBEXC: continuous girder, both signs; Summary and Report: REVIEW, counted once, never a D/C', () => {
  const P = M.newProject(); P.spans = { ...P.spans, lengths: [60, 60], continuity: 'continuous' }; P.xs.skews = [0, 0, 0]; P.framing.splices = [];
  const e = P.girders.findIndex(g => g.lines.includes(0)), i = P.girders.findIndex(g => g.lines.includes(1)), S = tb => [{ x0: 0, x1: 120, D: 30, tw: 0.5, topB: 14, topT: 1, botB: 14, botT: tb }];
  P.girders[i].segments = S(1.25); P.girders[e].segments = S(1.25); const run = () => { const L = P.girders.map((g, gi) => { const pt = {}; ['flex'].forEach(k => { pt[k] = SM.run(P, gi, k); }); return SM.cells(P, gi, pt); }); return SM.overall(P, L); };
  const o0 = run(); assert.equal(o0.xcap, undefined);
  P.girders[e].segments = S(1.125); const o1 = run(), R = X.check(P, e), p = R.pairs[0]; assert.ok(p.gp.k < 1 && p.gn.k < 1 && !R.ok); assert.ok(p.gn.i > 0 && p.gn.Mu > 0);
  assert.equal(o1.xcap.length, 1); assert.equal(o1.xcap[0].st, 'review'); assert.equal(o1.n.review, o0.n.review + 1); assert.ok(o1.top.c.id !== 'xc' && o1.xcap[0].r === null);
  const B = W.SBDReportData.compute(P, e, { want: { an: true, flex: true, sum: true } }), S2 = W.SBDReportBuild.model(B, {}).sections, fx = S2.find(s => s.id === 'flex').subs.find(s => s.title === X.TITLE), ids = new Set(fx.items.filter(q => q.type === 'steps').flatMap(q => Array.from(q.steps, s => `${q.scope}/${s.id}`)));
  const T = fx.items.find(q => q.type === 'table'); assert.equal(T.rows.length, 3); T.rows.forEach(r => assert.ok(ids.has(r.cells[4].key), r.cells[4].key));
  const ex = S2.flatMap(s => s.subs || []).flatMap(s => s.items || []).flatMap(q => q.rows || []).map(r => r.cells || r).filter(c => /^Exterior girder/.test(String(c[0])) && c.includes('REVIEW'));
  assert.equal(ex.length, 2); ex.forEach(c => { const v = c.find(q => q && q.key); assert.ok(ids.has(v.key)); });   // the Executive summary and the Summary of governing ratios
});

test('SBEXC: the stiffeners of the exterior girder are its own (layout per cross-frame bay)', () => {
  const slim = seg(48, 0.375, 1, 1.25), { P, e, i } = bridge(JSON.parse(JSON.stringify(slim)), slim); P.stiffeners.layout.web = 'stiffened'; P.stiffeners.layout.mode = 'bays'; P.stiffeners.layout.bays = [];
  const st = { target: { id: 'stf_fill' } }; [e, i].forEach(g => W.SBDShearUI.onClick(st, P, { g })); assert.equal(X.check(P, e).same, true);
  const mine = P.stiffeners.layout.bays.filter(q => q.g === e + 1); assert.ok(mine.some(q => q.n > 0), JSON.stringify(mine)); mine.forEach(q => { q.n = 0; });
  const R = X.check(P, e), p = R.pairs[0]; assert.equal(p.err, undefined); near(p.gp.k, 1, 1e-6); assert.ok(p.gv.k < 0.95, String(p.gv.k));
});
