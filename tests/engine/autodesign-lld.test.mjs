// ADLLD (2026-12-10; engineer: "the auto design for a RIDOT bridge still fails deflection"): engine/autodesign.js evaluate. Where an owner rule
// makes the live load deflection limit mandatory (engine/analysis.js lld status 'fail': RIDOT, MassDOT; SBDLV) the limit is a check of Auto
// design (SA3, ratio Δ_LL / (L/n), module analysis, a plate check), and drives the bottom flange at the stations of the span. Optional
// (AASHTO: 'review'): reported as a warning (LLD), as before.
//   CHECK CASE: the built-in project with a 30 in web, owner RIDOT (L/800, RIDOT BDM 2.4.2.6): span 1 (L = 110 ft) Δ_LL = 2.144 in against
//   L/800 = 110 × 12 / 800 = 1.650 in, ratio 2.144 / 1.650 = 1.299 (fail); span 2 (140 ft) 2.904 / 2.100 = 1.383. Owner AASHTO: 'review', no SA3.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = p => path.join(ROOT, 'apps/steel-bridge', p);
const W = loadShared('units.js', 'steps.js', 'lldf.js', 'vehicles.js', 'moving-load.js', ...['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js', 'engine/lldf.js', 'engine/loads.js',
  'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js', 'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'engine/welds.js',
  'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/splices.js', 'ui/flexure.js', 'ui/rating.js', 'ui/welds.js', 'ui/constructibility.js', 'engine/splplace.js', 'engine/autodesign.js'].map(E));
const AD = W.SBDAutoDesign, M = W.SBDModel, AN = W.SBDAnalysis;
const proj = own => { const P = M.defaultProject(); P.ownerRules = { ...(P.ownerRules || {}), owner: own }; P.girders.forEach(g => g.segments.forEach(s => { s.D = 30; })); return P; };

test('ADLLD: an owner-mandated deflection limit is an Auto design check (SA3) driving the bottom flange', () => {
  const P = proj('RIDOT'), R = AN.analyzeGirder(P, 0), q = R.lld[0];
  assert.equal(q.status, 'fail'); assert.equal(+q.lim.toFixed(3), 1.65); assert.equal(+q.d.toFixed(3), 2.144);
  const Ev = AD.evaluate(P, { level: 'full', ctx: {} }), f = Ev.fails.filter(o => o.id === 'SA3');
  assert.equal(f.length, 3); assert.equal(+f[0].r.toFixed(3), 1.299); assert.equal(+f[1].r.toFixed(3), 1.383); assert.equal(f[0].mod, 'analysis'); assert.equal(f[0].tab, 'defl');
  assert.match(f[0].title, /^Live load deflection, span 1: 2\.144 in against L\/800 = 1\.650 in \(RIDOT BDM/);
  const h = Ev.hits.filter(o => o.id === 'SA3'); assert.ok(h.length > 10 && h.every(o => o.part === 'bot' && o.r > 1), String(h.length));
  assert.ok(!Ev.warns.some(o => o.id === 'LLD'), 'a check, not a warning');
});

test('ADLLD: the optional AASHTO limit stays a warning', () => {
  const P = proj('AASHTO'), Ev = AD.evaluate(P, { level: 'full', ctx: {} });
  assert.equal(AN.analyzeGirder(P, 0).lld[0].status, 'review'); assert.equal(Ev.fails.filter(o => o.id === 'SA3').length, 0);
  assert.equal(Ev.warns.filter(o => o.id === 'LLD').length, 3); assert.equal(Ev.hits.filter(o => o.id === 'SA3').length, 0);
});
