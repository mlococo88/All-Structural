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
const W = loadShared('steps.js', 'barrier.js', ...PBDF, ...['sections', 'md-strands', 'model', 'rigid', 'lldf-fg', 'reltension', 'holddown', 'pierblock', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'autodesign', 'costest'].map(n => path.join(APP, `engine/${n}.js`)),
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

// PSCOST-O (2026-12-10, engineer: deck $/CY, diaphragms $ each, barriers at a concrete $/CY, metal railing $/LF, bearings excluded,
// typical defaults): engine/costest.js others(). Hand check (the new project: 1 span L = 120 ft, 5 girders at 9 ft, 3 ft overhangs,
// t_s = 8 in, barriers w = 0.300 klf each side):
//   deck: Σ b_trib = 3(108) + 2(90) = 504 in = 42 ft; V_deck = 504 × 8 / 144 × 120 / 27 = 124.444 CY
//   barrier: A = 144 × 0.300 / 0.150 = 288 in²; V = 288 / 144 × 120 / 27 = 8.889 CY each, 17.778 CY; C = 17.778 × 2000 = $35,555.56
test('cost estimate, other items: deck and haunch, barriers, diaphragms at their own unit prices (hand check)', () => {
  const P = load(M.newProject()), A = resOf(P), E = CE.estimate(P, A), O = E.other, it = k => O.items.find(q => q.k === k);
  assert.deepEqual(J(CE.OTHER), { deckCY: 1800, barCY: 2000, rail: 150, dia: 2500 });
  const dk = it('deck'); close(dk.Vd, 504 * 8 / 144 * 120 / 27, 'V_deck'); close(dk.Vd, 124.444444, 'V_deck 124.444 CY');
  const Vh = A.cells.reduce((a, c) => a + (c.R.cp.wdkHaunch > 0 ? c.R.cp.wdkHW * Math.max(c.R.hdc ? c.R.hdc.tavg : +c.inp.th, +c.inp.th) / 144 * c.R.L / 27 : 0), 0);
  assert.ok(Vh > 0); close(dk.Vh, Vh, 'V_h'); close(dk.amt, (dk.Vd + dk.Vh) * 1800, 'C_deck');
  const br = it('bar'); close(br.conc[0].A, 288, 'A'); close(br.qty, 17.777778, 'V barriers'); close(br.amt, 35555.555556, 'C_bar');
  assert.equal(it('dia'), undefined); assert.ok(O.notes.some(t => /Diaphragms: none entered/.test(t))); assert.equal(it('rail'), undefined);
  close(O.total, dk.amt + br.amt, 'C_other'); close(E.grand, E.tot.total + O.total, 'grand');
  const S = CE.steps(E), st = id => S.find(s => s.id === id);
  close(st('ce.ot.deck').value, dk.amt, 'step deck'); close(st('ce.ot.bar').value, br.amt, 'step bar'); close(st('ce.ot.tot').value, O.total, 'step other'); close(st('ce.tot.G').value, E.grand, 'step grand');
  // diaphragms: two locations in the span, 5 girders: n = 2 (5 − 1) = 8
  const P2 = load(M.newProject()); P2.base.loads.diaph = [{ P: 2, a: 40 }, { P: 2, a: 80 }]; const E2 = CE.estimate(P2, resOf(P2)), d2 = E2.other.items.find(q => q.k === 'dia');
  assert.equal(d2.qty, 8); close(d2.amt, 8 * 2500, 'C_dia');
  // curb + railing on the left, sidewalk + fence on the right; the barrier from its geometry (rect 18 × 42 in) on neither: curb c_w 12, c_h 9
  const P3 = load(M.newProject()); Object.assign(P3.xs.dl, { barL: { type: 'curb', cw: 12, ch: 9, rw: 0.05, rp: 0.5 }, barR: { bMode: 'geom', bShape: 'rect', bDims: { b: 18, h: 42 } }, swR: { w: 6, t: 8, fence: 0.03 } });
  const O3 = CE.estimate(P3, resOf(P3)).other, b3 = O3.items.find(q => q.k === 'bar'), r3 = O3.items.find(q => q.k === 'rail');
  assert.deepEqual(J(b3.conc.map(c => [c.id, c.A])), [['curbL', 108], ['barR', 756], ['swR', 576]]);
  close(b3.qty, (108 + 756 + 576) / 144 * 120 / 27, 'V'); assert.equal(r3.rails.length, 2); close(r3.qty, 240, 'LF'); close(r3.amt, 240 * 150, 'C_rail');
  // entered prices (the Costs tab's keys); Auto design's model reads none of them
  P.autodesign = { cost: { deckCY: 1000, dia: '' } }; const E4 = CE.estimate(P, A);
  assert.equal(E4.other.pr.deckCY, 1000); assert.equal(E4.other.pr.dia, 2500); close(E4.other.items[0].amt, (dk.Vd + dk.Vh) * 1000, 'deck at 1000');
  assert.deepEqual(J(AD.costModel(P.autodesign)), J(AD.COST)); close(E4.tot.total, E.tot.total, 'girders unchanged');
  // DC2 entered per girder: barriers not described, not priced
  const P5 = load(M.newProject()); P5.xs.dl.mode = 'entered'; const O5 = CE.estimate(P5, resOf(P5)).other;
  assert.equal(O5.items.find(q => q.k === 'bar'), undefined); assert.ok(O5.notes.some(t => /Barriers and railings: DC2 is entered/.test(t)));
});
