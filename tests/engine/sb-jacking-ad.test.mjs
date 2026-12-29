// SBJACK (engineer 2026-12-29): Auto design with the jacking for bearing replacement (engine/jacking.js; the checks: sb-jacking.test.mjs). Under the
// girder: the bearing stiffener picked passes its own checks and, as the jacking stiffener, JK2 to JK9; under the end diaphragm: where no diaphragm of the
// lists carries the load the note gives it and names the other method. Made-up bridge, RIDOT.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';
import { FILES, E } from './gfx-fixture.mjs';

const W = loadShared(...FILES, E('ui/sub.js'), E('ui/constructibility.js'), E('engine/splplace.js'), E('engine/autodesign.js')), M = W.SBDModel, AD = W.SBDAutoDesign, J = o => JSON.parse(JSON.stringify(o));
function sized(m, lock) {
  const P = M.newProject(); P.spans = { ...P.spans, lengths: [60], continuity: 'simple' }; P.xs.bays = [8, 8, 8, 8]; P.xs.skews = [0, 0]; P.deck.haunch = 2; P.framing.splices = [];
  P.girders.forEach(g => { g.segments = [{ x0: 0, x1: 60, D: 36, tw: 0.5, topB: 16, topT: 1, botB: 16, botT: 1 }]; }); P.crossframes.dia = { ...P.crossframes.dia, on: 'yes', shape: 'MC18x42.7', nb: 4, pitch: 3, ecc: 3.5, end: m === 'dia' ? 'yes' : 'no' };
  P.ownerRules = { ...(P.ownerRules || {}), owner: 'RIDOT' }; P.jacking = { m }; P.autodesign = { ...(P.autodesign || {}), mode: 'refine', vars: Object.fromEntries(lock.map(k => [k, { mode: 'lock' }])) };
  const it = AD.sizeDetails(J(P), AD.settings(P), {}); let s; while (!(s = it.next()).done); return s.value;
}
test('SBJACK Auto design, a jack under the girder: the bearing stiffener found is the jacking stiffener too, JK2 to JK9 pass', () => {
  const v = sized('girder', ['cf', 'studs', 'weld', 'tsB_b', 'tsB_t']), r = v.rows.find(q => q.id === 'bsA'); assert.ok(r, 'a bearing stiffener is found'); assert.match(r.how, /the same stiffener at the jacks \(JK2 to JK8\)/);
  v.Q.girders.forEach((g, gi) => { const B = W.SBDShearUI.build({ P: v.Q, g: gi }); assert.ok(B.JK.JS); B.jkC.forEach(c => assert.notEqual(c.status, 'fail', c.id)); ['JK2', 'JK3', 'JK4', 'JK5', 'JK6', 'JK9'].forEach(id => assert.equal(B.jkC.find(c => c.id === id).status, 'pass', id)); });
});
test('SBJACK Auto design, jacks under the end diaphragm: no shape carries the load, the note says so and names the jack under the girder', () => {
  const v = sized('dia', ['tsSp', 'studs', 'weld', 'tsB_b', 'tsB_t', 'bsA_b', 'bsA_t']), n = v.notes.find(q => /^Diaphragms: no channel or rolled W/.test(q)); assert.ok(n, String(v.notes)); assert.match(n, /R_j = 23\d\.\d kip at 12 in from the girder/); assert.match(n, /a jack under the girder.*Stiffeners tab/);
  assert.equal(v.Q.crossframes.dia.shape, 'MC18x42.7', 'the diaphragm entered is kept'); assert.equal(W.SBDJacking.cfg(v.Q).m, 'dia', 'the method is the engineer\'s choice, not changed');
});
