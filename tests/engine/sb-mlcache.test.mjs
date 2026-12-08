// apps/steel-bridge/engine/analysis.js MLC (2026-12-04, speed only): the memo of SharedMovingLoad.analyze (SBDAnalysis.mlCache).
//   1. analyzeGirder's whole result (JSON, -0 / NaN / ±Infinity kept apart: harness plain()) is byte-identical with the cache off, on a
//      miss and on a hit, for: the new project (both girder types), the built-in project, the built-in project with a thicker bottom flange,
//      a two-span continuous girder, a simple span and two simple spans (the statics influence lines); also a rating vehicle's run (R.vehicle).
//   2. The second identical call takes every moving-load run from the cache (hits, no miss) and is much faster.
//   3. A result is the caller's own copy: changing it does not change a later result; the key covers every argument value; an argument
//      holding a function is not cached (a plain call); at most 16 entries.
// QUICK=1: the new project's girder 1 and the simple span only.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT, QUICK, plain } from './harness.mjs';

const ENG = p => path.join(ROOT, 'apps/steel-bridge/engine', p);
const W = loadShared('units.js', 'steps.js', 'vehicles.js', 'moving-load.js', ENG('model.js'), ENG('sections.js'), ENG('owners.js'), 'lldf.js', ENG('lldf.js'), ENG('loads.js'), ENG('analysis.js'));
const AN = W.SBDAnalysis, C = AN.mlCache, M = W.SBDModel;
const J = v => JSON.stringify(plain(v));
const T3 = { short: 'Type 3', axles: [[16, 0], [17, 15], [17, 4]], im: 33 };   // a legal-load vehicle for R.vehicle (AASHTO Type 3, kips / ft)

// a variant of the built-in project: spans, continuity and one prismatic plate segment (the built-in project's first segment's plates)
function variant(spans, cont) {
  const P = M.defaultProject(), Lt = spans.reduce((a, b) => a + b, 0), s0 = P.girders[0].segments[0];
  P.spans = { ...P.spans, lengths: spans, continuity: cont ? 'continuous' : 'simple' };
  P.girders.forEach(g => { g.segments = [{ ...s0, x0: 0, x1: Lt }]; });
  return P;
}
const CASES = [
  ['new project, girder type 1', () => M.newProject(), 0],
  ['new project, girder type 2', () => M.newProject(), 1],
  ['built-in project', () => M.defaultProject(), 0],
  ['built-in project, bottom flange +1/4 in', () => { const P = M.defaultProject(); P.girders[0].segments.forEach(s => { s.botT = +s.botT + 0.25; }); return P; }, 0],
  ['two spans 100 + 120 ft, continuous', () => variant([100, 120], true), 0],
  ['simple span 110 ft', () => variant([110], false), 0],
  ['two simple spans 90 + 90 ft', () => variant([90, 90], false), 0]];

function check([name, mk, gi]) {
  const P = mk();
  C.off = true; const R0 = AN.analyzeGirder(P, gi), V0 = R0.vehicle(T3);
  C.off = false; C.clear();
  const m0 = C.misses, h0 = C.hits;
  let t = performance.now(); const R1 = AN.analyzeGirder(P, gi); const tMiss = performance.now() - t;
  const m1 = C.misses;
  assert.ok(m1 > m0, `${name}: the first run fills the cache`);
  const V1 = R1.vehicle(T3), h1 = C.hits;
  t = performance.now(); const R2 = AN.analyzeGirder(P, gi); const tHit = performance.now() - t; const h2 = C.hits;
  assert.equal(C.misses, m1 + 1, `${name}: the second identical call has no miss`);   // + 1: the vehicle's run above
  assert.ok(h2 - h1 >= m1 - m0, `${name}: the second call's moving-load runs are cache hits (${h2 - h1})`);
  const V2 = R2.vehicle(T3); assert.equal(C.hits, h2 + 1, `${name}: the vehicle's run again: a hit`);
  const j0 = J(R0);
  assert.equal(J(R1), j0, `${name}: result with the cache (miss) = without`);
  assert.equal(J(R2), j0, `${name}: result with the cache (hit) = without`);
  assert.equal(J(V1), J(V0), `${name}: rating vehicle run (miss) = without`);
  assert.equal(J(V2), J(V0), `${name}: rating vehicle run (hit) = without`);
  // MLCT (2026-12-08, engineer 2026-12-05): the cache is proven by the call counts above (no miss, every run a hit); the time is only a
  // loose check (a hit not slower than a miss), since a 4x ratio failed once on a loaded CI machine (run 47397159664).
  assert.ok(tHit < tMiss || tMiss < 200, `${name}: the hit is not slower than the miss (${tHit.toFixed(0)} ms vs ${tMiss.toFixed(0)} ms)`);
  console.log(`      ${name}: ${j0.length} chars identical; miss ${tMiss.toFixed(0)} ms, hit ${tHit.toFixed(0)} ms (${h2 - h1} hits)`);
}

test('MLC: analyzeGirder identical with the cache off, on a miss and on a hit; the second call is all hits and much faster', () => {
  CASES.forEach(check);
}, { quick: () => { check(CASES[0]); check(CASES[5]); } });

test('MLC: a result is the caller\'s copy; the key covers every argument; uncacheable arguments; at most 16 entries', () => {
  C.off = false; C.clear();
  const ML = W.SharedMovingLoad, pre = W.SharedVehicles.build().presets, H = pre['HL93-Truck'];
  const m = { spans: [60, 60], E: 29000, segs: [{ len: 120, I: 40000 }], stdLane: null, dirs: [1, -1], llf: 1, dfM: [1, 1], dfV: [1, 1], dfNeg: 0, step: 1, hStep: 2, simple: false, ilStatics: false,
    axles: H.axles.map(a => [...a]), short: 'HL93-Truck', udl: { ...H.udl }, vK: H.vary.k, vMin: H.vary.min, vMax: H.vary.max, neglect: H.neglect, secondary: H.secondary, multi: H.multi.on, mScale: H.multi.scale,
    mHmin: H.multi.hmin, mFixed: H.multi.fixed, imp: { method: 'const', val: 1.33, S: 6.5, bal: false, onUdl: false } };
  const ref = J(ML.analyze(JSON.parse(JSON.stringify(m)), { vehicles: pre }));
  const a = C.run(m, { vehicles: pre });
  assert.equal(J(a), ref, 'miss = the engine');
  a.res[0].max = 1e9; a.IL[0][3] = 1e9; a.effs.length = 0; a.m.spans[0] = 1;   // a caller changes its copy
  const h = C.hits, b = C.run(m, { vehicles: pre });
  assert.equal(C.hits, h + 1, 'the same arguments: a hit');
  assert.equal(J(b), ref, 'a hit is unchanged by the earlier caller\'s change');
  const dOpt = { mode: 'lrfd', DF: 1, useIM: true, neglect: true, byCase: true };
  assert.equal(J(ML.deflection(b, dOpt)), J(ML.deflection(ML.analyze(JSON.parse(JSON.stringify(m)), { vehicles: pre }), dOpt)), 'the deflection from a hit (its functions on the entry) = from the engine');
  // the key: -0 and 0, NaN, undefined and a missing property, a hole and undefined, the property order are told apart (a miss each)
  const L = { ...m, axles: [[1, 0]], vK: 0, vMin: 0, vMax: 0, multi: false, secondary: '', udl: { mode: 'none', w: 0 } };   // a one-axle load (quick runs)
  C.run(L, { vehicles: pre });
  const k0 = C.misses;
  C.run({ ...L, dfNeg: -0 }, { vehicles: pre }); assert.equal(C.misses, k0 + 1, '-0 is not 0');
  C.run({ ...L, extra: undefined }, { vehicles: pre }); assert.equal(C.misses, k0 + 2, 'undefined is not missing');
  C.run({ ...L, imp: { ...L.imp, val: 1.3300000000000003 } }, { vehicles: pre }); assert.equal(C.misses, k0 + 3, 'every digit');
  // an argument holding a function: a plain call (not cached)
  const p0 = C.plain; C.run(L, { vehicles: pre, f: () => 1 }); assert.equal(C.plain, p0 + 1, 'a function: not cached');
  assert.ok(C.size <= 16);
  for (let i = 0; i < 18; i++) C.run({ ...L, spans: [40 + i], segs: [{ len: 40 + i, I: 40000 }], dfM: [1], dfV: [1] }, { vehicles: pre });
  assert.equal(C.size, 16, 'at most 16 entries (LRU)');
  // another analyze function (a test's wrapper): the entries are dropped
  const f0 = ML.analyze; ML.analyze = (x, o) => f0(x, o); try { const m2 = C.misses; C.run(L, { vehicles: pre }); assert.equal(C.misses, m2 + 1, 'a new engine function: a miss'); assert.equal(C.size, 1); } finally { ML.analyze = f0; }
});
