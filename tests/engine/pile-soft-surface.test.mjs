// Pile Designer.html, PDSS (engineer decision 2026-12-08): the "soft surface soil" test of the group efficiency
// (AASHTO LRFD 10th Ed. Art. 10.7.3.9, hpGroupAashto): cohesive S_u < 0.50 ksf (kept) OR a cohesionless surface layer with an
// entered N60 < 4 (very loose, Terzaghi & Peck as tabulated in FHWA GEC 5). Pins the fix log's check case (fixlog/Pile Designer.md, PDSS).
// The page's main inline script is run in a vm context (React, three, Plotly and the DOM stubbed: computeAll needs none of them),
// with shared/steps.js loaded first (harness loadShared) so the worked step (hpSoftStep) can be rendered as text.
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
  const ctx = loadShared('steps.js');   // SharedSteps first (recorded: tex.test.mjs parses the worked step's TeX)
  Object.assign(ctx, { setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, React, ReactDOM: any(), THREE: any(), Plotly: any(),
    document: any(), navigator: { userAgent: '' }, addEventListener() {}, removeEventListener() {}, location: { href: 'file:///x', search: '', hash: '' },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } });
  vm.runInContext(lines.slice(a, b).join('\n') + '\n;globalThis.__pd = { computeAll, hpGroupAashto, hpSoftStep, hpSurfSoftText, DEFAULT_INPUTS, HP_SOFT_N60, HP_SOFT_SU_KSF };', ctx, { filename: FILE });
  return ctx.__pd;
}
const P = loadPage();
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`);
const clay = (top, Su) => ({ topDepth: top, type: 'clay', staticType: 'clay', Su, alpha: 0.8, su: Su * 1000, gamma: 115, eps50: 0.01, k: 100, kh: 150, nh: 60, phi: 0 });
const sand = (top, N60, st = 'sand') => ({ topDepth: top, type: 'sand', staticType: st, N60, gamma: 115, phi: 30, k: 60, nh: 60, kh: 150, su: 0, eps50: 0.02 });
// The check case: default H-pile (HP 13.83 x 14.7, embedded Z = 30 ft), 3 x 3 group at s = 3B, cap NOT in firm contact, STL = 30 kip,
// sand 0-8 ft (N60 as given) over clay S_u = 1.0 ksf (8-30 ft): cohesive profile (22 ft clay vs 8 ft sand).
const run = (N, extra) => P.computeAll(JSON.parse(JSON.stringify(Object.assign({}, P.DEFAULT_INPUTS, { pileType: 'hpile', groupEnable: true, hpCapContact: false,
  groupSpacingDia: 3, STL: 30, soilLayers: [sand(0, N), clay(8, 1.0)] }, extra || {}))));

test('PDSS check case: surface sand N60 = 3 over clay, cap not in contact -> soft, eta = 0.70, group 313.2 -> 219.3 kip', () => {
  assert.equal(P.HP_SOFT_N60, 4); assert.equal(P.HP_SOFT_SU_KSF, 0.50);
  const r = run(3), g = r.group, a = g.aashto;
  near(a.Z, 30, 1e-9, 'Z'); near(a.hClay, 22, 1e-9, 'clay'); near(a.hCoh, 8, 1e-9, 'sand'); assert.equal(a.cohesive, true);
  assert.equal(a.surfClay, false); assert.equal(a.surfN, 3); assert.equal(a.surfaceSoft, true); assert.equal(a.contactEff, false);
  near(g.s_dia, 3, 1e-9, 's/B');
  near(a.eta, 0.65 + 0.35 * (3 - 2.5) / 3.5, 1e-12, 'eta = 0.65 + 0.35(3 - 2.5)/3.5 = 0.70');
  assert.equal(a.etaCase, 'cohesive, cap not in contact, soft surface soil');
  near(g.phiRn_single, 34.8048, 5e-4, 'phi R_n single (Module 01)');
  near(g.phiPn_geo_group, 0.70 * g.phiRn_single, 1e-9, 'eta phi R_n'); near(g.phiPn_geo_group, 24.3634, 5e-4, 'eta phi R_n = 24.36 kip');
  near(g.phiEtaSum, 219.2704, 5e-4, 'eta 9 phi R_n'); near(g.phiBlock, 849.8254, 5e-4, 'phi_g R_g (does not govern)');
  near(g.phiGroupBond, 219.2704, 5e-4, 'group = min'); assert.equal(g.blockGoverns, false);
  assert.equal(g.geoGroup_pass, false, '30 > 24.36'); assert.equal(g.block_pass, false, '270 > 219.27');
  // the worked step: symbolic -> values -> result
  const st = P.hpSoftStep(a); assert.equal(st.sym, 'N_{60}'); assert.equal(st.eq, '< 4'); assert.equal(st.sub, '3 < 4'); assert.equal(st.value, 'soft (very loose)');
  assert.match(P.hpSurfSoftText(a), /N60 = 3 < 4 → soft \(very loose\)/);
});

test('PDSS check case, before the change (pinned): the same profile was "not soft", eta = 1.0, group 313.2 kip, both checks pass', () => {
  // Before PDSS a cohesionless surface layer was never soft; the cap-contact flag then makes no difference. Reproduced with the cap in
  // firm contact (eta = 1.0 by either rule): every resistance equals the pre-change values recorded in the fix log.
  const g = run(3, { hpCapContact: true }).group;
  assert.equal(g.aashto.contactEff, true); assert.equal(g.eta, 1);
  near(g.phiPn_geo_group, 34.8048, 5e-4, 'phi R_n'); near(g.phiEtaSum, 313.2434, 5e-4, '9 phi R_n'); near(g.phiGroupBond, 313.2434, 5e-4, 'group');
  assert.equal(g.geoGroup_pass, true); assert.equal(g.block_pass, true);
});

test('PDSS: N60 = 6 (and 4) -> not soft, eta = 1.0, no change', () => {
  for (const N of [6, 4]) {
    const g = run(N).group, a = g.aashto;
    assert.equal(a.surfaceSoft, false, 'N60 ' + N); assert.equal(a.contactEff, true); assert.equal(g.eta, 1);
    assert.equal(a.etaCase, 'cohesive, cap not in contact, surface soil not soft');
    if (N === 6) { near(g.phiRn_single, 35.8716, 5e-4, 'phi R_n'); near(g.phiGroupBond, 322.8447, 5e-4, 'group'); assert.equal(g.block_pass, true);
      const st = P.hpSoftStep(a); assert.equal(st.sub, '6 \\ge 4'); assert.equal(st.value, 'not soft'); }
  }
});

test('PDSS: what is not changed (clay rule kept; no N60 entered; cohesionless profile; cap in contact; micropile default)', () => {
  const ga = (layers, cap = false) => P.hpGroupAashto({ layers, zTop: 0, zToe: 30, s_dia: 3, capContact: cap });
  let a = ga([clay(0, 0.30), clay(8, 1.0)]); assert.equal(a.surfaceSoft, true); near(a.eta, 0.70, 1e-12, 'soft clay');
  assert.equal(P.hpSoftStep(a).sub, '0.30 < 0.50');
  a = ga([clay(0, 0.50), clay(8, 1.0)]); assert.equal(a.surfaceSoft, false); assert.equal(a.eta, 1);
  for (const N of [undefined, null, 0]) { a = ga([sand(0, N), clay(8, 1.0)]); assert.equal(a.surfN, null); assert.equal(a.surfaceSoft, false); assert.equal(a.eta, 1); }
  a = ga([sand(0, 2, 'silt'), clay(8, 1.0)]); assert.equal(a.surfaceSoft, true, 'nonplastic silt N60 = 2'); near(a.eta, 0.70, 1e-12, 'silt');
  a = ga([sand(0, 3), sand(8, 25)]); assert.equal(a.cohesive, false); assert.equal(a.eta, 1, 'cohesionless profile: eta = 1.0 whatever the surface');
  a = ga([sand(0, 3), clay(8, 1.0)], true); assert.equal(a.eta, 1, 'cap in firm contact');
  const m = P.computeAll(JSON.parse(JSON.stringify(Object.assign({}, P.DEFAULT_INPUTS, { groupEnable: true, hpCapContact: false })))).group;
  assert.equal(m.aashto.surfaceSoft, false); assert.equal(m.eta, 1);
});
