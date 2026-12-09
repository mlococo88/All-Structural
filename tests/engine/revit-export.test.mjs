// shared/revit-export.js (window.SharedRevitExport): the browser half of the Revit export toolkit (geometry helpers, mesh checks,
// model-file writer). Geometry only, no engineering values. Hand cases:
//   box 2 × 3 × 4 ft: volume 24 ft³, 6 faces, closed; a prism of the same outline (z 0 to 4) also 24 ft³.
//   untangle: (0,0)(10,0)(10,4)(3,4)(5,6)(5,3)(0,3) crosses itself at (5,4); the cut outline has area 10(3) + 5(1) = 35 ft².
//   prism of an L outline (0,0)(4,0)(4,1)(1,1)(1,3)(0,3), z 0 to 2: plan area 4 + 2 = 6 ft², volume 12 ft³.
//   loft of a 1 × 1 square from z = 0 to z = 5, its top section shifted 2 ft in x (a sheared prism): volume 5 ft³.
//   a top surface z = 1 + 0.1x over a 4 × 2 rectangle: volume = ∫(1 + 0.1x) dA = 8 + 0.1 × (4²/2) × 2 = 9.6 ft³.
import assert from 'node:assert/strict';
import { test, loadShared } from './harness.mjs';

const R = loadShared('revit-export.js').SharedRevitExport;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const J = o => JSON.parse(JSON.stringify(o));
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];

test('solids: box, prism, L prism, sheared loft, sloped top: volumes, closed, outward', () => {
  const b = R.box([0, 0, 0], X, Y, Z, [2, 3, 4]); near(R.volume(b), 24, 1e-12, 'box'); assert.deepEqual(J(R.meshCheck(b, { strict: true }).problems), []);
  const p = R.prism([[0, 0], [2, 0], [2, 3], [0, 3]], () => 0, () => 4); near(R.volume(p), 24, 1e-12, 'prism');
  const L = R.prism([[0, 0], [4, 0], [4, 1], [1, 1], [1, 3], [0, 3]], () => 0, () => 2); near(R.volume(L), 12, 1e-12, 'L');
  assert.deepEqual(J(R.meshCheck(L, { strict: true }).problems), []);
  const cw = R.prism([[0, 0], [0, 3], [2, 3], [2, 0]], () => 0, () => 4); near(R.volume(cw), 24, 1e-12, 'clockwise outline turned outward');
  const sq = z => [[0, 0, z], [1, 0, z], [1, 1, z], [0, 1, z]], lf = R.loft([sq(0), sq(5).map(q => [q[0] + 2, q[1], q[2]])]);
  near(R.volume(lf), 5, 1e-12, 'sheared loft'); assert.deepEqual(J(R.meshCheck(lf, { strict: true }).problems), []);
  const s = R.prism([[0, 0], [4, 0], [4, 2], [0, 2]], () => 0, q => 1 + 0.1 * q[0]); near(R.volume(s), 9.6, 1e-12, 'sloped top');
  assert.deepEqual(J(R.meshCheck(s, { strict: true }).problems), []);
});

test('warped tops are triangulated; a warped quad keeps its diagonal; exportFaces keeps convex faces only', () => {
  const w = R.prism([[0, 0], [4, 0], [4, 2], [0, 2]], () => 0, q => q[0] * q[1] / 8 + 1);
  assert.ok(w.f.some(f => f.length === 3), 'warped top split'); assert.deepEqual(J(R.meshCheck(w, {}).problems), []);
  const L = R.prism([[0, 0], [4, 0], [4, 1], [1, 1], [1, 3], [0, 3]], () => 0, () => 2), E = R.exportFaces(L);
  assert.ok(E.every(f => f.length <= 4), 'the L caps (non-convex) are triangulated'); near(R.volume({ v: L.v, f: E }), 12, 1e-12, 'same volume');
});

test('2D: untangle removes an overshooting loop; simplify drops collinear points; earclip and ladder cover the area', () => {
  const bow = [[0, 0], [10, 0], [10, 4], [3, 4], [5, 6], [5, 3], [0, 3]], u = R.untangle(bow);
  assert.ok(u.length < bow.length, 'loop removed'); near(Math.abs(R.area2(u)), 35, 1e-12, 'the loop cut at the crossing (5, 4): 10(3) + 5(1)');
  const s = R.simplify([[0, 0], [2, 0.001], [4, 0], [4, 2], [0, 2]]); assert.equal(s.length, 4);
  const P = [[0, 0], [4, 0], [4, 1], [1, 1], [1, 3], [0, 3]], T = R.earclip(P);
  near(T.reduce((a, t) => a + Math.abs(R.area2(t.map(i => P[i]))), 0), 6, 1e-12, 'earclip area'); assert.equal(T.length, 4);
  const strip = [[0, 0, 'F'], [5, 0, 'F'], [10, 0, 'F'], [10, 1, 'B'], [5, 1, 'B'], [0, 1, 'B']], LT = R.ladder(strip);
  near(LT.reduce((a, t) => a + Math.abs(R.area2(t.map(i => strip[i]))), 0), 10, 1e-12, 'ladder area');
});

test('meshCheck catches what Revit rejected: an open face, a warped face, a short edge, slivers, self-intersection', () => {
  const b = R.box([0, 0, 0], X, Y, Z, [2, 3, 4]);
  assert.match(R.meshCheck({ v: b.v, f: b.f.slice(1) }, {}).problems.join(), /open/);
  const wq = { v: b.v.map((p, i) => i === 7 ? [p[0], p[1], p[2] + 0.01] : p), f: b.f }; assert.match(R.meshCheck(wq, {}).problems.join(), /warped/);
  assert.match(R.meshCheck(R.box([0, 0, 0], X, Y, Z, [2, 0.002, 4]), {}).problems.join(), /edge/);
  const sl = R.prism([[0, 0], [10, 0], [10, 0.05], [0, 0.1]], () => 0, () => 1), ex = { v: sl.v, f: sl.f.flatMap(f => f.length === 3 ? [f] : [[f[0], f[1], f[2]], [f[0], f[2], f[3]]]) };
  assert.match(R.meshCheck(ex, { strict: true }).problems.join(), /sliver/); assert.doesNotMatch(R.meshCheck(ex, {}).problems.join(), /sliver/, 'steel: no sliver limit');
  const a = R.box([0, 0, 0], X, Y, Z, [2, 2, 2]), c = R.box([0.7, 0.4, 0.3], X, Y, Z, [2, 2, 2]), two = { v: [...a.v, ...c.v], f: [...a.f, ...c.f.map(f => f.map(i => i + 8))] };
  assert.ok(R.meshCheck(two, { strict: true }).selfHits > 0, 'overlapping shells');
});

test('meshCheck self-intersection (DKG, bounding-box sweep): the same count as testing every pair of triangles', () => {
  /* the double loop meshCheck ran until 2026-12-09, kept here as the reference */
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a);
  const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const segHits = (p, q, a, b, c) => { const n = cr(sub(b, a), sub(c, a)), sc = len(n), dp = dot(sub(p, a), n), dq = dot(sub(q, a), n);
    if (!(dp * dq < 0 && Math.abs(dp) > 1e-7 * sc && Math.abs(dq) > 1e-7 * sc)) return false;
    const t = dp / (dp - dq), x = [0, 1, 2].map(k => p[k] + (q[k] - p[k]) * t); return [[a, b], [b, c], [c, a]].every(([u, v]) => dot(cr(sub(v, u), sub(x, u)), n) >= 1e-7 * sc * sc); };
  const ref = P => { const T = []; P.f.forEach(f => { for (let k = 1; k + 1 < f.length; k++) T.push([f[0], f[k], f[k + 1]]); }); let n = 0;
    for (let i = 0; i < T.length; i++) for (let j = 0; j < T.length; j++) { if (i === j || T[i].some(x => T[j].includes(x))) continue;
      for (const [e0, e1] of [[0, 1], [1, 2], [2, 0]]) if (segHits(P.v[T[i][e0]], P.v[T[i][e1]], P.v[T[j][0]], P.v[T[j][1]], P.v[T[j][2]])) n++; } return n; };
  const join = (...ps) => { let o = 0; const v = [], f = []; ps.forEach(p => { v.push(...p.v); f.push(...p.f.map(q => q.map(i => i + o))); o += p.v.length; }); return { v, f }; };
  const cases = [R.box([0, 0, 0], X, Y, Z, [2, 3, 4]), join(R.box([0, 0, 0], X, Y, Z, [2, 2, 2]), R.box([0.7, 0.4, 0.3], X, Y, Z, [2, 2, 2])),
    join(R.box([0, 0, 0], X, Y, Z, [10, 1, 1]), R.box([3, -1, 0.2], X, Y, Z, [1, 3, 0.5]), R.box([6, 0.5, -1], X, Y, Z, [0.5, 0.2, 3])),
    join(R.prism(R.circle(0, 0, 1, 16), () => 0, () => 2), R.prism(R.circle(0.5, 0.3, 0.8, 12), () => 0.5, () => 3)),
    R.loft([0, 1, 2, 3, 4, 5].map(k => [[k, 0, 0.1 * k], [k, 2, 0.1 * k], [k, 2, 1 + 0.05 * k * k], [k, 0, 1]]))];
  cases.forEach((P, i) => assert.equal(R.meshCheck(P, { strict: true }).selfHits, ref(P), `case ${i + 1}`));
  assert.ok(ref(cases[1]) > 0 && ref(cases[2]) > 0 && ref(cases[3]) > 0, 'the overlapping cases do intersect');
});

test('model file: header checks, ids, ASCII, 1e-6 ft rounding, instances, rebar, read() round trip', () => {
  assert.throws(() => R.model({ tag: 'bad tag!', level: { elev: 0 } }), /tag/);
  const M = R.model({ tag: 'SB1', name: 'Test bridge 30°', coords: 'X along the girders', level: { name: 'SB1 Datum', elev: 100 } });
  M.comp({ id: 'DECK', name: 'Deck', material: 'concrete', polys: [R.box([0, 0, 100.1234567], X, Y, Z, [10, 4, 0.75])], params: { Thickness: '9 in', Blank: '' } });
  M.comp({ id: 'G1', name: 'Girder 1', material: 'steel', category: 'framing', polys: [R.box([0, 0, 97], X, Y, Z, [10, 0.5, 3])], params: { Grade: 'A709 50W', Weight: 1234.5 } });
  M.inst({ id: 'STUD78', name: 'Stud 7/8 x 6', category: 'connection', merge: true, poly: R.box([-0.03, -0.03, 0], X, Y, Z, [0.06, 0.06, 0.5]), at: [{ o: [1, 0.25, 100], x: X, z: Z }, { o: [2, 0.25, 100], x: X, z: Z }] });
  M.bar({ mark: 'D1', size: '#5', host: 'DECK', partition: 'DECK', segs: [{ t: 'L', a: [0.2, 0.2, 100.3], b: [9.8, 0.2, 100.3] }] });
  assert.throws(() => M.comp({ id: 'G1', polys: [] }), /twice/);
  assert.deepEqual(J(R.modelCheck(M)), []);
  const txt = R.write(M); assert.ok(/^[\x00-\x7e]*$/.test(txt), 'ASCII only'); assert.ok(txt.includes('\\u00b0'), 'the degree sign escaped');
  const D = R.read(txt); assert.equal(D.format, 'all-structural-revit-model'); assert.equal(D.version, 1);
  assert.equal(D.components[0].kind, 'family'); assert.equal(D.components[0].category, 'OST_StructuralFoundation'); assert.equal(D.components[0].stage, 'concrete');
  assert.equal(D.components[1].kind, 'directshape'); assert.equal(D.components[1].category, 'OST_StructuralFraming');
  assert.deepEqual(J(D.components[0].params), { Thickness: '9 in' }); assert.equal(D.components[1].params.Weight, '1234.5');
  assert.equal(D.components[0].polys[0].v[0][2], 100.123457, 'rounded to 1e-6 ft');
  assert.equal(D.instances[0].at.length, 2); assert.equal(D.instances[0].merge, true); assert.equal(D.rebar[0].host, 'DECK');
  assert.throws(() => R.read(JSON.stringify({ format: 'x' })), /not an All-Structural/); assert.throws(() => R.read(JSON.stringify({ format: R.FORMAT, version: 9 })), /version 9/);
  const bad = R.model({ tag: 'T', level: { elev: 0 } }); bad.inst({ id: 'B', poly: R.box([0, 0, 0], X, Y, Z, [1, 1, 1]), at: [{ o: [0, 0, 0], x: [1, 1, 0], z: Z }] });
  assert.match(R.modelCheck(bad)[0].problems[0], /unit vectors/);
});

test('transform: a solid in a rotated frame keeps its volume', () => {
  const c = Math.cos(0.5), s = Math.sin(0.5), T = R.transform(R.box([0, 0, 0], X, Y, Z, [2, 3, 4]), { o: [10, 20, 30], x: [c, s, 0], y: [-s, c, 0], z: Z });
  near(R.volume(T), 24, 1e-9, 'volume'); assert.deepEqual(J(R.meshCheck(T, { strict: true }).problems), []); near(T.v[0][0], 10, 1e-12, 'origin');
});
