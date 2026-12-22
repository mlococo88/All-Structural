/* shared/plate-fea.js — 3D shell finite element analysis of a base plate (window.SharedPlateFea).
   Classic script, no DOM, no state, no storage. Created 2026-12-22 (BPFEA) for BasePlateAnchorDesigner.html. Runs in the page,
   in a Web Worker (workerSource()) and in Node (tests/engine/plate-fea.test.mjs).

   WHAT IS MODELLED
   - Plate: flat 4-node shell elements at the mid-surface. Bending + transverse shear: Reissner-Mindlin, shear strains
     interpolated from the edge mid-points (MITC4, Bathe & Dvorkin 1985: no shear locking, passes the bending patch test), shear
     factor 5/6. Membrane: bilinear + 4 incompatible modes condensed in each element (QM6, Taylor, Beresford & Wilson 1976: no
     in-plane bending locking, passes the patch test).
   - Column stub: the same shell element, elastic, as walls (W: 2 flanges + web on their centrelines; rectangular tube: 4 walls;
     round tube: facets), 6 degrees of freedom per node, with a small penalty that ties the rotation about the wall's normal to the
     in-plane rotation of the wall (Hughes & Brezzi 1989). The top of the stub is a rigid section on which the loads act. The stub is
     condensed once to its base nodes. It stands for a long column: its default height is such that the rigid top no longer restrains
     warping (W) or distortion (tubes) at the base; the rows of elements grow upward.
   - Weld (rigid): each base node of the stub follows the plate's top face at its position (u, v, w and the two rotations about
     horizontal axes: interpolated from the plate element that contains it, with the half-thickness offset), so the plate and stub
     meshes need not match. Weld size and flexibility are not modelled.
   - Concrete / grout: compression-only bedding, pressure p = Kc·(−w) where w < 0, no tension; integrated at 4 × 4 points in every
     plate element. No friction, no cracking, no crushing cap.
   - Anchors: a spring Ka on the mean vertical displacement of the nut / washer ring (uniform pressure over the ring, radii ri to
     ro; the ring is not stiffened against rotation); tension-only, or both directions with no bedding (open stand-off).
     Bolt holes are not modelled. No pretension.
   - Horizontal: one spring Ka per anchor in x and y at the plate mid-surface: equal springs, only there to hold the plate. The
     loads act so that their resultant at the plate MID-SURFACE below the column centroid is the given P, Vx, Vy, Mx, My, T.
   - Plate steel: elastic - linear hardening, von Mises, associated flow, σz = 0 in every layer (13 points through the thickness: four
     4-point Gauss-Lobatto rules, so both faces are points; the elastic D and the plastic moment Fy·t²/4 are exact, a partly
     yielded section within 1.1 %); the transverse
     shear stress (constant through the thickness, shear factor 5/6) counts in the yield criterion; radial return and its
     consistent tangent (Simo & Taylor 1986).
   - Small displacements and rotations.

   SOLUTION
   Newton-Raphson with a line search on the residual (the incremental problem is convex: compression-only bedding, tension-only
   springs, hardening plasticity). Contact and springs have no gap and no preload, so the elastic response is proportional to the
   load: the load at first yield is λ_y = Fy/σ_max exactly, and only the part from λ_y to 1 is stepped. Sparse multifrontal
   Cholesky, approximate-minimum-degree ordering. A result is only marked converged when
   the residual at the full load is below tol; otherwise its values belong to the load factor `lambda` and are not a design result.

   SIGNS: x, y, z right-handed, z up, origin at the plate centre. Rotations and moments by the right-hand rule. w up. P > 0 =
   uplift; +Mx tension on the +y side; +My tension on the −x side (as BasePlateAnchorDesigner.html). UNITS: any consistent set
   (the tool: in, kip, kip-in, ksi). Stresses: + tension; top = +z face.

   API (window.SharedPlateFea)
   build(model)            -> prepared model (mesh, stub, ordering), reusable for every load of the same geometry
     model = { plate: { shape: 'rect', B, N, t, E, nu, Fy, Et },      B along x, N along y (or shape: 'circle', D); Fy = design yield (already reduced);
                                                                       Et = tangent modulus after yield
               column: null | { kind: 'W', b, d, tf, tw } | { kind: 'rect', b, d, t } | { kind: 'round', D, t }
                              + { x, y, H, E? },                        (x, y) = column centroid on the plate; H = stub height
                                                                       (default stubHeight(): long enough that its rigid top does not count)
               anchors: [{ x, y }], Ka, washer: { ro, ri }, anchorMode: 'tension' | 'both',
               Kc,                                                     0 = no bedding (open stand-off)
               h, hf,                                                  largest element size; size at the column walls and anchors
                                                                       (default hf = h: uniform)
               fix: [[node, dof], ...] }                               supports (tests); dof 0..4 = u, v, w, θx, θy
   autoMesh(model, level)  -> { h, hf, g, L }: automatic element sizes (rule at the function); level 1, 2, … finer by 2/3 each
   stubHeight(column, nu)  -> default stub height
   solve(prep, load, opt)  load = { P, Vx, Vy, Mx, My, T } at the column, and / or { nodal: [[node, dof, value], ...], q } (tests;
                           q = uniform pressure, + down); opt = { tol, plastic, minStep, maxStep, epStop, onStep }
                           (plastic: false = elastic steel; epStop = 0.15: stop when the plastic strain passes it before the full load)
                           -> { converged, reason, iterations, steps, lambdaY, T: [per anchor], sumT, C, xc, yc, smax, Abear,
                                eq: { P, Mx, My: residual of the reactions against the load }, epMax, epAt, vmMax, tauMax, wMax, wMin, u, ... }
   run(job, on)            -> every load of a job on one mesh, with the mesh check and automatic refinement (see the function)
   fields(prep, res)       nodal averages for plots: { w, vmTop, vmBot, epTop, epBot, p } and the stub's displaced nodes
   shellK(X, t, E, nu, o)  24 × 24 stiffness of one shell element in global axes (tests)
   workerSource()          text of a worker script: the same API, and { id, job } -> run(job) with progress messages */
(function (root) {
  'use strict';
  function factory() {
    'use strict';
    const G2 = 1 / Math.sqrt(3), GP = [[-G2, -G2], [G2, -G2], [G2, G2], [-G2, G2]];
    const XI = [-1, 1, 1, -1], ET = [-1, -1, 1, 1];
    /* 4-point Gauss rule (bedding) */
    const g4a = Math.sqrt(3 / 7 - 2 / 7 * Math.sqrt(6 / 5)), g4b = Math.sqrt(3 / 7 + 2 / 7 * Math.sqrt(6 / 5));
    const GX4 = [-g4b, -g4a, g4a, g4b], GW4 = [(18 - Math.sqrt(30)) / 36, (18 + Math.sqrt(30)) / 36, (18 + Math.sqrt(30)) / 36, (18 - Math.sqrt(30)) / 36];
    /* through the thickness: four 4-point Gauss-Lobatto rules (−t/2, −t/4, 0, t/4, t/2 shared); z in units of t/2, weights sum to 2 */
    const LZ = [], LW = [];
    { const r = Math.sqrt(0.2), x = [-1, -r, r, 1], w = [1 / 6, 5 / 6, 5 / 6, 1 / 6];
      for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) { if (i === 0 && k) { LW[LW.length - 1] += w[0] / 4; continue; } LZ.push(-0.75 + k / 2 + x[i] / 4); LW.push(w[i] / 4); } }
    const NL = LZ.length;   /* 13 */

    /* ---------------------------------------------------------------- element: flat quad in its own plane
       X = [[x, y] × 4] counter-clockwise. Returns per 2 × 2 point the strain matrices of the 5 dofs per node (u, v, w, θx, θy):
       dN (4 × [N,x N,y]), the incompatible-mode derivatives, the MITC4 shear rows and the weight j·1·1.
       Strains: ε = [u,x; v,y; u,y + v,x] + z·[θy,x; −θx,y; θy,y − θx,x]; γ = [w,x + θy; w,y − θx]. */
    function quad(X) {
      const at = (r, s) => {
        let xr = 0, yr = 0, xs = 0, ys = 0; const Nr = [], Ns = [], N = [];
        for (let i = 0; i < 4; i++) { const a = XI[i] * (1 + ET[i] * s) / 4, b = ET[i] * (1 + XI[i] * r) / 4; Nr.push(a); Ns.push(b); N.push((1 + XI[i] * r) * (1 + ET[i] * s) / 4);
          xr += a * X[i][0]; yr += a * X[i][1]; xs += b * X[i][0]; ys += b * X[i][1]; }
        return { N, Nr, Ns, xr, yr, xs, ys, j: xr * ys - yr * xs };
      };
      /* covariant shear rows at the edge mid-points: γ_r = w,r + x,r·θy − y,r·θx;  γ_s = w,s + x,s·θy − y,s·θx */
      const rowR = s => { const q = at(0, s), B = new Float64Array(20); for (let i = 0; i < 4; i++) { B[5 * i + 2] = q.Nr[i]; B[5 * i + 3] = -q.yr * q.N[i]; B[5 * i + 4] = q.xr * q.N[i]; } return B; };
      const rowS = r => { const q = at(r, 0), B = new Float64Array(20); for (let i = 0; i < 4; i++) { B[5 * i + 2] = q.Ns[i]; B[5 * i + 3] = -q.ys * q.N[i]; B[5 * i + 4] = q.xs * q.N[i]; } return B; };
      const rm = rowR(-1), rp = rowR(1), sm = rowS(-1), sp = rowS(1);
      const c0 = at(0, 0), pts = [];
      for (const [r, s] of GP) {
        const q = at(r, s), j = q.j, dN = new Float64Array(8), dA = new Float64Array(4), Bs = new Float64Array(40);
        if (!(j > 0)) throw new Error('plate-fea: element with a zero or negative area');
        for (let i = 0; i < 4; i++) { dN[2 * i] = (q.ys * q.Nr[i] - q.yr * q.Ns[i]) / j; dN[2 * i + 1] = (-q.xs * q.Nr[i] + q.xr * q.Ns[i]) / j; }
        /* incompatible modes 1 − r², 1 − s² with the centre Jacobian, scaled j0/j (Taylor's correction) */
        const pr = -2 * r / j, ps = -2 * s / j;   /* (j0/j)·(1/j0) */
        dA[0] = c0.ys * pr; dA[1] = -c0.xs * pr; dA[2] = -c0.yr * ps; dA[3] = c0.xr * ps;   /* φ1,x φ1,y φ2,x φ2,y */
        for (let k = 0; k < 20; k++) { const gr = 0.5 * (1 - s) * rm[k] + 0.5 * (1 + s) * rp[k], gs = 0.5 * (1 - r) * sm[k] + 0.5 * (1 + r) * sp[k];
          Bs[k] = (q.ys * gr - q.yr * gs) / j; Bs[20 + k] = (-q.xs * gr + q.xr * gs) / j; }
        pts.push({ N: q.N, dN, dA, Bs, w: j });
      }
      return { pts, at, area: pts.reduce((a, p) => a + p.w, 0) };
    }

    /* strain rows of a point: Bm (3 × 20), Bb (3 × 20), G (3 × 4, incompatible modes) */
    function strainRows(p) {
      const Bm = new Float64Array(60), Bb = new Float64Array(60), G = new Float64Array(12), d = p.dN, a = p.dA;
      for (let i = 0; i < 4; i++) { const k = 5 * i, x = d[2 * i], y = d[2 * i + 1];
        Bm[k] = x; Bm[20 + k + 1] = y; Bm[40 + k] = y; Bm[40 + k + 1] = x;
        Bb[k + 4] = x; Bb[20 + k + 3] = -y; Bb[40 + k + 4] = y; Bb[40 + k + 3] = -x; }
      G[0] = a[0]; G[1] = a[2]; G[4 + 2] = a[1]; G[4 + 3] = a[3]; G[8] = a[1]; G[9] = a[3]; G[10] = a[0]; G[11] = a[2];
      return { Bm, Bb, G };
    }
    function inv4(H) {   /* inverse of a symmetric positive definite 4 × 4 (Gauss-Jordan) */
      const M = Array.from(H), I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
      for (let c = 0; c < 4; c++) { const p = 1 / M[5 * c]; for (let j = 0; j < 4; j++) { M[4 * c + j] *= p; I[4 * c + j] *= p; }
        for (let r = 0; r < 4; r++) if (r !== c) { const f = M[4 * r + c]; if (f) for (let j = 0; j < 4; j++) { M[4 * r + j] -= f * M[4 * c + j]; I[4 * r + j] -= f * I[4 * c + j]; } } }
      return I;
    }
    /* elastic stiffness of a flat quad, 20 × 20 (u, v, w, θx, θy per node), incompatible modes condensed; Ka = the matrix that gives
       them, α = −Ka·u */
    function elastic20(Q, t, E, nu) {
      const c = E / (1 - nu * nu), A = [c, c * nu, 0, c * nu, c, 0, 0, 0, c * (1 - nu) / 2], Gs = 5 / 6 * E / 2 / (1 + nu) * t, I3 = t * t * t / 12;
      const K = new Float64Array(400), L = new Float64Array(80), H = new Float64Array(16);
      for (const p of Q.pts) {
        const r = p.sr || (p.sr = strainRows(p));
        const CB = new Float64Array(60), CD = new Float64Array(60), CG = new Float64Array(12);
        for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) { const a = A[3 * i + k] * p.w; if (!a) continue;
          for (let j = 0; j < 20; j++) { CB[20 * i + j] += a * t * r.Bm[20 * k + j]; CD[20 * i + j] += a * I3 * r.Bb[20 * k + j]; }
          for (let j = 0; j < 4; j++) CG[4 * i + j] += a * t * r.G[4 * k + j]; }
        for (let k = 0; k < 3; k++) {
          for (let i = 0; i < 20; i++) { const a = r.Bm[20 * k + i], b = r.Bb[20 * k + i]; if (a || b) for (let j = 0; j < 20; j++) K[20 * i + j] += a * CB[20 * k + j] + b * CD[20 * k + j]; }
          for (let i = 0; i < 4; i++) { const a = r.G[4 * k + i]; if (!a) continue; for (let j = 0; j < 20; j++) L[20 * i + j] += a * CB[20 * k + j]; for (let j = 0; j < 4; j++) H[4 * i + j] += a * CG[4 * k + j]; } }
        for (let m = 0; m < 2; m++) for (let i = 0; i < 20; i++) { const a = p.Bs[20 * m + i] * Gs * p.w; if (a) for (let j = 0; j < 20; j++) K[20 * i + j] += a * p.Bs[20 * m + j]; }
      }
      const Hi = inv4(H), Ka = new Float64Array(80);
      for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) for (let j = 0; j < 20; j++) Ka[20 * i + j] += Hi[4 * i + k] * L[20 * k + j];
      for (let i = 0; i < 20; i++) for (let k = 0; k < 4; k++) { const a = L[20 * k + i]; if (a) for (let j = 0; j < 20; j++) K[20 * i + j] -= a * Ka[20 * k + j]; }
      return { K, Ka };
    }
    /* 24 × 24 stiffness of a flat shell quad in global axes. X = [[x, y, z] × 4]; dofs u, v, w, θx, θy, θz per node.
       o.drill: penalty (fraction of G·t) that ties the rotation about the normal to ½(v,x − u,y) (default 1e-3) */
    const DRILL = 1e-3;
    function shellK(X, t, E, nu, o) {
      const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const un = a => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; }, dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const e1 = un(sub(X[1], X[0])), e3 = un(cr(sub(X[2], X[0]), sub(X[3], X[1]))), e2 = cr(e3, e1);
      const Q = quad(X.map(p => [dt(sub(p, X[0]), e1), dt(sub(p, X[0]), e2)]));
      const K20 = elastic20(Q, t, E, nu).K, K = new Float64Array(576), ix = i => 6 * ((i / 5) | 0) + i % 5;
      for (let i = 0; i < 20; i++) for (let j = 0; j < 20; j++) K[24 * ix(i) + ix(j)] = K20[20 * i + j];
      const gd = (o && o.drill !== undefined ? o.drill : DRILL) * E / 2 / (1 + nu) * t;
      for (const p of Q.pts) { const b = new Float64Array(24); for (let i = 0; i < 4; i++) { b[6 * i] = 0.5 * p.dN[2 * i + 1]; b[6 * i + 1] = -0.5 * p.dN[2 * i]; b[6 * i + 5] = p.N[i]; }
        for (let i = 0; i < 24; i++) if (b[i]) for (let j = 0; j < 24; j++) K[24 * i + j] += gd * p.w * b[i] * b[j]; }
      /* rotate: local = R·global per 3-block */
      const R = [...e1, ...e2, ...e3], T1 = new Float64Array(576), T2 = new Float64Array(576);
      for (let i = 0; i < 24; i++) for (let b = 0; b < 8; b++) for (let c = 0; c < 3; c++) { let s = 0; for (let k = 0; k < 3; k++) s += K[24 * i + 3 * b + k] * R[3 * k + c]; T1[24 * i + 3 * b + c] = s; }
      for (let b = 0; b < 8; b++) for (let c = 0; c < 3; c++) for (let j = 0; j < 24; j++) { let s = 0; for (let k = 0; k < 3; k++) s += R[3 * k + c] * T1[24 * (3 * b + k) + j]; T2[24 * (3 * b + c) + j] = s; }
      return T2;
    }

    /* ---------------------------------------------------------------- sparse multifrontal Cholesky
       Unknowns come in groups (a node's dofs). cliques = groups coupled by one element. keep = groups never eliminated (their
       Schur complement is the result: condensation of the stub). */
    function symbolic(size, cliques, keep) {
      const n = size.length, kept = new Uint8Array(n); (keep || []).forEach(g => { kept[g] = 1; });
      /* approximate minimum degree on the quotient graph: every clique starts as an element */
      const elem = cliques.map(c => c.slice()), alive = elem.map(() => true), ew = [], of = Array.from({ length: n }, () => []);
      elem.forEach((c, e) => { let w = 0; c.forEach(g => { of[g].push(e); w += size[g]; }); ew.push(w); });
      const deg = new Float64Array(n), done = new Uint8Array(n), mark = new Int32Array(n).fill(-1), order = [], struct = [];
      for (let g = 0; g < n; g++) { let d = 0; for (const e of of[g]) d += ew[e] - size[g]; deg[g] = d; }
      const nElim = n - (keep ? keep.length : 0);
      for (let step = 0; step < nElim; step++) {
        let v = -1, best = Infinity; for (let g = 0; g < n; g++) if (!done[g] && !kept[g] && deg[g] < best) { best = deg[g]; v = g; }
        const Lp = []; mark[v] = step;
        for (const e of of[v]) { for (const g of elem[e]) if (!done[g] && mark[g] !== step) { mark[g] = step; Lp.push(g); } alive[e] = false; elem[e] = null; }
        done[v] = 1; order.push(v); struct.push(Lp);
        const ne = elem.length; let wp = 0; for (const g of Lp) wp += size[g]; elem.push(Lp); alive.push(true); ew.push(wp);
        const out = new Map();   /* weight of L_e outside L_p */
        for (const g of Lp) { const l = []; for (const e of of[g]) if (alive[e]) { l.push(e); out.set(e, (out.has(e) ? out.get(e) : ew[e]) - size[g]); } of[g] = l; }
        for (const g of Lp) { let d = wp - size[g]; const l = []; for (const e of of[g]) { const o = out.get(e); if (o > 0) { d += o; l.push(e); } } l.push(ne); of[g] = l; deg[g] = d; }
        for (const [e, o] of out) if (!(o > 0)) { alive[e] = false; elem[e] = null; }   /* L_e inside L_p: absorbed */
        of[v] = null;
      }
      const pos = new Int32Array(n).fill(1 << 30); order.forEach((g, i) => { pos[g] = i; });
      /* supernodes: a child joins its parent when that adds few zeros */
      const sn = [], wait = new Map(), roots = [], wt = l => { let s = 0; for (const g of l) s += size[g]; return s; };
      for (let i = 0; i < nElim; i++) {
        const s = { piv: [order[i]], bnd: struct[i].slice(), kids: [], np: size[order[i]], nb: 0 }; s.nb = wt(s.bnd);
        for (const c of wait.get(order[i]) || []) {
          const z = c.np * (s.np + s.nb - c.nb);   /* zeros added */
          if (z <= 0 || z * 12 < (c.np + s.np) * (s.np + s.nb + c.np) || (c.np < 11 && s.np < 11 && s.np + s.nb - c.nb < 25)) { s.piv = c.piv.concat(s.piv); s.np += c.np; s.kids.push(...c.kids); c.dead = true; } else s.kids.push(c);
        }
        sn.push(s);
        let par = -1, pb = 1 << 30; for (const g of s.bnd) if (pos[g] < pb) { pb = pos[g]; par = g; }
        if (par >= 0) { if (!wait.has(par)) wait.set(par, []); wait.get(par).push(s); } else roots.push(s);
      }
      const nodes = sn.filter(s => !s.dead); let front0 = null;
      if (keep && keep.length) { front0 = { piv: [], bnd: keep.slice(), kids: roots.slice(), np: 0, nb: wt(keep), schur: true }; nodes.push(front0); }
      /* dof numbering: elimination order, kept groups last */
      const off = new Int32Array(n); let N = 0; for (const s of nodes) for (const g of s.piv) { off[g] = N; N += size[g]; } const nPiv = N;
      for (const g of keep || []) { off[g] = N; N += size[g]; }
      const home = new Int32Array(n).fill(-1); let maxF = 0, nnz = 0, flops = 0;
      nodes.forEach((s, k) => { s.k = k; s.nf = s.np + s.nb; maxF = Math.max(maxF, s.nf); nnz += s.np * s.nf; flops += s.np * s.nf * s.nf;
        s.idx = new Int32Array(s.nf); let q = 0; const loc = new Map(); s.bnd.sort((a, b) => off[a] - off[b]);
        for (const g of s.piv.concat(s.bnd)) { loc.set(g, q); for (let i = 0; i < size[g]; i++) s.idx[q++] = off[g] + i; } s.loc = loc; for (const g of s.piv) home[g] = k; });
      for (const s of nodes) for (const c of s.kids) { c.rel = new Int32Array(c.nb); let q = 0; for (const g of c.bnd) { const l = s.loc.get(g); for (let i = 0; i < size[g]; i++) c.rel[q++] = l + i; } }
      return { n, size, nodes, off, home, N, nPiv, maxF, nnz, flops, front0 };
    }
    /* front and positions of an element (list of groups) */
    function place(sym, groups) {
      let k = 1 << 30; for (const g of groups) { const h = sym.home[g]; if (h >= 0 && h < k) k = h; }
      if (k === 1 << 30) k = sym.front0.k;
      const s = sym.nodes[k], pos = []; for (const g of groups) { const l = s.loc.get(g); for (let i = 0; i < sym.size[g]; i++) pos.push(l + i); }
      return { k, pos: Int32Array.from(pos) };
    }
    /* partial Cholesky of the first p columns of the n × n front F (column-major, lower); false if a pivot is not positive */
    function pchol(F, n, p) {
      let j = 0;
      for (; j + 3 < p; j += 4) {
        const c0 = j * n, c1 = c0 + n, c2 = c1 + n, c3 = c2 + n;
        for (let q = 0; q < 4; q++) { const cq = c0 + q * n;
          for (let r = 0; r < q; r++) { const cr = c0 + r * n, f = F[cr + j + q]; for (let i = j + q; i < n; i++) F[cq + i] -= f * F[cr + i]; }
          const d = F[cq + j + q]; if (!(d > 0)) return false; const s = 1 / Math.sqrt(d); for (let i = j + q; i < n; i++) F[cq + i] *= s; }
        let k = j + 4;
        for (; k + 1 < n; k += 2) { const ck = k * n, cl = ck + n, a0 = F[c0 + k], a1 = F[c1 + k], a2 = F[c2 + k], a3 = F[c3 + k], b0 = F[c0 + k + 1], b1 = F[c1 + k + 1], b2 = F[c2 + k + 1], b3 = F[c3 + k + 1];
          F[ck + k] -= a0 * a0 + a1 * a1 + a2 * a2 + a3 * a3;
          for (let i = k + 1; i < n; i++) { const x0 = F[c0 + i], x1 = F[c1 + i], x2 = F[c2 + i], x3 = F[c3 + i]; F[ck + i] -= a0 * x0 + a1 * x1 + a2 * x2 + a3 * x3; F[cl + i] -= b0 * x0 + b1 * x1 + b2 * x2 + b3 * x3; } }
        if (k < n) { const ck = k * n; for (let i = k; i < n; i++) F[ck + i] -= F[c0 + k] * F[c0 + i] + F[c1 + k] * F[c1 + i] + F[c2 + k] * F[c2 + i] + F[c3 + k] * F[c3 + i]; }
      }
      for (; j < p; j++) { const c0 = j * n, d = F[c0 + j]; if (!(d > 0)) return false; const s = 1 / Math.sqrt(d); for (let i = j; i < n; i++) F[c0 + i] *= s;
        for (let k = j + 1; k < n; k++) { const a = F[c0 + k], ck = k * n; if (a) for (let i = k; i < n; i++) F[ck + i] -= a * F[c0 + i]; } }
      return true;
    }
    /* byFront[k] = [{ pos (local positions, −1 = fixed dof), K, off, m }]: the m × m symmetric matrices assembled in front k */
    function factorize(sym, byFront, diag) {
      const F = sym.work || (sym.work = new Float64Array(sym.maxF * sym.maxF));
      for (const s of sym.nodes) {
        const n = s.nf; F.fill(0, 0, n * n);
        for (const it of byFront[s.k]) { const { pos, K, m } = it, o = it.off || 0;
          for (let a = 0; a < m; a++) { const ia = pos[a]; if (ia < 0) continue; const ra = o + a * m; for (let b = 0; b <= a; b++) { const ib = pos[b]; if (ib < 0) continue; const v = K[ra + b]; if (ia >= ib) F[ib * n + ia] += v; else F[ia * n + ib] += v; } } }
        for (const c of s.kids) { const r = c.rel, nb = c.nb, U = c.U; for (let j = 0; j < nb; j++) { const cj = r[j] * n, uj = j * nb; for (let i = j; i < nb; i++) F[cj + r[i]] += U[uj + i]; } }
        if (diag) for (let i = 0; i < s.np; i++) F[i * n + i] += diag[s.idx[i]];
        if (!pchol(F, n, s.np)) return false;
        const L = s.L || (s.L = new Float64Array(s.np * n)); L.set(F.subarray(0, s.np * n));
        const nb = s.nb; if (nb) { const U = s.U || (s.U = new Float64Array(nb * nb)); for (let j = 0; j < nb; j++) { const cj = (s.np + j) * n + s.np; for (let i = j; i < nb; i++) U[j * nb + i] = F[cj + i]; } }
      }
      return true;
    }
    function back(sym, x) {   /* Lᵀx = y, from the last front down; kept unknowns are given in x */
      for (let k = sym.nodes.length - 1; k >= 0; k--) { const s = sym.nodes[k], n = s.nf, L = s.L, id = s.idx; for (let j = s.np - 1; j >= 0; j--) { const c = j * n; let v = x[id[j]]; for (let i = j + 1; i < n; i++) v -= L[c + i] * x[id[i]]; x[id[j]] = v / L[c + j]; } }
    }
    function solveL(sym, x) {
      for (const s of sym.nodes) { const n = s.nf, L = s.L, id = s.idx; for (let j = 0; j < s.np; j++) { const c = j * n, v = x[id[j]] /= L[c + j]; if (v) for (let i = j + 1; i < n; i++) x[id[i]] -= L[c + i] * v; } }
      back(sym, x);
    }

    /* ---------------------------------------------------------------- meshes */
    /* grid lines from −L/2 to L/2 through the positions `at` (column walls). Spacing: at most h, reduced to hf at the positions in
       `at` and `soft` (anchors) and growing away from them by GROW per unit length: size(x) = min(h, hf + GROW·distance) */
    const GROW = 0.25;
    const lines = (L, h, at, hf, soft) => graded(-L / 2, L / 2, h, at, hf, soft);
    function graded(x0, x1, h, at, hf, soft) {   /* the same between any two ends */
      hf = hf > 0 && hf < h ? hf : h;
      const tol = 0.02 * hf, p = [x0, x1]; (at || []).slice().sort((a, b) => a - b).forEach(v => { if (v > x0 + tol && v < x1 - tol && !p.some(q => Math.abs(q - v) < tol)) p.push(v); });
      p.sort((a, b) => a - b); const fc = hf < h ? (at || []).concat(soft || []) : [], sz = x => { let s = h; for (const f of fc) s = Math.min(s, hf + GROW * Math.abs(x - f)); return s; };
      const o = [p[0]];
      for (let i = 1; i < p.length; i++) { const a = p[i - 1], l = p[i] - a, M = 200, cum = [0]; for (let k = 0; k < M; k++) cum.push(cum[k] + l / M / sz(a + l * (k + 0.5) / M));
        const n = Math.max(1, Math.ceil(cum[M] - 1e-6)); let k = 0; for (let j = 1; j < n; j++) { const c = cum[M] * j / n; while (cum[k + 1] < c) k++; o.push(a + l * (k + (c - cum[k]) / (cum[k + 1] - cum[k])) / M); } o.push(p[i]); }
      return o;
    }
    /* automatic element sizes for a model. t = plate thickness, L = longer plate side, g = smallest clear distance between an anchor and
       a column wall centreline or the plate edge.
         size at the walls and anchors  hf = min(t, g/3, L/16), not below t/2 (a shell does not resolve less than its thickness) nor L/60
         largest size                   h  = min(2·hf, L/10)
       level 1, 2, … : both × (2/3)^level (the finer meshes of the mesh check) */
    function autoMesh(model, level) {
      const P = model.plate, L = Math.max(P.B || P.D, P.N || P.D), c = model.column && Object.assign({ x: 0, y: 0 }, model.column), seg = [];
      if (c && c.kind !== 'round') for (const w of walls(c)) seg.push([c.x + w.a[0], c.y + w.a[1], c.x + w.b[0], c.y + w.b[1]]);
      let g = Infinity;
      for (const a of model.anchors || []) {
        for (const [x1, y1, x2, y2] of seg) { const dx = x2 - x1, dy = y2 - y1, s = Math.max(0, Math.min(1, ((a.x - x1) * dx + (a.y - y1) * dy) / (dx * dx + dy * dy))); g = Math.min(g, Math.hypot(a.x - x1 - s * dx, a.y - y1 - s * dy)); }
        if (c && c.kind === 'round') g = Math.min(g, Math.abs(Math.hypot(a.x - c.x, a.y - c.y) - (c.D - c.t) / 2));
        g = Math.min(g, P.shape === 'circle' ? P.D / 2 - Math.hypot(a.x, a.y) : Math.min(P.B / 2 - Math.abs(a.x), P.N / 2 - Math.abs(a.y))); }
      const f = Math.pow(2 / 3, level || 0), hf = Math.max(Math.min(P.t, g / 3, L / 16), P.t / 2, L / 60), h = Math.min(2 * hf, L / 10);
      return { hf: Math.min(hf, h) * f, h: h * f, g, L, level: level || 0 };
    }
    function rectMesh(xs, ys) {
      const xy = [], el = [], nx = xs.length; ys.forEach(y => xs.forEach(x => xy.push([x, y])));
      for (let j = 0; j + 1 < ys.length; j++) for (let i = 0; i + 1 < nx; i++) { const a = j * nx + i; el.push([a, a + 1, a + nx + 1, a + nx]); }
      return { xy, el };
    }
    /* circular plate of diameter D: a core block of m × m elements, its edge half way between a square and a circle, then rings of n = 4m
       elements at equal angles (the first at 0°) out to the plate edge. A ring lies on the wall of a concentric round column (radius rw),
       whose facets then have the same nodes; rings are finer at the wall and at the anchors (radii `soft`) */
    function discMesh(D, h, hf, rw, soft) {
      const R = D / 2, rf = Math.max(rw || 0, ...(soft || []).filter(r => r < R), 0.5 * R), n = 8 * Math.max(3, Math.ceil(2 * Math.PI * Math.max((rw || 0) / hf, rf / Math.min(h, 1.5 * hf)) / 8)), m = n / 4, r0 = 0.62 * (rw > 0 ? rw : 0.5 * R);
      const xy = [], el = [], id = Array.from({ length: m + 1 }, () => new Array(m + 1));
      /* core edge at angle a: between the circle r0 and the square inscribed in it */
      const edge = a => { const q = 1 / (Math.SQRT2 * Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)))), r = r0 * (0.4 + 0.6 * q); return [r * Math.cos(a), r * Math.sin(a)]; }, A = (k, t) => edge(-3 * Math.PI / 4 + (k + t) * Math.PI / 2);
      for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) { const u = i / m, v = j / m, b = A(0, u), r = A(1, v), t = A(2, 1 - u), l = A(3, 1 - v), c = [A(0, 0), A(1, 0), A(2, 0), A(3, 0)], w = [(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v];   /* transfinite interpolation of the four sides */
        id[j][i] = xy.length; xy.push([0, 1].map(k => (1 - v) * b[k] + u * r[k] + v * t[k] + (1 - u) * l[k] - w[0] * c[0][k] - w[1] * c[1][k] - w[2] * c[2][k] - w[3] * c[3][k])); }
      for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) el.push([id[j][i], id[j][i + 1], id[j + 1][i + 1], id[j + 1][i]]);
      /* the core's edge nodes counter-clockwise from −135°, turned so that the list starts at 0° */
      let ring = []; for (let i = 0; i < m; i++) ring.push(id[0][i]); for (let j = 0; j < m; j++) ring.push(id[j][m]); for (let i = m; i > 0; i--) ring.push(id[m][i]); for (let j = m; j > 0; j--) ring.push(id[j][0]); ring = ring.slice(3 * n / 8).concat(ring.slice(0, 3 * n / 8));
      const r1 = r0 * 1.25, rs = [r1].concat(graded(r1, R, h, rw > r1 ? [rw] : [], hf, soft).slice(1));
      for (const r of rs) { const nx = []; for (let k = 0; k < n; k++) { const a = 2 * Math.PI * k / n; nx.push(xy.length); xy.push([r * Math.cos(a), r * Math.sin(a)]); } for (let k = 0; k < n; k++) { const q = (k + 1) % n; el.push([ring[k], nx[k], nx[q], ring[q]]); } ring = nx; }
      return { xy, el, n };
    }
    /* plan of the column walls: [{ a: [x, y], b: [x, y], t }] on their centrelines, about the column centroid */
    function walls(c) {
      if (c.kind === 'W') { const y = (c.d - c.tf) / 2, b = c.b / 2; return [{ a: [-b, -y], b: [b, -y], t: c.tf }, { a: [-b, y], b: [b, y], t: c.tf }, { a: [0, -y], b: [0, y], t: c.tw }]; }
      if (c.kind === 'rect') { const x = (c.b - c.t) / 2, y = (c.d - c.t) / 2; return [{ a: [-x, -y], b: [x, -y], t: c.t }, { a: [x, -y], b: [x, y], t: c.t }, { a: [x, y], b: [-x, y], t: c.t }, { a: [-x, y], b: [-x, -y], t: c.t }]; }
      throw new Error('plate-fea: column kind ' + c.kind);
    }
    /* stub height that keeps the rigid top from stiffening the base (at least 1.5 × the larger plan dimension D):
       W: 2a, a = √(E·Cw/(G·J)), the length over which a restraint of warping dies out (Cw = Iy·h²/4, J = Σbt³/3);
       tubes: 1.5·D·√(D/t), the length over which a distortion of the cross-section dies out */
    function stubHeight(c, nu) {
      if (c.kind === 'W') { const h = c.d - c.tf, Cw = c.tf * c.b * c.b * c.b / 6 * h * h / 4, J = (2 * c.b * c.tf ** 3 + h * c.tw ** 3) / 3; return Math.max(1.5 * Math.max(c.b, c.d), 2 * Math.sqrt(2 * (1 + (nu === undefined ? 0.3 : nu)) * Cw / J)); }
      const D = c.D || Math.max(c.b, c.d); return 1.5 * D * Math.max(1, Math.sqrt(D / c.t));
    }
    /* stub mesh: plan nodes (bottom row at z = zb), wall quads up to zb + H. Straight walls take the plate's grid lines cutX, cutY as
       their nodes; a round tube has facets of length ≤ h, at least 24 */
    function stubMesh(c, h, zb, cutX, cutY) {
      const plan = [], seg = [], key = new Map(), add = (x, y) => { const k = Math.round(x * 1e6) + ',' + Math.round(y * 1e6); if (!key.has(k)) { key.set(k, plan.length); plan.push([x, y]); } return key.get(k); };
      if (c.kind === 'round') { const r = (c.D - c.t) / 2, n = c.facets || Math.max(24, 8 * Math.ceil(2 * Math.PI * r / h / 8)), id = []; for (let i = 0; i < n; i++) id.push(add(c.x + r * Math.cos(2 * Math.PI * i / n), c.y + r * Math.sin(2 * Math.PI * i / n)));
        for (let i = 0; i < n; i++) seg.push([id[i], id[(i + 1) % n], c.t]);
      } else for (const w of walls(c)) {
        const ax = c.x + w.a[0], ay = c.y + w.a[1], bx = c.x + w.b[0], by = c.y + w.b[1], ho = Math.abs(by - ay) < 1e-9, p0 = ho ? ax : ay, p1 = ho ? bx : by, lo = Math.min(p0, p1), hi = Math.max(p0, p1), tol = 0.02 * h;
        const all = [lo, ...(ho ? cutX : cutY).filter(v => v > lo + tol && v < hi - tol), hi]; if (p0 > p1) all.reverse();
        for (let i = 0; i + 1 < all.length; i++) seg.push([ho ? add(all[i], ay) : add(ax, all[i]), ho ? add(all[i + 1], ay) : add(ax, all[i + 1]), w.t]); }
      /* rows: height h at the base, growing by 1.25 */
      const z = [0]; let dz = h; while (z[z.length - 1] < c.H - 1e-9) { const last = z[z.length - 1]; let nz = last + dz; if (c.H - nz < 0.6 * dz) nz = c.H; z.push(nz); dz *= c.grow || 1.25; }
      const np = plan.length, xyz = [], el = []; z.forEach(q => plan.forEach(p => xyz.push([p[0], p[1], zb + q])));
      for (let k = 0; k + 1 < z.length; k++) for (const [a, b, t] of seg) el.push({ n: [k * np + a, k * np + b, (k + 1) * np + b, (k + 1) * np + a], t });
      return { plan, xyz, el, rows: z.length, np, z };
    }
    /* condense the stub to its base nodes (u, v, w, θx, θy each; the rotation about z is free) and the 6 motions of its rigid top
       (reference point: column centroid, top of the stub) */
    function condense(st, c, E, nu) {
      const { np, rows } = st, nn = np * (rows - 1);   /* the top row is slaved to the reference point */
      const size = [];   /* base nodes: group i (5 dofs, kept) + group nn + i (θz, 1 dof); others 6 */
      for (let i = 0; i < nn; i++) size.push(i < np ? 5 : 6); for (let i = 0; i < np; i++) size.push(1); const ref = size.length; size.push(6);
      const top = nn, cl = [], mats = [], cache = new Map(), zr = st.xyz[st.xyz.length - 1][2];
      for (const e of st.el) {
        const X = e.n.map(i => st.xyz[i]), key = [X[1][0] - X[0][0], X[1][1] - X[0][1], X[3][2] - X[0][2], e.t].map(v => v.toFixed(9)).join('|');
        let K = cache.get(key); if (!K) { K = shellK(X, e.t, E, nu); cache.set(key, K); }
        const gs = [], add = g => { if (!gs.includes(g)) gs.push(g); };
        /* each of the 24 element dofs in terms of group dofs [group, dof, factor] (rigid links at the top: u = u0 + θ × r) */
        const lin = []; for (let a = 0; a < 4; a++) { const n = e.n[a]; for (let d = 0; d < 6; d++) {
          if (n < top) lin.push(n < np && d === 5 ? [[nn + n, 0, 1]] : [[n, d, 1]]);
          else { const rx = X[a][0] - c.x, ry = X[a][1] - c.y, l = [[ref, d, 1]]; if (d === 0) l.push([ref, 5, -ry]); if (d === 1) l.push([ref, 5, rx]); if (d === 2) l.push([ref, 3, ry], [ref, 4, -rx]); lin.push(l); } } }
        lin.forEach(l => l.forEach(q => add(q[0])));
        const o = []; let m = 0; for (const g of gs) { o.push(m); m += size[g]; }
        const T = lin.map(l => l.map(q => [o[gs.indexOf(q[0])] + q[1], q[2]])), M = new Float64Array(m * m);
        for (let i = 0; i < 24; i++) for (let j = 0; j < 24; j++) { const k = K[24 * i + j]; if (k) for (const [a, fa] of T[i]) for (const [b, fb] of T[j]) M[a * m + b] += k * fa * fb; }
        cl.push(gs); mats.push({ K: M, m });
      }
      const keep = []; for (let i = 0; i < np; i++) keep.push(i); keep.push(ref);
      const sym = symbolic(size, cl, keep), by = sym.nodes.map(() => []);
      cl.forEach((g, i) => { const p = place(sym, g); by[p.k].push({ pos: p.pos, K: mats[i].K, m: mats[i].m }); });
      if (!factorize(sym, by)) throw new Error('plate-fea: the column stub is singular');
      const n = 5 * np + 6, U = sym.front0.U, S = new Float64Array(n * n); for (let j = 0; j < n; j++) for (let i = j; i < n; i++) S[i * n + j] = S[j * n + i] = U[j * n + i];
      /* displacements of every stub node (u, v, w) from the kept ones */
      const recover = xb => { const x = new Float64Array(sym.N); for (let i = 0; i < np; i++) for (let d = 0; d < 5; d++) x[sym.off[i] + d] = xb[5 * i + d]; for (let d = 0; d < 6; d++) x[sym.off[ref] + d] = xb[5 * np + d]; back(sym, x);
        return st.xyz.map((p, i) => { if (i < top) { const o = sym.off[i]; return [x[o], x[o + 1], x[o + 2]]; } const o = sym.off[ref], rx = p[0] - c.x, ry = p[1] - c.y; return [x[o] - x[o + 5] * ry, x[o + 1] + x[o + 5] * rx, x[o + 2] + x[o + 3] * ry - x[o + 4] * rx]; }); };
      return { S, n, recover, zr };
    }

    /* ---------------------------------------------------------------- von Mises return of one layer point: σz = 0, transverse shear included
       strains εx, εy, γxy, γxz, γyz (e0..e4), plastic strains p0..p4, ē. Result in RM: stresses s0..s4, new plastic strains and ē, and the
       consistent tangent as C = Ξ − den·n·nᵀ: Ξ = [x11 x12 0; x12 x11 0; 0 0 x33] in plane, x44 on both transverse shears.
       Returns true if the point yielded. */
    const RM = { s0: 0, s1: 0, s2: 0, s3: 0, s4: 0, x11: 0, x12: 0, x33: 0, x44: 0, n0: 0, n1: 0, n2: 0, n3: 0, n4: 0, den: 0, p0: 0, p1: 0, p2: 0, p3: 0, p4: 0, eb: 0 };
    const S23 = Math.sqrt(2 / 3), S32 = Math.sqrt(1.5);
    function returnMap(mt, e0, e1, e2, e3, e4, p0, p1, p2, p3, p4, eb) {
      const { c1, c2, G, Gt, H, kp, km, kt } = mt, d0 = e0 - p0, d1 = e1 - p1;
      const t0 = c1 * d0 + c2 * d1, t1 = c2 * d0 + c1 * d1, t2 = G * (e2 - p2), t3 = Gt * (e3 - p3), t4 = Gt * (e4 - p4), sy0 = mt.Fy + H * eb;
      const sp = t0 + t1, sm = t0 - t1, a = sp * sp / 6, b = sm * sm / 2 + 2 * t2 * t2, c = 2 * (t3 * t3 + t4 * t4), o = RM;   /* a + b + c = σᵀPσ = (2/3)·σ_vm² */
      if (a + b + c <= 2 / 3 * sy0 * sy0 * (1 + 1e-10)) { o.s0 = t0; o.s1 = t1; o.s2 = t2; o.s3 = t3; o.s4 = t4; o.x11 = c1; o.x12 = c2; o.x33 = G; o.x44 = Gt; o.den = 0; o.p0 = p0; o.p1 = p1; o.p2 = p2; o.p3 = p3; o.p4 = p4; o.eb = eb; return false; }
      /* yield: f(Δγ) = √(2/3)·σy with f² = a/(1 + kp·Δγ)² + b/(1 + km·Δγ)² + c/(1 + kt·Δγ)², kp = E/(3(1 − ν)), km = 2G, kt = 2·(5/6)G and
         σy = σy0 + H·√(2/3)·Δγ·f. Newton on q = 1/f − √(3/2)/σy (nearly linear in Δγ), bracketed */
      let g = 0, fb = Math.sqrt(a + b + c), up = 1, um = 1, ut = 1, sy = sy0, lo = 0, hi = Infinity;
      for (let it = 0; it < 60; it++) {
        const q = 1 / fb - S32 / sy; if (Math.abs(q) * sy < 1e-13) break; if (q < 0) lo = g; else hi = g;
        const dfb = -(a * kp * up * up * up + b * km * um * um * um + c * kt * ut * ut * ut) / fb, dq = -dfb / (fb * fb) + S32 / (sy * sy) * H * S23 * (fb + g * dfb);
        let gn = g - q / dq; if (!(gn > lo) || gn >= hi) gn = hi < Infinity ? 0.5 * (lo + hi) : 2 * lo + 1e-9;
        if (gn === g) break; g = gn; up = 1 / (1 + kp * g); um = 1 / (1 + km * g); ut = 1 / (1 + kt * g); fb = Math.sqrt(a * up * up + b * um * um + c * ut * ut); sy = sy0 + H * S23 * g * fb;
      }
      const np = sp * up, nm = sm * um, s0 = 0.5 * (np + nm), s1 = 0.5 * (np - nm), s2 = t2 * um, s3 = t3 * ut, s4 = t4 * ut, P0 = (2 * s0 - s1) / 3, P1 = (2 * s1 - s0) / 3, P2 = 2 * s2, P3 = 2 * s3, P4 = 2 * s4;
      o.s0 = s0; o.s1 = s1; o.s2 = s2; o.s3 = s3; o.s4 = s4; o.p0 = p0 + g * P0; o.p1 = p1 + g * P1; o.p2 = p2 + g * P2; o.p3 = p3 + g * P3; o.p4 = p4 + g * P4; o.eb = eb + S23 * g * fb;
      /* Ξ = (C⁻¹ + Δγ·P)⁻¹ : eigenvalues (c1 + c2)·up on (1, 1), 2G·um on (1, −1), G·um on γxy, (5/6)G·ut on γxz, γyz; n = Ξ·P·σ */
      const xp = (c1 + c2) * up, xm = km * um, x11 = 0.5 * (xp + xm), x12 = 0.5 * (xp - xm), x33 = G * um, x44 = Gt * ut;
      const n0 = x11 * P0 + x12 * P1, n1 = x12 * P0 + x11 * P1, n2 = x33 * P2, n3 = x44 * P3, n4 = x44 * P4, th = 1 - 2 / 3 * H * g, be = 2 / 3 * H * fb * fb / th;
      o.x11 = x11; o.x12 = x12; o.x33 = x33; o.x44 = x44; o.n0 = n0; o.n1 = n1; o.n2 = n2; o.n3 = n3; o.n4 = n4; o.den = 1 / (P0 * n0 + P1 * n1 + P2 * n2 + P3 * n3 + P4 * n4 + be);
      return true;
    }

    /* ---------------------------------------------------------------- the model */
    function locate(mesh, x, y) {   /* plate element and shape functions at (x, y); null outside */
      let best = null;
      for (let e = 0; e < mesh.el.length; e++) { const b = mesh.box[e], m = 1e-6; if (x < b[0] - m || x > b[1] + m || y < b[2] - m || y > b[3] + m) continue;
        const n = mesh.el[e], q0 = mesh.Q[e]; let r = 0, s = 0;
        for (let it = 0; it < 30; it++) { const q = q0.at(r, s); let fx = -x, fy = -y; for (let i = 0; i < 4; i++) { fx += q.N[i] * mesh.xy[n[i]][0]; fy += q.N[i] * mesh.xy[n[i]][1]; }
          const dr = (q.ys * fx - q.xs * fy) / q.j, ds = (-q.yr * fx + q.xr * fy) / q.j; r -= dr; s -= ds; if (Math.abs(dr) + Math.abs(ds) < 1e-13) break; }
        const ex = Math.max(Math.abs(r), Math.abs(s)) - 1; if (!best || ex < best.ex) best = { e, ex, N: q0.at(r, s).N }; if (best.ex < 1e-9) break; }
      return best && best.ex < 1e-5 ? best : null;
    }
    function washerRing(w) {   /* points [dx, dy, weight] (weights sum to 1) of a uniform pressure over the ring ri..ro: 4 equal-area rings × 16 */
      const ro = w.ro, ri = Math.max(0, Math.min(w.ri || 0, 0.9 * ro)), nr = 4, na = 16, o = [], A = ro * ro - ri * ri;
      for (let i = 0; i < nr; i++) { const a = Math.sqrt(ri * ri + A * i / nr), b = Math.sqrt(ri * ri + A * (i + 1) / nr), r = 2 / 3 * (b * b * b - a * a * a) / (b * b - a * a);   /* centroid radius */
        for (let k = 0; k < na; k++) { const f = 2 * Math.PI * (k + 0.5 * (i % 2)) / na; o.push([r * Math.cos(f), r * Math.sin(f), 1 / (nr * na)]); } }
      return o;
    }
    function build(model) {
      const P = model.plate, t = P.t, E = P.E || 29000, nu = P.nu === undefined ? 0.3 : P.nu, h = model.h, hf = model.hf > 0 && model.hf < h ? model.hf : h, c = model.column ? Object.assign({ x: 0, y: 0 }, model.column) : null;
      const bad = m => { throw new Error('plate-fea: ' + m); }, ax = (model.anchors || []).map(a => a.x), ay = (model.anchors || []).map(a => a.y);
      if (!(t > 0) || !(h > 0)) bad('plate thickness and element size must be positive');
      let cutX = [], cutY = [], mesh;
      if (c && c.kind !== 'round') for (const w of walls(c)) { cutX.push(c.x + w.a[0], c.x + w.b[0]); cutY.push(c.y + w.a[1], c.y + w.b[1]); }
      if (model.mesh) { mesh = { xy: model.mesh.xy, el: model.mesh.el }; cutX = model.mesh.xs || []; cutY = model.mesh.ys || []; }
      else if (!P.shape || P.shape === 'rect') { if (!(P.B > 0) || !(P.N > 0)) bad('plate size must be positive');
        const sx = ax.slice(), sy = ay.slice(); if (c && c.kind === 'round') { const r = (c.D - c.t) / 2; for (const f of [-1, 0, 1]) { sx.push(c.x + f * r); sy.push(c.y + f * r); } }
        cutX = lines(P.B, h, cutX, hf, sx); cutY = lines(P.N, h, cutY, hf, sy); mesh = rectMesh(cutX, cutY); }
      else if (P.shape === 'circle') { if (!(P.D > 0)) bad('plate diameter must be positive'); const con = c && c.kind === 'round' && Math.hypot(c.x, c.y) < 1e-9, rw = con ? (c.D - c.t) / 2 : 0;
        if (rw && !(c.D < P.D)) bad('the column extends beyond the plate');
        mesh = discMesh(P.D, h, hf, rw, (model.anchors || []).map(a => Math.hypot(a.x, a.y))); if (con) c.facets = mesh.n; else if (c && c.kind !== 'round') { cutX = lines(P.D, h, cutX, hf, ax); cutY = lines(P.D, h, cutY, hf, ay); } }   /* the nodes of straight walls; the plate mesh does not follow them */
      else bad('plate shape ' + P.shape);
      const cache = new Map(); mesh.box = []; mesh.Q = [];
      mesh.el.forEach(n => { const X = n.map(i => mesh.xy[i]), x = X.map(p => p[0]), y = X.map(p => p[1]); mesh.box.push([Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)]);
        const k = X.map(p => (p[0] - X[0][0]).toFixed(9) + ',' + (p[1] - X[0][1]).toFixed(9)).join('|'); let Q = cache.get(k);   /* equal elements share their matrices (they do not depend on the origin) */
        if (!Q) { Q = quad(X.map(p => [p[0] - X[0][0], p[1] - X[0][1]])); Q.el = elastic20(Q, t, E, nu); Q.bed = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const q = Q.at(GX4[i], GX4[j]); Q.bed.push({ N: q.N, w: q.j * GW4[i] * GW4[j] }); } cache.set(k, Q); }
        mesh.Q.push(Q); });
      const nn = mesh.xy.length, ne = mesh.el.length, size = new Array(nn).fill(5), cl = mesh.el.map(n => n.slice()), ref = nn; if (c) size.push(6);
      let col = null;
      if (c) {
        if (c.H === undefined) c.H = stubHeight(c, nu); if (!(c.H > 0)) bad('stub height must be positive');
        const st = stubMesh(c, hf, t / 2, cutX, cutY), cs = condense(st, c, c.E || E, nu);
        /* base node dofs from plate dofs: u = Σ N(u + (t/2)θy), v = Σ N(v − (t/2)θx), w = Σ N w, θ = Σ N θ */
        const nodes = [], ni = new Map(), T = [];
        st.plan.forEach(p => { const L = locate(mesh, p[0], p[1]); if (!L) bad('the column extends beyond the plate');
          const l = []; mesh.el[L.e].forEach((n, a) => { if (Math.abs(L.N[a]) > 1e-9) { if (!ni.has(n)) { ni.set(n, nodes.length); nodes.push(n); } l.push([ni.get(n), L.N[a]]); } });
          for (let d = 0; d < 5; d++) { const r = []; for (const [k, f] of l) { r.push([5 * k + d, f]); if (d === 0) r.push([5 * k + 4, f * t / 2]); if (d === 1) r.push([5 * k + 3, -f * t / 2]); } T.push(r); } });
        const m = 5 * nodes.length + 6; for (let d = 0; d < 6; d++) T.push([[m - 6 + d, 1]]);
        const K = new Float64Array(m * m), n = cs.n, H = new Float64Array(n * m);
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = cs.S[i * n + j]; if (v) for (const [b, f] of T[j]) H[i * m + b] += v * f; }
        for (let i = 0; i < n; i++) for (const [a, f] of T[i]) for (let j = 0; j < m; j++) K[a * m + j] += f * H[i * m + j];
        col = { c, st, cs, nodes, T, K, m, ref }; cl.push(nodes.concat([ref]));
      }
      /* anchors: mean displacement of the ring; the ring is cut down to the edge distance, so it stays centred on the anchor */
      const wsh = model.washer || { ro: 1, ri: 0 }, edge = a => model.mesh ? Infinity : P.shape === 'circle' ? P.D / 2 - Math.hypot(a.x, a.y) : Math.min(P.B / 2 - Math.abs(a.x), P.N / 2 - Math.abs(a.y));
      const anchors = (model.anchors || []).map(a => { const f = new Map(), ed = edge(a); let tot = 0; if (!(ed > 0)) bad('an anchor is off the plate');
        for (const [dx, dy, w] of washerRing({ ro: Math.min(wsh.ro, ed), ri: wsh.ri })) { const L = locate(mesh, a.x + dx, a.y + dy); if (!L) continue; tot += w; mesh.el[L.e].forEach((n, i) => { if (Math.abs(L.N[i]) > 1e-12) f.set(n, (f.get(n) || 0) + w * L.N[i]); }); }
        if (!(tot > 0)) bad('an anchor is off the plate'); const nodes = [...f.keys()]; cl.push(nodes); return { x: a.x, y: a.y, nodes, f: Float64Array.from(nodes, n => f.get(n) / tot) }; });
      const sym = symbolic(size, cl), dof = (n, d) => sym.off[n] + d, N = sym.N;
      const fixed = new Uint8Array(N); (model.fix || []).forEach(([n, d]) => { fixed[dof(n, d)] = 1; });
      const at = groups => { const p = place(sym, groups); let q = 0; for (const g of groups) for (let i = 0; i < size[g]; i++, q++) if (fixed[sym.off[g] + i]) p.pos[q] = -1; return p; };
      const by = sym.nodes.map(() => []), Ke = new Float64Array(400 * ne), edof = new Int32Array(20 * ne);
      mesh.el.forEach((n, e) => { const p = at(n); by[p.k].push({ pos: p.pos, K: Ke, off: 400 * e, m: 20 }); for (let a = 0; a < 4; a++) for (let d = 0; d < 5; d++) edof[20 * e + 5 * a + d] = dof(n[a], d); });
      if (col) { const p = at(col.nodes.concat([ref])); by[p.k].push({ pos: p.pos, K: col.K, m: col.m }); col.dof = []; for (const n of col.nodes) for (let d = 0; d < 5; d++) col.dof.push(dof(n, d)); for (let d = 0; d < 6; d++) col.dof.push(dof(ref, d)); }
      const Ka = model.Ka || 0, Kc = model.Kc || 0;
      anchors.forEach(a => { const p = at(a.nodes), m = 5 * a.nodes.length; a.K = new Float64Array(m * m); a.m = m; by[p.k].push({ pos: p.pos, K: a.K, m }); a.du = a.nodes.map(n => dof(n, 0)); a.dv = a.nodes.map(n => dof(n, 1)); a.dw = a.nodes.map(n => dof(n, 2)); });
      /* small stiffnesses added to the TANGENT ONLY (never to the residual, so they do not change the equilibrium reached): they keep the
         matrix positive definite while parts of the plate are lifted off or a motion has no stiffness */
      const diag = new Float64Array(N), area = mesh.Q.reduce((a, q) => a + q.area, 0), kv = 1e-6 * (Ka * anchors.length + Kc * area) / nn, kh = 1e-6 * Ka * anchors.length / nn;
      for (let n = 0; n < nn; n++) for (let d = 0; d < 5; d++) diag[dof(n, d)] = d < 2 ? kh : d === 2 ? kv : 1e-3 * kv * h * h;
      for (let i = 0; i < N; i++) if (fixed[i]) diag[i] = 1;
      const Fy = P.Fy || Infinity, Et = P.Et || E / 1000;
      const mt = { Fy, H: E * Et / (E - Et), c1: E / (1 - nu * nu), c2: nu * E / (1 - nu * nu), G: E / 2 / (1 + nu), Gt: 5 / 12 * E / (1 + nu), kp: E / 3 / (1 - nu), km: E / (1 + nu), kt: 5 / 6 * E / (1 + nu) };
      return { model, mesh, sym, by, Ke, edof, col, anchors, diag, fixed, mt, t, E, nu, h, hf, Ka, Kc, both: model.anchorMode === 'both', area, L: Math.sqrt(area), nn, ne, N, dof,
        stats: { nodes: nn, elements: ne, dof: N, stubElements: col ? col.st.el.length : 0, stubNodes: col ? col.st.xyz.length : 0, nnz: sym.nnz, maxFront: sym.maxF } };
    }

    /* ---------------------------------------------------------------- internal forces and tangent at u
       st = the last converged state { ep: 5 plastic strains and ē per layer point, a: incompatible modes, on: element has yielded }, tr =
       the trial state written here. plastic = false: elastic steel. A yielded element is integrated through its 13 layer points; the others
       use the elastic matrix after a check of both faces at the 4 points (σ_vm is largest at a face while elastic).
       out = { vm: σ_vm at the faces, tau: mean transverse shear stress } per element point, if wanted. */
    const NP = 4 * NL, NS = 6;
    function assemble(S, u, st, tr, plastic, Fi, wantK, out) {
      const { mesh, mt, t, edof, Ke, Kc } = S, ue = new Float64Array(20), fe = new Float64Array(20), a0 = [0, 0, 0, 0], Fy = mt.Fy;
      Fi.fill(0); let nPl = 0, maxVm = 0;
      for (let e = 0; e < S.ne; e++) {
        const Q = mesh.Q[e], El = Q.el, o = 20 * e; for (let i = 0; i < 20; i++) ue[i] = u[edof[o + i]];
        for (let i = 0; i < 4; i++) { let s = 0; for (let j = 0; j < 20; j++) s -= El.Ka[20 * i + j] * ue[j]; a0[i] = s; }
        let el = !(plastic && st.on[e]);
        if (el) for (let g = 0; g < 4; g++) { const pt = Q.pts[g], r = pt.sr, Bs = pt.Bs; let m0 = 0, m1 = 0, m2 = 0, k0 = 0, k1 = 0, k2 = 0, g0 = 0, g1 = 0;
          for (let j = 0; j < 20; j++) { const x = ue[j]; m0 += r.Bm[j] * x; m1 += r.Bm[20 + j] * x; m2 += r.Bm[40 + j] * x; k0 += r.Bb[j] * x; k1 += r.Bb[20 + j] * x; k2 += r.Bb[40 + j] * x; g0 += Bs[j] * x; g1 += Bs[20 + j] * x; }
          for (let j = 0; j < 4; j++) { m0 += r.G[j] * a0[j]; m1 += r.G[4 + j] * a0[j]; m2 += r.G[8 + j] * a0[j]; }
          const q2 = mt.Gt * mt.Gt * (g0 * g0 + g1 * g1); if (out) out.tau[4 * e + g] = Math.sqrt(q2);
          for (let f = -1; f <= 1; f += 2) { const z = f * t / 2, x = m0 + z * k0, y = m1 + z * k1, q = m2 + z * k2, s0 = mt.c1 * x + mt.c2 * y, s1 = mt.c2 * x + mt.c1 * y, s2 = mt.G * q, vm = Math.sqrt(s0 * s0 - s0 * s1 + s1 * s1 + 3 * (s2 * s2 + q2));
            if (vm > maxVm) maxVm = vm; if (out) out.vm[8 * e + 2 * g + (f > 0 ? 0 : 1)] = vm; if (plastic && vm > Fy) el = false; } }
        tr.on[e] = el ? 0 : 1;
        if (el) {
          for (let i = 0; i < 4; i++) tr.a[4 * e + i] = a0[i];
          const K = El.K; for (let i = 0; i < 20; i++) { let s = 0; for (let j = 0; j < 20; j++) s += K[20 * i + j] * ue[j]; fe[i] = s; }
          if (wantK) Ke.set(K, 400 * e);
          if (plastic) tr.ep.fill(0, NS * NP * e, NS * NP * (e + 1));
        } else { nPl++; plasticElement(S, e, Q, ue, a0, st, tr, fe, wantK, out); }
        if (Kc > 0) for (const b of Q.bed) { const N = b.N, w = N[0] * ue[2] + N[1] * ue[7] + N[2] * ue[12] + N[3] * ue[17];
          if (w <= 0) { const k = Kc * b.w; for (let i = 0; i < 4; i++) { fe[5 * i + 2] += k * w * N[i]; if (wantK) for (let j = 0; j < 4; j++) Ke[400 * e + 20 * (5 * i + 2) + 5 * j + 2] += k * N[i] * N[j]; } } }
        for (let i = 0; i < 20; i++) Fi[edof[o + i]] += fe[i];
      }
      for (const a of S.anchors) { let w = 0, x = 0, y = 0; const n = a.nodes.length, f = a.f, m = a.m; for (let i = 0; i < n; i++) { w += f[i] * u[a.dw[i]]; x += f[i] * u[a.du[i]]; y += f[i] * u[a.dv[i]]; }
        const kw = w >= 0 || S.both ? S.Ka : 0; a.T = kw * w; a.Hx = S.Ka * x; a.Hy = S.Ka * y;
        for (let i = 0; i < n; i++) { Fi[a.dw[i]] += a.T * f[i]; Fi[a.du[i]] += a.Hx * f[i]; Fi[a.dv[i]] += a.Hy * f[i]; }
        if (wantK) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const q = f[i] * f[j]; a.K[5 * i * m + 5 * j] = a.K[(5 * i + 1) * m + 5 * j + 1] = S.Ka * q; a.K[(5 * i + 2) * m + 5 * j + 2] = kw * q; } }
      if (S.col) { const { K, m, dof } = S.col; for (let i = 0; i < m; i++) { let s = 0; for (let j = 0; j < m; j++) s += K[i * m + j] * u[dof[j]]; Fi[dof[i]] += s; } }
      return { nPl, maxVm };
    }
    /* layered elastic-plastic element. Section forces per point: N (3), M (3), Q (2) and their 8 × 8 tangent D from the layers. The
       incompatible (membrane) modes are solved so that their residual is zero, then condensed from the tangent. */
    function plasticElement(S, e, Q, ue, a0, st, tr, fe, wantK, out) {
      const { mt, t, Ke } = S, al = st.on[e] ? [tr.a[4 * e], tr.a[4 * e + 1], tr.a[4 * e + 2], tr.a[4 * e + 3]] : a0.slice(), en = new Float64Array(32), sf = new Float64Array(32), Ds = [], ms = new Float64Array(8), R = RM;
      for (let g = 0; g < 4; g++) { const pt = Q.pts[g], r = pt.sr; for (let j = 0; j < 20; j++) { const x = ue[j]; for (let k = 0; k < 3; k++) { en[8 * g + k] += r.Bm[20 * k + j] * x; en[8 * g + 3 + k] += r.Bb[20 * k + j] * x; } en[8 * g + 6] += pt.Bs[j] * x; en[8 * g + 7] += pt.Bs[20 + j] * x; } Ds.push(new Float64Array(64)); }
      const H = new Float64Array(16), hr = [0, 0, 0, 0], aTol = 1e-10 * mt.Fy * t * Math.sqrt(Q.area); let h0 = Infinity;
      for (let it = 0; it < 25; it++) {
        H.fill(0); hr.fill(0);
        for (let g = 0; g < 4; g++) {
          const p = Q.pts[g], G = p.sr.G, D = Ds[g], o = 8 * g, x0 = en[o] + G[0] * al[0] + G[1] * al[1], x1 = en[o + 1] + G[6] * al[2] + G[7] * al[3], x2 = en[o + 2] + G[8] * al[0] + G[9] * al[1] + G[10] * al[2] + G[11] * al[3], k0 = en[o + 3], k1 = en[o + 4], k2 = en[o + 5];
          D.fill(0); let n0 = 0, n1 = 0, n2 = 0, m0 = 0, m1 = 0, m2 = 0, q0 = 0, q1 = 0;
          for (let l = 0; l < NL; l++) { const z = LZ[l] * t / 2, w = LW[l] * t / 2, q = NS * (NP * e + NL * g + l), E0 = st.ep, T = tr.ep;
            returnMap(mt, x0 + z * k0, x1 + z * k1, x2 + z * k2, en[o + 6], en[o + 7], E0[q], E0[q + 1], E0[q + 2], E0[q + 3], E0[q + 4], E0[q + 5]);
            T[q] = R.p0; T[q + 1] = R.p1; T[q + 2] = R.p2; T[q + 3] = R.p3; T[q + 4] = R.p4; T[q + 5] = R.eb;
            n0 += w * R.s0; n1 += w * R.s1; n2 += w * R.s2; m0 += w * z * R.s0; m1 += w * z * R.s1; m2 += w * z * R.s2; q0 += w * R.s3; q1 += w * R.s4;
            /* lower triangle of D (row ≥ column) */
            const a = w * R.x11, b = w * R.x12, c = w * R.x33, zz = z * z; D[0] += a; D[8] += b; D[9] += a; D[18] += c; D[24] += z * a; D[25] += z * b; D[27] += zz * a; D[32] += z * b; D[33] += z * a; D[35] += zz * b; D[36] += zz * a; D[42] += z * c; D[45] += zz * c; D[54] += w * R.x44; D[63] += w * R.x44;
            if (R.den) { ms[0] = R.n0; ms[1] = R.n1; ms[2] = R.n2; ms[3] = z * R.n0; ms[4] = z * R.n1; ms[5] = z * R.n2; ms[6] = R.n3; ms[7] = R.n4; for (let i = 0; i < 8; i++) { const v = w * R.den * ms[i]; for (let j = 0; j <= i; j++) D[8 * i + j] -= v * ms[j]; } }
            if (out && (l === 0 || l === NL - 1)) out.vm[8 * e + 2 * g + (l === 0 ? 1 : 0)] = Math.sqrt(R.s0 * R.s0 - R.s0 * R.s1 + R.s1 * R.s1 + 3 * (R.s2 * R.s2 + R.s3 * R.s3 + R.s4 * R.s4)); }
          for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) D[8 * i + j] = D[8 * j + i];
          sf[o] = n0; sf[o + 1] = n1; sf[o + 2] = n2; sf[o + 3] = m0; sf[o + 4] = m1; sf[o + 5] = m2; sf[o + 6] = q0; sf[o + 7] = q1; if (out) out.tau[4 * e + g] = Math.hypot(q0, q1) / t;
          for (let i = 0; i < 4; i++) { const v0 = G[i], v1 = G[4 + i], v2 = G[8 + i]; hr[i] += p.w * (v0 * n0 + v1 * n1 + v2 * n2);
            const y0 = D[0] * v0 + D[1] * v1 + D[2] * v2, y1 = D[8] * v0 + D[9] * v1 + D[10] * v2, y2 = D[16] * v0 + D[17] * v1 + D[18] * v2; for (let j = 0; j < 4; j++) H[4 * i + j] += p.w * (G[j] * y0 + G[4 + j] * y1 + G[8 + j] * y2); }
        }
        const nr = Math.abs(hr[0]) + Math.abs(hr[1]) + Math.abs(hr[2]) + Math.abs(hr[3]);
        if (nr <= aTol || (it > 12 && nr >= h0)) break; h0 = nr;
        const Hi = inv4(H); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) al[i] -= Hi[4 * i + j] * hr[j];
      }
      for (let i = 0; i < 4; i++) tr.a[4 * e + i] = al[i];
      fe.fill(0); const K = wantK ? Ke.subarray(400 * e, 400 * e + 400) : null, L = new Float64Array(80), X = new Float64Array(160); if (K) K.fill(0);
      for (let g = 0; g < 4; g++) {
        const p = Q.pts[g], r = p.sr, w = p.w, o = 8 * g, D = Ds[g], row = [r.Bm, r.Bm, r.Bm, r.Bb, r.Bb, r.Bb, p.Bs, p.Bs], ro = [0, 20, 40, 0, 20, 40, 0, 20];
        for (let k = 0; k < 8; k++) { const f = w * sf[o + k], B = row[k], b = ro[k]; for (let i = 0; i < 20; i++) fe[i] += f * B[b + i]; }
        if (!K) continue;
        X.fill(0);   /* X = w·D·B (8 × 20) */
        for (let k = 0; k < 8; k++) { const B = row[k], b = ro[k]; for (let j = 0; j < 20; j++) { const v = w * B[b + j]; if (v) for (let i = 0; i < 8; i++) X[20 * i + j] += D[8 * i + k] * v; } }
        for (let k = 0; k < 8; k++) { const B = row[k], b = ro[k]; for (let i = 0; i < 20; i++) { const v = B[b + i]; if (v) for (let j = 0; j < 20; j++) K[20 * i + j] += v * X[20 * k + j]; } }
        for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) { const m = r.G[4 * k + i]; if (m) for (let j = 0; j < 20; j++) L[20 * i + j] += m * X[20 * k + j]; }
      }
      if (K) { const Hi = inv4(H); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const f = Hi[4 * i + j]; for (let a = 0; a < 20; a++) { const q = L[20 * i + a] * f; if (q) for (let b = 0; b < 20; b++) K[20 * a + b] -= q * L[20 * j + b]; } } }
    }

    /* ---------------------------------------------------------------- solve */
    function loadVector(S, load) {
      const F = new Float64Array(S.N), c = S.col;
      if (c) { const { P = 0, Vx = 0, Vy = 0, Mx = 0, My = 0, T = 0 } = load, z = c.cs.zr, r = S.dof(c.ref, 0); F[r] = Vx; F[r + 1] = Vy; F[r + 2] = P; F[r + 3] = Mx + z * Vy; F[r + 4] = My - z * Vx; F[r + 5] = T; }
      for (const [n, d, v] of load.nodal || []) F[S.dof(n, d)] += v;
      if (load.q) for (let e = 0; e < S.ne; e++) for (const b of S.mesh.Q[e].bed) for (let i = 0; i < 4; i++) F[S.dof(S.mesh.el[e][i], 2)] -= load.q * b.w * b.N[i];
      return F;
    }
    function solve(S, load, opt) {
      opt = opt || {}; const tol = opt.tol || 1e-8, N = S.N, F = loadVector(S, load), sym = S.sym;
      const mk = () => ({ ep: new Float64Array(NS * NP * S.ne), a: new Float64Array(4 * S.ne), on: new Uint8Array(S.ne) });
      let st = mk(), tr = mk(), u = new Float64Array(N); const Fi = new Float64Array(N), un = new Float64Array(N), R = new Float64Array(N);
      /* residual: the largest nodal force, moments divided by the element size (plate) or the plate size (column); reference = the
         largest load component by the same measure */
      const scale = new Float64Array(N).fill(1); for (let n = 0; n < S.nn; n++) scale[S.dof(n, 3)] = scale[S.dof(n, 4)] = 1 / S.h; if (S.col) for (let d = 3; d < 6; d++) scale[S.dof(S.col.ref, d)] = 1 / S.L;
      let ref = 0; for (let i = 0; i < N; i++) ref = Math.max(ref, Math.abs(F[i]) * scale[i]);
      const info = { converged: true, reason: '', iterations: 0, steps: 1, lambdaY: Infinity };
      if (!(ref > 0)) return finish(S, u, st, tr, F, info);
      const base = tol * ref, resid = lam => { let m = 0; for (let i = 0; i < N; i++) { R[i] = S.fixed[i] ? 0 : lam * F[i] - Fi[i]; const a = Math.abs(R[i]) * scale[i]; if (a > m || a !== a) m = a; } return m; };
      let total = 0;
      /* Newton at load factor lam, from u (in place). Number of iterations, or 0 if it did not converge */
      const newton = (lam, plastic, maxIt) => {
        assemble(S, u, st, tr, plastic, Fi, true); if (resid(lam) <= base) return 1;
        for (let it = 1; it <= maxIt; it++) {
          if (!factorize(sym, S.by, S.diag)) return 0; total++;
          const du = R.slice(); solveL(sym, du); let g0 = 0; for (let i = 0; i < N; i++) g0 += du[i] * R[i]; if (!(g0 > 0)) return 0;
          /* line search: g(s) = du·R(u + s·du) is minus the slope of the potential along du; accept when it has dropped to 0.7·g(0) */
          let s = 1, lo = 0, glo = g0, hi = 0, ghi = 0, r = 0;
          for (let ls = 0; ls < 14; ls++) {
            for (let i = 0; i < N; i++) un[i] = u[i] + s * du[i]; assemble(S, un, st, tr, plastic, Fi, true); r = resid(lam); let g = 0; for (let i = 0; i < N; i++) g += du[i] * R[i];
            if (r <= base || Math.abs(g) <= 0.7 * g0) break;
            if (g > 0) { lo = s; glo = g; if (!hi) { if (s >= 8) break; s *= 2; continue; } } else { hi = s; ghi = g; }
            s = lo + (hi - lo) * Math.min(0.9, Math.max(0.1, glo / (glo - ghi)));
          }
          u.set(un); if (r <= base) return it; if (r !== r) return 0;
        }
        return 0;
      };
      /* 1: elastic steel, full load */
      let it = newton(1, false, 60);
      if (!it) { info.converged = false; info.iterations = total; info.reason = 'no equilibrium found with elastic steel (the supports cannot carry this load, or the contact did not settle)'; return finish(S, u, st, tr, F, info); }
      const vm = assemble(S, u, st, tr, false, Fi, false).maxVm; info.vmElastic = vm; info.lambdaY = vm > 0 ? S.mt.Fy / vm : Infinity;
      if (opt.plastic !== false && info.lambdaY < 1) {
        /* 2: the elastic solution is proportional to the load: start at first yield, step to the full load */
        const ly = info.lambdaY, dMax = opt.maxStep || 0.1, dMin = opt.minStep || 1e-3, epStop = opt.epStop || 0.15; let lam = ly, d = Math.min(dMax, 1 - ly), uPrev = null, lamPrev = 0; for (let i = 0; i < N; i++) u[i] *= ly;
        let keep = u.slice(); for (let i = 0; i < st.a.length; i++) st.a[i] = tr.a[i] * ly;
        while (lam < 1) {
          const next = lam + d > 1 - 1e-9 ? 1 : lam + d, f = uPrev ? (next - lam) / (lam - lamPrev) : 0;
          for (let i = 0; i < N; i++) u[i] = uPrev ? keep[i] + f * (keep[i] - uPrev[i]) : keep[i] * next / lam;
          tr.a.set(st.a); it = newton(next, true, 25);
          if (!it) { d /= 3; uPrev = null; if (d < dMin) { info.converged = false; info.lambda = lam; info.reason = 'the plate did not reach equilibrium above ' + (100 * lam).toFixed(1) + ' % of the load (plastic collapse)'; u = keep; break; } continue; }
          const q = st; st = tr; tr = q; uPrev = keep; keep = u.slice(); lamPrev = lam; lam = next; info.steps++; if (opt.onStep) opt.onStep(lam); if (it <= 6) d = Math.min(dMax, 1.5 * d);
          let eb = 0; for (let i = 5; i < st.ep.length; i += NS) if (st.ep[i] > eb) eb = st.ep[i];
          if (eb > epStop && lam < 1) { info.converged = false; info.lambda = lam; info.reason = 'plastic strain ' + (100 * eb).toFixed(1) + ' % already at ' + (100 * lam).toFixed(0) + ' % of the load: the plate is far too thin'; break; }
        }
      }
      info.iterations = total; return finish(S, u, st, tr, F, info);
    }
    /* reactions, equilibrium and extremes at the last converged state */
    function finish(S, u, st, tr, F, info) {
      const out = { vm: new Float64Array(8 * S.ne), tau: new Float64Array(4 * S.ne) }, Fi = new Float64Array(S.N), plastic = st.on.some(x => x); tr.a.set(st.a); assemble(S, u, st, tr, plastic, Fi, false, out);
      const ep = tr.ep, r = Object.assign({}, info, { u, vm: out.vm, ep: new Float64Array(8 * S.ne) });
      let epMax = 0, epAt = null, vmMax = 0, vmAt = null, tau = 0, C = 0, cx = 0, cy = 0, smax = 0, Ab = 0, Rw = 0, Rmx = 0, Rmy = 0, nYield = 0; const ue = new Float64Array(20);
      for (let e = 0; e < S.ne; e++) {
        const Q = S.mesh.Q[e], X = S.mesh.el[e].map(i => S.mesh.xy[i]), at = N => [N[0] * X[0][0] + N[1] * X[1][0] + N[2] * X[2][0] + N[3] * X[3][0], N[0] * X[0][1] + N[1] * X[1][1] + N[2] * X[2][1] + N[3] * X[3][1]];
        for (let i = 0; i < 20; i++) ue[i] = u[S.edof[20 * e + i]]; if (plastic && st.on[e]) nYield++;
        for (let g = 0; g < 4; g++) { const c = at(Q.pts[g].N), pt = f => ({ x: c[0], y: c[1], face: f ? 'bottom' : 'top' }); tau = Math.max(tau, out.tau[4 * e + g]);
          for (let l = 0; l < NL; l++) { const eb = ep[NS * (NP * e + NL * g + l) + 5]; if (eb > epMax) { epMax = eb; epAt = pt(l < NL / 2); } }
          for (let f = 0; f < 2; f++) { r.ep[8 * e + 2 * g + f] = ep[NS * (NP * e + NL * g + (f ? 0 : NL - 1)) + 5]; const v = out.vm[8 * e + 2 * g + f]; if (v > vmMax) { vmMax = v; vmAt = pt(f); } } }
        if (S.Kc > 0) for (const b of Q.bed) { const w = b.N[0] * ue[2] + b.N[1] * ue[7] + b.N[2] * ue[12] + b.N[3] * ue[17]; if (w < 0) { const s = -S.Kc * w, d = s * b.w, c = at(b.N); C += d; cx += d * c[0]; cy += d * c[1]; Ab += b.w; } }
      }
      let wMax = -Infinity, wMin = Infinity, sAt = null; for (let n = 0; n < S.nn; n++) { const w = u[S.dof(n, 2)]; if (w > wMax) wMax = w; if (w < wMin) { wMin = w; sAt = { x: S.mesh.xy[n][0], y: S.mesh.xy[n][1] }; } }
      if (S.Kc > 0 && wMin < 0) smax = -wMin * S.Kc; else sAt = null;   /* w is bilinear in an element: its smallest value is at a node */
      const T = S.anchors.map(a => a.T); let sumT = 0; S.anchors.forEach(a => { Rw += a.T; Rmx += a.T * a.y; Rmy -= a.T * a.x; if (a.T > 0) sumT += a.T; }); Rw -= C; Rmx -= cy; Rmy += cx;
      if (S.col) { const c = S.col.c, f = d => F[S.dof(S.col.ref, d)], z = S.col.cs.zr, P = f(2), Mx = f(3) - z * f(1) + P * c.y, My = f(4) + z * f(0) - P * c.x; r.load = { P, Mx, My }; r.eq = { P: Rw - P, Mx: Rmx - Mx, My: Rmy - My }; }   /* moments about the plate centre */
      return Object.assign(r, { T, H: S.anchors.map(a => [a.Hx, a.Hy]), sumT, C, xc: C > 0 ? cx / C : 0, yc: C > 0 ? cy / C : 0, smax, smaxAt: sAt, Abear: Ab, epMax, epAt, vmMax, vmAt, tauMax: tau, wMax, wMin, yielded: nYield, Fi, F, stats: S.stats });
    }
    const reaction = (S, res, n, d) => res.Fi[S.dof(n, d)] - res.F[S.dof(n, d)];   /* force of a support on the plate (tests) */

    /* nodal values for plots: element points extrapolated to the corners and averaged */
    function fields(S, r) {
      const nn = S.nn, o = { x: S.mesh.xy.map(p => p[0]), y: S.mesh.xy.map(p => p[1]), el: S.mesh.el, u: [], v: [], w: [], p: [] }, cnt = new Float64Array(nn);
      for (let n = 0; n < nn; n++) { const w = r.u[S.dof(n, 2)]; o.u.push(r.u[S.dof(n, 0)]); o.v.push(r.u[S.dof(n, 1)]); o.w.push(w); o.p.push(S.Kc > 0 && w < 0 ? -S.Kc * w : 0); }
      const ex = [], s3 = Math.sqrt(3); for (let a = 0; a < 4; a++) { const row = []; for (let g = 0; g < 4; g++) row.push((1 + XI[g] * XI[a] * s3) * (1 + ET[g] * ET[a] * s3) / 4); ex.push(row); }
      const nm = ['vmTop', 'vmBot', 'epTop', 'epBot'], sm = nm.map(() => new Float64Array(nn));
      S.mesh.el.forEach((n, e) => { for (let a = 0; a < 4; a++) { cnt[n[a]]++; for (let k = 0; k < 4; k++) { const src = k < 2 ? r.vm : r.ep; let v = 0; for (let g = 0; g < 4; g++) v += ex[a][g] * src[8 * e + 2 * g + k % 2]; sm[k][n[a]] += v; } } });
      nm.forEach((k, i) => { o[k] = Array.from(sm[i], (v, n) => Math.max(0, v / cnt[n])); });
      if (S.col) { const c = S.col, xb = new Float64Array(c.cs.n); for (let i = 0; i < c.cs.n; i++) { let s = 0; for (const [a, f] of c.T[i]) s += f * r.u[c.dof[a]]; xb[i] = s; } o.stub = { xyz: c.st.xyz, el: c.st.el.map(e => e.n), d: c.cs.recover(xb) }; }
      return o;
    }
    /* ---------------------------------------------------------------- a whole analysis: every load on one mesh, and the mesh check
       job = { model (without h, hf), loads: [{ name, P, Vx, Vy, Mx, My, T }], mesh: { hf } | null (null: automatic), limit (0.05),
               maxLevel (2), fields (true: nodal values for plots) }
       The governing load is the one with the largest anchor tension (without any tension: the largest bearing pressure, else the
       largest force in an anchor). It is solved again on a mesh 1.5 × coarser and one 1.5 × finer; the change of its largest anchor
       tension from the mesh used to the finer one must not be above `limit`. Automatic: while it is, every load is solved again on
       the finer mesh, at most maxLevel times.
       runSteps is a generator that yields { at, n, name } before each solution (a page without a worker runs it step by step); run(job,
       on) runs it through and calls on(at, n, name).
       -> { ok (every load converged), mesh: { h, hf, level, auto, stats }, results: [per load], check: { load, coarse, used, fine, change, ok } } */
    function* runSteps(job) {
      const lim = job.limit || 0.05, auto = !job.mesh, maxLevel = auto ? (job.maxLevel === undefined ? 2 : job.maxLevel) : 0, base = auto ? autoMesh(job.model, 0) : { hf: job.mesh.hf, h: 2 * job.mesh.hf }, L = base.L || Math.max(job.model.plate.B || job.model.plate.D, job.model.plate.N || job.model.plate.D), n = job.loads.length;
      const size = k => { const f = Math.pow(1.5, -k), hf = base.hf * f; return { hf, h: Math.min(base.h * f, L / 6) }; }, prep = new Map();
      const at = k => { if (!prep.has(k)) prep.set(k, build(Object.assign({}, job.model, size(k)))); return prep.get(k); };
      const slim = (S, r, f) => { const o = {}; for (const k of ['converged', 'reason', 'lambda', 'iterations', 'steps', 'lambdaY', 'T', 'sumT', 'C', 'xc', 'yc', 'smax', 'smaxAt', 'Abear', 'epMax', 'epAt', 'vmMax', 'vmAt', 'vmElastic', 'tauMax', 'wMax', 'wMin', 'yielded', 'load', 'eq', 'H']) o[k] = r[k]; if (f && job.fields !== false) o.fields = fields(S, r); return o; };
      let done = 0, total = n + 2; const say = i => ({ at: done, n: total, name: job.loads[i].name }), one = (k, i, f) => { const S = at(k), r = slim(S, solve(S, job.loads[i], job.opt), f); done++; return r; };
      const tMax = r => Math.max(0, ...r.T), sum = (k, r) => Object.assign(size(k), { elements: at(k).stats.elements, dof: at(k).stats.dof, converged: r.converged, reason: r.reason, T: tMax(r), epMax: r.epMax, smax: r.smax });
      let level = 0, results = [], check = null, prev = null; for (let i = 0; i < n; i++) { yield say(i); results.push(one(0, i, true)); }
      for (;;) {
        if (!n || results.some(r => !r.converged)) break;
        const tm = results.map(tMax), w = Math.max(...tm) > 1e-6 ? tm : results.some(r => r.smax > 0) ? results.map(r => r.smax) : results.map(r => Math.max(...r.T.map(Math.abs))), g = w.indexOf(Math.max(...w)), key = r => Math.max(...tm) > 1e-6 ? tMax(r) : w[g] === results[g].smax ? r.smax : Math.max(...r.T.map(Math.abs));
        const used = results[g]; let coarse; if (prev && prev.level === level - 1) coarse = prev.results[g]; else { yield say(g); coarse = one(level - 1, g); } yield say(g);
        const fine = one(level + 1, g), change = fine.converged ? Math.abs(key(fine) - key(used)) / Math.max(Math.abs(key(fine)), 1e-9) : Infinity;
        check = { load: g, name: job.loads[g].name, by: Math.max(...tm) > 1e-6 ? 'T' : w[g] === used.smax ? 'smax' : 'force', coarse: sum(level - 1, coarse), used: sum(level, used), fine: sum(level + 1, fine), change, limit: lim, ok: change <= lim };
        if (check.ok || level >= maxLevel) break;
        prev = { level, results }; level++; total += n + 1; results = []; for (let i = 0; i < n; i++) { yield say(i); results.push(one(level, i, true)); }
      }
      return { ok: n > 0 && results.every(r => r.converged), mesh: Object.assign(size(level), { level, auto, stats: at(level).stats, H: at(level).col ? at(level).col.c.H : 0 }), results, check };
    }
    function run(job, on) { const g = runSteps(job); for (;;) { const q = g.next(); if (q.done) return q.value; if (on) on(q.value.at, q.value.n, q.value.name); } }
    return { build, solve, run, runSteps, autoMesh, stubHeight, fields, shellK, reaction, returnMap: (mt, a) => { returnMap(mt, ...a); return Object.assign({}, RM); }, _: { quad, symbolic, factorize, place, solveL, stubMesh, condense, rectMesh, discMesh, lines, washerRing, LZ, LW } };
  }
  const api = factory();
  /* a worker that defines the API and answers { id, job } with { id, at, n, name } (progress) and { id, out } or { id, error } */
  api.workerSource = () => 'self.SharedPlateFea=(' + factory.toString() + ')();' +
    'self.onmessage=function(e){var d=e.data;if(!d||!d.job)return;try{self.postMessage({id:d.id,out:self.SharedPlateFea.run(d.job,function(i,n,name){self.postMessage({id:d.id,at:i,n:n,name:name});})});}catch(x){self.postMessage({id:d.id,error:String(x&&x.message||x)});}};';
  root.SharedPlateFea = api;
})(typeof window !== 'undefined' ? window : self);
