// Mass-concrete gravity wall (apps/retaining-wall/gravity.js, GRAV 2026-12-22): hand-worked check cases, an independent trial-wedge
// search for the Coulomb and Mononobe-Okabe thrusts, equilibrium, and the input errors. The page's own coefficient functions are read
// from "Retaining Wall Designer.html". The comparison with the cantilever calculation is in tests/smoke/retaining-wall-gravity.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { ROOT, loadShared, test } from './harness.mjs';

const html = fs.readFileSync(path.join(ROOT, 'Retaining Wall Designer.html'), 'utf8');
const cut = html.slice(html.indexOf('function calcKa('), html.indexOf('// BAR SELECTION'));
const fn = vm.runInNewContext(`const toRad = d => d * Math.PI / 180;\n${cut}\n;({ calcKa, calcKaCoulomb, calcK0, calcKp, heqAASHTO })`);
const G = loadShared(path.join(ROOT, 'apps/retaining-wall/gravity.js')).RWGravity;
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m || ''} ${a} vs ${b}`);
const rad = d => d * Math.PI / 180;

const A0 = { eta: 1, phi_tau: 1, phi_ep: 0.5, phi_b: 0.55, base_fric: 'full', ecc_limit: 'b3', qn_mode: 'manual', qR: 6000, ll_surcharge: false, heq_mode: 'auto', heq_dist: 0, heq: 2, gamma_eq: 0, ct_enable: false };
// H 10 ft, top 2 ft, back batter 4 ft, no footing: B = 6 ft; f'c 3000, 150 pcf; soil 120 pcf, φ 30°
const g0 = o => Object.assign({ mode: 'ACI', use: 'new', H: 10, bt: 2, xf: 0, xb: 4, tf: 0, Lt: 0, Lh: 0, Df: 0, ep: 'rankine', delta: 0, tens: 'code', muj: 0.6, loss: 0, fc: 3000, gc: 150, gs: 120, gsat: 130, gw: 62.4,
  phi: 30, beta: 0, q: 0, qa: 4000, mu: 0.5, eccACI: 'b6', water: { on: false, d: 0 }, uplift: 'uniform', passive: false, kh: 0, kv: 0, deltaMO: 0, PD: 0, PL: 0, PS: 0, WL: 0, colPos: 'center', heelRelief: true, bar: null, a: { ...A0 } }, o);

test('ACI / IBC check case: weights, thrust, FS, bearing by hand', () => {
  const r = G.calc(g0(), fn), S = r.st;
  // body 150(2 + 6)/2(10) = 6000 lb; soil 120(4)(10)/2 = 2400 lb at x = 2 + 2(4)/3 = 4.6667; P = 0.5(1/3)(120)(100) = 2000 lb at 3.333
  near(S.svc.V, 8400, 1e-6); near(S.svc.H, 2000, 1e-6);
  const Mr = 3000 * 1 + 3000 * (2 + 4 / 3) + 2400 * (2 + 8 / 3);   // 3000 + 10000 + 11200 = 24200
  near(S.Ms, Mr, 1e-6); near(S.Mo, 6666.667, 0.01); near(S.FOT, 3.63, 0.001); near(S.FSL, 2.1, 1e-6);
  near(S.svc.xR, (24200 - 6666.667) / 8400, 1e-6); near(S.e, 0.91270, 1e-4); near(S.q.max, 1400 * (1 + 0.91270), 0.5);
});
test('AASHTO check case: Strength I minimum and maximum by hand', () => {
  const r = G.calc(g0({ mode: 'AASHTO' }), fn), S = r.lr;
  const Vn = 0.9 * 6000 + 2400, Mn = 0.9 * 13000 + 11200, Mo = 1.5 * 20000 / 3;   // 7800; 22900; 10000
  near(S.mn.V, Vn, 1e-6); near(S.mn.H, 3000, 1e-6); near(S.Rs, Vn * Math.tan(rad(30)), 1e-6); near(S.e, 3 - (Mn - Mo) / Vn, 1e-6);
  const Vx = 1.25 * 6000 + 1.35 * 2400, xx = (1.25 * 13000 + 1.35 * 11200 - Mo) / Vx; near(S.qx.q, Vx / (2 * xx), 1e-6);
});
test('GRAVF: Strength I (min) factors the vertical part of the thrust as the horizontal, by hand', () => {
  // top 2 ft, front batter 3 ft, vertical back, B 5 ft; Coulomb δ 15°: K_a 0.30142, P 1808.5 lb, P_h 1746.9 at 3.333 ft, P_v 468.07 at 5 ft; body 5250 lb, M 16500
  const o = { mode: 'AASHTO', xf: 3, xb: 0, ep: 'coulomb', delta: 15 }, S = G.calc(g0(o), fn).lr, V = 0.9 * 5250 + 1.5 * 468.0742;
  near(S.mn.V, V, 0.01); near(S.mn.H / S.Rs, 1.5 * 1746.8767 / (V * Math.tan(rad(30))), 1e-5); near(S.e, 2.5 - (0.9 * 16500 + 1.5 * 468.0742 * 5 - 1.5 * 1746.8767 * 10 / 3) / V, 1e-4);
  near(G.calc(g0({ ...o, ep: 'atrest', beta: 10 }), fn).lr.Fn.EHv, 1.35, 1e-12);
});
test('Sections: ACI Ch. 14 strengths and the governing tension by hand', () => {
  const r = G.calc(g0(), fn); near(r.pc.Ft, 0.6 * 5 * Math.sqrt(3000), 1e-9); near(r.pc.Fv, 0.6 * 4 / 3 * Math.sqrt(3000), 1e-9);
  const o = r.rows.find(q => q.i === 0 && q.k === '0.9D + 1.6H'), V = 0.9 * 8400, M = V * (3 - (0.9 * 24200 - 1.6 * 6666.6667) / V) * 12, h = 72;
  near(o.V, V, 1e-6); near(o.M, M, 0.01); near(o.ft, M / (12 * h * h / 6) - V / (12 * h), 1e-6);
  near(o.sl, 1 - (240 / (32 * 72)) ** 2, 1e-12);
});
test('No tension: triangular block balances the axial load and the moment', () => {
  const r = G.calc(g0({ tens: 'none', H: 14 }), fn), o = r.rows.find(q => q.q.ok && !q.q.full); assert.ok(o, 'a partly cracked section');
  near(o.fcmax * 12 * o.q.len * 12 / 2, o.V, 1e-6); near(o.q.len / 3, o.b / 2 - Math.abs(o.e), 1e-9); assert.equal(r.checks.secT, undefined);
});
/* greatest thrust over trial wedges behind a plane at w from vertical (soil above it), with seismic coefficients */
function wedge(gs, H, phi, delta, beta, w, kh = 0, kv = 0) {
  let best = 0; const xb = H * Math.tan(rad(w));   // heel of the plane at (xb, 0), top at (0, H)
  for (let a = beta + 0.02; a < 89.9; a += 0.02) { const t = Math.tan(rad(a)), x = (H + xb * t) / (t - Math.tan(rad(beta)));   // slip plane from (xb, 0) meets the ground y = H + x tan β
    if (!(x > 0)) continue; const y = H + x * Math.tan(rad(beta)), tri = Math.abs((x - xb) * (H - 0) - (0 - xb) * (y - 0)) / 2;
    const W = gs * tri * (1 - kv), Q = gs * tri * kh, al = rad(a - phi), i = rad(delta + w);   // reaction R on the slip plane at (a − φ) from vertical
    // ΣH: P cos i = Q + R sin al ; ΣV: P sin i + R cos al = W
    const P = (Q * Math.cos(al) + W * Math.sin(al)) / (Math.cos(i) * Math.cos(al) + Math.sin(i) * Math.sin(al)); if (P > best) best = P; }
  return best;
}
test('Coulomb thrust on the wall back equals the greatest trial wedge', () => {
  for (const [xb, delta, beta] of [[0, 20, 0], [2, 20, 0], [3, 15, 10]]) {
    const r = G.calc(g0({ ep: 'coulomb', xb, delta, beta }), fn); near(r.base.P / wedge(120, 10, 30, delta, beta, r.base.w), 1, 2e-4, `xb ${xb}`);
    assert.ok(!r.base.L.some(l => l.type === 'EV'), 'no separate soil weight');
  }
});
test('Mononobe-Okabe thrust on the wall back equals the greatest trial wedge', () => {
  const r = G.calc(g0({ ep: 'coulomb', xb: 2, delta: 15, beta: 5, kh: 0.15, kv: 0.05 }), fn);
  near(r.base.S.PAE / wedge(120, 10, 30, 15, 5, r.base.w, 0.15, 0.05), 1, 2e-4);
});
test('Water: buoyant earth pressure, saturated soil weight and uplift by hand', () => {
  const r = G.calc(g0({ water: { on: true, d: 4 } }), fn), L = t => r.base.L.filter(l => l.type === t).reduce((s, l) => s + l.V + l.H, 0);   // hw 6 ft
  near(L('EHh'), (0.5 * 120 * 16 + 120 * 4 * 6 + 0.5 * 67.6 * 36) / 3, 1e-6); near(L('WAh'), 0.5 * 62.4 * 36, 1e-6); near(L('WAu'), -62.4 * 36, 1e-6);
  // soil on the back is 4 ft wide at the top, 2.4 ft at the water level, 0 at the base: dry (4 + 2.4)/2(4) = 12.8 ft², wet 2.4(6)/2 = 7.2 ft²
  near(L('EV'), 120 * 12.8 + 130 * 7.2, 1e-6);
});
test('Footing projections: the toe by hand, and every combination in equilibrium', () => {
  const g = g0({ tf: 24, Lt: 1.5, Lh: 1, H: 10, xb: 3, qa: 6000 }), r = G.calc(g, fn), t = r.ftg.toe.out[0], q = t.q, s = 1.5;
  near(r.ftg.h, 22, 0); assert.ok(q.full);
  const q1 = q.qf + (q.qb - q.qf) * s / r.G.B; near(t.Mu, q1 * s * s / 2 + (q.qf - q1) * s * s / 3 - 0.9 * 300 * s * s / 2, 0.5);
  near((q.qf + q.qb) / 2 * r.G.B, r.ftg.heel.out[0].q.ok ? 1.2 * r.base.L.filter(l => l.type === 'DC' || l.type === 'EV').reduce((u, l) => u + l.V, 0) : 0, 1e-6);
});
test('RVWB: the 45° collision spread at each section, by hand', () => {
  // TL-5: 80 kip, L_t 10 ft, 34 in above the top. Base: 80/(10 + 20) = 2.667 k/ft. At 1 ft below the top: 80/12 = 6.667 k/ft, arm 3.833 ft
  const a = { ...A0, ct_enable: true, ct_h: 80, ct_h_app: 34, ct_wh: 10, ct_ljoint: 40, ct_dist: 'spread', ct_phi: 1, ct_ecc_div: 3, ct_eh: 'zero' }, r = G.calc(g0({ mode: 'AASHTO', a }), fn);
  near(r.base.L.find(l => l.id === 'CT').H, 80000 / 30, 1e-6);
  const o = r.rows.find(q => /^EE II/.test(q.k) && Math.abs(q.z - 1) < 1e-9), P = 0.5 / 3 * 120, V = 150 * 2.2 + 120 * 0.4 / 2, S = 12 * 28.8 ** 2 / 6;
  near(o.H, 80000 / 12 + P, 1e-6); near(o.V, V, 1e-6); near(o.ft, o.M / S - V / (12 * 28.8), 1e-6); near(o.M, 306823, 1); near(r.checks.secT.dc, 1.119, 0.001);   // was 0.444
  near(G.calc(g0({ mode: 'AASHTO', a: { ...a, ct_dist: 'section' } }), fn).rows.find(q => /^EE II/.test(q.k) && Math.abs(q.z - 1) < 1e-9).H, 80000 / 40 + P, 1e-6);
});
test('Input errors stop the calculation and name the field', () => {
  for (const [o, id] of [[{ H: NaN }, 'grav_H'], [{ bt: 0 }, 'grav_bt'], [{ Lh: 1 }, 'grav_Lh'], [{ ep: 'coulomb', tf: 18, Lh: 1 }, 'grav_ep'], [{ beta: 30 }, 'beta'], [{ kh: 0.7 }, 'kh'], [{ WL: 5 }, 'col_WL'], [{ loss: 24 }, 'grav_loss'], [{ PD: NaN }, 'col_DL']]) {
    const r = G.calc(g0(o), fn); assert.ok(r.fatal, id); assert.ok(r.inputErrors.some(e => e[0] === id), `${id}: ${JSON.stringify(r.inputErrors)}`);
  }
});
