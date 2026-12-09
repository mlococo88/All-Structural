// ADGR (2026-12-09; engineer, GD66 (e)): the steel grade as an Auto design variable, with the price per grade a user input (no default
// prices). Engineer's answers: "flanges + web" (both flanges one grade, the web its own), "no mixing" (weathering or not), the prices in the
// Auto design price list. engine/autodesign.js costOf / gradeCombos / run, ui/autodesign.js.
//   1. Saved data and cost: with no grade price entered the cost is exactly as before (c_s W); with prices, each plate at its grade's price
//      (hand check below).
//   2. The pairs tried: the project's grades first, then every priced pair of one family with F_y(web) <= F_y(flanges).
//   3. The variable is Lock only with no grade price; Lock or no price: run() is the run of before (run1).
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

test('ADGR: no grade price: the cost is c_s W exactly as before; with prices, each plate at its own grade price (hand check)', () => {
  const P = M.defaultProject(), L = AD.layoutOf(P), S0 = AD.settings(P), c0 = AD.costOf(L, S0, 10);
  near(c0.total, 3.00 * c0.w + L.nb * (1500 * c0.nTr + 6000 * c0.nSpl + 150 * 10), 1e-6, 'as before'); assert.equal(c0.steel, undefined);
  // the default project is 50W throughout; price 50W at 2.50 $/lb: C_s = 2.50 W (every plate at the grade price)
  const Q = J(P); Q.autodesign = { cost: { p_50W: '2.5' } }; const c1 = AD.costOf(L, AD.settings(Q), 10);
  near(c1.total - c0.total, (2.5 - 3.0) * c0.w, 1e-6, 'C_s = 2.50 W in place of 3.00 W');
  // a hybrid: HPS70W flanges at 3.40 $/lb, the 50W web unpriced (the Steel price 3.00): C_s = 3.40 (W_top + W_bot) + 3.00 W_web
  const H = J(P); H.materials.steel = { top: 'HPS70W', bot: 'HPS70W', web: '50W' }; H.autodesign = { cost: { p_HPS70W: 3.4 } };
  const pw = AD.plateW(L), c2 = AD.costOf(L, AD.settings(H), 10);
  near(pw.top + pw.bot + pw.web, c0.wLine, 1e-6, 'the plate weights add up to W_line');
  near(c2.total - c0.total, (3.4 - 3.0) * (pw.top + pw.bot) * L.nb, 1e-6, 'flanges at 3.40, web at 3.00');
  assert.deepEqual(J(c2.steel.map(q => [q.k, q.g, q.p, q.own])), [['top', 'HPS70W', 3.4, true], ['bot', 'HPS70W', 3.4, true], ['web', '50W', 3, false]]);
});

test('ADGR: the pairs tried: the project\'s grades first, one family, F_y(web) <= F_y(flanges)', () => {
  const P = M.defaultProject(); P.autodesign = { cost: { p_50W: 2.6, p_HPS70W: 3.4, p_50: 2.4, p_36: 2.2 } };
  const C = J(AD.gradeCombos(P, AD.settings(P)).map(c => `${c.top}/${c.web}${c.cur ? '*' : ''}`));
  assert.deepEqual(C, ['50W/50W*', '36/36', '50/36', '50/50', 'HPS70W/50W', 'HPS70W/HPS70W']);
});

test('ADGR: Lock only with no grade price; Auto with one', () => {
  const P = M.defaultProject(); assert.match(String(AD.settings(P).V.grade.forced || ''), /no grade price/);
  P.autodesign = { cost: { p_HPS70W: 3.4 }, vars: { grade: { mode: 'auto' } } }; const S = AD.settings(P); assert.equal(S.V.grade.mode, 'auto'); assert.ok(!S.V.grade.forced);
  P.autodesign.vars = {}; assert.equal(AD.settings(P).V.grade.mode, 'lock', 'default Lock');
});

test('ADGR: Auto runs each pair and ranks the candidates together; Apply writes the grades, Undo puts them back', () => {
  const P = M.defaultProject(); P.autodesign = { mode: 'refine', objective: 'cost', topN: 2, cost: { p_HPS70W: 3.4 }, vars: { grade: { mode: 'auto' } } };
  const R = runAD(P);
  assert.equal(R.grades.length, 2, 'the project\'s 50W and HPS70W'); assert.ok(R.grades[0].cur);
  assert.ok(R.cands.length >= 1, R.note); R.cands.forEach(c => assert.ok(c.grade && c.grade.top && c.grade.web));
  for (let i = 1; i < R.cands.length; i++) assert.ok(R.cands[i].cost.total >= R.cands[i - 1].cost.total - 1e-6, 'ranked by cost');
  const hps = R.cands.find(c => c.grade.top === 'HPS70W') || null; if (hps) assert.ok(hps.cost.steel && hps.cost.steel[0].own, 'HPS70W plates at their grade price');
  const A = AD.apply(P, R.cands[0]); assert.deepEqual(J(A.project.materials.steel), J({ ...P.materials.steel, ...R.cands[0].grade }));
  const U = AD.undo(A.project); assert.deepEqual(J(U.materials), J(P.materials));
  // Lock: the run of before (no grades list)
  const Q = J(P); Q.autodesign.vars = { grade: { mode: 'lock' } }; assert.equal(runAD(Q).grades, undefined);
});
