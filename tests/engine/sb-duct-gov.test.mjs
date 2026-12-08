// DUCT (engineer's report 2026-12-01): Steel Bridge (apps/steel-bridge), Flexure: where the ductility check GS5 (D_p ≤ 0.42D_t, AASHTO LRFD
// 10th Ed. Eq. 6.10.7.3-1) governs, the location shown was the FIRST station of the span (x = 0.01 ft, M_u = 2.5 kip-ft): D_p/0.42D_t is the
// same at every location of a prismatic segment, and every "governing location" choice kept the first of equal ratios. Display only: a tie
// is now broken by the next ratio of the same limit state (engine/flexure.js rowCmp), so the location shown is where the moment check GS6 is
// largest, with its M_u. No ratio, check, capacity or demand changes.
// Made-up bridge: the app's built-in example with its positive-moment segments (0-88, 128-232, 272-360 ft) given a 42 in web and a
// 22 × 3 in bottom flange (compact, ductility NG).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const FILES = ['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'engine/welds.js', 'engine/autodesign.js', 'ui/sub.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js',
  'ui/splices.js', 'ui/constructibility.js', 'ui/welds.js', 'ui/factored.js', 'report/data.js', 'report/builders.js', 'report/summary.js'].map(E));
const W = loadShared(...FILES);
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
const madeUp = () => { const P = W.SBDModel.defaultProject(); P.girders[0].segments.forEach((s, i) => { if (i % 2 === 0) Object.assign(s, { D: 42, botB: 22, botT: 3 }); }); return P; };
let FX = null; const fx = () => FX || (FX = W.SBDFlexureUI.build({ P: madeUp(), g: 0, src: 'analysis', method: 'auto' }));

test('DUCT: ductility NG, compact; the governing location is the largest moment check, hand check at x = 43.00 ft', () => {
  const F = fx(); assert.ok(!F.err, F.err);
  const r = F.rows.find(q => Math.abs(q.x - 43) < 1e-6); assert.ok(r && r.pos && r.p7 && r.compact, 'compact positive flexure');
  // D_t = t_s + haunch + t_t + D + t_b = 8 + 2 + 0.75 + 42 + 3 = 55.75 in; D_p = 24.625 in (pl.pos)
  near(r.Dt, 55.75, 1e-9, 'D_t'); near(r.Dp, 24.6247, 1e-4, 'D_p');
  // GS5 (DUCT-Q2: D_t = d + t_s = 45.75 + 8 = 53.75 in, haunch neglected, C6.10.7.3): 24.625 ≤ 0.42(53.75) = 22.575 in: NG, ratio 1.0908
  // (the same at every location of the segment; before DUCT-Q2 0.42(55.75) = 23.415, 1.0517)
  const c5 = r.checks.find(c => c.id === 'GS5'); near(r.DtD, 53.75, 1e-9, 'D_t, GS5'); near(c5.capacity, 22.575, 1e-9, '0.42D_t'); near(c5.ratio, 1.0908, 1e-4, 'GS5'); assert.equal(c5.ok, false);
  // M_u = 1.25(1112.25) + 1.25(191.35) + 1.50(158.49) + 1.75(1894.12) = 1390.31 + 239.19 + 237.73 + 3314.71 = 5181.94 kip-ft
  near(1.25 * r.MDC1 + 1.25 * r.MDC2 + 1.5 * r.MDW + 1.75 * r.MLL, r.Mu, 1e-6, 'M_u by hand'); near(r.Mu, 5181.94, 0.01, 'M_u');
  // M_n = M_p(1.07 − 0.7D_p/D_t) = 15341.45(1.07 − 0.7(24.625)/55.75) = 15341.45(0.76081) = 11671.95 kip-ft (Eq. 6.10.7.1.2-2); GS6 0.444
  near(r.Mn, r.pl.Mp * (1.07 - 0.7 * r.Dp / r.Dt), 1e-6, 'M_n'); near(r.Mn, 11671.95, 0.01, 'M_n');
  const c6 = r.checks.find(c => c.id === 'GS6'); near(c6.demand, r.Mu, 1e-9, 'GS6 demand = M_u (f_ℓ = 0)'); near(c6.ratio, 0.4440, 1e-4, 'GS6');
  // the moment check is worked at this location with this M_u
  const st = id => r.steps.find(s => s.id === id); assert.ok(st('fx.duct.ok') && st('fx.Mn0') && st('fx.mn.ok') && st('fx.Mu'));
  near(st('fx.Mu').value, r.Mu, 1e-9, 'step fx.Mu');
  // the girder's governing location: GS5 1.0908 (the ratio is not changed by DUCT), at a midspan location (x = 317.00 ft, M_u 5182.88), not
  // x = 0.01 ft (M_u = 2.45 kip-ft) as before
  assert.equal(F.gov.gov.id, 'GS5'); near(F.gov.gov.ratio, c5.ratio, 1e-12, 'ratio unchanged');
  near(F.gov.x, 317, 1e-9, 'girder governing x'); near(F.gov.Mu, 5182.88, 0.01, 'its M_u');
  const g6 = Math.max(...F.rows.filter(q => q.pos).map(q => q.checks.find(c => c.id === 'GS6').ratio)); near(F.gov.checks.find(c => c.id === 'GS6').ratio, g6, 1e-12, 'the largest GS6');
  // the location at x = 0.01 ft is still a row with the same GS5 ratio and its own (small) M_u: no check changes
  const r0 = F.rows.find(q => Math.abs(q.x - 0.01) < 1e-6); near(r0.Mu, 2.45, 0.01, 'x = 0.01'); near(r0.checks.find(c => c.id === 'GS5').ratio, c5.ratio, 1e-12, 'GS5 there');
  // the Analysis tab's factored Strength I moment at x = 43 ft is the same M_u
  const P2 = madeUp(), R = W.SBDAnalysis.analyzeGirder(P2, 0), FD = W.SBDFactoredUI.compute(P2, 0, R, { flex: F });
  const i = FD.M.x.findIndex(v => Math.abs(v - 43) < 1e-6); near(FD.M.max[i], r.Mu, 1e-9, 'Analysis tab M_u,max');
});

test('DUCT: rowCmp: a tie goes to the next ratio of the same limit state; no tie, or a tie at NaN / ∞: unchanged', () => {
  const FXE = W.SBDFlexure, c = (id, ratio) => ({ id, ratio, inUse: true });
  const a = { gov: c('GS5', 1.05), checks: [c('GS5', 1.05), c('GS6', 0.44), c('GS12', 0.30)] }, b = { gov: c('GS5', 1.05), checks: [c('GS5', 1.05), c('GS6', 0.10), c('GS12', 0.50)] };
  assert.ok(FXE.rowCmp(a, b) > 0, 'Strength I GS6 decides before Service II'); assert.ok(FXE.rowCmp(b, a) < 0); assert.equal(FXE.rowCmp(a, a), 0);
  assert.ok(FXE.rowCmp(b, a, q => q.id === 'GS12') > 0, 'pick');
  const n = { gov: c('GS5', 1.06), checks: [c('GS5', 1.06)] }; assert.ok(FXE.rowCmp(n, a) > 0, 'a larger governing ratio wins');
  const inf = (x2) => ({ gov: c('GS7', NaN), checks: [c('GS7', NaN), c('GS8', x2)] }); assert.equal(FXE.rowCmp(inf(0.9), inf(0.5)), 0, 'a tie at NaN / ∞ (SB2-R2): left as before');
  const na = { gov: c('GS5', 1.05), checks: [c('GS5', 1.05), { id: 'GS6', na: 'n/a', inUse: false, ratio: NaN }] }; assert.ok(FXE.rowCmp(a, na) > 0, 'n/a checks are left out');
});

test('DUCT: Report (governing location per span, Executive summary) and Summary cell: the midspan locations', () => {
  const P = madeUp(), B = W.SBDReportData.compute(P, 0, { src: 'analysis' }), M = W.SBDReportBuild.model(B, { detail: 'gov' }), txt = W.SharedReport.text(W.SharedReport.build(M));
  const tb = txt.slice(txt.indexOf('Governing location of each span and region'));
  const pos = [...tb.matchAll(/^x = ([\d.]+) ft \| [\d.]+ \| positive \|[^|]*\| GS5 Ductility/gm)].map(m => +m[1]);
  assert.deepEqual(pos, [43, 180, 317], 'span 1, 2, 3 (before: 0.01, 142.00, 282.00)');
  assert.match(txt, /Flexure, Strength I, positive moment \(M\+\) \| GS5 Ductility, D_p ≤ 0\.42D_t \| [^|]*\| x = 317\.00 ft \| 1\.091/);
  assert.match(txt, /M_u \/ M_s: 5181\.9 \//, 'the worked M_u at x = 43.00 ft');
  const SM = W.SBDSummary, cell = SM.cells(P, 0, { flex: SM.run(P, 0, 'flex') }).cells.flexStr;
  assert.equal(cell.loc, 'x = 317.00 ft'); assert.equal(cell.step, 'fx.duct.ok'); near(cell.r, 1.0908, 1e-4, 'Summary ratio');
});

test('DUCT-Q1/Q2 (engineer 2026-12-01): GS5 D_t without the haunch; GS6 kept with a note where GS5 fails; hand checks and a verdict change', () => {
  // built-in project, x = 43.00 ft: d = 1.125 + 60 + 0.75 = 61.875 in; D_t (GS5) = d + t_s = 61.875 + 8 = 69.875 in (with the 2 in haunch: 71.875, still used by M_n);
  // D_p = 10.054 in; 10.054 ≤ 0.42(69.875) = 29.348 in: OK, ratio 0.3426 (before 0.42(71.875) = 30.188, 0.3331)
  const B = W.SBDFlexureUI.build({ P: W.SBDModel.defaultProject(), g: 0, src: 'analysis', method: 'auto' }), r = B.rows.find(q => Math.abs(q.x - 43) < 1e-6);
  near(r.d, 61.875, 1e-9, 'd'); near(r.DtD, 69.875, 1e-9, 'D_t, GS5'); near(r.Dt, 71.875, 1e-9, 'D_t with the haunch');
  const c5 = r.checks.find(c => c.id === 'GS5'), c6 = r.checks.find(c => c.id === 'GS6');
  near(c5.capacity, 29.3475, 1e-9, '0.42D_t'); near(c5.ratio, 0.3426, 1e-4, 'ratio'); assert.equal(c5.ok, true);
  near(r.Mn0, r.pl.Mp * (1.07 - 0.7 * r.Dp / 71.875), 1e-9, 'M_n keeps D_t with the haunch'); assert.equal(c6.note, undefined, 'no note while ductility passes');
  const st = id => r.steps.find(s => s.id === id), ln = id => W.SharedSteps.line(st(id), false);
  assert.equal(ln('fx.DtD'), 'D_t = d + t_s = 61.875 + 8.000 = 69.875 in'); assert.match(st('fx.DtD').ref, /Art\. 6\.10\.7\.3, C6\.10\.7\.3/); assert.match(ln('fx.duct.ok'), /0\.42\(69\.875\) = 29\.348/);
  assert.ok(B.rows.filter(q => q.p7 && !q.below).every(q => q.checks.find(c => c.id === 'GS5').ok), 'built-in: no verdict change');
  // GS5 fails (the made-up bridge): GS6 kept, with the note on the check row and on fx.Mn0 and fx.mn.ok
  const F = fx(), q = F.rows.find(x => Math.abs(x.x - 43) < 1e-6), g6 = q.checks.find(c => c.id === 'GS6');
  assert.ok(g6.inUse && isFinite(g6.ratio), 'GS6 still checked'); assert.match(g6.note, /^Eq\. 6\.10\.7\.1\.2-2 is calibrated only up to the ductility limit of Art\. 6\.10\.7\.3 \(C6\.10\.7\.1\.2\); ductility is NG, so this M_n is for information\.$/);
  ['fx.Mn0', 'fx.mn.ok'].forEach(id => assert.equal(q.steps.find(s => s.id === id).note, g6.note, id));
  assert.equal(q.checks.find(c => c.id === 'GS5').ok, false, 'ductility its own NG');
  // verdict change: bottom flange 22 × 2.90625 in: D_p = 22.791 in; before ≤ 0.42(55.656) = 23.376 OK (0.9750); now ≤ 0.42(53.656) = 22.536 NG (1.0113)
  const P = W.SBDModel.defaultProject(); P.girders[0].segments.forEach((s, i) => { if (i % 2 === 0) Object.assign(s, { D: 42, botB: 22, botT: 2.90625 }); });
  const V = W.SBDFlexureUI.build({ P, g: 0, src: 'analysis', method: 'auto' }), v = V.rows.find(x => Math.abs(x.x - 43) < 1e-6), v5 = v.checks.find(c => c.id === 'GS5');
  near(v.Dp, 22.7913, 1e-4, 'D_p'); near(v.Dt, 55.65625, 1e-9, 'D_t'); near(v.DtD, 53.65625, 1e-9, 'D_t, GS5'); near(v5.ratio, 1.0113, 1e-4, 'GS5 now'); near(v.Dp / (0.42 * v.Dt), 0.9750, 1e-4, 'before');
  assert.equal(v5.ok, false); assert.ok(V.gov.gov.ratio >= v5.ratio);
  // SBLTB (2026-12-08, F_yr of LTB 0.5F_yc): the girder's governing item is now GS7 at a pier (it was GS5 here); GS5 is still NG
  assert.equal(V.gov.gov.id, 'GS7');
});
