/* apps/steel-connection/engine/groups.js — eccentrically loaded bolt and weld groups (window.SCGroups). No DOM, no units of its own.
   Instantaneous center of rotation (IC) method, as AISC Manual 15th Ed. Part 7 (bolts) and Part 8 (welds) describe it:
     bolts  R = Rult (1 - e^(-10 Δ))^0.55, the farthest bolt at Δ = 0.34 in, the others in proportion to their distance from the IC;
     welds  each element fw = 0.60 FEXX (1 + 0.50 sin^1.5 θ) [p (1.9 - 0.9 p)]^0.3, p = Δ/Δm, Δm = 0.209 (θ + 2)^-0.32 w,
            Δu = 1.087 (θ + 6)^-0.65 w <= 0.17 w (θ in degrees); the element with the least Δu/r reaches its Δu first.
   bolts(pts, Fx, Fy, M) -> C: the group carries C bolts' shear strength in the direction (Fx, Fy) with the moment M (about the centroid) that
     goes with it. pts: [[x, y]…]; only the proportions of Fx, Fy and M matter.
   boltShares(…) -> { C, f: [{ x, y, r }] }: also the direction of the load on each bolt (a unit vector) and its share r of a bolt's strength.
   boltsMoment(pts) -> C': the pure moment the group carries per bolt strength (in).
   welds(segs, Fx, Fy, M) -> C: nominal strength in kips per sixteenth of an inch of leg, E70 (FEXX = 70 ksi), of the lines segs [[x1, y1, x2, y2]…].
   elastic(pts, Fx, Fy, M) -> the largest force on a bolt by the elastic vector method. */
(function () {
  'use strict';
  const hyp = Math.hypot;
  /* solve(force, F, M0, J, n): the IC (x, y) from the centroid at which the element forces balance the load. force(x, y) -> { X, Y, T, k }:
     the resisting forces and their moment about the IC. Newton on (across, moment), from the elastic IC; the step is halved until it helps. */
  function solve(force, ux, uy, e, J, n) {
    /* the load P (ux, uy) acts with moment P e about the centroid (counterclockwise +). residual at an IC (x, y): the resisting force along the load is
       P; across the load it is zero; the moment about the centroid is P e */
    const res = (x, y) => { const q = force(x, y), P = -(q.X * ux + q.Y * uy), across = -(q.X * -uy + q.Y * ux), Mc = -(q.T + x * q.Y - y * q.X); return [across, (Mc - P * e) / Math.max(1, Math.abs(e)), P]; };
    const r0 = J / (n * e);   // elastic: distance from the centroid to the IC, on the side away from the load
    /* rotation counterclockwise about (x, y) moves the centroid by ω(y, -x): it must be along (ux, uy) */
    let x = -uy * r0, y = ux * r0, f = res(x, y), it = 0;
    const N = v => hyp(v[0], v[1]) / Math.max(1e-9, Math.abs(v[2]) + 1e-9);
    for (; it < 80 && N(f) > 1e-10; it++) {
      const h = 1e-5 * Math.max(1, hyp(x, y)), a = res(x + h, y), b = res(x, y + h);
      const j11 = (a[0] - f[0]) / h, j12 = (b[0] - f[0]) / h, j21 = (a[1] - f[1]) / h, j22 = (b[1] - f[1]) / h, D = j11 * j22 - j12 * j21;
      if (!isFinite(D) || Math.abs(D) < 1e-300) break;
      const dx = -(j22 * f[0] - j12 * f[1]) / D, dy = -(-j21 * f[0] + j11 * f[1]) / D; let t = 1, g = null, k = 0;
      for (; k < 40; k++, t /= 2) { g = res(x + t * dx, y + t * dy); if (g[2] > 0 && hyp(g[0], g[1]) < hyp(f[0], f[1])) break; }
      if (k === 40) break; x += t * dx; y += t * dy; f = g;
    }
    return { P: f[2], x, y, res: N(f), it };
  }
  function center(pts) { const n = pts.length, x = pts.reduce((s, p) => s + p[0], 0) / n, y = pts.reduce((s, p) => s + p[1], 0) / n; return pts.map(p => [p[0] - x, p[1] - y]); }
  const RB = d => Math.pow(1 - Math.exp(-10 * d), 0.55), RMAX = RB(0.34);
  const bolts = (pts, Fx, Fy, M) => boltShares(pts, Fx, Fy, M).C;
  function boltShares(pts, Fx, Fy, M) {
    const q = center(pts), n = q.length, F = hyp(Fx, Fy), J = q.reduce((s, p) => s + p[0] * p[0] + p[1] * p[1], 0); if (!(F > 0)) return { C: 0, f: [] };
    const e = M / F; if (Math.abs(e) < 1e-6 || J < 1e-12) return Math.abs(e) < 1e-6 ? { C: n, f: q.map(() => ({ x: Fx / F, y: Fy / F, r: 1 })) } : { C: 0, f: [] };
    const s = e < 0 ? -1 : 1, Q = s < 0 ? q.map(p => [-p[0], p[1]]) : q, ux = s < 0 ? -Fx / F : Fx / F, uy = Fy / F;   // a negative moment: the mirror image
    /* the group turns with the load: the element forces on the plate oppose it. ω counterclockwise: displacement (-ry, rx) */
    const force = (x, y) => { let rm = 0; const d = Q.map(p => { const a = p[0] - x, b = p[1] - y, r = hyp(a, b); if (r > rm) rm = r; return [a, b, r]; }); let X = 0, Y = 0, T = 0; d.forEach(([a, b, r]) => { if (r < 1e-12) return; const R = RB(0.34 * r / rm) / RMAX; X += R * b / r; Y -= R * a / r; T -= R * r; }); return { X, Y, T }; };
    const o = solve(force, ux, uy, Math.abs(e), J, n); 
    if (!(o.res < 1e-6)) { const m = elastic(q, Fx, Fy, M); return { C: F / m, f: q.map(p => { const a = Fx / n - M * p[1] / J, b = Fy / n + M * p[0] / J, r = hyp(a, b); return { x: a / r, y: b / r, r: r / m }; }) }; }   // not converged: the elastic vector method
    const rm = Math.max(...Q.map(p => hyp(p[0] - o.x, p[1] - o.y))); return { C: Math.min(n, o.P * RMAX), f: Q.map(p => { const a = p[0] - o.x, b = p[1] - o.y, r = hyp(a, b) || 1e-9; return { x: s * -b / r, y: a / r, r: RB(0.34 * r / rm) }; }) };
  }
  function boltsMoment(pts) { const q = center(pts), r = q.map(p => hyp(p[0], p[1])), m = Math.max(...r); return r.reduce((s, v) => s + (v > 0 ? v * RB(0.34 * v / m) : 0), 0); }
  function elastic(pts, Fx, Fy, M) { const q = center(pts), n = q.length, J = q.reduce((s, p) => s + p[0] * p[0] + p[1] * p[1], 0); return Math.max(...q.map(p => hyp(Fx / n - (J > 0 ? M * p[1] / J : 0), Fy / n + (J > 0 ? M * p[0] / J : 0)))); }

  function weldElements(segs) {
    const el = []; let L = 0; segs.forEach(s => { const l = hyp(s[2] - s[0], s[3] - s[1]); L += l; }); if (!(L > 0)) return null;
    segs.forEach(s => { const l = hyp(s[2] - s[0], s[3] - s[1]); if (!(l > 0)) return; const k = Math.max(4, Math.round(120 * l / L)), ux = (s[2] - s[0]) / l, uy = (s[3] - s[1]) / l; for (let i = 0; i < k; i++) { const t = (i + 0.5) * l / k; el.push({ x: s[0] + ux * t, y: s[1] + uy * t, l: l / k, ux, uy }); } });
    const cx = el.reduce((a, q) => a + q.x * q.l, 0) / L, cy = el.reduce((a, q) => a + q.y * q.l, 0) / L; el.forEach(q => { q.x -= cx; q.y -= cy; }); return { el, L, cx, cy };
  }
  const F16 = 0.60 * 70 * Math.SQRT1_2 / 16;   // kips per in of weld and per sixteenth of leg, E70
  function welds(segs, Fx, Fy, M) {
    const W = weldElements(segs), F = hyp(Fx, Fy); if (!W || !(F > 0)) return 0; const e = M / F, s = e < 0 ? -1 : 1;
    const el = s < 0 ? W.el.map(q => ({ x: -q.x, y: q.y, l: q.l, ux: -q.ux, uy: q.uy })) : W.el, ux = s < 0 ? -Fx / F : Fx / F, uy = Fy / F;
    const J = el.reduce((a, q) => a + q.l * (q.x * q.x + q.y * q.y), 0);
    const dm = t => 0.209 * Math.pow(t + 2, -0.32), du = t => Math.min(0.17, 1.087 * Math.pow(t + 6, -0.65)), fp = p => (p <= 0 ? 0 : Math.pow(Math.max(0, p * (1.9 - 0.9 * p)), 0.3));
    const force = (x, y) => {
      let cr = Infinity; const d = el.map(q => { const a = q.x - x, b = q.y - y, r = Math.max(1e-9, hyp(a, b)), fx = -b / r, fy = a / r, c = Math.min(1, Math.abs(fx * q.ux + fy * q.uy)), th = Math.acos(c) * 180 / Math.PI, k = du(th) / r; if (k < cr) cr = k; return { a, b, r, th, l: q.l }; });
      let X = 0, Y = 0, T = 0; d.forEach(q => { const p = q.r * cr / dm(q.th), R = q.l * (1 + 0.5 * Math.pow(Math.sin(q.th * Math.PI / 180), 1.5)) * fp(p); X += R * q.b / q.r; Y -= R * q.a / q.r; T -= R * q.r; }); return { X, Y, T };
    };
    if (Math.abs(e) < 1e-6) {   // load through the centroid: every element moves alike in the direction of the load
      let cr = Infinity; const d = el.map(q => { const c = Math.min(1, Math.abs(ux * q.ux + uy * q.uy)), th = Math.acos(c) * 180 / Math.PI; cr = Math.min(cr, du(th)); return { th, l: q.l }; });
      const at = u => d.reduce((a, q) => a + q.l * (1 + 0.5 * Math.pow(Math.sin(q.th * Math.PI / 180), 1.5)) * fp(u / dm(q.th)), 0); let m = 0; for (let i = 1; i <= 200; i++) m = Math.max(m, at(cr * i / 200)); return F16 * m;   // the most it carries on the way to the first fracture (one straight line: Eq. J2-5)
    }
    const o = solve(force, ux, uy, Math.abs(e), J, W.L); if (o.res < 1e-6) return F16 * o.P;
    /* not converged: the elastic vector method, lower than the IC method */
    return F16 * F / Math.max(...el.map(q => hyp(Math.abs(Fx) / W.L + Math.abs(M * q.y / J), Math.abs(Fy) / W.L + Math.abs(M * q.x / J))));
  }
  /* elasticWeld(segs, Fx, Fy, M): the largest force per inch by the elastic vector method (kip/in) */
  function elasticWeld(segs, Fx, Fy, M) { const W = weldElements(segs), J = segs.reduce((a, s) => { const l = hyp(s[2] - s[0], s[3] - s[1]), mx = (s[0] + s[2]) / 2 - W.cx, my = (s[1] + s[3]) / 2 - W.cy; return a + l * l * l / 12 + l * (mx * mx + my * my); }, 0); const P = []; segs.forEach(s => P.push([s[0] - W.cx, s[1] - W.cy], [s[2] - W.cx, s[3] - W.cy])); return { f: Math.max(...P.map(p => hyp(Fx / W.L - M * p[1] / J, Fy / W.L + M * p[0] / J))), J, L: W.L, cx: W.cx, cy: W.cy }; }
  window.SCGroups = { bolts, boltShares, boltsMoment, elastic, welds, elasticWeld, F16, RMAX };
})();
