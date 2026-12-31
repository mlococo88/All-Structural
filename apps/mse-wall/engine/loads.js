/* apps/mse-wall/engine/loads.js — geometry of the backslope, earth pressure behind the reinforced soil, live surcharge, and the forces on the block
   above any depth (window.MSELoads). No DOM. Created 2026-12-31. FHWA-HIF-24-002 (GEC 11, Aug. 2023) §4.4.8, Eqs. 21-41, 66; AASHTO LRFD Arts. 3.11.5.8, 3.11.6.4.
     prep(P) -> R { H, L, tb, Sc, Xs, kind, hs(x), avg(a, b), Sb, Xb, bi, del, Kab, Kar, q, qD, xq, ext/int live-load flags, gr, gb, ges, steps }
     forces(R, z, o) -> [{ id, k, dir, F, arm, M, name }] on the block above depth z (z = H: the base); o.live false leaves out the live load over the block
   Units kip, ft, ksf, per foot of wall; angles in degrees. */
(function () {
  'use strict';
  const D2R = Math.PI / 180, S = () => window.SharedSteps, n = (x, d) => S().n(x, d), sin = a => Math.sin(a * D2R), cos = a => Math.cos(a * D2R), tan = a => Math.tan(a * D2R), atan = x => Math.atan(x) / D2R;
  const G11 = 'FHWA-HIF-24-002', A10 = 'AASHTO LRFD 10th Ed.';
  /* Coulomb active pressure on a vertical plane (theta = 90 degrees), GEC 11 Eq. 66 */
  const kab = (ph, d, b) => cos(ph) ** 2 / (cos(d) * (1 + Math.sqrt(Math.max(0, sin(ph + d) * sin(ph - b)) / (cos(d) * cos(b)))) ** 2);
  const ka = ph => tan(45 - ph / 2) ** 2;

  function prep(P) {
    const g = P.geom, H = g.H, L = g.L, B = P.back, so = P.soil, gr = so.r.g / 1000, gb = so.b.g / 1000, ges = (so.b.ges == null ? so.r.g : so.b.ges) / 1000, w = S().work('ld'), R = { P, H, L, gr, gb, ges, pr: so.r.phi, pb: so.b.phi };
    let kind = B.type; R.beta = kind === 'level' ? 0 : B.beta; R.tb = tan(R.beta); if (!(R.tb > 0)) kind = 'level';
    R.Sc = kind === 'level' ? 0 : kind === 'infinite' ? Infinity : B.S; R.Xs = kind === 'level' ? 0 : R.Sc / R.tb; if (kind === 'broken' && R.Xs >= 2 * H) { kind = 'infinite'; R.long = true; } R.kind = kind;
    const Sc = R.Sc, tb = R.tb, Xs = R.Xs, A = x => (x <= 0 ? 0 : x <= Xs ? tb * x * x / 2 : Sc * Sc / (2 * tb) + Sc * (x - Xs));   // area of the slope fill from the face to x
    R.hs = x => (kind === 'level' ? 0 : Math.min(Math.max(0, x) * tb, Sc)); R.avg = (a, b) => (kind === 'level' ? 0 : b - a < 1e-9 ? R.hs(b) : (A(b) - A(a)) / (b - a)); R.Sb = R.hs(L); R.Xb = Math.min(Xs, L); R.area = (a, b) => (kind === 'level' ? 0 : A(b) - A(a));
    if (kind !== 'level') {
      w.add({ id: 'S', label: 'Height of the slope at the end of the reinforcement', sym: 'S', eq: kind === 'infinite' ? 'L\\,\\tan\\,\\beta' : '\\text{min}(L\\,\\tan\\,\\beta, S_{c})', sub: `${n(L, 2)}\\,\\tan\\,${n(R.beta, 2)}^{\\circ}`, value: R.Sb, unit: 'ft', ref: `${G11} §4.4.8.3`, note: R.long ? 'The crest is 2H or more behind the face, so the slope is worked as infinite.' : '' });
      if (kind === 'broken') w.add({ id: 'Xs', label: 'Crest of the slope, distance behind the face', sym: 'X_{s}', eq: '\\frac{S_{c}}{\\tan\\,\\beta}', sub: `\\frac{${n(Sc, 2)}}{\\tan\\,${n(R.beta, 2)}^{\\circ}}`, value: Xs, unit: 'ft', ref: `${G11} §4.4.8` });
    }
    R.bi = kind === 'level' ? 0 : kind === 'infinite' ? R.beta : Math.min(R.beta, atan(Sc / (2 * H)));
    if (kind === 'broken') w.add({ id: 'bi', label: 'Slope used for the earth pressure behind a broken slope', sym: '\\beta_{i}', eq: '\\text{atan}\\,\\frac{S_{c}}{2H}', sub: `\\text{atan}\\,\\frac{${n(Sc, 2)}}{2(${n(H, 2)})}`, value: R.bi, unit: '°', ref: `${A10} Fig. 3.11.5.8.1-3` });
    const pm = Math.min(R.pb, R.pr); R.del = w.add({ id: 'd', label: 'Friction angle on the back of the reinforced soil', sym: '\\delta', eq: '\\frac{2}{3}\\text{min}(\\phi_{b}, \\phi_{r})', sub: `\\frac{2}{3}(${n(pm, 1)}^{\\circ})`, value: 2 * pm / 3, unit: '°', ref: `${G11} §4.4.9.4.1` });
    const ph = n(R.pb, 1) + '^{\\circ}', d = n(R.del, 2) + '^{\\circ}', b = n(R.bi, 2) + '^{\\circ}';
    R.Kab = w.add({ id: 'Kab', label: 'Active earth pressure coefficient, retained soil (Coulomb, vertical plane)', sym: 'K_{ab}', eq: '\\frac{\\text{cos}^{2}\\,\\phi_{b}}{\\text{cos}\\,\\delta[1 + \\sqrt{\\frac{\\text{sin}(\\phi_{b} + \\delta)\\text{sin}(\\phi_{b} - \\beta)}{\\text{cos}\\,\\delta\\,\\text{cos}\\,\\beta}}]^{2}}', sub: `\\frac{\\text{cos}^{2}\\,${ph}}{\\text{cos}\\,${d}[1 + \\sqrt{\\frac{\\text{sin}(${ph} + ${d})\\text{sin}(${ph} - ${b})}{\\text{cos}\\,${d}\\,\\text{cos}\\,${b}}}]^{2}}`, value: kab(R.pb, R.del, R.bi), unit: '', d: 3, ref: `${G11} Eq. 66 with θ = 90°` });
    /* the live surcharge starts x behind the face, or at the crest of a slope; none on an infinite slope */
    R.xq = kind === 'broken' ? Math.max(P.load.x, Xs) : P.load.x; const q = kind === 'infinite' ? 0 : P.load.q / 1000; R.q = q; R.over = q > 0 && R.xq < L; R.behind = q > 0 && R.xq < L + 0.5 * H; R.inside = q > 0 && R.xq < 0.5 * H; R.qD = P.load.qD / 1000;
    R.Kar = ka(R.pr); R.steps = w.steps; return R;
  }

  /* the block above the depth z: moments about its front bottom corner */
  function forces(R, z, o) {
    o = o || {}; const { L, Sb, Xb, Kab, del, gr, gb, ges } = R, h = z + Sb, c = cos(del), s = sin(del), out = [], add = (id, k, dir, name, F, arm) => { if (Math.abs(F) > 1e-12) out.push({ id, k, dir, name, F, arm, M: F * arm }); };
    add('V1', 'EV', 'V', 'Reinforced soil', gr * z * L, L / 2);
    if (Sb > 0) add('V3', 'EV', 'V', 'Slope above it', ges * R.area(0, L), R.kind === 'level' ? 0 : (3 * L * L - Xb * Xb) / (6 * L - 3 * Xb));
    add('VD', 'ESv', 'V', 'Dead surcharge above it', R.qD * L, L / 2);
    if (R.over && o.live !== false) { const a = L - R.xq; add('V2', 'LSo', 'V', 'Live surcharge above it', R.q * a, L - a / 2); }
    const F1 = Kab * gb * h * h / 2, FD = Kab * R.qD * h, F2 = R.behind ? Kab * R.q * h : 0;
    add('F1V', 'EH', 'V', 'Earth pressure, vertical part', F1 * s, L); add('FDV', 'ESh', 'V', 'Dead surcharge behind, vertical part', FD * s, L); add('F2V', 'LS', 'V', 'Live surcharge behind, vertical part', F2 * s, L);
    add('F1H', 'EH', 'H', 'Earth pressure, horizontal part', F1 * c, h / 3); add('FDH', 'ESh', 'H', 'Dead surcharge behind, horizontal part', FD * c, h / 2); add('F2H', 'LS', 'H', 'Live surcharge behind, horizontal part', F2 * c, h / 2);
    return out;
  }
  /* sum of the forces with the factors f (by k): vertical, resisting and overturning moment, horizontal, eccentricity (positive toward the face) */
  function sum(R, L0, f) { const V = L0.filter(q => q.dir === 'V'), Hh = L0.filter(q => q.dir === 'H'), t = (L, k) => L.reduce((a, q) => a + (f[q.k] || 0) * q[k], 0), v = t(V, 'F'), Mr = t(V, 'M'), Mo = t(Hh, 'M'); return { V: v, Mr, Mo, H: t(Hh, 'F'), e: R.L / 2 - (Mr - Mo) / v }; }
  window.MSELoads = { prep, forces, sum, kab, ka, sin, cos, tan, atan, D2R, G11, A10 };
})();
