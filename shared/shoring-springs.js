/* shared/shoring-springs.js — the wall as a continuous beam on soil springs, worked through the construction stages (window.SharedShoringSprings), for the
   deflection of the Sheet Pile Wall and Soldier Pile Wall apps. Classic script, no DOM, no state. Created 2026-12-31. Needs shoring-soil.js, shoring-wall.js.

   Method: FHWA-RD-98-066 (1998), Permanent Ground Anchor Walls Vol. II, Sect. 3.3 (R-y curves shifted from stage to stage). Units: ft, kip, per unit of
   wall (a foot of sheet piles, or one soldier pile). y > 0 towards the excavation.
     soil      a spring on each side of the wall, at every point: active pressure once the wall has moved ya away from the soil, passive once it has moved
               yp into it, a straight line between. Service loads, no factors.
     toe       of a soldier pile in sand: the API curve of a single pile (Sect. 3.3.2.2), api(), in place of the two springs below the excavation
     shift     movement past ya or yp is plastic: the spring keeps it for the next stage (its zero moves with it), Eqs. 3.41 to 3.43
     supports  load T0 at the wall position y0 where they were set, then T = T0 + k (y - y0), never below zero
     beam      elements with cubic shapes, at most dz long; soil and loads lumped at the nodes so that force and moment are kept
   beam(z, EI) -> { step({ lim, q, sup }) -> { ok, y, V, M, T, … } }, the bare solver: lim [[Pa, Pp, ya, yp]] for the springs of spring(), q the loads
   at the nodes; run(P, o) the wall of an app, every stage; ref(L, toe) the movements ya and yp (in) of a layer. */
(function () {
  'use strict';
  const S = () => window.SharedShoringSoil, W = () => window.SharedShoringWall, E = 29000, YMAX = 2, DZ = 0.5;

  /* ---------- the movements that bring active and passive pressure, in ---------- */
  /* FHWA-RD-98-066: sand Sect. 3.3.2.1; clay Table 23 (a continuous wall, and above the excavation), Table 25 (toe of a single pile). su in psf */
  function ref(L, toe) {
    const c = L.kind === 'clay', su = c ? L.su : 0, t = !c ? [0.05, 0.5] : toe ? (su < 4000 ? [0.7, 0.7] : su < 8000 ? [0.5, 0.5] : [0.1, 0.1]) : su < 4000 ? [0.2, 1] : su < 8000 ? [0.15, 0.8] : [0.12, 0.4];
    return { ya: L.ya > 0 ? L.ya : t[0], yp: L.yp > 0 ? L.yp : t[1], ent: L.ya > 0 || L.yp > 0, src: !c ? 'Sect. 3.3.2.1' : toe ? 'Table 25' : 'Table 23' };
  }

  /* ---------- the toe of a soldier pile in sand ---------- */
  /* FHWA-RD-98-066 Sect. 3.3.2.2 (API): P = A Pu tanh(k z y / (A Pu)), Pu the smaller of (C1 z + C2 b) sv' and C3 b sv', A = 3 - 0.8 z/b, not less than 0.9.
     C1, C2, C3 of Fig. 91 are the wedge and flow terms of Reese, Cox and Koop with alpha = phi/2, beta = 45 + phi/2 and K0 = 0.4; k is read off Fig. 91 (lb/in3) */
  const K91 = [[29, 10, 10], [30, 48, 34], [32, 79, 54], [34, 113, 76], [36, 160, 96], [38, 214, 122], [40, 280, 158]], TAN = Math.tan;
  function k91(phi, wet) { const c = wet ? 2 : 1, T = K91; if (phi <= 29) return T[0][c]; if (phi >= 40) return T[6][c]; const i = T.findIndex(r => r[0] >= phi), a = T[i - 1], b = T[i]; return a[c] + (b[c] - a[c]) * (phi - a[0]) / (b[0] - a[0]); }
  function coefC(phi) { const p = phi * Math.PI / 180, a = p / 2, b = Math.PI / 4 + a, K0 = 0.4, Ka = TAN(Math.PI / 4 - a) ** 2, t = TAN(b), g = TAN(b - p); return [K0 * TAN(p) * Math.sin(b) / (g * Math.cos(a)) + t * t * TAN(a) / g + K0 * t * (TAN(p) * Math.sin(b) - TAN(a)), t / g - Ka, Ka * (t ** 8 - 1) + K0 * TAN(p) * t ** 4]; }
  /* z ft below its ground, b ft, sv (effective, ksf) -> kip/ft; cap: the passive pressure on the full pile spacing, which it cannot pass */
  function api(phi, b, z, sv, cap) { const C = coefC(phi), A = Math.max(0.9, 3 - 0.8 * z / b), Pus = (C[0] * z + C[1] * b) * sv, Pud = C[2] * b * sv, P = A * Math.min(Pus, Pud); return { C, A, Pus, Pud, Pu: Math.min(P, cap), cut: P > cap, P }; }
  /* the curve as two springs side by side, [slope over k z, strength over A Pu]: within 3.5 % of A Pu of the tanh */
  const TWO = [[0.6201, 0.5085], [0.2458, 0.4915]];

  /* ---------- the beam ---------- */
  function beam(z, EI) {
    const n = z.length, N = 2 * n, h = z.slice(1).map((b, i) => b - z[i]), sp = [], K = new Float64Array(4 * N), Kb = new Float64Array(4 * N);   // lower band, 4 wide: A[i][i - k] at 4 i + k
    const put = (A, i, j, v) => { if (j <= i) A[4 * i + i - j] += v; };
    h.forEach((L, e) => { const k = EI / (L * L * L), m = [[12, 6 * L, -12, 6 * L], [6 * L, 4 * L * L, -6 * L, 2 * L * L], [-12, -6 * L, 12, -6 * L], [6 * L, 2 * L * L, -6 * L, 4 * L * L]]; for (let i = 0; i < 4; i++) for (let j = 0; j <= i; j++) put(Kb, 2 * e + i, 2 * e + j, k * m[i][j]); });
    const mul = d => { const r = new Float64Array(N); for (let i = 0; i < N; i++) for (let k = 0; k < 4 && k <= i; k++) { const v = Kb[4 * i + k]; r[i] += v * d[i - k]; if (k) r[i - k] += v * d[i]; } return r; };
    function solve(A, b) {   // L D L', in place
      for (let i = 0; i < N; i++) { for (let k = Math.min(3, i); k > 0; k--) { const j = i - k; let s = A[4 * i + k]; for (let m = k + 1; m <= 3 && m <= i; m++) if (m - k <= 3) s -= A[4 * i + m] * A[4 * j + m - k] * A[4 * (i - m)]; A[4 * i + k] = s / A[4 * j]; } let d = A[4 * i]; for (let k = 1; k <= 3 && k <= i; k++) d -= A[4 * i + k] * A[4 * i + k] * A[4 * (i - k)]; if (!(d > 0)) return null; A[4 * i] = d; }
      const x = Float64Array.from(b); for (let i = 0; i < N; i++) for (let k = 1; k <= 3 && k <= i; k++) x[i] -= A[4 * i + k] * x[i - k]; for (let i = 0; i < N; i++) x[i] /= A[4 * i]; for (let i = N - 1; i >= 0; i--) for (let k = 1; k <= 3 && k <= i; k++) x[i - k] -= A[4 * i + k] * x[i]; return x;
    }
    let shift = null, d = new Float64Array(N);
    /* one spring: the pressure for the movement u of the wall away from its soil */
    const law = (l, u) => { const [a, p, ya, yp] = l; if (!(p > a)) return [a, 0]; const k = (p - a) / (ya + yp), v = a + k * (ya - u); return v <= a ? [a, 0] : v >= p ? [p, 0] : [v, k]; };
    /* the spring of node i on side sg (1 the retained soil, -1 the soil in front) */
    function spring(i, sg) { sp.push({ i, sg }); return sp.length - 1; }
    function step(o) {
      if (!shift) shift = new Float64Array(sp.length); const sup = o.sup || [], q = o.q;
      const force = x => { const f = new Float64Array(n), k = new Float64Array(n), T = []; for (let i = 0; i < n; i++) f[i] = q[i]; sp.forEach((s, j) => { const r = law(o.lim[j], s.sg * (x[2 * s.i] - shift[j])); f[s.i] += s.sg * r[0]; k[s.i] += r[1]; }); sup.forEach((s, j) => { const t = s.T0 + s.k * (x[2 * s.i] - s.y0); T[j] = Math.max(0, t); f[s.i] -= T[j]; if (t > 0) k[s.i] += s.k; }); return { f, k, T }; };
      const resid = x => { const F = force(x), r = mul(x); for (let i = 0; i < N; i++) r[i] = -r[i]; for (let i = 0; i < n; i++) r[2 * i] += F.f[i]; return { r, F }; }, dot = (a, b) => { let t = 0; for (let i = 0; i < N; i++) t += a[i] * b[i]; return t; };
      let x = Float64Array.from(d), R = resid(x), ok = false, it = 0; const big = v => { let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(v[2 * i])); return m; };
      for (; it < 200; it++) {
        let dx = null; for (let reg = 1e-4; !dx && reg < 1e3; reg *= 100) { K.set(Kb); for (let i = 0; i < n; i++) K[8 * i] += R.F.k[i] + reg; dx = solve(K, R.r); } if (!dx) break; if (big(dx) < 1e-7) { ok = true; break; }   // reg: a weak spring, so that a wall that can still move freely in this trial has an answer; it does not change the balance found. 1e-7 ft is 0.000001 in
        /* the energy of the springs is convex: along dx, stop where it is least when the full step goes past it */
        const at = t => { const y = new Float64Array(N); for (let i = 0; i < N; i++) y[i] = x[i] + t * dx[i]; return y; }, g0 = dot(R.r, dx); let t = 1, y = at(1), Q = resid(y);
        if (dot(Q.r, dx) < -1e-9 * Math.abs(g0)) { let a = 0, b = 1; for (let j = 0; j < 30; j++) { t = (a + b) / 2; y = at(t); Q = resid(y); const g = dot(Q.r, dx); if (Math.abs(g) < 1e-3 * Math.abs(g0)) break; if (g > 0) a = t; else b = t; } }
        x = y; R = Q; if (big(x) > 1e4) break;   // it moves freely: no balance
      }
      const y = []; for (let i = 0; i < n; i++) y.push(x[2 * i]); if (!ok || big(x) > YMAX) return { ok: false, far: ok, y, it };   // far: it balances, but only after it has moved more than YMAX
      d = x; const P = sp.map((s, j) => { const u = s.sg * (x[2 * s.i] - shift[j]), l = o.lim[j], p = law(l, u)[0], sh0 = shift[j]; if (l[1] > l[0]) { if (u > l[2]) shift[j] += s.sg * (u - l[2]); else if (u < -l[3]) shift[j] += s.sg * (u + l[3]); } return { p, u, sh0, sh: shift[j] }; });
      const V = [], M = [0]; let v = 0; for (let i = 0; i < n; i++) { v += R.F.f[i]; V.push(v); if (i < n - 1) M.push(M[i] + v * h[i]); } return { ok: true, it, y, V, M, T: R.F.T, P, sumV: v, endM: M[n - 1] };
    }
    return { step, spring, law, get y() { return Array.from({ length: n }, (_, i) => d[2 * i]); }, springs: sp };
  }

  /* line load p at a to q at b on the element from z0, h long: its shares at the two ends, force and moment kept */
  const lump = (a, b, p, q, z0, h) => { const F = (p + q) / 2 * (b - a); if (!F) return [0, 0]; const x = a - z0 + (b - a) * (p + 2 * q) / (3 * (p + q)); return [F * (1 - x / h), F * x / h]; };

  /* ---------- the supports, per unit of wall ---------- */
  /* stiff(P, x, shape): horizontal stiffness of one support, kip/in, and the unit's share of it. Tendon E: AASHTO LRFD 10th Ed. Art. 5.4.4.2 */
  const deg = Math.PI / 180, lockOf = x => (x.lock != null ? x.lock : x.type === 'tieback' ? 75 : 0);
  function stiff(P, x, shape) {
    const share = P.kind === 'sheet' ? 1 / x.sx : x.wale ? P.pile.s / x.sx : 1, c = a => Math.cos(a * deg); let A, L, Es = E, m = 1, a = 0, why;
    if (x.type === 'tieback') { A = x.tendon.n * x.tendon.A; L = x.Lu + x.Lb / 2; Es = x.tendon.type === 'strand' ? 28500 : x.tendon.type === 'mild' ? E : 30000; a = x.ang; why = 'the unbonded length and half of the bond length stretch'; }
    else if (x.type === 'deadman') { A = Math.PI / 4 * x.rod.d ** 2; L = x.x; why = 'the rod stretches; the deadman does not move'; }
    else { const s = shape(x.sec.type, x.sec.name); if (!s) return null; A = s.A; L = x.len; if (x.type === 'raker') { a = x.rang; why = 'its block does not move'; } else { m = 2; why = 'the opposite wall moves as much, so the middle of the strut stays'; } }
    return { A, L, E: Es, m, a, k: m * A * Es * c(a) ** 2 / (12 * L), share, why };
  }

  /* one of the two springs of the toe: i 0 on the back spring (it holds the wall by pulling back), 1 on the front one; f and r its strength away from and
     into its own side, k its slope (none at the ground line) */
  const two = (i, f, r, k) => { const [s, c] = TWO[i]; if (!(k > 0)) return [0, 0, 1, 1]; return [-c * f, c * r, c * f / (s * k), c * r / (s * k)]; };

  /* ---------- the wall of an app ---------- */
  /* run(P, { stages, inp(st), wall, EI, sup, Ts, shape }): stages of shoring-design.js; EI in kip-ft2 and Ts, the largest service load of each support, per
     unit of wall. Returns { ok, fail, steps: [{ name, st, H, y, V, M, T: { name: load }, max, … }], z, sup, at }; steps[k].st: the design stage it ends, or null */
  function run(P, o) {
    const g = P.geom, zt = g.H + P.De, cut = [0, zt], add = z => { if (z > 0.05 && z < zt - 0.05 && !cut.some(c => Math.abs(c - z) < 0.05)) cut.push(z); };   // no element shorter than 0.05 ft
    o.stages.forEach(s => { add(s.H); s.on.forEach(x => add(x.z)); }); S().tops(P.soil.layers).forEach(q => add(q.b)); if (P.water.on) { add(P.water.zr); if (P.water.zf != null) add(P.water.zf); }
    o.stages.forEach(s => { if (P.soil.ign > 0) add(s.H + P.soil.ign); if (P.kind === 'soldier') add(s.H + 1.5 * o.wall.b); }); cut.sort((a, b) => a - b); const z = [0]; for (let i = 1; i < cut.length; i++) { const a = cut[i - 1], n = Math.max(1, Math.ceil((cut[i] - a) / (o.dz || DZ) - 1e-9)); for (let k = 1; k <= n; k++) z.push(a + (cut[i] - a) * k / n); }
    const n = z.length, B = beam(z, o.EI), node = d => z.reduce((m, v, i) => (Math.abs(v - d) < Math.abs(z[m] - d) ? i : m), 0), ka = P.spr.ka; for (let e = 0; e < n - 1; e++) [[e, 1], [e + 1, 1], [e, -1], [e + 1, -1]].forEach(s => B.spring(...s));
    /* the limits of every spring, and the loads that do not depend on the movement, for an excavation Hd deep */
    const known = {}, at = Hd => {
      if (known[Hd]) return known[Hd]; const Q = W().slices(Object.assign(o.inp({ H: Hd }), { dz: 1e3 }), zt, zt, z), lim = Array.from({ length: 4 * (n - 1) }, () => [0, 0, 1, 1]), q = z.map(() => 0), pts = [], toe = {}; let e = 0;
      Q.L.forEach(s => {
        const m = (s.a + s.b) / 2, up = m < Hd, L = Q.m.T[s.A.layer].L, r = ref(L, !up && P.kind === 'soldier'); while (e < n - 2 && m > z[e + 1]) e++; const h = z[e + 1] - z[e], A = W().behind(o.wall, Q.m, s.A, up), C = W().behind(o.wall, Q.m, s.B, up), f = up ? ka : 1;
        const ba = [s.c.EH[0] * f, s.c.EH[1] * f], bp = [Math.max(A.pb, ba[0]), Math.max(C.pb, ba[1])], fp = up ? [0, 0] : s.c.PP, fa = up ? [0, 0] : [Math.min(A.af, fp[0]), Math.min(C.af, fp[1])], ld = [0, 1].map(i => s.c.ES[i] + s.c.LS[i] + s.c.WA[i]);
        /* a single pile in sand: the active pressure behind it less that in front pushes on; the soil resists by the API curve, both ways */
        if (!up && P.kind === 'soldier' && L.kind !== 'clay') {
          const wl = o.wall, K = Q.m.K[s.A.layer], ig = !(s.c.PP[0] > 0 || s.c.PP[1] > 0), wet = s.B.uF > 0 || s.B.uR > 0, k = k91(L.phi, wet), end = (t, x) => { const d = Math.max(0, x - Hd); return { f: api(L.phi, wl.b, d, t.svfe, K.Kp * t.svfe * wl.s), r: api(L.phi, wl.b, x, t.sve, K.Kp * t.sve * wl.s), kz: k * 1.728 * d, d }; }, a = [end(s.A, s.a), end(s.B, s.b)];
          const push = [ba[0] - Math.min(A.af, ba[0]), ba[1] - Math.min(C.af, ba[1])], T = toe[e] || (toe[e] = [0, 1].map(() => ({ f: 0, r: 0, k: 0 }))), add2 = (key, v) => { const w = lump(s.a, s.b, v[0], v[1], z[e], h); T[0][key] += w[0]; T[1][key] += w[1]; }; if (!ig) { add2('f', a.map(x => x.f.Pu)); add2('r', a.map(x => x.r.Pu)); add2('k', a.map(x => x.kz)); }
          [push, ld].forEach(v => { const w = lump(s.a, s.b, v[0], v[1], z[e], h); q[e] += w[0]; q[e + 1] += w[1]; }); pts.push({ a: s.a, b: s.b, e, ba: push, bp: a.map(x => (ig ? 0 : x.r.Pu)), fa: [0, 0], fp: a.map(x => (ig ? 0 : x.f.Pu)), ld, r, L, up, api: { k, wet, ends: a, ig, cap: K.Kp * wl.s } }); return;
        }
        const put = (j, v, k) => { const w = lump(s.a, s.b, v[0], v[1], z[e], h); lim[4 * e + j][k] += w[0]; lim[4 * e + j + 1][k] += w[1]; }; put(0, ba, 0); put(0, bp, 1); put(2, fa, 0); put(2, fp, 1); for (let j = 0; j < 4; j++) { lim[4 * e + j][2] = r.ya / 12; lim[4 * e + j][3] = r.yp / 12; } const w = lump(s.a, s.b, ld[0], ld[1], z[e], h); q[e] += w[0]; q[e + 1] += w[1];
        pts.push({ a: s.a, b: s.b, e, ba, bp, fa, fp, ld, r, L, up }); });
      Object.keys(toe).forEach(i => toe[i].forEach((t, j) => { if (t.k > 0) { lim[4 * i + j] = two(0, t.f, t.r, t.k); lim[4 * i + 2 + j] = two(1, t.r, t.f, t.k); } }));
      return (known[Hd] = { lim, q, pts, m: Q.m });
    };
    const sup = o.sup.map((x, i) => { const k = stiff(P, x, o.shape), lock = lockOf(x), Ts = o.Ts[i] || 0; return k && Object.assign(k, { i, lock, Ts, T0: lock / 100 * Ts, ku: 12 * k.k * k.share }); }); if (sup.some(s => !s)) return null;
    const steps = [], key = x => (x.b != null ? 'b' + x.b : 's' + x.s), out = { ok: true, fail: null, steps, z, sup, at, EI: o.EI, law: B.law }; let on = [], Hd = 0, last = null;
    const go = (name, st) => {
      const D = at(Hd), r = B.step({ lim: D.lim, q: D.q, sup: on.map(x => x.sp) }); if (!r.ok) { out.ok = false; out.fail = { name, H: Hd, st, far: r.far }; return false; }
      let mx = 0; r.y.forEach((v, i) => { if (Math.abs(v) > Math.abs(r.y[mx])) mx = i; }); last = Object.assign(r, { name, st: st == null ? null : st, H: Hd, on: on.map(x => x.x), T: Object.fromEntries(on.map((x, j) => [x.x.name, r.T[j]])), max: { y: r.y[mx], z: z[mx], i: mx }, Mx: Math.max(...r.M), Mn: Math.min(...r.M) }); steps.push(last); return true;
    };
    const set = L => { L.forEach(x => { const i = node(x.z); on.push({ x, sp: { i, k: 0, T0: 0, y0: 0 } }); }); const pre = L.filter(x => x.s != null && sup[x.s].T0 > 0); on.forEach(q => { if (pre.includes(q.x)) q.sp = { i: q.sp.i, k: 0, T0: sup[q.x.s].T0, y0: 0 }; });
      const hold = () => L.forEach(x => { const q = on.find(w => w.x === x), y0 = last ? last.y[q.sp.i] : 0; q.sp = { i: q.sp.i, k: x.b != null ? 1e6 : sup[x.s].ku, T0: x.b != null ? 0 : sup[x.s].T0, y0 }; });
      if (!pre.length) { hold(); return true; } const rest = L.filter(x => !pre.includes(x)); rest.forEach(x => { const q = on.find(w => w.x === x); q.sp = { i: q.sp.i, k: x.b != null ? 1e6 : sup[x.s].ku, T0: 0, y0: last ? last.y[q.sp.i] : 0 }; }); if (!go(`${pre.map(x => x.name).join(' and ')} locked off`, null)) return false; hold(); return true; };
    for (const st of o.stages) {
      const has = x => on.some(q => key(q.x) === key(x)), nw = st.on.filter(x => !has(x)), now = nw.filter(x => x.b != null || x.z < Hd - 1e-9), late = nw.filter(x => !now.includes(x)); if (now.length && !set(now)) break;
      if (late.length) { Hd = st.H; if (!go(`Excavation ${st.H.toFixed(1)} ft deep, ${late.map(x => x.name.toLowerCase()).join(' and ')} not yet set`, null) || !set(late)) break; }
      Hd = st.H; on = on.filter(q => st.on.some(x => key(x) === key(q.x))); if (!go(st.name, st.i)) break;
    }
    out.worst = steps.reduce((a, b) => (!a || Math.abs(b.max.y) > Math.abs(a.max.y) ? b : a), null); return out;
  }

  window.SharedShoringSprings = { ref, api, k91, TWO, two, beam, lump, stiff, lockOf, run, YMAX, DZ, E };
})();
