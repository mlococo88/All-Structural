// Mass-concrete gravity wall (apps/retaining-wall/gravity.js) against published worked examples (GRAVV, 2026-12-23). Numbers and citations only.
//  A  Rischio, "Gravity Retaining Wall Design with a Worked Example" (rischio.io/blog/gravity-retaining-wall, 2026-10-30, updated 2026-12-09):
//     a 4 m mass concrete wall, Coulomb, factors of safety on service loads and again by AASHTO LRFD 10th Ed. Strength I.
//  B  Das & Sivakugan, Principles of Foundation Engineering, 9th Ed. SI (2019), Example 17.3, p. 713: gravity wall, Rankine. Inputs and
//     results as quoted at rischio.io/docs/examples/das-pfe9-17-3 (the book itself was not read).
//  C  ASDIP Structural Software, "Gravity Retaining Wall Example Using ASDIP RETAIN": the stem as plain concrete by ACI 318.
// Difference by convention, conservative here: the tool keeps a surcharge thrust horizontal (A leans it at δ, so part of it presses down).
// GRAVF (engineer, 2026-12-23): Strength I (min) factors the vertical part of the earth thrust by 1.50, as A does (0.90 before).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { ROOT, loadShared, test } from './harness.mjs';

const html = fs.readFileSync(path.join(ROOT, 'Retaining Wall Designer.html'), 'utf8');
const cut = html.slice(html.indexOf('function calcKa('), html.indexOf('// BAR SELECTION'));
const fn = vm.runInNewContext(`const toRad = d => d * Math.PI / 180;\n${cut}\n;({ calcKa, calcKaCoulomb, calcK0, calcKp, heqAASHTO })`);
const G = loadShared(path.join(ROOT, 'apps/retaining-wall/gravity.js')).RWGravity;
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`);
const m = 3.28084, KNM3 = 6.365881, KN = 68.5218, KPA = 20.8854, tan = d => Math.tan(d * Math.PI / 180);   // ft per m; pcf per kN/m³; lb/ft per kN/m; psf per kPa

const A0 = { eta: 1, phi_tau: 1, phi_ep: 0.5, phi_b: 0.55, base_fric: 'manual', delta_b: 32, ecc_limit: 'b3', qn_mode: 'manual', qR: 0.55 * 231.5 * KPA, ll_surcharge: true, heq_mode: 'manual', heq_dist: 0, heq: 10 / 19 * m, gamma_eq: 0, ct_enable: false };
const run = g => { const r = G.calc(Object.assign({ mode: 'ACI', use: 'new', Lh: 0, Df: 0, delta: 0, tens: 'code', muj: 0.6, loss: 0, fc: 3000, gsat: 130, gw: 62.4, beta: 0, q: 0, qa: 1e4, eccACI: 'b6', water: { on: false, d: 0 }, uplift: 'uniform', passive: false,
  kh: 0, kv: 0, deltaMO: 0, PD: 0, PL: 0, PS: 0, WL: 0, colPos: 'center', heelRelief: true, bar: null, a: A0 }, g), fn); assert.ok(!r.fatal, String(r.errors)); return r; };
const sum = (r, t, k) => r.base.L.filter(l => l.type === t).reduce((s, l) => s + l[k], 0) / KN;
const RI = { H: 4 * m, bt: 0.5 * m, xf: 1.4 * m, xb: 0, tf: 0.5 * m * 12, Lt: 0.5 * m, gc: 22.8 * KNM3, gs: 19 * KNM3, phi: 30, ep: 'coulomb', delta: 15, mu: tan(32) };

test('A, service loads: K_a, thrust, weights and moments as published', () => {
  const r = run({ ...RI, q: 10 * KPA }), W = r.base.L.filter(l => l.type === 'DC');
  near(r.base.K, 0.3014, 5e-5, 'K_a'); near(sum(r, 'EHh', 'H'), 44.25, 0.01, 'P_a,h'); near(sum(r, 'EHv', 'V'), 11.86, 0.01, 'P_a,v');
  near(sum(r, 'ESh', 'H'), 12.06, 0.01, 'surcharge thrust, whole'); near(sum(r, 'DC', 'V'), 123.12, 0.01, 'weight');
  near(W.reduce((s, l) => s + l.V * l.x, 0) / KN / m, 85.79 + 80.07 + 32.83, 0.02, 'moment of the weights');
});
test('A, service loads: sliding 1.54, moments 2.85, e 0.097 m, 71.48 / 43.60 kPa with the surcharge leaned at δ; the tool: 1.50, 2.73, 0.133 m', () => {
  const r = run({ ...RI, q: 10 * KPA }), c = r.st.svc, Ps = sum(r, 'ESh', 'H'), h = Ps * Math.cos(Math.PI / 12), v = Ps * Math.sin(Math.PI / 12);
  const V = c.V / KN + v, H = c.H / KN - Ps + h, Mr = c.Mv / KN / m + v * 2.4, Mo = c.Mo / KN / m - (Ps - h) * 2, e = 1.2 - (Mr - Mo) / V;
  near(V, 138.10, 0.02, 'ΣV'); near(H, 55.90, 0.01, 'ΣH'); near(V * tan(32) / H, 1.54, 0.005, 'FS sliding'); near(Mr / Mo, 2.85, 0.005, 'moments'); near(e, 0.097, 5e-4, 'e');
  near(V / 2.4 * (1 + 6 * e / 2.4), 71.48, 0.05, 'toe'); near(V / 2.4 * (1 - 6 * e / 2.4), 43.60, 0.05, 'heel');
  near(r.st.FSL, 1.4978, 1e-3, 'tool FS sliding'); near(r.st.FOT, 2.7327, 1e-3, 'tool FS overturning'); near(r.st.e / m, 0.1330, 5e-4, 'tool e');
});
test('A, AASHTO Strength I: ratio 0.97, e 0.414 m, 85.30 kPa with the published conventions; the tool: 0.919, 0.494 m; crest 0.70 m: 1.02 and 0.97', () => {
  const r = run({ ...RI, mode: 'AASHTO' }), S = r.lr, c = S.mn, Ps = sum(r, 'LSh', 'H'), h = Ps * Math.cos(Math.PI / 12), v = Ps * Math.sin(Math.PI / 12);
  const dV = 1.75 * v, V = c.V / KN + dV, H = c.H / KN - 1.75 * (Ps - h), e = 1.2 - (c.Mv / KN / m + dV * 2.4 - (c.Mo / KN / m - 1.75 * (Ps - h) * 2)) / V;
  near(V, 134.06, 0.02, 'ΣV'); near(H, 86.76, 0.02, 'ΣH'); near(V * tan(32) / H, 0.97, 0.005, 'ratio'); near(e, 0.414, 1e-3, 'e'); near(V / (2.4 - 2 * e), 85.30, 0.1, 'q');
  near(S.Rs / c.H, 0.9186, 1e-3, 'tool ratio'); near(S.e / m, 0.4939, 1e-3, 'tool e'); assert.ok(!r.checks.sliding.ok);
  const w = run({ ...RI, bt: 0.7 * m, xf: 1.2 * m, mode: 'AASHTO' }), d = w.lr.mn;
  near((d.V / KN + 1.75 * v) * tan(32) / (d.H / KN - 1.75 * (Ps - h)), 1.02, 0.005, 'crest 0.70 m'); near(w.lr.Rs / d.H, 0.9699, 1e-3, 'tool, crest 0.70 m');
});
test('B, Das Example 17.3: FS overturning 3.04, q 174.24 and 42.86 kPa', () => {
  const xb = 5.7 * tan(15), r = run({ H: 6.5 * m, bt: 0.6 * m, xb: xb * m, xf: (1.8 - xb) * m, tf: 0.8 * m * 12, Lt: 0.8 * m, Lh: 0.3 * m, gc: 23.58 * KNM3, gs: 18.5 * KNM3, phi: 32, ep: 'rankine', mu: tan(24) });
  near(r.st.FOT, 3.04, 0.005, 'FS'); near(r.st.q.qf / KPA, 174.24, 0.2, 'q max'); near(r.st.q.qb / KPA, 42.86, 0.1, 'q min');
  near(r.st.FSL, 1.41, 0.005, 'sliding on friction alone (as solved at rischio.io; the book adds adhesion and passive)');
});
test('C, ASDIP stem as plain concrete: φM_n 142.0 kip-ft, φV_n 37.9 kip, V_u 2.7 kip, ratios 0.04 and 0.07', () => {
  // the stem above its footing: 8 ft, 1 ft top, 6 ft base; backfill 7.5 ft: the wall is modelled to the backfill level, the 0.5 ft cap as a load
  const t = 0.5 * 2.5 / 8, r = run({ H: 7.5, bt: 1 + 2 * t, xf: 7.5 * 2.5 / 8, xb: 7.5 * 2.5 / 8, tf: 0, Lt: 0, gc: 150, gs: 120, phi: 28, ep: 'coulomb', delta: 14, mu: 0.5, PD: 0.5 * (1 + t) * 150, water: { on: true, d: 3.5 } });
  near(r.base.K * Math.cos(r.base.inc * Math.PI / 180) * 120 * 7.5 * 1.6, 581.1, 0.5, 'active pressure at the stem base, factored');
  const o = r.rows.find(q => q.i === 0 && q.k === '1.2D + 1.6H'), Mn = r.pc.Ft * o.Sm / 12000, Vn = r.pc.Fv * 12 * o.b * 12 / 1000;
  near(Mn, 142.0, 0.05, 'φM_n'); near(Vn, 37.9, 0.05, 'φV_n'); near(o.H / 1000, 2.7, 0.05, 'V_u'); near(o.dV, 0.07, 0.005, 'shear ratio'); near(o.Mo / 1000 / Mn, 0.04, 0.005, 'lateral moment ratio');
});
