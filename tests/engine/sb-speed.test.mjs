// apps/steel-bridge SPD (2026-12-04, speed only): the refresh after an input change made faster without any result change.
//   1. engine/analysis.js: the memo of SharedMovingLoad.staticAnalysis / camber (MLS) and of deflection (MLD) (SBDAnalysis.saCache):
//      analyzeGirder's whole result (JSON, -0 / NaN / ±Infinity kept apart: harness plain()) is byte-identical with every memo off (saCache
//      and MLC's mlCache), on a miss and on a hit, for the cases of sb-mlcache.test.mjs; the second identical call has no static or deflection
//      miss; a caller's change to a result does not reach a later hit; an argument that cannot be keyed is a plain call.
//   2. report/summary.js cells() (its report model with opt.cells, report/builders.js): every Summary cell, warning and governing row is
//      the same as with the full report model (opt.cells dropped), for each girder type on each of its lines of the new project and for
//      the built-in project, after each module in the Summary's run order (the cells the Summary shows while it runs) and with every
//      module; cells() made twice from the same parts is the same (ui/summary.js recell makes only the unit just run again).
//   3. The full report model (no opt.cells) is unchanged by the option's existence: model(B) twice is the same, and contains the
//      factored diagrams, the Basis of design, the bill of materials and the References.
// QUICK=1: test 1 on the new project's girder 1 and the simple span; test 2 on one line of each type of the new project.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT, QUICK, plain } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const FILES = ['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/proportions.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js', 'ui/splices.js', 'ui/constructibility.js', 'engine/welds.js', 'ui/welds.js',
  'ui/factored.js', 'report/data.js', 'report/builders.js', 'report/summary.js'].map(E));
const W = loadShared(...FILES);
const AN = W.SBDAnalysis, SC = AN.saCache, MC = AN.mlCache, M = W.SBDModel, S = W.SBDSummary, RB = W.SBDReportBuild;
const J = v => JSON.stringify(plain(v));
const off = v => { SC.off = v; MC.off = v; };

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
  off(true); const j0 = J(AN.analyzeGirder(P, gi));
  off(false); SC.clear(); MC.clear();
  const m0 = SC.misses, d0 = SC.dMisses;
  let t = performance.now(); const R1 = AN.analyzeGirder(P, gi); const tMiss = performance.now() - t;
  const m1 = SC.misses, d1 = SC.dMisses, h1 = SC.hits, dh1 = SC.dHits;
  assert.ok(m1 > m0, `${name}: the first run fills the static memo`);
  t = performance.now(); const R2 = AN.analyzeGirder(P, gi); const tHit = performance.now() - t;
  assert.equal(SC.misses, m1, `${name}: the second identical call has no static miss`);
  assert.equal(SC.dMisses, d1, `${name}: … and no deflection miss`);
  assert.ok(SC.hits - h1 >= m1 - m0, `${name}: its statics are hits (${SC.hits - h1})`);
  assert.equal(SC.dHits - dh1, d1 - d0, `${name}: its deflection runs are hits`);
  assert.equal(J(R1), j0, `${name}: result with the memos (miss) = without`);
  assert.equal(J(R2), j0, `${name}: result with the memos (hit) = without`);
  console.log(`      ${name}: ${j0.length} chars identical; miss ${tMiss.toFixed(0)} ms, hit ${tHit.toFixed(0)} ms (${SC.hits - h1} static, ${SC.dHits - dh1} deflection hits)`);
}

test('SPD: analyzeGirder identical with the static / camber / deflection memos off, on a miss and on a hit', () => {
  CASES.forEach(check);
}, { quick: () => { check(CASES[0]); check(CASES[5]); } });

test('SPD: a static result is the caller\'s copy; the key covers every argument; uncacheable arguments are plain calls', () => {
  off(false); SC.clear();
  const ML = W.SharedMovingLoad, spec = { spans: [60, 70], E: 29000, sb: [[0, 130, 30000]], simple: false, loads: { w: 1.2, P: [[30, 5]] }, stations: [0, 15, 30, 60, 95, 130] };
  const ref = J(ML.staticAnalysis(JSON.parse(JSON.stringify(spec))));
  const a = SC.run('staticAnalysis', [spec]);
  assert.equal(J(a), ref, 'miss = the engine');
  a.M[1] = 1e9; a.R.length = 0; a.x.push(5);   // a caller changes its copy
  const h = SC.hits, b = SC.run('staticAnalysis', [spec]);
  assert.equal(SC.hits, h + 1, 'the same arguments: a hit'); assert.equal(J(b), ref, 'a hit is unchanged by the earlier caller\'s change');
  const k0 = SC.misses;
  SC.run('staticAnalysis', [{ ...spec, loads: { w: 1.2, P: [[30, 5.000000001]] } }]); assert.equal(SC.misses, k0 + 1, 'every digit is in the key');
  SC.run('staticAnalysis', [{ ...spec, stations: [...spec.stations, -0] }]); assert.equal(SC.misses, k0 + 2, 'an added station: a miss');
  const p0 = SC.plain; SC.run('staticAnalysis', [{ ...spec, f: () => 1 }]); assert.equal(SC.plain, p0 + 1, 'a function in an argument: a plain call');
  const st = [{ spans: [60, 70], E: 29000, sb: [[0, 130, 30000]], loads: { w: 1 } }, { spans: [60, 70], E: 29000, sb: [[0, 130, 50000]], loads: { w: 0.5 } }];
  assert.equal(J(SC.run('camber', [st, { stations: [0, 30, 60, 95, 130] }])), J(ML.camber(JSON.parse(JSON.stringify(st)), { stations: [0, 30, 60, 95, 130] })), 'camber = the engine');
  // another engine function (Auto design's wrapper, a test's): the entries are dropped
  const f0 = ML.staticAnalysis; ML.staticAnalysis = s => f0(s);
  try { SC.run('staticAnalysis', [spec]); assert.equal(SC.size, 1, 'a new function: the entries dropped'); } finally { ML.staticAnalysis = f0; }
});

// the full report model (opt.cells dropped) in place of cells()'s own: the Summary as before SPD
function fullCells(P, gi, parts) {
  const m0 = RB.model; RB.model = (B, o) => { const q = { ...(o || {}) }; delete q.cells; return m0(B, q); };
  try { return S.cells(P, gi, parts); } finally { RB.model = m0; }
}
function units(P, quick) { const U = S.units(P); return quick ? P.girders.map((g, gi) => U.find(u => u.gi === gi)).filter(Boolean) : U; }
function checkCells(name, P, quick) {
  off(false);
  units(P, quick).forEach(U => {
    const parts = {}; let n = 0;
    S.MODS.forEach(m => {
      parts[m.k] = S.run(U.P, U.gi, m.k);
      const a = J(S.cells(U.P, U.gi, parts)), b = J(fullCells(U.P, U.gi, parts));
      assert.equal(a, b, `${name}, type ${U.gi} on line ${U.j}, after ${m.k}: cells (opt.cells) = cells (full model)`);
      assert.equal(J(S.cells(U.P, U.gi, parts)), a, `${name}, type ${U.gi} on line ${U.j}, after ${m.k}: cells() again: the same`);
      n++;
    });
    const G = S.cells(U.P, U.gi, parts);
    assert.ok(Object.values(G.cells).every(q => q.st !== 'notrun'), 'every module run');
    console.log(`      ${name}, type ${U.gi} on line ${U.j == null ? '-' : 'G' + (U.j + 1)}: ${n} stages identical (${Object.keys(G.cells).length} cells, ${G.warn.length} warnings, ${G.gov.length} governing rows)`);
  });
}
test('SPD: the Summary\'s cells from the cells model = from the full report model, after each module; cells() twice the same', () => {
  checkCells('new project', M.newProject(), QUICK);
  if (!QUICK) { checkCells('built-in project', M.defaultProject(), false);
    const P = M.newProject(); P.welds = { ...(P.welds || M.defaultWelds()), w: 0.25 }; checkCells('new project, flange-to-web weld 1/4 in', P, true); }
});

test('SPD: the full report model is as before: the same twice; factored diagrams, Basis of design, bill of materials and References in it', () => {
  off(false);
  const P = M.newProject(), B = W.SBDReportData.compute(P, 0, { src: 'tabs' }), a = J(RB.model(B, { detail: 'gov' })), Mo = RB.model(B, { detail: 'gov' });
  assert.equal(J(Mo), a);
  assert.ok(Mo.sections.some(s => s.id === 'basis') && Mo.sections.some(s => s.id === 'bom'), 'Basis of design and bill of materials');
  assert.ok(Mo.sections.find(s => s.id === 'an').subs.some(q => q.id === 'fdg'), 'factored diagrams in the Analysis section');
  assert.ok(Mo.refs.length > 0, 'References');
  assert.equal(Mo.title, 'Steel Bridge Design'); assert.match(Mo.subtitle, /^Calculation report: /); assert.match(Mo.code, /^AASHTO LRFD 10th Ed\./);
  assert.ok(Array.isArray(Mo.info) && Mo.head && Mo.head.foot, 'front matter');
  const C = RB.model(B, { detail: 'gov', cells: true });
  assert.equal(J(C.gov), J(Mo.gov), 'the governing rows of the cells model = of the full model');
});
