// apps/ps-bridge NL1 (2026-12-01; fixlog/ps-bridge.md): a roadway that gives one design lane (N_L = 1, AASHTO LRFD 10th Ed. Art. 3.6.1.1.1)
// takes the one-lane distribution factors only (Tables 4.6.2.2.2b-1, 4.6.2.2.3a-1 one lane; 4.6.2.2.2d-1, 4.6.2.2.3b-1 one lane: lever rule;
// C4.6.2.2.2d rigid section with one lane), engine/rigid.js oneLane over the frozen engine's distFactors; engine/design.js adds inputs.nl1
// only when the roadway gives one lane. Made-up bridges (PCI BT-72, barriers 1.5 ft).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
import { TAB_CASES } from './psbridge-tab-cases.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const PBDF = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const ENG = ['sections', 'model', 'rigid', 'lldf-shared', 'lldf-lever', 'lldf-fg', 'lldf-next', 'lldf-opt', 'ut', 'pl', 'applicability', 'shear-sp', 'reltension', 'holddown', 'pierblock', 'rating-along', 'demands', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'worked'];
const W = loadShared('steps.js', 'lldf.js', ...PBDF, ...ENG.map(n => path.join(APP, `engine/${n}.js`))), M = W.PSBModel;
const J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''}: ${a} vs ${b}`);
const cell = (P, g) => { const B = W.PSBBridge, k = P.types.findIndex((t, i) => B.typeLines(P, i).includes(g)); const i = W.PSBDesign.cellInputs(P, k, g); return { i, R: W.PSBHoldDown.compute(J(i)) }; };
const bridge = (nb, bays, oh, L, f) => { const P = M.newProject(); P.xs.nb = nb; P.xs.bays = bays.slice(); P.xs.ohL = P.xs.ohR = oh; P.spans.lengths = [L]; if (f) f(P); return M.importJSON(M.exportJSON(P)).project; };
const noNL1 = i => { const o = J(i); delete o.nl1; return o; };

test('NL1: roadways of 20 ft or more (every tab design, a new project, w = 20 ft exactly): no one-lane rule; the tab box beam (16 ft roadway): the one-lane column (NL1-FG)', () => {
  const cases = Object.assign({ newProject: M.newProject(), w20: bridge(4, [6, 6, 7], 2, 60) }, TAB_CASES(() => M.defaultProject()));
  let n = 0;
  for (const [name, P0] of Object.entries(cases)) {
    const P = M.importJSON(M.exportJSON(J(P0))).project;
    for (let g = 1; g <= P.xs.nb; g++) {
      if (!P.types || !P.types.some((t, k) => W.PSBBridge.typeLines(P, k).includes(g))) continue;
      const c = cell(P, g); n++;
      if (c.i.nl1) {   // the tab box-beam design (5 boxes at 3 ft, 16 ft roadway): N_L = 1; NL1-FG (2026-12-03): types (f) / (g) take the one-lane column too
        assert.ok(c.R.df.fg, `${name} G${g}: only a box beam / slab has a one-lane roadway here`); assert.ok(c.R.df.nl1, `${name} G${g}: NL1-FG`);
        const b0 = W.PSBHoldDown.compute(noNL1(c.i)); assert.equal(b0.df.nl1, undefined);
        near(c.R.df.nl1.pre.dfmRaw, b0.df.dfmRaw, 1e-12, 'pre = the rule without one lane'); near(c.R.dfm, c.R.df.m1 * c.R.df.skM, 1e-12, `${name} G${g}: g_M1`); near(c.R.dfv, c.R.df.v1 * c.R.df.skV, 1e-12, `${name} G${g}: g_V1`);
      } else if (!c.R.error) assert.equal(c.R.df.nl1, undefined);
    }
  }
  assert.ok(n >= 20, 'cells ' + n);
  near(W.PSBDesign.deOf(cases.w20, 1) * 2 + 19, 20, 1e-9, 'w = 20 ft');
});

test('NL1 hand check: 14 ft roadway (4 girders at 4.5 / 4.5 / 4.0 ft, overhangs 2 ft, barriers 1.5 ft), L = 60 ft', () => {
  const P = bridge(4, [4.5, 4.5, 4.0], 2, 60);
  // interior G2: g_M = g_M1, g_V = g_V1
  const c2 = cell(P, 2), d2 = c2.R.df, b2 = W.PSBHoldDown.compute(noNL1(c2.i));
  assert.equal(c2.i.nl1.NL, 1); near(c2.i.nl1.w, 14, 1e-9, 'w');
  near(b2.dfm, Math.max(d2.m1, d2.m2) * d2.skM, 1e-12, 'before: max(g_M1, g_M2)'); near(b2.dfm, 0.5305, 5e-5, 'DF_M before');
  near(c2.R.dfm, d2.m1 * d2.skM, 1e-12, 'after: g_M1'); near(c2.R.dfm, 0.4096, 5e-5, 'DF_M after');
  near(c2.R.dfv, d2.v1 * d2.skV, 1e-12, 'after: g_V1'); near(b2.dfv, 0.5585, 5e-5); near(c2.R.dfv, 0.5400, 5e-5);
  assert.ok(d2.nl1 && Math.abs(d2.nl1.pre.dfmRaw - b2.df.dfmRaw) < 1e-12, 'pre');
  // exterior G1: max(lever, R_1); here R_1 governs before and after
  const c1 = cell(P, 1), d1 = c1.R.df;
  near(c1.R.dfm, Math.max(d1.lever, d1.rigid1) * d1.skM, 1e-12, 'exterior one lane'); near(c1.R.dfm, 0.4784, 5e-5);
  // the worked steps
  for (const c of [c1, c2]) {
    const S = W.PSBWorked.loads(c.i, c.R);
    ['ld.nl1.gM', 'ld.nl1.gV', 'ld.dfm', 'ld.dfv', 'ld.dfmRaw', 'ld.dfvRaw'].forEach(id => { const q = S.pairs.find(z => z.id === id); assert.ok(q, id); near(q.shown, q.engine, 1e-9, id); });
    assert.match(S.steps.find(s => s.id === 'ld.nl1.gM').note || S.steps.find(s => s.id === 'ld.nl1.gM').label, /N_L|one design lane/);
  }
});

test('NL1 with N_b = 3 (the lever rule, LV-3), unequal bays (PS-19) and LL-O "exterior not less than interior"', () => {
  const P3 = bridge(3, [6.5, 6.5], 2, 70), c = cell(P3, 2);
  assert.ok(c.R.df.lv && c.R.df.nl1, 'LV-3 and NL1');
  near(c.R.dfm, c.R.df.m1 * c.R.df.skM, 1e-12, 'N_b = 3 interior: g_M1 (the lesser of the equation and the lever rule)');
  near(c.R.dfv, c.R.df.v1 * c.R.df.skV, 1e-12, 'N_b = 3 interior shear: the one-lane lever rule');
  const Po = bridge(4, [4.5, 4.5, 4.0], 2, 60, P => { P.xs.lldf = { extMin: true }; }), co = cell(Po, 1), q = co.R.df.opt;
  assert.ok(q && q.int, 'LL-O comparison');
  near(q.int.gM, q.int.m1, 1e-12, 'the interior comparison is one-lane too');
  near(co.R.dfm, Math.max(Math.max(co.R.df.lever, co.R.df.rigid1) * co.R.df.skM, q.int.dfm), 1e-12, 'exterior not less than the one-lane interior');
  const cu = cell(bridge(4, [4.0, 5.0, 4.0], 2, 60), 1);
  assert.ok(cu.i.rigidX && cu.R.df.nl1, 'PS-19 and NL1'); near(cu.R.df.dfmRaw, Math.max(cu.R.df.lever, cu.R.df.rigid1), 1e-12);
});

test('NL1: RIDOT two cases (inputs.ridotSW, #1783): each case\'s own N_L decides; an entered N_L = 1 alone does not', () => {
  const P = bridge(5, [9, 9, 9, 9], 3, 100), c = cell(P, 2), RG = W.PSBRigid;
  assert.equal(RG.oneLaneOn(Object.assign({}, c.i, { loads: Object.assign({}, c.i.loads, { NL: 1 }) })), false, 'entered N_L = 1');
  assert.equal(RG.oneLaneOn(Object.assign({}, c.i, { ridotSW: {}, loads: Object.assign({}, c.i.loads, { NL: 1 }) })), true, 'RIDOT case with N_L = 1');
  assert.equal(RG.oneLaneOn(Object.assign({}, c.i, { ridotSW: {}, nl1: { w: 14 }, loads: Object.assign({}, c.i.loads, { NL: 2 }) })), false, 'RIDOT case with N_L = 2');
  assert.equal(RG.oneLaneOn(Object.assign({}, c.i, { ridotSW: { na: 'df' }, nl1: { w: 14 } })), true, 'RIDOT not worked: the roadway');
});

/* RIDOT two cases (#1783, on main): a narrow made-up bridge: 5 girders at 5.25 ft, 2.5 ft overhangs, 1.5 ft barriers, 6.5 ft x 8 in mountable
   sidewalks on both sides, 75 psf, L = 60 ft. Case 1 w = 26 − 3 = 23 ft (N_L = 2, d_e = 1.0 ft); case 2 w = 26 − 13 = 13 ft (N_L = 1,
   d_e = −4.0 ft). The whole page's scripts (engine/ridotsw.js with them). */
const PAGE_FILES = (await import('node:fs')).readFileSync(path.join(APP, 'index.html'), 'utf8').split('\n').map(l => l.match(/^\s*'([^']+\.js)',?/)).filter(Boolean).map(m => m[1]);
const WP = loadShared(...PAGE_FILES.map(f => path.join(APP, f)));
const rswCell = g => { const MP = WP.PSBModel, P = MP.newProject(); P.base.owner = 'RIDOT'; P.xs.nb = 5; P.xs.bays = [5.25, 5.25, 5.25, 5.25]; P.xs.ohL = P.xs.ohR = 2.5;
  P.xs.dl.barL = { bw: 1.5, w: 0.3 }; P.xs.dl.barR = { bw: 1.5, w: 0.3 }; P.xs.dl.swL = { w: 6.5, t: 8 }; P.xs.dl.swR = { w: 6.5, t: 8 }; P.xs.dl.ped = 75; P.xs.dl.method = 'ridot'; P.spans.lengths = [60];
  WP.PSBBridge.fill(P); const Q = MP.importJSON(MP.exportJSON(P)).project, c = WP.PSBBridge.cells(Q).find(z => z.g === g), i = WP.PSBDesign.cellInputs(Q, c.k, g); return { i, R: WP.PSBHoldDown.compute(J(i)) }; };

test('NL1 with RIDOT two cases: case 2 (N_L = 1) takes the one-lane factors, case 1 (N_L = 2) as before; worked steps match', () => {
  const a = rswCell(2), q = a.i.ridotSW, C = a.R.swCases;
  assert.ok(q && C && q.NL1 === 2 && q.NL2 === 1 && a.i.nl1 && a.i.nl1.rsw, 'cases');
  near(a.R.dfm, 0.5903, 5e-5, 'case 1 interior DF_M = g_M2 (two lanes)'); near(a.R.dfv, 0.6150, 5e-5, 'case 1 DF_V');
  near(C.dfm2, C.d2.m1, 1e-12, 'case 2 interior DF_M = g_M1'); near(C.dfm2, 0.4494, 5e-5); near(C.dfv2, 0.5700, 5e-5, 'case 2 DF_V = g_V1');
  const e = rswCell(1), Ce = e.R.swCases;
  near(e.R.dfm, 0.5371, 5e-5, 'case 1 exterior unchanged');
  near(Ce.dfm2, 0.2571, 5e-5, 'case 2 exterior: max(lever with the pedestrian lane, rigid with one vehicle lane + PL); e g_M2 not a candidate');
  for (const c of [a, e]) { const S = WP.PSBWorked.loads(c.i, c.R); S.pairs.filter(z => /^ld\.(sw|nl1|dfm|dfv)/.test(z.id)).forEach(z => near(z.shown, z.engine, 1e-9, z.id)); }
});
