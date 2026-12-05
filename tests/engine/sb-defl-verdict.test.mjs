// Steel Bridge (apps/steel-bridge), SBDLV (engineer 2026-12-03): the live load deflection check SA3 in the verdict. With no owner rule that
// mandates the LL deflection limit (AASHTO; CTDOT has no 'defl.ll' rule in engine/owners.js), the L/… of AASHTO LRFD 10th Ed. Art. 2.5.2.6.2
// is an optional criterion: a deflection over it is information, REVIEW in the verdict (engine status 'review'), not FAIL. An owner rule
// that mandates the limit (RIDOT BDM 2.4.2.6, MassDOT 3.5.6.1): FAIL as before. Made-up bridges: the app's built-in example.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const FILES = ['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/proportions.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js', 'ui/splices.js', 'ui/constructibility.js', 'engine/welds.js', 'ui/welds.js',
  'report/data.js', 'report/builders.js', 'report/summary.js'].map(E));
const W = loadShared(...FILES);
W.SBDReportData.install();
const S = W.SBDSummary, near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
const proj = (owner, f) => { const P = W.SBDModel.defaultProject(); P.ownerRules = { owner, eta: {} }; if (f) f(P); return P; };
const sumOf = P => { const part = S.run(P, 0, 'an'); assert.ok(!Object.keys(part.err || {}).length, JSON.stringify(part.err)); const G = S.cells(P, 0, { an: part }); return { G, part, ov: S.overall(P, [G]) }; };

test('SBDLV: AASHTO (no owner rule), entered L/3000: span 2 Δ_LL 0.711 in > 0.560 in is REVIEW, not FAIL (before: FAIL)', () => {
  const P = proj('AASHTO', Q => { Q.analysis = { ...(Q.analysis || {}), deflLimit: 3000 }; }), R = W.SBDAnalysis.analyzeGirder(P, 0);
  // span 2 (L = 140 ft): Δ_LL = g_Δ Δ_per lane = 0.510 × 1.395 = 0.711 in; Δ_lim = 12(140)/3000 = 0.560 in; D/C = 1.270
  const q = R.lld[1]; near(q.d, 0.7114, 5e-4, 'Δ_LL'); near(q.lim, 0.56, 1e-12, 'Δ_lim'); assert.equal(q.ok, false);
  assert.equal(q.status, 'review', 'over the optional criterion: review (before: fail)'); assert.ok(R.lld.every(s => s.status === 'review'));
  const st = R.steps.find(s => s.id === 'an.defl.LL2'); assert.equal(st.ok, undefined, 'not NG'); assert.match(st.note, /optional criterion of 2\.5\.2\.6\.2.*REVIEW in the verdict, not a failure/);
  assert.match(R.steps.find(s => s.id === 'an.defl.lim2').note, /REVIEW in the verdict, not FAIL/);
  const { G, ov } = sumOf(P); assert.equal(G.cells.defl.st, 'review'); near(G.cells.defl.r, 0.7114 / 0.56, 1e-3, 'D/C'); assert.equal(ov.verdict, 'REVIEW'); assert.equal(ov.n.fail, 0);
  // the report's per-girder verdict (Summary section) reads the same status
  const B = W.SBDReportData.compute(P, 0, { src: 'tabs', want: { an: true } }), M = W.SBDReportBuild.model(B, { detail: 'gov' });
  const row = M.gov.find(r => /^Analysis: SA3/.test(r.grp || '')); assert.equal(row.status, 'review');
  // CTDOT: no 'defl.ll' rule either: the same
  assert.equal(W.SBDAnalysis.deflOwner(proj('CTDOT'), P.girders[0], W.SBDAnalysis.settings(P)), null);
});

test('SBDLV: an owner-mandated limit stays FAIL (RIDOT BDM 2.4.2.6 with pedestrians L/1000, D = 40 in: span 2 Δ_LL 1.700 > 1.680 in)', () => {
  const P = proj('RIDOT', Q => { Q.girders[0].segments.forEach(s => { s.D = 40; }); Q.analysis = { ...(Q.analysis || {}), deflSidewalk: 'yes' }; }), R = W.SBDAnalysis.analyzeGirder(P, 0);
  const q = R.lld[1]; near(q.d, 1.7002, 5e-4, 'Δ_LL'); near(q.lim, 1.68, 1e-12, 'Δ_lim = 12(140)/1000'); assert.equal(q.status, 'fail');
  assert.equal(R.steps.find(s => s.id === 'an.defl.LL2').ok, false);
  const { G, ov } = sumOf(P); assert.equal(G.cells.defl.st, 'fail'); assert.equal(ov.verdict, 'FAIL');
});
