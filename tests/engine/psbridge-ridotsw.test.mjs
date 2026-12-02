// apps/ps-bridge RSW (2026-12-01): the two live-load cases of RIDOT BDM (April 2026) 3.4.1.1.1 with a mountable sidewalk (engine/ridotsw.js,
// engine/pl.js envChannels, engine/bridge-dl.js mountable / llFace; fixlog/ps-bridge.md RSW). The made-up bridge of the Steel Bridge app's
// hand check (#1730, tests/engine/sb-ridot-curb.test.mjs): 40 ft deck, 10 girders at 35/9 ft, 2.5 ft overhangs, 1.5 ft barriers, 6.5 ft x 8 in
// sidewalks on both sides, 56 ft simple span, 75 psf, RIDOT (m = 1.2).
//   1. Hand check: faces, roadways, N_L, d_e, case 1's lever rule, case 2's rigid section with the pedestrian lane, M_PL, the case taken.
//   2. The envelope: at every station the value taken is the larger factored live load; the tie keeps case 1 (the engine's own value).
//   3. An interior line under the sidewalk (r = 1): the design results of the pedestrian-load run as before; the rating is case 1 (no PL).
//   4. The worked steps reproduce the engine's values (pairs), simple span and continuous unit.
//   5. Other owners, a sidewalk not mountable, entered factors: no two cases; results equal to the app without engine/ridotsw.js.
//   6. The mountable curb height (xs.dl.mountH): RIDOT only, blank = 8 in, validated, saved data round trip (absent stays absent).
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const files = [...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => m[1]);
const W = loadShared(...files.map(f => path.join(APP, f)));
const W0 = loadShared(...files.filter(f => f !== 'engine/ridotsw.js').map(f => path.join(APP, f)));
const J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
function bridge(Wx, o = {}) {
  const M = Wx.PSBModel, P = M.newProject();
  P.base.owner = o.owner || 'RIDOT';
  P.xs.nb = 10; P.xs.bays = Array(9).fill(35 / 9); P.xs.ohL = 2.5; P.xs.ohR = 2.5;
  P.xs.dl.barL = { bw: 1.5, w: 0.3 }; P.xs.dl.barR = { bw: 1.5, w: 0.3 };
  P.xs.dl.swL = { w: 6.5, t: o.t || 8 }; P.xs.dl.swR = { w: 6.5, t: o.t || 8 }; P.xs.dl.ped = o.ped == null ? 75 : o.ped; P.xs.dl.method = 'ridot';
  if (o.mountH != null) P.xs.dl.mountH = o.mountH;
  if (o.cont) { P.spans.lengths = [56, 56]; P.spans.continuity = 'composite'; P.xs.skews = [0, 0, 0]; } else P.spans.lengths = [56];
  Wx.PSBBridge.fill(P); P.design = { g: o.g || 1, s: 1 };
  const P2 = M.importJSON(M.exportJSON(P)); assert.ok(P2.ok); return P2.project;
}
const cell = (Wx, P, g) => { const c = Wx.PSBBridge.cells(P).find(z => z.g === g); const inp = Wx.PSBDesign.cellInputs(P, c.k, g); return { inp, R: Wx.PSBHoldDown.compute(J(inp)) }; };

test('RSW (1): hand check on the made-up bridge (the Steel Bridge app\'s #1730 geometry): faces, lanes, d_e, factors, the case taken', () => {
  const P = bridge(W), { inp, R } = cell(W, P, 1), q = inp.ridotSW, C = R.swCases;
  assert.ok(!R.error, R.error); assert.ok(q && !q.na && C);
  assert.deepEqual(J(q.sides), ['L', 'R']);
  near(q.w1, 40 - 1.5 - 1.5, 1e-9, 'w1 = 37'); near(q.w2, 40 - 6.5 - 6.5, 1e-9, 'w2 = 27'); assert.equal(q.NL1, 3); assert.equal(q.NL2, 2);
  near(q.de1, 2.5 - 1.5, 1e-12, 'd_e,1'); near(q.de2, 2.5 - 6.5, 1e-12, 'd_e,2');
  assert.equal(inp.loads.de, 1); assert.equal(inp.loads.NL, 3);   // the engine inputs: case 1
  const S = 35 / 9;
  near(R.df.lever, 1.2 * 0.5 * (S + 1 - 2) / S, 1e-12, 'case 1 lever (one lane, m = 1.2) = 0.4457'); near(R.dfm, 0.44571, 1e-5, 'DF_M,1 (steel: 0.4457)');
  // case 2, the pedestrian load a loaded lane: rigid section, 2 vehicle lanes + PL (m 0.85): 2/10 + 17.5(8.5 − 3.5 + ... )/Σx²
  const Xext = 17.5, x = [...Array(10).keys()].map(i => i * S - Xext), sx2 = x.reduce((a, v) => a + v * v, 0);
  const g2 = 0.85 * (2 / 10 + Xext * ((Xext - 4 - 5) + (Xext - 4 - 17)) / sx2);
  near(C.d2.ped.rigid, g2, 1e-12, 'g_rigid,2 (steel: 0.22961)'); near(C.d2.ped.rigid, 0.22961, 1e-5, 'g_rigid,2 = 0.2296'); assert.equal(C.d2.ped.lever, 0, 'lever, wheels outside S');
  // DE-1 (2026-12-02): d_e,2 = −4.0 ft is limited to −1.0 ft in e (Art. 4.6.2.2.2d): e_M g_M2 = 0.6601 g_M2 now governs case 2 (was the rigid section 0.22961)
  near(C.d2.ped.tM, (0.77 - 1 / 9.1) * C.d2.m2, 1e-12, 'e_M,lim g_M2'); near(C.dfm2, Math.max(C.d2.ped.tM, C.d2.ped.lever, C.d2.ped.rigid) * C.d2.skM, 1e-12, 'DF_M,2'); near(C.dfm2, 0.32263, 1e-5, 'DF_M,2 (0.22961 without DE-1)'); near(C.rM, C.dfm2 / R.dfm, 1e-15, 'r_M');
  // x = 30 ft: M_HL93 per lane 1,226.96 kip-ft (the steel app's); case 1 1.2(0.4457)(1,226.96) = 656.25; case 2 1.2(0.2296)(1,226.96) + 89.84
  const a = C.at('Mpos', 30); near(a.c1 / 12 / R.dfm, 1226.96, 0.01, 'M per lane at 30 ft'); near(a.f1 / 12, 656.25, 0.01, 'case 1 factored');
  near(a.pl / 12, 0.2304 * 30 * 26 / 2, 0.05, 'M_PL at 30 ft (steel: 89.84)'); near(a.pl / 12, 89.84, 0.01, 'M_PL'); near(a.f2 / 12, 1.2 * C.dfm2 * 1226.96 + 89.84, 0.05, 'case 2 factored');
  assert.equal(a.case, 1, 'case 1 governs G1 (as the steel app)');
  // fatigue: case 1's one-lane lever 0.4457/1.2 = 0.3714 (steel: 0.3714), case 2 without PL 0.2192 (steel: 0.2192)
  near(C.fat1 / 1.2, 0.3714, 1e-4, 'g_fat,1'); near(C.fat2u / 1.2, 0.2192, 1e-4, 'g_fat,2'); assert.equal(C.fatCase, 1); assert.equal(C.defCase, 1);
});

test('RSW (2): the envelope: the value taken at every station is the case with the larger factored live load; a tie keeps case 1', () => {
  for (const cont of [false, true]) for (const g of [1, 2]) {
    const P = bridge(W, { cont, g }), { R } = cell(W, P, g), C = R.swCases; assert.ok(C, `cont ${cont} G${g}`);
    let n2 = 0;
    for (let i = 0; i <= 40; i++) { const x = R.L * i / 40;
      ['Mpos', 'Mneg', 'Vpos', 'Vneg', 'Vx'].forEach(k => { const q = C.at(k, x), sg = k === 'Mneg' || k === 'Vneg' ? -1 : 1;
        if (q.case === 2) { n2++; assert.ok(sg * (q.f2 - q.f1) > 1e-12); near(q.v, q.r * q.c1 + q.p, 1e-9, 'case 2 value'); }
        else { assert.ok(!(sg * (q.f2 - q.f1) > 1e-12)); assert.equal(q.v, q.c1); assert.ok(q.p === 0); } }); }
    if (g === 2) assert.ok(n2 > 0, 'case 2 governs somewhere on the interior line under the sidewalk');
    if (cont) { const p = C.pier[0], c = R.cont; assert.ok(p.c1 > 0 && p.pl > 0, 'the pier M_LL,n is a magnitude');
      assert.equal(p.case, p.f2 - p.f1 > 1e-12 ? 2 : 1, 'the larger factored pier moment'); assert.ok(Math.abs(c.MLLn - p.v) <= 1e-9 * Math.abs(p.v), 'M_LL,n = the value taken'); }
  }
});

test('RSW (3): an interior line under the sidewalk (r = 1): design results as the pedestrian-load run; the rating is case 1 (no PL)', () => {
  const P = bridge(W, { g: 2 }), { inp, R } = cell(W, P, 2);
  assert.equal(R.swCases.rM, 1); assert.equal(R.swCases.rV, 1);
  const old = J(inp); delete old.ridotSW; old.loads.NL = inp.ridotSW.NLin;   // as before: case 1's lanes with the pedestrian load
  const R0 = W.PSBHoldDown.compute(old);
  assert.deepEqual(J(R.checks.map(c => [c.n, c.v])), J(R0.checks.map(c => [c.n, c.v])), 'every design check as before');
  const nopl = J(inp); delete nopl.ridotSW; delete nopl.pl; const R1 = W.PSBHoldDown.compute(nopl);
  assert.deepEqual(J(R.rating), J(R1.rating), 'rating = case 1 (no PL)'); assert.ok(R.rating.RFinv > R0.rating.RFinv, 'the rating without the pedestrian load is higher');
  assert.equal(W.PSBRatingAlong.of(R), W.PSBRatingAlong.of(R.rate1), 'the rating along the girder takes case 1');
});

test('RSW (4): the worked steps reproduce the engine\'s values (pairs); the Loads card, the Analysis steps and the Rating note are there', () => {
  for (const cont of [false, true]) for (const g of [1, 2]) {
    const P = bridge(W, { cont, g }), B = W.PSBReportData.compute(P, null); assert.equal(B.err, '');
    Object.values(B.W).forEach(w => (w.pairs || []).forEach(p => assert.ok(Math.abs(p.shown - p.engine) <= 1e-6 * Math.max(1, Math.abs(p.engine)), `cont ${cont} G${g} ${p.id}: ${p.shown} vs ${p.engine}`)));
    const ids = Object.values(B.W).flatMap(w => (w.steps || []).map(s => s.id));
    ['ld.sw.w1', 'ld.sw.NL2', 'ld.sw.dfm2', 'ld.sw.rM', 'ld.sw.cmp', 'ld.sw.fat', 'ld.sw.rate', 'an.sw.M', 'an.sw.V'].forEach(id => assert.ok(ids.includes(id), `cont ${cont} G${g}: ${id}`));
    if (g === 1) ['ld.sw.de2', 'ld.sw.lev', 'ld.sw.rig'].forEach(id => assert.ok(ids.includes(id), id));
    if (cont) assert.ok(ids.includes('an.sw.pier0'), 'pier step');
    const ctx = { P, inp: B.inp, R: B.R, W: B.W, ui: {} }, h = W.PSBUiLoads ? W.PSBUiLoads.output(ctx) : '';
    if (W.PSBUiLoads) assert.match(h, /id="swTbl"/);
  }
});

test('RSW (5): other owners, a sidewalk not mountable, entered factors: no two cases, results as the app without engine/ridotsw.js', () => {
  const same = (P, g) => { const a = cell(W, P, g), b = cell(W0, P, g); assert.ok(!a.inp.ridotSW || a.inp.ridotSW.na); assert.equal(JSON.stringify(a.R), JSON.stringify(b.R)); };
  ['AASHTO', 'MassDOT', 'CTDOT'].forEach(owner => [1, 2].forEach(g => same(bridge(W, { owner }), g)));
  [1, 2].forEach(g => same(bridge(W, { t: 9 }), g));   // RIDOT, 9 in > 8 in: not mountable (its curb face is the traffic face)
  near(W.PSBDesign.deOf(bridge(W, { t: 9 }), 1), 2.5 - 6.5, 1e-12, 'a 9 in RIDOT sidewalk is not mountable: d_e from its curb face');
  near(W.PSBDesign.deOf(bridge(W, { owner: 'AASHTO', t: 9 }), 1), 2.5 - 1.5, 1e-12, 'AASHTO: the 12 in rule as before');
  const P = bridge(W); W.PSBBridge.types(P).forEach((T, k) => { const b = W.PSBBridge.effBase(P, k); }); P.base.loads.dfAuto = false; P.base.loads.dfm = 0.6; P.base.loads.dfv = 0.7;
  const { inp, R } = cell(W, P, 1); assert.ok(inp.ridotSW && inp.ridotSW.na === 'df'); assert.ok(!R.swCases); assert.ok(R.warns.some(t => /3\.4\.1\.1\.1/.test(t)), 'the warning');
});

test('RSW (6): the mountable curb height: RIDOT only, blank = 8 in, validated; saved data round trip', () => {
  const DL = W.PSBBridgeDL, M = W.PSBModel;
  assert.equal(DL.mountH(bridge(W)), 8); assert.equal(DL.mountH(bridge(W, { owner: 'AASHTO' })), null);
  assert.equal(DL.mountable(bridge(W, { t: 10 }), 'L'), false); assert.equal(DL.mountable(bridge(W, { t: 10, mountH: 12 }), 'L'), true);
  assert.ok(cell(W, bridge(W, { t: 10, mountH: 12 }), 1).R.swCases, 'mountable at 12 in: two cases');
  const P = bridge(W); P.xs.dl.mountH = -1; assert.ok(DL.checks(P).some(e => e.path === 'xs.dl.mountH'));
  const a = bridge(W); assert.ok(!('mountH' in a.xs.dl), 'absent stays absent'); const b = bridge(W, { mountH: 10 }); assert.equal(M.importJSON(M.exportJSON(b)).project.xs.dl.mountH, 10);
});

test('RSW (7): a RIDOT NEXT F bridge (NX-1 per-stem factors): the exterior beam gets the two cases and the pedestrian lane on its exterior stem', () => {
  // 4 NEXT 24F at 10 ft, 5 ft overhangs, 14 in barriers, 5 ft x 8 in sidewalks both sides, 8 in CIP deck, 45 ft, 75 psf, RIDOT (the NX-1 test bridge)
  const P = W.PSBModel.newProject();
  P.spans.lengths = [45]; P.xs.nb = 4; P.xs.bays = [10, 10, 10]; P.xs.ohL = 5; P.xs.ohR = 5; P.xs.skews = [0, 0];
  P.base.girder = 'NEXT 24F'; P.base.ts = 8; P.base.harp.n = 0; P.base.loads.NL = 3; P.base.owner = 'RIDOT';
  P.base.rows = [{ n: 10, y: 2.875, nd: 2, dbnd: 5 }, { n: 10, y: 4.875, nd: 2, dbnd: 5 }, { n: 4, y: 6.875, nd: 0, dbnd: 0 }];   // NXW (#1773): at most 5 strands a stem (the NX-1 test's pattern; was 12 + 12)
  P.base.opt.stirAv = 0.4; P.base.opt.sEnd = 9; P.base.opt.sInt = 9; P.base.opt.relAs = 4;
  P.xs.dl.barL.bw = 14 / 12; P.xs.dl.barR.bw = 14 / 12; P.xs.dl.swL = { w: 5, t: 8 }; P.xs.dl.swR = { w: 5, t: 8 }; P.xs.dl.ped = 75; P.xs.dl.method = 'ridot';
  P.types[0].lines = [2, 3]; P.types[1].lines = [1, 4]; P.design = { g: 1, s: 1 };
  const c = g => { const k = P.types.findIndex(t => t.lines.includes(g)), inp = W.PSBDesign.cellInputs(P, k, g); return { inp, R: W.PSBHoldDown.compute(J(inp)) }; };
  const a = c(1), b = c(2), q = a.inp.ridotSW, C = a.R.swCases;
  assert.ok(q && C && a.R.df.nx, 'G1: two cases on the NX-1 factors'); assert.ok(!b.inp.ridotSW, 'G2: no pedestrian load, no two cases');
  near(q.w1, 40 - 28 / 12, 1e-9, 'w1'); near(q.w2, 30, 1e-9, 'w2'); assert.equal(q.NL1, 3); assert.equal(q.NL2, 2); near(q.de2, 0, 1e-12, 'd_e,2');
  const p = C.d2.ped; assert.ok(p && p.nx, 'the pedestrian lane on the exterior stem');
  near(p.R1, 0.5 * (5 - 4.5) / 5, 1e-12, 'stem lever reaction (d_e,st = −2.5, S_lev = 5)'); near(p.lever, 0.05, 1e-12, 'g_lever,2 = 1.00 R (was 1.2 R = 0.06)');
  near(p.rigid, 0.85 * (2 / 8 + 17.5 * 8 / 1050), 1e-12, 'rigid, 2 lanes + PL over 8 stems (was 1.00(…) = 0.3833)');
  near(C.dfm2, p.rigid + p.nx.gMi, 1e-12, 'DF_M,2 = g_ext,stem + g_int,stem'); near(C.dfm2, 0.8179, 1e-4, 'DF_M,2 (0.8754 without the pedestrian lane)');
  assert.equal(C.at('Mpos', 22.5).case, 1, 'case 1 governs at midspan');
  const B = W.PSBReportData.compute(P, null); assert.equal(B.err, '');
  Object.values(B.W).forEach(w => (w.pairs || []).forEach(z => assert.ok(Math.abs(z.shown - z.engine) <= 1e-6 * Math.max(1, Math.abs(z.engine)), `${z.id}: ${z.shown} vs ${z.engine}`)));
  const ids = Object.values(B.W).flatMap(w => (w.steps || []).map(s => s.id)); ['ld.sw.lev', 'ld.sw.rig', 'ld.sw.gMe', 'ld.sw.gM2', 'ld.sw.dfm2'].forEach(id => assert.ok(ids.includes(id), id));
});

test('RSW (8): with LV-3 (N_b = 3): each case\'s faces in the lever rule, the pedestrian lane in case 2 (check bridge, pinned)', () => {
  // RIDOT, 3 girders at 10 ft, 3 ft overhangs, 6 ft x 8 in sidewalks both sides, 80 ft, 75 psf
  const P = W.PSBModel.newProject(); P.base.owner = 'RIDOT'; P.xs.nb = 3; P.xs.bays = [10, 10]; P.xs.ohL = 3; P.xs.ohR = 3;
  P.xs.dl.swL = { w: 6, t: 8 }; P.xs.dl.swR = { w: 6, t: 8 }; P.xs.dl.ped = 75; P.xs.dl.method = 'ridot'; P.spans.lengths = [80]; W.PSBBridge.fill(P);
  const c = g => { P.design = { g, s: 1 }; const k = W.PSBBridge.cells(P).find(z => z.g === g), inp = W.PSBDesign.cellInputs(P, k.k, g); return { inp, R: W.PSBHoldDown.compute(J(inp)) }; };
  const a = c(1), b = c(2), A = a.R.swCases, B = b.R.swCases;
  assert.ok(a.inp.lever && a.R.df.lv && A, 'LV-3 and the two cases'); assert.deepEqual(J([a.inp.lever.rL, a.inp.lever.rR]), [1.5, 1.5], 'case 1 faces in the lever rule');
  assert.deepEqual(J(A.w), [23, 14]); assert.deepEqual(J(A.NL), [2, 1]); near(A.de[1], -3, 1e-12, 'd_e,2');
  near(a.R.dfm, 0.79, 1e-9, 'G1 case 1: rigid 1.2(1/3 + 10(6.5)/200)');
  const p = A.d2.ped; near(p.lever, 0.25, 1e-12, 'lever with the pedestrian lane: 1.00 × 0.5(13 − 8)/10'); assert.equal(p.tM, 0, 'NL1 (2026-12-02): N_L,2 = 1, so the two-or-more-lanes term (e_M g_M2 = 0.44033 × 0.86643 = 0.3815) is not a candidate'); assert.ok(A.d2.nl1, 'case 2 one lane');
  near(p.rigid, 1 / 3 + 10 * 2 / 200, 1e-12, 'rigid, 1 lane + PL (m 1.00)'); near(A.dfm2, 0.43333, 1e-5, 'G1 case 2 = rigid (NL1: e_M,lim g_M2 of DE-1 not a candidate at N_L,2 = 1)');
  assert.equal(A.at('Mpos', 40).case, 1); assert.equal(A.at('Vx', 0).case, 1);
  near(b.R.dfm, 0.86643, 1e-5, 'G2 DF_M'); near(B.dfm2, B.d2.m1 * B.d2.skM, 1e-12, 'G2 moment, case 2 (N_L,2 = 1, NL1 2026-12-02): g_M1 (LV-3, one lane); was the same as case 1 (r_M = 1)'); near(B.dfm2, 0.60486, 1e-5, 'G2 DF_M,2'); { const z = B.at('Mpos', 40); assert.equal(z.case, z.f2 > z.f1 + 1e-9 ? 2 : 1, 'G2 midspan: the case with the larger factored live load'); }
  for (const g of [1, 2]) { P.design = { g, s: 1 }; const X = W.PSBReportData.compute(P, null); assert.equal(X.err, '');
    Object.values(X.W).forEach(w => (w.pairs || []).forEach(z => assert.ok(Math.abs(z.shown - z.engine) <= 1e-6 * Math.max(1, Math.abs(z.engine)), `G${g} ${z.id}: ${z.shown} vs ${z.engine}`))); }
});
