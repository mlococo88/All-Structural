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
const ENG = ['sections', 'model', 'rigid', 'lldf-lever', 'lldf-fg', 'lldf-next', 'lldf-opt', 'ut', 'pl', 'applicability', 'shear-sp', 'reltension', 'holddown', 'pierblock', 'rating-along', 'demands', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'worked'];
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
  near(e0.dfmRaw, 0.6790, 5e-5, 'DF_M before'); near(c.R.dfm, 0.7085, 5e-5, 'DF_M after'); near(c.R.dfm, (0.77 - 1 / 9.1) * df.m2, 1e-12, 'e_M g_M2 governs');
  near(c.R.dfv, e0.dfv, 1e-12, 'DF_V: the rigid section governs both before and after');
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
