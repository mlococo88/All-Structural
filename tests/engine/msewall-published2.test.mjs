// The MSE wall engine (apps/mse-wall/engine) against two more sets of published examples:
//   FHWA-NHI-10-025 (GEC 11, November 2009, Vol. II), Appendix E: E1 (blocks, broken slope, geogrid), E2 (bearing, groundwater), E3 (strips, 2H:1V slope),
//   E4 (bar mats, live load), E6 (barrier impact on E4), E7 (earthquake on E4);
//   Caltrans Bridge Design Practice, Chapter 11.2 (October 2022), §11.2.5.3 (welded wire mats, live load; panel).
// Both are Simplified Method designs by older rules. Where a rule has changed since, the engine is given the rule of the example (wall friction, load
// factors, corrosion), so the comparison is of the arithmetic of the engine; each such place says so. Only inputs and results are used here.
// Not compared: E5 (a bridge footing on the wall, which this app does not cover), E8 to E10 (slopes).
import assert from 'node:assert/strict';
import { test, loadShared } from './harness.mjs';

const A = '../apps/mse-wall/engine/', C = loadShared('steps.js', ...['model', 'loads', 'external', 'internal', 'extreme', 'facing'].map(f => A + f + '.js')), Mo = C.MSEModel, L = C.MSELoads, X = C.MSEExternal, I = C.MSEInternal, Q = C.MSEExtreme;
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs published ${b}`), col = (Y, k, W, t, m) => W.forEach((v, i) => v == null || near(k(Y[i], i), v, t, `${m}, layer ${i + 1}`));
const make = o => { const P = Mo.defaults(); Object.keys(o).forEach(k => (k === 'layers' ? (P.layers = o.layers) : k === 'soil' ? Object.keys(o.soil).forEach(s => Object.assign(P.soil[s], o.soil[s])) : Object.assign(P[k], o[k]))); return Mo.normalize(P); };
const prep = (P, del, K) => { const R = L.prep(P); if (del != null) { R.del = del; R.Kab = K == null ? L.kab(R.pb, del, R.bi) : K; } return R; };   // the wall friction of the example
/* the older examples take the stress of a layer as the average of the values at the two edges of its height; the engine (as GEC 11, 2023) takes the value at the layer */
const edge = (R, W, l, f) => { const t = z => { const q = I.tension(R, W, Object.assign({}, l, { z }), f, {}); return q.K * q.sv; }; return (t(l.a) + t(l.b)) / 2 * l.Sv; };
const F = E => id => E.F.find(q => q.id === id) || { F: 0, M: 0 };

/* ---------- E1, E2: 20 ft of blocks, 2H:1V slope 9 ft high, geogrid 18 ft long ---------- */
const ZE1 = [0.67, 2.67, 4.67, 6.67, 8.67, 10.67, 12.67, 14.67, 16.67, 18.67, 19.33];
const E1 = o => make(Object.assign({ geom: { H: 20, L: 18 }, back: { type: 'broken', beta: Math.atan(0.5) * 180 / Math.PI, S: 9 }, load: { q: 250, x: 18 }, soil: { r: { g: 125, phi: 34 }, b: { g: 125, phi: 30, ges: 125 }, f: { g: 125, phi: 30 } }, face: { type: 'block', hu: 8, Wu: 12 },
  rein: { cls: 'sheet', geo: 'sm', F0: 0.45, F20: 0.45, types: [[3, 1.3], [6, 1.3], [9, 1.2]].map(([Tult, RFid]) => Mo.rtype({ b: 60, Tult, RFid, RFcr: 1.85, RFd: 1.15, al: 0.8 })) }, layers: ZE1.map((z, i) => ({ z, n: 1, k: i < 4 ? 0 : 1 })) }, o || {}));
test('GEC 11 (2009) Example E1: external stability with a broken slope', () => {
  const R = prep(E1(), Math.atan(9 / 40) * 180 / Math.PI), E = X.external(R), f = F(E); near(R.bi, 12.7, 0.03, 'slope for the pressure'); near(R.Kab, 0.360, 0.0006, 'K_ab');   // friction along the slope I = 12.7 degrees
  [['F1H', 18.46], ['F1V', 4.16], ['F2H', 2.55], ['F2V', 0.57], ['V1', 45], ['V3', 10.12]].forEach(([id, v]) => near(f(id).F, v, 0.03, id));
  const c = E.C.crit, m = E.C.max, s = E.C.svc; near(c.H, 32.15, 0.05, 'sliding force'); near(c.V * E.mu * 0.577 / E.mu, 36.0, 0.05, 'sliding resistance on the foundation soil'); near(c.e, 3.80, 0.02, 'e'); near(m.eb, 2.77, 0.012, 'e for bearing'); near(m.V, 81.65, 0.05, 'vertical load'); near(m.sv, 6.55, 0.01, 'bearing pressure'); near(s.eb, 2.38, 0.012, 'service e'); near(s.sv, 4.52, 0.01, 'service pressure');
});
test('GEC 11 (2009) Example E1: geogrid, Simplified Method', () => {
  const R = prep(E1()), r = I.internal(R), Y = r.layers; near(r.Sav, 3.51, 0.015, 'height of the slope'); near(0.9 * r.T[0].Tal, 0.976, 0.001, 'strength, grade 1'); near(0.9 * r.T[1].Tal, 1.952, 0.001, 'strength, grade 2'); near(0.9 * r.T[2].Tal, 3.173, 0.001, 'strength, grade 3'); assert.equal(r.phi.t, 0.9);
  // layer 1: the example takes the middle of its height (0.835 ft), the engine the layer (0.67 ft); layer 10: 1.366 is printed, its own depth and spacing give 0.283(0.125)(22.18)(1.35)(1.33) = 1.409, as here
  col(Y, l => l.Tr, [null, 0.590, 0.781, 0.972, 1.163, 1.354, 1.545, 1.736, 1.927, 1.409, 1.091], 0.004, 'tension'); near(I.tension(R, r, Object.assign({}, Y[0], { z: 0.835 }), r.fR, {}).T, 0.346, 0.001, 'tension, layer 1');
  col(Y, l => 1 / l.rup, [null, 1.65, 1.25, 1.00, 1.68, 1.44, 1.26, 1.12, 1.01, null, 1.79], 0.01, 'rupture'); col(Y, l => l.La, [10.28, 9.22, 8.16, 7.09, 6.03, 4.96, 3.90, 2.84, 1.77, 0.71, 0.36], 0.012, 'L_a'); col(Y, l => l.Le, [7.72, 8.78, 9.84, 10.91, 11.97, 13.04, 14.10, 15.16, 16.23, 17.29, 17.64], 0.012, 'L_e');
  col(Y, l => l.svp / 0.125, [7.74, 9.47, 11.21, 12.94, 14.68, 16.41, 18.14, 19.88, 21.61, 23.35, 23.92], 0.02, 'height of soil on the resisting length'); col(Y, l => 1 / l.po, [null, 11.4, 11.4, 11.8, 12.2, 12.8, 13.4, 14.1, 14.7, null, 31.1], 0.3, 'pullout');
});
test('GEC 11 (2009) Example E2: bearing resistance, with and without groundwater', () => {
  const at = zw => { const P = E1(); P.soil.f.zw = zw; const E = X.external(prep(P, Math.atan(9 / 40) * 180 / Math.PI)).C.max; return E; }, a = at(null), b = at(10);   // water 12 ft below the ground, the base 2 ft below it
  near(a.qn.q, 17.44, 0.03, 'q_n'); near(a.qr, 11.34, 0.02, 'q_r'); near(1 / a.rb, 1.73, 0.006, 'capacity / demand'); near(b.qn.Cw, 0.77, 0.005, 'C_w'); near(b.qn.q, 13.43, 0.06, 'q_n with water'); near(1 / b.rb, 1.33, 0.006, 'capacity / demand with water');
});

/* ---------- E3: 30 ft, steel strips 24 ft long, 2H:1V slope ---------- */
const E3 = () => make({ geom: { H: 30, L: 24 }, back: { type: 'infinite', beta: 26.56 }, load: { q: 0 }, soil: { r: { g: 125, phi: 34, Cu: 7 }, b: { g: 125, phi: 30, ges: 125 }, f: { g: 125, phi: 30, qn: 10.5 / 0.65, qs: 7.5 } }, rein: { cls: 'strip', steel: 'sm', zinc: 3.386, types: [Mo.rtype({ b: 1.969, t: 0.157, Fy: 65 })] }, layers: [2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3].map((n, i) => ({ z: 1.25 + 2.5 * i, n, k: 0 })) });
test('GEC 11 (2009) Example E3: external stability, 2H:1V slope', () => {
  const R = prep(E3(), 26.56), E = X.external(R), f = F(E); near(R.Kab, 0.537, 0.0006, 'K_ab');   // friction along the slope
  [['V1', 90, 1080], ['V3', 18, 288], ['F1V', 26.48, 635.44], ['F1H', 52.95, 741.35]].forEach(([id, v, m]) => { near(f(id).F, v, 0.06, id); near(f(id).M, m, 0.9, `moment of ${id}`); });
  [['min', 1.60, 2.35, 6.83], ['max', 1.35, 2.90, 10.19], ['crit', 1.07, 3.81, 9.02]].forEach(([k, s, e, sv]) => { const q = E.C[k]; near(1 / q.rs, s, 0.006, `sliding, ${k}`); near(q.e, e, 0.012, `e, ${k}`); near(q.sv, sv, 0.012, `bearing pressure, ${k}`); }); near(E.C.svc.sv, 7.16, 0.012, 'service pressure'); near(1 / E.C.max.rb, 1.03, 0.006, 'bearing');
});
test('GEC 11 (2009) Example E3: steel strips, Simplified Method', () => {
  const R = prep(E3()), r = I.internal(R), Y = r.layers, T = [6.46, 8.63, 10.58, 12.35, 13.96, 15.40, 16.59, 17.60, 18.98, 20.77, 22.56, 24.36]; near(0.75 * r.T[0].R, 9.75, 0.015, 'strength of a strip'); near(r.H1, 35.29, 0.01, 'H_1');
  col(Y, l => 5 * edge(R, r, l, r.fR) / T[l.i], T.map(() => 1), 0.005, 'tension per panel, average of the edges'); col(Y, l => 5 * l.Tr / T[l.i], T.map(() => 1), 0.013, 'tension at the layer, against the average of the edges');
  // F*: the 2009 manual measures its depth from the top of the wall, the 2023 manual (Example C2) from the point where the failure surface meets the slope, as the engine does: less resistance
  const old = Y.map(l => I.pull(R, Object.assign({}, r, { S1: 0 }), l, l.Le, 0.9, {})); Y.forEach((l, i) => assert.ok(l.Pr <= old[i].Pr + 1e-9));
  col(old, l => l.F, [1.917, 1.751, 1.586, 1.420, 1.254, 1.089, 0.923, 0.757, 0.675, 0.675, 0.675, 0.675], 0.001, 'F*');
  col(Y, l => l.Le, [13.41, 13.41, 13.41, 13.41, 13.41, 14.25, 15.75, 17.25, 18.75, 20.25, 21.75, 23.25], 0.011, 'L_e'); col(Y, (l, i) => 5 * old[i].Pr / l.n, [9.40, 10.76, 11.70, 12.23, 12.36, 12.70, 13.05, 12.76, 13.33, 15.50, 17.79, 20.24], 0.04, 'pullout resistance of a strip');
});

/* ---------- E4, E6, E7: 25.64 ft, bar mats 18 ft long, level, live load ---------- */
const ZE4 = [1.87, 4.37, 6.87, 9.37, 11.87, 14.37, 16.87, 19.37, 21.87, 24.37], NE4 = [4, 3, 4, 4, 4, 4, 4, 4, 4, 4], TE4 = [6.25, 8.36, 10.80, 12.77, 14.26, 15.23, 15.71, 16.03, 17.10, 19.05];
const E4 = o => make(Object.assign({ geom: { H: 25.64, L: 18 }, load: { q: 250 }, soil: { r: { g: 125, phi: 34 }, b: { g: 125, phi: 30 }, f: { g: 125, phi: 30, qn: 10.5 / 0.65, qs: 7.5 } },
  rein: { cls: 'grid', steel: 'sm', zinc: 3.386, types: [[4, 0.374, 6], [3, 0.374, 6], [4, 0.437, 12], [4, 0.437, 18]].map(([nL, D, St]) => Mo.rtype({ b: 12, nL, SL: 6, D, Dt: 0.374, St, Fy: 65 })) }, layers: ZE4.map((z, i) => ({ z, n: 1, k: i === 1 ? 1 : i < 4 ? 0 : i < 7 ? 2 : 3 })) }, o || {}));   // b = 12 in: the example gives the pullout per foot of width
test('GEC 11 (2009) Example E4: external stability, live load', () => {
  const R = prep(E4(), 0), E = X.external(R), f = F(E); near(R.Kab, 1 / 3, 1e-9, 'K_a with no wall friction');
  [['V1', 57.69, 519.21], ['V2', 4.5, 40.5], ['F1H', 13.68, 116.94], ['F2H', 2.13, 27.36]].forEach(([id, v, m]) => { near(f(id).F, v, 0.02, id); near(f(id).M, m, 0.15, `moment of ${id}`); });
  [['min', 2.08, 2.65, 4.92], ['max', 1.85, 2.87, 6.70], ['crit', 1.37, 3.87, 5.86]].forEach(([k, s, e, sv]) => { const q = E.C[k]; near(1 / q.rs, s, 0.008, `sliding, ${k}`); near(q.e, e, 0.012, `e, ${k}`); near(q.sv, sv, 0.012, `bearing pressure, ${k}`); }); near(E.C.svc.sv, 4.66, 0.012, 'service pressure');
});
const F4 = { EV: 1.35, EH: 1.35, LS: 1.35, ES: 1.35 };   // the 2009 manual puts the factor of the soil, 1.35, on the live load too
test('GEC 11 (2009) Example E4: bar mats, Simplified Method', () => {
  const R = prep(E4()), r = I.internal(R), Y = r.layers; assert.equal(r.phi.t, 0.65); near(0.65 * r.T[0].R / 4, 3.38, 0.02, 'strength of a W11 wire'); near(0.65 * r.T[2].R / 4, 4.84, 0.02, 'strength of a W15 wire');
  col(Y, l => 5 * edge(R, r, l, F4) / TE4[l.i], TE4.map(() => 1), 0.005, 'tension per panel, average of the edges'); col(Y, l => l.F, [1.188, 1.110, 1.033, 0.955, 0.438, 0.399, 0.360, 0.214, 0.208, 0.208], 0.002, 'F*'); col(Y, l => l.Le, [10.31, 10.31, 10.31, 10.31, 10.31, 11.24, 12.74, 14.24, 15.74, 17.24], 0.011, 'L_e');
  col(Y, l => 5 * l.Pr, [5.16, 11.25, 16.47, 20.75, 12.06, 14.50, 17.41, 13.27, 16.12, 19.66], 0.03, 'pullout resistance per foot of mat');
});
test('GEC 11 (2009) Example E6: impact on a barrier', () => {
  const P = E4(); P.ct.on = true; const R = prep(P), r = I.internal(R), S = Q.impact(R, r), Y = r.layers, T = [0, 1].map(i => 5 * edge(R, r, Y[i], F4)); near(T[0], 6.24, 0.03, 'tension, layer 1'); near(T[1], 8.375, 0.03, 'tension, layer 2');
  near(T[0] + 5 * S.layers[0].tr, 17.74, 0.03, 'rupture tension, layer 1'); near(T[1] + 5 * S.layers[1].tr, 11.38, 0.03, 'rupture tension, layer 2'); near(T[0] + 5 * S.layers[0].tp, 12.74, 0.03, 'pullout tension, layer 1');
  near(5 * S.layers[0].Pr, 20.72, 0.03, 'pullout resistance of the whole length, layer 1'); near(5 * S.layers[1].Pr, 31.84, 0.03, 'pullout resistance of the whole length, layer 2'); near(r.T[0].R / 4, 5.17, 0.04, 'strength of a wire');
  // the engine uses the factors 1.0 on the soil and 0.5 on the live load of GEC 11 (2023), so its own tension is lower
  assert.ok(5 * S.layers[0].T < T[0] && 5 * S.layers[1].T < T[1]);
  // the resistance factor of the example for the mats is 1.0; the engine uses 0.85 (bar mats on a rigid facing, as with the earthquake) unless 1.0 is entered
  near(5 * S.layers[0].Rr / (r.T[0].R), 0.85, 1e-9, 'resistance factor');
});
test('GEC 11 (2009) Example E7: earthquake', () => {
  const P = E4(); Object.assign(P.eq, { on: true, PGA: 0.206, S1: 0.177, site: 'B', ya: 0.5 }); const R = prep(P, 30, 1 / 3), r = I.internal(R), E = X.external(R), S = Q.seismic(R, r, E), s = S.steps, v = id => s.find(q => q.id === 'eq.' + id || q.id === id).value;
  near(v('a'), 1.0245, 0.0005, 'height factor, rock'); near(S.kh, 0.211, 0.0005, 'k_av'); near(Q.mo(30, 30, 0, 0.206), 0.4782, 0.0005, 'K_AE with k_max and friction 30 degrees'); near(0.5 * Q.mo(30, 30, 0, 0.206) * 0.125 * 25.64 ** 2, 19.65, 0.02, 'P_AE');
  near(v('W'), 57.68, 0.02, 'W'); near(0.5 * v('PIR'), 6.09, 0.02, 'half the inertia'); near(S.lim, 6.60, 0.01, 'eccentricity limit');
  // with the example's k_max in P_AE and its P_AE at half the height: combination of P_AE and half the inertia
  P.eq.PAE = 19.65; const Rb = prep(P, 30, 0.4782), Sb = Q.seismic(Rb, r, X.external(Rb)), c = Sb.C[0], cs = Math.cos(Math.PI / 6); near(c.H + 1.53 * (1 - cs), 24.64, 0.03, 'horizontal force'); near(c.V - 1.53 * 0.5, 67.52, 0.03, 'vertical force');   // the example leaves the live load part of the thrust horizontal, with no vertical part
  near(c.Mo + 1.53 * (1 - cs) * 12.82, 218.16 + 19.65 + 78.04, 0.4, 'overturning moment'); near(c.Mr - 1.53 * 0.5 * 18, 696.33, 0.4, 'resisting moment');
  const Wa = v('Wa') - Q.faceW(P); near(Wa, 18.49, 0.02, 'weight in front of the failure surface'); near(S.kh * Wa, 3.90, 0.01, 'its inertia');   // the engine adds the facing
  col(r.layers, (l, i) => 0.85 * l.t.R / (TE4[i] + 1.95), [2.14, 1.28, 1.38, 1.19, 1.56, 1.47, 1.43, 1.40, 1.32, 1.20], 0.012, 'rupture, equal shares of the inertia'); assert.equal(r.phi.tx, 0.85);
});

/* ---------- Caltrans BDP 11.2.5.3: 25.6 ft, welded wire mats 2.5 ft wide in every 5 ft, 18 ft long ---------- */
const ZC = [1.17, 1.85, 4.35, 6.85, 9.35, 11.85, 14.35, 16.85, 19.35, 21.85, 24.35], LOSS = 2 * 0.47 * (75 - (2 + (3.4 - 1.16) / 0.16)) / 1000;   // the engine's loss on a wire; the example's is 0.143 in (10 years of zinc, then 1.1 mil a year)
const CT = () => make({ geom: { H: 25.6, L: 18 }, load: { q: 240 }, soil: { r: { g: 120, phi: 34 }, b: { g: 120, phi: 30 }, f: { g: 120, phi: 30, qn: 10.5 / 0.65, qs: 7.5 } }, face: { t: 6, d: 3, As: 0.24, fc: 4, fy: 60, z1: 1.25, z2: 2.5 }, crit: { phiT: 0.8 },
  rein: { cls: 'grid', steel: 'sm', types: [[0.294, 6], [0.294, 12], [0.362, 18], [0.362, 24]].map(([D, St]) => Mo.rtype({ b: 30, nL: 4, SL: 6, D: D + LOSS, Dt: 0.294, St, Fy: 65 })) }, layers: ZC.map((z, i) => ({ z, n: 1, k: i < 3 ? 0 : i < 5 ? 1 : i < 8 ? 2 : 3 })) });   // F* with the transverse wire after corrosion, as the example has it
test('Caltrans BDP 11.2.5.3: external stability', () => {
  const E = X.external(prep(CT(), 0)), f = F(E), c = E.C.crit, m = E.C.max; [['V1', 55.3, 497.7], ['V2', 4.3, 38.7], ['F1H', 13.1, 111.8], ['F2H', 2.0, 25.6]].forEach(([id, v, M]) => { near(f(id).F, v, 0.06, id); near(f(id).M, M, id === 'F2H' ? 0.7 : 0.3, `moment of ${id}`); });
  near(c.H, 23.2, 0.1, 'sliding force'); near(1 / c.rs, 1.38, 0.01, 'sliding'); near(c.e, 3.8, 0.07, 'e'); near(E.lim, 6, 1e-9, 'e limit'); near(m.sv, 6.4, 0.05, 'bearing pressure'); near(1 / m.rb, 1.6, 0.05, 'bearing');
});
const TC = [0.63, 0.77, 1.76, 2.22, 2.59, 2.86, 3.04, 3.13, 3.12, 3.36, 3.71];
test('Caltrans BDP 11.2.5.3: welded wire mats, Simplified Method', () => {
  // Caltrans puts the live load factor, 1.75, on the live surcharge. FHWA (2009 and 2023) puts the factor of the soil, 1.35, on it, and so does the engine: its tension is lower, most in the top layers.
  const R = prep(CT()), r = I.internal(R), Y = r.layers, Tc = Y.map(l => I.tension(R, r, l, r.fR, { fLS: 1.75 }).T); col(Y, (l, i) => Tc[i] - l.Tr, Y.map(l => l.K * (1.75 - 1.35) * 0.24 * l.Sv), 1e-9, 'the difference is the live load factor only'); near(r.T[0].Ac, 0.272, 0.001, 'area of four W15 wires'); near(r.T[2].Ac, 4 * 0.1029, 0.001, 'area of four W20 wires');
  col(Y, l => l.Sv, [1.51, 1.59, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5], 1e-6, 'S_v'); col(Y, (l, i) => Tc[i], TC, 0.01, 'tension'); col(Y, l => l.Tp, [0.20, 0.32, 1.11, 1.61, 2.03, 2.35, 2.58, 2.71, 2.76, 3.01, 3.35], 0.01, 'tension for pullout');
  col(Y, (l, i) => l.Rr / Tc[i], [4.48, 3.66, 1.60, 1.27, 1.09, 1.49, 1.41, 1.37, 1.37, 1.27, 1.15], 0.012, 'rupture'); col(Y, l => 1 / l.po, [6.33, 6.00, 3.83, 1.92, 1.93, 1.29, 1.42, 1.62, 1.37, 1.52, 1.66], 0.02, 'pullout');
});
test('Caltrans BDP 11.2.5.4: panel', () => {
  const R = prep(CT()), r = I.internal(R), last = r.layers[10]; last.sh = I.tension(R, r, last, r.fR, { fLS: 1.75 }).T / last.Sv; const p = C.MSEFacing.panel(R, r); near(p.sig, 1.48, 0.006, 'pressure on the panel'); near(Math.abs(p.M1), 1.16, 0.006, 'moment at the anchors'); near(p.Mr, 0.9 * 3.4, 0.02, 'M_r'); near(p.sig * 1.25, 1.85, 0.01, 'shear');
  const dv = 3 - 0.24 * 60 / (0.85 * 4 * 12) / 2; near(dv, 2.82, 0.005, 'd - a/2'); near(p.Vr * dv / (0.72 * 6), 3.9, 0.06, 'V_r with d_v = d - a/2');   // AASHTO Art. 5.7.2.8 allows 0.72h = 4.32 in, which the engine uses
});
