// Moving Load Generator: the live-load engine (shared/moving-load.js with shared/vehicles.js, as the page loads them) checked against the
// two-span continuous influence-line examples of the FHWA LRFD superstructures Reference Manual (verification run 2026-12-08, local PDF;
// pending/Moving Load Generator.md "Verification against published worked examples"). The shared files are only read, not changed.
//
// Source: FHWA, "Load and Resistance Factor Design (LRFD) for Highway Bridge Superstructures - Reference Manual", Publication No.
// FHWA-NHI-15-047 (July 2015), Chapter 4, Art. 4.4.3.1, examples with Figures 4.4.3.1-4 to 4.4.3.1-8, pp. 4.57 to 4.62.
//   Bridge: two equal continuous spans of 100 ft, prismatic; section at 0.4 L1 = 40 ft.
//   (1) Maximum positive HL-93 moment at 0.4 L1 (design truck with 14 ft rear spacing, IM 1.33 on the truck, lane 0.64 klf on the positive
//       part of the influence line), times LLDF 0.813: published 1,838 kip-ft. The manual reads influence ordinates at tenth points from a
//       figure and interpolates linearly: axle ordinates 13.5, 20.6, 14.7 kip-ft/kip, lane area 960 ft^2.
//   (2) Fatigue truck (8/32/32 kips at 14 ft and 30 ft fixed, IM 1.15, LLDF 0.752), shear at 0.4 L1: published +20.9 and -16.6 kips,
//       range 37.5 kips, from two-decimal ordinates (0.52, 0.21, 0.10; -0.48, -0.12).
// By hand (exact influence lines of two equal prismatic spans, unit load at x in span 1: M_B = -x(L - x)(L + x)/(4L^2); in span 2, with
// e = 2L - x: M_B = -e(L^2 - e^2)/(4L^2); M(0.4L) = simple-span moment + 0.4 M_B; V(0.4L) = R_A - [x < 0.4L], R_A = (L - x)/L + M_B/L):
//   (1) ordinates at 26, 40, 54 ft: 13.176, 20.640, 14.575 (the manual's 13.5 comes from reading 10.8 at 0.2 L1, where the exact ordinate
//       is 10.08; 20.6 and 14.7 are its rounding); truck 8(13.176) + 32(20.640) + 32(14.575) = 1232.27; positive area of span 1 = 950.0 ft^2
//       (manual 960, same cause), lane 0.64(950.0) = 608.0; per lane 1.33(1232.27) + 608.0 = 2246.93 kip-ft; x 0.813 = 1826.8 kip-ft vs
//       published 1,838 (-0.6 %: the manual's approximate ordinates). Without IM: 1840.27 per lane.
//   (2) best truck positions (searched): max +27.648 kips per lane with IM, x 0.752 = +20.79 (published +20.9);
//       -22.402 per lane, x 0.752 = -16.85 (published -16.6); range 37.64 (published 37.5). Differences: the manual's two-decimal ordinates.
// The engine reports the effect per lane with IM (DF = 1 here); its values are compared with the exact hand values (tight) and with the
// published values to the manual's own approximation (1 % for (1), 0.3 kips for (2)).
// Result (2026-12-08): the engine equals the exact influence-line values; the published values differ only by the manual's approximation
// of the ordinates. Nothing to raise.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';

const w = loadShared('vehicles.js', 'moving-load.js'), V = w.SharedVehicles.build(), ML = w.SharedMovingLoad, P = V.presets;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
const SEG = [{ len: 0, bt: 16, tt: 1, D: 54, tw: 0.5625, bb: 18, tb: 1.5, Io: 100000, I: 100000, bad: false }];   // prismatic: EI does not matter
const base = (im) => ({ spans: [100, 100], E: 29000, segs: SEG, dirs: [1, -1], imp: { method: 'const', val: im, S: 6.5, bal: false, onUdl: false },
  llf: 1.75, dfM: [1], dfV: [1], dfNeg: 0, step: 1, hStep: 2, rail: false, stdLane: null });
// HL-93 as the page's readModel() builds it after applyPreset('HL93-Truck'), DF = 1 (one lane)
function hl93(im) { const p = P['HL93-Truck'];
  return { ...base(im), axles: p.axles.map(a => [...a]), short: 'HL93-Truck', udl: { ...p.udl }, vK: p.vary.k, vMin: p.vary.min, vMax: p.vary.max,
    neglect: p.neglect, secondary: p.secondary, multi: p.multi.on, mScale: p.multi.scale, mHmin: p.multi.hmin, mFixed: p.multi.fixed }; }
// the LRFD 3.6.1.4.1 fatigue truck as a user vehicle: 8 / 32 / 32 kips at 14 ft and 30 ft (fixed), no lane load
function fatigue(im) { return { ...base(im), axles: [[8, 0], [32, 14], [32, 30]], short: 'Fatigue', udl: { w: 0 }, vK: 0, vMin: 0, vMax: 0,
  neglect: false, secondary: null, multi: false, mScale: 1, mHmin: 50, mFixed: false }; }
const run = m => ML.analyze(m, { Lb: 'span', aL: 100, refine: true, vehicles: P });
const eff = (R, t, x) => { const i = R.effs.findIndex(e => e.t === t && Math.abs(e.x - x) < 1e-6); assert.ok(i >= 0, `${t} at ${x}`); return R.res[i]; };

// exact influence lines of two equal spans, L = 100 ft, section a = 40 ft
const L = 100, A = 40;
const MB = x => x <= L ? -x * (L - x) * (L + x) / (4 * L * L) : -(2 * L - x) * (L * L - (2 * L - x) ** 2) / (4 * L * L);
const ilM = x => (x < 0 || x > 2 * L) ? 0 : (x <= L ? (x <= A ? x * (L - A) / L : A * (L - x) / L) : 0) + MB(x) * A / L;
const ilV = x => (x < 0 || x > 2 * L) ? 0 : (x <= L ? (L - x) / L : 0) + MB(x) / L - (x < A ? 1 : 0);

test('hand: exact moment ordinates at 0.4 L1 (tenth points 5.01 / 10.08 / 15.27 / 20.64 / 16.25 / 12.16 / 8.43 / 5.12 / 2.29)', () => {
  [[10, 5.01], [20, 10.08], [30, 15.27], [40, 20.64], [50, 16.25], [60, 12.16], [70, 8.43], [80, 5.12], [90, 2.29]].forEach(([x, y]) => near(ilM(x), y, 0.005, `ordinate at ${x}`));
  let area = 0; const n = 20000; for (let i = 0; i < n; i++) area += Math.max(0, ilM((i + 0.5) * L / n)) * L / n;
  near(area, 950.0, 0.01, 'positive area (span 1)');
});

test('NHI-15-047 4.4.3.1 example: HL-93 positive moment at 0.4 L1, two 100 ft spans (published 1,838 kip-ft with LLDF 0.813)', () => {
  const truck = 8 * ilM(26) + 32 * ilM(40) + 32 * ilM(54), hand = 1.33 * truck + 0.64 * 950.0;
  near(truck, 1232.27, 0.01, 'truck at 26 / 40 / 54 ft');
  const r = eff(run(hl93(1.33)), 'M', 40);
  near(r.max, hand, 0.05, 'engine vs exact hand, per lane with IM');
  assert.equal(JSON.stringify(r.maxG.pos), '[26,40,54]', 'truck position: 32-kip axle at 0.4 L1, 14 ft spacing, 8-kip axle toward the abutment');
  near(eff(run(hl93(1.0)), 'M', 40).max, truck + 0.64 * 950.0, 0.05, 'engine vs hand without IM');
  near(0.813 * r.max, 1838, 0.01 * 1838, 'x LLDF 0.813 vs published (manual uses approximate ordinates)');
});

test('NHI-15-047 4.4.3.1 example: fatigue truck shear at 0.4 L1 (published +20.9 / -16.6 kips, range 37.5, LLDF 0.752)', () => {
  near(ilV(40), 0.516, 5e-4, 'ordinate just right of the section (manual 0.52)'); near(ilV(39.999999), -0.484, 5e-4, 'just left (manual -0.48)');
  const R = run(fatigue(1.15)), v = eff(R, 'V', 40);
  near(v.max, 27.648, 0.005, 'engine max shear per lane with IM'); near(v.min, -22.402, 0.005, 'engine min shear per lane with IM');
  // the same extremes by a brute-force search of truck positions on the exact influence line
  let mx = -1e9, mn = 1e9; for (let p = -60; p <= 260; p += 0.01) for (const d of [1, -1]) { const s = 8 * ilV(p) + 32 * ilV(p + 14 * d) + 32 * ilV(p + 44 * d); mx = Math.max(mx, s); mn = Math.min(mn, s); }
  near(v.max, 1.15 * mx, 0.01, 'max vs hand search'); near(v.min, 1.15 * mn, 0.01, 'min vs hand search');
  near(0.752 * v.max, 20.9, 0.3, 'x LLDF 0.752 vs published +20.9'); near(0.752 * v.min, -16.6, 0.3, 'vs published -16.6');
  near(0.752 * (v.max - v.min), 37.5, 0.3, 'range vs published 37.5');
});
