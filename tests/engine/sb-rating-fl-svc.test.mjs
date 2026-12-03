// Steel Bridge (apps/steel-bridge), SBRTFL (engineer 2026-12-03, "Drop for straight"): the load rating's Service II flange check takes
// no flange lateral bending term f_ℓ/2 (MBE 4th Ed. Art. 6A.6.4.2.2 leaves it to the Owner). This app models straight girders only, so
// the term is never taken in the rating; the design check GS12 (Flexure tab) keeps f_f + f_ℓ/2. Made-up bridge: the built-in example with
// every support skewed 26.9° (sb-flskew-appl.test.mjs F2/F3), interior girder G1, so that the skew f_ℓ is not zero.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
const asSaved = P => { delete P.deckDesign; if (P.deck) delete P.deck.longBars; return P; };

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const FILES = ['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'engine/welds.js', 'engine/autodesign.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js'].map(E));
const W = loadShared(...FILES);
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);

test('SBRTFL: rating Service II bottom flange, 26.9° skew, x = 110.01 ft: no f_ℓ/2 term (before 1.806 / 2.348, after 2.203 / 2.864)', () => {
  const P = asSaved(W.SBDModel.defaultProject()); P.xs.skews = P.xs.skews.map(() => 26.9);
  const R = W.SBDRatingUI.build({ P, g: 0, src: 'analysis' }); assert.ok(!R.err, R.err);
  const q = R.rows.find(r => r.kind === 'svc' && r.key === 'svb' && /110\.01/.test(r.name)); assert.ok(q, 'row');
  // f_R = 0.95(50) = 47.50 ksi; f_DC = 14.786, f_DW = 1.671, f_LL+IM = 10.838 ksi (bottom of steel, tension positive)
  near(q.C, 47.5, 1e-9, 'f_R'); near(q.DC, 14.786, 0.001, 'f_DC'); near(q.DW, 1.671, 0.001, 'f_DW'); near(q.LL, 10.838, 0.001, 'f_LL');
  // the design check's Service II f_ℓ here (engine/flexure.js r.flSv): not zero, so the term mattered before
  const fx = R.flex.rows.find(r => Math.abs(r.x - 110.01) < 1e-6); assert.ok(Math.abs(fx.flSv - 11.191) < 0.002, 'f_ℓ,SII ≈ 11.19 ksi');
  // after: RF_inv = (47.50 − 14.786 − 1.671)/(1.30 × 10.838) = 31.044/14.089 = 2.2034; RF_op = 31.044/10.838 = 2.8644
  // before: F = f_ℓ/2 = 11.191/2 = 5.596: RF_inv = (31.044 − 5.596)/14.089 = 25.448/14.089 = 1.8062; RF_op = 25.448/10.838 = 2.3481
  assert.ok(!q.F, 'no f_ℓ term'); near(q.inv, 2.2034, 5e-5, 'RF inv'); near(q.opr, 2.8644, 5e-5, 'RF op');
  near(q.inv, (q.C - q.DC - q.DW) / (1.30 * q.LL), 1e-12, 'RF inv by Eq. 6A.4.2.1-1');
  near((q.C - q.DC - q.DW - fx.flSv / 2) / (1.30 * q.LL), 1.8062, 5e-5, 'the RF of before'); near((q.C - q.DC - q.DW - fx.flSv / 2) / q.LL, 2.3481, 5e-5, 'the RF op of before');
  assert.ok(!q.steps.some(s => s.id === 'rt.F'), 'no f_ℓ step'); assert.match(q.steps.find(s => s.id === 'rt.C').note, /No flange lateral bending term f_ℓ\/2 in the Service II rating.*straight girders/);
  assert.ok(R.rows.filter(r => r.kind === 'svc').every(r => !r.F), 'no Service II row takes f_ℓ');
  assert.match(W.SBDRating.BASIS.svc, /No flange lateral bending term/); assert.match(W.SBDRating.BASIS.short, /no f_ℓ\/2/);
  // the design check GS12 keeps f_f + f_ℓ/2 (unchanged)
  const c = fx.checks.find(k => k.id === 'GS12' && k.key === 'svb'); near(c.demand, Math.abs(fx.svc.bot) + fx.flSv / 2, 1e-9, 'GS12 keeps f_ℓ/2');
});
