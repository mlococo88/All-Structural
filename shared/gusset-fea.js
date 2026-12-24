/* shared/gusset-fea.js — shell finite element analysis of a gusseted truss joint up to failure (window.SharedGussetFea).
   Classic script, no DOM, no state, no storage. Needs shared/plate-fea.js loaded first (element geometry, sparse ordering). Created
   2026-12-24 (GPFEA) for Gusset Plate Rating.html. Runs in the page, in a Web Worker (workerSource()) and in Node
   (tests/engine/gusset-fea.test.mjs).

   WHAT IS MODELLED (after the modelling rules in MBE 4th Ed. C6A.6.12.6.11)
   - Gusset plates: one flat shell mesh per face of the joint, 4-node elements at the mid-surface. Large deflection (von Karman) from an
     initially bowed shape; membrane, bending and transverse shear (MITC4 of plate-fea.js) with 8 internal modes per element, condensed:
     4 in-plane bending modes (QM6) and 4 rotation modes with their mean shear only (they let the moment vary along the element, so a
     yield line at a fastened edge is placed at the edge). Plies of a face act together in plane and bend separately (no friction).
   - Plate steel: von Mises, isotropic hardening along a given piecewise linear curve (stress against plastic strain), associated flow,
     zero stress across the thickness; 4 points per element, 7 through each ply. Reduced thickness by zones; a zone thinner than 1 % of
     its ply is a hole (1e-4 of the stiffness, elastic). Fastener holes are NOT modelled: rupture of the net section, block shear and
     bearing at a hole are not found by this analysis and stay with the hand checks.
   - Members: elastic beams on the member axis with P-delta, from their first fastener to the length L, one node per fastener row. The far
     end is held sideways and against twist (or as given), free to rotate, and loaded along the member. The two pieces of a continuous
     chord are one beam through the work point; splice plates of a cut chord are springs with a yield force. The work point is
     held across the chord, in the plane of the plates (by the other panels of the truss) and out of it, and against twist (floor system,
     bracing); every other member can sway out of plane. Without a first bow (imp) for a member in compression the load found is that of the
     fork, far too high for real plates: the caller gives one for every web member in compression, and other patterns (sides) as more cases.
   - Fasteners: each hole is one spring per face between the plate (mean over a circle of 0.56 diameters radius) and the member:
     R = Ru (1 - exp(-10 d))^0.55, d in inches, in the direction of the slip (Crawford & Kulak 1971; the curve of the AISC eccentric bolt
     group tables), straight below 0.002 in, flat after 0.34 in; stiff linear springs out of plane (kz) and against rotation of the plate (kr).
   - Loss of thickness is taken evenly from both sides of a ply (no eccentricity). Splice plates (links): y is measured along the direction of
     member i turned by +90 degrees.
   - Not modelled: contact of the plate with the member side plates, friction, residual stress, fracture.
   - results members[i].P is the force the plates take from the fasteners of the member; in a continuous chord that is not the chord force.

   SIGNS: x, y in the plane of the plate, origin at the work point; z out of plane. Member force + tension. UNITS: in, kip, ksi.

   API (window.SharedGussetFea)
   run(job, on)   -> all cases of a job on one mesh, each loaded to failure (see runSteps); on(progress) after every load step
   runSteps(job)  the same as a generator, to run it in slices on the page
   build(model)   -> prepared model; imperfection(S, list); path(S, stages, opt) one load path (generator); linear(S, F); results(S, state)
   workerSource() text of a worker script: { id, job } -> { id, p } (progress), then { id, out } or { id, error } */
(function (root) {
  'use strict';
  const factory = function (PF) {
    const { quad, symbolic, place } = PF._, S23 = Math.sqrt(2 / 3), S32 = Math.sqrt(1.5);
    /* ------------------------------------------------ mesh */
    const crs2 = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const area2 = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - a[1] * b[0]; } return s / 2; };
    const inPoly = (p, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    const segDist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
    const polyDist = (p, P) => { let m = Infinity; for (let i = 0; i < P.length; i++) m = Math.min(m, segDist(p, P[i], P[(i + 1) % P.length])); return m; };
    /* scaled Jacobian of a quad: the smallest sine of its corners (<= 0: not convex) */
    const quality = X => { let q = 1; for (let i = 0; i < 4; i++) { const a = X[i], b = X[(i + 1) % 4], d = X[(i + 3) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(d[0] - a[0], d[1] - a[1]); q = Math.min(q, l > 0 ? crs2(a, b, d) / l : -1); } return q; };
    function delaunay(pts) {   /* Bowyer-Watson; points = [[x, y]]; -> triangles, counter-clockwise */
      const n = pts.length, xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), D = 20 * Math.max(x1 - x0, y1 - y0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      const P = pts.concat([[cx - D, cy - D], [cx + D, cy - D], [cx, cy + D]]);
      const mk = (a, b, c) => { const [ax, ay] = P[a], bx = P[b][0] - ax, by = P[b][1] - ay, dx = P[c][0] - ax, dy = P[c][1] - ay, d = 2 * (bx * dy - by * dx), b2 = bx * bx + by * by, d2 = dx * dx + dy * dy, ux = (dy * b2 - by * d2) / d, uy = (bx * d2 - dx * b2) / d; return { v: [a, b, c], x: ax + ux, y: ay + uy, r: ux * ux + uy * uy }; };
      let T = [mk(n, n + 1, n + 2)];
      for (let i = 0; i < n; i++) { const [x, y] = P[i], ed = new Map(), keep = [];
        for (const t of T) { const dx = x - t.x, dy = y - t.y; if (dx * dx + dy * dy < t.r * (1 - 1e-9)) for (let k = 0; k < 3; k++) { const a = t.v[k], b = t.v[(k + 1) % 3], key = a < b ? a * 1e6 + b : b * 1e6 + a; if (ed.has(key)) ed.set(key, null); else ed.set(key, [a, b]); } else keep.push(t); }
        for (const e of ed.values()) if (e && Math.abs(crs2(P[e[0]], P[e[1]], P[i])) > 1e-12) keep.push(mk(e[0], e[1], i)); T = keep; }
      return T.map(t => t.v).filter(v => v.every(i => i < n)).map(v => crs2(P[v[0]], P[v[1]], P[v[2]]) > 0 ? v : [v[0], v[2], v[1]]);
    }
    /* all-quad mesh of a polygon. size(x, y) = element size wanted. Triangles of twice the size (Delaunay on a graded square lattice), joined in pairs
       to quads, then every quad cut in 4 and every triangle left in 3; interior nodes smoothed. */
    function polyMesh(poly, size, cut) {
      let P = poly.map(p => p.slice()); if (area2(P) < 0) P.reverse(); P = P.filter((p, i) => Math.hypot(p[0] - P[(i + 1) % P.length][0], p[1] - P[(i + 1) % P.length][1]) > 1e-6);
      const A = area2(P), H = p => 2 * size(p[0], p[1]) * (cut || 1), pts = [];
      for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), M = 100, c = [0], at = s => [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s]; for (let k = 0; k < M; k++) c.push(c[k] + L / M / H(at((k + 0.5) / M)));
        const n = Math.max(1, Math.round(c[M])); pts.push(a.slice()); let k = 0; for (let j = 1; j < n; j++) { const q = c[M] * j / n; while (c[k + 1] < q) k++; pts.push(at((k + (q - c[k]) / (c[k + 1] - c[k])) / M)); } }
      const nb = pts.length, xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), W = Math.max(...xs) - x0, Ht = Math.max(...ys) - y0; let hm = 0; pts.forEach(p => { hm = Math.max(hm, H(p)); });
      const big = Math.max(hm, H([x0 + W / 2, y0 + Ht / 2])), nx = Math.max(1, Math.round(W / big)), ny = Math.max(1, Math.round(Ht / big)), dx = W / nx, dy = Ht / ny;
      const add = (x, y, a, b) => { const c = [x + a / 2, y + b / 2], h = H(c); if (Math.max(a, b) > 1.42 * h) { for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) add(x + i * a / 2, y + j * b / 2, a / 2, b / 2); return; } if (inPoly(c, P) && polyDist(c, P) > 0.5 * h) pts.push(c); };
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) add(x0 + i * dx, y0 + j * dy, dx, dy);
      const tri = delaunay(pts).filter(t => inPoly([0, 1].map(k => (pts[t[0]][k] + pts[t[1]][k] + pts[t[2]][k]) / 3), P));
      const got = tri.reduce((s, t) => s + crs2(pts[t[0]], pts[t[1]], pts[t[2]]) / 2, 0);
      if (Math.abs(got - A) > 1e-6 * A) { if ((cut || 1) < 0.1) throw new Error('the plate outline could not be meshed (area ' + got.toFixed(2) + ' of ' + A.toFixed(2) + ')'); return polyMesh(poly, size, (cut || 1) * 0.7); }
      /* join pairs, best first */
      const ek = (a, b) => a < b ? a * 1e6 + b : b * 1e6 + a, E = new Map(); tri.forEach((t, i) => { for (let k = 0; k < 3; k++) { const q = ek(t[k], t[(k + 1) % 3]); if (!E.has(q)) E.set(q, []); E.get(q).push([i, k]); } });
      const cand = []; for (const l of E.values()) if (l.length === 2) { const [[i, k], [j, m]] = l, a = tri[i], q = [a[k], tri[j][(m + 2) % 3], a[(k + 1) % 3], a[(k + 2) % 3]], v = quality(q.map(n => pts[n])); if (v > 0.35) cand.push([v, i, j, q]); }
      cand.sort((a, b) => b[0] - a[0]); const used = new Uint8Array(tri.length), faces = []; for (const [, i, j, q] of cand) if (!used[i] && !used[j]) { used[i] = used[j] = 1; faces.push(q); } tri.forEach((t, i) => { if (!used[i]) faces.push(t); });
      /* cut */
      const xy = pts.map(p => p.slice()), mid = new Map(), el = [], fixed = new Uint8Array(xy.length + 1e5).fill(0); for (let i = 0; i < nb; i++) fixed[i] = 1;
      const M = (a, b) => { const q = ek(a, b); if (!mid.has(q)) { mid.set(q, xy.length); if (E.get(q).length === 1) fixed[xy.length] = 1; xy.push([(xy[a][0] + xy[b][0]) / 2, (xy[a][1] + xy[b][1]) / 2]); } return mid.get(q); };
      for (const f of faces) { const c = xy.length, n = f.length; xy.push([0, 1].map(k => f.reduce((s, i) => s + xy[i][k], 0) / n)); const m = f.map((a, i) => M(a, f[(i + 1) % n])); f.forEach((a, i) => el.push([a, m[i], c, m[(i + n - 1) % n]])); }
      /* smooth */
      const near = xy.map(() => new Set()), of = xy.map(() => []); el.forEach((e, k) => e.forEach((n, i) => { near[n].add(e[(i + 1) % 4]); near[n].add(e[(i + 3) % 4]); of[n].push(k); })); const q = k => quality(el[k].map(n => xy[n]));
      for (let it = 0; it < 12; it++) for (let n = 0; n < xy.length; n++) if (!fixed[n]) { const o = xy[n], l = [...near[n]], b = Math.min(...of[n].map(q)); xy[n] = [0, 1].map(k => 0.3 * o[k] + 0.7 * l.reduce((s, i) => s + xy[i][k], 0) / l.length); if (Math.min(...of[n].map(q)) < Math.min(b, 0.6)) xy[n] = o; }
      let qm = 1; el.forEach((e, k) => { qm = Math.min(qm, q(k)); });
      return { xy, el, quality: qm, area: A };
    }
    /* 7 points through a ply: two 4-point Gauss-Lobatto rules (faces and middle are points); z in units of t/2, weights sum to 2 */
    const LZ = [], LW = []; { const r = Math.sqrt(0.2), x = [-1, -r, r, 1], w = [1 / 6, 5 / 6, 5 / 6, 1 / 6]; for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) { if (i === 0 && k) { LW[LW.length - 1] += w[0] / 2; continue; } LZ.push(-0.5 + k + x[i] / 2); LW.push(w[i] / 2); } }
    const G2 = 1 / Math.sqrt(3), GP = [[-G2, -G2], [G2, -G2], [G2, G2], [-G2, G2]], NL = LZ.length, NS = 6;
    /* ------------------------------------------------ LDL^T, indefinite allowed (no pivoting), signs in s.sg */
    function pldl(F, n, p, sg) {
      let j = 0;
      for (; j + 3 < p; j += 4) {
        const c0 = j * n, c1 = c0 + n, c2 = c1 + n, c3 = c2 + n;
        for (let q = 0; q < 4; q++) { const cq = c0 + q * n; for (let r = 0; r < q; r++) { const cr = c0 + r * n, f = F[cr + j + q] * sg[j + r]; if (f) for (let i = j + q; i < n; i++) F[cq + i] -= f * F[cr + i]; }
          let d = F[cq + j + q]; if (d !== d) return false; const g = d < 0 ? -1 : 1; sg[j + q] = g; d = Math.max(Math.abs(d), 1e-9); const s = g / Math.sqrt(d); for (let i = j + q; i < n; i++) F[cq + i] *= s; F[cq + j + q] = Math.sqrt(d); }
        const g0 = sg[j], g1 = sg[j + 1], g2 = sg[j + 2], g3 = sg[j + 3]; let k = j + 4;
        for (; k + 1 < n; k += 2) { const ck = k * n, cl = ck + n, a0 = g0 * F[c0 + k], a1 = g1 * F[c1 + k], a2 = g2 * F[c2 + k], a3 = g3 * F[c3 + k], b0 = g0 * F[c0 + k + 1], b1 = g1 * F[c1 + k + 1], b2 = g2 * F[c2 + k + 1], b3 = g3 * F[c3 + k + 1];
          F[ck + k] -= a0 * F[c0 + k] + a1 * F[c1 + k] + a2 * F[c2 + k] + a3 * F[c3 + k];
          for (let i = k + 1; i < n; i++) { const x0 = F[c0 + i], x1 = F[c1 + i], x2 = F[c2 + i], x3 = F[c3 + i]; F[ck + i] -= a0 * x0 + a1 * x1 + a2 * x2 + a3 * x3; F[cl + i] -= b0 * x0 + b1 * x1 + b2 * x2 + b3 * x3; } }
        if (k < n) { const ck = k * n; F[ck + k] -= g0 * F[c0 + k] ** 2 + g1 * F[c1 + k] ** 2 + g2 * F[c2 + k] ** 2 + g3 * F[c3 + k] ** 2; }
      }
      for (; j < p; j++) { const c0 = j * n; let d = F[c0 + j]; if (d !== d) return false; const g = d < 0 ? -1 : 1; sg[j] = g; d = Math.max(Math.abs(d), 1e-9); const s = g / Math.sqrt(d); for (let i = j; i < n; i++) F[c0 + i] *= s; F[c0 + j] = Math.sqrt(d);
        for (let k = j + 1; k < n; k++) { const a = g * F[c0 + k], ck = k * n; if (a) for (let i = k; i < n; i++) F[ck + i] -= a * F[c0 + i]; } }
      return true;
    }
    /* column convention: A = L·S·L^T, L[j][j] = sqrt|d|, L[i][j] = g·a_ij/sqrt|d| (so A_ij = sum L_ij g_j L_jj ...) */
    function factorize(sym, by, diag) {
      const F = sym.work || (sym.work = new Float64Array(sym.maxF * sym.maxF)); sym.neg = 0;
      for (const s of sym.nodes) {
        const n = s.nf; F.fill(0, 0, n * n);
        for (const it of by[s.k]) { const { pos, K, m } = it, o = it.off || 0; for (let a = 0; a < m; a++) { const ia = pos[a]; if (ia < 0) continue; const ra = o + a * m; for (let b = 0; b <= a; b++) { const ib = pos[b]; if (ib < 0) continue; const v = K[ra + b]; if (ia >= ib) F[ib * n + ia] += v; else F[ia * n + ib] += v; } } }
        for (const c of s.kids) { const r = c.rel, nb = c.nb, U = c.U; for (let j = 0; j < nb; j++) { const cj = r[j] * n, uj = j * nb; for (let i = j; i < nb; i++) F[cj + r[i]] += U[uj + i]; } }
        for (let i = 0; i < s.np; i++) F[i * n + i] += diag[s.idx[i]];
        const sg = s.sg || (s.sg = new Float64Array(s.np)); if (!pldl(F, n, s.np, sg)) return false; for (let i = 0; i < s.np; i++) if (sg[i] < 0) sym.neg++;
        const L = s.L || (s.L = new Float64Array(s.np * n)); L.set(F.subarray(0, s.np * n));
        const nb = s.nb; if (nb) { const U = s.U || (s.U = new Float64Array(nb * nb)); for (let j = 0; j < nb; j++) { const cj = (s.np + j) * n + s.np; for (let i = j; i < nb; i++) U[j * nb + i] = F[cj + i]; } }
      }
      return true;
    }
    function solveLDL(sym, x) {
      for (const s of sym.nodes) { const n = s.nf, L = s.L, id = s.idx; for (let j = 0; j < s.np; j++) { const c = j * n, v = x[id[j]] /= L[c + j]; if (v) for (let i = j + 1; i < n; i++) x[id[i]] -= L[c + i] * v; } }
      for (const s of sym.nodes) for (let j = 0; j < s.np; j++) x[s.idx[j]] *= s.sg[j];
      for (let k = sym.nodes.length - 1; k >= 0; k--) { const s = sym.nodes[k], n = s.nf, L = s.L, id = s.idx; for (let j = s.np - 1; j >= 0; j--) { const c = j * n; let v = x[id[j]]; for (let i = j + 1; i < n; i++) v -= L[c + i] * x[id[i]]; x[id[j]] = v / L[c + j]; } }
    }
    /* ------------------------------------------------ steel: yield stress against plastic strain, piecewise linear [[ep, s], ...] */
    function material(E, nu, curve) { const n = curve.length, e = curve.map(c => c[0]), s = curve.map(c => c[1]), h = []; for (let i = 0; i + 1 < n; i++) h.push((s[i + 1] - s[i]) / (e[i + 1] - e[i])); h.push(E * 1e-5);
      return { E, nu, Fy: s[0], e, s, h, n, c1: E / (1 - nu * nu), c2: nu * E / (1 - nu * nu), G: E / 2 / (1 + nu), Gt: 5 / 12 * E / (1 + nu), kp: E / 3 / (1 - nu), km: E / (1 + nu), kt: 5 / 6 * E / (1 + nu) }; }
    const RM = { s0: 0, s1: 0, s2: 0, s3: 0, s4: 0, x11: 0, x12: 0, x33: 0, x44: 0, n0: 0, n1: 0, n2: 0, n3: 0, n4: 0, den: 0, p0: 0, p1: 0, p2: 0, p3: 0, p4: 0, eb: 0 };
    function ret(mt, e0, e1, e2, e3, e4, p0, p1, p2, p3, p4, eb) {
      const { c1, c2, G, Gt, kp, km, kt } = mt, d0 = e0 - p0, d1 = e1 - p1, o = RM; let i = 0; while (i + 1 < mt.n && eb >= mt.e[i + 1]) i++;
      const t0 = c1 * d0 + c2 * d1, t1 = c2 * d0 + c1 * d1, t2 = G * (e2 - p2), t3 = Gt * (e3 - p3), t4 = Gt * (e4 - p4), sy0 = mt.s[i] + mt.h[i] * (eb - mt.e[i]);
      const sp = t0 + t1, sm = t0 - t1, a = sp * sp / 6, b = sm * sm / 2 + 2 * t2 * t2, c = 2 * (t3 * t3 + t4 * t4);
      if (a + b + c <= 2 / 3 * sy0 * sy0 * (1 + 1e-10)) { o.s0 = t0; o.s1 = t1; o.s2 = t2; o.s3 = t3; o.s4 = t4; o.x11 = c1; o.x12 = c2; o.x33 = G; o.x44 = Gt; o.den = 0; o.p0 = p0; o.p1 = p1; o.p2 = p2; o.p3 = p3; o.p4 = p4; o.eb = eb; return false; }
      let g = 0, fb = Math.sqrt(a + b + c), up = 1, um = 1, ut = 1, sy = sy0, H = mt.h[i], lo = 0, hi = Infinity, en = eb;
      for (let it = 0; it < 60; it++) {
        const q = 1 / fb - S32 / sy; if (Math.abs(q) * sy < 1e-13) break; if (q < 0) lo = g; else hi = g;
        const dfb = -(a * kp * up * up * up + b * km * um * um * um + c * kt * ut * ut * ut) / fb, dq = -dfb / (fb * fb) + S32 / (sy * sy) * H * S23 * (fb + g * dfb);
        let gn = g - q / dq; if (!(gn > lo) || gn >= hi) gn = hi < Infinity ? 0.5 * (lo + hi) : 2 * lo + 1e-9; if (gn === g) break;
        g = gn; up = 1 / (1 + kp * g); um = 1 / (1 + km * g); ut = 1 / (1 + kt * g); fb = Math.sqrt(a * up * up + b * um * um + c * ut * ut); en = eb + S23 * g * fb; let k = i; while (k + 1 < mt.n && en >= mt.e[k + 1]) k++; H = mt.h[k]; sy = mt.s[k] + H * (en - mt.e[k]);
      }
      const np = sp * up, nm = sm * um, s0 = 0.5 * (np + nm), s1 = 0.5 * (np - nm), s2 = t2 * um, s3 = t3 * ut, s4 = t4 * ut, P0 = (2 * s0 - s1) / 3, P1 = (2 * s1 - s0) / 3, P2 = 2 * s2, P3 = 2 * s3, P4 = 2 * s4;
      o.s0 = s0; o.s1 = s1; o.s2 = s2; o.s3 = s3; o.s4 = s4; o.p0 = p0 + g * P0; o.p1 = p1 + g * P1; o.p2 = p2 + g * P2; o.p3 = p3 + g * P3; o.p4 = p4 + g * P4; o.eb = en;
      const xp = (c1 + c2) * up, xm = km * um, x11 = 0.5 * (xp + xm), x12 = 0.5 * (xp - xm), x33 = G * um, x44 = Gt * ut;
      const n0 = x11 * P0 + x12 * P1, n1 = x12 * P0 + x11 * P1, n2 = x33 * P2, n3 = x44 * P3, n4 = x44 * P4, th = 1 - 2 / 3 * H * g, be = 2 / 3 * H * fb * fb / th;
      o.x11 = x11; o.x12 = x12; o.x33 = x33; o.x44 = x44; o.n0 = n0; o.n1 = n1; o.n2 = n2; o.n3 = n3; o.n4 = n4; o.den = 1 / (P0 * n0 + P1 * n1 + P2 * n2 + P3 * n3 + P4 * n4 + be); return true;
    }
    /* fastener: R = Ru (1 - e^(-mu s))^lam, linear below s0; flat (slope 1e-3 of the start) after smax */
    const MU = 10, LAM = 0.55, S0 = 0.002, SMAX = 0.34;
    function slipLaw(Ru, s, o) { const f = x => Ru * Math.pow(1 - Math.exp(-MU * x), LAM), k0 = f(S0) / S0; if (s <= S0) { o.sec = k0; o.tan = k0; o.R = k0 * s; return; } const x = Math.min(s, SMAX), q = 1 - Math.exp(-MU * x), R = Ru * Math.pow(q, LAM); if (s < SMAX) { o.R = R; o.tan = Ru * LAM * Math.pow(q, LAM - 1) * MU * Math.exp(-MU * x); } else { o.tan = 1e-3 * k0; o.R = R + o.tan * (s - SMAX); } o.sec = o.R / s; }

    function locate(mesh, x, y) { let best = null; for (let e = 0; e < mesh.el.length; e++) { const b = mesh.box[e], m = 1e-6; if (x < b[0] - m || x > b[1] + m || y < b[2] - m || y > b[3] + m) continue; const q0 = mesh.Q[e], X = mesh.el[e].map(i => mesh.xy[i]); let r = 0, s = 0;
        for (let it = 0; it < 30; it++) { const q = q0.at(r, s); let fx = -x, fy = -y; for (let i = 0; i < 4; i++) { fx += q.N[i] * X[i][0]; fy += q.N[i] * X[i][1]; } const dr = (q.ys * fx - q.xs * fy) / q.j, ds = (-q.yr * fx + q.xr * fy) / q.j; r -= dr; s -= ds; if (Math.abs(dr) + Math.abs(ds) < 1e-12) break; }
        const ex = Math.max(Math.abs(r), Math.abs(s)) - 1; if (!best || ex < best.ex) best = { e, ex, N: q0.at(r, s).N }; if (best.ex < 1e-9) break; } return best && best.ex < 1e-5 ? best : null; }

    /* the 8 internal modes of an element: u, v += a (1 - r^2), a (1 - s^2) (in-plane bending) and thx, thy the same (moment that varies along the
       element: without it a yield line at a fastened edge is felt half an element away). Rows: 8 strains; the shear of the rotation modes is their mean, 2/3 */
    function modes(Q, p, g) { const G = new Float64Array(64), A = p.dA, r = GP[g][0], s = GP[g][1], q = Q.at(r, s), c = 2 / 3 / q.j, set = (i, k, v) => { G[8 * i + k] = v; };
      set(0, 0, A[0]); set(0, 1, A[2]); set(1, 2, A[1]); set(1, 3, A[3]); set(2, 0, A[1]); set(2, 1, A[3]); set(2, 2, A[0]); set(2, 3, A[2]);
      set(3, 6, A[0]); set(3, 7, A[2]); set(4, 4, -A[1]); set(4, 5, -A[3]); set(5, 6, A[1]); set(5, 7, A[3]); set(5, 4, -A[0]); set(5, 5, -A[2]);
      set(6, 4, -c * q.ys * q.yr); set(6, 6, c * q.ys * q.xr); set(6, 5, c * q.yr * q.ys); set(6, 7, -c * q.yr * q.xs); set(7, 4, c * q.xs * q.yr); set(7, 6, -c * q.xs * q.xr); set(7, 5, -c * q.xr * q.ys); set(7, 7, c * q.xr * q.xs); return G; }
    /* ------------------------------------------------ model
       M = { poly (or mesh { xy, el }), size(x, y), E, nu, curve [[plastic strain, stress], ...],
         faces [{ z, t: [ply, ...], zones: [{ poly, t: [ply, ...] }] }]          one shell mesh per face of the joint; a zone replaces the thicknesses
         members [{ id, ang (rad), L, A, Ii, Io, J, held, fixA, end, holes: [{ s, t, Ru, d }] }]   end = dofs held at the far end (1, 2, 3)
         cont [i, j]                                                            the two chord members that run through the joint as one piece
         links [{ i, j, y, k, Ny }]                                             chord splice plate at the height y: axial spring k, yield force Ny
         kz, kr                                                                 fastener stiffness out of plane and against plate rotation
         fix [[face, node, dof], ...] }                                         extra supports (tests)
       beams: dofs u, v, w, th about the axes a (along the member), b (across, in plane), z */
    function build(M) {
      const pos = v => v > 0 && v < Infinity, bad = t => { throw new Error(t); };
      (M.members || []).forEach((m, i) => { const id = 'member ' + (m.id || i + 1); for (const k of ['L', 'A', 'Ii', 'Io', 'J']) if (!pos(m[k])) bad(id + ': ' + k + ' must be more than 0'); if (!m.holes.length || !m.holes.every(q => pos(q.Ru) && pos(q.d) && isFinite(q.s) && isFinite(q.t))) bad(id + ': no fasteners, or a fastener without strength or diameter'); if (!(m.L > 1.1 * Math.max(...m.holes.map(q => q.s)))) bad(id + ': the length must reach past the last fastener'); });
      if (!M.faces.length || !M.faces.every(f => isFinite(f.z) && f.t.length && f.t.every(pos))) bad('a plate has no thickness'); if (!M.curve.every((c, i, C) => pos(c[1]) && (i ? c[0] > C[i - 1][0] : c[0] === 0))) bad('the stress-strain curve must start at 0 and go up in strain');
      const mt = material(M.E || 29000, M.nu === undefined ? 0.3 : M.nu, M.curve), mesh = M.mesh || polyMesh(M.poly, M.size), nn = mesh.xy.length, ne = mesh.el.length, nf = M.faces.length;
      mesh.box = []; mesh.Q = []; mesh.el.forEach(n => { const X = n.map(i => mesh.xy[i]), x = X.map(p => p[0]), y = X.map(p => p[1]); mesh.box.push([Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)]); const Q = quad(X); Q.pts.forEach((p, g) => { p.G = modes(Q, p, g); p.X = [0, 1].map(k => X.reduce((s, q, i) => s + q[k] * p.N[i], 0)); }); mesh.Q.push(Q); });
      /* thickness per face, element point, ply */
      const thk = M.faces.map(f => { const np = f.t.length, T = new Float64Array(4 * ne * np); mesh.Q.forEach((Q, e) => Q.pts.forEach((p, g) => { let t = f.t; for (const z of f.zones || []) if (inPoly(p.X, z.poly)) t = z.t; for (let k = 0; k < np; k++) T[(4 * e + g) * np + k] = t[k] > 0.01 * f.t[k] ? t[k] : -f.t[k]; })); return { np, T }; });
      const size = new Array(nf * nn).fill(5), cl = [], bn = [];   /* beam nodes */
      for (let f = 0; f < nf; f++) mesh.el.forEach(n => cl.push(n.map(i => f * nn + i)));
      const addNode = (x, y, ang, tag) => { bn.push(Object.assign({ x, y, ang, g: size.length }, tag)); size.push(6); return bn.length - 1; };
      const beams = [], fast = [], mem = (M.members || []).map((m, i) => { const a = [Math.cos(m.ang), Math.sin(m.ang)], st = [...new Set(m.holes.map(h => Math.round(h.s * 1e4) / 1e4))].sort((p, q) => p - q), S = []; for (const s of st) if (!S.length || s - S[S.length - 1] > 0.2) S.push(s); return { i, a, b: [-a[1], a[0]], S, n: [] }; });
      const cont = M.cont || null; let wp = -1; if (cont) wp = addNode(0, 0, M.members[cont[0]].ang, { wp: true });
      mem.forEach((q, i) => { const m = M.members[i], isC = cont && cont.includes(i), L = m.L, s1 = q.S[q.S.length - 1], out = [1, 2, 3].map(k => s1 + (L - s1) * k / 3); let prev = isC ? wp : -1, ps = 0;
        for (const s of q.S.concat(out)) { const k = addNode(q.a[0] * s, q.a[1] * s, m.ang, { m: i, s }); q.n.push(k); if (prev >= 0) beams.push({ a: prev, b: k, L: s - ps, m: i, sec: m }); prev = k; ps = s; } q.end = prev; q.first = q.n[0];
        for (const h of m.holes) { let k = 0; for (let j = 1; j < q.S.length; j++) if (Math.abs(q.S[j] - h.s) < Math.abs(q.S[k] - h.s)) k = j; const x = q.a[0] * h.s + q.b[0] * h.t, y = q.a[1] * h.s + q.b[1] * h.t; M.faces.forEach((f, fi) => fast.push({ m: i, f: fi, x, y, k: q.n[k], ds: h.s - q.S[k], t: h.t, z: f.z, Ru: h.Ru, d: h.d })); } });
      for (const b of beams) { b.gs = [bn[b.a].g, bn[b.b].g]; cl.push(b.gs); }
      for (const h of fast) { const f = new Map(), R = 0.8 * h.d; let tot = 0; const P = [[0, 0]]; for (let k = 0; k < 8; k++) P.push([0.7 * R * Math.cos(k * Math.PI / 4), 0.7 * R * Math.sin(k * Math.PI / 4)]);
        for (const [dx, dy] of P) { const l = locate(mesh, h.x + dx, h.y + dy); if (!l) continue; tot++; mesh.el[l.e].forEach((n, i) => { if (Math.abs(l.N[i]) > 1e-9) f.set(n, (f.get(n) || 0) + l.N[i]); }); } if (!tot) throw new Error('a fastener of member ' + (M.members[h.m].id || h.m + 1) + ' at x = ' + h.x.toFixed(2) + ', y = ' + h.y.toFixed(2) + ' in is outside the plate outline'); h.nodes = [...f.keys()]; h.c = h.nodes.map(n => f.get(n) / tot); h.gs = h.nodes.map(n => h.f * nn + n).concat([bn[h.k].g]); cl.push(h.gs); }
      const links = (M.links || []).map(l => Object.assign({}, l, { a: mem[l.i].first, b: mem[l.j].first })); links.forEach(l => { l.gs = [bn[l.a].g, bn[l.b].g]; cl.push(l.gs); });
      const sym = symbolic(size, cl), N = sym.N, dof = (g, d) => sym.off[g] + d, bd = (k, d) => sym.off[bn[k].g] + d, fixed = new Uint8Array(N);
      (M.fix || []).forEach(([f, n, d]) => { fixed[dof(f * nn + n, d)] = 1; });
      mem.forEach((q, i) => { const m = M.members[i]; (m.end || [1, 2, 3]).forEach(d => { fixed[bd(q.end, d)] = 1; }); if (m.fixA) fixed[bd(q.end, 0)] = 1; if (m.held && !(cont && cont.includes(i))) { fixed[bd(q.first, 2)] = 1; fixed[bd(q.first, 3)] = 1; if (m.fixA && wp < 0) fixed[bd(q.first, 1)] = 1; } }); if (wp >= 0) [1, 2, 3].forEach(d => { fixed[bd(wp, d)] = 1; });
      if (mem.length && !M.members.some(m => m.fixA) && !(M.fix || []).length) throw new Error('no member is held along its axis (fixA): the joint could move freely');
      const by = sym.nodes.map(() => []), at = gs => { const p = place(sym, gs); let q = 0; for (const g of gs) for (let i = 0; i < size[g]; i++, q++) if (fixed[sym.off[g] + i]) p.pos[q] = -1; return p; };
      const Ke = new Float64Array(400 * ne * nf), edof = new Int32Array(20 * ne * nf); for (let f = 0; f < nf; f++) mesh.el.forEach((n, e) => { const E = f * ne + e, gs = n.map(i => f * nn + i), p = at(gs); by[p.k].push({ pos: p.pos, K: Ke, off: 400 * E, m: 20 }); gs.forEach((g, a) => { for (let d = 0; d < 5; d++) edof[20 * E + 5 * a + d] = dof(g, d); }); });
      const reg = (o, m) => { const p = at(o.gs); o.K = new Float64Array(m * m); o.M = m; o.dof = []; for (const g of o.gs) for (let d = 0; d < size[g]; d++) o.dof.push(dof(g, d)); by[p.k].push({ pos: p.pos, K: o.K, m }); };
      /* beams: 12 dofs in the frames of the nodes; R turns them into the member's axes */
      for (const b of beams) { reg(b, 12); const m = b.sec, L = b.L, E = m.E || 29000, K = new Float64Array(144), set = (i, j, v) => { K[12 * i + j] += v; if (i !== j) K[12 * j + i] += v; };
        const bend = (EI, w1, r1, w2, r2, sg) => { const k = EI / (L * L * L), v = [[w1, 1], [r1, sg], [w2, 1], [r2, sg]], B = [[12, 6 * L, -12, 6 * L], [6 * L, 4 * L * L, -6 * L, 2 * L * L], [-12, -6 * L, 12, -6 * L], [6 * L, 2 * L * L, -6 * L, 4 * L * L]]; for (let i = 0; i < 4; i++) for (let j = i; j < 4; j++) set(v[i][0], v[j][0], k * B[i][j] * v[i][1] * v[j][1]); };
        bend(E * m.Ii, 1, 5, 7, 11, 1); bend(E * m.Io, 2, 4, 8, 10, -1); const gj = E / 2.6 * m.J / L; set(3, 3, gj); set(9, 9, gj); set(3, 9, -gj);
        const G = new Float64Array(144), sg = (w1, r1, w2, r2, s) => { const v = [[w1, 1], [r1, s], [w2, 1], [r2, s]], B = [[36, 3 * L, -36, 3 * L], [3 * L, 4 * L * L, -3 * L, -L * L], [-36, -3 * L, 36, -3 * L], [3 * L, -L * L, -3 * L, 4 * L * L]]; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) G[12 * v[i][0] + v[j][0]] += B[i][j] * v[i][1] * v[j][1] / (30 * L); }; sg(1, 5, 7, 11, 1); sg(2, 4, 8, 10, -1);
        b.K0 = K; b.G = G; b.ka = E * m.A / L; const T = new Float64Array(144); [b.a, b.b].forEach((n, q) => { const d = m.ang - bn[n].ang, c = Math.cos(d), s = Math.sin(d); for (const o of [0, 3]) { const p = 6 * q + o; T[12 * p + p] = c; T[12 * p + p + 1] = s; T[12 * (p + 1) + p] = -s; T[12 * (p + 1) + p + 1] = c; T[12 * (p + 2) + p + 2] = 1; } }); b.T = Math.abs(m.ang - bn[b.a].ang) + Math.abs(m.ang - bn[b.b].ang) > 1e-12 ? T : null; b.q0 = new Float64Array(12); }
      /* fasteners: relative displacement (plate - member) in x, y, z; B = 5 x m */
      for (const h of fast) { const np = h.nodes.length, m = 5 * np + 6; reg(h, m); const B = h.B = new Float64Array(5 * m); for (let i = 0; i < np; i++) for (let d = 0; d < 5; d++) B[d * m + 5 * i + d] = h.c[i];
        const n = bn[h.k], ca = Math.cos(n.ang), sa = Math.sin(n.ang), o = 5 * np, rx = h.ds, ry = h.t, rz = h.z;   /* member frame: U + Th x r */
        const loc = [[1, 0, 0, 0, rz, -ry], [0, 1, 0, -rz, 0, rx], [0, 0, 1, ry, -rx, 0]]; for (let j = 0; j < 6; j++) { B[o + j] = -(ca * loc[0][j] - sa * loc[1][j]); B[m + o + j] = -(sa * loc[0][j] + ca * loc[1][j]); B[2 * m + o + j] = -loc[2][j]; } B[3 * m + o + 3] = -ca; B[3 * m + o + 4] = sa; B[4 * m + o + 3] = -sa; B[4 * m + o + 4] = -ca; }
      for (const l of links) { reg(l, 12); const B = l.B = new Float64Array(12), A = mem[l.i], na = bn[l.a], nb = bn[l.b], put = (o, n, sg) => { const u = A.a, ca = Math.cos(n.ang), sa = Math.sin(n.ang), off = [l.y * A.b[0], l.y * A.b[1]], rl = [off[0] * ca + off[1] * sa, -off[0] * sa + off[1] * ca], ul = [u[0] * ca + u[1] * sa, -u[0] * sa + u[1] * ca]; B[o] = sg * ul[0]; B[o + 1] = sg * ul[1]; B[o + 5] = sg * (-ul[0] * rl[1] + ul[1] * rl[0]); }; put(0, na, 1); put(6, nb, -1); }
      const diag = new Float64Array(N); for (let i = 0; i < N; i++) if (fixed[i]) diag[i] = 1;
      const scale = new Float64Array(N).fill(1); for (let g = 0; g < nf * nn; g++) scale[dof(g, 3)] = scale[dof(g, 4)] = 0.2; bn.forEach((b, k) => { for (let d = 3; d < 6; d++) scale[bd(k, d)] = 0.05; });
      const disp = new Uint8Array(N); for (let g = 0; g < nf * nn; g++) for (let d = 0; d < 3; d++) disp[dof(g, d)] = 1; mem.forEach(q => q.n.forEach(k => { for (let d = 0; d < 3; d++) disp[bd(k, d)] = 1; }));
      return { M, mt, mesh, nn, ne, nf, thk, size, bn, beams, fast, links, mem, sym, by, N, dof, bd, fixed, Ke, edof, diag, scale, disp, wp, w0: new Float64Array(nf * nn), stats: { nodes: nn * nf, elements: ne * nf, dof: N, maxFront: sym.maxF, flops: sym.flops } };
    }
    const mkState = S => ({ ep: S.thk.map(t => new Float64Array(4 * S.ne * t.np * NL * NS)), on: S.thk.map(t => new Uint8Array(4 * S.ne * t.np)), al: new Float64Array(8 * S.ne * S.nf) });
    function inv8(M) { for (let c = 0; c < 8; c++) { const p = 1 / M[9 * c]; M[9 * c] = 1; for (let j = 0; j < 8; j++) M[8 * c + j] *= p; for (let r = 0; r < 8; r++) if (r !== c) { const f = M[8 * r + c]; if (f) { M[8 * r + c] = 0; for (let j = 0; j < 8; j++) M[8 * r + j] -= f * M[8 * c + j]; } } } return M; }
    /* internal forces (Fi) and tangent at u with incompatible modes al; st = last converged state, tr = trial state (written). The incompatible
       modes are condensed: rows W.L (4 x 20), W.Hi, W.ra per element for their update. opt.lin: elastic, small displacements */
    function assemble(S, u, al, st, tr, Fi, W, opt) {
      const { mesh, mt, edof, Ke, ne, nf, nn } = S, lin = opt && opt.lin, B = new Float64Array(160), DB = new Float64Array(160), D = new Float64Array(64), sf = new Float64Array(8), H = new Float64Array(64), L = new Float64Array(160), ra = new Float64Array(8), TL = new Float64Array(160), DG8 = new Float64Array(64), fe = new Float64Array(20), ue = new Float64Array(20), R = RM, ms = new Float64Array(8); let nY = 0, raMax = 0; Fi.fill(0);
      for (let f = 0; f < nf; f++) { const { np, T } = S.thk[f], ep = st.ep[f], tep = tr.ep[f], son = st.on[f], ton = tr.on[f];
        for (let e = 0; e < ne; e++) {
          const Q = mesh.Q[e], E = f * ne + e, eo = 20 * E, el = mesh.el[e], K = Ke.subarray(400 * E, 400 * E + 400), am = al.subarray(8 * E, 8 * E + 8); for (let i = 0; i < 20; i++) ue[i] = u[edof[eo + i]]; K.fill(0); H.fill(0); L.fill(0); fe.fill(0); ra.fill(0);
          for (let g = 0; g < 4; g++) {
            const p = Q.pts[g], d = p.dN, G = p.G, w = p.w, Bs = p.Bs; let ux = 0, uy = 0, vx = 0, vy = 0, wx = 0, wy = 0, ix = 0, iy = 0, tx = 0, ty = 0, sx = 0, sy = 0, g0 = 0, g1 = 0;
            for (let i = 0; i < 4; i++) { const x = d[2 * i], y = d[2 * i + 1], o = 5 * i, w0 = S.w0[f * nn + el[i]]; ux += x * ue[o]; uy += y * ue[o]; vx += x * ue[o + 1]; vy += y * ue[o + 1]; wx += x * ue[o + 2]; wy += y * ue[o + 2]; ix += x * w0; iy += y * w0; tx += x * ue[o + 3]; ty += y * ue[o + 3]; sx += x * ue[o + 4]; sy += y * ue[o + 4]; }
            for (let j = 0; j < 20; j++) { g0 += Bs[j] * ue[j]; g1 += Bs[20 + j] * ue[j]; }
          
            let e0 = ux, e1 = vy, e2 = uy + vx, k0 = sx, k1 = -ty, k2 = sy - tx; for (let i = 0; i < 8; i++) { const a = am[i]; if (a) { e0 += G[i] * a; e1 += G[8 + i] * a; e2 += G[16 + i] * a; k0 += G[24 + i] * a; k1 += G[32 + i] * a; k2 += G[40 + i] * a; g0 += G[48 + i] * a; g1 += G[56 + i] * a; } } const Wx = lin ? 0 : wx + ix, Wy = lin ? 0 : wy + iy;
            if (!lin) { e0 += 0.5 * wx * wx + ix * wx; e1 += 0.5 * wy * wy + iy * wy; e2 += wx * wy + ix * wy + iy * wx; }
            D.fill(0); sf.fill(0);
            for (let k = 0; k < np; k++) { const ip = (4 * e + g) * np + k, hole = T[ip] < 0, t = Math.abs(T[ip]); let elas = lin || hole || !son[ip];
              if (elas && !lin && !hole) { const q2 = mt.Gt * mt.Gt * (g0 * g0 + g1 * g1); for (let s = -1; s <= 1; s += 2) { const z = s * t / 2, x = e0 + z * k0, y = e1 + z * k1, q = mt.G * (e2 + z * k2), s0 = mt.c1 * x + mt.c2 * y, s1 = mt.c2 * x + mt.c1 * y; if (s0 * s0 - s0 * s1 + s1 * s1 + 3 * (q * q + q2) > mt.Fy * mt.Fy) { elas = false; break; } } }
              if (elas) { ton[ip] = 0; const v = hole ? 1e-4 : 1, i3 = v * t * t * t / 12, a = v * mt.c1 * t, b = v * mt.c2 * t, c = v * mt.G * t, q = v * mt.Gt * t; D[0] += a; D[8] += b; D[9] += a; D[18] += c; const a_ = mt.c1 * i3, b_ = mt.c2 * i3, c_ = mt.G * i3; D[27] += a_; D[35] += b_; D[36] += a_; D[45] += c_; D[54] += q; D[63] += q;
                sf[0] += a * e0 + b * e1; sf[1] += b * e0 + a * e1; sf[2] += c * e2; sf[3] += a_ * k0 + b_ * k1; sf[4] += b_ * k0 + a_ * k1; sf[5] += c_ * k2; sf[6] += q * g0; sf[7] += q * g1; if (!lin) tep.fill(0, NS * NL * ip, NS * NL * (ip + 1)); continue; }
              nY++; ton[ip] = 1;
              for (let l = 0; l < NL; l++) { const z = LZ[l] * t / 2, wl = LW[l] * t / 2, q = NS * (NL * ip + l);
                ret(mt, e0 + z * k0, e1 + z * k1, e2 + z * k2, g0, g1, ep[q], ep[q + 1], ep[q + 2], ep[q + 3], ep[q + 4], ep[q + 5]); tep[q] = R.p0; tep[q + 1] = R.p1; tep[q + 2] = R.p2; tep[q + 3] = R.p3; tep[q + 4] = R.p4; tep[q + 5] = R.eb;
                sf[0] += wl * R.s0; sf[1] += wl * R.s1; sf[2] += wl * R.s2; sf[3] += wl * z * R.s0; sf[4] += wl * z * R.s1; sf[5] += wl * z * R.s2; sf[6] += wl * R.s3; sf[7] += wl * R.s4;
                const a = wl * R.x11, b = wl * R.x12, c = wl * R.x33, zz = z * z; D[0] += a; D[8] += b; D[9] += a; D[18] += c; D[24] += z * a; D[25] += z * b; D[27] += zz * a; D[32] += z * b; D[33] += z * a; D[35] += zz * b; D[36] += zz * a; D[42] += z * c; D[45] += zz * c; D[54] += wl * R.x44; D[63] += wl * R.x44;
                if (R.den) { ms[0] = R.n0; ms[1] = R.n1; ms[2] = R.n2; ms[3] = z * R.n0; ms[4] = z * R.n1; ms[5] = z * R.n2; ms[6] = R.n3; ms[7] = R.n4; for (let i = 0; i < 8; i++) { const v = wl * R.den * ms[i]; for (let j = 0; j <= i; j++) D[8 * i + j] -= v * ms[j]; } } } }
            for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) D[8 * i + j] = D[8 * j + i];
            B.fill(0); for (let i = 0; i < 4; i++) { const x = d[2 * i], y = d[2 * i + 1], o = 5 * i; B[o] = x; B[20 + o + 1] = y; B[40 + o] = y; B[40 + o + 1] = x; B[o + 2] = Wx * x; B[20 + o + 2] = Wy * y; B[40 + o + 2] = Wx * y + Wy * x; B[60 + o + 4] = x; B[80 + o + 3] = -y; B[100 + o + 4] = y; B[100 + o + 3] = -x; } for (let j = 0; j < 40; j++) B[120 + j] = Bs[j];
            for (let i = 0; i < 8; i++) { const s = w * sf[i]; if (s) for (let j = 0; j < 20; j++) fe[j] += s * B[20 * i + j]; }
            DB.fill(0); for (let i = 0; i < 8; i++) for (let k = 0; k < 8; k++) { const v = w * D[8 * i + k]; if (v) for (let j = 0; j < 20; j++) DB[20 * i + j] += v * B[20 * k + j]; }
            for (let k = 0; k < 8; k++) for (let i = 0; i < 20; i++) { const v = B[20 * k + i]; if (v) for (let j = 0; j <= i; j++) K[20 * i + j] += v * DB[20 * k + j]; }
            if (!lin) { const nx = w * sf[0], ny = w * sf[1], nq = w * sf[2]; for (let i = 0; i < 4; i++) for (let j = 0; j <= i; j++) K[20 * (5 * i + 2) + 5 * j + 2] += nx * d[2 * i] * d[2 * j] + ny * d[2 * i + 1] * d[2 * j + 1] + nq * (d[2 * i] * d[2 * j + 1] + d[2 * i + 1] * d[2 * j]); }
            DG8.fill(0); for (let e = 0; e < 8; e++) for (let k = 0; k < 8; k++) { const v = w * D[8 * e + k]; if (v) for (let i = 0; i < 8; i++) DG8[8 * e + i] += v * G[8 * k + i]; }
            for (let e = 0; e < 8; e++) for (let i = 0; i < 8; i++) { const v = G[8 * e + i]; if (v) { ra[i] += w * v * sf[e]; for (let j = 0; j < 20; j++) L[20 * i + j] += v * DB[20 * e + j]; for (let j = 0; j < 8; j++) H[8 * i + j] += v * DG8[8 * e + j]; } }
          }
          for (let i = 0; i < 8; i++) raMax = Math.max(raMax, Math.abs(ra[i])); W.L.set(L, 160 * E); W.ra.set(ra, 8 * E); inv8(H); W.Hi.set(H, 64 * E);
          TL.fill(0); for (let i = 0; i < 8; i++) for (let k = 0; k < 8; k++) { const v = H[8 * i + k]; if (v) for (let j = 0; j < 20; j++) TL[20 * i + j] += v * L[20 * k + j]; }
          for (let i = 0; i < 8; i++) for (let a = 0; a < 20; a++) { const q = L[20 * i + a], t = TL[20 * i + a]; fe[a] -= t * ra[i]; if (q) for (let b = 0; b <= a; b++) K[20 * a + b] -= q * TL[20 * i + b]; }
          for (let i = 0; i < 20; i++) Fi[edof[eo + i]] += fe[i];
        } }
      const q = new Float64Array(12), h = new Float64Array(12), fl = new Float64Array(12), Kb = new Float64Array(144), Q2 = new Float64Array(144);
      for (const b of S.beams) { for (let i = 0; i < 12; i++) q[i] = u[b.dof[i]]; const T = b.T; if (T) { const c = q.slice(); for (let i = 0; i < 12; i++) { let s = 0; for (let j = 0; j < 12; j++) s += T[12 * i + j] * c[j]; q[i] = s; } }
        let g = q[6] - q[0]; h.fill(0); h[0] = -1; h[6] = 1; if (!lin) for (let i = 0; i < 12; i++) { let s = 0, s0 = 0; for (let j = 0; j < 12; j++) { s += b.G[12 * i + j] * q[j]; s0 += b.G[12 * i + j] * b.q0[j]; } g += 0.5 * q[i] * s + q[i] * s0; h[i] += s + s0; }
        const N = b.ka * g; b.N = N; for (let i = 0; i < 12; i++) { let s = N * h[i]; for (let j = 0; j < 12; j++) { s += b.K0[12 * i + j] * q[j]; Kb[12 * i + j] = b.K0[12 * i + j] + b.ka * h[i] * h[j] + (lin ? 0 : N * b.G[12 * i + j]); } fl[i] = s; }
        if (T) { Q2.fill(0); for (let i = 0; i < 12; i++) for (let k = 0; k < 12; k++) { const v = Kb[12 * i + k]; if (v) for (let j = 0; j < 12; j++) Q2[12 * i + j] += v * T[12 * k + j]; } b.K.fill(0); for (let k = 0; k < 12; k++) for (let i = 0; i < 12; i++) { const v = T[12 * k + i]; if (v) for (let j = 0; j < 12; j++) b.K[12 * i + j] += v * Q2[12 * k + j]; } for (let i = 0; i < 12; i++) { let s = 0; for (let k = 0; k < 12; k++) s += T[12 * k + i] * fl[k]; Fi[b.dof[i]] += s; } }
        else { b.K.set(Kb); for (let i = 0; i < 12; i++) Fi[b.dof[i]] += fl[i]; } }
      const o = {}; for (const c of S.fast) { const m = c.M, B3 = c.B; let dx = 0, dy = 0, dz = 0, rx = 0, ry = 0; for (let j = 0; j < m; j++) { const x = u[c.dof[j]]; dx += B3[j] * x; dy += B3[m + j] * x; dz += B3[2 * m + j] * x; rx += B3[3 * m + j] * x; ry += B3[4 * m + j] * x; } const s = Math.hypot(dx, dy); slipLaw(c.Ru, lin ? 0 : s, o); const kz = S.M.kz || 5000, kr = S.M.kr === undefined ? 5000 : S.M.kr; c.slip = s; c.R = o.sec * s; c.fx = o.sec * dx; c.fy = o.sec * dy; c.fz = kz * dz;
        const nx = s > 1e-12 ? dx / s : 0, ny = s > 1e-12 ? dy / s : 0, dk = lin ? 0 : o.tan - o.sec, kx = o.sec + dk * nx * nx, ky = o.sec + dk * ny * ny, kxy = dk * nx * ny; for (let i = 0; i < m; i++) { const a = B3[i], b = B3[m + i], z = B3[2 * m + i], q3 = kr * B3[3 * m + i], q4 = kr * B3[4 * m + i], p0 = a * kx + b * kxy, p1 = a * kxy + b * ky, p2 = kz * z; Fi[c.dof[i]] += a * c.fx + b * c.fy + z * c.fz + q3 * rx + q4 * ry; for (let j = 0; j <= i; j++) c.K[i * m + j] = p0 * B3[j] + p1 * B3[m + j] + p2 * B3[2 * m + j] + q3 * B3[3 * m + j] + q4 * B3[4 * m + j]; } }
      for (const l of S.links) { let d = 0; for (let j = 0; j < 12; j++) d += l.B[j] * u[l.dof[j]]; const dy = l.Ny / l.k, el = lin || Math.abs(d) <= dy; const k = el ? l.k : 0.01 * l.k; l.N = el ? l.k * d : Math.sign(d) * (l.Ny + k * (Math.abs(d) - dy)); for (let i = 0; i < 12; i++) { Fi[l.dof[i]] += l.N * l.B[i]; for (let j = 0; j < 12; j++) l.K[12 * i + j] = k * l.B[i] * l.B[j]; } }
      return { nY, raMax };
    }
    /* load vector: axial forces of the members (tension +) at their far ends; what is not in balance acts on the held members at the joint */
    function loads(S, P) { const F = new Float64Array(S.N); if (P.nodal) P.nodal.forEach(([f, n, d, v]) => { F[S.dof(f * S.nn + n, d)] += v; }); if (!P.N) return F; if (P.N.length !== S.mem.length || !P.N.every(isFinite)) throw new Error('a load stage needs the force of every member'); let rx = 0, ry = 0; S.mem.forEach((q, i) => { F[S.bd(q.end, 0)] += P.N[i]; rx -= P.N[i] * q.a[0]; ry -= P.N[i] * q.a[1]; });
      const T = S.wp >= 0 ? [S.wp] : S.mem.filter((q, i) => S.M.members[i].held).map(q => q.first); if (!T.length && !(S.M.fix || []).length && P.residual !== false && Math.hypot(rx, ry) > 0.001 * Math.max(...P.N.map(Math.abs))) throw new Error('the member forces are not in equilibrium and no held member takes the difference'); if (P.residual !== false) T.forEach(k => { const n = S.bn[k], c = Math.cos(n.ang), s = Math.sin(n.ang), x = rx / T.length, y = ry / T.length; F[S.bd(k, 0)] += c * x + s * y; F[S.bd(k, 1)] += -s * x + c * y; F[S.bd(k, 5)] += -(n.x * y - n.y * x); }); F.residual = [rx, ry]; return F; }
    const mkW = S => ({ L: new Float64Array(160 * S.ne * S.nf), Hi: new Float64Array(64 * S.ne * S.nf), ra: new Float64Array(8 * S.ne * S.nf) });
    function dAl(S, W, du, al, out) { const { edof } = S, n = S.ne * S.nf, r = new Float64Array(8); for (let E = 0; E < n; E++) { for (let i = 0; i < 8; i++) { let s = W.ra[8 * E + i]; for (let j = 0; j < 20; j++) s += W.L[160 * E + 20 * i + j] * du[edof[20 * E + j]]; r[i] = s; } for (let i = 0; i < 8; i++) { let s = al[8 * E + i]; for (let j = 0; j < 8; j++) s -= W.Hi[64 * E + 8 * i + j] * r[j]; out[8 * E + i] = s; } } }
    /* linear elastic solution (small displacements) */
    function linear(S, F) { const st = mkState(S), tr = mkState(S), W = mkW(S), Fi = new Float64Array(S.N), u = new Float64Array(S.N); assemble(S, u, st.al, st, tr, Fi, W, { lin: true }); if (!factorize(S.sym, S.by, S.diag)) throw new Error('the model is unstable (singular stiffness)'); const x = F.slice(); for (let i = 0; i < S.N; i++) if (S.fixed[i]) x[i] = 0; solveLDL(S.sym, x); return x; }
    /* initial out-of-plane shape: for every compression member the elastic shape under a lateral force at its end, scaled to amp there */
    function imperfection(S, list) { S.w0.fill(0); S.beams.forEach(b => b.q0.fill(0)); for (const { i, amp } of list) { if (S.M.members[i].held) throw new Error('a first bow is for a web member, not for the chord'); const F = new Float64Array(S.N), k = S.mem[i].first; if (S.fixed[S.bd(k, 2)]) continue; F[S.bd(k, 2)] = 1; const x = linear(S, F), s = amp / x[S.bd(k, 2)]; for (let g = 0; g < S.nf * S.nn; g++) S.w0[g] += s * x[S.dof(g, 2)]; for (const b of S.beams) { const q = Float64Array.from(b.dof, d => x[d]), T = b.T; for (const j of [2, 4, 8, 10]) { let v = q[j]; if (T && (j === 4 || j === 10)) v = T[12 * j + j - 1] * q[j - 1] + T[12 * j + j] * q[j]; b.q0[j] += s * v; } } } }
    /* ------------------------------------------------ load path
       stages: load patterns applied one after the other, each from 0 to 1, the last one from 0 to failure (lam = its factor there).
       Cylindrical arc length: displacements of the plates and of all member nodes. Newton-Raphson with the consistent tangent, back-tracking when
       the residual grows; the tangent at the end of a step gives the first estimate of the next one, and its negative pivots tell whether the state
       is stable. Up to the last stable load the path is followed; a step that lands on an unstable state above it is cut (path(), stability), so a
       maximum or a fork of the path cannot be stepped over. A step is accepted when the largest out-of-balance force is below tol x the mean force
       of a fastener under the load that is on. Ends: 'peak' (load fell 1 % below its maximum, or stays level while the members move sideways
       without further yielding; fork: no stable state found above the last one), 'strain' (mid-thickness plastic strain, mean of an element, at
       eps), 'slip' (fastener deformation at smax), 'cap' (factor cap reached), 'steps' (maxSteps), 'noconv' (no equilibrium found with the
       smallest step). Generator: yields the monitor of every step (neg = negative pivots). */
    function* path(S, stages, opt) {
      opt = Object.assign({ tol: 0.01, dl0: 0.25, dsMax: 1, itOpt: 5, drop: 0.01, maxSteps: 120, maxFails: 7, eps: 0.04, smax: SMAX, cap: Infinity }, opt);
      const N = S.N, nA = 8 * S.ne * S.nf, F = stages.map(p => loads(S, p)), base = new Float64Array(N), W = mkW(S), Fi = new Float64Array(N), R = new Float64Array(N), un = new Float64Array(N), an = new Float64Array(nA), a2 = new Float64Array(nA), hist = [];
      let st = mkState(S), tr = mkState(S), u = new Float64Array(N), iters = 0, facs = 0, prevDu = null, last = { em: 0, slip: 0 }; const out = { mode: 'peak' };
      const dot = (a, b) => { let s = 0; for (let i = 0; i < N; i++) if (S.disp[i]) s += a[i] * b[i]; return s; }, fac = () => { facs++; return factorize(S.sym, S.by, S.diag); };
      /* reference force: the mean force of a fastener (in a model without members the largest load) under the load that is on, at least 2 % of the full one */
      const big = v => v.reduce((a, x, i) => Math.max(a, Math.abs(x) * S.scale[i]), 0), rb = S.mem.length ? S.mem.map(() => 0) : [0], rs = stages.map((p, k) => S.mem.length ? S.mem.map((m, i) => Math.abs(p.N[i]) / (S.M.members[i].holes.length * S.nf)) : [big(F[k])]), r1 = Math.max(...rb.map((_, i) => rs.reduce((a, r) => a + r[i], 0)));
      let ref = r1; const refAt = (k, l) => { ref = Math.max(0.02 * r1, ...rb.map((x, i) => x + Math.abs(l) * rs[k][i])); };
      const keep = lam => ({ lam, u: u.slice(), st: { ep: st.ep.map(x => x.slice()), on: st.on.map(x => x.slice()), al: st.al.slice() }, step: hist.length });
      let best = keep(0), sg = 0;
      for (; sg < stages.length; sg++) {
        const Fs = F[sg].map((v, i) => S.fixed[i] ? 0 : v), end = sg === stages.length - 1 ? opt.cap : 1; let lam = 0, ds = 0, ds1 = 0, nF0 = 0, prev = null, fails = 0, step = 0, stop = null, lamS = 0, cuts = 0, again = 0, near = 0, tan = false; best = keep(0); if (sg < stages.length - 1 && !Fs.some(v => v)) continue;
        const res = l => { let m = 0; for (let i = 0; i < N; i++) { R[i] = S.fixed[i] ? 0 : base[i] + l * Fs[i] - Fi[i]; const a = Math.abs(R[i]) * S.scale[i]; if (a > m || a !== a) m = a; } return m; };
        while (!stop) {
          if (hist.length >= opt.maxSteps) { stop = 'steps'; break; }
          /* predictor */
          let dl, nF = nF0, uF = null;
          { if (!tan) { assemble(S, u, st.al, st, tr, Fi, W); if (!fac()) throw new Error('numerical failure in the stiffness factorization'); } tan = false; uF = Fs.slice(); solveLDL(S.sym, uF); nF = Math.sqrt(dot(uF, uF)); if (!(nF > 0)) throw new Error('the loads do not move the plates'); if (!nF0) { nF0 = nF; ds = ds1 = opt.dl0 * nF; } dl = (prevDu && dot(prevDu, uF) < 0 ? -1 : 1) * ds / nF; }
          const toEnd = lam + dl >= end - 1e-9; if (toEnd) dl = end - lam;
          const Du = new Float64Array(N); let l = lam + dl, ok = false, it = 0, r = 0, r0 = Infinity, cut = 0, sv = null;
          for (let i = 0; i < N; i++) Du[i] = dl * uF[i]; dAl(S, W, Du, st.al, an); const n0 = Math.sqrt(dot(Du, Du));
          /* corrector */
          for (it = 1; it <= 16; it++) {
            for (let i = 0; i < N; i++) un[i] = u[i] + Du[i]; const q = assemble(S, un, an, st, tr, Fi, W); iters++; refAt(sg, l); r = res(l); const rm = Math.max(r, 0.1 * q.raMax);
            if (r <= opt.tol * ref && q.raMax <= 5 * opt.tol * ref && (it > 1 || r <= 0.1 * opt.tol * ref)) { ok = true; break; }
            if (sv && cut < 3 && !(rm < 3 * r0)) { cut++; for (let i = 0; i < N; i++) { sv.dR[i] *= 0.4; Du[i] = sv.Du[i] + sv.dR[i]; } sv.d2 *= 0.4; l = sv.l + sv.d2; for (let i = 0; i < nA; i++) { sv.da[i] *= 0.4; an[i] = sv.an[i] + sv.da[i]; } continue; }
            if (!(rm < (it < 3 ? 1e4 : 20) * ref) || (cut >= 3 && it > 8) || it === 16 || !fac()) break; r0 = rm; cut = 0;
            const dR = R.slice(); solveLDL(S.sym, dR); let d2 = 0; if (!toEnd) { const uf = Fs.slice(); solveLDL(S.sym, uf); d2 = -dot(Du, dR) / dot(Du, uf); for (let i = 0; i < N; i++) dR[i] += d2 * uf[i]; }
            sv = { Du: Du.slice(), an: an.slice(), l, dR, d2 }; l += d2; for (let i = 0; i < N; i++) Du[i] += dR[i]; dAl(S, W, dR, an, a2); sv.da = a2.map((x, i) => x - an[i]); an.set(a2);
          }
          /* stability: a negative pivot of the tangent = the joint can move to another shape at this load. Above the last stable load that is a step over
             the maximum or past a fork of the path: the step is cut until it lands within 0.5 % of that load. The first step over the maximum is made
             again in shorter ones (the largest load is the largest of the steps). A load that falls without a negative pivot is a step gone wrong, as is a step much longer than its first estimate */
          let neg = 0; if (ok) { neg = fac() ? S.sym.neg : 1; if (Math.sqrt(dot(Du, Du)) > 4 * n0 || (!neg && l < best.lam * (1 - opt.drop))) ok = false; else if (neg && l > lamS + 0.005 * Math.max(lamS, 0.02)) { if (++cuts > 6) { stop = 'peak'; out.fork = true; break; } ds *= 0.4; tan = false; continue; } else if (neg && !(last.neg && last.stage === sg) && near < 2) { near++; ds = 0.4 * Math.sqrt(dot(Du, Du)); tan = false; continue; } }
          if (!ok) { ds *= 0.4; tan = false; if (++fails > opt.maxFails) stop = 'noconv'; continue; }
          /* a limit passed by more than 2 %: the step is made again, that much shorter */
          const m = Object.assign({ stage: sg, lam: l, it, neg }, monitor(S, un, tr)), over = Math.max(...[['em', opt.eps], ['slip', opt.smax]].map(([k, v]) => m[k] > 1.02 * v && last[k] < v ? (m[k] - last[k]) / (v - last[k]) : 0)); if (over > 1 && again < 4) { again++; ds = 1.01 * Math.sqrt(dot(Du, Du)) / over; tan = false; continue; }
          fails = 0; step++; tan = true; if (!neg) { lamS = Math.max(lamS, l); cuts = 0; } prevDu = Du; u.set(un); tr.al.set(an); { const q = st; st = tr; tr = q; }
          hist.push(m); yield Object.assign({ step: hist.length }, m);
          /* limits: the factor where the limit is reached, linear between the last two steps */
          const lim = (k, v) => m[k] >= v && last[k] < v ? lam + (l - lam) * (v - last[k]) / (m[k] - last[k]) : NaN, le = lim('em', opt.eps), ls = lim('slip', opt.smax), x = Math.min(le === le ? le : Infinity, ls === ls ? ls : Infinity); if (x < Infinity) { stop = x > best.lam ? x === le ? 'strain' : 'slip' : 'peak'; if (x > best.lam) best = keep(x); break; }
          const gain = m.em - last.em; last = m; lam = l; if (lam > best.lam) best = keep(lam); if (toEnd) { if (sg === stages.length - 1) stop = 'cap'; break; } if (lam < best.lam * (1 - opt.drop) || lam < 0) stop = 'peak';
          const h9 = hist.length > 10 && hist[hist.length - 11]; if (!stop && h9 && h9.stage === sg && best.lam < 1.004 * h9.lam && m.em - h9.em < 0.001) stop = 'peak';
          ds = Math.min(ds * Math.min(1.5, Math.max(0.5, Math.sqrt(opt.itOpt / it))), opt.dsMax * ds1 * (gain < 0.0003 ? 6 : 1));
        }
        if (stop) { out.mode = stop; break; } for (let i = 0; i < N; i++) base[i] += Fs[i]; rs[sg].forEach((x, i) => { rb[i] += x; }); prevDu = null;
      }
      return Object.assign(out, { stage: Math.min(sg, stages.length - 1), lam: best.lam, best, hist, iters, facs });
    }
    /* what is followed along the path: largest element mean of the mid-thickness plastic strain, largest plastic strain anywhere, largest fastener deformation */
    function monitor(S, u, st) { let em = 0, ep = 0, slip = 0; const mid = (NL - 1) / 2; st.ep.forEach((a, f) => { const np = S.thk[f].np, on = st.on[f]; for (let e = 0; e < S.ne; e++) for (let k = 0; k < np; k++) { let s = 0; for (let g = 0; g < 4; g++) { const ip = (4 * e + g) * np + k; if (!on[ip]) continue; const q = NS * NL * ip; s += a[q + NS * mid + 5]; ep = Math.max(ep, a[q + 5], a[q + NS * (NL - 1) + 5]); } em = Math.max(em, s / 4); } }); for (const c of S.fast) slip = Math.max(slip, c.slip); return { em, ep, slip, w: S.mem.map(q => u[S.bd(q.first, 2)]) }; }
    /* nodal values for the figures (every Gauss point counts for its nearest node), member and fastener forces at a converged state */
    function results(S, b) {
      const Fi = new Float64Array(S.N); assemble(S, b.u, b.st.al, b.st, mkState(S), Fi, mkW(S)); const mid = (NL - 1) / 2, mt = S.mt, faces = S.M.faces.map((_, f) => {
        const { np, T } = S.thk[f], ep = b.st.ep[f], nn = S.nn, o = {}, A = new Float64Array(nn), C = ['vm', 'vf', 'ep', 'ef'].map(k => o[k] = new Float32Array(nn)); let yld = 0, area = 0;
        for (let e = 0; e < S.ne; e++) { const Q = S.mesh.Q[e], E = f * S.ne + e, ue = i => b.u[S.edof[20 * E + i]], am = b.st.al.subarray(8 * E, 8 * E + 8);
          Q.pts.forEach((p, g) => { const s = new Float64Array(8), d = p.dN; let wx = 0, wy = 0, ix = 0, iy = 0; for (let i = 0; i < 4; i++) { const x = d[2 * i], y = d[2 * i + 1], j = 5 * i, w0 = S.w0[f * nn + S.mesh.el[e][i]]; s[0] += x * ue(j); s[1] += y * ue(j + 1); s[2] += y * ue(j) + x * ue(j + 1); wx += x * ue(j + 2); wy += y * ue(j + 2); ix += x * w0; iy += y * w0; s[3] += x * ue(j + 4); s[4] -= y * ue(j + 3); s[5] += y * ue(j + 4) - x * ue(j + 3); }
            for (let j = 0; j < 20; j++) { s[6] += p.Bs[j] * ue(j); s[7] += p.Bs[20 + j] * ue(j); } for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) s[i] += p.G[8 * i + j] * am[j]; s[0] += 0.5 * wx * wx + ix * wx; s[1] += 0.5 * wy * wy + iy * wy; s[2] += wx * wy + ix * wy + iy * wx;
            const v = [0, 0, 0, 0]; let hole = false; for (let k = 0; k < np; k++) { const t = T[(4 * e + g) * np + k]; if (t < 0) { hole = true; continue; } for (const l of [0, mid, NL - 1]) { const z = LZ[l] * t / 2, q = NS * (NL * ((4 * e + g) * np + k) + l), on = b.st.on[f][(4 * e + g) * np + k], pe = i => on ? ep[q + i] : 0; const a0 = s[0] + z * s[3] - pe(0), a1 = s[1] + z * s[4] - pe(1), t0 = mt.c1 * a0 + mt.c2 * a1, t1 = mt.c2 * a0 + mt.c1 * a1, t2 = mt.G * (s[2] + z * s[5] - pe(2)), t3 = mt.Gt * (s[6] - pe(3)), t4 = mt.Gt * (s[7] - pe(4)), vm = Math.sqrt(t0 * t0 - t0 * t1 + t1 * t1 + 3 * (t2 * t2 + t3 * t3 + t4 * t4)), eb = pe(5); if (l === mid) { v[0] = Math.max(v[0], vm); v[2] = Math.max(v[2], eb); } v[1] = Math.max(v[1], vm); v[3] = Math.max(v[3], eb); } }
            const n = S.mesh.el[e][g]; if (!hole) { A[n] += p.w; C.forEach((c, i) => { c[n] += p.w * v[i]; }); area += p.w; if (v[2] > 0) yld += p.w; } }); }
        for (let n = 0; n < nn; n++) if (A[n] > 0) C.forEach(c => { c[n] /= A[n]; }); ['u', 'v', 'w'].forEach((k, d) => { o[k] = Float32Array.from({ length: nn }, (_, n) => b.u[S.dof(f * nn + n, d)]); }); o.w0 = Float32Array.from(S.w0.subarray(f * nn, f * nn + nn)); o.yield = yld / area; return o; });
      const members = S.mem.map((q, i) => { const o = { P: 0, V: 0, Rmax: 0, slip: 0, w: b.u[S.bd(q.first, 2)] }; let mx = 0, my = 0; S.fast.forEach(c => { if (c.m !== i) return; const x = c.fx * q.a[0] + c.fy * q.a[1], y = c.fx * q.b[0] + c.fy * q.b[1]; mx += x; my += y; if (c.R / c.Ru > o.Rmax) { o.Rmax = c.R / c.Ru; o.R = c.R; } o.slip = Math.max(o.slip, c.slip); }); o.P = -mx; o.V = -my; return o; });
      return { faces, members, links: S.links.map(l => l.N), fast: S.fast.map(c => [c.m, c.f, c.x, c.y, c.fx, c.fy, c.R / c.Ru, c.slip]) };
    }

    /* ------------------------------------------------ element size: fine between the end of a compression member and the fasteners in front of it
       (yield lines and the shear band form there) and two elements across every area of reduced thickness, growing to h away from them. holes [[{ x, y, s, t }]] per member, comp = compression members */
    function sizeRule(M, comp, h, div, hMin, f) {
      const G = M.members.map(m => { const a = [Math.cos(m.ang), Math.sin(m.ang)]; return { a, H: m.holes.map(q => ({ s: q.s, t: q.t, x: a[0] * q.s - a[1] * q.t, y: a[1] * q.s + a[0] * q.t })) }; }), zones = [];
      for (const i of comp) { const { a, H } = G[i], s1 = Math.min(...H.map(q => q.s)), row = H.filter(q => q.s < s1 + 4), ts = H.map(q => q.t), lo = Math.min(...ts), hi = Math.max(...ts), oth = G.flatMap((q, j) => j === i ? [] : q.H).map(q => ({ x: q.x, y: q.y, s: q.x * a[0] + q.y * a[1], t: q.y * a[0] - q.x * a[1] })).filter(q => q.s < s1), gap = [lo, (lo + hi) / 2, hi].map(t => s1 - Math.max(...oth.filter(q => Math.abs(q.t - t) < 2.5).map(q => q.s))).filter(isFinite); if (!gap.length) continue;
        const L = gap.reduce((x, y) => x + y) / gap.length; zones.push({ i, L, P: hull(row.concat(oth.filter(q => Math.hypot(s1 - q.s, Math.max(lo - q.t, 0, q.t - hi)) < 1.4 * L)).map(q => [q.x, q.y])) }); }
      const loss = M.faces.flatMap(q => q.zones || []).map(q => ({ P: q.poly, h: Math.max(hMin / 4, Math.abs(area2(q.poly)) / q.poly.reduce((a, p, i, P) => a + Math.hypot(p[0] - P[(i + 1) % P.length][0], p[1] - P[(i + 1) % P.length][1]), 0)) }));
      const size = (x, y) => { let s = h; for (const z of loss) s = Math.min(s, z.h + 0.3 * polyDist([x, y], z.P)); for (const z of zones) { const hf = Math.min(h, Math.max(hMin, z.L / div)), d = z.P.length > 2 && inPoly([x, y], z.P) ? 0 : polyDist([x, y], z.P); s = Math.min(s, hf + 0.3 * d); } return s * f; }; size.zones = zones; return size;
    }
    const hull = P => { P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = Q => { const r = []; for (const p of Q) { while (r.length > 1 && crs2(r[r.length - 2], r[r.length - 1], p) <= 1e-9) r.pop(); r.push(p); } r.pop(); return r; }; return half(P).concat(half(P.slice().reverse())); };

    /* job = { model (see build, without size), comp [compression members of any case], mesh { h, div, hMin, f }, cases [{ name, stages [{ N }], imp [{ i, amp }] }], opt }
       h: size away from the gaps (default sqrt(plate area) / 22), div: elements across the gap at the end of a compression member (12), hMin 0.5 in, f: factor on all (0.7; 1 reads 1 to 20 % high, most for thin plates)
       -> { mesh { xy, el, stats, zones }, results [{ name, mode, stage, lam, hist, faces, members, ... }] }. Yields { at, n, name, step, stage, lam } */
    function* runSteps(job) {
      const M = job.model, q = Object.assign({ h: 0, div: 12, hMin: 0.5, f: 0.7 }, job.mesh), h = q.h || (M.mesh ? 0 : Math.sqrt(Math.abs(area2(M.poly))) / 22), size = M.mesh ? {} : sizeRule(M, job.comp || [], h, q.div, q.hMin, q.f), S = build(Object.assign({}, M, { size })), out_ = [];
      for (let c = 0; c < job.cases.length; c++) { const k = job.cases[c]; yield { at: c, n: job.cases.length, name: k.name, step: 0 }; imperfection(S, k.imp || []); const it = path(S, k.stages, job.opt); let r; while (!(r = it.next()).done) yield { at: c, n: job.cases.length, name: k.name, step: r.value.step, stage: r.value.stage, lam: r.value.lam };
        const o = r.value; out_.push(Object.assign({ name: k.name, mode: o.mode, fork: !!o.fork, stage: o.stage, stages: k.stages.length, lam: o.lam, at: o.best.step, hist: o.hist, iters: o.iters }, results(S, o.best))); }
      return { mesh: { xy: S.mesh.xy, el: S.mesh.el, quality: S.mesh.quality, h, f: q.f, zones: size.zones, stats: S.stats }, results: out_ };
    }
    function run(job, on) { const it = runSteps(job); let r; while (!(r = it.next()).done) if (on) on(r.value); return r.value; }
    return { build, path, linear, imperfection, run, runSteps, slipLaw, results, MU, LAM, SMAX, _: { area2, polyMesh, delaunay, quality, inPoly, polyDist, sizeRule, hull, factorize, solveLDL, assemble, mkState, mkW, loads, material, ret, RM, LZ, LW } };
  };
  if (!root.SharedPlateFea) return;   /* shared/plate-fea.js must be loaded first */
  const api = factory(root.SharedPlateFea);
  /* source of a worker that answers { id, job } with { id, p } (progress) and { id, out } or { id, error } */
  api.workerSource = () => root.SharedPlateFea.workerSource() + ';self.SharedGussetFea=(' + factory.toString() + ')(self.SharedPlateFea);' +
    'self.onmessage=function(e){var d=e.data;if(!d||!d.job)return;try{self.postMessage({id:d.id,out:self.SharedGussetFea.run(d.job,function(p){self.postMessage({id:d.id,p:p});})});}catch(x){self.postMessage({id:d.id,error:String(x&&x.message||x)});}};';
  root.SharedGussetFea = api;
})(typeof window !== 'undefined' ? window : self);
