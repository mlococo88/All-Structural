// "Light Pole and Sign Post.html" GWT (2026-12-22, engineer request): water table depth z_w in the cohesionless Broms embedment.
// The printed method (AASHTO LRFDLTS C13.6.1.1, Eqs. -5 to -7, Fig. C13.6.1.1-2) has one unit weight; the tool applies its resistance
// 3 K_p D σ'_v with the effective vertical stress. Checked here: a hand case, the two limits (water below the tip = Eq. -5 with γ;
// water at grade = Eq. -5 with γ'), and the closed form against a direct numerical integration of the pressures.
import assert from 'node:assert/strict';
import { test } from './harness.mjs';
import { lpEngine, lpDefaultInp } from './lp-source.mjs';

const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b} (±${tol})`);
const inp = o => Object.assign({ bromsSoil: 'cohesionless', b: 3, bromsPhi: 30, bromsGam: 0.115, bromsGamSat: 0.125, bromsPhiR: 1, bromsOL: 1, gw: null }, o);
const broms = (o, M, V) => lpEngine().call('bromsEmbedment', inp(o), M, V);
const KEYS = ['L', 'Mu', 'xMu', 'K', 'Kp'];

/* Hand case: D 3 ft, φ_s 30° → K_p 3.000; γ 0.115, γ_sat 0.125 → γ' = 0.125 − 0.0624 = 0.0626 k/ft³; V_F 1 kip, M_F 30 kip-ft.
   K_pγD = 1.035. No water: L³ − 1.93237L − 57.9710 = 0 → L = 4.037 ft (65.79 − 7.80 − 57.97 = 0.02).
   z_w = 2 ft: L³ − 0.45565(L − 2)³ − 1.93237L − 57.9710 = 0 → L = 4.128 ft (70.34 − 4.39 − 7.98 − 57.97 = 0.00).
   z_w = 0: K_pγ'D = 0.5634: L³ − 3.54988L − 106.496 = 0 → L = 4.989 ft (124.18 − 17.71 − 106.50 = −0.03). */
test('GWT: hand case, L = 4.037 ft dry, 4.128 ft with the water at 2 ft, 4.989 ft with the water at grade', () => {
  near(broms({}, 30, 1).L, 4.037, 0.001, 'dry');
  const p = broms({ gw: 2 }, 30, 1); near(p.L, 4.128, 0.001, 'z_w 2'); assert.equal(p.gw.kind, 'part'); near(p.gw.gb, 0.0626, 1e-12, "γ'");
  near(broms({ gw: 0 }, 30, 1).L, 4.989, 0.001, 'z_w 0');
});
test('GWT: blank or below the tip = the printed equations, unchanged; at grade = the printed equations with γ′', () => {
  const dry = broms({}, 30, 1), low = broms({ gw: 4.1 }, 30, 1), top = broms({ gw: 0 }, 30, 1), sub = broms({ bromsGam: 0.0626 }, 30, 1);
  assert.equal(dry.gw, null); assert.equal(low.gw.kind, 'below'); assert.equal(top.gw.kind, 'full');
  KEYS.forEach(k => { assert.equal(low[k], dry[k], k); near(top[k], sub[k], 1e-9, k); });
});
test('GWT: closed form = numerical integration of 3 K_p D σ′_v (moment about the tip; moment at zero shear), φ 1.0 and 0.5', () => {
  for (const phiR of [1, 0.5]) for (const [M, V] of [[30, 1], [8, 6], [150, 12]]) for (const gw of [0.3, 1, 2.5, 4]) {
    const r = broms({ gw, bromsPhiR: phiR }, M, V); if (r.gw.kind !== 'part') continue;
    const N = 40000, p = z => 3 * r.Kp * 3 * (0.115 * Math.min(z, gw) + 0.0626 * Math.max(0, z - gw)), h = r.L / N;
    let tip = 0; for (let i = 0; i < N; i++) { const z = (i + 0.5) * h; tip += p(z) * (r.L - z) * h; }
    near(tip, V * r.L + M, 1e-4 * (V * r.L + M), `tip moment, z_w ${gw}, V ${V}`);
    if (!r.gw.peak) continue;
    let S = 0, m = 0; const hx = r.xMu / N; for (let i = 0; i < N; i++) { const z = (i + 0.5) * hx; S += p(z) * hx; m += p(z) * (r.xMu - z) * hx; }
    near(S, V, 1e-4 * V, 'zero shear at x'); near(r.Mu, V * (r.H + r.xMu) - m, 1e-4 * r.Mu, 'M_u');
  }
});
test('GWT: L never decreases as the water rises; blank γ_sat takes γ (conservative)', () => {
  let last = Infinity; for (let gw = 0; gw <= 7; gw += 0.25) { const L = broms({ gw }, 60, 4).L; assert.ok(L <= last + 1e-9, `z_w ${gw}`); last = L; }
  const b = broms({ gw: 1, bromsGamSat: null }, 60, 4); near(b.gw.gb, 0.0526, 1e-12, 'γ − 0.0624'); assert.ok(b.L > broms({ gw: 1 }, 60, 4).L);
});
test('GWT: cohesive Broms does not change', () => {
  const c = { bromsSoil: 'cohesive', bromsC: 1 }, a = broms(c, 30, 1), w = broms({ ...c, gw: 1 }, 30, 1);
  assert.equal(w.L, a.L); assert.equal(w.Mu, a.Mu); assert.equal(w.gw, null);
});
/* IBC §1807.3.2.1 (Eq. 18-1), engineer's decision 2026-12-22: S₁ × 0.5 with groundwater. P 526.96 lb, h 24.205 ft, b 3 ft, tabulated 150 psf/ft.
   Off: d = 6.464: S₁ = 150·6.464/3 = 323.2 psf; A = 2.34·526.96/(323.2·3) = 1.2717; d = 0.63587[1 + √(1 + 4.36·24.205/1.2717)] = 6.463 ft.
   On:  d = 8.292: S₁ = 75·8.292/3 = 207.3 psf; A = 1.9828; d = 0.99140[1 + √(1 + 105.53/1.9828)] = 8.292 ft. */
test('GWT: IBC embedment with S₁ × 0.5: d 6.464 → 8.292 ft; constrained too; unticked = before', () => {
  const lp = lpEngine(), i = lpDefaultInp(), P = 526.957, M = 12754.88, h = M / P, d = o => lp.call('solveEmbed', P, M, h, { ...i, ...o }).d;
  near(d({}), 6.464, 0.005, 'off'); near(d({ gwOn: true }), 8.292, 0.005, 'on');
  assert.equal(d({ gwOn: false }), d({})); assert.equal(d({ gwOn: true }), d({ S1: 75 }));
  lp.set('constraint', 'con'); assert.equal(d({ gwOn: true }), d({ S1: 75 })); assert.ok(d({ gwOn: true }) > d({}));
  assert.equal(lp.call('lppGwIbc', i), null); assert.match(JSON.stringify(lp.call('lppGwIbc', { ...i, gwOn: true })), /not an IBC value/);
});
/* Soil bearing, q_a × 0.5 (engineer's decision 2026-12-22): b 3 ft round, N 10 kip: A = 7.069 ft², q = 1.415 ksf; q_a 2.00: 0.71 OK; × 0.5 = 1.00: 1.41 NG. */
test('GWT: IBC soil bearing with q_a × 0.5: D/C 0.707 → 1.415; unticked = before', () => {
  const lp = lpEngine(), i = lpDefaultInp(), f = o => lp.call('bearingCheck', { ...i, b: 3, qAllow: 2, ...o }, 10000), a = f({}), w = f({ gwOn: true });
  near(a.ratio, 0.7074, 0.0005, 'off'); assert.equal(a.ok, true); assert.equal(a.qAllow, 2);
  near(w.ratio, 1.4147, 0.0005, 'on'); assert.equal(w.ok, false); assert.equal(w.qAllow, 1); assert.equal(w.q, a.q);
});
