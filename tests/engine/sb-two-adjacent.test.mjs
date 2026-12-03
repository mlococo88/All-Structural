// Steel Bridge: "two adjacent beams" dead-load distribution, a load outside the exterior girder (GD14, engineer's decision 2026-12-03;
// CLAUDE.md §4). The lever rule about the first interior girder gives the exterior girder P(1 + a/S) and the first interior girder a
// negative share (relief) −P·a/S. Engineer: ignore the relief: the negative share is taken as 0 (conservative). Before: −P·a/S.
//
// Check case (made up here): MassDOT, 5 girders at 8 ft, 3 ft overhangs (deck 38 ft), an added DC2 line load 0.50 klf at x = 1.0 ft from
// the left deck edge, distribution "two adjacent beams": a = 3.0 − 1.0 = 2.0 ft outside G1, S = 8 ft.
//   G1: 0.50(1 + 2/8) = 0.625 klf (before and after); G2: before −0.50(2)/8 = −0.125 klf, after 0. Σ shares 0.50 → 0.625 klf.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const W = loadShared('units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', ...['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js', 'engine/lldf.js',
  'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js'].map(E));
const M = W.SBDModel, LD = W.SBDLoads, AN = W.SBDAnalysis, J = o => JSON.parse(JSON.stringify(o));
const close = (a, b, what, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${what}: ${a} vs ${b}`);

function proj(x) {
  const P = M.newProject();
  P.spans = { lengths: [60], continuity: 'simple' };
  P.xs.nb = 5; P.xs.S = 8; P.xs.bays = [8, 8, 8, 8]; P.xs.ohL = 3; P.xs.ohR = 3; P.xs.skews = [0, 0]; P.xs.dlMethod = 'massdot';
  P.xs.extra = [{ name: 'Utility bracket', cat: 'DC2', x, plf: 0.5, dist: 'two' }];
  P.ownerRules = { owner: 'MassDOT', eta: { D: 'no', R: 'auto', I: 'no', eD: 1, eR: 1, eI: 1 } }; P.project.owner = 'MassDOT';
  return P;
}
const loads = P => { const { b, p } = LD.fromModel(P, { girder: 0 }); const R = LD.compute(b, p); assert.deepEqual([...R.errors], []); return R; };
const row = R => R.dead.per.find(L => L.id === 'u0');

test('GD14: a load outside the exterior girder: G1 P(1 + a/S), the first interior girder 0 (relief ignored)', () => {
  const R = loads(proj(1.0)), L = row(R); assert.equal(L.dist, 'two'); close(R.dead.ub[0], 3, 'G1 at 3 ft');
  close(L.r[0], 0.5 * (1 + 2 / 8), 'G1 share'); close(L.r[0], 0.625, 'G1 share');
  assert.equal(L.r[1], 0, 'G2 share: the relief −0.125 klf ignored (before: −0.125)'); assert.ok(L.r.every(v => v >= 0));
  close(L.r.reduce((a, b) => a + b, 0), 0.625, 'Σ shares (before 0.500)');
  // the worked steps show both shares; G2's says the relief is ignored
  const s1 = R.dead.steps.find(q => q.id === 'dl.G1.u0'), s2 = R.dead.steps.find(q => q.id === 'dl.G2.u0');
  assert.ok(s1 && s2); close(s1.value, 0.625, 'step G1'); assert.equal(s2.value, 0); assert.match(s2.note, /relief\) −Pa\/S = -0\.1250 klf, which is ignored \(taken as 0; engineer's decision 2026-12-03/);
  // DC2 of G2 no longer has the −0.125 klf
  const R0 = loads((() => { const P = proj(1.0); P.xs.extra = []; return P; })());
  close(R.dead.dc2[1], R0.dead.dc2[1], 'G2 DC2: the load adds nothing'); close(R.dead.dc2[0] - R0.dead.dc2[0], 0.625, 'G1 DC2 + 0.625');
});

test('GD14: the right side likewise; a load between girders or over a girder: unchanged (lever rule, shares ≥ 0)', () => {
  const R = loads(proj(37.0)), L = row(R); close(L.r[4], 0.625, 'G5'); assert.equal(L.r[3], 0, 'G4');
  const Ri = row(loads(proj(7.0))); close(Ri.r[0], 0.5 * 0.5, 'between G1 and G2: G1'); close(Ri.r[1], 0.25, 'G2');
  const Ro = row(loads(proj(3.0))); close(Ro.r[0], 0.5, 'over G1'); assert.equal(Ro.r[1], 0);
});

test('GD14: the analysis takes the new shares (G1 exterior line: M_DC2 includes 0.625 klf)', () => {
  const P = proj(1.0); const segs = [{ x0: 0, x1: 60, D: 30, tw: 0.5, topB: 14, topT: 0.875, botB: 16, botT: 1.25 }];
  P.girders = [{ id: 'G1', label: 'Exterior', position: 'exterior', beff: 60, segments: J(segs), line: 0, lines: [0, 4] }];
  const R = AN.analyzeGirder(P, 0); assert.deepEqual([...R.errors], []); const RL = loads(P);
  close(R.loads.DC2, RL.dead.dc2[0], 'w_DC2 of G1 from the loads module', 1e-12);
});
