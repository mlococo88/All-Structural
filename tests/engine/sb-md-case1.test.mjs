// Steel Bridge: MassDOT LRFD Bridge Manual Part I 3.5.3.11 Case I, exterior sidewalk beam (MDSW, engineer's decision 2026-12-15;
// CLAUDE.md §4): the same method as lldf.html (LLMD I6): g = max(m·R) over the lever rule (1 … N_L trucks) and the pile-cap / rigid
// cross-section trials (1 … N_L lanes), the pedestrian load on that sidewalk one more lane for m (3.5.3.7), times the skew corrections;
// it replaces g_M and g_V of the beams classed "Exterior sidewalk beam". Before: the AASHTO 4.6.2.2.2d values, with a warning.
//
// Check case (sb-massdot-curb's bridge): 40 ft deck, 10 girders at 35/9 = 3.889 ft, 2.5 ft overhangs, 1.5 ft barriers, 6.5 ft sidewalks
// each side, 56 ft simple span, 75 psf, MassDOT, no skew. x_ext = 17.5 ft, Σx² = 1247.69 ft².
//   12 in sidewalks (not mountable): traffic face 6.5 ft from the deck edge, d_e = 2.5 − 6.5 = −4.0 ft, N_L = 2;
//   lane eccentricities 17.5 − 4.0 − 5 = 8.5 ft and 8.5 − 12 = −3.5 ft. The lever rule gives R = 0 (the wheels 2 ft from the curb face
//   are inside G2). Rigid: 1 lane R = 1/10 + 17.5(8.5)/1247.69 = 0.21922; 2 lanes R = 2/10 + 17.5(5.0)/1247.69 = 0.27013.
//   With the pedestrian load: m(2) = 1.00, m(3) = 0.85: max(0.21922, 0.85 × 0.27013 = 0.22961) = 0.22961 (before 0.27013).
//   No pedestrian load: m(1) = 1.20, m(2) = 1.00: max(0.26307, 0.27013) = 0.27013 (= before).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const W = loadShared('units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', ...['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js', 'engine/lldf.js', 'engine/loads.js'].map(E));
const M = W.SBDModel, LD = W.SBDLoads, J = o => JSON.parse(JSON.stringify(o));
const close = (a, b, what, tol = 5e-5) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b}`);
function proj(o = {}) {
  const P = M.newProject(); P.spans = { lengths: [56], continuity: 'simple' };
  P.xs.nb = 10; P.xs.bays = new Array(9).fill(35 / 9); P.xs.ohL = 2.5; P.xs.ohR = 2.5; P.xs.skews = [0, 0]; P.xs.dlMethod = 'massdot';
  const sw = () => ({ w: 6.5, t: o.t ?? 12, fence: null, fenceX: null });
  P.xs.sidewalks = { L: sw(), R: sw(), ped: o.ped ?? 75 };
  P.ownerRules = { owner: o.own || 'MassDOT', eta: { D: 'no', R: 'auto', I: 'no', eD: 1, eR: 1, eI: 1 } }; P.project.owner = o.own || 'MassDOT';
  const segs = [{ x0: 0, x1: 56, D: 24, tw: 0.5, topB: 14, topT: 0.875, botB: 16, botT: 1.25 }];
  P.girders = [{ id: 'G1', label: 'Interior', position: 'interior', beff: 46.5, segments: J(segs), line: 1, lines: [1, 2, 3, 4, 5, 6, 7, 8] },
    { id: 'G2', label: 'Exterior', position: 'exterior', beff: 53, segments: J(segs), line: 0, lines: [0, 9] }];
  P.stiffeners.layout = { web: 'unstiffened', mode: 'uniform', doRatio: 1, bays: [], frames: { Lb: 14 } }; P.framing.splices = []; P.framing.spacing = 14;
  return P;
}
const loads = P => { const { b, p } = LD.fromModel(P, { girder: 0 }); return LD.compute(b, p); };

test('MDSW Case I: 12 in sidewalks with the pedestrian load: G1 and G10 g = 0.22961 (before 0.27013), worked', () => {
  const R = loads(proj()), rg = R.regions[0], g1 = rg.members[0], g10 = rg.members[9];
  assert.equal(R.dead.cls[0], 'ext-sw'); assert.equal(R.dead.cls[9], 'ext-sw'); assert.equal(R.cases, undefined, 'not mountable: one case');
  close(rg.geo.sumX2, 1247.69, 'Σx²', 5e-3); assert.equal(rg.geo.NL, 2);
  close(g1.gM, 0.85 * (2 / 10 + 17.5 * 5 / rg.geo.sumX2), 'g_M by hand', 1e-12); close(g1.gM, 0.22961, 'g_M'); close(g1.gV, 0.22961, 'g_V');
  close(g10.gM, g1.gM, 'G10 the mirror', 1e-12); assert.equal(g1.method, 'MassDOT 3.5.3.11 Case I (pile cap, 2 lanes + PL)');
  close(g1.mdCaseI.before.gM, 0.27013, 'before'); assert.ok(g1.mdCaseI.ped);
  const st = id => g1.steps.find(s => s.id === `df.s0.G1.md1.${id}`);
  close(st('R1').value, 1.0 * (0.1 + 17.5 * 8.5 / rg.geo.sumX2), 'rigid 1 lane, m(2) = 1.00', 1e-12); close(st('R2').value, 0.22961, 'rigid 2 lanes');
  const sg = g1.steps.find(s => s.id === 'df.s0.G1.gM'); close(sg.value, g1.gM, 'the g_M step (linked from the tables) shows the value used', 1e-12); assert.match(sg.note, /Replaces the AASHTO 4\.6\.2\.2 value 0\.2701/);
  assert.equal(st('L1').value, 0, 'lever 1 truck: the wheels do not reach G1'); assert.match(st('g').note, /replace the AASHTO 4\.6\.2\.2\.2d values \(g_M = 0\.2701/);
  assert.equal(R.dead.cls[1], 'int-sw'); assert.equal(rg.members[1].mdCaseI, undefined, 'G2 (interior sidewalk beam): not Case I'); assert.doesNotMatch(rg.members[1].method, /Case I/);
  // the fatigue factors are not changed: one truck, the larger of the lever rule and the rigid method, / 1.2 (4.6.2.2.2d)
  close(g1.fatM, 1.2 * (0.1 + 17.5 * 8.5 / rg.geo.sumX2) / 1.2, 'fatigue: rigid one lane, m = 1.2, / 1.2', 1e-12);
});

test('MDSW Case I: no pedestrian load: m(1) = 1.20, g = max(0.26307, 0.27013) = 0.27013 (the same as before)', () => {
  const g1 = loads(proj({ ped: 0 })).regions[0].members[0];
  close(g1.gM, 0.27013, 'g_M'); assert.equal(g1.method, 'MassDOT 3.5.3.11 Case I (pile cap, 2 lanes)');
  close(g1.steps.find(s => s.id === 'df.s0.G1.md1.R1').value, 1.2 * 0.21922, 'rigid 1 lane, m(1) = 1.20', 5e-5);
});

test('MDSW Case I: 8 in mountable sidewalks: case 1 (no PL) lever 0.44571, case 2 (curb to curb, PL) 0.22961 (before e-factor 0.25763)', () => {
  const R = loads(proj({ t: 8 })), C = R.cases; assert.ok(C);
  const a = C.c1.regions[0].members[0], b = C.c2.regions[0].members[0];
  close(a.gM, 0.44571, 'case 1'); assert.equal(a.method, 'MassDOT 3.5.3.11 Case I (lever rule, 1 truck)'); assert.ok(!a.mdCaseI.ped);
  close(b.gM, 0.22961, 'case 2'); close(b.mdCaseI.before.gM, 0.25763, 'case 2 before'); assert.ok(b.mdCaseI.ped);
  close(R.regions[0].members[0].gM, a.gM, 'the base result shows case 1 (the mountable sidewalk takes no PL lane)', 1e-12);
});

test('MDSW Case I: other owners unchanged (AASHTO: rigid cross-section 0.27013, no Case I)', () => {
  const g1 = loads(proj({ own: 'AASHTO' })).regions[0].members[0];
  assert.equal(g1.mdCaseI, undefined); assert.equal(g1.method, 'rigid cross-section'); close(g1.gM, 0.27013, 'g_M');
});
