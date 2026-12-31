// SBEST (2026-12-03; engineer decision 2026-12-03, GD6: "use the intermediate"): apps/steel-bridge engine/crossframes.js cfDiaChecks / endStiff —
// the end diaphragms at the supports (CFE) get the torsional brace system stiffness check of the intermediate bracing (CF8 / CFD, AASHTO LRFD
// 10th Ed. Art. 6.7.4.2.2, Eqs. 6.7.4.2.2-1, -3, -6, -12): β_T = (1/β_br + 1/β_sec + 1/β_g)⁻¹ ≥ β_T,req, with β_T,req, β_g, D, t_w of the
// intermediate check, β_br = 6EI_x/S (as the intermediate diaphragm), β_sec from the bearing stiffener (a pair: b_s = 2 × plate width).
// Check case: default project, rolled W21x44 diaphragm (Abutment bearing stiffener PL 7 × 7/8, the narrowest type used):
//   β_br = 6(29,000)(826.22)/114.00 = 1,261,070 kip-in/rad
//   β_sec (SBPSB, 2026-12-31, Eq. -12): h_t = (60 + 1.125 − 0.75 − 20.7)/2 = 19.8375, h_b = 19.4625 in; above 3.3(29,000)/19.8375 (60/19.8375)² ×
//   (1.5(19.8375)(0.5625)³/12 + 0.875(2 × 7 = 14)³/12) = 4,824.2(9.1481)(200.525) = 8,849,555; below 9,370,619; in series 4,551,318 (before: 316,352)
//   β_g = 471,577 (intermediate); β_T = (1/1,261,070 + 1/4,551,318 + 1/471,577)⁻¹ = 319,158 ≥ β_T,req = 30,815 (φ_sb = 0.80) → 0.0965, pass
//   (before: 164,621 ≥ 32,869 → 0.200)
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

test('check case W21x44: β_br 1,261,070, β_sec 4,551,318 (bearing stiffener pair, b_s = 14 in), β_T 319,158 ≥ 30,815 (0.0965)', () => {
  const B = FUI.build({ P: dia(M.defaultProject(), 'w'), g: 0 }), S = B.R.SB, e = B.C.find(c => c.id === 'CFE');
  const it = e.items.find(i => i.est); assert.ok(it, 'the new CFE item'); assert.match(it.loc, /^Torsional brace system stiffness at the supports/);
  const T = B.R.DIA.e.est; assert.equal(T.src, 'bs'); assert.equal(T.bs, 7); assert.equal(T.tp, 0.875); assert.equal(T.pair, true); assert.equal(T.bsE, 14); assert.equal(T.deep, false);
  assert.ok(near(T.bbr, 6 * 29000 * B.R.DIA.e.Ix / 114, 1e-6) && near(T.bbr, 1261070, 1), `${T.bbr}`);
  const f = x => 3.3 * 29000 / x * (60 / x) ** 2 * (1.5 * x * 0.5625 ** 3 / 12 + 0.875 * 14 ** 3 / 12); assert.equal(S.Dg, 60); assert.equal(S.tw, 0.5625); assert.ok(near(T.WD.hT, 19.8375, 1e-9) && near(T.WD.hB, 19.4625, 1e-9)); assert.ok(near(T.bsec, 1 / (1 / f(19.8375) + 1 / f(19.4625)), 1e-5) && near(T.bsec, 4551318, 1));
  assert.ok(near(T.bT, 1 / (1 / T.bbr + 1 / T.bsec + 1 / S.bg), 1e-6) && near(T.bT, 319158, 1));
  assert.equal(it.demand, S.bReq, 'the intermediate check\'s β_T,req'); assert.ok(near(S.bReq, 30814.6, 0.1)); assert.equal(it.st, 'pass'); assert.ok(near(it.r, 0.09655, 1e-5)); assert.equal(it.step, 'cf.cfe.bT');
  for (const id of ['cf.cfe.bbr', 'cf.cfe.hT', 'cf.cfe.bsT', 'cf.cfe.hB', 'cf.cfe.bsB', 'cf.cfe.bsec', 'cf.cfe.bT']) assert.ok(B.R.steps.find(t => t.id === id), id);
  assert.match(B.R.steps.find(t => t.id === 'cf.cfe.bsT').sub, /0\.8750\(14\.000\)\^\{3\}/);
  assert.match(e.note, /Torsional bracing at the supports \(engineer decision 2026-12-03: the intermediate check applied, AASHTO LRFD 10th Ed\. Art\. 6\.7\.4\.2\.2/);
});

test('the intermediate check (CFD) with the connection plate; a failing end check fails CFE', () => {
  const B = FUI.build({ P: dia(M.defaultProject(), 'w'), g: 0 }), d = B.C.find(c => c.id === 'CFD').items.find(i => /^Torsional brace system stiffness \(6/.test(i.loc));
  // SBPSB: connection plate 6 × 1/2, one side: β_sec 214,203, β_T = (1/1,261,070 + 1/214,203 + 1/471,577)⁻¹ = 131,892 ≥ 30,815: passes (before 15,527, failed)
  assert.ok(near(d.capacity, 131892, 1)); assert.equal(d.st, 'pass');
  const P = dia(M.defaultProject(), 'w'); P.stiffeners.bearing.types.A.bt = 2; P.stiffeners.bearing.types.B.bt = 2; P.crossframes.dia.eShape = 'C8x11.5';
  const e = FUI.build({ P, g: 0 }).C.find(c => c.id === 'CFE'), it = e.items.find(i => i.est); assert.ok(it);
  // PL 2 in (b_s = 4 in), C8x11.5 end diaphragm: β_br = 49,520, h_t = 26.1875, h_b = 25.8125 in: β_sec 100,700 and 104,986 in series 51,399, β_T = 23,941 < 30,815: 1.287, fails (before 7,810: 4.209)
  assert.ok(near(it.capacity, 23940.72, 0.01) && near(it.r, 1.2871, 1e-4)); assert.equal(it.st, 'fail'); assert.equal(e.status, 'fail');
});

test('the Report: the CFE row and the three worked steps', () => {
  const RB = W.SBDReportData.compute(dia(M.defaultProject(), 'ch'), 0, { want: { frm: true } }), Mo = W.SBDReportBuild.model(RB, { detail: 'all', include: NO });
  const ck = Mo.sections[0].subs.find(s => s.id === 'ck'), rows = ck.items.find(i => i.type === 'table').rows.filter(r => /^CFE /.test(r[0]));
  assert.ok(rows.some(r => /Torsional brace system stiffness at the supports/.test(typeof r[1] === 'string' ? r[1] : (r[1] || {}).t || '')));
});
