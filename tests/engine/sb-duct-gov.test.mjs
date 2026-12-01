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
  // GS5: D_p ≤ 0.42D_t: 24.625 ≤ 0.42(55.75) = 23.415 in: NG, ratio 1.0517 (the same at every location of the segment)
  const c5 = r.checks.find(c => c.id === 'GS5'); near(c5.capacity, 23.415, 1e-9, '0.42D_t'); near(c5.ratio, 1.0517, 1e-4, 'GS5'); assert.equal(c5.ok, false);
  // M_u = 1.25(1112.25) + 1.25(191.35) + 1.50(158.49) + 1.75(1894.12) = 1390.31 + 239.19 + 237.73 + 3314.71 = 5181.94 kip-ft
  near(1.25 * r.MDC1 + 1.25 * r.MDC2 + 1.5 * r.MDW + 1.75 * r.MLL, r.Mu, 1e-6, 'M_u by hand'); near(r.Mu, 5181.94, 0.01, 'M_u');
  // M_n = M_p(1.07 − 0.7D_p/D_t) = 15341.45(1.07 − 0.7(24.625)/55.75) = 15341.45(0.76081) = 11671.95 kip-ft (Eq. 6.10.7.1.2-2); GS6 0.444
  near(r.Mn, r.pl.Mp * (1.07 - 0.7 * r.Dp / r.Dt), 1e-6, 'M_n'); near(r.Mn, 11671.95, 0.01, 'M_n');
  const c6 = r.checks.find(c => c.id === 'GS6'); near(c6.demand, r.Mu, 1e-9, 'GS6 demand = M_u (f_ℓ = 0)'); near(c6.ratio, 0.4440, 1e-4, 'GS6');
  // the moment check is worked at this location with this M_u
  const st = id => r.steps.find(s => s.id === id); assert.ok(st('fx.duct.ok') && st('fx.Mn0') && st('fx.mn.ok') && st('fx.Mu'));
  near(st('fx.Mu').value, r.Mu, 1e-9, 'step fx.Mu');
  // the girder's governing location: GS5 1.0517 as before (the ratio is unchanged), at a midspan location (x = 317.00 ft, M_u 5182.88), not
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
  assert.match(txt, /Flexure, Strength I, positive moment \(M\+\) \| GS5 Ductility, D_p ≤ 0\.42D_t \| [^|]*\| x = 317\.00 ft \| 1\.052/);
  assert.match(txt, /M_u \/ M_s: 5181\.9 \//, 'the worked M_u at x = 43.00 ft');
  const SM = W.SBDSummary, cell = SM.cells(P, 0, { flex: SM.run(P, 0, 'flex') }).cells.flexStr;
  assert.equal(cell.loc, 'x = 317.00 ft'); assert.equal(cell.step, 'fx.duct.ok'); near(cell.r, 1.0517, 1e-4, 'Summary ratio');
});
