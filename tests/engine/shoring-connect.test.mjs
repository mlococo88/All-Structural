// shared/shoring-connect.js (window.SharedShoringConnect): the connections of the wales, struts, rakers and anchors, against hand calculations
// (AISC 360-16).   node tests/engine/run.mjs shoring-connect
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';
const C = loadShared('steps.js', 'aisc-w.js', 'aisc-hp-c.js', 'aisc-hss.js', 'shoring-soil.js', 'shoring-wall.js', 'shoring-springs.js', 'shoring-support.js', 'shoring-connect.js', 'shoring-model.js', 'shoring-design.js');
const K = C.SharedShoringConnect, G = C.SharedShoringDesign, near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`), W = () => C.SharedSteps.work(''), sh = (t, n) => G.shape(t, n), val = (w, id) => w.steps.find(s => s.id === id || s.id.endsWith('.' + id)).value;

/* W14X90: d 14.0, tw 0.440, tf 0.710, kdes 1.31, Fy 50, a force of 200 kip over 8 in.
   Yielding far from an end: 50(0.440)(5(1.31) + 8) = 320.1 kip, phi 1.00. Within d of the end 2.5k: 248.05 kip.
   Crippling: 0.80(0.440)^2 (1 + 3(8/14)(0.440/0.710)^1.5) sqrt(29000(50)(0.710)/0.440) = 0.15488(1.8363)(1529.6) = 435.0 kip; phi 0.75: 326.3.
   Buckling: h = 14.0 - 2(1.31) = 11.38: 24(0.440)^3 sqrt(29000(50))/11.38 = 216.3 kip; phi 0.90: 194.7. */
test('a web under a concentrated force: W14X90 by hand', () => {
  const s = sh('W', 'W14X90'), w = W(), z = K.web(w, { id: 'u', of: 'x', s, Fy: 50, P: 200, lb: 8, Pp: 200, basis: 'lrfd' }); near(z.Ry, 50 * 0.44 * (5 * 1.31 + 8), 0.05, 'yielding'); near(z.Ry, 320.1, 0.1, 'yielding'); near(z.Rc, 435.0, 0.6, 'crippling'); near(val(w, 'ub'), 216.3, 0.3, 'buckling'); near(z.r, 200 / 194.7, 0.003, 'the least governs'); assert.equal(z.ok, false); assert.equal(z.step, 'uB'); near(z.Rd, 194.7, 0.3, 'Rd');
  const e = K.web(W(), { id: 'u', of: 'x', s, Fy: 50, P: 200, lb: 8, y: 6, basis: 'asd' }), x = 8 / 14; near(e.Ry, 248.05, 0.05, 'near an end'); near(e.Rc, 0.4 * 0.44 ** 2 * (1 + (4 * x - 0.2) * (0.44 / 0.71) ** 1.5) * Math.sqrt(29000 * 50 * 0.71 / 0.44), 0.01, 'Eq. J10-5b'); near(e.r, 200 / Math.min(e.Ry / 1.5, e.Rc / 2), 1e-9, 'Omega 1.50 and 2.00');
  const t = K.web(W(), { id: 'u', of: 'x', s, Fy: 50, P: 200, lb: 2, y: 6, basis: 'asd' }); near(t.Rc, 0.4 * 0.44 ** 2 * (1 + 3 * (2 / 14) * (0.44 / 0.71) ** 1.5) * Math.sqrt(29000 * 50 * 0.71 / 0.44), 0.01, 'Eq. J10-5a');
});

/* A pair of 5 x 1/2 in stiffeners (Fy 36) on the W14X90 (clear 7.03 in beside the web, so 7 in is what fits: b = 7.0), P = 100 kip.
   A = 2(7)(0.5) + 25(0.44)^2 = 7 + 4.84 = 11.84 in2. I = 0.5(14.44)^3/12 + (11 - 0.5)(0.44)^3/12 = 125.46 + 0.07 = 125.5 in4, r = 3.256 in; 0.75h/r = 0.75(12.58)/3.256 = 2.9 < 25: Fcr = 36.
   Pn = 36(11.84) = 426.2; phi 0.90: 383.6. Bearing: 1.8(36)(2)(6.25)(0.5) = 405; phi 0.75: 303.8. */
test('stiffeners: a pair on a W shape, and one on the open side of a channel, by hand', () => {
  const s = sh('W', 'W14X90'), w = W(), z = K.stiff(w, { id: 't', s, Fy: 36, Fw: 50, P: 100, t: 0.5, two: true, a: 0.3125, basis: 'lrfd' }), b = Math.floor((s.bf - s.tw) / 2 * 4) / 4; near(z.b, b, 1e-9, 'as wide as the flange beside the web, down to 1/4 in'); near(z.b, 7, 1e-9, 'b');
  near(val(w, 'tA'), 11.84, 0.01, 'A'); near(val(w, 'tr'), Math.sqrt(125.53 / 11.84), 0.005, 'r'); near(val(w, 'tP'), 426.2, 0.5, 'Pn'); near(val(w, 'tp'), 405, 0.1, 'bearing'); near(z.r, 100 / 303.75, 0.002, 'D/C');
  /* C12X20.7 (tw 0.282, bf 2.94): b = 2.5 in, t = 1/2, P = 30. As = 1.25, Aw = 25(0.282)^2 = 1.988, A = 3.238. The centroid is 1.25(1.391)/3.238 = 0.537 in from the middle of the web.
     I = 0.5(2.5)^3/12 + 1.25(1.391 - 0.537)^2 + 7.05(0.282)^3/12 + 1.988(0.537)^2 = 0.651 + 0.912 + 0.013 + 0.573 = 2.149; c = 2.5 + 0.141 - 0.537 = 2.104.
     P/Pc = 30/(0.9(36)(3.238)) = 0.286; M/Mc = 30(0.537)/(0.9(36)(2.149)/2.104) = 16.11/33.09 = 0.487; together 0.773. Bearing 1.8(36)(1.75)(0.5) = 56.7, phi: 42.5: 0.705. */
  const c = sh('2C', 'C12X20.7'), v = W(), q = K.stiff(v, { id: 't', s: c, Fy: 36, Fw: 50, P: 30, t: 0.5, two: false, a: 0.3125, basis: 'lrfd' }); near(q.b, 2.5, 1e-9, 'b'); near(val(v, 'tA'), 3.238, 0.002, 'A'); near(val(v, 'tM'), 30 * 0.537, 0.03, 'M'); near(q.r, 0.773, 0.004, 'column and moment'); assert.equal(q.step, 'tS');
});

/* Two plates 1/2 x 10 in, Fy 36, 12 in out from the wall, V = 40 kip, M = 240 kip-in, 5/16 in fillets on a 0.505 in flange of Fy 50, LRFD.
   Vn = 0.6(36)(2)(0.5)(10) = 216 kip, phi 1.00. Lb d/t2 = 12(10)/0.25 = 480 > 0.08E/Fy = 64: Mn = 2(1.52 - 0.274(480)(36/29000))(36)(0.5)(100)/6 = 2(1.3567)(300) = 814 kip-in; phi 0.90: 732.6.
   (40/216)^2 + (240/732.6)^2 = 0.0343 + 0.1073 = 0.142. Weld: rv = 40/(4(10)) = 1.0; rb = 3(240)/(2(100)) = 3.6; r = 3.736 kip/in. phi rn = 0.75(0.6)(70)(0.7071)(0.3125) = 6.96.
   Base metal: 0.75(0.6) min(58(0.5)/2, 65(0.505)) = 6.525 kip/in: 0.573 governs. */
test('a wale bracket and its weld by hand', () => {
  const o = { V: 40, M: 240, nb: 2, t: 0.5, d: 10, a: 0.3125, base: 0.505, Fb: 50, Fy: 36, L: 12, basis: 'lrfd' }, w = W(), z = K.bracket(w, o); near(val(w, 'bmn'), 814, 0.5, 'Mn'); near(z.q, 0.1416, 0.0005, 'plates'); near(val(w, 'wr'), 3.736, 0.001, 'weld'); near(val(w, 'wc'), 6.96, 0.01, 'weld strength'); near(z.weld, 3.736 / 6.525, 0.001, 'base metal governs'); assert.equal(z.wstep, 'wg');
  const a = K.bracket(W(), { ...o, basis: 'asd' }); near(a.weld, 3.736 / (0.5 * 0.6 * 14.5), 0.001, 'ASD: Omega 2.00'); near(a.q, (40 / 144) ** 2 + (240 / (814 / 1.67)) ** 2, 0.001, 'ASD plates');
  /* AISC F11 at its two limits: full plastic moment, and elastic buckling 1.9E/(Lb d/t2) */
  near(K.flat(W(), 'm', 1, 6, 1, 36, 4, 'lrfd'), 0.9 * 36 * 9, 0.01, 'Fy Z'); near(K.flat(W(), 'm', 0.25, 12, 1, 50, 12, 'lrfd'), 0.9 * 1.9 * 29000 / (12 * 12 / 0.0625) * 0.25 * 144 / 6, 0.01, 'Eq. F11-3');
  near(K.nLoads(0.5), 1, 1e-9, 'a bracket closer than the supports'); near(K.nLoads(2), 2, 1e-9, 'every second support'); near(K.nLoads(1.5), 5 / 3, 1e-9, '1 + 2(1 - 1/1.5)');
});

/* The start of the Soldier Pile Wall with a load put in by hand: a tieback at 20 degrees, R = 60 kip, on 2-C12X20.7 with the webs 10 in apart, soldier piles HP14X73 at 8 ft, T = 60 kip.
   Gap: 4.5/cos 20 + 12.0 tan 20 = 4.789 + 4.368 = 9.16 in. Plate 14 x 14 x 1 1/2: S = 10.282, T = 60/cos 20 = 63.85, M = 63.85(10.282/4 - 5/8) = 124.2 kip-in; Mc = 0.9(50)(14 - 3.5)(1.5)^2/4 = 265.8: 0.467.
   Upper web: 1/2 + 4.368/(2(10.282)) = 0.712 of 60 = 42.7 kip. Vertical: 60 tan 20 = 21.84, with 1.25(0.0414)(8) = 0.414 of wale: 22.25 kip on the bracket, 6 in out: 133.5 kip-in. */
test('a tieback on a double channel, and what each kind of support asks for', () => {
  const M = C.SharedShoringModel.of('soldier'), P = M.defaults(), x = P.sup[0], ws = sh('2C', 'C12X20.7'), pile = sh('HP', 'HP14X73'), run = (o, k) => { const y = Object.assign(M.copy(x), o); y.con = Object.assign({}, x.con, k || {}); const ss = /strut|raker/.test(y.type) ? sh('W', 'W12X65') : null; return K.support({ x: y, v: { R: 60, ws: y.wale ? ws : null, wb: { m: 0.8, v: 0.2 }, ss, sx: 8 }, T: 60, sheet: false, s: 8, pile, Fp: 50, base: pile.tf, Fb: 50, basis: 'lrfd', loss: 0, pre: 's1c' }); }, st = (r, id) => r.steps.find(s => s.id === 's1c.' + id).value, ck = (r, id) => r.checks.find(c => c.id === 's1c.' + id);
  const a = run({}), t = Math.tan(20 * Math.PI / 180); near(a.gap, 9.157, 0.005, 'gap'); near(st(a, 'M'), 124.2, 0.3, 'plate moment'); near(ck(a, 'pm').r, 0.467, 0.002, 'plate'); near(a.pd, 10 + 2 * 1.13, 1e-6, 'plate height'); near(st(a, 'P1'), 42.7, 0.1, 'upper web'); near(st(a, 'V'), 60 * t + 0.414, 0.002, 'V'); near(st(a, 'bm'), 6 * (60 * t + 0.414), 0.05, 'the anchor passes through the middle of the wale');
  near(ck(a, 'pw').r, 60 * t / 28 / (0.75 * 0.6 * 70 * 0.7071 * 0.3125), 1e-4, 'plate weld'); assert.ok(!ck(a, 'tw')); near(ck(run({}, { tie: false }), 'tw').r, 2 * st(a, 'sh') * 0.8, 1e-9, 'no separators: the upper channel takes its own part');
  const r = run({ type: 'raker', rang: 45 }); near(st(r, 'Vs'), 60, 1e-6, 'uplift'); near(st(r, 'bm'), 60 * 12 + 0.414 * 6, 0.02, 'a raker brings its load to the front of the wale'); near(ck(r, 'ew').r, 60 / (2 * (12.1 - 2 * 1.2)) / 6.96, 0.002, 'end weld'); assert.ok(!ck(r, 'pm'));
  /* the plate on the deadman: A1 = 196 - 9.62 = 186.4 in2; 0.65(0.85)(4)(186.4) = 411.9 kip; m = 60/186.4 (4.5)^2/2 = 3.26 kip-in/in against 0.9(50)(2.25)/4 = 25.3 */
  const d = run({ type: 'deadman' }); near(ck(d, 'cb').r, 60 / 411.9, 0.001, 'bearing'); near(ck(d, 'ct').r, 3.26 / 25.31, 0.001, 'bending'); near(d.gap, 4.5, 1e-9, 'a level rod'); assert.ok(!d.steps.some(s => s.id === 's1c.Vs'));
  assert.equal(ck(run({ wale: false }), 'pm').ok, null, 'straight on the pile: open'); assert.equal(ck(run({ ws: { type: 'W', name: 'W14X90', Fy: 50, Lb: null, gap: 8 } }), 'pm').ok, null, 'one shape: open');
  /* steel loss: 1/16 in off each face of the plate and off the legs */
  const p = K.support({ x, v: { R: 60, ws, wb: { m: 0.8, v: 0.2 }, sx: 8 }, T: 60, sheet: false, s: 8, pile, Fp: 50, base: pile.tf, Fb: 50, basis: 'lrfd', loss: 0.0625, pre: 's1c' }); near(ck(p, 'pm').r, 0.467 * (1.5 / 1.375) ** 2, 0.002, 'plate with steel loss');
});

test('stiffeners take only what is over the strength of the web, and the checks move the right way', () => {
  const f = (k, g) => { const P = C.SharedShoringModel.of(k).defaults(); g(P); const r = G.run(P); return Object.fromEntries(r.checks.map(c => [c.id, c])); }, big = P => { P.geom.H = 25; P.De = 16; P.sur.qL = 1500; P.sup[0] = Object.assign(C.SharedShoringModel.support('strut', { z: 9, sx: 16 })); };
  const a = f('soldier', big), b = f('soldier', P => { big(P); P.sup[0].con.st = true; P.sup[0].con.sts = 1; }); assert.equal(a['s1c.wp'].st, 'fail'); assert.ok(b['s1c.wp'].ratio < a['s1c.wp'].ratio, 'stiffened'); const s = f('soldier', P => { P.sup[0].con.st = P.sup[0].con.pst = true; }), n = f('soldier', () => {}); assert.equal(s['s1c.wp'].ratio, n['s1c.wp'].ratio, 'a web that is enough keeps its own ratio'); assert.equal(s['s1c.ps'].ratio, n['s1c.ps'].ratio);
  ['sheet', 'soldier'].forEach(k => { const x = f(k, () => {}), y = f(k, P => { P.sur.qL += 500; }), t = f(k, P => { P.sup[0].con.pt += 0.5; P.sup[0].con.bd += 4; P.sup[0].con.bw += 0.0625; }); ['pm', 'pw', 'wu', 'br', 'wd'].forEach(i => assert.ok(y['s1c.' + i].ratio > x['s1c.' + i].ratio, `${k} ${i} with more load`)); ['pm', 'pw', 'br', 'wd'].forEach(i => assert.ok(t['s1c.' + i].ratio < x['s1c.' + i].ratio, `${k} ${i} with more steel`)); assert.equal(Object.values(x).filter(c => c.st === 'fail').length, 0, k + ': the start passes'); });
});
