/* apps/concrete-column/engine/section.js — strength of the section under axial load and bending (window.CCSection). No DOM. Created 2027-01-01. Units: in, in2, ksi, kip, kip-in.
     of(P) -> S { shape, b, h, D, Ag, Ast, n, db, Ab, dt, At, sets: [[{ x, y }]], off, Dr, a1, b1, cl, tl, P0, k, Pmax, Tn, kind } (memoized)
     point(S, be, c, set) -> { c, a, A, X, Y, Cc, Ps, Mx, My, Pn, eps, phi }; be: the angle (deg) of the normal to the neutral axis from the y axis (0: bending about x, 90: about y)
     at(S, be, Pu, px) the smallest factored moment on the curve of this angle at the axial load P_u; px: one resistance factor for the whole curve (Extreme Event), 0 = by the strain
     most(S, be, Pn) the nominal moment at an axial load, for the moment that a hinge can develop
     capacity(S, Pu, Mx, My, px) -> { M, be, c, p, set, over, ratio } the factored resistance in the direction of the moment; contour(S, Pu, px); curve(S, be, set); controls(S, axis)
   Plane sections, a concrete strain of 0.003 at the edge, a rectangular stress block a = beta1 c, steel elastic then at yield, no tension in the concrete.
   ACI 318-19 Sections 21.2, 22.2, 22.4; AASHTO LRFD 10th Ed. Art. 5.5.4.2, 5.6.2, 5.6.4. */
(function () {
  'use strict';
  const Es = 29000, ECU = 0.003, RAD = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), M = () => window.CCModel;
  /* strain limits of the steel (AASHTO Table C5.6.2.1-1), by its yield strength */
  const LIM = [[60, 0.002, 0.005], [75, 0.0028, 0.005], [80, 0.003, 0.0056], [100, 0.004, 0.008]];
  const lin = (T, x, k) => { if (x <= T[0][0]) return T[0][k]; for (let i = 1; i < T.length; i++) if (x <= T[i][0]) { const a = T[i - 1], b = T[i]; return a[k] + (b[k] - a[k]) * (x - a[0]) / (b[0] - a[0]); } return T[T.length - 1][k]; };
  const lims = P => { const fy = P.bars.fy, ey = fy / Es; return P.code === 'aci' ? [ey, ey + 0.003] : fy < 60 ? [ey, 0.005] : [lin(LIM, fy, 1), lin(LIM, fy, 2)]; };
  const beta1 = fc => clamp(0.85 - 0.05 * (fc - 4), 0.65, 0.85), alpha1 = P => (P.code === 'aci' ? 0.85 : clamp(0.85 - 0.02 * (P.conc.fc - 10), 0.75, 0.85));
  const Ec = P => (P.code === 'aci' ? 57 * Math.sqrt(1000 * P.conc.fc) * Math.pow(P.conc.wc / 0.145, 1.5) : 120000 * P.conc.wc * P.conc.wc * Math.pow(P.conc.fc, 0.33));
  /* bars of a rectangular section: nb in each face along b, nh in each face along h, corners in both */
  function layout(P) {
    const s = P.sec, r = P.bars, [db] = M().BARS[r.size], [dt] = M().BARS[P.tie.size], off = P.tie.cover + dt + db / 2;
    if (s.shape === 'round') { const Dr = s.D - 2 * off, ring = f => Array.from({ length: r.n }, (_, i) => { const t = 2 * Math.PI * (i + f) / r.n; return { x: Dr / 2 * Math.sin(t), y: Dr / 2 * Math.cos(t) }; }); return { off, Dr, sets: [ring(0), ring(0.5)] }; }
    const X = s.b / 2 - off, Y = s.h / 2 - off, o = []; for (let i = 0; i < r.nb; i++) { const x = -X + 2 * X * i / (r.nb - 1); o.push({ x, y: Y }, { x, y: -Y }); } for (let j = 1; j < r.nh - 1; j++) { const y = -Y + 2 * Y * j / (r.nh - 1); o.push({ x: -X, y }, { x: X, y }); } return { off, Dr: null, sets: [o] };
  }
  const MEM = new Map(), memo = (k, f) => { if (MEM.has(k)) return MEM.get(k); const v = f(); if (MEM.size > 40) MEM.delete(MEM.keys().next().value); MEM.set(k, v); return v; };
  function of(P) {
    const q = P.crit[P.code], key = [P.code, JSON.stringify(P.sec), P.conc.fc, JSON.stringify(P.bars), P.tie.type, P.tie.size, P.tie.cover, q.fc, q.fs, q.ft].join('|');
    return memo(key, () => {
      const s = P.sec, round = s.shape === 'round', L = layout(P), [db, Ab] = M().BARS[P.bars.size], [dt, At] = M().BARS[P.tie.size], n = L.sets[0].length, Ag = round ? Math.PI * s.D * s.D / 4 : s.b * s.h, Ast = n * Ab, a1 = alpha1(P), fc = P.conc.fc, fy = P.bars.fy, fyp = P.code === 'aci' ? Math.min(fy, 80) : fy, spiral = P.tie.type === 'spiral', [cl, tl] = lims(P);
      const P0 = a1 * fc * (Ag - Ast) + fyp * Ast, k = spiral ? 0.85 : 0.8, fcc = P.code === 'aci' && spiral ? q.fs : q.fc; return { code: P.code, shape: s.shape, round, b: round ? s.D : s.b, h: round ? s.D : s.h, D: s.D, Ag, Ast, n, db, Ab, dt, At, off: L.off, Dr: L.Dr, sets: L.sets, fc, fy, fyp, a1, b1: beta1(fc), cl, tl, fcc, ft: q.ft, P0, k, Pmax: k * P0, Tn: fy * Ast, spiral, K: new Map() };
    });
  }
  const phiOf = (S, e) => (e >= S.tl ? S.ft : e <= S.cl ? S.fcc : S.fcc + (S.ft - S.fcc) * (e - S.cl) / (S.tl - S.cl));
  const reach = (S, be) => (S.round ? S.D / 2 : S.b / 2 * Math.sin(be * RAD) + S.h / 2 * Math.cos(be * RAD));   // from the middle to the compression edge
  /* area and centroid of the part of the section beyond the line p.u = t */
  function block(S, sx, sy, t) {
    if (S.round) { const R = S.D / 2, th = Math.acos(clamp(t / R, -1, 1)), A = R * R * (th - Math.sin(th) * Math.cos(th)), d = A > 0 ? 2 * R * R * R / 3 * Math.pow(Math.sin(th), 3) / A : 0; return [A, d * sx, d * sy]; }
    const X = S.b / 2, Y = S.h / 2, V = [[-X, -Y], [X, -Y], [X, Y], [-X, Y]], o = []; for (let i = 0; i < 4; i++) { const p = V[i], q = V[(i + 1) % 4], a = p[0] * sx + p[1] * sy - t, b = q[0] * sx + q[1] * sy - t; if (a >= 0) o.push(p); if ((a > 0 && b < 0) || (a < 0 && b > 0)) { const f = a / (a - b); o.push([p[0] + f * (q[0] - p[0]), p[1] + f * (q[1] - p[1])]); } }
    let A = 0, x = 0, y = 0; for (let i = 0; i < o.length; i++) { const p = o[i], q = o[(i + 1) % o.length], k = p[0] * q[1] - q[0] * p[1]; A += k / 2; x += k * (p[0] + q[0]) / 6; y += k * (p[1] + q[1]) / 6; } return A > 1e-9 ? [A, x / A, y / A, o] : [0, 0, 0, o];
  }
  function point(S, be, c, set) {
    const sx = Math.sin(be * RAD), sy = Math.cos(be * RAD), H = reach(S, be), a = Math.min(2 * H, S.b1 * c), [A, X, Y] = block(S, sx, sy, H - a), Cc = S.a1 * S.fc * A, B = S.sets[set || 0]; let Ps = 0, Mx = Cc * Y, My = Cc * X, e1 = -Infinity;
    for (let i = 0; i < B.length; i++) { const d = H - (B[i].x * sx + B[i].y * sy), e = ECU * (1 - d / c), f = (clamp(e * Es, -S.fy, S.fy) - (d < a ? S.a1 * S.fc : 0)) * S.Ab; Ps += f; Mx += f * B[i].y; My += f * B[i].x; if (-e > e1) e1 = -e; }
    return { be, c, a, A, X, Y, Cc, Ps, Mx, My, Mn: Math.hypot(Mx, My), Pn: Cc + Ps, eps: e1, phi: phiOf(S, e1) };
  }
  const tens = (S, be) => ({ be, c: 0, a: 0, A: 0, X: 0, Y: 0, Cc: 0, Ps: -S.Tn, Mx: 0, My: 0, Mn: 0, Pn: -S.Tn, eps: 0.1, phi: S.ft }), comp = (S, be) => ({ be, c: Infinity, a: 2 * reach(S, be), A: S.Ag, X: 0, Y: 0, Cc: S.a1 * S.fc * S.Ag, Ps: S.P0 - S.a1 * S.fc * S.Ag, Mx: 0, My: 0, Mn: 0, Pn: S.P0, eps: -ECU, phi: S.fcc });
  /* the curve of one angle, from pure compression to pure tension */
  function curve(S, be, set, N) {
    N = N || 120; const k = `${be.toFixed(6)}|${set || 0}|${N}`; if (S.K.has(k)) return S.K.get(k); const H = 2 * reach(S, be), o = [comp(S, be)]; [30, 8, 4].forEach(f => o.push(point(S, be, f * H, set))); for (let i = 0; i <= N; i++) o.push(point(S, be, H * Math.pow(10, 0.4 - 2.4 * i / N), set)); o.push(tens(S, be)); if (be % 5 === 0) { if (S.K.size > 4000) S.K.clear(); S.K.set(k, o); } return o;
  }
  function atSet(S, be, Pu, px, set, N) {
    const f = p => px || p.phi, C = curve(S, be, set, N), tol = 1e-7 * S.P0; let best = null;
    for (let i = 1; i < C.length; i++) {
      let p = C[i - 1], q = C[i], a = f(p) * p.Pn - Pu, b = f(q) * q.Pn - Pu; if (a * b > 0 || a === b) continue; let g;
      if (!isFinite(p.c) || q.c === 0) { const t = a / (a - b); g = Object.assign({}, isFinite(p.c) ? p : q); ['Cc', 'Ps', 'Mx', 'My', 'Pn', 'phi', 'eps'].forEach(k => { g[k] = p[k] + t * (q[k] - p[k]); }); g.Mn = Math.hypot(g.Mx, g.My); }   // on the line to pure compression or pure tension
      else { g = Math.abs(a) < Math.abs(b) ? p : q; let e = Math.min(Math.abs(a), Math.abs(b)); for (let j = 0, side = 0; j < 40 && e > tol && p.c - q.c > 1e-9 * p.c; j++) { const t = j % 5 === 4 ? 0.5 : clamp(a / (a - b), 0.001, 0.999), m = point(S, be, p.c + t * (q.c - p.c), set), v = f(m) * m.Pn - Pu; g = m; e = Math.abs(v); if (v * a > 0) { p = m; if (side === 1) b /= 2; a = v; side = 1; } else { q = m; if (side === 2) a /= 2; b = v; side = 2; } } }
      const m = f(g) * g.Mn; if (!best || m < best.M) best = { M: m, p: g, be, c: g.c, set: set || 0 };
    } return best;
  }
  const phiMax = (S, px) => (px || S.fcc) * S.Pmax;
  function at(S, be, Pu, px, N) { if (Pu > phiMax(S, px) * (1 + 1e-9) || Pu < -(px || S.ft) * S.Tn * (1 + 1e-9)) return { M: 0, be, c: 0, p: null, set: 0, over: true }; if (!S.round) return atSet(S, be, Pu, px, 0, N) || { M: 0, be, c: 0, p: null, set: 0, over: true }; const a = atSet(S, 0, Pu, px, 0, N), b = atSet(S, 0, Pu, px, 1, N); return (a && b ? (a.M <= b.M ? a : b) : a || b) || { M: 0, be, c: 0, p: null, set: 0, over: true }; }
  /* the nominal strength with no resistance factor; a round section with the bars turned the way that gives the most (the moment that a hinge can develop) */
  function most(S, be, Pn) { const a = atSet(S, be, Pn, 1, 0), b = S.round ? atSet(S, be, Pn, 1, 1) : null; return a && b ? (b.M > a.M ? b : a) : a; }
  const GRID = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90], dir = g => Math.atan2(g.p ? g.p.My : 0, g.p ? g.p.Mx : 0) / RAD;
  /* the contour of (phi M_nx, phi M_ny) at an axial load, one quadrant; the section is symmetric about both axes */
  function contour(S, Pu, px) { const k = `t${Pu.toFixed(3)}|${px || 0}`; if (S.K.has(k)) return S.K.get(k); const o = S.round ? [at(S, 0, Pu, px)] : GRID.map(b => at(S, b, Pu, px, 48)); S.K.set(k, o); return o; }
  function capacity(S, Pu, Mx, My, px) { const k = `c${Pu}|${Mx}|${My}|${px || 0}`; if (S.K.has(k)) return S.K.get(k); const v = solve(S, Pu, Mx, My, px); S.K.set(k, v); return v; }
  function solve(S, Pu, Mx, My, px) {
    Mx = Math.abs(Mx); My = Math.abs(My); const Mu = Math.hypot(Mx, My), al = Mu > 0 ? Math.atan2(My, Mx) / RAD : 0, done = g => Object.assign({}, g, { Mu, al, ratio: g.over || !(g.M > 0) ? (Mu > 1e-9 || g.over ? Infinity : 0) : Mu / g.M });
    if (S.round || al < 1e-6) return done(at(S, 0, Pu, px)); if (al > 90 - 1e-6) return done(at(S, 90, Pu, px)); const C = contour(S, Pu, px); if (C[0].over) return done(C[0]);
    let best = null; for (let i = 1; i < C.length; i++) {
      let p = C[i - 1], q = C[i], a = (i === 1 ? 0 : dir(p)) - al, b = (i === C.length - 1 ? 90 : dir(q)) - al; if (a * b > 0) continue; let g = Math.abs(a) < Math.abs(b) ? p : q; for (let j = 0, side = 0; j < 40 && Math.abs(dir(g) - al) > 1e-4 && q.be - p.be > 1e-7; j++) { let t = j % 4 === 3 || a === b ? 0.5 : clamp(a / (a - b), 0.02, 0.98); g = at(S, p.be + t * (q.be - p.be), Pu, px, 48); const v = dir(g) - al; if (v * a > 0) { p = g; if (side === 1) b /= 2; a = v; side = 1; } else { q = g; if (side === 2) a /= 2; b = v; side = 2; } }
      if (!best || g.M < best.M) best = g;
    } return done(best || C[0]);
  }
  /* control points of the nominal and factored curves (bending about one axis): the depth c at a strain in the outermost bar, and at an axial load */
  function controls(S, axis) {
    const be = axis === 'y' ? 90 : 0, set = 0, H = 2 * reach(S, be), B = S.sets[set], dm = Math.max(...B.map(p => reach(S, be) - (axis === 'y' ? p.x : p.y))), cOf = e => ECU * dm / (ECU + e), atP = v => { let lo = H * 1e-3, hi = H * 50; for (let i = 0; i < 90; i++) { const m = Math.sqrt(lo * hi); point(S, be, m, set).Pn < v ? lo = m : hi = m; } return point(S, be, Math.sqrt(lo * hi), set); }, ey = S.fy / Es, o = [];
    const add = (t, p, cap) => o.push({ t, c: p.c, dt: dm, eps: p.eps, phi: p.phi, Pn: p.Pn, Mn: p.Mn, fP: p.phi * (cap == null ? p.Pn : Math.min(p.Pn, S.Pmax)), fM: p.phi * p.Mn });
    add('Maximum compression', comp(S, be), 1); add(`Largest axial load, ${S.k.toFixed(2)}P_o`, atP(S.Pmax), 1); add('Outermost bars without stress', point(S, be, dm, set)); add('Outermost bars at 0.5f_y in tension', point(S, be, cOf(0.5 * ey), set)); add('Balanced, bars at f_y', point(S, be, cOf(ey), set)); add(`Tension-controlled, strain ${S.tl.toFixed(4)}`, point(S, be, cOf(S.tl), set)); add('Pure bending', atP(0)); add('Maximum tension', tens(S, be)); return o;
  }
  window.CCSection = { Es, ECU, Ec, beta1, alpha1, lims, of, point, curve, at, most, capacity, contour, controls, phiMax, phiOf, reach, block, layout };
})();
