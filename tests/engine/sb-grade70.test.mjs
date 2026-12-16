// G70 + WSCHK (engineer request 2026-12-16): Steel Bridge (apps/steel-bridge). G70: a plain (non-weathering) 70 ksi grade '70', F_y 70,
// F_u 85 ksi, the values of HPS70W (ASTM A709 has no plain Grade 70 plate; the app takes it as entered), so a design with '70' gives the
// results of the same design in HPS70W. WSCHK: SBDModel.wsMatch(P), a warning when the grades do not match the coating setting
// (materials.wsUncoated, owner rule ws.sac): uncoated with a plain grade, or coated with a weathering grade; an owner without the
// setting: no check. No result changes.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const FILES = ['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'engine/welds.js', 'engine/autodesign.js', 'engine/estimate.js', 'ui/sub.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js',
  'ui/splices.js', 'ui/constructibility.js', 'ui/welds.js', 'ui/factored.js', 'report/data.js', 'report/builders.js', 'report/summary.js'].map(E));
const W = loadShared(...FILES);
const M = W.SBDModel;
const mk = (gr, ws, owner = 'RIDOT') => { const P = M.defaultProject(); P.ownerRules.owner = owner; P.materials.steel = { top: gr, bot: gr, web: gr }; if (ws != null) P.materials.wsUncoated = ws;
  const S = P.stiffeners || {}; if (S.transverse) S.transverse.gS = gr; if (S.bearing) S.bearing.gS = gr; if (P.crossframes) { P.crossframes.gA = gr; if (P.crossframes.dia) P.crossframes.dia.gr = gr; } if (P.splices) P.splices.gP = ''; return P; };

test('G70: grade 70 in every GRADES copy (F_y 70, F_u 85), non-weathering', () => {
  assert.equal(JSON.stringify(M.GRADES['70']), '{"Fy":70,"Fu":85}'); assert.equal(JSON.stringify(M.GRADES['70']), JSON.stringify(M.GRADES.HPS70W));
  assert.ok(!M.WS_GRADES.includes('70'));
  const AD = W.SBDAutoDesign; assert.ok(AD.GR_KEYS.includes('70')); assert.equal(AD.DEF.price.m_70, 1.10);
  assert.equal(M.validate(mk('70', 'no', 'AASHTO')).errors.length, 0);
});

test('G70: a design in Grade 70 gives the results of the same design in HPS70W (flexure, shear)', () => {
  const f = P => { const F = W.SBDFlexureUI.build({ P, g: 0, src: 'analysis', method: 'auto' }); assert.ok(!F.err, F.err); return F; };
  const a = f(mk('70', null, 'AASHTO')), b = f(mk('HPS70W', null, 'AASHTO'));
  assert.equal(JSON.stringify(a.rows.map(r => [r.Mn, r.Mu, r.checks])), JSON.stringify(b.rows.map(r => [r.Mn, r.Mu, r.checks])));
  const s = P => W.SBDShearUI.build({ P, g: 0 }); assert.equal(JSON.stringify(s(mk('70', null, 'AASHTO')).stations), JSON.stringify(s(mk('HPS70W', null, 'AASHTO')).stations));
});

test('WSCHK: coating setting against the grades (owner with the setting, RIDOT)', () => {
  assert.equal(M.wsMatch(mk('50W', 'yes')), null, 'uncoated, all weathering');
  assert.equal(M.wsMatch(mk('50W', 'auto')), null, 'auto, all weathering');
  assert.equal(M.wsMatch(mk('70', 'no')), null, 'coated, all plain');
  assert.equal(M.wsMatch(mk('50', 'auto')), null, 'auto, all plain: off');
  const q1 = M.wsMatch(mk('50W', 'no')); assert.ok(q1 && q1.on === false && /is a weathering grade|are a weathering grade/.test(q1.msg), 'coated with weathering grades');
  assert.equal(q1.path, 'materials.steel.top');
  const P2 = mk('HPS70W', 'yes'); P2.materials.steel.web = '70'; const q2 = M.wsMatch(P2);
  assert.ok(q2 && q2.on === true && q2.parts.length === 1 && q2.parts[0][1] === '70' && q2.path === 'materials.steel.web', 'uncoated with a plain web');
  const P3 = mk('50W', 'auto'); P3.crossframes.gA = '36'; P3.crossframes.dia = Object.assign({}, P3.crossframes.dia, { on: 'no' }); const q3 = M.wsMatch(P3);
  assert.ok(q3 && q3.path === 'crossframes.gA', 'auto on: plain cross-frames');
  assert.ok(M.validate(P2).warnings.some(w => w.path === 'materials.steel.web' && /Coating mismatch/.test(w.msg)), 'a validate warning');
  assert.equal(M.validate(P2).errors.length, 0, 'a warning only');
});

test('WSCHK: owner without the coating setting: no check', () => {
  const P = mk('50W', null, 'MassDOT'); P.stiffeners.transverse.gS = '50'; assert.equal(M.wsMatch(P), null);
  assert.equal(M.wsMatch(M.defaultProject()), null, 'the built-in example (AASHTO) is unchanged');
});
