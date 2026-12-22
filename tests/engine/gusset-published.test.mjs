// Gusset Plate Rating.html against the published LRFR gusset plate rating example of the AASHTO Manual for Bridge Evaluation (verification
// run 2026-12-08; pending/Gusset Plate Rating.md "Verification against published worked examples"). The tool's own engine (the GPR block of
// the page, which also exports itself for Node) runs here unchanged in a vm context. Nothing is changed in the tool.
//
// Source: AASHTO, The Manual for Bridge Evaluation, 4th Edition (2026), Appendix A, Example A11 "Through truss bridge: gusset plate rating",
// Part A (LRFR), Articles A11A.1 to A11A.9, pp. A-281 to A-298 (licensed copy; only input and result numbers are used here, cited by
// article and page; no text, table or figure is copied).
//   Joint L2 of a through truss, built 1991: two gusset plates 1 1/8 in., Grade 50 (F_y 50, F_u 65 ksi); 7/8 in. A325 bolts (threads
//   excluded), standard holes subpunched and reamed; DW = 0; phi_s = 0.90, phi_c = 1.00; gamma_DC 1.25, gamma_LL 1.75 / 1.35 (Inventory /
//   Operating). Member forces (unfactored, both plates, kips): M1 (left chord) DL 908.8, LL+IM 158.3; M2 (diagonal, tension, 60 deg from
//   horizontal) 1012.8 / 236; M3 (vertical) -12 / 0; M4 (diagonal, compression) -985 / -236; M5 (right chord) 1907 / 394. Section loss is on
//   one gusset plate only; the example turns it into an equivalent thickness for each check (t_eq).
//
// How the example is entered: one project (model() below) with the example's members and forces; the example's own derived dimensions are
// entered through the tool's derived-geometry overrides (Whitmore widths, L_mid, block shear lengths, shear plane lengths), because the tool
// would otherwise derive them from its own outline and fastener grids, and the example's figure geometry is not reproduced here. The section
// loss is entered per check as a uniform loss on plate 2 equal to 1.125 - t_eq (Plates tab, "thickness loss per plate").
//
// Results (A = the example, T = the tool; kips unless noted):
//   1. M1 bolt shear (A11A.2, Eq. 6A.6.12.6.2-1, filler factor Eq. 6A.6.12.6.2-3 with gamma = 24(0.875)/(26.25)(0.75) = 1.067, R = 0.6596):
//      per bolt A 18.3, T 18.276; 182 bolts: A 3330 (18.3 rounded x 182), T 3326.2. MATCH (rounding).
//   2. M1 bearing (Eq. 6A.6.12.6.4-1): per bolt 0.80(2.4)(0.875)(1.125)(65) = 122.85: A 122.8, T 22358.7 / 182 = 122.85. MATCH.
//   3. M1 slip (Eq. 6A.6.12.6.3-1, Class B, K_s 0.50, P_t 39): 1.0(0.50)(1)(39)(182) = 3549: A 3549, T 3549.0. MATCH.
//   4. M2 Whitmore (A11A.4): yield 0.95(50)(2 x 59.08 x 1.125) = 6314: T 6314.2. MATCH. Net fracture 0.80(65)(119.43) = 6210: T 5875.5 with
//      the tool's default A_n <= 0.85 A_g (LRFD 10th Ed. 6.13.5.2; MBE Eq. 6A.6.12.6.8-3 has no such limit: known, conservative, fix log
//      #1344 open item 9), T 6210.4 with that switch off (code parameter capAnOn = 0). DIFFERENCE explained (method, conservative).
//   5. M2 block shear (Eq. 6A.6.12.6.8-1): 1.00(1.0)[0.58(65)(108.81) + 65(22.5)] = 5564.6: T 5564.6. MATCH.
//   6. M3 Whitmore buckling (A11A.5, Eqs. 6A.6.12.6.7a-1, -2, -4; L_mid 5.93, W 76.35, t_eq 0.8847 / 1.125): A 7231.9, T 7232.3. MATCH.
//      (The example prints t_eq = 0.88 but computes with the unrounded 0.8847: P_o1 = 3377.4.)
//   7. M4 Whitmore buckling (A11A.6; L_mid 31.50, W 55.64, t_eq 0.8632 / 1.125): A 4207.1, T 4207.0. MATCH.
//   8. M4 partial shear plane (Eq. 6A.6.12.6.6-1, length 63.80, plane 30 deg from the member, t_eq 0.9911 / 1.125): A 3978.5 as the member
//      force (capacity / cos 30); T 3445.5 as the force along the plane (the tool rates the member force component along the plane,
//      F cos 30), and 3445.5 / cos 30 = 3978.5. MATCH (same rating factor, different bookkeeping).
//   9. Horizontal shear plane (A11A.7, length 99.65, 52 holes on both plates): yield with t_eq 0.95 (the example rounds here) A 5277, T 5276.9;
//      fracture 0.80(0.58)(65)(2 x 99.65 - 52)(1.125) = 4998 (no loss: the example says the loss does not reach the net section): T 4997.9.
//      MATCH.
//  10. Chord splice in tension (A11A.3, Eqs. 6A.6.12.6.9-3/-4 = LRFD 10th Ed. Eqs. 6.14.2.8.6-3/-4): splice plates entered as in the
//      example (two web splice plates 24 x 1 1/8 at the chord work line; flange plates 9 x 3/4 at +/- 13.875 in), gusset 87.8 in. deep on the
//      splice line with the work point 13.5 in. above its bottom edge. A_g: A 265.1, T 265.05; centroid above the work point A 36.2 - 13.5
//      = 22.7, T 22.66; I_g A 178,592.7 in^4, T 178,593. Gross resistance: A 5076, T 5026.4 (-1.0 %): the example takes S_g to the bottom
//      of the gusset (c = 36.2 in.), the tool to the extreme fibre of all plates on that side (the bottom flange splice plate, 0.75 in. lower:
//      c = 36.91 in.). DIFFERENCE explained (method, conservative). Net section: A 4984 governs (A_n 229.0 from the example's drawing
//      program); T 4784.5 on its own net line through the first chord fastener row (holes entered here are not the example's). NOT
//      COMPARED (the example's net section cannot be rebuilt from its text).
//  11. Rating factors (Eq. 6A.4.2.1-1). The tool takes R_DL (6A.6.12.6.1) unrounded: R_DL = 1 - 0.1(DL/LL - 1)/5; the example rounds it to
//      two decimals. With the example's rounded R_DL the tool's capacities give the example's RF (checked below), so every RF difference is
//      R_DL rounding:
//      M2 block shear Inventory: A 8.21 (R_DL 0.93), T 8.263 (R_DL 0.9342); Operating A 10.64, T 10.711.
//      M4 partial plane Inventory: A 5.17 (0.94), T 5.138 (0.9365); Operating A 6.70, T 6.661.
//      Horizontal shear Inventory: A 7.21 (0.94), T 7.164 (0.9353); Operating A 9.35, T 9.286.
//      M1 bolt shear Operating: A 7.30 (0.90), T 7.364 (0.9052). Inventory: A 5.63 (the tool's C with R_DL 0.90 gives 5.625); the tool does not rate the fastener checks of the design
//      load at Inventory (MBE 4th Ed. 6A.6.12.2: bearing-type connections are evaluated at the operating level for HL-93; engineer decision
//      G4D, 2026-11-10). DIFFERENCE explained (the example shows an Inventory value the article does not require).
//      M1 slip, Service II, Operating: A 14.44 = (0.90(1.00)(3549) - 908.8)/158.3, T 16.68 = (3549 - 908.8)/158.3: the example applies
//      phi_s phi_c to a service limit state; MBE Eq. 6A.4.2.1-4 (service) has no phi_s / phi_c and C6A.4.2.1 takes phi = 1.0 for non-strength
//      limit states. DIFFERENCE explained (the tool follows the article; noted for the engineer in the pending log).
// Not compared: M1 block shear (the example's shear planes cross the local section loss on part of their length; the tool takes one
// uniform thickness per plate). The LFR part (A11B) and Example A12 are compared below (2026-12-13); A13 and A14 are not (see below),
// except the basic corner checks A12.8.2 and A13.7.2 (GPR-1, tests at the end of this file).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test, ROOT } from './harness.mjs';

const SRC = fs.readFileSync(path.join(ROOT, 'Gusset Plate Rating.html'), 'utf8');
const s0 = SRC.indexOf('const GPR = (function () {'), s1 = SRC.indexOf("if (typeof module !== 'undefined' && module.exports) module.exports = GPR;", s0);
assert.ok(s0 > 0 && s1 > s0, 'GPR engine block found in Gusset Plate Rating.html');
const ctx = { console }; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(SRC.slice(s0, s1) + '\nthis.GPR = GPR;', ctx);
const GPR = ctx.GPR;

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol + 1e-9, `${msg}: ${a} vs ${b} (tol ${tol})`);
const T1 = 1.125;   // gusset plate thickness, in.
// equivalent thicknesses of the plate with section loss, unrounded, from the example's own strip sums
const TEQ = { m3: 67.54905 / 76.35, m4: 48.0297 / 55.64, ps4: 63.235 / 63.8, hz: 0.95 /* the example rounds here (A11A.7) */ };

function model(tLoss) {
  const P = GPR.defaults();
  P.method = 'lrfr'; P.chord = 'spliced'; P.autoPartial = false;
  P.plates = { n: 2, t: T1, steel: 'A572', Fy: 50, Fu: 65, loss: tLoss == null ? { mode: 'none', per: [0, 0] } : { mode: 'thk', per: [0, T1 - tLoss] },
    // outline: 99.65 in. wide, 87.8 in. deep on the vertical line through the work point, work point 13.5 in. above the bottom edge
    poly: [[-49.825, -13.5], [49.825, -13.5], [49.825, 40], [30, 74.3], [-30, 74.3], [-49.825, 40]] };
  P.ll = [{ name: 'HL-93', kind: 'design', use: 'lrfr', gL: 1.75 }];
  const B = o => ({ grade: 'A325', thr: 'excl', d: 0.875, hole: 'standard', prep: 'drilled', Ns: 1, tf: 0, Af: '', Ap: '', off: 0, ...o });
  const ov = o => ({ wG: '', wN: '', lmid: '', bsLvg: '', bsLvn: '', bsLtg: '', bsLtn: '', ...o });
  const mem = (id, role, ang, fast, F, o, sec) => ({ id, role, ang, sec: sec || { type: 'box', w: 18, d2: 16, desc: '' }, cut: role === 'chord' ? 0 : 18, pattern: 'grid', holes: [], fast: B(fast), F, ovr: ov(o || {}) });
  P.members = [
    // M1: 7 gage lines x 13 rows = 91 bolts per plate, 182 in single shear; one 24 x 7/8 in. filler on the 26.25 x 3/4 in. chord web (A_f, A_p entered)
    mem('M1', 'chord', 180, { nR: 13, nL: 7, p: 3, g: '3', e: 1.5, tf: 0.875, Af: 24 * 0.875, Ap: 26.25 * 0.75 }, { DC: 908.8, DW: 0, LL: [158.3] }, {}, { type: 'box', w: 27, d2: 17.5, desc: '' }),
    mem('M5', 'chord', 0, { nR: 13, nL: 7, p: 3, g: '3', e: 1.5 }, { DC: 1907, DW: 0, LL: [394] }, {}, { type: 'box', w: 27, d2: 17.5, desc: '' }),
    // M2: Whitmore 59.08 in. gross, 6 holes per plate on it; block shear: 2 x 39.68 in. shear, 31 holes per plate on the two shear planes,
    // 15.00 in. tension with 5 holes per plate (hole + 1/16 in. = 1.0 in.)
    mem('M2', 'web', 120, { nR: 13, nL: 6, p: 3, g: '3', e: 22 }, { DC: 1012.8, DW: 0, LL: [236] }, { wG: 59.08, wN: 59.08 - 6, bsLvg: 2 * 39.68, bsLvn: 2 * 39.68 - 31, bsLtg: 15, bsLtn: 10 }),
    mem('M3', 'web', 90, { nR: 10, nL: 2, p: 3, g: '5', e: 14 }, { DC: -12, DW: 0, LL: [0] }, { wG: 76.35, lmid: 5.93 }, { type: 'H', w: 10, d2: 10, desc: '' }),
    mem('M4', 'web', 60, { nR: 13, nL: 6, p: 3, g: '3', e: 22 }, { DC: -985, DW: 0, LL: [-236] }, { wG: 55.64, lmid: 31.5 })
  ];
  // horizontal plane above the chord: 99.65 in. long, 52 holes on the two plates = 26 per plate
  P.planes = [{ kind: 'above', name: 'Horizontal shear plane (A11A.7)', on: true, side: 'auto', Lg: 99.65, Ln: 99.65 - 26 }];
  P.slip = { on: true, cls: 'B' };
  return P;
}
const run = P => { const R = GPR.compute(P); assert.deepEqual([...(R.errors || [])], [], 'input errors'); return R; };
const chk = (R, id) => { const c = R.checks.find(q => q.id === id); assert.ok(c, `check ${id}`); return c; };
const cap = (R, id, d) => chk(R, id).cap.lrfr[d].C;
const rf = (R, id) => chk(R, id).rf.map(q => (q && !q.err ? q.RF : null));   // [Inventory, Operating]
const rdl = r => Math.max(0.9, Math.min(1, 1 - 0.1 * (r - 1) / 5));        // MBE 4th Ed. 6A.6.12.6.1, unrounded
const RFi = (C, R, D, L) => (0.9 * 1.0 * C * R - 1.25 * D) / (1.75 * L), RFo = (C, R, D, L) => (0.9 * 1.0 * C * R - 1.25 * D) / (1.35 * L);

const base = run(model());

test('MBE A11A.2: M1 bolt shear with the filler factor, 182 bolts (A 18.3 kip/bolt, 3330 kips)', () => {
  const lam = (24 * 0.875) / (26.25 * 0.75), R3 = (1 + lam) / (1 + 2 * lam), perBolt = 0.80 * 0.48 * (Math.PI * 0.875 ** 2 / 4) * 120 * R3;
  near(lam, 1.067, 5e-4, 'gamma'); near(R3, 0.66, 5e-3, 'R');
  near(perBolt, 18.3, 0.05, 'per bolt vs published');
  near(cap(base, 'M1-FS', '+'), 182 * perBolt, 0.05, 'tool vs hand');
  near(cap(base, 'M1-FS', '+'), 3330, 0.005 * 3330, 'tool vs published 182 x 18.3');
});

test('MBE A11A.2: M1 bearing 2.4dtF_u (A 122.8 kip/bolt) and slip, Class B (A 3549 kips)', () => {
  near(cap(base, 'M1-BR', '+') / 182, 0.80 * 2.4 * 0.875 * 1.125 * 65, 1e-6, 'bearing per bolt vs hand');
  near(cap(base, 'M1-BR', '+') / 182, 122.8, 0.05, 'bearing per bolt vs published');
  near(cap(base, 'M1-SL', '+'), 3549, 0.05, 'slip vs published');
});

test('MBE A11A.2: M1 rating, bolt shear at Operating (A 7.30 with R_DL rounded to 0.90), slip (A 14.44 with phi_s phi_c on Service II)', () => {
  const C = cap(base, 'M1-FS', '+'), r = rf(base, 'M1-FS');
  assert.equal(r[0], null, 'design-load fastener shear not rated at Inventory (MBE 6A.6.12.2)');
  near(r[1], RFo(C, rdl(908.8 / 158.3), 908.8, 158.3), 1e-9, 'Operating vs hand, R_DL unrounded');
  near(r[1], 7.364, 5e-4, 'Operating, tool');
  near(RFi(C, 0.90, 908.8, 158.3), 5.63, 0.006, 'the example\'s Inventory RF (5.63) from the tool\'s capacity with R_DL rounded to 0.90 (5.625)');
  near(5.63 * 1.75 / 1.35, 7.30, 0.005, 'published Operating = 5.63 x 1.75 / 1.35');
  const s = rf(base, 'M1-SL');
  near(s[1], (3549 - 1.0 * 908.8) / (1.0 * 158.3), 1e-9, 'slip Operating: Eq. 6A.4.2.1-4, no phi_s phi_c');
  near((0.9 * 3549 - 908.8) / 158.3, 14.44, 0.005, 'the example\'s slip RF uses 0.90 x C');
});

test('MBE A11A.4: M2 Whitmore yield (A 6314) and net fracture (A 6210; tool 5875.5 with A_n <= 0.85 A_g)', () => {
  near(cap(base, 'M2-WY', '+'), 6314, 0.5, 'yield vs published');
  near(cap(base, 'M2-WF', '+'), 0.80 * 65 * 0.85 * 132.93, 0.05, 'fracture, tool default (A_n capped at 0.85 A_g)');
  const P = model(); P.code = { capAnOn: 0 }; const R = run(P);
  near(cap(R, 'M2-WF', '+'), 6210, 0.5, 'fracture vs published with the 0.85 A_g limit off');
});

test('MBE A11A.4: M2 block shear (A 5564.6) and its rating factors (A 8.21 / 10.64, R_DL 0.93)', () => {
  const C = cap(base, 'M2-BS', '+'); near(C, 5564.6, 0.05, 'block shear vs published');
  const r = rf(base, 'M2-BS'), R = rdl(1012.8 / 236);
  near(r[0], RFi(C, R, 1012.8, 236), 1e-9, 'Inventory vs hand'); near(r[1], RFo(C, R, 1012.8, 236), 1e-9, 'Operating vs hand');
  near(r[0], 8.263, 5e-4, 'Inventory, tool'); near(r[1], 10.711, 5e-4, 'Operating, tool');
  near(RFi(C, 0.93, 1012.8, 236), 8.21, 0.005, 'published Inventory with R_DL 0.93'); near(8.21 * 1.75 / 1.35, 10.64, 0.005, 'published Operating = 8.21 x 1.75 / 1.35');
});

test('MBE A11A.5: M3 Whitmore buckling, one plate with t_eq = 0.8847 in. (A 7231.9)', () => {
  near(cap(run(model(TEQ.m3)), 'M3-WB', '-'), 7231.9, 0.5, 'phi_cg (Whit1 + Whit2) vs published');
});

test('MBE A11A.6: M4 Whitmore buckling (A 4207.1) and partial shear plane (A 3978.5), rating factors (A 5.17 / 6.70, R_DL 0.94)', () => {
  near(cap(run(model(TEQ.m4)), 'M4-WB', '-'), 4207.1, 0.5, 'Whitmore buckling vs published');
  const P = model(TEQ.ps4);
  P.planes.push({ kind: 'user', name: 'M4 partial shear plane (A11A.6)', on: true, side: 'auto', x1: 3.5, y1: 9.5, x2: 3.5, y2: 73.3, seg: true, loaded: 'M4', Lg: 63.8, Ln: 63.8 });
  const R = run(P), C = cap(R, 'SP2-Y', '-'), cos30 = Math.cos(Math.PI / 6);
  near(C, 1.00 * 0.88 * 0.58 * 50 * 63.8 * (TEQ.ps4 + T1), 1e-6, 'tool vs hand (force along the plane)');
  near(C / cos30, 3978.5, 0.5, 'as member force (/ cos 30) vs published');
  const r = rf(R, 'SP2-Y'), Rd = rdl(985 / 236);
  near(r[0], RFi(C / cos30, Rd, 985, 236), 1e-9, 'Inventory vs hand'); near(r[0], 5.138, 5e-4, 'Inventory, tool'); near(r[1], 6.661, 5e-4, 'Operating, tool');
  near(RFi(3978.5, 0.94, 985, 236), 5.17, 0.005, 'published Inventory with R_DL 0.94'); near(5.17 * 1.75 / 1.35, 6.70, 0.005, 'published Operating = 5.17 x 1.75 / 1.35');
});

test('MBE A11A.7: horizontal shear plane, yield (A 5277, t_eq 0.95) and fracture (A 4998), rating factors (A 7.21 / 9.35, R_DL 0.94)', () => {
  near(cap(run(model(TEQ.hz)), 'SP1-Y', '+'), 5277, 0.5, 'shear yield with loss vs published');
  const C = cap(base, 'SP1-U', '+'); near(C, 4998, 0.5, 'shear fracture vs published');
  near(chk(base, 'SP1-U').dem.DC, -998.9, 0.05, 'horizontal dead load on the plane (P_HDL 998.9)');
  const r = rf(base, 'SP1-U'), Rd = rdl(998.9 / 236);
  near(r[0], 7.164, 5e-4, 'Inventory, tool'); near(r[1], 9.286, 5e-4, 'Operating, tool'); near(r[0], RFi(C, Rd, 998.9, 236), 1e-3, 'Inventory vs hand');
  near(RFi(4998, 0.94, 998.9, 236), 7.21, 0.005, 'published Inventory with R_DL 0.94'); near(7.21 * 1.75 / 1.35, 9.35, 0.005, 'published Operating = 7.21 x 1.75 / 1.35');
});

test('MBE A11A.3: chord splice gross section (A_g, centroid and I_g match; resistance A 5076, tool 5026.4 with c to the extreme plate)', () => {
  const P = model();
  P.splice = { plates: [{ n: 2, w: 24, t: 1.125, Fy: 50, Fu: 65, nh: 7, y: 0, orient: 'web' },
    { n: 1, w: 9, t: 0.75, Fy: 50, Fu: 65, nh: 2, y: 13.875, orient: 'flange' }, { n: 1, w: 9, t: 0.75, Fy: 50, Fu: 65, nh: 2, y: -13.875, orient: 'flange' }] };
  const R = run(P), q = chk(R, 'SPL-TY').cap.lrfr['+'];
  // hand: A_g = 2(1.125)(87.8) + 2(24)(1.125) + 2(9)(0.75) = 265.05; ybar above the work point 22.658; I_g = 178,593 in^4;
  // tool c = 22.658 + 13.5 + 0.75 = 36.908 -> S_g = 4838.9; 0.85(50)/(1/265.05 + 22.658/4838.9) = 5026.4
  const Ag = 2 * 1.125 * 87.8 + 2 * 24 * 1.125 + 2 * 9 * 0.75;
  near(Ag, 265.1, 0.05, 'A_g vs published');
  assert.match(q.subst, /\\frac\{1\}\{265\.050\} \+ \\frac\{22\.658\}\{4838\.8\d\}/, 'tool A_g, e and S_g in the worked step');
  near(4838.85 * (22.658 + 13.5 + 0.75), 178592.7, 30, 'I_g implied by the tool vs published');
  near(q.C, 5026.4, 0.05, 'gross resistance, tool');
  near(0.85 * 50 * 4933.5 * 265.1 / (4933.5 + 22.7 * 265.1), 5076, 0.5, 'published gross resistance with c = 36.2 (bottom of gusset)');
});

// GPR-1 (engineer 2026-12-13): basic corner check, MBE 4th Ed. 6A.6.12.6.7b, against MBE App. A, A12.8.2 (member M4 at L16, pp. A-319 to A-322)
// and A13.7.2 (member M2 at U10, pp. A-344 to A-347). The corner geometry is entered as the examples give it (numbers only). The examples' own
// rounding (r = 0.22 / 0.14 in. printed) is not used in their arithmetic, which takes r = t/sqrt(12) unrounded, as the tool does.
function cornerModel(t, Fy, bcc, F) {
  const P = model(); P.plates.t = t; P.plates.Fy = Fy; const m = P.members.find(q => q.id === 'M4'); m.bcc = { on: '1', ...bcc }; m.F = F; return P;
}
test('MBE A12.8.2: M4 basic corner check (A P_r 1672 per plate, C 3343; RF 0.76 / 0.98 with R_DL 0.94)', () => {
  const R = run(cornerModel(0.75, 45, { Lp: 47.49, Lo: 49.81, ep: 23.69, eo: 12.26, th: 51.1, sbs: 'p', L1: 11.91, L2: 12.91, a: 8.26, b: 49.81 }, { DC: -1790, DW: 0, LL: [-442] }));
  const q = chk(R, 'M4-BCC').cap.lrfr['-'], z = q.z, w = q.per[0];
  near(z.dp, 36.00, 0.01, 'd_par (A 36.00)'); near(z.dq, 48.59, 0.01, 'd_ort (A 48.59)'); near(z.cmp, 1.31, 0.005, 'comparison (A 1.31, parallel surface at yield)');
  near(z.tp, 24.29, 0.005, 'tau_par (A 24.29)'); near(z.sp, 15.98, 0.005, 'sigma_par (A 15.98)'); near(z.tq, 19.59, 0.005, 'tau_ort (A 19.59)'); near(z.sq, 4.94, 0.005, 'sigma_ort (A 4.94)');
  near(w.Fes, 87.12, 0.05, 'F_e,sbs (A 87.12)'); near(w.Fcs, 36.25, 0.01, 'F_cr,sbs (A 36.25)'); near(z.s1s, 33.56, 0.01, 'sigma_1,sbs (A 33.56)');
  near(w.Fel, 465, 1, 'F_e,lbs (A 465)'); near(w.Fcl, 43.22, 0.01, 'F_cr,lbs (A 43.22)'); near(z.s1l, 22.21, 0.01, 'sigma_1,lbs (A 22.21)'); assert.equal(w.Rb, 1, 'R_b = 1.0');
  near(w.pn, 1672, 1, 'P_r per plate (A 1672)'); near(q.C, 3343, 1, 'C = 2 P_r (A 3343)');
  const r = rf(R, 'M4-BCC'); near(r[0], RFi(q.C, rdl(1790 / 442), 1790, 442), 1e-9, 'Inventory vs hand'); near(r[0], 0.76, 0.005, 'Inventory (A 0.76)'); near(r[1], 0.98, 0.006, 'Operating (A 0.98; tool R_DL unrounded)');
  assert.ok(chk(R, 'M4-WB').replLrfr === 'M4-BCC' && rf(R, 'M4-WB').every(x => x === null), 'M4 Whitmore buckling replaced in LRFR (6A.6.12.6.7, "alternatively")');
});
test('MBE A13.7.2: M2 basic corner check, orthogonal surface at yield (A P_r 1130 per plate, C 2260; RF -0.13 / -0.17 with R_DL 0.96)', () => {
  const R = run(cornerModel(0.5, 51, { Lp: 37.43, Lo: 40, ep: 18.91, eo: 10.82, th: 53.5, sbs: 'o', L1: 10.35, L2: 11.06, a: 7.41, b: 37.43 }, { DC: -1680, DW: 0, LL: [-608] }));
  const q = chk(R, 'M4-BCC').cap.lrfr['-'], z = q.z, w = q.per[0];
  near(z.cmp, 0.99, 0.005, 'comparison (A 0.99, orthogonal surface at yield)');
  near(z.tq, 29.07, 0.005, 'tau_ort (A 29.07)'); near(z.sq, 8.08, 0.005, 'sigma_ort (A 8.08)'); near(z.tp, 27.27, 0.01, 'tau_par (A 27.27)'); near(z.sp, 17.46, 0.01, 'sigma_par (A 17.46)');
  near(w.Fes, 52.03, 0.05, 'F_e,sbs (A 52.03)'); near(w.Fcs, 33.84, 0.01, 'F_cr,sbs (A 33.84)'); near(z.s1s, 33.39, 0.01, 'sigma_1,sbs (A 33.39)');
  near(w.Fel, 257, 1, 'F_e,lbs (A 257, with a = 7.41)'); near(w.Fcl, 46.94, 0.01, 'F_cr,lbs (A 46.94)'); near(z.s1l, 37.36, 0.01, 'sigma_1,lbs (A 37.36)'); assert.equal(w.Rb, 1, 'R_b = 1.0');
  near(w.pn, 1130, 1, 'P_r per plate (A 1130)'); near(q.C, 2260, 1, 'C (A 2260)');
  const r = rf(R, 'M4-BCC'); near(r[0], -0.13, 0.005, 'Inventory (A -0.13)'); near(r[1], -0.17, 0.005, 'Operating (A -0.17)');
});
test('GPR-1: long buckling span a/b >= 0.75 (Eqs. 6A.6.12.6.7b-16, -17, by hand) and the check off by default (results unchanged)', () => {
  const R = run(cornerModel(0.75, 45, { Lp: 47.49, Lo: 49.81, ep: 23.69, eo: 12.26, th: 51.1, sbs: 'p', L1: 11.91, L2: 12.91, a: 40, b: 49.81 }, { DC: -1790, DW: 0, LL: [-442] }));
  const w = chk(R, 'M4-BCC').cap.lrfr['-'].per[0], x = Math.log(40 / 49.81), K = 4.6 - 6.4 * x + 4.3 * x * x - x ** 3;
  near(w.Fel, K * Math.PI ** 2 * 29000 / (12 * (1 - 0.09) * (49.81 / 0.75) ** 2), 1e-6, 'F_e,lbs by Eq. -16 with K_lbs from Eq. -17');
  assert.ok(!base.checks.some(c => c.ls === 'bcc' || c.replLrfr), 'no corner check unless chosen');
});

// ---------------------------------------------------------------------------------------------------------------------------------------
// MBE 4th Ed. Example A11, Part B (LFR), A11B.1 to A11B.9, pp. A-299 to A-305 (added 2026-12-13, GPR-4). Same joint L2, same member forces
// (the example uses the A11 forces with HS20 / alternate loading and 28.5 % impact); gamma_DL 1.30, gamma_LL 2.17 / 1.30 (Inventory /
// Operating); no R_DL reduction and no phi_s / phi_c in LFR. The example follows MBE 4th Ed. Appendix L6B.2.6 (LFR gusset plates, pp. 6-230
// to 6-237), which states that it supersedes the 2009 FHWA guidance.
// GLFR (2026-12-13): the tool's LFR defaults are now the L6B.2.6 values (they were FHWA-IF-09-014 values, which GPR-4 compared as overrides),
// so the example is reproduced with NO code parameter overrides:
//   M1 bolt shear 43(0.6013)(0.66) = 17.1 kip/bolt: A 3112 (17.1 x 182), T 3103.9 (unrounded 17.055 x 182); RF A 5.62 / 9.38, T 5.597 / 9.342
//      (from the rounded per-bolt value). Bearing 1.8dtF_u = 115.2 kip/bolt: T 115.17. Slip (6B.5.3.1, phi F_s 21 ksi, A_1 = A_2 = 1.0): A 2298,
//      T 2298.2; RF (Operating only) A 8.78, T 8.777. MATCH (rounding).
//   Chord splice (A11B.3, L6B.2.6.6, phi_cs 1.00): gross A 5971, T 5913.4 (-1 %: the tool takes S_g to the extreme plate, the example to the
//      bottom of the gusset, as in A11A.3). Net section (A 5863) not compared: the example's A_n comes from a drawing, as in A11A.3.
//   M2 Whitmore yield (A_e = A_n + 0.15A_g = 139.37 > A_g, so A_g, L6B.2.6.5-2): A 6646, T 6646.5. Block shear: A 4729.9, T 4729.9; RF A 6.66
//      / 11.12, T 6.665 / 11.125. MATCH.
//   M3 Whitmore buckling: A 6475.7 (t_eq rounded to 0.88 in the area), T 6491.1 with the unrounded 0.8847 (+0.24 %). MATCH (rounding).
//   M4 Whitmore buckling: A 4072.2, T 4072.2. Partial plane (63.80 in., 30 deg): A 3978.5 as member force, T 3445.5 along the plane
//      (/ cos 30 = 3978.5); RF A 5.27 / 8.79, T 5.268 / 8.794. MATCH.
//   Horizontal plane: yield (t_eq 0.95) A 5277, T 5276.9; fracture A 5310, T 5310.3; RF A 7.77 / 12.97, T 7.768 / 12.967. MATCH.
// The earlier FHWA-IF-09-014 defaults, entered as overrides (a saved project with them entered keeps them), give the values the tool gave
// before GLFR: M1 3320.5 kips (RF 6.227), M2 yield 6314.2 and block shear 4451.7, M4 buckling 1631.9, horizontal plane yield x 0.74/0.88,
// fracture 4997.9. Not compared: M1 block shear (as for A11A).
const FHWA = { Fv325L: 46, phiYL: 0.95, phiBSL: 0.80, KL: 1.2, OmL: 0.74, phiVUL: 0.80 };
function modelLFR(tLoss, code) { const P = model(tLoss); P.method = 'lfr'; P.ll = [{ name: 'HS20', kind: 'design', use: 'lfr', gL: 1.3 }]; P.code = { ...(code || {}) }; return P; }
const capF = (R, id, d) => chk(R, id).cap.lfr[d].C;
const RFL = (C, D, L) => (C - 1.3 * D) / (2.17 * L);
const lfrDef = run(modelLFR()), lfrOld = run(modelLFR(null, FHWA));
const Ab = Math.PI * 0.875 ** 2 / 4, Rf = (1 + 21 / 19.6875) / (1 + 2 * 21 / 19.6875);

test('MBE A11B.2: M1 bolt shear (L6B: A 3112, 17.1 kip/bolt) and bearing (A 115.2 kip/bolt), rating factors (A 5.62 / 9.38)', () => {
  const R3 = (1 + 1.0667) / (1 + 2 * 1.0667);
  near(43 * Ab * 0.66, 17.1, 0.05, 'published per-bolt value');
  near(capF(lfrDef, 'M1-FS', '+'), 182 * 43 * Ab * Rf, 1e-6, 'tool (default, L6B phi F 43 ksi) vs hand');
  near(capF(lfrDef, 'M1-FS', '+'), 3103.9, 0.05, 'tool default'); near(R3, 0.66, 5e-3, 'R_fill');
  near(capF(lfrDef, 'M1-FS', '+'), 3112, 0.005 * 3112, 'tool vs published 182 x 17.1');
  const r = rf(lfrDef, 'M1-FS'); near(r[0], RFL(capF(lfrDef, 'M1-FS', '+'), 908.8, 158.3), 1e-9, 'Inventory vs hand (no R_DL in LFR)');
  near(r[0], 5.597, 5e-4, 'Inventory, tool'); near(r[1], 9.342, 5e-4, 'Operating, tool'); near(RFL(3112, 908.8, 158.3), 5.62, 0.005, 'published Inventory from C = 3112');
  near(capF(lfrDef, 'M1-BR', '+') / 182, 1.8 * 0.875 * 1.125 * 65, 1e-6, 'bearing per bolt vs hand'); near(capF(lfrDef, 'M1-BR', '+') / 182, 115.2, 0.05, 'bearing per bolt vs published');
  // before GLFR (FHWA-IF-09-014, Std. Spec. Table 10.56A): phi F_v = 46 ksi, 7 % above the L6B value; kept where entered
  near(capF(lfrOld, 'M1-FS', '+'), 3320.5, 0.05, 'earlier default entered (46 ksi)'); near(rf(lfrOld, 'M1-FS')[0], 6.227, 5e-4, 'Inventory, earlier default entered');
});

test('MBE A11B.2 (GLFR): threads included, Table L6B.2.6.1-1 35 ksi; a project with the Std. Spec. factor entered keeps the factor form', () => {
  const inc = P => { P.members[0].fast.thr = 'incl'; return P; };
  near(capF(run(inc(modelLFR())), 'M1-FS', '+'), 182 * 35 * Ab * Rf, 1e-6, 'A325 threads included, 35 ksi');
  near(capF(run(inc(modelLFR(null, { thrL: 0.8 }))), 'M1-FS', '+'), 182 * 0.8 * 43 * Ab * Rf, 1e-6, 'thrL entered: 0.80 x 43 ksi');
  const P = inc(modelLFR()); P.members[0].fast.grade = 'A490'; near(capF(run(P), 'M1-FS', '+'), 182 * 43 * Ab * Rf, 1e-6, 'A490 threads included, 43 ksi');
  const Q = modelLFR(); Q.members[0].fast.grade = 'A490'; near(capF(run(Q), 'M1-FS', '+'), 182 * 53 * Ab * Rf, 1e-6, 'A490 threads excluded, 53 ksi');
});

test('MBE A11B.2 (GLFR): LFR slip of friction joint A325 bolts (A 2298 kips, RF 8.78, operating level only; MBE 6B.5.3.1)', () => {
  near(capF(lfrDef, 'M1-SL', '+'), 21 * Ab * 182, 1e-6, 'R_s vs hand'); near(capF(lfrDef, 'M1-SL', '+'), 2298, 0.5, 'R_s vs published');
  const r = rf(lfrDef, 'M1-SL'); assert.equal(r[0], null, 'no LFR slip check at Inventory');
  near(r[1], (21 * Ab * 182 - 908.8) / 158.3, 1e-9, 'Operating vs hand (A_1 = A_2 = 1.0)'); near(r[1], 8.78, 0.005, 'Operating vs published');
  const P = modelLFR(); P.members[0].fast.grade = 'A490'; const R = run(P);
  assert.ok(!chk(R, 'M1-SL').cap.lfr, 'A490: no LFR slip check'); assert.ok(R.warnings.some(w => /LFR bolt slip/.test(String(w.text || w))), 'A490 warning');
});

test('MBE A11B.3 (GLFR): LFR chord splice, phi_cs 1.00 (L6B.2.6.6): gross A 5971, tool 5913.4 with c to the extreme plate', () => {
  const P = modelLFR(); P.splice = { plates: [{ n: 2, w: 24, t: 1.125, Fy: 50, Fu: 65, nh: 7, y: 0, orient: 'web' },
    { n: 1, w: 9, t: 0.75, Fy: 50, Fu: 65, nh: 2, y: 13.875, orient: 'flange' }, { n: 1, w: 9, t: 0.75, Fy: 50, Fu: 65, nh: 2, y: -13.875, orient: 'flange' }] };
  const R = run(P);
  near(capF(R, 'SPL-TY', '+'), 5026.4 / 0.85, 0.05, 'gross, tool (LRFR 0.85 value / 0.85)');
  near(1.00 * 50 * 4933.5 * 265.1 / (4933.5 + 22.7 * 265.1), 5971, 0.5, 'published gross resistance (S_g to the bottom of the gusset)');
  // compression: K L_splice sqrt(12) / t_g; the example: (0.50)(6.0)sqrt(12)/1.125 = 9.24 < 25
  near(0.5 * 6.0 * Math.sqrt(12) / 1.125, 9.24, 0.005, 'published slenderness'); const c = chk(R, 'SPL-C').cap.lfr['-'];
  assert.ok(isFinite(c.C) && c.C > 0, 'compression splice rated'); assert.match(c.subst, /F_\{cr\} = F_y = 50\.0/, 'F_cr = F_y');
});

test('MBE A11B.4: M2 Whitmore yield (A 6646) and block shear (A 4729.9), rating factors (A 6.66 / 11.12)', () => {
  near(capF(lfrDef, 'M2-WY', '+'), 6646, 0.5, 'Whitmore yield, phi_y 1.00 on A_e = A_g'); near(capF(lfrDef, 'M2-BS', '+'), 4729.9, 0.05, 'block shear, L6B phi_bs 0.85');
  assert.match(chk(lfrDef, 'M2-WY').cap.lfr['+'].subst, /A_e = 119\.430 \+ 0\.15\(132\.930\) = 139\.3[67]\d > A_g/, 'A_e worked as in the example (119.43 + 0.15 x 132.93)');
  const r = rf(lfrDef, 'M2-BS'); near(r[0], 6.665, 5e-4, 'Inventory, tool'); near(r[1], 11.125, 5e-4, 'Operating, tool');
  near(r[0], RFL(4729.9, 1012.8, 236), 5e-4, 'Inventory vs published C'); near(6.66 * 2.17 / 1.30, 11.12, 0.005, 'published Operating');
  // earlier defaults entered: phi_y 0.95, phi_bs 0.80; the Whitmore net fracture check (not in L6B.2.6.5) is kept in both
  near(capF(lfrOld, 'M2-WY', '+'), 6314.2, 0.05, 'yield, earlier default'); near(capF(lfrOld, 'M2-BS', '+'), 4451.7, 0.05, 'block shear, earlier default');
  near(capF(lfrDef, 'M2-WF', '+'), 5875.5, 0.05, 'net fracture, tool (kept)'); near(rf(lfrOld, 'M2-BS')[0], 6.122, 5e-4, 'Inventory, earlier default');
});

test('L6B.2.6.5-2 (GLFR): A_e = A_n + beta A_g < A_g governs, and beta = 0 for F_y >= 90 ksi', () => {
  const P = modelLFR(); P.members[2].ovr.wN = 59.08 - 15; const An = 44.08 * 2.25, Ag = 59.08 * 2.25;
  near(capF(run(P), 'M2-WY', '+'), 50 * (An + 0.15 * Ag), 1e-6, 'A_e = A_n + 0.15 A_g');
  const Q = modelLFR(); Q.plates.steel = 'custom'; Q.plates.Fy = 100; Q.plates.Fu = 110; near(capF(run(Q), 'M2-WY', '+'), 100 * 53.08 * 2.25, 1e-6, 'beta = 0, A_e = A_n');
});

test('MBE A11B.5/.6: Whitmore buckling M3 (A 6475.7, t_eq rounded) and M4 (A 4072.2), M4 partial plane (A 3978.5), RF (A 5.27 / 8.79)', () => {
  near(capF(run(modelLFR(TEQ.m3)), 'M3-WB', '-'), 6491.1, 0.05, 'M3, tool (t_eq 0.8847)');
  // the example's own numbers with t_eq = 0.88: 0.85(49.7)(76.35 x 0.88) + 0.85(49.8)(76.35 x 1.125) = 2838.5 + 3637.2
  near(0.85 * 49.7 * 76.35 * 0.88 + 0.85 * 49.8 * 76.35 * 1.125, 6475.7, 2, 'published M3 from its rounded t_eq and F_cr (6474.2)');
  near(capF(run(modelLFR(TEQ.m4)), 'M4-WB', '-'), 4072.2, 0.5, 'M4 vs published');
  near(capF(run(modelLFR(TEQ.m4, FHWA)), 'M4-WB', '-'), 1631.9, 0.05, 'M4, earlier default entered (K 1.2, FHWA-IF-09-014)');
  const P = modelLFR(TEQ.ps4);
  P.planes.push({ kind: 'user', name: 'M4 partial shear plane (A11B.6)', on: true, side: 'auto', x1: 3.5, y1: 9.5, x2: 3.5, y2: 73.3, seg: true, loaded: 'M4', Lg: 63.8, Ln: 63.8 });
  const R = run(P), C = capF(R, 'SP2-Y', '-'), cos30 = Math.cos(Math.PI / 6);
  near(C / cos30, 3978.5, 0.5, 'partial plane as member force vs published');
  const r = rf(R, 'SP2-Y'); near(r[0], 5.268, 5e-4, 'Inventory, tool'); near(r[1], 8.794, 5e-4, 'Operating, tool');
  near(r[0], RFL(3978.5, 985, 236), 5e-3, 'Inventory vs published C');
  const Pd = modelLFR(TEQ.ps4, FHWA); Pd.planes.push(P.planes[1]);
  near(capF(run(Pd), 'SP2-Y', '-') / cos30, 3978.5 * 0.74 / 0.88, 0.5, 'earlier default entered: Omega 0.74 (FHWA-IF-09-014) in place of 0.88');
});

test('L6B.2.6.4 (GLFR): LFR L_mid from the middle of the Whitmore section; the average where chosen, or kept for a project with K entered', () => {
  const mk = code => { const P = modelLFR(TEQ.m4, code); P.members[4].ovr.lmid = ''; return run(P); };
  const d = mk(), W = d.G[4].W; assert.ok(Math.abs(W.LmidAvg - W.LmidMid) > 0.1, `average ${W.LmidAvg} differs from middle ${W.LmidMid}`);
  near(W.LmidF, W.LmidMid, 1e-9, 'default: middle length');
  const kE = mk({ KL: 0.5 }); near(kE.G[4].W.LmidF, W.LmidAvg, 1e-9, 'K entered, switch blank: average kept');
  near(mk({ KL: 0.5, lmidAvgL: 0 }).G[4].W.LmidF, W.LmidMid, 1e-9, 'K entered, switch 0: middle');
  near(mk({ lmidAvgL: 1 }).G[4].W.LmidF, W.LmidAvg, 1e-9, 'switch 1: average');
  near(capF(mk({ lmidAvgL: 0 }), 'M4-WB', '-'), capF(d, 'M4-WB', '-'), 1e-9, 'switch 0 = default');
});

test('MBE A11B.7: horizontal shear plane, yield (A 5277) and fracture (A 5310), rating factors (A 7.77 / 12.97)', () => {
  const Rh = run(modelLFR(TEQ.hz)); near(capF(Rh, 'SP1-Y', '+'), 5277, 0.5, 'yield vs published');
  near(capF(lfrDef, 'SP1-U', '+'), 5310, 0.5, 'fracture vs published (phi_vu 0.85)');
  const r = rf(Rh, 'SP1-Y'); near(r[0], 7.768, 5e-4, 'Inventory, tool'); near(r[1], 12.967, 5e-4, 'Operating, tool');
  near(r[0], RFL(5277, 998.9, 236), 5e-3, 'Inventory vs published');
  near(capF(run(modelLFR(TEQ.hz, FHWA)), 'SP1-Y', '+'), 5277 * 0.74 / 0.88, 0.5, 'earlier default entered (Omega 0.74)'); near(capF(lfrOld, 'SP1-U', '+'), 4997.9, 0.05, 'fracture, earlier default entered (phi_vu 0.80)');
});
// ---------------------------------------------------------------------------------------------------------------------------------------
// MBE 4th Ed. Example A12 (through truss, lower chord joint L16, LRFR), A12.1 to A12.8.1, pp. A-307 to A-319 (added 2026-12-13, GPR-4).
// Two 3/4 in. plates, F_y 45, F_u 80 ksi (A94 silicon steel), 1 in. rivets in 1 1/16 in. holes (subpunched and reamed, R_p 1.0), no
// section loss, chord continuous; phi_s 0.90, phi_c 1.00; gamma_DL 1.25 (DC and DW combined), gamma_LL 1.75 / 1.35. Forces (kips, DL / LL+IM
// envelope / LL+IM concurrent for peak horizontal shear): M1 -3653 / -852 / -775; M2 (134.2 deg) 2050 / 516 / 484; M3 30 / 40 / 15; M4
// (51.1 deg) -1790 / -442 / -441; M5 -1100 / -215 / -161. The example's dimensions are entered as overrides (plane lengths, Whitmore widths
// and hole counts, block shear lengths, L_mid); the outline and fastener grids are placeholders, so fastener checks are not compared (the
// example does not rate the rivets either).
//   Horizontal plane (136.75 in., 24 holes): yield A 2 x 2356 = 4711, T 4711.3; fracture A 2 x 3097 = 6194, T 6194.4. Demand from the
//      concurrent case: P_HDL 2553, P_HLL 614 (T 2553.2 / 614.4). RF A 0.73 / 0.95, T 0.726 / 0.942 (the example rounds 0.73 x 1.75/1.35).
//   Vertical plane right of M3 (91.75 in., 21 holes): yield A 3161, T 3161.0; fracture A 3866, T 3866.3; RF (envelope) A 1.54 / 2.00,
//      T 1.545 / 2.003. MATCH.
//   M2: Whitmore yield A 5892, T 5891.8; block shear A 2 x 3674, T 7347.2; RF A 2.69 / 3.49, T 2.685 / 3.481. Net fracture A 2 x 3849,
//      T 7497.4 (A_n <= 0.85 A_g, as in A11A; not governing). MATCH.
//   M3: Whitmore yield A 4206, T 4206.0; block shear A 2 x 2457, T 4914.3; RF A 53.54 / 69.40, T 53.541 / 69.405. Net fracture A 2 x 2842,
//      T 5352.1 (0.85 A_g limit; not governing). MATCH.
//   M4: Whitmore buckling (W 72.46, L_mid 19.58) A 2 x 2031, T 4061.5; partial plane along M3 (58.00 in., 38.9 deg): A 2 x 1284 = 2568 as
//      member force, T 1998.2 along the plane (/ cos 38.9 = 2568.7); along M5 (55.75 in., 51.1 deg) A 2 x 1529, T 1920.7 / cos 51.1 = 3058.6;
//      RF (plane along M3) A -0.09 / -0.11, T -0.087 / -0.113. MATCH.
// Not compared: the floor-beam connection angles added to the horizontal plane (A 4838 kips, RF 0.83 / 1.08; the tool has no input for
// other steel crossing a plane), the basic corner check (A12.8.2, MBE 6A.6.12.6.7b, A 3343 kips, RF 0.76 / 0.98; not in the tool,
// conservative: the tool's M4 rating stays at -0.09), the finite element evaluation (A12.9). Examples A13 and A14 (deck truss joints) are not
// compared: their governing checks are the basic and refined corner checks, the truncated Whitmore check and finite element results, none of
// which the tool has; their chord splice (A13.5) reduces the splice plate thickness for rivet development, which the tool's splice input
// does not take.
function modelA12() {
  const P = GPR.defaults(); P.method = 'lrfr'; P.chord = 'continuous'; P.autoPartial = false;
  P.plates = { n: 2, t: 0.75, steel: 'custom', Fy: 45, Fu: 80, loss: { mode: 'none', per: [0, 0] }, poly: [[-68.375, -20], [68.375, -20], [68.375, 63.75], [62, 71.75], [-62, 71.75], [-68.375, 63.75]] };
  P.ll = [{ name: 'HL-93 envelope', kind: 'design', use: 'lrfr', gL: 1.75 }, { name: 'HL-93 peak horizontal shear', kind: 'design', use: 'lrfr', gL: 1.75 }];
  const B = o => ({ grade: 'A325', thr: 'excl', d: 1, hole: 'standard', prep: 'drilled', Ns: 1, tf: 0, Af: '', Ap: '', off: 0, ...o });
  const ov = o => ({ wG: '', wN: '', lmid: '', bsLvg: '', bsLvn: '', bsLtg: '', bsLtn: '', ...o });
  const mem = (id, role, ang, fast, F, o, sec) => ({ id, role, ang, sec: sec || { type: 'box', w: 18, d2: 16, desc: '' }, cut: role === 'chord' ? 0 : 18, pattern: 'grid', holes: [], fast: B(fast), F, ovr: ov(o || {}) });
  const dh = 1.0625;
  P.members = [
    mem('M1', 'chord', 180, { nR: 10, nL: 5, p: 4, g: '4', e: 2 }, { DC: -3653, DW: 0, LL: [-852, -775] }, {}, { type: 'box', w: 24, d2: 20, desc: '' }),
    mem('M5', 'chord', 0, { nR: 10, nL: 5, p: 4, g: '4', e: 2 }, { DC: -1100, DW: 0, LL: [-215, -161] }, {}, { type: 'box', w: 24, d2: 20, desc: '' }),
    mem('M2', 'web', 134.2, { nR: 10, nL: 6, p: 4, g: '4', e: 24 }, { DC: 2050, DW: 0, LL: [516, 484] }, { wG: 91.88, wN: 91.88 - 11 * dh, bsLvg: 58.67 + 65.78, bsLvn: 58.67 + 65.78 - 24 * dh, bsLtg: 27, bsLtn: 27 - 6 * dh }),
    mem('M3', 'web', 90, { nR: 12, nL: 2, p: 4, g: '6', e: 22 }, { DC: 30, DW: 0, LL: [40, 15] }, { wG: 65.59, wN: 65.59 - 6 * dh, bsLvg: 2 * 52.13, bsLvn: 2 * 52.13 - 25 * dh, bsLtg: 8, bsLtn: 8 - dh }, { type: 'H', w: 12, d2: 12, desc: '' }),
    mem('M4', 'web', 51.1, { nR: 10, nL: 6, p: 4, g: '4', e: 24 }, { DC: -1790, DW: 0, LL: [-442, -441] }, { wG: 72.46, lmid: 19.58 })
  ];
  P.planes = [{ kind: 'above', name: 'Horizontal shear plane (A12.3)', on: true, side: 'auto', Lg: 136.75, Ln: 136.75 - 24 * dh },
    { kind: 'user', name: 'Vertical shear plane right of M3 (A12.4)', on: true, side: 'auto', x1: 4, y1: -20, x2: 4, y2: 71.75, seg: true, Lg: 91.75, Ln: 91.75 - 21 * dh },
    { kind: 'user', name: 'M4 partial plane along M3 (A12.8.1)', on: true, side: 'auto', x1: 5, y1: 13.75, x2: 5, y2: 71.75, seg: true, loaded: 'M4', Lg: 58, Ln: 58 },
    { kind: 'user', name: 'M4 partial plane along M5 (A12.8.1)', on: true, side: 'auto', x1: 5, y1: 13.75, x2: 60.75, y2: 13.75, seg: true, loaded: 'M4', Lg: 55.75, Ln: 55.75 }];
  P.slip = { on: false, cls: 'B' };
  return P;
}
const a12 = run(modelA12());
const rfA12 = (C, R, D, L) => (0.9 * 1.0 * R * C - 1.25 * D) / (1.75 * L);

test('MBE A12.3/A12.4: L16 horizontal (A 4711 / 6194) and vertical (A 3161 / 3866) shear planes, rating factors (A 0.73 / 0.95, 1.54 / 2.00)', () => {
  near(cap(a12, 'SP1-Y', '+'), 4711, 0.5, 'horizontal yield'); near(cap(a12, 'SP1-U', '+'), 2 * 3097, 0.5, 'horizontal fracture');
  const h = chk(a12, 'SP1-Y'); near(Math.abs(h.dem.DC), 2553, 0.5, 'P_HDL');
  const rh = rf(a12, 'SP1-Y');   // [env Inv, env Op, concurrent Inv, concurrent Op]
  near(rh[2], 0.726, 5e-4, 'Inventory, concurrent case, tool'); near(rh[3], 0.942, 5e-4, 'Operating, concurrent case, tool');
  near(rh[2], rfA12(4711.3, rdl(2553.2 / 614.4), 2553.2, 614.4), 1e-3, 'Inventory vs hand (R_DL unrounded, as the example\'s 0.73)');
  near(0.73 * 1.75 / 1.35, 0.95, 0.005, 'published Operating = 0.73 x 1.75 / 1.35');
  near(cap(a12, 'SP2-Y', '+'), 3161, 0.5, 'vertical yield'); near(cap(a12, 'SP2-U', '+'), 2 * 1933, 0.5, 'vertical fracture');
  const rv = rf(a12, 'SP2-Y'); near(Math.abs(chk(a12, 'SP2-Y').dem.DC), 1393, 0.5, 'P_VDL');
  near(rv[0], 1.545, 5e-4, 'Inventory, tool'); near(rv[1], 2.003, 5e-4, 'Operating, tool'); near(rv[0], 1.54, 0.006, 'Inventory vs published'); near(rv[1], 2.00, 0.005, 'Operating vs published');
});

test('MBE A12.6/A12.7: M2 (A 5892, RF 2.69 / 3.49) and M3 (A 4206, RF 53.54 / 69.40) Whitmore yield and block shear', () => {
  near(cap(a12, 'M2-WY', '+'), 5892, 0.5, 'M2 Whitmore yield'); near(cap(a12, 'M2-BS', '+'), 2 * 3674, 1, 'M2 block shear');
  near(cap(a12, 'M2-WF', '+'), 2 * 0.80 * 80 * 0.85 * 68.91, 0.05, 'M2 net fracture, tool (A_n <= 0.85 A_g; the example 2 x 3849)');
  const r2 = rf(a12, 'M2-WY'); near(r2[0], 2.685, 5e-4, 'M2 Inventory, tool'); near(r2[1], 3.481, 5e-4, 'M2 Operating, tool');
  near(r2[0], 2.69, 0.006, 'M2 Inventory vs published'); near(2.69 * 1.75 / 1.35, 3.49, 0.005, 'published M2 Operating');
  near(cap(a12, 'M3-WY', '+'), 4206, 0.5, 'M3 Whitmore yield'); near(cap(a12, 'M3-BS', '+'), 2 * 2457, 1, 'M3 block shear');
  const r3 = rf(a12, 'M3-WY'); near(r3[0], 53.54, 0.005, 'M3 Inventory vs published'); near(r3[1], 69.40, 0.01, 'M3 Operating vs published');
});

test('MBE A12.8.1: M4 Whitmore buckling (A 2 x 2031) and partial planes (A 2568 along M3, 3058 along M5), rating factors (A -0.09 / -0.11)', () => {
  near(cap(a12, 'M4-WB', '-'), 2 * 2031, 1, 'Whitmore buckling');
  const c3 = Math.cos(38.9 * Math.PI / 180), c5 = Math.cos(51.1 * Math.PI / 180);
  near(cap(a12, 'SP3-Y', '-') / c3, 2568, 1.5, 'plane along M3 as member force'); near(cap(a12, 'SP4-Y', '-') / c5, 2 * 1529, 1.5, 'plane along M5 as member force');
  const r = rf(a12, 'SP3-Y'); near(r[0], -0.087, 5e-4, 'Inventory, tool'); near(r[1], -0.113, 5e-4, 'Operating, tool');
  near(r[0], -0.09, 0.006, 'Inventory vs published'); near(r[1], -0.11, 0.005, 'Operating vs published');
});

// LRIV (2026-12-22): LFR rivet shear source. Std. Spec. Table 10.56A (30 / 38 ksi; unknown 25, engineer's M6; x 0.80 above 50 in) or the MBE table (4th Ed. Table 6B.5.3.1-1,
// p. 6-181, = Table 6A.6.12.5.1-1, p. 6-82, which Table L6B.2.6.1-1 refers rivets to: 27 / 32 / 43 ksi x (1 - 0.25 L/50), 0.75 above 50 in), or the lower of the two.
// Hand values, one 7/8 in rivet: A_b = pi(0.875)^2/4 = 0.601320 in^2.
const rivP = (src, grade, nR, p) => { const P = GPR.defaults(); P.method = 'lfr'; if (src === undefined) delete P.rivL; else P.rivL = src; const m = P.members[2]; m.fast.grade = grade; m.fast.nR = nR; m.fast.p = p; if (nR * p > 20) P.plates.poly = P.plates.poly.map(([x, y]) => [x * 3, y * 3]); return GPR.compute(JSON.parse(JSON.stringify(P))); };
test('LRIV: MBE and Std. Spec. rivet shear by hand (Grade 1, 2, unknown; L_j 15, 45 and 54 in), each source and the lower of the two', () => {
  const Ab = Math.PI * 0.875 ** 2 / 4;
  // [grade, rows, pitch, L_j, Std. Spec. ksi x factor, MBE ksi x factor]
  const H = [['r1', 6, 3, 15, 30, 32 * (1 - 0.25 * 15 / 50)], ['r2', 6, 3, 15, 38, 43 * 0.925], ['r0', 6, 3, 15, 25, 27 * 0.925], ['r1', 10, 5, 45, 30, 32 * 0.775], ['r2', 10, 5, 45, 38, 43 * 0.775], ['r0', 10, 5, 45, 25, 27 * 0.775], ['r1', 10, 6, 54, 30 * 0.8, 32 * 0.75], ['r2', 10, 6, 54, 38 * 0.8, 43 * 0.75], ['r0', 10, 6, 54, 25 * 0.8, 27 * 0.75]];
  for (const [g, nR, pt, Lj, fs, fm] of H) { const N = nR * 4 * 2 /* 4 lines, 2 plates */;
    for (const [src, f] of [['std', fs], ['mbe', fm], ['min', Math.min(fs, fm)]]) { const R = rivP(src, g, nR, pt), c = chk(R, 'L2-U1-FS'), q = c.cap.lfr['+'];
      near(q.C, N * f * Ab, 1e-6, `${g} L_j ${Lj} ${src}`); near(q.rivC.std.C, N * fs * Ab, 1e-6, 'std side'); near(q.rivC.mbe.C, N * fm * Ab, 1e-6, 'mbe side'); near(q.rivC.Lj, Lj, 1e-9, 'L_j'); } }
  // the crossover joint lengths of the note: 50(1 - 30/32)/0.25 = 12.5, 50(1 - 25/27)/0.25 = 14.8, 50(1 - 38/43)/0.25 = 23.3 in; at 50 in Grade 1: 24 against 30 ksi
  near(50 * (1 - 30 / 32) / 0.25, 12.5, 0.01, 'G1'); near(50 * (1 - 25 / 27) / 0.25, 14.8, 0.02, 'unknown'); near(50 * (1 - 38 / 43) / 0.25, 23.3, 0.05, 'G2'); near(32 * 0.75, 24, 1e-9, '50 in');
});
test('LRIV: a project saved without the field keeps the Std. Spec. values with a warning where the MBE table gives less; new projects use the lower; LRFR unchanged', () => {
  assert.equal(GPR.defaults().rivL, 'min'); const Q = GPR.normalize((() => { const P = GPR.defaults(); delete P.rivL; return P; })()); assert.equal(Q.rivL, 'std'); assert.equal(GPR.normalize({ ...GPR.defaults(), rivL: 'zz' }).rivL, 'std');
  const w = R => R.warnings.map(x => String(x.text || x)).filter(x => /^LFR rivet shear, the MBE table gives less/.test(x));
  const A = GPR.compute(Q), B = GPR.compute(GPR.defaults()), rf = (R, id, lvl) => chk(R, id).rf[R.cases.findIndex(c => c.meth === 'lfr' && c.lvl === lvl)].RF, lr = R => R.checks.flatMap(c => c.cap.lrfr ? Object.values(c.cap.lrfr).map(q => q.C) : []);
  // chord group, continuous chord: 48 rivets x 2 plates = 96 planes, L_j = 43 in, unknown rivets: 96(25)(0.60132) = 1443.2; 96(27)(1 - 0.25(43)/50 = 0.785)(0.60132) = 1223.5 kip
  near(chk(A, 'CH-FS').cap.lfr['+'].C, 1443.2, 0.05, 'CH-FS std'); near(chk(B, 'CH-FS').cap.lfr['+'].C, 1223.5, 0.05, 'CH-FS lower');
  // dF: DC 192.8 + DW 30.9 = 223.7, LL 192.8 kip (chord forces 700/507.2, 110/79.1, 560/367.2): (1443.2 - 1.3(223.7))/(2.17(192.8)) = 2.754 ... HS20 is the second column, LL 147.8: 3.593 / 2.908
  near(rf(A, 'CH-FS', 'Inventory'), (1443.17 - 1.3 * 223.7) / (2.17 * 147.8), 0.002, 'RF std'); near(rf(B, 'CH-FS', 'Inventory'), (1223.52 - 1.3 * 223.7) / (2.17 * 147.8), 0.002, 'RF lower');
  assert.equal(w(A).length, 1); assert.match(w(A)[0], /CH-FS: L_j 43\.00 in, 1443\.2 kip used, 1223\.5 kip by MBE/); assert.equal(w(B).length, 0);
  assert.deepEqual(lr(A), lr(B));
});
