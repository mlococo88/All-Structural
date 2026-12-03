// apps/ps-bridge NL1-FG (2026-12-03, engineer: "extend NL1 to box beams, slabs and NEXT"; fixlog/ps-bridge.md NL1-FG; CLAUDE.md §4): a roadway
// that gives one design lane (N_L = 1, AASHTO LRFD 10th Ed. Art. 3.6.1.1.1) takes the one-lane distribution factors only for box beams and
// deck slabs (types f / g, engine/lldf-fg.js) and NEXT F per stem (NX-1, engine/lldf-next.js), as NL1 (2026-12-01) did for I-girders.
// Hand checks of the PR's §4 callout (made-up bridges):
//   1. type (g): 5 AASHTO BIII-36 at 3 ft, 1.5 ft overhangs, 1.5 ft barriers (w = 16 ft, d_e 2.0 ft), L = 60 ft, no topping: interior g_M1 /
//      g_V1, exterior e_M1 g_M1 / e_V1 g_V1; the rule of two or more lanes in df.nl1.pre; type (f): the same with a 6 in topping.
//   2. NEXT 24F: 3 beams at 8 ft, 4 ft overhangs, 2.5 ft barriers (w = 19 ft, d_e 1.5 ft), L = 45 ft, 8 in deck: interior 2 g_M1,st,
//      exterior max(g_lever, R_1) + g_M1,st (the stems at −2.5, 2.5, 5.5, 10.5, 13.5, 18.5 ft).
//   3. I or J outside Table 4.6.2.2.3a-1 (a voided slab, I < 40,000 in⁴): the shear factor the larger of the one-lane shear and moment factors.
//   4. The worked steps = the engine values; the fatigue factor unchanged; a roadway of two lanes unchanged (no df.nl1).
//   5. RIDOT's two cases (#1783) with a NEXT F exterior beam and a sidewalk: case 2 of one vehicle lane (pedNext): no e g_2 candidate, the
//      interior stem's one-lane factor.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
import { TAB_CASES } from './psbridge-tab-cases.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const files = [...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => m[1]);
const W = loadShared(...files.map(f => path.join(APP, f))), M = W.PSBModel;
const J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''}: ${a} vs ${b}`);
const norm = P => M.importJSON(M.exportJSON(P)).project;
const cell = (P, g) => { const c = W.PSBBridge.cells(P).find(z => z.g === g); const i = W.PSBDesign.cellInputs(P, c.k, g); return { i, R: W.PSBHoldDown.compute(J(i)) }; };
const noNL1 = i => { const o = J(i); delete o.nl1; return o; };
const tc = TAB_CASES(() => M.defaultProject());
const box = (ts, f) => { const P = J(tc['box BIII-36, no topping, debonded row, diaphragm, RIDOT']); P.base.ts = ts; P.base.owner = 'AASHTO'; P.base.opt.etaI = false; P.base.loads.diaph = [];
  P.spans.lengths = [60]; if (f) f(P); P.types = W.PSBBridge.newTypes(P); W.PSBBridge.syncSpans(P); return norm(P); };
const next = f => { const P = M.newProject(); P.spans.lengths = [45]; P.xs.nb = 3; P.xs.bays = [8, 8]; P.xs.ohL = 4; P.xs.ohR = 4; P.xs.skews = [0, 0];
  P.base.girder = 'NEXT 24F'; P.base.ts = 8; P.base.harp.n = 0; P.base.loads.NL = 1;
  P.base.rows = [{ n: 10, y: 2.875, nd: 2, dbnd: 5 }, { n: 10, y: 4.875, nd: 2, dbnd: 5 }, { n: 4, y: 6.875, nd: 0, dbnd: 0 }];
  P.xs.dl.barL.bw = 2.5; P.xs.dl.barR.bw = 2.5; if (f) f(P); return norm(P); };
const steps = c => { const S = W.PSBWorked.loads(c.i, c.R); ['ld.nl1.gM', 'ld.nl1.gV', 'ld.dfmRaw', 'ld.dfvRaw', 'ld.dfm', 'ld.dfv'].forEach(id => { const q = S.pairs.find(z => z.id === id); assert.ok(q, id); near(q.shown, q.engine, 1e-9, id); }); return S; };

test('NL1-FG 1: type (g) 5 BIII-36 at 3 ft, 60 ft (w = 16 ft): interior g_M1 0.2244 (was 0.2683), exterior e_M1 g_M1 0.2674 (was 0.3005); type (f) 0.2364 / 0.2817', () => {
  const P = box(0), c2 = cell(P, 2), c1 = cell(P, 1), d2 = c2.R.df, f = d2.fg;
  assert.equal(f.type, 'g'); near(c2.i.nl1.w, 16, 1e-9, 'w = 3 × 4 + 2 × 2.0'); assert.equal(c2.i.nl1.NL, 1);
  // by hand: b = 35.5 in, L = 60 ft, N_b = 5, I = 132,895 in⁴ (girder), J from the outline; k = 2.5 × 5^−0.2 = 1.81195
  const b = 35.5, L = 60, IJ = f.I / f.J, k = 2.5 * 5 ** -0.2;
  near(f.I, 132895, 0.5, 'I'); near(f.J, 178431, 0.5, 'J'); near(k, 1.811949, 1e-6, 'k');
  const m1 = k * (b / (33.3 * L)) ** 0.5 * IJ ** 0.25, m2 = k * (b / 305) ** 0.6 * (b / (12 * L)) ** 0.2 * IJ ** 0.06, v1 = (b / (130 * L)) ** 0.15 * IJ ** 0.05, v2 = (b / 156) ** 0.4 * (b / (12 * L)) ** 0.1 * IJ ** 0.05;
  near(m1, 0.22437, 5e-5, 'g_M1'); near(m2, 0.26829, 5e-5, 'g_M2'); near(v1, 0.43886, 5e-5, 'g_V1'); near(v2, 0.40339, 5e-5, 'g_V2');
  near(c2.R.dfm, m1, 1e-9, 'interior DF_M = g_M1 (r_M = 1)'); near(c2.R.dfv, v1, 1e-9, 'interior DF_V = g_V1');
  near(d2.nl1.pre.dfm, Math.max(m1, m2), 1e-9, 'before: max(g_M1, g_M2) = 0.2683'); near(d2.nl1.pre.dfv, Math.max(v1, v2), 1e-9);
  const b2 = W.PSBHoldDown.compute(noNL1(c2.i)); near(b2.dfm, d2.nl1.pre.dfm, 1e-12, 'pre = the result without inputs.nl1');
  near(c2.R.MLL, m1 * c2.R.hl.M, 1e-6, 'M_LL+IM'); near(c2.R.MLL, 303.4, 0.05, 'M_LL+IM 303.4 (was 362.7)');
  // exterior G1, d_e = 2.0 ft: e_M1 = 1.125 + 2/30 = 1.19167, e_V1 = 1.25 + 2/20 = 1.35
  const d1 = c1.R.df; near(d1.fg.de, 2, 1e-9, 'd_e');
  near(c1.R.dfm, (1.125 + 2 / 30) * m1, 1e-9, 'exterior e_M1 g_M1'); near(c1.R.dfm, 0.26738, 5e-5); near(c1.R.dfv, 1.35 * v1, 1e-9, 'exterior e_V1 g_V1');
  near(d1.nl1.pre.dfm, Math.max((1.125 + 2 / 30) * m1, 1.12 * m2), 1e-9, 'before: max(e_M1 g_M1, e_M2 g_M2) = 0.3005');
  // fatigue: one lane already (interior g_M1 / 1.2, exterior e_M1 g_M1 / 1.2): unchanged
  near(c2.R.fat.dfFat, W.PSBHoldDown.compute(noNL1(c2.i)).fat.dfFat, 1e-12, 'fatigue interior'); near(c1.R.fat.dfFat, W.PSBHoldDown.compute(noNL1(c1.i)).fat.dfFat, 1e-12, 'fatigue exterior');
  [c1, c2].forEach(steps);
  // type (f): 6 in topping, composite I
  const Q = box(6), e2 = cell(Q, 2), e1 = cell(Q, 1);
  assert.equal(e2.R.df.fg.type, 'f'); near(e2.R.dfm, e2.R.df.m1, 1e-12, '(f) interior g_M1'); near(e2.R.dfm, 0.23641, 5e-5); near(e2.R.df.nl1.pre.dfm, 0.27168, 5e-5);
  near(e1.R.dfm, e1.R.df.fg.eM1 * e1.R.df.m1, 1e-12, '(f) exterior'); near(e1.R.dfm, 0.28170, 5e-5); near(e1.R.df.nl1.pre.dfm, 0.30430, 5e-5);
  [e1, e2].forEach(steps);
});

test('NL1-FG 2: NEXT 24F, 3 beams at 8 ft, 45 ft (w = 19 ft): interior 2 g_M1,st 0.6761 (was 0.8458); exterior max(g_lever, R_1) + g_M1,st 0.7312 (was 0.8161)', () => {
  const P = next(), c2 = cell(P, 2), c1 = cell(P, 1), x2 = c2.R.df.nx;
  near(c2.i.nl1.w, 19, 1e-9, 'w = 16 + 2 × 1.5');
  // stem: S = 8 / 2 = 4 ft; g_M1 = 0.06 + (S/14)^0.4 (S/L)^0.3 (K_g / 12 L t_s³)^0.1, g_V1 = 0.36 + S/25 = 0.52
  const S = 4, L = 45, kt = (x2.Kg / (12 * L * 512)) ** 0.1, m1 = 0.06 + (S / 14) ** 0.4 * (S / L) ** 0.3 * kt, m2 = 0.075 + (S / 9.5) ** 0.6 * (S / L) ** 0.2 * kt;
  near(x2.S, 4, 1e-12, 'S'); near(x2.m1, m1, 1e-12, 'g_M1,st'); near(m1, 0.33805, 5e-5); near(x2.v1, 0.52, 1e-12, 'g_V1,st');
  near(c2.R.dfm, 2 * m1, 1e-9, 'interior 2 g_M1,st'); near(c2.R.dfm, 0.67611, 5e-5); near(c2.R.dfv, 1.04, 1e-9, 'interior 2 g_V1,st');
  near(c2.R.df.nl1.pre.dfm, 2 * Math.max(m1, m2), 1e-9, 'before: 2 max(g_M1, g_M2) = 0.8458'); near(c2.R.df.nl1.pre.dfv, 2 * Math.max(0.52, 0.2 + S / 12 - (S / 35) ** 2), 1e-9);
  // exterior G1: d_e = 1.5 ft, d_e,st = 1.5 − 2.5 = −1.0 ft; lever rule (S_lev = 5 ft): wheel at −3 ft: 0.5 (5 − 3)/5 = 0.2, the other off: g_lever = 1.2 (0.2) = 0.24;
  // rigid section, one lane: x̄ = 8, X_ext = 10.5, Σx² = 2 (10.5² + 5.5² + 2.5²) = 293.5, e = 10.5 − 1.0 − 5 = 4.5: R_1 = 1.2 (1/6 + 10.5 × 4.5 / 293.5) = 0.39319
  const x1 = c1.R.df.nx; near(x1.deSt, -1, 1e-9, 'd_e,st'); near(x1.lever, 0.24, 1e-9, 'g_lever'); near(x1.sumX2, 293.5, 1e-9); near(x1.Xext, 10.5, 1e-9);
  const R1 = 1.2 * (1 / 6 + 10.5 * 4.5 / 293.5); near(x1.rigid1, R1, 1e-9, 'R_1'); near(R1, 0.39319, 5e-5);
  near(c1.R.dfm, R1 + m1, 1e-9, 'exterior max(0.24, 0.39319) + g_M1,st'); near(c1.R.dfm, 0.73124, 5e-5); near(c1.R.dfv, R1 + 0.52, 1e-9, 'exterior shear R_1 + g_V1,st');
  near(c1.R.df.nl1.pre.dfm, Math.max(x1.eMg, x1.lever, x1.rigid) + x1.gMi, 1e-9, 'before: max(e_M g_M2, g_lever, R) + g_M,int = 0.8161'); near(c1.R.df.nl1.pre.dfm, 0.81610, 5e-5);
  near(c1.R.fat.dfFat, W.PSBHoldDown.compute(noNL1(c1.i)).fat.dfFat, 1e-12, 'fatigue unchanged');
  [c1, c2].forEach(steps);
});

test('NL1-FG 3: a voided slab with I < 40,000 in⁴ (outside Table 4.6.2.2.3a-1): shear = max(one-lane shear, one-lane moment)', () => {
  const P = box(0, Q => { Q.base.girder = 'AASHTO SIV-48 (21in)'; Q.xs.nb = 4; Q.xs.bays = [4, 4, 4]; Q.spans.lengths = [50]; }), c2 = cell(P, 2), c1 = cell(P, 1), f = c2.R.df.fg;
  assert.ok(c2.i.nl1, 'one lane'); assert.ok(f.IJout, 'I or J outside the shear range');
  near(c2.R.df.dfvRaw, Math.max(f.v1, f.m1), 1e-12, 'interior'); near(c2.R.df.dfmRaw, f.m1, 1e-12);
  near(c1.R.df.dfvRaw, Math.max(c1.R.df.fg.eV1 * c1.R.df.fg.v1, c1.R.df.fg.eM1 * c1.R.df.fg.m1), 1e-12, 'exterior');
  [c1, c2].forEach(steps);
});

test('NL1-FG 4: two design lanes (a 20 ft roadway or more): box beams, slabs and NEXT unchanged (no inputs.nl1, no df.nl1)', () => {
  const wide = [box(0, Q => { Q.xs.nb = 8; Q.xs.bays = Array(7).fill(3); }), next(Q => { Q.xs.dl.barL.bw = 14 / 12; Q.xs.dl.barR.bw = 14 / 12; })];
  wide.forEach(P => [1, 2].forEach(g => { const c = cell(P, g); assert.equal(c.i.nl1, undefined, 'no inputs.nl1'); assert.equal(c.R.df.nl1, undefined); }));
  // the tab designs (every one): only the 16 ft box design has a one-lane roadway; every other result equals the run without inputs.nl1
  for (const [name, P0] of Object.entries(TAB_CASES(() => M.defaultProject()))) {
    const P = norm(J(P0)); W.PSBBridge.cells(P).forEach(z => { const i = W.PSBDesign.cellInputs(P, z.k, z.g); if (i.nl1) return; const R = W.PSBHoldDown.compute(J(i)); if (!R.error) assert.equal(R.df.nl1, undefined, `${name} G${z.g}`); });
  }
});

test('NL1-FG 5: RIDOT two cases, NEXT F exterior beam with 5 ft mountable sidewalks: case 2 of one vehicle lane: no e g_2 candidate, the interior stem g_M1,st', () => {
  const P = next(Q => { Q.base.owner = 'RIDOT'; Q.base.loads.NL = 2; Q.xs.dl.barL = { bw: 14 / 12, w: 0.3 }; Q.xs.dl.barR = { bw: 14 / 12, w: 0.3 };
    Q.xs.dl.swL = { w: 5, t: 8 }; Q.xs.dl.swR = { w: 5, t: 8 }; Q.xs.dl.ped = 75; Q.xs.dl.method = 'ridot'; W.PSBBridge.fill(Q); });
  const c = cell(P, 1), q = c.i.ridotSW, C = c.R.swCases, d = C.d2, p = d.ped, x = p.nx;
  assert.equal(q.NL1, 2); assert.equal(q.NL2, 1); assert.ok(d.nl1, 'case 2: one lane');
  assert.equal(x.one, true); assert.equal(x.eMg, 0); assert.equal(x.eVg, 0); near(x.gMi, c.R.df.nx.m1, 1e-12, 'interior stem g_M1,st'); near(x.gVi, c.R.df.nx.v1, 1e-12, 'interior stem g_V1,st');
  assert.deepEqual(J(p.trials.map(t => t.n)), [1], 'the rigid section with one vehicle lane');
  // rigid section with the pedestrian load as a second lane (m = 1.00): d_e,st,2 = −1.0 − 2.5 = −3.5 ft, e = 10.5 − 3.5 − 5 = 2.0: R = 1.0 (1/6 + 10.5 × 2 / 293.5) = 0.23822
  near(p.rigid, 1 / 6 + 10.5 * 2 / 293.5, 1e-9, 'g_rigid,2'); near(d.dfmRaw, Math.max(0, p.lever, p.rigid) + x.gMi, 1e-12, 'g_M,2'); near(d.dfmRaw, 0.57627, 5e-5);
  near(d.dfvRaw, Math.max(0, p.lever, p.rigid) + x.gVi, 1e-12, 'g_V,2');
  // every worked step of the Loads tab (case 2's sw.* included) = its engine value
  const St = W.PSBWorked.loads(c.i, c.R); assert.ok(St.pairs.some(z => /^ld\.sw\./.test(z.id)), 'case 2 steps'); St.pairs.forEach(z => near(z.shown, z.engine, 1e-9, z.id));
});
