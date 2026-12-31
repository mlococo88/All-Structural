/* shared/py-engine.js — nonlinear p-y analysis of a laterally loaded pile (window.SharedPy). Classic script, no page elements, runs in Node.
   Moved unchanged from "Pile Designer.html" (2026-12-31). Units: lb, in (moment-curvature: kip, in, ksi).
   Loaded by apps/pile-designer/index.html. Tests: tests/engine/pile-solver-exact.test.mjs, pile-calc-review.test.mjs.
     PY                      soil models { pu, p, yFloor }: clay (Matlock 1970), stiffclay (Welch and Reese 1972), sand (Reese, Cox and Koop 1974),
                             sandapi (API RP 2A), weakrock (Reese 1997), user (typed curve), none
     pyPofY / pySecantEs     soil reaction and secant modulus of a layer at a deflection and depth
     pyGeorgiadis            equivalent depths of a layered profile (Georgiadis 1983)
     mphiSection             moment-curvature of a round grout, casing and bar section at an axial load
     solvePyPile             one solve: { L, nNodes, EIfn(z), soilAt(z), Pt, Mt, Qt, headFixed, ... } -> { ok, z, y, M, V, p, history, ... }
     solvePyWithRetry        the solve with the retry and the stable-branch and equilibrium tests: { res, noConv, why } */
(function () {
/* the number format of the messages below (as fmt in apps/pile-designer/engine/base.js) */
const NF = {}, nf = d => NF[d] || (NF[d] = new Intl.NumberFormat(undefined, { minimumFractionDigits: d, maximumFractionDigits: d }));
const fmt = (x, d = 2) => { if (x === null || x === undefined || isNaN(x)) return "\u2014"; if (!isFinite(x)) return "\u221e"; const a = Math.abs(x);
  if (a !== 0 && (a < 1e-3 || a >= 1e10)) return x.toExponential(d); if (a >= 1e6) return Math.round(x).toLocaleString(); return nf(d).format(x); };
/* ============================================================
   NONLINEAR p-y LATERAL SOLVER CORE  (units internal: lb, in)
   Ported from LATPILE v0.5 (user-built, benchmarked vs Hetenyi
   closed form and Timoshenko buckling eigenvalues) with a true
   Reese, Cox & Koop (1974) sand model added.
   Models:
     pySoft   Matlock (1970) soft clay, static + cyclic
     pyStiff  Welch & Reese (1972) stiff clay (no free water)
     pySandAPI    API RP 2A / O'Neill & Murchison sand (tanh)
     pySandReese  Reese et al. (1974) sand (piecewise, A/B charts)
     pyUser   piecewise-linear user curve
   Layering: Georgiadis (1983) equivalent-depth correction.
   Governing eq: (EI(z) y'')'' + Q y'' + Es(y,z) y = 0  (P-delta native)
============================================================ */
function pyEffDepth(z, prm) { return Math.max((prm.zeOff || 0) + (z - (prm.zTop || 0)), 0); }

/* Reese (1974) A/B non-dimensional factors, digitized from the published
   charts (static + cyclic). Depth ratio zb = z/b, constant beyond zb=5.
   NOTE: chart digitizations, validated against an LPILE 2022 benchmark run. */
/* Static A/B digitization calibrated against LPILE 2022 node-level (y,p)
   output (Waterbury benchmark): B back-fitted at z/b = 0.75/2.2/3.7/6.0. */
/* Reese (1974) A and B coefficients vs depth ratio zb = z/b.
   CALIBRATED against LPILE 2026 (Ensoft), Example 23 rebuilt as a single uniform
   Reese-sand layer (D=24 in, phi=38, gamma'=110 pcf), p-y curves output at 24 depths
   spanning zb = 0.005 to 24.5; static and cyclic runs. Values are LPILE's printed
   "A (static)/(cyclic)" and "B (static)/(cyclic)" at each depth. Validated: app p-y
   curve reproduces LPILE tabulated (y,p) to <0.5% worst case (that worst point is at
   z=0.01 ft where p~0.3 lb/in; elsewhere ratio = 1.0000).
   Both A tables plateau at 0.88 beyond zb=5; B plateaus at 0.50 static / 0.55 cyclic.
   NOTE the cyclic A curve is NON-MONOTONIC: it rises from 0.75 at the surface to a
   peak of 1.11 near zb=1.5, then decays to the 0.88 plateau. Do not "simplify" it to a
   monotonic decay -- a prior monotonic table was low by 37.5% at depth and high by 86%
   at the surface. reeseInterp() clamps at the last point, so the plateau extends. */
const REESE_AS = [[0, 2.8265], [0.5, 2.48], [1, 2.11], [1.5, 1.76], [2, 1.48], [2.5, 1.23], [3, 1.06], [3.5, 0.98], [4, 0.9], [4.5, 0.89], [4.95, 0.881], [5, 0.88]];
const REESE_BS = [[0, 2.1369], [0.5, 1.83], [1, 1.54], [1.5, 1.27], [2, 1.05], [2.5, 0.86], [3, 0.71], [3.5, 0.62], [4, 0.53], [4.5, 0.515], [4.95, 0.5015], [5, 0.5]];
const REESE_AC = [[0, 0.7518], [0.5, 0.93], [1, 1.07], [1.5, 1.11], [2, 1.03], [2.5, 0.98], [3, 0.94], [3.5, 0.92], [4, 0.9], [4.5, 0.89], [4.95, 0.881], [5, 0.88]];
const REESE_BC = [[0, 0.5319], [0.5, 0.72], [1, 0.83], [1.5, 0.86], [2, 0.82], [2.5, 0.77], [3, 0.7], [3.5, 0.625], [4, 0.55], [4.5, 0.55], [4.95, 0.55], [5, 0.55]];
function reeseInterp(tab, zb) {
  if (zb <= tab[0][0]) return tab[0][1];
  const last = tab[tab.length - 1];
  if (zb >= last[0]) return last[1];
  for (let i = 1; i < tab.length; i++) {
    if (zb <= tab[i][0]) {
      const f = (zb - tab[i - 1][0]) / (tab[i][0] - tab[i - 1][0]);
      return tab[i - 1][1] + f * (tab[i][1] - tab[i - 1][1]);
    }
  }
  return last[1];
}
/* Reese (1974) theoretical ultimate resistance (lb/in):
   shallow wedge ps and deep flow pd; pu = min. */
const REESE_TRIG = new Map();   // PDSP (2026-12-31): the angle terms of a friction angle, worked once (same values: they were worked again at every node and iteration)
function reeseTrig(phi) {
  let t = REESE_TRIG.get(phi); if (t) return t;
  const rad = phi * Math.PI / 180, alpha = rad / 2, beta = Math.PI / 4 + rad / 2, tb = Math.tan(beta);
  t = { Ka: Math.pow(Math.tan(Math.PI / 4 - rad / 2), 2), tb, tbmf: Math.tan(beta - rad), tr: Math.tan(rad), sb: Math.sin(beta), ca: Math.cos(alpha), ta: Math.tan(alpha), tb8: Math.pow(tb, 8), tb4: Math.pow(tb, 4) };
  if (REESE_TRIG.size > 200) REESE_TRIG.clear(); REESE_TRIG.set(phi, t); return t;
}
function reesePuTheory(ze, prm) {
  const { phi, gamma, D } = prm;
  if (ze <= 0) return 0;
  const K0 = 0.4, { Ka, tb, tbmf, tr, sb, ca, ta, tb8, tb4 } = reeseTrig(phi);   // alpha = phi/2, beta = 45 deg + phi/2: tr = tan(phi), sb = sin(beta), ca = cos(alpha), ta = tan(alpha), tb = tan(beta), tbmf = tan(beta - phi)
  const ps = gamma * ze * (
    (K0 * ze * tr * sb) / (tbmf * ca) +
    (tb / tbmf) * (D + ze * tb * ta) +
    K0 * ze * tb * (tr * sb - ta)
  ) - Ka * D * gamma * ze;
  const pd = Ka * D * gamma * ze * (tb8 - 1) + K0 * D * gamma * ze * tr * tb4;
  return Math.max(Math.min(ps, pd), 0);
}
/* Reese (1974) p-y curve value at deflection y (>=0), depth ze. */
function reeseP(y, ze, prm) {
  const D = prm.D;
  const puT = reesePuTheory(ze, prm);
  if (puT <= 0 || ze <= 0) return 0;
  const zb = ze / D;
  const A = reeseInterp(prm.cyclic ? REESE_AC : REESE_AS, zb);
  const B = reeseInterp(prm.cyclic ? REESE_BC : REESE_BS, zb);
  const yu = 3 * D / 80, ym = D / 60;
  const pu = A * puT, pm = B * puT;
  const kz = prm.k * ze;                          // initial modulus (lb/in^2)
  // segment m->u slope and parabola constants
  const m = (pu - pm) / (yu - ym);
  if (y >= yu) return pu;
  // initial straight line p = kz*y, valid until it intersects the curve
  const pLine = kz * y;
  if (m <= 0) {
    // degenerate (pu<=pm): plateau at pm beyond ym
    if (y >= ym) return Math.min(pLine, pm) === pLine && pLine < pm ? pLine : pm;
  }
  // parabola between yk and ym: p = C * y^(1/n)
  const n = pm / (m > 0 ? m * ym : pm);           // if m<=0, n->1 (falls back)
  const C = pm / Math.pow(ym, 1 / n);
  let yk = kz > 0 ? Math.pow(C / kz, n / (n - 1)) : 0;
  if (!isFinite(yk) || yk < 0) yk = 0;
  if (kz > 0 && y <= yk) return pLine;
  if (kz > 0 && yk >= ym) {
    // initial line lies below the parabola through ym: line governs until it
    // meets the m->u segment (or the pu plateau)
    if (m > 0) {
      const yInt = (pm - m * ym) / (kz - m);      // kz*y = pm + m(y-ym)
      if (yInt > 0 && y <= Math.min(yInt, yu) && kz * y <= pu) return Math.min(pLine, pu);
    }
    return Math.min(pLine, pu, Math.max(pm + (m > 0 ? m * (y - ym) : 0), 0) || pu);
  }
  if (y <= ym) return C * Math.pow(y, 1 / n);
  return Math.min(pm + m * (y - ym), pu);
}

const PY = {
  clay: { // Matlock (1970) soft clay
    pu(ze, prm) {
      const { su, gamma, D } = prm, J = 0.5;
      if (su <= 0) return 0;
      const Np = Math.min(3 + (gamma * ze) / su + (J * ze) / D, 9);
      return Np * su * D;
    },
    p(y, ze, prm) {
      const pu = this.pu(ze, prm);
      const y50 = 2.5 * prm.eps50 * prm.D;
      if (pu <= 0) return 0;
      if (!prm.cyclic) {
        if (y >= 8 * y50) return pu;
        return 0.5 * pu * Math.pow(y / y50, 1 / 3);
      }
      const J = 0.5;
      const zr = 6 * prm.su * prm.D / (prm.gamma * prm.D + J * prm.su);
      if (y <= 3 * y50) return 0.5 * pu * Math.pow(y / y50, 1 / 3);
      if (ze >= zr) return 0.72 * pu;
      if (y < 15 * y50) return 0.72 * pu * (1 - (1 - ze / zr) * (y - 3 * y50) / (12 * y50));
      return 0.72 * pu * ze / zr;
    },
    yFloor(prm) { return 0.001 * 2.5 * prm.eps50 * prm.D; }
  },
  stiffclay: { // Welch & Reese (1972) stiff clay w/o free water
    /* pu IS INTENTIONALLY THE SAME EXPRESSION AS clay.pu -- DO NOT "FIX" THIS.
       It looks like a copy-paste bug and is not. Verified against LPILE 2026
       Example 23 (stiff clay w/o free water, c=2560 psf, D=24 in, equiv depth
       6.013 ft): LPILE prints Pcd = 3840.000 lb/in, and 9*c*D = 9*17.778*24 =
       3840.0 exactly -- i.e. LPILE uses the MATLOCK 9cD deep cap for this model,
       not the Welch & Reese 11cD form. App returns Pu = 2033.504 vs LPILE
       2033.540 (-0.002%), and every tabulated (y,p) point matches at ratio 1.0000.
       Substituting the textbook W&R shallow form (2cD + gamma'*z*D + 2.83*c*z,
       capped at 11cD) yields 4595.7 lb/in -- a 126% OVERPREDICTION of ultimate
       resistance. Stiff clay differs from soft clay in the CURVE SHAPE only
       (0.5*pu*(y/y50)^0.25 with a 16*y50 plateau, vs Matlock's ^(1/3) and 8*y50),
       which is exactly what p() below implements. */
    pu(ze, prm) {
      const { su, gamma, D } = prm, J = 0.5;
      if (su <= 0) return 0;
      const Np = Math.min(3 + (gamma * ze) / su + (J * ze) / D, 9);
      return Np * su * D;
    },
    p(y, ze, prm) {
      const pu = this.pu(ze, prm);
      const y50 = 2.5 * prm.eps50 * prm.D;
      if (pu <= 0) return 0;
      if (y >= 16 * y50) return pu;
      return 0.5 * pu * Math.pow(y / y50, 0.25);
    },
    yFloor(prm) { return 0.001 * 2.5 * prm.eps50 * prm.D; }
  },
  sandapi: { // API RP 2A (O'Neill & Murchison)
    pu(ze, prm) {
      const { phi, gamma, D } = prm;
      if (ze <= 0) return 0;
      const C1 = 0.115 * Math.pow(10, 0.0405 * phi);
      const C2 = 0.571 * Math.pow(10, 0.0220 * phi);
      const C3 = 0.646 * Math.pow(10, 0.0555 * phi);
      return Math.min((C1 * ze + C2 * D) * gamma * ze, C3 * D * gamma * ze);
    },
    p(y, ze, prm) {
      const pu = this.pu(ze, prm);
      if (pu <= 0) return 0;
      const A = prm.cyclic ? 0.9 : Math.max(3 - 0.8 * (ze / prm.D), 0.9);
      return A * pu * Math.tanh((prm.k * ze * y) / (A * pu));
    },
    yFloor() { return 0; }
  },
  sand: { // Reese, Cox & Koop (1974)
    pu(ze, prm) {
      const zb = ze / prm.D;
      const A = reeseInterp(prm.cyclic ? REESE_AC : REESE_AS, zb);
      return A * reesePuTheory(ze, prm);
    },
    p(y, ze, prm) { return reeseP(y, ze, prm); },
    yFloor() { return 0; }
  },
  weakrock: { // Reese (1997) interim weak-rock criterion. UNCALIBRATED vs LPILE.
    pu(ze, prm) {
      const b = prm.D, qu = prm.qu * 1000, ar = prm.alpha;   // qu input in ksi -> psi; b in -> pur lb/in (solver units)
      if (qu <= 0) return 0;
      return ze <= 3 * b ? ar * qu * b * (1 + 1.4 * ze / b) : 5.2 * ar * qu * b;
    },
    p(y, ze, prm) {
      const pur = this.pu(ze, prm);
      if (pur <= 0 || y <= 0) return 0;
      const b = prm.D;
      const kir = ze < 3 * b ? (100 + 400 * ze / (3 * b)) : 500;
      const Kir = kir * prm.Em * 1000;                 // Em input in ksi -> psi; Kir lb/in per in (solver units)
      const yrm = prm.krm * b;
      const yA = Math.pow(pur / (2 * Math.pow(yrm, 0.25) * Kir), 4 / 3);
      if (y <= yA) return Kir * y;
      return Math.min(0.5 * pur * Math.pow(y / yrm, 0.25), pur);
    },
    yFloor() { return 0; }
  },
  none: { pu() { return 0; }, p() { return 0; }, yFloor() { return 0; } },
  user: {
    pu(ze, prm) { return prm.ps[prm.ps.length - 1]; },
    p(y, ze, prm) {
      const ys = prm.ys, ps = prm.ps;
      if (y <= 0) return 0;
      if (y >= ys[ys.length - 1]) return ps[ps.length - 1];
      let i = 1; while (ys[i] < y) i++;
      const f = (y - ys[i - 1]) / (ys[i] - ys[i - 1]);
      return ps[i - 1] + f * (ps[i] - ps[i - 1]);
    },
    yFloor() { return 0; }
  }
};

function pyPofY(model, y, z, prm, gPM, gYM) {
  if (model === 'none' || !prm) return 0;
  const ze = pyEffDepth(z, prm);
  return gPM * PY[model].p(Math.abs(y) / gYM, ze, prm) * Math.sign(y);
}
function pySecantEs(model, y, z, prm, gPM, gYM) {
  if (model === 'none' || !prm) return 0;
  const ze = pyEffDepth(z, prm);
  const m = PY[model];
  let ya = Math.abs(y);
  const fl = m.yFloor(prm) * gYM;
  if (ya < fl) ya = fl;
  if (ya < 1e-8) {
    if (model === 'sand' || model === 'sandapi') return gPM * prm.k * ze / gYM;
    if (model === 'weakrock') { const b = prm.D; const kir = ze < 3 * b ? (100 + 400 * ze / (3 * b)) : 500; return gPM * kir * prm.Em * 1000 / gYM; } // Em ksi -> psi
    if (model === 'user') return prm.ys[0] > 0 ? gPM * (prm.ps[0] / prm.ys[0]) / gYM : 0;
    return 0;
  }
  return gPM * m.p(ya / gYM, ze, prm) / ya;
}

function pyPuIntegral(model, prm, a, b) {
  if (b <= a) return 0;
  const n = 200, h = (b - a) / n;
  let s = PY[model].pu(a, prm) + PY[model].pu(b, prm);
  for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * PY[model].pu(a + i * h, prm);
  return s * h / 3;
}
function pyGeorgiadis(recs) {
  let F = 0;
  recs.forEach((L, j) => {
    // PDWR (2026-12-24): weak rock takes no equivalent depth. Reese (1997) measures x_r from the rock surface, so soil above the rock does not
    // raise p_ur; the rock still counts in F for a layer below it. Before: zeOff from the overlying soil, as for a soil layer.
    if (j === 0 || F <= 0 || L.model === "weakrock") { L.prm.zeOff = 0; }
    else {
      let lo = 0, hi = Math.max(120, L.prm.D * 10), guard = 0;
      while (pyPuIntegral(L.model, L.prm, 0, hi) < F && guard < 60) { hi *= 2; guard++; }
      if (pyPuIntegral(L.model, L.prm, 0, hi) < F) { L.prm.zeOff = hi; }
      else {
        for (let it = 0; it < 60; it++) {
          const mid = (lo + hi) / 2;
          (pyPuIntegral(L.model, L.prm, 0, mid) < F) ? lo = mid : hi = mid;
        }
        L.prm.zeOff = (lo + hi) / 2;
      }
    }
    F += pyPuIntegral(L.model, L.prm, L.prm.zeOff, L.prm.zeOff + L.thick);
  });
}

/* PDBS (2026-12-24): last nonzero column of each row, and the last row with a nonzero at or left of a column. The finite-difference
   systems are banded (5 terms a row, plus the boundary-condition rows), so the elimination below touches only the entries that can be
   nonzero. The pivoting, the order and every operation on a nonzero entry are those of the full elimination: the results are identical. */
function pyRowEnds(A) {
  return A.map(r => { let e = r.length - 1; while (e > 0 && r[e] === 0) e--; return e; });
}
/* PDSP (2026-12-31): the first nonzero column of each row too. A row that starts right of the column being eliminated has a zero there, so it
   is passed over without being read; act: the rows below the pivot that are not. Same pivots, same order, same operations: identical results. */
function pyRowBegs(A) {
  const n = A.length, B = new Int32Array(n);
  for (let r = 0; r < n; r++) { const a = A[r]; let c = 0; while (c < n && a[c] === 0) c++; B[r] = c; }
  return B;
}
function pyDense(A, b, span) {   // span: { beg, end } of the rows when the caller knows them (they are changed here)
  const n = b.length;
  const end = span ? span.end : pyRowEnds(A), beg = span ? span.beg : pyRowBegs(A), act = new Int32Array(n);
  for (let col = 0; col < n; col++) {
    let piv = col, mx = A[col][col], k = 0; if (mx < 0) mx = -mx;
    for (let r = col + 1; r < n; r++) { if (beg[r] > col) continue; act[k++] = r; let v = A[r][col]; if (v === 0) continue; if (v < 0) v = -v; if (v > mx) { mx = v; piv = r; } }
    if (mx < 1e-30) throw new Error('Singular system — check inputs');
    if (piv !== col) { [A[piv], A[col]] = [A[col], A[piv]]; [b[piv], b[col]] = [b[col], b[piv]]; [end[piv], end[col]] = [end[col], end[piv]]; [beg[piv], beg[col]] = [beg[col], beg[piv]]; }
    const d = A[col][col], pr = A[col], e = end[col], bc = b[col];
    for (let q = 0; q < k; q++) {
      const r = act[q], Ar = A[r], f = Ar[col] / d;
      if (f === 0) continue;
      for (let c = col; c <= e; c++) Ar[c] -= f * pr[c];
      if (e > end[r]) end[r] = e;
      b[r] -= f * bc;
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = b[r]; const Ar = A[r];
    for (let c = r + 1, e = end[r]; c <= e; c++) s -= Ar[c] * x[c];
    x[r] = s / Ar[r];
  }
  return x;
}

/* solvePyPile: nonlinear p-y solve, incremental load steps, secant iteration,
   P-delta via axial thrust Qt. input: { L, nNodes, D, EIfn(z), soilAt(z), zg,
   Pt, Mt, Qt, headFixed, gPM, gYM, nSteps, tol, maxIter } — all lb/in. */
/* Fiber-section moment-curvature for micropile sections (kip, in, ksi).
   Concrete: Hognestad parabola, sigma = f2[2x - x^2], x = eps/eps0,
   eps0 = 1.7 f'c / Ec (LPILE-printed), f2 = c2*f'c (c2 = 1.0 validated against both LPILE M-phi tables);
   beyond eps0: linear to 0.85*f2 at 0.0038, then held.
   Tension: linear Ec*eps to epsCr, then zero (epsCr tested fr/Ec vs LPILE's printed value).
   Steel: elastic-perfectly-plastic. */

function mphiSection(sec) {
  // sec: { Dg (gross dia for concrete), Dcore (concrete dia; = ID for cased, = Dg for uncased),
  //        casOD, casID (casing annulus, or null), Es, fyc, Ab, fyb, fc_psi, c2, epsCrFac, P }
  const fc = sec.fc_psi / 1000;               // ksi
  const Ec = 57 * Math.sqrt(sec.fc_psi);      // ksi
  const eps0 = 1.7 * fc / Ec;
  const f2 = (sec.c2 || 0.85) * fc;
  const fr = 7.5 * Math.sqrt(sec.fc_psi) / 1000; // ksi
  const epsCr = (sec.epsCrFac || 1.0) * fr / Ec;
  const epsCu = 0.0038;
  const sigC = e => {
    if (e >= 0) { // compression
      const x = e / eps0;
      if (x <= 1) return f2 * (2 * x - x * x);
      if (e <= epsCu) return f2 * (1 - 0.15 * (e - eps0) / (epsCu - eps0));
      return 0.85 * f2;
    }
    // tension
    if (-e <= epsCr) return Ec * e;
    return 0;
  };
  const sigS = (e, fy) => Math.max(Math.min(e * sec.Es, fy), -fy);
  // fibers
  const n = sec.nFib || 160, R = sec.Dcore / 2;
  const fib = [];
  for (let i = 0; i < n; i++) {
    const y = -R + (i + 0.5) * (2 * R) / n;
    const w = 2 * Math.sqrt(Math.max(R * R - y * y, 0));
    fib.push({ y, Ac: w * (2 * R) / n });
  }
  let cas = null;
  if (sec.casOD) {
    const Ro = sec.casOD / 2, Ri = sec.casID / 2, nc = sec.nFib ? Math.round(sec.nFib * 1.25) : 200;
    cas = [];
    for (let i = 0; i < nc; i++) {
      const y = -Ro + (i + 0.5) * (2 * Ro) / nc;
      const wo = 2 * Math.sqrt(Math.max(Ro * Ro - y * y, 0));
      const wi = 2 * Math.sqrt(Math.max(Ri * Ri - y * y, 0));
      const A = (wo - wi) * (2 * Ro) / nc;
      if (A > 0) cas.push({ y, A });
    }
  }
  function state(phi, e0) {
    let N = 0, M = 0;
    for (const f of fib) {
      const s = sigC(e0 + phi * f.y);
      N += s * f.Ac; M += s * f.Ac * f.y;
    }
    if (cas) for (const f of cas) {
      const s = sigS(e0 + phi * f.y, sec.fyc);
      N += s * f.A; M += s * f.A * f.y;
    }
    if (sec.Ab > 0) {
      const s = sigS(e0, sec.fyb);           // bar at center
      N += s * sec.Ab; M += 0;
    }
    return { N, M };
  }
  function solvePhi(phi) {
    let lo = -0.02, hi = 0.02;
    for (let it = 0; it < 70; it++) {
      const mid = (lo + hi) / 2;
      (state(phi, mid).N < sec.P) ? lo = mid : hi = mid;
    }
    const e0 = (lo + hi) / 2;
    return { M: state(phi, e0).M, e0 };
  }
  const phis = [], Ms = [];
  const phiCap = sec.phiMax || 2.5e-3; // extend well past the old 4e-4 so the pile's
  // actual operating curvatures fall WITHIN the computed curve (not the flat-plateau
  // extrapolation), which was making EI look artificially soft at high curvature.
  let Mpeak = 0, dropCount = 0;
  for (let i = 1; i <= 90; i++) {
    const phi = i <= 8 ? 1.25e-6 * i : 1e-5 * Math.pow(1.16, i - 8);
    if (phi > phiCap) break;
    const r = solvePhi(phi);
    if (!isFinite(r.M)) continue;
    const M = Math.max(r.M, 0);
    phis.push(phi); Ms.push(M);
    // Stop once the section has clearly reached capacity: moment plateaus then
    // declines (post-peak softening). Two consecutive drops ends the curve so we
    // capture the peak (Mn) without trailing into a numerically noisy descending tail.
    if (M > Mpeak) { Mpeak = M; dropCount = 0; }
    else if (M < Mpeak * 0.995) { dropCount++; if (dropCount >= 2) break; }
  }
  // Never return a degenerate curve: if the fiber solve produced nothing usable,
  // synthesize a minimal 2-point elastic line from the initial tangent so callers
  // that read phis[0]/Ms[0]/EI0 don't hit undefined.
  if (phis.length < 2) {
    const EIel = Ec * (Math.PI / 64) * Math.pow(sec.Dcore, 4); // rough elastic EI, kip-in^2
    const p1 = 1.25e-6, p2 = 2.5e-6;
    phis.length = 0; Ms.length = 0;
    phis.push(p1, p2); Ms.push(EIel * p1, EIel * p2);
  }
  const EI0v = Ms[0] / phis[0];
  return { phis, Ms, EI0: isFinite(EI0v) && EI0v > 0 ? EI0v : 1, Ec, eps0, epsCr, fr };
}

function solvePyPile(input) {
  const { L, nNodes, Pt, Mt, headFixed } = input;
  const gPM = input.gPM || 1, gYM = input.gYM || 1;
  const n = nNodes, h = L / n, N = n + 5;
  const IX = i => i + 2;
  const z = [], EI = [], soil = [];
  for (let i = 0; i <= n; i++) { z[i] = i * h; EI[i] = input.EIfn(z[i]); soil[i] = input.soilAt(z[i]); }
  const EImax = EI.slice();
  const EIat = i => (i < 0 ? EI[0] : (i > n ? EI[n] : EI[i]));
  let y = new Array(N).fill(0);
  const nSteps = input.nSteps || 10, tol = input.tol || 1e-6, maxIter = input.maxIter || 200;
  const history = [], AW = Array.from({ length: N }, () => new Float64Array(N)), h4 = Math.pow(h, 4);   // PDSP: one matrix, cleared for each iteration
  // PDSP: first and last column of each row as filled below: node i (columns i to i + 4), then head rotation, head shear, tip moment, tip shear
  const BEG = Int32Array.from({ length: N }, (q, r) => r <= n ? r : [1, 0, n + 1, n][r - n - 1]), END = Int32Array.from({ length: N }, (q, r) => r <= n ? r + 4 : [3, 4, n + 3, n + 4][r - n - 1]);
  const Qt = input.Qt || 0;
  for (let s = 1; s <= nSteps; s++) {
    const fP = Pt * (s / nSteps), fM = Mt * (s / nSteps), fQ = Qt * (s / nSteps);
    const Qh2 = fQ * h * h;
    let converged = false, iter = 0;
    for (iter = 1; iter <= maxIter; iter++) {
      const Es = [];
      for (let i = 0; i <= n; i++) Es[i] = pySecantEs(soil[i].model, y[IX(i)], z[i], soil[i].prm, gPM, gYM);
      const A = AW; for (let r = 0; r < N; r++) A[r].fill(0);
      const b = new Array(N).fill(0);
      let row = 0;
      for (let i = 0; i <= n; i++) {
        const a = EIat(i - 1), c = EIat(i), e = EIat(i + 1);
        A[row][IX(i - 2)] += a;
        A[row][IX(i - 1)] += -2 * (a + c) + Qh2;
        A[row][IX(i)] += (a + 4 * c + e) - 2 * Qh2 + Es[i] * h4;
        A[row][IX(i + 1)] += -2 * (c + e) + Qh2;
        A[row][IX(i + 2)] += e;
        row++;
      }
      if (headFixed) {
        A[row][IX(1)] = 1; A[row][IX(-1)] = -1; b[row] = 0; row++;
      } else {
        // partial rotational restraint: EI y'' = M - Ktheta * y' at the head.
        // Krot = 0 reduces exactly to the free-head moment BC.
        const Kr = input.headKrot || 0; // lb-in/rad
        // sign: spring moment opposes head rotation (z-down convention):
        // EI y'' = M + Kr y'  -> verified to interpolate free -> fixed monotonically
        A[row][IX(-1)] = EI[0] + Kr * h / 2;
        A[row][IX(0)] = -2 * EI[0];
        A[row][IX(1)] = EI[0] - Kr * h / 2;
        b[row] = fM * h * h; row++;
      }
      A[row][IX(2)] += EIat(1);
      A[row][IX(1)] += -2 * EIat(1) + Qh2;
      A[row][IX(0)] += EIat(1) - EIat(-1);
      A[row][IX(-1)] += 2 * EIat(-1) - Qh2;
      A[row][IX(-2)] += -EIat(-1);
      b[row] = fP * 2 * Math.pow(h, 3); row++;
      // tip: M=0, V=0 (free)
      A[row][IX(n - 1)] = 1; A[row][IX(n)] = -2; A[row][IX(n + 1)] = 1; b[row] = 0; row++;
      A[row][IX(n + 2)] += EIat(n + 1);
      A[row][IX(n + 1)] += -2 * EIat(n + 1) + Qh2;
      A[row][IX(n)] += EIat(n + 1) - EIat(n - 1);
      A[row][IX(n - 1)] += 2 * EIat(n - 1) - Qh2;
      A[row][IX(n - 2)] += -EIat(n - 1);
      b[row] = 0; row++;
      const ySol = pyDense(A, b, { beg: BEG.slice(), end: END.slice() });
      let dMax = 0; const omega = input.omega || 0.8;
      for (let j = 0; j < N; j++) {
        const yNew = omega * ySol[j] + (1 - omega) * y[j];
        dMax = Math.max(dMax, Math.abs(yNew - y[j]));
        y[j] = yNew;
      }
      // nonlinear moment-curvature EI: secant update from current curvature
      if (input.EIsecFn) {
        // Cracking is irreversible under a monotonic ramp: EI may only
        // ratchet DOWN (kills the Es/EI secant limit-cycle that stalls
        // convergence on heavily cracked sections over soft soil).
        const wE = 0.4;
        for (let i2 = 0; i2 <= n; i2++) {
          const kap = Math.abs((y[IX(i2 + 1)] - 2 * y[IX(i2)] + y[IX(i2 - 1)]) / (h * h));
          const t = Math.min(Math.max(input.EIsecFn(kap, z[i2]), 0.03 * EImax[i2]), EImax[i2]);
          EI[i2] = Math.min(EI[i2], wE * t + (1 - wE) * EI[i2]);
        }
      }
      const yHead = Math.abs(y[IX(0)]);
      if (dMax < Math.max(tol, tol * yHead)) { converged = true; break; }
    }
    let mmS = 0;
    for (let i = 0; i <= n; i++) {
      const mi = EIat(i) * (y[IX(i + 1)] - 2 * y[IX(i)] + y[IX(i - 1)]) / (h * h);
      if (Math.abs(mi) > Math.abs(mmS)) mmS = mi;
    }
    history.push({ step: s, iter, converged, P: fP, M: fM, Q: fQ, y0: y[IX(0)], Mmax: mmS });
    if (!converged) return { ok: false, history, msg: 'Load step ' + s + '/' + nSteps + ' did not converge. The solver already auto-retried with finer load stepping, so this is not a settings issue. With large axial thrust it usually means the finite-difference solve is losing conditioning near the top of the load ramp — check the Buckling module (10): if that closed-form check passes with margin, this is a numerical limit of the p-y solve on a well-braced pile rather than real instability; if buckling is tight, the two are consistent and the section needs revision.' };
  }
  const res = { ok: true, history, z: [], y: [], M: [], V: [], p: [], pEq: [], EIfinal: null };
  if (input.EIsecFn) {
    // Report the secant EI from the FINAL converged curvature at each node, in one
    // clean pass. The iterating EI[] above is deliberately ratcheted/under-relaxed
    // for solver stability, which makes it slightly path-dependent node-to-node and
    // produces a jagged reported profile — especially in the near-cracking uncased
    // reach where tiny moment wiggles flip the section in and out of cracking. This
    // pass evaluates secEI on the converged field, then applies a light zone-aware
    // smoother (never across the casing tip) so the reported profile is as smooth as
    // the underlying moment field, without changing the solved deflections/moments.
    const cutZ = (input.zCut != null) ? input.zCut : Infinity;
    const rawEI = new Array(n + 1);
    for (let i = 0; i <= n; i++) {
      const kap = Math.abs((y[IX(i + 1)] - 2 * y[IX(i)] + y[IX(i - 1)]) / (h * h));
      // Apply the SAME clamp the iterating solver used ([3% floor, elastic ceiling])
      // so the reported profile reflects the stiffness the solve actually ran with.
      rawEI[i] = Math.min(Math.max(input.EIsecFn(kap, z[i]), 0.03 * EImax[i]), EImax[i]);
    }
    // Zone-aware smoother (never across the casing tip). A wider window in the
    // uncased reach tames the near-cracking chatter where the tiny decaying moment
    // oscillates around Mcr; the cased zone stays crisp with a narrower effective span.
    const sm = new Array(n + 1);
    const zoneOf = zi => (zi > cutZ ? 1 : 0);
    const half = 3; // up to ±3 nodes, same zone only
    for (let i = 0; i <= n; i++) {
      const zi = zoneOf(z[i]);
      let sum = 0, w = 0;
      for (let k = -half; k <= half; k++) {
        const j = i + k;
        if (j < 0 || j > n) continue;
        if (zoneOf(z[j]) !== zi) continue; // don't average across the tip
        const wk = 1 - Math.abs(k) / (half + 1); // triangular weights
        sum += rawEI[j] * wk; w += wk;
      }
      sm[i] = w > 0 ? sum / w : rawEI[i];
    }
    res.EIfinal = sm;
  }
  const Mn = [];
  for (let i = -1; i <= n + 1; i++)
    Mn[i + 1] = EIat(i) * (y[IX(i + 1)] - 2 * y[IX(i)] + y[IX(i - 1)]) / (h * h);
  for (let i = 0; i <= n; i++) {
    res.z.push(z[i]);
    res.y.push(y[IX(i)]);
    res.M.push(Mn[i + 1]);
    res.V.push((Mn[i + 2] - Mn[i]) / (2 * h) + Qt * (y[IX(i + 1)] - y[IX(i - 1)]) / (2 * h));
    res.p.push(pyPofY(soil[i].model, y[IX(i)], z[i], soil[i].prm, gPM, gYM));
    // F28 (O38): the reaction the solver APPLIED at the node, E_s(y)*y with the same secant
    // stiffness the FD rows use (pySecantEs, incl. the soft / stiff clay floor yFloor =
    // 0.001*y50*f_y). Equal to res.p (to round-off) wherever |y| >= that floor; below it the
    // solver linearises the curve and res.p (the curve itself) overstates the reaction.
    res.pEq.push(pySecantEs(soil[i].model, y[IX(i)], z[i], soil[i].prm, gPM, gYM) * y[IX(i)]);
  }
  // F28 (O38): the closure integrates res.pEq (before F28: res.p, which on layered clay
  // profiles showed residuals of up to ~50 % ΣF on sound solutions).
  const pE = res.pEq;
  let intP = 0, intPz = 0, intAbsPz = 0;
  for (let i = 0; i < n; i++) {
    intP += 0.5 * (pE[i] + pE[i + 1]) * h;
    intPz += 0.5 * (pE[i] * z[i] + pE[i + 1] * z[i + 1]) * h;
    intAbsPz += 0.5 * (Math.abs(pE[i]) * z[i] + Math.abs(pE[i + 1]) * z[i + 1]) * h;
  }
  const Mhead = input.headFixed ? res.M[0] : Mt;
  const fRes = Pt - intP;
  const mRes = Mhead + Qt * (res.y[0] - res.y[n]) + intPz;
  // F27: the force residual is measured against the applied lateral load, but never against
  // less than 1 % of the total soil-reaction magnitude (integral of |p| dz). Before F27 the
  // floor was 1e-6 lb, so a moment-only head load (Pt = 0) gave residuals of 1e6 % and more.
  // Unchanged wherever |Pt| >= 1 % of that integral (every solve with a lateral load found).
  let intAbsP = 0;
  for (let i = 0; i < n; i++) intAbsP += 0.5 * (Math.abs(pE[i]) + Math.abs(pE[i + 1])) * h;
  res.eq = {
    fPct: 100 * Math.abs(fRes) / Math.max(Math.abs(Pt), 0.01 * intAbsP, 1e-6),
    mPct: 100 * Math.abs(mRes) / Math.max(intAbsPz, Math.abs(Mhead), 1e-6)
  };
  return res;
}

/* F22 (O33) / F23 (O34): the lateral p-y solve used by Module 02 (pyRes) AND by the
   case envelope ("Run all cases"), so both take exactly the same path.
   1. First attempt: 8 load steps, maxIter 200. A solve that converges here AND is on the
      stable loading branch (pyRetryCheck with branchOnly = true: tests (a) and (c), not the
      closure test (b)) is used as it is (F27 (O36); before F27 any converged first attempt
      was used).
   2. Only if the first attempt does not converge, or converges but fails the branch test:
      an adaptive retry, 16 load steps, maxIter 400, under-relaxation omega 0.55.
   3. A retried solution is used only if it passes pyRetryCheck (every step converged,
      equilibrium closure, stable loading branch; F25 (O37) removed the former |y0| <= 1.0 D
      bound, see pyDeflWarnInfo for the warning that replaced it). Otherwise, and when the retry itself does not
      converge, the result is "did not converge" (noConv) and the lateral-dependent checks
      are NG. A solve is never used just because the iterations stopped: past the
      instability load the solver can settle on a POST-CRITICAL equilibrium (head deflection
      reversed, |y0| of 20-200 in) whose equilibrium closure is still excellent.
   input: the solvePyPile input without nSteps / maxIter / omega; D: pile width (in) in the
   bending plane, the same D the p-y curves use.
   returns { res, retried, noConv, why[], firstWhy }: res is the solvePyPile result to use
   (null when noConv); why lists the reasons the solve was rejected; firstWhy (F27) lists
   why a CONVERGED first attempt was rejected when the retry was then accepted (else null). */
const PY_RETRY_CLOSURE_PCT = 1.0;   // max equilibrium residual (% of applied) for a retried solve
// F25 (O37): no deflection bound in the acceptance (was PY_RETRY_DEFL_D = 1.0, |y0| <= 1.0 D);
// a large head deflection is now a warning only (pyDeflWarnInfo).
// F27 (O36): branchOnly = true for a FIRST attempt: the stable-branch test (c) only, no
// closure test (b) (the engineer's decision 2026-10-11: "the same stable-branch test";
// convergence (a) is the solver's own ok flag). A retried solve gets (b) and (c).
function pyRetryCheck(rr, D, branchOnly) {
  const why = [];
  const eq = rr.eq || {};
  if (!branchOnly && !(eq.fPct <= PY_RETRY_CLOSURE_PCT && eq.mPct <= PY_RETRY_CLOSURE_PCT))
    why.push("equilibrium closure ΣF " + fmt(eq.fPct, 2) + " % / ΣM " + fmt(eq.mPct, 2) + " % exceeds " + fmt(PY_RETRY_CLOSURE_PCT, 1) + " %");
  // Stable loading branch: the head deflection keeps the direction of the first load step
  // and |y0| never drops while the load rises (same fold-back rule as the pushover plot).
  const h = rr.history || [];
  const y1 = h.length ? h[0].y0 : 0;
  let peak = 0, flip = false, fold = false;
  for (const s of h) {
    if (Math.abs(y1) > 1e-9 && s.y0 * y1 < 0) flip = true;
    const mag = Math.abs(s.y0);
    if (mag < peak * (1 - 1e-3)) fold = true;
    peak = Math.max(peak, mag);
  }
  if (flip) why.push("the head deflection reversed direction during the load ramp (post-critical equilibrium)");
  else if (fold) why.push("the head deflection decreased while the load increased (fold-back, post-critical equilibrium)");
  return why;
}
function solvePyWithRetry(input, D) {
  const res = solvePyPile({ ...input, nSteps: 8, maxIter: 200 });
  // F27 (O36): a converged first attempt must also be on the stable loading branch (test
  // (c); the closure test (b) stays for retried solves only); if not, the retry is tried.
  const why1 = res.ok ? pyRetryCheck(res, D, true) : null;
  if (res.ok && !why1.length) return { res, retried: false, noConv: false, why: [], firstWhy: null };
  const first = res.ok
    ? "the first solve (8 load steps) converged but was rejected: " + why1.join("; ")
    : "the first solve (8 load steps) did not converge";
  const res2 = solvePyPile({ ...input, nSteps: 16, maxIter: 400, omega: 0.55 });
  if (!res2.ok) {
    const last = res2.history.length ? res2.history[res2.history.length - 1] : null;
    const stop = last ? "; the retry stopped at load step " + last.step + "/16 (lateral " + fmt(last.P / 1000, 2) + " kip, axial " + fmt(last.Q / 1000, 1) + " kip)" : "";
    return { res: null, retried: true, noConv: true,
      why: [res.ok
        ? first + "; the adaptive retry (16 load steps, under-relaxed) did not converge" + stop
        : "the first solve (8 load steps) and the adaptive retry (16 load steps, under-relaxed) both failed to converge" + stop] };
  }
  const why = pyRetryCheck(res2, D);
  if (why.length) return { res: null, retried: true, noConv: true, why: [first + "; the adaptive retry (16 load steps) was rejected: " + why.join("; ")] };
  return { res: res2, retried: true, noConv: false, why: [], firstWhy: res.ok ? why1 : null };
}

window.SharedPy = { pyEffDepth, REESE_AS, REESE_BS, REESE_AC, REESE_BC, reeseInterp, reesePuTheory, reeseP, PY, pyPofY, pySecantEs, pyPuIntegral, pyGeorgiadis, pyRowEnds, pyDense, mphiSection, solvePyPile, PY_RETRY_CLOSURE_PCT, pyRetryCheck, solvePyWithRetry };
})();
