// shared/plate-fea.js (window.SharedPlateFea): 3D shell finite element analysis of a base plate (BPFEA, 2026-12-22).
// Every reference value comes from a closed form, a hand calculation, a published table or another program, never from the solver itself:
//  - MacNeal & Harder (1985) patch tests: constant strain and constant curvature on their distorted patch;
//  - Timoshenko & Woinowsky-Krieger, Theory of Plates and Shells, Tables 8 and 35 (square plates, uniform load); the Navier series with
//    shear deformation, summed here;
//  - beam theory: cantilever, elastic-plastic moment-curvature M = Mp(1 − (κy/κ)²/3), plastic moment Fy·b·t²/4, stub as a cantilever column;
//  - statics and beam compatibility for the prying strip; a rigid-plane solve written here (exact integration over the clipped contact area);
//  - OpenSees 3.7.1 (openseespy, ShellMITC4 + zero-length springs, same nodes) for the whole model: values recorded below.
import assert from 'node:assert/strict';
import { test, loadShared } from './harness.mjs';

const ctx = loadShared('plate-fea.js'), F = ctx.SharedPlateFea, E = 29000, nu = 0.3;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
const rel = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol * Math.max(Math.abs(b), 1e-12), `${msg}: ${a} vs ${b} (rel ${tol}, off by ${((a / b - 1) * 100).toFixed(3)} %)`);
const grid = (xs, ys) => F._.rectMesh(xs, ys), lin = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
// small dense solver of this file (Gauss with pivoting)
function gauss(A, b) { const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; [M[c], M[p]] = [M[p], M[c]]; for (let r = c + 1; r < n; r++) { const f = M[r][c] / M[c][c]; if (f) for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; } }
  const x = Array(n).fill(0); for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let k = i + 1; k < n; k++) s -= M[i][k] * x[k]; x[i] = s / M[i][i]; } return x; }

/* the base case of the brief: 22 × 22 plate, W12X65 (b 12.0, d 12.1, tf 0.605, tw 0.39), 4 anchors ±8.5, Ka = 29000·0.606/12, Kc = 360 */
const W12 = { kind: 'W', b: 12, d: 12.1, tf: 0.605, tw: 0.39, H: 18 }, sq = (x, y) => [[-x, -y], [x, -y], [-x, y], [x, y]].map(p => ({ x: p[0], y: p[1] }));
const base = (t, h, o) => Object.assign({ plate: { B: 22, N: 22, t, Fy: 0.9 * 36 }, column: { ...W12 }, anchors: sq(8.5, 8.5), Ka: 29000 * 0.606 / 12, Kc: 360, washer: { ro: 1, ri: 0.5 }, anchorMode: 'tension', h }, o);

test('through-thickness rule: ∫dz, ∫z²dz and ∫|z|dz exact, both faces are points; a partly yielded section within 1.1 %', () => {
  const { LZ, LW } = F._, s = f => LZ.reduce((a, z, i) => a + LW[i] * f(z), 0);
  near(s(() => 1), 2, 1e-14, '∫1'); near(s(z => z * z), 2 / 3, 1e-14, '∫z² (elastic D)'); near(s(Math.abs), 1, 1e-14, '∫|z| (plastic moment Fy·t²/4)'); near(s(z => z ** 4), 2 / 5, 1e-14, '∫z⁴');
  assert.equal(LZ.length, 13); assert.equal(LZ[0], -1); assert.equal(LZ[12], 1);
  /* elastic-plastic section, κ = k·κy: M/Mp = 1 − 1/(3k²) */
  for (let k = 1; k < 12; k += 0.1) rel(LZ.reduce((a, z, i) => a + LW[i] * z * Math.max(-1, Math.min(1, k * z)), 0), 1 - 1 / (3 * k * k), 0.011, 'M/Mp at κ = ' + k.toFixed(1) + '·κy');
});

test('shell element: symmetric, no force under the 6 rigid motions, in any orientation', () => {
  const c = Math.cos(0.7), s = Math.sin(0.7), X = [[0, 0], [3, 0.4], [2.6, 2.2], [-0.3, 1.8]].map(([a, b]) => [a * c + 1, a * s, b]);   // a distorted quad in a slanted vertical plane
  const K = F.shellK(X, 0.5, E, nu), big = Math.max(...K.map(Math.abs));
  for (let i = 0; i < 24; i++) for (let j = 0; j < 24; j++) near(K[24 * i + j], K[24 * j + i], 1e-10 * big, 'symmetry');
  for (let m = 0; m < 6; m++) { const u = []; X.forEach(([x, y, z]) => { const r = [0, 0, 0], t = [0, 0, 0]; if (m < 3) t[m] = 1; else r[m - 3] = 1; u.push(t[0] + r[1] * z - r[2] * y, t[1] + r[2] * x - r[0] * z, t[2] + r[0] * y - r[1] * x, ...r); });
    for (let i = 0; i < 24; i++) { let q = 0; for (let j = 0; j < 24; j++) q += K[24 * i + j] * u[j]; near(q, 0, 1e-9 * big, 'rigid motion ' + m); } }
});

/* MacNeal & Harder patch: 0.24 × 0.12, t = 0.001, E = 1e6, ν = 0.25; the 4 outer nodes are prescribed, the 4 inner ones solved */
function patch(field) {
  const N = [[0, 0], [0.24, 0], [0.24, 0.12], [0, 0.12], [0.04, 0.02], [0.18, 0.03], [0.16, 0.08], [0.08, 0.08]], el = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]], n = 48, K = Array.from({ length: n }, () => Array(n).fill(0));
  for (const e of el) { const k = F.shellK(e.map(i => [...N[i], 0]), 0.001, 1e6, 0.25); for (let a = 0; a < 24; a++) for (let b = 0; b < 24; b++) K[6 * e[a / 6 | 0] + a % 6][6 * e[b / 6 | 0] + b % 6] += k[24 * a + b]; }
  const U = N.map(p => field(...p)).flat(), free = Array.from({ length: 24 }, (_, i) => 24 + i), x = gauss(free.map(i => free.map(j => K[i][j])), free.map(i => { let s = 0; for (let j = 0; j < 24; j++) s -= K[i][j] * U[j]; return s; }));
  let en = 0; const u = U.slice(0, 24).concat(x); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) en += 0.5 * u[i] * K[i][j] * u[j];
  return { x, exact: U.slice(24), en };
}
test('membrane patch test (MacNeal & Harder): constant stress σx = σy = 1333.3, τxy = 400 on distorted elements', () => {
  const r = patch((x, y) => [1e-3 * (x + y / 2), 1e-3 * (y + x / 2), 0, 0, 0, 0]);
  r.x.forEach((v, i) => near(v, r.exact[i], 1e-13, 'inner dof ' + i));
  near(r.en, 0.5 * (1333.3333333 * 1e-3 * 2 + 400 * 1e-3) * 0.24 * 0.12 * 0.001, 1e-12, 'strain energy ½σε·volume');
});
test('bending patch test (MacNeal & Harder): constant moments mx = my = 1.111e-7, mxy = 3.333e-8 on distorted elements', () => {
  const r = patch((x, y) => [0, 0, 1e-3 * (x * x + x * y + y * y) / 2, 1e-3 * (y + x / 2), -1e-3 * (x + y / 2), 0]);   // θx = w,y  θy = −w,x
  r.x.forEach((v, i) => near(v, r.exact[i], 1e-13, 'inner dof ' + i));
  near(r.en, 0.5 * (1.1111111e-7 * 1e-3 * 2 + 3.3333333e-8 * 1e-3) * 0.24 * 0.12, 1e-16, 'strain energy ½mκ·area');
});
test('in-plane bending without locking: cantilever wall 10 × 1, 10 × 1 square elements, against PL³/3EI + PL/(κGA)', () => {
  const n = 11, id = (i, j) => 6 * (j * n + i), K = Array.from({ length: 6 * 2 * n }, () => Array(6 * 2 * n).fill(0)), t = 0.5;
  for (let i = 0; i + 1 < n; i++) { const nd = [[i, 0], [i + 1, 0], [i + 1, 1], [i, 1]], k = F.shellK(nd.map(([a, b]) => [a, 0, b]), t, E, 0), g = nd.flatMap(([a, b]) => [0, 1, 2, 3, 4, 5].map(d => id(a, b) + d)); for (let a = 0; a < 24; a++) for (let b = 0; b < 24; b++) K[g[a]][g[b]] += k[24 * a + b]; }
  const free = []; for (let j = 0; j < 2; j++) for (let i = 1; i < n; i++) for (let d = 0; d < 6; d++) free.push(id(i, j) + d);
  const f = free.map(i => (i === id(10, 0) + 2 || i === id(10, 1) + 2) ? 0.5 : 0), u = gauss(free.map(i => free.map(j => K[i][j])), f), w = u[free.indexOf(id(10, 0) + 2)], I = t / 12;
  rel(w, 1000 / (3 * E * I) + 10 / (E / 2 * t * 5 / 6), 0.01, 'tip deflection');   // the bilinear element without the incompatible modes gives about 2/3 of this
});

/* square plate a = 10 under uniform pressure q; edges held: 'ss' (w and the tangential rotation) or 'cl' (w and both rotations) */
function square(t, n, edge) {
  const a = 10, m = grid(lin(0, a, n), lin(0, a, n)), fix = []; m.xy.forEach(([x, y], i) => { const ex = x < 1e-9 || x > a - 1e-9, ey = y < 1e-9 || y > a - 1e-9; if (ex || ey) { fix.push([i, 2]); if (ey || edge === 'cl') fix.push([i, 4]); if (ex || edge === 'cl') fix.push([i, 3]); } }); fix.push([0, 0], [0, 1], [n, 1]);
  const q = 1e-4, S = F.build({ plate: { t }, mesh: m, h: a / n, fix }), r = F.solve(S, { q }, { plastic: false }), D = E * t ** 3 / 12 / (1 - nu * nu), mid = m.xy.findIndex(([x, y]) => Math.abs(x - 5) < 1e-9 && Math.abs(y - 5) < 1e-9);
  assert.ok(r.converged, r.reason); let R = 0; fix.forEach(([i, d]) => { if (d === 2) R += F.reaction(S, r, i, 2); });
  return { w: -r.u[S.dof(mid, 2)] * D / (q * a ** 4), m: F.fields(S, r).vmTop[mid] * t * t / 6 / (q * a * a), R: R / (q * a * a), S, r, q, a };
}
test('simply supported square plate, uniform load: w = 0.00406 qa⁴/D, M = 0.0479 qa² (Timoshenko Table 8, ν = 0.3)', () => {
  const p = square(0.05, 24, 'ss'); rel(p.w, 0.00406235, 0.002, 'w/(qa⁴/D), a/t = 200'); rel(p.m, 0.0479, 0.005, 'M/(qa²)'); rel(p.R, 1, 1e-6, 'ΣR = q·a²');   // at the centre Mx = My, so σ_vm = 6M/t²
});
test('clamped square plate, uniform load: w = 0.00126 qa⁴/D, centre M = 0.0231 qa² (Timoshenko Table 35)', () => {
  const p = square(0.05, 24, 'cl'); rel(p.w, 0.00126532, 0.005, 'w/(qa⁴/D)'); rel(p.m, 0.0229, 0.01, 'M/(qa²): Table 35 gives 0.0231, the series 0.0229'); rel(p.R, 1, 1e-6, 'ΣR');
});
test('thick simply supported plate a/t = 5: the Navier series with shear deformation (Mindlin, κ = 5/6)', () => {
  const t = 2, a = 10, p = square(t, 24, 'ss'), D = E * t ** 3 / 12 / (1 - nu * nu), kG = 5 / 6 * E / 2 / (1 + nu) * t; let w = 0;
  for (let m = 1; m < 60; m += 2) for (let n = 1; n < 60; n += 2) { const k2 = (m * m + n * n) * Math.PI ** 2 / a ** 2, q = 16 / (Math.PI ** 2 * m * n); w += q * (1 / (D * k2 * k2) + 1 / (kG * k2)) * Math.sin(m * Math.PI / 2) * Math.sin(n * Math.PI / 2); }
  rel(p.w, w * D / a ** 4, 0.003, 'w'); assert.ok(p.w > 0.00406235 * 1.1, 'shear adds more than 10 % at a/t = 5');
});

/* cantilever strip along x, length L, width b, thickness t; load: end moment M (about y) or tip force P */
function strip(L, b, t, n, o) {
  const m = grid(lin(0, L, n), lin(0, b, 2)), fix = [], tip = []; m.xy.forEach(([x, y], i) => { if (x < 1e-9) { fix.push([i, 0], [i, 4]); if (Math.abs(y - b / 2) < 1e-9) fix.push([i, 1], [i, 2], [i, 3]); } if (x > L - 1e-9) tip.push([i, Math.abs(y - b / 2) < 1e-9 ? 0.5 : 0.25]); });
  const S = F.build({ plate: Object.assign({ t, Fy: 32.4 }, o.plate), mesh: m, h: L / n, fix }), r = F.solve(S, { nodal: tip.map(([i, f]) => o.M ? [i, 4, f * o.M] : [i, 2, f * o.P]) }, { maxStep: o.maxStep });
  return { r, w: tip.reduce((a, [i, f]) => a + f * r.u[S.dof(i, 2)], 0), th: tip.reduce((a, [i, f]) => a + f * r.u[S.dof(i, 4)], 0) };
}
test('cantilever strip, elastic: PL³/3EI + PL/(κGA); σ at the root P·L/S', () => {
  const s = strip(10, 1, 0.5, 40, { P: 0.05, plate: { nu: 0 } }), I = 0.125 / 12; assert.ok(s.r.converged && s.r.lambdaY > 1);
  rel(s.w, 0.05 * 1000 / (3 * E * I) + 0.05 * 10 / (5 / 6 * E / 2 * 0.5), 0.001, 'tip deflection'); rel(s.r.vmMax, 0.05 * (10 - 0.125 * (1 - 1 / Math.sqrt(3))) / (0.25 / 6), 0.02, 'root stress at the first element point');
});
test('elastic-plastic strip in pure bending: curvature κ = κy/√(3 − 2M/My), and beyond Mp only the hardening carries', () => {
  const b = 1, t = 1, Fy = 32.4, My = Fy * b * t * t / 6, Mp = 1.5 * My, ky = 2 * Fy / (E * t), L = 10;
  near(Mp, 8.1, 1e-12, 'Mp = Fy·b·t²/4 = 32.4 × 1 × 1²/4 = 8.1 kip-in');
  for (const m of [0.9, 1.2, 1.4]) { const s = strip(L, b, t, 10, { M: m * My }); assert.ok(s.r.converged, s.r.reason); const k = s.th / L / ky; rel(m <= 1 ? k : 1.5 - 0.5 / (k * k), m, 0.015, `moment for the computed curvature, M = ${m}·My (κ/κy = ${k.toFixed(3)})`); }
  /* σ = Fy + Et(ε − εy) over the whole depth: M = Mp + Et·κ·b·t³/12 when the elastic core is negligible */
  const s = strip(L, b, t, 10, { M: 1.05 * Mp }), k = 0.05 * Mp * 12 / (E / 1000 * b * t ** 3); assert.ok(s.r.converged, s.r.reason); rel(s.th / L, k, 0.1, 'κ at 1.05·Mp (hardening Et = E/1000)');
  assert.ok(s.r.epMax > 0.05, 'peak plastic strain above 5 % just past the plastic moment: ' + s.r.epMax); assert.ok(strip(L, b, t, 10, { M: 0.95 * Mp }).r.epMax < 0.005, 'and below 0.5 % at 0.95·Mp');
});
test('plastic collapse of the cantilever: stands at 0.97·Mp/L, fails above 2/√3·Mp/L (the short plastic zone at the root is partly in plane strain)', () => {
  const L = 10, b = 1, t = 0.5, Mp = 32.4 * b * t * t / 4, w = f => strip(L, b, t, 40, { P: f * Mp / L }).r, a = w(0.97), c = w(1.2);
  assert.ok(a.converged && a.epMax < 0.05, 'stands at 0.97·Mp/L: ε = ' + a.epMax); assert.ok(!c.converged || c.epMax > 0.05, 'fails (strain above 5 %) at 1.2·Mp/L: ε = ' + c.epMax);
});

test('return mapping: uniaxial and shear yield, hardening, flow direction, consistent tangent', () => {
  const Fy = 32.4, Et = 29, H = E * Et / (E - Et), mt = { Fy, H, c1: E / (1 - nu * nu), c2: nu * E / (1 - nu * nu), G: E / 2 / (1 + nu), Gt: 5 / 12 * E / (1 + nu), kp: E / 3 / (1 - nu), km: E / (1 + nu), kt: 5 / 6 * E / (1 + nu) }, z5 = [0, 0, 0, 0, 0, 0];
  /* uniaxial stress to σ = 40 (> Fy): ε = σ/E + (σ − Fy)/H; plastic lateral strain −½ */
  const ep = (40 - Fy) / H, u = F.returnMap(mt, [40 / E + ep, -nu * 40 / E - ep / 2, 0, 0, 0, ...z5]); near(u.s0, 40, 1e-8, 'σx'); near(u.s1, 0, 1e-8, 'σy'); near(u.eb, ep, 1e-10, 'ē'); near(u.p1, -ep / 2, 1e-10, 'εp,y');
  /* pure shear, in plane and transverse: yields at Fy/√3 */
  const ty = Fy / Math.sqrt(3); for (const [k, G] of [[2, mt.G], [3, mt.Gt], [4, mt.Gt]]) { const e = [0, 0, 0, 0, 0]; e[k] = 0.999 * ty / G; assert.equal(F.returnMap(mt, [...e, ...z5]).eb, 0); e[k] = 1.5 * ty / G; const r = F.returnMap(mt, [...e, ...z5]); near(r['s' + k], (Fy + H * r.eb) / Math.sqrt(3), 1e-8, 'τ = σy/√3'); }
  /* tangent C = Ξ − den·n·nᵀ against central differences of the stress, from a state that has already yielded */
  const p = F.returnMap(mt, [0.004, -0.001, 0.002, 0.001, -0.0005, ...z5]), st = [p.p0, p.p1, p.p2, p.p3, p.p4, p.eb], e0 = [0.006, 0.001, 0.0035, 0.0015, -0.0015], r = F.returnMap(mt, [...e0, ...st]), n = [r.n0, r.n1, r.n2, r.n3, r.n4], Xi = [[r.x11, r.x12, 0, 0, 0], [r.x12, r.x11, 0, 0, 0], [0, 0, r.x33, 0, 0], [0, 0, 0, r.x44, 0], [0, 0, 0, 0, r.x44]]; assert.ok(r.den > 0);
  for (let j = 0; j < 5; j++) { const d = 1e-7, a = e0.slice(), b = e0.slice(); a[j] += d; b[j] -= d; const A = F.returnMap(mt, [...a, ...st]), B = F.returnMap(mt, [...b, ...st]); for (let i = 0; i < 5; i++) near(Xi[i][j] - r.den * n[i] * n[j], (A['s' + i] - B['s' + i]) / (2 * d), 0.5, `C${i}${j}`); }
});

test('column stub as a cantilever: W axial, bending and shear, round tube torsion, against beam theory', () => {
  const tip = (c, L, h) => { const o = { x: 0, y: 0, H: L, ...c }, lines = (a, b) => F._.lines(b - a, h, [0]), y = (c.d - c.tf) / 2, st = F._.stubMesh(o, h, 0, c.kind === 'W' ? lines(-c.b / 2, c.b / 2) : [], c.kind === 'W' ? lines(-y, y) : []), s = F._.condense(st, o, E, nu), n = s.n, K = Array.from({ length: 6 }, (_, i) => Array.from({ length: 6 }, (_, j) => s.S[(n - 6 + i) * n + n - 6 + j])); return f => gauss(K, f); };   // base nodes held: the last 6 × 6 block is the stiffness of the rigid top
  const L = 120, { b, d, tf, tw } = W12, hw = d - tf, A = 2 * b * tf + hw * tw, G = E / 2 / (1 + nu), Ix = 2 * (b * tf * (hw / 2) ** 2 + b * tf ** 3 / 12) + tw * hw ** 3 / 12, Iy = 2 * tf * b ** 3 / 12 + hw * tw ** 3 / 12, W = tip({ kind: 'W', b, d, tf, tw }, L, 1);
  rel(Ix, 533, 0.02, 'Ix of the centreline section against the tabulated 533 in⁴ (no fillets)'); rel(A, 19.1, 0.025, 'A against the tabulated 19.1 in²');
  rel(W([0, 0, 1, 0, 0, 0])[2], L / (E * A), 0.01, 'axial L/EA'); rel(W([0, 0, 0, 1, 0, 0])[3], L / (E * Ix), 0.01, 'strong axis rotation ML/EIx'); rel(W([0, 0, 0, 0, 1, 0])[4], L / (E * Iy), 0.01, 'weak axis rotation ML/EIy');
  rel(W([0, 1, 0, 0, 0, 0])[1], L ** 3 / (3 * E * Ix) + L / (G * hw * tw), 0.02, 'strong axis sway PL³/3EI + PL/(G·A_web)'); rel(W([1, 0, 0, 0, 0, 0])[0], L ** 3 / (3 * E * Iy) + 1.2 * L / (G * 2 * b * tf), 0.02, 'weak axis sway');
  const D = 8.625, t = 0.3, r = (D - t) / 2, O = tip({ kind: 'round', D, t }, 60, 0.7); rel(O([0, 0, 0, 0, 0, 1])[5], 60 / (G * 2 * Math.PI * r ** 3 * t), 0.01, 'torsion of a thin tube TL/GJ, J = 2πr³t'); rel(O([0, 0, 1, 0, 0, 0])[2], 60 / (E * 2 * Math.PI * r * t), 0.01, 'axial');
});

/* rigid plate on Winkler bedding (compression only) and tension-only springs: w = a + bx + cy, exact integrals over the clipped rectangle */
function rigid(m, L, both) {
  const { B, N } = m.plate, ex = m.column.x || 0, ey = m.column.y || 0, P = L.P || 0, Mx = (L.Mx || 0) + P * ey, My = (L.My || 0) - P * ex;
  const R = ([a, b, c]) => { let f = -P, mx = -Mx, my = -My; const w = (x, y) => a + b * x + c * y; for (const q of m.anchors) { const v = w(q.x, q.y); if (v > 0 || both) { f += m.Ka * v; mx += m.Ka * v * q.y; my -= m.Ka * v * q.x; } }
    if (m.Kc > 0) { let poly = [[-B / 2, -N / 2], [B / 2, -N / 2], [B / 2, N / 2], [-B / 2, N / 2]], out = []; poly.forEach((p, i) => { const q = poly[(i + 1) % 4], u = w(...p), v = w(...q); if (u < 0) out.push(p); if ((u < 0) !== (v < 0)) { const s = u / (u - v); out.push([p[0] + s * (q[0] - p[0]), p[1] + s * (q[1] - p[1])]); } });
      for (let i = 1; i + 1 < out.length; i++) { const t = [out[0], out[i], out[i + 1]], A = Math.abs((t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[2][0] - t[0][0]) * (t[1][1] - t[0][1])) / 2; for (let k = 0; k < 3; k++) { const p = [(t[k][0] + t[(k + 1) % 3][0]) / 2, (t[k][1] + t[(k + 1) % 3][1]) / 2], g = m.Kc * w(...p) * A / 3; f += g; mx += g * p[1]; my -= g * p[0]; } } }   // 3 mid-side points: exact for quadratics
    return [f, mx, my]; };
  let p = [-0.001, 0, 0]; for (let it = 0; it < 200; it++) { const r = R(p), n = Math.hypot(...r); if (n < 1e-10) break; const J = [0, 1, 2].map(k => { const q = p.slice(), h = 1e-7; q[k] += h; return R(q).map((v, i) => (v - r[i]) / h); }), d = gauss([0, 1, 2].map(i => J.map(c => c[i])), r.map(v => -v)); let s = 1; while (s > 1e-4 && Math.hypot(...R(p.map((v, i) => v + s * d[i]))) >= n) s /= 2; p = p.map((v, i) => v + s * d[i]); }
  assert.ok(Math.hypot(...R(p)) < 1e-6, 'the rigid-plane solve of this file converged'); return { T: m.anchors.map(q => { const v = p[0] + p[1] * q.x + p[2] * q.y; return v > 0 || both ? m.Ka * v : 0; }), corner: Math.max(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => -(p[0] + p[1] * i * B / 2 + p[2] * j * N / 2) * m.Kc)) };
}
test('rigid limit (E × 10⁵): the rigid-plane solve, uniaxial, biaxial, eccentric column, uplift, tube columns, open stand-off', () => {
  const stiff = (m, k = 1e5) => { m.plate.E = E * k; m.column.E = E * k; m.plate.Fy = Infinity; return m; };
  const cases = [['uniaxial', base(1.5, 1.1), { P: -20, Mx: 1200 }], ['biaxial', base(1.5, 1.1), { P: -20, Mx: 800, My: 600 }], ['eccentric', base(1.5, 1.1, { column: { ...W12, x: 3, y: -2 } }), { P: -60, Mx: 700, My: -500 }], ['uplift with moment', base(1.5, 1.1), { P: 30, Mx: 150, My: 60 }],
    ['rectangular tube', base(1, 1.1, { column: { kind: 'rect', b: 8, d: 10, t: 0.35, H: 15 } }), { P: -40, Mx: -900, My: 200 }], ['round tube', base(1, 1.1, { column: { kind: 'round', D: 10.75, t: 0.35, H: 16 }, anchors: sq(9, 7).concat([{ x: 0, y: 9 }]) }), { P: -40, Mx: -900, My: 200 }],
    ['open stand-off', base(1.5, 1.1, { Kc: 0, anchorMode: 'both', anchors: sq(8.5, 7) }), { P: -40, Mx: 500, My: 300 }]];
  for (const [nm, m, L] of cases) { const r = F.solve(F.build(stiff(m)), L), x = rigid(m, L, m.anchorMode === 'both'); assert.ok(r.converged, nm + ': ' + r.reason);
    r.T.forEach((v, i) => near(v, x.T[i], 0.002 * Math.max(...x.T.map(Math.abs)), `${nm}, anchor ${i + 1}`)); if (m.Kc) rel(r.smax, x.corner, 0.003, nm + ', peak bearing'); }
  /* the open stand-off by hand: P/n + Mx·y/Σy² − My·x/Σx² = −40/4 ± 500·7/196 ± 300·8.5/289 */
  const T = F.solve(F.build(stiff(base(1.5, 1.1, { Kc: 0, anchorMode: 'both', anchors: sq(8.5, 7) }))), { P: -40, Mx: 500, My: 300 }).T; [-10 - 17.857143 + 8.823529, -10 - 17.857143 - 8.823529, -10 + 17.857143 + 8.823529, -10 + 17.857143 - 8.823529].forEach((v, i) => near(T[i], v, 0.01, 'hand value, anchor ' + (i + 1)));
});

test('equilibrium of a yielded plate with an eccentric column, re-added from the nodal bearing pressures and the anchor forces', () => {
  const m = base(1, 1.4, { hf: 0.8, column: { ...W12, x: 1.5, y: -1 } }), L = { P: -30, Mx: 700, My: 500, Vx: 12, Vy: -8, T: 60 }, S = F.build(m), r = F.solve(S, L), f = F.fields(S, r); assert.ok(r.converged && r.epMax > 1e-3, 'yielded');
  let P = 0, Mx = 0, My = 0; m.anchors.forEach((a, i) => { P += r.T[i]; Mx += r.T[i] * a.y; My -= r.T[i] * a.x; });
  /* w is bilinear in an element: integrate min(w, 0) of the nodal values on a 40 × 40 grid per element */
  for (const e of S.mesh.el) { const [a, b, , d] = e, x0 = f.x[a], y0 = f.y[a], hx = f.x[b] - x0, hy = f.y[d] - y0, w = e.map(n => f.w[n]), k = 40; if (w.every(v => v >= 0)) continue;
    for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) { const s = (i + 0.5) / k, t = (j + 0.5) / k, v = w[0] * (1 - s) * (1 - t) + w[1] * s * (1 - t) + w[2] * s * t + w[3] * (1 - s) * t; if (v < 0) { const q = m.Kc * v * hx * hy / k / k; P += q; Mx += q * (y0 + t * hy); My -= q * (x0 + s * hx); } } }
  near(P, -30, 0.05, 'ΣFz = P'); near(Mx, 700 + -30 * -1, 1, 'ΣMx = Mx + P·e_y about the plate centre'); near(My, 500 - -30 * 1.5, 1, 'ΣMy = My − P·e_x'); for (const k of ['P', 'Mx', 'My']) near(r.eq[k], 0, 1e-3, 'reported residual ' + k);
  near(r.H.reduce((a, h) => a + h[0], 0), 12, 1e-4, 'ΣHx = Vx'); near(r.H.reduce((a, h) => a + h[1], 0), -8, 1e-4, 'ΣHy = Vy');
  /* T about the column centroid, moved to the plate centre: T + e_x·Vy − e_y·Vx */
  near(r.H.reduce((a, h, i) => a + m.anchors[i].x * h[1] - m.anchors[i].y * h[0], 0), 60 + 1.5 * -8 - -1 * 12, 1e-2, 'ΣT');
});

test('prying: T-stub-like strip pulled at its centre, against beam theory with the tip bearing on a hard base', () => {
  /* half strip, x from the centre: anchor at a, tip at a + b; slope 0 at the centre by symmetry. T = P/2 + Q, T = Ka·w(a), w(a + b) = 0.
     Deflection at x from a force at c on a cantilever fixed at 0: x²(3c − x)/6EI (x ≤ c), c²(3x − c)/6EI (x > c), + min(x, c)/(κGA) */
  const a = 4, b = 2.5, t = 0.75, B = 1, P = 20, Ka = 800, EI = E * B * t ** 3 / 12, kGA = 5 / 6 * E / 2 * B * t, fl = (x, c) => (x <= c ? x * x * (3 * c - x) : c * c * (3 * x - c)) / 6 / EI + Math.min(x, c) / kGA;
  /* unknowns w0, T, Q */
  const [, T, Q] = gauss([[0, 1, -1], [Ka, -Ka * fl(a, a) - 1, Ka * fl(a, a + b)], [1, -fl(a + b, a), fl(a + b, a + b)]], [P / 2, 0, 0]); assert.ok(Q > 1, 'the case has prying: Q = ' + Q);
  const xs = lin(-(a + b), a + b, 104), m = grid(xs, lin(-B / 2, B / 2, 4)), mid = []; m.xy.forEach(([x, y], i) => { if (Math.abs(x) < 1e-9) mid.push([i, 2, P * (Math.abs(Math.abs(y) - B / 2) < 1e-9 ? 0.125 : 0.25)]); });
  const S = F.build({ plate: { t, nu: 0 }, mesh: m, h: 0.125, anchors: [{ x: -a, y: 0 }, { x: a, y: 0 }], Ka, Kc: 3e5, washer: { ro: 0.12, ri: 0 }, anchorMode: 'tension' }), r = F.solve(S, { nodal: mid }, { plastic: false }); assert.ok(r.converged, r.reason);
  near(r.T[0], r.T[1], 1e-6, 'symmetric'); rel(r.T[0], T, 0.01, `anchor tension with prying (P/2 = 10, beam T = ${T.toFixed(3)})`); rel(r.C / 2, Q, 0.05, `prying force (beam Q = ${Q.toFixed(3)})`); near(r.sumT - r.C, P, 1e-4, 'ΣT − C = P');
});

test('whole model against OpenSees 3.7.1 (ShellMITC4, same nodes, point anchors): elastic and yielded', () => {
  /* 22 × 22 plate, W12X65 stub 18 in, point springs at the anchors, bedding springs at the nodes in OpenSees (area-integrated here), rigid
     links from the stub base to the plate; plate steel in OpenSees: layered shell, 10 layers, J2 with Et = E/1000, Fy = 32.4 ksi */
  const w = (12.1 - 0.605) / 2, xs = F._.lines(22, 1, [-8.5, -6, 0, 6, 8.5]), ys = F._.lines(22, 1, [-8.5, -w, w, 8.5]), mk = t => base(t, 1, { washer: { ro: 1e-4, ri: 0 }, mesh: Object.assign(grid(xs, ys), { xs, ys }) });
  const run = (t, L, o) => { const r = F.solve(F.build(mk(t)), L, o); assert.ok(r.converged, r.reason); return r; }, cmp = (r, T, C, tol, nm) => { T.forEach((v, i) => near(r.T[i], v, tol * Math.max(...T), `${nm}, anchor ${i + 1}`)); rel(r.C, C, tol, nm + ', bearing resultant'); };
  cmp(run(1.5, { P: -20, Mx: 1200 }, { plastic: false }), [0, 0, 31.533, 31.533], 83.066, 0.002, 'elastic, t = 1.5');
  cmp(run(1, { P: -20, Mx: 1200 }), [0, 0, 40.187, 40.187], 100.374, 0.005, 'yielded, t = 1');
  cmp(run(1, { P: -20, Mx: 800, My: 600, Vx: 15, Vy: 10 }), [11.233, 0, 37.776, 17.027], 86.036, 0.006, 'yielded, biaxial with shear, t = 1');
});

/* circular plate: core block + rings */
const bolts = (n, R, a0 = 0) => Array.from({ length: n }, (_, i) => ({ x: R * Math.cos(a0 + 2 * Math.PI * i / n), y: R * Math.sin(a0 + 2 * Math.PI * i / n) }));
const pole = o => Object.assign({ plate: { shape: 'circle', D: 24, t: 1.25, Fy: 32.4 }, column: { kind: 'round', D: 10.75, t: 0.349 }, anchors: bolts(8, 9.5, Math.PI / 8), Ka: 29000 * 0.606 / 12, Kc: 0, anchorMode: 'both', washer: { ro: 1.2, ri: 0.9 }, h: 1.6, hf: 0.8 }, o);
test('circular plate under uniform load: clamped qR⁴/64D, simply supported (5 + ν)/(1 + ν)·qR⁴/64D, M at the centre (1 + ν)qR²/16 and (3 + ν)qR²/16', () => {
  const m = F._.discMesh(20, 1, 0.8, 5, []), R = 10, q = 1e-4; rel(m.el.reduce((a, e) => { const X = e.map(i => m.xy[i]); return a + X.reduce((s, p, i) => s + (p[0] * X[(i + 1) % 4][1] - X[(i + 1) % 4][0] * p[1]) / 2, 0); }, 0), m.n / 2 * Math.sin(2 * Math.PI / m.n) * R * R, 1e-9, 'area of the regular n-gon');
  for (const cl of [true, false]) { const t = 0.1, fix = []; m.xy.forEach(([x, y], i) => { if (Math.hypot(x, y) > R - 1e-6) { fix.push([i, 2]); if (cl) fix.push([i, 3], [i, 4]); } }); const c = m.xy.findIndex(p => Math.hypot(...p) < 1e-9); fix.push([c, 0], [c, 1], [0, 0]);
    const S = F.build({ plate: { t }, mesh: m, h: 1, fix }), r = F.solve(S, { q }, { plastic: false }), D = E * t ** 3 / 12 / (1 - nu * nu); assert.ok(r.converged, r.reason); rel(-r.u[S.dof(c, 2)], (cl ? 1 : (5 + nu) / (1 + nu)) * q * R ** 4 / 64 / D, 0.01, cl ? 'clamped' : 'simply supported'); rel(F.fields(S, r).vmTop[c] * t * t / 6, (cl ? 1 + nu : 3 + nu) * q * R * R / 16, 0.015, 'centre moment'); }
});
test('pole base, concentric round pole, equal rods: elastic rod forces are the bolt group P/n + Mx·y/Σy² − My·x/Σx² for any thickness (symmetry)', () => {
  const L = { P: -10, Mx: 900, My: 300 }, m = pole(), s2 = m.anchors.reduce((s, a) => s + a.y * a.y, 0), T = m.anchors.map(a => L.P / 8 + L.Mx * a.y / s2 - L.My * a.x / s2); near(s2, 8 * 9.5 ** 2 / 2, 1e-9, 'Σy² = n·R²/2 = 361');
  for (const t of [0.75, 1.25, 3]) { const r = F.solve(F.build(pole({ plate: { shape: 'circle', D: 24, t, Fy: 32.4 } })), L, { plastic: false }); r.T.forEach((v, i) => near(v, T[i], 0.02, `t = ${t}, rod ${i + 1}`)); }
  const y = F.solve(F.build(pole({ plate: { shape: 'circle', D: 24, t: 1, Fy: 32.4 } })), L); assert.ok(y.converged && y.epMax > 1e-3); near(y.T.reduce((a, v) => a + v, 0), -10, 1e-4, 'ΣT, yielded'); near(y.eq.Mx, 0, 1e-3, 'ΣMx, yielded');
  /* stiff plate, W column and an eccentric pole: the bolt group with the moments at the plate centre */
  for (const [nm, c] of [['W', { kind: 'W', b: 8, d: 8, tf: 0.435, tw: 0.285 }], ['eccentric pole', { kind: 'round', D: 10.75, t: 0.349, x: 1, y: -0.5 }]]) { const p = pole({ column: { ...c, E: E * 1e4 }, plate: { shape: 'circle', D: 24, t: 1.25, E: E * 1e4 } }), r = F.solve(F.build(p), L), ex = c.x || 0, ey = c.y || 0; r.T.forEach((v, i) => near(v, L.P / 8 + (L.Mx + L.P * ey) * p.anchors[i].y / s2 - (L.My - L.P * ex) * p.anchors[i].x / s2, 0.03, nm + ', rod ' + (i + 1))); }
});
test('pole base with 5 rods out of 6 against OpenSees 3.7.1 (same nodes, point springs): elastic and yielded', () => {
  const D = F._.discMesh(24, 1.2, 0.8, (10.75 - 0.349) / 2, [9.5]), at = a => D.xy.reduce((b, p) => Math.hypot(p[0] - a.x, p[1] - a.y) < Math.hypot(b.x - a.x, b.y - a.y) - 1e-12 ? { x: p[0], y: p[1] } : b, { x: 1e9, y: 1e9 }), an = bolts(6, 9.5).filter((_, i) => i !== 4).map(at); near(an[0].x, 9.1391, 1e-3, 'the rods sit on mesh nodes'); near(an[1].y, 7.7383, 1e-3, 'rod 2');
  const S = F.build(pole({ mesh: { xy: D.xy, el: D.el }, anchors: an, column: { kind: 'round', D: 10.75, t: 0.349, H: 18, facets: D.n }, washer: { ro: 1e-4, ri: 0 } })), L = { P: -10, Vx: 5, Vy: 3, Mx: 700, My: 300 };
  const e = F.solve(S, L, { plastic: false }), y = F.solve(S, L); assert.ok(e.converged && y.converged); [-10.463, 19.644, 28.248, -4.862, -42.567].forEach((v, i) => near(e.T[i], v, 0.03, 'elastic, rod ' + (i + 1))); [-10.810, 19.643, 28.597, -5.210, -42.220].forEach((v, i) => near(y.T[i], v, 0.05, 'yielded, rod ' + (i + 1)));
});

test('mesh: convergence of the anchor forces, and a stub that does not match the plate mesh', () => {
  const T = (h, hf, o) => Math.max(...F.solve(F.build(base(1.5, h, { hf, ...o })), { P: -20, Mx: 800, My: 600 }).T), fine = T(1, 0.35);
  rel(T(2, 2), fine, 0.01, '2 in elements'); rel(T(1.67, 0.83), fine, 0.005, 'automatic size'); rel(T(1, 1), fine, 0.005, '1 in elements');
  const off = n => { const xs = lin(-11, 11, n); return T(22 / n, 22 / n, { mesh: grid(xs, xs) }); }, e1 = Math.abs(off(23) / fine - 1), e2 = Math.abs(off(46) / fine - 1); assert.ok(e1 < 0.015 && e2 < 0.6 * e1, `plate lines that miss the walls: ${(100 * e1).toFixed(2)} % at 22/23 in, ${(100 * e2).toFixed(2)} % at 22/46 in`);
});
test('automatic element sizes: the rule, by hand', () => {
  /* anchor 8.5 from the centre, flange centreline at 5.7475, tip at 6.0: distance √(2.5² + 2.7525²) = 3.718; to the plate edge 2.5 (governs).
     hf = min(t, 2.5/3, 22/16) = min(1.5, 0.833, 1.375) = 0.833 ≥ t/2 = 0.75; h = min(2·0.833, 2.2) = 1.667 */
  const a = F.autoMesh(base(1.5, 0)); near(a.g, 2.5, 1e-9, 'g'); near(a.hf, 0.8333333, 1e-6, 'hf'); near(a.h, 1.6666667, 1e-6, 'h'); const b = F.autoMesh(base(1.5, 0), 1); near(b.hf, 0.5555556, 1e-6, 'level 1 = 2/3'); near(F.autoMesh(base(2, 0)).hf, 1, 1e-9, 'not below t/2');
});
test('symmetry: turning the plate 90° or mirroring it turns the results', () => {
  const o = m => Object.assign(m, { h: 1.3, hf: 0.9 }), a = F.solve(F.build(o({ ...base(1.2, 1), plate: { B: 24, N: 18, t: 1.2, Fy: 32.4 }, column: { kind: 'rect', b: 10, d: 6, t: 0.35, x: 2, y: 1, H: 40 }, anchors: sq(10, 7) })), { P: -15, Mx: 500, My: 400 });
  /* 90° counter-clockwise: (x, y) → (−y, x), (Mx, My) → (−My, Mx) */
  const b = F.solve(F.build(o({ ...base(1.2, 1), plate: { B: 18, N: 24, t: 1.2, Fy: 32.4 }, column: { kind: 'rect', b: 6, d: 10, t: 0.35, x: -1, y: 2, H: 40 }, anchors: sq(10, 7).map(p => ({ x: -p.y, y: p.x })) })), { P: -15, Mx: -400, My: 500 });
  a.T.forEach((v, i) => near(v, b.T[i], 1e-4, 'turned, anchor ' + (i + 1))); near(a.epMax, b.epMax, 1e-7, 'strain'); near(a.xc, b.yc, 1e-5, 'bearing centroid');
  const c = F.solve(F.build(o({ ...base(1.2, 1), plate: { B: 24, N: 18, t: 1.2, Fy: 32.4 }, column: { kind: 'rect', b: 10, d: 6, t: 0.35, x: -2, y: 1, H: 40 }, anchors: sq(10, 7).map(p => ({ x: -p.x, y: p.y })) })), { P: -15, Mx: 500, My: -400 }); a.T.forEach((v, i) => near(v, c.T[i], 1e-4, 'mirrored, anchor ' + (i + 1)));
});
test('stub height: a longer stub than the default changes nothing; warping of a W by hand', () => {
  for (const c of [{ ...W12 }, { kind: 'rect', b: 8, d: 8, t: 0.23 }, { kind: 'round', D: 10.75, t: 0.35 }]) { const H = F.stubHeight(c), T = k => F.solve(F.build(base(1.25, 1.6, { hf: 1, column: { ...c, H: k * H } })), { P: -20, Mx: 600, My: 500 }, { plastic: false }), a = T(1), b = T(3); a.T.forEach((v, i) => near(v, b.T[i], 0.001 * Math.max(...b.T), c.kind + ', anchor ' + (i + 1))); rel(a.vmMax, b.vmMax, 0.002, c.kind + ', peak stress'); }
  /* W12X65: h = 11.495, Iy = 2·0.605·12³/12 = 174.24, Cw = 174.24·11.495²/4 = 5755.8, J = (2·12·0.605³ + 11.495·0.39³)/3 = 1.9989, a = √(2.6·5755.8/1.9989) = 86.53 */
  near(F.stubHeight({ ...W12 }), 173.05, 0.05, 'W12X65: 2a'); near(F.stubHeight({ kind: 'rect', b: 6, d: 9, t: 0.36 }), 1.5 * 9 * 5, 1e-9, 'tube: 1.5·D·√(D/t)');
});
test('plastic redistribution raises the largest anchor force; proportional below first yield', () => {
  const S = F.build(base(1, 1.6, { hf: 1 })), L = f => ({ P: -20 * f, Mx: 1200 * f }), e = F.solve(S, L(1), { plastic: false }), p = F.solve(S, L(1)), q = F.solve(S, L(0.2)); assert.ok(p.T[2] > 1.03 * e.T[2], `${p.T[2]} > ${e.T[2]}`); near(q.T[2], 0.2 * e.T[2], 1e-5, 'elastic: proportional'); assert.ok(q.epMax === 0 && q.lambdaY > 1); rel(p.lambdaY, 32.4 / e.vmMax, 1e-9, 'λ_y = Fy/σ_max'); assert.ok(p.steps > 4);
  /* smaller load steps give the same answer */
  const r = F.solve(S, L(1), { maxStep: 0.03 }); rel(r.T[2], p.T[2], 0.002, 'step size'); rel(r.epMax, p.epMax, 0.02, 'strain, step size');
});
test('no equilibrium is reported, never a result: anchors on one line, nothing to bear on; collapse of a thin plate', () => {
  const m = base(1.5, 1.6, { Kc: 0, anchorMode: 'both', anchors: [{ x: -8, y: 0 }, { x: 8, y: 0 }] }), r = F.solve(F.build(m), { P: 10, Mx: 100 }); assert.equal(r.converged, false); assert.ok(r.reason.length > 10);
  const s = F.solve(F.build(base(0.375, 1.6, { hf: 1 })), { P: -20, Mx: 1200 }); assert.ok(!s.converged && s.lambda < 0.7 && /too thin/.test(s.reason), `0.375 in plate: converged ${s.converged}, ${s.reason}`);
  assert.throws(() => F.build(base(1.5, 1, { anchors: [{ x: 14, y: 0 }] })), /off the plate/); assert.throws(() => F.build(base(1.5, 1, { column: { ...W12, x: 8 } })), /beyond the plate/);
});
test('run(): every load on one automatic mesh, the governing one checked on a coarser and a finer mesh, refinement up to the limit', () => {
  const m = base(1, 0); delete m.h; const loads = [{ name: 'a', P: -20, Mx: 500 }, { name: 'b', P: -20, Mx: 1200 }, { name: 'c', P: -50 }], seen = [], r = F.run({ model: m, loads }, (at, n, name) => seen.push([at, n, name]));
  assert.ok(r.ok && r.mesh.auto && r.mesh.level === 0 && r.results.length === 3); assert.equal(r.check.name, 'b'); assert.equal(r.check.by, 'T'); assert.deepEqual(seen.map(s => s[2]), ['a', 'b', 'c', 'b', 'b']); assert.deepEqual(seen.map(s => s[0]), [0, 1, 2, 3, 4]);
  near(r.mesh.hf, 0.8333333, 1e-6, 'the automatic size'); near(r.check.fine.hf, r.mesh.hf / 1.5, 1e-9, 'finer'); near(r.check.coarse.hf, r.mesh.hf * 1.5, 1e-9, 'coarser');
  near(r.check.change, Math.abs(r.check.fine.T - r.check.used.T) / r.check.fine.T, 1e-12, 'change'); assert.ok(r.check.ok && r.check.change < 0.05); const s = F.solve(F.build({ ...m, h: r.mesh.h, hf: r.mesh.hf }), loads[1]); near(r.results[1].T[2], s.T[2], 1e-9, 'the same as solve()');
  /* a limit the first mesh cannot meet: refined and every load solved again, at most maxLevel times; an entered size is never refined */
  const q = F.run({ model: m, loads: loads.slice(1, 2), limit: 1e-4, maxLevel: 1, fields: false }); assert.ok(q.mesh.level === 1 && !q.check.ok); near(q.mesh.hf, 0.5555556, 1e-6, 'refined size'); near(q.check.coarse.T, Math.max(...r.results[1].T), 1e-9, 'the coarser mesh of level 1 is the first one');
  const e = F.run({ model: m, loads: loads.slice(1, 2), mesh: { hf: 1.2 }, limit: 1e-4, fields: false }); assert.ok(!e.mesh.auto && e.mesh.level === 0 && e.mesh.hf === 1.2 && !e.check.ok);
  /* no anchor in tension: judged on the bearing pressure; a load without equilibrium: not ok, no mesh check */
  const c = F.run({ model: { ...base(3, 0), anchors: sq(7, 7) }, loads: [{ name: 'c', P: -200 }] }); assert.ok(c.ok && Math.max(...c.results[0].T) < 1e-6 && c.check.by === 'smax'); const z = F.run({ model: { ...base(0.375, 0) }, loads: loads.slice(1, 2) }); assert.ok(!z.ok && z.check === null && !z.results[0].converged);
});
test('washer ring near the edge of the plate: cut down to the edge distance, the resultant stays on the anchor', () => {
  const m = base(1.5, 1.1, { anchors: sq(10.2, 8.5), washer: { ro: 1.5, ri: 0.9 }, Kc: 0, anchorMode: 'both' }), r = F.solve(F.build(m), { P: 40, Mx: 300, My: 200 }); near(r.T.reduce((s, t) => s + t, 0), 40, 1e-5, 'ΣT'); near(r.eq.Mx, 0, 1e-4, 'ΣMx'); near(r.eq.My, 0, 1e-4, 'ΣMy');
  const S = F.build(m), a = S.anchors[0]; let x = 0, y = 0; a.nodes.forEach((n, i) => { x += a.f[i] * S.mesh.xy[n][0]; y += a.f[i] * S.mesh.xy[n][1]; }); near(x, -10.2, 1e-6, 'x of the ring'); near(y, -8.5, 1e-6, 'y of the ring');
});
test('workerSource(): a worker that evaluates it gets the same solver', () => {
  const self = {}; new Function('self', F.workerSource())(self); const L = { P: -20, Mx: 1200 }, a = F.solve(F.build(base(1.5, 2)), L), b = self.SharedPlateFea.solve(self.SharedPlateFea.build(base(1.5, 2)), L); assert.deepEqual(Array.from(a.T), Array.from(b.T));
});
