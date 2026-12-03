// SBEST (2026-12-03; engineer decision 2026-12-03, GD6: "use the intermediate"): apps/steel-bridge engine/crossframes.js cfDiaChecks / endStiff —
// the end diaphragms at the supports (CFE) get the torsional brace system stiffness check of the intermediate bracing (CF8 / CFD, AASHTO LRFD
// 10th Ed. Art. 6.7.4.2.2, Eqs. 6.7.4.2.2-1, -6, -12): β_T = (1/β_br + 1/β_sec + 1/β_g)⁻¹ ≥ β_T,req, with β_T,req, β_g, h_o, t_w of the
// intermediate check, β_br = 6EI_x/S (as the intermediate diaphragm), β_sec from the bearing stiffener (a pair: b_s = 2 × plate width).
// Check case: default project, rolled W21x44 diaphragm (Abutment bearing stiffener PL 7 × 7/8, the narrowest type used):
//   β_br = 6(29,000)(826.22)/114.00 = 1,261,070 kip-in/rad
//   β_sec = 3.3(29,000)/60.9375 × (1.5(60.9375)(0.5625)³/12 + 0.875(2 × 7 = 14)³/12) = 1,570.46 × (1.3557 + 200.083) = 316,352
//   β_g = 471,577 (intermediate); β_T = (1/1,261,070 + 1/316,352 + 1/471,577)⁻¹ = 164,621 ≥ β_T,req = 32,869 → 0.200, pass
//   Before: no such item in CFE.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const W = loadShared(...['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js', 'ui/splices.js', 'ui/constructibility.js', 'engine/welds.js', 'ui/welds.js',
  'engine/sheets.js', 'ui/deflection.js', 'report/data.js', 'report/builders.js'].map(E)));
const M = W.SBDModel, FUI = W.SBDFramingUI;
const dia = (P, v) => { FUI.ensure(P); FUI.setBrace(P, v); return P; };
const NO = Object.fromEntries(['exec', 'basis', 'sum', 'proj', 'loads', 'an', 'defl', 'sec', 'flex', 'shear', 'fat', 'cn', 'spl', 'wd', 'rt', 'bom', 'sign'].map(k => [k, false]));
const near = (a, b, tol) => Math.abs(a - b) <= tol;

test('check case W21x44: β_br 1,261,070, β_sec 316,352 (bearing stiffener pair, b_s = 14 in), β_T 164,621 ≥ 32,869 (0.200)', () => {
  const B = FUI.build({ P: dia(M.defaultProject(), 'w'), g: 0 }), S = B.R.SB, e = B.C.find(c => c.id === 'CFE');
  const it = e.items.find(i => i.est); assert.ok(it, 'the new CFE item'); assert.match(it.loc, /^Torsional brace system stiffness at the supports/);
  const T = B.R.DIA.e.est; assert.equal(T.src, 'bs'); assert.equal(T.bs, 7); assert.equal(T.tp, 0.875); assert.equal(T.pair, true); assert.equal(T.bsE, 14); assert.equal(T.deep, false);
  assert.ok(near(T.bbr, 6 * 29000 * B.R.DIA.e.Ix / 114, 1e-6) && near(T.bbr, 1261070, 1), `${T.bbr}`);
  const k = 3.3 * 29000 / S.ho, web = 1.5 * S.ho * S.tw ** 3 / 12; assert.equal(S.ho, 60.9375); assert.ok(near(T.bsec, k * (web + 0.875 * 14 ** 3 / 12), 1e-6) && near(T.bsec, 316352, 1));
  assert.ok(near(T.bT, 1 / (1 / T.bbr + 1 / T.bsec + 1 / S.bg), 1e-6) && near(T.bT, 164621, 1));
  assert.equal(it.demand, S.bReq, 'the intermediate check\'s β_T,req'); assert.ok(near(S.bReq, 32869, 1)); assert.equal(it.st, 'pass'); assert.ok(near(it.r, 0.1997, 1e-4)); assert.equal(it.step, 'cf.cfe.bT');
  for (const id of ['cf.cfe.bbr', 'cf.cfe.bsec', 'cf.cfe.bT']) assert.ok(B.R.steps.find(t => t.id === id), id);
  assert.match(B.R.steps.find(t => t.id === 'cf.cfe.bsec').sub, /0\.8750\(14\.000\)\^\{3\}/);
  assert.match(e.note, /Torsional bracing at the supports \(engineer decision 2026-12-03: the intermediate check applied, AASHTO LRFD 10th Ed\. Art\. 6\.7\.4\.2\.2/);
});

test('the intermediate check (CFD) is unchanged; a failing end check fails CFE', () => {
  const B = FUI.build({ P: dia(M.defaultProject(), 'w'), g: 0 }), d = B.C.find(c => c.id === 'CFD').items.find(i => /^Torsional brace system stiffness \(6/.test(i.loc));
  assert.ok(near(d.capacity, 15527, 1)); assert.equal(d.st, 'fail');
  const P = dia(M.defaultProject(), 'w'); P.stiffeners.bearing.types.A.bt = 2; P.stiffeners.bearing.types.B.bt = 2; P.crossframes.dia.eShape = 'C8x11.5';
  const e = FUI.build({ P, g: 0 }).C.find(c => c.id === 'CFE'), it = e.items.find(i => i.est); assert.ok(it);
  // PL 2 in (b_s = 4 in), C8x11.5 end diaphragm: β_br = 49,520, β_sec = 9,458, β_T = 7,810 < 32,869: 4.209, fails
  assert.ok(near(it.capacity, 7809.68, 0.01) && near(it.r, 4.2087, 1e-4)); assert.equal(it.st, 'fail'); assert.equal(e.status, 'fail');
});

test('the Report: the CFE row and the three worked steps', () => {
  const RB = W.SBDReportData.compute(dia(M.defaultProject(), 'ch'), 0, { want: { frm: true } }), Mo = W.SBDReportBuild.model(RB, { detail: 'all', include: NO });
  const ck = Mo.sections[0].subs.find(s => s.id === 'ck'), rows = ck.items.find(i => i.type === 'table').rows.filter(r => /^CFE /.test(r[0]));
  assert.ok(rows.some(r => /Torsional brace system stiffness at the supports/.test(typeof r[1] === 'string' ? r[1] : (r[1] || {}).t || '')));
});
