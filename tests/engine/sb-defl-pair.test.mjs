// Steel Bridge (apps/steel-bridge): DPAIR (engineer's decision 2026-12-07; CLAUDE.md §4). The live load deflection with a MOUNTABLE sidewalk
// does not combine "trucks on the sidewalk" with the pedestrian deflection limit. Each lane case is checked against its own limit and the
// case with the larger Δ/Δ_lim governs:
//   case 1, the lanes between the barriers (trucks may be on the mountable sidewalk, no pedestrians): the owner's vehicular limit
//     (RIDOT BDM 2.4.2.6 L/800; MassDOT 3.5.6.1 L/800, preferably L/1000: a warning), the entered L/… where stricter;
//   case 2, the lanes curb to curb (pedestrians on the sidewalk): the owner's limit with pedestrians (L/1000).
// Before: the larger g_Δ of the two cases against the sidewalk limit (L/1000). AASHTO and CTDOT (no owner rule): the entered L/… for both
// cases, and the curb-to-curb case is worked for the deflection only (engine/loads.js deflCase); every other check keeps one case.
// No sidewalk, or a sidewalk that is not mountable: unchanged.
//
// Check case (made up here, the bridge of sb-ridot-curb.test.mjs): 40 ft deck, 10 girders at 35/9 = 3.889 ft, 2.5 ft overhangs, 1.5 ft
// barriers, 6.5 ft sidewalks 8 in thick (mountable) each side, so a 37 ft roadway between the barriers (3 lanes) and 27 ft curb to curb
// (2 lanes); 56 ft simple span. g_Δ = m N_L / N_b: case 1 0.85(3)/10 = 0.255, case 2 1.00(2)/10 = 0.200.
//   L/800 = 12(56)/800 = 0.840 in; L/1000 = 12(56)/1000 = 0.672 in.
//   D/C case 1 = 0.255 Δ_lane / 0.840; case 2 = 0.200 Δ_lane / 0.672; per unit Δ_lane/(12L): case 1 0.255(800) = 204, case 2 0.200(1000) = 200,
//   so case 1 governs, D/C = 0.255 Δ_lane / 0.840. Before: 0.255 Δ_lane / 0.672 (after = 0.8 × before).
//   With Δ_lane = 1.31867 in (D = 24 in): case 1 0.3363 / 0.840 = 0.4003, case 2 0.2637 / 0.672 = 0.3925; before 0.3363 / 0.672 = 0.5004.
// The "before" values quoted were run on the code before this change (commit 9d751450).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const W = loadShared('units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', ...['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js', 'engine/lldf.js',
  'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/framing.js', 'engine/crossframes.js', 'engine/constructibility.js'].map(E));
const M = W.SBDModel, AN = W.SBDAnalysis, LD = W.SBDLoads, J = o => JSON.parse(JSON.stringify(o));
const close = (a, b, what, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${what}: ${a} vs ${b}`);

function proj(owner, o = {}) {
  const P = M.newProject();
  P.spans = { lengths: [56], continuity: 'simple' };
  if (o.wide) { P.xs.nb = 14; P.xs.bays = new Array(13).fill(4); P.xs.ohL = 2; P.xs.ohR = 2; } else { P.xs.nb = 10; P.xs.bays = new Array(9).fill(35 / 9); P.xs.ohL = 2.5; P.xs.ohR = 2.5; } P.xs.skews = [0, 0]; P.xs.dlMethod = owner === 'RIDOT' ? 'ridot' : owner === 'MassDOT' ? 'massdot' : 'aashto';
  const sw = () => ({ w: o.noSw ? 0 : 6.5, t: o.t != null ? o.t : 8, fence: null, fenceX: null, ...(o.mount ? { mount: o.mount } : {}) });
  P.xs.sidewalks = { L: sw(), R: sw(), ped: 75 };
  P.ownerRules = { owner, eta: { D: 'no', R: 'auto', I: 'no', eD: 1, eR: 1, eI: 1 } }; P.project.owner = owner;
  const D = o.D || 24, segs = [{ x0: 0, x1: 56, D, tw: 0.5, topB: 14, topT: 0.875, botB: 16, botT: 1.25 }];
  P.girders = [{ id: 'G1', label: 'Interior', position: 'interior', beff: 46.5, segments: J(segs), line: 1, lines: [1, 2, 3, 4, 5, 6, 7, 8] },
    { id: 'G2', label: 'Exterior', position: 'exterior', beff: 53, segments: J(segs), line: 0, lines: [0, 9] }];
  if (o.wide) { P.girders[0].lines = [...Array(12)].map((_, k) => k + 1); P.girders[1].lines = [0, 13]; }
  P.stiffeners.layout = { web: 'unstiffened', mode: 'uniform', doRatio: 1, bays: [], frames: { Lb: 14 } };
  P.framing.splices = []; P.framing.spacing = 14;
  if (o.an) P.analysis = { ...(P.analysis || {}), ...o.an };
  return P;
}
const an = (P, gi = 0) => { const R = AN.analyzeGirder(P, gi); assert.deepEqual([...R.errors], []); return R; };
const L12 = 12 * 56;

test('RIDOT, mountable sidewalks: case 1 (g_Δ 0.255) at L/800, case 2 (g_Δ 0.200) at L/1000; case 1 governs (before: 0.255 at L/1000)', () => {
  const R = an(proj('RIDOT')), q = R.lld[0], [c1, c2] = q.pair, dl = q.perLane;
  console.log(`       per lane Δ_lane = ${dl.toFixed(5)} in; case 1 Δ ${c1.d.toFixed(4)} / ${c1.lim.toFixed(3)} = ${c1.dc.toFixed(4)}; case 2 Δ ${c2.d.toFixed(4)} / ${c2.lim.toFixed(3)} = ${c2.dc.toFixed(4)}; before ${(0.255 * dl).toFixed(4)} / 0.672 = ${(0.255 * dl / 0.672).toFixed(4)}`);
  close(c1.gD, 0.255, 'g_Δ,1'); close(c2.gD, 0.200, 'g_Δ,2'); assert.equal(c1.NL, 3); assert.equal(c2.NL, 2);
  assert.equal(c1.rq, 800); assert.equal(c2.rq, 1000); close(c1.lim, L12 / 800, 'Δ_lim,1 = 0.840'); close(c2.lim, L12 / 1000, 'Δ_lim,2 = 0.672');
  close(c1.d, 0.255 * dl, 'Δ_1'); close(c2.d, 0.200 * dl, 'Δ_2'); close(c1.dc, 0.255 * dl / 0.84, 'D/C 1'); close(c2.dc, 0.2 * dl / 0.672, 'D/C 2');
  assert.equal(q.cs, 1, 'case 1 governs (204 > 200 per unit Δ_lane/12L)'); close(q.d, c1.d, 'Δ_LL'); close(q.lim, 0.84, 'Δ_lim'); assert.equal(q.ratio, 800); close(q.gD, 0.255, 'g_Δ');
  close(q.d / q.lim, (0.255 * dl / 0.672) * 0.8, 'D/C after = 0.8 × before');
  close(dl, 1.31867, 'Δ_lane', 1e-5); close(c1.dc, 0.4003, 'D/C 1', 2e-4); close(c2.dc, 0.3925, 'D/C 2', 2e-4); close(0.255 * dl / 0.672, 0.5004, 'D/C before (commit 9d751450)', 2e-4);
  // the worked steps
  ['an.defl.vg1', 'an.defl.vd1', 'an.defl.vlim1', 'an.defl.vdc1', 'an.defl.pg1', 'an.defl.pd1', 'an.defl.plim1', 'an.defl.pdc1', 'an.defl.gov1'].forEach(id => assert.ok(R.steps.find(s => s.id === id), id));
  const gv = R.steps.find(s => s.id === 'an.defl.gov1'); close(gv.value, c1.dc, 'gov step'); assert.match(gv.note, /RIDOT BDM 3\.4\.1\.1\.1/); assert.match(gv.note, /Case 1 governs/);
  assert.match(R.steps.find(s => s.id === 'an.defl.vg1').sub, /\\frac\{0\.85\(3\)\}\{10\}/); assert.match(R.steps.find(s => s.id === 'an.defl.pg1').sub, /\\frac\{1\.00\(2\)\}\{10\}/);
  assert.ok(!R.steps.some(s => /^an\.defl\.lane\./.test(s.id)), 'RIDOT: the lanes are the case steps an.case.*');
  // strength etc. unchanged: the cases' envelope as before (the moments do not read the deflection)
  assert.ok(R.cases && R.cases.pick);
});

test('RIDOT, a shallow girder (D = 14 in): before FAIL (0.255 Δ_lane > L/1000), after PASS (case 1 within L/800, case 2 within L/1000)', () => {
  const R = an(proj('RIDOT', { D: 14 })), q = R.lld[0], [c1, c2] = q.pair, dl = q.perLane;
  console.log(`       RIDOT D 14: Δ_lane ${dl.toFixed(5)}; case 1 ${c1.d.toFixed(4)} / 0.840 = ${c1.dc.toFixed(3)}; case 2 ${c2.d.toFixed(4)} / 0.672 = ${c2.dc.toFixed(3)}; before ${(0.255 * dl).toFixed(4)} / 0.672 = ${(0.255 * dl / 0.672).toFixed(3)}`);
  assert.ok(0.255 * dl > 0.672, 'before: over L/1000'); close(0.255 * dl / 0.672, 1.1694, 'D/C before (commit 9d751450: FAIL)', 2e-4); close(c1.dc, 0.9355, 'D/C 1', 2e-4); close(c2.dc, 0.9171, 'D/C 2', 2e-4); assert.equal(q.cs, 1); assert.equal(q.status, 'pass'); assert.equal(q.ok, true); close(q.lim, 0.84, 'L/800');
});

test('RIDOT, a wider deck (4 lanes between the barriers, 3 curb to curb): case 2 governs at L/1000', () => {
  // 56 ft deck, 14 girders at 4 ft, 2 ft overhangs: 53 ft between the barriers (N_L 4, m 0.65), 43 ft curb to curb (N_L 3, m 0.85)
  // g_Δ,1 = 0.65(4)/14 = 0.185714, g_Δ,2 = 0.85(3)/14 = 0.182143; D/C_2 / D/C_1 = (0.182143)(1000) / ((0.185714)(800)) = 1.2260
  const R = an(proj('RIDOT', { wide: true })), q = R.lld[0], [c1, c2] = q.pair, dl = q.perLane;
  console.log(`       RIDOT wide: Δ_lane ${dl.toFixed(5)}; case 1 ${c1.d.toFixed(4)} / 0.840 = ${c1.dc.toFixed(4)}; case 2 ${c2.d.toFixed(4)} / 0.672 = ${c2.dc.toFixed(4)}; before ${(c1.gD * dl).toFixed(4)} / 0.672 = ${(c1.gD * dl / 0.672).toFixed(4)}`);
  assert.equal(c1.NL, 4); assert.equal(c2.NL, 3); close(c1.gD, 0.65 * 4 / 14, 'g_Δ,1'); close(c2.gD, 0.85 * 3 / 14, 'g_Δ,2');
  close(c2.dc / c1.dc, (0.85 * 3 * 1000) / (0.65 * 4 * 800), 'D/C ratio 1.2260'); assert.equal(q.cs, 2); close(q.gD, c2.gD, 'g_Δ'); close(q.lim, 0.672, 'L/1000'); assert.equal(q.ratio, 1000);
  close(q.d / q.lim, (c2.gD / c1.gD) * (c1.gD * dl / 0.672), 'after = (g_Δ,2 / g_Δ,1) × before'); close(c1.gD * dl / 0.672, 0.3656, 'D/C before (commit 9d751450)', 2e-4); close(q.d / q.lim, 0.3586, 'D/C after', 2e-4);
  assert.match(R.steps.find(s => s.id === 'an.defl.gov1').note, /Case 2 governs/);
});

test('RIDOT, entered L/2000 (stricter than both owner limits): both cases at L/2000, the larger g_Δ (case 1) governs', () => {
  const R = an(proj('RIDOT', { an: { deflLimit: 2000 } })), q = R.lld[0];
  assert.equal(q.pair[0].rq, 2000); assert.equal(q.pair[1].rq, 2000); assert.equal(q.cs, 1); close(q.d, 0.255 * q.perLane, 'Δ');
  assert.match(R.steps.find(s => s.id === 'an.defl.vlim1').note, /entered L\/2000 is stricter/);
});

test('RIDOT, deflSidewalk "no": both cases at the vehicular L/800, the larger g_Δ governs: the same Δ and limit as before', () => {
  const R = an(proj('RIDOT', { an: { deflSidewalk: 'no' } })), q = R.lld[0];
  assert.equal(q.pair[0].rq, 800); assert.equal(q.pair[1].rq, 800); assert.equal(q.cs, 1); close(q.d, 0.255 * q.perLane, 'Δ'); close(q.lim, 0.84, 'L/800');
});

test('RIDOT, deflSidewalk "yes" with no sidewalk / a 12 in (not mountable) sidewalk: one case, as before (no pair)', () => {
  for (const o of [{ noSw: true }, { t: 12 }, { mount: 'no' }]) { const R = an(proj('RIDOT', { ...o, an: { deflSidewalk: 'yes' } })), q = R.lld[0];
    assert.equal(q.pair, undefined, JSON.stringify(o)); assert.equal(q.cs, undefined); assert.equal(R.dpair, undefined); assert.equal(q.ratio, 1000); }
});

test('MassDOT, mountable sidewalks (two cases, MCURB): case 1 at L/800 with the preferred L/1000 warning, case 2 at L/1000', () => {
  const R = an(proj('MassDOT')), q = R.lld[0], [c1, c2] = q.pair, dl = q.perLane;
  close(c1.gD, 0.255, 'g_Δ,1'); close(c2.gD, 0.200, 'g_Δ,2'); assert.equal(c1.rq, 800); assert.equal(c2.rq, 1000); assert.equal(c1.pref, 1000); assert.equal(c2.pref, 0);
  assert.equal(q.cs, 1); close(q.lim, 0.84, 'L/800');
  // the preferred limit: case 1's Δ against L/1000
  assert.equal(q.pref, 1000); close(q.limP, 0.672, 'Δ_pref'); close(q.dPref, c1.d, 'case 1 Δ'); assert.equal(q.status, c1.d > 0.672 + 1e-9 ? (c1.d > 0.84 ? 'fail' : 'warn') : 'pass');
  console.log(`       MassDOT: Δ_lane ${dl.toFixed(5)}; case 1 ${c1.d.toFixed(4)} in (L/800 ${c1.lim.toFixed(3)}, preferred L/1000 0.672), case 2 ${c2.d.toFixed(4)} in (L/1000); status ${q.status}`);
  // the exterior line: reported, not checked (MassDOT interior beams only), the pair worked all the same
  const Rx = an(proj('MassDOT'), 1); assert.equal(Rx.lld[0].status, 'na'); assert.ok(Rx.lld[0].pair);
});

test('MassDOT, a shallow girder (D = 14 in): case 1 over the preferred L/1000 but within L/800: a warning (before: case 1\'s g_Δ at L/1000: fail)', () => {
  const R = an(proj('MassDOT', { D: 14 })), q = R.lld[0], [c1, c2] = q.pair;
  console.log(`       MassDOT D 14: Δ_lane ${q.perLane.toFixed(5)}; case 1 ${c1.d.toFixed(4)} (D/C ${c1.dc.toFixed(3)}), case 2 ${c2.d.toFixed(4)} (D/C ${c2.dc.toFixed(3)}); status ${q.status}; before D/C ${(c1.d / 0.672).toFixed(3)}`);
  assert.ok(c1.d > 0.672 && c1.d <= 0.84, 'the check case sits between L/1000 and L/800'); assert.ok(c2.d <= 0.672, 'case 2 within L/1000');
  assert.equal(q.status, 'warn'); assert.equal(q.ok, true); close(c1.d / 0.672, 1.0729, 'D/C before (commit 9d751450: FAIL)', 2e-4);
});

test('AASHTO and CTDOT, mountable sidewalks: one live-load case for every check; for the deflection the curb-to-curb case too, both at the entered L/…', () => {
  for (const ow of ['AASHTO', 'CTDOT']) { const P = proj(ow), R = an(P), q = R.lld[0], [c1, c2] = q.pair;
    assert.equal(R.cases, null, `${ow}: no live-load cases`); assert.ok(R.dpair && !R.dpair.two); assert.deepEqual(J(R.dpair.NL), [3, 2]); close(R.dpair.w[0], 37, 'w1'); close(R.dpair.w[1], 27, 'w2');
    close(c1.gD, 0.255, 'g_Δ,1'); close(c2.gD, 0.200, 'g_Δ,2'); assert.equal(c1.rq, 800); assert.equal(c2.rq, 800); assert.equal(q.cs, 1);
    // unchanged against the analysis without the deflection case (the loads module's case 2 removed)
    close(q.d, 0.255 * q.perLane, 'Δ as before'); close(q.lim, 0.84, 'L/800 entered as before');
    ['an.defl.lane.w1', 'an.defl.lane.NL1', 'an.defl.lane.w2', 'an.defl.lane.NL2', 'an.defl.gov1'].forEach(id => assert.ok(R.steps.find(s => s.id === id), `${ow} ${id}`));
    // every other result as without the deflection case: the moments, shears, fatigue, reactions and the pedestrian load
    const LDm = LD.deflCase; LD.deflCase = () => null; let R0; try { R0 = an(P); } finally { LD.deflCase = LDm; }
    assert.equal(JSON.stringify(J({ ll: R.ll, fat: R.fat, llR: R.llR, pl: R.pl, st: R.st })), JSON.stringify(J({ ll: R0.ll, fat: R0.fat, llR: R0.llR, pl: R0.pl, st: R0.st })), `${ow}: other results unchanged`);
    ['gD', 'd', 'lim', 'ratio', 'status', 'ok'].forEach(k => assert.equal(q[k], R0.lld[0][k], `${ow} ${k} as before`));
    assert.equal(R0.lld[0].pair, undefined); }
});

test('No sidewalk, a 12 in sidewalk (not mountable), "not mountable" entered: unchanged, no pair, under every owner', () => {
  for (const ow of ['RIDOT', 'MassDOT', 'AASHTO', 'CTDOT']) for (const o of [{ noSw: true }, { t: 12 }, { mount: 'no' }]) {
    const R = an(proj(ow, o)), q = R.lld[0]; assert.equal(q.pair, undefined, `${ow} ${JSON.stringify(o)}`); assert.equal(R.dpair, undefined); assert.equal(q.cs, undefined);
    assert.ok(!R.steps.some(s => /^an\.defl\.(gov|vg|pg|lane\.)/.test(s.id))); }
  // the module's deflection case: none where cases() applies or there is no mountable sidewalk
  const lm = P => { const { b, p } = LD.fromModel(P, { girder: 0 }); const R0 = LD.compute(b, p); return LD.deflCase(b, p, R0); };
  assert.equal(lm(proj('RIDOT')), null); assert.equal(lm(proj('MassDOT')), null); assert.equal(lm(proj('AASHTO', { noSw: true })), null); assert.ok(lm(proj('AASHTO')));
});

test('the Deflection tab model and the report: both lane cases, the rule note, every reference resolved (RIDOT, AASHTO)', () => {
  const SB = path.join(ROOT, 'apps/steel-bridge'), SK = /view3d|ui\/report|ui\/drawings|ui\/graphics|ui\/gfxa|ui\/tabgraphics|ui\/legacy|autodesign/;
  const FILES = [...fs.readFileSync(path.join(SB, 'index.html'), 'utf8').matchAll(/(?:<script src="|^ *')((?!http)[^"'?]+\.js)["']/gm)].map(m => path.resolve(SB, m[1])).filter(f => !SK.test(f));
  const W2 = loadShared(...FILES);
  for (const ow of ['RIDOT', 'AASHTO']) { const P = proj(ow), R = W2.SBDAnalysis.analyzeGirder(P, 0), Mo = W2.SBDDeflectionUI.model(R), q = Mo.ll[0];
    assert.ok(q.pair && q.cs === 1, `${ow}: the model carries the pair`);
    const B = W2.SBDReportData.compute(P, 0, { src: 'analysis' }), Mr = W2.SBDReportBuild.model(B, { detail: 'gov' }), D = Mr.sections.find(s => s.id === 'defl');
    const items = D.subs.find(s => s.id === 'd').items, T = items.find(it => it.type === 'table' && it.caption && /two lane cases/.test(it.caption));
    assert.ok(T, `${ow}: the pair table`); assert.equal(T.rows.length, 2); assert.equal(T.rows[0][4].t, W2.SharedUnits.fmt(q.pair[0].d, 3)); assert.equal(T.rows[1][5].t, `L/${q.pair[1].rq} = ${W2.SharedUnits.fmt(q.pair[1].lim, 3)}`);
    assert.ok(items.some(it => it.type === 'note' && /engineer's decision 2026-12-07/.test(JSON.stringify(it))), `${ow}: the rule note`);
    const doc = W2.SharedReport.build(Mr); assert.equal(doc.unresolved.length, 0, `${ow}: ${JSON.stringify(doc.unresolved.slice(0, 3))}`);
    assert.ok(!/NaN|undefined|\[object/.test(W2.SharedReport.text(doc)), `${ow}: bad text`); }
});

test('DPOV (2026-12-08, engineer: kept as built): an entered L/1000 stricter than the vehicular L/800 governs case 1, and the rule text says so', () => {
  const R = an(proj('RIDOT', { an: { deflLimit: 1000 } })), q = R.lld[0], [c1, c2] = q.pair;
  assert.equal(c1.rq, 1000); assert.equal(c2.rq, 1000); assert.equal(q.own.uR, 1000); assert.equal(q.own.veh, 800);
  const why = AN.pairWhy(q); assert.match(why, /the entered L\/1000 \(stricter than the owner's vehicular limit L\/800, so it is used\)/);
  const R8 = an(proj('RIDOT', { an: { deflLimit: 800 } })); assert.equal(R8.lld[0].pair[0].rq, 800); assert.match(AN.pairWhy(R8.lld[0]), /against the vehicular limit L\/800\./);
});
