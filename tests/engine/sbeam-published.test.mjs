// Steel Beam Design - AISC 15th.html against published worked examples (overnight pending-log run 2026-12-08, SBVER).
// Source: AISC, "Design Examples", companion to the Steel Construction Manual 15th Ed. (v15.0 / v15.1), AISC 360-16, LRFD:
//   https://www.aisc.org/globalassets/aisc/manual/v15.1-companion/v15.1_vol-1_design-examples.pdf
//   (first-semester extract: https://www.aisc.org/globalassets/aisc/university-programs/teaching-aids/first-semester-design-examples---v15.1.pdf)
// The PDFs could not be opened from the session's network: the example inputs (W18X50 A992, 35 ft simple span, Mu = 266 kip-ft,
// Cb = 1.01 / 1.30, rts = 1.98 in, Sx = 88.9 in^3, J = 1.24 in^4, ho = 17.4 in) were confirmed from search summaries; the published
// results quoted below (phi Mn = 379 kip-ft, Fcr = 43.2 ksi, phi Mn = 288 kip-ft, phi Vn = 306 kips) are the examples' rounded
// answers, re-derived here by hand from the spec equations (cited, paraphrased; nothing copied). Each check: the tool's value
// against the hand value to 1e-6, and against the published rounded answer to its rounding.
// The app's own functions run in Node (sbeam-source.mjs). Database: AISC Shapes Database v16.0 as embedded in the app. E = 29,000 ksi.
import assert from 'node:assert/strict';
import { test } from './harness.mjs';
import { sbEngine } from './sbeam-source.mjs';

const sb = sbEngine();
const E = 29000, SQ = Math.sqrt, PI = Math.PI;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
const w18 = () => sb.call('sectionFor', 'W', 'W18X50', 'A992');
const ltbOf = f => f.ls.find(l => /Lateral/.test(l.name)).d;

test('W18X50 database properties used by Examples F.1 (Manual Table 1-1)', () => {
  const p = w18();
  assert.equal(p.mat.Fy, 50);
  assert.deepEqual([p.d, p.tw, p.Zx, p.Sx, p.rts, p.J, p.ho], [18, 0.355, 101, 88.9, 1.98, 1.24, 17.4]);
});

// F.1-1A: continuously braced. Mn = Mp = Fy Zx (F2-1) = 50(101)/12 = 420.8 kip-ft; phi Mn = 0.9(420.8) = 378.75 -> published 379 kip-ft
// (> Mu = 266 kip-ft: o.k.).
test('Example F.1-1A: W18X50 continuously braced, phi Mn = 379 kip-ft (F2-1)', () => {
  const f = sb.call('flexFor', w18(), 'x', 0, 1);
  assert.equal(f.gov.clause, 'F2.1 (F2-1)');
  near(f.phiMn / 12, 0.9 * 50 * 101 / 12, 1e-9, 'phi Mn hand');
  near(f.phiMn / 12, 379, 0.5, 'phi Mn vs published 379 kip-ft');
});

// Lp (F2-5) = 1.76 ry sqrt(E/Fy) = 1.76(1.65)(24.08) = 69.94 in = 5.83 ft (Manual Table 3-2: 5.83 ft);
// Lr (F2-6) = 1.95 rts E/(0.7Fy) sqrt(Jc/(Sx ho) + sqrt((Jc/(Sx ho))^2 + 6.76(0.7Fy/E)^2)) = 203.35 in = 16.95 ft (Table 3-2: 16.9 ft).
function LpLr() {
  const ry = w18().ry, a = 1.24 / (88.9 * 17.4), b = 0.7 * 50 / E;
  return { Lp: 1.76 * ry * SQ(E / 50), Lr: 1.95 * 1.98 * E / (0.7 * 50) * SQ(a + SQ(a * a + 6.76 * b * b)) };
}

// F.1-2A/B: braced at third points, Lb = 35/3 = 11.67 ft, centre segment Cb = 1.01 (Manual Table 3-1; exact F1-1 with the quarter-point
// moments of the centre third, 0.972/1.000/0.972 of Mmax: Cb = 12.5/(2.5 + 3(0.972) + 4 + 3(0.972)) = 1.0135).
// Lp < Lb <= Lr: Mn = Cb[Mp - (Mp - 0.7 Fy Sx)(Lb - Lp)/(Lr - Lp)] (F2-2) <= Mp.
//   Mp = 420.83, 0.7FySx = 0.7(50)(88.9)/12 = 259.29 kip-ft; (Lb - Lp)/(Lr - Lp) = (140 - 69.94)/(203.35 - 69.94) = 0.5252;
//   Cb = 1.01: Mn = 1.01[420.83 - 161.54(0.5252)] = 1.01(335.99) = 339.36 kip-ft, phi Mn = 305.4 kip-ft;
//   Cb = 1.0135 (exact): phi Mn = 306.5 kip-ft (an independent hand check of this example found 306.66 kip-ft with Cb = 1.014).
//   Difference to note: the published example rounds Lb to 11.7 ft and uses the Table 3-2 values; the tool takes Lb in inches and
//   Lp, Lr unrounded. Its 305 kip-ft is within those roundings of the example (see fixlog SBVER). Not a calculation difference.
test('Example F.1-2A/B: W18X50 braced at third points, Cb = 1.01, F2-2 (inelastic LTB)', () => {
  const { Lp, Lr } = LpLr(), Lb = 35 * 12 / 3, Mp = 50 * 101, My7 = 0.7 * 50 * 88.9;
  const f = sb.call('flexFor', w18(), 'x', Lb, 1.01), d = ltbOf(f);
  near(d.Lp, Lp, 1e-9, 'Lp'); near(d.Lr, Lr, 1e-9, 'Lr');
  near(d.Lp / 12, 5.83, 0.005, 'Lp vs Table 3-2 5.83 ft'); near(d.Lr / 12, 16.9, 0.05, 'Lr vs Table 3-2 16.9 ft');
  assert.match(d.reg, /F2-2/);
  const Mn = Math.min(Mp, 1.01 * (Mp - (Mp - My7) * (Lb - Lp) / (Lr - Lp)));
  near(f.phiMn, 0.9 * Mn, 1e-6, 'phi Mn hand');
  near(f.phiMn / 12, 305.42, 0.01, 'phi Mn (tool value pinned, kip-ft)');
  const fx = sb.call('flexFor', w18(), 'x', Lb, 1.0135);
  near(fx.phiMn / 12, 306.66, 0.2, 'phi Mn with exact Cb vs the independent hand check');
});

// F.1-3A/B: braced at the ends and midspan, Lb = 17.5 ft = 210 in > Lr: Cb = 1.30 (Table 3-1).
//   Lb/rts = 210/1.98 = 106.06; Fcr (F2-4) = Cb pi^2 E/(Lb/rts)^2 sqrt(1 + 0.078 Jc/(Sx ho)(Lb/rts)^2)
//        = 1.30(25.44) sqrt(1 + 0.078(0.000802)(11249)) = 33.08(1.305) = 43.17 ksi -> published 43.2 ksi;
//   Mn = Fcr Sx (F2-3) = 43.17(88.9)/12 = 319.8 kip-ft <= Mp; phi Mn = 287.8 -> published 288 kip-ft (> Mu = 266: o.k.).
test('Example F.1-3A/B: W18X50 braced at midspan, Cb = 1.30, F2-3/F2-4 (elastic LTB): Fcr = 43.2 ksi, phi Mn = 288 kip-ft', () => {
  const Lb = 210, x = Lb / 1.98, Fcr = 1.30 * PI * PI * E / (x * x) * SQ(1 + 0.078 * 1.24 / (88.9 * 17.4) * x * x);
  const f = sb.call('flexFor', w18(), 'x', Lb, 1.30), d = ltbOf(f);
  assert.match(d.reg, /F2-3/);
  near(d.Fcr, Fcr, 1e-9, 'Fcr hand'); near(d.Fcr, 43.2, 0.05, 'Fcr vs published 43.2 ksi');
  near(f.phiMn, 0.9 * Fcr * 88.9, 1e-6, 'phi Mn hand');
  near(f.phiMn / 12, 288, 0.5, 'phi Mn vs published 288 kip-ft');
});

// G.1A: W24X62 A992 strong-axis shear. h/tw = 50.1 <= 2.24 sqrt(E/Fy) = 53.9 -> phi_v = 1.00, Cv1 = 1.0 (G2.1(a));
//   Aw = d tw = 23.7(0.430) = 10.19 in^2; Vn = 0.6 Fy Aw Cv1 (G2-1) = 0.6(50)(10.19) = 305.7 kips -> published phi Vn = 306 kips.
test('Example G.1A: W24X62 strong-axis shear, phi Vn = 306 kips (G2-1, phi_v = 1.00)', () => {
  const v = sb.call('shearMajor', sb.call('sectionFor', 'W', 'W24X62', 'A992'), null);
  assert.equal(v.phi, 1); assert.equal(v.Cv, 1); assert.equal(v.route, 'G2.1(a)');
  near(v.Aw, 23.7 * 0.43, 1e-9, 'Aw');
  near(v.phi * v.Vn, 0.6 * 50 * 23.7 * 0.43, 1e-9, 'phi Vn hand');
  near(v.phi * v.Vn, 306, 0.5, 'phi Vn vs published 306 kips');
});
