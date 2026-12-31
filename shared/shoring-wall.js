/* shared/shoring-wall.js — equilibrium of an excavation wall (window.SharedShoringWall): embedment, support reactions, shear, moment, deflection.
   Classic script, no DOM, no state; loads from shared/shoring-soil.js (load it first). Created 2026-12-31 for the Sheet Pile Wall and Soldier
   Pile Wall apps.

   Units: ft, kip. A continuous wall (sheet piles) is worked per foot of wall; a wall of single piles per pile:
     wall = { kind: 'sheet' } or { kind: 'soldier', s: spacing, b: width of the pile below the excavation (flange, or the drilled hole filled with
              concrete), arch: widths of b that the passive resistance acts on, or null: 0.08 phi, at most 3, in sand (Caltrans Trenching and
              Shoring Manual Eq. 7-2-1) and 3 in clay (AASHTO LRFD 10th Ed. Art. 3.11.5.6), ign }
     above the excavation the pressures act over s; below it the active side over b and the passive side over min(arch b, s).
     In clay, single piles: the passive resistance is the smaller of (sv + 2su)(arch b) and 9 su b (Broms 1964), none in the first 1.5b.
   ign = depth below the excavation where no passive resistance is counted (ft), any wall.

   Factors f = { EH, ES, LS, WA, EQ, AEP (apparent pressure), RP (multiplier of the passive resistance: phi, or 1/FS) }.

   Methods:
     no support        cantilever, simplified: net pressures, moments about the point O at the depth D0 where they balance; D = inc D0 (inc 1.2)
     one support       free earth: moments about the support give D0, the sum of forces gives the support reaction; D = inc1 D0 (inc1 1.0)
     two or more, or   apparent pressure above the excavation; hinges at every support below the first (GEC 4); the lowest span bears on the
     'apparent'        ground at the excavation (reaction Rb), and D0 is the depth where the passive resistance holds Rb and the active side below.
                       With no diagram given, the active pressure takes its place (supports being taken out of a wall with one level, o.rem)
     o.rem, one brace  a brace so low that the load above it turns the wall over it (a base slab): the toe is held by the soil behind the wall
     left              (over): its passive resistance below the excavation, less the active pressure of the soil in front */
(function () {
  'use strict';
  const S = () => window.SharedShoringSoil, KEYS = ['EH', 'ES', 'LS', 'WA', 'EQ'], DMAX = 120;

  /* ---------- loads on the unit of wall worked (a foot, or a pile) ---------- */
  const widths = (W, H) => (W && W.kind === 'soldier' ? { above: W.s, act: Math.min(W.b, W.s) } : { above: 1, act: 1 });
  const archOf = (W, L) => (W.arch > 0 ? W.arch : L.kind === 'clay' ? 3 : Math.min(3, 0.08 * L.phi)), pasWidth = (W, L) => (W && W.kind === 'soldier' ? Math.min(archOf(W, L) * W.b, W.s) : 1);
  function passive(W, m, q, z) {
    const L = m.T[q.layer].L, pw = pasWidth(W, L), d = z - m.H, ign = (W && W.ign) || 0; if (d < ign - 1e-9) return 0;
    if (!W || W.kind !== 'soldier' || L.kind !== 'clay') return q.PP * pw;
    return d < 1.5 * W.b - 1e-9 ? 0 : Math.min(q.PP * pw, 9 * L.su / 1000 * W.b);
  }
  /* slices(o, zt, zmax) -> { m, w, L: [{ a, b, c: { EH: [at a, at b], …, PP: [..] } }] }: every component unfactored, kip/ft of depth */
  function slices(o, zt, zmax, extra) {
    const m = S().model(Object.assign({}, o, { zt })), w = widths(o.wall, o.H), W = o.wall, br = [o.H + ((W && W.ign) || 0)].concat(W && W.kind === 'soldier' ? [o.H + 1.5 * W.b] : [], extra || []);
    const P = S().profile(Object.assign({}, m, { zt: zmax }), br, o.dz || 0.25);
    return { m, w, L: P.map(s => { const wd = s.a >= o.H - 1e-9 ? w.act : w.above, c = {}; KEYS.forEach(k => { c[k] = [s.A[k] * wd, s.B[k] * wd]; }); const pas = s.a >= o.H - 1e-9;
      c.PP = pas ? [passive(W, m, s.A, s.a + 1e-7), passive(W, m, s.B, s.b - 1e-7)] : [0, 0]; return { a: s.a, b: s.b, c, pw: pasWidth(W, m.T[s.A.layer].L), A: s.A, B: s.B }; }) };
  }
  /* net(L, f): each slice with its factored driving load less resistance at both ends */
  const net = (L, f) => L.map(s => { const g = i => KEYS.reduce((t, k) => t + f[k] * s.c[k][i], 0) - f.RP * s.c.PP[i]; return { a: s.a, b: s.b, p: g(0), q: g(1) }; });
  /* force and first moment about the slice's top of a straight-line load p to q, taken from the top to x */
  const F = (s, x) => { const h = s.b - s.a, t = (s.q - s.p) / h; return s.p * x + t * x * x / 2; }, Mt = (s, x) => { const h = s.b - s.a, t = (s.q - s.p) / h; return s.p * x * x / 2 + t * x * x * x / 6; };   // Mt: moment AT x of the load above it
  const bis = (fn, lo, hi) => { let a = lo, b = hi, fa = fn(a); for (let i = 0; i < 60; i++) { const c = (a + b) / 2, fc = fn(c); if ((fc > 0) === (fa > 0)) { a = c; fa = fc; } else b = c; } return (a + b) / 2; };

  /* sum(L, f, z0, z1, piv): force and moment about depth piv (positive = below it) of each component between z0 and z1, factored */
  function sum(L, f, z0, z1, piv) {
    const o = {}; KEYS.concat('PP').forEach(k => { let Fk = 0, M = 0; const g = k === 'PP' ? f.RP : f[k];
      L.forEach(s => { const a = Math.max(s.a, z0), b = Math.min(s.b, z1); if (b <= a + 1e-12) return; const h = s.b - s.a, at = z => s.c[k][0] + (s.c[k][1] - s.c[k][0]) * (z - s.a) / h, p = at(a), q = at(b), t = b - a; const r = (p + q) / 2 * t; Fk += r; M += p * t * (a + t / 2 - piv) + (q - p) * t / 2 * (a + 2 * t / 3 - piv); });
      o[k] = { F: g * Fk, M: g * M, F0: Fk, f: g }; });
    o.drive = KEYS.reduce((t, k) => ({ F: t.F + o[k].F, M: t.M + o[k].M }), { F: 0, M: 0 }); return o;
  }
  /* diagram(N, T, z1): shear and moment down to z1 with point reactions T = [{ z, R }] (against the load). V, M positive for load towards the excavation:
     M > 0 is tension on the retained side. Points at the slice ends (two at a reaction), and where V = 0. */
  function diagram(N, T, z1) {
    let V = 0, M = 0; const P = [{ z: 0, V: 0, M: 0 }], R = T.slice().sort((a, b) => a.z - b.z); let j = 0;
    const jump = z => { while (j < R.length && R[j].z <= z + 1e-7) { V -= R[j].R; j++; P.push({ z, V, M }); } }; jump(0);
    for (const s of N) { if (s.a >= z1 - 1e-9) break; const h = Math.min(s.b, z1) - s.a, V1 = V + F(s, h);
      if ((V > 1e-9 && V1 < -1e-9) || (V < -1e-9 && V1 > 1e-9)) { const x = bis(t => V + F(s, t), 0, h); P.push({ z: s.a + x, V: 0, M: M + V * x + Mt(s, x) }); }
      M += V * h + Mt(s, h); V = V1; P.push({ z: s.a + h, V, M }); jump(s.a + h); }
    let mx = P[0], mn = P[0], vx = P[0]; P.forEach(p => { if (p.M > mx.M) mx = p; if (p.M < mn.M) mn = p; if (Math.abs(p.V) > Math.abs(vx.V)) vx = p; });
    return { P, Mpos: { z: mx.z, M: mx.M }, Mneg: { z: mn.z, M: mn.M }, M: Math.max(mx.M, -mn.M), zM: mx.M >= -mn.M ? mx.z : mn.z, V: Math.abs(vx.V), zV: vx.z };
  }

  /* fix(o, fn): the seepage gradient depends on the tip, so fn(zt) is repeated until the tip it returns is the tip it was given (none: once) */
  function fix(o, fn) { let zt = o.H + (o.D0guess || o.H), r = null; const n = o.water && o.water.flow === 'seep' ? 40 : 1; for (let i = 0; i < n; i++) { r = fn(zt); if (!r.ok) return r; const z = o.H + r.D; if (Math.abs(z - zt) < 1e-4) break; zt = i > 8 ? (z + zt) / 2 : z; } return r; }

  /* ---------- no support ---------- */
  function cantilever(o, f, inc) {
    return fix(o, zt => {
      const Q = slices(o, zt, o.H + DMAX), N = net(Q.L, f); let V = 0, M = 0, zO = null;
      for (const s of N) { const h = s.b - s.a, M1 = M + V * h + Mt(s, h); if (s.a >= o.H - 1e-9 && M > 0 && M1 <= 0) { zO = s.a + bis(t => M + V * t + Mt(s, t), 0, h); break; } M = M1; V += F(s, h); }
      if (zO == null) return { ok: false, type: 'cantilever', why: 'The passive resistance never balances the load: no embedment is enough.' };
      const D0 = zO - o.H, c = sum(Q.L, f, 0, zO, zO), dg = diagram(N, [], zO); return { ok: true, type: 'cantilever', D0, inc, D: inc * D0, zO, c, kick: c.PP.F - c.drive.F, dg, N, Q, T: [], piv: zO };
    });
  }
  const TURN = 'The load above the support turns the wall over it: raise the support, or add one above it.';
  /* ---------- one support, free earth ---------- */
  function freeEarth(o, f, hs, inc) {
    return fix(o, zt => {
      const Q = slices(o, zt, o.H + DMAX, [hs]), N = net(Q.L, f); let G = 0, z1 = null; const g = (s, x) => { const h = s.b - s.a, t = (s.q - s.p) / h, a = s.a - hs; return s.p * a * x + (s.p + t * a) * x * x / 2 + t * x * x * x / 3; };
      for (const s of N) { const h = s.b - s.a, G1 = G + g(s, h); if (s.a >= o.H - 1e-9 && G > 0 && G1 <= 0) { z1 = s.a + bis(t => G + g(s, t), 0, h); break; } G = G1; }
      if (z1 == null) return { ok: false, type: 'free', turn: G <= 0, why: G <= 0 ? TURN : 'The passive resistance never balances the load: no embedment is enough.' };
      const c = sum(Q.L, f, 0, z1, hs), T = c.drive.F - c.PP.F, dg = diagram(N, [{ z: hs, R: T }], z1); return { ok: true, type: 'free', D0: z1 - o.H, inc, D: inc * (z1 - o.H), z1, c, T: [T], dg, N, Q, piv: hs };
    });
  }
  /* ---------- apparent pressure, one or more supports ---------- */
  /* o.app = the diagram of SharedShoringSoil.apparent; surcharge and water are added to it. Factor AEP on the diagram. */
  const ordinate = (pts, z) => { for (let i = 1; i < pts.length; i++) if (z <= pts[i][0] + 1e-9) { const [a, p] = pts[i - 1], [b, q] = pts[i]; return b - a < 1e-12 ? q : p + (q - p) * (z - a) / (b - a); } return 0; };
  const above = (Q, H, A, w) => { const L = Q.L.filter(s => s.b <= H + 1e-9); return !A ? L : L.map(s => ({ a: s.a, b: s.b, c: Object.assign({}, s.c, { EH: [ordinate(A.pts, s.a + 1e-9) * w.above, ordinate(A.pts, s.b - 1e-9) * w.above] }) })); };   // the loads above the excavation, the diagram A in place of the active pressure
  function multi(o, f, hs) {
    const H = o.H, A = o.app, w = widths(o.wall, H);
    return fix(o, zt => {
      const Q = slices(o, zt, H + DMAX, hs.concat(A ? A.pts.map(p => p[0]) : [])), up = above(Q, H, A, w);
      const f1 = A ? Object.assign({}, f, { EH: f.AEP }) : f, N = net(up, f1), n = hs.length, R = hs.map(() => 0), span = [], part = (z0, z1, piv) => sum(up, f1, z0, z1, piv).drive;
      /* hinges at supports 2 to n and at the excavation: the cantilever and the first span give T1, every further span is a simple beam */
      const ends = hs.concat(H); let first = part(0, ends[1], ends[1]); const L1 = ends[1] - hs[0]; if (L1 < 1e-6) return { ok: false, type: 'multi', why: 'Two supports, or the lowest support and the excavation, are at the same depth.' };
      R[0] = -first.M / L1; let carry = first.F - R[0]; const Rs = [{ z0: 0, z1: ends[1], q: first.F, up: R[0], dn: carry }];
      for (let i = 1; i < n; i++) { const L = ends[i + 1] - hs[i]; if (L < 1e-6) return { ok: false, type: 'multi', why: 'Two supports, or the lowest support and the excavation, are at the same depth.' }; const q = part(hs[i], ends[i + 1], ends[i + 1]), u = -q.M / L; R[i] = carry + u; carry = q.F - u; Rs.push({ z0: hs[i], z1: ends[i + 1], q: q.F, up: u, dn: carry }); }
      const Rb = carry, dg = diagram(N, hs.map((z, i) => ({ z, R: R[i] })).concat({ z: H, R: Rb }), H);
      /* the toe: passive resistance less the active side below the excavation (its own factors), against Rb */
      const lo = net(Q.L.filter(s => s.a >= H - 1e-9), f); let V = Rb, z1 = null; for (const s of lo) { const V1 = V + F(s, s.b - s.a); if (V1 <= 0) { z1 = s.a + bis(t => V + F(s, t), 0, s.b - s.a); break; } V = V1; }
      if (n === 1 && Rb < -1e-9) return { ok: false, type: 'multi', turn: true, why: TURN }; if (Rb <= 0) z1 = H; if (z1 == null) return { ok: false, type: 'multi', why: 'The passive resistance never balances the reaction at the excavation: no embedment is enough.' };
      return { ok: true, type: 'multi', D0: z1 - H, inc: 1, D: z1 - H, T: R, Rb, spans: Rs, c: sum(up, f1, 0, H, 0), toe: sum(Q.L, f, H, z1, H), dg, N, Q, A, up, fu: f1 };
    });
  }
  /* ---------- one low brace left, the load above it turning the wall over it ---------- */
  /* the soil behind the wall, passive (kip/ft of depth on the unit of wall), and the soil in front, active; up: above the excavation */
  function behind(W, m, q, up) {
    const L = m.T[q.layer].L, k = m.K[q.layer], c = (L.c || 0) / 1000, clay = L.kind === 'clay', w = widths(W, m.H), pw = up ? w.above : pasWidth(W, L), pb = clay ? q.sv + 2 * L.su / 1000 : k.Kp * q.sve + 2 * c * Math.sqrt(k.Kp), af = clay ? q.svf - 2 * L.su / 1000 : k.Ka * q.svfe - 2 * c * Math.sqrt(k.Ka);
    return { pb: clay && !up && W && W.kind === 'soldier' ? Math.min(pb * pw, 9 * L.su / 1000 * W.b) : pb * pw, af: Math.max(0, af) * w.act };
  }
  /* moments about the brace at hs: the loads above the excavation, and below it RP (passive behind) - EH (active in front), until they balance */
  function over(o, f, hs, inc) {
    const H = o.H, A = o.app, w = widths(o.wall, H);
    return fix(o, zt => {
      const Q = slices(o, zt, H + DMAX, [hs].concat(A ? A.pts.map(p => p[0]) : [])), up = above(Q, H, A, w), fu = A ? Object.assign({}, f, { EH: f.AEP }) : f, c = sum(up, fu, 0, H, hs), Mo = -c.drive.M; if (!(Mo > 0)) return { ok: false, type: 'free', why: 'The wall does not turn over the brace.' };
      const lo = Q.L.filter(s => s.a >= H - 1e-9).map(s => { const a = behind(o.wall, Q.m, s.A), b = behind(o.wall, Q.m, s.B); return { a: s.a, b: s.b, pb: [a.pb, b.pb], af: [a.af, b.af], p: f.RP * a.pb - f.EH * a.af, q: f.RP * b.pb - f.EH * b.af }; });
      const g = (s, x, p, q) => { const t = (q - p) / (s.b - s.a), a = s.a - hs; return p * a * x + (p + t * a) * x * x / 2 + t * x * x * x / 3; }, fc = (s, x, p, q) => p * x + (q - p) / (s.b - s.a) * x * x / 2; let G = 0, z1 = null;
      for (const s of lo) { const h = s.b - s.a, G1 = G + g(s, h, s.p, s.q); if (G1 >= Mo) { z1 = s.a + bis(t => Mo - G - g(s, t, s.p, s.q), 0, h); break; } G = G1; } if (z1 == null) return { ok: false, type: 'free', why: 'The soil behind the toe never balances the load above the brace: no embedment is enough.' };
      const part = k => lo.reduce((t, s) => { const x = Math.min(s.b, z1) - s.a; return x > 0 ? { F: t.F + fc(s, x, ...s[k]), M: t.M + g(s, x, ...s[k]) } : t; }, { F: 0, M: 0 }), pb = part('pb'), af = part('af'), F1 = f.RP * pb.F - f.EH * af.F, T = c.drive.F + F1;
      c.PP = { F: F1, M: f.RP * pb.M - f.EH * af.M, F0: F1, f: 1 }; const N = net(up, fu).concat(lo), dg = diagram(N, [{ z: hs, R: T }], z1);
      return { ok: true, type: 'free', over: true, D0: z1 - H, inc, D: inc * (z1 - H), z1, c, T: [T], dg, N, Q, A, up, fu, piv: hs, pb, af, Mo };
    });
  }
  /* solve(o, f): o = { H, layers, water, qD, qL, local, opt, eq, clayMin, wall, supports: [depths], app (for the apparent method), inc, inc1, rem (supports are being taken out) } */
  function solve(o, f) {
    const hs = (o.supports || []).slice().sort((a, b) => a - b).filter(z => z < o.H - 1e-9);
    const one = L => (!L.length ? cantilever(o, f, o.inc || 1.2) : L.length === 1 && !o.app ? freeEarth(o, f, L[0], o.inc1 || 1) : multi(o, f, L)); if (!o.rem || !hs.length) return one(hs);
    /* supports being taken out: a support can only push. One that would have to pull carries nothing, and the wall is worked again without it. r.hs: the supports that push */
    const L = hs.slice(); let r = one(L); while (r.ok && L.length > 1 && Math.min(...r.T) < -1e-9) { L.splice(r.T.indexOf(Math.min(...r.T)), 1); r = one(L); }
    if (!r.ok && r.turn && L.length === 1) r = over(o, f, L[0], o.inc1 || 1); r.hs = L; return r;
  }

  /* ---------- deflection of the unit worked, service loads; EI in kip-ft2 ---------- */
  /* deflect(r, EI, H): from the moment diagram. cantilever: fixed at O (y = 0, no rotation). free earth: y = 0 at the support and at the centroid of the
     passive resistance. multi: each span from the line between its ends; the cantilever above the first support from the slope of the first span.
     y > 0 towards the excavation: EI y'' = M, with the load and M of diagram(). */
  function deflect(r, EI, hs) {
    const P = r.dg.P, n = P.length, th = [0], y = [0]; for (let i = 1; i < n; i++) { const h = P[i].z - P[i - 1].z, m0 = P[i - 1].M / EI, m1 = P[i].M / EI; th.push(th[i - 1] + (m0 + m1) / 2 * h); y.push(y[i - 1] + th[i - 1] * h + (2 * m0 + m1) / 6 * h * h); }
    const at = z => { let i = P.findIndex(p => p.z >= z - 1e-9); if (i <= 0) return y[Math.max(0, i)]; const t = (z - P[i - 1].z) / (P[i].z - P[i - 1].z || 1); return y[i - 1] + (y[i] - y[i - 1]) * t; };
    let out; if (r.type === 'cantilever') { const e = n - 1; out = P.map((p, i) => ({ z: p.z, y: y[i] - y[e] - th[e] * (p.z - P[e].z) })); }
    else { const line = (a, b) => { const ya = at(a), yb = at(b), k = (yb - ya) / (b - a); return p => ya + k * (p - a); }; const ends = r.type === 'free' ? [hs[0], r.piv + r.c.PP.M / (r.c.PP.F || 1)] : hs.concat(P[n - 1].z); const L = ends.slice(1).map((b, i) => line(ends[i], b));
      out = P.map((p, i) => { let k = 0; while (k < L.length - 1 && p.z > ends[k + 1] + 1e-9) k++; return { z: p.z, y: y[i] - L[k](p.z) }; }); }
    let mx = out[0]; out.forEach(q => { if (Math.abs(q.y) > Math.abs(mx.y)) mx = q; }); return { P: out, max: mx, top: out[0].y };
  }

  window.SharedShoringWall = { KEYS, widths, archOf, pasWidth, slices, net, sum, diagram, cantilever, freeEarth, multi, over, behind, solve, deflect, ordinate };
})();
