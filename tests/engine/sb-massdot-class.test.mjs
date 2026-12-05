// Steel Bridge: MassDOT superimposed dead load and pedestrian load by beam class (SBMD, engineer's decision 2026-12-03; CLAUDE.md §4).
// MassDOT LRFD Bridge Manual Part I 3.5.3.4 (superimposed DC) / 3.5.3.5 (pedestrian LL): the pile-cap share for the exterior beams, the
// 1st interior roadway beam and the sidewalk / median beams; P/N_b for the other interior beams, and for the exterior safety-curb beam under
// the pedestrian load. The rule 'md353' of lldf.html (fixlog/lldf.md LLMD I4). Before: the pile-cap share for every beam.
//
// Check case (lldf fixlog I4): 7 girders at 9 ft, overhangs 3.5 ft (deck 61 ft), a 0.5 klf railing 0.75 ft from each deck edge.
//   x̄ = 30.5 ft, Σc² = 2 (27² + 18² + 9²) = 2268 ft², railing L e = 0.75 − 30.5 = −29.75 ft (R mirror).
//   G1 (exterior safety-curb beam): 0.5/7 + 0.5(29.75)(27)/2268 + 0.5/7 = 0.0714 + 0.1771 + 0.0714 = 0.3199 klf (before and after)
//   G2 (1st interior roadway beam): 0.0714 + 0.5(29.75)(18)/2268 + 0.0714 = 0.2609 klf (before and after)
//   G3 (interior beam): before 0.0714 + 0.5(29.75)(9)/2268 + 0.0714 = 0.2019 klf; after 2 × 0.5/7 = 0.1429 klf
//   G4 (interior beam): 2 × 0.5/7 = 0.1429 klf (before and after: c = 0)
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const W = loadShared('units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', ...['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js', 'engine/lldf.js',
  'engine/loads.js'].map(E));
const M = W.SBDModel, LD = W.SBDLoads;
const close = (a, b, what, tol = 5e-5) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b}`);

// dead() directly: 7 girders at 9 ft, 3.5 ft overhangs, 0.5 klf railings 0.75 ft from each edge (no deck weight, only the line loads)
const N = 7, geo = { pos: [0, 9, 18, 27, 36, 45, 54], Wdeck: 61 };
const rails = [{ id: 'railL', desc: 'Left railing', cat: 'DC2', side: 'L', x: 0.75, plf: 0.5 }, { id: 'railR', desc: 'Right railing', cat: 'DC2', side: 'R', x: 0.75, plf: 0.5 }];
const dead = (method, extra = {}) => LD.dead({ Nb: N, OL: 3.5, ts: 0, fL: 0, fR: 0 }, geo, { method, uwc: 0.15, edges: rails, ...extra });

test('SBMD: check case (lldf I4): MassDOT, G3 DC2 0.2019 → 0.1429 klf; G1 0.3199, G2 0.2609 unchanged', () => {
  const D = dead('massdot');
  assert.deepEqual([...D.cls], ['ext-curb', 'first-int', 'interior', 'interior', 'interior', 'first-int', 'ext-curb']);
  D.per.forEach(L => assert.equal(L.dist, 'md353'));
  close(D.xbar, 30.5, 'x̄'); close(D.S2, 2268, 'Σc²', 1e-9);
  close(D.dc2[0], 0.3199, 'G1'); close(D.dc2[1], 0.2609, 'G2'); close(D.dc2[2], 0.1429, 'G3'); close(D.dc2[2], 2 * 0.5 / 7, 'G3 = 2 × 0.5/7', 1e-12);
  close(D.dc2[3], 0.1429, 'G4'); close(D.dc2[4], 0.1429, 'G5'); close(D.dc2[5], 0.2609, 'G6'); close(D.dc2[6], 0.3199, 'G7');
  // before: the plain pile cap (a row set to "MassDOT pile-cap" by hand keeps it)
  const B = dead('massdot', { ovr: { railL: { dist: 'pilecap' }, railR: { dist: 'pilecap' } } });
  B.per.forEach(L => { assert.equal(L.dist, 'pilecap'); assert.equal(L.distAuto, 'md353'); });
  close(B.dc2[0], 0.3199, 'before G1'); close(B.dc2[1], 0.2609, 'before G2'); close(B.dc2[2], 0.2019, 'before G3');
  close(B.dc2[2], 0.5 / 7 + 0.5 * 29.75 * 9 / 2268 + 0.5 / 7, 'before G3 by hand', 1e-12);
  // the worked steps: G3 P/N_b by class, G2 the pile-cap share
  const s3 = D.steps.find(q => q.id === 'dl.G3.railL'), s2 = D.steps.find(q => q.id === 'dl.G2.railL');
  assert.equal(s3.eq, '\\frac{P}{N_{b}}'); close(s3.value, 0.5 / 7, 'G3 step', 1e-12); assert.match(s3.ref, /3\.5\.3\.4/); assert.match(s3.note, /interior beam/);
  assert.match(s2.eq, /\\max\(0/); close(s2.value, 0.5 / 7 + 0.5 * 29.75 * 18 / 2268, 'G2 step', 1e-12);
});

test('SBMD: AASHTO equal and RIDOT 60/40 unchanged; an added row: "Follows the method" by class, "MassDOT pile-cap" plain pile cap', () => {
  const A = dead('aashto'); A.dc2.forEach((v, i) => close(v, 1 / 7, `AASHTO G${i + 1}`, 1e-12));
  const R = dead('ridot'); close(R.dc2[0], 0.6 * 0.5, 'RIDOT G1', 1e-12); close(R.dc2[2], 2 * 0.4 * 0.5 / 5, 'RIDOT G3', 1e-12);
  const ex = d => dead('massdot', { edges: [], extra: [{ desc: 'Added', cat: 'DC2', x: 0.75, plf: 0.5, dist: d }] });
  close(ex('auto').dc2[2], 0.5 / 7, 'auto row G3: P/N_b', 1e-12); close(ex(undefined).dc2[2], 0.5 / 7, 'row without a rule: by the method', 1e-12);
  close(ex('pilecap').dc2[2], 0.5 / 7 + 0.5 * 29.75 * 9 / 2268, 'pile-cap by hand G3', 1e-12);
  // a DC1 row on "Follows the method" keeps the pile cap (3.5.3.4 is the superimposed DC)
  const d1 = dead('massdot', { edges: [], extra: [{ desc: 'Added', cat: 'DC1', x: 0.75, plf: 0.5, dist: 'auto' }] }); assert.equal(d1.per[0].dist, 'pilecap');
});

test('SBMD: pedestrian load (3.5.3.5): the exterior safety-curb beam P/N_b, the sidewalk beams the pile cap', () => {
  // a 6 ft sidewalk on the left only: G1 under it (exterior sidewalk beam), G7 the exterior safety-curb beam
  const D = dead('massdot', { swL: 6, swThkL: 8, ped: 75 }), P = D.per.find(L => L.id === 'pedL'), S = D.per.find(L => L.id === 'swL');
  assert.equal(D.cls[0], 'ext-sw'); assert.equal(D.cls[6], 'ext-curb'); assert.equal(P.dist, 'md353');
  const pile = (L, i) => L.plf / N + Math.max(0, L.plf * L.e * D.c[i] / D.S2);
  close(P.r[0], pile(P, 0), 'ped G1 pile', 1e-12); close(P.r[1], pile(P, 1), 'ped G2 pile', 1e-12); close(P.r[3], P.plf / N, 'ped G4 P/N', 1e-12);
  close(P.r[6], P.plf / N, 'ped G7 (exterior safety curb, PL): P/N', 1e-12);
  close(S.r[6], pile(S, 6), 'sidewalk slab DC2 G7 (exterior safety curb): pile cap', 1e-12);
  assert.match(D.steps.find(q => q.id === 'dl.G7.pedL').ref, /3\.5\.3\.5/);
});

test('SBMD: the default project (MassDOT method) takes the rule through fromModel / compute', () => {
  const P = M.newProject(); const { b, p } = LD.fromModel(P, { girder: 0 }); const R = LD.compute(b, p);
  assert.deepEqual([...R.errors], []); assert.equal(R.dead.method, 'massdot');
  R.dead.per.filter(L => L.cat === 'DC2' || L.cat === 'PL').forEach(L => assert.equal(L.dist, 'md353', L.id));
  R.dead.per.filter(L => L.cat === 'DW').forEach(L => assert.equal(L.dist, 'equal', L.id));
});
