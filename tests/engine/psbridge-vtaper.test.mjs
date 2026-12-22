// SHLL-B (engineer 2026-12-18, option (b); CLAUDE.md §4): PS Bridge, the shear skew correction along the girder (P.xs.lldf.skewVx, the Steel Bridge
// app's option): 'whole' (default, absent) or 'taper' (AASHTO LRFD 10th Ed. Art. 4.6.2.2.3c: full at each support, linear to 1.0 at mid-span).
//   1. Whole or absent: the inputs and every result as before.  2. Hand check, a simple span at 30°.  3. Support values unchanged; moments unchanged.
//   4. A continuous span; the pedestrian load not tapered; RIDOT's two cases; the options of LL-O; entered factors: a warning, not tapered.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const PBDF = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const ENG = ['sections', 'model', 'rigid', 'lldf-shared', 'lldf-lever', 'lldf-fg', 'lldf-next', 'lldf-opt', 'lldf-pier', 'ut', 'pl', 'ridotsw', 'applicability', 'reltension', 'shear-sp', 'holddown', 'pierblock', 'rating-along', 'demands', 'design', 'bridge',
  'bridge-dl', 'fields', 'inputcheck', 'worked', 'worked-stress', 'worked-strength', 'worked-end'];
const W = loadShared('units.js', 'steps.js', 'lldf.js', ...PBDF, ...ENG.map(n => path.join(APP, `engine/${n}.js`)));
const M = W.PSBModel, D = W.PSBDesign, J = v => JSON.parse(JSON.stringify(v)), near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m || ''}: ${a} vs ${b}`);
const bridge = (opt, f) => { const P = M.newProject(); P.xs.skews = P.xs.skews.map(() => 30); if (opt) P.xs.lldf = opt; if (f) f(P); return P; };
const cell = (P, g) => { const B = W.PSBBridge, k = P.types.findIndex((t, i) => B.typeLines(P, i).includes(g)), i = D.cellInputs(P, k, g); return { i, R: W.PSBHoldDown.compute(J(i)) }; };
const T = { skewVx: 'taper' }, tp = (c, x, L) => (1 + (c - 1) * (1 - Math.min(x, L - x) / (L / 2))) / c;
const strip = R => { const o = J(R); return JSON.stringify(o); };

test('SHLL-B: absent, or whole length: the inputs and every result as before', () => {
  const a = cell(bridge(null), 2), b = cell(bridge({ skewVx: 'whole' }), 2);
  assert.equal(a.i.vTaper, undefined); assert.equal(JSON.stringify(a.i), JSON.stringify(b.i)); assert.equal(strip(a.R), strip(b.R)); assert.equal(a.R.vTaper, undefined);
  assert.equal(JSON.stringify(M.importJSON(M.exportJSON(bridge(T))).project.xs.lldf), JSON.stringify(T), 'kept through export / import');
  assert.throws(() => { const r = M.importJSON(M.exportJSON(bridge(T)).replace('"taper"', '"half"')); if (r.errors && r.errors.length) throw new Error(r.errors.map(e => e.msg || e).join()); }, /Whole length or Tapered/);
});

test('SHLL-B: simple span, 30° skew, line G2: V_LL+IM(x) = V_LL (L − x)/L × c_V(x)/c_V at every station; support, moments, factor unchanged', () => {
  const a = cell(bridge(null), 2).R, b = cell(bridge(T), 2).R, L = b.L, c = b.df.skV; assert.ok(c > 1.02, `c_V ${c}`);
  near(b.vTaper.cV, c, 0); assert.equal(b.VLL, a.VLL); assert.equal(b.dfv, a.dfv); assert.equal(b.MLL, a.MLL);
  let n = 0; b.diagrams.forEach((q, i) => { const t = tp(c, q.x, L), p = a.diagrams[i]; near(q.V_LLpos, p.V_LLpos * t, 1e-9, `V+ ${q.x}`); near(q.V_LLneg, p.V_LLneg * t, 1e-9, `V- ${q.x}`); assert.equal(q.M_LLpos, p.M_LLpos); n++; });
  assert.ok(n > 10);
  const mid = b.diagrams.reduce((u, q) => (Math.abs(q.x - L / 2) < Math.abs(u.x - L / 2) ? q : u)); near(mid.V_LLpos, a.dfv / c * W.PSBPL.VllAt(a, mid.x) / a.dfv, 1e-6, 'mid-span: no correction');
  b.shear.forEach((s, i) => { const p = a.shear[i]; near(s.Vu, p.Vu - 1.75 * W.PSBPL.VllAt(a, s.x) * (1 - tp(c, s.x, L)), 1e-6, `V_u at ${s.x}`); });   // η = m = 1 (AASHTO)
  b.shear.forEach((s, i) => assert.ok(s.Vu <= a.shear[i].Vu + 1e-9)); near(W.PSBPL.VllAt(b, L / 4), 0.75 * b.VLL * (1 + (c - 1) / 2) / c, 1e-9, 'quarter point');
});

test('SHLL-B: the worked steps (quarter point; V_u) reproduce the engine; no skew: nothing to taper', () => {
  const { i, R } = cell(bridge(T), 2), got = {}; W.PSBLldfOpt.taperSteps((o, chk) => { got[o.id] = o; near(o.value, chk, 1e-12, o.id); }, R, { n: (v, d) => (+v).toFixed(d) });
  Object.values(got).forEach(o => W.SharedSteps.step(o));   // recorded for tex.test.mjs (KaTeX parses them)
  near(got['lo.tpc'].value, 1 + (R.df.skV - 1) / 2, 1e-12); near(got['lo.tpv'].value, R.dfv * (1 + (R.df.skV - 1) / 2) / R.df.skV, 1e-12);
  const a = cell(bridge(null, P => { P.xs.skews = P.xs.skews.map(() => 0); }), 2).R, b = cell(bridge(T, P => { P.xs.skews = P.xs.skews.map(() => 0); }), 2).R;
  a.shear.forEach((s, k) => assert.equal(b.shear[k].Vu, s.Vu));
});

test('SHLL-B: with "exterior girders only" an interior girder has no correction to taper; a raised exterior tapers with the interior\'s c_V', () => {
  const a = cell(bridge({ skewV: 'ext' }), 2).R, b = cell(bridge({ skewV: 'ext', skewVx: 'taper' }), 2).R; assert.equal(b.vTaper.cV, 1); a.shear.forEach((s, k) => assert.equal(b.shear[k].Vu, s.Vu));
  const e = cell(bridge({ extMin: true, skewVx: 'taper' }), 1).R, q = e.df.opt; near(e.vTaper.cV, q.policyV ? q.int.skV : q.cV, 0);
});

test('SHLL-B: the pedestrian load is not tapered', () => {
  const { i } = cell(bridge(null), 2), a = J(i), b = J(i); a.pl = { w: 0.3 }; b.pl = { w: 0.3 }; b.vTaper = true;
  const A = W.PSBHoldDown.compute(a), B = W.PSBHoldDown.compute(b), L = B.L, c = B.df.skV, x = L / 4, pl = 0.3 * (L - x) ** 2 / (2 * L);
  near(W.PSBPL.VllAt(A, x), 0.75 * A.VLL + pl, 1e-9); near(W.PSBPL.VllAt(B, x), 0.75 * A.VLL * tp(c, x, L) + pl, 1e-9);
  const k = A.shear.findIndex(s => !s.isBearing), s = A.shear[k]; near(B.shear[k].Vu, s.Vu - 1.75 * A.VLL * (1 - s.x / L) * (1 - tp(c, s.x, L)), 1e-6);
});

test('SHLL-B: spans made continuous: the shears of the unit × c_V(x)/c_V, the reactions and the pier shear unchanged', () => {
  const { i } = cell(bridge(null), 2), a = J(i); a.cont = Object.assign({}, a.cont, { on: true, spans: [a.L, a.L], span: 1 }); const b = J(a); b.vTaper = true;
  const A = W.PSBHoldDown.compute(a), B = W.PSBHoldDown.compute(b); assert.ok(A.fe && !A.error && !B.error); const c = B.vTaper.cV, L = B.L; assert.ok(c > 1);
  A.diagrams.forEach((p, k) => { near(B.diagrams[k].V_LLpos, p.V_LLpos * tp(c, p.x, L), 1e-9); near(B.diagrams[k].V_LLneg, p.V_LLneg * tp(c, p.x, L), 1e-9); assert.equal(B.diagrams[k].M_LLneg, p.M_LLneg); });
  assert.equal(B.VLL, A.VLL);
});

test('SHLL-B: RIDOT\'s two cases: each case with its own c_V; the case with the larger factored value governs', () => {
  const { i } = cell(bridge(null), 1), a = J(i); a.swEnv = { de2: -2, NL2: 2, ped: false }; const b = J(a); b.vTaper = true;
  const A = W.PSBHoldDown.compute(a), B = W.PSBHoldDown.compute(b), L = B.L, q = B.vTaper; assert.ok(B.swCases && q.cV2 > 1); assert.equal(B.swCases.df2, undefined);
  for (const x of [0, L / 8, L / 4, L / 2]) { const u = A.swCases.at('Vx', x), v = B.swCases.at('Vx', x); near(v.c1, u.c1 * tp(q.cV, x, L), 1e-9, 'case 1'); near(v.r * v.c1, u.r * u.c1 * tp(q.cV2, x, L), 1e-9, 'case 2'); near(v.v, Math.max(v.c1, v.r * v.c1), 1e-9); }
});

test('SHLL-B: an entered shear factor: not tapered, with a warning; the model takes only whole / taper', () => {
  const { i } = cell(bridge(null), 2), a = J(i); Object.assign(a.loads, { dfAuto: false, dfm: 0.7, dfv: 0.9 }); const b = J(a); b.vTaper = true;
  const A = W.PSBHoldDown.compute(a), B = W.PSBHoldDown.compute(b); assert.equal(B.vTaper, undefined); A.shear.forEach((s, k) => assert.equal(B.shear[k].Vu, s.Vu)); assert.ok(B.warns.some(t => /not tapered/.test(t)));
});
