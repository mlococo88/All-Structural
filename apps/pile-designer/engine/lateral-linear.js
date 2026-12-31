/* apps/pile-designer/engine/lateral-linear.js — worked M_n and scour column lines; the linear (constant modulus) lateral solver. */
/* PDA-D6 (2026-10-20): one-line M_n summary (report) and the worked M_n (modules), from hpMnAASHTO. */
function hpMnTxt(m) {
  if (!m) return "";
  if (m.axis === "weak") return "M_p = min(F_y·Z_y, 1.6·F_y·S_y) = min(" + fmt(m.Mp_raw, 0) + ", " + fmt(m.Mp_cap, 0) + ") = " + fmt(m.Mp, 0) + " kip·in; λ_f = " + fmt(m.lf, 2) + (m.flb === "compact" ? " ≤ λ_pf = " + fmt(m.lpf, 2) + " (no FLB)" : " > λ_pf = " + fmt(m.lpf, 2) + ", λ_rf = " + fmt(m.lrf, 2) + ": FLB M_n = " + fmt(m.Mflb, 0) + " kip·in (Eq. 6.12.2.2.1c-" + (m.flb === "noncompact" ? "1" : "2") + ")");
  return "R_pc = M_p/M_y = " + fmt(m.Mp, 0) + "/" + fmt(m.My, 0) + " = " + fmt(m.Rpc, 4) + (m.webCompact ? " (compact web, A6.2.1)" : " (noncompact web: 1.0)") + "; FLB: λ_f = " + fmt(m.lf, 2) + (m.lf <= m.lpf ? " ≤ λ_pf → M_nc = R_pc·M_y = " : " > λ_pf = " + fmt(m.lpf, 2) + ", λ_rf = " + fmt(m.lrf, 2) + " → M_nc = ") + fmt(m.Mflb, 0) + " kip·in (A6.3.2)" + (m.ltb ? "; LTB: L_b = " + fmt(m.ltb.Lb, 1) + " in, L_p = " + fmt(m.ltb.Lp, 1) + ", L_r = " + fmt(m.ltb.Lr, 1) + " in, C_b = " + fmt(m.ltb.Cb, 2) + " → M_nc = " + fmt(m.Mltb, 0) + " kip·in (A6.3.3)" : "; LTB: L_b = 0 (soil-braced)");
}
function HpMnCalcs({ m }) {
  if (!m) return null;
  const e = React.createElement;
  if (m.axis === "weak") return e("div", null,
    e(Calc, { label: "Yielding", eq: `M_p=\\min(F_yZ_y,\\,1.6F_yS_y)=\\min(${fmt(m.Fy, 0)}\\times${fmt(m.Zy, 2)},\\,1.6\\times${fmt(m.Fy, 0)}\\times${fmt(m.Sy, 2)})=${fmt(m.Mp, 0)}\\ \\text{kip}\\cdot\\text{in}`, cite: "Eq. 6.12.2.2.1b-1" }),
    e(Calc, { label: "Flange local buckling", eq: m.flb === "compact"
        ? `\\lambda_f=\\dfrac{b_f}{2t_f}=${fmt(m.lf, 2)}\\le\\lambda_{pf}=0.38\\sqrt{E/F_y}=${fmt(m.lpf, 2)}\\Rightarrow \\text{FLB does not apply}`
        : m.flb === "noncompact"
          ? `\\lambda_f=${fmt(m.lf, 2)},\\ \\lambda_{pf}=${fmt(m.lpf, 2)},\\ \\lambda_{rf}=1.0\\sqrt{E/F_y}=${fmt(m.lrf, 2)};\\ M_n=M_p-(M_p-0.7F_yS_y)\\dfrac{\\lambda_f-\\lambda_{pf}}{\\lambda_{rf}-\\lambda_{pf}}=${fmt(m.Mp, 0)}-(${fmt(m.Mp, 0)}-${fmt(0.7 * m.Fy * m.Sy, 0)})\\dfrac{${fmt(m.lf - m.lpf, 3)}}{${fmt(m.lrf - m.lpf, 3)}}=${fmt(m.Mflb, 0)}`
          : `\\lambda_f=${fmt(m.lf, 2)}>\\lambda_{rf}=${fmt(m.lrf, 2)};\\ M_n=\\dfrac{0.69ES_y}{\\lambda_f^2}=${fmt(m.Mflb, 0)}`,
      cite: "Eqs. 6.12.2.2.1c-1 to -5" }),
    e(Calc, { label: "Nominal flexural resistance", eq: `M_n=\\min(${fmt(m.Mp, 0)},\\,${fmt(m.Mflb, 0)})=${fmt(m.Mn, 0)}\\ \\text{kip}\\cdot\\text{in}=${fmt(m.Mn / 12, 1)}\\ \\text{kip}\\cdot\\text{ft}` }));
  const L = m.ltb;
  return e("div", null,
    e(Calc, { label: "Web compactness", eq: `\\dfrac{2D_{cp}}{t_w}=\\dfrac{D}{t_w}=${fmt(m.Dtw, 2)}\\ ${m.webCompact ? "\\le" : ">"}\\ \\lambda_{pw}=\\dfrac{\\sqrt{E/F_y}}{(0.54M_p/M_y-0.09)^2}=${fmt(m.lpw, 1)}`, cite: "Eqs. A6.2.1-1, -2 (D_cp = D_c = D/2)" }),
    e(Calc, { label: "Web plastification factor", eq: `R_{pc}=\\dfrac{M_p}{M_{yc}}=\\dfrac{F_yZ_x}{F_yS_x}=\\dfrac{${fmt(m.Mp, 0)}}{${fmt(m.My, 0)}}=${fmt(m.Rpc, 4)}`, cite: m.webCompact ? "Eq. A6.2.1-6" : "noncompact web: taken as 1.0" }),
    e(Calc, { label: "Flange local buckling", eq: m.lf <= m.lpf
        ? `\\lambda_f=${fmt(m.lf, 2)}\\le\\lambda_{pf}=${fmt(m.lpf, 2)}\\Rightarrow M_{nc}=R_{pc}M_{yc}=${fmt(m.Mflb, 0)}`
        : `\\lambda_f=${fmt(m.lf, 2)},\\ \\lambda_{pf}=0.38\\sqrt{E/F_y}=${fmt(m.lpf, 2)},\\ \\lambda_{rf}=0.95\\sqrt{Ek_c/F_{yr}}=${fmt(m.lrf, 2)}\\ (k_c=0.76,\\ F_{yr}=0.7F_y);\\ M_{nc}=\\left[1-\\left(1-\\dfrac{F_{yr}S_x}{R_{pc}M_{yc}}\\right)\\dfrac{\\lambda_f-\\lambda_{pf}}{\\lambda_{rf}-\\lambda_{pf}}\\right]R_{pc}M_{yc}=\\left[1-\\left(1-\\dfrac{${fmt(m.Fyr * m.Sx, 0)}}{${fmt(m.RM, 0)}}\\right)\\dfrac{${fmt(m.lf - m.lpf, 3)}}{${fmt(m.lrf - m.lpf, 3)}}\\right]${fmt(m.RM, 0)}=${fmt(m.Mflb, 0)}`,
      cite: "Eqs. A6.3.2-1 to -5" }),
    L ? e(Calc, { label: "Lateral\u2013torsional buckling", eq: `r_t=${fmt(L.rt, 3)},\\ J=${fmt(L.J, 3)},\\ L_p=1.1r_t\\sqrt{E/F_y}=${fmt(L.Lp, 1)},\\ L_r=${fmt(L.Lr, 1)}\\ \\text{in};\\ L_b=${fmt(L.Lb, 1)}\\ \\text{in}\\Rightarrow M_{nc}=${fmt(L.Mltb, 0)}\\ \\text{kip}\\cdot\\text{in}` + (L.Fe != null ? `\\ (F_e=${fmt(L.Fe, 2)}\\ \\text{ksi})` : ""), note: "L_b = the unsupported length of Module 10 (stickup + scour + added); C_b = " + fmt(L.Cb, 3) + (L.Cb === 1 ? " (conservative, 6.10.8.2.3b)" : " (input; Eq. 6.10.8.2.3b-1 helper in the H-pile panel)") + ". Below the ground the soil braces the pile.", cite: "Eqs. A6.3.3.1-1 to -6, A6.3.3.2-1; r_t Eq. 6.10.8.2.3b-3" })
      : e(Calc, { label: "Lateral\u2013torsional buckling", eq: `L_b=0\\ \\text{(soil-braced, no unsupported length)}\\Rightarrow \\text{LTB does not apply}`, cite: "A6.3.3.1" }),
    e(Calc, { label: "Nominal flexural resistance", eq: `M_n=${L ? `\\min(${fmt(m.Mflb, 0)},\\,${fmt(m.Mltb, 0)})` : fmt(m.Mflb, 0)}=${fmt(m.Mn, 0)}\\ \\text{kip}\\cdot\\text{in}=${fmt(m.Mn / 12, 1)}\\ \\text{kip}\\cdot\\text{ft}`, note: "Tension-flange yielding (A6.4) does not govern a doubly symmetric section." }));
}
/* PDA-D2 (2026-10-20): the IAB scour column worked out (iabColumn), symbolic -> substituted -> result. */
function IabColumnCalcs({ c, s, label, phi, Pr }) {
  return /*#__PURE__*/React.createElement("div", null,
    /*#__PURE__*/React.createElement(Calc, { label: label + " \u00b7 depth to fixity (weak axis)", eq: c.sand
      ? `L_f=1.8\\left(\\dfrac{EI_w}{n_h}\\right)^{1/5}=1.8\\left(\\dfrac{${fmt(c.EIw_ft, 0)}}{${fmt(c.nh, 1)}}\\right)^{1/5}=1.8(${fmt(c.T, 3)})=${fmt(c.Lf, 2)}\\ \\text{ft}`
      : `L_f=1.4\\left(\\dfrac{EI_w}{E_s}\\right)^{1/4}=1.4\\left(\\dfrac{${fmt(c.EIw_ft, 0)}}{${fmt(c.Es, 1)}}\\right)^{1/4}=1.4(${fmt(c.R, 3)})=${fmt(c.Lf, 2)}\\ \\text{ft}`,
      note: c.sand ? "EI_w = 29000 \u00d7 I_y / 144 (kip\u00b7ft\u00b2); n_h = MassDOT soil k (pci) \u00d7 1.728 (kip/ft\u00b3)" : "EI_w = 29000 \u00d7 I_y / 144 (kip\u00b7ft\u00b2); E_s = 0.465 S_u (ksi) \u00d7 144, S_u = MassDOT c", cite: "Eqs. C10.7.3.13.4-1 / -2" }),
    /*#__PURE__*/React.createElement(Calc, { label: label + " \u00b7 slenderness", eq: `KL/r_y=\\dfrac{${fmt(c.K, 2)}(${fmt(c.Lu, 1)}+${fmt(c.Lf, 2)})(12)}{${fmt(s.ry, 2)}}=${fmt(c.KLr, 1)}`, result: c.KLr_ok ? `\\le 120` : `>120\\ \\text{NG}`, note: "L_u = scour depth below the bottom of the cap (MassDOT 3.2.10.5); K from Table C4.6.2.5-1", cite: "10.7.3.13.4; 6.9.3" }),
    /*#__PURE__*/React.createElement(Calc, { label: label + " \u00b7 nominal resistance", eq: `P_e=\\dfrac{\\pi^2(29000)(${fmt(s.Ag, 1)})}{(${fmt(c.KLr, 1)})^2}=${fmt(c.Pe, 1)};\\ \\dfrac{P_o}{P_e}=\\dfrac{${fmt(c.Po, 0)}}{${fmt(c.Pe, 1)}}=${fmt(c.ratio, 3)}\\Rightarrow P_n=${c.inelastic ? `0.658^{${fmt(c.ratio, 3)}}(${fmt(c.Po, 0)})` : `0.877(${fmt(c.Pe, 1)})`}=${fmt(c.Pn, 1)}\\ \\text{kip}`, cite: "Eqs. 6.9.4.1.2-1, 6.9.4.1.1-" + (c.inelastic ? "1" : "2") }),
    /*#__PURE__*/React.createElement(Calc, { label: label + " \u00b7 factored", eq: `P_r=\\phi_cP_n=${fmt(phi, 2)}(${fmt(c.Pn, 1)})=${fmt(Pr, 1)}\\ \\text{kip}`, note: "MassDOT 3.10.11.3: P_r per AASHTO with the unbraced length (before this change: \u03c6c F_y A_g also with scour)" }));
}
/* ============================================================
   Lateral solver — finite-difference beam on elastic foundation.
   Linear subgrade modulus: Es = nh*z (sand) or Es = kh (clay).
   Returns full deflection y(z) and moment M(z), true Mmax, and the
   depth to fixity defined as the SECOND zero-crossing of the moment.
============================================================ */
function gaussSolve(A, b, N) {
  const M = A.map(r => Float64Array.from(r));
  const x = Float64Array.from(b);
  const end = pyRowEnds(M);   // PDBS: banded, same results
  for (let col = 0; col < N; col++) {
    let piv = col,
      mx = Math.abs(M[col][col]);
    for (let r = col + 1; r < N; r++) {
      let v = M[r][col];
      if (v === 0) continue;
      if (v < 0) v = -v;
      if (v > mx) { mx = v; piv = r; }
    }
    if (piv !== col) {
      const t = M[piv];
      M[piv] = M[col];
      M[col] = t;
      const tb = x[piv];
      x[piv] = x[col];
      x[col] = tb;
      const te = end[piv];
      end[piv] = end[col];
      end[col] = te;
    }
    const d = M[col][col] || 1e-12;
    for (let r = col + 1; r < N; r++) {
      const f = M[r][col] / d;
      if (!f) continue;
      for (let k = col, e = end[col]; k <= e; k++) M[r][k] -= f * M[col][k];
      if (end[col] > end[r]) end[r] = end[col];
      x[r] -= f * x[col];
    }
  }
  const y = new Float64Array(N);
  for (let r = N - 1; r >= 0; r--) {
    let s = x[r];
    for (let k = r + 1, e = end[r]; k <= e; k++) s -= M[r][k] * y[k];
    y[r] = s / (M[r][r] || 1e-12);
  }
  return y;
}

// Build the per-node subgrade stiffness k(z) for a layered profile.
// layers: [{ topDepth, type:"sand"|"clay", nh, kh }], sorted by topDepth ascending.
// Sand uses Es = nh*z with z measured from the GROUND SURFACE (standard Reese),
// regardless of where the layer starts. Clay uses constant kh within the layer.
// Falls back to a single layer if `layers` is not provided.
function subgradeAt(d, layers, fallback, datum = 0) {   // PDSL: datum = the depth n_h z starts from
  if (!layers || !layers.length) {
    return fallback.soilType === "cohesionless" ? fallback.nh * Math.max(d - datum, 0) : fallback.kh;
  }
  // find the layer containing depth d (last layer whose topDepth <= d)
  let L = layers[0];
  for (let j = 0; j < layers.length; j++) {
    if (d >= layers[j].topDepth) L = layers[j];else break;
  }
  return L.type === "sand" ? (L.nh || 0) * Math.max(d - datum, 0) : L.kh || 0;
}
// PDSL (2026-12-31): the soil layer at depth d below the original grade (the top layer above every layer top)
function soilLayerAt(layers, d) {
  const s = [...layers].sort((a, b) => (a.topDepth || 0) - (b.topDepth || 0));
  let L = s[0];
  for (const t of s) { if ((t.topDepth || 0) <= d + 1e-9) L = t; else break; }
  return L;
}
// PDSL: the toe below grade (ft), as the p-y model has it: H-pile = the embedded length; micropile = casing + bond below the head, less the stickup
function pileToeFt(I) {
  const e = I.solverFree || 0;
  return (I.pileType === "hpile" ? Math.max(Math.max(I.solverLembed || 30, 5) + e, 5) : Math.max((I.Lcased - I.Lplunge) + I.LbProvided, I.Lcased + 1)) - e;
}
// PDSL: with a design scour the ground line is lowered to the scour depth (soil depths and overburden start there), unless the saved box keeps the
// overburden (narrow local scour). Returns the depth of the ground line below the original grade (ft).
function scourDatumFt(I) { return I.scourKeepOB ? 0 : Math.max(I.scourDepth || 0, 0); }
function scourNote(I) {
  const s = Math.max(I.scourDepth || 0, 0);
  if (!(s > 0) || I.pileType === "iab") return "";
  if (I.lateralSource === "input") return "Design scour " + fmt(s, 1) + " ft: the typed M_max has to come from an LPILE model with the ground line at the scour depth.";
  return "Design scour " + fmt(s, 1) + " ft: " + (I.scourKeepOB
    ? "the soil above the scour line gives no resistance, but the soil depths and overburden below it are still measured from the original grade (box ticked: narrow local scour hole)."
    : "the ground line of the lateral analysis is lowered to the scour depth. The soil above it is taken as removed: it gives no resistance, and the soil depths and overburden below are measured from the scour line (AASHTO LRFD 10th Ed. 2.6.4.4.2; FHWA-HIF-18-031 Sec. 6.7.5).");
}
// PDLE: the assumptions of the linear estimate (Module 02 and the report)
function linNote(I) {
  return "Linear estimate: beam on linear springs (" + (I.solverLayered ? "n_h z or k_h of each layer" : I.solverSoil === "cohesionless" ? "n_h z" : "k_h") + "), elastic section. Its maximum moment and head deflection go into the checks. Not in it: the axial load (P-\u0394), soil yielding"
    + (I.groupEnable ? ", and the group p-multipliers (the pile is solved as a single pile)" : "") + ". It is for preliminary sizing: use the p-y analysis or LPILE for the final design.";
}
function solveLateral({
  P,
  e,
  Mh = 0,       // PDLE: applied moment at the pile head (kip-ft), same sense as P*e
  Krot = 0,     // PDLE: rotational spring at a free head (kip-ft/rad)
  EI,
  nh,
  kh,
  soilType,
  Lembed,
  n = 400,
  headFixity = "free",
  layers = null,
  EIprofile = null,
  scour = 0,   // PDA-D12: no subgrade reaction above this depth below the mudline (ft)
  datum = 0    // PDSL: depth below the original grade that n_h z is measured from (the scour line, or 0)
}) {
  // All units: kip, ft.  z = 0 at mudline, increasing downward. PDLE (2026-12-31): the model starts at the PILE HEAD (z = -e; a buried head
  // e < 0 starts below grade), so the head deflection, the case's head moment and a head fixed above grade are in the solution. Before: it started
  // at grade with M0 = P*e, so y0 was the deflection at grade and a fixed head sat at grade whatever the stickup.
  // (EI(z) y'')'' + k(z) y = 0,  k = nh*z (sand) or kh (clay), looked up per layer.
  // EI(z) may vary with depth (cased above the casing tip, grout+bar below). The
  // conservative form (EI*y'')'' is discretized with node-centered EI so the
  // stiffness discontinuity at the casing tip is handled at the correct location.
  // Two head conditions:
  //   "free"  : free-head — M = Mh + Krot*y' at the head, V = P.
  //   "fixed" : fixed/guided head — head rotation = 0 (slope 0), V = P.
  // Tip BCs: M=0, V=0.
  const zHead = -(e || 0);
  const dz = (Lembed - zHead) / n,
    N = n + 1;
  const z = Array.from({
    length: N
  }, (_, i) => zHead + i * dz);
  const fallback = {
    soilType,
    nh,
    kh
  };
  // PDA-D12, PDSL: no reaction above the ground line / scour line; the node whose length straddles that line counts for the part of it below
  const zSoil = Math.max(scour, 0);
  const kArr = z.map(d => { const w = zHead >= zSoil ? 1 : Math.min(Math.max((d + dz / 2 - zSoil) / dz, 0), 1); return w > 0 ? w * subgradeAt(Math.max(d, zSoil), layers, fallback, datum) : 0; });
  // Per-node EI: from EIprofile(depth) if provided, else uniform EI everywhere.
  const EIarr = z.map(d => EIprofile ? EIprofile(d) : EI);
  const EI0 = EIarr[0]; // head EI (for ghost-node BCs)
  const invdz4 = 1 / Math.pow(dz, 4);
  const A = Array.from({
    length: N
  }, () => new Float64Array(N));
  const b = new Float64Array(N);
  // Interior rows: conservative (EI*y'')'' stencil with node-centered EI.
  //   y[i-2]: EI[i-1]
  //   y[i-1]: -2(EI[i-1]+EI[i])
  //   y[i]  :  (EI[i-1]+4EI[i]+EI[i+1]) + k[i]*dz^4
  //   y[i+1]: -2(EI[i]+EI[i+1])
  //   y[i+2]: EI[i+1]            (all * 1/dz^4)
  for (let i = 2; i <= N - 3; i++) {
    const em = EIarr[i - 1],
      e0 = EIarr[i],
      ep = EIarr[i + 1];
    A[i][i - 2] += em * invdz4;
    A[i][i - 1] += -2 * (em + e0) * invdz4;
    A[i][i] += (em + 4 * e0 + ep) * invdz4 + kArr[i];
    A[i][i + 1] += -2 * (e0 + ep) * invdz4;
    A[i][i + 2] += ep * invdz4;
  }
  const V0 = P;
  const c = EI0 / Math.pow(dz, 4); // head-region coefficient for the BC rows
  // Head: ghost nodes y[-1], y[-2] with the head-region EI0. EI y'''(0) = P (P and Mh turn the head the same way), and
  //   free : EI y''(0) = Mh + Krot y'(0)   ->  y[-1] = (gM + 2 y0 - (1 - q) y1)/(1 + q),  gM = Mh dz^2/EI0, q = Krot dz/(2 EI0)
  //   fixed: y'(0) = 0                      ->  y[-1] = y1
  const fixedHd = headFixity === "fixed";
  const gM = fixedHd ? 0 : Mh * dz * dz / EI0, qk = Math.max(Krot || 0, 0) * dz / (2 * EI0), gV = 2 * V0 * Math.pow(dz, 3) / EI0;
  const g0 = fixedHd ? 0 : gM / (1 + qk), g1 = fixedHd ? 0 : 2 / (1 + qk), g2 = fixedHd ? 1 : -(1 - qk) / (1 + qk);   // y[-1] = g0 + g1 y0 + g2 y1
  A[0][0] = (6 - 2 * g1) * c + kArr[0];
  A[0][1] = -(6 + 2 * g2) * c;
  A[0][2] = 2 * c;
  b[0] = c * (gV + 2 * g0);
  A[1][0] = (g1 - 4) * c;
  A[1][1] = (6 + g2) * c + kArr[1];
  A[1][2] = -4 * c;
  A[1][3] = c;
  b[1] = -c * g0;
  // Tip free-end BCs:
  A[N - 1][N - 1] = 1;
  A[N - 1][N - 2] = -2;
  A[N - 1][N - 3] = 1;
  b[N - 1] = 0;
  A[N - 2][N - 1] = 1;
  A[N - 2][N - 2] = -3;
  A[N - 2][N - 3] = 3;
  A[N - 2][N - 4] = -1;
  b[N - 2] = 0;
  const y = gaussSolve(A, b, N);
  const M = new Float64Array(N);
  // Moment uses the local (node) EI: M_i = EI_i * y''_i
  for (let i = 1; i < N - 1; i++) M[i] = EIarr[i] * (y[i - 1] - 2 * y[i] + y[i + 1]) / (dz * dz);
  // moment at the pile head: applied (free, less the spring) or the reaction (fixed)
  M[0] = EI0 * (g0 + g1 * y[0] + g2 * y[1] - 2 * y[0] + y[1]) / (dz * dz);
  M[N - 1] = 0;
  // moment and deflection at grade (linear between nodes)
  const atGrade = v => { if (zHead >= 0) return v[0]; const q = -zHead / dz, i0 = Math.min(Math.floor(q), N - 2); return v[i0] + (q - i0) * (v[i0 + 1] - v[i0]); };
  // the largest shear and its depth (slope of the moment diagram)
  let Vmax = 0, zVmax = null;
  for (let i = 1; i < N; i++) { const v = Math.abs(M[i] - M[i - 1]) / dz; if (v > Vmax) { Vmax = v; zVmax = z[i] - dz / 2; } }

  // true max moment & location (signed)
  let Mmax = 0,
    zMmax = 0;
  for (let i = 0; i < N; i++) if (Math.abs(M[i]) > Math.abs(Mmax)) {
    Mmax = M[i];
    zMmax = z[i];
  }
  const Mabs = Math.abs(Mmax) || 1;
  // also report the pile-head moment explicitly
  const Mhead = M[0];
  const iG = Math.max(z.findIndex(d => d >= -1e-9), 0);   // first node at or below grade

  // moment zero-crossings (below grade) via the shared helper, so the linear
  // and nonlinear p-y paths report this quantity by the identical rule.
  const _mzc = momentZeroCrossings(z.slice(iG), Array.from(M).slice(iG));
  const crossings = _mzc.crossings;
  // depthFixity feeds Lf_cfst downstream, so it keeps a fallback chain: the
  // fixity crossing when one exists, else the first crossing, else 0.3e.
  const depthFixity_ft = _mzc.second != null ? _mzc.second
                       : (crossings.length ? crossings[0] : Math.max(e * 0.3, 3));
  // Strict reference figure: the fixity crossing, or null when the moment never
  // reverses below Mmax. No fallback — if it doesn't exist we say so.
  const zFix2_ft = _mzc.second;

  // Depth (below mudline) at which the moment has decayed to <= 5% of |Mmax|
  // and STAYS below that for the remaining shaft — i.e. the lateral demand is
  // effectively spent. Used to check the casing extends past the active zone.
  const decayFrac = 0.05;
  let zMomentDecay = z[N - 1];
  for (let i = 0; i < N; i++) {
    if (Math.abs(M[i]) <= decayFrac * Mabs) {
      // confirm it stays small below this point
      let staysSmall = true;
      for (let j = i; j < N; j++) if (Math.abs(M[j]) > decayFrac * Mabs) {
        staysSmall = false;
        break;
      }
      if (staysSmall) {
        zMomentDecay = z[i];
        break;
      }
    }
  }
  return {
    z,
    y,
    M,
    dz,
    e,
    Mmax,
    zMmax,
    crossings,
    EIft: EI,
    k: kArr,
    Mhead,
    Mgrade: atGrade(M),
    yGrade_in: atGrade(y) * 12,
    Vmax, zVmax,
    scour, datum,
    headFixity,
    depthFixity: depthFixity_ft,
    zFix2: zFix2_ft,          // 2nd moment zero-crossing, or null (reference figure)
    // ft, below grade (2nd moment zero)
    zMomentDecay,
    // ft, below grade where |M| decays to 5% of Mmax
    decayFrac,
    Mmax_kft: Math.abs(Mmax),
    Mmax_signed: Mmax,
    headDefl_in: y[0] * 12
  };
}

