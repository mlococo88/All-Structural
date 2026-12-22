// Suspension Bridge Deflection Theory (new 2026-12-17): hand checks of the engine (closed forms written out below).
import assert from 'node:assert/strict';
import { test } from './harness.mjs';
import { susEngine } from './sus-source.mjs';

const E = susEngine();
const close = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b} (±${tol})`);
const rel = (a, b, r, what) => close(a, b, Math.abs(b) * r, what);
// one suspended span, no backstays, (nearly) inextensible cable
const single = fn => { const m = E.susDefaultModel(); m.geom.sideSusp = false; m.geom.Lb1 = 0; m.geom.Lb2 = 0; m.cable.Ac = 1e9; fn && fn(m); return { m, G: E.susGeom(m) }; };

test('dead load: H_w = wL^2/8f, side-span sag f1 = f(L1/L)^2, chord I', () => {
  const m = E.susDefaultModel(), G = E.susGeom(m);
  // w = 8.0 + 1.6 = 9.6 kip/ft; H_w = 9.6 x 2000^2 / (8 x 200) = 24,000 kip
  close(G.Hw, 24000, 1e-9, 'H_w');
  // f1 = 200 (750/2000)^2 = 28.125 ft
  close(G.sS1.f, 28.125, 1e-12, 'f1');
  // I = 100 x 100/200 x (12 x 25)^2 = 50 x 90,000 = 4,500,000 in^4; EI = 29,000 x 4.5e6/144 = 906,250,000 kip-ft^2
  close(G.I, 4.5e6, 1e-6, 'I'); close(G.EI, 906250000, 1e-3, 'EI');
  // lambda = sqrt(906.25e6 / 24,000) = 194.32 ft
  close(G.lam, 194.3204, 1e-3, 'lambda');
});

test('Green\'s function of M\'\' - c^2 M = -delta against a fine finite-difference solve; reciprocity integrals', () => {
  const c = 0.01, L = 1000, a = 300, N = 4000, h = L / N, n = N - 1, lo = 1 / h / h, di = -2 / h / h - c * c, b = new Array(n).fill(0);
  b[Math.round(a / h) - 1] = -1 / h;
  const cp = [], dp = []; for (let i = 0; i < n; i++) { const bb = di - (i ? lo * cp[i - 1] : 0); cp[i] = lo / bb; dp[i] = (b[i] - (i ? lo * dp[i - 1] : 0)) / bb; }
  const M = []; for (let i = n - 1; i >= 0; i--) M[i] = dp[i] - (i < n - 1 ? cp[i] * M[i + 1] : 0);
  for (const x of [100, 300, 700]) rel(E.susG(c, L, x, a), M[Math.round(x / h) - 1], 1e-5, 'G at x = ' + x);
  // closed form at x = a = 300: sinh(7) sinh(3)/(0.01 sinh(10)) = 49.876 kip-ft per kip
  rel(E.susG(c, L, 300, 300), Math.sinh(7) * Math.sinh(3) / (0.01 * Math.sinh(10)), 1e-12, 'G(a,a) closed form');
  // int_0^L G(x,a) da = U(x) and int U = susUint (numerical, midpoint rule)
  let s = 0; for (let i = 0; i < 20000; i++) s += E.susG(c, L, 400, (i + 0.5) * L / 20000) * L / 20000;
  rel(E.susU(c, L, 400), s, 1e-7, 'U');
  // no overflow for a stiff, tight cable (cL = 700)
  assert.ok(isFinite(E.susG(0.7, 1000, 500, 500)) && E.susG(0.7, 1000, 500, 500) > 0, 'G finite at cL = 700');
});

test('uniform load over the whole span, inextensible cable: the cable takes it all (h = pL^2/8f, M = 0)', () => {
  const { m, G } = single();
  const r = E.susSolve(m, G, [{ t: 'w', X1: G.sMain.x0, X2: G.sMain.x0 + G.L, w: 0.64 }]);
  // h = 0.64 x 2000^2/(8 x 200) = 1,600 kip
  rel(r.h, 1600, 1e-6, 'h');
  assert.ok(Math.max(...r.spans[0].M.map(Math.abs)) < 2, 'truss moment ~ 0 (vs M0 = 320,000 kip-ft)');
});

test('elastic theory, point load at midspan, one span, inextensible cable: h = 25PL/128f', () => {
  const { m, G } = single();
  const P = 100, r = E.susElastic(m, G, [{ t: 'P', X: G.sMain.x0 + G.L / 2, P }], { N: 2000 });
  // h = int M0 y dx / int y^2 dx = (5fPL^2/48)/(8f^2 L/15) = 25 x 100 x 2000/(128 x 200) = 195.3125 kip
  rel(r.h, 195.3125, 2e-4, 'h');
  // M at midspan = PL/4 - h f = 50,000 - 195.3125 x 200 = 10,937.5 kip-ft
  rel(E.susValAt(r, 'main', 1000, 'M'), 10937.5, 2e-3, 'M at midspan');
});

test('deflection theory tends to the elastic theory as the truss gets very stiff', () => {
  const m = E.susDefaultModel(); m.truss.mode = 'I'; m.truss.I = 1e13; const G = E.susGeom(m);
  const L = [{ t: 'P', X: 900, P: 100 }, { t: 'w', X1: 800, X2: 1500, w: 1 }];
  const d = E.susSolve(m, G, L), e = E.susElastic(m, G, L, { N: 800 });
  rel(d.h, e.h, 1e-3, 'h'); rel(E.susValAt(d, 'main', 200, 'M'), E.susValAt(e, 'main', 200, 'M'), 1e-4, 'M');
});

test('deflection theory gives less truss moment than elastic theory (flexible truss)', () => {
  const m = E.susDefaultModel(), G = E.susGeom(m), L = [{ t: 'P', X: G.L1 + 500, P: 100 }];
  const d = E.susSolve(m, G, L), e = E.susElastic(m, G, L);
  assert.ok(E.susValAt(d, 'main', 500, 'M') < E.susValAt(e, 'main', 500, 'M'), 'deflection theory moment smaller');
  // equilibrium: M = M0 - h y - H v at every grid point
  const s = d.spans.find(x => x.key === 'main'); s.x.forEach((x, i) => close(s.M[i], s.M0[i] - d.h * s.y[i] - d.H * s.v[i], 1e-6, 'M at x = ' + x));
});

test('influence lines = the solution with H held fixed (linearized), loads in the main and a side span', () => {
  const m = E.susDefaultModel(), G = E.susGeom(m), ctx = E.susILctx(m, G, G.Hw), P = 1e-3;
  for (const X of [300, 1200]) {
    const r = E.susSolve(m, G, [{ t: 'P', X, P }], { Hfix: true });
    rel(E.susIL(ctx, 'h', 'main', 0, X) * P, r.h, 1e-9, 'h, load at ' + X);
    rel(E.susIL(ctx, 'M', 'main', 500, X) * P, E.susValAt(r, 'main', 500, 'M'), 1e-9, 'M, load at ' + X);
    rel(E.susIL(ctx, 'v', 'main', 500, X) * P, E.susValAt(r, 'main', 500, 'v'), 1e-9, 'v, load at ' + X);
  }
});

test('temperature: a warmer cable pulls less (h < 0) and equal and opposite for small changes', () => {
  const m = E.susDefaultModel(), G = E.susGeom(m);
  const p = E.susSolve(m, G, [], { dt: 10 }), n = E.susSolve(m, G, [], { dt: -10 });
  assert.ok(p.h < 0 && n.h > 0, 'signs'); rel(-p.h, n.h, 0.01, 'symmetry');
});

test('hanger reaction influence line, continuous beam on rigid supports: 1 at the hanger, area = s', () => {
  const il = E.susHangerIL(50, 6);
  close(il.find(p => Math.abs(p.x) < 1e-9).eta, 1, 1e-9, 'ordinate at the hanger');
  let A = 0; for (let i = 1; i < il.length; i++) A += (il[i].x - il[i - 1].x) * (il[i].eta + il[i - 1].eta) / 2;
  close(A, 50, 0.05, 'area');
  // ordinate at 0.5s (midway to the next hanger), infinite continuous beam with equal spans: 0.5 + 2*(0.5^3... ) checked > 0.5
  const e25 = il.find(p => Math.abs(p.x - 25) < 1e-9).eta; assert.ok(e25 > 0.55 && e25 < 0.65, 'eta(0.5 s) = ' + e25);
});

test('HL-93 envelope runs, the full theory re-check is close to the linearized value', () => {
  const m = E.susDefaultModel(), G = E.susGeom(m), env = E.susEnvelope(m, G, { nPts: 10 });
  const r = env.rows.find(x => x.sk === 'main' && x.i === 2);
  assert.ok(r.M.max > 0 && r.M.min < 0, 'signs'); rel(r.M.maxX, r.M.max, 0.05, 'full vs linearized within 5 %');
  assert.ok(env.h.max > 0, 'h max');
});

test('factors of safety (SFC): cable from the wires, hanger from the A586 table', () => {
  const m = E.susDefaultModel(), G = E.susGeom(m), cab = E.susCable(m, G, null), hng = E.susHanger(m, G), S = E.susStrength(m, G, cab, hng);
  // a_w = pi 0.196^2/4 = 0.0301719 in^2; A = 13,250 a_w = 399.78 in^2; F = 399.78 x 220 = 87,951 kip
  close(S.cable.aw, Math.PI * 0.196 * 0.196 / 4, 1e-12, 'a_w'); close(S.cable.A, 399.778, 0.01, 'A'); close(S.cable.F, 87951.2, 1, 'F');
  // no live pull passed: governing point = largest dead-load tension (left side span at the tower, 25,879 kip): FS = 87,951/25,879 = 3.40
  close(S.cable.gov.SFL, S.cable.F / Math.max(...cab.rows.map(r => r.TL)), 1e-9, 'FS at the steepest point');
  // 10 % loss: F x 0.9
  m.cable.str.loss = 10; close(E.susStrength(m, G, cab, hng).cable.F, 0.9 * 87951.2, 1, 'loss');
  // hanger: 2 in A586 = 245 tons = 490 kip, 4 parts = 1,960 kip
  assert.equal(E.susA586('2').kip, 490); close(S.hanger.F, 1960, 1e-9, 'F_h'); close(S.hanger.SF, 1960 / hng.total, 1e-12, 'FS hanger');
  m.hanger.mode = 'direct'; m.hanger.MBS = 90; m.hanger.parts = 2; close(E.susStrength(m, G, cab, hng).hanger.F, 180, 1e-12, 'entered MBS');
});

test('reactions (RXN): cable forces on towers, side bents and anchorages balance the suspended dead load', () => {
  const m = E.susDefaultModel(), G = E.susGeom(m), R = E.susReactions(m, G, null);
  const t = R.rows.find(r => r.key === 't1'), b = R.rows.find(r => r.key === 'b1'), a = R.rows.find(r => r.key === 'a1');
  // tower: k = 4(200)/2000 + (190/750 + 4(28.125)/750) = 0.4 + 0.25333 + 0.15 = 0.80333; V = 24,000 x 0.80333 = 19,280 kip
  close(t.k, 0.4 + 190 / 750 + 0.15, 1e-12, 'k tower'); close(t.VD, 19280, 0.01, 'V tower');
  // side bent: backstay 60/150 = 0.4 rising, side span leaves at 0.25333 - 0.15 = 0.10333: k = 0.29667, V = 7,120 kip
  close(b.k, 0.4 - (190 / 750 - 0.15), 1e-12, 'k bent'); close(b.VD, 7120, 0.01, 'V bent');
  // anchorage: H = 24,000 kip toward the span, uplift 24,000 x 0.4 = 9,600 kip
  close(a.HD, 24000, 1e-9, 'H anchorage'); close(-a.VD, 9600, 1e-9, 'uplift');
  // equilibrium: sum of vertical cable forces = w (L + L1 + L2) = 9.6 x 3,500 = 33,600 kip
  close(R.rows.reduce((s, r) => s + r.VD, 0), 33600, 1e-6, 'sum');
  // truss dead load at a tower: 2 ends x 8.0 x 50/2 = 400 kip
  close(t.trussDL, 400, 1e-9, 'truss DL');
  // side spans not suspended, no backstays: the tower takes H(4f/L + tan a1); anchorage uplift H tan a1; sum = w L
  m.geom.sideSusp = false; m.geom.Lb1 = 0; m.geom.Lb2 = 0; const G2 = E.susGeom(m), R2 = E.susReactions(m, G2, null);
  close(R2.rows.reduce((s, r) => s + r.VD, 0), G2.w * G2.L, 1e-6, 'sum, unsuspended sides');
});

test('hanger geometry (HGEO): cable minus roadway profile minus pin offsets', () => {
  const m = E.susDefaultModel(); m.geom.vc = 4; const G = E.susGeom(m), R = E.susHangerGeom(m, G);
  // main midspan hanger: X = 750 + 1000 = 1750 = mid-length of 3,500 ft: cable 210 - 200 = 10 ft, roadway 4 ft (crest), pins 1.5 / 0: pin = 8.5 - 4 = 4.5 ft
  const mid = R.rows.find(r => r.sk === 'main' && Math.abs(r.x - 1000) < 1e-9);
  close(mid.yc, 10, 1e-9, 'cable'); close(mid.zd, 4, 1e-12, 'roadway'); close(mid.pin, 4.5, 1e-9, 'pin to pin');
  // main hanger at x = 500 (X = 1,250): cable 210 - 4(200)(500)(1500)/2000^2 = 60 ft; roadway 4(4)(1250)(2250)/3500^2 = 3.6735 ft; pin = 58.5 - 3.6735 = 54.8265
  const q = R.rows.find(r => r.sk === 'main' && Math.abs(r.x - 500) < 1e-9);
  close(q.pin, 58.5 - 4 * 4 * 1250 * 2250 / (3500 * 3500), 1e-9, 'x = 500');
  assert.equal(R.rows.filter(r => r.sk === 'main').length, 39, '39 hangers at 50 ft in 2,000 ft');
  assert.equal(R.min, mid, 'shortest at midspan');
});

test('roadway profile by grades and a vertical curve (VPRF, symmetric): g = 4 % (+4 % / -4 %), L_vc = 1,500 ft at midspan; parabola default unchanged', () => {
  const m = E.susDefaultModel(); Object.assign(m.geom, { L: 2150, hT: 282.1, f: 219.5, prof: 'gvc', grade: 4, Lvc: 1500 }); const G = E.susGeom(m);
  // X_PVI = 750 + 2150/2 = 1,825; z_PVI = 0.04 x 1825 = 73; BVC = 1,075, EVC = 2,575
  // towers (X = 750, 2,900, on the tangents): 0.04 x 750 = 30; 73 - 0.04 x (2900 - 1825) = 30. Midspan: 73 + (-0.08)(750^2)/(2 x 1500) = 73 - 15 = 58. Right end: 0
  [[0, 0], [750, 30], [1825, 58], [2900, 30], [3650, 0]].forEach(([X, z]) => close(E.susDeckZ(m, G, X), z, 1e-9, 'z at X = ' + X));
  // on the curve, X = 1,325: 0.04 x 1325 - 0.08 x 250^2 / 3000 = 53 - 1.6667 = 51.3333
  close(E.susDeckZ(m, G, 1325), 53 - 0.08 * 250 * 250 / 3000, 1e-9, 'z at X = 1325');
  const R = E.susHangerGeom(m, G), at = x => R.rows.find(r => r.sk === 'main' && Math.abs(r.x - x) < 1e-9);
  // midspan hanger: cable 282.1 - 219.5 = 62.6; pin = (62.6 - 1.5) - (58 - 0) = 3.1 ft
  close(at(1075).pin, 3.1, 1e-9, 'pin, midspan');
  // x = 575 (X = 1,325): cable 282.1 - 4(219.5)(575)(1575)/2150^2 = 110.0851; pin = 108.5851 - 51.3333 = 57.2518
  close(at(575).yc, 282.1 - 4 * 219.5 * 575 * 1575 / (2150 * 2150), 1e-9, 'cable x = 575'); close(at(575).pin, 57.2518, 1e-4, 'pin x = 575');
  // x = 225 (X = 975, back tangent): roadway 39; cable 282.1 - 4(219.5)(225)(1925)/2150^2 = 199.8320; pin 198.3320 - 39 = 159.3320
  close(at(225).zd, 39, 1e-9, 'z x = 225'); close(at(225).pin, 159.3320, 1e-4, 'pin x = 225');
  // L_vc = 0 (a plain grade break at midspan): z(1825) = 73, z(2325) = 73 - 0.04 x 500 = 53; a falling grade g = -2: z(750) = -15
  Object.assign(m.geom, { Lvc: 0 }); close(E.susDeckZ(m, G, 1825), 73, 1e-9, 'grade break'); close(E.susDeckZ(m, G, 2325), 53, 1e-9, 'falling tangent');
  Object.assign(m.geom, { grade: -2, Lvc: 1500 }); close(E.susDeckZ(m, G, 750), -15, 1e-9, 'sag: z at the tower'); close(E.susDeckZ(m, G, 3650), 0, 1e-9, 'sag: right end');
  // default (parabola, the existing model): unchanged
  const d = E.susDefaultModel(); d.geom.vc = 4; const Gd = E.susGeom(d);
  close(E.susDeckZ(d, Gd, 1250), 4 * 4 * 1250 * 2250 / (3500 * 3500), 1e-12, 'parabola'); assert.equal(d.geom.prof, 'para');
});

test('cable below the roadway (VPRF warning): h_T 250, f 220, e 50 -> 20 ft below at midspan; h_T 282.1, f 219.5, e 58 -> none', () => {
  const w = (o) => { const m = E.susDefaultModel(); Object.assign(m.geom, o); const G = E.susGeom(m); return E.susCableClear(m, G, E.susHangerGeom(m, G)); };
  const a = w({ hT: 250, f: 220, vc: 50 });
  // midspan X = 1,750: cable 250 - 220 = 30, roadway 50 -> 20 ft below
  assert.equal(a.length, 1); assert.equal(a[0].sk, 'main'); close(a[0].X, 1750, 1e-9, 'station'); close(a[0].gap, -20, 1e-9, 'below');
  assert.equal(w({ hT: 282.1, f: 219.5, vc: 58 }).length, 0);
  assert.equal(w({ L: 2150, hT: 282.1, f: 219.5, prof: 'gvc', grade: 4, Lvc: 1500 }).length, 0);
  assert.equal(w({}).length, 0, 'the example bridge: no warning');
});

test('cable stages (STG): stage 1 = cable only from the cable-length condition with EI = 0; stages 2 / 3 = the existing T dead / T DL + LL', () => {
  const m = E.susDefaultModel(), G = E.susGeom(m), s1 = E.susStage1(m, G);
  // k = 8f/L^2 = 4e-4 in every span (same w and H); p = -w_d = -8.0
  // P = 4e-4 (-8)(750^3 + 2000^3 + 750^3)/12 = -3.2e-3 x 8.84375e9 / 12 = -2,358,333.3
  close(s1.P, -3.2e-3 * 8.84375e9 / 12, 1e-6, 'P');
  // Q = (4e-4)^2 x 8.84375e9 / 12 = 117.9167
  close(s1.Q, 1.6e-7 * 8.84375e9 / 12, 1e-9, 'Q');
  // a = L_s / (E_c A_c) = L_s / 11,200,000; h: a h^2 + (a H_w + Q) h - P = 0
  const a = G.Ls / 11.2e6, b = a * 24000 + s1.Q, h = (-b + Math.sqrt(b * b + 4 * a * s1.P)) / (2 * a);
  close(s1.h, h, 1e-6, 'h1'); assert.ok(Math.abs(s1.H - 4268.07) < 0.05, 'H1 = 4,268 kip: ' + s1.H);
  // f1 = w_c L^2 / 8 H1 = 1.6 x 2000^2 / (8 x 4268.07) = 187.44 ft; also = f + v_mid with v_mid = (p - h k) L^2 / (8 H1)
  const f1 = 1.6 * 2000 * 2000 / (8 * s1.H); close(f1, 187.438, 1e-3, 'f1');
  close(200 + (-8 - s1.h * 4e-4) * 2000 * 2000 / (8 * s1.H), f1, 1e-9, 'f + v_mid');
  close(s1.r * 200, f1, 1e-9, 'r f');
  // main hanger at x = 500 (X = 1,250): stage 2 cable 210 - 150 = 60 ft; stage 1: 210 - 150 r = 69.42 ft
  const HG = E.susHangerGeom(m, G), R = E.susStages(m, G, null, HG), i = HG.rows.findIndex(r => r.sk === 'main' && Math.abs(r.x - 500) < 1e-9);
  close(R.stages[1].hangers[i].y, 60, 1e-9, 'stage 2 hanger'); close(R.stages[0].hangers[i].y, 210 - 150 * s1.r, 1e-9, 'stage 1 hanger'); close(R.stages[0].hangers[i].y, 69.42, 0.01, 'stage 1 hanger = 69.42');
  // stage 2 tensions = the Cable tab's T dead; stage 3 = its T DL + LL (same h)
  const env = { h: { max: 1500 } }, C = E.susCable(m, G, env), R3 = E.susStages(m, G, env, HG);
  C.rows.forEach((r, j) => { close(R3.stages[1].rows[j].T, r.TD, 1e-9, 'T dead ' + r.where); close(R3.stages[2].rows[j].T, r.TL, 1e-9, 'T DL + LL ' + r.where); });
  // no cable weight: no stage 1
  const m0 = E.susDefaultModel(); m0.cable.wc = 0; assert.equal(E.susStage1(m0, E.susGeom(m0)).ok, false);
});

test('temperature (THM): AASHTO 3.12.2.1 Procedure A, h for +/-dt, end movements (L = 2,150, moderate, T_set = 68 F); entered dt unchanged', () => {
  const m = E.susDefaultModel(); m.geom.L = 2150; Object.assign(m.temp, { src: 'aashto', climate: 'moderate', Tset: 68 });
  const G = E.susGeom(m), T = E.susTemp(m);
  // Table 3.12.2.1-1, steel, moderate: 0 to 120 F; +dt = 120 - 68 = 52, -dt = 68 - 0 = 68
  assert.deepEqual([T.Tmin, T.Tmax, T.dp, T.dn], [0, 120, 52, 68]);
  const c = E.susTemp(Object.assign(E.susDefaultModel(), { temp: { src: 'aashto', climate: 'cold', Tset: 68 } })); assert.deepEqual([c.Tmin, c.dp, c.dn], [-30, 52, 98]);
  // h = -omega dt L_t / (L_s/EA + B): warming 6.5e-6 x 52 x L_t = 1.4202 ft; cooling 6.5e-6 x 68 x L_t = 1.8572 ft
  const R = E.susTempCases(m, G), om = 6.5e-6;
  close(R.p.h, -om * 52 * G.Lt / (G.Ls / G.EA + R.p.B), 1e-6, 'h+ = closed form'); close(R.n.h, om * 68 * G.Lt / (G.Ls / G.EA + R.n.B), 1e-6, 'h- = closed form');
  close(R.p.h, -360.0, 0.1, 'h+ = -360 kip'); close(R.n.h, 482.6, 0.1, 'h- = +482.6 kip');
  const mid = r => { const s = r.spans.find(q => q.key === 'main'); return s.v[s.x.findIndex(x => Math.abs(x - s.L / 2) < 1e-6)] * 12; };
  close(mid(R.p), 29.76, 0.01, 'warming: midspan drops 29.76 in'); close(mid(R.n), -38.78, 0.01, 'cooling: midspan rises 38.78 in');
  // main-span truss end movement: 6.5e-6 x 52 x 2,150 x 12 = 8.72 in; 6.5e-6 x 68 x 2,150 x 12 = 11.40 in; range 20.12 in
  const mv = E.susTrussMove(m, G), mm = mv.rows.find(r => r.key === 'main');
  close(mm.exp * 12, 8.7204, 1e-9, 'expansion'); close(mm.con * 12, 11.4036, 1e-9, 'contraction'); close(mm.range * 12, 20.124, 1e-9, 'range');
  m.temp.brg = 'mid'; close(E.susTrussMove(m, G).rows.find(r => r.key === 'main').exp * 12, 4.3602, 1e-9, 'split about the center');
  // entered (default): +dt = -dt = temp.dt; the envelope's temperature cases are those of before THM (susSolve with +dt and -dt)
  const d = E.susDefaultModel(); d.temp.dt = 30; const Td = E.susTemp(d); assert.deepEqual([Td.src, Td.dp, Td.dn, Td.any], ['entered', 30, 30, true]);
  const Gd = E.susGeom(d), Rd = E.susTempCases(d, Gd);
  close(Rd.p.h, E.susSolve(d, Gd, [], { dt: 30, N: 100 }).h, 0, 'entered +dt'); close(Rd.n.h, E.susSolve(d, Gd, [], { dt: -30, N: 100 }).h, 0, 'entered -dt');
  assert.equal(E.susTemp(E.susDefaultModel()).any, false, 'default: no temperature');
});

test('tower spring (TWR): per-segment h; k_T -> 0 = saddles free; k_T -> infinity = fixed towers; hand check k_T = 1000 kip/ft, lane on the main span', () => {
  const lane = [{ t: 'w', X1: 750, X2: 2750, w: 0.64 }];
  const run = (mode, k, o) => { const m = E.susDefaultModel(); Object.assign(m.tower, { kmode: mode, k }, o || {}); const G = E.susGeom(m); return { m, G, r: E.susSolve(m, G, lane, { N: 200 }) }; };
  const none = run('none'), free = none.r.h;
  assert.equal(none.G.kT, 0); assert.equal(none.r.spring, undefined, 'none: the original solver');
  // independent finite-difference solution (tests/engine check script in the PR body): h_L = h_R = 1,137.56, h_M = 1,395.31 kip, delta1 = 0.2578 ft
  const k1 = run('k', 1000).r;
  close(k1.hs.L, 1137.56, 0.02, 'h_L'); close(k1.hs.M, 1395.31, 0.02, 'h_M'); close(k1.hs.R, 1137.56, 0.02, 'h_R');
  close(k1.delta[0], (k1.hs.M - k1.hs.L) / 1000, 1e-12, 'delta1 = (h_M - h_L)/k_T'); close(k1.delta[0] * 12, 3.093, 0.002, 'delta1 = 3.09 in'); close(k1.delta[1], -k1.delta[0], 1e-9, 'symmetric');
  // the segment equations hold: D_i h_i - R_i = du_i
  const S = k1.seg; close(S.D[0] * k1.hs.L - S.R[0], k1.delta[0], 1e-9, 'segment L'); close(S.D[1] * k1.hs.M - S.R[1], k1.delta[1] - k1.delta[0], 1e-9, 'segment M');
  // k_T -> 0: h equal in every span = the free-saddle h
  const k0 = run('k', 1e-6).r; close(k0.hs.L, free, 1e-3, 'k->0 L'); close(k0.hs.M, free, 1e-3, 'k->0 M');
  // k_T -> infinity: a load on the main span alone changes only its own h (side segments ~ 0)
  const kInf = run('k', 1e12).r; assert.ok(Math.abs(kInf.hs.L) < 1e-3 && Math.abs(kInf.hs.R) < 1e-3, 'fixed towers: side h = 0'); assert.ok(kInf.hs.M > k1.hs.M, 'fixed towers: main h larger');
  // cantilever: k_T = 3 E I / h^3 = 3 (29,000 x 144)(2,000)/300^3 = 928.0 kip/ft
  const c = run('cant', 0, { E: 29000, I: 2000, hb: 300 }); close(c.G.kT, 3 * 29000 * 144 * 2000 / 27e6, 1e-9, 'cantilever k'); close(c.G.kT, 928, 1e-9, '928 kip/ft');
  // elastic theory and temperature with the spring: per segment too
  const el = E.susElastic(c.m, c.G, lane, {}); assert.ok(el.hs && el.hs.M > el.hs.L);
  const tp = E.susSolve(c.m, c.G, [], { dt: 50, N: 100 }); assert.ok(tp.spring && tp.hs.M < 0 && Math.abs(tp.hs.L - tp.hs.M) > 1, 'temperature: h differs between segments');
  // influence line with the spring: h_M + side h for a unit load at midspan; delta IL = (h_M - h_L)/k_T
  const ctx = E.susILctx(k1 && run('k', 1000).m, run('k', 1000).G, 24000); const X = 1750;
  close(E.susIL(ctx, 'd1', 'main', 0, X), (E.susIL(ctx, 'h', 'main', 0, X) - E.susIL(ctx, 'hL', 'main', 0, X)) / 1000, 1e-12, 'delta IL');
});

test('truss members (TMEM): method of sections from the envelope M and V', () => {
  const m = E.susDefaultModel(), G = E.susGeom(m), ctx = E.susILctx(m, G, G.Hw);
  m.geom.sideSusp = false; const G1 = E.susGeom(m), c1 = E.susILctx(m, G1, G1.Hw);
  const R = E.susMembers(m, G1, c1, { tstep: 5 }), Ly = R[0];
  // 2,000/25 = 80 panels, sin = 25/sqrt(25^2 + 25^2) = 0.70711
  assert.equal(Ly.n, 80); close(Ly.sin, Math.SQRT1_2, 1e-12, 'sin');
  // Pratt, left half: panel 20 diagonal U20-L21 down-right; bottom chord L20-L21 = M(x = 500)/d; top chord U20-U21 = -M(x = 525)/d
  const e500 = E.susEnvAt(m, G1, c1, 'M', 'main', 500, { tstep: 5 }), e525 = E.susEnvAt(m, G1, c1, 'M', 'main', 525, { tstep: 5 });
  const bot = Ly.members.find(x => x.id === 'L20-L21'), top = Ly.members.find(x => x.id === 'U20-U21'), dg = Ly.members.find(x => x.id === 'U20-L21');
  close(bot.max, e500.max / 25, 1e-9, 'bottom chord tension'); close(top.min, -e525.max / 25, 1e-9, 'top chord compression');
  const v = E.susEnvAt(m, G1, c1, 'V', 'main', 512.5, { tstep: 5 }); close(dg.max, v.max / Math.SQRT1_2, 1e-9, 'diagonal tension');
  // right half mirrored: diagonal L60-U61 (up-right) = -V/sin
  assert.ok(Ly.members.find(x => x.id === 'L60-U61'), 'right-half diagonal direction');
  void G; void ctx;
});

// FVV (2026-12-22): shear, deflection and member forces: the governing linearized placements re-solved by the full theory. Reference values: an independent finite-difference
// solution (1/8 ft grid, M'' - (H/EI) M = -(p - h k), v = (M0 - h y - M)/H, h from the cable-length condition per segment; script in the PR, no code shared with the tool).
test('FVV: full-theory V and v at the envelope placements against finite differences, saddles free and tower spring k_T = 1,000 kip/ft', () => {
  const FD = { free: { h: 184.61, V: [['main', 0, 'max', 188.820], ['main', 500, 'max', 100.651], ['main', 500, 'min', -101.164], ['main', 2000, 'min', -189.557], ['s1', 375, 'max', 91.009]], v: [['main', 1000, 'max', 25.297], ['main', 500, 'max', 27.593], ['main', 1000, 'min', -10.569], ['s1', 375, 'max', 17.798]] },
    spring: { h: 186.03, V: [['main', 0, 'max', 188.547], ['main', 500, 'max', 100.549], ['main', 500, 'min', -101.148], ['main', 2000, 'min', -189.284], ['s1', 375, 'max', 91.061]], v: [['main', 1000, 'max', 23.113], ['main', 500, 'max', 26.499], ['main', 1000, 'min', -9.144], ['s1', 375, 'max', 15.852]] } };
  for (const k of ['free', 'spring']) {
    const m = E.susDefaultModel(); if (k === 'spring') { m.tower.kmode = 'k'; m.tower.k = 1000; }
    const G = E.susGeom(m), Href = E.susEnvelope(m, G, { nPts: 2, step: 40, tstep: 200, exact: false }).Href, ctx = E.susILctx(m, G, Href);
    for (const q of ['V', 'v']) for (const [sk, x, w, ref] of FD[k][q]) {
      const xx = q === 'V' && x === 2000 ? x - 1e-6 : x, e = E.susEnvAt(m, G, ctx, q, sk, xx, {});
      // the references are for the placements of 2026-12-22 (FVV); the search has since improved (ACC: up to 0.9 % more), so a value may be the larger, not the smaller
      const f = E.susFull(m, G, e), got = Math.abs(f[w + 'X'] * (q === 'v' ? 12 : 1)); assert.ok(got >= Math.abs(ref) * 0.9999 && got <= Math.abs(ref) * 1.01, `${k} ${q} ${sk} ${x} ${w}: ${got} vs ${ref}`);
    }
  }
});
test('FVV: one fixed case against finite differences: truck and lane at the left tower, V at the support', () => {
  // main span, x = 0: axles 42.56, 42.56, 10.64 kip at 1.75, 15.75, 29.75 ft, lane 0.64 kip/ft from 0 to 463.3402 ft: FD V = 188.820 kip, h = 184.61 kip
  const m = E.susDefaultModel(), G = E.susGeom(m), x0 = G.sMain.x0, L = [{ t: 'P', X: x0 + 29.75, P: 10.64 }, { t: 'P', X: x0 + 15.75, P: 42.56 }, { t: 'P', X: x0 + 1.75, P: 42.56 }, { t: 'w', X1: x0, X2: x0 + 463.3402, w: 0.64 }];
  const r = E.susSolve(m, G, L, { N: 80 }), a = E.susSolve(m, G, L, { hOnly: true }), sp = r.spans.find(s => s.key === 'main');
  close(a.h, r.h, 1e-9, 'hOnly h'); close(r.h, 184.61, 0.01, 'h'); close(E.susValX(m, G, L, a, 'main', 0, 'V'), 188.820, 0.002, 'V at the support'); close(sp.V[0], 188.820, 0.002, 'susSolve grid, V[0]');
  // mirrored case at the right tower: -V
  const L2 = L.map(l => l.t === 'P' ? { ...l, X: 2 * x0 + G.L - l.X } : { ...l, X1: 2 * x0 + G.L - l.X2, X2: 2 * x0 + G.L - l.X1 }), r2 = E.susSolve(m, G, L2, { N: 80 });
  close(r2.spans.find(s => s.key === 'main').V.at(-1), -188.820, 0.002, 'mirrored, V at the right support');
  // susValX = the grid of susSolve at every station
  for (const i of [10, 33, 60]) for (const q of ['M', 'V', 'v']) close(E.susValX(m, G, L, a, 'main', sp.x[i], q), sp[q][i], 1e-9 * Math.max(1, Math.abs(sp[q][i])), q + ' station ' + i);
});
test('FVV: shear of a uniform load with the section at the end of the loaded length (susGxseg): the closed form on both sides of the jump', () => {
  // int_0^L sinh(c(L-a))/sinh(cL) da = (cosh(cL) - 1)/(c sinh(cL)) = tanh(cL/2)/c at x = 0, and -tanh(cL/2)/c at x = L; before, the end ordinate counted 0 instead of 1: off by L/72
  const c = 0.005, L = 1000, V0 = Math.tanh(c * L / 2) / c;
  rel(E.susGxseg(c, L, 0, 0, L), V0, 2e-5, 'x = 0'); rel(E.susGxseg(c, L, L, 0, L), -V0, 2e-5, 'x = L');
  rel(E.susUx(c, L, 0), V0, 1e-12, 'dU/dx at x = 0');
});
test('FVV: value used = the larger of linearized and full (default, old saves) or the full value; members and truss end reactions take it', () => {
  const o = { nPts: 4, step: 10, tstep: 10 }, m = E.susDefaultModel(), G = E.susGeom(m), env = E.susEnvelope(m, G, o);
  assert.equal(m.il.gov, 'max');
  const r = env.rows.filter(r => r.sk === 'main'); r.forEach(z => { close(z.V.maxG, Math.max(z.V.max, z.V.maxX), 1e-12, 'V max'); close(z.V.minG, Math.min(z.V.min, z.V.minX), 1e-12, 'V min'); });
  const mem = E.susMembers(m, G, env.ctx, o).find(l => l.sk === 'main'), u = mem.members.find(b => b.id === 'U20-U21'), d = mem.members.find(b => b.id === 'U20-L21');
  // chord = -M/d: the largest M gives the largest compression; diagonal = V/sin(theta)
  const e = mem.Mn[21].f; close(u.min, -e.max / 25, 1e-9, 'chord lin'); close(u.minX, -e.maxX / 25, 1e-9, 'chord full'); close(u.minG, -Math.max(e.max, e.maxX) / 25, 1e-9, 'chord used');
  const v = mem.Vp[20].f; close(d.maxG, Math.max(v.max, v.maxX) / Math.SQRT1_2, 1e-3, 'diagonal used');
  const m2 = E.susDefaultModel(); m2.il.gov = 'full'; const e2 = E.susEnvelope(m2, E.susGeom(m2), o); e2.rows.forEach((z, i) => { if (z.V.maxX != null) close(z.V.maxG, z.V.maxX, 1e-12, 'full'); close(z.V.max, env.rows[i].V.max, 1e-12, 'lin unchanged'); });
  const rx = E.susReactions(m, G, env), t1 = rx.rows.find(q => q.key === 't1'); close(t1.truss, r[0].V.maxG - env.rows.filter(z => z.sk === 's1').at(-1).V.minG, 1e-9, 'tower: end shears of the two spans');
});

// ACC (2026-12-22): the envelope search and the lane integral against a brute-force scan on an independently coded influence line (direct sinh / cosh, its own cable-length
// constant by numerical integration): every truck position at 0.05 ft, both directions, rear spacing 14 and 30 ft; lane = the positive / negative area on the same grid.
function bruteEnv(g, I, H, Hw, key, x, q, Pc) {
  const d0 = 0.05, EI = 29000 * I / 144, k = 8 * g.f / g.L / g.L, EA = 28000 * 400, c = Math.sqrt(H / EI), sp = { s1: [0, g.L1, (g.hT - 20) / g.L1], main: [g.L1, g.L, 0], s2: [g.L1 + g.L, g.L2, -(g.hT - 20) / g.L2] };
  const simp = (f, a, b, n) => { const h = (b - a) / n; let s = f(a) + f(b); for (let i = 1; i < n; i++) s += f(a + i * h) * (i % 2 ? 4 : 2); return s * h / 3; };
  const U = (L, a) => (1 - Math.cosh(c * (a - L / 2)) / Math.cosh(c * L / 2)) / c / c;
  let Ls = 2 * 150 * Math.pow(1.16, 1.5), B = 0;   // backstays 150 ft with a 60 ft drop
  for (const [, L, t] of Object.values(sp)) { Ls += simp(z => Math.pow(1 + (t - k * (L - 2 * z) / 2) ** 2, 1.5), 0, L, 2000); B += simp(z => k * (k * z * (L - z) / 2 - k * U(L, z)) / H, 0, L, 4000); }
  const D = Ls / EA + B, [x0, L] = sp[key], hu = X => { for (const [s0, Ln] of Object.values(sp)) if (X >= s0 && X <= s0 + Ln) { const a = X - s0; return k * (a * (Ln - a) / 2 - U(Ln, a)) / H / D; } return 0; };
  const mh = -k * U(L, x), vh = -k * Math.sinh(c * (L / 2 - x)) / Math.cosh(c * L / 2) / c, y = k * x * (L - x) / 2, sL = Math.sinh(c * L);
  const Gm = a => (a <= x ? Math.sinh(c * (L - x)) * Math.sinh(c * a) : Math.sinh(c * (L - a)) * Math.sinh(c * x)) / c / sL, G0 = a => (a <= x ? a * (L - x) : x * (L - a)) / L;
  const Gv = (a, right) => (a < x || (a === x && !right)) ? -Math.cosh(c * (L - x)) * Math.sinh(c * a) / sL : Math.sinh(c * (L - a)) * Math.cosh(c * x) / sL;
  const eta = (X, right) => { const h = hu(X), a = X - x0, on = a >= 0 && a <= L; return q === 'M' ? (on ? Gm(a) : 0) + h * mh : q === 'V' ? (on ? Gv(a, right) : 0) + h * vh : ((on ? G0(a) - Gm(a) : 0) - h * (y + mh)) / H; };
  const n = Math.round((g.L1 + g.L + g.L2) / d0), lo = new Float64Array(n + 1), hi = new Float64Array(n + 1), jx = q === 'V' ? Math.round((x0 + x) / d0) : -1; let ap = 0, an = 0, pr = 0;
  const area = z => { if (z > 0) ap += z; else an += z; };
  for (let i = 0; i <= n; i++) { const l = eta(i * d0, false), r = i === jx ? eta(i * d0, true) : l; lo[i] = Math.min(l, r); hi[i] = Math.max(l, r); if (i) { if (pr * l >= 0) area((pr + l) / 2 * d0); else { const t = pr / (pr - l); area(pr * t / 2 * d0); area(l * (1 - t) / 2 * d0); } } pr = r; }
  if (Pc) return { max: Pc * Math.max(...hi) + ap * 0.64, min: Pc * Math.min(...lo) + an * 0.64 };
  let mx = 0, mn = 0; for (const rs of [14, 30]) { const o = [0, 14 / d0, (14 + rs) / d0].map(Math.round); for (const dir of [1, -1]) for (let i = -o[2]; i <= n + o[2]; i++) { let a = 0, b = 0; for (let j = 0; j < 3; j++) { const z = i - dir * o[j]; if (z >= 0 && z <= n) { a += [8, 32, 32][j] * hi[z]; b += [8, 32, 32][j] * lo[z]; } } if (a > mx) mx = a; if (b < mn) mn = b; } }
  return { max: mx * 1.33 + ap * 0.64, min: mn * 1.33 + an * 0.64, tr: { max: mx, min: mn } };
}
test('ACC: envelope values against a brute-force scan (0.05 ft) on an independent influence line, three truss stiffnesses, two bridges', () => {
  for (const [L, f, hT] of [[2000, 200, 210], [2150, 219.54, 282.14]]) for (const fac of [0.1, 1, 5]) {
    const m = E.susDefaultModel(); Object.assign(m.geom, { L, f, hT }); m.truss.mode = 'I'; m.truss.I = 4.5e6 * fac;
    const G = E.susGeom(m), h = E.susSolve(m, G, G.spans.map(s => ({ t: 'w', X1: s.x0, X2: s.x0 + s.L, w: 0.64 })), { hOnly: true }).h, H = G.Hw + h, ctx = E.susILctx(m, G, H);
    for (const [q, sk, fr] of [['M', 'main', 0.2], ['M', 's1', 0.05], ['M', 's1', 0.9], ['V', 'main', 0], ['V', 'main', 0.4], ['V', 's1', 0.8], ['V', 'main', 1], ['v', 'main', 0.3], ['v', 's1', 0.5]]) {
      const Ln = sk === 'main' ? L : 750, x = +(Ln * fr).toFixed(6), b = bruteEnv(m.geom, m.truss.I, H, G.Hw, sk, x, q), e = E.susEnvAt(m, G, ctx, q, sk, q === 'V' && fr === 1 ? x - 1e-6 : x, {});
      for (const w of ['max', 'min']) rel(e[w], b[w], 2e-4, `L ${L}, I x ${fac}, ${q} ${w} ${sk} ${fr}L`);
    }
  }
  // HS20-44 lane: the 26-kip load just beside the section for shear
  const m = E.susDefaultModel(); m.live.type = 'HS20'; const G = E.susGeom(m), ctx = E.susILctx(m, G, 25000), b = bruteEnv(m.geom, 4.5e6, 25000, G.Hw, 'main', 500, 'V', 26), e = E.susEnvAt(m, G, ctx, 'V', 'main', 500, {});
  rel(e.max, b.max, 2e-4, 'HS20 V max'); rel(e.min, b.min, 2e-4, 'HS20 V min');
});
test('ACC: lane integrals of the truss Green\'s function in closed form (susGseg, susGxseg), flexible truss included', () => {
  // against a fine midpoint sum of G and dG/dx (200,000 strips); L/lambda = 10 and 100. Simpson with 24 intervals (before) was off by 47 % at the span end for L/lambda = 100
  for (const [c, L] of [[0.005, 2000], [0.025, 4000]]) for (const [x, a1, a2] of [[0, 0, L], [300, 0, 300], [300, 300, L], [0.4 * L, 0.1 * L, 0.7 * L], [L, 0.2 * L, L], [0.4 * L, 0.6 * L, 0.61 * L]]) {
    let gm = 0, gv = 0; const N = 200000, h = (a2 - a1) / N; for (let i = 0; i < N; i++) { const a = a1 + (i + 0.5) * h; gm += E.susG(c, L, x, a) * h; gv += E.susGx(c, L, x, a, false) * h; }
    close(E.susGseg(c, L, x, a1, a2), gm, 1e-6 * E.susU(c, L, L / 2), `M ${c} ${x} ${a1}-${a2}`); close(E.susGxseg(c, L, x, a1, a2), gv, 1e-6 / c, `V ${c} ${x} ${a1}-${a2}`);
  }
  // whole span = U; nearly rigid truss (c -> 0) = the simple beam
  rel(E.susGseg(0.01, 1500, 400, 0, 1500), E.susU(0.01, 1500, 400), 1e-12, 'U'); rel(E.susGseg(1e-7, 1000, 400, 200, 900), E.susM0seg(1000, 400, 200, 900), 1e-6, 'simple beam');
  assert.ok(isFinite(E.susGseg(0.7, 4000, 2000, 0, 4000)), 'no overflow at cL = 2,800');
});

// SPIL (2026-12-22): influence lines with the tower spring, H held fixed at its own value in each span. Reference: independent finite differences (1/8 ft grid, linear system of the
// three segments, no code shared with the tool) for H = 25,100 / 25,500 / 24,800 kip (left / main / right), k_T = 1,000 kip/ft, unit load at X.
test('SPIL: tower-spring influence lines with each span\'s own H against finite differences; envelope takes the segments\' H; saddles free unchanged', () => {
  const m = E.susDefaultModel(); m.tower.kmode = 'k'; m.tower.k = 1000; const G = E.susGeom(m), ctx = E.susILctx(m, G, 25500, { L: 25100, M: 25500, R: 24800 });
  const FD = { 200: [0.511767, 0.0984213, 0.0801667, -1.30001, 27.2116, -5.40752e-5], 1000: [0.561847, 0.689224, 0.561391, 14.1582, -5.90184, -3.78677e-4], 3000: [0.0934713, 0.114662, 0.596141, -1.51453, -0.981855, 2.91994e-3] };
  for (const X of Object.keys(FD)) [['hL', 'main', 0], ['h', 'main', 0], ['hR', 'main', 0], ['M', 'main', 500], ['M', 's1', 375], ['v', 's2', 300]].forEach(([q, sk, x], i) => rel(E.susIL(ctx, q, sk, x, +X), FD[X][i], 5e-6, `${q} ${sk} X = ${X}`));
  const o = { nPts: 2, step: 40, tstep: 200, exact: false }, env = E.susEnvelope(m, G, o), r = E.susSolve(m, G, G.spans.map(s => ({ t: 'w', X1: s.x0, X2: s.x0 + s.L, w: 0.64 })), { hOnly: true });
  for (const k of ['L', 'M', 'R']) close(env.ctx.Hs[k], r.Hs[k], 1e-3, 'H_ref ' + k); assert.ok(env.ctx.Hs.L < env.ctx.Hs.M - 50, 'side spans: their own, lower H');
  // equal H in every segment = the one-H context; saddles free: no per-segment H
  const one = E.susILctx(m, G, 25500), eq = E.susILctx(m, G, 25500, { L: 25500, M: 25500, R: 25500 }); for (const X of [300, 1500, 3100]) for (const q of ['M', 'V', 'v', 'h']) assert.equal(E.susIL(eq, q, 'main', 700, X), E.susIL(one, q, 'main', 700, X));
  const f = E.susDefaultModel(); assert.equal(E.susEnvelope(f, E.susGeom(f), o).ctx.Hs, undefined);
});

// WVT (2026-12-22): verticals that carry only their panel-point (floor-beam) load
test('WVT: Warren verticals and the midspan vertical of a Pratt web: live panel-point load by hand; floor beams at the top or bottom chord; the other members unchanged', () => {
  const o = { nPts: 2, step: 40, tstep: 100, exact: false }, run = f => { const m = E.susDefaultModel(); f(m); const G = E.susGeom(m), env = E.susEnvelope(m, G, o); return E.susMembers(m, G, env.ctx, o).find(l => l.sk === 'main'); };
  // p = 25 ft, a 32-kip axle at the point, the others 14 ft away: ordinates 1 and 1 - 14/25 = 0.44: 32 + 0.44(32 + 8) = 49.6 kip; R = 1.33(49.6) + 0.64(25) = 81.968 kip
  const W = run(m => { m.truss.type = 'warren'; }), v = j => W.members.find(q => q.id === `U${j}-L${j}`);
  close(W.PL.tr, 49.6, 1e-9, 'truck'); close(W.PL.LL, 81.968, 1e-9, 'R');
  // panel 0 rises L0-U1, panel 1 falls U1-L2: at an odd joint the diagonals meet at the top (L_j free), at an even joint at the bottom (U_j free)
  assert.equal(v(1).free, 'L'); assert.equal(v(2).free, 'U'); close(v(2).minG, -81.968, 1e-9, 'U2-L2 compression'); close(v(2).maxG, 0, 1e-12, 'no tension'); close(v(1).minG, 0, 1e-12, 'U1-L1: no load at L1'); close(v(1).maxG, 0, 1e-12, 'U1-L1');
  const Wb = run(m => { m.truss.type = 'warren'; m.truss.fb = 'bot'; }), b = j => Wb.members.find(q => q.id === `U${j}-L${j}`); close(b(1).maxG, 81.968, 1e-9, 'bottom chord: L1 loaded, tension'); close(b(2).minG, 0, 1e-12, 'U2 not loaded');
  // joint equilibrium of the free joint, every vertical: the force equals the load applied there; diagonals and chords as before
  W.members.filter(q => q.type === 'Vertical').forEach(q => close(q.maxG - q.minG, q.i % 2 ? 0 : W.PL.LL, 1e-9, q.id)); assert.ok(W.members.filter(q => q.type === 'Vertical').every(q => q.local));
  // Pratt, 80 panels: only U40-L40 has a joint without diagonals (U40); the others from the panel shear, as before
  const P = run(() => {}), loc = P.members.filter(q => q.local); assert.equal(loc.map(q => q.id).join(), 'U40-L40'); close(loc[0].minG, -81.968, 1e-9, 'midspan vertical');
  // panels longer and shorter than the axle spacing; HS20: the larger of the truck and P_v + w p, no impact unless the lane has it
  const PL = (f, p) => { const m = E.susDefaultModel(); f(m); return E.susPanelLoad(m, p); }; close(PL(() => {}, 10).LL, 1.33 * 32 + 6.4, 1e-9, 'p = 10 ft: one axle'); close(PL(() => {}, 40).tr, 32 + 0.65 * 40, 1e-9, 'p = 40 ft');
  close(PL(m => { m.live.type = 'HS20'; }, 25).LL, 49.6, 1e-9, 'HS20, 25 ft: truck'); close(PL(m => { m.live.type = 'HS20'; }, 10).LL, 32.4, 1e-9, 'HS20, 10 ft: 26 + 6.4'); close(PL(m => { m.live.type = 'HS20'; m.live.imAll = true; m.live.DF = 0.8; }, 25).LL, 0.8 * 1.33 * 49.6, 1e-9, 'HS20 with impact and DF');
});

// HS20T (2026-12-22): HS20-44 = the larger of the truck (8, 32, 32 kip at 14 ft and 14 to 30 ft, alone) and the lane loading (0.64 kip/ft + 18 / 26 kip); MBE 4th Ed. 6B.6.2 to 6B.6.2.3
test('HS20T: hanger live load, truck against lane loading, from an infinite continuous beam (three-moment closed form); the larger governs', () => {
  // independent reaction influence line of a continuous beam with infinitely many equal spans: support moments decay by z = sqrt(3) - 2 per span away from the loaded one;
  // load at xi of a span: (4 + z) M0 + M1 = -b(1 - b^2), M0 + (4 + z) M1 = -xi(1 - xi^2), b = 1 - xi (in units of s)
  const z = Math.sqrt(3) - 2, D = (4 + z) ** 2 - 1, eta = t => { t = Math.abs(t); const n = Math.floor(t), xi = t - n, b = 1 - xi, r0 = -b * (1 - b * b), r1 = -xi * (1 - xi * xi), M0 = ((4 + z) * r0 - r1) / D, M1 = ((4 + z) * r1 - r0) / D;
    return n === 0 ? b + (M1 - M0) + (z - 1) * M0 : M0 * z ** (n - 1) * (z - 1) ** 2; };   // farther spans: R0 = M(-1) - 2 M(0) + M(1)
  close(eta(0), 1, 1e-12, 'at the hanger'); close(eta(1), 0, 1e-12, 'at the next hanger'); close(eta(14 / 50), 0.85408, 1e-5, '14 ft away, s = 50 ft');
  const run = (s, f) => { const m = E.susDefaultModel(); m.live.type = 'HS20'; m.geom.s = s; f && f(m); return E.susHanger(m, E.susGeom(m)); };
  for (const s of [25, 50, 100]) {
    let tr = 0; for (let X = -3 * s; X <= 3 * s; X += 0.05) for (const d of [1, -1]) tr = Math.max(tr, 8 * eta(X / s) + 32 * eta((X - d * 14) / s) + 32 * eta((X - d * 28) / s));
    let ar = 0; const h = 0.001; for (let t = -5; t < 5; t += h) ar += Math.max(0, eta(t + h / 2)) * h * s; const lane = 26 + 0.64 * ar, r = run(s);
    rel(r.hs.truck, tr, 2e-3, `s = ${s}: truck`); rel(r.hs.lane, lane, 2e-3, `s = ${s}: lane loading`); close(r.LL, Math.max(r.hs.truck, r.hs.lane), 1e-9, 'the larger'); assert.equal(r.hs.gov, s === 100 ? 'lane' : 'truck');
  }
  close(run(50).LL, 67.2, 0.05, '50 ft (lane loading alone: 63.8)'); close(run(50).hs.lane, 63.8, 0.05, 'lane 50 ft'); close(run(25).LL, 56.2, 0.05, '25 ft (44.9)'); close(run(50).total, 400 + run(50).LL, 1e-9, 'DL + LL');
  close(run(50, m => { m.live.imAll = true; m.live.DF = 1.2; }).LL, 1.2 * 1.33 * run(50).LL, 1e-9, 'impact and DF on the truck');
  // HL-93: unchanged, truck and lane together
  const m = E.susDefaultModel(), a = E.susHanger(m, E.susGeom(m)); assert.equal(a.hs, undefined); close(a.LL, 1.33 * a.trRaw + 0.64 * a.lp, 1e-9, 'HL-93');
});
test('HS20T: envelopes take the larger of the truck and the lane loading (brute force); the lane governs every effect of the example, the truck on a short bridge', () => {
  for (const [f, k] of [[() => {}, 'lane'], [m => Object.assign(m.geom, { L: 400, L1: 150, L2: 150, f: 40, hT: 60 }), 'mixed']]) {
    const m = E.susDefaultModel(); m.live.type = 'HS20'; f(m); const G = E.susGeom(m), H = G.Hw * 1.05, ctx = E.susILctx(m, G, H); let nT = 0;
    for (const [q, sk, fr] of [['M', 'main', 0.25], ['M', 's1', 0.5], ['V', 'main', 0.4], ['V', 's1', 0.5], ['v', 's1', 0.5]]) {
      const x = G.spans.find(s => s.key === sk).L * fr, P = q === 'V' ? 26 : 18, t = bruteEnv(m.geom, G.I, H, G.Hw, sk, x, q).tr, l = bruteEnv(m.geom, G.I, H, G.Hw, sk, x, q, P), e = E.susEnvAt(m, G, ctx, q, sk, x, {});
      rel(e.max, Math.max(t.max, l.max), 5e-4, `${k} ${q} ${sk} max`); rel(e.min, Math.min(t.min, l.min), 5e-4, `${k} ${q} ${sk} min`); if (e.hs.max.gov === 'truck') nT++;
      const L = E.susEnvLoads(m, e, 'max'); if (e.hs.max.gov === 'truck') { assert.equal(L.filter(p => p.t === 'P').map(p => p.P).join(), '8,32,32'); assert.equal(L.filter(p => p.t === 'w').length, 0, 'truck alone'); } else { assert.equal(L.filter(p => p.t === 'P').map(p => p.P).join(), String(P)); assert.ok(L.some(p => p.t === 'w'), 'lane loading'); }
      const r = E.susFull(m, G, e), full = c => { const A = E.susEnvLoads(m, c, 'max'), s = E.susSolve(m, G, A, { hOnly: true }); return E.susValX(m, G, A, s, sk, x, q); }; close(r.maxX, Math.max(full(e), full(e.alt)), 1e-12, 'full theory: the larger of the two loadings');
    }
    assert.ok(k === 'lane' ? nT === 0 : nT > 0, `${k}: ${nT} maxima governed by the truck`);
  }
  const m = E.susDefaultModel(), G = E.susGeom(m), e = E.susEnvAt(m, G, E.susILctx(m, G, G.Hw), 'M', 'main', 500, {}); assert.equal(e.hs, undefined, 'HL-93 as before'); assert.equal(e.alt, undefined);
  // the load case of the Elevation tab: lane loading, or the truck alone
  const h = E.susDefaultModel(); h.live.type = 'HS20'; assert.equal(E.susCaseLoads(h, E.susGeom(h)).map(p => p.t).join(), 'P,w'); h.view.hs = 'truck'; assert.equal(E.susCaseLoads(h, E.susGeom(h)).map(p => p.P).join(), '8,32,32');
});
