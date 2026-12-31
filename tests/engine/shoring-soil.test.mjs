// shared/shoring-soil.js (window.SharedShoringSoil): pressures on an excavation wall, each against a value worked by hand (in the test).
import assert from 'node:assert/strict';
import { test, loadShared } from './harness.mjs';

const S = loadShared('shoring-soil.js').SharedShoringSoil;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const sand = (t, phi, g, gs, x) => ({ name: 's', t, kind: 'sand', g, gs, phi, c: 0, su: 0, da: 0, dp: 0, Ka: null, Kp: null, ...x }), clay = (t, su, g, x) => ({ ...sand(t, 0, g, g), kind: 'clay', su, ...x });
/* total(P, k): the resultant (kip/ft) and its depth, trapezoids of the slices */
const total = (P, k, a = 0, b = 1e9) => { let F = 0, M = 0; P.forEach(s => { if (s.a < a - 1e-9 || s.b > b + 1e-9) return; const h = s.b - s.a, p = s.A[k], q = s.B[k], f = (p + q) / 2 * h; F += f; if (p + q) M += f * (s.a + h * (p + 2 * q) / (3 * (p + q))); }); return [F, F ? M / F : 0]; };

test('coefficients: Rankine, Coulomb, passive with wall friction, Mononobe-Okabe', () => {
  near(S.kaRankine(30), 1 / 3, 1e-12, 'Ka 30'); near(S.kpRankine(30), 3, 1e-12, 'Kp 30'); near(S.kaRankine(30, 30), Math.cos(Math.PI / 6), 1e-6, 'Ka, slope = phi: cos b');
  near(S.kaCoulomb(30, 0, 0), 1 / 3, 1e-12, 'Coulomb, smooth level = Rankine'); near(S.kaCoulomb(30, 20, 0), 0.2973, 1e-4, 'Coulomb 30/20'); assert.ok(Number.isNaN(S.kaRankine(30, 31)));
  // phi 30, delta 20: 2t = asin(0.3420/0.5) + 20 = 63.16 deg = 1.1024; 0.9397/0.5 (0.9397 + sqrt(0.25 - 0.1170)) e^(1.1024 x 0.5774) = 2.4515 x 1.8898 = 4.633
  near(S.kpWall(30, 20), 4.633, 0.003, 'Kp 30/20'); near(S.kpWall(30, 30), 1.5 * Math.exp(2 * Math.PI / 3 * Math.tan(Math.PI / 6)), 1e-6, 'Kp 30/30'); near(S.kpWall(30, 0), 3, 1e-12, 'Kp 30/0'); near(S.kpWall(30, 0.001), 3, 0.001, 'continuous at 0');
  // kh 0.2: theta 11.31 deg; cos2(18.69) = 0.8973; (1 + sqrt(0.5 x 0.32045/0.98058))2 = 1.9719; 0.8973/(0.98058 x 0.98058 x 1.9719) = 0.4733
  near(S.kae(30, 0, 0, 0.2, 0), 0.4733, 2e-4, 'Kae'); near(S.kae(32, 16, 0, 0, 0), S.kaCoulomb(32, 16, 0), 1e-9, 'Kae at kh = 0 = Coulomb'); assert.ok(Number.isNaN(S.kae(30, 0, 25, 0.2, 0)), 'no solution');
});

test('dry sand: triangles behind and in front of the wall', () => {
  const m = S.model({ layers: [sand(50, 30, 120, 125)], H: 10, zt: 16 }), P = S.profile(m);
  let [F, z] = total(P, 'EH', 0, 10); near(F, 0.5 / 3 * 0.12 * 100, 1e-9, 'Pa = Ka g H2/2 = 2.0 kip/ft'); near(z, 20 / 3, 1e-9, 'at 2H/3');
  [F, z] = total(P, 'PP'); near(F, 0.5 * 3 * 0.12 * 36, 1e-9, 'Pp = 6.48 kip/ft'); near(z, 14, 1e-9, 'at 2D/3 below the excavation');
  near(total(S.profile(S.model({ layers: [sand(50, 30, 120, 125)], H: 10, zt: 16, qD: 0.25, qL: 0.1 })), 'ES', 0, 10)[0], 0.25 * 10 / 3, 1e-9, 'uniform surcharge');
});

test('two layers and water: a step at the layer line, buoyant below the water', () => {
  // 0 to 6 ft: 120 pcf, 30 deg; below: 34 deg, 125 saturated; water at 6 ft behind, 12 ft (excavation) in front, no flow
  const m = S.model({ layers: [sand(6, 30, 120, 125), sand(40, 34, 115, 125)], H: 12, zt: 20, water: { zr: 6, zf: 12, flow: 'none' } }), Ka2 = S.kaRankine(34);
  near(S.side(m, 6, true).EH, 0.72 / 3, 1e-9, 'above the line'); near(S.side(m, 6, false).EH, 0.72 * Ka2, 1e-9, 'below the line');
  near(S.side(m, 12, true).EH, (0.72 + 6 * 0.0626) * Ka2, 1e-9, 'EH at 12 ft'); near(S.side(m, 12, true).WA, 6 * 0.0624, 1e-9, 'net water at 12 ft'); near(S.side(m, 20).WA, 6 * 0.0624, 1e-9, 'constant below');
  near(S.side(m, 20, true).PP, 8 * 0.0626 * S.kpRankine(34), 1e-9, 'PP with buoyant weight');
});

test('seepage around the tip: the two water pressures meet there, i = head / path', () => {
  const m = S.model({ layers: [sand(60, 32, 115, 125)], H: 15, zt: 27, water: { zr: 5, zf: 15, flow: 'seep' } });
  near(m.W.i, 10 / (22 + 12), 1e-12, 'i'); near(m.W.uR(27), m.W.uF(27), 1e-12, 'equal at the tip'); near(S.side(m, 27, true).WA, 0, 1e-12, 'no net water at the tip');
  near(m.W.uR(15), 0.0624 * 10 * (1 - 10 / 34), 1e-12, 'behind, at the excavation'); assert.ok(S.side(m, 20).PP < S.side(S.model({ layers: [sand(60, 32, 115, 125)], H: 15, zt: 27, water: { zr: 5, zf: 15, flow: 'none' } }), 20).PP, 'the upward flow takes passive resistance away');
});

test('undrained clay: s - 2su, never below the least pressure; passive s + 2su', () => {
  const m = S.model({ layers: [clay(60, 600, 115)], H: 15, zt: 25 });
  near(S.side(m, 15, true).EH, Math.max(15 * 0.115 - 1.2, 0.035 * 15, 0.25 * 15 * 0.115), 1e-12, 'at 15 ft: 0.525 = 1.725 - 1.2 = 0.035 x 15'); near(S.side(m, 4).EH, 0.14, 1e-12, 'least pressure 0.035 x 4'); assert.ok(S.side(m, 4).minA);
  near(S.side(m, 25, true).PP, 10 * 0.115 + 1.2, 1e-12, 'passive'); near(S.side(m, 15, false).PP, 1.2, 1e-12, 'at the excavation line');
});

test('surcharges: limits of the elastic solution', () => {
  near(S.strip(1, 0, 1e9, 10), 1, 1e-6, 'a strip from the wall to infinity: 2q/pi x pi/2 = q'); near(S.strip(0.5, 9.95, 10.05, 8), S.line(0.05, 10, 8), 1e-6, 'a thin strip = a line');
  // strip 1 ksf, 5 to 15 ft, z = 10: a = 26.565, d = 56.310 - 26.565 = 29.745 deg = 0.51915; 2/pi (0.51915 - 0.49614 cos 82.875) = 0.2913
  near(S.strip(1, 5, 15, 10), 0.2913, 2e-4, 'strip by hand');
  // point 10 kip at x = 6, z = 6, nu 0.5: R2 = 72, 10/(72 pi) x 3 x 6 x 36/610.94 = 0.04689
  near(S.point(10, 6, 0, 6), 0.04689, 1e-4, 'point by hand'); let sum = 0; for (let y = -2000; y < 2000; y += 0.5) sum += S.point(1, 6, y + 0.25, 6) * 0.5; near(sum, S.line(1, 6, 6), 1e-4, 'points in a row = a line');
});

test('apparent pressure: the areas and the ordinates', () => {
  // H 25, supports at 6 and 15 (hn 10), sand 32 deg, 120 pcf: Ka 0.3073; TL = 0.65 x 0.3073 x 0.12 x 625 = 14.98; p = 14.98/(25 - 2 - 3.333) = 0.7617
  const a = S.apparent({ H: 25, h1: 6, hn1: 10, n: 2, soil: 'sand', g: 120, Ka: S.kaRankine(32) }); near(a.p, 0.7617, 3e-4, 'p'); near(a.TL, 14.98, 0.005, 'TL');
  const area = a.pts.slice(1).reduce((s, q, i) => s + (q[0] - a.pts[i][0]) * (q[1] + a.pts[i][1]) / 2, 0); near(area, a.TL, 1e-9, 'the diagram holds TL');
  const b = S.apparent({ H: 24, h1: 8, n: 1, soil: 'sand', g: 120, Ka: 1 / 3 }); near(b.p, 0.65 / 3 * 0.12 * 24 * 24 / 16, 1e-9, 'one level: TL/(2H/3)'); near(S.apparent({ H: 24, h1: 8, n: 1, soil: 'sand', g: 120, Ka: 1 / 3, k: 2 / 3 }).p, 0.12 * 24 / 3, 1e-9, 'one level, AASHTO: Ka g H'); near(b.pts[2][0], 24 - 32 / 3, 1e-9);
  const c = S.apparent({ H: 30, h1: 6, hn1: 8, n: 3, soil: 'soft', g: 120, su: 500 }); near(c.Ka, 1 - 2 / 3.6, 1e-9, 'soft clay'); near(c.Ns, 7.2, 1e-9, 'Ns');
});

test('earthquake: the increment over the static active pressure, spread over H', () => {
  const m = S.model({ layers: [sand(50, 30, 120, 125)], H: 20, zt: 40, eq: { kh: 0.2, kv: 0 } }); near(total(S.profile(m), 'EQ')[0], (0.4733 - 1 / 3) * 0.12 * 400 / 2, 0.005, 'dP = 3.36 kip/ft'); near(S.side(m, 21).EQ, 0, 1e-12, 'none below the excavation');
});

test('least active pressure of a drained layer with cohesion: as clay, but not above Ka sv', () => {
  // phi 30, 120 pcf, c 500 at 10 ft: sv 1.2, raw 0.4 - 2(0.5)(0.5774) = -0.1774; least max(0.25 x 1.2, 0.035 x 10) = 0.35, under Ka sv = 0.4: 0.35 is used
  const L = c => [{ name: 's', t: 50, kind: 'sand', g: 120, gs: 125, phi: 30, c, su: 0, da: 0, dp: 0, Ka: null, Kp: null }], at = (c, on) => S.side(S.model({ layers: L(c), H: 20, zt: 30, clayMin: on }), 10, true);
  near(at(500).raw, -0.17735, 1e-5, 'raw'); near(at(500).EH, 0.35, 1e-9, 'least'); near(at(500, false).EH, 0, 1e-9, 'switched off'); near(at(10).EH, 0.4 - 0.02 * Math.sqrt(1 / 3), 1e-9, 'a little cohesion: the formula'); near(at(0).EH, 0.4, 1e-9, 'none');
  const d = [{ ...L(5)[0], phi: 40 }], q = S.side(S.model({ layers: d, H: 20, zt: 30 }), 10, true); near(q.EH, S.kaRankine(40) * 1.2, 1e-9, 'never above the pressure without cohesion');
});

test('earthquake: a coefficient from another analysis in place of Mononobe-Okabe', () => {
  const o = { layers: [{ name: 's', t: 50, kind: 'sand', g: 120, gs: 125, phi: 30, c: 0, su: 0, da: 0, dp: 0, Ka: null, Kp: null }], H: 20, zt: 30, opt: { beta: 20 } }, a = S.model({ ...o, eq: { kh: 0.2, kv: 0 } }), b = S.model({ ...o, eq: { kh: 0.2, kv: 0, Kae: 0.7 } });
  assert.ok(!a.eq.ok && b.eq.ok); near(b.eq.dK, 0.7 - S.kae(30, 0, 20, 0, 0), 1e-9, 'dK'); near(b.eq.dP, b.eq.dK * 0.12 * 400 / 2, 1e-9, 'dP');
});
