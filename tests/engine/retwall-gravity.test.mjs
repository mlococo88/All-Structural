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
/* ---- GRAVK (2026-12-23): calculation changes, by hand on the wall g0: W = 8400 lb/ft, M_r = 24200 lb-ft/ft, P_h = 2000 lb/ft, M_o = 6666.67 ---- */
test('GRAVK 1: k_v acts on the weights as well as in P_AE (service, 0.7E)', () => {
  const r = G.calc(g0({ kh: 0.1, kv: 0.1 }), fn), S = r.st, E = r.base.S;
  // vertical inertia 0.1(8400) = 840 lb up at x_W = 24200/8400 = 2.8810 ft; 0.7E takes 588 lb and 1694 lb-ft off
  near(S.MsE, 24200 - 0.7 * 0.1 * 24200, 1e-6); near(S.RE, 0.5 * (8400 - 588), 1e-6); near(S.E.V, 8400 - 588, 1e-6);
  const yW = (3000 * 5 + 3000 * 10 / 3 + 2400 * (20 / 3)) / 8400, Mo = 6666.6667 + 0.7 * (E.dPE * 6 + 840 * yW), H = 2000 + 0.7 * (E.dPE + 840);
  near(S.FOTE, 22506 / Mo, 1e-6); near(S.FSLE, 3906 / H, 1e-6); near(E.PIR, 840, 1e-9);
  // upward k_v now lowers the sliding safety; it raised it before (only P_AE fell)
  const f = k => G.calc(g0({ kh: 0.1, kv: k }), fn).st.FSLE; assert.ok(f(0.1) < f(0) && f(-0.1) > f(0));
  // factored: the full k_v with 1.0E, in the wall and in the footing projections
  const c = r.rows.find(q => q.i === 0 && q.k === '0.9D + 1.6H + 1.0E'); near(c.V, 0.9 * 8400 - 840, 1e-6);
});
test('GRAVK 1: k_v on the weights in Extreme Event I', () => {
  const S = G.calc(g0({ mode: 'AASHTO', kh: 0.1, kv: 0.1 }), fn).lr.ee1; S.cs.forEach(c => { near(c.c.V, 8400 - 840, 1e-6); near(c.R, 7560 * Math.tan(rad(30)), 1e-6); });
});
test('GRAVK 2: ACI bearing and eccentricity also without the surcharge', () => {
  // q 250 psf: with it V 9400, M_r 28200, M_o 10833.33, x 1.8475, contact 5.5426, q 3391.9; without the 1000 lb on the back V 8400, x 1.59127, contact 4.77381, q 3519.2 psf
  const S = G.calc(g0({ q: 250 }), fn).st; near(S.cs[0].q.max, 2 * 9400 / (3 * (28200 - 10833.3333) / 9400), 0.01); near(S.q.max, 2 * 8400 / (3 * (24200 - 10833.3333) / 8400), 0.01); near(S.q.max, 3519.2, 0.1); near(S.e, 1.40873, 1e-5);
  const T = G.calc(g0(), fn).st; assert.equal(T.cs.length, 1); near(T.q.max, 1400 * 1.91270, 0.5);
});
test('GRAVK 3: U = 1.4D + 1.6H', () => {
  const r = G.calc(g0(), fn), o = r.rows.find(q => q.i === 0 && q.k === '1.4D + 1.6H'); near(o.V, 1.4 * 8400, 1e-6); near(o.H, 3200, 1e-6); near(o.Mo, 1.6 * 6666.66667, 1e-3);
  assert.ok(!G.calc(g0({ mode: 'AASHTO' }), fn).rows.some(q => /1\.4D/.test(q.k))); assert.ok(!r.SC.some(([k]) => /1\.4D.*E/.test(k)));
});
test('GRAVK 4: resultant in front of the toe: finite toe demand from a line reaction at its tip', () => {
  const r = G.calc(g0({ mode: 'AASHTO', bt: 1.5, xb: 2, xf: 0.5, tf: 18, Lt: 1, Lh: 0.5, a: { ...A0, ll_surcharge: true } }), fn), o = r.ftg.toe.out.find(q => q.k === 'Strength I (min)');
  assert.ok(!o.q.ok && o.c.xR < 0); assert.equal(o.cut.kind, 'line'); near(o.Mu, o.c.V * 1 - 0.9 * 150 * 1.5 / 2, 1e-6);
  [r.ftg.toe, r.ftg.heel].forEach(s => s.out.forEach(q => assert.ok(isFinite(q.Mu) && isFinite(q.Vu)))); assert.match(r.checks.bearing.val, /^unstable: the resultant is \d\.\d\d ft in front of the base/);
  near(r.ftg.heel.out.find(q => q.k === 'Strength I (min)').Mr, 0, 0);
});
test('GRAVU: the exact pressure integrals against a fine sum, every shape', () => {
  const { press, pressCut } = G._t; let seen = new Set();
  for (const b of [6, 9]) for (const x of [0.4, 1, 1.9, 2.5, 3, 3.5, 4.2, 5, 5.6, 7.5]) for (const L of [0.5, 1.5, 3]) for (const heel of [false, true]) { if (x >= b) continue;
    const q = press(5000, x, b), c = pressCut(q, b, L, heel, 5000), n = 20000, h = L / n, at = s => { const y = heel ? b - s : s; return q.full ? q.qf + (q.qb - q.qf) * y / b : q.e > 0 ? (y < q.len ? q.qf * (1 - y / q.len) : 0) : (y > b - q.len ? q.qb * (1 - (b - y) / q.len) : 0); };
    let V = 0, M = 0; for (let i = 0; i < n; i++) { const s = (i + 0.5) * h; V += at(s) * h; M += at(s) * h * (L - s); } near(c.V, V, 0.01 + 1e-5 * V, c.kind); near(c.M, M, 0.01 + 1e-5 * M, c.kind); seen.add(c.kind); }
  assert.deepEqual([...seen].sort(), ['none', 'root', 'tip', 'trap']);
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
  const g = g0({ tf: 24, Lt: 1.5, Lh: 1, H: 10, xb: 3, qa: 6000 }), r = G.calc(g, fn), is12 = o => o.k === '1.2D + 1.6H', t = r.ftg.toe.out.find(is12), q = t.q, s = 1.5;
  near(r.ftg.h, 22, 0); assert.ok(q.full);
  const q1 = q.qf + (q.qb - q.qf) * s / r.G.B; near(t.Mu, q1 * s * s / 2 + (q.qf - q1) * s * s / 3 - 0.9 * 300 * s * s / 2, 0.5);
  near((q.qf + q.qb) / 2 * r.G.B, r.ftg.heel.out.find(is12).q.ok ? 1.2 * r.base.L.filter(l => l.type === 'DC' || l.type === 'EV').reduce((u, l) => u + l.V, 0) : 0, 1e-6);
});
test('RVWB: the 45° collision spread at each section, by hand', () => {
  // TL-5: 80 kip, L_t 10 ft, 34 in above the top. Base: 80/(10 + 20) = 2.667 k/ft. At 1 ft below the top: 80/12 = 6.667 k/ft, arm 3.833 ft
  const a = { ...A0, ct_enable: true, ct_h: 80, ct_h_app: 34, ct_wh: 10, ct_ljoint: 40, ct_dist: 'spread', ct_phi: 1, ct_ecc_div: 3, ct_eh: 'zero' }, r = G.calc(g0({ mode: 'AASHTO', a }), fn);
  near(r.base.L.find(l => l.id === 'CT').H, 80000 / 30, 1e-6);
  const o = r.rows.find(q => /^EE II/.test(q.k) && Math.abs(q.z - 1) < 1e-9), P = 0.5 / 3 * 120, V = 150 * 2.2 + 120 * 0.4 / 2, S = 12 * 28.8 ** 2 / 6;
  near(o.H, 80000 / 12 + P, 1e-6); near(o.V, V, 1e-6); near(o.ft, o.M / S - V / (12 * 28.8), 1e-6); near(o.M, 306823, 1); near(r.checks.secT.dc, 1.119, 0.001);   // was 0.444
  near(G.calc(g0({ mode: 'AASHTO', a: { ...a, ct_dist: 'section' } }), fn).rows.find(q => /^EE II/.test(q.k) && Math.abs(q.z - 1) < 1e-9).H, 80000 / 40 + P, 1e-6);
});
test('RVK0: at rest with a sloping backfill, horizontal part K_0(1 + sin β), thrust parallel to the slope; the Rankine K_a at β = φ', () => {
  const rd = Math.PI / 180, K = (p, b) => (1 - Math.sin(p * rd)) * (1 + Math.sin(b * rd)) / Math.cos(b * rd);
  near(fn.calcK0(30, 1, 27) * Math.cos(27 * rd), 0.5 * (1 + Math.sin(27 * rd)), 1e-12); near(fn.calcK0(30, 1, 27), 0.8159, 5e-5); near(fn.calcK0(30, 1, 0), 0.5, 1e-12); near(fn.calcK0(30, 1, 30), fn.calcKa(30, 30), 1e-6);
  near(G.calc(g0({ ep: 'atrest', beta: 10 }), fn).base.K, K(30, 10), 1e-12);
});
test('RVD4: in U = 1.4D the weight of the toe is taken off at 1.4, as in the bearing pressure', () => {
  const r = G.calc(g0({ tf: 24, Lt: 1.5, Lh: 1, H: 10, xb: 3, qa: 6000 }), fn), t = r.ftg.toe.out.find(o => o.k === '1.4D + 1.6H'); near(t.kD, 1.4, 1e-12); near(t.Mu, t.Mq - 1.4 * 300 * 1.5 ** 2 / 2, 1e-6);
  assert.equal(r.ftg.toe.out.find(o => o.k === '1.2D + 1.6H').kD, 0.9);
});
test('Input errors stop the calculation and name the field', () => {
  for (const [o, id] of [[{ H: NaN }, 'grav_H'], [{ bt: 0 }, 'grav_bt'], [{ Lh: 1 }, 'grav_Lh'], [{ ep: 'coulomb', tf: 18, Lh: 1 }, 'grav_ep'], [{ beta: 30 }, 'beta'], [{ kh: 0.7 }, 'kh'], [{ WL: 5 }, 'col_WL'], [{ loss: 24 }, 'grav_loss'], [{ PD: NaN }, 'col_DL']]) {
    const r = G.calc(g0(o), fn); assert.ok(r.fatal, id); assert.ok(r.inputErrors.some(e => e[0] === id), `${id}: ${JSON.stringify(r.inputErrors)}`);
  }
});
