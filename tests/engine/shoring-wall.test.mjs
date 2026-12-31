// shared/shoring-wall.js (window.SharedShoringWall): equilibrium of an excavation wall against closed forms and hand calculations.
import assert from 'node:assert/strict';
import { test, loadShared } from './harness.mjs';

const C = loadShared('shoring-soil.js', 'shoring-wall.js'), S = C.SharedShoringSoil, W = C.SharedShoringWall;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const sand = (phi, g, x) => ({ name: 's', t: 100, kind: 'sand', g, gs: g + 5, phi, c: 0, su: 0, da: 0, dp: 0, Ka: null, Kp: null, ...x }), clay = (su, g) => ({ ...sand(0, g), kind: 'clay', gs: g, su });
const one = { EH: 1, ES: 1, LS: 1, WA: 1, EQ: 1, AEP: 1, RP: 1 }, asd = { ...one, RP: 1 / 1.5 }, lrfd = { EH: 1.5, ES: 1.5, LS: 1.75, WA: 1, EQ: 1, AEP: 1.35, RP: 0.75 };

test('cantilever sheet piles, dry sand: D0 = H/(cbrt(Kp/(FS Ka)) - 1), M at zero shear', () => {
  // phi 30, FS 1.5: Kp/1.5 = 2, 2/(1/3) = 6; D0 = 10/(6^(1/3) - 1) = 12.238 ft; x = 10/(sqrt 6 - 1) = 6.899 ft; M = 0.12/6 (16.899^3/3 - 2 x 6.899^3) = 19.04
  const r = W.solve({ H: 10, layers: [sand(30, 120)] }, asd); assert.ok(r.ok); near(r.D0, 10 / (Math.cbrt(6) - 1), 1e-6, 'D0'); near(r.D, 1.2 * r.D0, 1e-9, 'D');
  const x = 10 / (Math.sqrt(6) - 1); near(r.dg.zM, 10 + x, 1e-6, 'zero shear'); near(r.dg.M, 0.02 * ((10 + x) ** 3 / 3 - 2 * x ** 3), 1e-6, 'M'); near(r.dg.M, 19.04, 0.01, 'M by hand');
  // factored: Kp 0.75/(1.5 Ka) = 2.25/0.5 = 4.5
  near(W.solve({ H: 10, layers: [sand(30, 120)] }, lrfd).D0, 10 / (Math.cbrt(4.5) - 1), 1e-6, 'D0, LRFD'); near(r.c.drive.M + 0 - r.c.PP.M, 0, 1e-6, 'moments balance about O');
});

test('cantilever soldier piles: spacing above the excavation, b active and 3b passive below', () => {
  // s 8, b 2 ft, FS 1.5, sand 34 deg 125 pcf, H 12. Moments about O at D: Ka g/2 [8 H2 (D + H/3) + 2 (2 H D2/2... )] worked as a polynomial here
  const Ka = S.kaRankine(34), Kp = S.kpRankine(34) / 1.5, g = 0.125, H = 12, D = W.solve({ H, layers: [sand(34, 125)], wall: { kind: 'soldier', s: 8, b: 2, arch: 3 } }, asd).D0;
  const drive = Ka * g * (8 * H * H / 2 * (D + H / 3) + 2 * (H * D * D / 2 + D ** 3 / 6)), res = Kp * g * 6 * D ** 3 / 6; near(drive / res, 1, 1e-6, 'balance');
  near(W.pasWidth({ kind: 'soldier', s: 5, b: 2, arch: 3 }, sand(34, 125)), 5, 1e-12, 'the passive width is not more than the spacing');
  // no widths entered: 0.08 phi, at most 3 (Caltrans Eq. 7-2-1); 3 in clay (AASHTO Art. 3.11.5.6). phi 34: 2.72 x 2 = 5.44 ft
  const pw = L => W.pasWidth({ kind: 'soldier', s: 8, b: 2, arch: null }, L); near(pw(sand(34, 125)), 5.44, 1e-9, '0.08 phi'); near(pw(sand(38, 125)), 6, 1e-9, 'at most 3'); near(pw(clay(1500, 120)), 6, 1e-9, 'clay');
  const D2 = W.solve({ H, layers: [sand(34, 125)], wall: { kind: 'soldier', s: 8, b: 2, arch: null } }, asd).D0; near(Ka * g * (8 * H * H / 2 * (D2 + H / 3) + 2 * (H * D2 * D2 / 2 + D2 ** 3 / 6)) / (Kp * g * 5.44 * D2 ** 3 / 6), 1, 1e-6, 'balance with 2.72 widths'); assert.ok(D2 > D);
});

test('one support, free earth: moments about the support, then forces', () => {
  const H = 20, h = 5, r = W.solve({ H, layers: [sand(32, 118)], supports: [h] }, asd), Ka = S.kaRankine(32), Kp = S.kpRankine(32) / 1.5, g = 0.118, D = r.D0, Pa = Ka * g * (H + D) ** 2 / 2, Pp = Kp * g * D * D / 2;
  near(Pa * (2 / 3 * (H + D) - h), Pp * (H + 2 / 3 * D - h), 1e-5, 'moments about the support'); near(r.T[0], Pa - Pp, 1e-6, 'T = Pa - Pp');
  const z = Math.sqrt(2 * r.T[0] / (Ka * g)); assert.ok(z < H); near(r.dg.zM, z, 1e-6, 'zero shear'); near(r.dg.M, r.T[0] * (z - h) - Ka * g * z ** 3 / 6, 1e-5, 'span moment'); near(r.dg.Mpos.M, Ka * g * h ** 3 / 6, 1e-6, 'moment at the support');
  near(r.dg.P[r.dg.P.length - 1].M, 0, 1e-5, 'closes at the tip'); near(r.dg.P[r.dg.P.length - 1].V, 0, 1e-6, 'closes at the tip');
});

test('two supports, apparent pressure: hinge reactions by hand, total load held', () => {
  const H = 25, hs = [6, 15], Ka = S.kaRankine(32), A = S.apparent({ H, h1: 6, hn1: 10, n: 2, soil: 'sand', g: 120, Ka }), r = W.solve({ H, layers: [sand(32, 120)], supports: hs, app: A }, asd), p = A.p;
  assert.ok(r.ok); near(r.T[0] + r.T[1] + r.Rb, A.TL, 1e-6, 'T1 + T2 + Rb = TL');
  // about the second support (15 ft): ramp 0 to 4 ft (2p at 12.333 ft above it), then 11 ft at p (5.5 ft): T1 = p (2 x 12.333 + 11 x 5.5)/9
  near(r.T[0], p * (2 * (15 - 8 / 3) + 11 * 5.5) / 9, 1e-6, 'T1'); // lowest span 10 ft: flat to 18.333, down to 0 at 25
  const f = 10 / 3, t = 20 / 3, Rb = p * (f * f / 2 + t / 2 * (f + t / 3)) / 10; near(r.Rb, Rb, 1e-6, 'reaction at the excavation');
  const lo = Ka * 0.12, up = S.kpRankine(32) / 1.5 * 0.12, D = r.D0; near(up * D * D / 2 - lo * (H * D + D * D / 2), Rb, 1e-6, 'the toe holds it'); near(r.dg.P.find(q => Math.abs(q.z - 15) < 1e-6).M, 0, 1e-6, 'hinge');
  const w = W.solve({ H, layers: [sand(32, 120)], supports: hs, app: A, wall: { kind: 'soldier', s: 8, b: 2 } }, asd); near(w.T[0], 8 * r.T[0], 1e-6, 'per pile');
  const n = { ...one, AEP: 1.35, RP: 0.75 }; near(W.solve({ H, layers: [sand(32, 120)], supports: hs, app: A }, n).T[0], 1.35 * r.T[0], 1e-6, 'factor on the apparent pressure');
});

test('supports taken out: one low brace, the soil behind the toe holds it, by hand', () => {
  // H 18 ft, sand 30 deg 120 pcf, passive FS 1.5, a slab at 17.5 ft. Above: P = 0.04 x 18^2/2 = 6.48 k at 12 ft, 5.5 ft above the slab: Mo = 35.64 k-ft.
  // Below, at x: behind 2 x 0.12 (18 + x), in front 0.04 x: 4.32 + 0.2 x at 0.5 + x: 2.16 D + 2.21 D^2 + 0.0667 D^3 = 35.64, D = 3.407 ft
  const o = { H: 18, layers: [sand(30, 120)], supports: [17.5], rem: true }, r = W.solve(o, asd), D = r.D0; assert.ok(r.ok && r.over); near(r.Mo, 35.64, 1e-6, 'Mo'); near(D, 3.4066, 2e-3, 'D'); near(2.16 * D + 2.21 * D * D + 0.2 * D ** 3 / 3, 35.64, 1e-5, 'moments about the slab');
  near(r.T[0], 6.48 + 4.32 * D + 0.1 * D * D, 1e-6, 'load on the slab, 22.4 k/ft'); near(r.dg.M, 0.04 * 17.5 ** 3 / 6, 1e-6, 'moment at the slab, 35.7 k-ft/ft'); const e = r.dg.P[r.dg.P.length - 1]; near(e.V, 0, 1e-6, 'closes'); near(e.M, 0, 1e-5, 'closes');
  const no = W.solve({ ...o, rem: false }, asd); assert.equal(no.ok, false); assert.match(no.why, /turns the wall over it: raise the support/);   // while digging, that is a mistake to report
  const y = W.deflect(r, 40000, r.hs); near(y.P.find(p => Math.abs(p.z - 17.5) < 1e-6).y, 0, 1e-9, 'held at the slab'); assert.ok(y.top > 0);
});

test('supports taken out: two levels left with the active pressure; a support that would pull is left out', () => {
  // sand as above, H 20, a tieback at 5 ft and a slab at 19.5. About the slab: 0.04 x 19.5^3/6 = 49.43 = 14.5 T1; T1 = 3.409
  const o = { H: 20, layers: [sand(30, 120)], rem: true }, r = W.solve({ ...o, supports: [5, 19.5] }, asd); assert.ok(r.ok && r.type === 'multi'); near(r.T[0], 0.04 * 19.5 ** 3 / 6 / 14.5, 1e-6, 'T1'); near(r.T[0] + r.T[1] + r.Rb, 8, 1e-6, 'all the load above the excavation'); near(r.hs.length, 2, 0, 'both push');
  // slabs at 16 and 19.5: the upper one would take 0.04 x 19.5^3/6/3.5 = 14.1 of the 7.6 above the lower one, which would then pull: it is left out
  const q = W.solve({ ...o, supports: [16, 19.5] }, asd), one1 = W.solve({ ...o, supports: [16] }, asd); assert.deepEqual([...q.hs], [16]); near(q.T[0], one1.T[0], 1e-9, 'the same as the upper slab alone'); near(q.D, one1.D, 1e-9, 'and its embedment');
});

test('no solution is said, not guessed; seepage converges', () => {
  // clay 400 psf, 120 pcf, H 20: s - 4su = 2.4 - 1.6 > 0 all the way down: no depth is enough
  const r = W.solve({ H: 20, layers: [clay(400, 120)] }, one); assert.equal(r.ok, false); assert.match(r.why, /no embedment is enough/);
  const o = { H: 12, layers: [sand(33, 118)], water: { zr: 4, zf: 12, flow: 'seep' }, supports: [3] }, q = W.solve(o, asd); assert.ok(q.ok); near(q.Q.m.zt, 12 + q.D, 1e-3, 'the gradient is that of the tip found');
  assert.ok(q.D0 > W.solve({ ...o, water: null }, asd).D0, 'water asks for more');
});

test('single piles in clay: 9su b at most, none in the first 1.5b', () => {
  const Q = W.slices({ H: 10, layers: [clay(1500, 120)], wall: { kind: 'soldier', s: 8, b: 2, arch: 3 } }, 30, 30), at = z => Q.L.find(s => s.a <= z && s.b > z).c.PP[0];
  near(at(12), 0, 1e-12, 'first 3 ft'); near(at(14), (3 + 0.12 * (Math.floor(16) / 4)) * 6, 0.2, '(s + 2su) 3b near the top'); near(at(29), 27, 1e-9, '9 su b');
});

test('deflection: a cantilever 17: wL4/8EI, a simple span 5wL4/384EI', () => {
  const N = Array.from({ length: 200 }, (_, i) => ({ a: i * 0.1, b: (i + 1) * 0.1, p: 0.5, q: 0.5 })), EI = 40000;
  near(W.deflect({ type: 'cantilever', dg: W.diagram(N, [], 20) }, EI).top, 0.5 * 20 ** 4 / 8 / EI, 2e-3, 'cantilever');
  const d = W.deflect({ type: 'multi', dg: W.diagram(N, [{ z: 0, R: 5 }, { z: 20, R: 5 }], 20) }, EI, [0]); near(d.max.y, 5 * 0.5 * 20 ** 4 / 384 / EI, 1e-5, 'simple span, towards the excavation'); near(d.max.z, 10, 0.11, 'at midspan');
});
