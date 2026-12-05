// SBPAIR (2026-12-03; engineer decision 2026-12-03, ENGINEER_CHECKS GD10): apps/steel-bridge engine/crossframes.js compute — connection plates
// used as a pair (the Transverse stiffeners connection-plate type with Sides = 2) take b_s = 2 × the plate width in the web distortional
// stiffness β_sec (AASHTO LRFD 10th Ed. Eq. 6.7.4.2.2-12): β_sec = 3.3E/h_o (1.5h_o t_w³/12 + t_s b_s³/12). One plate: as before.
// Check case (three types 30 / 36 / 42, Mid girder; connection plate Type B 6 × 1/2 in): h_o = 36.9375 in, t_w = 0.5625 in;
//   3.3(29,000)/36.9375 = 2,590.86; web term 1.5(36.9375)(0.5625)³/12 = 0.8218 in³.
//   One plate:  b_s = 6:  0.5(6)³/12 = 9.000   → β_sec = 2,590.86 × 9.8218 = 25,447 kip-in/rad (as before).
//   Pair:       b_s = 12: 0.5(12)³/12 = 72.000 → β_sec = 2,590.86 × 72.8218 = 188,671 kip-in/rad (before: 25,447).
//   β_T = (1/β_br + 1/β_sec + 1/β_g)⁻¹ with β_br = 297,374, β_g = 199,693: one plate 20,978; pair 73,149 (before 20,978).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const W = loadShared(...['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js', 'ui/splices.js', 'ui/constructibility.js', 'engine/welds.js', 'ui/welds.js',
  'engine/sheets.js', 'ui/deflection.js', 'report/data.js', 'report/builders.js'].map(E)));
const M = W.SBDModel, CF = W.SBDCrossframes, FUI = W.SBDFramingUI;
const setD = (P, gi, D) => P.girders[gi].segments.forEach(s => { s.D = D; });
const three = sides => { const P = M.newProject(); P.xs.nb = 6; P.xs.bays = [9.5, 9.5, 9.5, 9.5, 9.5];
  M.setLines(P, 1, [0, 5]); M.setLines(P, 0, [1, 4]); P.girders[0].label = 'Mid'; setD(P, 1, 30); setD(P, 0, 36);
  const c = M.addType(P, 0, { label: 'Core', lines: [2, 3] }); setD(P, c, 42); P.stiffeners.transverse.types.B.sides = sides; return P; };
const SBof = P => { const I = CF.inputsOf(P, { gi: 0 }); return CF.compute(I.p, CF.envOf(P)); };

test('check case: one plate β_sec = 25,447 (as before); a pair β_sec = 188,671 with b_s = 2 × 6 = 12 in', () => {
  const R1 = SBof(three('1')), R2 = SBof(three('2')), a = R1.SB, b = R2.SB;
  assert.equal(a.pair, false); assert.equal(a.bsE, 6); assert.ok(Math.abs(a.bsec - 25446.83) < 0.01, `${a.bsec}`);
  assert.equal(b.pair, true); assert.equal(b.bs, 6); assert.equal(b.bsE, 12); assert.ok(Math.abs(b.bsec - 188671.20) < 0.01, `${b.bsec}`);
  const k = 3.3 * 29000 / 36.9375, web = 1.5 * 36.9375 * 0.5625 ** 3 / 12; assert.ok(Math.abs(b.bsec - k * (web + 0.5 * 12 ** 3 / 12)) < 1e-6);
  assert.ok(Math.abs(a.bT - 20978.40) < 0.01 && Math.abs(b.bT - 73149.18) < 0.01, `${a.bT} ${b.bT}`);
  const s2 = R2.steps.find(s => s.id === 'cf.sb.bsec'); assert.match(s2.sub, /0\.5000\(12\.000\)\^\{3\}/); assert.match(s2.note, /pair, one on each side of the web: b_s = 2 × 6\.000 = 12\.000 in/); assert.match(s2.ref, /Eq\. 6\.7\.4\.2\.2-12/);
  const s1 = R1.steps.find(s => s.id === 'cf.sb.bsec'); assert.match(s1.sub, /0\.5000\(6\.000\)\^\{3\}/); assert.match(s1.note, /One plate/);
});

test('the Mid girder with the analysis (β_T,req = 31,420): CF8 fails with one plate (as before), passes with the pair', () => {
  const c1 = FUI.build({ P: three('1'), g: 0 }).C.find(q => q.id === 'CF8'), c2 = FUI.build({ P: three('2'), g: 0 }).C.find(q => q.id === 'CF8');
  assert.equal(c1.status, 'fail'); assert.ok(Math.abs(c1.items[1].r - 31420 / 25447) < 5e-4);
  const T2 = c2.items[3]; assert.equal(T2.loc, 'System, β_T'); assert.equal(c2.status, 'pass'); assert.ok(Math.abs(c2.items[1].r - c1.items[1].r * 25446.83 / 188671.20) < 1e-6);
});

test('the default project (bracing ≥ 0.8 D: β_sec infinite) and a pair: unchanged', () => {
  const P = M.defaultProject(), Q = M.defaultProject(); if (Q.stiffeners && Q.stiffeners.transverse) Object.values(Q.stiffeners.transverse.types).forEach(t => { if (t.role === 'cp') t.sides = '2'; });
  const a = SBof(P).SB, b = SBof(Q).SB; assert.ok(a.deep, "the default project: d_br ≥ 0.8 D"); assert.equal(a.bsec, Infinity); assert.equal(b.bsec, Infinity); assert.equal(b.bT, a.bT);
});
