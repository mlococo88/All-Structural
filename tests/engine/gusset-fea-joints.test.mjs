// shared/gusset-fea.js (window.SharedGussetFea) on whole gusset plates (GPFEA, 2026-12-24): published failure loads found by other programs and in tests.
//  1. AASHTO, The Manual for Bridge Evaluation, 4th Edition (2026), Appendix A, Examples A12 (joint L16), A13 (joint U10) and A14 (joint L8, section
//     loss), refined finite element resistance (Article 6A.6.12.6.11): force of the compression member at failure, both plates, 3773, 2390 and
//     1316 kips, all by out-of-plane buckling of the plate at the end of that member; rating factors, Inventory / Operating, 0.82 / 1.06,
//     -0.22 / -0.28 and 1.30 / 1.68 (0.90 phi_s phi_c R_DL, gamma 1.25 on dead load, 1.75 / 1.35 on live load). Only dimensions, forces and results
//     are used, scaled from the figures where not printed: member sections, lengths and the depth of the members are therefore approximate, and the
//     agreement asked for is that of C6A.6.12.6.11 between good models and tests (9 %).
//  2. University of Alberta tests of gusset plates in compression, Yam & Cheng (1993), specimens GP2 and SP2 (one plate, two edges fixed, one member
//     that can sway): test load, and the load of an independent CalculiX model of the same specimen (open data, github.com/rpakishore/open-gusset).
import assert from 'node:assert/strict';
import { test, loadShared } from './harness.mjs';

const F = loadShared('plate-fea.js', 'gusset-fea.js').SharedGussetFea, E = 29000;
const within = (a, b, tol, msg) => assert.ok(Math.abs(a / b - 1) <= tol, `${msg}: ${a.toFixed(1)} vs ${b} (${((a / b - 1) * 100).toFixed(1)} %, allowed ${tol * 100} %)`);
/* hollow box w (in the plane of the plate) x d x t; holes: { distance across: [first, spacing or list of spacings, number] } */
const box = (w, d, t) => ({ A: 2 * t * (w + d - 2 * t), Ii: (d * w ** 3 - (d - 2 * t) * (w - 2 * t) ** 3) / 12, Io: (w * d ** 3 - (w - 2 * t) * (d - 2 * t) ** 3) / 12, J: 2 * t * (w - t) ** 2 * (d - t) ** 2 / (w + d - 2 * t) });
const holes = (rows, Ru, d) => rows.flatMap(([ts, s0, p, n]) => ts.flatMap(t => { const out = []; let s = s0; const k = Array.isArray(p) ? p.length + 1 : n; for (let i = 0; i < k; i++) { out.push({ s, t, Ru, d }); s += Array.isArray(p) ? p[i] : p; } return out; }));
const curve = (Fy, Fu) => [[0, Fy], [0.015 - Fy / E, 1.001 * Fy], [0.05, Fy + 0.65 * (Fu - Fy)], [0.15, Fu]], rep = (n, v) => Array(n).fill(v), pm = (...v) => v.flatMap(x => [-x, x]);
const mem = (id, ang, L, sec, rows, Ru, d, o) => ({ id, ang: ang * Math.PI / 180, L, ...sec, holes: holes(rows, Ru, d), ...o }), chord = { held: true };
const ell = (x, y, a, b) => Array.from({ length: 24 }, (_, k) => [x + a * Math.cos(k * Math.PI / 12), y + b * Math.sin(k * Math.PI / 12)]), rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

const J = {
  A12: () => { const d = 1, Ru = 36.8, z = 24.75 / 2, r = [[pm(15.5, 8), 4, [4, 7.5, ...rep(8, 7)]], [pm(12), 4, [8, ...rep(9, 7)]], [pm(2.88), 12, 3.5, 19], [pm(4), 4, 0, 1]]; return { comp: 4, amp: 0.2, D: [-3653, -1100, 2050, 30, -1790], L: [-783, -169, 483, 16, -442], pub: { P: 3773, RF: 0.82 }, phi: 0.9 * 0.9 * 0.939,
    model: { poly: [[-77, -18.25], [59.75, -18.25], [59.75, 66.4375], [50.8125, 73.5], [-69.6875, 73.5], [-77, 66.1875]], faces: [{ z: -z, t: [0.75] }, { z, t: [0.75] }], curve: curve(45, 80), cont: [0, 1], members: [mem('M1', 180, 566, box(36.5, 23.75, 2), r, Ru, d, { ...chord, fixA: true }),
      mem('M5', 0, 566, box(36.5, 23.75, 1.2), [[pm(15.5, 8), 4, [4.75, 8.5, 4.25, ...rep(9, 4)]], [pm(12, 4), 4, [9, 8.5, ...rep(9, 4)]], [[0], 8.75, [8.5, 4.25, ...rep(9, 4)]]], Ru, d, chord),
      mem('M2', 134.2, 816, box(32.5, 23.75, 1.5), [[[-19.63], 38.75, 4, 5], [[-13.5], 30.75, [4, 4, 4, 8, 4, 4, 8.69, 7.5, 12]], [[-10], 34.75, [4, 4, 4, 4, 4, 4, 4, 8.19, 7.44, 12.56]], [[-6], 30.75, [4, 4, 4, 4, 8, 4, 4, 4.69, 3.5, 4, 7.44, 4.56, 8]], [[-2], 30.75, [4, 4, 4, 8, 8, 8.69, 3.5, 8, 7.44, 4.56, 8]], [[2], 34.75, [4, 4, 4, 8, 8, 4.69, 3.5, 4, 8, 7.44, 4.56]], [[6], 38.75, [4, 4, 4, 8, 4, 4.69, 3.5, 4, 4, 8, 7.44, 4.56]], [[10], 46.75, [4, 4, 4, 4, 4.69, 3.5, 4, 4, 4, 8]], [[13.5], 46.75, [4, 4, 4, 4, 4.69, 3.5, 4, 4, 4, 4]], [[19.63], 54.75, [4, 4, 4.69, 3.5]]], Ru, d),
      mem('M3', 90, 576, box(14.5, 23.75, 0.6), [[pm(4), 21.38, [3.62, 3.63, 3.62, 3.63, 3.62, 3.63, 5.81, 4, 4.06, 5.25, 4.5, 4.5]]], Ru, d),
      mem('M4', 51.1, 900, box(36.5, 23.75, 1.2), [[[-15.5], 42.75, [4, 4, 4, 4, 4.75, 3.94, 5.62]], [[-12], 42.75, [4, 4, 4, 4, 4.75, 3.94, 5.62, 3.5]], [[-8], 38.75, [4, 4, 4, 4, 4, 4.75, 3.94, 5.62, 6.38]], [[-4], 38.75, [4, 4, 4, 4, 4, 4.75, 3.94, 5.62, 3.19, 6.69, 4]], [[0], 38.75, [4, 4, 4, 4, 4, 4.75, 3.94, 5.62, 6.69]], [[4], 38.75, [4, 4, 4, 4, 4, 4.75, 6.38, 6.68, 6.38, 4]], [[8], 38.75, [4, 4, 4, 4, 4, 7.94, 6.69, 6.06, 3.5]], [[12], 38.75, [4, 4, 4, 4, 8.75, 6.69, 6.06, 3.5]], [[15.5], 38.75, [4, 4, 4, 4, 6, 6.69, 8.81]]], Ru, d)] } }; },
  A13: () => { const d = 1, Ru = 42.1, z = 21.5 / 2, Fy = 51; return { comp: 1, amp: 0.2, D: [1551, -1680, 271, 1432, -486], L: [596, -608, 269, 543, -438], pub: { P: 2390, RF: -0.22 }, phi: 0.9 * 0.9 * 0.965,
    model: { poly: [[-48.25, 14], [-48.25, -42.98], [-26.37, -59.171], [44.25, -57.974], [55.75, -47.04], [55.75, 14]], faces: [{ z: -z, t: [0.5] }, { z, t: [0.5] }], curve: curve(Fy, 80), links: [[-14.69, 14.25 * 0.375, 9], [14.68, 19 * 0.375, 9], [0, 27.5, 8]].map(([y, A, l]) => ({ i: 0, j: 4, y, k: E * A / l, Ny: A * Fy })), members: [
      mem('M1', 180, 456, box(28, 20.5, 1), [[pm(11.5), 2, [...rep(10, 4), 4.5]], [pm(8.25), 2, 4, 2], [pm(5), 2, [4, 8, 8, 8, 8, 8.5]], [pm(1.75), 2, [4, 4, 8, 8, 8, 8]]], Ru, d, { ...chord, fixA: true }),
      mem('M2', 233.49, 767, box(28, 20.5, 1.2), [[pm(12.25), 37, 3.5, 8], [pm(8.75, 5.25, 1.75), 30, 3.5, 10]], Ru, d),
      mem('M3', 270, 547, box(15, 20.5, 0.6), [[pm(5.75), 18, 5.5, 8], [pm(2.25), 18, 11, 4]], Ru, d),
      mem('M4', 313.645, 661, box(24, 20.5, 1), [[pm(10.25), 35, 3.5, 10], [pm(6.25), 31.5, [...rep(10, 3.5), 4.25]], [pm(2.25), 28, [...rep(11, 3.5), 4.25]]], Ru, d),
      mem('M5', 0, 456, box(28, 20.5, 0.8), [[pm(11.5), 2, 4, 14], [pm(8.25), 2, [4, 4, 44]], [pm(5), 2, [4, 8, 4, 8, 8, 8, 8]], [pm(1.75), 2, [4, 4, 4, 8, 8, 8, 8, 8]]], Ru, d, chord)] } }; },
  A14: () => { const d = 0.875, Ru = 32.2, z = 21.5 / 2, Fy = 53, zones = [{ poly: rect(-25.53, -0.03, 5.2875, 7.9125), t: [0.35] }, { poly: rect(-25.53, -0.03, 6.0375, 7.1625), t: [0.25] }, { poly: rect(-19.53, -10.53, 6.0375, 7.1625), t: [0] }, { poly: ell(-6, 10.5, 2, 1.125), t: [0] }]; return { comp: 2, amp: 0.13, D: [272, -219, -521, 443], L: [68, -55, -130, 111], pub: { P: 1316, RF: 1.30 }, phi: 0.9 * 0.85 * 0.94,
    model: { poly: [[-36.11, -6.8125], [21, -6.8125], [21, 35.89], [9.68, 40.41], [-26.86, 41.96], [-36.11, 34.32]], faces: [{ z: -z, t: [0.5], zones }, { z, t: [0.5], zones }], curve: curve(Fy, 80), links: [[7, 20.25 * 0.375, 8], [-7, 20.25 * 0.375, 8], [0, 9, 6]].map(([y, A, l]) => ({ i: 0, j: 1, y, k: E * A / l, Ny: A * Fy })), members: [
      mem('M1', 180, 486, box(13.625, 21, 0.75), [[pm(4.5), 1.5, 3, 12], [pm(1.5), 1.5, [3, 6, 6, 6, 6, 6]]], Ru, d, { ...chord, fixA: true }),
      mem('M4', 0, 486, box(13.625, 21, 0.75), [[pm(4.5), 1.5, 3, 7], [pm(1.5), 1.5, [3, 6, 6]]], Ru, d, chord),
      mem('M2', 129.5, 470, box(13.625, 21, 0.75), [[pm(4.5, 1.5), 17.62, 3, 11]], Ru, d),
      mem('M3', 68.2, 470, box(12, 21, 0.75), [[pm(4.5, 1.5), 12.62, 3, 10]], Ru, d)] } }; }
};
/* factored dead load / phi first, then factored live load / phi to failure: the factor of the live load is the rating factor; failure under dead load at f < 1 gives
   RF = -(1 - f) D / L of the compression member */
function rate(id, f, loss = true, opt) { const j = J[id](), M = j.model; if (!loss) M.faces.forEach(q => { delete q.zones; }); const r = F.run({ model: M, comp: [j.comp], mesh: { f }, cases: [{ name: id, stages: [{ N: j.D.map(x => 1.25 * x / j.phi) }, { N: j.L.map(x => 1.75 * x / j.phi) }], imp: [{ i: j.comp, amp: j.amp }] }], opt }), c = r.results[0], D = -1.25 * j.D[j.comp], L = -1.75 * j.L[j.comp];
  return { P: (c.stage ? D + c.lam * L : c.lam * D) / j.phi, RF: c.stage ? c.lam : -(1 - c.lam) * D / L, mode: c.mode, c, el: r.mesh.stats.elements, pub: j.pub, j }; }
const check = (id, f, tolP, tolRF, opt) => { const r = rate(id, f, true, opt); assert.equal(r.mode, 'peak'); within(r.P, r.pub.P, tolP, `${id}: member force at failure`); assert.ok(Math.abs(r.RF - r.pub.RF) <= tolRF, `${id}: RF ${r.RF.toFixed(3)} vs ${r.pub.RF}`); const w = r.c.members.map(m => Math.abs(m.w)); assert.equal(w.indexOf(Math.max(...w)), r.j.comp, 'the compression member sways'); console.log(`       ${id}: P ${r.P.toFixed(0)} (published ${r.pub.P}), RF ${r.RF.toFixed(3)} / ${(r.RF * 1.75 / 1.35).toFixed(3)} (published Inventory ${r.pub.RF}), ${r.el} elements`); return r; };

/* the published A14 load is a peak load; the strain limit of 4 % (NCHRP practice, not in the MBE) is met earlier here, at the ends of the slot */
test('MBE Example A14, joint L8 with section loss: 1316 kips, RF 1.30 / 1.68; the plates without loss carry more; the strain limit comes first at the slot', () => { const a = check('A14', 1.35, 0.05, 0.2, { eps: 1 }), b = rate('A14', 1.35, false); assert.ok(b.P > 1.12 * a.P, 'without section loss: ' + b.P.toFixed(0)); const h = a.c.hist, k = h.findIndex(q => q.em >= 0.04); assert.ok(k > 0 && k < a.c.at - 1 && h[k].stage === 1 && h[k].lam < a.c.lam && h[k].lam > 0.4 * a.c.lam, 'strain limit before the largest load, at ' + (k > 0 ? h[k].lam : k)); }, { quick: () => { check('A14', 1.35, 0.05, 0.2, { eps: 1 }); } });
test('MBE Example A13, joint U10: 2390 kips, RF -0.22 / -0.28 (fails under factored dead load)', () => { check('A13', 1.35, 0.06, 0.15); }, { quick: () => { check('A13', 1.8, 0.07, 0.15); } });
test('MBE Example A12, joint L16: 3773 kips, RF 0.82 / 1.06', () => { check('A12', 1.35, 0.06, 0.2); }, { quick: 'skip' });

test('University of Alberta tests GP2 and SP2: within 7 % of the tests’ analysis by CalculiX, never far above the test', () => {
  const mm = 1 / 25.4, MPa = 1 / 6.894757, kN = 1 / 4.448222;
  for (const [id, a, b, nr, amp, test, ccx] of [['GP2', 500, 400, 4, 1.609, 1356, 1476], ['SP2', 850, 700, 6, 4.149, 1010, 1049]]) {
    const c = 125, x0 = (a - c / 2) - (b - c / 2), s0 = (b - c / 2) * Math.SQRT2, L0 = 50 + 70 * (nr - 1) + 50, H = Array.from({ length: 2 * nr + 2 }, (_, i) => [-74, -37, 0, 37, 74].map(t => ({ s: (s0 - 3 - (L0 - 6) * i / (2 * nr + 1)) * mm, t: t * mm, Ru: 1e5, d: 0.5 }))).flat();
    const poly = [[0, 0], [a, 0], [a, b - c], [a - c, b], [0, b]].map(p => [(p[0] - x0) * mm, p[1] * mm]), mesh = F._.polyMesh(poly, () => 17 * mm), fix = []; mesh.xy.forEach((p, i) => { if (p[1] < 1e-6 || p[0] < -x0 * mm + 1e-6) for (let d = 0; d < 5; d++) fix.push([0, i, d]); });
    const S = F.build({ mesh, E: 210200 * MPa, faces: [{ z: 0, t: [9.8 * mm] }], curve: [[0, 305 * MPa], [1, 305.3 * MPa]], fix, kz: 1e4, members: [{ ang: Math.PI / 4, L: (s0 + 400) * mm, A: 1000, Ii: 1e5, Io: 1e5, J: 1e5, holes: H, end: [1, 3, 4, 5] }] }); F.imperfection(S, [{ i: 0, amp: amp * mm }]);
    const it = F.path(S, [{ N: [-ccx * kN], residual: false }], { dl0: 0.3, maxSteps: 60, eps: 1 }); let r; while (!(r = it.next()).done); assert.equal(r.value.mode, 'peak'); within(r.value.lam * ccx, ccx, 0.07, id + ' against CalculiX, kN'); within(r.value.lam * ccx, test, 0.15, id + ' against the test, kN'); console.log(`       ${id}: ${(r.value.lam * ccx).toFixed(0)} kN (test ${test}, CalculiX ${ccx}), ${S.ne} elements`);
  }
});
