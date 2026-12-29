// Steel Bridge: MassDOT LRFD Bridge Manual Part I 3.5.3.11 Case II, the sidewalk beams in Strength II (MDSW2, engineer's decision
// 2026-12-15: "Build it"; CLAUDE.md §4). One HL-93 design truck (variable rear axle spacing 14 to 30 ft) with its wheel line 2 ft from the
// barrier face as if there were no sidewalk (its resultant 5 ft from the face), the rigid cross-section (pile cap) share R with m = 1.20,
// g_II = 1.20R; no IM, no design lane load, no tandem, no pedestrian load; γ_LL = 1.35 (AASHTO LRFD 10th Ed. Table 3.4.1-1, Strength II),
// the permanent-load factors as Strength I; checked: flexure GS6–GS10 (Flexure tab) and shear GS11 and the web panels (Shear & stiffeners
// tab). Before: not checked (a warning, "Case II not implemented").
//
// Check case (sb-md-case1's bridge): 40 ft deck, 10 girders at 35/9 = 3.889 ft, 2.5 ft overhangs, 1.5 ft barriers, 6.5 ft sidewalks 12 in
// thick each side, 56 ft simple span, MassDOT, no skew. Σx² = 1247.69 ft², the girder group's centroid at 17.5 ft from G1.
//   Truck resultant: 1.5 + 5 = 6.5 ft from the left deck edge, 6.5 − 2.5 = 4.0 ft from G1: e = 4.0 − 17.5 = −13.5 ft.
//   G1 (x = −17.5): R = 1/10 + (−17.5)(−13.5)/1247.69 = 0.28935, g_II = 1.20R = 0.34722.
//   G2 (x = −13.611): R = 0.1 + 13.611(13.5)/1247.69 = 0.24727, g_II = 0.29673. G9, G10: the mirror (right barrier).
//   Interior type (lines G2–G9): g_II = 0.29673 (G2, G9); exterior type (G1, G10): 0.34722.
//   Per-lane truck moment at x = 29 ft (rear axles to the left: 32 k at 15 and 29 ft, 8 k at 43 ft; influence line x(L − p)/L, p(L − x)/L):
//   32(15)(27)/56 + 32(29)(27)/56 + 8(29)(13)/56 = 231.43 + 447.43 + 53.86 = 732.71 kip-ft.
//   Exterior type at x = 29 ft: M_LL,II = 0.34722 × 732.71 = 254.41 kip-ft; M_u,II = 1.25(M_DC1 + M_DC2) + 1.50M_DW + 1.35(254.41).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const W = loadShared(...['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/proportions.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js', 'ui/splices.js', 'ui/constructibility.js', 'engine/welds.js', 'ui/welds.js',
  'engine/sheets.js', 'ui/deflection.js', 'report/data.js', 'report/builders.js', 'report/summary.js'].map(E)));
W.SBDReportData.install();
const M = W.SBDModel, LD = W.SBDLoads, AN = W.SBDAnalysis, SM = W.SBDSummary, J = o => JSON.parse(JSON.stringify(o));
const close = (a, b, what, tol = 5e-5) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b}`);
function proj(o = {}) {
  const P = M.newProject(); P.spans = { lengths: [56], continuity: 'simple' };
  P.xs.nb = 10; P.xs.bays = new Array(9).fill(35 / 9); P.xs.ohL = 2.5; P.xs.ohR = 2.5; P.xs.skews = [0, 0]; P.xs.dlMethod = 'massdot';
  const sw = () => ({ w: 6.5, t: 12, fence: null, fenceX: null });
  P.xs.sidewalks = o.noSw ? { L: null, R: null, ped: 0 } : { L: sw(), R: sw(), ped: 75 };
  P.ownerRules = { owner: o.own || 'MassDOT', eta: { D: 'no', R: 'auto', I: 'no', eD: 1, eR: 1, eI: 1 } }; P.project.owner = o.own || 'MassDOT';
  const segs = [{ x0: 0, x1: 56, D: 24, tw: 0.5, topB: 14, topT: 0.875, botB: 16, botT: 1.25 }];
  P.girders = [{ id: 'G1', label: 'Interior', position: 'interior', beff: 46.5, segments: J(segs), line: 1, lines: [1, 2, 3, 4, 5, 6, 7, 8] },
    { id: 'G2', label: 'Exterior', position: 'exterior', beff: 53, segments: J(segs), line: 0, lines: [0, 9] }];
  P.stiffeners.layout = { web: 'unstiffened', mode: 'uniform', doRatio: 1, bays: [], frames: { Lb: 14 } }; P.framing.splices = []; P.framing.spacing = 14;
  return P;
}
const loads = P => { const { b, p } = LD.fromModel(P, { girder: 0 }); return LD.compute(b, p); };

test('MDSW2 g_II by hand: G1, G10 0.34722; G2, G9 0.29673; worked (steps md2.*); none for AASHTO', () => {
  const R = loads(proj()), C = R.lldf.caseII, S = R.regions[0].geo.sumX2;
  assert.deepEqual(J(C.rows.map(r => r.j)), [0, 1, 8, 9]);
  const g1 = C.rows[0], g2 = C.rows[1];
  close(g1.e, -13.5, 'e', 1e-9); close(g1.R, 0.1 + 17.5 * 13.5 / S, 'R G1', 1e-12); close(g1.g, 0.34722, 'g_II G1'); close(g2.g, 0.29673, 'g_II G2');
  close(C.rows[3].g, g1.g, 'G10 mirror', 1e-12); close(C.rows[2].g, g2.g, 'G9 mirror', 1e-12);
  ['md2.G1.e', 'md2.G1.R', 'md2.G1.g', 'md2.G10.g'].forEach(id => assert.ok(C.steps.some(s => s.id === id), id));
  assert.equal(loads(proj({ own: 'AASHTO' })).lldf.caseII, undefined);
});

test('MDSW2 analysis: one truck, no IM, g_II the largest on the type\'s lines; per-lane M at x = 29 ft = 732.71 by hand', () => {
  const P = proj(), A0 = AN.analyzeGirder(P, 0), A1 = AN.analyzeGirder(P, 1);
  close(A0.caseII.g, 0.29673, 'interior type: G2/G9'); assert.deepEqual(J(A0.caseII.lines), [1, 8]);
  close(A1.caseII.g, 0.34722, 'exterior type: G1/G10'); assert.deepEqual(J(A1.caseII.lines), [0, 9]);
  const i = A1.x.findIndex(x => Math.abs(x - 29) < 1e-6); assert.ok(i >= 0);
  const hand = 32 * 15 * 27 / 56 + 32 * 29 * 27 / 56 + 8 * 29 * 13 / 56;
  close(A1.caseII.perLane.Mmax[i], hand, 'per-lane M', 1e-6); close(A1.caseII.Mpos[i], A1.caseII.g * hand, 'M_LL,II', 1e-9);
  assert.equal(AN.analyzeGirder(proj({ own: 'AASHTO' }), 1).caseII, undefined, 'no key for another owner');
});

test('MDSW2 flexure: Strength II at x = 29 ft, γ_LL 1.35 (the step written 1.35), GS6–GS10 only; Strength I unchanged', () => {
  const P = proj(), C = W.SBDFlexureUI.caseII({ P, g: 1, method: 'auto' }), r = C.gov;
  assert.ok(!C.err); close(r.x, 29, 'governing x', 1e-6);
  close(r.MLL, 0.3472207792 * 732.7142857, 'M_LL,II = 254.41', 1e-3);
  close(r.Mu, 1.25 * (r.MDC1 + r.MDC2) + 1.5 * r.MDW + 1.35 * r.MLL, 'M_u,II', 1e-9);
  assert.ok(C.rows.every(q => q.checks.every(c => /^GS(6|7|8|9|10)$/.test(c.id))));
  const mu = r.stepsII.find(s => s.id === 'fx.Mu'); assert.match(mu.eq, /1\.35M_\{LL\+IM\}/); assert.equal(mu.label, 'Strength II factored moment');
  assert.ok(r.stepsII[0].id === 'fx.gam.c2' && /g_\{II\}/.test(r.stepsII[0].eq));
  const F = W.SBDFlexureUI.build({ P, g: 1, src: 'analysis', method: 'auto' }), s1 = F.rows.find(q => Math.abs(q.x - 29) < 1e-6);
  assert.match(s1.steps.find(s => s.id === 'fx.Mu').eq, /1\.75M_\{LL\+IM\}/, 'Strength I text as before');
  assert.equal(W.SBDFlexureUI.caseII({ P: proj({ own: 'AASHTO' }), g: 1, method: 'auto' }), null);
});

test('MDSW2 shear: GS11 under Strength II; V_u,II = 1.25(V_DC) + 1.50V_DW + 1.35V_LL,II at the governing station', () => {
  const C = W.SBDShearUI.caseII({ P: proj(), g: 1 }), s = C.stGov;
  assert.ok(!C.err && s); assert.ok(C.stations.every(r => r.checks.every(c => c.id === 'GS11')));
  close(s.Vu, 1.25 * (s.VDC1 + s.VDC2) + 1.5 * s.VDW + 1.35 * s.VLL, 'V_u,II', 1e-9);
  assert.ok(s.steps[0].id === 'VLL2' && s.steps.some(q => q.id === 'sh.Vu' && q.label === 'Strength II shear at the location'));
});

test('MDSW2 Summary: a Case II column for MassDOT with a sidewalk only; report subsections and governing rows', () => {
  const P = proj();
  assert.ok(SM.cols(P).some(c => c.id === 'md2')); assert.ok(!SM.cols(proj({ own: 'AASHTO' })).some(c => c.id === 'md2')); assert.ok(!SM.cols(proj({ noSw: true })).some(c => c.id === 'md2'));
  const G = SM.cells(P, 1, { flex: SM.run(P, 1, 'flex'), shear: SM.run(P, 1, 'shear') }), q = G.cells.md2;
  assert.equal(q.st, 'pass'); assert.equal(q.scope, 'fxc2@' + W.SBDFlexureUI.caseII({ P, g: 1, method: 'auto' }).rows.findIndex(r => Math.abs(r.x - 29) < 1e-6));
  const B = W.SBDReportData.compute(P, 1, { src: 'tabs', want: { flex: true, shear: true } }), Mo = W.SBDReportBuild.model(B, { detail: 'gov' });
  assert.deepEqual(J(Mo.gov.filter(g => /Case II/.test(g.grp)).map(g => g.grp)), ['Flexure: MassDOT 3.5.3.11 Case II (Strength II)', 'Shear & stiffeners: MassDOT 3.5.3.11 Case II (Strength II)']);
});

// SBC2L (2026-12-29): before, with the detail "Every station" the Case II table linked every location but only the governing one was worked
test('SBC2L report, "Every station": every location of the Case II table links to its own worked steps', () => {
  const P = proj(), B = W.SBDReportData.compute(P, 1, { src: 'analysis' }), rows = B.c2.f.rows, un = d => [...W.SharedReport.build(W.SBDReportBuild.model(B, { detail: d })).unresolved].map(q => (typeof q === 'string' ? q : q.key || JSON.stringify(q)));
  assert.ok(rows.length > 10 && rows.filter(r => r.gov).length > 10, 'locations with a Case II check');
  assert.deepEqual(un('all').filter(k => /fxc2@/.test(k)), []); assert.deepEqual(un('gov').filter(k => /fxc2@/.test(k)), []);
  const subs = d => JSON.stringify(W.SBDReportBuild.model(B, { detail: d }).sections.map(s => (s.subs || []).map(q => q.title)));
  assert.ok(subs('all').includes('every other location') && !subs('gov').includes('every other location'), 'the block only with every station');
});
