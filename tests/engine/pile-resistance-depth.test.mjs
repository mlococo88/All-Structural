// Pile Designer.html, PDRD (2026-12-22, display only): the resistance-against-depth figure. Its values at the modelled toe are Module 01's, and at
// any other depth those of a pile modelled with its toe there (N60 and N1,60 bases, scour, small group, Extreme Event factors); nothing else changes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test, ROOT, loadShared } from './harness.mjs';

const FILE = path.join(ROOT, 'Pile Designer.html');
function loadPage() {
  const lines = fs.readFileSync(FILE, 'utf8').split('\n');
  let a = -1;
  for (let j = 0; j < lines.length - 1; j++) if (lines[j].trim() === 'const {' && lines[j + 1].trim() === 'useState,') { a = j; break; }
  assert.ok(a > 0, 'main script found');
  let b = a; while (!/^\s*<\/script>/.test(lines[b])) b++;
  const any = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? (() => '') : any(), apply: () => any(), construct: () => any() });
  const store = {};
  const React = new Proxy({ useState: v => [typeof v === 'function' ? v() : v, () => {}], useEffect() {}, useLayoutEffect() {}, useRef: v => ({ current: v }),
    useMemo: f => f(), useCallback: f => f, useReducer: (r, v) => [v, () => {}], createElement: () => null, Fragment: 'F', forwardRef: f => f, memo: f => f,
    createContext: v => ({ Provider: 'P', _v: v }), useContext: c => c && c._v }, { get: (t, k) => k in t ? t[k] : any() });
  const ctx = loadShared('steps.js');
  Object.assign(ctx, { setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, React, ReactDOM: any(), THREE: any(), Plotly: any(),
    document: any(), navigator: { userAgent: '' }, addEventListener() {}, removeEventListener() {}, location: { href: 'file:///x', search: '', hash: '' },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } });
  vm.runInContext(lines.slice(a, b).join('\n') + '\n;globalThis.__pd = { computeAll, hpResVsDepth, DEFAULT_INPUTS };', ctx, { filename: FILE });
  return ctx.__pd;
}
const P = loadPage();
const clay = (top, Su, gamma) => ({ topDepth: top, type: 'clay', staticType: 'clay', Su, alpha: 0.8, su: Su * 1000, gamma, eps50: 0.01, k: 100, kh: 150, nh: 60, phi: 0 });
const sand = (top, N60, gamma, st = 'sand') => ({ topDepth: top, type: 'sand', staticType: st, N60, gamma, phi: 30, k: 60, nh: 60, kh: 150, su: 0, eps50: 0.02 });
const inp = o => JSON.parse(JSON.stringify({ ...P.DEFAULT_INPUTS, pileType: 'hpile', hpD: 14.2, hpBf: 14.9, hpTf: 0.805, hpTw: 0.805, solverLembed: 45, solverFree: 0, STL: 200, loadCases: [], soilLayers: [clay(0, 0.5, 110), sand(12, 14, 60, 'silt'), sand(30, 35, 63), clay(50, 2, 65)], ...o }));
test('the figure is Module 01 at every depth', () => {
  for (const [o, x] of [[{}, {}], [{ hpSptBasis: 'N160', scourDepth: 6, hpSmallGroup: true }, {}], [{ solverFree: -4 }, { extremePhi: true }]]) {
    const I = inp(o), g = P.computeAll(I, x).hpileGeo, D = P.hpResVsDepth(I, g), q = D.at(g.toe);
    assert.deepEqual([q.Rs, q.Rp, q.Rn, q.phiRn], [g.Rs_comp, g.Rp, g.Rn_comp, g.phiRn_comp], 'at the modelled toe'); assert.ok(D.pts.some(p => p.z === g.toe));
    for (const z of [20, 29.5, 38, 52.5]) { const h = P.computeAll(inp({ ...o, solverLembed: z }), x).hpileGeo, p = D.pts.find(v => Math.abs(v.z - z) < 1e-9); assert.ok(p, 'point at ' + z);
      for (const [a, b] of [[p.Rs, h.Rs_comp], [p.Rp, h.Rp], [p.Rn, h.Rn_comp], [p.phiRn, h.phiRn_comp]]) assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), `${z} ft: ${a} vs ${b}`); }
    assert.ok(D.pts.every((p, i, a) => !i || (p.z > a[i - 1].z && p.Rs >= a[i - 1].Rs - 1e-6 * p.Rs - (o.hpSptBasis ? 0 : 5))), 'depths in order'); assert.equal(D.zMax, 55);
  }
});
