// Steel Beam Design - AISC 15th.html against published worked examples.
// Source: AISC, "Design Examples", V16.0 Companion to the AISC Steel Construction Manual, Vol. 1 (local licensed copy, read
// 2026-12-08, SBVER2), Examples F.1-1A, F.1-2A/B, F.1-3B (pages F-7 to F-15), F.2-1B, F.2-2B (F-18 to F-21), G.1A/B, G.2B
// (G-3 to G-6), LRFD. Only numbers and citations are used here; nothing is copied. The v16.0 examples are written to
// AISC 360-22; the equations used below (F1-1, F2-1 to F2-6, F2-8b, G2-1 to G2-3, G1 resistance factors) are the same in
// AISC 360-16, the edition of the tool. (The first pass, overnight 2026-12-08, had these numbers from search summaries of
// the v15.1 companion; every one was re-checked against the v16.0 PDF and is unchanged, except F.1-2B, now pinned to the
// published 304 kip-ft with the rounding reason.)
// Each check: the tool's value against the hand value to 1e-6, and against the published rounded answer to its rounding.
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

// F.1-2A/B: braced at third points, Lb = 35/3 = 11.67 ft, centre segment Cb = 1.01 (F1-1 with the quarter-point moments of the
// centre third, 0.972/1.000/0.972 of Mmax: Cb = 12.5/(2.5 + 3(0.972) + 4 + 3(0.972)) = 1.0135, shown as 1.01; page F-10).
// Lp < Lb <= Lr: Mn = Cb[Mp - (Mp - 0.7 Fy Sx)(Lb - Lp)/(Lr - Lp)] (F2-2) <= Mp.
//   Published (F.1-2B, page F-11): Lp = 5.83 ft, Lr = 16.9 ft, Lb = 11.7 ft (all rounded), Mn = 4,060 kip-in = 338 kip-ft,
//   phi Mn = 304 kip-ft; F.1-2A (chart, Cb = 1 taken conservatively) about 302 kip-ft.
//   Tool (unrounded): Mp = 5,050, 0.7FySx = 3,111.5 kip-in; (Lb - Lp)/(Lr - Lp) = (140 - 69.94)/(203.35 - 69.94) = 0.5252;
//   Mn = 1.01[5,050 - 1,938.5(0.5252)] = 4,072.6 kip-in = 339.4 kip-ft, phi Mn = 305.4 kip-ft.
//   Difference +1.4 kip-ft (0.5%) = rounding only: with the published rounded Lb, Lp, Lr the same equation gives
//   (11.7 - 5.83)/(16.9 - 5.83) = 0.5303, Mn = 1.01[5,050 - 1,938.5(0.5303)] = 4,062 kip-in (published 4,060). Not a calculation difference.
test('Example F.1-2A/B: W18X50 braced at third points, Cb = 1.01, F2-2 (inelastic LTB): published phi Mn = 304 kip-ft', () => {
  const { Lp, Lr } = LpLr(), Lb = 35 * 12 / 3, Mp = 50 * 101, My7 = 0.7 * 50 * 88.9;
  const f = sb.call('flexFor', w18(), 'x', Lb, 1.01), d = ltbOf(f);
  near(d.Lp, Lp, 1e-9, 'Lp'); near(d.Lr, Lr, 1e-9, 'Lr');
  near(d.Lp / 12, 5.83, 0.005, 'Lp vs published 5.83 ft'); near(d.Lr / 12, 16.9, 0.05, 'Lr vs published 16.9 ft');
  assert.match(d.reg, /F2-2/);
  const Mn = Math.min(Mp, 1.01 * (Mp - (Mp - My7) * (Lb - Lp) / (Lr - Lp)));
  near(f.phiMn, 0.9 * Mn, 1e-6, 'phi Mn hand');
  near(f.phiMn / 12, 305.42, 0.01, 'phi Mn (tool value pinned, kip-ft)');
  near(f.phiMn / 12, 304, 1.5, 'phi Mn vs published 304 kip-ft (rounded Lb, Lp, Lr in the example)');
  const MnPub = 1.01 * (Mp - (Mp - My7) * (11.7 - 5.83) / (16.9 - 5.83));
  near(MnPub, 4060, 5, 'the published rounded inputs reproduce Mn = 4,060 kip-in');
  const fx = sb.call('flexFor', w18(), 'x', Lb, 1.0135);
  near(fx.phiMn / 12, 306.66, 0.2, 'phi Mn with the unrounded Cb = 1.0135');
});

// F.1-3A/B: braced at the ends and midspan, Lb = 17.5 ft = 210 in > Lr: Cb = 1.30 (F1-1, page F-14).
//   Lb/rts = 210/1.98 = 106.06; Fcr (F2-4) = Cb pi^2 E/(Lb/rts)^2 sqrt(1 + 0.078 Jc/(Sx ho)(Lb/rts)^2)
//        = 1.30(25.44) sqrt(1 + 0.078(0.000802)(11249)) = 33.08(1.305) = 43.17 ksi -> published 43.2 ksi (page F-15);
//   Mn = Fcr Sx (F2-3) = 43.17(88.9)/12 = 319.8 kip-ft <= Mp; phi Mn = 287.8 -> published Mn = 320 kip-ft, phi Mn = 288 kip-ft (> Mu = 266: o.k.).
test('Example F.1-3A/B: W18X50 braced at midspan, Cb = 1.30, F2-3/F2-4 (elastic LTB): Fcr = 43.2 ksi, phi Mn = 288 kip-ft', () => {
  const Lb = 210, x = Lb / 1.98, Fcr = 1.30 * PI * PI * E / (x * x) * SQ(1 + 0.078 * 1.24 / (88.9 * 17.4) * x * x);
  const f = sb.call('flexFor', w18(), 'x', Lb, 1.30), d = ltbOf(f);
  assert.match(d.reg, /F2-3/);
  near(d.Fcr, Fcr, 1e-9, 'Fcr hand'); near(d.Fcr, 43.2, 0.05, 'Fcr vs published 43.2 ksi');
  near(f.phiMn, 0.9 * Fcr * 88.9, 1e-6, 'phi Mn hand');
  near(f.phiMn / 12, 288, 0.5, 'phi Mn vs published 288 kip-ft');
});

// G.1A/B (pages G-3, G-4): W24X62 A992 strong-axis shear. h/tw = 50.1 <= 2.24 sqrt(E/Fy) = 53.9 -> phi_v = 1.00, Cv1 = 1.0 (G2.1(a));
//   Aw = d tw = 23.7(0.430) = 10.19 in^2; Vn = 0.6 Fy Aw Cv1 (G2-1) = 0.6(50)(10.19) = 305.7 kips -> published Aw = 10.2 in^2, Vn = phi Vn = 306 kips.
test('Example G.1A: W24X62 strong-axis shear, phi Vn = 306 kips (G2-1, phi_v = 1.00)', () => {
  const v = sb.call('shearMajor', sb.call('sectionFor', 'W', 'W24X62', 'A992'), null);
  assert.equal(v.phi, 1); assert.equal(v.Cv, 1); assert.equal(v.route, 'G2.1(a)');
  near(v.Aw, 23.7 * 0.43, 1e-9, 'Aw');
  near(v.phi * v.Vn, 0.6 * 50 * 23.7 * 0.43, 1e-9, 'phi Vn hand');
  near(v.phi * v.Vn, 306, 0.5, 'phi Vn vs published 306 kips');
});

// F.2-1B (page F-18): C15X33.9 A992, continuously braced. All A992 C-shapes are compact; Mn = Mp = Fy Zx (F2-1)
//   = 50(50.8) = 2,540 kip-in = 211.7 kip-ft (published 212), phi Mn = 190.5 kip-ft -> published 191 kip-ft (0.9 x the rounded 212).
const c15 = () => sb.call('sectionFor', 'C', 'C15X33.9', 'A992');
test('Example F.2-1B: C15X33.9 continuously braced, phi Mn = 191 kip-ft (F2-1)', () => {
  const p = c15();
  assert.equal(p.mat.Fy, 50);
  assert.deepEqual([p.d, p.tw, p.Zx, p.Sx], [15, 0.4, 50.8, 42.0]);
  const f = sb.call('flexFor', p, 'x', 0, 1);
  assert.equal(f.gov.clause, 'F2.1 (F2-1)');
  near(f.phiMn, 0.9 * 50 * 50.8, 1e-9, 'phi Mn hand');
  near(f.phiMn / 12, 191, 0.6, 'phi Mn vs published 191 kip-ft');
});

// F.2-2B (pages F-20, F-21): C15X33.9 braced at the ends and fifth points, Lb = 25/5 = 5.00 ft = 60 in, Cb = 1.00.
//   Published (Manual Table 3-8): Lp = 3.18 ft, Lr = 11.2 ft; Mn (F2-2) = 2,300 kip-in = 192 kip-ft, phi Mn = 173 kip-ft.
//   Tool: Lp (F2-5) = 1.76 ry sqrt(E/Fy) = 1.76(0.901)(24.08) = 38.19 in = 3.18 ft; Lr (F2-6, c from F2-8b for a channel)
//   = 134.48 in = 11.21 ft; Mn = 2,540 - (2,540 - 0.7(50)(42.0))(60 - 38.19)/(134.48 - 38.19) = 2,297.6 kip-in = 191.5 kip-ft,
//   phi Mn = 172.3 kip-ft. Difference -0.5 kip-ft = the example's rounding (2,300 kip-in, then 192 kip-ft, then x 0.9).
test('Example F.2-2B: C15X33.9 braced at fifth points, Lp = 3.18 ft, Lr = 11.2 ft, phi Mn = 173 kip-ft (F2-2)', () => {
  const f = sb.call('flexFor', c15(), 'x', 60, 1.0), d = ltbOf(f);
  assert.match(d.reg, /F2-2/);
  near(d.Lp / 12, 3.18, 0.005, 'Lp vs published 3.18 ft'); near(d.Lr / 12, 11.2, 0.05, 'Lr vs published 11.2 ft');
  near(d.Lp, 1.76 * 0.901 * SQ(E / 50), 1e-9, 'Lp hand (F2-5)');
  const Mn = 2540 - (2540 - 0.7 * 50 * 42.0) * (60 - d.Lp) / (d.Lr - d.Lp);
  near(f.phiMn, 0.9 * Mn, 1e-6, 'phi Mn hand');
  near(Mn, 2300, 5, 'Mn vs published 2,300 kip-in');
  near(f.phiMn / 12, 172.32, 0.01, 'phi Mn (tool value pinned, kip-ft)');
  near(f.phiMn / 12, 173, 1.0, 'phi Mn vs published 173 kip-ft');
});

// G.2B (pages G-5, G-6): C15X33.9 A992 strong-axis shear. Aw = d tw = 15.0(0.400) = 6.00 in^2; Cv1 = 1.0 (G2-3, h/tw within
//   1.10 sqrt(kv E/Fy)); Vn = 0.6 Fy Aw Cv1 (G2-1) = 180 kips; G2.1(a) is for rolled I-shapes only, so phi_v = 0.90 (G1):
//   published phi Vn = 162 kips.
test('Example G.2B: C15X33.9 strong-axis shear, phi_v = 0.90, phi Vn = 162 kips (G2-1)', () => {
  const v = sb.call('shearMajor', c15(), null);
  assert.equal(v.phi, 0.9); assert.equal(v.Cv, 1);
  near(v.Aw, 6.0, 1e-9, 'Aw'); near(v.Vn, 180, 1e-9, 'Vn');
  near(v.phi * v.Vn, 162, 1e-9, 'phi Vn vs published 162 kips');
});

// ---------------------------------------------------------------------------------------------------------------------------------------
// Added 2026-12-13 (SBM-1), same source (AISC Design Examples V16.0 Companion, Vol. 1, local PDF): HSS flexure F.7B and F.8B
// (pp. F-34 to F-41), combined forces H.1B (pp. H-4, H-5) and composite beam I.1 (pp. I-4 to I-12), LRFD. The v16.0 examples are written
// to AISC 360-22; the equations used here (F7-1 to F7-4, F7-10, F7-12, F7-13, E3, F2/F3, F6, H1-1a, I3.2a, I8.2a) read the same in
// AISC 360-16, the edition of the tool.
const hss = (lbl) => sb.call('sectionFor', 'HSSR', lbl, 'A500C_R');

// F.7B: HSS10X6X3/16, A500 Gr. C (Fy 50), Lb = 21 ft = 252 in, Cb = 1.14 (F1-1 with 1.00 / 0.750 / 1.00 / 0.750).
//   Flange b/t 31.5: lambda_p 27.0 < 31.5 < lambda_r 33.7 -> noncompact; F7-2: Mn = 900 - (900 - 50(14.9))(31.5 - 27.0)/(33.7 - 27.0)
//   = 796 kip-in (published, with the rounded lambdas). Tool (the 360-16 form of F7-2, 3.57(b/t)sqrt(Fy/E) - 4.0, unrounded): 796.6 kip-in.
//   LTB (F7.4): Lp (F7-12) = 0.13 E ry sqrt(J Ag)/Mp = 210 in, Lr (F7-13) = 5,580 in; F7-10 with Cb 1.14 = 1,020 kip-in > Mp -> 900.
//   FLB governs: phi Mn = 0.9(796.6)/12 = 59.75 kip-ft -> published 59.7 kip-ft. MATCH.
test('Example F.7B: HSS10X6X3/16 Gr. C, noncompact flange (F7-2) governs, Lp 210 in, Lr 5,580 in, phi Mn = 59.7 kip-ft', () => {
  const p = hss('HSS10X6X3/16'), f = sb.call('flexFor', p, 'x', 252, 1.14);
  assert.equal(f.gov.clause, 'F7.2 (F7-2)');
  const ltb = f.ls.find(l => /Lateral/.test(l.name));
  near(ltb.d.Lp, 0.13 * E * 2.52 * SQ(73.8 * 5.37) / 900, 0.5, 'Lp vs hand (F7-12)'); near(ltb.d.Lp, 210, 0.5, 'Lp vs published 210 in');
  near(ltb.d.Lr, 5580, 2, 'Lr vs published 5,580 in'); near(ltb.Mn, 900, 1e-9, 'LTB capped at Mp (published 1,020 > 900)');
  near(f.Mn, 796, 1, 'Mn vs published 796 kip-in'); near(f.phiMn / 12, 59.75, 0.01, 'phi Mn (tool value pinned)');
  near(f.phiMn / 12, 59.7, 0.06, 'phi Mn vs published 59.7 kip-ft');
});

// F.8B: HSS8X8X3/16, A500 Gr. C, continuously braced. b/t 43.0 > lambda_r 33.7 -> slender flange, F7-3 Mn = Fy Se; be (F7-4)
//   = 1.92(0.174)sqrt(E/Fy)[1 - (0.38/43.0)sqrt(E/Fy)] = 6.33 in (published and tool: 6.332). The example then takes Se the
//   conservative way, removing the ineffective width b - be = 1.15 in from BOTH flanges (no neutral-axis shift): I_eff 48.3 in^4,
//   Se = 12.1 in^3, Mn = 605 kip-in, phi Mn = 45.4 kip-ft, and notes that this is below the Manual Table 3-13 value. The tool takes
//   the exact effective section (ineffective width removed from the compression flange only, neutral axis shifted 0.151 in toward the
//   tension flange): Se = 12.34 in^3, Mn = 617.1 kip-in, phi Mn = 46.28 kip-ft = the Manual Table 3-13 value 46.3 kip-ft quoted in
//   Example F.8A. DIFFERENCE explained (method: the example's simplification, which it calls conservative; +2.0 %).
test('Example F.8B: HSS8X8X3/16 Gr. C, slender flange (F7-3/F7-4), be = 6.33 in; phi Mn 46.3 (Table 3-13) vs the example\'s simplified 45.4', () => {
  const p = hss('HSS8X8X3/16'), f = sb.call('flexFor', p, 'x', 0, 1), d = f.gov.d;
  assert.equal(f.gov.clause, 'F7.2 (F7-3/4)');
  const t = 0.174, rEF = SQ(E / 50);
  near(d.be, 1.92 * t * rEF * (1 - 0.38 / 43.0 * rEF), 0.005, 'be vs hand (F7-4, b/t 43.0)'); near(d.be, 6.33, 0.005, 'be vs published 6.33 in');
  near(d.Se, 12.342, 0.001, 'Se, exact effective section (tool)');
  const Ieff = 54.4 - 2 * ((8 - 3 * t - d.be) * t ** 3 / 12 + (8 - 3 * t - d.be) * t * ((8 - t) / 2) ** 2);
  near(Ieff, 48.3, 0.05, 'the example\'s symmetric removal: I_eff 48.3 in^4'); near(Ieff / 4, 12.1, 0.05, 'the example\'s Se 12.1 in^3');
  near(f.phiMn / 12, 46.28, 0.01, 'phi Mn (tool value pinned)'); near(f.phiMn / 12, 46.3, 0.05, 'phi Mn vs Manual Table 3-13 (Example F.8A) 46.3');
  near(0.9 * 50 * 12.1 / 12, 45.4, 0.05, 'the example\'s phi Mn from Se 12.1');
});

// H.1B: W14X99 A992, Lcx = Lcy = Lb = 14 ft, pinned, Cb = 1.0; Pu 400 kips, Mux 250, Muy 80.0 kip-ft (second-order). Published (Manual
//   Table 6-1): phi Pn 1,130 kips, phi Mnx 642 kip-ft, phi Mny 311 kip-ft; Pr/Pc = 0.354 >= 0.2 -> H1-1a = 0.929.
//   Tool: phi Pn 1,127.2 (E3; Fcr 43.04 ksi), phi Mnx 642.2 (noncompact flange, F3 -> F2 LTB governs), phi Mny 311.2 (F6-2);
//   H1-1a with these = 0.9295. MATCH (the published capacities are table values rounded to three figures).
test('Example H.1B: W14X99, Lc = Lb = 14 ft: phi Pn 1,130, phi Mnx 642, phi Mny 311 kip-ft, H1-1a = 0.929', () => {
  const p = sb.call('sectionFor', 'W', 'W14X99', 'A992');
  const fx = sb.call('flexFor', p, 'x', 168, 1.0), fy = sb.call('flexFor', p, 'y', 0, 1), c = sb.call('compStrength', p, 168, 168, 168);
  near(c.phiPn, 1127.18, 0.01, 'phi Pn (tool value pinned)'); near(c.phiPn, 1130, 3, 'phi Pn vs published 1,130 kips');
  near(fx.phiMn / 12, 642.16, 0.01, 'phi Mnx (tool value pinned)'); near(fx.phiMn / 12, 642, 0.5, 'phi Mnx vs published 642 kip-ft');
  near(fy.phiMn / 12, 311.16, 0.01, 'phi Mny (tool value pinned)'); near(fy.phiMn / 12, 311, 0.5, 'phi Mny vs published 311 kip-ft');
  const rp = 400 / c.phiPn; assert.ok(rp >= 0.2, 'H1-1a applies');
  const h = rp + 8 / 9 * (250 / (fx.phiMn / 12) + 80 / (fy.phiMn / 12));
  near(h, 0.929, 0.001, 'H1-1a vs published 0.929');
});

// I.1: W21X50 A992, span 45 ft, beams at 10 ft, 3 in deck perpendicular to the beam + 4.5 in normal-weight concrete (f'c 4 ksi, 145 pcf),
//   3/4 in studs. b_eff = min(L/8, s/2) each side = 10.0 ft; PNA location 5 (Manual Table 3-18), Sum Qn = 386 kips:
//   a = 386/(0.85(4)(120)) = 0.946 in; phi Mn = 769 kip-ft (Table 3-18 at Y2 = 7.00 in). Tool (plastic stress distribution, Comm. Eq.
//   C-I3-10, Y2 = Ycon - a/2 = 7.027 in, PNA in the top flange x = 0.534 in): phi Mn = 769.7 kip-ft. Lower-bound I (Manual Table 3-19,
//   PNA 5, Y2 7.00): 2,520 in^4; tool 2,516.5 at Y2 7.00 (2,521.2 at its own 7.027). Stud strengths (Manual Table 3-20, weak position):
//   1 per rib 17.2, 2 per rib 14.6 kips; tool (I8-1, Rg 1.0 / 0.85, Rp 0.60) 17.23 / 14.65. MATCH. Not compared: the example's mixed
//   stud layout (2 + 21 studs = 390 kips; the tool's stud mode takes one Qn for all studs) and the deflection with I_LB (same arithmetic).
test('Example I.1: W21X50 composite, Sum Qn 386 kips: a 0.946 in, phi Mn 769 kip-ft, I_LB 2,520 in^4, Qn 17.2 / 14.6 kips', () => {
  const p = sb.call('sectionFor', 'W', 'W21X50', 'A992');
  const r = sb.call('compositeMn', p, { L: 45, sLeft: 10, sRight: 10, tSolid: 4.5, hr: 3.0, haunch: 0, orient: 'perp', fc: 4, wc: 145, mode: 'pct', pct: 100 * 386 / 735 });
  near(r.ew.beffFt, 10.0, 1e-9, 'b_eff'); near(r.Py, 735, 1e-9, 'As Fy'); near(r.C, 386, 1e-9, 'Sum Qn');
  near(r.a, 386 / (0.85 * 4 * 120), 1e-12, 'a hand'); near(r.a, 0.946, 0.0005, 'a vs published 0.946 in');
  near(r.phiMn / 12, 769.74, 0.01, 'phi Mn (tool value pinned)'); near(r.phiMn / 12, 769, 1, 'phi Mn vs published 769 kip-ft');
  near(sb.call('ilbCalc', p, 386, 7.0, 50).ILB, 2520, 5, 'I_LB at Y2 7.00 vs published 2,520 in^4');
  const q1 = sb.call('studQn', { dia: 0.75, fc: 4, wc: 145, Fu: 65, orient: 'perp', nRib: 1, pos: 'weak' }, p);
  const q2 = sb.call('studQn', { dia: 0.75, fc: 4, wc: 145, Fu: 65, orient: 'perp', nRib: 2, pos: 'weak' }, p);
  near(q1.Qn, 17.2, 0.05, 'Qn 1 per rib vs published 17.2'); near(q2.Qn, 14.6, 0.05, 'Qn 2 per rib vs published 14.6');
});
