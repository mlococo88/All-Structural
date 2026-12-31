/* apps/pile-designer/engine/integral-abutment.js — integral-abutment piles: MassDOT 3.10 tables, equivalent column, linear and nonlinear solve at an imposed head displacement. */
// ===== MassDOT Bridge Manual Part I §3.10 — Integral Abutment Pile data (verbatim) =====
// Table 3.10.11-1 soil properties; Tables -2/-3 Pu & L_f by section×soil×skew; Table -4 L_e.
const MASSDOT_IAB = {
  soils: [
    // idx: {name, gamma pcf, phi deg|null, k pci, c psf|null, e50|null}
    { i: 1, name: "Dry Loose Sand", gamma: 122, phi: 30, k: 25, c: null, e50: null },
    { i: 2, name: "Wet Loose Sand", gamma: 60, phi: 30, k: 20, c: null, e50: null },
    { i: 3, name: "Dry Dense Sand", gamma: 138, phi: 40, k: 225, c: null, e50: null },
    { i: 4, name: "Wet Dense Sand", gamma: 76, phi: 40, k: 125, c: null, e50: null },
    { i: 5, name: "Wet Stiff Clay", gamma: 70, phi: null, k: 500, c: 2600, e50: 0.005 },
    { i: 6, name: "Wet Soft Clay", gamma: 70, phi: null, k: 100, c: 575, e50: 0.02 }
  ],
  skews: [0, 10, 20, 30],
  // Pu (kips) by [soilIdx-1] at skews 0/10/20/30, plus Lf (ft). Tables 3.10.11-2 (HP10x57), -3 (HP12x84).
  HP10X57: {
    Pu: { 1: [420, 378, 342, 312], 2: [429, 390, 356, 330], 3: [367, 295, 242, 203], 4: [378, 312, 263, 226], 5: [380, 296, 248, 214], 6: [471, 428, 403, 385] },
    Lf: { 1: 26, 2: 28, 3: 19, 4: 20, 5: 16, 6: 26 },
    Le: { 1: 8.3, 2: 8.5, 3: 7.3, 4: 7.5, 5: 7.5, 6: 10 }
  },
  HP12X84: {
    Pu: { 1: [641, 586, 538, 500], 2: [654, 603, 560, 525], 3: [561, 461, 389, 336], 4: [580, 488, 423, 374], 5: [583, 468, 405, 361], 6: [713, 657, 625, 603] },
    Lf: { 1: 31, 2: 32, 3: 22, 4: 23, 5: 18, 6: 30 },
    Le: { 1: 9.5, 2: 9.8, 3: 8.3, 4: 8.5, 5: 8.5, 6: 11.5 }
  }
};
// Published AISC section properties for the two permitted sections (Grade 50, Fy=50).
const IAB_SECTIONS = {
  HP10X57: { label: "HP10\u00d757", d: 9.99, bf: 10.2, tf: 0.565, tw: 0.565, Ag: 16.8, Ix: 294, Sx: 58.8, Zx: 66.5, rx: 4.18, Iy: 101, Sy: 19.7, Zy: 30.3, ry: 2.45, Fy: 50 },
  HP12X84: { label: "HP12\u00d784", d: 12.28, bf: 12.29, tf: 0.685, tw: 0.685, Ag: 24.6, Ix: 650, Sx: 106, Zx: 120, rx: 5.14, Iy: 213, Sy: 34.6, Zy: 53.2, ry: 2.94, Fy: 50 }
};
/* PDA-D2 (2026-10-20): integral-abutment pile column with an unbraced (scour / peat) length, MassDOT BM Part I
   3.10.11.3 and 3.2.10.5 (P_r "per AASHTO LRFD" with the unbraced length). AASHTO LRFD 10th Ed.: L = L_u + L_f
   (10.7.3.13.4), L_f by Davisson with the weak-axis I_w (Eqs. C10.7.3.13.4-1 / -2; sand n_h = the MassDOT soil k,
   pci -> kip/ft^3 x 1.728; clay E_s = 0.465 S_u ksi, S_u = c), weak axis r_y, K (Table C4.6.2.5-1; 1.2 = head
   rotation fixed in the cap, translation free), P_n by Eqs. 6.9.4.1.1-1 / -2 with P_e by Eq. 6.9.4.1.2-1 and
   P_o = F_y A_g (the two MassDOT sections are nonslender, Table 6.9.4.2.1-1). */
function iabColumn(sect, soil, Lu_ft, K) {
  const E = 29000, EIw_ft = E * sect.Iy / 144;           // kip-ft^2
  const sand = !(soil.c > 0);
  const nh = sand ? soil.k * 1.728 : null;                // kip/ft^3 (pci x 1728 / 1000)
  const Es = sand ? null : 0.465 * (soil.c / 1000) * 144; // ksf (0.465 S_u ksi, S_u ksf)
  const T = sand ? Math.pow(EIw_ft / nh, 1 / 5) : null, Rc = sand ? null : Math.pow(EIw_ft / Es, 1 / 4);
  const Lf = sand ? 1.8 * T : 1.4 * Rc;                   // ft
  const L = Math.max(Lu_ft, 0) + Lf, KL = K * L, KLr = KL * 12 / sect.ry;
  const Po = sect.Fy * sect.Ag, Pe = Math.PI * Math.PI * E * sect.Ag / (KLr * KLr), ratio = Po / Pe;
  const Pn = ratio <= 2.25 ? Math.pow(0.658, ratio) * Po : 0.877 * Pe;
  return { sand, nh, Es, T, R: Rc, Lf, Lu: Math.max(Lu_ft, 0), L, K, KL, KLr, KLr_ok: KLr <= 120, Po, Pe, ratio, Pn, inelastic: ratio <= 2.25, EIw_ft };
}
// Skew interpolation of a 4-value [0,10,20,30] array. Clamps at 0 and 30 (Simplified caps at 30).
function iabSkewInterp(arr4, skew) {
  const sk = Math.max(0, Math.min(30, skew || 0));
  const lo = Math.floor(sk / 10), hi = Math.min(lo + 1, 3);
  const t = (sk - lo * 10) / 10;
  return arr4[lo] + (arr4[hi] - arr4[lo]) * t;
}
// Tier-2: displacement-controlled fixed-head p-y solve on a linear (constant-modulus) subgrade,
// reproducing MassDOT's L-Pile-based derivation for site-specific δT. Solves EI·y'''' + kline·y = 0
// with y(0)=δ (imposed thermal head displacement), y'(0)=0 (fixed head), and an unrestrained toe: M(L)=V(L)=0, i.e. no applied tip shear or
// tip moment restraint. (The toe is NOT unsupported -- it remains bedded on soil springs;
// 'unrestrained' refers only to the absence of an end-restraint boundary term.)
// Optional scourDepth removes soil bracing (kline=0) over the top exposed length.
// Returns moments in kip·ft. Units internal: in, lb.
function iabDispSolve({ EI_kipin2, kline_lbin2, L_ft, delta_in, scourDepth_ft, nNodes }) {
  const EI = EI_kipin2 * 1000;             // lb-in^2
  const kline = kline_lbin2;               // lb/in^2 (subgrade coeff × pile width)
  const L_in = Math.max(L_ft, 5) * 12;
  const scour_in = Math.max(scourDepth_ft || 0, 0) * 12;
  const n = nNodes || 400, h = L_in / n, N = n + 5;
  const IX = i => i + 2;
  const dense = (A0, b0) => {
    const m = b0.length, M = A0.map((r, i) => [...r, b0[i]]);
    for (let c = 0; c < m; c++) {
      let piv = c; for (let r = c + 1; r < m; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
      const tmp = M[c]; M[c] = M[piv]; M[piv] = tmp;
      const d = M[c][c] || 1e-30;
      for (let k = c; k <= m; k++) M[c][k] /= d;
      let e = m - 1; while (e > c && M[c][e] === 0) e--;   // PDBS: banded, same results
      for (let r = 0; r < m; r++) { if (r === c) continue; const f = M[r][c]; if (f === 0) continue; for (let k = c; k <= e; k++) M[r][k] -= f * M[c][k]; M[r][m] -= f * M[c][m]; }
    }
    return M.map(r => r[m]);
  };
  const A = Array.from({ length: N }, () => new Array(N).fill(0));
  const b = new Array(N).fill(0);
  let row = 0;
  for (let i = 0; i <= n; i++) {
    const zi = i * h;
    const ks = zi < scour_in ? 0 : kline;   // no soil resistance over scour depth
    A[row][IX(i - 2)] += EI; A[row][IX(i - 1)] += -4 * EI;
    A[row][IX(i)] += 6 * EI + ks * Math.pow(h, 4);
    A[row][IX(i + 1)] += -4 * EI; A[row][IX(i + 2)] += EI; row++;
  }
  A[row][IX(0)] = 1; b[row] = delta_in; row++;                       // y(0)=δ
  A[row][IX(1)] = 1; A[row][IX(-1)] = -1; b[row] = 0; row++;         // y'(0)=0 (fixed head)
  A[row][IX(n - 1)] = 1; A[row][IX(n)] = -2; A[row][IX(n + 1)] = 1; b[row] = 0; row++;                        // M(L)=0
  A[row][IX(n + 2)] = 1; A[row][IX(n + 1)] = -2; A[row][IX(n - 1)] = 2; A[row][IX(n - 2)] = -1; b[row] = 0; row++; // V(L)=0
  const y = dense(A, b);
  let Mmax = 0, Mhead = 0;
  for (let i = 0; i <= n; i++) {
    const M = EI * (y[IX(i + 1)] - 2 * y[IX(i)] + y[IX(i - 1)]) / (h * h);
    if (i === 0) Mhead = M;
    if (Math.abs(M) > Math.abs(Mmax)) Mmax = M;
  }
  return { Mhead_kipft: Mhead / 12 / 1000, Mmax_kipft: Mmax / 12 / 1000, yHead_in: y[IX(0)] };
}
// Map a MassDOT soil (Table 3.10.11-1 row) to a p-y model + prm builder for the full
// nonlinear engine (solvePyPile). Sands → Reese (1974); clays → Matlock/Welch. Weak-axis
// bearing on the flange width D. scour_in removes soil (model "none") over the exposed depth.
function iabNonlinearSoil(soil, D_in, scour_in) {
  const gamma_lbin3 = soil.gamma / 1728;          // pcf → lb/in³
  const isClay = soil.c != null;
  return function soilAt(z) {
    if (z < scour_in) return { model: "none", prm: null };
    if (isClay) {
      const su_psi = soil.c / 144;                 // psf → psi
      const model = (soil.name.indexOf("Stiff") >= 0) ? "stiffclay" : "clay";
      return { model, prm: { su: su_psi, gamma: gamma_lbin3, eps50: soil.e50 || 0.02, D: D_in, krm: 0.0005, zTop: 0, cyclic: false } };
    }
    return { model: "sand", prm: { phi: soil.phi, gamma: gamma_lbin3, k: soil.k, D: D_in, zTop: 0, cyclic: false } };
  };
}
// Build a layered soilAt from the project soil workspace (I.soilLayers), mirroring Module 02's
// buildPySetup mapping (sand / clay / stiffclay / weak rock, cyclic flag). IAB piles have no
// stickup (head at grade), so the solver datum equals the depth datum: zTop = layer top depth.
// scour_in removes soil bracing (model "none") over the exposed length. Returns {soilAt, layers}
// where layers is the resolved band list for display.
function iabLayeredSoilAt(I, D_in, scour_in) {
  const rows = (Array.isArray(I.soilLayers) && I.soilLayers.length ? [...I.soilLayers]
    : [{ topDepth: 0, type: "sand", gamma: 120, phi: 32, k: 90, su: 1000, eps50: 0.02 }])
    .sort((a, b) => a.topDepth - b.topDepth);
  const cyclic = !!I.pyCyclic;
  const recs = [];
  for (let i = 0; i < rows.length; i++) {
    const ly = rows[i];
    const z0 = Math.max(ly.topDepth, 0) * 12;
    const z1 = (i + 1 < rows.length ? Math.max(rows[i + 1].topDepth, 0) * 12 : 1e7);
    if (z1 <= z0) continue;
    let model, prm;
    if (ly.type === "weakrock") {
      model = "weakrock";
      const rqd = ly.rqd == null ? 50 : ly.rqd;
      const alpha = ly.alpha != null ? ly.alpha : Math.max(1.0 - (2 / 3) * (rqd / 100), 0.33);
      prm = { qu: (ly.qu == null ? 1.0 : ly.qu), Em: (ly.Em == null ? 300 : ly.Em), rqd, krm: (ly.krm == null ? 0.0005 : ly.krm), alpha, D: D_in, zTop: z0 };
    } else if (ly.type === "clay" || ly.type === "stiffclay") {
      model = ly.type;
      prm = { su: (ly.su || 1000) / 144, gamma: (ly.gamma || 110) / 1728, eps50: (ly.eps50 || 0.02), D: D_in, zTop: z0, cyclic };
    } else {
      model = "sand";
      prm = { phi: (ly.phi || 32), gamma: (ly.gamma || 120) / 1728, k: (ly.k || 90), D: D_in, zTop: z0, cyclic };
    }
    recs.push({ z0, z1, model, prm, thick: z1 - z0, type: ly.type || "sand", topDepth: Math.max(ly.topDepth, 0) });
  }
  // PDIG (2026-12-24): Georgiadis (1983) equivalent depths, as Module 02 (buildPySetup). Before: every layer started again at depth 0
  // (zeOff missing), so a layer below the first had the resistance of a layer at the ground surface.
  if (recs.length > 1) pyGeorgiadis(recs);
  const soilAt = z => {
    if (z < scour_in) return { model: "none", prm: null };
    let rec = recs[recs.length - 1];
    for (const t of recs) { if (z >= t.z0 && z < t.z1) { rec = t; break; } }
    return { model: rec.model, prm: rec.prm };
  };
  return { soilAt, layers: recs.map(r => ({ type: r.type, topDepth: r.topDepth })) };
}
// Displacement-controlled nonlinear solve: iterate the head shear until the fixed-head
// displacement equals δT, then read the full deflection/moment/shear/soil-reaction profiles
// off the converged nonlinear p-y run. When soilAtOverride is supplied (project layered
// profile), it drives the solve; otherwise the MassDOT idealized single soil is used.
/* PDSP (2026-12-31): the last solves are kept: an input that does not enter the solve (a name, a load factor of another check, the hand-off)
   gives the same result without solving again. The key is all that the solve reads: the numbers it is given and the soil at every node and
   at the depths of the p-y curves. The kept result is only read by the app. */
const IAB_NL_KEPT = new Map();
function iabNonlinearSolve(q) {
  let key = null;
  try {
    const D = q.Dpy != null ? q.Dpy : q.sect.d, L = Math.max(q.pileLen_ft, 10) * 12, sc = Math.max(q.scour_ft || 0, 0) * 12, at = q.soilAtOverride || iabNonlinearSoil(q.soil, D, sc), Z = [];
    for (let i = 0; i <= 150; i++) Z.push(at(i * (L / 150))); [1, 2.5, 5, 10, 20].forEach(m => Z.push(at(m * (D / 12) * 12)));
    key = JSON.stringify([q.Ipile != null ? q.Ipile : q.sect.Iy, D, q.deltaT_in, q.pileLen_ft, q.scour_ft, q.axial_kip, Z], (k, v) => typeof v === "number" && !isFinite(v) ? String(v) : v);
  } catch (e) { key = null; }
  if (key != null && IAB_NL_KEPT.has(key)) return IAB_NL_KEPT.get(key);
  const res = iabNonlinearSolveRun(q);
  if (key != null) { IAB_NL_KEPT.set(key, res); if (IAB_NL_KEPT.size > 6) IAB_NL_KEPT.delete(IAB_NL_KEPT.keys().next().value); }
  return res;
}
function iabNonlinearSolveRun({ sect, soil, deltaT_in, pileLen_ft, scour_ft, axial_kip, soilAtOverride, Ipile, Dpy }) {
  if (!(deltaT_in > 0) || typeof solvePyPile !== "function") return { ok: false };
  // Axis-agnostic: caller passes Ipile (moment of inertia about the bending axis) and
  // Dpy (p-y bearing width = projected pile width normal to the direction of movement).
  // Defaults reproduce the weak-axis solve: Iy, width = section depth d.
  const Ieff = (Ipile != null) ? Ipile : sect.Iy;
  const D = (Dpy != null) ? Dpy : sect.d;
  const EI = 29000 * Ieff * 1000;                 // lb-in²
  const L_in = Math.max(pileLen_ft, 10) * 12;
  const scour_in = Math.max(scour_ft || 0, 0) * 12;
  const soilAt = soilAtOverride || iabNonlinearSoil(soil, D, scour_in);
  const EIfn = () => EI;
  const Pax = (axial_kip || 0) * 1000;            // axial thrust (P-delta) in lb → Qt
  const run = Q => solvePyPile({ L: L_in, nNodes: 150, D, EIfn, soilAt, Pt: Q, Mt: 0, Qt: Pax, headFixed: true, nSteps: 8, tol: 1e-6, maxIter: 250, EIsecFn: null });
  let qLo = 0, qHi = 1e5, guard = 0, rHi = run(qHi);
  while (rHi.ok && Math.abs(rHi.y[0]) < deltaT_in && guard < 40) { qHi *= 1.6; rHi = run(qHi); guard++; }
  let best = null, bestErr = Infinity;
  for (let it = 0; it < 40; it++) {
    const qMid = (qLo + qHi) / 2;
    const rm = run(qMid);
    if (!rm.ok) { qHi = qMid; continue; }
    const yh = Math.abs(rm.y[0]), err = Math.abs(yh - deltaT_in);
    if (err <= bestErr) { best = rm; bestErr = err; }
    if (err < 1e-4) break;
    if (yh < deltaT_in) qLo = qMid; else qHi = qMid;
  }
  // PDIT (2026-12-24): the solve is used only when its head deflection is the imposed displacement (within 1 % or 0.005 in). Before, the last
  // converged trial was used whatever its deflection.
  if (!best || !best.ok || bestErr > Math.max(0.005, 0.01 * deltaT_in)) return { ok: false, noConv: true, yHead_in: best ? best.y[0] : null };
  const z = best.z.map(v => v / 12);              // ft
  const yv = best.y.slice();                       // in
  const M = best.M.map(m => m / 12 / 1000);        // kip·ft
  const V = best.V.map(v => v / 1000);             // kip
  const p = (best.p ? best.p.map(pp => pp * 12 / 1000) : z.map(() => 0));  // lb/in → kip/ft
  // F41 (O40, 2026-10-11): the reaction the solver APPLIED at each node (E_s*y, best.pEq, as F28
  // for the Lateral graphs), kip/ft. Display only: the Tier-2 graphs, table and mobilisation
  // use it; p (the p-y curve value, which overstates the reaction where the clay secant floor
  // linearises the curve at tiny |y|) is kept unchanged for any other reader.
  const pEq = (best.pEq ? best.pEq.map(pp => pp * 12 / 1000) : p);
  let Mmax = 0, Vmax = 0, pmax = 0, zMmax = 0, zVmax = 0;
  M.forEach((m, i) => { if (Math.abs(m) > Math.abs(Mmax)) { Mmax = m; zMmax = z[i]; } });
  V.forEach((v, i) => { if (Math.abs(v) > Math.abs(Vmax)) { Vmax = v; zVmax = z[i]; } });
  p.forEach(pp => { if (Math.abs(pp) > Math.abs(pmax)) pmax = pp; });
  const Qfinal = (qLo + qHi) / 2;                   // lb
  // Head displacement decay depth: first depth where |M| drops below 5% of |Mmax|
  let zDecay = z[z.length - 1];
  for (let i = 0; i < M.length; i++) { if (z[i] > zMmax && Math.abs(M[i]) < 0.05 * Math.abs(Mmax)) { zDecay = z[i]; break; } }
  // Pushover: ramp head shear 0→Qfinal, recording (head deflection, Mmax) at each step —
  // the displacement-controlled analog of Module 02's load–deflection curve.
  let swp = null; const sweepRun = () => {   // PDSP: 12 more solves, run when the curve is first read (its figure, the print report)
    const out = [], NS = 12;
    for (let s = 1; s <= NS; s++) {
      const Q = Qfinal * s / NS;
      const rs = run(Q);
      if (!rs || !rs.ok) break;
      let mm = 0; for (let i = 0; i < rs.M.length; i++) if (Math.abs(rs.M[i]) > Math.abs(mm)) mm = rs.M[i];
      out.push({ Q: Q / 1000, y0: Math.abs(rs.y[0]), M: Math.abs(mm) / 12 / 1000 });
    }
    return out;
  };
  // p-y curves at representative depths (below any scour), with operating point from the solve.
  const curves = (() => {
    const Dft = D / 12;
    const dep = [1, 2.5, 5, 10, 20].map(m => m * Dft).filter(d => d * 12 >= scour_in && d < L_in / 12 - 1);
    const ymax = Math.max(0.75, Math.abs(yv[0]) * 1.5);
    const hN = L_in / (best.z.length - 1);
    return dep.map(d => {
      const z_in = d * 12;
      const sAt = soilAt(z_in);
      if (!sAt || sAt.model === "none") return null;
      const pts = [];
      for (let i = 0; i <= 40; i++) { const yy = ymax * i / 40; pts.push({ y: yy, p: pyPofY(sAt.model, yy, z_in, sAt.prm, 1, 1) }); }
      const iN = Math.min(Math.round(z_in / hN), yv.length - 1);
      const yop = Math.abs(yv[iN]);
      return { d_ft: d, model: sAt.model, pts, op: { y: yop, p: pyPofY(sAt.model, yop, z_in, sAt.prm, 1, 1) } };
    }).filter(Boolean);
  })();
  // Mobilization ratio p/pu along the pile (how close each spring is to ultimate).
  const mobil = best.z.map((zi, i) => {
    const sAt = soilAt(zi);
    if (!sAt || sAt.model === "none") return null;
    const pu = PY[sAt.model].pu(pyEffDepth(zi, sAt.prm), sAt.prm);
    return pu > 1e-9 ? { d: zi / 12, r: Math.min(Math.abs((best.pEq || best.p)[i]) / pu, 1) } : null;   // F41 (O40): solver-applied reaction
  }).filter(Boolean);
  return { ok: true, z, y: yv, M, V, p, pEq, Mmax_kipft: Mmax, Vmax_kip: Vmax, pmax_kipft: pmax, zMmax, zVmax, zDecay, yHead_in: best.y[0], Qhead_kip: Qfinal / 1000, D, get sweep() { return swp || (swp = sweepRun()); }, curves, mobil };
}
