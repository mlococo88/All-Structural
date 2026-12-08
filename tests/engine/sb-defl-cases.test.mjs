// Steel Bridge (apps/steel-bridge), SBDL2 (engineer request 2026-12-03): the live load deflection of each span for both loading cases of
// AASHTO LRFD 10th Ed. Art. 3.6.1.3.2, (a) the design truck with IM alone and (b) 25 % of the design truck with IM + the design lane load,
// each × g_Δ at its own largest station of the span, the governing one marked; worked as steps an.defl.tr<k> and an.defl.ln<k>, on the
// Deflection tab and in the report. Δ_LL (the governing value) is unchanged. Made-up bridges: the app's built-in example.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const W = loadShared('units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', E('engine/model.js'), E('engine/sections.js'), E('engine/owners.js'), E('engine/lldf.js'), E('engine/loads.js'), E('engine/analysis.js'));
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
const show = R => R.lld.map(q => `span ${q.k + 1}: (a) ${q.both.T.d.toFixed(4)} at ${q.both.T.x.toFixed(2)} [${q.both.T.raw.toFixed(4)}/lane], (b) ${q.both.L.d.toFixed(4)} at ${q.both.L.x.toFixed(2)} [${q.both.L.tr.toFixed(4)} + ${q.both.L.ln.toFixed(4)}], gov ${q.both.gov}, Δ_LL ${q.d.toFixed(4)}`).join('; ');

function checkCommon(R) {
  R.lld.forEach(q => { const B = q.both, k1 = q.k + 1; assert.ok(B && B.T && B.L, 'both cases');
    near(q.d, Math.max(B.T.d, B.L.d), 1e-12, `span ${k1}: Δ_LL = the larger case`); assert.equal(B.gov, B.L.d > B.T.d ? 'L' : 'T');
    near(B.T.d, q.gD * B.T.raw, 1e-12, '(a) × g_Δ'); near(B.L.d, q.gD * (B.L.tr + B.L.ln), 1e-12, '(b) = g_Δ(0.25Δ_truck(1+IM) + Δ_lane)');
    const st = id => R.steps.find(s => s.id === `an.defl.${id}${k1}`); assert.ok(st('tr') && st('ln'), 'steps');
    near(st('tr').value, B.T.d, 1e-12, 'step (a)'); near(st('ln').value, B.L.d, 1e-12, 'step (b)');
    assert.match(st(B.gov === 'T' ? 'tr' : 'ln').label, /\(governs\)$/); assert.doesNotMatch(st(B.gov === 'T' ? 'ln' : 'tr').label, /governs/); });
}

test('SBDL2: built-in project (110-140-110 ft), both LL deflection cases per span; case (a) governs; Δ_LL unchanged', () => {
  const R = W.SBDAnalysis.analyzeGirder(W.SBDModel.defaultProject(), 0); console.log('       built-in: ' + show(R));
  checkCommon(R);
  // span 2 (L = 140 ft), g_Δ = 0.510: (a) 0.510 × 1.395 = 0.711 in (unchanged Δ_LL, sb-defl-verdict / deflection smoke); (b) smaller
  const q = R.lld[1]; near(q.d, 0.7114, 5e-4, 'Δ_LL span 2'); assert.equal(q.both.gov, 'T'); assert.ok(q.both.L.d < q.both.T.d);
});

test('SBDL2: a long simple span (250 ft), case (b) 25 % truck + lane governs', () => {
  const P = W.SBDModel.defaultProject(); P.spans.lengths = [250]; P.xs.skews = [0, 0]; P.framing.splices = [125]; P.girders[0].segments = [{ ...P.girders[0].segments[0], x0: 0, x1: 250, D: 96 }];
  const v = W.SBDModel.validate(P); assert.equal(v.errors.length, 0, JSON.stringify(v.errors));
  const R = W.SBDAnalysis.analyzeGirder(P, 0); assert.equal(R.errors.length, 0, JSON.stringify(R.errors)); console.log('       250 ft: ' + show(R));
  checkCommon(R); assert.equal(R.lld[0].both.gov, 'L');
});
