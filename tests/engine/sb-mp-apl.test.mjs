// MPAPL (engineer, 2026-12-10): Steel Bridge (apps/steel-bridge), Flexure: "an applicability section in the positive (plastic) moment output:
// we meet all these criteria, here are all the checks". Before, one step (fx.cmp) listed F_y ≤ 70, D/t_w ≤ 150 and 2D_cp/t_w ≤ 3.76√(E/F_yc)
// in its note, inside the card "Yield moment and compactness". After, a card "Applicability of the plastic moment M_p" (Flexure tab and
// Report, the same grouping) with one step per condition of AASHTO LRFD 10th Ed. Art. 6.10.6.2.2: 1 straight bridge, 2 flange F_y ≤ 70 ksi,
// 3 Art. 6.10.2.1.1 (no longitudinal stiffeners, D/t_w ≤ 150), 4 Eq. 6.10.6.2.2-1, then the verdict fx.cmp with what follows from it.
// Display only: r.cmp, r.compact, M_n and every check are unchanged.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const FILES = ['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'engine/welds.js', 'engine/autodesign.js', 'ui/sub.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js',
  'ui/splices.js', 'ui/constructibility.js', 'ui/welds.js', 'ui/factored.js', 'report/data.js', 'report/builders.js', 'report/summary.js'].map(E));
const W = loadShared(...FILES);
// the DUCT made-up bridge (sb-duct-gov): built-in example, positive segments with a 42 in web and a 22 × 3 in bottom flange
const madeUp = () => { const P = W.SBDModel.defaultProject(); P.girders[0].segments.forEach((s, i) => { if (i % 2 === 0) Object.assign(s, { D: 42, botB: 22, botT: 3 }); }); return P; };
const IDS = ['fx.apl.str', 'fx.apl.Fy', 'fx.apl.Dtw', 'fx.apl.web', 'fx.cmp'];

test('MPAPL: the four conditions and the verdict, hand check at x = 43.00 ft (compact)', () => {
  const F = W.SBDFlexureUI.build({ P: madeUp(), g: 0, src: 'analysis', method: 'auto' }); assert.ok(!F.err, F.err);
  const r = F.rows.find(q => Math.abs(q.x - 43) < 1e-6); assert.ok(r && r.p7 && r.compact);
  const st = id => r.steps.find(s => s.id === id), ln = id => W.SharedSteps.plain ? W.SharedSteps.plain(st(id)) : st(id).sub;
  IDS.forEach(id => assert.ok(st(id), id));
  assert.equal(st('fx.apl.str').value, 'yes'); assert.equal(st('fx.apl.Fy').value, 'yes'); assert.equal(st('fx.apl.Dtw').value, 'yes'); assert.equal(st('fx.apl.web').value, 'yes');
  assert.equal(st('fx.cmp').value, 'compact'); assert.match(st('fx.cmp').note, /^All four met: M_n from M_p/);
  // 3: D/t_w = 42/0.5625 = 74.67 ≤ 150; 4: 2(13.875)/0.5625 = 49.33 ≤ 3.76√(29000/50) = 3.76(24.083) = 90.55
  assert.match(st('fx.apl.Dtw').sub, /= 74\.67 \\le 150/); assert.match(st('fx.apl.web').sub, /3\.76\\sqrt\{\\frac\{29000\}\{50\.00\}\} = 90\.55$/);
  near(2 * r.Dcp / r.tw, +st('fx.apl.web').sub.match(/= ([\d.]+) \\le 3\.76/)[1], 0.006);
  assert.match(st('fx.apl.Fy').ref, /Art\. 6\.10\.6\.2\.2/); assert.match(st('fx.apl.web').ref, /Eq\. 6\.10\.6\.2\.2-1/);
  // grouping (Flexure tab and Report): the five steps in the card "Applicability of the plastic moment M_p", none in "Yield moment"
  const G = W.SBDFlexureUI.groups('x', r.steps), A = G.find(g => g.topic && g.topic.key === 'apl') || G.find(g => /Applicability of the plastic moment/.test(g.title || (g.topic || {}).title || ''));
  assert.ok(A, 'the card'); const ids = (A.steps || A.items || []).map(s => s.id); assert.deepEqual(JSON.parse(JSON.stringify(ids)), IDS);
});

test('MPAPL: a noncompact section names the failed condition and the 6.10.7.2 checks', () => {
  // positive segments D = 60 in, t_w = 7/16 in, bottom flange 24 × 3 in: 2D_cp/t_w = 126.61 > 90.55 (condition 4 not met)
  const P = W.SBDModel.defaultProject(); P.girders[0].segments.forEach((s, i) => { if (i % 2 === 0) Object.assign(s, { D: 60, tw: 0.4375, botB: 24, botT: 3 }); });
  const F = W.SBDFlexureUI.build({ P, g: 0, src: 'analysis', method: 'auto' }); assert.ok(!F.err, F.err);
  const r = F.rows.find(q => Math.abs(q.x - 43) < 1e-6); assert.ok(r && r.p7 && !r.below && !r.compact, 'noncompact at x = 43 ft');
  const st = id => r.steps.find(s => s.id === id);
  assert.equal(st('fx.cmp').value, 'noncompact'); assert.match(st('fx.cmp').note, /^Not all four met: noncompact, the flange stress checks of 6\.10\.7\.2/);
  assert.equal(st('fx.apl.Fy').value, 'yes'); assert.equal(st('fx.apl.Dtw').value, 'yes'); assert.equal(st('fx.apl.web').value, 'no');
  assert.match(st('fx.apl.web').sub, /= 126\.61 \\le 3\.76/); assert.match(st('fx.cmp').sub, /4\\ no$/);
});
function near(a, b, t) { assert.ok(Math.abs(a - b) <= t, `${a} vs ${b}`); }
