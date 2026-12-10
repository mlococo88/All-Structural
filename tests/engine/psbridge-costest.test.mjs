// apps/ps-bridge 2026-12-10 (SBEST / SBCOST, pending/ps-bridge.md): engine/costest.js, the cost estimate of the entered design on Auto
// design's cost model (engine/autodesign.js PSAD-G COST, costModel, costOf; P.autodesign.cost).
//   1. each girder line = the hand sum (concrete A L_g/27 CY at the price of its f′c, strand N L_g, draped strands, hold-down points, debond
//      sheathing, shipping and erection) and = Auto design's costOf on that line; the totals; the worked steps' values;
//   2. entered prices used (the Costs tab's key); the default when blank; Auto design's costOf and COST are not changed (same function).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const PBDF = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const W = loadShared('steps.js', ...PBDF, ...['sections', 'md-strands', 'model', 'rigid', 'lldf-fg', 'reltension', 'holddown', 'pierblock', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'autodesign', 'costest'].map(n => path.join(APP, `engine/${n}.js`)),
  path.join(APP, 'ui/vizkit.js'), path.join(APP, 'ui/strands.js'));
const M = W.PSBModel, AD = W.PSBAutoDesign, CE = W.PSBCostEst, J = v => JSON.parse(JSON.stringify(v));
const load = P => M.importJSON(M.exportJSON(P)).project;
const resOf = P => W.PSBBridge.results(P, i => W.PSBHoldDown.compute(J(i)));
const close = (a, b, m) => assert.ok(Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)), `${m}: ${a} vs ${b}`);

test('cost estimate: each line = the hand sum = costOf; totals; worked steps', () => {
  const P = load(M.newProject()), A = resOf(P), E = CE.estimate(P, A), cm = AD.COST;
  assert.equal(E.lines.length, A.cells.length); assert.equal(E.skipped.length, 0);
  E.lines.forEach(q => { const c = A.cells.find(z => z.k === q.k && z.g === q.g), R = c.R, oh = +c.inp.opt.endOh || 0, Lg = R.L + 2 * oh / 12, cy = R.g.A / 144 * Lg / 27, nh = R.ss.nh;
    const debL = R.ss.rows.reduce((a, r) => a + (r.dbnd > 0 ? r.nd * r.dbnd * 2 : 0), 0);
    const hand = cy * (cm.conc + cm.concKsi * Math.max(0, +c.inp.mat.fc - cm.concRef)) + R.ss.Ntot * Lg * cm.strand + nh * cm.drape + (nh > 0 ? 2 * cm.hd : 0) + debL * cm.deb + cm.girder;
    close(q.c.total, hand, q.label); close(q.Lg, Lg, 'Lg'); close(q.V, cy, 'CY');
    const b = { N: R.ss.Ntot, nh, rows: R.ss.rows, fc: +c.inp.mat.fc, eff: { opt: { endOh: oh } }, ev: { lines: [{ R }] } }; close(AD.costOf(b, cm).total, q.c.total, 'costOf'); });
  close(E.tot.total, E.lines.reduce((a, q) => a + q.c.total, 0), 'total'); close(E.tot.cy, E.lines.reduce((a, q) => a + q.V, 0), 'CY'); close(E.avg, E.tot.total / E.tot.L, 'avg');
  const S = CE.steps(E), st = id => S.find(s => s.id === id);
  close(st('ce.tot.C').value, E.tot.total, 'step C'); close(st('ce.tot.avg').value, E.avg, 'step avg'); close(st('ce.tot.V').value, E.tot.cy, 'step V');
  E.types.forEach(T => { const p = T.same ? `ce.t${T.k}` : `ce.t${T.k}.g${T.lines[0].g}`; close(st(p + '.C').value, T.lines[0].c.total, 'girder C'); close(st(`ce.t${T.k}.tot`).value, T.c.total, 'type'); });
  S.forEach(s => assert.ok(s.label && s.eq !== undefined, s.id));
});

test('cost estimate: the Costs tab\'s prices (P.autodesign.cost) used, blank = default; the Auto design model unchanged', () => {
  assert.deepEqual(J(AD.COST), { conc: 900, concRef: 5.0, concKsi: 25, strand: 1.00, drape: 150, hd: 500, deb: 3.00, girder: 8000 });
  const P = load(M.newProject()), A = resOf(P), E0 = CE.estimate(P, A);
  P.autodesign = { cost: { strand: 2, girder: '' } }; const E1 = CE.estimate(P, A);
  assert.equal(E1.cm.strand, 2); assert.equal(E1.cm.girder, 8000);
  close(E1.tot.strand, 2 * E0.tot.strand, 'strand doubles'); close(E1.tot.total - E0.tot.total, E0.tot.strand, 'only the strand changes');
});
