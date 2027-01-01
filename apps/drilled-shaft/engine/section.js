/* apps/drilled-shaft/engine/section.js — the round reinforced concrete section (window.DSSection). No DOM. Created 2027-01-01. Units: in, in2, ksi, kip, kip-in.
     Ec(conc) modulus of elasticity; zones(P) the lengths of shaft with one diameter and one number of bars: [{ x1, x2, D, n, As, Dr, db }] (x in ft from the top of the shaft)
     steelAt(P, x) area of the longitudinal bars; strength(P, zone) -> the interaction curve, nominal points { c, eps, phi, Pn, Mn } with pure tension and the limit on compression
     Mr(S, Pu, px) the factored moment resistance at an axial load, with the point of the curve it is at; curvature(P, zone, N) -> { k, M, EI(M), EI0, Mcr, Mmax } for the lateral analysis */
(function () {
  'use strict';
  const Es = 29000, ECU = 0.003, Ec = c => 120000 * c.wc * c.wc * Math.pow(c.fc, 0.33), BAR = s => window.DSModel.BARS[s];
  function zones(P) {
    const g = P.geom, b = P.bars, z0 = -g.stick, x0 = P.sock.on ? P.sock.z - z0 : Infinity, cut = [0, g.L]; if (x0 > 0 && x0 < g.L) cut.push(x0); if (b.two && b.z > 0 && b.z < g.L) cut.push(b.z); cut.sort((a, c) => a - c); const [db, Ab] = BAR(b.size), o = [];
    /* one cage: its ring fits the smallest hole it stands in */
    const Dm = 12 * (x0 < g.L ? Math.min(g.D, P.sock.D) : g.D), Dr = Dm - 2 * b.cover - db;
    for (let i = 0; i + 1 < cut.length; i++) { const x1 = cut[i], x2 = cut[i + 1], m = (x1 + x2) / 2; if (x2 - x1 < 1e-6) continue; const n = b.two && m > b.z ? b.n2 : b.n; o.push({ x1, x2, D: 12 * (m > x0 ? P.sock.D : g.D), n, As: n * Ab, Dr, db, Ab }); } return o;
  }
  const steelAt = (P, x) => { const b = P.bars; return (b.two && x > b.z ? b.n2 : b.n) * BAR(b.size)[1]; };
  /* strain limits of the steel (AASHTO Table C5.6.2.1-1), by its yield strength */
  const LIM = [[60, 0.002, 0.005], [75, 0.0028, 0.005], [80, 0.003, 0.0056], [100, 0.004, 0.008]];
  const lims = fy => [1, 2].map(i => (fy < 60 ? [fy / Es, 0.005][i - 1] : window.DSSoil.lin(LIM, fy, i)));
  const ring = z => { const o = []; for (let i = 0; i < z.n; i++) o.push(-z.Dr / 2 * Math.cos(2 * Math.PI * (i + 0.5) / z.n)); return o; };   // distance of each bar from the middle, + on the compression side
  const beta1 = fc => Math.max(0.65, Math.min(0.85, 0.85 - 0.05 * (fc - 4))), alpha1 = fc => Math.max(0.75, Math.min(0.85, 0.85 - 0.02 * (fc - 10)));

  /* one point: neutral axis c (in) from the compression face */
  function point(P, z, Y, c) {
    const fc = P.conc.fc, fy = P.bars.fy, D = z.D, b1 = beta1(fc), a1 = alpha1(fc), a = Math.min(D, b1 * c), th = Math.acos(Math.max(-1, Math.min(1, 1 - 2 * a / D))), A = D * D / 4 * (th - Math.sin(th) * Math.cos(th)), yc = A > 0 ? D * D * D / 12 * Math.pow(Math.sin(th), 3) / A : 0, Cc = a1 * fc * A; let Ps = 0, Ms = 0, e1 = -Infinity;
    Y.forEach(y => { const e = ECU * (1 - (D / 2 - y) / c), f = Math.max(-fy, Math.min(fy, e * Es)) - (D / 2 - y < a ? a1 * fc : 0); Ps += f * z.Ab; Ms += f * z.Ab * y; e1 = Math.max(e1, -e); });
    const [cl, tl] = lims(fy), q = P.crit, phi = e1 >= tl ? q.ft : e1 <= cl ? q.fc : q.fc + (q.ft - q.fc) * (e1 - cl) / (tl - cl); return { c, a, A, yc, Cc, Ps, Ms, eps: e1, phi, Pn: Cc + Ps, Mn: Cc * yc + Ms };
  }
  const MEM = new Map(), memo = (k, f) => { if (MEM.has(k)) return MEM.get(k); const v = f(); if (MEM.size > 60) MEM.delete(MEM.keys().next().value); MEM.set(k, v); return v; };
  const key = (P, z) => [P.conc.fc, P.conc.wc, P.bars.fy, P.crit.fc, P.crit.ft, z.D, z.n, z.Ab, z.Dr, P.tie.type, P.tie.lap].join();
  function strength(P, z) {
    return memo('s' + key(P, z), () => {
      const Y = ring(z), fc = P.conc.fc, fy = P.bars.fy, Ag = Math.PI * z.D * z.D / 4, k = P.tie.type === 'spiral' || !P.tie.lap ? 0.85 : 0.8, P0 = alpha1(fc) * fc * (Ag - z.As) + fy * z.As, pts = [], N = 160; for (let i = 0; i <= N; i++) { const t = i / N, c = z.D * Math.pow(10, 0.7 - 2.6 * t); pts.push(point(P, z, Y, c)); }
      pts.push({ c: 0, a: 0, eps: 0.1, phi: P.crit.ft, Pn: -fy * z.As, Mn: 0, Cc: 0, yc: 0, Ps: -fy * z.As, Ms: 0 }); return { z, Y, pts, Ag, P0, k, Pmax: k * P0, Tn: fy * z.As };
    });
  }
  /* the moment resistance at a factored axial load: the curve of (phi P_n, phi M_n); the smallest crossing when there are several */
  function Mr(S, Pu, px) {   // px: one resistance factor for the whole curve (Extreme Event); 0 = by the strain
    const f = p => (px || p.phi), cap = (px || S.cap || (S.cap = S.pts[0].phi)) * S.Pmax; if (Pu > cap * (1 + 1e-9)) return { M: 0, over: true, cap }; let best = null;
    for (let i = 1; i < S.pts.length; i++) { const a = S.pts[i - 1], b = S.pts[i], pa = f(a) * a.Pn, pb = f(b) * b.Pn; if ((pa - Pu) * (pb - Pu) > 0 || pa === pb) continue; const t = (Pu - pa) / (pb - pa), m = f(a) * a.Mn + t * (f(b) * b.Mn - f(a) * a.Mn); if (!best || m < best.M) best = { M: m, c: a.c + t * (b.c - a.c), cap }; }
    return best || { M: 0, over: true, cap };
  }

  /* moment and curvature at an axial load N (kip, + compression). Up to the cracking moment M_cr = (0.24 sqrt(f'c) + N/A_g) S_g the gross section, E_c I_g. Beyond it a cracked
     section of fibers: plane sections; concrete a parabola to 0.85f'c at a strain of 1.7(0.85f'c)/E_c, then a line down to 0.85 of that at 0.0038, no tension; steel elastic,
     then at yield (as the published curve of FHWA-NHI-18-024 Fig. 9-25). EI(M) = M / curvature, the stiffness at a moment. */
  function curvature(P, z, N) {
    return memo('k' + key(P, z) + '|' + N.toFixed(2), () => {
      const fc = P.conc.fc, E = Ec(P.conc), f2 = 0.85 * fc, e0 = 1.7 * f2 / E, fr = 0.24 * Math.sqrt(fc), ecu = 0.0038, fy = P.bars.fy, Y = ring(z), R = z.D / 2, m = 80, F = [], Ag = Math.PI * R * R, Ig = Math.PI * Math.pow(z.D, 4) / 64;
      for (let i = 0; i < m; i++) { const y = -R + (i + 0.5) * 2 * R / m; F.push([y, 2 * Math.sqrt(R * R - y * y) * 2 * R / m]); }
      const sc = e => (e <= 0 ? 0 : e <= e0 ? f2 * (2 * e / e0 - (e / e0) * (e / e0)) : f2 * (1 - 0.15 * Math.min(1, (e - e0) / (ecu - e0)))), ss = e => Math.max(-fy, Math.min(fy, e * Es));
      const st = (k, e) => { let n = 0, M = 0; for (let i = 0; i < m; i++) { const s = sc(e + k * F[i][0]) * F[i][1]; n += s; M += s * F[i][0]; } for (let i = 0; i < Y.length; i++) { const q = e + k * Y[i], s = (ss(q) - sc(q)) * z.Ab; n += s; M += s * Y[i]; } return [n, M]; };
      const at = k => { let lo = -0.02, hi = ecu; for (let t = 0; t < 36; t++) { const e = (lo + hi) / 2; st(k, e)[0] < N ? lo = e : hi = e; } const e = (lo + hi) / 2, [n, M] = st(k, e); return { e, M, ok: Math.abs(n - N) < 0.02 * Math.max(50, Math.abs(N)) }; };
      const EI0 = E * Ig, Mc = Math.max(0, (fr + N / Ag) * Ig / R), kc = Mc / EI0, K = [0, kc], L = [0, Mc]; let pk = Mc; for (let i = 0; i < 44; i++) { const k = 0.0002 / z.D * Math.pow(1.14, i), q = at(k); if (!q.ok || q.e + k * R > ecu) break; if (q.M > pk) { pk = q.M; K.push(k); L.push(pk); } }
      const last = K.length - 1, EI = M => { M = Math.abs(M); if (M <= Mc * (1 + 1e-9) || last < 2) return EI0; if (M >= pk) return pk / (K[last] * 1.5); let i = 2; while (L[i] < M) i++; const k = i === 2 ? K[2] * M / L[2] : K[i - 1] + (K[i] - K[i - 1]) * (M - L[i - 1]) / (L[i] - L[i - 1]); return Math.min(EI0, M / k); };
      return { k: K, M: L, EI, EI0, Mcr: Mc, kcr: kc, fr, Mmax: pk };
    });
  }
  window.DSSection = { Es, Ec, zones, steelAt, lims, strength, point, Mr, curvature, ring, beta1, alpha1 };
})();
