// The concrete column engine (apps/concrete-column/engine) against published worked examples and independent programs:
//   1. FHWA LRFD design example, prestressed girder bridge, Design Step 7.2.3: a 42 in round column (interaction curve, slenderness, magnified moments);
//   2. FHWA LRFD design example, steel girder bridge, Design Step 8.9: a 186 x 54 in column (biaxial bending, slenderness, shear);
//   3. Caltrans Bridge Design Practice, Chapter 5.7 (October 2022), Section 5.7.10: a 72 in round column (axial strength, shear);
//   4. StructurePoint design examples to ACI 318-19, with the results of its program spColumn: interaction points of a tied and a spiral column, bending about both axes of three
//      columns, nine load combinations of a column free to sway, a braced column;
//   5. the open-source Python package concreteproperties 0.8.0 (bending about both axes, its strain and stress block set to those of the codes): 11 points;
//   6. a separate fibre solution of the cracked elastic section: 5 points;
//   7. the section strength of the Drilled Shaft app (its own code); the alignment charts at their known points.
// Only the inputs and the results are used here. Where an example rounds, or follows an older rule, the test says so.
import assert from 'node:assert/strict';
import { test, loadShared } from './harness.mjs';

const A = '../apps/concrete-column/engine/', W = loadShared('steps.js', 'aashto-hook.js', ...['model', 'loads', 'section', 'slender', 'bend', 'shear', 'detail', 'develop', 'seismic', 'run'].map(f => A + f + '.js')), M = W.CCModel, SE = W.CCSection, SL = W.CCSlender, R = W.CCRun;
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`), pct = (a, b, t, m) => near(a, b, Math.abs(b) * t / 100, m);
const make = (code, o, loads) => { const P = M.defaults(); P.code = code; Object.keys(o).forEach(k => Object.assign(P[k], o[k])); if (loads) P.loads = loads.map(l => M.loadRow(l)); return M.normalize(P); };
/* the density that gives the modulus an example uses, by Eq. 5.4.2.4-1 */
const wcOf = (Ec, fc) => Math.sqrt(Ec / (120000 * Math.pow(fc, 0.33)));

/* ---------- FHWA, Design Step 7.2.3: 42 in round, f'c 3 ksi, 16 #8, #3 ties, cover 2 in ---------- */
const round = o => make('aashto', Object.assign({ sec: { shape: 'round', D: 42 }, conc: { fc: 3, wc: wcOf(3321, 3) }, bars: { n: 16, size: 8, fy: 60 }, tie: { type: 'tie', size: 3, s: 12, cover: 2 } }, o));
test('FHWA 7.2.3: the interaction curve of the round column, 14 points', () => {
  /* the example uses phi 0.75 along the whole curve, with one bar at the extreme fibre. The app takes the smaller strength of that position and the one turned by half a space */
  const S = SE.of(round()), on = (set, p) => { const C = SE.curve(S, 0, set, 400), i = C.findIndex(q => 0.75 * q.Pn <= p), a = C[i - 1], b = C[i], t = (a.Pn - p / 0.75) / (a.Pn - b.Pn); return 0.75 * (a.Mn + t * (b.Mn - a.Mn)) / 12; };
  [[2555, 764], [2396, 907], [2236, 1031], [2076, 1135], [1917, 1222], [1757, 1291], [1597, 1348], [1437, 1389], [1278, 1419], [1118, 1424], [958, 1404], [799, 1354], [639, 1289], [479, 1192]].forEach(([p, m]) => { pct(on(0, p), m, 0.1, `phi M_n at ${p} kip`); near(SE.at(S, 0, p, 0.75).M / 12, Math.min(on(0, p), on(1, p)), 0.5, `the app's value at ${p} kip`); });
});
test('FHWA 7.2.3: slenderness and the magnified moments', () => {
  const P = round(); Object.assign(P.slen.x, { lu: 18, sway: true, ks: 1.2 }); Object.assign(P.slen.y, { lu: 18, sway: true, ks: 2.1 }); const S = SE.of(P);
  const L = SL.design(P, S, M.loadRow({ P: 1070, yst: 822, bd: 0.144 })), T = SL.design(P, S, M.loadRow({ P: 1070, xst: 174, bd: 0.30 })); near(L.y.kl, 43.2, 0.05, 'Kl/r, longitudinal'); near(L.x.kl, 24.7, 0.05, 'Kl/r, transverse');
  pct(L.y.Ps, 8490, 0.3, 'P_e, longitudinal'); near(L.y.ds, 1.20, 0.005, 'delta_s, longitudinal'); pct(L.y.ds * 822, 986.4, 0.3, 'M_cl'); pct(T.x.Ps, 22917, 0.3, 'P_e, transverse'); near(T.x.ds, 1.07, 0.005, 'delta_s, transverse'); pct(T.x.ds * 174, 186, 0.5, 'M_ct'); pct(Math.hypot(L.y.ds * 822, T.x.ds * 174), 1004, 0.3, 'the resultant');
});

/* ---------- FHWA, Design Step 8.9: 15.5 ft x 4.5 ft, f'c 4 ksi, 76 #10, #4 ties, cover 2.5 in ---------- */
const wall = () => { const P = make('aashto', { sec: { shape: 'rect', b: 186, h: 54 }, conc: { fc: 4, wc: wcOf(3640, 4) }, bars: { nb: 31, nh: 9, size: 10, fy: 60 }, tie: { size: 4, cover: 2.5, s: 12, lh: 6, lb: 2 } }, [{ name: 'Strength I', P: 2435, xsb: 1928, ysb: 9061, bd: 0, Vx: 92.28 }, { name: 'Strength III', P: 1500, Vy: 109.09, bd: 0 }]); ['x', 'y'].forEach(a => Object.assign(P.slen[a], { lu: 26, sway: true, ks: 2.1 })); return P; };
test('FHWA 8.9: bending strength without axial load, and the linear equation', () => {
  const S = SE.of(wall()); assert.equal(S.n, 76); const x = SE.at(S, 0, 0, 0).M / 12, y = SE.at(S, 90, 0, 0).M / 12; pct(x, 10440, 0.2, 'M_rx'); pct(y, 36113, 0.4, 'M_ry');
  near(2008 / x + 9061 / y, 0.44, 0.005, 'the linear equation with these strengths');   // the example keeps P_u out of the strengths
  near(0.1 * 0.75 * 4 * S.Ag, 3013, 1, 'the axial load below which the linear equation applies');
});
test('FHWA 8.9: slenderness and shear', () => {
  /* the example has the radius of gyration from sqrt(I/A), 15.59 and 53.69 in; the article gives 0.30 of the side, 16.2 and 55.8 in */
  const r = R.run(wall()), d = r.D[0]; assert.equal(r.issues.length, 0); near(d.x.kl * 16.2 / 15.588, 42.03, 0.05, 'Kl/r, short side'); near(d.y.kl * 55.8 / 53.694, 12.20, 0.05, 'Kl/r, long side'); pct(d.x.Ps, 81701, 0.05, 'P_e'); near(d.x.ds, 1.04, 0.005, 'delta_s'); pct(d.x.ds * 1928, 2008, 0.1, 'M_c');
  const v = r.V.rows[1].v.find(q => q.g.k === 'y'), v1 = r.V.rows[0].v.find(q => q.g.k === 'x'); assert.ok(v && v1); near(Math.max(v.dv, v1.dv), 133.92, 0.01, 'd_v along the long side, 0.72h'); pct(0.25 * 4 * 54 * v1.dv, 7231.7, 0.01, 'the upper limit of V_n');
  pct(v1.Vc * 2 / v1.beta, 914.08, 0.05, 'V_c with beta = 2.0');   // the example takes the simplified beta = 2.0; the app works it from the strain
});

/* ---------- Caltrans BDP 5.7.10: 72 in round, f'c 3.6 ksi, 36 #11, #8 hoops at 6 in, ring of bars 63.86 in (the cover is set to give this ring) ---------- */
test('Caltrans BDP 5.7: axial strength and shear of a 72 in round column', () => {
  const P = n => { const p = make('aashto', { sec: { shape: 'round', D: 72 }, conc: { fc: 3.6 }, bars: { n, size: 11, fy: 60 }, tie: { type: 'tie', size: 8, s: 6, cover: (72 - 63.86) / 2 - 1 - 1.41 / 2 } }, [{ name: 'Strength II', P: 2944, xt: 7995, Vy: 182 }]); p.slen.on = false; return p; };
  pct(SE.of(P(26)).P0, 14716, 0.5, 'axial strength with 1.00 % of steel');   // 40.56 in2 here, 40.55 in the example
  const r = R.run(P(36)), v = r.V.rows[0].v[0]; near(v.g.de, 56.3, 0.05, 'd_e'); near(v.dv, 50.7, 0.05, 'd_v'); near(v.vu, 0.0553, 0.0002, 'v_u'); near(v.smax, 24, 1e-9, 's_max'); near(v.Am / 6, 0.072, 0.0002, 'least A_v/s'); near(r.S.Ast * 60, 3369, 1.5, 'A_s f_y');
  /* the example takes the simplified beta = 2.0 and theta = 45 deg, and one leg of the hoop. The app works beta and theta from the strain, and counts both legs */
  pct(v.Vc * 2 / v.beta, 437.7, 0.1, 'V_c with beta = 2.0'); pct(v.Vs / 2 * Math.tan(v.th * Math.PI / 180), 400.5, 0.1, 'V_s of one leg at 45 deg'); assert.ok(v.beta > 2 && v.th < 45); pct(v.Vx, 3285, 0.1, 'the upper limit of V_n');
});

/* ---------- StructurePoint design examples, ACI 318-19 (structurepoint.org/publication/design-examples.asp), all Grade 60; off: edge to the middle of the bars ---------- */
const spR = (b, h, fc, nb, nh, size, off) => make('aci', { sec: { shape: 'rect', b, h }, conc: { fc }, bars: { nb, nh, size, fy: 60 }, tie: { type: 'tie', size: 3, s: 10, cover: off - 0.375 - M.BARS[size][0] / 2 } });
const spO = (D, n, size, tie, cover) => make('aci', { sec: { shape: 'round', D }, conc: { fc: 5 }, bars: { n, size, fy: 60 }, tie: { type: 'spiral', size: tie, s: 2, cover } });
test('StructurePoint: control points of a tied column, 16 x 16 in, 8 #9', () => {
  const C = SE.controls(SE.of(spR(16, 16, 5, 4, 2, 9, 2.5)), 'x'); assert.equal(C.length, 8);
  /* pure compression: the example prints phi P_o, the app the usable value, which is not more than 0.80 phi P_o */
  near(C[0].phi * C[0].Pn, 997.1, 0.06, 'phi P_o'); near(C[0].fP, 797.7, 0.06, 'its usable part');
  [[797.7, 0], [797.7], [622.3, 169.86], [421.9, 220.05], [270.9, 250.77], [171.6, 286.75], [0, 213.91], [-432, 0]].forEach(([p, m], i) => { near(C[i].fP, p, 0.06, `phi P_n, ${C[i].t}`); if (m != null) near(C[i].fM / 12, m, 0.01, `phi M_n, ${C[i].t}`); });
});
test('StructurePoint: control points of a spiral column, 20 in round, 8 #10', () => {
  /* one bar at the edge, as in the example. The app also tries a gap at the edge and keeps the smaller strength */
  const S = SE.of(spO(20, 8, 10, 4, 1.5)), ey = 60 / 29000, d = 10 + S.Dr / 2; near(0.75 * S.P0, 1426.2, 0.05, 'phi P_o'); near(0.75 * S.Pmax, 1212.3, 0.05, 'phi P_n,max'); near(0.9 * S.Tn, 548.6, 0.05, 'tension');
  [[0, 984.5, 208.16], [ey / 2, 642.2, 281.43], [ey, 389.2, 305.80], [ey + 0.003, 26.6, 295.31]].forEach(([e, p, m]) => { const q = SE.point(S, 0, 0.003 * d / (0.003 + e), 0); near(q.phi * q.Pn, p, 0.06, `phi P_n at ${e}`); near(q.phi * q.Mn / 12, m, 0.01, `phi M_n at ${e}`); });
  const pure = SE.at(S, 0, 0, 0).M / 12; assert.ok(pure <= 288.11 && pure > 288.1 * 0.98, `pure bending ${pure}`);
});
test('StructurePoint: bending about both axes of three columns', () => {
  /* [section, angle and depth of the neutral axis, phi P_n, phi M_nx, phi M_ny worked by hand in the example] */
  [[spO(16, 6, 6, 3, 2), 50, 10.05, 352.64, 70.13, 83.15], [spR(16, 20, 6, 3, 4, 8, 2.5), 43.9, 12.5, 283.72, 214.29, 133.83], [spR(16, 16, 4, 3, 3, 8, 2.4), 30, 12.66, 315.6, 128.12, 62.12]].forEach(([P, be, c, p, x, y], i) => { const q = SE.point(SE.of(P), be, c, 0); pct(q.phi * q.Pn, p, 0.05, `phi P_n, ${i}`); pct(q.phi * q.Mx / 12, x, 0.1, `phi M_nx, ${i}`); pct(q.phi * q.My / 12, y, 0.1, `phi M_ny, ${i}`); });
  /* the neutral axis found by the app for the loads of spColumn */
  const q = SE.capacity(SE.of(spR(16, 16, 4, 3, 3, 8, 2.4)), 314.68, 128.15, 62.19, 0); near(q.c, 12.64, 0.01, 'neutral axis'); near(q.be, 30, 0.1, 'its angle'); pct(q.M / 12, Math.hypot(128.15, 62.19), 0.05, 'phi M_n');
});
test('StructurePoint: a column free to sway, nine load combinations', () => {
  /* 22 x 22 in, f'c 6 ksi, 8 #8, clear height 13.33 ft, K 1.693 and 0.690; the story has 12 columns like it, 4 with K 1.527, and 8 of 24 x 24 in with K 1.614. The end moments are of opposite sense.
     [P_u, top and bottom moments of gravity, of sidesway, sum of P_u of the story | delta_s, M1, M2 with Eq. 6.6.4.4.4(a), the larger stiffness, as the app takes | phi M_n of spColumn] */
  const L = [[871.4, 48.7, 24.6, 0, 0, 0, 0, 24.6, 48.7, 459.4], [869.4, 66.4, 33.4, 0, 0, 0, 0, 33.4, 66.4, 459.7], [797.6, 49.5, 25, 0, 0, 0, 0, 25, 49.5, 468.2], [722, 41.8, 21.1, 13.7, 110.4, 21906, 1.27, 59.2, 161.6, 474.1], [799.3, 41.8, 21.1, -13.7, -110.4, 21906, 1.27, 24.4, 119.4, 468.0], [710.9, 49.5, 25, 27.4, 220.8, 22605, 1.28, 84.7, 308.5, 474.9], [865.4, 49.5, 25, -27.4, -220.8, 22605, 1.28, 14.3, 258.5, 460.2], [482.9, 31.3, 15.8, 27.4, 220.8, 16105.5, 1.19, 63.8, 277.9, 552.9], [637.4, 31.3, 15.8, -27.4, -220.8, 16105.5, 1.19, 1.2, 246.3, 478.8]];
  const ratio = [, , , 1.23, 1.34, 1.26, 1.32, 1.18, 1.20], many = 12 + 4 * (1.693 / 1.527) ** 2 + 8 * (24 / 22) ** 4 * (1.693 / 1.614) ** 2;
  L.forEach(([p, t, b, ts, bs, sum, ds, m1, m2, cap], i) => {
    const P = spR(22, 22, 6, 3, 3, 8, 2.375); Object.assign(P.slen.x, { lu: 40 / 3, sway: true, kb: 0.69, ks: 1.693, sP: sum ? sum / p : 1, sE: sum ? many : 1 }); const S = SE.of(P), o = SL.design(P, S, M.loadRow({ P: p, xt: t, xb: -b, xst: ts, xsb: -bs, bd: 1 })).x, N = `combination ${i + 1}: `;
    near(SE.at(S, 0, p, 0).M / 12, cap, 0.06, N + 'phi M_n'); near(o.M, m2, 0.06, N + 'M_2'); near(Math.min(...o.m.map(Math.abs)), m1, 0.06, N + 'M_1'); assert.equal(o.db, 1, N + 'delta');
    if (sum) { near(o.ds, ds, 0.006, N + 'delta_s'); near(o.r14, ratio[i], 0.006, N + 'second-order over first-order moment'); } else { near(o.Ise, 352.6, 0.05, 'I_se'); pct(o.Ps * o.es.i / o.es.EI, 3694.04, 0.01, 'P_c by Eq. (b), sway'); pct(o.Pb * o.eb.i / o.eb.EI, 11119.57, 0.01, 'P_c by Eq. (b), braced'); }
  });
  /* combination 1, the least moment: 91.5 kip-ft in the example, with C_m from the end moments. The app takes C_m = 1.0, the other choice of Section 6.6.4.5.4 */
  near(871.4 * (0.6 + 0.03 * 22) / 12, 91.5, 0.05, 'M_2,min');
});
test('StructurePoint: a braced column, and K of three frames', () => {
  const P = spR(17, 17, 3, 5, 2, 9, 2.5); Object.assign(P.slen.x, { lu: 10, kb: 0.959 }); const o = SL.design(P, SE.of(P), M.loadRow({ P: 525, xt: 105, xb: 0, bd: 0.4 })).x; near(o.Ise, 360, 1e-6, 'I_se'); near(o.lim, 34, 1e-9, 'the limit'); near(o.kl * 5.1 / 4.907, 23.45, 0.01, 'Kl/r with r from sqrt(I/A)'); assert.ok(!o.slender); near(o.M, 105, 1e-9, 'M_c');
  [[4.32, 1e9, false, 0.959], [11.04, 0, true, 1.693], [11.04, 0, false, 0.690], [5.52, 0, true, 1.527], [7.818, 0, true, 1.614], [2.027, 0, true, 1.282], [0.981, 0, true, 1.154]].forEach(([a, b, s, k]) => near(SL.K(a, b, s), k, 0.0006, `K for ${a} and ${b}`));
});

/* ---------- concreteproperties 0.8.0: [angle of the neutral axis (deg), P_n (kip), M_nx, M_ny (kip-in), c (in)] ---------- */
test('bending about both axes against concreteproperties: 11 points on three sections', () => {
  const S = [[{ sec: { b: 24, h: 24 }, conc: { fc: 5 }, bars: { nb: 4, nh: 4, size: 9, fy: 60 }, tie: { size: 4, cover: 1.5 } }, [[0, 623.4, 10977.7, 0, 9.17], [15, 155.9, 7804.4, 2210.0, 9.11], [45, 1246.8, 6924.6, 6924.6, 20.22], [80, 1246.8, 1438.1, 10837.9, 16.30]]],
    [{ sec: { b: 16, h: 30 }, conc: { fc: 8 }, bars: { nb: 3, nh: 6, size: 11, fy: 60 }, tie: { size: 4, cover: 1.5 } }, [[0, 885.2, 19089.7, 0, 14.17], [15, 1770.4, 17606.0, 1009.5, 22.20], [45, 221.3, 12360.2, 3855.3, 13.59], [80, 1770.4, 4301.9, 8872.0, 14.16]]],
    [{ sec: { b: 36, h: 18 }, conc: { fc: 4 }, bars: { nb: 7, nh: 3, size: 8, fy: 80 }, tie: { size: 3, cover: 2 } }, [[15, 634.3, 6674.1, 6167.1, 12.36], [45, 1268.6, 2729.2, 12943.3, 22.67], [80, 634.3, 594.8, 16124.9, 16.79]]]];
  let n = 0; S.forEach(([o, L], i) => { const s = SE.of(make('aci', o)); L.forEach(([be, Pn, mx, my, c]) => { const q = SE.at(s, be, Pn, 1).p, m = Math.hypot(mx, my); near(q.c, c, 0.02, `section ${i}, ${be} deg: c`); near(q.Mx, mx, 0.0025 * m, `section ${i}, ${be} deg: M_nx`); near(Math.abs(q.My), my, 0.0025 * m, `section ${i}, ${be} deg: M_ny`); n++; }); }); assert.equal(n, 11);
});
/* ---------- a separate fibre solution: [section, P (kip), M_x, M_y (kip-in), largest bar tension, largest concrete stress (ksi)] ---------- */
test('the cracked elastic section against a fibre solution: 5 points', () => {
  const of = o => { const P = make('aci', o); return [P, SE.of(P)]; }, S = { A: of({ sec: { b: 24, h: 24 }, conc: { fc: 5 }, bars: { nb: 4, nh: 4, size: 9, fy: 60 }, tie: { size: 4, cover: 1.5 } }), B: of({ sec: { b: 16, h: 30 }, conc: { fc: 8 }, bars: { nb: 3, nh: 6, size: 11, fy: 60 }, tie: { size: 4, cover: 1.5 } }), C: of({ sec: { b: 36, h: 18 }, conc: { fc: 4 }, bars: { nb: 7, nh: 3, size: 8, fy: 80 }, tie: { size: 3, cover: 2 } }) };
  [['A', 200, 1500, 900, 5.841, 1.460], ['A', 0, 1200, 300, 14.469, 1.036], ['A', -50, 400, 300, 11.614, 0.505], ['B', 0, 1200, 300, 8.282, 1.001], ['C', 0, 1200, 300, 16.593, 1.085]].forEach(([k, p, mx, my, fs, fc]) => { const q = W.CCDetail.service(...S[k], p, mx, my); near(q.fs, fs, 0.002, `${k}: f_s`); near(q.fc, fc, 0.002, `${k}: f_c`); });
});
/* ---------- the Drilled Shaft app: 48 in round, f'c 4 ksi, 14 #10, spiral. It places the steel as a ring, this app bar by bar ---------- */
test('a round section against the Drilled Shaft app', () => {
  const D = loadShared('steps.js', ...['model', 'soil', 'section'].map(f => '../apps/drilled-shaft/engine/' + f + '.js')), s = SE.of(make('aashto', { sec: { shape: 'round', D: 48 }, conc: { fc: 4 }, bars: { n: 14, size: 10 }, tie: { type: 'spiral', size: 5, cover: 2.375 } })), Q = D.DSModel.defaults(); Q.conc.fc = 4; Q.bars.fy = 60; Q.tie.type = 'spiral'; Q.crit.fc = 0.75; Q.crit.ft = 0.9;
  const T = D.DSSection.strength(Q, { D: 48, n: 14, As: 14 * 1.27, Ab: 1.27, db: 1.27, Dr: s.Dr }); near(s.P0, T.P0, 0.1, 'P_0'); near(s.Pmax, T.Pmax, 0.1, 'P_n,max'); [0, 300, 800, 1500, 2500, 3500].forEach(p => pct(SE.at(s, 0, p, 0).M, D.DSSection.Mr(T, p, 0).M, 1, `M_r at ${p} kip`));
});
test('the alignment charts at their known points', () => {
  [[1, 1, false, 0.774], [0, 0, false, 0.5], [0, 1e9, false, 0.699], [1e9, 1e9, false, 1], [1, 1, true, 1.317], [0, 0, true, 1], [0, 1e9, true, 2]].forEach(([a, b, sw, k]) => near(SL.K(a, b, sw), k, 0.002, `K at ${a}, ${b}, ${sw ? 'sway' : 'braced'}`));
});
