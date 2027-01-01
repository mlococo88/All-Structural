// The drilled shaft engine (apps/drilled-shaft/engine) against the worked examples of the FHWA drilled shaft manuals:
//   FHWA-NHI-18-024 (GEC 10, 2018): Examples 10-1 to 10-6 (sand over clay, rock socket, settlement), the lateral example of Sec. 9.3.3.3.4 (4 ft shaft in
//     stiff clay), the section of Chapter 12, and the bridge pier of Appendix A (8 ft shaft, 201 ft deep, 38 ft of scour);
//   FHWA-NHI-10-016 (GEC 10, 2010): Examples 13-1 to 13-4.
// Only the inputs and the results are used here. The manuals round the friction angle to whole degrees, and the 2018 manual works alpha from another
// equation than AASHTO: where a test enters such a value, it says so.
import assert from 'node:assert/strict';
import { test, loadShared } from './harness.mjs';

const A = '../apps/drilled-shaft/engine/', W = loadShared('steps.js', 'py-engine.js', ...['model', 'soil', 'axial', 'section', 'settle', 'group', 'lateral', 'struct', 'run'].map(f => A + f + '.js')), M = W.DSModel, SO = W.DSSoil, AX = W.DSAxial, ST = W.DSSettle, SE = W.DSSection, LA = W.DSLateral;
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs published ${b}`), pct = (a, b, t, m) => near(a, b, Math.abs(b) * t / 100, m);
const make = (o, layers, loads) => { const P = M.defaults(); Object.keys(o).forEach(k => { if (P[k] && typeof P[k] === 'object') Object.assign(P[k], o[k]); else P[k] = o[k]; }); P.layers = layers.map(l => M.layer(l)); if (loads) P.loads = loads.map(l => M.loadRow(l)); return M.normalize(P); };
const axial = P => { const R = SO.prep(P); return { R, a: AX.axial(R) }; };

test('GEC 10 (2010) Example 13-1: side resistance of sand', () => {
  /* fine sand, depth 36.5 ft, 120 pcf, water at 15 ft, N60 = 27, N1_60 = 23 (phi 40) */
  const P = make({ geom: { D: 5, L: 73, zw: 15 } }, [{ type: 'sand', g: 120, N: 27, phi: 40 }]), R = SO.prep(P); near(R.sv(36.5) * 1000, 3038, 2, 'effective stress'); const s = { la: P.layers[0], zm: 36.5 }; P.geom.L = 73; const pf = SO.profile(R, 'str').S.find(q => q.z1 < 36.5 && q.z2 > 36.5);
  const one = make({ geom: { D: 5, L: 1, stick: -36, zw: 15 } }, [{ type: 'sand', g: 120, N: 27, phi: 40 }]), q = SO.profile(SO.prep(one), 'str').S[0]; near(q.zm, 36.5, 1e-9, 'a 1 ft slice at 36.5 ft'); near(q.beta, 0.52, 0.006, 'beta'); near(q.f * 1000, 1580, 16, 'unit side resistance'); assert.ok(pf && s);
  const N1 = SO.CN(3.038) * 27; near(N1, 23, 0.5, 'N1_60'); near(SO.phiOf(N1), 40, 0.5, 'friction angle');
});
test('GEC 10 (2010) Example 13-2: side resistance of clay', () => {
  /* 5 ft shaft; S_u from 1,670 psf at the top to 2,987 psf at 50 ft: nine 5 ft slices below the top 5 ft */
  const L = []; for (let i = 0; i < 10; i++) L.push({ type: 'clay', top: 5 * i, g: 120, su: (1670 + (2987 - 1670) * (5 * i + 2.5) / 50) / 1000 }); const { a } = axial(make({ geom: { D: 5, L: 50, zw: null } }, L)); near(a.str.S[1].al, 0.55, 1e-9, 'alpha'); pct(a.str.sum.Rs, 930.9, 1, 'R_s'); assert.equal(a.str.S[0].Rn, 0);
});
test('GEC 10 (2010) Example 13-3: a socket in rock', () => {
  const P = make({ geom: { D: 2, L: 7.5, zw: null }, conc: { fc: 4 } }, [{ type: 'rock', g: 150, qu: 870 * 0.144 }]), { a } = axial(P); pct(a.str.S[0].f * 1000, 16279, 0.2, 'unit side resistance (p_a 2,116 psf there, 2.12 ksf here)'); pct(a.str.sum.Rs, 767.1, 0.2, 'R_s'); pct(a.str.T.q * 1000, 313200, 0.01, 'unit tip resistance'); pct(a.str.sum.Rp, 983.9, 0.02, 'R_p');
});
test('GEC 10 (2010) Example 13-4: a shaft in silty sand and gravel, and its settlement', () => {
  const s = (top, N, phi, g, type, silty) => ({ top, N, phi, g, type, silty: !!silty }), P = make({ geom: { D: 5, L: 45, zw: 22 }, bars: { n: 20 } }, [s(0, 15, 41, 112, 'sand', 1), s(7.5, 21, 40, 115, 'sand', 1), s(18, 45, 43, 120, 'gravel'), s(22, 52, 42, 125, 'gravel'), s(45, 48, 42, 125, 'gravel')], [{ ls: 'str', P: 1000 }, { ls: 'svc', P: 765 }]), { R, a } = axial(P);
  [68.4, 269.2, 147.4, 1037.7].forEach((v, i) => pct(a.str.S[i].Rn, v, 1.5, `side resistance, layer ${i + 1}`)); pct(a.str.sum.Rs, 1523, 0.8, 'R_s'); pct(a.str.sum.Rp, 1131, 0.1, 'R_p'); pct(a.str.sum.fR, 1403, 0.8, 'factored resistance');
  const q = ST.settle(R, a).simple; pct(q.F, 2326, 0.6, 'failure threshold'); pct(q.W, 104, 1.5, 'weight'); near(q.s, 0.18, 0.006, 'settlement at 765 kip'); P.crit.sMax = 1.5; pct(ST.settle(R, a).simple.Rl, 1756, 0.8, 'load at 1.5 in');
});
test('GEC 10 (2018) Examples 10-1 to 10-3, 10-5, 10-6: sand over clay, and its settlement', () => {
  /* alpha 0.44 is entered: the manual works it from its own equation (AASHTO: 0.55) */
  const P = make({ geom: { D: 5, L: 60, zw: 15 } }, [{ type: 'sand', g: 115, N: 9, phi: 38, silty: true }, { type: 'sand', top: 15, g: 125, N: 27, phi: 41 }, { type: 'clay', top: 33, g: 125, su: 2.571, al: 0.44 }], [{ ls: 'str', P: 800 }, { ls: 'svc', P: 575 }]), { R, a } = axial(P), S = a.str.S;
  pct(S[0].f * 1000, 837, 1.5, 'unit side resistance, layer 1'); pct(S[2].f * 1000, 1131, 0.1, 'unit side resistance, layer 3'); pct(S[2].Rn, 479.7, 0.1, 'R_s, layer 3'); pct(a.str.sum.Rp, 453.6, 0.2, 'R_p'); pct(S[0].Rn, 197.2, 1.5, 'R_s, layer 1');
  const P2 = M.copy(P); P2.layers[0].phi = null; assert.ok(Math.abs(AX.axial(SO.prep(P2)).str.S[0].Rn / 197.2 - 1) < 0.05, 'with the friction angle from N1_60');
  const q = ST.settle(R, a).simple; assert.equal(q.x < 0.4, true); pct(q.W, 121.6, 0.5, 'weight');
});
test('GEC 10 (2018) Example 10-4: a 6 ft socket in rock', () => {
  const { a } = axial(make({ geom: { D: 6, L: 10, zw: null }, conc: { fc: 4 } }, [{ type: 'rock', g: 150, qu: 360 }])); near(a.str.S[0].f, 27.6, 0.06, 'unit side resistance'); pct(a.str.sum.Rs, 5202, 0.2, 'R_s'); pct(a.str.sum.Rp, 25447, 0.01, 'R_p'); pct(a.str.sum.fRp, 12723, 0.01, 'factored R_p');
});

/* ---------- Appendix A: Pier 2. Depths from the mudline; the friction angles, strengths and alpha of Tables A-3 and A-4 ---------- */
const PIER = o => make(Object.assign({ geom: { D: 8, L: 201, stick: 0, zw: 0, scour: 38, scourX: 0, skip: 0 }, conc: { fc: 4, wc: Math.sqrt(4000 / (120000 * Math.pow(4, 0.33))) }, bars: { n: 40, size: 14, fy: 60, cover: 6 }, tie: { size: 8, s: 6, fy: 60 } }, o),
  [{ type: 'sand', g: 125, N: 17, phi: 41, k: 125, silty: false }, { type: 'sand', top: 25, g: 125, N: 75, phi: 44, k: 125 }, { type: 'sand', top: 65, g: 120, N: 30, phi: 40, k: 60 }, { type: 'clay', top: 85, g: 110, su: 2.057, al: 976 / 2057, e50: 0.005 }, { type: 'sand', top: 100, g: 120, N: 36, phi: 40, k: 60 }, { type: 'clay', top: 110, g: 110, su: 2.523, al: 1116 / 2523, e50: 0.005 }, { type: 'sand', top: 190.5, g: 120, N: 41, phi: 39, k: 120 }],
  [{ name: 'Strength I', ls: 'str', P: 3389, V: 38.213, M: 1701.4 }, { name: 'Service I', ls: 'svc', P: 1836.42, V: 64.68, M: 2666.11 }, { name: 'Extreme Event I', ls: 'ext', P: 2823, V: 173.96, M: 7849.79 }]);
test('GEC 10 (2018) Appendix A: axial resistance with 38 ft of scour, and with none', () => {
  const P0 = PIER(), { R, a } = axial(P0), s = a.str.S, by = j => s.filter(q => q.j === j).reduce((t, q) => t + q.Rn, 0);
  /* layer 2: the manual takes beta at the middle of the whole layer (45 ft), the app at the middle of the 27 ft that remain below the scour (51.5 ft), which gives less */
  const la = P0.layers[1], sp = 2.12 * 0.47 * Math.pow(la.N, 0.6), sn = Math.sin(44 * Math.PI / 180), b45 = (1 - sn) * Math.pow(sp / R.sv(45), sn) * Math.tan(44 * Math.PI / 180); near(b45, 0.87, 0.01, 'beta at 45 ft'); pct(b45 * (R.sv(51.5) - R.sv(38)) * Math.PI * 8 * 27, 496.1, 1, 'side resistance of layer 2 with it'); assert.ok(by(1) < 496.1 && by(1) > 440);
  /* layer 7: the blow count gives a preconsolidation stress below the effective stress; the manual then takes OCR = 1 (beta 0.30), the app keeps the AASHTO equation as it is, which gives less */
  const s39 = Math.sin(39 * Math.PI / 180), b7 = (1 - s39) * Math.tan(39 * Math.PI / 180), f7 = b7 * (R.sv(195.75) - R.sv(38)) * Math.PI * 8 * 10.5; near(b7, 0.30, 0.005, 'beta with OCR = 1'); pct(f7, 654.8, 1, 'side resistance of layer 7 with it'); assert.ok(by(6) < f7 && by(6) > 580);
  [[2, 470.7, 3], [3, 368.1, 0.3], [4, 354.9, 3], [5, 2258.4, 0.3]].forEach(([j, v, t]) => pct(by(j), v, t, `side resistance, layer ${j + 1}`)); pct(a.str.sum.Rp, 2473, 0.1, 'R_p'); pct(a.str.sum.fR + 0.55 * (496.1 - by(1) + 654.8 - by(6)), 3506, 1, 'factored resistance, Strength I'); /* Table A-5 lists 524.8 kip for layer 1 but leaves it out of its sum (the other four layers add up to its 4,832 kip) */
  const ex = j => a.ext.S.filter(q => q.j === j).reduce((t, q) => t + q.Rn, 0); [[0, 524.8], [1, 2449.7], [2, 964.8], [4, 574.5]].forEach(([j, v]) => pct(ex(j), v, 0.5, `no scour, layer ${j + 1}`)); pct(a.ext.sum.fR - ex(0) + 843.2 - ex(6), 9932, 0.3, 'factored resistance, Extreme Event I, without layer 1');
  near(R.sv(45) * 1000, 2817, 2, 'effective stress at the middle of layer 2'); near(1000 * (R.sv(51.5) - R.sv(38)), 845, 2, 'and after scour');
});
test('GEC 10 (2018) Appendix A: pushover analyses, Tables A-7 and A-8', () => {
  /* elastic shaft, E = 4,000 ksi; the top 38 ft above the scoured ground, the axial load 1,836 kip (Strength I) and 2,810 kip (Extreme Event I) */
  const P = PIER(), R = SO.prep(P); near(SE.Ec(P.conc), 4000, 0.01, 'E'); [[0.25, 0.175], [0.5, 0.35], [1, 0.702], [1.5, 1.056]].forEach(([f, y]) => { const q = LA.solve(R, { P: 1836.42, V: 38.213, M: 20416.484 / 12 }, 'str', 1, f, true); assert.ok(q.ok); pct(q.y0, y, 2.5, `Strength I, load x ${f}`); });
  [[0.25, 0.095], [0.5, 0.191], [1, 0.396], [1.25, 0.512]].forEach(([f, y]) => { const q = LA.solve(R, { P: 2810.26, V: 173.96, M: 94197.526 / 12 }, 'ext', 1, f, true); assert.ok(q.ok); pct(q.y0, y, 4, `Extreme Event I, load x ${f}`); });
});
test('GEC 10 (2018) Appendix A: moments, shears and the strength of the 96 in section', () => {
  const P = PIER(), R = SO.prep(P), z = SE.zones(P)[0], S = SE.strength(P, z); pct(S.P0, 29703, 0.05, 'P_o'); pct(0.75 * S.Pmax, 18936.8, 0.05, 'P_r');
  /* the manual's run takes the bending stiffness of the section without the axial load (a shear of 425.6 kip, 22.1 ft down); the app takes it with the axial load, which
     is stiffer. Table A-9 is checked with the stiffness at no axial load */
  const cv = SE.curvature, l = { P: 2823, V: 173.96, M: 94197.526 / 12 }, own = LA.solve(R, l, 'ext', 1, 1, false); let x; SE.curvature = (q, zo) => cv(q, zo, 0); try { const P2 = PIER(); P2.geom.skip = 0.5; x = LA.solve(SO.prep(P2), l, 'ext', 1, 1, false); } finally { SE.curvature = cv; }
  assert.ok(x.ok && own.ok); pct(x.Mmax, 8966, 0.5, 'M_max, Extreme Event I'); near(x.xM, 8, 0.1, 'its depth'); pct(x.Vmax, 425.6, 1.5, 'V_max'); near(x.xV, 22.1, 1, 'its depth'); pct(own.Mmax, 8966, 0.5, 'M_max with the axial load'); assert.ok(own.Vmax < x.Vmax);
  /* the interaction curve of Fig. A-11: both loads are inside */
  const r = W.DSRun.run(P); assert.equal(r.checks.find(c => c.id === 'rc.b').st, 'pass'); assert.equal(r.checks.find(c => c.id === 'rc.v').st, 'pass');
});
test('GEC 10 (2018) Chapter 12: a 60 in section', () => {
  /* 18 #11 of Grade 80, 6 in of cover, f'c 4 ksi: P 3,400 kip and M 4,400 kip-ft are inside; clear distance 6.7 in; d_v 40.4 in */
  const P = make({ bars: { n: 18, size: 11, cover: 6, fy: 80 }, tie: { size: 5, s: 6, fy: 80 } }, [{ type: 'clay' }]), z = SE.zones(P)[0], S = SE.strength(P, z), m = SE.Mr(S, 3400, false).M / 12; assert.ok(m > 4400 && m < 5600, String(m)); near(Math.PI * z.Dr / 18 - z.db, 6.7, 0.05, 'clear distance'); const v = W.DSStruct.shear(P, z, 0, 0, 247); near(v.dv, 40.4, 0.1, 'd_v'); near(0.0632 * 2 * 60 * v.dv, 306, 1, 'V_c of the simplified procedure');
});
test('GEC 10 (2018) Sec. 9.3.3.3.4: a 4 ft shaft in stiff clay under lateral load', () => {
  /* S_u 15 psi, 0.07 pci, eps50 0.005; 40 kip and 800 kip-ft factored, 25 and 500 in service; 12 #11, 3 in of cover, f'c 4.5 ksi */
  const go = L => SO.prep(make({ geom: { D: 4, L, zw: null }, conc: { fc: 4.5, wc: Math.sqrt(4000 / (120000 * Math.pow(4.5, 0.33))) }, bars: { n: 12, size: 11, fy: 60, cover: 3 } }, [{ type: 'clay', g: 0.07 * 1728, su: 2.16, e50: 0.005 }])), F = { P: 0, V: 40, M: 800 }, V = { P: 0, V: 25, M: 500 }, R = go(20);
  pct(LA.solve(R, F, 'str', 1, 1, true).Mmax, 873, 0.5, 'largest moment, 20 ft, elastic'); pct(LA.solve(go(25), F, 'str', 1, 1, true).Mmax, 885, 0.5, 'largest moment, 25 ft, elastic'); const n = LA.solve(R, F, 'str', 1, 1, false), s = LA.solve(R, V, 'svc', 1, 1, false); pct(n.Mmax, 865, 0.5, 'largest moment, cracked'); near(n.y0, 0.45, 0.02, 'deflection, cracked (Fig. 9-23)'); near(s.y0, 0.13, 0.015, 'service deflection, cracked'); near(LA.solve(R, V, 'svc', 1, 1, true).y0, 0.07, 0.005, 'service deflection, elastic');
  /* 15 ft is marginal at 60 kip and 1,200 kip-ft (beyond 10 % of the diameter), 20 ft is stable */
  assert.ok(LA.solve(go(15), F, 'str', 1, 1.5, true).y0 > 4.8); assert.ok(LA.solve(R, F, 'str', 1, 1.5, true).y0 < 2); const P = go(20).P, c = SE.curvature(P, SE.zones(P)[0], 0); pct(c.Mmax / 12, 1791, 2, 'moment resistance (Fig. 9-24)'); near(c.EI(600 * 12) / 1e6, 240, 8, 'cracked stiffness, 10^6 kip-in2 (Fig. 9-25)'); near(c.Mcr / 12, 460, 10, 'cracking moment (Fig. 9-25)');
});
