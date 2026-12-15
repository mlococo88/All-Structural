// Steel Bridge Design MBE30 (2026-12-15, engineer's decision): the lane-type legal load model (MBE 4th Ed. Fig. D6A-5) rates negative moment
// and the interior reactions with its two trucks exactly 30 ft apart (before: every headway of 30 ft and more was searched).
//  1. shared/moving-load.js m.mHmax: hand check, two 100 ft spans, constant EI, 75 % Type 3-3 ×2 at 30 ft + 0.2 klf, IM 0, DF 1: the pier moment
//     by the closed-form influence line −a(L² − a²)/(4L²) at the engine's axle positions; absent mHmax the search is unchanged (H = 36.5 ft here).
//  2. engine/rating.js vehicleList: the lane-type model carries hmin = hmax = 30; the other vehicles keep the shared preset.
//  3. the app's own three continuous spans: every governing case of the lane-type run has H = 30.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const U = loadShared('units.js', 'steps.js', 'vehicles.js', 'moving-load.js', E('engine/model.js'), E('engine/sections.js'), E('engine/flexure.js'), E('engine/owners.js'), 'lldf.js', E('engine/lldf.js'), E('engine/loads.js'),
  E('engine/shear.js'), E('engine/stiffeners.js'), E('engine/analysis.js'), E('engine/fatigue.js'), E('engine/rating.js'), E('engine/framing.js'), E('ui/shear.js'), E('ui/flexure.js'), E('ui/rating.js'));
const S = U.SharedMovingLoad, PRE = U.SharedVehicles.build().presets, RT = U.SBDRating, RU = U.SBDRatingUI, M = U.SBDModel;
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b}`);

// the Moving Load Generator's default plate girder (one segment, composite; tests/engine/moving-load.test.mjs modelFrom), constant EI
const SEG0 = { len: 0, bt: 16, tt: 1, D: 54, tw: 0.5625, bb: 18, tb: 1.5, Io: 0 }, DK = { comp: true, n: 8, beff: 96, ts: 8, th: 2, inclH: false };
const pier = o => { const p = PRE['Legal-Lane'], m = { spans: [100, 100], E: 29000, segs: [{ ...SEG0, I: S.props(SEG0, DK).I, bad: false }], axles: p.axles.map(a => [...a]), short: 'Legal-Lane',
    stdLane: null, udl: { ...p.udl }, vK: 0, vMin: 0, vMax: 0, neglect: p.neglect, dirs: [1, -1], secondary: '', multi: p.multi.on, mScale: p.multi.scale, mHmin: p.multi.hmin, mFixed: p.multi.fixed,
    imp: { method: 'const', val: 1, S: 6.5, bal: false, onUdl: false }, llf: 1.75, dfM: [1, 1], dfV: [1, 1], dfNeg: 0, step: 1, hStep: 2, rail: false, ...o };
  const R = S.analyze(m, {}), i = R.effs.findIndex(e => e.t === 'M' && Math.abs(e.x - 100) < 1e-6); return R.res[i]; };

test('shared engine m.mHmax = 30: pier moment of the lane-type model = the closed-form influence line (hand check); absent: unchanged', () => {
  const r = pier({ mHmax: 30 }), g = r.minG; assert.equal(g.lab, '1×2 Legal-Lane H=30');
  const L = 100, il = x => { const a = x <= L ? x : 2 * L - x; return -a * (L * L - a * a) / (4 * L * L); }, P = [9, 9, 9, 12, 10.5, 10.5, 9, 9, 9, 12, 10.5, 10.5];
  assert.equal(g.pos.length, 12); near(Math.abs(g.pos[5] - g.pos[6]), 30, 1e-9, 'headway: last axle of truck 1 to the first of truck 2');
  const hand = g.pos.reduce((t, x, j) => t + P[j] * il(x), 0) - 0.2 * L * L / 8;   // −966.27 trucks − 250.00 lane = −1216.27 kip-ft
  near(hand, -1216.27, 0.01, 'hand value'); near(r.min, hand, 0.002 * 1216, 'engine vs hand');
  const r0 = pier({}); near(r0.min, -1222.2481913185, 1e-6, 'search ≥ 30 ft (before MBE30, unchanged without mHmax)'); assert.equal(r0.minG.lab, '1×2 Legal-Lane H=36.5');
  assert.ok(r0.min <= r.min + 1e-9, 'the search envelope includes the 30 ft case');
  const rz = pier({ mHmax: 0 }); assert.equal(rz.min, r0.min, 'mHmax 0 = absent');
});

test('vehicleList: the lane-type model has hmin = hmax = 30 ft and says so; the other legal vehicles keep the shared preset', () => {
  const V = RT.vehicleList({ on: ['Legal-Lane', 'Type3-3', 'SU4'] }, PRE, { adtt: 2000 }).list, L = V.find(v => v.key === 'Legal-Lane');
  assert.equal(L.multi.on, true); assert.equal(L.multi.hmin, 30); assert.equal(L.multi.hmax, 30); assert.equal(L.multi.scale, 1);
  assert.ok(/two at 30 ft for/.test(L.label) && !/30 ft\+/.test(L.label), L.label);
  ['Type3-3', 'SU4'].forEach(k => assert.deepEqual(JSON.parse(JSON.stringify(V.find(v => v.key === k).multi)), JSON.parse(JSON.stringify(PRE[k].multi))));
  assert.equal(PRE['Legal-Lane'].multi.hmax, undefined, 'shared/vehicles.js unchanged (Moving Load Generator still searches)');
});

test('the app\'s three continuous spans: the lane-type run\'s governing two-truck cases are all at H = 30 ft', () => {
  const C = M.defaultProject(); C.rating = { phiC: 1, phiS: 1, veh: { on: ['Legal-Lane'] } };
  const R = RU.fromAnalysis(C, 0).R, L = RT.vehicleList(C.rating.veh, PRE, { adtt: 2000 }).list[0];
  const run = R.vehicle({ short: L.short, axles: L.axles, udl: L.udl, neglect: L.neglect, multi: L.multi, im: 33 });
  const labs = new Set(); Object.values(run.at).forEach(a => a.forEach(q => q && [q.max, q.min].forEach(g => { if (g && / H=/.test(g.lab)) labs.add(g.lab.replace(/^.* H=/, 'H=')); })));
  assert.ok(labs.size > 0, 'some effects are governed by two trucks'); assert.deepEqual([...labs], ['H=30']);
  const B = RU.build({ P: C, g: 0, src: 'analysis', veh: true }); assert.ok(!B.err, B.err); assert.ok(B.veh.list[0].rows, B.veh.list[0].err);
});
