/* apps/concrete-column/engine/rebar.js — the true shape of every bar and tie (window.CCRebar). No DOM. Created 2027-01-02. Units: in.
   One source for the section, the elevation, the DXF file, the 3D view and the lengths of the quantities. Display and takeoff only: no check uses it.
     A path is the centerline of a bar: points { x, y, z }, close enough together that the chords leave a bend by less than 0.006 in, with path.L its true length.
     x along b, y along h, z up from the bottom of the column.
     bend(size, tie) inside radius of a bend; tail(size, deg, tie) the straight end of a hook
     at(r) -> [{ x, y, in: [ex, ey], out: [ex, ey], face }] the vertical bars where they fit in the bends of the tie (face: 'c' corner, 'b' | 'h' the faces along b and h, 'r' ring)
     set(r) -> { ring, hooks(k), hoop(k), cross: [{ dir, i, c, j, z, path(flip) }], lift, D } one set of ties: ring and hooks in plan, hoop and crossties as paths. k = 0 to 3: the place
       of the hooks, which turns from tie to tie (rectangular 0 top left, 1 top right, 2 bottom right, 3 bottom left). j the order of the crossties of one direction: the next one is turned end for end. helix(r) the spiral
     bars(r) -> { list: [{ p: path, b: index in at(r), up }], sleeves: [{ x, y, z, L, d }], lap: [z0, z1] | null, emb: { t, b }, tail }
     levels(r) heights of the ties over the clear height, outer(r) those drawn in the members above and below; stub(r) -> { t, b, x, y } the concrete drawn there
   Bends: ACI 318-19 Tables 25.3.1 and 25.3.2; AASHTO LRFD 10th Ed. Art. 5.10.2. Lap of round ties: ACI 318-19 Section 25.7.2.4. */
(function () {
  'use strict';
  const RAD = Math.PI / 180, rnd = s => s.round, memo = f => { const w = new WeakMap(); return r => { if (!w.has(r)) w.set(r, f(r)); return w.get(r); }; };
  const bend = (size, tie) => { const d = window.CCModel.BARS[size][0]; return d * (tie ? (size <= 5 ? 2 : 3) : size <= 8 ? 3 : size <= 11 ? 4 : 5); };
  const tail = (size, deg, tie) => { const d = window.CCModel.BARS[size][0]; return tie ? (deg === 90 && size > 5 ? 12 * d : Math.max(6 * d, 3)) : 12 * d; };
  const height = P => 12 * Math.max(P.slen.x.lu, P.slen.y.lu), up = v => Math.ceil(v - 1e-6);

  /* a pen that draws a centerline in a plane: go(L) straight on, turn(R, deg) a bend, + to the left */
  function pen(u, v, deg) {
    let h = deg * RAD, L = 0; const p = [], put = () => p.push({ u, v }), q = { p, go(s) { if (s > 1e-9) { u += s * Math.cos(h); v += s * Math.sin(h); L += s; put(); } return q; },
      turn(R, a) { const n = Math.max(1, Math.ceil(Math.abs(a) * RAD / (2 * Math.acos(1 - 0.006 / Math.max(R, 0.05))))), g = Math.sign(a), cu = u - g * R * Math.sin(h), cv = v + g * R * Math.cos(h), h0 = h; for (let i = 1; i <= n; i++) { h = h0 + a * RAD * i / n; u = cu + g * R * Math.sin(h); v = cv - g * R * Math.cos(h); put(); } L += R * Math.abs(a) * RAD; return q; }, get L() { return L; } }; put(); return q;
  }
  const plan = (q, f) => Object.assign(q.p.map(o => { const [x, y] = f ? f(o.u, o.v) : [o.u, o.v]; return { x, y, z: 0 }; }), { L: q.L }), join = (a, b) => Object.assign(a.slice().reverse().concat(b.slice(1)), { L: a.L + b.L });

  /* sizes of the tie: dt, its bend (at least as large as the bar inside it), the centerline half sides */
  function dims(r) { const s = r.S, P = r.P, c = P.tie.cover, dt = s.dt, Ri = Math.max(bend(P.tie.size, true), s.db / 2), X = s.b / 2 - c - dt / 2, Y = s.h / 2 - c - dt / 2, Rc = Math.min(Ri + dt / 2, X, Y); return { dt, Ri: Rc - dt / 2, Rc, X, Y, t135: tail(P.tie.size, 135, true), t90: tail(P.tie.size, 90, true) }; }
  /* the vertical bars. The calculations put a corner bar against both legs of the tie; the bend is wider than the bar, so it sits further in by (R - d_b/2)(1 - 1/sqrt 2) */
  const nest = r => { const s = r.S; return rnd(s) ? 0 : Math.max(0, (dims(r).Ri - s.db / 2) * (1 - Math.SQRT1_2)); };
  const at = memo(r => {
    const s = r.S, k = Math.SQRT1_2, e = nest(r), X = s.b / 2 - s.off, Y = s.h / 2 - s.off; return s.sets[0].map(p => {
      if (rnd(s)) { const R = Math.hypot(p.x, p.y), u = [p.x / R, p.y / R]; return { x: p.x, y: p.y, in: [-u[0], -u[1]], out: u, face: 'r' }; }
      const sx = Math.sign(p.x), sy = Math.sign(p.y), ex = Math.abs(Math.abs(p.x) - X) < 1e-6, ey = Math.abs(Math.abs(p.y) - Y) < 1e-6; if (ex && ey) return { x: p.x - sx * e, y: p.y - sy * e, in: [-sx * k, -sy * k], out: [sx, 0], face: 'c' }; return ex ? { x: p.x, y: p.y, in: [-sx, 0], out: [sx, 0], face: 'h' } : { x: p.x, y: p.y, in: [0, -sy], out: [0, sy], face: 'b' }; });
  });

  /* the distance between two straight lines of length, in space */
  function apart(a, b, c, d) { const u = b.map((v, i) => v - a[i]), v = d.map((q, i) => q - c[i]), w = a.map((q, i) => q - c[i]), D = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], A = D(u, u), B = D(u, v), E = D(v, v) || 1e-12, F = D(u, w), G = D(v, w), n = A * E - B * B, lim = x => Math.max(0, Math.min(1, x)); let s = n > 1e-9 ? lim((B * G - E * F) / n) : 0, t = (B * s + G) / E; if (t < 0) { t = 0; s = lim(-F / (A || 1e-12)); } else if (t > 1) { t = 1; s = lim((B - F) / (A || 1e-12)); } return Math.hypot(...w.map((q, i) => q + s * u[i] - t * v[i])); }
  /* one set of ties */
  const set = memo(r => {
    const s = r.S, P = r.P, D = dims(r), { X, Y, Rc, dt } = D, lift = 1.04 * dt;
    if (rnd(s)) {
      const Rt = X, n = s.n, da = 360 / n, m = Math.min(n - 1, Math.max(1, Math.ceil(6 / (Rt * da * RAD)))), end = (a, g) => { const A = a * RAD; return pen(Rt * Math.cos(A), Rt * Math.sin(A), a + g * 90).turn(Rc, g * 135).go(D.t135); };   // ends hooked around two bars, overlapping by 6 in or more
      const ring = pen(Rt, 0, 90).turn(Rt, 360), a1 = k => 90 - da * Math.round((130 + 90 * k) / da), hooks = k => [end(a1(k), -1), end(a1(k) + m * da, 1)];
      const hoop = k => { const [p, q] = hooks(k), A = a1(k), w = pen(Rt * Math.cos(A * RAD), Rt * Math.sin(A * RAD), A + 90).turn(Rt, 360 + m * da), L = p.L + w.L + q.L; return rise(Object.assign(join(plan(p), plan(w)).concat(plan(q).slice(1)), { L }), lift, p.L / L); };
      return { ring: plan(ring), hooks: k => (s.spiral ? [] : hooks(k).map(q => plan(q))), hoop, cross: [], lift, D };
    }
    const a = 2 * (X - Rc), b = 2 * (Y - Rc), ring = pen(-X + Rc, Y, 0).go(a).turn(Rc, -90).go(b).turn(Rc, -90).go(a).turn(Rc, -90).go(b).turn(Rc, -90), C = [-X + Rc, Y - Rc];
    const hA = pen(-X, C[1], -90).turn(Rc, 45).go(D.t135), hB = pen(C[0], Y, 0).turn(Rc, -45).go(D.t135);   // beyond the corner, each end turns 45 degrees more and runs into the core beside the corner bar
    const F = k => (u, v) => [k === 1 || k === 2 ? -u : u, k >= 2 ? -v : v], hoop = k => { const f = F(k), q = pen(-X, C[1], 90).turn(Rc, -90).go(a).turn(Rc, -90).go(b).turn(Rc, -90).go(a).turn(Rc, -90).go(b).turn(Rc, -135).go(D.t135), L = hA.L + q.L; return rise(Object.assign(join(plan(hA, f), plan(q, f)), { L }), lift, 1.2 * (hA.L + 1.6 * Rc) / L); };
    const full = !!(r.Q && r.Q.hiP), V = at(r), cross = [], half = (Z, deg) => pen(0, 0, 90).go(Z - Rc).turn(Rc, -deg).go(deg === 90 ? D.t90 : D.t135);
    const add = (dir, Z, c, i) => {   // the leg passes beside the bar; the hooks go around it, against the cover line
      const g = c > 1e-6 ? -1 : 1, near = V.filter(p => p.face !== 'r').map(p => (dir === 'h' ? p.x : p.y)).filter(v => Math.abs(v - c) > 1e-6), clear = e => Math.min(...near.map(v => Math.abs(v - (c - e * Rc)))), e = clear(g) >= s.db / 2 + dt / 2 || clear(g) >= clear(-g) ? g : -g, f = (u, v) => (dir === 'h' ? [u * e, v] : [v, u * e]), sh = o => Object.assign(o.map(p => Object.assign(p, dir === 'h' ? { x: p.x + c - e * Rc } : { y: p.y + c - e * Rc })), { L: o.L });
      const path = flip => { const t = full || !flip ? 135 : 90, d = full || flip ? 135 : 90, A = half(Z, t), B = half(Z, d); return sh(join(plan(B, (u, v) => f(u, -v)), plan(A, f))); }; 
      /* those along h lie over the outer tie and those along b under it; one that would meet a neighbor lies a bar further */
      const same = cross.filter(q => q.dir === dir), ax = dir === 'h' ? 'x' : 'y', rg = p => [Math.min(...p.map(o => o[ax])) - dt, Math.max(...p.map(o => o[ax])) + dt], mine = [path(0), path(1)], meets = q => [0, 1].some(f => { const A = mine[f], B = q.path(f ^ ((same.length - q.j) % 2)), [a0, a1] = rg(A), [b0, b1] = rg(B); return a1 > b0 && b1 > a0 && A.some((o, n) => n && B.some((v, m) => m && apart([A[n - 1].x, A[n - 1].y, 0], [o.x, o.y, 0], [B[m - 1].x, B[m - 1].y, 0], [v.x, v.y, 0]) < 1.04 * dt)); });
      let l = 0; while (l < 3 && same.some(q => q.l === l && meets(q))) l++; cross.push({ dir, i, c, j: same.length, l, z: (dir === 'h' ? 2.06 + 1.04 * l : -1.03 - 1.04 * l) * dt, path }); };
    const B = P.bars, x0 = s.b / 2 - s.off, y0 = s.h / 2 - s.off; held(B.nb, P.tie.lh).slice(1, -1).forEach(i => add('h', Y, -x0 + 2 * x0 * i / (B.nb - 1), i)); held(B.nh, P.tie.lb).slice(1, -1).forEach(j => add('b', X, -y0 + 2 * y0 * j / (B.nh - 1), j));
    return { ring: plan(ring), hooks: k => [plan(hA, F(k)), plan(hB, F(k))], hoop, cross, lift, D };
  });
  /* the second end of a hoop lies on the first: it climbs by one diameter between its hooks */
  function rise(p, h, f) { let s = 0; const d = p.map((q, i) => (s += i ? Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y) : 0)); p.forEach((q, i) => { q.z = h * Math.max(0, Math.min(1, (d[i] / s - f) / (1 - 2 * f))); }); return p; }
  /* the bars of a face with m bars that the legs hold: the corners and bars evenly between */
  const held = (m, legs) => { const L = Math.min(m, Math.max(2, legs)), o = []; for (let i = 0; i < L; i++) o.push(Math.round(i * (m - 1) / (L - 1))); return [...new Set(o)]; };

  /* heights of the ties: closer in the end regions, and over a splice where the code asks for it */
  const ended = r => !!(r.Q && r.Q.ends), pitch = (r, y) => { const P = r.P, s1 = P.tie.s, H = height(P), z = r.N.zone, e = ended(r) && (y < r.Q.lo - 1e-6 || y > H - r.Q.lo - s1 - 1e-6) ? P.seis.s : s1; return z && y > z[0] - s1 - 1e-6 && y < z[1] - 1e-6 ? Math.min(e, r.N.sz) : e; };
  const first = r => Math.min(2, (ended(r) ? r.P.seis.s : r.P.tie.s) / 2);
  function levels(r) { const H = height(r.P), o = []; let y = first(r); while (y < H - 1e-6 && o.length < 2000) { o.push(y); y += pitch(r, y); } return o; }
  /* ties carried into the members above and below, where the seismic articles ask for them */
  function outer(r) { const y = r.Q && r.Q.sys, o = []; if (!y) return o; const H = height(r.P), b = window.CCSeismic.into(r.P, r.S), s = r.P.seis.s, go = (L, f) => { for (let d = first(r); d < L - 1e-6; d += s) o.push(f(d)); }; if (!(b > 0)) return o; go(b + s, d => -d); go(y.nolap ? b + s : embed(r).t, d => H + d); return o; }   // the last one at or past the length asked for; through a joint, up to the ends of the bars
  /* the spiral: one and a half flat turns at each end, and the pitch between them. Points every 7.5 degrees: { a (deg), x, y, z } */
  function helix(r) {
    const R = dims(r).X, H = height(r.P), dt = r.S.dt, q = 1.04 * dt, o = [], z1 = H - 0.75 * dt - 1.5 * q; let a = 0, z = 0.75 * dt, L = 0; const put = () => o.push({ a, x: R * Math.cos(a * RAD), y: R * Math.sin(a * RAD), z }), step = p => { a += 7.5; z += p / 48; L += Math.hypot(R * 7.5 * RAD, p / 48); put(); }; put();
    for (let i = 0; i < 72; i++) step(q); while (z < z1 - 1e-6 && o.length < 60000) step(Math.min(pitch(r, z), 48 * (z1 - z))); for (let i = 0; i < 72; i++) step(q); return Object.assign(o, { L });
  }

  /* lengths into the members above and below: what is provided, or what is needed, to a whole inch */
  const embed = r => { const J = r.P.join, N = r.N; return { t: J.lt > 0 ? J.lt : up(N.need.t), b: J.lb > 0 ? J.lb : up(N.need.b) }; };
  const lapAt = r => { if (r.P.join.kind !== 'lap') return null; const H = height(r.P), L = Math.min(H, up(r.N.lap)), z = r.P.join.at === 'mid' ? (H - L) / 2 : 0; return [z, z + L]; };
  /* hooks turned into the core: each one turns a little in plan, or goes a layer deeper, until it is clear of the other bars and hooks. rb: the centerline radius of the bend */
  const TURN = [0, 7, -7, 14, -14, 21, -21, 28, -28, 35, -35, 45, -45, 60, -60].flatMap(a => [0, 1, 2, 3, 4, 5, 6, 7].map(l => ({ a, l, c: l + Math.abs(a) / 21 }))).sort((p, q) => p.c - q.c);
  function inside(V, db, rb, tl) {
    const g = 1.08 * db, lay = 1.1 * db, put = [], flat = (p, e) => [[p.x, p.y, 0], [p.x + e[0] * (rb + tl + db / 2), p.y + e[1] * (rb + tl + db / 2), 0]], hit = (P, Q) => { for (let i = 1; i < P.length; i++) for (let j = 1; j < Q.length; j++) if (apart(P[i - 1], P[i], Q[j - 1], Q[j]) < g) return true; return false; };
    const go = (p, o) => { const c = Math.cos(o.a * RAD), s = Math.sin(o.a * RAD), e = [p.in[0] * c - p.in[1] * s, p.in[0] * s + p.in[1] * c], z = o.l * lay, w = (u, v) => [p.x + e[0] * u, p.y + e[1] * u, z - v]; return { e, dz: z, f: flat(p, e), p: [w(0, 1e3)].concat([0, 22.5, 45, 67.5, 90].map(d => w(rb * (1 - Math.cos(d * RAD)), rb * (1 - Math.sin(d * RAD)))), [w(rb + tl, 0)]) }; };
    V.forEach((p, i) => { const clear = q => V.every((v, j) => j <= i || apart([v.x, v.y, 0], [v.x, v.y, 0.01], ...q.f) > g) && put.every(v => apart(...v.f, ...q.f) > g || !hit(v.p, q.p)); let b = null; for (const o of TURN) { const q = go(p, o); if (clear(q)) { b = q; break; } } put.push(b || go(p, { a: 0, l: i % 8 })); }); return put;
  }
  const bars = memo(r => {
    const s = r.S, P = r.P, J = P.join, V = at(r), H = height(P), db = s.db, Rb = bend(P.bars.size) + db / 2, tl = tail(P.bars.size, 90), emb = embed(r), Z = lapAt(r), y = r.Q ? r.Q.sys : null, full = !!y && (y.k === 'smf' || (y.k === 'grav' && !y.soft)), list = [], sleeves = [];
    const fb = J.bot === 'hook', ft = J.top === 'hook', I = ft || (fb && full) ? inside(V, db, Rb, tl) : V.map(p => ({ e: p.in, dz: 0 }));
    const seg = (p, z) => ({ x: p.x, y: p.y, z });
    /* one end: points from the straight bar outward. k = -1 the bottom, 1 the top */
    const endOf = (p, k, e, hook, L, dz) => { const z0 = k < 0 ? 0 : H; if (!hook) return { pts: [seg(p, z0 + k * L)], L }; const zt = z0 + k * (L + dz - db / 2), o = []; for (let i = 0; i <= 12; i++) { const a = i * 7.5 * RAD, u = Rb * (1 - Math.cos(a)), v = Rb * (1 - Math.sin(a)); o.push({ x: p.x + e[0] * u, y: p.y + e[1] * u, z: zt - k * v }); }
      o.push({ x: p.x + e[0] * (Rb + tl), y: p.y + e[1] * (Rb + tl), z: zt }); return { pts: o, L: L + dz - db / 2 - Rb + Rb * Math.PI / 2 + tl }; };
    V.forEach((p, i) => {
      const eb = full ? I[i].e : p.out, et = I[i].e, B = endOf(p, -1, eb, fb, emb.b, full ? I[i].dz : 0), T = endOf(p, 1, et, ft, emb.t, I[i].dz);
      if (!Z) { list.push({ p: Object.assign(B.pts.slice().reverse().concat(T.pts), { L: B.L + H + T.L }), b: i, e: { b: fb ? eb : null, t: ft ? et : null } }); if (J.kind === 'mech') sleeves.push({ x: p.x, y: p.y, z: y && y.nolap && r.N.zone ? r.N.zone[0] + (i % 2 ? 31 : 5) : H / 2, L: 5 * db, d: 1.65 * db, b: i }); return; }
      /* a lap: the bar from below is straight; the one above starts inside it, in contact, and is offset at 1 in 6 to its own place above the lap */
      const q = { x: p.x + p.in[0] * db, y: p.y + p.in[1] * db }, z2 = Math.min(H, Z[1] + 1 + 6 * db); list.push({ p: Object.assign(B.pts.slice().reverse().concat([seg(p, Z[1])]), { L: B.L + Z[1] }), b: i, e: { b: fb ? eb : null, t: null } });
      list.push({ p: Object.assign([seg(q, Z[0]), seg(q, Math.min(H, Z[1] + 1)), seg(p, z2)].concat(T.pts), { L: H - Z[0] + T.L }), b: i, up: true, e: { b: null, t: ft ? et : null } });
    });
    return { list, sleeves, lap: Z, emb, tail: tl };
  });
  /* the concrete drawn around the ends of the bars: 3 in of cover on them */
  const stub = memo(r => { const s = r.S, e = Math.max(6, 0.35 * s.b), b = bars(r), V = b.list, m = (k, f) => Math.max(...V.map(q => Math.max(...q.p.map(o => f(o[k]))))) + r.S.db / 2 + 3, H = height(r.P), O = outer(r); return { b: Math.max(0.8 * e, m('z', v => -v), 3 - Math.min(0, ...O)), t: Math.max(0.8 * e, m('z', v => v - H), 3 + Math.max(H, ...O) - H), x: Math.max(s.b / 2 + e, m('x', Math.abs)), y: Math.max(s.h / 2 + e, m('y', Math.abs)) }; });
  window.CCRebar = { bend, tail, height, dims, nest, at, set, held, ended, pitch, levels, outer, helix, embed, bars, stub };
})();
