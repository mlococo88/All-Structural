// SBPAIR (2026-12-03; engineer decision 2026-12-03, ENGINEER_CHECKS GD10): apps/steel-bridge engine/crossframes.js compute — connection plates
// used as a pair (the Transverse stiffeners connection-plate type with Sides = 2) take b_s = 2 × the plate width in the web distortional
// stiffness β_sec (AASHTO LRFD 10th Ed. Eq. 6.7.4.2.2-12): β_sec,i = 3.3E/h_i (D/h_i)² (1.5h_i t_w³/12 + t_s b_s³/12)
// for the web above and below the brace, in series (SBPSB, 2026-12-31; before: one term over h_o).
// Check case (three types 30 / 36 / 42, Mid girder; connection plate Type B 6 × 1/2 in): D = 36, t_c = 0.75, t_t = 1.125, t_w = 0.5625 in; the frame h = 23 in:
//   h_t = (36 + 1.125 − 0.75 − 23)/2 = 6.6875 in, h_b = 6.3125 in; web terms 1.5h_i(0.5625)³/12 = 0.1488 and 0.1404 in³;
//   3.3(29,000)/h_i (36/h_i)² = 414,692 (above), 493,072 (below).
//   One plate:  b_s = 6:  0.5(6)³/12 = 9.000   → 414,692(9.1488) = 3,793,925 and 493,072(9.1404) = 4,506,918: β_sec = 2,059,900 kip-in/rad (before SBPSB 25,447).
//   Pair:       b_s = 12: 0.5(12)³/12 = 72.000 → 29,919,514 and 35,570,628: β_sec = 16,250,628 kip-in/rad (before SBPSB 188,671).
//   β_T = (1/β_br + 1/β_sec + 1/β_g)⁻¹ with β_br = 297,374, β_g = 199,693: one plate 112,919; pair 118,596 (before SBPSB 20,978 and 73,149).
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

test('check case: one plate β_sec = 2,059,900; a pair β_sec = 16,250,628 with b_s = 2 × 6 = 12 in', () => {
  const R1 = SBof(three('1')), R2 = SBof(three('2')), a = R1.SB, b = R2.SB;
  assert.equal(a.pair, false); assert.equal(a.bsE, 6); assert.ok(Math.abs(a.bsec - 2059900.21) < 0.01, `${a.bsec}`);
  assert.equal(b.pair, true); assert.equal(b.bs, 6); assert.equal(b.bsE, 12); assert.ok(Math.abs(b.bsec - 16250627.54) < 0.01, `${b.bsec}`);
  const f = (x, bs) => 3.3 * 29000 / x * (36 / x) ** 2 * (1.5 * x * 0.5625 ** 3 / 12 + 0.5 * bs ** 3 / 12), ser = bs => 1 / (1 / f(6.6875, bs) + 1 / f(6.3125, bs)); assert.ok(Math.abs(a.bsec - ser(6)) < 1e-3 && Math.abs(b.bsec - ser(12)) < 1e-3);
  assert.ok(Math.abs(a.bT - 112918.71) < 0.01 && Math.abs(b.bT - 118595.77) < 0.01, `${a.bT} ${b.bT}`);
  const s2 = R2.steps.find(s => s.id === 'cf.sb.bsec'), t2 = R2.steps.find(s => s.id === 'cf.sb.bsT'); assert.match(t2.sub, /0\.5000\(12\.000\)\^\{3\}/); assert.match(s2.note, /pair, one on each side of the web: b_s = 2 × 6\.000 = 12\.000 in/); assert.match(t2.ref, /Eq\. 6\.7\.4\.2\.2-12/);
  const s1 = R1.steps.find(s => s.id === 'cf.sb.bsec'); assert.match(R1.steps.find(s => s.id === 'cf.sb.bsT').sub, /0\.5000\(6\.000\)\^\{3\}/); assert.match(s1.note, /One plate/);
});

test('the Mid girder with the analysis (β_T,req = 29,461): CF8 passes with one plate and with the pair', () => {
  const c1 = FUI.build({ P: three('1'), g: 0 }).C.find(q => q.id === 'CF8'), c2 = FUI.build({ P: three('2'), g: 0 }).C.find(q => q.id === 'CF8');
  // SBPSB: before, one plate failed: β_sec 25,447 < β_T,req 31,420 (3.6/0.75), β_T 20,978. Now 3.6/0.80 and Eq. -12: 29,461/112,919 = 0.261
  assert.equal(c1.status, 'pass'); assert.ok(Math.abs(c1.items[1].r - 29460.66 / 2059900.21) < 1e-6); assert.ok(Math.abs(c1.items[3].r - 0.2609) < 1e-4);
  const T2 = c2.items[3]; assert.equal(T2.loc, 'System, β_T'); assert.equal(c2.status, 'pass'); assert.ok(Math.abs(c2.items[1].r - c1.items[1].r * 2059900.21 / 16250627.54) < 1e-9);
});

test('the default project (bracing ≥ 0.8 of the girder depth: β_sec infinite) and a pair: unchanged', () => {
  const P = M.defaultProject(), Q = M.defaultProject(); if (Q.stiffeners && Q.stiffeners.transverse) Object.values(Q.stiffeners.transverse.types).forEach(t => { if (t.role === 'cp') t.sides = '2'; });
  const a = SBof(P).SB, b = SBof(Q).SB; assert.ok(a.deep, "the default project: d_br ≥ 0.8 of the girder depth"); assert.equal(a.bsec, Infinity); assert.equal(b.bsec, Infinity); assert.equal(b.bT, a.bT);
});
