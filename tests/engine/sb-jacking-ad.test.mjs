// SBJACK (engineer 2026-12-29): Auto design with the jacking for bearing replacement (engine/jacking.js; the checks: sb-jacking.test.mjs). Under the
// girder (SBADJK, engineer 2027-01-02: Auto design does not do the jacking stiffener): the bearing stiffener is sized for its own checks only, and a
// jacking stiffener that does not pass is a warning of the candidate, not a failure; the girder web at the jacks (JK9) still counts. Under the end
// diaphragm: where no diaphragm of the lists carries the load the note gives it and names the other method. Made-up bridge, RIDOT.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';
import { FILES, E } from './gfx-fixture.mjs';

const W = loadShared(...FILES, E('ui/sub.js'), E('ui/constructibility.js'), E('engine/splplace.js'), E('engine/autodesign.js')), M = W.SBDModel, AD = W.SBDAutoDesign, J = o => JSON.parse(JSON.stringify(o));
function bridge(m, lock) {
  const P = M.newProject(); P.spans = { ...P.spans, lengths: [60], continuity: 'simple' }; P.xs.bays = [8, 8, 8, 8]; P.xs.skews = [0, 0]; P.deck.haunch = 2; P.framing.splices = [];
  P.girders.forEach(g => { g.segments = [{ x0: 0, x1: 60, D: 36, tw: 0.5, topB: 16, topT: 1, botB: 16, botT: 1 }]; }); P.crossframes.dia = { ...P.crossframes.dia, on: 'yes', shape: 'MC18x42.7', nb: 4, pitch: 3, ecc: 3.5, end: m === 'dia' ? 'yes' : 'no' };
  P.ownerRules = { ...(P.ownerRules || {}), owner: 'RIDOT' }; P.jacking = { m }; P.autodesign = { ...(P.autodesign || {}), mode: 'refine', vars: Object.fromEntries(lock.map(k => [k, { mode: 'lock' }])) };
  return P;
}
function sized(m, lock) {
  const P = bridge(m, lock), it = AD.sizeDetails(J(P), AD.settings(P), {}); let s; while (!(s = it.next()).done); return s.value;
}
/* By hand (Interior girder, abutment; weathering steel, 1/16 in lost from each plate; 1 in clip; AASHTO LRFD 10th Ed. Art. 6.10.11.2.3, φ_b = 1.0):
   R_u = 233.1 kip, R_j = 265.4 kip. 5 × 1/2: A_pn = 2(5 − 1)(0.4375) = 3.50 in², 1.4(3.50)(50) = 245.0 kip: R_u 0.951, R_j 1.083.
   5 × 9/16 (before SBADJK): 2(4)(0.5) = 4.00 in², 280.0 kip: R_j 0.948 */
const near = (a, b, t) => assert.ok(Math.abs(a - b) <= t, `${a} vs ${b}`);
test('SBADJK Auto design, a jack under the girder: the bearing stiffener is sized for the bearing only; the jacking stiffener is a warning, not a failure', () => {
  const v = sized('girder', ['cf', 'studs', 'weld', 'tsB_b', 'tsB_t']), r = v.rows.find(q => q.id === 'bsA'), T = v.Q.stiffeners.bearing.types.A; assert.ok(r, 'a bearing stiffener is found'); assert.doesNotMatch(r.how, /jack/);
  assert.deepEqual([+T.np, +T.bt, +T.tp], [1, 5, 0.5]);
  const B = W.SBDShearUI.build({ P: v.Q, g: 0 }), it = (C, id) => C.find(c => c.id === id).items.reduce((a, b) => (b.r > a.r ? b : a));
  near(it(B.bsC, 'BS2').demand, 233.06, 0.01); near(it(B.bsC, 'BS2').capacity, 245, 1e-6); near(it(B.bsC, 'BS2').r, 0.951, 5e-4); B.bsC.forEach(c => assert.notEqual(c.status, 'fail', c.id));
  near(it(B.jkC, 'JK3').demand, 265.38, 0.01); near(it(B.jkC, 'JK3').r, 1.083, 5e-4); assert.equal(B.jkC.find(c => c.id === 'JK9').status, 'pass');
  const full = Q => AD.evaluate(J(Q), { level: 'full', ctx: {} }), E1 = full(v.Q), w = E1.warns.filter(q => /Jacking stiffener/.test(q.title)); assert.equal(w.length, 1, 'one warning for the bridge'); assert.equal(E1.warns[0], w[0]); assert.equal(w[0].id, 'JK3'); near(w[0].r, 1.083, 5e-4); assert.match(w[0].title, /Interior.*1\.083.*not part of Auto design/);
  assert.ok(!E1.fails.some(f => /^JK/.test(f.id)), 'no jacking check among the failures');
  // the jacking stiffener with its own plates, 5 × 9/16: nothing to warn of, and the bearing stiffener stays
  const Q2 = J(v.Q); Q2.jacking.st = { bt: 5, tp: 0.5625 }; const E2 = full(Q2); assert.ok(!E2.warns.some(q => /Jacking stiffener/.test(q.title))); assert.equal(E2.fails.length, E1.fails.length);
});
test('SBADJK: the girder web shear at the jacks (JK9) is still a check of Auto design', () => {
  const P = bridge('girder', []); P.jacking.Rj = 560; const E = AD.evaluate(P, { level: 'full', ctx: {} }); assert.ok(E.fails.some(f => f.id === 'JK9'), E.fails.map(f => f.id).join(' ')); assert.ok(!E.fails.some(f => /^JK/.test(f.id) && f.id !== 'JK9'));
});
test('SBJACK Auto design, jacks under the end diaphragm: no shape carries the load, the note says so and names the jack under the girder', () => {
  const v = sized('dia', ['tsSp', 'studs', 'weld', 'tsB_b', 'tsB_t', 'bsA_b', 'bsA_t']), n = v.notes.find(q => /^Diaphragms: no channel or rolled W/.test(q)); assert.ok(n, String(v.notes)); assert.match(n, /R_j = 23\d\.\d kip at 12 in from the girder/); assert.match(n, /a jack under the girder.*Stiffeners tab/);
  assert.equal(v.Q.crossframes.dia.shape, 'MC18x42.7', 'the diaphragm entered is kept'); assert.equal(W.SBDJacking.cfg(v.Q).m, 'dia', 'the method is the engineer\'s choice, not changed');
});
