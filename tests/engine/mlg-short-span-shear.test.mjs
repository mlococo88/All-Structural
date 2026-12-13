// shared/moving-load.js, MLG-1 (engineer decision 2026-12-13): the shear effects of the 1/20-point rows are keyed by element AND side,
// so in a span no longer than L_total/12 (L/20 <= the mesh step L_total/240) the right-support row (t = 20) has its own cut just left
// of the support (cutL false) instead of reusing the 19/20 point's cut (same element, cut at its left end).
// AASHTO LRFD 10th Ed. Art. 3.6.1.2-3.6.1.3 (HL-93) and 4.6.2 (influence-line envelopes; the method is unchanged).
// Pins the fix log's check cases (fixlog/shared-moving-load.md, MLG-1). Values per lane, IM 1.33 on the axles, before DF and load factor.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';

const W = loadShared('vehicles.js', 'moving-load.js'), ML = W.SharedMovingLoad, P = W.SharedVehicles.build().presets;
// the model as Moving Load Generator's readModel() builds it after applyPreset (as modelFrom in moving-load.test.mjs, copied here so that
// importing does not run that file's tests): page-default plate girder and composite deck.
const SEG0 = { len: 0, bt: 16, tt: 1, D: 54, tw: 0.5625, bb: 18, tb: 1.5, Io: 0 }, DK = { comp: true, n: 8, beff: 96, ts: 8, th: 2, inclH: false };
function modelFrom(P, props, key, o = {}) {
  const p = P[key], spans = o.spans, q = props(SEG0, DK);
  return Object.assign({ spans, E: 29000, segs: [{ ...SEG0, I: q.I, bad: false }], axles: p.axles.map(a => [...a]), short: key, stdLane: null,
    udl: { ...p.udl }, vK: p.vary.k, vMin: p.vary.min, vMax: p.vary.max, neglect: p.neglect, dirs: [1, -1], secondary: p.secondary,
    multi: p.multi.on, mScale: p.multi.scale, mHmin: p.multi.hmin, mFixed: p.multi.fixed,
    imp: { method: p.imp.method, val: p.imp.val, S: 6.5, bal: false, onUdl: p.imp.onUdl },
    llf: 1.75, dfM: spans.map(() => 0.62), dfV: spans.map(() => 0.81), dfNeg: 0, step: 1, hStep: 2, rail: false }, o.m || {});
}
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`);
const run = (spans, extra) => { const m = modelFrom(P, ML.props, 'HL93-Truck', { spans, m: extra || {} }); return ML.analyze(m, { vehicles: P }); };
const row = (R, k, t) => R.rows.find(r => r.k === k && r.t === t && !r.tr);

test('MLG-1 hand check: 20 + 150 + 150 ft simple spans, span 1 right support: V_min -62.30 (the cut at 19 ft) -> -66.25 kip', () => {
  const R = run([20, 150, 150], { simple: true });
  const r19 = row(R, 0, 19), r20 = row(R, 0, 20);
  assert.notEqual(r20.vi, r19.vi, 'own effect');
  const e = R.effs[r20.vi]; assert.equal(e.t, 'V'); assert.equal(e.cutL, false); near(e.x, 20, 1e-9, 'x');
  // just left of B, 20-ft simple span: tandem 25 kip on B and 25 kip at 16 ft: -(25 + 25 x 16/20) x 1.33 - 0.64 x 20/2 = -59.85 - 6.40 = -66.25
  near(R.res[r20.vi].min, -(25 + 25 * 16 / 20) * 1.33 - 0.64 * 20 / 2, 1e-6, 'V_min at 20-');
  // before: the row showed the cut just right of 19 ft: -(25 x 19/20 + 25 x 15/20) x 1.33 - 0.64 x (19 x 19/20)/2 = -56.525 - 5.776 = -62.301
  near(R.res[r19.vi].min, -(25 * 19 / 20 + 25 * 15 / 20) * 1.33 - 0.64 * (19 * 19 / 20) / 2, 1e-6, 'V_min at 19+ (the old t = 20 value)');
});

test('MLG-1 check case: 20 + 150 + 150 ft continuous, span 1 right support: V_min -177.82 -> -178.44 kip (+0.35 %), V_max 56.01 -> 56.00', () => {
  const R = run([20, 150, 150]);
  const r19 = row(R, 0, 19), r20 = row(R, 0, 20);
  assert.notEqual(r20.vi, r19.vi); assert.equal(R.effs[r20.vi].cutL, false); assert.equal(R.effs[r19.vi].cutL, true);
  near(R.res[r20.vi].min, -178.443, 5e-4, 'V_min at 20- (after)'); near(R.res[r20.vi].max, 55.9954, 5e-4, 'V_max at 20- (after)');
  near(R.res[r19.vi].min, -177.817, 5e-4, 'V_min at 19+ (the value the row showed before)'); near(R.res[r19.vi].max, 56.0094, 5e-4, 'V_max at 19+');
  // every other row keeps its effect: the support row of span 2 is still a separate cut (span > L_total/12)
  const r2 = row(R, 1, 20), r2b = row(R, 1, 19); assert.notEqual(r2.vi, r2b.vi); assert.equal(R.effs[r2.vi].cutL, false);
});

test('MLG-1: spans longer than L_total/12 keep the same effects as before (100 + 120 ft: one shear effect per row, 21 x 2 rows)', () => {
  const R = run([100, 120]);
  const v = R.effs.filter(e => e.t === 'V'); assert.equal(v.length, 42);
  R.rows.forEach(r => assert.equal(R.effs[r.vi].cutL, r.t !== 20));
});
