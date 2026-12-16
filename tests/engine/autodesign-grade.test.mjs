// ADGR (2026-12-09; engineer, GD66 (e)): the steel grade as an Auto design variable, with the price per grade a user input (no default
// prices). Engineer's answers: "flanges + web" (both flanges one grade, the web its own), "no mixing" (weathering or not), the prices in the
// Auto design price list. engine/autodesign.js costOf / gradeCombos / run, ui/autodesign.js.
// SBPRICE (2026-12-09, engineer): the price per grade is the base price × the grade multiplier (P.autodesign.price), every grade priced.
//   1. The cost: hand check of the price list (base, grade and component multipliers, lump prices); the old autodesign.cost not read.
//   2. The pairs tried: the project's grades first, then every pair of one family with F_y(web) <= F_y(flanges).
//   3. The variable: Lock by default, Auto allowed; Lock: run() is the run of before (run1).
//   4. Auto: one full run per pair, the candidates ranked together, each with its grades; Apply writes them and Undo puts the grades back.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = p => path.join(ROOT, 'apps/steel-bridge', p);
const W = loadShared('units.js', 'steps.js', 'lldf.js', 'vehicles.js', 'moving-load.js', ...['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js', 'engine/lldf.js', 'engine/loads.js',
  'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js', 'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'engine/welds.js',
  'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/splices.js', 'ui/flexure.js', 'ui/rating.js', 'ui/welds.js', 'ui/constructibility.js', 'engine/splplace.js', 'engine/autodesign.js'].map(E));
const AD = W.SBDAutoDesign, M = W.SBDModel, J = o => JSON.parse(JSON.stringify(o));
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b}`);
const runAD = (P, settings, opt) => { const it = AD.run(P, { settings, maxIt: 5, trimTries: 2, ...(opt || {}) }); let s; while (!(s = it.next()).done); return s.value; };

test('SBPRICE: the price list (base × grade multiplier × component multiplier), hand check of the default project', () => {
  // Default project: N_b = 5, D = 60 in, 50W throughout, stiffener type A 6 x 1/2 in one side; W_line = 18,783.33 + 26,950.00 + 41,343.75 = 87,077.08 lb,
  // n_tr = 8, n_sp = 4. n_st = 10 per girder.
  //   C_s  = 6.00(1.00)(5)(87,077.08)                      = 2,612,312.50
  //   W_st = 5(10)(1)(6)(0.5)(60)(490/1728)                 = 2,552.08 lb;  C_st = 6.00(2.5)(1.00)(2,552.08) = 38,281.25
  //   lump = 5(1,500(8) + 6,000(4))                          = 180,000
  //   C    = 2,612,312.50 + 38,281.25 + 180,000             = 2,830,593.75   (before SBPRICE: 3.00 W + 5(1,500(8) + 6,000(4) + 150(10)) = 1,493,656.25)
  const P = M.defaultProject(), L = AD.layoutOf(P), S0 = AD.settings(P), c0 = AD.costOf(L, S0, 10);
  near(c0.w, 435385.4167, 1e-3, 'W'); near(c0.cS, 2612312.50, 0.01, 'C_s'); near(c0.stf.w, 2552.0833, 1e-3, 'W_st'); near(c0.stf.amt, 38281.25, 0.01, 'C_st');
  near(c0.lump, 180000, 1e-6, 'lump'); near(c0.total, 2830593.75, 0.01, 'C');
  assert.equal(S0.lim.weldLb, 250, 'c_tr / c_b = 1500/6 = 250 lb (was 1500/3 = 500)');
  // HPS70W flanges (m = 1.10): + 6.00(0.10)(18,783.33 + 26,950.00)(5) = + 137,200.00
  const pw = AD.plateW(L), H = J(P); H.materials.steel = { top: 'HPS70W', bot: 'HPS70W', web: '50W' }; const c2 = AD.costOf(L, AD.settings(H), 10);
  near(pw.top + pw.bot + pw.web, c0.wLine, 1e-6, 'the plate weights add up to W_line');
  near(c2.total - c0.total, 137200, 0.01, 'HPS70W flanges at 6.60 $/lb');
  assert.deepEqual(J(c2.steel.map(q => [q.k, q.g, +q.p.toFixed(4)])), [['top', 'HPS70W', 6.6], ['bot', 'HPS70W', 6.6], ['web', '50W', 6]]);
  // entered values (strings, as the inputs save them): base 5, m_stf 3, splice 8000; a bad value takes the default and is listed
  const Q = J(P); Q.autodesign = { price: { base: '5', m_stf: '3', splice: '8000', trans: 'abc' } }; const S1 = AD.settings(Q), c1 = AD.costOf(L, S1, 10);
  near(c1.total, 5 * 435385.4167 + 5 * 3 * 2552.0833 + 5 * (1500 * 8 + 8000 * 4), 0.01, 'entered prices'); assert.deepEqual(J(S1.price.bad), ['trans']);
  // the old price list (autodesign.cost) is no longer read
  const O = J(P); O.autodesign = { cost: { steel: 2.5, stiff: 150, p_50W: 2 } }; near(AD.costOf(L, AD.settings(O), 10).total, c0.total, 1e-6, 'old prices ignored');
  // matchLegacy (the parity runs): Preliminary sizing's formula with autodesign.cost, as before
  const G = J(P); G.autodesign = { matchLegacy: true }; near(AD.costOf(L, AD.settings(G), 10).total, 1493656.25, 0.01, 'legacy formula');
});

test('ADGR: the pairs tried: the project\'s grades first, one family, F_y(web) <= F_y(flanges); every grade priced (SBPRICE)', () => {
  const P = M.defaultProject();
  const C = J(AD.gradeCombos(P, AD.settings(P)).map(c => `${c.top}/${c.web}${c.cur ? '*' : ''}`));
  assert.deepEqual(C, ['50W/50W*', '36/36', '50/36', '50/50', '50W/HPS50W', 'HPS50W/50W', 'HPS50W/HPS50W', 'HPS70W/50W', 'HPS70W/HPS50W', 'HPS70W/HPS70W', '70/36', '70/50', '70/70']);   // G70 (2026-12-16): the plain Grade 70 pairs
});

test('ADGR: the grade variable: Lock by default, Auto allowed (no price needed since SBPRICE)', () => {
  const P = M.defaultProject(); assert.equal(AD.settings(P).V.grade.mode, 'lock', 'default Lock'); assert.ok(!AD.settings(P).V.grade.forced);
  P.autodesign = { vars: { grade: { mode: 'auto' } } }; const S = AD.settings(P); assert.equal(S.V.grade.mode, 'auto'); assert.ok(!S.V.grade.forced);
});

test('ADGR: Auto runs each pair and ranks the candidates together; Apply writes the grades, Undo puts them back', () => {
  const P = M.defaultProject(); P.autodesign = { mode: 'refine', objective: 'cost', topN: 2, vars: { grade: { mode: 'auto' } } };
  assert.equal(AD.gradeCombos(P, AD.settings(P)).length, 13, 'every pair (SBPRICE; 13 with Grade 70, G70 2026-12-16)');
  const R = runAD(P, undefined, { combos: [{ top: '50W', bot: '50W', web: '50W', cur: true }, { top: 'HPS70W', bot: 'HPS70W', web: '50W' }] });   // two of the pairs (run time)
  assert.equal(R.grades.length, 2, 'the project\'s 50W and HPS70W flanges'); assert.ok(R.grades[0].cur);
  assert.ok(R.cands.length >= 1, R.note); R.cands.forEach(c => assert.ok(c.grade && c.grade.top && c.grade.web));
  for (let i = 1; i < R.cands.length; i++) assert.ok(R.cands[i].cost.total >= R.cands[i - 1].cost.total - 1e-6, 'ranked by cost');
  const hps = R.cands.find(c => c.grade.top === 'HPS70W') || null; if (hps) assert.ok(Math.abs(hps.cost.steel[0].p - 6.6) < 1e-9, 'HPS70W flanges at 6.00 × 1.10');
  const A = AD.apply(P, R.cands[0]); assert.deepEqual(J(A.project.materials.steel), J({ ...P.materials.steel, ...R.cands[0].grade }));
  const U = AD.undo(A.project); assert.deepEqual(J(U.materials), J(P.materials));
  // Lock: the run of before (no grades list)
  const Q = J(P); Q.autodesign.vars = { grade: { mode: 'lock' } }; assert.equal(runAD(Q).grades, undefined);
});
