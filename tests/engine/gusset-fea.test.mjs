// shared/gusset-fea.js (window.SharedGussetFea): shell analysis of a gusseted truss joint to failure (GPFEA, 2026-12-24). Elements, material,
// fasteners, load path and mesher; whole joints are in gusset-fea-joints.test.mjs. Every reference value comes from a closed form, a published
// table or a separate calculation, never from the solver itself:
//  - Timoshenko & Woinowsky-Krieger, Theory of Plates and Shells, Tables 8 and 35 (square plates, small deflections);
//  - clamped square plate at large deflection and simply supported square plate after buckling: von Karman equations by the Ritz method (4 and 6
//    terms per direction agree within 0.0002), worked separately for this test; S. Levy, NACA TN 847 (1942) is within 2.5 % of the first;
//  - plastic limit of a plate with a hole, N = (1 - d/w) Fy w t (uniaxial strips beside the hole; inclined necks give the same upper bound);
//  - pin-ended strip with a bow of L/1000 and L/1500: elastic-plastic section integrated along the length, worked separately;
//  - OpenSees 3.8.0 (recorded failure loads of five models, last test);
//  - bolt groups: instantaneous center of rotation with R = Rult (1 - exp(-10 d))^0.55 (Crawford & Kulak 1971), solved in this file.
import assert from 'node:assert/strict';
import { test, loadShared } from './harness.mjs';

const ctx = loadShared('plate-fea.js', 'gusset-fea.js'), F = ctx.SharedGussetFea, E = 29000;
const rel = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol * Math.max(Math.abs(b), 1e-12), `${msg}: ${a} vs ${b} (rel ${tol}, off by ${((a / b - 1) * 100).toFixed(3)} %)`);
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
const drain = (S, stages, opt, mon) => { const it = F.path(S, stages, opt), out = []; let r; while (!(r = it.next()).done) out.push(mon ? mon(r.value) : r.value); return Object.assign(r.value, { seen: out }); };
/* a × b rectangle of nx × ny elements from (x0, y0); skew moves the inner nodes by up to that share of an element */
const grid = (a, b, nx, ny, x0 = 0, y0 = 0, skew = 0) => { const xy = [], el = [], id = (i, j) => j * (nx + 1) + i; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const k = skew && i && j && i < nx && j < ny && !(2 * i === nx && 2 * j === ny) ? skew : 0; xy.push([x0 + a * (i + k * Math.sin(3 * i + 5 * j)) / nx, y0 + b * (j + k * Math.cos(7 * i + 2 * j)) / ny]); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) el.push([id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)]); return { xy, el, id }; };
const EL = [[0, 1e6], [1, 1.001e6]], EP = Fy => [[0, Fy], [1, Fy * 1.0001]], half = (i, n) => i === 0 || i === n ? 0.5 : 1;

test('steel: the return keeps the point on the hardening curve, in one step of any size, and its tangent is the derivative', () => {
  const mt = F._.material(E, 0.3, [[0, 50], [0.013, 50.05], [0.05, 60], [0.15, 65]]), R = F._.RM, call = e => { F._.ret(mt, ...e, 0, 0, 0, 0, 0, 0); return [R.s0, R.s1, R.s2, R.s3, R.s4]; };
  const Y = ep => ep < 0.013 ? 50 + ep * 0.05 / 0.013 : ep < 0.05 ? 50.05 + (ep - 0.013) * 9.95 / 0.037 : 60 + (ep - 0.05) * 50;
  for (const e of [[0.01, -0.002, 0.004, 0.001, 0], [0.06, 0.03, -0.02, 0, 0.003], [-0.1, 0.02, 0.05, 0.002, 0.002], [0.002, 0.0021, 0, 0, 0]]) {
    const s = call(e), vm = Math.sqrt(s[0] ** 2 - s[0] * s[1] + s[1] ** 2 + 3 * (s[2] ** 2 + s[3] ** 2 + s[4] ** 2)); rel(vm, Y(R.eb), 1e-9, 'von Mises stress on the curve');
    const p = [R.p0, R.p1, R.p2, R.p3, R.p4], X = [[R.x11, R.x12, 0, 0, 0], [R.x12, R.x11, 0, 0, 0], [0, 0, R.x33, 0, 0], [0, 0, 0, R.x44, 0], [0, 0, 0, 0, R.x44]], n = [R.n0, R.n1, R.n2, R.n3, R.n4], den = R.den;
    rel(s[0], mt.c1 * (e[0] - p[0]) + mt.c2 * (e[1] - p[1]), 1e-9, 'stress = elastic part');
    for (let j = 0; j < 5; j++) { const h = 1e-8, a = e.slice(), b = e.slice(); a[j] += h; b[j] -= h; const sa = call(a), sb = call(b); for (let i = 0; i < 5; i++) near(X[i][j] - den * n[i] * n[j], (sa[i] - sb[i]) / 2 / h, 2, `tangent ${i}${j}`); }
  }
});

/* a small joint: two faces, a chord through the work point and one diagonal */
const rows = (t, s0, p, n, Ru = 40, d = 0.875) => t.flatMap(y => Array.from({ length: n }, (_, k) => ({ s: s0 + k * p, t: y, Ru, d })));
const sec = { A: 30, Ii: 900, Io: 900, J: 600 };
const joint = o => Object.assign({ poly: [[-14, -5], [14, -5], [14, 5], [21, 16], [12, 25], [-4, 12], [-14, 12]], faces: [{ z: -7, t: [0.375] }, { z: 7, t: [0.375] }], curve: [[0, 36], [0.014, 36.04], [0.05, 50.3], [0.15, 58]],
  members: [{ ang: Math.PI, L: 200, holes: rows([-3, 3], 2, 3, 4), held: true, fixA: true, ...sec }, { ang: 0, L: 200, holes: rows([-3, 3], 2, 3, 4), held: true, ...sec }, { id: 'D', ang: Math.PI / 4, L: 220, holes: rows([-3, 0, 3], 16, 3, 3), ...sec }], cont: [0, 1] }, o);
const JN = (() => { const D = -200; return [D * Math.SQRT1_2 / 2, -D * Math.SQRT1_2 / 2, D]; })();

test('equilibrium at every accepted step: fastener forces carry the member forces; the tangent is the derivative of the internal forces', () => {
  const S = F.build(joint({ size: () => 2.2 })); F.imperfection(S, [{ i: 2, amp: 0.1 }]); near(S.w0.reduce((a, w) => Math.max(a, Math.abs(w)), 0), 0.1, 0.06, 'bow');
  const r = drain(S, [{ N: JN }], { tol: 1e-6, maxSteps: 60 }); assert.equal(r.mode, 'peak'); const o = F.results(S, r.best), l = r.lam;
  rel(o.members[2].P, l * JN[2], 0.002, 'axial force of the diagonal'); rel(o.members[1].P - o.members[0].P, l * (JN[1] - JN[0]), 0.002, 'the continuous chord leaves the difference of its forces in the plates'); near(o.members[2].V, 0, 0.02 * Math.abs(l * JN[2]), 'no transverse force in the diagonal beyond its small bending');
  let X = 0, Y = 0; o.fast.forEach(f => { X += f[4]; Y += f[5]; }); near(X, 0, 1e-3, 'plates in balance, x'); near(Y, 0, 1e-3, 'plates in balance, y');
  /* derivative of the internal forces at the deflected shape of the peak, taken in one step from the unloaded plate (loading everywhere, so it exists), with
     the internal modes in equilibrium: K x = b by the factorization, then (F(u + h x) - F(u - h x)) / 2h must give b back */
  const A = F._, st = A.mkState(S), n = S.ne * S.nf, al = r.best.st.al.slice(), W = A.mkW(S);
  const force = u => { const G = new Float64Array(S.N), a = al.slice(); let q; for (let k = 0; k < 12; k++) { q = A.assemble(S, u, a, st, A.mkState(S), G, W); if (q.raMax < 1e-9) break; for (let e = 0; e < n; e++) for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) a[8 * e + i] -= W.Hi[64 * e + 8 * i + j] * W.ra[8 * e + j]; } assert.ok(q.raMax < 1e-7, 'internal modes ' + q.raMax); assert.ok(q.nY > 50, 'yielded plies ' + q.nY); return G; };
  force(r.best.u); assert.ok(A.factorize(S.sym, S.by, S.diag)); const b = Float64Array.from({ length: S.N }, (_, i) => S.fixed[i] ? 0 : Math.sin(12.9898 * i + 1) * S.scale[i] ** -1), x = b.slice(); A.solveLDL(S.sym, x); let big = 0; for (const q of x) big = Math.max(big, Math.abs(q)); const h = 1e-6 / big;
  const F1 = force(r.best.u.map((q, i) => q + h * x[i])), F2 = force(r.best.u.map((q, i) => q - h * x[i])); let worst = 0; for (let i = 0; i < S.N; i++) if (!S.fixed[i]) worst = Math.max(worst, Math.abs((F1[i] - F2[i]) / 2 / h - b[i]) * S.scale[i]); assert.ok(worst < 0.01, 'consistent tangent: largest error ' + worst + ' of loads up to 1');
});

test('patch tests: a distorted mesh in tension, elastic and on the hardening curve, gives one uniform strain', () => {
  const n = 4, g = grid(10, 10, n, n, 0, 0, 0.25), fix = [[0, 0, 1]]; for (let j = 0; j <= n; j++) fix.push([0, g.id(0, j), 0]); g.xy.forEach((p, i) => fix.push([0, i, 2], [0, i, 3], [0, i, 4]));
  const t = 0.5, curve = [[0, 50], [0.02, 60], [0.1, 70]], S = F.build({ mesh: g, faces: [{ z: 0, t: [0.2, 0.3] }], curve, fix }), nodal = s => Array.from({ length: n + 1 }, (_, j) => [0, g.id(n, j), 0, half(j, n) * 10 * t * s / n]);
  for (const [s, e] of [[40, 40 / E], [55, 55 / E + 0.01], [65, 65 / E + 0.06]]) { const r = drain(S, [{ nodal: nodal(s) }], { cap: 1, tol: 1e-9, eps: 1 }); assert.equal(r.mode, 'cap'); for (const k of [g.id(2, 1), g.id(3, 3), g.id(4, 2)]) rel(r.best.u[S.dof(k, 0)], e * g.xy[k][0], 2e-6, 'displacement at ' + s + ' ksi'); const o = F.results(S, r.best).faces[0]; o.vm.forEach(v => rel(v, s, 1e-6, 'von Mises stress')); o.ep.forEach(v => near(v, Math.max(0, e - s / E), 1e-6, 'plastic strain')); rel(o.yield, s > 50 ? 1 : 0, 1e-9, 'yielded share'); }
});

test('small deflections: uniform load on square plates, regular and distorted meshes (Timoshenko, Tables 8 and 35)', () => {
  for (const [bc, ref] of [['clamped', 0.00126532], ['simple', 0.00406235]]) for (const skew of [0, 0.2]) { const n = 16, a = 20, t = 0.05, g = grid(a, a, n, n, 0, 0, skew), fix = [];
    g.xy.forEach((p, i) => { const X = p[0] < 1e-9 || p[0] > a - 1e-9, Y = p[1] < 1e-9 || p[1] > a - 1e-9; fix.push([0, i, 0], [0, i, 1]); if (X || Y) { fix.push([0, i, 2]); if (bc === 'clamped') fix.push([0, i, 3], [0, i, 4]); else fix.push([0, i, X ? 3 : 4]); if (X && Y && bc !== 'clamped') fix.push([0, i, 4]); } });
    const S = F.build({ mesh: g, faces: [{ z: 0, t: [t] }], curve: EL, fix }), P = new Float64Array(S.N); S.mesh.Q.forEach((Q, e) => Q.pts.forEach(p => p.N.forEach((N, i) => { P[S.dof(g.el[e][i], 2)] += 1e-6 * N * p.w; })));
    rel(F.linear(S, P)[S.dof(g.id(n / 2, n / 2), 2)], ref * 1e-6 * a ** 4 / (E * t ** 3 / 12 / 0.91), 0.013, bc + ', skew ' + skew); }
});

test('large deflection: clamped square plate under pressure, w up to 1.9 t', () => {
  const a = 20, n = 16, t = 0.2, g = grid(a, a, n, n), fix = []; g.xy.forEach((p, i) => { if (p[0] < 1e-9 || p[0] > a - 1e-9 || p[1] < 1e-9 || p[1] > a - 1e-9) for (let d = 0; d < 5; d++) fix.push([0, i, d]); }); const S = F.build({ mesh: g, faces: [{ z: 0, t: [t] }], curve: EL, fix });
  for (const [q, w] of [[38.3, 0.4731], [134.9, 1.1133], [402, 1.8670]]) { const p = q * E * t ** 4 / a ** 4, r = drain(S, [{ nodal: g.xy.map((_, i) => [0, i, 2, p * (a / n) ** 2]) }], { cap: 1, tol: 1e-6 }); rel(r.best.u[S.dof(g.id(n / 2, n / 2), 2)] / t, w, 0.02, 'w/t at ' + q); }
});

test('buckling of a simply supported square plate: 4 pi^2 E/(12(1 - nu^2)) (t/b)^2 (Southwell), and its path beyond, w0 = 0.1 t', () => {
  const a = 20, n = 16, t = 0.2, scr = 4 * Math.PI ** 2 * E / 12 / 0.91 * (t / a) ** 2, g = grid(a, a, n, n, 0, -a / 2), fix = [];
  g.xy.forEach((p, i) => { const x = p[0] < 1e-9, X = p[0] > a - 1e-9, Y = Math.abs(p[1]) > a / 2 - 1e-9; if (x || X || Y) fix.push([0, i, 2]); if (x || X) fix.push([0, i, 3]); if (Y) fix.push([0, i, 4]); if (x) fix.push([0, i, 0]); if (x && Math.abs(p[1]) < 1e-9) fix.push([0, i, 1]); });
  /* loaded edge kept straight by a rigid member with one stiff fastener per node */
  const holes = Array.from({ length: n + 1 }, (_, j) => ({ s: a - 1e-4, t: -a / 2 + a * j / n, Ru: 1e7, d: 1e-3 })), big = { A: 1e6, Ii: 1e8, Io: 1e8, J: 1e8 };
  const S = F.build({ mesh: g, faces: [{ z: 0, t: [t] }], curve: EL, fix, kz: 1e-6, kr: 1e-6, members: [{ ang: 0, L: a + 10, ...big, holes, end: [1, 2, 3, 4, 5] }] }), c = S.dof(g.id(n / 2, n / 2), 2), shape = k => g.xy.forEach((p, i) => { S.w0[i] = k * t * Math.sin(Math.PI * p[0] / a) * Math.cos(Math.PI * p[1] / a); }), N = [-scr * a * t];
  const S0 = F.build({ mesh: g, faces: [{ z: 0, t: [t] }], curve: EL, fix }); g.xy.forEach((p, i) => { S0.w0[i] = 0.001 * t * Math.sin(Math.PI * p[0] / a) * Math.cos(Math.PI * p[1] / a); });
  const l0 = drain(S0, [{ nodal: Array.from({ length: n + 1 }, (_, j) => [0, g.id(n, j), 0, half(j, n) * N[0] / n]) }], { cap: 0.9, dl0: 0.3, tol: 1e-7 }), w = l0.best.u[S0.dof(g.id(n / 2, n / 2), 2)] / t; rel(l0.lam * (0.001 + w) / w, 1, 0.002, 'buckling load / theory');
  shape(0.1); for (const [P, e, wt] of [[0.895, 1, 0.462], [1.138, 1.5, 0.914], [1.340, 2, 1.247], [1.698, 3, 1.739]]) { const q = drain(S, [{ N, residual: false }], { cap: P, dl0: 0.15, tol: 1e-4, dsMax: 4, maxSteps: 100 }), u = q.best.u; let s = 0; for (let j = 0; j <= n; j++) s -= u[S.dof(g.id(n, j), 0)] / (n + 1); near(s / a / (scr / E), e, 0.025 * e, 'shortening at P/Pcr = ' + P); near(u[c] / t, wt, 0.03 * Math.max(1, wt), 'deflection at P/Pcr = ' + P); }
});

test('plastic limit: plate with a hole of 0.4 w (a zone of no thickness), N = 0.6 Fy w t', () => {
  const w = 10, L = 14, d = 4, nx = 28, ny = 20, g = grid(L, w, nx, ny, -L / 2, -w / 2), fix = [[0, 0, 1]]; g.xy.forEach((p, i) => { fix.push([0, i, 2], [0, i, 3], [0, i, 4]); if (p[0] < -L / 2 + 1e-9) fix.push([0, i, 0]); });
  const poly = Array.from({ length: 48 }, (_, k) => [d / 2 * Math.cos(k * Math.PI / 24), d / 2 * Math.sin(k * Math.PI / 24)]), S = F.build({ mesh: g, faces: [{ z: 0, t: [0.5], zones: [{ poly, t: [0] }] }], curve: EP(36), fix });
  const r = drain(S, [{ nodal: Array.from({ length: ny + 1 }, (_, j) => [0, g.id(nx, j), 0, half(j, ny) * 36 * w * 0.5 / ny]) }], { tol: 1e-3, maxSteps: 25, eps: 0.5 }); rel(r.lam, 0.6, 0.015, 'limit load / Fy w t');
});

test('column strength: pin-ended strip, L/1000 and L/1500, perfectly plastic, slenderness 0.4 to 2', () => {
  for (const [Lt, a, b] of [[8.74, 0.967, 0.978], [17.47, 0.852, 0.890], [21.84, 0.720, 0.763], [26.21, 0.569, 0.598], [43.68, 0.232, 0.237]]) { const t = 0.5, L = Lt * t, nx = 24, g = grid(L, 1, nx, 1), fix = []; g.xy.forEach((p, i) => { fix.push([0, i, 3]); if (p[1] < 1e-9) fix.push([0, i, 1]); if (p[0] < 1e-9 || p[0] > L - 1e-9) fix.push([0, i, 2]); if (p[0] < 1e-9) fix.push([0, i, 0]); });
    [[1000, a], [1500, b]].forEach(([k, ref]) => { const S = F.build({ mesh: g, nu: 0, faces: [{ z: 0, t: [t] }], curve: EP(50), fix }); g.xy.forEach((p, i) => { S.w0[i] = L / k * Math.sin(Math.PI * p[0] / L); }); const r = drain(S, [{ nodal: [[0, g.id(nx, 0), 0, -12.5], [0, g.id(nx, 1), 0, -12.5]] }], { dl0: 0.1, dsMax: 0.5, maxSteps: 200, tol: 1e-5, drop: 0.005, eps: 1 }); assert.equal(r.mode, 'peak'); rel(r.lam, ref, 0.02, `Pu/Py, L/t ${Lt}, bow L/${k}`); }); }
});

/* load at the distance e from one line of n fasteners at the spacing p, parallel to the line, when the farthest fastener reaches 0.34 in; Ru = 1 */
function groupIC(e, n, p) { const y = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * p), f = r0 => { const d = y.map(q => Math.hypot(r0, q)), m = Math.max(...d), R = d.map(q => (1 - Math.exp(-10 * 0.34 * q / m)) ** 0.55); return [R.reduce((s, r, i) => s + r * d[i], 0) / (e + r0), R.reduce((s, r, i) => s + r * r0 / d[i], 0)]; };
  let a = 1e-6, b = 1e4; for (let k = 0; k < 200; k++) { const m = Math.sqrt(a * b), [M, V] = f(m); if (M > V) a = m; else b = m; } return f(a)[0]; }
test('fasteners: slip law, and eccentric groups against the instantaneous center method (AISC tables within 2 %)', () => {
  const o = {}; for (const [s, k] of [[0.34, (1 - Math.exp(-3.4)) ** 0.55], [0.1, (1 - Math.exp(-1)) ** 0.55], [0.002, (1 - Math.exp(-0.02)) ** 0.55]]) { F.slipLaw(40, s, o); rel(o.R, 40 * k, 1e-9, 'R at ' + s); } F.slipLaw(40, 0.001, o); rel(o.R, 20 * (1 - Math.exp(-0.02)) ** 0.55, 1e-9, 'straight below 0.002 in'); F.slipLaw(40, 0.5, o); near(o.R, 40 * (1 - Math.exp(-3.4)) ** 0.55, 2, 'nearly flat beyond 0.34 in');
  for (const [e, C] of [[1.5, 3.54], [3, 2.81]]) { const ref = groupIC(e, 4, 3); rel(ref, C, 0.02, 'instantaneous center against the AISC table, e = ' + e); /* the group drawn 100 times larger (only e/p counts), so that its rotation does not move the load */ const g = grid(2000, 2400, 10, 12, -1000, -600), fix = []; g.xy.forEach((p, i) => { for (let d = 0; d < 5; d++) fix.push([0, i, d]); });
    const S = F.build({ mesh: g, faces: [{ z: 0, t: [1] }], curve: EL, fix, members: [{ ang: Math.PI / 2, L: 1200, A: 1e3, Ii: 1e10, Io: 1e10, J: 1e10, holes: [0, 300, 600, 900].map(s => ({ s, t: 100 * e, Ru: 1, d: 1e-3 })), end: [2, 3, 4] }] }), r = drain(S, [{ N: [1], residual: false }], { dl0: 0.3, dsMax: 40, maxSteps: 100, tol: 1e-4 }); assert.equal(r.mode, 'slip'); rel(r.lam, ref, 0.01, 'group load at e = ' + e); }
});

test('members and splice plates: Euler load of a beam-column on a rigid joint; a splice takes its yield force', () => {
  /* a member clamped to a fixed plate by its fasteners, far end free to rotate, held sideways: 2.0457 pi^2 EI / L^2 */
  const g = grid(10, 10, 5, 5, -5, -5), fix = []; g.xy.forEach((p, i) => { for (let d = 0; d < 5; d++) fix.push([0, i, d]); }); const Io = 20, L = 200, Pe = 2.0457 * Math.PI ** 2 * E * Io / L ** 2;
  const S = F.build({ mesh: g, faces: [{ z: -4, t: [1] }, { z: 4, t: [1] }], curve: EL, fix, kz: 1e6, members: [{ ang: 0, L, A: 1000, Ii: 1e5, Io, J: 1e3, holes: [-3, -1, 1, 3].flatMap(t => [0, 1, 2, 3].map(s => ({ s, t, Ru: 1e5, d: 1 }))) }] }); S.beams.forEach(b => { b.q0.fill(0); });
  const beams = S.beams.filter(b => b.L > 5), x0 = 3, l = L - 3; beams.forEach((b, i) => { const f = s => 0.001 * (1 - Math.cos(2 * Math.PI * s / l)), df = s => 0.001 * 2 * Math.PI / l * Math.sin(2 * Math.PI * s / l), a = i * l / 3, c = a + l / 3; b.q0[2] = f(a); b.q0[4] = -df(a); b.q0[8] = f(c); b.q0[10] = -df(c); });
  const r = drain(S, [{ N: [-Pe * (L / l) ** 2], residual: false }], { tol: 1e-7, dl0: 0.2, maxSteps: 60, drop: 0.5, cap: 0.97 }), k = S.bd(S.mem[0].n[S.mem[0].n.length - 2], 2), w1 = r.best.u[k]; const r2 = drain(S, [{ N: [-Pe * (L / l) ** 2], residual: false }], { tol: 1e-7, dl0: 0.2, maxSteps: 60, cap: 0.9 }), w2 = r2.best.u[k];
  /* w = c lam / (lc - lam): lc from two points */ const lc = (0.97 * 0.9 * (w1 - w2)) / (0.9 * w1 - 0.97 * w2); rel(lc, 1, 0.02, 'Euler load / theory (' + x0 + ' in of the member on the joint)');
  /* cut chord, splice only: the plate is so thin and the fasteners so weak that the splice carries the tension */
  const ch = i => ({ ang: i ? 0 : Math.PI, L: 100, holes: rows([-3, 3], 2, 3, 3, 0.05), held: true, fixA: !i, ...sec }), T = F.build({ poly: [[-12, -5], [12, -5], [12, 5], [-12, 5]], size: () => 2, faces: [{ z: 0, t: [0.1] }], curve: EP(36), members: [ch(0), ch(1)], links: [{ i: 0, j: 1, y: 0, k: 5000, Ny: 100 }] });
  const q = drain(T, [{ N: [100, 100] }], { tol: 1e-3, dsMax: 20, maxSteps: 100 }); assert.equal(q.mode, 'slip'); const o = F.results(T, q.best), d = -(q.best.u[T.bd(T.mem[0].first, 0)] + q.best.u[T.bd(T.mem[1].first, 0)]);
  rel(Math.abs(o.links[0]), 100 + 50 * (Math.abs(d) - 0.02), 1e-6, 'splice: yield force, then 1 % of its stiffness'); rel(Math.abs(o.links[0]) + o.members[1].P, 100 * q.hist.at(-1).lam, 1e-3, 'splice + fasteners = applied force');
});

test('mesher: covers the outline with quadrilaterals of fair shape, fine where asked; bad outlines and stray fasteners are named', () => {
  const P = joint().poly, m = F._.polyMesh(P, (x, y) => Math.min(2, 0.5 + 0.2 * Math.hypot(x - 8, y - 8))), at = e => e.map(i => m.xy[i]); let A = 0; for (const e of m.el) { const a = F._.area2 ? F._.area2(at(e)) : 0; A += a; assert.equal(e.length, 4); assert.ok(F._.quality(at(e)) > 0.2, 'shape'); } if (F._.area2) rel(A, m.area, 1e-9, 'area');
  const near8 = m.el.filter(e => Math.hypot(at(e).reduce((s, p) => s + p[0], 0) / 4 - 8, at(e).reduce((s, p) => s + p[1], 0) / 4 - 8) < 2).length; assert.ok(near8 > 20, 'fine zone has ' + near8);
  assert.throws(() => F.build(joint({ poly: [[-14, -5], [14, -5], [14, 5], [10, 12], [-14, 12]], size: () => 2 })), /fastener of member D .* outside the plate outline/);
});

test('run(): the same joint turned by 37 degrees, the worker script and the limits (strain, slip, cap, steps)', () => {
  const M = joint(), S = F.build(Object.assign({ size: () => 2.4 }, M)), mesh = { xy: S.mesh.xy, el: S.mesh.el }, job = (o, opt) => ({ model: Object.assign({}, M, { mesh }, o), comp: [2], cases: [{ name: 'a', stages: [{ N: JN.map(x => 0.5 * x) }, { N: JN }], imp: [{ i: 2, amp: 0.1 }] }], opt });
  const p = [], a = F.run(job(), q => p.push(q)), r = a.results[0]; assert.equal(r.mode, 'peak'); assert.equal(r.stage, 1); assert.equal(p.filter(q => q.step).length, r.hist.length); assert.ok(r.lam > 0.1);
  const c = Math.cos(37 * Math.PI / 180), s = Math.sin(37 * Math.PI / 180), turn = { mesh: { xy: mesh.xy.map(([x, y]) => [c * x - s * y, s * x + c * y]), el: mesh.el }, members: M.members.map(m => Object.assign({}, m, { ang: m.ang + 37 * Math.PI / 180 })) }; rel(F.run(job(turn)).results[0].lam, r.lam, 1e-3, 'turned');
  /* the same peak in one stage: (0.5 + lam) */ rel(F.run({ model: job().model, cases: [{ stages: [{ N: JN }], imp: [{ i: 2, amp: 0.1 }] }] }).results[0].lam, 0.5 + r.lam, 0.004, 'staged = proportional here');
  for (const [opt, mode] of [[{ eps: 1e-4 }, 'strain'], [{ smax: 0.01 }, 'slip'], [{ cap: 0.05 }, 'cap'], [{ maxSteps: 3 }, 'steps']]) { const q = F.run(job({}, opt)).results[0]; assert.equal(q.mode, mode); assert.ok(q.lam < r.lam); if (mode === 'cap') rel(q.lam, 0.05, 1e-9, 'cap'); }
  const msg = [], w = { postMessage: m => msg.push(JSON.parse(JSON.stringify(m))) }; w.self = w; new Function('self', F.workerSource())(w); w.onmessage({ data: { id: 7, job: job() } }); assert.equal(msg[0].id, 7); assert.ok(msg[0].p); rel(msg.at(-1).out.results[0].lam, r.lam, 1e-9, 'worker'); w.onmessage({ data: { id: 8, job: { model: {}, cases: [] } } }); assert.ok(msg.at(-1).error);
});

test('stability: a slender web member ends the path at its own buckling load; a maximum between two steps, or a fork without a first bow, is not stepped over', () => {
  /* member 198 in from its last fastener to its far end, clamped at the joint, pinned at the end: 2.0457 pi^2 E I / L^2 = 149 kip for I = 10 in^4 (the joint gives a little, so not more) */
  const go = (o, N, imp, opt) => F.run({ model: joint(o), comp: [2], mesh: { f: 1.8 }, opt, cases: [{ stages: [{ N }], imp }] }).results[0], D = Io => { const m = joint().members; m[2] = Object.assign({}, m[2], { Io, J: 20 }); return { members: m }; }, Pe = Io => 2.0457 * Math.PI ** 2 * E * Io / 198 ** 2, S = Math.abs(JN[2]);
  for (const [Io, amp] of [[10, 0.1], [10, 0.02], [5, 0.02]]) { const r = go(D(Io), JN, [{ i: 2, amp }]), q = r.lam * S / Pe(Io); assert.equal(r.mode, 'peak'); assert.ok(q > 0.95 && q < 1.005, `I = ${Io}, bow ${amp}: ${q.toFixed(3)} of the Euler load`); assert.ok(Math.max(...r.hist.filter(h => !h.neg).map(h => h.lam)) > 0.994 * r.lam, 'the largest load is at the end of the stable path'); }
  /* thin plates that buckle at a small part of the load: the same answer whatever the size of the first step */
  const thin = { faces: [{ z: -7, t: [0.125] }, { z: 7, t: [0.125] }] }, bow = [{ i: 2, amp: 0.02 }], a = go(thin, JN, bow, { dl0: 0.02, tol: 0.001 }).lam; for (const k of [1, 6, 30]) rel(k * go(thin, JN.map(x => k * x), bow).lam, a, 0.02, `first step 0.25 x ${k} of the load`);
  const f0 = go({}, JN, []), f1 = go({}, JN, [{ i: 2, amp: 1e-4 }]); assert.equal(f0.mode, 'peak'); rel(f0.lam, f1.lam, 0.05, 'no first bow = hardly any');
});

test('the joint is held across the chord: a compression chord does not buckle in the plane over two panels; unequal plates give another result for the other side', () => {
  const N = [-700, -700, 0.001], M = joint({ faces: [{ z: -7, t: [1] }, { z: 7, t: [1] }] }); M.members = M.members.map((m, i) => i < 2 ? Object.assign({}, m, { Ii: 60, L: 200 }) : m);   /* pi^2 E I/L^2 = 429 kip over one panel, 107 over two */
  const r = F.run({ model: M, comp: [2], mesh: { f: 1.8 }, cases: [{ stages: [{ N }], imp: [{ i: 2, amp: 0.01 }] }] }).results[0], q = r.lam * 700 / (Math.PI ** 2 * E * 60 / 200 ** 2); assert.ok(q > 1 && q < 2.05, `chord buckles at ${q.toFixed(3)} x pi^2 E I/L^2: between free to turn (1) and clamped (2.05) at the joint`);
  const U = joint({ faces: [{ z: -7, t: [0.375] }, { z: 7, t: [0.25] }] }), [a, b] = F.run({ model: U, comp: [2], mesh: { f: 1.8 }, cases: [0.15, -0.15].map(amp => ({ stages: [{ N: JN }], imp: [{ i: 2, amp }] })) }).results.map(x => x.lam); assert.ok(Math.abs(a / b - 1) > 0.02, `${a} and ${b}`);
});

test('a limit ends the path at the limit; a narrow band of loss gets its own small elements; wrong input is named', () => {
  const g = o => F.run(Object.assign({ model: joint(), comp: [2], mesh: { f: 1.8 }, cases: [{ stages: [{ N: JN }], imp: [{ i: 2, amp: 0.1 }] }] }, o)), r = g({ opt: { smax: 0.02 } }).results[0]; assert.equal(r.mode, 'slip'); rel(Math.max(...r.members.map(m => m.slip)), 0.02, 0.03, 'state shown = state at the limit'); rel(-r.members[2].P, -JN[2] * r.lam, 0.01, 'force of the fasteners = load');
  const band = [[-10, 5.4], [10, 5.4], [10, 5.8], [-10, 5.8]], M = joint({ faces: [-7, 7].map(z => ({ z, t: [0.375], zones: [{ poly: band, t: [0.15] }] })) }), sz = F._.sizeRule(M, [2], 2, 12, 0.5, 1); assert.ok(sz(0, 5.4) <= 0.2 + 1e-9, 'half the width of the band: ' + sz(0, 5.4));
  /* the fastener of the chord nearest to the end row lies beside the member (x = -13.5): the small elements reach it (a mesh that left it out read 5 % high at t = 1/4 in) */
  const C = rows([-3.5, 3.5], 1.5, 3, 5), J = { poly: joint().poly, faces: [{ z: 0, t: [0.25] }], members: [{ ang: Math.PI, holes: C }, { ang: 0, holes: C }, { ang: 130 * Math.PI / 180, holes: rows([-3.75, -1.25, 1.25, 3.75], 14, 3, 4) }] }, sj = F._.sizeRule(J, [2], 2, 12, 0.5, 1); rel(sj(-13.5, 3.5), sj.zones[0].L / 12, 1e-9, 'size at the outermost chord fastener'); assert.ok(sj(13.5, 3.5) > 1.9, 'far from the member');
  const bad = (o, re) => assert.throws(() => g(o), re), mm = (i, o) => ({ model: joint({ members: joint().members.map((m, k) => k === i ? Object.assign({}, m, o) : m) }) });
  bad(mm(2, { L: 20 }), /member D: the length must reach past the last fastener/); bad(mm(2, { A: NaN }), /member D: A must be more than 0/); bad(mm(1, { J: 0 }), /member 2: J must be/); bad(mm(0, { fixA: false }), /no member is held along its axis/); bad({ model: joint({ faces: [{ z: 0, t: [0] }] }) }, /no thickness/); bad({ model: joint({ curve: [[0, 36], [0.02, 40], [0.02, 50]] }) }, /stress-strain curve/);
  bad({ cases: [{ stages: [{ N: JN }], imp: [{ i: 0, amp: 0.1 }] }] }, /first bow is for a web member/); bad({ cases: [{ stages: [{ N: [1, 2] }] }] }, /force of every member/); bad({ cases: [{ stages: [{ N: [1, 2, NaN] }] }] }, /force of every member/);
  bad({ model: joint({ cont: null, members: joint().members.map(m => Object.assign({}, m, { held: false })) }), cases: [{ stages: [{ N: [0, 0, -100] }] }] }, /not in equilibrium/);
});

/* Recorded peaks of independent models in OpenSees 3.8.0 (OpenSeesPy): ASDShellQ4 with J2PlateFibre in a 10-layer section, corotational beams, zero-length fasteners
   with the same curve, same nodes and first bow, displacement control. Plate: 20 x 20 in (or 26 x 26), 40 x 40 (39 x 39) elements there, 20 x 20 (26 x 26) here. Joint: the mesh of this solver */
test('OpenSees models: failure load of a plate held at two edges with one compression member (t = 1/4, 3/8, 1/2 in, short and long free edge), and of a joint with two faces', () => {
  const rw = (ts, s0, p, n) => ts.flatMap(t => Array.from({ length: n }, (_, k) => ({ s: s0 + k * p, t, Ru: 40, d: 0.875 }))), curve = [[0, 36], [1, 65]];
  for (const [t, c, n, N, os] of [[0.25, 4, 20, 100, 155.9], [0.375, 4, 20, 200, 292.1], [0.5, 4, 20, 300, 433.6], [0.375, 10, 26, 150, 213.0]]) {
    const g = grid(16 + c, 16 + c, n, n, -c, -c), fix = []; g.xy.forEach((p, i) => { if (p[0] < 1e-9 - c || p[1] < 1e-9 - c) for (let d = 0; d < 5; d++) fix.push([0, i, d]); });
    const S = F.build({ mesh: g, faces: [{ z: 0, t: [t] }], curve, fix, members: [{ ang: Math.PI / 4, L: 160, A: 20, Ii: 400, Io: 300, J: 100, holes: rw([-4.5, -1.5, 1.5, 4.5], 4.6, 3, 3) }] }); F.imperfection(S, [{ i: 0, amp: 0.1 }]);
    const r = drain(S, [{ N: [-N], residual: false }], { eps: 1 }); assert.equal(r.mode, 'peak'); rel(r.lam * N, os, 0.02, `plate t = ${t}, edge ${c}`); }
  const ch = rw([-3.5, 3.5], 1.5, 3, 5), a = 50 * Math.PI / 180, M = { poly: [[-16, -5.5], [16, -5.5], [16, 6.5], [21, 14], [10.5, 23.5], [-10.5, 23.5], [-21, 14], [-16, 6.5]], faces: [-6.5, 6.5].map(z => ({ z, t: [0.375] })), curve, cont: [0, 1], members: [{ ang: Math.PI, L: 240, A: 30, Ii: 700, Io: 900, J: 500, holes: ch, held: true, fixA: true }, { ang: 0, L: 240, A: 30, Ii: 700, Io: 900, J: 500, holes: ch, held: true },
    { ang: Math.PI - a, L: 260, A: 24, Ii: 500, Io: 700, J: 400, holes: rw([-3.75, -1.25, 1.25, 3.75], 14, 3, 4) }, { ang: a, L: 260, A: 16, Ii: 350, Io: 450, J: 250, holes: rw([-3.75, 0, 3.75], 14, 3, 4) }] };
  const S = F.build({ ...M, size: F._.sizeRule(M, [2], 1.6, 8, 0.5, 1) }); F.imperfection(S, [{ i: 2, amp: 0.1 }]); const r = drain(S, [{ N: [0, -600 * Math.cos(a), -300, 300] }], { eps: 1 }); assert.equal(r.mode, 'peak'); rel(r.lam * 300, 365.5, 0.03, 'joint with two faces');
});
