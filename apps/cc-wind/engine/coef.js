/* apps/cc-wind/engine/coef.js — the external pressure coefficients GC_p of ASCE 7 Chapter 30 (window.CWCoef). No DOM. Created 2027-01-02.
   A curve is a list of points [A (ft2), GC_p]: straight lines against log10 of the effective wind area A, constant before the first and after the last point, as the figures are drawn.
     SETS[k] = { pos: { zone: curve }, neg: { zone: curve }, over: { zone: curve } the net coefficient of an overhang, lay }; the sets of steeper roofs differ by edition (…-16, …-22)
     FIG[ed][k] the figure; TITLE[k]
     roof(P) -> { set, flat } | { set, mix: { set, t, sym, x, x0, x1, d, what, u, tag } } between two sets | { set, neg, ends } a set that depends on the slope (H45) | { err }   the figure for the roof of the project; figs(P) the figures in use; curves(R, set) its curves
     LAY[lay] = { type, map: { f field, e eave, n gable end, r ridge, h hip, ec corner at the eave, rc ridge at the gable end: zone }, names, inside: the zones that do not touch an edge }   where the zones of a steeper roof are
     CAN the coefficients of attached canopies; can(P, h_c/h_e) -> { net: { pos, neg }, up, lo, band, figA, figB } | { err } those of the project
     at(pts, A) -> { v, a, b }   the coefficient, and the two points it lies between (null: a flat part); eq(pts) the line of each part, GC_p = c + m log A
     zones(k) the zones of a set, in order; name(set, zone) */
(function () {
  'use strict';
  const all = (zs, c) => Object.fromEntries(zs.map(z => [z, c])), by = (...a) => Object.assign({}, ...a.map(([zs, c]) => all(zs, c)));
  /* walls and roofs for h <= 60 ft ('low') and above ('high'); pos, and neg by zone */
  const SETS = {
    wallLow: { pos: { 4: [[10, 1], [500, 0.7]], 5: [[10, 1], [500, 0.7]] }, neg: { 4: [[10, -1.1], [500, -0.8]], 5: [[10, -1.4], [500, -0.8]] } },
    wallHigh: { pos: { 4: [[20, 0.9], [500, 0.6]], 5: [[20, 0.9], [500, 0.6]] }, neg: { 4: [[20, -0.9], [500, -0.7]], 5: [[20, -1.8], [500, -1]] } },
    roofLow: { pos: { '1′': [[10, 0.3], [100, 0.2]], 1: [[10, 0.3], [100, 0.2]], 2: [[10, 0.3], [100, 0.2]], 3: [[10, 0.3], [100, 0.2]] }, neg: { '1′': [[100, -0.9], [1000, -0.4]], 1: [[10, -1.7], [500, -1]], 2: [[10, -2.3], [500, -1.4]], 3: [[10, -3.2], [500, -1.4]] } },
    roofHigh: { pos: {}, neg: { 1: [[10, -1.4], [500, -0.9]], 2: [[10, -2.3], [500, -1.6]], 3: [[10, -3.2], [500, -2.3]] } }
  };
  /* steeper roofs, by edition. The gable roofs of ASCE 7-16 have six zones and its hip roofs four; ASCE 7-22 has three. A number printed at a bend of a curve is used even where the line is drawn a little off it. */
  const G6 = ['1', '2e', '2n', '2r', '3e', '3r'], H4 = ['1', '2e', '2r', '3'], Z3 = ['1', '2', '3'], p2 = [[2, 0.7], [100, 0.3]], p10 = [[10, 0.7], [100, 0.3]], three = (a, b, c) => ({ 1: a, 2: b, 3: c });
  /* the hip roof of ASCE 7-16 above 27 degrees: the ends of each curve, c0 + c1 theta (a third number: not below it), or a constant. a1, v1: up to this area, this coefficient; a2, v2: from this area on */
  const H45 = { 1: { v1: [-0.6175, -0.02], a1: 10, v2: [-0.095, -0.0135], a2: 200 }, '2e': { v1: [0.2, -0.067], a1: 3, v2: -0.8, a2: [280, -5] }, '2r': { v1: [1, -0.082], a1: 7, v2: -1, a2: 100 }, 3: { v1: [1.25, -0.108], a1: [9, -0.135, 5], v2: -1, a2: 50 } };
  const end = (c, t) => (Array.isArray(c) ? Math.max(c.length > 2 ? c[2] : -Infinity, c[0] + c[1] * t) : c), hip45 = t => Object.fromEntries(H4.map(z => { const q = H45[z]; return [z, [[end(q.a1, t), end(q.v1, t)], [end(q.a2, t), end(q.v2, t)]]]; }));
  Object.assign(SETS, {
    'g20-16': { lay: 'g16', pos: all(G6, p2), neg: by([['1', '2e'], [[20, -2], [100, -0.5]]], [['2n', '2r', '3e'], [[10, -3], [250, -1]]], [['3r'], [[10, -3.6], [100, -1.8]]]), over: by([['1', '2e'], [[20, -2.5], [100, -1.5]]], [['2n', '2r'], [[10, -3.5], [250, -2]]], [['3e'], [[10, -4.1], [250, -1.5]]], [['3r'], [[10, -4.7], [100, -2.3]]]) },
    'g27-16': { lay: 'g16', pos: all(G6, p2), neg: by([['1', '2e'], [[20, -1.5], [300, -0.8]]], [['2n', '2r', '3e'], [[10, -2.5], [150, -1.2]]], [['3r'], [[4, -3.6], [50, -1.8]]]), over: by([['1', '2e'], [[20, -2], [350, -1.8]]], [['2n', '2r'], [[10, -3], [150, -2.2]]], [['3e'], [[10, -3.6], [150, -1.7]]], [['3r'], [[4, -4.7], [50, -2.4]]]) },
    'g45-16': { lay: 'g16', pos: all(G6, [[10, 0.9], [100, 0.5]]), neg: by([['1', '2e', '2r'], [[10, -1.8], [100, -0.8]]], [['2n', '3r'], [[10, -2], [200, -1]]], [['3e'], [[2, -3.2], [300, -1]]]), over: by([['1', '2e', '2r'], [[10, -2.6], [100, -1.6]]], [['2n', '3r'], [[10, -2.8], [200, -1.8]]], [['3e'], [[2, -4], [300, -1.8]]]) },
    'h20a-16': { lay: 'h16', pos: all(H4, p10), neg: by([['1'], [[20, -1.3], [100, -1]]], [['2r'], [[10, -2.4], [200, -1.3]]], [['2e', '3'], [[10, -1.8], [200, -1.1]]]) },
    'h20b-16': { lay: 'h16', pos: all(H4, p10), neg: by([['1'], [[20, -1.8], [100, -1]]], [['2r'], [[10, -2.4], [200, -1.3]]], [['2e', '3'], [[10, -2.6], [200, -1.4]]]) },
    'h27-16': { lay: 'h16', pos: all(H4, p10), neg: by([['1'], [[10, -1.4], [100, -0.8]]], [['2e', '2r', '3'], [[10, -2], [200, -1]]]), over: by([['1'], [[7, -1.9], [200, -1.8]]], [['2e', '2r'], [[7, -2.5], [200, -2]]], [['3'], [[7, -3.1], [200, -1.5]]]) },
    'h45-16': { lay: 'h16', pos: all(H4, [[3, 0.9], [100, 0.3]]), neg: hip45(45) },
    'g20-22': { lay: 'g22', pos: all(Z3, [[10, 0.6], [200, 0.3]]), neg: three([[10, -2], [300, -0.5]], [[10, -2.7], [200, -1]], [[10, -3.6], [100, -1.8]]) },
    'g27-22': { lay: 'g22', pos: all(Z3, [[10, 0.6], [200, 0.3]]), neg: three([[10, -1.5], [200, -0.8]], [[10, -2.5], [100, -1.2]], [[10, -3], [100, -1.4]]) },
    'g45-22': { lay: 'g45', pos: all(Z3, [[10, 0.9], [200, 0.5]]), neg: three([[10, -1.8], [100, -0.8]], [[10, -2], [200, -1]], [[10, -2.5], [200, -1]]) },
    'h20-22': { lay: 'h22', pos: all(Z3, p10), neg: three([[10, -1.8], [200, -0.8]], [[10, -2.4], [200, -1.3]], [[10, -2.6], [200, -1.4]]) },
    'h27-22': { lay: 'h22', pos: all(Z3, p10), neg: three([[10, -1.4], [100, -0.8]], [[10, -2], [100, -1]], [[10, -2], [100, -1]]) },
    'h45-22': { lay: 'h22', pos: all(Z3, p10), neg: three([[10, -1.5], [100, -0.7]], [[10, -1.8], [100, -0.8]], [[10, -2.4], [100, -1]]) },
    m10: { lay: 'm10', pos: all(['1', '2', '2′', '3', '3′'], [[10, 0.3], [100, 0.2]]), neg: { 1: [[10, -1.1], [100, -1.1]], 2: [[10, -1.3], [100, -1.2]], '2′': [[10, -1.6], [100, -1.5]], 3: [[10, -1.8], [100, -1.2]], '3′': [[10, -2.6], [100, -1.6]] } }
  });
  SETS.roofLow.over = { 1: [[10, -1.7], [100, -1.6], [500, -1]], 2: [[10, -2.3], [500, -1.1]], 3: [[10, -3.2], [500, -1.1]] };
  const lowFig = { wallLow: 'Fig. 30.3-1', roofLow: 'Fig. 30.3-2A', m10: 'Fig. 30.3-5A' }, FIG = {
    '7-16': Object.assign({ wallHigh: 'Fig. 30.5-1', roofHigh: 'Fig. 30.5-1', 'g20-16': 'Fig. 30.3-2B', 'g27-16': 'Fig. 30.3-2C', 'g45-16': 'Fig. 30.3-2D', 'h20a-16': 'Fig. 30.3-2E', 'h20b-16': 'Fig. 30.3-2E', 'h27-16': 'Fig. 30.3-2G', 'h45-16': 'Fig. 30.3-2H' }, lowFig),
    '7-22': Object.assign({ wallHigh: 'Fig. 30.4-1', roofHigh: 'Fig. 30.4-1', 'g20-22': 'Fig. 30.3-2B', 'g27-22': 'Fig. 30.3-2C', 'g45-22': 'Fig. 30.3-2D', 'h20-22': 'Fig. 30.3-2E', 'h27-22': 'Fig. 30.3-2F', 'h45-22': 'Fig. 30.3-2G' }, lowFig) };
  const NAMES = { 4: 'Zone 4, away from the corners', 5: 'Zone 5, at the corners', '1′': 'Zone 1′, middle of the roof', 1: 'Zone 1, field of the roof', 2: 'Zone 2, edge', 3: 'Zone 3, corner' };
  const g20 = 'Gable roof, slope above 7° up to 20°', g27 = 'Gable roof, slope above 20° up to 27°', g45 = 'Gable roof, slope above 27° up to 45°', h20 = 'Hip roof, slope above 7° up to 20°', h27 = 'Hip roof, slope above 20° up to 27°';
  const TITLE = { wallLow: 'Walls, h of 60 ft or less', wallHigh: 'Walls, h above 60 ft', roofLow: 'Roof with a slope of 7° or less, h of 60 ft or less', roofHigh: 'Roof with a slope of 10° or less, h above 60 ft', 'g20-16': g20, 'g27-16': g27, 'g45-16': g45, 'h20a-16': `${h20}, h 0.5 of the smaller side or less`, 'h20b-16': `${h20}, h 0.8 of the smaller side or more`, 'h27-16': h27, 'h45-16': 'Hip roof, slope above 27° up to 45°', 'g20-22': g20, 'g27-22': g27, 'g45-22': g45, 'h20-22': h20, 'h27-22': h27, 'h45-22': 'Hip roof, slope of 45°', m10: 'Roof with one slope, above 3° up to 10°' };
  const gn = { 1: NAMES[1], '2e': 'Zone 2e, along the eave', '2n': 'Zone 2n, along the gable end', '2r': 'Zone 2r, along the ridge', '3e': 'Zone 3e, corner at the eave', '3r': 'Zone 3r, corner at the ridge' }, hn = { 1: NAMES[1], '2e': gn['2e'], '2r': 'Zone 2r, along the ridge and the hips', 3: 'Zone 3, corner at the eave' };
  const LAY = {
    g16: { type: 'gable', map: { f: '1', e: '2e', n: '2n', r: '2r', ec: '3e', rc: '3r' }, names: gn, inside: ['1', '2r'] },
    h16: { type: 'hip', map: { f: '1', e: '2e', r: '2r', h: '2r', ec: '3' }, names: hn, inside: ['1', '2r'] },
    g22: { type: 'gable', map: { f: '1', e: '1', n: '2', r: '2', ec: '2', rc: '3' }, names: { 1: 'Zone 1, field and eave of the roof', 2: 'Zone 2, gable end and ridge', 3: 'Zone 3, corner at the ridge' }, inside: [] },
    g45: { type: 'gable', map: { f: '1', e: '1', n: '2', r: '1', ec: '3', rc: '2' }, names: { 1: 'Zone 1, field, eave and ridge of the roof', 2: 'Zone 2, gable end', 3: 'Zone 3, corner at the eave' }, inside: [] },
    h22: { type: 'hip', map: { f: '1', e: '3', r: '2', h: '2', ec: '3' }, names: { 1: NAMES[1], 2: 'Zone 2, along the ridge and the hips', 3: 'Zone 3, along the eaves' }, inside: ['1', '2'] },
    m10: { type: 'mono', map: {}, names: { 1: NAMES[1], 2: 'Zone 2, edge', '2′': 'Zone 2′, edge at the high side', 3: 'Zone 3, corner', '3′': 'Zone 3′, corner at the high side' }, inside: ['1'] } };
  /* attached canopies, h of 60 ft or less. net.neg: [h_c/h_e from, curve]. Read from the curves of the figures and rounded to the larger side */
  const cp = [[10, 0.8], [100, 0.6]], CAN = { fig: { '7-16': ['Fig. 30.11-1A', 'Fig. 30.11-1B'], '7-22': ['Fig. 30.9-1A', 'Fig. 30.9-1B'] }, net: { pos: [[10, 0.9], [100, 0.65]], neg: [[0.9, [[10, -1.37], [100, -1.13]]], [0.5, [[10, -0.88], [100, -0.65]]], [0, [[10, -0.57], [100, -0.47]]]] }, up: { pos: cp, neg: [[10, -1.12], [100, -0.72]] }, lo: { pos: cp, neg: [[10, -0.8], [100, -0.65]] } };
  const oth = 'Use the kind "Other" and enter the coefficients of the figure for this roof.';
  function roof(P) {
    const b = P.bldg, t = b.theta, lo = b.h <= 60, e = P.ed.slice(2), mono = b.roof === 'mono'; if (mono ? t <= 3 : t <= 7) return lo ? { set: 'roofLow', flat: true } : { set: 'roofHigh', flat: true }; if (!lo && t <= 10) return { set: 'roofHigh', flat: true };
    if (mono) return t <= 10 ? { set: 'm10' } : { err: `this app has the coefficients of a roof with one slope up to 10°, and the slope is ${(+t).toFixed(1)}°. Fig. 30.3-5B goes on to 30°. ${oth}` }; if (t > 45) return { err: `the figures for gable and hip roofs end at a slope of 45°, and the slope is ${(+t).toFixed(1)}°. ${oth}` };
    if (b.roof === 'gable') return { set: `${t <= 20 ? 'g20' : t <= 27 ? 'g27' : 'g45'}-${e}` };
    if (t <= 20) { if (e === '22') return { set: 'h20-22' }; const x = b.h / Math.min(b.B, b.L); return { set: 'h20a-16', mix: { set: 'h20b-16', t: Math.min(1, Math.max(0, (x - 0.5) / 0.3)), sym: 'h/b_{m}', x, x0: 0.5, x1: 0.8, d: 1, what: 'h/b_m of', u: '', tag: ['h/b of 0.5', 'h/b of 0.8'] }, hb: x }; }
    if (t <= 27) return { set: 'h27-' + e }; if (e === '16') return { set: 'h45-16', neg: hip45(t), ends: H45 };
    return { set: 'h27-22', mix: { set: 'h45-22', t: (t - 27) / 18, sym: '\\theta_{r}', x: t, x0: 27, x1: 45, d: 0, what: 'a slope of', u: '°', tag: ['27°', '45°'] } };
  }
  /* the curves of a set for the roof R of the project */
  const curves = (R, set) => (R.neg && set === R.set ? Object.assign({}, SETS[set], { neg: R.neg }) : SETS[set]);
  const figs = P => { const R = roof(P), m = R.mix; return R.err ? [] : [m && m.t >= 1 ? null : R.set, m && m.t > 0 ? m.set : null].filter(Boolean).map(k => FIG[P.ed][k]).filter((f, i, a) => a.indexOf(f) === i); };
  function can(P, rt) {
    if (P.bldg.h > 60) return { err: P.ed === '7-16' ? 'the coefficients of ASCE 7-16 Section 30.11 are for buildings of 60 ft or less. Use the kind "Other".' : 'above 60 ft ASCE 7-22 has other figures for canopies, Figs. 30.9-2A and 30.9-2B, and this app does not have their values. Use the kind "Other" and enter them.' };
    const i = rt >= 0.9 - 1e-9 ? 0 : rt > 0.5 + 1e-9 ? 1 : 2; return { net: { pos: CAN.net.pos, neg: CAN.net.neg[i][1] }, up: CAN.up, lo: CAN.lo, band: ['0.9 to 1', 'between 0.5 and 0.9', '0.5 or less'][i], figA: CAN.fig[P.ed][0], figB: CAN.fig[P.ed][1] };
  }
  const lg = Math.log10;
  function at(pts, A) {
    const n = pts.length; if (A <= pts[0][0]) return { v: pts[0][1], a: null, b: null }; if (A >= pts[n - 1][0]) return { v: pts[n - 1][1], a: null, b: null };
    let i = 1; while (A > pts[i][0]) i++; const a = pts[i - 1], b = pts[i]; return { v: a[1] + (b[1] - a[1]) * lg(A / a[0]) / lg(b[0] / a[0]), a, b };
  }
  /* each sloping part: [A1, A2, c, m] with GC_p = c + m log10 A */
  const eq = pts => pts.slice(1).map((b, i) => { const a = pts[i], m = (b[1] - a[1]) / lg(b[0] / a[0]); return [a[0], b[0], a[1] - m * lg(a[0]), m]; });
  const ord = z => (z === '1′' ? '0' : z), zones = (k, of) => Object.keys(SETS[k][of || 'neg']).sort((a, b) => (ord(a) < ord(b) ? -1 : 1));
  const name = (set, z) => { const L = LAY[(SETS[set] || {}).lay]; return (L && L.names[z]) || NAMES[z]; };
  window.CWCoef = { SETS, FIG, NAMES, LAY, TITLE, CAN, H45, end, at, eq, zones, name, roof, figs, curves, can };
})();
