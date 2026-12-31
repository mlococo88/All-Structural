// Pile Designer.html, PDSP (2026-12-31): the faster bookkeeping of the p-y solver gives the same numbers, bit for bit.
//   pyDense passes over the rows that are zero in the column (and takes the band from the caller): against the plain elimination with partial
//   pivoting, on systems shaped as the finite-difference systems and on full ones; reesePuTheory with the angle terms kept: against the
//   formula written out; iabNonlinearSolve keeps its last results: the same as a new solve, another one when an input of the solve changes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test, ROOT, loadShared } from './harness.mjs';

const FILE = path.join(ROOT, 'Pile Designer.html');
const NAMES = ['pyDense', 'reesePuTheory', 'iabNonlinearSolve', 'iabNonlinearSolveRun', 'iabLayeredSoilAt', 'IAB_SECTIONS', 'MASSDOT_IAB', 'solvePyPile', 'fmt', 'latFmt'];
function loadPage() {
  const lines = fs.readFileSync(FILE, 'utf8').split('\n');
  let a = -1; for (let j = 0; j < lines.length - 1; j++) if (lines[j].trim() === 'const {' && lines[j + 1].trim() === 'useState,') { a = j; break; }
  assert.ok(a > 0, 'main script found'); let b = a; while (!/^\s*<\/script>/.test(lines[b])) b++;
  const any = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? (() => '') : any(), apply: () => any(), construct: () => any() });
  const React = new Proxy({ createContext: v => ({ Provider: 'P', _v: v }), createElement: () => null, memo: f => f, forwardRef: f => f }, { get: (t, k) => k in t ? t[k] : any() });
  const ctx = loadShared('steps.js');
  Object.assign(ctx, { setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, React, ReactDOM: any(), THREE: any(), Plotly: any(), document: any(), navigator: { userAgent: '' }, addEventListener() {}, removeEventListener() {},
    location: { href: 'file:///x', search: '', hash: '' }, matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: { getItem: () => null, setItem() {}, removeItem() {} } });
  vm.runInContext(lines.slice(a, b).join('\n') + `\n;globalThis.__pd = { ${NAMES.join(', ')} };`, ctx, { filename: FILE });
  return ctx.__pd;
}
const P = loadPage(), same = (x, y, m) => { assert.equal(x.length, y.length, m); for (let i = 0; i < x.length; i++) assert.ok(Object.is(x[i], y[i]) || (x[i] === 0 && y[i] === 0), `${m}: [${i}] ${x[i]} vs ${y[i]}`); };
let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

/* the plain elimination: every row and column */
function plainSolve(A, b) {
  const n = b.length;
  for (let col = 0; col < n; col++) {
    let piv = col, mx = Math.abs(A[col][col]); for (let r = col + 1; r < n; r++) if (Math.abs(A[r][col]) > mx) { mx = Math.abs(A[r][col]); piv = r; }
    if (piv !== col) { [A[piv], A[col]] = [A[col], A[piv]]; [b[piv], b[col]] = [b[col], b[piv]]; }
    for (let r = col + 1; r < n; r++) { const f = A[r][col] / A[col][col]; if (f === 0) continue; for (let c = col; c < n; c++) A[r][c] -= f * A[col][c]; b[r] -= f * b[col]; }
  }
  const x = new Array(n).fill(0); for (let r = n - 1; r >= 0; r--) { let s = b[r]; for (let c = r + 1; c < n; c++) s -= A[r][c] * x[c]; x[r] = s / A[r][r]; }
  return x;
}
const copy = A => A.map(r => Float64Array.from(r));

test('pyDense: bit for bit the plain elimination, on 40 systems shaped as the pile\'s (band rows first, then four end rows) and 10 full ones', () => {
  for (let k = 0; k < 40; k++) {
    const n = 20 + Math.floor(rnd() * 60), N = n + 5, A = Array.from({ length: N }, () => new Array(N).fill(0)), b = [], fixed = k % 2;
    for (let i = 0; i <= n; i++) { for (let j = 0; j < 5; j++) A[i][i + j] = [1, -4, 6 + 10 ** (rnd() * 6 - 3), -4, 1][j] * (1 + 0.3 * rnd()); b.push(0); }
    const E = [[1, fixed ? [-1, 0, 1] : [1, -2, 1]], [0, [-1, 2, 0, -2, 1]], [n + 1, [1, -2, 1]], [n, [-1, 2, 0, -2, 1]]]; E.forEach(([c0, v], q) => { v.forEach((x, j) => { A[n + 1 + q][c0 + j] = x * (1 + 0.1 * rnd()); }); b.push(q < 2 ? rnd() * 100 : 0); });
    const beg = Int32Array.from({ length: N }, (q, r) => r <= n ? r : [1, 0, n + 1, n][r - n - 1]), end = Int32Array.from({ length: N }, (q, r) => r <= n ? r + 4 : [3, 4, n + 3, n + 4][r - n - 1]);
    const want = plainSolve(copy(A), b.slice()); same(P.pyDense(copy(A), b.slice()), want, `system ${k}`); same(P.pyDense(copy(A), b.slice(), { beg, end }), want, `system ${k}, band given`);
  }
  for (let k = 0; k < 10; k++) { const n = 12, A = Array.from({ length: n }, () => Array.from({ length: n }, () => rnd() - 0.5)), b = Array.from({ length: n }, rnd); same(P.pyDense(copy(A), b.slice()), plainSolve(copy(A), b.slice()), `full ${k}`); }
  assert.throws(() => P.pyDense([[0, 1], [0, 2]], [1, 1]), /Singular/);
});

test('reesePuTheory: the formula written out (wedge and flow), phi 28 to 42', () => {
  for (let phi = 28; phi <= 42; phi += 0.7) for (const ze of [0.5, 12, 60, 240, 600]) {
    const gamma = 120 / 1728, D = 12, rad = phi * Math.PI / 180, al = rad / 2, be = Math.PI / 4 + rad / 2, K0 = 0.4, Ka = Math.pow(Math.tan(Math.PI / 4 - rad / 2), 2), tb = Math.tan(be), tm = Math.tan(be - rad);
    const ps = gamma * ze * ((K0 * ze * Math.tan(rad) * Math.sin(be)) / (tm * Math.cos(al)) + (tb / tm) * (D + ze * tb * Math.tan(al)) + K0 * ze * tb * (Math.tan(rad) * Math.sin(be) - Math.tan(al))) - Ka * D * gamma * ze;
    const pd = Ka * D * gamma * ze * (Math.pow(tb, 8) - 1) + K0 * D * gamma * ze * Math.tan(rad) * Math.pow(tb, 4);
    for (let q = 0; q < 2; q++) assert.equal(P.reesePuTheory(ze, { phi, gamma, D }), Math.max(Math.min(ps, pd), 0), `phi ${phi}, z ${ze}`);
  }
});

test('iabNonlinearSolve: a kept result is that of a new solve; another load, displacement or soil is solved', () => {
  const s = P.IAB_SECTIONS.HP10X57, soil = P.MASSDOT_IAB.soils[0], L = phi => P.iabLayeredSoilAt({ soilLayers: [{ topDepth: 0, type: 'sand', gamma: 120, phi, k: 90 }, { topDepth: 10, type: 'clay', gamma: 110, su: 1000, eps50: 0.01 }] }, s.d, 0).soilAt;
  const q = (phi, P0, d) => ({ sect: s, soil, deltaT_in: d, pileLen_ft: 40, scour_ft: 0, axial_kip: P0, soilAtOverride: L(phi), Ipile: s.Iy, Dpy: s.d }), J = x => JSON.stringify(x);
  const a = P.iabNonlinearSolve(q(34, 150, 0.5)); assert.ok(a.ok); assert.equal(P.iabNonlinearSolve(q(34, 150, 0.5)), a, 'kept (new soil objects, same values)'); assert.equal(J(P.iabNonlinearSolveRun(q(34, 150, 0.5))), J(a));
  for (const o of [q(35, 150, 0.5), q(34, 151, 0.5), q(34, 150, 0.6), { ...q(34, 150, 0.5), scour_ft: 2 }, { ...q(34, 150, 0.5), pileLen_ft: 45 }, { ...q(34, 150, 0.5), Ipile: s.Ix }]) { const r = P.iabNonlinearSolve(o); assert.notEqual(r, a); assert.equal(J(r), J(P.iabNonlinearSolveRun(o))); }
  assert.equal(a.sweep.length, 12); assert.equal(a.sweep, a.sweep, 'the pushover curve is solved once'); assert.ok(J(a).includes('"sweep":[{'));
});

test('fmt / latFmt: the text of toLocaleString', () => {
  for (const x of [0, 0.5, -0.0049, 1234.567, 999999.4, -56.5, 0.0012, 86]) for (const d of [0, 1, 2, 3]) { const t = x.toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d }); assert.equal(P.fmt(x, d), t); const r = Number(x.toFixed(d)); assert.equal(P.latFmt(x, d), (r === 0 ? 0 : r).toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d })); }
  assert.equal(P.fmt(null), '\u2014'); assert.equal(P.fmt(Infinity), '\u221e'); assert.equal(P.fmt(1.2e6), (1200000).toLocaleString());
});
