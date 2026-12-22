// Pile Designer.html, PDHU (2026-12-22): optional uplift check of a driven H-pile group, AASHTO LRFD 10th Ed. Art. 10.7.3.11 (Eqs. 10.7.3.11-1, -2,
// Figs. 10.7.3.11-1, -2; phi_ug 0.50, Table 10.5.5.2.3-1). Hand cases, an independent slice integration of the 1H:4V block, and: off by default,
// nothing changes. The page's main script runs in a vm context as in pile-soft-surface.test.mjs.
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
  vm.runInContext(lines.slice(a, b).join('\n') + '\n;globalThis.__pd = { computeAll, hpGroupUplift, hpGrpUplSteps, hpGrpUplNotes, hpGrpUplLines, DEFAULT_INPUTS };', ctx, { filename: FILE });
  return ctx.__pd;
}
const P = loadPage();
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`);
const clay = (top, Su, gamma) => ({ topDepth: top, type: 'clay', staticType: 'clay', Su, alpha: 0.8, su: Su * 1000, gamma, eps50: 0.01, k: 100, kh: 150, nh: 60, phi: 0 });
const sand = (top, N60, gamma) => ({ topDepth: top, type: 'sand', staticType: 'sand', N60, gamma, phi: 30, k: 60, nh: 60, kh: 150, su: 0, eps50: 0.02 });
// HP14x117 (d 14.2, b_f 14.9 in; B = b_f for the strong axis), 3 x 3 piles at 48 in: X = Y = (96 + 14.9)/12 = 9.2417 ft; toe 40 ft below grade
const base = { pileType: 'hpile', hpD: 14.2, hpBf: 14.9, hpTf: 0.805, hpTw: 0.805, hpAxis: 'strong', solverLembed: 40, solverFree: 0, groupEnable: true, groupNrows: 3, groupNcols: 3, groupSpacingIn: 48, STL: 0, Tu: 25, loadCases: [], hpSptBasis: 'N160' };
const run = o => P.computeAll(JSON.parse(JSON.stringify({ ...P.DEFAULT_INPUTS, ...base, ...o })));
const X = (96 + 14.9) / 12, perim = 2 * (14.2 + 14.9) / 12;

test('sand: the 1H:4V block from the toe, two unit weights (water at 10 ft); block against the sum of the single piles', () => {
  const r = run({ hpGrpUpl: true, soilLayers: [sand(0, 20, 120), sand(10, 20, 60)] }), u = r.group.upl;
  near(u.X, X, 1e-9, 'X'); near(u.Y, X, 1e-9, 'Y'); near(u.Z, 40, 1e-9, 'Z'); assert.equal(u.coh, false); near(u.Xt, X + 20, 1e-9, 'top width X + Z/2');
  // slices 0.001 ft thick, width X + 2 (zToe - z)/4 on each axis (no code shared with the tool)
  let W = 0, V = 0; for (let z = 0.0005; z < 40; z += 0.001) { const A = (X + 2 * (40 - z) / 4) ** 2; V += A * 0.001; W += A * 0.001 * (z < 10 ? 0.120 : 0.060); }
  near(u.Vblk, V, 0.01, 'V'); near(u.Wg, W, 0.01, 'W_g'); near(u.phiBlk, 0.5 * W, 0.01, '0.50 W_g');
  // single pile, N1,60 = 20 as entered: q_s = 20/50 = 0.40 ksf on the box perimeter over 40 ft; phi_up 0.25; n = 9
  near(r.hpileGeo.phiRn_up, 0.25 * 0.40 * perim * 40, 1e-9, 'phi_up R_s'); near(u.phiSum, 9 * 0.25 * 0.40 * perim * 40, 1e-9, 'sum');
  assert.equal(u.blockGoverns, false); near(u.phiR, u.phiSum, 1e-12, 'lesser'); near(u.demand, 225, 1e-9, 'n T_u'); assert.equal(u.pass, false); assert.equal(r.allPass, false);
});

test('clay: side shear + prism weight (Eq. 10.7.3.11-2): soft clay (single piles govern), stiff clay at 30 in (block governs from 6 x 6); group demand entered', () => {
  // S_u 0.30 ksf, alpha 0.8 -> single: 0.25(0.24)(4.85)(40) = 11.64 kip, x 9 = 104.8; block: [4(9.2417)(40)(0.30) + 0.050(9.2417^2)(40)] 0.50 = (443.60 + 170.82)/2 = 307.2
  const r = run({ hpGrpUpl: true, soilLayers: [clay(0, 0.30, 50)] }), u = r.group.upl;
  near(u.Rside, 4 * X * 40 * 0.30, 1e-9, 'side'); near(u.Wg, 0.050 * X * X * 40, 1e-9, 'W_g'); near(u.phiBlk, 0.5 * (4 * X * 40 * 0.30 + 0.050 * X * X * 40), 1e-9, 'block'); near(u.phiSum, 104.76, 0.01, 'sum of the piles');
  assert.equal(u.blockGoverns, false); assert.equal(u.pass, false);
  // close spacing (30 in), 5 x 5 piles, stiff clay: the block governs
  const b = run({ hpGrpUpl: true, groupNrows: 5, groupNcols: 5, groupSpacingIn: 30, hpGrpTu: 700, soilLayers: [clay(0, 2.0, 60)] }), v = b.group.upl, Xb = (120 + 14.9) / 12;
  near(v.phiBlk, 0.5 * (4 * Xb * 40 * 2.0 + 0.060 * Xb * Xb * 40), 1e-9, 'block = 0.50(3597.3 + 303.3) = 1950.3'); near(v.phiSum, 25 * 0.25 * 1.6 * perim * 40, 1e-9, 'sum = 1940.0');
  near(v.demand, 700, 1e-12, 'entered group uplift'); assert.equal(v.byGrp, true); assert.equal(v.pass, true);
  const c = run({ hpGrpUpl: true, groupNrows: 6, groupNcols: 6, groupSpacingIn: 30, hpGrpTu: 700, soilLayers: [clay(0, 2.0, 60)] }).group.upl; assert.equal(c.blockGoverns, true); near(c.phiR, c.phiBlk, 1e-12, 'block governs');
});

test('mixed profile: the lesser of the two blocks; scour, small group, unit-weight choice', () => {
  const m = run({ hpGrpUpl: true, soilLayers: [clay(0, 0.4, 55), sand(18, 25, 60)] }).group.upl;   // 18 ft clay, 22 ft sand: predominantly cohesionless
  assert.equal(m.mixed, true); assert.ok(m.alt && m.Rug_blk <= m.alt.Rug); near(m.Rug_blk, Math.min(m.Rug_blk, m.alt.Rug), 1e-12, 'lesser');
  const coh = 4 * X * 40 * (0.4 * 18 / 40) + X * X * (0.055 * 18 + 0.060 * 22); near(m.Rug_blk, coh, 1e-9, 'cohesive block: S_u,avg over the full Z'); assert.equal(m.coh, true);
  const sc = run({ hpGrpUpl: true, scourDepth: 8, soilLayers: [sand(0, 20, 60)] }).group.upl; near(sc.Z, 32, 1e-9, 'Z below the scour');
  const sg = run({ hpGrpUpl: true, hpSmallGroup: true, soilLayers: [sand(0, 20, 60)] }).group.upl; near(sg.phiUg, 0.40, 1e-12, 'phi_ug x 0.80');
  const sb = run({ hpGrpUpl: true, hpGrpGam: 'sub', soilLayers: [sand(0, 20, 120)] }).group.upl, ef = run({ hpGrpUpl: true, soilLayers: [sand(0, 20, 57.6)] }).group.upl; near(sb.Wg, ef.Wg, 1e-9, 'gamma - 62.4');
});

test('off (default, and every saved project): same results; the note says the check is off; no group or no uplift: nothing', () => {
  assert.ok(!('hpGrpUpl' in P.DEFAULT_INPUTS), 'not written to a project until set');
  const L = [sand(0, 20, 120), sand(10, 20, 60)], off = run({ soilLayers: L }), on = run({ soilLayers: L, hpGrpUpl: true, Tu: 0 });
  assert.equal(off.group.upl, undefined); assert.ok(off.inputNotes.some(t => /Pile group uplift .*10\.7\.3\.11\) is not checked/.test(t)));
  assert.equal(on.group.upl, undefined); assert.ok(!on.inputNotes.some(t => /group uplift/i.test(t)));
  const g1 = run({ soilLayers: L, groupEnable: false }); assert.ok(!g1.inputNotes.some(t => /group uplift/i.test(t)));
});

test('the worked lines end on the values used', () => {
  const g = run({ hpGrpUpl: true, soilLayers: [clay(0, 0.30, 50)] }).group, T = P.hpGrpUplLines(g).join('\n');
  assert.match(T, /= 170\.8 kip/); assert.match(T, /= 443\.6 kip/); assert.match(T, /0\.50 × \(443\.6 \+ 170\.8\) = 307\.2 kip; nφ_up R_s = 9 × 11\.6 = 104\.8 kip/);
  const S = P.hpGrpUplSteps(g, s => s); assert.deepEqual(JSON.parse(JSON.stringify(S.map(x => x.id || x.key || x.sym).length)), 6);
});
