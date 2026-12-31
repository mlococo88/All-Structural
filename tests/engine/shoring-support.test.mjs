// shared/shoring-support.js (window.SharedShoringSupport): members and supports, against hand calculations and AISC Manual (15th Ed.) table values.
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { test, loadShared, ROOT } from './harness.mjs';
const katex = createRequire(import.meta.url)(path.join(ROOT, 'tests/libs/katex@0.16.9/dist/katex.min.js'));

const C0 = loadShared('steps.js', 'aisc-w.js', 'aisc-hp-c.js', 'shoring-support.js'), U = C0.SharedShoringSupport, WS = n => ({ type: 'W', ...C0.SharedAiscW.get(n) }), HP = n => C0.SharedAiscHpC.get(n);
const C = { phiF: 0.9, phiB: 0.9, phiV: 1, phiC: 0.9, omB: 1.67, omV: 1.5, omC: 1.67, phiT: 0.8, phiTb: 0.9, fT: 0.6, phiBond: 1, fsBond: 2, test: 1.33, tMax: 0.8, phiP: 0.75, fsP: 1.5 };
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const clean = r => { assert.ok(r.steps.length); assert.equal(new Set(r.steps.map(s => s.id)).size, r.steps.length, 'step ids'); r.steps.forEach(s => assert.ok(!/NaN|undefined|Infinity/.test(s.sub + s.eq + s.label) && (typeof s.value !== 'number' || isFinite(s.value)), s.id + ' ' + s.sub)); return r; };

test('rolled shapes: AISC Manual values', () => {
  const b = clean(U.beam({ s: WS('W24X55'), Fy: 50, M: 251.25, V: 0, basis: 'lrfd', C })); near(b.Mc, 503, 1, 'W24X55 phi Mp (Manual Table 3-2)'); near(b.m, 0.5, 1e-9, 'D/C'); near(U.beam({ s: WS('W24X55'), Fy: 50, M: 1, basis: 'asd', C }).Mc, 334, 1, 'Mp/1.67');
  const t = U.beam({ s: WS('W12X50'), Fy: 50, M: 1, V: 1, Lb: 15, basis: 'lrfd', C }); near(t.Mc, 270 - 5.97 * (15 - 6.92), 2.5, 'W12X50, Lb 15 ft: phi Mp - BF(Lb - Lp)'); near(t.Vc, 135, 1, 'phi Vn');
  near(clean(U.column({ A: 26.5, r: 3.70, KL: 15, Fy: 50, P: 500, basis: 'lrfd', C })).Pc, 1000, 5, 'W14X90, 15 ft: phi Pn (Manual Table 4-1a)');
  // HP12X53: bf/2tf = 12.0/0.87 = 13.8 > 9.15: flange local buckling, Mp - (Mp - 0.7 Fy Sx)(13.8 - 9.15)/(24.08 - 9.15)
  const h = clean(U.beam({ s: HP('HP12X53'), Fy: 50, M: 100, V: 20, basis: 'lrfd', C })), s = HP('HP12X53'), Mp = 50 * s.Zx / 12, l = s.bf / 2 / s.tf; near(h.Mn, Mp - (Mp - 35 * s.Sx / 12) * (l - 9.152) / (24.083 - 9.152), 0.1, 'HP12X53'); assert.equal(h.why, 'flange local buckling');
  const c = clean(U.beam({ s: C0.SharedAiscHpC.get('MC12X50'), n: 2, Fy: 50, M: 100, V: 50, basis: 'asd', C })); near(c.Mn, 2 * 50 * C0.SharedAiscHpC.get('MC12X50').Zx / 12, 1e-6, 'double channel');
});

test('steel loss: 1/16 in from each face of an HP14X117', () => { const s = HP('HP14X117'), k = U.corrode(s, 0.125); near(k.tf, 0.68, 1e-9, 'tf'); assert.ok(k.Sx < 0.87 * s.Sx && k.Sx > 0.8 * s.Sx, k.Sx / s.Sx); assert.equal(U.corrode(s, 0.8), null); assert.equal(U.corrode(s, 0).Sx, s.Sx); });

test('wales: a line load, and soldier piles between the supports', () => {
  const a = clean(U.waleLoad({ kind: 'line', T: 5, L: 8 })); near(a.M, 32, 1e-9, 'TL2/10'); near(a.V, 24, 1e-9, '0.6TL'); near(a.R, 40, 1e-9, 'TL');
  const b = clean(U.waleLoad({ kind: 'points', P: 40, s: 8, L: 8 })); near(b.M, 80, 1e-6, 'one pile at midspan: PL/4'); near(b.V, 40, 1e-9, 'one pile beside the support'); near(U.waleLoad({ kind: 'points', P: 10, s: 4, L: 8 }).V, 15, 1e-9, '1 + 0.5');
  near(U.waleLoad({ kind: 'points', P: 10, s: 4, L: 8 }).M, 10 * (8 - 2) ** 2 / 16, 0.01, 'two piles 4 ft apart, off center: P(L - a/2)2/(2L) = 22.5');
});

const an = x => U.anchor({ R: 100, ang: 15, z: 8, H: 25, phi: 32, tendon: { type: 'strand', n: 4, A: 0.217, fu: 270 }, dia: 6, tau: 25, Lb: 30, Lu: 20, sx: 8, basis: 'asd', C, ...x });
test('tieback by hand', () => {
  // T = 100/cos 15 = 103.5; 4 strands: 234.4 kip ultimate, 0.6 = 140.6; Q = pi 6 (12)(25)/1000 = 5.655 kip/ft; Lb = 103.5 x 2/5.655 = 36.6 ft
  const r = clean(an()); near(r.T, 103.53, 0.01, 'T'); near(r.Tv, 26.79, 0.01, 'vertical'); near(r.tendon, 103.53 / 140.62, 1e-3, 'tendon'); near(r.test, 1.33 * 103.53 / (0.8 * 234.36), 1e-3, 'test load'); near(r.Lr, 36.6, 0.05, 'bond'); assert.equal(r.ok, false);
  // critical surface: 17 sin 29/sin 76 = 8.49 ft; + max(5, 25/5) = 13.49 < 15 ft
  near(r.Lw, 8.494, 0.005, 'to the critical surface'); near(r.Lq, 15, 1e-9, 'strand: 15 ft'); near(r.zb, 8 + 35 * Math.sin(Math.PI / 12), 1e-9, 'soil over the bond'); assert.ok(r.lim.every(q => q.ok));
  const f = clean(an({ basis: 'lrfd', R: 135 })); near(f.Lr, 135 / Math.cos(Math.PI / 12) / 5.6549, 0.01, 'LRFD, every anchor proof tested'); near(f.tendon, 139.76 / (0.8 * 234.36), 1e-3, 'phi 0.80');
  assert.ok(!an({ Lb: 45 }).lim.find(q => q.id === 'lbmax').ok);
});

test('deadman, strut, raker', () => {
  // 3 x 4 ft block, top 2 ft down, 8 ft long, Kp - Ka = 2.667, 120 pcf: 2.667 x 0.12 x (36 - 4)/2 = 5.12 kip/ft; x 8/1.5 = 27.3 kip
  const d = clean(U.deadman({ R: 25, z: 4.33, h1: 2, h2: 6, L: 8, sx: 10, x: 40, H: 15, De: 8, g: 120, phi: 30, Ka: 1 / 3, Kp: 3, Fy: 50, d: 1.25, basis: 'asd', C })); near(d.Pc, 27.31, 0.01, 'soil'); near(d.xr, 23 * Math.tan(Math.PI / 6) + 6 * Math.sqrt(3), 1e-9, 'distance'); near(d.off, 0.003, 0.01, 'rod at the middle of the pressure'); near(d.rod, 25 / (50 * 1.2272 / 1.67), 1e-3, 'rod');
  const s = clean(U.strut({ R: 150, len: 30, s: { A: 16.1, r: 4.38, Sx: 48.4 }, w: 0.055, Fy: 42, basis: 'asd', C })); near(s.sl, 82.2, 0.05, 'KL/r'); assert.ok(s.r > 150 / 16.1 / 42 * 1.67, 'more than the crushing ratio');
  const k = clean(U.strut({ R: 60, ang: 45, len: 20, s: { A: 14.4, r: 2.5 }, Fy: 50, basis: 'asd', C, qb: 4 })); near(k.P, 84.85, 0.01, 'raker'); near(k.Ab, 21.2, 0.05, 'block');
});

test('a strut or wall loaded past its buckling load: not met, and its worked line still reads as an equation', () => {
  // 30 ft, A 16.1, r 2: Pe1 = pi^2 (29000)(16.1)(2^2)/360^2 = 142 kip, less than the load of 200 kip: B1 has no limit
  ['lrfd', 'asd'].forEach(basis => { const s = U.strut({ R: 200, len: 30, s: { A: 16.1, r: 2, Sx: 48.4 }, w: 0.055, Fy: 50, basis, C }), i = s.steps.find(q => /i\.i$/.test(q.id)); assert.equal(s.ok, false); assert.equal(s.r, Infinity); assert.equal(i.ok, false); assert.match(i.note, /buckles/);
    s.steps.forEach(q => [q.sym, q.eq, q.sub].forEach(t => assert.doesNotThrow(() => katex.renderToString(t || '', { ...C0.SharedSteps.katexOpt, throwOnError: true, strict: 'error' }), q.id + ' ' + t))); });
  const a = U.interact(0.5, 0.4, 'x').steps[0]; assert.equal(a.sub, '0.500 + \\frac{8}{9}(0.400)'); assert.ok(!a.note);
});

test('lagging: timber, steel, concrete', () => {
  // p 0.5 x 0.8 = 0.4 ksf, L 7 ft, 3.5 in: M = 2.45 kip-ft/ft; fb = 6 x 2.45 x 12000/(12 x 12.25) = 1200 psi; V = 0.4 (3.5 - 0.2917) = 1.2833; fv = 45.8 psi
  const t = clean(U.timber({ p: 0.8, arch: 0.5, L: 7, t: 3.5, Fb: 1000, Fv: 180, CD: 1.25, CM: 1, CMv: 0.97, CFu: 1, Ci: 1 })); near(t.fb, 1200, 1e-6, 'fb'); near(t.fv, 3 * 1283.33 / 84, 0.01, 'fv'); near(t.r, 0.96, 1e-9, 'D/C'); near(t.tReq, 3.5 * Math.sqrt(0.96), 1e-6, 'thickness needed');
  near(clean(U.plate({ p: 0.8, arch: 0.5, L: 6, t: 0.75, Fy: 36, basis: 'asd', C })).r, 1.8 / (36 * 1.125 / 12 / 1.67), 1e-9, 'plate');
  // 8 in panel, d 6, #5 at 12 (0.31), 4 ksi: a 0.456, phi Mn = 0.9 x 0.31 x 60 x 5.772/12 = 8.05
  const c = clean(U.concrete({ p: 1, arch: 1, L: 7, h: 8, d: 6, As: 0.31, fc: 4, fy: 60, k: 8 })); near(c.Mc, 8.05, 0.01, 'phi Mn'); near(c.M, 6.125, 1e-9, 'M'); near(c.Am, 0.1728, 1e-9, 'minimum');
});
