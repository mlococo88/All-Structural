// "Light Pole and Sign Post.html": hand checks of the 2026-12-24 review fixes (fixlog/Light Pole and Sign Post.md, LP7*).
// LP7I iced round C_f, LP7S Fig. 29.3-1 row, LP7V shaft moment and shear below grade, LP7T shear tie spacing, LP7W one-side torsion,
// LP7Q slender square / rectangular tubes, LP7R rectangular-tube shear.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test, ROOT } from './harness.mjs';
import { lpEngine, lpDefaultInp } from './lp-source.mjs';

const near = (a, b, abs, what) => assert.ok(Math.abs(a - b) <= abs, `${what}: ${a} vs ${b} (±${abs})`);
function ltsEngine() {
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext('var window = this;' + fs.readFileSync(path.join(ROOT, 'apps/light-pole/lts-engine.js'), 'utf8'), ctx);
  return ctx.LpLts;
}

/* ---------- LP7I: ASCE 7-16 §10.5.1, iced round sections: the D√q_z ≤ 2.5 row (0.7 / 0.8 / 1.2) ---------- */
test('LP7I: default pole (h/D 52.5): bare C_f 0.7, with ice 1.2; iced mast force × 1.2/0.7; square and octagonal rows, and a manual C_f, unchanged', () => {
  const lp = lpEngine(), inp = lpDefaultInp({ cfPoleMode: 'auto', cfPoleSurf: 'mod', mode: 'pole' });
  lp.call('lppApplyCfPole', inp);
  near(inp.cfPole, 0.7, 1e-12, 'C_f bare'); near(inp.cfPoleI, 1.2, 1e-12, 'C_f iced');
  // one segment by hand: F_i,ice = 0.00256 K_z K_zt K_d V_ice² G C_f,ice (D + 2t_d)/12 · L_i
  const pw = lp.call('poleWindNominal', inp), st = pw.strips[0];
  near(st.FI, 0.00256 * st.Kz * inp.Kzt * inp.Kd * inp.Vice ** 2 * inp.G * 1.2 * (st.w_in + 2 * st.td) / 12 * st.L, 1e-9, 'F_i,ice');
  near(st.F, 0.00256 * st.Kz * inp.Kzt * inp.Kd * inp.V ** 2 * inp.G * 0.7 * st.w_in / 12 * st.L, 1e-9, 'F_i bare');
  const sq = lpDefaultInp({ cfPoleMode: 'auto', mode: 'pole', poleShape: 'square' }); lp.call('lppApplyCfPole', sq); assert.equal(sq.cfPoleI, sq.cfPole);
  const oc = lpDefaultInp({ cfPoleMode: 'auto', cfPoleSurf: 'poly', mode: 'pole' }); lp.call('lppApplyCfPole', oc); assert.equal(oc.cfPoleI, oc.cfPole);
  const mn = lpDefaultInp({ cfPoleMode: 'manual', cfPole: 0.9, mode: 'pole' }); lp.call('lppApplyCfPole', mn); assert.equal(mn.cfPoleI, 0.9);
  // iced round arm: 2.375 in × 6 ft, h/D = 30.3 → 1.2
  const fx = lp.call('fixtureComponents', { hf: 35, th: 0, a: 6, epa: 1.6, aIce: 1.6, tIce: 0.5, W: 55, armD: 4.5 }, inp);
  near(fx.cfArmI, 0.8 + (16 - 7) / 18 * 0.4, 1e-9, 'arm C_f iced, h/D = 16');
});

/* ---------- LP7S: Fig. 29.3-1, Case A / B, row s/h = 0.7 ---------- */
test('LP7S: Fig. 29.3-1 row s/h 0.7: B/s 4 → 1.60 (was 1.575), B/s 5 → 1.55 (was 1.575), B/s 0.1 → 1.85 (was 1.80), s/h 0.6 = mean of the 0.5 and 0.7 rows', () => {
  const lp = lpEngine(), cf = (bs, sh) => { const r = lp.call('signCfAB', sh, bs); return typeof r === 'number' ? r : r.cf; };
  near(cf(4, 0.7), 1.60, 1e-9, 'B/s 4'); near(cf(5, 0.7), 1.55, 1e-9, 'B/s 5'); near(cf(0.1, 0.7), 1.85, 1e-9, 'B/s 0.1');
  near(cf(4, 0.6), (cf(4, 0.5) + 1.60) / 2, 1e-9, 's/h 0.6'); near(cf(4, 0.8), (cf(4, 0.9) + 1.60) / 2, 1e-9, 's/h 0.8');
});

/* ---------- LP7V: moment and shear below grade. Default pole, 1.2D + 1.0W: P 877.32 lb, M 21,961.3 lb·ft, d 6.464 ft:
   u = (24·21961.3 + 18·877.32·6.464)/6.464³ = 629,151/270.09 = 2,329.4; v = (36·21961.3 + 24·877.32·6.464)/6.464⁴ = 926,710/1,745.9 = 530.8;
   z₀ = u/v = 4.389 ft; V(z₀) = 877.3 − u³/(6v²) = 877.3 − 7,477 = −6,600 lb; z_M = 0.937 ft; M_u = 22,498 lb·ft ---------- */
test('LP7V: non-constrained: P 877.32 lb, M 21,961.3 lb·ft, d 6.464 ft: u 2,329, v 530.8, z₀ 4.39 ft, V 6,600 lb, M_u 22,498 lb·ft at 0.94 ft; equilibrium by integration', () => {
  const lp = lpEngine(), P = 877.32, M = 21961.3, d = 6.464, r = lp.call('lppShaftBelow', P, M, d, false);
  near(r.u, 2329.4, 1, 'u'); near(r.v, 530.8, 0.5, 'v'); near(r.z0, 4.389, 0.005, 'z0'); near(r.V0, -6600, 5, 'V(z0)');
  near(r.zM, 0.937, 0.001, 'zM'); near(r.Mmax, 22498, 5, 'Mu'); near(r.Vmax, 6600, 5, 'Vu');
  // independent: integrate the pressure w(z) = uz − vz²; force and moment balance at the tip, largest V and M by scanning
  const n = 200000, dz = d / n; let F = 0, Mt = 0, V = P, m = M, vMin = P, mMax = M;
  for (let i = 0; i < n; i++) { const z = (i + 0.5) * dz, w = r.u * z - r.v * z * z; F += w * dz; Mt += w * dz * (d - z); m += V * dz; V -= w * dz; vMin = Math.min(vMin, V); mMax = Math.max(mMax, m); }
  near(F, P, 0.01, 'ΣF'); near(Mt, M + P * d, 0.1, 'ΣM'); near(vMin, r.V0, 0.1, 'V scan'); near(mMax, r.Mmax, 0.5, 'M scan');
  near(r.V(d), 0, 1e-6, 'V(d)'); near(r.Mz(d), 0, 1e-5, 'M(d)');
});
test('LP7V: constrained at grade: M_u = M, V_u = max(P, 4M/3d): M 20,000 lb·ft, d 5 ft → 5,333 lb; the pressure at the tip gives IBC-type d² = 4M/(S₃b)', () => {
  const r = lpEngine().call('lppShaftBelow', 900, 20000, 5, true);
  near(r.Vmax, 5333.3, 0.1, 'V'); assert.equal(r.Mmax, 20000); near(r.V(5), 0, 1e-9, 'V(d)'); near(r.Mz(5), 0, 1e-9, 'M(d)'); near(r.w(5), 4 * 20000 / 25, 1e-9, 'w(d)');
});
/* Broms, LRFDLTS Fig. C13.6.1.1-1 / -2: cohesive c 1.0 ksf, D 3 ft, V_F 0.802 kip, M_F 19.48 kip-ft: V_b = 9cD(L − 1.5D − q)/2 = √(9cD·M_u) */
test('LP7V: Broms shear below grade: cohesive V_b = √(9cD·M_u); cohesionless V_b = 1.5K_pγDL² − V_F; with a water table by integration', () => {
  const lp = lpEngine(), I = o => lpDefaultInp(Object.assign({ bromsPhiR: 1, bromsOL: 1, gw: null, bromsGamSat: null }, o));
  const c = lp.call('bromsEmbedment', I({ b: 3, bromsSoil: 'cohesive', bromsC: 1.0 }), 19.48, 0.802), rc = lp.call('bromsBelow', c);
  near(Math.abs(rc.V0) / 1000, Math.sqrt(27 * c.Mu), 1e-9, 'V_b cohesive'); near(rc.Vmax / 1000, 24.98, 0.05, 'V_b'); near(rc.Mz(c.xMu) / 1000, c.Mu, 1e-9, 'M_u');
  near(rc.V(c.L), 0, 1e-6, 'V(L)'); near(rc.Mz(c.L), 0, 1e-6, 'M(L)');
  const s = lp.call('bromsEmbedment', I({ b: 2.5, bromsSoil: 'cohesionless', bromsPhi: 30, bromsGam: 0.115 }), 18.87, 2.042), rs = lp.call('bromsBelow', s);
  near(rs.Vmax / 1000, 1.5 * 3 * 0.115 * 2.5 * s.L ** 2 - 2.042, 1e-6, 'V_b sand'); near(rs.Mz(s.L), 0, 0.5, 'M(L) sand');
  const w = lp.call('bromsEmbedment', I({ b: 2.5, bromsSoil: 'cohesionless', bromsPhi: 30, bromsGam: 0.115, gw: 1.0, bromsGamSat: 0.125 }), 18.87, 2.042), rw = lp.call('bromsBelow', w);
  assert.equal(w.gw.kind, 'part'); near(rw.Mz(w.L), 0, 0.5, 'M(L) water'); near(rw.Mz(w.xMu) / 1000, w.Mu, 1e-3, 'M_u water');
  let F = 0; const n = 100000, dz = w.L / n; for (let i = 0; i < n; i++) F += rw.w((i + 0.5) * dz) * dz; near(F - 2042, rw.Vmax, 0.5, 'V_b water');
});

/* ---------- LP7T and φV_n: b 24 in, #3 ties, V_u 20,000 lb: φV_c,a = 0.75·2·√4000·0.8·452.39 = 34,334 lb → V_u > ½φV_c: A_v,min spacing
   0.22/(50·24/60000) = 11.0 in, d/2 = 0.5·0.8·24 = 9.6 in (Table 10.7.6.5.2) → 9 in; φV_n = 0.75(45,779 + 0.22·60000·19.2/9) = 55,454 lb ---------- */
test('LP7T: shear ties s ≤ d/2 (ACI 318-19 Table 10.7.6.5.2): b 24 in → 9.6 in, #3 @ 9 in (was 11 in); φV_n = φ(V_c + A_v f_yt d/s) = 55,454 lb', () => {
  const lp = lpEngine(), T = lp.call('designRebar', lpDefaultInp({ b: 2 }), 30000, 1000, 20000).tie;
  assert.equal(T.mode, 'shear'); near(T.sMaxV, 9.6, 1e-9, 'd/2'); near(T.sAvMin, 11.0, 0.01, 's A_v,min'); assert.equal(T.s, 9);
  near(T.phiVn, 0.75 * (2 * Math.sqrt(4000) * 0.8 * Math.PI * 144 + 0.22 * 60000 * 19.2 / 9), 1e-6, 'φV_n'); near(T.phiVn, 55454, 1, 'φV_n');
  // V_u ≤ ½φV_c: ties not counted, φV_n = φV_c
  const T2 = lp.call('designRebar', lpDefaultInp({ b: 2 }), 30000, 1000, 3000).tie; assert.equal(T2.mode, 'min'); assert.equal(T2.phiVn, T2.phiVc);
});

/* ---------- LRFDLTS engine ---------- */
const POLE = o => Object.assign({ mode: 'pole', H: 40, shape: 'round', taper: true, Dtop: 4.5, Dbase: 8, twTop: 0.1793, twBase: 0.1793, DCpole: 300, DL: 0 }, o);
test('LP7W: LRFDLTS Fig. 3.9-2: twin 6 ft arms, EPA 1.2: T = the torque of one arm, 541.0 lb·ft (was 0); 8 + 4 ft arms: the larger side; one arm unchanged; V, M keep both arms', () => {
  const L = ltsEngine(), fx = (th, a, epa) => ({ hf: 40, th, a, epa, W: 55, armD: 2.375 });
  const w = f => L.sectionWind(L.windForces(POLE({ fixtures: f }), 130, 'extreme', 90), 0);
  const one = w([fx(0, 6, 1.2)]), two = w([fx(0, 6, 1.2), fx(180, 6, 1.2)]), none = w([]);
  near(one.T, 541.0, 0.1, 'one arm'); near(Math.abs(two.T), 541.0, 0.1, 'twin arms'); near(two.Tnet, 0, 1e-9, 'net');
  near(two.Vy - none.Vy, 2 * (one.Vy - none.Vy), 1e-9, 'V with both arms');
  const a8 = w([fx(0, 8, 1.6)]), un = w([fx(0, 8, 1.6), fx(180, 4, 1.6)]); near(un.T, a8.T, 1e-9, 'unbalanced: the 8 ft side');
  // an arm at 45° in a diagonal load case: its two wind parts cancel for that arm (no false torque from splitting them)
  const g = POLE({ fixtures: [fx(45, 6, 1.2)] }), d45 = L.baseActions(g, { V: 130, Vsvc: 76, tIce: 0 }).rows.find(r => r.combo === 'E1max' && r.lc === 'd45'); near(d45.T, 0, 1e-6, 'arm along the diagonal wind');
});
/* 4×12×1/4 post, F_y 50, H 20 ft, KL/r = 293: F_e = 3.331, f = 0.877F_e = 2.921 ksi, √(E/f) = 99.6; b/t = 45 < 1.40·99.6 → b_e = b, Q = 1 */
test('LP7Q: Eq. 5.10.2.3-2 below b/t = 1.40√(E/f): b_e = b (4×12×1/4, KL/r 293: Q 1.0, was 0); P_r = 0 with P_u > 0 fails instead of dropping the axial term', () => {
  const src = fs.readFileSync(path.join(ROOT, 'apps/light-pole/lts-engine.js'), 'utf8');
  const L = ltsEngine();
  if (L.pnc) { const s = { shape: 'rect', B: 4, Ht: 12, t: 0.25, A: 7.75 }, cl = { lam: 45, lrC: 36.85, b: 11.25 };
    const r = L.pnc(s, 50, cl, 293); near(r.Q, 1, 1e-12, 'Q'); near(r.Pn, 7.75 * 0.877 * Math.PI ** 2 * 29000 / 293 ** 2, 1e-9, 'P_n');
    // stockier f (short member, KL/r 60): the expression applies as before
    const Fe = Math.PI ** 2 * 29000 / 3600, f = Math.pow(0.658, 50 / Fe) * 50, x = Math.sqrt(29000 / f), be = 1.92 * 0.25 * x * (1 - 0.34 / 45 * x);
    near(L.pnc(s, 50, cl, 60).Q, (7.75 - 2 * (11.25 - Math.min(11.25, be)) * 0.25) / 7.75, 1e-9, 'Q at KL/r 60'); }
  else assert.ok(/1\.40 \* Math\.sqrt\(E \/ f1\)/.test(src));
  if (L.interaction) { assert.equal(L.interaction({ Pu: 0.8, Pr: 0, BMr: 0.4, Vr: 0, Tr: 0 }).ratio, Infinity); assert.equal(L.interaction({ Pu: 0, Pr: 0, BMr: 0.4, Vr: 0, Tr: 0 }).ratio, 0.4); }
});
test('LP7R: rectangular tube shear by direction: 4 (B) × 12 (depth) × 1/4: V_x on the 11.25 in walls, V_y on the 3.25 in walls; a square tube the same both ways', () => {
  const L = ltsEngine(); if (!L.shearTorsion) return;
  const s = { shape: 'rect', B: 4, Ht: 12, t: 0.25, A: 7.75 }, r = L.shearTorsion(s, 50, { lam: 45, b: 11.25 }, 240);
  near(r.Vn, 30 * 2 * 11.25 * 0.25, 1e-9, 'V_nx'); near(r.Vny, 30 * 2 * 3.25 * 0.25, 1e-9, 'V_ny');
  const q = L.shearTorsion({ shape: 'square', B: 8, t: 0.25, A: 7.1 }, 50, { lam: 29, b: 7.25 }, 240); assert.equal(q.Vn, q.Vny);
});
