// apps/ps-bridge SHLL taper (2026-12-22; fixlog/ps-bridge.md): the option "Shear skew correction along the girder: Tapered" (xs.lldf.skewVx 'taper',
// engine/lldf-opt.js (c), engine/pl.js channels): full at each support, 1.0 at mid-span (AASHTO LRFD 10th Ed. Art. 4.6.2.2.3c). Made-up bridges, PCI BT-72.
//   1. The hand check: one 120 ft span, 9 ft spacing, skew 30°, interior girder: V_LL at the quarter point and at every station.
//   2. Off (absent or 'whole'): the same inputs and the same results.
//   3. With the two other options: the correction contained in the factor used (1.0, or the interior girder's).
//   4. Continuous spans: the shears tapered; moments, support shears and the bearing reactions unchanged.
//   5. A pedestrian load is not tapered; RIDOT's two live-load cases each with their own correction.
//   6. Entered factors, an entered live load, imported demands, no skew: nothing tapered, and the tool says so.
//   7. The worked steps give the values used; the model accepts and rejects the field.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge'), page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const W = loadShared(...[...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => path.join(APP, m[1])));   // the page's own scripts, in its order
const J = v => JSON.parse(JSON.stringify(v)), near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`);
function project(L, opt, f) {
  const P = W.PSBModel.newProject(); P.spans.lengths = L.slice(); if (L.length > 1) P.spans.continuity = 'composite'; P.xs.skews = L.concat(0).map(() => 30);
  if (opt) P.xs.lldf = opt; if (f) f(P); P.types = W.PSBBridge.newTypes(P); W.PSBBridge.syncSpans(P); W.PSBBridge.fill(P); return P;
}
function cell(P, g, s = 1) { const k = P.types.findIndex((t, i) => t.span === s && W.PSBBridge.typeLines(P, i).includes(g)), inp = W.PSBDesign.cellInputs(P, k, g); return { inp, R: W.PSBHoldDown.compute(J(inp)) }; }
const ratio = (c, x, L) => (1 + (c - 1) * (1 - Math.min(x, L - x) / (L / 2))) / c;   // by hand
const TP = { skewV: 'all', extMin: false, skewVx: 'taper' };
/* every live-load shear of result A is that of B x the ratio at its station */
function shears(A, B, c, L, m) {
  A.diagrams.forEach((r, i) => { const q = B.diagrams[i], k = ratio(c, r.x, L); near(r.V_LLpos, q.V_LLpos * k, 1e-9, `${m} V_LL+ at ${r.x}`); near(r.V_LLneg, q.V_LLneg * k, 1e-9, `${m} V_LL- at ${r.x}`); near(r.M_LLpos, q.M_LLpos, 1e-9, `${m} M_LL+`); near(r.M_LLneg, q.M_LLneg, 1e-9, `${m} M_LL-`); });
}

test('SHLL taper hand check: 120 ft simple span, interior girder, skew 30: V_LL at x = L/4 and the shear check', () => {
  const B = cell(project([120]), 3), A = cell(project([120], TP), 3), R = A.R;
  assert.equal(A.inp.S, 9); near(R.df.Kg, 2229523, 1, 'K_g'); assert.deepEqual(J(A.inp.lldf), { skewVx: 'taper' });
  const cV = 1 + 0.20 * (12 * 120 * 512 / 2229523) ** 0.3 * Math.tan(Math.PI / 6), gV = 0.2 + 9 / 12 - (9 / 35) ** 2; near(cV, 1.0829, 5e-5, 'c_V by hand'); near(gV, 0.8839, 5e-5, 'g_V by hand');
  assert.equal(R.dfv, B.R.dfv); near(R.dfv, 0.9571, 5e-5, 'DF_V at the support: unchanged'); assert.equal(R.VLL, B.R.VLL); assert.equal(R.MLL, B.R.MLL);
  const c4 = 1 + (cV - 1) * 0.5; near(c4, 1.0414, 5e-5, 'c_V(L/4)'); near(gV * c4, 0.9205, 5e-5, 'DF_V(L/4)');
  const q = R.diagrams.reduce((b, r) => (Math.abs(r.x - 30) < Math.abs(b.x - 30) ? r : b)); near(q.x, 30, 1e-9, 'a station at L/4');
  near(q.V_LLpos, 121.28 * 0.75 * c4 / cV, 0.01, 'V_LL(L/4)'); near(q.V_LLpos, 87.48, 0.01, 'V_LL(L/4)');
  shears(R, B.R, R.df.skV, 120, 'simple');
  // the shear check: V_u of every station = the value before less 1.75 x the reduction of V_LL (m = 1, eta = 1)
  R.shear.forEach((s, i) => { const s0 = B.R.shear[i]; if (Math.abs(s.x - s0.x) > 1e-9) return; const xm = Math.min(s.x, 120 - s.x); near(s.Vu, s0.Vu - 1.75 * B.R.VLL * (120 - xm) / 120 * (1 - ratio(cV, s.x, 120)), 1e-6, `V_u at ${s.x}`); assert.ok(s.dc <= s0.dc + 1e-9, 'never more'); });
  near(R.shrRating.VLL, W.PSBPL.VllAt(R, R.shrRating.x), 1e-9, 'the shear rating');
  const b0 = B.R.diagrams[R.diagrams.indexOf(q)];
  console.log(`  SHLL taper: c_V ${cV.toFixed(4)}, c_V(L/4) ${c4.toFixed(4)}; DF_V ${R.dfv.toFixed(4)} → ${(gV * c4).toFixed(4)}; V_LL(L/4) ${b0.V_LLpos.toFixed(2)} → ${q.V_LLpos.toFixed(2)} kip; V_LL(0) ${R.VLL.toFixed(2)} kip both`);
});

test('SHLL taper off (absent or whole): the same inputs and results', () => {
  for (const [L, s, g] of [[[120], 1, 3], [[120], 1, 1], [[80, 110, 80], 2, 3]]) { const B = cell(project(L), g, s);
    for (const o of [{ skewVx: 'whole' }, { skewV: 'all', extMin: false, skewVx: 'whole' }]) { const A = cell(project(L, o), g, s); assert.equal(JSON.stringify(A.inp), JSON.stringify(B.inp), 'inputs'); assert.equal(JSON.stringify(A.R), JSON.stringify(B.R), 'results'); assert.ok(!('skVx' in A.R)); } }
});

test('SHLL taper with the two other options: the correction in the factor used', () => {
  const E = cell(project([120], { skewV: 'ext', extMin: false }), 3), Et = cell(project([120], { skewV: 'ext', extMin: false, skewVx: 'taper' }), 3);
  assert.equal(Et.R.skVx.cV, 1); shears(Et.R, E.R, 1, 120, 'exterior only, an interior girder'); assert.deepEqual(J(Et.R.checks), J(E.R.checks)); assert.match(W.PSBLldfOpt.taperTxt(Et.R), /nothing is tapered/);
  for (const sk of ['all', 'ext']) { const M = cell(project([120], { skewV: sk, extMin: true }), 1), Mt = cell(project([120], { skewV: sk, extMin: true, skewVx: 'taper' }), 1), q = Mt.R.df.opt;
    assert.ok(q.policyV, 'raised to the interior factor'); assert.equal(Mt.R.skVx.cV, q.int.skV); if (sk === 'ext') assert.equal(q.int.skV, 1); else near(q.int.skV, 1.0829, 5e-5, 'c_V,int'); shears(Mt.R, M.R, q.int.skV, 120, 'extMin ' + sk); }
});

test('SHLL taper on a continuous unit: shears tapered on the span; moments, support shears and reactions unchanged', () => {
  for (const [g, s] of [[3, 2], [1, 1], [3, 3]]) { const B = cell(project([80, 110, 80]), g, s), A = cell(project([80, 110, 80], TP), g, s), L = B.inp.L, c = B.R.df.skV;
    assert.ok(c > 1.05); shears(A.R, B.R, c, L, `G${g} span ${s}`); const e = A.R.diagrams.length - 1;
    near(A.R.diagrams[0].V_LLpos, B.R.diagrams[0].V_LLpos, 1e-9, 'left support'); near(A.R.diagrams[e].V_LLneg, B.R.diagrams[e].V_LLneg, 1e-9, 'right support');
    assert.deepEqual(J(W.PSBBearing.llEnds(A.inp, A.R)), J(W.PSBBearing.llEnds(B.inp, B.R)), 'the bearing reactions'); assert.deepEqual(J(A.R.pierDF), J(B.R.pierDF)); assert.equal(A.R.cont.MLLn, B.R.cont.MLLn); }
});

test('SHLL taper: the pedestrian load is not tapered; RIDOT\'s two cases each with their own correction', () => {
  const sw = P => { P.xs.dl.swL = { w: 6, t: 9 }; P.xs.dl.ped = 75; }, B = cell(project([120], null, sw), 2), A = cell(project([120], TP, sw), 2);
  assert.ok(B.R.pl && B.R.pl.w > 0, 'a pedestrian load on the line'); const c = B.R.df.skV, w = B.R.pl.w;
  A.R.diagrams.forEach((r, i) => { const q = B.R.diagrams[i], PL = w * (120 - r.x) ** 2 / 240; near(r.V_LLpos, (q.V_LLpos - PL) * ratio(c, r.x, 120) + PL, 1e-9, `V_LL+PL at ${r.x}`); });
  for (const x of [3, 12, 30, 48]) near(W.PSBPL.VllAt(A.R, x), (B.R.VLL * (120 - x) / 120) * ratio(c, x, 120) + w * (120 - x) ** 2 / 240, 1e-9, 'VllAt');
  // the envelope of two cases, called directly: case 1 DF_V,1 (c_V,1 = 1.20), case 2 DF_V,2 (c_V,2 = 1.05), 0.01 klf of pedestrian load
  const cs = W.PSBRidotSW.cases, LO = W.PSBLldfOpt; try {
    W.PSBRidotSW.cases = () => ({ rM: 1, rV: 1.1, cV2: 1.05 });
    const base = { MLLx: x => x, VLLx: x => 100 * (100 - Math.min(x, 100 - x)) / 100, MLLpos: x => x, MLLneg: () => 0, VLLpos: x => 100 - x, VLLneg: x => -x };
    const o = W.PSBPL.channels({ inp: { swEnv: {}, pl: { w: 0.01 }, lldf: { skewVx: 'taper' }, loads: { dfAuto: true, llAuto: true } }, L: 100, useExt: false, useFE: false, mLL: 1.2, df: { skV: 1.2 } }, base);
    for (const x of [0, 10, 25, 40, 50]) { const v1 = base.VLLx(x) * ratio(1.2, x, 100), PL = 0.01 * (100 - x) ** 2 / 200, v2 = 1.1 * base.VLLx(x) * ratio(1.05, x, 100); near(o.VLLx(x), 1.2 * v2 + PL > 1.2 * v1 ? v2 + PL : v1, 1e-9, `two cases at ${x}`); }
  } finally { W.PSBRidotSW.cases = cs; }
  assert.equal(LO.cVof({ skV: 1.08 }), 1.08); assert.equal(LO.cVof({ skV: 1.08, opt: { skewOff: true } }), 1); assert.equal(LO.cVof({ skV: 1.08, opt: { policyV: true, int: { skV: 1.05 } } }), 1.05);
  assert.equal(LO.cVof({ skV: 1.08, opt: { policyV: true, int: { skV: 1.05 } }, ped: { pol: {} } }), 1.08, 'case 2 with the pedestrian lane: its own policy'); 
});

test('SHLL taper: entered factors, an entered live load, imported demands, no skew: nothing tapered, and said', () => {
  const both = (f, L = [120], g = 3) => [cell(project(L, null, f), g), cell(project(L, TP, f), g)];
  const same = (B, A, m) => { assert.deepEqual(J(A.R.checks), J(B.R.checks), m); assert.deepEqual(J(A.R.diagrams), J(B.R.diagrams), m); };
  let [B, A] = both(P => Object.assign(P.base.loads, { dfAuto: false, dfm: 0.7, dfv: 0.9 })); same(B, A, 'entered factors'); assert.equal(A.R.skVx.na, 'df'); assert.equal(A.R.warns.filter(w => /not tapered/.test(w)).length, 1);
  [B, A] = both(P => Object.assign(P.base.loads, { llAuto: false, MLL: 2000, VLL: 100 })); same(B, A, 'entered live load'); assert.equal(A.R.skVx.na, 'll'); assert.match(W.PSBLldfOpt.taperTxt(A.R), /live-load shear is entered/);
  [B, A] = both(P => { P.xs.skews = [0, 0]; }); same(B, A, 'no skew'); assert.equal(A.R.skVx.cV, 1); assert.equal(A.R.warns.length, B.R.warns.length);
  const P = project([120], TP); P.types.forEach(t => { W.PSBDemands.setSrc(P, t.id, 'table'); W.PSBDemands.setTable(P, t.id, [{ x: 0, V_LLneg: -90 }, { x: 60, M_LLpos: 2400, M_DC2: 300, M_DW: 200 }, { x: 120, V_LLpos: 90 }]); });
  const Q = J(P); delete Q.xs.lldf; const a = cell(P, 3), b = cell(Q, 3); assert.ok(a.R.useExt); same(b, a, 'imported'); assert.equal(a.R.skVx.na, 'ext');
});

test('SHLL taper: the worked steps give the values used; notes; the model field', () => {
  for (const [L, g, s, o, f] of [[[120], 3, 1, TP], [[80, 110, 80], 3, 2, TP], [[120], 1, 1, { skewV: 'all', extMin: true, skewVx: 'taper' }], [[120], 2, 1, TP, P => { P.xs.dl.swL = { w: 6, t: 9 }; P.xs.dl.ped = 75; }]]) {
    const { inp, R } = cell(project(L, o, f), g, s), ld = W.PSBWorked.loads(inp, R), sh = W.PSBWorkedStrength.shear(inp, R), rt = W.PSBWorkedHDR.rating(inp, R), by = (K, id) => K.steps.find(z => z.id === id);
    const c = R.skVx.cV, a = by(ld, 'ld.lo.cVx'), v = by(ld, 'ld.lo.dfvx'), k = by(sh, 'sh.kVx'); assert.ok(a && v && k, 'steps ' + [!!a, !!v, !!k]);
    near(a.value, 1 + (c - 1) / 2, 1e-12, 'c_V(L/4)'); near(v.value, R.dfv * ratio(c, L[s - 1] / 4, L[s - 1]), 1e-12, 'DF_V(L/4)'); near(k.value, ratio(c, R.wShear.x, L[s - 1]), 1e-12, 'k_V');
    for (const K of [ld, sh, rt]) for (const q of K.pairs) if (Number.isFinite(q.engine)) near(q.shown, q.engine, 1e-6 * Math.max(1, Math.abs(q.engine)), q.id);
    assert.match(by(rt, 'rt.VLL').note, /tapered/); assert.match(W.PSBLldfOpt.label(R), /tapered to mid-span/);
  }
  const ok = v => { const P = project([120]); P.xs.lldf = { skewVx: v }; try { return !(W.PSBModel.importJSON(W.PSBModel.exportJSON(P)).errors || []).length; } catch (e) { return false; } };
  assert.ok(ok('whole') && ok('taper')); const P = project([120]); P.xs.lldf = { skewVx: 'half' }; assert.ok((v => (Array.isArray(v) ? v : v.errors))(W.PSBModel.validate(P)).some(e => e.path === 'xs.lldf.skewVx'));
  assert.match(W.PSBLldfOpt.noteHTML(project([120], TP)), /On now:<\/b> Shear skew correction along the girder: tapered/);
});
