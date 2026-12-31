// The excavation wall engine (shared/shoring-soil.js, shoring-wall.js, shoring-support.js) and shared/sheet-piles.js against published examples:
//   Caltrans Trenching and Shoring Manual (July 2025), Examples 7-1B, 7-2, 8-1 (one anchor, sheet piles) and 8-2 (four anchors, soldier piles);
//   and 9-1 (a cantilever wall beside a Cooper E80 track);
//   Caltrans Bridge Design Practice 11.2 (October 2022), Sections 11.2.3 and 11.2.4 (AASHTO LRFD, soldier piles);
//   FHWA-IF-99-015 (GEC 4, 1999), Appendix A Design Example 1 (two anchors), Tables 9 and 12.
// Only the inputs and the results are used here, with their equation numbers.
import assert from 'node:assert/strict';
import { test, loadShared } from './harness.mjs';

const C = loadShared('steps.js', 'aisc-w.js', 'aisc-hp-c.js', 'aisc-hss.js', 'sheet-piles.js', 'shoring-soil.js', 'shoring-wall.js', 'shoring-springs.js', 'shoring-support.js', 'shoring-connect.js', 'shoring-model.js', 'shoring-design.js', 'shoring-size.js'), S = C.SharedShoringSoil, W = C.SharedShoringWall, U = C.SharedShoringSupport, SP = C.SharedSheetPiles, D = C.SharedShoringDesign;
const pct = (a, b, t, m) => assert.ok(Math.abs(a / b - 1) <= t / 100, `${m}: ${a} vs published ${b}`), one = { EH: 1, ES: 1, LS: 1, WA: 1, EQ: 1, AEP: 1, RP: 1 };
const soil = (Ka, Kp, g, phi) => [{ name: 's', t: 300, kind: 'sand', g, gs: g + 5, phi: phi || 35, c: 0, su: 0, da: 0, dp: 0, Ka, Kp }], FT = 3.280839895, KPA = 47.88025898, KNM = 14.59390294;

test('Caltrans Example 8-1: one anchor at 10 ft, 25 ft deep, 115 pcf, Ka 1/3', () => {
  const app = S.apparent({ H: 25, h1: 10, n: 1, soil: 'sand', g: 115, Ka: 1 / 3 }); pct(app.p, 0.9344, 0.1, 'largest pressure (8-4-23)'); pct(app.TL, 15.574, 0.1, 'total load (8-4-6)');
  const r = W.solve({ H: 25, layers: soil(1 / 3, 4.7, 115, 30), supports: [10], app }, { ...one, RP: 1 / 1.3 }); assert.ok(r.ok); pct(r.dg.M, 22.494, 0.1, 'moment at the anchor (8-4-38)');
  // the example takes moments about the anchor with no hinge at the excavation: D 6.09 ft at FS 1.3, T 14.387 kip/ft. The hinge gives a longer embedment and 5 % less load.
  assert.ok(r.D > 6.09 && r.D < 6.09 * 1.1, r.D); pct(r.T[0], 14.387, 5, 'anchor load (8-4-22)');
});

test('Caltrans Example 8-2: four anchors, 50 ft deep, piles at 8 ft in 2 ft holes, arching factor 2.8', () => {
  const app = S.apparent({ H: 50, h1: 10, hn1: 10, n: 4, soil: 'sand', g: 125, Ka: 0.31 }); pct(app.p, 1.453, 0.1, 'largest pressure (8-4-47)');
  const at = RP => W.solve({ H: 50, layers: soil(0.31, 3.69, 125), supports: [10, 20, 30, 40], app, wall: { kind: 'soldier', s: 8, b: 2, arch: null } }, { ...one, RP }), r = at(1);
  [[163.567, '8-4-84'], [88.267, '8-4-87'], [116.24, '8-4-90']].forEach(([T, e], i) => pct(r.T[i], T, 0.1, `T${i + 1} (${e})`)); pct(r.dg.M, 279.729, 0.1, 'moment at the first anchor (8-4-81)');
  // the lowest anchor and the embedment: no hinge at the excavation in the example (T4 116.357 kip, D 7.46 ft at 1.5)
  assert.ok(r.T[3] < 116.357 && r.T[3] > 0.9 * 116.357, r.T[3]); assert.ok(at(1 / 1.5).D > 7.46 && at(1 / 1.5).D < 1.2 * 7.46, at(1 / 1.5).D);
});

test('Caltrans Table 8-1: a 300 psf strip from 11 to 30 ft behind the wall', () => {
  [[5, 91], [10, 117], [15, 105], [55, 14], [60, 11]].forEach(([z, p]) => assert.ok(Math.abs(S.strip(300, 11, 30, z) - p) < 1, `at ${z} ft: ${S.strip(300, 11, 30, z)} vs ${p}`));
});

/* Caltrans Bridge Design Practice 11.2 (October 2022), by AASHTO LRFD: piles at 8 ft in 2 ft holes, 125 pcf, phi 35, arching factor 2.8, passive factor 1.0 */
test('Caltrans BDP 11.2.4: anchored soldier pile wall, Strength I, hinge method', () => {
  const app = S.apparent({ H: 50, h1: 10, hn1: 10, n: 4, soil: 'sand', g: 125, Ka: 0.31, k: 2 / 3 }); pct(app.p * 1.35, 2.012, 0.1, 'largest factored pressure (AASHTO Eq. 3.11.5.7.1-2)');
  // its live load strip, already factored by 1.75 (Table 11.2.4-8), added to the diagram: both over the 1.35 the engine puts on it
  const LS = [[0, 0.159], [5, 0.205], [20 / 3, 0.202], [10, 0.184], [20, 0.113], [30, 0.066], [40, 0.039], [130 / 3, 0.0343], [50, 0.025]], e = z => 2.012 * Math.min(1, z / (20 / 3), (50 - z) / (20 / 3));
  const r = W.solve({ H: 50, layers: soil(0.31, 3.69, 125), supports: [10, 20, 30, 40], app: { ...app, pts: LS.map(([z, p]) => [z, (e(z) + p) / 1.35]) }, wall: { kind: 'soldier', s: 8, b: 2, arch: null } }, { ...one, AEP: 1.35, EH: 1.35 });
  [255.45, 124.20, 166.51, 152.35].forEach((T, i) => pct(r.T[i], T, 0.2, `Th${i + 1}, kip`)); pct(r.Rb, 39.91, 0.7, 'reaction at the excavation, kip'); pct(r.D, 8.19, 0.5, 'embedment, ft'); pct(r.dg.M, 454.9, 1.5, 'largest moment, kip-ft');   // 454.9 is from their program; their own forces P1, P2, P8 to P13 about Th1 give 461.4
  assert.ok(Math.abs(r.dg.M - 461.4) < 0.3, r.dg.M);
});

test('Caltrans BDP 11.2.3 and Manual Example 7-1B: cantilever soldier pile wall, 15 ft', () => {
  // their surcharge stops at the excavation, this engine carries it on over the pile width below: at most 2 % more
  const at = (f, qL) => W.solve({ H: 15, layers: soil(0.271, 3.69, 125), qL, wall: { kind: 'soldier', s: 8, b: 2, arch: null } }, { ...one, ...f }), more = (a, b, m) => assert.ok(a >= b * 0.998 && a <= b * 1.02, `${m}: ${a} vs published ${b}`);
  const u = at({ EH: 1.5, LS: 1.75 }, 0.25); more(u.D0, 15.07, 'D0, Strength I'); more(u.D, 18.08, 'D = 1.2 D0'); more(u.dg.M, 654.27, 'moment'); more(u.dg.V, 198.64, 'shear'); more(at({}, 0.25).D0, 12.20, 'D0, Service I'); const t = at({}, 0.072 / 0.271); more(t.D0, 12.272, 'D0 (7-5-51)'); more(t.dg.M, 379.7, 'moment (7-5-58)');
});

test('Caltrans Example 7-2: two layers and water behind the wall', () => {
  const L = (t, g, gs, phi) => ({ name: 's', t, kind: 'sand', g, gs, phi, c: 0, su: 0, da: 0, dp: 0, Ka: null, Kp: null }), m = S.model({ layers: [L(4, 130, 130, 37), L(100, 102.4, 102.4, 30)], H: 30, zt: 40, water: { on: true, zr: 10, zf: 30, flow: 'none' } });
  [[4, true, 129.48], [4, false, 173.16], [10, true, 377.76], [30, true, 644.16]].forEach(([z, up, p]) => pct(S.side(m, z, up).EH * 1000, p, 0.3, `at ${z} ft`)); pct(S.side(m, 30, true).WA * 1000, 1248, 0.1, 'water at 30 ft');
});

test('FHWA GEC 4 Design Example 1: two anchors, 10 m deep, 18 kN/m3, 33 degrees', () => {
  const Ka = S.kaRankine(33), g = 18 / 0.1570874638, app = S.apparent({ H: 10 * FT, h1: 2.5 * FT, hn1: 3.75 * FT, n: 2, soil: 'sand', g, Ka }); pct(app.p * KPA, 43.6, 0.2, 'largest pressure, kPa'); assert.ok(Math.abs(Ka * 11 - 3.2) < 0.05, 'surcharge, kPa');
  const r = W.solve({ H: 10 * FT, layers: soil(null, null, g, 33), supports: [2.5 * FT, 6.25 * FT], app, qL: 11 / KPA }, one); assert.ok(r.ok, r.why); assert.ok(Math.abs(r.dg.M * 4.44822 - 76) < 0.5, `moment at the upper anchor, kN-m/m: ${r.dg.M * 4.44822}`);
  // the example shares the load by tributary areas (168, 172 and 37 kN/m), this engine by hinges: the same total
  pct((r.T[0] + r.T[1] + r.Rb) * KNM, 168 + 172 + 37, 0.3, 'total load, kN/m');
});

test('FHWA GEC 4 Table 12: thickness of temporary timber lagging', () => {
  const t = (s, H, L) => U.lagTable(s, H, L).t; assert.equal(t('comp', 22, 5), 2); assert.equal(t('comp', 25, 6.8), 3); assert.equal(t('comp', 25.1, 7.5), 4); assert.equal(t('comp', 60, 10), 5); assert.equal(t('diff', 22, 7.1), 4); assert.equal(t('diff', 40, 7), 4); assert.equal(t('diff', 40, 9), 5); assert.equal(t('dang', 15, 8), 5); assert.equal(t('dang', 20, 8), 6); assert.equal(t('dang', 30, 7), 6);
  [['dang', 15, 9], ['dang', 30, 8], ['dang', 36, 5], ['comp', 61, 5], ['diff', 20, 10.1]].forEach(a => { const q = U.lagTable(...a); assert.equal(q.t, null, a.join()); assert.ok(q.why, a.join()); }); assert.equal(U.lagTable('', 20, 6), null);
  // never thinner for a longer span, a deeper excavation or a worse soil
  for (let L = 4; L <= 10; L += 0.5) for (const H of [10, 15, 20, 25, 30, 35]) { const v = ['comp', 'diff', 'dang'].map(s => { const q = U.lagTable(s, H, L).t; return q == null ? 99 : q; }); assert.ok(v[0] <= v[1] && v[1] <= v[2], `${H} ${L} ${v}`); }
});

test('the timber table is a check of the soldier pile wall: open until the soil is chosen, then met by a thicker board', () => {
  const M = C.SharedShoringModel.of('soldier'), P = M.defaults(), c = Q => D.run(Q).checks.find(x => x.id === 'lag.table'); assert.equal(c(P).st, 'open'); P.lag.soil = 'comp'; assert.equal(c(P).st, 'pass'); P.lag.soil = 'dang'; assert.equal(c(P).st, 'fail'); assert.equal(c(P).step, 'lt.t');
  const z = C.SharedShoringSize.size(P); assert.equal(z.changes.find(x => x.path === 'lag.t').to, 5); P.pile.s = 11; assert.equal(c(P).st, 'fail'); assert.equal(c(P).ratio, null); P.lag.type = 'precast'; assert.equal(c(P), undefined);
});

test('sheet piles: the maker table, and its own weights, areas and moduli agree', () => {
  assert.equal(SP.names().length, 11); SP.ROWS.forEach(r => { const s = SP.get(r[0]); pct(s.A * 490 / 144, s.w, 0.6, `${s.name} weight`); pct(2 * s.I / s.h, s.S, 1, `${s.name} S = 2I/h`); assert.ok(s.tw <= s.tf); });
  assert.equal(SP.get('PZC 26').S, 48.4); assert.equal(SP.get('PZC 18').I, 255.5); assert.equal(SP.get('PZ 22'), null); assert.equal(SP.pick('PZC 18', 40).name, 'PZC 25'); assert.equal(SP.pick('PZC 25', 48.8).name, 'PZC 28'); assert.equal(SP.pick('PZ 40', 70), null);
  const P = C.SharedShoringModel.of('sheet').defaults(), s = SP.get(P.sheet.name); Object.keys(s).forEach(k => assert.equal(P.sheet[k], s[k], `starting section, ${k}`));
  Object.assign(P.sheet, SP.get('PZC 12')); P.geom.H = 30; P.De = 20; P.sup[0].z = 10; const z = C.SharedShoringSize.size(P), q = z.changes.find(x => x.path === 'sheet.name'); assert.ok(q && z.sheet.name === q.to && z.sheet.S === SP.get(q.to).S, JSON.stringify(z.changes));
});

test('Caltrans Example 9-1: a cantilever soldier pile wall 15 ft deep, Cooper E80 track 14 ft away', () => {
  const M = C.SharedShoringModel.of('soldier'), P = M.defaults(), t = M.local({ type: 'rail', S: 14 }), q = S.rail(t); pct(q.q, 1778, 0.1, 'strip (9-4-1), psf'); assert.deepEqual([q.x1, q.x2], [9.5, 18.5]);
  [[0, 0], [5, 431], [10, 449], [15, 326], [30, 98], [32, 85]].forEach(([z, p]) => assert.ok(Math.abs(1000 * S.one(t, z) - p) < 0.6, `Table 9-1 at ${z} ft: ${1000 * S.one(t, z)} vs ${p}`));
  pct(S.rail({ E: 80, S: 20, H1: 3 }).q, 80000 / (5 * 12), 1e-9, 'ties 3 ft above the wall');
  P.basis = 'asd'; P.geom.H = 15; P.sup = []; P.De = 24; P.soil.layers = [M.layer({ t: 100, g: 125, gs: 130, phi: 35 })]; P.sur.qL = 0; P.sur.local = [t]; Object.assign(P.pile, { type: 'W', name: 'W12X336', s: 8, hole: 24, Fy: 36 });
  const r = D.run(P), v = r.fin.cases.SV.r; pct(v.dg.zM - 15, 8.35, 0.5, 'point of zero shear below the excavation, ft (9-4-43)');
  // (9-4-44) gives a driving moment of 1044.921 kip-ft and a resisting one, and reports the first. The net with its y of 7.946 ft is 1044.921 - 1.257625 (7.946)^3 / 3 = 834.6: the
  // example joins the surcharge by straight lines between points 5 ft apart (41.72 kip above the excavation), the engine takes the curve (44.13 kip): 5.8 % more moment.
  assert.ok(v.dg.M > 834.6 && v.dg.M < 1.06 * 834.6, v.dg.M);
  // the same moment from the pressures alone, summed here
  const ka = Math.tan(27.5 * Math.PI / 180) ** 2, p = z => (z < 15 ? 8 : 2) * (ka * 0.125 * z + S.strip(80 / 45, 9.5, 18.5, z)) - (z < 15 ? 0 : 5.6 / ka * 0.125 * (z - 15)), y = v.dg.zM; let m = 0; for (let i = 0; i < 20000; i++) { const z = (i + 0.5) * y / 20000; m += p(z) * (y - z) * y / 20000; } pct(v.dg.M, m, 0.05, 'moment');
  assert.ok(v.D > 18.12 && v.D < 1.1 * 18.12, `embedment ${v.D} (9-4-35: 18.12 by the rigorous method)`);
  // the railroad's limits: 15 ft from the track, a cantilever soldier pile wall not over 8 ft, 3/8 in
  const c = id => r.checks.find(x => x.step === id); assert.equal(c('rr.s').ok, false); pct(c('rr.h').ratio, 15 / 8, 1e-6, 'depth'); assert.equal(c('rr.f').ok, true); pct(c('de.rl').ratio, r.defl.y / 0.375, 1e-6, 'deflection'); P.crit.rail = false; assert.ok(!D.run(P).checks.some(x => x.group === 'Railroad'));
  P.crit.rail = true; [[16, 0.375], [18, 0.5], [24.9, 0.5], [25, 1.8]].forEach(([d, y]) => { t.S = d; pct(D.run(P).rail.defl, y, 1e-6, `limit at ${d} ft`); });
});
