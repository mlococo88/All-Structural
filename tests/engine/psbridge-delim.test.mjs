// apps/ps-bridge DE-1 (2026-12-01; fixlog/ps-bridge.md): an exterior type (k) girder with d_e below −1.0 ft takes d_e = −1.0 ft in the
// correction factors e_M = 0.77 + d_e/9.1 and e_V = 0.6 + d_e/10 (AASHTO LRFD 10th Ed. Art. 4.6.2.2.2d: a negative d_e outside the range of
// Table 4.6.2.2.2d-1 should be limited to −1.0; Art. 4.6.2.2.3b applies 4.6.2.2.2d to shear), engine/lldf-lever.js deLim over the frozen
// engine's distFactors; the lever rule and the rigid section keep the actual d_e; the range item becomes a warning (as NX-O1 for NEXT).
// Made-up bridges (PCI BT-72, barriers 1.5 ft).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
import { TAB_CASES } from './psbridge-tab-cases.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const PBDF = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const ENG = ['sections', 'model', 'rigid', 'lldf-shared', 'lldf-lever', 'lldf-fg', 'lldf-next', 'lldf-opt', 'ut', 'pl', 'applicability', 'shear-sp', 'reltension', 'holddown', 'pierblock', 'rating-along', 'demands', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'worked'];
const load = list => loadShared('steps.js', 'lldf.js', ...PBDF, ...list.map(n => path.join(APP, `engine/${n}.js`)));
const W = load(ENG), M = W.PSBModel;
const J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''}: ${a} vs ${b}`);
const cell = (P, g) => { const B = W.PSBBridge, k = P.types.findIndex((t, i) => B.typeLines(P, i).includes(g)); const i = W.PSBDesign.cellInputs(P, k, g); return { i, R: W.PSBHoldDown.compute(J(i)) }; };
const bridge = (nb, bays, oh, L, f) => { const P = M.newProject(); P.xs.nb = nb; P.xs.bays = bays.slice(); P.xs.ohL = P.xs.ohR = oh; P.spans.lengths = [L]; if (f) f(P); return M.importJSON(M.exportJSON(P)).project; };
/* the engine alone (no app wrapper): distFactors of the same inputs */
const engineDF = c => W.distFactors(c.i, c.R.g, c.R.cp);

test('DE-1 d_e ≥ −1.0 ft (every tab design, a new project, d_e = −1.0 exactly): no df.deLim, the engine\'s e_M, e_V', () => {
  const cases = Object.assign({ newProject: M.newProject(), deM1: bridge(5, [9, 9, 9, 9], 0.5, 100) }, TAB_CASES(() => M.defaultProject()));
  let n = 0;
  for (const [name, P0] of Object.entries(cases)) {
    const P = M.importJSON(M.exportJSON(J(P0))).project;
    for (let g = 1; g <= P.xs.nb; g++) {
      if (!P.types || !P.types.some((t, k) => W.PSBBridge.typeLines(P, k).includes(g))) continue;
      const c = cell(P, g); if (c.R.error) continue; n++;
      assert.equal(c.R.df.deLim, undefined, `${name} G${g}`);
      if (c.R.df.ext && !c.R.df.isNext && !c.R.df.fg) near(c.R.df.eM, 0.77 + (+c.i.loads.de) / 9.1, 1e-12, `${name} G${g} e_M`);
    }
  }
  assert.ok(n >= 20, 'cells ' + n);
  const c = cell(bridge(5, [9, 9, 9, 9], 0.5, 100), 1); near(+c.i.loads.de, -1.0, 1e-12, 'd_e = −1.0'); assert.equal(c.R.ap.items.find(q => q.key === 'de').ok, true);
});

test('DE-1 hand check: 8 girders @ 12 ft, L = 60 ft, overhang 0.25 ft (d_e = −1.25 ft): e_M 0.6326 → 0.6601, DF_M 0.6790 → 0.7085', () => {
  const P = bridge(8, [12, 12, 12, 12, 12, 12, 12], 0.25, 60), c = cell(P, 1), df = c.R.df, e0 = engineDF(c);
  near(+c.i.loads.de, -1.25, 1e-12, 'd_e');
  near(e0.eM, 0.77 - 1.25 / 9.1, 1e-12, 'engine e_M (before)'); near(e0.eV, 0.6 - 0.125, 1e-12, 'engine e_V (before)');
  near(df.eM, 0.77 - 1 / 9.1, 1e-12, 'e_M (after)'); near(df.eV, 0.5, 1e-12, 'e_V (after)');
  assert.ok(df.deLim && df.deLim.de0 === -1.25 && df.deLim.de === -1.0);
  near(df.lever, e0.lever, 1e-12, 'lever rule: actual d_e'); near(df.rigid, e0.rigid, 1e-12, 'rigid section: actual d_e');
  near(df.dfmRaw, Math.max(df.eM * df.m2, df.lever, df.rigid), 1e-12, 'g_M');
  // DE-1 as built (2026-12-01), with the entered N_L = 2: DF_M 0.6790 (engine) → 0.7085 (e_M g_M2 with d_e,lim governs)
  const e2 = W.distFactors(Object.assign({}, c.i, { loads: Object.assign({}, c.i.loads, { NL: 2 }) }), c.R.g, c.R.cp);
  near(e2.dfmRaw, 0.6790, 5e-5, 'DF_M before DE-1 (N_L = 2)'); near((0.77 - 1 / 9.1) * df.m2, 0.7085, 5e-5, 'e_M g_M2 with d_e,lim');
  // LLSH-K (2026-12-11): N_L from the roadway, w = 84 − 2(1.25) = 81.5 ft → 6 lanes; the rigid section with 3 lanes now governs:
  // x̄ = 42, Σx² = 2(42² + 30² + 18² + 6²) = 6048, e = 35.75, 23.75, 11.75 ft: 0.85(3/8 + 42(71.25)/6048) = 0.73932 > 0.7085
  assert.equal(c.i.loads.NL, 6); assert.equal(df.rigidNL, 3);
  near(df.rigid, 0.85 * (3 / 8 + 42 * 71.25 / 6048), 1e-12, 'R (3 lanes)'); near(c.R.dfm, 0.73932, 5e-5, 'DF_M after LLSH-K'); near(c.R.dfv, df.rigid, 1e-12, 'DF_V: the rigid section');
  // the range item: a warning, not a FAIL; no failing check
  const it = c.R.ap.items.find(q => q.key === 'de');
  assert.equal(it.ok, false); assert.equal(it.level, 'warn'); assert.equal(c.R.ap.level, 'warn');
  assert.ok(!c.R.checks.some(q => q.n === W.PSBApplic.NAME), 'no applicability FAIL');
  // the worked steps
  const S = W.PSBWorked.loads(c.i, c.R), f = id => S.steps.find(s => s.id === id);
  assert.ok(f('ld.deLim') && f('ld.eM') && f('ld.eV'), 'steps');
  near(f('ld.deLim').value, -1.0, 1e-12); near(f('ld.eM').value, df.eM, 1e-12);
  ['ld.deLim', 'ld.eM', 'ld.eV'].forEach(id => { const q = S.pairs.find(z => z.id === id); near(q.shown, q.engine, 1e-9, id); });
  assert.match(f('ld.deLim').note, /4\.6\.2\.2\.2d/);
});

test('DE-1 with the lever rule (N_b = 3) and unequal bays (PS-19): e_M g_M2 takes the limited e', () => {
  const c3 = cell(bridge(3, [9, 9], 0.25, 90), 1), q = c3.R.df;
  assert.ok(q.lv && q.deLim, 'lever and limit');
  near(q.lv.tM0, (0.77 - 1 / 9.1) * q.m2, 1e-12, 'lever: e_M g_M2 with d_e,lim');
  const cu = cell(bridge(4, [8, 10, 8], 0.25, 100), 1);
  assert.ok(cu.R.df.rigidX && cu.R.df.deLim, 'PS-19 and the limit');
  near(cu.R.df.dfmRaw, Math.max((0.77 - 1 / 9.1) * cu.R.df.m2, cu.R.df.lever, cu.R.df.rigid), 1e-12, 'PS-19 g_M');
  // interior lines: nothing
  for (const g of [2]) assert.equal(cell(bridge(4, [8, 10, 8], 0.25, 100), g).R.df.deLim, undefined);
});

/* RIDOT two cases (#1783, on main): a narrow made-up bridge: 5 girders at 5.25 ft, 2.5 ft overhangs, 1.5 ft barriers, 6.5 ft x 8 in mountable
   sidewalks on both sides, 75 psf, L = 60 ft. Case 1 w = 26 − 3 = 23 ft (N_L = 2, d_e = 1.0 ft); case 2 w = 26 − 13 = 13 ft (N_L = 1,
   d_e = −4.0 ft). The whole page's scripts (engine/ridotsw.js with them). */
const PAGE_FILES = (await import('node:fs')).readFileSync(path.join(APP, 'index.html'), 'utf8').split('\n').map(l => l.match(/^\s*'([^']+\.js)',?/)).filter(Boolean).map(m => m[1]);
const WP = loadShared(...PAGE_FILES.map(f => path.join(APP, f)));
const rswCell = g => { const MP = WP.PSBModel, P = MP.newProject(); P.base.owner = 'RIDOT'; P.xs.nb = 5; P.xs.bays = [5.25, 5.25, 5.25, 5.25]; P.xs.ohL = P.xs.ohR = 2.5;
  P.xs.dl.barL = { bw: 1.5, w: 0.3 }; P.xs.dl.barR = { bw: 1.5, w: 0.3 }; P.xs.dl.swL = { w: 6.5, t: 8 }; P.xs.dl.swR = { w: 6.5, t: 8 }; P.xs.dl.ped = 75; P.xs.dl.method = 'ridot'; P.spans.lengths = [60];
  WP.PSBBridge.fill(P); const Q = MP.importJSON(MP.exportJSON(P)).project, c = WP.PSBBridge.cells(Q).find(z => z.g === g), i = WP.PSBDesign.cellInputs(Q, c.k, g); return { i, R: WP.PSBHoldDown.compute(J(i)) }; };

test('DE-1 with RIDOT two cases: case 2 d_e = −4.0 ft is limited to −1.0 ft in e (case 1 d_e = 1.0 ft unchanged)', () => {
  const e = rswCell(1), q = e.i.ridotSW, C = e.R.swCases;
  assert.ok(q && C && q.de1 === 1 && q.de2 === -4, 'cases');
  assert.equal(e.R.df.deLim, undefined, 'case 1: no limit'); near(e.R.dfm, 0.5371, 5e-5, 'case 1 DF_M');
  near(C.d2.eM, 0.77 - 1 / 9.1, 1e-12, 'case 2 e_M with d_e,lim'); near(C.d2.eV, 0.5, 1e-12, 'case 2 e_V');
  // with NL1 (#1813): N_L,2 = 1, so e_M,lim g_M2 = 0.3896 is not a candidate; the rigid section with one lane + PL governs (0.3896 / 0.3075 with DE-1 alone)
  assert.ok(C.d2.nl1, 'case 2 one lane'); near(C.dfm2, 0.2571, 5e-5, 'case 2 DF_M'); near(C.dfv2, 0.2571, 5e-5, 'case 2 DF_V');
  const S = WP.PSBWorked.loads(e.i, e.R); S.pairs.filter(z => /^ld\.sw\./.test(z.id)).forEach(z => near(z.shown, z.engine, 1e-9, z.id));
});
