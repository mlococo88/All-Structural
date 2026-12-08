// SBGF (2026-12-03; engineer decision 2026-12-03): apps/steel-bridge engine/crossframes.js cfTypeRec — with two or more bay depth groups
// (CF10 recommends a section per group, TR.grp), the ONE default section CF10 also returns (TR.ch, TR.w: the Shape the Intermediate bracing
// switch puts in, ui/framing.js setBrace) obeys the fit d ≤ D_0 − c of every group, as with one group (SB-25 / SB-27): the lightest channel /
// first W with d_req ≤ d ≤ the least (D_0 − c), else the nearest (the deepest that fits). Before: d_req with no upper limit (kept as TR.ch0 / TR.w0).
// The sections per group are unchanged.
// Check case (three types on 6 lines, 9.5 ft bays: Exterior D = 30 in on G1 / G6, Mid 36 in on G2 / G5, Core 42 in on G3 / G4; flanges of a new project, d = D + 1.88 in):
//   d_req = 0.75 × 43.88 = 32.91 in (governing bay, the deeper girder Core); groups: G1–G2, G5–G6 (D_0 = 30), G2–G3, G4–G5 (36), G3–G4 (42).
//   c = 2 in (default): least D_0 − c = 30 − 2 = 28.00 in; no W with 32.91 ≤ d ≤ 28.00; nearest W27x84 (d = 26.70 in, 6.21 in short);
//                       before: W36x135 (d = 35.60 in > 28.00 in: does not fit G1–G2, G5–G6).
//   c = 0:              least D_0 − c = 30.00 in; nearest W30x99 (29.70 in, 3.21 in short); before W36x135 (35.60 > 30.00).
//   Channel: before none (no channel ≥ 32.91 in); after MC18x42.7 (the deepest channel that fits, as nearOf names with one group).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = p => path.join(ROOT, 'apps/steel-bridge', p);
const W = loadShared('units.js', 'steps.js', 'lldf.js', 'vehicles.js', 'moving-load.js', ...['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js', 'engine/lldf.js', 'engine/loads.js',
  'engine/analysis.js', 'engine/framing.js', 'engine/crossframes.js', 'ui/framing.js'].map(E));
const M = W.SBDModel, CF = W.SBDCrossframes;
const setD = (P, gi, D) => P.girders[gi].segments.forEach(s => { s.D = D; });
const three = (De, Dm, Dc) => { const P = M.newProject(); P.xs.nb = 6; P.xs.bays = [9.5, 9.5, 9.5, 9.5, 9.5];
  M.setLines(P, 1, [0, 5]); M.setLines(P, 0, [1, 4]); P.girders[0].label = 'Mid'; setD(P, 1, De); setD(P, 0, Dm);
  const c = M.addType(P, 0, { label: 'Core', lines: [2, 3] }); setD(P, c, Dc); return P; };
const rec = P => { const I = CF.inputsOf(P, { gi: 0 }), Env = CF.envOf(P); return { I, Env, TR: CF.cfTypeRec(I.p, Env) }; };
const dOf = n => (CF.CF_DIA.find(s => s[0] === n) || CF.CF_CH.find(s => s[0] === n))[1];

test('check case c = 2 in: the default W27x84 fits every group (was W36x135); the sections per group unchanged', () => {
  const { TR } = rec(three(30, 36, 42));
  assert.ok(TR.grp && TR.grp.length === 3); assert.ok(Math.abs(TR.req - 32.91) < 1e-9);
  assert.equal(TR.w0, 'W36x135', 'before: no fit limit'); assert.ok(dOf(TR.w0) > 28);
  assert.equal(TR.gfit.lim, 28); assert.equal(TR.gfit.D0, 30); assert.equal(TR.gfit.clr, 2);
  assert.equal(TR.w, 'W27x84'); assert.equal(TR.ch, 'MC18x42.7'); assert.ok(TR.gnear && Math.abs(TR.gnear.short - 6.21) < 1e-9);
  for (const g of TR.grp) { if (TR.w) assert.ok(dOf(TR.w) <= g.lim + 1e-9, `fits ${g.bays}`); if (TR.ch) assert.ok(dOf(TR.ch) <= g.lim + 1e-9); }
  assert.equal(JSON.stringify(TR.grp.map(g => g.w && g.w[0])), JSON.stringify(['W27x84', 'W33x118', 'W36x135']), 'per group: as before');
  assert.match(TR.rec, /^by bay depth/, 'CF10 text unchanged');
});

test('check case c = 0: W30x99 (was W36x135); the step names the default and the old one section', () => {
  const P = three(30, 36, 42); P.crossframes.dia.clr = 0; const { I, Env, TR } = rec(P);
  assert.equal(TR.w, 'W30x99'); assert.equal(TR.w0, 'W36x135'); assert.equal(TR.gfit.lim, 30); assert.ok(Math.abs(TR.gnear.short - 3.21) < 1e-9);
  const R = CF.compute(I.p, Env), st = R.steps.find(s => s.id === 'cf.type');
  assert.match(st.note, /One section for every bay: rolled W30x99 \(d = 29\.70 in\): the NEAREST section/);
  assert.match(st.note, /fits every bay depth group, d ≤ the least D_0 − c = 30\.00 − 0\.00 = 30\.00 in \(G1–G2, G5–G6; engineer decision 2026-12-03, SBGF\)/);
  assert.match(st.note, /One section does not fit every bay \(W36x135, d = 35\.60 in, does not fit/);
  const c10 = CF.checks(R).find(c => c.id === 'CF10'); assert.match(c10.note, /the one default section .* fits every group, d ≤ the least D_0 − c = 30\.00 in: channel MC18x42\.7 or rolled W30x99 \(the nearest, FAILS the depth requirement, SB-27\) \(engineer decision 2026-12-03\)/);
});

test('one section meets d_req and fits every group: no groups, that section, as before', () => {
  // Exterior 30, Mid 30, Core 36, c = 0: d_req = 0.75 × 37.88 = 28.41; recGroups: W30x99 (29.70) fits D_0 = 30 → one section, no groups (as before)
  const P = three(30, 30, 36); P.crossframes.dia.clr = 0; const { TR } = rec(P); assert.ok(!TR.grp); assert.equal(TR.w, 'W30x99');
});

test('one bay depth group and projects saved before girder types: unchanged (no gfit)', () => {
  for (const P of [M.defaultProject(), M.newProject(), three(36, 36, 36)]) { const { TR } = rec(P); assert.ok(!TR.grp); assert.equal(TR.gfit, null); assert.equal(TR.gnear, null); }
});

test('the Intermediate bracing switch: the per-group shapes and the main Shape as before (SBSP)', () => {
  const P = three(30, 36, 42); P.crossframes.dia.on = 'no'; W.SBDFramingUI.setBrace(P, 'w');
  assert.equal(JSON.stringify(P.crossframes.dia.grp), JSON.stringify({ 2: 'W36x135', '0,4': 'W27x84', '1,3': 'W33x118' })); assert.equal(P.crossframes.dia.shape, 'W33x118');
});
