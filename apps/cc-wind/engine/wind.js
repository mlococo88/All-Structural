/* apps/cc-wind/engine/wind.js — the velocity pressure of ASCE 7 Chapter 26 and the sizes of the zones (window.CWWind). No DOM. Created 2027-01-02.
     site(P) -> { Ke, kz(z), kzt(z), q(z), qh, hq, steps }; q(z) in psf: with K_d in ASCE 7-16 (Eq. 26.10-1), without it in ASCE 7-22, where K_d is in the equation of the pressure
     step(P, W, z, id, what) the worked steps of q at a height; dims(P) -> { a, steps, … } the widths of the zones of the walls and the roof; gcpi(P) */
(function () {
  'use strict';
  const S = o => window.SharedSteps.step(o), n = (v, d) => window.SharedSteps.n(v, d == null ? 2 : d), CODE = () => window.CWModel.CODE;
  const EXP = { '7-16': { c: 2.01, B: [7, 1200], C: [9.5, 900], D: [11.5, 700] }, '7-22': { c: 2.41, B: [7.5, 3280], C: [9.8, 2460], D: [11.5, 1935] } };   // alpha, z_g (ft)
  /* Fig. 26.8-1: K_1 / (H/L_h) by exposure, gamma, mu upwind and downwind of the crest */
  const TOPO = { ridge: { name: 'two-dimensional ridge', K: { B: 1.3, C: 1.45, D: 1.55 }, g: 3, up: 1.5, down: 1.5 }, escarp: { name: 'two-dimensional escarpment', K: { B: 0.75, C: 0.85, D: 0.95 }, g: 2.5, up: 1.5, down: 4 }, hill: { name: 'three-dimensional hill', K: { B: 0.95, C: 1.05, D: 1.15 }, g: 4, up: 1.5, down: 1.5 } };
  const ENCL = { enc: ['Enclosed', 0.18], popen: ['Partially open', 0.18], part: ['Partially enclosed', 0.55], open: ['Open', 0] };
  const kz = (P, z) => { const E = EXP[P.ed], [al, zg] = E[P.site.exp], ze = Math.min(Math.max(z, 15), zg); return { v: E.c * (ze / zg) ** (2 / al), ze, al, zg, c: E.c }; };
  function topo(P, z) {
    const t = P.site, T = TOPO[t.topo]; if (!T) return { v: 1 }; const r = t.H / t.Lh, lim = t.exp === 'B' ? 60 : 15; if (r < 0.2 - 1e-9 || t.H < lim) return { v: 1, no: r < 0.2 - 1e-9 ? `H/L_h = ${n(r, 3)} is below 0.2` : `H = ${n(t.H, 0)} ft is below ${lim} ft`, T, r };
    const Lh = r > 0.5 ? 2 * t.H : t.Lh, k1 = T.K[t.exp] * Math.min(r, 0.5), mu = T[t.side], k2 = Math.max(0, 1 - t.x / (mu * Lh)), k3 = Math.exp(-T.g * z / Lh); return { v: (1 + k1 * k2 * k3) ** 2, T, r, Lh, k1, mu, k2, k3, lim };
  }
  function site(P) {
    const s = P.site, Ke = Math.exp(-0.0000362 * s.elev), kd = P.ed === '7-16' ? P.crit.Kd : 1, q = z => 0.00256 * kz(P, z).v * topo(P, z).v * kd * Ke * s.V ** 2; return { Ke, q, kz: z => kz(P, z), kzt: z => topo(P, z), h: P.bldg.h, qh: q(P.bldg.h) };
  }
  /* q at a height z, worked: id 'h' | 'p' | 'z3'…; sub: the subscript of the symbols */
  function steps(P, W, z, id, sub, what) {
    const c = CODE()[P.ed], k = kz(P, z), t = topo(P, z), o = [], i = x => `q.${id}.${x}`, V = P.site.V, old = P.ed === '7-16';
    o.push(S({ id: i('K'), label: `Velocity pressure exposure coefficient at ${what}, z = ${n(z, 1)} ft`, sym: `K_{${sub}}`, eq: `${k.c}\\,(\\frac{z}{z_{g}})^{2/\\alpha}`, sub: `${k.c}\\,(\\frac{${n(k.ze, 1)}}{${k.zg}})^{2/${k.al}}`, value: k.v, d: 3, ref: `${c} Table 26.10-1, 26.11-1`, note: z < 15 ? 'Below 15 ft the value at 15 ft is used.' : z > k.zg ? 'Above z_g the value at z_g is used.' : '' }));
    if (t.T && !t.no) {
      o.push(S({ id: i('K1'), label: `Topography: height of the ${t.T.name}`, sym: 'K_{1}', eq: `k\\,\\frac{H}{L_{h}}`, sub: `${n(t.T.K[P.site.exp])}\\times${n(Math.min(t.r, 0.5), 3)}`, value: t.k1, d: 3, ref: `${c} Fig. 26.8-1`, note: t.r > 0.5 ? 'H/L_h is more than 0.5: 0.5 is used in K_1, and 2H in place of L_h in K_2 and K_3.' : '' }));
      o.push(S({ id: i('K2'), label: 'Topography: distance from the crest', sym: 'K_{2}', eq: '1 \\minus \\frac{x}{\\mu L_{h}}', sub: `1 \\minus \\frac{${n(P.site.x, 0)}}{${t.mu}\\times${n(t.Lh, 0)}}`, value: t.k2, d: 3, ref: `${c} Fig. 26.8-1`, note: t.k2 === 0 ? 'Not less than zero.' : '' }));
      o.push(S({ id: i('K3'), label: 'Topography: height above the ground', sym: 'K_{3}', eq: 'e^{\\minus \\gamma z/L_{h}}', sub: `e^{\\minus ${t.T.g}\\times${n(z, 1)}/${n(t.Lh, 0)}}`, value: t.k3, d: 3, ref: `${c} Fig. 26.8-1` }));
      o.push(S({ id: i('Kzt'), label: 'Topographic factor', sym: 'K_{zt}', eq: '(1 + K_{1}K_{2}K_{3})^{2}', sub: `(1 + ${n(t.k1, 3)}\\times${n(t.k2, 3)}\\times${n(t.k3, 3)})^{2}`, value: t.v, d: 3, ref: `${c} Eq. 26.8-1` }));
    } else o.push(S({ id: i('Kzt'), label: 'Topographic factor', sym: 'K_{zt}', value: 1, d: 2, ref: `${c} Section 26.8.2`, note: t.no ? `${t.no}, so the speed-up of Section 26.8.1 does not apply.` : 'No hill, ridge or escarpment is entered.' }));
    o.push(S({ id: i('q'), label: `Velocity pressure at ${what}`, sym: `q_{${sub}}`, eq: `0.00256\\,K_{${sub}}K_{zt}${old ? 'K_{d}' : ''}K_{e}V^{2}`, sub: `0.00256\\times${n(k.v, 3)}\\times${n(t.v, 3)}${old ? `\\times${n(P.crit.Kd)}` : ''}\\times${n(W.Ke, 3)}\\times${n(V, 0)}^{2}`, value: W.q(z), unit: 'psf', d: 1, ref: `${c} Eq. 26.10-1`, note: old ? '' : 'In ASCE 7-22 the factor K_d is in the equation of the pressure, not in q.' }));
    return o;
  }
  const keStep = (P, W) => S({ id: 'q.Ke', label: 'Ground elevation factor', sym: 'K_{e}', eq: 'e^{\\minus 0.0000362\\,z_{e}}', sub: `e^{\\minus 0.0000362\\times${n(P.site.elev, 0)}}`, value: W.Ke, d: 3, ref: `${CODE()[P.ed]} Table 26.9-1` });
  const gcpi = P => ENCL[P.bldg.encl][1];
  const giStep = P => S({ id: 'q.gi', label: `Internal pressure coefficient, ${ENCL[P.bldg.encl][0].toLowerCase()} building`, sym: '(GC_{pi})', value: gcpi(P) ? `±${n(gcpi(P))}` : '0', d: 2, ref: `${CODE()[P.ed]} Table 26.13-1`, note: 'It acts with both signs. The sign that adds to the external pressure governs.' });
  /* the eave: h is the mean roof height for a slope above 10 degrees, the eave height up to 10 degrees. V: plan distance from the eave to the ridge (to the high eave of a monoslope roof) */
  function eave(P) {
    const b = P.bldg, hip = b.roof === 'hip', along = hip ? (b.B >= b.L ? 'B' : 'L') : b.ridge, w = along === 'B' ? b.L : b.B, V = b.roof === 'mono' ? w : w / 2, tn = Math.tan(b.theta * Math.PI / 180), rise = V * tn, he = b.theta > 10 ? b.h - rise / 2 : b.h;
    return { along, V, rise, he: b.he > 0 ? b.he : he, worked: !(b.he > 0), low: b.theta <= 10 };
  }
  function eaveStep(P) { const e = eave(P), b = P.bldg; return S({ id: 'z.he', label: 'Mean eave height', sym: 'h_{e}', eq: e.worked && !e.low ? 'h \\minus \\frac{1}{2}\\,\\ell\\,\\tan\\theta_{r}' : '', sub: e.worked && !e.low ? `${n(b.h, 1)} \\minus \\frac{1}{2}\\times${n(e.V, 1)}\\times\\tan ${n(b.theta, 1)}^{\\circ}` : '', value: e.he, unit: 'ft', d: 1, ref: 'Geometry', note: !e.worked ? 'As entered.' : e.low ? 'The roof slope is 10° or less: h is the eave height.' : 'ℓ is the plan distance from the eave to the ridge, or to the high edge of a roof with one slope.' }); }
  /* a: the width of wall zone 5 (and of roof zones for h above 60 ft); w6, w2: 0.6h and 0.2h of the flat roof */
  function dims(P) {
    const b = P.bldg, c = CODE()[P.ed], m = Math.min(b.B, b.L), lo = b.h <= 60, a1 = lo ? Math.min(0.1 * m, 0.4 * b.h) : 0.1 * m, lim = lo ? Math.max(0.04 * m, 3) : 3, a = Math.max(a1, lim), F = window.CWCoef.FIG[P.ed], R = window.CWCoef.roof(P), C2 = !R.err && !R.flat, o = [];
    o.push(S({ id: 'z.a', label: C2 ? 'Width of wall zone 5, and of the edge zones of the roof' : 'Width of wall zone 5, from each corner', sym: 'a', eq: lo ? '\\text{least of }0.1b_{m},\\ 0.4h\\text{, not below }0.04b_{m}\\text{ or 3 ft}' : '0.1b_{m}\\text{, not below 3 ft}', sub: lo ? `\\text{least of }${n(0.1 * m, 1)},\\ ${n(0.4 * b.h, 1)}\\text{, not below }${n(0.04 * m, 1)}\\text{ or 3}` : `${n(0.1 * m, 1)}\\text{, not below 3}`, value: a, unit: 'ft', d: 1, ref: `${c} ${lo ? F.wallLow : F.wallHigh}`, note: `b_m is the smaller side of the building in plan, ${n(m, 1)} ft.` }));
    const rl = R.set === 'roofLow'; if (rl) { o.push(S({ id: 'z.w6', label: 'Width of roof zone 2, and of zone 1 inside it', sym: 'w_{2}', eq: '0.6h', sub: `0.6\\times${n(b.h, 1)}`, value: 0.6 * b.h, unit: 'ft', d: 1, ref: `${c} ${F.roofLow}`, note: 'Zone 1′ is the part more than 1.2h from every edge.' })); o.push(S({ id: 'z.w2', label: 'Width of the legs of roof zone 3; each leg is 0.6h long', sym: 'w_{3}', eq: '0.2h', sub: `0.2\\times${n(b.h, 1)}`, value: 0.2 * b.h, unit: 'ft', d: 1, ref: `${c} ${F.roofLow}` })); }
    if (R.hb != null) o.push(S({ id: 'z.hb', label: 'Height of the building against its smaller side', sym: 'h/b_{m}', sub: `\\frac{${n(b.h, 1)}}{${n(m, 1)}}`, value: R.hb, d: 2, ref: `${c} ${F[R.set]}`, note: R.mix.t <= 0 ? 'Up to 0.5 the curves for 0.5 apply.' : R.mix.t >= 1 ? 'From 0.8 on the curves for 0.8 apply.' : 'The coefficients are interpolated between the curves for 0.5 and for 0.8.' }));
    return { a, m, low: lo, flat: rl, w6: 0.6 * b.h, w2: 0.2 * b.h, zone1p: rl && m > 2.4 * b.h, R, steps: P.comps.some(c => c.kind === 'can') ? o.concat([eaveStep(P)]) : o };
  }
  window.CWWind = { EXP, TOPO, ENCL, site, steps, keStep, giStep, gcpi, dims, eave };
})();
