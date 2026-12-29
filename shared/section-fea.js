/* shared/section-fea.js — window.SharedSectionFea (SPFEA, 2026-12-29)
   Finite element torsion, warping and shear of a built-up cross-section: J, C_w, the shear centre, the shear areas and the shear stress from T and V.
   No DOM. Lengths in any one unit (the tool uses inches).

   Method (W. D. Pilkey, Analysis and Design of Elastic Beams, Wiley 2002, Ch. 5 and 6; the same theory as the checks in tests/engine/section-fea.test.mjs):
   - the outline of every part, cut at every contact, is filled with 6-node triangles (constrained Delaunay, refined to a size that follows the plate thickness);
   - Saint-Venant torsion: div(g grad w) = 0 with g grad w . n = g (y n_x - x n_y) on the edges; J = sum g (x2 + y2) dA - w.F, with g = G/G_ref (the part's n);
   - shear centre (Trefftz) and C_w from the moments of w weighted by n; shear functions Psi and Phi (Poisson's ratio nu) for the stresses from V_x and V_y.
   Joints between parts that touch: 'bond' (one piece along the whole contact), 'edge' (joined only over a strip of width a at each open end of the contact: a weld
   along the edges), 'off' (no shear passes: each part warps on its own; J is then the sum of the pieces). C_w, the shear centre and the shear from V need one connected
   member: where joints that are off would leave it in pieces, those joints are taken as 'bond' for them (result.bondedForCw).

   analyze({ parts: [{ id, n, prims: [{ k: 'poly', pts, s } | { k: 'circ', c, r, s }] }], holes: [prim], joint(a, b) -> { mode, a }, tol, nu, fine }) ->
     { ok, why, A, c, J, Cw, sc, ..., mesh, tau } ; see the end of analyze(). */
(function (root) {
  'use strict';
  const PI = Math.PI, H = Math.hypot;
  const crs = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const inPoly = (p, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const segDist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0; return H(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
  const area = P => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - a[1] * b[0]; } return s / 2; };

  /* ------------------------------------------------------------------ outlines */
  // an arc drawn with many short chords: keep a vertex about every 11 degrees, and scale nothing (area change below 0.1 % of the corner)
  function thin(P, small) {
    const n = P.length; if (n < 12) return P.slice();
    const turn = P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n]; return Math.atan2(crs(a, p, b), (p[0] - a[0]) * (b[0] - p[0]) + (p[1] - a[1]) * (b[1] - p[1])); });
    const len = i => H(P[(i + 1) % n][0] - P[i][0], P[(i + 1) % n][1] - P[i][1]);
    const keep = P.map((p, i) => Math.abs(turn[i]) > 0.2 || len(i) > small || len((i + n - 1) % n) > small), out = []; let acc = 0;
    const s = Math.max(0, keep.indexOf(true));
    for (let k = 0; k < n; k++) { const i = (s + k) % n; acc += turn[i]; if (keep[i] || Math.abs(acc) >= 0.19) { out.push(P[i].slice()); acc = 0; } }
    return out.length >= 3 ? out : P.slice();
  }
  function circlePoly(c, r, m) { const N = m, R = r * Math.sqrt(PI / (N / 2 * Math.sin(2 * PI / N))), P = []; for (let i = 0; i < N; i++) { const a = 2 * PI * (i + 0.5) / N; P.push([c[0] + R * Math.cos(a), c[1] + R * Math.sin(a)]); } return P; }

  /* ------------------------------------------------------------------ planar graph of all outlines: points, segments cut at every crossing and touch */
  function graph(loops, eps) {
    const P = [], cell = new Map(), g = 1 / (4 * eps);
    const id = p => { const i = Math.floor(p[0] * g), j = Math.floor(p[1] * g); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = cell.get((i + a) + ',' + (j + b)); if (L) for (const k of L) if (H(P[k][0] - p[0], P[k][1] - p[1]) <= eps) return k; }
      const k = P.length; P.push([p[0], p[1]]); const key = i + ',' + j; if (!cell.has(key)) cell.set(key, []); cell.get(key).push(k); return k; };
    let S = []; loops.forEach(l => { const v = l.pts.map(id); for (let i = 0; i < v.length; i++) { const a = v[i], b = v[(i + 1) % v.length]; if (a !== b) S.push({ a, b, own: l.own, circ: l.circ }); } });
    const cuts = S.map(() => []);
    // points lying on a segment
    const bb = S.map(s => { const a = P[s.a], b = P[s.b]; return [Math.min(a[0], b[0]) - eps, Math.min(a[1], b[1]) - eps, Math.max(a[0], b[0]) + eps, Math.max(a[1], b[1]) + eps]; });
    for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { const u = bb[i], v = bb[j]; if (u[0] > v[2] || v[0] > u[2] || u[1] > v[3] || v[1] > u[3]) continue;
      const s = S[i], t = S[j], a = P[s.a], b = P[s.b], c = P[t.a], d = P[t.b]; let near = false;
      for (const k of [t.a, t.b]) if (k !== s.a && k !== s.b && segDist(P[k], a, b) <= eps) { cuts[i].push(k); near = true; }
      for (const k of [s.a, s.b]) if (k !== t.a && k !== t.b && segDist(P[k], c, d) <= eps) { cuts[j].push(k); near = true; }
      if (near || s.a === t.a || s.a === t.b || s.b === t.a || s.b === t.b) continue;
      const d1 = crs(a, b, c), d2 = crs(a, b, d), d3 = crs(c, d, a), d4 = crs(c, d, b);
      if (d1 * d2 < 0 && d3 * d4 < 0) { const q = d1 / (d1 - d2), k = id([c[0] + q * (d[0] - c[0]), c[1] + q * (d[1] - c[1])]); cuts[i].push(k); cuts[j].push(k); } }
    const M = new Map();
    S.forEach((s, i) => { const a = P[s.a], dx = P[s.b][0] - a[0], dy = P[s.b][1] - a[1], t = k => (P[k][0] - a[0]) * dx + (P[k][1] - a[1]) * dy, c = [...new Set(cuts[i])].filter(k => k !== s.a && k !== s.b).sort((p, q) => t(p) - t(q)), v = [s.a, ...c, s.b];
      for (let k = 0; k + 1 < v.length; k++) { const p = v[k], q = v[k + 1]; if (p === q) continue; const key = p < q ? p + ',' + q : q + ',' + p; if (!M.has(key)) M.set(key, { a: p, b: q, own: new Set(), circ: new Set() }); M.get(key).own.add(s.own); if (s.circ) M.get(key).circ.add(s.own); } });
    return { P, S: [...M.values()] };
  }

  /* ------------------------------------------------------------------ Delaunay triangulation, point by point (Bowyer-Watson, cavity found from the neighbours) */
  function Tri(box) {
    const D = 30 * Math.max(box[2] - box[0], box[3] - box[1]), cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2;
    const X = [cx - D, cx + D, cx], Y = [cy - D * 0.9, cy - D * 0.9, cy + D], V = [0, 1, 2], N = [-1, -1, -1], dead = [false]; let last = 0; const free = [];
    const or = (a, b, x, y) => (X[b] - X[a]) * (y - Y[a]) - (Y[b] - Y[a]) * (x - X[a]);
    const inC = (t, x, y) => { const a = V[3 * t], b = V[3 * t + 1], c = V[3 * t + 2], ax = X[a] - x, ay = Y[a] - y, bx = X[b] - x, by = Y[b] - y, cx = X[c] - x, cy = Y[c] - y, a2 = ax * ax + ay * ay, b2 = bx * bx + by * by, c2 = cx * cx + cy * cy;
      const d = ax * (by * c2 - b2 * cy) - ay * (bx * c2 - b2 * cx) + a2 * (bx * cy - by * cx), m = (a2 + b2 + c2) * (Math.abs(ax * by) + Math.abs(ay * bx) + Math.abs(bx * cy) + Math.abs(by * cx) + Math.abs(ax * cy) + Math.abs(ay * cx)); return d > 1e-12 * m; };
    function locate(x, y) { let t = last; if (dead[t]) t = dead.indexOf(false);
      for (let n = 0; n < 1e5; n++) { let go = -1; for (let k = 0; k < 3; k++) { const a = V[3 * t + k], b = V[3 * t + (k + 1) % 3]; if (or(a, b, x, y) < 0) { go = N[3 * t + k]; if (go >= 0) break; } } if (go < 0) return t; t = go; }
      return t; }
    function add(x, y) {
      const t0 = locate(x, y); for (let k = 0; k < 3; k++) { const v = V[3 * t0 + k]; if (Math.abs(X[v] - x) + Math.abs(Y[v] - y) < 1e-12 * D) return v; }
      const p = X.length; X.push(x); Y.push(y);
      const cav = new Set([t0]), st = [t0], ed = [];
      while (st.length) { const t = st.pop(); for (let k = 0; k < 3; k++) { const u = N[3 * t + k]; if (u < 0 || cav.has(u)) continue; const a = V[3 * t + k], b = V[3 * t + (k + 1) % 3], l = (X[b] - X[a]) ** 2 + (Y[b] - Y[a]) ** 2;
        if (inC(u, x, y) || or(a, b, x, y) <= 1e-13 * l) { cav.add(u); st.push(u); } } }
      for (const t of cav) for (let k = 0; k < 3; k++) { const u = N[3 * t + k]; if (u < 0 || !cav.has(u)) ed.push([V[3 * t + k], V[3 * t + (k + 1) % 3], u]); }
      for (const t of cav) { dead[t] = true; free.push(t); }
      const from = new Map(), to = new Map(), made = [];
      for (const [a, b, u] of ed) { let t = free.pop(); if (t === undefined) { t = dead.length; dead.push(false); } dead[t] = false; V[3 * t] = a; V[3 * t + 1] = b; V[3 * t + 2] = p; N[3 * t] = u; if (u >= 0) for (let k = 0; k < 3; k++) if (V[3 * u + k] === b && V[3 * u + (k + 1) % 3] === a) N[3 * u + k] = t; from.set(a, t); to.set(b, t); made.push(t); }
      for (const t of made) { N[3 * t + 1] = from.get(V[3 * t + 1]); N[3 * t + 2] = to.get(V[3 * t]); }
      last = made[0]; api.made = made; return p;
    }
    const api = { X, Y, V, N, dead, add, locate, made: [] };
    return api;
  }

  /* ------------------------------------------------------------------ mesh */
  function mesh(o, scale) {
    const eps = Math.max(o.tol || 1e-3, 1e-9), all = [];
    const big = Math.max(...o.parts.flatMap(q => q.prims.map(p => p.k === 'circ' ? 2 * p.r : Math.max(...p.pts.map(v => v[0])) - Math.min(...p.pts.map(v => v[0])))), 1e-9);
    const poly = p => p.k === 'circ' ? circlePoly(p.c, p.r, p.r > big / 10 ? 64 : 32) : thin(p.pts, big / 40);
    const parts = o.parts.map(q => ({ id: q.id, n: q.n == null ? 1 : q.n, L: q.prims.map(p => ({ P: poly(p), s: p.s < 0 ? -1 : 1, circ: p.k === 'circ' })) })), holes = (o.holes || []).map(poly);
    parts.forEach((q, i) => q.L.forEach(l => all.push({ pts: l.P, own: i, circ: l.circ }))); holes.forEach(P => all.push({ pts: P, own: -1 }));
    const G = graph(all, eps), P = G.P, xs = P.map(p => p[0]), ys = P.map(p => p[1]), box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], size = Math.max(box[2] - box[0], box[3] - box[1]);
    const partAt = p => { for (const h of holes) if (inPoly(p, h)) return -1; for (let i = 0; i < parts.length; i++) { let s = 0; for (const l of parts[i].L) if (inPoly(p, l.P)) s += l.s; if (s > 0) return i; } return -1; };
    /* what lies on each side of a segment: a free edge, inside one part (dropped), or a contact between two parts */
    let S = []; for (const s of G.S) { const a = P[s.a], b = P[s.b], L = H(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, d = Math.min(3 * eps, L / 4), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = partAt([m[0] + d * nx, m[1] + d * ny]), r = partAt([m[0] - d * nx, m[1] - d * ny]);
      if (l === r && l < 0) continue; S.push({ a: s.a, b: s.b, l, r, L, n: [nx, ny], con: l >= 0 && r >= 0 && l !== r ? (l < r ? l + '|' + r : r + '|' + l) : '', in: l === r, line: s.circ.has(l) !== s.circ.has(r) }); }   // line: a round bar on a flat face touches along a line, not over the chord it is drawn with
    S = S.filter(s => !s.in);
    /* contacts: chains of contact segments; at an 'edge' joint only the strips of width a at the open ends stay joined */
    const joints = []; for (const key of new Set(S.filter(s => s.con && !s.line).map(s => s.con))) {
      const [i, j] = key.split('|').map(Number), w = (o.joint && o.joint(parts[i].id, parts[j].id)) || { mode: 'bond' }, L = S.filter(s => s.con === key && !s.line), at = new Map(); L.forEach(s => { for (const v of [s.a, s.b]) { if (!at.has(v)) at.set(v, []); at.get(v).push(s); } });
      const J = { a: parts[i].id, b: parts[j].id, mode: w.mode, len: L.reduce((q, s) => q + s.L, 0), full: w.mode === 'bond', ends: 0 }; joints.push(J);
      L.forEach(s => { s.join = w.mode === 'bond'; }); if (w.mode !== 'edge') continue;
      const ends = [...at.entries()].filter(([, l]) => l.length === 1).map(([v]) => v); J.ends = ends.length; if (!ends.length) { L.forEach(s => { s.join = true; }); J.full = true; J.closed = true; continue; }
      const cut = new Map(); for (const e of ends) { let v = e, s = at.get(v)[0], left = w.a; const seen = new Set(); while (s && left > 1e-9 * size && !seen.has(s)) { seen.add(s); if (!cut.has(s)) cut.set(s, []); const at0 = v === s.a; if (s.L <= left * (1 + 1e-9)) { cut.get(s).push([0, 1]); left -= s.L; } else { const q = left / s.L; cut.get(s).push(at0 ? [0, q] : [1 - q, 1]); left = 0; } const u = at0 ? s.b : s.a; s = (at.get(u) || []).find(x => x !== s); v = u; } }
      for (const [s, iv] of cut) { iv.sort((x, y) => x[0] - y[0]); const c = [0]; iv.forEach(x => c.push(x[0], x[1])); c.push(1); const t = [...new Set(c.map(x => +Math.max(0, Math.min(1, x)).toFixed(12)))].sort((x, y) => x - y), A = P[s.a], B = P[s.b], ids = t.map((x, k) => k === 0 ? s.a : k === t.length - 1 ? s.b : (P.push([A[0] + x * (B[0] - A[0]), A[1] + x * (B[1] - A[1])]), P.length - 1)); S.splice(S.indexOf(s), 1);
        for (let k = 0; k + 1 < t.length; k++) { const m = (t[k] + t[k + 1]) / 2; S.push({ ...s, a: ids[k], b: ids[k + 1], L: s.L * (t[k + 1] - t[k]), join: iv.some(x => m > x[0] && m < x[1]), strip: true }); } }
      J.full = S.filter(s => s.con === key && !s.line).every(s => s.join);
    }
    /* element size: the thickness across the material behind each segment (at three points), not more than 1/8 of the part's longer side; it grows by 0.4 of the distance away */
    const ext = parts.map(q => { const v = q.L.filter(l => l.s > 0).flatMap(l => l.P); return Math.max(Math.max(...v.map(p => p[0])) - Math.min(...v.map(p => p[0])), Math.max(...v.map(p => p[1])) - Math.min(...v.map(p => p[1]))); });
    const ray = (m, d, self) => { let b = Infinity; for (const s of S) { if (s === self) continue; const p = P[s.a], q = P[s.b], ex = q[0] - p[0], ey = q[1] - p[1], det = d[0] * ey - d[1] * ex; if (Math.abs(det) < 1e-14 * size) continue; const wx = p[0] - m[0], wy = p[1] - m[1], t = (wx * ey - wy * ex) / det, u = (wx * d[1] - wy * d[0]) / det; if (t > 2 * eps && u >= -1e-9 && u <= 1 + 1e-9 && t < b) b = t; } return b; };
    const Hs = S.map(s => { let h = Infinity; const a = P[s.a], b = P[s.b]; for (const q of [0.12, 0.5, 0.88]) { const m = [a[0] + q * (b[0] - a[0]), a[1] + q * (b[1] - a[1])]; for (const [w, sg] of [[s.l, 1], [s.r, -1]]) if (w >= 0) { const d = ray(m, [sg * s.n[0], sg * s.n[1]], s); h = Math.min(h, d === Infinity ? ext[w] / 8 : d, ext[w] / 8); } } return Math.max(h, size / 4000) * scale; });
    S.forEach((s, i) => { if (s.strip && s.join) Hs[i] = Math.min(Hs[i], s.L / 2); });
    const hAt = p => { let h = Infinity; for (let i = 0; i < S.length; i++) { if (Hs[i] >= h) continue; h = Math.min(h, Hs[i] + 0.4 * segDist(p, P[S[i].a], P[S[i].b])); } return h; };
    const T = Tri(box), vid = P.map(() => -1), at = i => { if (vid[i] < 0) vid[i] = T.add(P[i][0], P[i][1]); return vid[i]; };
    const segs = []; const put = (s, a, b, d) => { const A = P[a], B = P[b], L = H(B[0] - A[0], B[1] - A[1]), m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; if (L > 1.25 * hAt(m) && d < 14) { P.push(m); vid.push(-1); const k = P.length - 1; put(s, a, k, d + 1); put(s, k, b, d + 1); } else segs.push({ a, b, s, ok: false }); };
    S.forEach(s => put(s, s.a, s.b, 0));
    const pts = new Set(); segs.forEach(s => { pts.add(s.a); pts.add(s.b); }); const cellSz = size / 24; [...pts].sort((i, j) => { const a = Math.floor((P[i][0] - box[0]) / cellSz), b = Math.floor((P[j][0] - box[0]) / cellSz); return a - b || (a % 2 ? P[j][1] - P[i][1] : P[i][1] - P[j][1]); }).forEach(at);
    if (T.X.length > 60000) throw new Error('too many elements');
    /* every segment must be an edge of the triangulation and no point may lie in the circle on it: else it is cut in half; then triangles too flat or too large get a point */
    const MAXP = 40000, grid = new Map(), gs = Math.max(size / 60, 1e-9), gk = (x, y) => Math.floor((x - box[0]) / gs) + ',' + Math.floor((y - box[1]) / gs);
    const reg = s => { const A = P[s.a], B = P[s.b], r = H(B[0] - A[0], B[1] - A[1]) / 2, m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; s.m = m; s.r2 = r * r * (1 - 1e-9); for (let x = m[0] - r; ; x += gs) { const X = Math.min(x, m[0] + r); for (let y = m[1] - r; ; y += gs) { const Y = Math.min(y, m[1] + r), k = gk(X, Y); if (!grid.has(k)) grid.set(k, new Set()); grid.get(k).add(s); if (y >= m[1] + r) break; } if (x >= m[0] + r) break; } s.live = true; };
    segs.forEach(reg); let live = segs.slice(); const hits = (x, y) => { const L = grid.get(gk(x, y)), r = []; if (L) for (const s of L) if (s.live && (x - s.m[0]) ** 2 + (y - s.m[1]) ** 2 < s.r2) r.push(s); return r; };
    const enc = []; const len = s => H(P[s.b][0] - P[s.a][0], P[s.b][1] - P[s.a][1]);
    const tooShort = s => len(s) < 0.12 * hAt(s.m);
    const onAdd = v => { const x = T.X[v], y = T.Y[v]; for (const s of hits(x, y)) if (vid[s.a] !== v && vid[s.b] !== v) enc.push(s); };
    const split = s => { if (!s.live) return; s.live = false; P.push(s.m.slice()); const k = P.length - 1; vid.push(-1); const v = at(k), a = { a: s.a, b: k, s: s.s }, b = { a: k, b: s.b, s: s.s }; reg(a); reg(b); live.push(a, b); onAdd(v); for (const q of [a, b]) for (const w of [...near(q)]) if (w !== vid[q.a] && w !== vid[q.b] && (T.X[w] - q.m[0]) ** 2 + (T.Y[w] - q.m[1]) ** 2 < q.r2) { enc.push(q); break; } };
    const near = q => { const o = new Set(), t = T.locate(q.m[0], q.m[1]); for (const u of [t, T.N[3 * t], T.N[3 * t + 1], T.N[3 * t + 2]]) if (u >= 0) for (let k = 0; k < 3; k++) if (T.V[3 * u + k] > 2) o.add(T.V[3 * u + k]); return o; };
    const edgeSet = () => { const E = new Set(); for (let t = 0; t < T.dead.length; t++) if (!T.dead[t]) for (let k = 0; k < 3; k++) { const a = T.V[3 * t + k], b = T.V[3 * t + (k + 1) % 3]; E.add(a < b ? a * 1e6 + b : b * 1e6 + a); } return E; };
    const conform = () => { for (let it = 0; it < 40; it++) { while (enc.length) { const s = enc.pop(); if (s.live && !tooShort(s)) split(s); } const E = edgeSet(); let n = 0; for (const s of live.filter(s => s.live)) { const a = vid[s.a], b = vid[s.b]; if (!E.has(a < b ? a * 1e6 + b : b * 1e6 + a)) { split(s); n++; } } live = live.filter(s => s.live); if (!n && !enc.length) return true; if (T.X.length > MAXP) return false; } return false; };
    for (let v = 3; v < T.X.length; v++) onAdd(v);
    if (!conform()) throw new Error('the outline could not be meshed');
    const queue = []; for (let t = 0; t < T.dead.length; t++) if (!T.dead[t]) queue.push(t);
    const part3 = t => { const a = T.V[3 * t], b = T.V[3 * t + 1], c = T.V[3 * t + 2]; return a < 3 || b < 3 || c < 3 ? -1 : partAt([(T.X[a] + T.X[b] + T.X[c]) / 3, (T.Y[a] + T.Y[b] + T.Y[c]) / 3]); };
    for (let q = 0; q < queue.length && T.X.length < MAXP; q++) { const t = queue[q]; if (T.dead[t]) continue; const a = T.V[3 * t], b = T.V[3 * t + 1], c = T.V[3 * t + 2]; if (a < 3 || b < 3 || c < 3) continue;
      const ax = T.X[a], ay = T.Y[a], bx = T.X[b] - ax, by = T.Y[b] - ay, cx = T.X[c] - ax, cy = T.Y[c] - ay, d = 2 * (bx * cy - by * cx), b2 = bx * bx + by * by, c2 = cx * cx + cy * cy, e2 = (cx - bx) ** 2 + (cy - by) ** 2, ux = (cy * b2 - by * c2) / d, uy = (bx * c2 - cx * b2) / d, r = H(ux, uy), l = Math.sqrt(Math.min(b2, c2, e2)), g = [ax + (bx + cx) / 3, ay + (by + cy) / 3];
      const flat = r > 1.5 * l && l > 0.1 * hAt(g), large = r > 0.85 * hAt(g); if (!(flat || large)) continue; if (part3(t) < 0) continue;
      const x = ax + ux, y = ay + uy, S1 = hits(x, y).filter(s => !tooShort(s));
      if (S1.length) { S1.forEach(split); while (enc.length) { const s = enc.pop(); if (s.live && !tooShort(s)) split(s); } if (!T.dead[t]) queue.push(t); }
      else { if (partAt([x, y]) < 0) continue; const n0 = T.X.length, v = T.add(x, y); if (T.X.length === n0) continue; onAdd(v); while (enc.length) { const s = enc.pop(); if (s.live && !tooShort(s)) split(s); } }
      for (let k = 0; k < T.made.length; k++) queue.push(T.made[k]); if (queue.length > 3e5) break; }
    if (!conform()) throw new Error('the outline could not be meshed');
    /* triangles of the material, with their part; a node on a contact is one node per part, joined again where the joint passes shear */
    const tri = [], of = []; for (let t = 0; t < T.dead.length; t++) { if (T.dead[t]) continue; const p = part3(t); if (p < 0) continue; tri.push([T.V[3 * t], T.V[3 * t + 1], T.V[3 * t + 2]]); of.push(p); }
    const key = (a, b) => a < b ? a * 1e6 + b : b * 1e6 + a, con = new Map(); live.forEach(s => { if (s.s.con) con.set(key(vid[s.a], vid[s.b]), s.s); });
    const ids = new Map(), xy = [], uf = [], node = (v, p) => { const k = v + '|' + p; if (!ids.has(k)) { ids.set(k, xy.length); uf.push(xy.length); xy.push(typeof v === 'number' ? [T.X[v], T.Y[v]] : null); } return ids.get(k); };
    const fd = i => { while (uf[i] !== i) { uf[i] = uf[uf[i]]; i = uf[i]; } return i; }, un = (i, j) => { i = fd(i); j = fd(j); if (i !== j) uf[Math.max(i, j)] = Math.min(i, j); };
    const el = tri.map((t, e) => { const p = of[e], c = t.map(v => node(v, p)), m = [0, 1, 2].map(k => { const a = t[k], b = t[(k + 1) % 3], q = node('m' + key(a, b), p); if (!xy[q]) xy[q] = [(T.X[a] + T.X[b]) / 2, (T.Y[a] + T.Y[b]) / 2]; return q; }); return [...c, ...m]; });
    const edges = new Map(); tri.forEach((t, e) => { for (let k = 0; k < 3; k++) { const q = key(t[k], t[(k + 1) % 3]); if (!edges.has(q)) edges.set(q, []); edges.get(q).push(e); } });
    const ties = []; for (const [q, l] of edges) if (l.length === 2 && of[l[0]] !== of[l[1]]) { const s = con.get(q), a = Math.floor(q / 1e6), b = q - a * 1e6; ties.push({ q, a, b, p: of[l[0]], r: of[l[1]], join: s ? s.join : true, con: s && !s.line ? s.con : '' }); }
    const join = all1 => { for (let i = 0; i < uf.length; i++) uf[i] = i; for (const t of ties) if (t.join || (all1 && all1(t))) { un(ids.get(t.a + '|' + t.p), ids.get(t.a + '|' + t.r)); un(ids.get(t.b + '|' + t.p), ids.get(t.b + '|' + t.r)); un(ids.get('m' + t.q + '|' + t.p), ids.get('m' + t.q + '|' + t.r)); } return uf.map((_, i) => fd(i)); };
    return { xy, el, of, parts, join, joints, ties, box, size, segs: live, P, hAt, S, scale };
  }

  /* ------------------------------------------------------------------ solver: symmetric positive definite, profile storage, reverse Cuthill-McKee order */
  function order(n, adj) {
    const deg = adj.map(a => a.length), seen = new Uint8Array(n), out = [];
    const bfs = s => { const lv = new Map([[s, 0]]); let q = [s], far = s; while (q.length) { const nx = []; for (const v of q) for (const w of adj[v]) if (!lv.has(w)) { lv.set(w, lv.get(v) + 1); nx.push(w); } if (nx.length) far = nx.reduce((a, b) => deg[b] < deg[a] ? b : a); q = nx; } return far; };
    for (let i = 0; i < n; i++) { if (seen[i]) continue; const s = bfs(bfs(i)); seen[s] = 1; const st = out.length; out.push(s); for (let k = st; k < out.length; k++) { const w = adj[out[k]].filter(x => !seen[x]).sort((a, b) => deg[a] - deg[b]); w.forEach(x => { seen[x] = 1; out.push(x); }); } }
    return out.reverse();
  }
  function system(M, map) {   // map: node -> merged node
    const num = new Map(), eq = M.xy.map((_, i) => { const r = map[i]; if (!num.has(r)) num.set(r, num.size); return num.get(r); }), n = num.size, A = Array.from({ length: n }, () => new Set());
    for (const e of M.el) for (const i of e) for (const j of e) if (eq[i] !== eq[j]) A[eq[i]].add(eq[j]);
    const ord = order(n, A.map(s => [...s])), pos = new Int32Array(n); ord.forEach((v, i) => { pos[v] = i; });
    const comp = new Int32Array(n).fill(-1); let nc = 0; for (let i = 0; i < n; i++) if (comp[i] < 0) { const st = [i]; comp[i] = nc; while (st.length) { const v = st.pop(); for (const w of A[v]) if (comp[w] < 0) { comp[w] = nc; st.push(w); } } nc++; }
    const row = eq.map(i => pos[i]), rc = new Int32Array(n); for (let i = 0; i < n; i++) rc[pos[i]] = comp[i];
    const lo = new Int32Array(n); for (let i = 0; i < n; i++) lo[i] = i; for (const e of M.el) { let m = Infinity; for (const i of e) m = Math.min(m, row[i]); for (const i of e) if (m < lo[row[i]]) lo[row[i]] = m; }
    const ptr = new Float64Array(n + 1); for (let i = 0; i < n; i++) ptr[i + 1] = ptr[i] + i - lo[i] + 1; if (ptr[n] > 6e7) throw new Error('the section is too large for the solver');
    return { n, row, rc, nc, lo, ptr, K: new Float64Array(ptr[n]) };
  }
  function factor(s) {
    const { n, lo, ptr, K, rc, nc } = s, fix = new Uint8Array(nc); // one node of each piece is held (warping is free of a constant)
    for (let i = 0; i < n; i++) if (!fix[rc[i]]) { fix[rc[i]] = 1; K[ptr[i] + i - lo[i]] *= 1e12; }
    for (let i = 0; i < n; i++) { const li = lo[i], pi = ptr[i] - li; for (let j = li; j < i; j++) { const lj = lo[j], pj = ptr[j] - lj; let v = K[pi + j]; for (let k = Math.max(li, lj); k < j; k++) v -= K[pi + k] * K[pj + k]; K[pi + j] = v / K[pj + j]; }
      let d = K[pi + i]; for (let k = li; k < i; k++) d -= K[pi + k] ** 2; if (!(d > 0)) throw new Error('the solution failed'); K[pi + i] = Math.sqrt(d); }
    return s;
  }
  function solve(s, F) { const { n, lo, ptr, K } = s, x = Float64Array.from(F); for (let i = 0; i < n; i++) { const li = lo[i], p = ptr[i] - li; let v = x[i]; for (let k = li; k < i; k++) v -= K[p + k] * x[k]; x[i] = v / K[p + i]; } for (let i = n - 1; i >= 0; i--) { const li = lo[i], p = ptr[i] - li, v = x[i] /= K[p + i]; for (let k = li; k < i; k++) x[k] -= K[p + k] * v; } return x; }

  /* 6-node triangle: 6-point rule (exact to degree 4) */
  const QP = (() => { const a1 = 0.445948490915965, a2 = 0.091576213509771, w1 = 0.223381589678011, w2 = 0.109951743655322, L = []; for (const [a, w] of [[a1, w1], [a2, w2]]) for (const p of [[1 - 2 * a, a, a], [a, 1 - 2 * a, a], [a, a, 1 - 2 * a]]) L.push([p, w]); return L; })();
  const shape = l => { const [a, b, c] = l; return [a * (2 * a - 1), b * (2 * b - 1), c * (2 * c - 1), 4 * a * b, 4 * b * c, 4 * c * a]; };
  const dshape = l => { const [a, b, c] = l; return [[4 * a - 1, 0, 0], [0, 4 * b - 1, 0], [0, 0, 4 * c - 1], [4 * b, 4 * a, 0], [0, 4 * c, 4 * b], [4 * c, 0, 4 * a]]; };
  const Q = QP.map(([l, w]) => ({ l, w, N: shape(l), d: dshape(l) }));
  function geo(M, e) { const p = M.xy[M.el[e][0]], q = M.xy[M.el[e][1]], r = M.xy[M.el[e][2]], A = crs(p, q, r) / 2; return { p, q, r, A, g: [[(q[1] - r[1]) / (2 * A), (r[0] - q[0]) / (2 * A)], [(r[1] - p[1]) / (2 * A), (p[0] - r[0]) / (2 * A)], [(p[1] - q[1]) / (2 * A), (q[0] - p[0]) / (2 * A)]] }; }
  const grads = (d, g) => d.map(v => [v[0] * g[0][0] + v[1] * g[1][0] + v[2] * g[2][0], v[0] * g[0][1] + v[1] * g[1][1] + v[2] * g[2][1]]);

  /* area properties weighted by n, about the weighted centroid */
  function areas(M) {
    let A = 0, Ag = 0, Sx = 0, Sy = 0, a = 0, b = 0, c = 0; M.el.forEach((_, e) => { const G = geo(M, e), n = M.parts[M.of[e]].n; Ag += G.A; for (const q of Q) { const x = q.l[0] * G.p[0] + q.l[1] * G.q[0] + q.l[2] * G.r[0], y = q.l[0] * G.p[1] + q.l[1] * G.q[1] + q.l[2] * G.r[1], w = q.w * G.A * n; A += w; Sx += w * y; Sy += w * x; a += w * y * y; b += w * x * x; c += w * x * y; } });
    const cx = Sy / A, cy = Sx / A; return { A, Ag, cx, cy, Ix: a - A * cy * cy, Iy: b - A * cx * cx, Ixy: c - A * cx * cy };
  }
  function run(M, R, map, nu, shear) {
    const s = system(M, map), Fw = new Float64Array(s.n), Fp = new Float64Array(s.n), Fq = new Float64Array(s.n), { cx, cy, Ix, Iy, Ixy } = R; let Ip = 0;
    M.el.forEach((el, e) => { const G = geo(M, e), g = M.parts[M.of[e]].n, k = new Float64Array(36), fw = new Float64Array(6), fp = new Float64Array(6), fq = new Float64Array(6);
      for (const q of Q) { const x = q.l[0] * G.p[0] + q.l[1] * G.q[0] + q.l[2] * G.r[0] - cx, y = q.l[0] * G.p[1] + q.l[1] * G.q[1] + q.l[2] * G.r[1] - cy, B = grads(q.d, G.g), w = q.w * G.A * g; Ip += w * (x * x + y * y);
        const r = x * x - y * y, z = 2 * x * y, d1 = Ix * r - Ixy * z, d2 = Ixy * r + Ix * z, h1 = -Ixy * r + Iy * z, h2 = -Iy * r - Ixy * z, c1 = 2 * (1 + nu) * (Ix * x - Ixy * y), c2 = 2 * (1 + nu) * (Iy * y - Ixy * x);
        for (let i = 0; i < 6; i++) { fw[i] += w * (y * B[i][0] - x * B[i][1]); if (shear) { fp[i] += w * (nu / 2 * (B[i][0] * d1 + B[i][1] * d2) + q.N[i] * c1); fq[i] += w * (nu / 2 * (B[i][0] * h1 + B[i][1] * h2) + q.N[i] * c2); } for (let j = 0; j <= i; j++) k[6 * i + j] += w * (B[i][0] * B[j][0] + B[i][1] * B[j][1]); } }
      for (let i = 0; i < 6; i++) { const a = s.row[el[i]]; Fw[a] += fw[i]; Fp[a] += fp[i]; Fq[a] += fq[i]; for (let j = 0; j <= i; j++) { const b = s.row[el[j]], v = k[6 * i + j]; if (a >= b) s.K[s.ptr[a] + b - s.lo[a]] += v; else s.K[s.ptr[b] + a - s.lo[b]] += v; if (a === b && i !== j) s.K[s.ptr[a] + b - s.lo[a]] += v; } } });
    factor(s); const w = solve(s, Fw); let wF = 0; for (let i = 0; i < s.n; i++) wF += w[i] * Fw[i];
    const o = { J: Ip - wF, Ip, wF, pieces: s.nc, dof: s.n, w: M.xy.map((_, i) => w[s.row[i]]) };
    if (shear) { o.psi = solve(s, Fp); o.phi = solve(s, Fq); const f = v => M.xy.map((_, i) => v[s.row[i]]); o.psi = f(o.psi); o.phi = f(o.phi); }
    return o;
  }
  /* C_w and the shear centre from the warping function about the centroid (Trefftz) */
  function warping(M, R, w) {
    let Qw = 0, Iw = 0, Ixw = 0, Iyw = 0; M.el.forEach((el, e) => { const G = geo(M, e), n = M.parts[M.of[e]].n; for (const q of Q) { const x = q.l[0] * G.p[0] + q.l[1] * G.q[0] + q.l[2] * G.r[0] - R.cx, y = q.l[0] * G.p[1] + q.l[1] * G.q[1] + q.l[2] * G.r[1] - R.cy, W = q.w * G.A * n; let v = 0; for (let i = 0; i < 6; i++) v += q.N[i] * w[el[i]]; Qw += W * v; Iw += W * v * v; Ixw += W * x * v; Iyw += W * y * v; } });
    const D = R.Ix * R.Iy - R.Ixy ** 2, xs = (R.Ixy * Ixw - R.Iy * Iyw) / D, ys = (R.Ix * Ixw - R.Ixy * Iyw) / D;
    return { xo: xs, yo: ys, Cw: Iw - Qw * Qw / R.A - ys * Ixw + xs * Iyw, Iw, Qw, Ixw, Iyw };
  }
  /* stress at the nodes of each element, averaged over the elements of one part (and material) that share the node */
  function nodal(M, map, f) {   // f(e, x, y, B, el) -> [tx, ty]
    const S = new Map(), at = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5]], D = at.map(dshape), key = (i, e) => map[i] * 1024 + M.of[e];
    M.el.forEach((el, e) => { const G = geo(M, e); at.forEach((l, k) => { const x = l[0] * G.p[0] + l[1] * G.q[0] + l[2] * G.r[0], y = l[0] * G.p[1] + l[1] * G.q[1] + l[2] * G.r[1], t = f(e, x, y, grads(D[k], G.g), el), q = key(el[k], e); let s = S.get(q); if (!s) S.set(q, s = [0, 0, 0]); s[0] += G.A * t[0]; s[1] += G.A * t[1]; s[2] += G.A; }); });
    return M.el.map((el, e) => el.map(i => { const s = S.get(key(i, e)); return [s[0] / s[2], s[1] / s[2]]; }));
  }

  /* inside corners of the outline (and the ends of an open contact): the elastic stress of a sharp corner has no limit there. [x, y, r]: r = a quarter of the thickness */
  function corners(M, map) {
    const ang = new Map(), at = new Map(), edge = new Map(); M.el.forEach(el => { for (let k = 0; k < 3; k++) { const a = M.xy[el[k]], b = M.xy[el[(k + 1) % 3]], c = M.xy[el[(k + 2) % 3]], q = map[el[k]], t = Math.atan2(crs(a, b, c), (b[0] - a[0]) * (c[0] - a[0]) + (b[1] - a[1]) * (c[1] - a[1])); ang.set(q, (ang.get(q) || 0) + t); at.set(q, a); const m = map[el[3 + k]]; edge.set(m, (edge.get(m) || 0) + 1); } });
    const free = new Set(); M.el.forEach(el => { for (let k = 0; k < 3; k++) if (edge.get(map[el[3 + k]]) === 1) { free.add(map[el[k]]); free.add(map[el[(k + 1) % 3]]); } });
    const out = []; for (const q of free) if (ang.get(q) > PI * 1.12) { const p = at.get(q); out.push([p[0], p[1], 0.25 * M.hAt(p) / M.scale]); } return out;
  }

  function analyze(o) {
    const t0 = Date.now(), nu = o.nu == null ? 0.3 : o.nu;
    try {
      const M = mesh(o, o.scale || 0.35), R = areas(M);
      if (o.area && Math.abs(R.Ag - o.area) > 0.005 * o.area) return { ok: false, why: `the mesh covers ${R.Ag.toPrecision(5)} of the ${o.area.toPrecision(5)} in\u00b2 of the section (do parts overlap?)` };
      const map = M.join(), T1 = run(M, R, map, nu, true); let C = T1, cmap = map, bonded = [];
      if (T1.pieces > 1) { const off = new Set(M.ties.filter(t => !t.join && t.con).map(t => t.con)); if (off.size) { cmap = M.join(t => off.has(t.con)); C = run(M, R, cmap, nu, true); bonded = M.joints.filter(j => j.mode === 'off').map(j => [j.a, j.b]); } }
      const one = C.pieces === 1, W = one ? warping(M, R, C.w) : null, D = 2 * (1 + nu) * (R.Ix * R.Iy - R.Ixy ** 2), n = e => M.parts[M.of[e]].n;
      const gr = (B, el, v) => { let a = 0, b = 0; for (let i = 0; i < 6; i++) { a += B[i][0] * v[el[i]]; b += B[i][1] * v[el[i]]; } return [a, b]; };
      const out = { ok: true, A: R.Ag, An: R.A, c: [R.cx, R.cy], Ix: R.Ix, Iy: R.Iy, Ixy: R.Ixy, J: T1.J, pieces: T1.pieces, one, Jbond: C.J, Cw: W ? W.Cw : null, xo: W ? W.xo : null, yo: W ? W.yo : null, sc: W ? [R.cx + W.xo, R.cy + W.yo] : null,
        Ip: T1.Ip, wF: T1.wF, W, wC: C.w, bondedForCw: bonded, joints: M.joints, corners: corners(M, map), dof: T1.dof, elements: M.el.length, mesh: M, nu };
      if (one && out.sc) { let kx = 0, ky = 0; M.el.forEach((el, e) => { const G = geo(M, e); for (const q of Q) { const x = q.l[0] * G.p[0] + q.l[1] * G.q[0] + q.l[2] * G.r[0] - R.cx, y = q.l[0] * G.p[1] + q.l[1] * G.q[1] + q.l[2] * G.r[1] - R.cy, B = grads(q.d, G.g), r = x * x - y * y, z = 2 * x * y, w = q.w * G.A * n(e), a = gr(B, el, C.psi), b = gr(B, el, C.phi);
        kx += w * ((a[0] - nu / 2 * (R.Ix * r - R.Ixy * z)) ** 2 + (a[1] - nu / 2 * (R.Ixy * r + R.Ix * z)) ** 2); ky += w * ((b[0] - nu / 2 * (-R.Ixy * r + R.Iy * z)) ** 2 + (b[1] - nu / 2 * (-R.Iy * r - R.Ixy * z)) ** 2); } }); out.Avx = D * D / kx; out.Avy = D * D / ky; }
      /* shear stress for T (torsion), V_x and V_y through the shear centre: at the 6 nodes of each element; the resultants of a unit load */
      out.tauT = () => nodal(M, map, (e, x, y, B, el) => { const g = gr(B, el, T1.w); return [n(e) / T1.J * (g[0] - (y - R.cy)), n(e) / T1.J * (g[1] + (x - R.cx))]; });
      out.tauV = dir => one ? nodal(M, cmap, (e, x, y, B, el) => { x -= R.cx; y -= R.cy; const r = x * x - y * y, z = 2 * x * y; if (dir === 'x') { const g = gr(B, el, C.psi); return [n(e) / D * (g[0] - nu / 2 * (R.Ix * r - R.Ixy * z)), n(e) / D * (g[1] - nu / 2 * (R.Ixy * r + R.Ix * z))]; }
        const g = gr(B, el, C.phi); return [n(e) / D * (g[0] - nu / 2 * (-R.Ixy * r + R.Iy * z)), n(e) / D * (g[1] - nu / 2 * (-R.Iy * r - R.Ixy * z))]; }) : null;
      out.ms = Date.now() - t0; return out;
    } catch (e) { return { ok: false, why: e.message || String(e), ms: Date.now() - t0 }; }
  }
  const api = { analyze, _: { mesh, graph, Tri, thin, area, geo } };
  root.SharedSectionFea = api; if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
