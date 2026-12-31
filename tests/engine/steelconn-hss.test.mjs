// Steel Connection Design, HSS-to-HSS welded joints (apps/steel-connection/engine/hss.js): hand cases from the equations of AISC 360-16 Chapter K, written out here a second
// time; the yield-line equations against the virtual work of folded plates; the weld and punching moduli against their line integrals; and random joints.
// No published worked example was at hand (pending/steel-connection.md).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const ENG = ['model', 'groups', 'checks', 'shear', 'column', 'moment', 'hss', 'run', 'notes'].map(f => path.join(ROOT, 'apps/steel-connection/engine', f + '.js'));
const W = loadShared('steps.js', 'aisc-w.js', 'aisc-hss.js', 'dxf.js', ...ENG), M = W.SCModel, R = W.SCRun, H = W.SCHss, { sqrt, min, max, hypot, abs } = Math, E = 29000;
const near = (a, b, tol, msg) => assert.ok(abs(a - b) <= tol * abs(b) + 1e-9, `${msg}: ${a} vs ${b}`), Z = { shape: '', mat: 'A500-C', Fy: 50, Fu: 62 };
const run = (kind, beam, sup, hs, r, method) => { const c = M.connection(kind); c.beam = Object.assign({}, Z, { shape: beam }); c.sup = Object.assign({ type: c.sup.type }, Z, typeof sup === 'string' ? { shape: sup } : sup); c.hs = Object.assign({}, c.hs, hs); c.loads = [M.load('x', r)]; const d = R.design(c, method || 'LRFD'); assert.equal(d.err, ''); return d; };
const st = (d, id) => { const k = d.checks.find(q => q.id === id.split('.')[0]), s = k && k.steps.find(x => x.id === id); assert.ok(s, 'no step ' + id); return s.value; }, ck = (d, id) => d.checks.find(q => q.id === id).ratio;
const scale = (r, f) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v * f]));
/* φ or 1/Ω for both methods */
const both = (name, fn) => test(name, () => { fn('LRFD', 1, (p, o) => p); fn('ASD', 1 / 1.5, (p, o) => 1 / o); });

both('Steel Connection, HSS: beam butt joint on a column with all six forces (HSS8x4x3/8 on HSS8x8x1/2)', (m, s, f) => {
  const r = { N: 10, V: 20, M: 15, Vh: 3, Mh: 4, T: 3 }, d = run('hb', 'HSS8X4X3/8', 'HSS8X8X1/2', { w: 6, we: 6 }, scale(r, s), m), t = 0.465, tb = 0.349, N = 10 * s, V = 20 * s, Mi = 180 * s, Vh = 3 * s, Mo = 48 * s, T = 36 * s, v = f(1, 1.5), pu = f(0.95, 1.58), rr = f(0.75, 2), y = f(0.9, 1.67);
  const Pn = v * 50 * t * t * (2 / 0.5 + 4 / sqrt(0.5)), Mia = v * 50 * t * t * 8 * (0.5 + 2 / sqrt(0.5) + 2), Mip = v * 50 * t * t * 8 * (1 + 1.5 / 4 + 2 / sqrt(0.5) + 1), Mop = v * 50 * t * t * (0.5 * 8 * 1.5 / 0.5 + sqrt(2 * 8 * 4 * 1.5 / 0.5)); near(st(d, 'pn.cy'), Pn, 1e-6, 'axial'); near(st(d, 'mi.cy'), Mia, 1e-6, 'in plane, AISC'); near(st(d, 'mi.ct'), Mip, 1e-6, 'in plane, twisted strips'); near(st(d, 'mi.Rc'), Mip, 1e-6, 'the lower one'); near(st(d, 'mo.cy'), Mop, 1e-6, 'out of plane'); near(ck(d, 'jt'), N / Pn + Mi / Mip + Mo / Mop, 1e-6, 'together');
  if (m === 'LRFD') { near(Pn, 104.4, 1e-3, 'by hand'); near(Mia, 460.9, 1e-3, 'by hand'); near(Mip, 450.0, 1e-3, 'by hand'); near(Mop, 279.5, 1e-3, 'by hand'); near(ck(d, 'jt'), 0.667, 1e-3, 'by hand'); near(ck(d, 'wl'), 0.823, 1e-3, 'by hand'); near(ck(d, 'pv'), 0.431, 1e-3, 'by hand'); }
  const rv = min(pu * 0.6 * 50 * t, rr * 0.6 * 62 * t), Bep = 10 * t / 8 * 4, an = N / (rv * (16 + 2 * Bep)) + Mi / (rv * (32 + 8 * Bep)) + Mo / (rv * (32 + 4 * Bep - Bep * Bep / 2)), fv = max(V / 16, Vh / 8) + T / 64; near(ck(d, 'pv'), hypot(an, fv / rv), 1e-6, 'chord wall');
  near(ck(d, 'ds'), (Mo + Vh * 4) / (v * 100 * t * (8 * t + sqrt(8 * 8 * t * 16))), 1e-6, 'distortion');
  const Be = min(4, 10 * t / 8 * (t / tb) * 4), Bw = min(Be, 2), rw = rr * 42 * 0.707 * 6 / 16; near(st(d, 'wl.le'), 16 + 2 * Bw, 1e-6, 'le'); near(ck(d, 'wl'), hypot(N / (16 + 2 * Bw) + Mi / (64 / 3 + 8 * Bw) + Mo / (32 + 16 / 3 - (4 - Bw) ** 3 / 12), fv) / rw, 1e-6, 'weld');
  /* the beam walls, H3-6: Zx 18.8, Zy 11.5, A 7.58, C 19.3; flat widths H - 3t and B - 3t */
  const Pc = min(y * 50 * 7.58, pu * 50 * tb * (16 + 2 * Be - 4 * tb)), Mx = min(y * 50 * 18.8, pu * 50 * (18.8 - (1 - Be / 4) * 4 * 8 * tb)), My = min(y * 50 * 11.5, pu * 50 * (11.5 - 0.5 * (1 - Be / 4) ** 2 * 16 * tb)), Vx = y * 30 * 2 * (8 - 3 * tb) * tb, Vy = y * 30 * 2 * (4 - 3 * tb) * tb, Tc = y * 30 * 19.3; near(ck(d, 'be'), N / Pc + Mi / Mx + Mo / My + (max(V / Vx, Vh / Vy) + T / Tc) ** 2, 1e-4, 'beam walls');
  /* the chord walls between the halves of the moment: arm 2Z/A */
  near(ck(d, 'cv'), Mi / (2 * 18.8 / 7.58) / (y * 30 * 2 * (8 - 3 * t) * t), 1e-4, 'chord shear');
});
both('Steel Connection, HSS: a branch as wide as the chord, cross joint in compression (HSS8x8x3/8 on HSS8x8x1/2)', (m, s, f) => {
  const d = run('ht', 'HSS8X8X3/8', 'HSS8X8X1/2', { far: 'bal', side: 'flare', ends: 'pjp', Ee: 0.25 }, scale({ N: -100, M: 20, Mh: 15 }, s), m), t = 0.465, k = 1.5 * t, h = 8 - 3 * t, e = sqrt(E * 50), v = f(1, 1.5), r = f(0.75, 2), y = f(0.9, 1.67), g = (id, x) => near(st(d, id), x, 1e-6, id);
  g('pn.cs', v * 2 * 50 * t * (5 * k + 8)); g('pn.cr', r * 2 * 0.8 * t * t * (1 + 3) * e); g('pn.cb', y * 2 * 24 * t ** 3 * e / h); g('pn.cu', f(0.95, 1.58) * 50 * 0.349 * (32 - 4 * 0.349 - 2 * (8 - min(8, 10 * t / 8 * t / 0.349 * 8))));
  g('mi.cs', v * 0.5 * 40 * t * (8 + 5 * t) ** 2); g('mi.cr', r * 0.8 * t * t * (1 + 1.5) * e * 8); g('mi.cb', y * 24 * t ** 3 * e / h * 8); g('mo.cs', v * 40 * t * (8 - t) * (8 + 5 * t)); g('mo.cr', r * 0.8 * t * t * 4 * e * (8 - t)); g('mo.cb', y * 24 * t ** 3 * e / h * (8 - t));
  assert.ok(!d.checks.some(q => q.id === 'pn' && q.steps.some(x => /cp$|ny$/.test(x.id))), 'no yield lines and no punching'); assert.ok(!d.checks.some(q => ['ds', 'cv'].includes(q.id)), 'balanced: no distortion and no shear in the chord');
  /* a T joint in tension: only yielding of the walls and the uneven load */
  const q = run('ht', 'HSS8X8X3/8', 'HSS8X8X1/2', { side: 'flare', ends: 'pjp' }, { N: 50 * s }, m), S = q.checks.find(x => x.id === 'pn').steps.map(x => x.id); assert.ok(!S.includes('pn.cr') && !S.includes('pn.cb'));
});
both('Steel Connection, HSS: Y joint at 45 degrees with a chord force (HSS5x5x1/4 on HSS8x8x3/8)', (m, s, f) => {
  const d = run('ht', 'HSS5X5X1/4', 'HSS8X8X3/8', { ang: 45 }, { N: -40 * s, Po: -400 * s }, m), t = 0.349, b = 5 / 8, si = Math.SQRT1_2, lb = 5 / si, U = 400 * s / ((m === 'LRFD' ? 50 : 30) * 10.4), Q = min(1, 1.3 - 0.4 * U / b), rv = min(f(0.95, 1.58) * 30 * t, f(0.75, 2) * 37.2 * t);
  near(st(d, 'pn.U'), U, 1e-6, 'U'); near(st(d, 'pn.Qf'), Q, 1e-6, 'Qf'); assert.ok(Q < 0.9); near(st(d, 'pn.cy'), f(1, 1.5) * 50 * t * t * (2 * lb / 8 / (1 - b) + 4 / sqrt(1 - b)) * Q / si, 1e-6, 'yield lines'); near(st(d, 'pn.cp'), rv * (2 * lb + 2 * 10 * t / 8 * 5) / si, 1e-6, 'punching'); near(ck(d, 'cu'), U, 1e-6, 'chord');
  assert.equal(st(run('ht', 'HSS5X5X1/4', 'HSS8X8X3/8', { ang: 45 }, { N: -40, Po: 300 }, m), 'pn.Qf'), 1, 'chord in tension');
});
both('Steel Connection, HSS: K joint with a gap (HSS5x5x1/4 on HSS8x8x3/8, 45 degrees)', (m, s, f) => {
  const d = run('hk', 'HSS5X5X1/4', 'HSS8X8X3/8', { ang: 45, ang2: 45, gap: 2, b2: Object.assign({}, Z, { shape: 'HSS5X5X1/4' }), w: 4, w2: 4 }, { N: 70 * s, N2: -70 * s, Po: -450 * s }, m), t = 0.349, tb = 0.233, si = Math.SQRT1_2, U = 450 * s / ((m === 'LRFD' ? 50 : 30) * 10.4), Q = min(1, 1.3 - 0.4 * U / 0.625), P = f(0.9, 1.67) * 50 * t * t * 9.8 * 0.625 * sqrt(4 / t) * Q / si;
  near(st(d, 'k1.Rc'), P, 1e-6, 'K3-7'); near(ck(d, 'k2'), 70 * s / P, 1e-6, 'ratio'); const le = 2 * (5 - 1.2 * tb) / si + 2 * (5 - 1.2 * tb); near(st(d, 'w1.le'), le, 1e-6, 'K5-8'); near(ck(d, 'w1'), 70 * s / le / (f(0.75, 2) * 42 * 0.707 / 4), 1e-6, 'weld'); assert.equal(d.checks.find(q => q.id === 'k1').steps.filter(x => /^k1\.c/.test(x.id) && x.id !== 'k1.ck').length, 1, 'square members: one limit state');
  near(st({ checks: [{ id: 'gm', steps: R.dims(d) }] }, 'gm.e'), (5 / si + 2) / 2 - 4, 1e-6, 'eccentricity at 45 degrees');
  /* rectangular members: punching, uneven load and the side walls too (K3-8, K3-9, G4) */
  const q = run('hk', 'HSS5X3X1/4', 'HSS8X6X3/8', { turnS: true, ang: 50, ang2: 50, gap: 3, b2: Object.assign({}, Z, { shape: 'HSS5X3X1/4' }) }, { N: 40 * s, N2: -40 * s }, m), s5 = Math.sin(50 * Math.PI / 180), B = 8, bb = 3 / 8, be = 5 * bb / (4 / t), eta = 5 / s5 / B;
  near(st(q, 'k1.cp'), f(0.95, 1.58) * 30 * t * B * (2 * eta + bb + be) / s5, 1e-6, 'K3-8'); near(st(q, 'k1.cg'), f(0.9, 1.67) * 30 * 2 * (6 - 3 * t) * t / s5, 1e-6, 'side walls'); assert.ok(!q.checks.find(x => x.id === 'k1').steps.some(x => x.id === 'k1.cu'), 'B/t past 15: no uneven load');
  const u = run('hk', 'HSS5X3X1/4', 'HSS8X6X5/8', { turnS: true, ang: 50, ang2: 50, gap: 3, b2: Object.assign({}, Z, { shape: 'HSS5X3X1/4' }) }, { N: 40 * s, N2: -40 * s }, m), t5 = 0.581; near(st(u, 'k1.cu'), f(0.95, 1.58) * 50 * tb * (10 + 3 + min(3, 10 * t5 / 8 * t5 / tb * 3) - 4 * tb), 1e-6, 'K3-9');
});
both('Steel Connection, HSS: K joint, overlapped (HSS5x5x1/4 over HSS5x5x5/16 on HSS8x8x3/8)', (m, s, f) => {
  const t = 0.349, tb = 0.233, tj = 0.291, Bei = min(5, 10 * t / 8 * t / tb * 5), Bej = min(5, 10 * tj / 5 * tj / tb * 5), pu = f(0.95, 1.58), go = ov => run('hk', 'HSS5X5X5/16', 'HSS8X8X3/8', { ang: 45, ang2: 45, lay: 'lap', ov, over: 2, b2: Object.assign({}, Z, { shape: 'HSS5X5X1/4' }), w: 5, w2: 4 }, { N: 90 * s, N2: -90 * s }, m);
  [[40, 0.8 * (10 - 4 * tb) + Bei + Bej], [60, 10 - 4 * tb + Bei + Bej], [90, 10 - 4 * tb + 5 + Bej]].forEach(([ov, w]) => { const d = go(ov), P = pu * 50 * tb * w; near(st(d, 'k2.Rc'), P, 1e-6, `overlap ${ov}`); near(st(d, 'k1.Rc'), P * 5.26 / 4.30, 1e-6, `overlapped branch, ${ov}`); });
  if (m === 'LRFD') near(st(go(60), 'k2.Rc'), 176.7, 1e-3, 'by hand'); const le = 2 * (0.4 * 5 / Math.SQRT1_2 + 0.6 * 5) + Bei + min(Bej, 2.5); near(st(go(60), 'w2.le'), le, 1e-6, 'K5-11'); near(st(go(60), 'w1.le'), 10 / Math.SQRT1_2 + 2 * min(5, 10 * t / 8 * t / tj * 5), 1e-6, 'K5-13');
});
both('Steel Connection, HSS: splice with a partial-penetration weld (HSS8x6x3/8)', (m, s, f) => {
  const d = run('hs', 'HSS8X6X3/8', 'HSS8X6X3/8', { E: 0.25 }, scale({ N: 20, V: 25, M: 25, Vh: 4, Mh: 5, T: 5 }, s), m), h = 7.75, b = 5.75, L = 27, Sv = h * h / 3 + b * h, Sh = b * b / 3 + b * h, fn = s * (20 / L + 300 / Sv + 60 / Sh), fv = s * (max(25 / 2 / h, 4 / 2 / b) + 60 / 2 / h / b); near(ck(d, 'wl'), hypot(fn / (f(0.8, 1.88) * 10.5), fv / (f(0.75, 2) * 37.2 * 0.25)), 1e-6, 'weld'); if (m === 'LRFD') near(ck(d, 'wl'), 0.837, 1e-3, 'by hand');
});

/* ---- folded plates: the work of the hinges on every edge between flat facets, for a chord face held at its edges ---- facets: triangles of [x, y, w] */
function hingeWork(tri) {
  const g = tri.map(([a, b, c]) => { const D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (abs(D) < 1e-9) return null; return [((b[2] - a[2]) * (c[1] - a[1]) - (c[2] - a[2]) * (b[1] - a[1])) / D, ((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])) / D]; }), m = new Map(), K = p => p[0].toFixed(6) + ',' + p[1].toFixed(6); let U = 0;
  tri.forEach((q, i) => { if (g[i]) [[0, 1], [1, 2], [2, 0]].forEach(([a, b]) => { const k = [K(q[a]), K(q[b])].sort().join('|'), o = m.get(k) || { L: hypot(q[a][0] - q[b][0], q[a][1] - q[b][1]), g: [] }; o.g.push(g[i]); m.set(k, o); }); });
  m.forEach(o => { const a = o.g[0], b = o.g[1] || [0, 0]; U += o.L * hypot(a[0] - b[0], a[1] - b[1]); }); return U;
}
const least = (fn, x0) => { let x = x0.slice(), v = fn(x), h = 0.5; while (h > 1e-6) { let ok = false; for (let i = 0; i < x.length; i++) for (const q of [h, -h]) { const y = x.slice(); y[i] += q; const u = fn(y); if (u < v - 1e-12) { v = u; x = y; ok = true; } } if (!ok) h /= 2; } return v; };
test('Steel Connection, HSS: the yield-line equations of the chord face are the least work of their patterns', () => {
  const quad = (a, b, c, d) => [[a, b, c], [a, c, d]];
  [[8, 8, 4], [8, 6, 5], [6, 4, 3], [10, 5, 8], [8, 12, 6]].forEach(([B, Hb, Bb]) => {
    const t = 0.375, mp = 50 * t * t / 4, a = B / 2, b = Bb / 2, h = Hb / 2, X = W.SCChecks.ctx('LRFD', {}), j = { B, H: B, t, Fy: 50, Fu: 62, Hb, Bb, lb: Hb, beta: Bb / B, eta: Hb / B, sin: 1, th: 90, far: true, yl: true, tb: t, Fyb: 50, Be: Bb, Bep: Bb, b: { p: { Zx: 99, Zy: 99 } }, axi: 'x', axo: 'y' }, y = (f, ...q) => { const C = X.check('t' + X.list.length, 'sup', '', ''); f(C, X, j, ...q); return C.steps.find(s => /ny$/.test(s.id)).value; };
    const P = (sx, sy, x, z, w) => [sx * x, sy * z, w], four = fn => [[1, 1], [1, -1], [-1, 1], [-1, -1]].flatMap(q => fn(...q));
    /* axial: the patch goes down flat */
    const ax = least(([c]) => (c < 0.05 ? 1e9 : mp * hingeWork(four((sx, sy) => { const O = P(sx, sy, 0, 0, 1), A = P(sx, sy, h, 0, 1), V = P(sx, sy, 0, b, 1), Q = P(sx, sy, h, b, 1); return [...quad(O, A, Q, V), ...quad(V, Q, P(sx, sy, h + c, a, 0), P(sx, sy, 0, a, 0)), ...quad(A, Q, P(sx, sy, h + c, a, 0), P(sx, sy, h + c, 0, 0))]; }))), [2]); near(y(H.axial, 1, 1, false), ax, 2e-4, `axial, ${B} ${Hb} ${Bb}`);
    /* in the plane: the patch turns about its middle; each half of a side strip folds from the corner of the patch to the middle of the chord edge */
    const ip = least(([c]) => (c < 0.05 ? 1e9 : mp * hingeWork(four((sx, sy) => { const d = sx * h, O = P(sx, sy, 0, 0, 0), A = P(sx, sy, h, 0, d), V = P(sx, sy, 0, b, 0), Q = P(sx, sy, h, b, d), D = P(sx, sy, 0, a, 0), F = P(sx, sy, h, a, 0), G = P(sx, sy, h + c, a, 0); return [...quad(O, A, Q, V), [V, Q, D], [Q, D, F], [Q, F, G], ...quad(A, Q, G, P(sx, sy, h + c, 0, 0))]; }))), [2]); near(y(H.bendIn, 1, false), ip, 2e-4, `in plane, ${B} ${Hb} ${Bb}`);
    /* out of the plane: the patch turns about the axis of the chord; past its end each corner folds down to the axis and to the chord edge. The published equation is 0.3 to 0.7 % above the least work of this pattern */
    const op = least(([c, e]) => (c < 0.05 ? 1e9 : mp * hingeWork(four((sx, sy) => { const d = sy * b, O = P(sx, sy, 0, 0, 0), A = P(sx, sy, h, 0, 0), V = P(sx, sy, 0, b, d), Q = P(sx, sy, h, b, d), D = P(sx, sy, 0, a, 0), F = P(sx, sy, h + e, a, 0), G = P(sx, sy, h + c, 0, 0); return [...quad(O, A, Q, V), ...quad(V, Q, F, D), [A, Q, G], [Q, G, F]]; }))), [2, 2]), eq = y(H.bendOut, 1, false, false); near(eq, op, 0.01, `out of plane, ${B} ${Hb} ${Bb}`);
  });
});
test('Steel Connection, HSS: bending in the plane, the pattern with twisted side strips against virtual work, and the lower of the two is used', () => {
  /* the AISC equation is the least work of the folded pattern (test above). Here each half side strip (w wide, h long) is flat facets between lines at 45 degrees, n of them across it; the patch and the ends stay the same */
  const quad = (a, b, c, d) => [[a, b, c], [a, c, d]], n = 24, seen = new Set();
  [[8, 6, 6], [8, 10, 6], [10, 16, 8], [8, 8, 4], [10, 2, 2], [12, 4, 4]].forEach(([B, Hb, Bb]) => {
    const b = Bb / 2, a = B / 2, w = a - b, h = Hb / 2, s = w / n, m = Math.round(h / s), c = 1.5, all = Array.from({ length: m }, (_, i) => i * s), up = Array.from({ length: n }, (_, i) => b + i * s), four = fn => [[1, 1], [1, -1], [-1, 1], [-1, -1]].flatMap(([sx, sy]) => fn((x, z, v) => [sx * x, sy * z, sx * v]));   // the neighbors of the strip share its points
    const twisted = hingeWork(four(P => {
      const O = P(0, 0, 0), G = P(h + c, a, 0), at = (i, j) => P(i * s, b + j * s, i * s * (1 - j / n)), T = []; for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) if ((i + j) % 2) for (const [e, f] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (i + e >= 0 && i + e <= m && j + f >= 0 && j + f <= n) T.push([at(i, j), at(i + e, j), at(i, j + f)]);
      return [...all.map(x => [O, P(x, b, x), P(x + s, b, x + s)]), [O, P(h, 0, h), P(h, b, h)], ...quad(P(h, 0, h), P(h, b, h), G, P(h + c, 0, 0)), ...up.map(y => [G, P(h, y, h * (a - y) / w), P(h, y + s, h * (a - y - s) / w)]), ...T]; }));
    const folded = hingeWork(four(P => { const Q = P(h, b, h), D = P(0, a, 0), F = P(h, a, 0), G = P(h + c, a, 0); return [...quad(P(0, 0, 0), P(h, 0, h), Q, P(0, b, 0)), [P(0, b, 0), Q, D], [Q, D, F], [Q, F, G], ...quad(P(h, 0, h), Q, G, P(h + c, 0, 0))]; }));
    const t = 0.375, X = W.SCChecks.ctx('LRFD', {}), C = X.check('t', 'sup', '', ''), j = { B, H: B, t, Fy: 50, Fu: 62, Hb, Bb, lb: Hb, beta: Bb / B, eta: Hb / B, sin: 1, th: 90, far: true, yl: true, tb: t, Fyb: 50, Be: Bb, Bep: Bb, b: { p: { Zx: 99, Zy: 99 } }, axi: 'x', axo: 'y' }, u = H.bendIn(C, X, j, 1, false), v = id => C.steps.find(q => q.id === 't.' + id).value;
    assert.ok(abs(v('ny') - v('nt') - 50 * t * t / 4 * (folded - twisted)) < 0.02 * v('nt'), `${B} ${Hb} ${Bb}: ${v('ny') - v('nt')} vs ${50 * t * t / 4 * (folded - twisted)}`); near(u.v, min(v('cy'), v('ct')), 1e-9, 'the lower one'); seen.add(v('nt') < v('ny'));
  });
  assert.equal(seen.size, 2, 'each pattern governs somewhere');
  const N = (b, c, r) => { const x = M.connection('hb', { beam: { shape: b }, sup: { shape: c } }); x.loads = [M.load('x', r)]; return W.SCNotes.of(x, R.design(x, 'LRFD')).sup.join(' '); };
  assert.match(N('HSS8X4X3/8', 'HSS8X8X1/2', { M: 5 }), /lower one, by 2 %/); assert.doesNotMatch(N('HSS8X4X3/8', 'HSS8X8X1/2', { Mh: 5 }), /two yield-line/); assert.match(N('HSS4X4X3/8', 'HSS8X8X1/2', { M: 5 }), /AISC equation is the lower one/); assert.doesNotMatch(N('HSS8X8X3/8', 'HSS8X8X1/2', { M: 5 }), /two yield-line/);
});
test('Steel Connection, HSS: the moduli of the effective welds and of the punching lines are the integrals over their lines', () => {
  const N = 4000, line = (x0, y0, x1, y1) => Array.from({ length: N }, (_, i) => { const u = (i + 0.5) / N; return [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, hypot(x1 - x0, y1 - y0) / N]; }), int = (L, f) => L.reduce((s, p) => s + f(p) * p[2], 0);
  [[8, 4, 2], [6, 5, 2.5], [5, 5, 5], [8, 6, 1.4]].forEach(([h, b, e]) => { const L = [1, -1].flatMap(q => [...line(-h / 2, q * b / 2, h / 2, q * b / 2), ...[1, -1].flatMap(z => line(q * h / 2, z * b / 2, q * h / 2, z * (b - e) / 2))]), j = { lb: h, Bb: b, Bep: e };
    near(h * h / 3 + e * h, int(L, p => p[0] ** 2) / (h / 2), 1e-5, 'Sip'); near(h * b + b * b / 3 - (b - e) ** 3 / (3 * b), int(L, p => p[1] ** 2) / (b / 2), 1e-5, 'Sop'); near(h * h / 2 + e * h, int(L, p => abs(p[0])), 1e-5, 'Zip'); near(H.zop(j), int(L, p => abs(p[1])), 1e-5, 'Zop'); });
});
test('Steel Connection, HSS: a girder takes the loads turned a quarter, a T joint is the beam butt joint without shear', () => {
  const r = { N: 12, V: 9, M: 11, Vh: 5, Mh: 7, T: 2 }, t = { N: 12, V: 5, M: 7, Vh: 9, Mh: 11, T: 2 }, a = run('hb', 'HSS6X4X1/4', 'HSS10X8X3/8', {}, r), b = run('hb', 'HSS6X4X1/4', { type: 'hg', shape: 'HSS10X8X3/8' }, { turnB: true, turnS: true }, t);
  a.checks.filter(k => k.id !== 'fo').forEach(k => near(ck(b, k.id), k.ratio, 1e-9, k.id)); const q = { N: 12, M: 11, Mh: 7, Po: -50 }, w = { w: 5, we: 5 }, c = run('hb', 'HSS6X4X1/4', 'HSS10X8X3/8', w, q), d = run('ht', 'HSS6X4X1/4', 'HSS10X8X3/8', w, q); ['pn', 'mi', 'mo', 'jt', 'be', 'wl', 'cu'].forEach(k => near(ck(d, k), ck(c, k), 1e-9, k));
});
test('Steel Connection, HSS: an unbalanced K joint is the K part and the Y part together', () => {
  const h = { ang: 45, ang2: 45, gap: 2, b2: Object.assign({}, Z, { shape: 'HSS5X5X1/4' }) }, k = run('hk', 'HSS5X5X1/4', 'HSS8X8X3/8', h, { N: 70, N2: -70 }), u = run('hk', 'HSS5X5X1/4', 'HSS8X8X3/8', h, { N: 70, N2: -50 }), y = run('ht', 'HSS5X5X1/4', 'HSS8X8X3/8', { ang: 45 }, { N: 20 }); near(ck(u, 'y1'), 50 / 70 * ck(k, 'k1') + ck(y, 'pn'), 1e-6, 'sum');
  const b = run('hk', 'HSS5X5X1/4', 'HSS8X8X3/8', h, { N: 70, N2: -57 }); assert.ok(!b.checks.some(q => q.id === 'y1'), 'within 20 %'); const w = run('hk', 'HSS5X5X1/4', 'HSS8X8X3/8', h, { N: 40, N2: 40 }); assert.equal(w.status, 'fail'); assert.ok(w.limits.some(l => !l.ok && /tension, the other/.test(l.label)));
});
test('Steel Connection, HSS: welds that develop the branch, flare welds and the limits of the equations', () => {
  const a = run('hb', 'HSS8X4X1/4', 'HSS8X8X1/2', { meth: 'dev', w: 6, we: 6 }, { V: 5 }), k = a.checks.find(q => q.id === 'wd'); near(k.ratio, 1.1 * 0.233 / (0.707 * 6 / 16), 1e-9, '1.1 tb'); assert.ok(k.rule && k.ok); assert.ok(!run('hb', 'HSS8X4X1/4', 'HSS8X8X1/2', { meth: 'dev', w: 5, we: 6 }, { V: 5 }).checks.find(q => q.id === 'wd').ok);
  const f = run('hb', 'HSS8X8X1/4', 'HSS8X8X1/2', { side: 'flare', ends: 'fillet', we: 4 }, { V: 5, M: 5 }); near(st(f, 'wl.ta'), 0.233, 1e-9, 'held to the branch wall'); near(st(run('hb', 'HSS8X8X1/2', 'HSS8X8X1/2', { side: 'flare', proc: 'S' }, { V: 5 }), 'wl.ta'), 0.625 * 0.465, 1e-9, '5/16 R'); assert.ok(run('hb', 'HSS8X8X1/4', 'HSS8X8X1/2', { side: 'fillet' }, { V: 5 }).limits.some(l => !l.ok && l.kind === 'must' && /room for the fillets/i.test(l.label)));
  assert.ok(run('ht', 'HSS5X5X1/4', 'HSS8X8X3/16', {}, { N: 5 }).limits.some(l => !l.ok && /B\/t/.test(l.label)), 'thin chord'); near(ck(run('ht', 'HSS5X5X1/4', 'HSS8X8X3/8', { end: 2 }, { N: 5 }), 'pn'), 2 * ck(run('ht', 'HSS5X5X1/4', 'HSS8X8X3/8', { end: 2, cap: true }, { N: 5 }), 'pn'), 1e-9, 'half the strength near an open end'); near(run('hb', 'HSS8X4X1/4', { mat: 'A1085', Fu: 65, shape: 'HSS8X8X1/2' }, {}, { V: 5 }).g.ch.t, 0.5, 1e-9, 'A1085 wall');
});
test('Steel Connection, HSS: random joints give finite results or say why not, and more load never helps', () => {
  let x = 7; const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647, pick = L => L[Math.floor(rnd() * L.length)], N = W.SharedAiscHss.rows.map(r => r[0]), tab = {}; let done = 0;
  for (let i = 0; i < 1500; i++) {
    const kind = pick(['hb', 'hs', 'ht', 'hk']), c = M.connection(kind), g = () => Math.round((rnd() * 2 - 1) * 60); c.sup.shape = pick(N); c.beam.shape = pick(N); if (kind === 'hb') c.sup.type = pick(['hc', 'hg']); if (kind === 'hs') c.sup.shape = c.beam.shape;
    Object.assign(c.hs, { turnS: rnd() > 0.5, turnB: rnd() > 0.5, turn2: rnd() > 0.5, far: pick(['none', 'bal', 'unb']), end: pick([null, 1, 6, 20]), cap: rnd() > 0.7, side: pick(['fillet', 'pjp', 'flare', 'cjp']), ends: pick(['fillet', 'pjp', 'cjp']), side2: pick(['fillet', 'pjp', 'flare', 'cjp']), proc: pick(['G', 'S']), meth: pick(['eff', 'eff', 'dev']), lay: pick(['gap', 'lap']), gap: 1 + rnd() * 3, ov: pick([30, 60, 95]), over: pick([1, 2]), rest: pick(['X', 'Y']), joint: pick(['pjp', 'cjp', 'plate']) }); if (kind === 'ht' || kind === 'hk') { c.hs.ang = 30 + Math.round(rnd() * 60); c.hs.ang2 = 30 + Math.round(rnd() * 50); } c.hs.b2.shape = pick(N); if (kind === 'hk') { const s = W.SharedAiscHss.find(c.sup.shape); c.sup.shape = s[4] < 6 ? 'HSS10X8X3/8' : c.sup.shape; }
    const l = { V: g(), N: g(), M: g(), Vh: g(), Mh: g(), T: g(), N2: g(), Po: 5 * g(), Mc: g() }; c.loads = [M.load('a', l), M.load('b', scale(l, 1.5))]; const m = pick(['LRFD', 'ASD']), d = R.design(c, m); if (d.err) { tab[d.err] = (tab[d.err] || 0) + 1; assert.match(d.err, /slender in bending/, d.err); continue; } done++;
    d.checks.forEach(k => { if (k.info) return; assert.ok(isFinite(k.ratio) && k.ratio >= 0, `${kind} ${k.id}`); if (k.ratio > 0 && !k.rule) assert.ok(k.all[1] == null || k.all[0] == null || k.all[1] >= Math.min(99, k.all[0]) - 1e-9, `${kind} ${k.id}: more load`); k.steps.forEach(s => assert.ok(typeof s.value !== 'number' || isFinite(s.value), `${s.id} ${s.value}`)); }); R.dims(d).forEach(s => assert.ok(isFinite(s.value), s.id));
  }
  assert.ok(done > 1200, `${done} worked`);
});
test('Steel Connection, HSS: projects saved before keep their format; a project with an HSS joint is marked so that an earlier copy refuses it', () => {
  const P = M.defaults(); assert.equal(P.v, 1); M.add(P, M.connection('hb')); assert.equal(P.v, 2); assert.equal(M.toFile(P).version, 1); const Q = M.fromFile(JSON.parse(JSON.stringify(M.toFile(P)))).project; assert.equal(JSON.stringify(Q), JSON.stringify(P)); P.conns.pop(); assert.equal(M.toFile(P).project.v, 1);
  /* a project of the first version has neither the HSS inputs nor the new loads */
  const old = JSON.parse(JSON.stringify(P)); old.conns.forEach(c => { delete c.hs; c.loads = c.loads.map(({ name, V, N, M: m, M2, Pc, Vs }) => ({ name, V, N, M: m, M2, Pc, Vs })); }); const n = M.normalize(old), a = R.design(n.conns[0], 'LRFD'), b = R.design(P.conns[0], 'LRFD'); assert.equal(n.v, 1); assert.equal(a.ratio, b.ratio); assert.throws(() => M.normalize(Object.assign({}, old, { v: 3 })), /newer version/);
  assert.equal(M.normalize({ schema: M.SCHEMA, v: 2, conns: [{ kind: 'hb', sup: { type: 'cf', shape: 'W14X90' }, beam: { shape: 'nope' } }] }).conns[0].sup.type, 'hc');
  /* a change of type: between HSS joints the members and the loads stay */
  const c = M.connection('hb'); c.beam.shape = 'HSS6X4X1/4'; c.loads[0].M = 7; const t = M.rekind(c, 'ht'); assert.equal(t.beam.shape, 'HSS6X4X1/4'); assert.equal(t.loads[0].M, 7); assert.equal(t.sup.type, 'ch'); assert.equal(M.rekind(c, 'hs').sup.shape, 'HSS6X4X1/4'); assert.match(M.rekind(c, 'spl').beam.shape, /^W/); assert.match(M.rekind(M.connection('eep'), 'hk').sup.shape, /^HSS/);
});
