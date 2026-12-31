// shared/shoring-springs.js (window.SharedShoringSprings): the wall on soil springs against a closed form, limit equilibrium, hand calculations and a measured
// wall (FHWA-RD-98-066, Sect. 3.4.1), and its place in the design of the Sheet Pile Wall and Soldier Pile Wall apps.
//   node tests/engine/run.mjs shoring-springs
import { test } from './harness.mjs';
import assert from 'node:assert/strict';
import { W, D, R, near, J, KINDS, of, make } from './shoring-cases.mjs';
const Z = W.SharedShoringSprings, Wa = W.SharedShoringWall, no = { zr: null, zf: null, flow: 'none' };
/* the springs of a project with no water and no local loads, for any bending stiffness */
const inp = (P, w) => st => ({ H: st.H, layers: P.soil.layers, water: no, qD: P.sur.qD / 1000, qL: P.sur.qL / 1000, local: [], opt: { ka: P.soil.ka, kp: P.soil.kp, beta: 0 }, clayMin: P.soil.clayMin, wall: w, eq: null });
const springs = (P, r, o) => Z.run(P, Object.assign({ stages: r.stages, inp: inp(P, r.wall), wall: r.wall, EI: 1e5, sup: r.sup, Ts: r.sup.map(() => 0), shape: D.shape }, o));
const at = (q, s, d) => 12 * s.y[q.z.reduce((m, v, j) => (Math.abs(v - d) < Math.abs(q.z[m] - d) ? j : m), 0)];

test('the beam: a long beam on an elastic foundation with a point load at its end (Hetenyi)', () => {
  const k = 100, EI = 1e4, L = 60, n = 241, h = L / (n - 1), z = Array.from({ length: n }, (_, i) => i * h), b = Z.beam(z, EI), lim = [], q = z.map(() => 0), w = i => (i === 0 || i === n - 1 ? h / 2 : h), be = (k / (4 * EI)) ** 0.25;
  z.forEach((_, i) => { b.spring(i, 1); lim.push([0, 2 * k * w(i), 1, 1]); q[i] = -k * w(i); }); q[0] += 10; const r = b.step({ lim, q });
  assert.ok(r.ok); near(r.y[0], 2 * 10 * be / k, 1e-4, 'y at the end, 2 P beta / k'); near(Math.max(...r.M), 0.3224 * 10 / be, 0.03, 'largest moment, 0.3224 P / beta'); near(r.sumV, 0, 1e-4, 'force'); near(r.endM, 0, 1e-3, 'moment');
});

test('the shift: a spring that yields keeps its movement for the next stage', () => {
  // a stiff element that moves as a block; at each end a soil spring from -5 to 5 kip over 1 ft (10 kip/ft) and a support of 1 kip/ft.
  // 12 kip: the soil yields at 10 kip, the supports take 2, y = 2/2 = 1 ft, of which 1 - 0.5 = 0.5 ft stays. Load off: 20(y - 0.5) + 2y = 0, y = 10/22 ft
  const b = Z.beam([0, 1], 1e6), lim = [0, 1].map(() => [-5, 5, 0.5, 0.5]), sup = [0, 1].map(i => ({ i, k: 1, T0: 0, y0: 0 })); [0, 1].forEach(i => b.spring(i, 1));
  let r = b.step({ lim, q: [6, 6], sup }); assert.ok(r.ok); near(r.y[0], 1, 1e-5, 'loaded'); near(r.P[0].sh, 0.5, 1e-5, 'what stays'); near(r.T[0], 1, 1e-5, 'support');
  r = b.step({ lim, q: [0, 0], sup }); near(r.y[0], 10 / 22, 1e-5, 'unloaded'); r = b.step({ lim, q: [-4, -4], sup }); near(r.y[0], 2 / 22, 1e-5, 'pushed back with 8 kip: 20(y - 0.5) + 2y = -8'); near(r.T[0], 2 / 22, 1e-5, 'support');
  r = b.step({ lim, q: [-6, -6], sup }); assert.equal(r.ok, false, '12 kip back is more than the soil holds, and a support cannot pull');
});

test('the toe of a pile in sand: the coefficients of Fig. 91, and the curve by hand', () => {
  // read off Fig. 91b at 30, 35 and 40 degrees
  [[30, 1.9, 2.65, 29], [35, 3, 3.4, 53], [40, 4.6, 4.35, 101]].forEach(([p, a, b, c]) => { const C = Z.api(p, 1, 1, 1, 1e9).C; near(C[0], a, 0.12, `C1 at ${p}`); near(C[1], b, 0.1, `C2 at ${p}`); near(C[2], c, 0.05 * c, `C3 at ${p}`); });
  assert.deepEqual([25, 30, 33, 36, 45].map(p => [Z.k91(p), Z.k91(p, true)]), [[10, 10], [48, 34], [96, 65], [160, 96], [280, 158]]);
  // 34 degrees, 2.5 ft wide, 5 ft down at 0.6 ksf: Pus = (2.72(5) + 3.25(2.5))(0.6) = 13.0; Pud = 47.3(2.5)(0.6) = 71; A = 3 - 0.8(5)/2.5 = 1.4: 18.3 kip/ft
  const a = Z.api(34, 2.5, 5, 0.6, 1e9); near(a.Pus, 13.0, 0.1, 'Pus'); near(a.Pud, 71, 0.3, 'Pud'); near(a.A, 1.4, 1e-9, 'A'); near(a.Pu, 18.3, 0.1, 'A Pu'); assert.equal(Z.api(34, 2.5, 5, 0.6, 15).Pu, 15, 'not over the passive pressure on the spacing');
  // the two springs follow the tanh within 3.5 %, plus rounding
  const P = 10, k = 100, b = Z.beam([0, 1], 1); [1, -1].forEach(s => b.spring(0, s)); for (let u = -0.4; u <= 0.4; u += 0.01) { const v = b.law(Z.two(1, P, P, k), -u)[0] - b.law(Z.two(0, P, P, k), u)[0]; near(v, P * Math.tanh(k * u / P), 0.036 * P, `at ${u.toFixed(2)} ft`); }
});

test('limit equilibrium: a cantilever loses its balance at the depth where the soil on both sides is at its limit', () => {   // sheet pile, sand, no load: the exact depth by the two limit diagrams, forces and moments
  const P = make('sheet', 'cantilever'); P.sur.qL = 0; P.spr = { on: true, ka: 1 }; P.soil.layers = P.soil.layers.slice(0, 1); const r = D.run(P), Ka = r.fin.m.K[0].Ka, Kp = r.fin.m.K[0].Kp, L = P.soil.layers[0], H = P.geom.H, g = L.g / 1000, N = 2000;
  const M = Dd => { const zt = H + Dd, h = zt / N, S = c => { let F = 0, m = 0; for (let i = 0; i < N; i++) { const z = (i + 0.5) * h, f = Math.max(0, z - H), p = z < c ? Ka * g * z - Kp * g * f : Kp * g * z - Ka * g * f; F += p * h; m += p * (zt - z) * h; } return [F, m]; }; let a = H, b = zt; for (let i = 0; i < 40; i++) { const c = (a + b) / 2; if (S(c)[0] < 0) b = c; else a = c; } return S((a + b) / 2)[1]; };
  let lo = 2, hi = 30; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (M(m) > 0) lo = m; else hi = m; }
  P.De = 1.03 * hi; assert.ok(springs(P, r).ok, `stands at 1.03 x ${hi.toFixed(2)} ft`); P.De = 0.97 * hi; assert.ok(!springs(P, r).ok, `falls at 0.97 x ${hi.toFixed(2)} ft`);
});

test('the stages: lock-off, the load of the support, the balance, a finer mesh', () => {
  KINDS.forEach(k => {
    const P = make(k, 'start'), r = D.run(P), q = r.spr, s = q.sup[0], n = i => q.steps[i]; assert.ok(q.ok); assert.equal(q.steps.length, 3); assert.match(n(1).name, /locked off/);
    const e = P.sup[0], A = e.tendon.n * e.tendon.A, c2 = Math.cos(e.ang * Math.PI / 180) ** 2; near(s.k, A * 28500 * c2 / (12 * (e.Lu + e.Lb / 2)), 1e-9, 'stiffness by hand'); near(s.T0, 0.75 * r.lv[0].Ts, 1e-9, '75 % of the service load');
    near(n(1).T['Support 1'], s.T0, 1e-9, 'locked off'); const i = q.z.findIndex(z => Math.abs(z - e.z) < 1e-6); near(n(2).T['Support 1'], s.T0 + 12 * s.k * s.share * (n(2).y[i] - n(1).y[i]), 1e-6, 'its load follows the wall'); near(s.share, k === 'sheet' ? 1 / e.sx : P.pile.s / e.sx, 1e-12, 'share');
    q.steps.forEach(x => { const m = Math.max(...x.M.map(Math.abs)); near(x.sumV, 0, 1e-3, 'force'); near(x.endM / m, 0, 1e-3, 'moment at the tip'); }); const b = q.work.find(w => w.id === 'sg.e'), v = b.sub.split(' + ').map(Number); near(b.value, v[0] + v[1], 0.02, 'the balance as printed');
    P.sur.qL = 0; const f = [0.5, 0.25].map(dz => springs(P, r, { dz }).worst.max.y); near(f[0] / f[1], 1, 0.01, 'mesh'); });
});

test('a measured wall: Texas A&M, 25 ft deep with one anchor (FHWA-RD-98-066 Sect. 3.4.1, Tables 26 to 28)', () => {   // two channels at 8 ft, 5 ft toe; anchor at 9 ft, 30 degrees, locked off at 68.6 kip; Ka 0.15 above the excavation, half of 0.30
  const M = of('soldier'), P = M.defaults(); P.geom.H = 25; P.De = 5; P.geom.over = 1; P.geom.beta = 0; P.sur.qL = P.sur.qD = 0; P.soil.layers = [M.layer({ kind: 'sand', phi: 32, g: 115, gs: 125, Ka: 0.3 })]; Object.assign(P.pile, { s: 8, drilled: false, type: 'HP', name: 'HP10X57' });
  P.sup = [M.support('tieback', { z: 9, ang: 30, wale: false, Lu: 15, Lb: 24, lock: 100, tendon: { type: 'bar', n: 1, A: 1.25, fu: 150 } })]; P.spr = { on: true, ka: 0.5 }; const r = D.run(P), q = springs(P, r, { EI: 1.25e10 / 144000, Ts: [68.6 * Math.cos(Math.PI / 6)] }), [a, b, c] = q.steps; assert.ok(q.ok); near(r.wall.b, 10.2 / 12, 0.01, 'flange');
  // published predictions: 0.71 in and 39 kip-ft; 0.72 in and 90 kip-ft; 0.61 in at the top, 119 and 53 kip-ft. Measured at the end: 0.76 in at the top, 0.25 in at the anchor, 0.33 in 21 ft down
  near(at(q, a, 0), 0.71, 0.12, 'excavated 10 ft: top'); near(a.Mx, 39, 5, 'moment'); near(at(q, b, 0), 0.72, 0.08, 'locked off: top'); near(b.Mx, 90, 8, 'moment'); near(at(q, c, 0), 0.61, 0.08, 'excavated 25 ft: top'); near(at(q, c, 9), 0.25, 0.08, 'at the anchor'); near(-c.Mn, 53, 6, 'moment, excavation side');
  assert.ok(c.Mx > 119 && c.Mx < 150, `moment ${c.Mx}`); const y = at(q, c, 21); assert.ok(y > 0.33 && y < 0.85, `21 ft down, on the large side: ${y}`);
});

test('in the design: the deflection and its limit come from the springs; off, nothing changes; no balance is not passed over', () => {
  KINDS.forEach(k => {
    const M = of(k), P = make(k, 'start'); P.crit.defl = 0.9; const on = D.run(P), Q = J(P); Q.spr.on = false; const off = D.run(Q), c = r => r.checks.find(q => q.id === 'de.c'); assert.ok(on.defl.y > off.defl.y, 'the springs move more than fixed supports'); near(on.defl.y, 12 * Math.abs(on.spr.worst.max.y), 1e-12, 'y'); near(c(on).ratio, on.defl.y / 0.9, 1e-9, 'the limit'); assert.equal(off.spr, null);
    const rest = r => JSON.stringify(r.checks.filter(q => !/^de\./.test(q.id)).map(q => [q.id, q.ratio, q.ok])); assert.equal(rest(on), rest(off), 'the strength is the same'); on.stages.forEach(s => assert.ok(s.cases.SV.defl.spr));
    on.spr.steps.forEach((s, i) => { const f = W.SharedShoringDraw.figSprings(on, i); assert.ok(f.length > 2000 && !/NaN|undefined|=""/.test(f) && [...f.matchAll(/points="([^"]*)"/g)].every(m => m[1].trim().split(/\s+/).every(q => /^-?[\d.]+,-?[\d.]+$/.test(q))), 'every point of the figure has a number'); });
    const old = J(M.defaults()); delete old.spr; old.sup.forEach(s => delete s.lock); old.soil.layers.forEach(l => { delete l.ya; delete l.yp; }); const o = M.normalize(old); assert.equal(o.spr.on, false, 'a project saved before opens with them off'); assert.equal(o.sup[0].lock, null);
    const soft = J(P); soft.De = 2; const s = D.run(soft); assert.equal(s.spr.ok, false); assert.equal(s.spr.fail.far, false); assert.ok(s.cautions.some(t => /finds no balance/.test(t))); assert.ok(s.checks.some(q => q.id === 'de.sp' && q.ok === false)); assert.ok(!c(s)); const d = W.SharedReport.build(R.model(s)); assert.deepEqual(J(d.unresolved), []); assert.match(W.SharedReport.text(d), /No balance at/);
    const tall = J(P); tall.sup = []; tall.geom.H = 26; tall.De = 60; const h = D.run(tall); assert.equal(h.spr.ok, false); assert.equal(h.spr.fail.far, true, 'a tall cantilever balances, more than 2 ft out'); assert.ok(h.cautions.some(t => /moves more than 2 ft/.test(t)) && h.checks.some(q => q.id === 'de.sp' && /more than 2 ft/.test(q.label))); assert.match(W.SharedReport.text(W.SharedReport.build(R.model(h))), /The wall moves more than 2 ft/);
    const lay = J(P); Object.assign(lay.soil.layers[1], { ya: 0.1, yp: 2 }); const t = W.SharedReport.text(W.SharedReport.build(R.model(D.run(lay)))); if (k === 'sheet') assert.ok(D.run(lay).defl.y > on.defl.y, 'softer soil'); assert.match(t, /Soil springs: the wall at every step/); assert.ok(!/NaN|undefined/.test(t));
    const wt = J(P); wt.water = { on: true, zr: 12, zf: null, flow: 'none' }; const w = D.run(wt); if (k === 'soldier') assert.match(w.spr.work.find(q => q.id === 'sg.kz').note, /below the water/); });
});
