// Moving Load Generator: the live-load engine (shared/moving-load.js with shared/vehicles.js, as the page loads them) checked against a
// published table of HL-93 simple-span moments and shears (overnight pending-log run, 2026-12-08; pending/Moving Load Generator.md
// "Verification against published worked examples"). The shared files are only read (loadShared), not changed. The source is cited and
// its numbers paraphrased; no text is copied. The page could not be opened in this session (the network allows search only), so the
// numbers are those the search-result summary gave; each is re-derived by hand below.
//
// Source: Caltrans Bridge Design Memo 4.7, "Maximum Moments and Shears for HL-93 and P15 Loads" (October 2023), Table 4.7.2
// (HL-93: design truck or design tandem, with the design lane load, one lane, simple span):
//   https://dot.ca.gov/-/media/dot-media/programs/engineering/documents/bridgedesignmemos/04/202310-bdm0407maximummomentsandshearsforhl-93andp15loads-a11y.pdf
//   Span 30 ft:  moment 397.0 kip-ft without IM, 504.3 with IM; shear 59.2 kips without IM, 75.6 with IM.
//   Span 100 ft: moment 2320.0 kip-ft without IM, 2821.6 with IM; shear 97.3 kips without IM, 118.8 with IM.
// By hand (AASHTO LRFD 3.6.1.2 design truck 8/32/32 kips at 14 ft, design tandem 2 x 25 kips at 4 ft, lane 0.64 klf; IM = 33 % on the
// truck or tandem only, 3.6.2.1). The tabulated moment is the moment at midspan (it equals the midspan influence-line sums below):
//   30 ft, midspan moment: tandem 25 x 7.5 + 25 x 5.5 = 325.0 (governs over the truck, 32 x 7.5 + 8 x 0.5 = 244); lane 0.64 x 30^2 / 8
//     = 72.0; 325.0 + 72.0 = 397.0; with IM 1.33 x 325.0 + 72.0 = 504.25.
//   30 ft, end shear: truck 32 + 32 x 16/30 + 8 x 2/30 = 49.60 (tandem 25 + 25 x 26/30 = 46.67); lane 0.64 x 30 / 2 = 9.60;
//     49.60 + 9.60 = 59.20; with IM 1.33 x 49.60 + 9.60 = 75.57.
//   100 ft, midspan moment: truck 32 x 25 + 32 x 18 + 8 x 18 = 1520.0; lane 0.64 x 100^2 / 8 = 800.0; 2320.0; with IM 2021.6 + 800 = 2821.6.
//   100 ft, end shear: truck 32 + 32 x 0.86 + 8 x 0.72 = 65.28; lane 32.0; 97.28; with IM 86.82 + 32.0 = 118.82.
// The engine reports the effect per lane with IM (DF = 1 here) at its sections; the published midspan and end values are compared with
// the effects at x = L/2 and at the support. The design truck's variable rear spacing (14 to 30 ft) is swept by the engine; 14 ft
// governs both spans, as in the table.
// Result (2026-12-08): every value matches the table to its 0.1 rounding. Nothing to raise.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';

const w = loadShared('vehicles.js', 'moving-load.js'), V = w.SharedVehicles.build(), ML = w.SharedMovingLoad, P = V.presets;
// a model as the page's readModel() builds it after applyPreset('HL93-Truck'), with DF = 1 (one lane) and a stiff prismatic girder
// (a simple span's moments and shears do not depend on EI).
function model(L, im) {
  const p = P['HL93-Truck'];
  return {
    spans: [L], E: 29000, segs: [{ len: 0, bt: 16, tt: 1, D: 54, tw: 0.5625, bb: 18, tb: 1.5, Io: 100000, I: 100000, bad: false }],
    axles: p.axles.map(a => [...a]), short: 'HL93-Truck', stdLane: null, udl: { ...p.udl }, vK: p.vary.k, vMin: p.vary.min, vMax: p.vary.max,
    neglect: p.neglect, dirs: [1, -1], secondary: p.secondary, multi: p.multi.on, mScale: p.multi.scale, mHmin: p.multi.hmin, mFixed: p.multi.fixed,
    imp: { method: 'const', val: im, S: 6.5, bal: false, onUdl: false }, llf: 1.75, dfM: [1], dfV: [1], dfNeg: 0, step: 1, hStep: 2, rail: false,
  };
}
const run = (L, im) => ML.analyze(model(L, im), { Lb: 'span', aL: 100, refine: true, vehicles: P });
const eff = (R, t, x) => { const i = R.effs.findIndex(e => e.t === t && Math.abs(e.x - x) < 1e-6); assert.ok(i >= 0, `${t} at ${x}`); return R.res[i]; };
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);

test('preset: HL-93 truck 8/32/32 kips, 14-30 ft rear spacing, lane 0.64 klf, secondary design tandem 2 x 25 kips at 4 ft', () => {
  const p = P['HL93-Truck'], t = P[p.secondary];
  assert.equal(JSON.stringify(p.axles.map(a => a[0])), '[8,32,32]'); near(p.vary.min, 14, 0, 'min spacing'); near(p.vary.max, 30, 0, 'max spacing');
  near(p.udl.w, 0.64, 0, 'lane'); assert.equal(p.secondary, 'HL93-Tandem'); assert.equal(JSON.stringify(t.axles.map(a => a[0])), '[25,25]');
});

for (const [L, M0, M1, V0, V1] of [[30, 397.0, 504.3, 59.2, 75.6], [100, 2320.0, 2821.6, 97.3, 118.8]]) {
  test(`published (Caltrans BDM 4.7 Table 4.7.2), span ${L} ft: midspan M ${M0} / ${M1} kip-ft, end V ${V0} / ${V1} kips (no IM / IM)`, () => {
    const A = run(L, 1.0), B = run(L, 1.33);
    near(eff(A, 'M', L / 2).max, M0, 0.05, 'M without IM'); near(eff(B, 'M', L / 2).max, M1, 0.05, 'M with IM');
    const vA = Math.max(...A.effs.map((e, i) => e.t === 'V' ? Math.abs(A.res[i].max) : 0)), vB = Math.max(...B.effs.map((e, i) => e.t === 'V' ? Math.abs(B.res[i].max) : 0));
    near(vA, V0, 0.05, 'max V without IM'); near(vB, V1, 0.05, 'max V with IM');
  });
}
