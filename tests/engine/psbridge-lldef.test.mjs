// apps/ps-bridge LLDEF (2026-12-04, engineer: "Yes, switch LL deflection to the AASHTO deflection factor"; fixlog/ps-bridge.md LLDEF;
// CLAUDE.md §4): the live-load deflection with g_Δ = m N_L / N_b (AASHTO LRFD 10th Ed. Art. 2.5.2.6.2, 3.6.1.1.2) and the deflection load of
// Art. 3.6.1.3.2 (the design truck with IM, or 25 % of it + the lane load), engine/lldef.js. Hand checks:
//   1. the Hatchery Road bridge as LEAP has it (5 NEXT 24F at 8 ft, L = 54.667 ft, roadway 35.98 ft: N_L = 2, m = 1.0, N_b = 5, g_Δ = 0.40;
//      E_c I_c = 5471.07 × 121,104.8): the truck with IM at its worst place, per lane, 0.7249 in (LEAP prints 0.725 in, one lane);
//      Δ_LL = 0.40 × 0.7249 = 0.290 in (was 0.954 in with DF_M = 1.0); the point-load sum worked by hand below;
//   2. the formulas: a point load's midspan deflection P c (3L² − 4c²) / 48 EI, the lane 5 w L⁴ / 384 EI at midspan; N_L and m at the breaks;
//   3. every tab design: Δ_LL = g_Δ max((a), (b)); every other check and value as without the module;
//   4. no bridge cross-section (no inputs.lldef): N_L the entered design lanes, N_b = nGirders;
//   5. the worked steps cb.dLL.* = the engine values.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
import { TAB_CASES } from './psbridge-tab-cases.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const files = [...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => m[1]);
const W = loadShared(...files.map(f => path.join(APP, f))), M = W.PSBModel, LD = W.PSBLLDef;
const J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''}: ${a} vs ${b}`);
const norm = P => M.importJSON(M.exportJSON(P)).project;
const cell = (P, g) => { const c = W.PSBBridge.cells(P).find(z => z.g === g) || W.PSBBridge.cells(P)[0]; const i = W.PSBDesign.cellInputs(P, c.k, c.g); return { i, R: W.PSBHoldDown.compute(J(i)) }; };
const ck = (R, n) => R.checks.find(c => c.n === n);
/* the Hatchery Road bridge as the LEAP run has it (the project file of the LEAP comparison) */
function hatchery() {
  const P = M.newProject(), b = P.base;
  P.spans = { lengths: [54.667], continuity: 'simple' }; b.owner = 'RIDOT'; b.girder = 'NEXT 24F';
  b.ovr = { on: true, A: 966, I: 51823, yb: 14.95, Sb: 3466.4, St: 5726.3, wsw: 1.0063 };
  b.ts = 8; b.th = 0; b.tsSeparate = true; b.tsDL = 9;
  Object.assign(b.mat, { fci: 5.75, fc: 8.5, fcd: 5.0, wc: 0.150, wcLoad: 0.150, wcd: 0.150, wcdLoad: 0.150, H: 75, ti: 0.75 });
  b.rows = [{ n: 6, y: 2.5, nd: 2, dbnd: 5 }, { n: 8, y: 4.5, nd: 2, dbnd: 5 }, { n: 8, y: 6.5, nd: 2, dbnd: 5 }, { n: 8, y: 8.5, nd: 0, dbnd: 0 }, { n: 4, y: 20.5, nd: 0, dbnd: 0 }];
  b.harp.n = 0; Object.assign(b.loads, { wNC: 0, wDW: 0, dfAuto: false, dfm: 1.0, dfv: 1.0 });
  Object.assign(b.opt, { lossMethod: 'approx', corrosion: 'normal', gLLs3: 0.6667, stirAv: 0.4, sEnd: 9, sInt: 9, llMult: 1.2 });
  Object.assign(P.xs, { nb: 5, bays: [8, 8, 8, 8], ohL: 4, ohR: 4, skews: [0, 0] });
  P.xs.dl = { mode: 'distributed', method: 'aashto', barL: { bw: 0, w: 0 }, barR: { bw: 0, w: 0 }, swL: { w: 2.01, t: 14.925, fence: 0.09, fenceX: 1 }, swR: { w: 2.01, t: 14.925, fence: 0.09, fenceX: 1 }, ped: 93.284, fws: 0, extra: [] };
  P.types = W.PSBBridge.newTypes(P); W.PSBBridge.syncSpans(P); P.design = { g: 2, s: 1 }; return norm(P);
}

test('LLDEF 1: Hatchery Road (LEAP model): g_Δ = 0.40, truck with IM 0.7249 in per lane (LEAP 0.725), Δ_LL = 0.290 in', () => {
  const { i, R } = cell(hatchery(), 2), q = R.lldef;
  assert.equal(i.lldef.NL, 2); assert.equal(i.lldef.Nb, 5);
  near(i.lldef.w, 8 * 4 + 2 * 1.99, 1e-9, 'roadway Σ bays + d_e,L + d_e,R');
  assert.equal(q.NL, 2); assert.equal(q.m, 1); near(q.g, 0.40, 1e-12, 'g_Δ = 1.0 × 2 / 5');
  const L = 54.667 * 12, EI = R.cp.Ecg * R.cp.Ic; near(R.cp.Ecg, 5471.07, 0.01); near(R.cp.Ic, 121104.8, 0.5);
  // by hand: the truck with the front axle at 46.29 ft (the search's place): axles 8, 32, 32 kips at 46.29, 32.29, 18.29 ft;
  // c = the distance to the nearer support; midspan Δ = P c (3L² − 4c²) / 48 EI
  const mid = (P, aFt) => { const c = Math.min(aFt, 54.667 - aFt) * 12; return P * c * (3 * L * L - 4 * c * c) / (48 * EI); };
  const hand = 1.33 * (mid(8, q.a.pos) + mid(32, q.a.pos - 14) + mid(32, q.a.pos - 28));
  near(q.a.x, 54.667 / 2, 1e-9, 'case (a) largest at midspan'); near(q.a.d, hand, 1e-9, 'case (a) = the hand sum'); near(q.a.d, 0.7249, 5e-5);
  near(q.a.d, 0.725, 6e-4, 'LEAP "Live Load" 0.725 in (one lane, interior beam)');
  const lane = 5 * (0.64 / 12) * L ** 4 / (384 * EI);
  near(q.b.ln, lane, 1e-9, 'lane 5wL⁴/384EI at midspan'); near(q.b.d, 0.25 * hand + lane, 2e-4, 'case (b) ≈ 0.25 (a) + lane'); assert.equal(q.gov, 'a');
  near(R.cam.dLL, 0.40 * q.a.d, 1e-12); near(R.cam.dLL, 0.290, 5e-4);
  near(q.d0, 0.9541, 5e-4, 'before: 5 M_LL L² / 48 E_c I_c with DF_M = 1.0');
  // LLDL: RIDOT with a pedestrian load on the 2.01 ft sidewalks: L/1000 (RIDOT BDM 2.4.2.6), 0.656 in; ratio 0.290 / 0.656 = 0.442
  const c = ck(R, 'LL deflection'); near(c.v, R.cam.dLL, 1e-12); near(c.lim, L / 1000, 1e-9); near(c.r, R.cam.dLL / (L / 1000), 1e-12); near(c.r, 0.442, 5e-4); assert.equal(c.pass, true);
  // the exterior line: the same g_Δ (all girders deflect equally), its own E_c I_c
  const E = cell(hatchery(), 1).R; near(E.lldef.g, 0.40, 1e-12); near(E.cam.dLL, 0.40 * E.lldef.per, 1e-12);
});

test('LLDEF 2: formulas: point load, lane; N_L (3.6.1.1.1) and m (3.6.1.1.2) at the breaks', () => {
  const L = 600, EI = 1e9;
  near(LD.pt(10, 300, 300, L, EI), 10 * L ** 3 / (48 * EI), 1e-12, 'P at midspan: PL³/48EI');
  near(LD.pt(10, 200, 300, L, EI), LD.pt(10, 400, 300, L, EI), 1e-12, 'symmetry');
  near(LD.pt(10, 200, 300, L, EI), 10 * 200 * (3 * L * L - 4 * 200 * 200) / (48 * EI), 1e-12, 'Pc(3L² − 4c²)/48EI');
  assert.equal(LD.pt(10, -5, 300, L, EI), 0); assert.equal(LD.pt(10, L + 5, 300, L, EI), 0);
  near(LD.laneAt(300, L, EI), 5 * (0.64 / 12) * L ** 4 / (384 * EI), 1e-12, '5wL⁴/384EI');
  [[11.99, 1], [12, 1], [19.99, 1], [20, 2], [24, 2], [24.01, 2], [35.99, 2], [36, 3], [48, 4], [60, 5]].forEach(([w, n]) => assert.equal(LD.lanesOf(w), n, 'w ' + w));
  [[1, 5, 1.2, 0.24], [2, 5, 1.0, 0.4], [3, 6, 0.85, 0.425], [4, 8, 0.65, 0.325], [5, 8, 0.65, 0.40625]].forEach(([NL, Nb, m, g]) => { const G = LD.gOf(NL, Nb); near(G.m, m, 1e-12); near(G.g, g, 1e-12, `N_L ${NL}, N_b ${Nb}`); });
});

test('LLDEF 3: every tab design: Δ_LL = g_Δ max((a), (b)); every other value as without the module', () => {
  const save = W.PSBLLDef; let n = 0;
  for (const [name, P0] of Object.entries(TAB_CASES(() => M.defaultProject()))) {
    const Pn = norm(J(P0)), c = W.PSBBridge.cells(Pn)[0], i = W.PSBDesign.cellInputs(Pn, c.k, c.g);
    const A = W.PSBHoldDown.compute(J(i)); W.PSBLLDef = undefined; const B = W.PSBHoldDown.compute(J(i)); W.PSBLLDef = save;
    if (A.error) continue; n++;
    const q = A.lldef; assert.ok(q, name); near(A.cam.dLL, q.g * Math.max(q.a.d, q.b.d), 1e-12, name); near(q.d0, B.cam.dLL, 1e-12, name);
    assert.ok(q.a.d > 0 && q.b.d > 0, name);
    const strip = R => J(R.checks.filter(k => k.n !== 'LL deflection'));
    assert.deepEqual(strip(A), strip(B), name + ': other checks');
    // LLDL: the limit fields (llLim, llDen, llSrc) are the module's; without a limit entered and no RIDOT pedestrian load the same limit
    const camX = c => J(Object.assign({}, c, { dLL: 0, llLim: 0, llDen: 0, llSrc: 0 }));
    assert.deepEqual(camX(A.cam), camX(B.cam), name + ': cam');
    if (!(i.opt.llDefDen > 0) && !(i.lldef && i.lldef.ped && A.lldef.lim.ownerName === 'RIDOT')) near(A.cam.llLim, B.cam.llLim, 1e-12, name + ': limit');
    assert.deepEqual(J(A.warns.filter(t => !/3\.5\.6\.1/.test(t))), J(B.warns.filter(t => !/3\.5\.6\.1/.test(t))), name + ': warnings');
  }
  assert.ok(n >= 10, 'tab designs computed: ' + n);
});

test('LLDEF 4: no bridge cross-section (no inputs.lldef): N_L the entered design lanes, N_b = nGirders', () => {
  const { i } = cell(hatchery(), 2), x = J(i); delete x.lldef; x.loads.NL = 3; x.nGirders = 6;
  const R = W.PSBHoldDown.compute(x); assert.equal(R.lldef.src, 'entered'); assert.equal(R.lldef.NL, 3); assert.equal(R.lldef.Nb, 6);
  near(R.lldef.g, 0.85 * 3 / 6, 1e-12); near(R.cam.dLL, 0.425 * R.lldef.per, 1e-12);
});

test('LLDEF 5: the worked steps cb.dLL.* = the engine values', () => {
  const { i, R } = cell(hatchery(), 2), S = W.PSBWorkedEnd.camber(i, R), ids = S.pairs.map(q => q.id);
  ['cb.dLL.g', 'cb.dLL.EI', 'cb.dLL.a', 'cb.dLL.b', 'cb.dLL', 'cb.llLim', 'cb.ll.r'].forEach(id => assert.ok(ids.includes(id) || S.steps.some(s => s.id === id), id));
  S.pairs.forEach(q => near(q.shown, q.engine, 1e-9 * Math.max(1, Math.abs(q.engine)), q.id));
  const d = S.steps.find(s => s.id === 'cb.dLL'); assert.match(d.sub, /0\.4000\(0\.7249\)/);
});

test('LLDL 1: the limit: RIDOT BDM 2.4.2.6 L/1000 with a pedestrian load, L/800 without; an entry governs when stricter; AASHTO L/800 or the entry', () => {
  const L = 54.667 * 12, d = 0.40 * 0.7249;
  const run = (f, g) => { const P = hatchery(); f(P); const { i, R } = cell(norm(P), g || 2); return { i, R, c: ck(R, 'LL deflection'), lim: R.lldef.lim }; };
  const cases = [
    ['RIDOT, pedestrian load 93.3 psf on 2.01 ft sidewalks', P => {}, 1000, 'RIDOT', true],
    ['RIDOT, no pedestrian load', P => { P.xs.dl.ped = 0; }, 800, 'RIDOT', false],
    ['RIDOT, sidewalks 2.0 ft or narrower (no pedestrian load, 3.6.1.6)', P => { P.xs.dl.swL.w = 1.5; P.xs.dl.swR.w = 1.5; }, 800, 'RIDOT', false],
    ['RIDOT + entered L/1200 (stricter: governs)', P => { P.base.opt.llDefDen = 1200; }, 1200, 'entered', true],
    ['RIDOT + entered L/600 (RIDOT stricter)', P => { P.base.opt.llDefDen = 600; }, 1000, 'RIDOT', true],
    ['AASHTO, nothing entered', P => { P.base.owner = 'AASHTO'; }, 800, 'aashto', true],
    ['AASHTO + entered L/1000', P => { P.base.owner = 'AASHTO'; P.base.opt.llDefDen = 1000; }, 1000, 'entered', true],
    ['AASHTO + entered L/600 (less strict than L/800 is allowed)', P => { P.base.owner = 'AASHTO'; P.base.opt.llDefDen = 600; }, 600, 'entered', true]];
  cases.forEach(([nm, f, den, src, ped]) => {
    const { R, c, lim } = run(f);
    assert.equal(lim.den, den, nm); assert.equal(lim.src, src, nm); assert.equal(lim.ped, ped, nm);
    near(R.cam.llLim, L / den, 1e-9, nm); near(c.lim, L / den, 1e-9, nm); near(c.r, R.cam.dLL / (L / den), 1e-12, nm); assert.equal(R.cam.llDen, den, nm);
  });
  near(run(P => {}).c.r, d / (L / 1000), 5e-4, 'hand: 0.290 / (656.0 / 1000) = 0.442');
  // RIDOT: every girder line (the exterior too)
  assert.equal(run(P => {}, 1).lim.den, 1000);
});

test('LLDL 2: MassDOT 3.5.6.1 as before (interior: L/1000 with sidewalks, L/800 without, and its warning); an entry stricter governs', () => {
  const P = M.newProject(); P.base.owner = 'MassDOT'; const Pn = norm(P), c = W.PSBBridge.cells(Pn).find(z => z.g === 2), i = W.PSBDesign.cellInputs(Pn, c.k, c.g);
  const L = Pn.spans.lengths[0] * 12;
  const R0 = W.PSBHoldDown.compute(J(i)); assert.equal(R0.lldef.lim.src, 'MassDOT'); assert.equal(R0.cam.llDen, 800);
  const x = J(i); x.opt.sidewalk = true; const R1 = W.PSBHoldDown.compute(x); assert.equal(R1.cam.llDen, 1000); assert.equal(R1.lldef.lim.src, 'MassDOT');
  const y = J(i); y.opt.llDefDen = 1500; const R2 = W.PSBHoldDown.compute(y); assert.equal(R2.cam.llDen, 1500); assert.equal(R2.lldef.lim.src, 'entered');
  near(ck(R2, 'LL deflection').lim, L / 1500, 1e-9);
  assert.equal(R2.warns.some(t => /3\.5\.6\.1/.test(t)), false, 'no MassDOT L/1000 warning when the entered limit governs');
});

test('LLDL 3: the worked limit step and the input (saved data: base.opt.llDefDen optional, blank allowed)', () => {
  const { i, R } = cell(hatchery(), 2), S = W.PSBWorkedEnd.camber(i, R), st = S.steps.find(s => s.id === 'cb.llLim');
  assert.match(st.eq, /1000/); assert.match(st.ref, /RIDOT BDM 2\.4\.2\.6/); assert.match(st.note, /pedestrian load/);
  S.pairs.forEach(q => near(q.shown, q.engine, 1e-9 * Math.max(1, Math.abs(q.engine)), q.id));
  const P = hatchery(); assert.equal(P.base.opt.llDefDen, undefined);
  const err = Q => W.PSBInputCheck.collect(Q).errors.filter(e => /llDefDen/.test(e.path || ''));
  assert.deepEqual(J(err(P)), []);
  const Q = J(P); Q.base.opt.llDefDen = 1000; assert.deepEqual(J(err(norm(Q))), []); assert.equal(norm(Q).base.opt.llDefDen, 1000);
  const B = J(P); B.base.opt.llDefDen = ''; assert.deepEqual(J(err(B)), []);
  const N = J(P); N.base.opt.llDefDen = 50; assert.ok(err(N).length, 'below 100: an input error');
});
