// Prefabricated modular block wall (apps/retaining-wall/block.js in the engine of gravity.js, PMBW 2026-12-31).
//  Published: Stone Strong, "Gravity Wall Design - LRFD" (2020/2023), www.stonestrong.com: Examples 1 and 2, AASHTO LRFD 8th Ed. Numbers only.
//  Differences by convention, both conservative here: soil on the steps of the back counts only in front of the pressure plane (the example
//  takes a larger wedge up to the top of the step), and the base has no cohesion.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { ROOT, loadShared, test } from './harness.mjs';

const html = fs.readFileSync(path.join(ROOT, 'Retaining Wall Designer.html'), 'utf8');
const cut = html.slice(html.indexOf('function calcKa('), html.indexOf('// BAR SELECTION'));
const fn = vm.runInNewContext(`const toRad = d => d * Math.PI / 180;\n${cut}\n;({ calcKa, calcKaCoulomb, calcK0, calcKp, heqAASHTO })`);
const W = loadShared(path.join(ROOT, 'apps/retaining-wall/gravity.js'), path.join(ROOT, 'apps/retaining-wall/block.js'));
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`), tan = d => Math.tan(d * Math.PI / 180), cos = d => Math.cos(d * Math.PI / 180), sin = d => Math.sin(d * Math.PI / 180);
const T = (n, w, h, L, Wt, V, s, xc = null, xi = null) => ({ n, w, h, L, W: Wt, V, s, xc, xi });
const A0 = { eta: 1, phi_tau: 0.9, phi_ep: 0.5, phi_b: 0.45, base_fric: 'manual', delta_b: 26, ecc_limit: 'b3', qn_mode: 'manual', qR: 4351, ll_surcharge: false, heq_mode: 'manual', heq_dist: 0, heq: 0, gamma_eq: 0, ct_enable: false };
const BLK = { gi: 110, gis: 130, share: 80, dm: 'auto', delta: 0, au: 0, lam: 30, vmax: 0, ins: 0, phit: 0.9, pad: 'agg', tp: 0, pj: 0, gp: 125, phip: 40, phii: 35, muc: 0.6, top: true };
const run = (o, blk, a) => W.RWGravity.calc(Object.assign({ mode: 'AASHTO', use: 'new', Df: 0, fc: 4000, gc: 145, gs: 120, gsat: 130, gw: 62.4, phi: 30, beta: 0, q: 0, qa: 3000, mu: 0.5, eccACI: 'none', water: { on: false, d: 0 }, uplift: 'uniform', passive: false,
  kh: 0, kv: 0, deltaMO: 0, PD: 0, PL: 0, PS: 0, WL: 0, colPos: 'center', heelRelief: false, bar: null }, o, { a: Object.assign({}, A0, a), blk: Object.assign({}, BLK, blk) }), fn);
const ok = (...x) => { const r = run(...x); assert.ok(!r.fatal, String(r.errors)); return r; };
const L = (r, id) => (r.base || r).L.find(l => l.id === id) || { V: 0, H: 0, x: 0, y: 0 };

/* Example 1: 12 ft, stepped, vertical face, 250 psf traffic surcharge */
const ST = { au: 362, lam: 35.2, ins: 1 };
const EX1 = () => ok({}, { ...ST, G: [T(2, 85, 36, 96, 7600, 117.9, 0, 39, 44.1), T(1, 43, 36, 96, 6000, 43.21, 0, 20.2, 23.8), T(1, 44, 18, 48, 1500, 10.95, 0, 21, 23.5), T(1, 28, 18, 48, 950, 6.65, 0, 12.8, 14)] }, { ll_surcharge: true, heq: 250 / 120 });
test('Example 1: weights, centroids, K_a 0.503 on the plane at 21.6°, thrusts and their points as published', () => {
  const r = EX1(), b = L(r, 'body'), f = L(r, 'fill');
  near(b.V, 3263, 1, 'W_b'); near(b.x * 12, 30.7, 0.06, 'x_b'); near(b.y * 12, 64.9, 0.06, 'y_b'); near(f.V, 4320, 1.5, 'W_a'); near(f.x * 12, 38.6, 0.06, 'x_a'); near(f.y * 12, 53.3, 0.06, 'y_a');
  near(r.base.w, 21.6, 0.01, 'ω'); assert.equal(r.base.dl, 22.5); near(r.base.K, 0.503, 5e-4, 'K_a');
  near(L(r, 'EHh').H, 3119, 1.5, 'P_h'); near(L(r, 'EHv').V, 3022, 1.5, 'P_v'); near(L(r, 'EHv').x, 5.50, 0.005, 'x_P'); near(L(r, 'EHh').y, 4, 1e-9, 'y_P');
  near(L(r, 'LSh').H, 1083, 1, 'Q_lh'); near(L(r, 'LSh').V, 1049, 1, 'Q_lv'); near(L(r, 'LSh').x, 4.71, 0.005, 'x_Ql'); near(L(r, 'LSv').V, 583, 0.5, 'surcharge on the top block');
  near(r.blk.v, 0.6922, 5e-4, 'void share'); near(r.blk.mub, 0.691, 0.001, 'μ_b (0.69)');
});
test('Example 1: Strength I-a e = 1.65 ft (80 % of the infill), sliding on the pad 9,090 lb/ft with the published soil weight of 983 lb/ft', () => {
  const r = EX1(), S = r.lr, s = L(r, 'soil'), sw = 983, xs = 54.5 / 12;
  near(S.mn.H, 6574, 3, 'ΣH');
  const V = S.mnO.V - s.V + 0.8 * sw, M = S.mnO.Mv - s.V * s.x + 0.8 * sw * xs; near(V, 13549, 12, "F'_v"); near(M, 55784, 60, "M'_v"); near(85 / 24 - (M - S.mnO.Mo) / V, 1.65, 0.006, 'e');
  near(0.9 * r.blk.mub * (S.mn.V - s.V + sw), 9090, 12, "R'_s, blocks on pad");
  assert.ok(s.V < sw && s.V > 200, 'the tool counts less soil'); near(S.e, 1.77, 0.005, 'e, tool'); assert.equal(r.checks.ecc.ok, true);
});
test('Example 1: joint 6 ft below the top: K_a 0.394, e = 0.94 ft on 42 in, interface shear 2,685 against 1,910 lb/ft', () => {
  const r = EX1(), o = r.jt.rows[1], c = o.cs[1], s = L(o.p, 'soil'), sw = 110, xs = 31.3 / 12 + 1 / 12;   // x_s 32.3 in from the edge set in 1 in
  near(o.p.K, 0.394, 5e-4, 'K_a'); near(o.p.w, 11.77, 0.01, 'ω'); near(o.J.b * 12, 42, 1e-9, 'contact width'); near(L(o.p, 'EHh').H, 703, 1, 'P_h'); near(L(o.p, 'EHv').V, 479, 1, 'P_v'); near(L(o.p, 'LSh').V, 333, 1, 'Q_lv');
  near(c.c.H, 1910, 1.5, 'F_h'); near(0.9 * (362 + (c.c.V - s.V + sw) * tan(35.2)), 2685, 2, "R'_s");
  const x0 = o.J.x0, V = c.co.V - s.V + 0.8 * sw, M = c.co.Mv - s.V * (s.x - x0) + 0.8 * sw * (32.3 / 12); near(V, 3478, 3, "F'_v"); near(1.75 - (M - c.co.Mo) / V, 0.94, 0.005, 'e');
  assert.ok(xs > 0); near(c.dS, 1910 / (0.9 * (362 + c.c.V * tan(35.2))), 1e-3, 'D/C'); near(c.lim, 0.45 * 3.5, 1e-9, 'limit 0.45b');
});
/* Example 2: 12 ft, battered, 3H:1V backfill; the cast-in-place tail is entered as part of the two lowest blocks */
test('Example 2: battered wall, sloped backfill: K_a 0.444, thrusts 3,436 and 1,711 lb/ft, centroids and Strength I-a e = 1.35 ft', () => {
  const r = ok({ beta: Math.atan(1 / 3) * 180 / Math.PI }, { ...ST, G: [T(1, 68, 36, 12, 1620, 5.4, 4, 39.9, 24.8), T(1, 68, 36, 12, 1185, 5.4, 4, 34, 24.8), T(1, 44, 36, 96, 6000, 43.2, 4, 21.2, 24.8), T(2, 44, 18, 48, 1500, 10.94, 2, 21, 23.5)] }), S = r.lr, s = L(r, 'soil');
  near(r.base.w, 3.97, 0.005, 'ω'); assert.equal(r.base.dl, 22.5); near(r.base.K, 0.444, 1e-3, 'K_a'); near(L(r, 'EHh').H, 3436, 8, 'P_h'); near(L(r, 'EHv').V, 1711, 5, 'P_v'); near(L(r, 'EHv').x, 5.39, 0.005, 'x_P');
  near(L(r, 'body').V, 4305, 1, 'W_b'); near(L(r, 'body').x * 12, 36.5, 0.1, 'x_b'); near(L(r, 'fill').V, 2385, 5, 'W_a'); near(L(r, 'fill').x * 12, 30.7, 0.1, 'x_a');
  const V = S.mnO.V - s.V + 0.8 * 811, M = S.mnO.Mv - s.V * s.x + 0.8 * 811 * 63.8 / 12; near(V, 8998, 15, "F'_v"); near(M, 33944, 60, "M'_v"); near(68 / 24 - (M - S.mnO.Mo) / V, 1.35, 0.01, 'e');
  /* joint 6 ft below the top: uniform width above, so δ = 0.5φ_f; the plane runs corner to corner (atan 6/72), the example takes the face batter (6.34°) */
  const o = r.jt.rows[1]; assert.equal(o.p.dl, 15); near(o.p.w, -Math.atan(6 / 72) * 180 / Math.PI, 1e-6, 'ω at the joint'); near(fn.calcKaCoulomb(30, 15, 18.4, -6.34), 0.340, 5e-4, 'K_a with the batter');
});

/* the tool's hand check: 6 solid blocks 42 × 18 in, 3,000 lb per 4 ft, setback 1 in, level backfill 120 pcf, 32° */
const HC = (o, b, a) => ok({ phi: 32, ...o }, { G: [T(6, 42, 18, 48, 3000, 0, 1)], tp: 6, pj: 6, ...b }, a);
test('hand check, uniform battered wall: K, thrust, base and joint 1 worked by hand', () => {
  const r = HC(), w = Math.atan(-5 / 108), d = 16, k = 180 / Math.PI, th = 90 - w * k;
  const G = (1 + Math.sqrt(sin(32 + d) * sin(32) / (sin(th - d) * sin(th)))) ** 2, K = sin(th + 32) ** 2 / (G * sin(th) ** 2 * sin(th - d)), P = 0.5 * K * 120 * 81, i = d + w * k;
  assert.equal(r.base.dl, d); near(r.base.K, K, 1e-9, 'K_a'); near(L(r, 'EHh').H, P * cos(i), 1e-6, 'P_h'); near(L(r, 'EHv').V, P * sin(i), 1e-6, 'P_v'); near(L(r, 'EHv').x, 3.5 + 3 * 5 / 108, 1e-9, 'x_P');
  near(L(r, 'body').V, 6 * 750, 1e-9, 'W'); near(L(r, 'body').x, (21 + 2.5) / 12, 1e-9, 'x_W'); 
  /* the corner-to-corner plane passes behind the top of each course: triangles 5(i+1)/6 − i inches wide at the top of course i, 16.5 in² in all */
  const s = L(r, 'soil'), xi = [0, 1, 2, 3, 4].map(i => { const t = 5 * (i + 1) / 6 - i; return [t * t / (2 * 5 / 108), i + 42 + t / 3]; }), A = xi.reduce((q, [a]) => q + a, 0); near(A, 16.5, 1e-9, 'area'); near(s.V, 120 * 16.5 / 144, 1e-9, 'soil on the steps 13.75 lb/ft'); near(s.x, xi.reduce((q, [a, x]) => q + a * x, 0) / A / 12, 1e-9, 'its centroid');
  const S = r.lr, V = 0.9 * 4500 + s.V + 1.5 * P * sin(i), Mr = 0.9 * 4500 * 23.5 / 12 + s.V * s.x + 1.5 * P * sin(i) * (3.5 + 15 / 108), Mo = 1.5 * P * cos(i) * 3; near(S.mn.V, V, 1e-6, 'ΣV'); near(S.e, 1.75 - (Mr - Mo) / V, 1e-9, 'e');
  /* bearing at the bottom of a 6 in aggregate pad: spreads 3 in each way, H acts 6 in higher */
  near(r.bw, 4, 1e-9, 'bearing width'); const Wp = 125 * 0.5 * 4, Vx = 1.25 * 4500 + 1.35 * (Wp + s.V) + 1.5 * P * sin(i), Mx = 1.25 * 4500 * (23.5 / 12 + 0.25) + 1.35 * (Wp * 2 + s.V * (s.x + 0.25)) + 1.5 * P * sin(i) * (3.75 + 15 / 108), e = 2 - (Mx - 1.5 * P * cos(i) * 3.5) / Vx;
  near(S.mxB.V, Vx, 1e-6, 'ΣV at the pad'); near(S.qx.e, e, 1e-9, 'e at the pad'); near(S.qx.q, Vx / (4 - 2 * Math.abs(e)), 1e-6, 'q'); near(S.Rs, 0.9 * (V + Wp) * tan(26), 1e-6, 'sliding, pad on soil'); near(S.Rp, 0.9 * V * 0.8 * tan(40), 1e-6, 'sliding, blocks on pad');
  /* joint 1: five blocks, 7.5 ft; the blocks rest on 41 in */
  const o = r.jt.rows[0], w1 = Math.atan(-4 / 90) * k, K1 = fn.calcKaCoulomb(32, 16, 0, w1), P1 = 0.5 * K1 * 120 * 56.25, V1 = 0.9 * 3750 + L(o.p, 'soil').V + 1.5 * P1 * sin(16 + w1); near(o.J.b, 41 / 12, 1e-9, 'contact'); near(o.cs[1].vn, V1 * tan(30), 1e-6, 'V_n'); near(o.cs[1].dS, 1.5 * P1 * cos(16 + w1) / (0.9 * V1 * tan(30)), 1e-9, 'D/C'); assert.equal(r.jt.rows.length, 5);
});
test('hand check, ACI / IBC mode: factors of safety at the base and at the joints', () => {
  const r = HC({ mode: 'ACI', q: 200 }), S = r.st, h = L(r, 'EHh').H + L(r, 'ESh').H, so = L(r, 'soil'), v = L(r, 'EHv').V + L(r, 'ESh').V + so.V, Wp = 250, E = L(r, 'ESh');
  near(E.H, r.base.K * 200 * 9 * cos(r.base.inc), 1e-6, 'surcharge thrust'); near(S.FSL, 0.5 * (4500 + v + Wp) / h, 1e-9, 'sliding'); near(S.FSP, 0.8 * tan(40) * (4500 + v) / h, 1e-9, 'sliding on the pad');
  near(S.FOT, (4500 * 23.5 / 12 + so.V * so.x + L(r, 'EHv').V * L(r, 'EHv').x + E.V * E.x) / (L(r, 'EHh').H * 3 + E.H * 4.5), 1e-9, 'overturning'); assert.equal(S.res.rows.some(q => q.l.type === 'ESv'), false, 'surcharge on the top block does not resist');
  const q = r.jt.rows[0].cs[0], p = r.jt.rows[0].p; near(q.fs, (3750 + L(p, 'soil').V + L(p, 'EHv').V + L(p, 'ESh').V) * tan(30) / (L(p, 'EHh').H + L(p, 'ESh').H), 1e-9, 'joint sliding'); assert.equal(q.req, 1.5);
  near(r.checks.jtS.dc, Math.max(...r.jt.rows.map(o => 1.5 / o.cs[0].fs)), 1e-12, 'the worst joint governs');
});
test('80 % of the infill counts against overturning only; interface shear maximum; wall friction choices', () => {
  const G = [T(4, 60, 18, 48, 1800, 12, 0)], r = ok({}, { G }), f = L(r, 'fill'); near(f.V, 4 * 12 * 110 / 4, 1e-9, 'infill'); near(r.lr.mn.V - r.lr.mnO.V, 0.2 * f.V, 1e-9, 'eccentricity'); near(ok({}, { G, share: 100 }).lr.e, r.lr.e, 0.2, 'share 100 %');
  assert.equal(ok({}, { G, vmax: 500 }).jt.rows[0].cs[0].vn, 500); assert.deepEqual(['zero', 'half', 'tq', 'manual'].map(dm => ok({}, { G, dm, delta: 11 }).base.dl), [0, 15, 22.5, 11]);
});
test('seismic: thrust inclined at δ plus the plane, inertia of blocks, infill and soil; EE I and 0.7E joints', () => {
  const r = HC({ kh: 0.1 }, {}, { gamma_eq: 0 }), p = r.base, S = p.S; near(L(r, 'PAE').H, S.PAE * cos(p.inc), 1e-9, 'P_AE,h'); near(L(r, 'PAE').V, S.PAE * sin(p.inc), 1e-9, 'P_AE,v'); near(S.PIR, 0.1 * (4500 + 13.75), 1e-9, 'P_IR'); assert.ok(r.checks.jtSX && r.checks.jtEX && r.checks.ee1S);
  near(r.lr.ee1.eLim, 3.5 / 3, 1e-9, 'limit at γ_EQ = 0'); const q = HC({ kh: 0.1, mode: 'ACI' }); assert.ok(q.checks.slidingPE && q.checks.jtSX); near(L(q, 'dPE').H, q.base.S.dPE * cos(q.base.inc), 1e-9, 'ΔP_E,h');
  const e = r.jt.rows[0].cs.find(c => /P_AE \+ 0\.5P_IR/.test(c.k)); assert.equal(e.phi, 1); near(e.lim, r.jt.rows[0].J.b / 3, 1e-9, 'joint limit');
});
test('Extreme Event I bearing: with and without the live-load surcharge on the top block, the larger pressure', () => {
  // five solid courses 54 x 18 x 48 in of 4050 lb, no setback, no friction, no pad: B 4.5 ft, H 7.5 ft, W = 5062.5 lb/ft at 2.25 ft; φ 30°, h_eq 2 ft (240 psf), k_h 0.1, γ_EQ 1
  // P_A = (1/3)(120)(7.5²)/2 = 1125 at 2.5 ft; LS = 240(7.5)/3 = 600 at 3.75 ft; P_IR = 506.25 at 3.75 ft; M_o = 2812.5 + 2250 + 1898.4 = 6960.9 lb-ft/ft for P_A + P_IR
  const E = top => ok({ kh: 0.1 }, { G: [T(5, 54, 18, 48, 4050, 0, 0)], dm: 'zero', top }, { ll_surcharge: true, heq: 2, gamma_eq: 1 }).lr.ee1.cs[1];
  const q = V => { const e = 6960.9375 / V; return V / (4.5 - 2 * e); };   // without: e 1.375, B′ 1.75 ft, q 2893 psf; with 240(4.5) = 1080 lb/ft more: e 1.133, B′ 2.234 ft, q 2750 psf
  near(q(5062.5), 2892.9, 0.1, 'without'); near(q(6142.5), 2750.1, 0.1, 'with'); near(E(true).q.q, q(5062.5), 0.01, 'the larger'); near(E(false).q.q, q(5062.5), 0.01, 'no surcharge on top');
});
test('water: saturated infill and soil, uplift at the base and in the joints below water, vertical part on the plane', () => {
  const G = [T(6, 60, 18, 48, 1800, 12, 1)], r = ok({ water: { on: true, d: 5 } }, { G }), u = L(r, 'WAu'), h = L(r, 'WAh'); near(u.V, -62.4 * 4 * 5, 1e-9, 'base uplift'); near(h.H, 31.2 * 16, 1e-9, 'P_w'); near(h.V, 31.2 * 16 * -5 / 108, 1e-9, 'lifts on a plane that leans into the backfill');
  const j = r.jt.rows[0]; near(L(j.p, 'WAu').V, -62.4 * 2.5 * j.J.b, 1e-9, 'joint uplift'); near(L(r, 'fill').V, 3 * (110 * 3.5 + 130 * 1) + 3 * 0 + 3 * (330 - 3 * 128.33333) + (4 * 130 + 5 * 110) * 2 - (3 * (110 * 3.5 + 130) + 3 * (330 - 385)), 1e-2, 'infill, 4 ft saturated');
  assert.equal(L(r.jt.rows[4].p, 'WAu').V, 0);
});
test('input errors, warnings, and the barrier left out', () => {
  const E = (o, b, a) => [...run(o, b, a).inputErrors].map(e => e[0]), G = [T(6, 42, 18, 48, 3000, 0, 1)];
  assert.deepEqual(E({}, { G: [T(2.5, 42, 18, 48, 3000, 0, 1)] }), ['pmb_n1']); assert.deepEqual(E({}, { G: [T(2, 42, 18, 48, 3000, 30, 1)] }), ['pmb_V1']); assert.deepEqual(E({}, { G, dm: 'manual', delta: 40 }), ['pmb_delta']); assert.deepEqual(E({}, { G, lam: 0 }), ['pmb_lam']); assert.deepEqual(E({}, { G, ins: 41 }), ['pmb_ins']);
  const r = ok({ phi: 36, bar: { h: 3, t: 0, W: 400, ecc: 0 } }, { G }, { ct_enable: true, ct_h: 54 }); assert.ok(!r.checks.ee2S && !L(r, 'bar').V); ['34°', 'moment slab', 'D6916'].forEach(t => assert.ok(r.warnings.some(x => x.includes(t)), t));
});
