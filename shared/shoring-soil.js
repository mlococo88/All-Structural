/* shared/shoring-soil.js — soil, water, surcharge and earthquake pressures on an excavation wall (window.SharedShoringSoil).
   Classic script, no DOM, no state. Created 2026-12-31 for the Sheet Pile Wall and Soldier Pile Wall apps. Every load is unfactored and
   kept apart (EH earth, ES dead surcharge, LS live surcharge, WA water, EQ earthquake increment, PP passive), so the design basis (load and
   resistance factors, or safety factors) is applied once, in shared/shoring-wall.js.

   Units: ft, ksf, kip/ft; unit weights in pcf and angles in degrees as entered. z = depth below the top of the wall, positive down.
   H = depth of the excavation of the stage worked.

   Soil layer: { name, t (ft; the last one goes on down), kind 'sand' | 'clay', g moist, gs saturated (pcf), phi, c (psf, drained cohesion),
     su (psf, undrained strength of a clay layer), da, dp (wall friction, active and passive side), Ka, Kp (entered values, or null) }.
   A 'sand' layer is worked drained (effective stresses, water apart). A 'clay' layer is worked undrained (total stresses, phi = 0): its
   pressure already holds the water in it, so no water pressure is added over its height.

   Coefficients (vertical wall, slope beta behind it):
     active    Rankine:  Ka = cos b (cos b - sqrt(cos2 b - cos2 phi)) / (cos b + sqrt(cos2 b - cos2 phi)); tan2(45 - phi/2) when b = 0
               Coulomb:  AASHTO LRFD 10th Ed. Eqs. 3.11.5.3-1, -2, its horizontal part Ka cos(da)
     passive   Rankine:  tan2(45 + phi/2)
               Lower bound with wall friction (Lancellotta 2002, level ground), the pressure normal to the wall:
                         Kp = cos d /(1 - sin phi) (cos d + sqrt(sin2 phi - sin2 d)) e^(2 t tan phi),  2t = asin(sin d / sin phi) + d
               or a value entered, e.g. read from AASHTO Fig. 3.11.5.4-1 (level ground, with its reduction factor for d/phi). */
(function () {
  'use strict';
  const D2R = Math.PI / 180, GW = 62.4, sin = Math.sin, cos = Math.cos, tan = Math.tan, sq = x => x * x;

  /* ---------- coefficients ---------- */
  function kaRankine(phi, beta) {
    const b = (beta || 0) * D2R, p = phi * D2R; if (!(b > 0)) return sq(tan(Math.PI / 4 - p / 2));
    if (b > p + 1e-12) return NaN; const r = Math.sqrt(Math.max(0, sq(cos(b)) - sq(cos(p)))); return cos(b) * (cos(b) - r) / (cos(b) + r);
  }
  /* kaCoulomb: the coefficient of the thrust, inclined at delta to the wall's normal; vertical wall (theta = 90 degrees) */
  function kaCoulomb(phi, delta, beta) {
    const p = phi * D2R, d = (delta || 0) * D2R, b = (beta || 0) * D2R; if (b > p + 1e-12) return NaN;
    const G = sq(1 + Math.sqrt(Math.max(0, sin(p + d) * sin(p - b) / (sin(Math.PI / 2 - d) * sin(Math.PI / 2 + b))))); return sq(sin(Math.PI / 2 + p)) / (G * sin(Math.PI / 2 - d));
  }
  const kpRankine = phi => sq(tan(Math.PI / 4 + phi * D2R / 2));
  function kpWall(phi, delta) {
    const p = phi * D2R, d = Math.min(Math.abs(delta || 0) * D2R, p); if (!(p > 0)) return 1; if (!(d > 0)) return kpRankine(phi);
    const t2 = Math.asin(Math.min(1, sin(d) / sin(p))) + d; return cos(d) / (1 - sin(p)) * (cos(d) + Math.sqrt(Math.max(0, sq(sin(p)) - sq(sin(d))))) * Math.exp(t2 * tan(p));
  }
  /* kae: Mononobe-Okabe, vertical wall (AASHTO LRFD 10th Ed. Art. 11.6.5.3, App. A11); NaN when phi - theta - beta < 0: no solution */
  function kae(phi, delta, beta, kh, kv) {
    const p = phi * D2R, d = (delta || 0) * D2R, b = (beta || 0) * D2R, t = Math.atan(kh / (1 - (kv || 0))); if (p - t - b < 0) return NaN;
    return sq(cos(p - t)) / (cos(t) * cos(d + t) * sq(1 + Math.sqrt(sin(p + d) * sin(p - t - b) / (cos(d + t) * cos(b)))));
  }
  /* coefs(layer, o): the horizontal coefficients used. o = { ka: 'rankine' | 'coulomb', kp: 'rankine' | 'wall', beta } */
  function coefs(L, o) {
    const q = o || {}, beta = q.beta || 0, ent = v => typeof v === 'number' && isFinite(v) && v > 0;
    if (L.kind === 'clay') return { Ka: 1, Kp: 1, ka: 'undrained', kp: 'undrained' };
    const Ka = ent(L.Ka) ? L.Ka : q.ka === 'coulomb' ? kaCoulomb(L.phi, L.da, beta) * cos((L.da || 0) * D2R) : kaRankine(L.phi, beta) * cos(beta * D2R);
    const Kp = ent(L.Kp) ? L.Kp : q.kp === 'wall' ? kpWall(L.phi, L.dp) : kpRankine(L.phi);
    return { Ka, Kp, ka: ent(L.Ka) ? 'entered' : q.ka === 'coulomb' ? 'coulomb' : 'rankine', kp: ent(L.Kp) ? 'entered' : q.kp === 'wall' ? 'wall' : 'rankine' };
  }

  /* ---------- layers, vertical stress, water ---------- */
  /* tops(layers): [{ i, L, a, b }], a and b the depths of the layer's top and bottom; the last layer has no bottom */
  function tops(layers) { let z = 0; return layers.map((L, i) => { const a = z; z += Math.max(0, +L.t || 0); return { i, L, a, b: i === layers.length - 1 ? Infinity : z }; }); }
  /* layerAt(T, z, up): the layer at depth z; at a boundary the one below it, or with up the one above */
  function layerAt(T, z, up) { for (const q of T) if (up ? z <= q.b + 1e-9 && z > q.a + 1e-9 : z < q.b - 1e-9) return q; return up ? T[0] : T[T.length - 1]; }
  /* water(w, H, zt): { uR(z), uF(z), i }: the pore pressure (ksf) behind and in front of the wall, tip at zt.
     w = { zr: depth of the water behind (null: none), zf: depth in front (null: at the excavation, or none when zr is none), flow: 'none' | 'seep' }.
     'none': hydrostatic on both sides (the wall is cut off below, or stands in clay). 'seep': the head zf - zr is lost evenly along the path
     down the back of the wall and up its front: i = (zf - zr)/((zt - zr) + (zt - max(zf, H))); the two pressures are equal at the tip. */
  function water(w, H, zt) {
    const g = GW / 1000; if (!w || w.zr == null) { if (!w || w.zf == null) return { uR: () => 0, uF: () => 0, i: 0, zr: null, zf: null }; }
    const zr = w.zr == null ? Infinity : w.zr, zf = w.zf == null ? Math.max(H, w.zr) : w.zf, s = Math.max(zf, H), path = (zt - zr) + (zt - s);
    const i = w.flow === 'seep' && zf > zr && zt > s && path > 0 ? (zf - zr) / path : 0;
    return { uR: z => (z > zr ? g * (z - zr) * (1 - i) : 0), uF: z => (z > zf ? g * ((z - zf) + i * Math.max(0, z - s)) : 0), i, zr: isFinite(zr) ? zr : null, zf, path };
  }
  /* sv(T, z, z0, zw): the total vertical stress (ksf) at depth z from ground at z0, water at zw (saturated below it, free water above the ground counted) */
  function sv(T, z, z0, zw) {
    let s = 0; const w = zw == null ? Infinity : zw; if (w < z0) s += GW / 1000 * (Math.min(z, z0) - w); if (z <= z0) return Math.max(0, s);
    for (const q of T) { const a = Math.max(q.a, z0), b = Math.min(q.b, z); if (b <= a) continue; const m = Math.min(Math.max(w, a), b); s += ((m - a) * q.L.g + (b - m) * q.L.gs) / 1000; }
    return s;
  }

  /* ---------- surcharge (the wall does not yield away from an elastic half-space: the pressures are doubled, AASHTO Art. 3.11.6.2) ---------- */
  /* strip: q ksf from x1 to x2 behind the wall, parallel to it. AASHTO LRFD 10th Ed. Eq. 3.11.6.2-1: 2q/pi (d - sin d cos(d + 2a)) */
  function strip(q, x1, x2, z) { if (!(z > 0) || !(x2 > x1)) return 0; const a = Math.atan(x1 / z), d = Math.atan(x2 / z) - a; return 2 * q / Math.PI * (d - sin(d) * cos(d + 2 * a)); }
  /* line: Q kip/ft at x, parallel to the wall: 4Q/pi x2 z/(x2 + z2)2 (the strip's limit; Eq. 3.11.6.2-3) */
  function line(Q, x, z) { return z > 0 && x > 0 ? 4 * Q / Math.PI * x * x * z / sq(x * x + z * z) : 0; }
  /* point: P kip at x behind the wall, y along it: P/(pi R2) (3 z x2/R3 - R(1 - 2nu)/(R + z)), Eq. 3.11.6.2-2; not less than zero */
  function point(P, x, y, z, nu) { if (!(z > 0) || !(x > 0)) return 0; const R = Math.sqrt(x * x + y * y + z * z), n = nu == null ? 0.5 : nu; return Math.max(0, P / (Math.PI * R * R) * (3 * z * x * x / (R * R * R) - R * (1 - 2 * n) / (R + z))); }
  /* rail(s): one track parallel to the wall as a strip at the top of the wall. s = { E (Cooper rating, the axle load in kip), S (wall to the centerline of
     the track, ft), H1 (bottom of the ties above the top of the wall, ft) } -> { W, q (psf), x1, x2 }: the axle load over the 5 ft axle spacing and the 9 ft
     tie, made H1 wider (one horizontal to two vertical, each side). BNSF/UPRR Guidelines for Temporary Shoring, Caltrans T&S Manual (2025) Eq. 9-4-1 */
  function rail(s) { const w = 9 + Math.max(0, s.H1 || 0); return { W: w, q: 1000 * s.E / (5 * w), x1: s.S - w / 2, x2: s.S + w / 2 }; }
  /* one(s, z): the pressure of one local surcharge { type 'strip' | 'line' | 'point' | 'rail', q | Q | P, x1, x2 | x, y | E, S, H1 } */
  const one = (s, z) => (s.type === 'rail' ? (t => strip(t.q / 1000, Math.max(0, t.x1), t.x2, z))(rail(s)) : s.type === 'strip' ? strip(s.q / 1000, s.x1, s.x2, z) : s.type === 'line' ? line(s.Q, s.x, z) : s.type === 'point' ? point(s.P, s.x, s.y || 0, z, s.nu) : 0);

  /* ---------- the pressures at a depth ---------- */
  /* side(m, z, up): every unfactored horizontal pressure (ksf per foot of wall) at depth z, m = the model of model() below */
  function side(m, z, up) {
    const q = layerAt(m.T, z, up), L = q.L, k = m.K[q.i], clay = L.kind === 'clay', W = m.W, uR = W.uR(z), uF = W.uF(z), below = z > m.H + 1e-9 || (!up && z >= m.H - 1e-9);
    const s = sv(m.T, z, 0, W.zr), e = Math.max(0, s - uR), o = { EH: 0, ES: 0, LS: 0, WA: 0, EQ: 0, PP: 0, uR: clay ? 0 : uR, uF: 0, sv: s, sve: e, layer: q.i };
    /* the least active pressure of a clay (AASHTO Art. 3.11.5.6): 0.25 of the effective overburden, and 0.035 ksf per foot of depth. A drained layer
       with cohesion keeps to the same least pressure, but not more than Ka sve, its pressure without the cohesion. raw, mn: before and least */
    const coh = !clay && L.c > 0, mn = m.clayMin === false || !(clay || coh) ? 0 : Math.min(Math.max(0.25 * e, 0.035 * z), clay ? Infinity : k.Ka * e); o.raw = clay ? s - 2 * L.su / 1000 : k.Ka * e - 2 * (L.c || 0) / 1000 * Math.sqrt(k.Ka);
    o.mn = mn; o.EH = Math.max(0, o.raw, mn); o.minA = o.raw < mn;
    o.ES = k.Ka * (m.qD || 0); o.LS = k.Ka * (m.qL || 0);
    m.local.forEach(t => { o[t.kind === 'LL' ? 'LS' : 'ES'] += one(t, z); });
    if (m.eq && !clay && !below) o.EQ = m.eq.dP / m.eq.h;   // over the excavated height only
    if (below) { const sf = sv(m.T, z, m.H, W.zf), ef = Math.max(0, sf - uF); o.uF = clay ? 0 : uF; o.svf = sf; o.svfe = ef;
      o.PP = clay ? sf + 2 * L.su / 1000 : k.Kp * ef + 2 * (L.c || 0) / 1000 * Math.sqrt(k.Kp); } else if (W.zf != null && z > W.zf) o.uF = uF;
    o.WA = o.uR - o.uF; return o;
  }
  /* model(o): the model of one stage. o = { layers, H, zt (tip), water, qD, qL (uniform surcharges, ksf), local: [surcharge], opt: { ka, kp, beta },
     clayMin, eq: { kh, kv } }. The earthquake increment dP = (Kae (1 - kv) - Ka) gamma H2/2, spread evenly over H (AASHTO Art. 11.8.6), with
     the coefficients and unit weight averaged over the drained layers above the excavation. eq.Kae: the coefficient from another analysis,
     used in place of Mononobe-Okabe, which has no solution where phi < theta + beta (m.eq.ok false). */
  function model(o) {
    const T = tops(o.layers), K = o.layers.map(L => coefs(L, o.opt)), m = { T, K, H: o.H, zt: o.zt, W: water(o.water, o.H, o.zt), qD: o.qD || 0, qL: o.qL || 0, local: o.local || [], clayMin: o.clayMin, opt: o.opt || {} };
    if (o.eq && o.eq.kh > 0) { let g = 0, dk = 0, h = 0; const b = (o.opt && o.opt.beta) || 0; T.forEach((q, i) => { const t = Math.min(q.b, o.H) - Math.min(q.a, o.H); if (!(t > 0) || q.L.kind === 'clay') return; const d = o.opt && o.opt.ka === 'coulomb' ? q.L.da || 0 : 0;
        const Ks = kae(q.L.phi, d, b, 0, 0) * cos(d * D2R), Ke = (o.eq.Kae > 0 ? o.eq.Kae : kae(q.L.phi, d, b, o.eq.kh, o.eq.kv) * cos(d * D2R)) * (1 - (o.eq.kv || 0)); dk += (Ke - Ks) * t; g += q.L.g / 1000 * t; h += t; });
      m.eq = h > 0 ? { h: o.H, dK: dk / h, g: g / h, dP: Math.max(0, dk / h) * g / h * o.H * o.H / 2, ok: isFinite(dk) } : null; }
    return m;
  }

  /* ---------- the profile: pressures at the ends of thin slices, exact for straight lines between the break depths ---------- */
  /* profile(m, extra, dz) -> [{ a, b, A: side at a (below it), B: side at b (above it) }] from 0 to m.zt; breaks at every layer, the water, H and extra */
  function profile(m, extra, dz) {
    const step = dz || 0.25, zs = [0, m.zt, m.H].concat(m.T.map(q => q.a), m.T.map(q => q.b), [m.W.zr, m.W.zf], extra || []).filter(z => z != null && isFinite(z) && z >= 0 && z <= m.zt + 1e-9).sort((a, b) => a - b).filter((z, i, l) => !i || z - l[i - 1] > 1e-6), out = [];
    for (let i = 1; i < zs.length; i++) { const n = Math.max(1, Math.ceil((zs[i] - zs[i - 1]) / step - 1e-9)), d = (zs[i] - zs[i - 1]) / n; for (let j = 0; j < n; j++) { const a = zs[i - 1] + j * d, b = j === n - 1 ? zs[i] : a + d; out.push({ a, b, A: side(m, a, false), B: side(m, b, true) }); } }
    return out;
  }

  /* ---------- apparent earth pressure, walls with two or more support levels (and one level built top down) ---------- */
  /* apparent(o): { kind, p (ksf, the largest ordinate), pts: [[z, ksf]…], TL (kip/ft), ref }. o = { H, h1 (depth of the first support), hn1 (height from
     the lowest support to the excavation), n (levels), soil 'sand' | 'soft' | 'stiff', g (average total unit weight, pcf), Ka, su (psf, average
     over H), sub (psf, below the base), d (ft, depth of the soft clay's failure surface below the base), coef (stiff clay: 0.2 to 0.4), k (sand: the part of Ka g H in the total load, 0.65 by GEC 4 (default), 2/3 by AASHTO) }.
     AASHTO LRFD 10th Ed. Art. 3.11.5.7: p = Ka g H2/(1.5H - 0.5h1 - 0.5hn1), Ka g H with one level; FHWA-IF-99-015 (GEC 4) Figs. 24, 28, 29. */
  function apparent(o) {
    const g = o.g / 1000, H = o.H, h1 = o.h1, single = o.n === 1, hn = single ? H - h1 : o.hn1;
    if (o.soil === 'soft') { const su = o.su / 1000, sub = (o.sub == null ? o.su : o.sub) / 1000, Ns = g * H / su, base = 2 * Math.SQRT2 * (o.d || 0) / H * (1 - 5.14 * sub / (g * H));
      const Ka = Math.max(0.22, 1 - 4 * su / (g * H) + Math.max(0, base)), p = Ka * g * H; return { kind: 'soft', Ns, Ka, base, p, pts: [[0, 0], [H / 4, p], [H, p]], TL: p * H * 7 / 8, ref: 'AASHTO LRFD 10th Ed. Art. 3.11.5.7.2b' }; }
    /* a trapezoid: up over 2/3 of the height above the first support, down over 2/3 of the height below the lowest. One level: hn = H - h1, so eff = 2H/3 */
    const a = 2 / 3 * h1, b = 2 / 3 * hn, eff = H - h1 / 3 - hn / 3, p = o.soil === 'stiff' ? (o.coef || 0.3) * g * H : (o.k || 0.65) * o.Ka * g * H * H / eff;
    return { kind: o.soil, p, pts: [[0, 0], [a, p], [H - b, p], [H, 0]], TL: p * eff, eff, ref: o.soil === 'stiff' ? 'AASHTO LRFD 10th Ed. Art. 3.11.5.7.2a' : o.k ? 'AASHTO LRFD 10th Ed. Eqs. 3.11.5.7.1-1, -2' : 'FHWA-IF-99-015 Fig. 24' };
  }

  window.SharedShoringSoil = { rail, GW, kaRankine, kaCoulomb, kpRankine, kpWall, kae, coefs, tops, layerAt, water, sv, strip, line, point, one, side, model, profile, apparent };
})();
