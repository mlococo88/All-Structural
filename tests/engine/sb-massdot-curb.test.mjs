// Steel Bridge: MassDOT mountable sidewalk, the two live-load cases (MCURB, engineer's decision 2026-12-03; CLAUDE.md §4).
//
// AASHTO LRFD 10th Ed. Art. 3.6.1.6: where vehicles can mount the sidewalk, the pedestrian load is not considered concurrently with them.
// Engineer (2026-12-03, GD16): MassDOT with a mountable sidewalk (a curb lower than 12 in) takes the two cases already built for RIDOT
// (engine/loads.js cases): case 1, lanes on the whole roadway between the barriers, no pedestrian load; case 2, lanes curb to curb with
// the pedestrian load; the more severe governs at every station. Before: MassDOT took case 1's lanes and the pedestrian load together.
//
// Check case (made up here): 40 ft deck, 10 girders at 35/9 = 3.889 ft, 2.5 ft overhangs, 1.5 ft barriers, 6.5 ft sidewalks 8 in thick
// each side (mountable, < 12 in), 56 ft simple span, 75 psf, MassDOT (m = 1.0), dead loads by MassDOT 3.5.3 (pile cap).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const W = loadShared('units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', ...['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js', 'engine/lldf.js',
  'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/framing.js', 'engine/crossframes.js', 'engine/constructibility.js'].map(E));
const M = W.SBDModel, AN = W.SBDAnalysis, LD = W.SBDLoads, J = o => JSON.parse(JSON.stringify(o));
const close = (a, b, what, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${what}: ${a} vs ${b}`);

function proj(o = {}) {
  const P = M.newProject();
  P.spans = { lengths: [56], continuity: 'simple' };
  P.xs.nb = 10; P.xs.bays = new Array(9).fill(35 / 9); P.xs.ohL = 2.5; P.xs.ohR = 2.5; P.xs.skews = [0, 0]; P.xs.dlMethod = 'massdot';
  const sw = () => ({ w: 6.5, t: o.t != null ? o.t : 8, fence: null, fenceX: null, ...(o.mount ? { mount: o.mount } : {}) });
  P.xs.sidewalks = { L: sw(), R: sw(), ped: 75 };
  P.ownerRules = { owner: 'MassDOT', eta: { D: 'no', R: 'auto', I: 'no', eD: 1, eR: 1, eI: 1 } }; P.project.owner = 'MassDOT';
  const segs = [{ x0: 0, x1: 56, D: 24, tw: 0.5, topB: 14, topT: 0.875, botB: 16, botT: 1.25 }];
  P.girders = [{ id: 'G1', label: 'Interior', position: 'interior', beff: 46.5, segments: J(segs), line: 1, lines: [1, 2, 3, 4, 5, 6, 7, 8] },
    { id: 'G2', label: 'Exterior', position: 'exterior', beff: 53, segments: J(segs), line: 0, lines: [0, 9] }];
  P.stiffeners.layout = { web: 'unstiffened', mode: 'uniform', doRatio: 1, bays: [], frames: { Lb: 14 } };
  P.framing.splices = []; P.framing.spacing = 14;
  return P;
}
const loads = P => { const { b, p } = LD.fromModel(P, { girder: 0 }); return LD.compute(b, p); };
const an = (P, gi) => { const R = AN.analyzeGirder(P, gi); assert.deepEqual([...R.errors], []); return R; };
const iAt = (R, x) => R.x.findIndex(v => Math.abs(v - x) < 1e-9);

test('MassDOT, 8 in mountable sidewalks: two live-load cases (lanes, factors, w_PL)', () => {
  const RL = loads(proj()), C = RL.cases; assert.ok(C, 'two cases (before: none)');
  assert.equal(RL.lf.m, 1); assert.match(C.cite, /^AASHTO LRFD 10th Ed\. Art\. 3\.6\.1\.6 \(MassDOT/); assert.equal(C.own, 'MassDOT');
  assert.deepEqual(J(C.sides), ['L', 'R']); assert.deepEqual(J(C.NL), [3, 2]); close(C.w[0], 37, 'case 1 roadway'); close(C.w[1], 27, 'case 2 roadway');
  assert.match(C.c2.ll.L.by, /case 2 of AASHTO LRFD 10th Ed\. Art\. 3\.6\.1\.6/);
  const S = 35 / 9, s1 = C.c1.regions[0].members, s2 = C.c2.regions[0].members;
  // exterior G1, case 1: lever rule, one lane, m = 1.2: 1.2 × 0.5 × (6.389 − 3.5)/3.889 = 0.44571
  close(s1[0].gM, 1.2 * 0.5 * (2.5 + S - 3.5) / S, 'case 1 g_M G1'); close(s1[0].gM, 0.44571, 'case 1 g_M G1', 1e-4);
  // case 2: MassDOT 3.5.3.11 Case I (MDSW, 2026-12-15): pile cap, 2 lanes, the PL a lane for m: 0.85(2/10 + 17.5(5.0)/1247.69) = 0.22961
  // (before: the e-factor, e = 0.77 + d_e/9.1 with d_e = −4.0 → −1.0 ft: 0.66011 × g_int 0.39028 = 0.25763, now s2[0].mdCaseI.before)
  close(s2[0].gM, 0.22961, 'case 2 g_M G1', 1e-4); close(s2[0].mdCaseI.before.gM, 0.25763, 'case 2 g_M G1 before Case I', 1e-4); close(s2[1].gM, s1[1].gM, 'G2 the same in both cases', 1e-12);
  close(C.c1.regions[0].gDef, 0.255, 'g_Δ case 1'); close(C.c2.regions[0].gDef, 0.200, 'g_Δ case 2');
  // pedestrian load 75 psf × 5 ft = 0.375 klf at x = 4.0 ft (left) and 36.0 ft (right), MassDOT pile cap on G1: left P/N + P e c_1/Σc²
  // = 0.0375 + 0.375(16)(17.5)/Σc²; right P/N + max(0, negative) = 0.0375
  let sc2 = 0; for (let k = 0; k < 10; k++) { const c = 2.5 + k * S - 20; sc2 += c * c; }
  const wG1 = 2 * 0.375 / 10 + 0.375 * (4 - 20) * (2.5 - 20) / sc2; close(C.c2.dead.pl[0], wG1, 'w_PL G1 (case 2)'); close(wG1, 0.159156, 'w_PL G1', 1e-5);
  close(C.c1.dead.pl[0], 0, 'case 1: no pedestrian load');
  // the base result (Loads tables, deck, drawings, .lga): as before
  close(RL.ll.L.r, 1.5, 'base face'); close(RL.dead.pl[0], wG1, 'base w_PL G1');
});

test('MassDOT check case: M_LL+PL and M_u of the exterior line G1 at x = 26 ft, before 608.94 → after 546.87 kip-ft (case 1 governs)', () => {
  const R = an(proj(), 1), i = iAt(R, 26), C = R.cases; assert.ok(C);
  close(R.ll.perLane.Mmax[i], 1226.96, 'M_HL93 per lane', 1e-5);
  // case 1: 0.44571(1226.96) = 546.874, no PL; case 2 (MDSW Case I): 0.22961(1226.96) = 281.723 + M_PL 0.159156 × 390 = 62.071 → 343.794 (before 0.25763: 316.096 → 378.167)
  close(C.c[0].ll.Mpos[i], 546.874, 'case 1', 1e-5); close(C.c[1].ll.Mpos[i], 281.723, 'case 2 LL+IM', 1e-5); close(C.p[1].Mpos[i], 62.0708, 'case 2 M_PL', 1e-5);
  assert.equal(C.pick.Mpos[i], 1); close(R.ll.Mpos[i], 546.874, 'M_LL+IM', 1e-5); assert.equal(R.pl.Mpos[i], 0, 'no pedestrian moment where case 1 governs');
  const Mu = 1.25 * (R.st.DC1.M[i] + R.st.DC2.M[i]) + 1.50 * R.st.DW.M[i] + 1.75 * (R.ll.Mpos[i] + R.pl.Mpos[i]);
  close(Mu, 1.25 * (268.103 + 183.576) + 1.50 * 26.325 + 1.75 * 546.874, 'M_u after', 1e-5); close(Mu, 1561.12, 'M_u after', 1e-5);
  // before: M_LL+IM + M_PL = 546.874 + 62.071 = 608.945; M_u = 1,669.74 (after 1,561.12, −6.5 %)
  close(Mu + 1.75 * 62.0708, 1669.74, 'M_u before', 1e-5);
  const st = R.steps.find(s => s.id === 'an.case.M.s1'); assert.ok(st); assert.match(st.label, /^AASHTO LRFD 10th Ed\. Art\. 3\.6\.1\.6 \(MassDOT.*case 1 governs/);
  // the interior line G2 (under the sidewalk): the same g in both cases, so case 2 (with its PL) governs: as before
  const Ri = an(proj(), 0), ii = iAt(Ri, 26); assert.equal(Ri.cases.pick.Mpos[ii], 2); close(Ri.ll.Mpos[ii], 478.854, 'G2 M_LL+IM', 1e-5); close(Ri.pl.Mpos[ii], 54.7773, 'G2 M_PL', 1e-5);
  // the rating takes case 1 (Q6, as built): no pedestrian load
  assert.equal(AN.rateView(R).pl, null);
});

test('MassDOT keeps the 12 in rule (the RIDOT mountable curb height is not read); a 12 in or "not mountable" sidewalk: one case, as before', () => {
  const P9 = proj({ t: 9 }); P9.xs.sidewalks.mountH = 4; assert.ok(loads(P9).cases, '9 in < 12 in: mountable');
  for (const o of [{ t: 12 }, { mount: 'no' }]) { const RL = loads(proj(o)); assert.equal(RL.cases, undefined, JSON.stringify(o)); close(RL.ll.L.r, 6.5, 'curb face'); }
});
