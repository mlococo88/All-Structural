// Pile Designer.html, PDNP (2026-12-22): optional neutral plane and drag load of a driven H-pile, AASHTO LRFD 10th Ed. Arts. 3.11.8, 10.7.1.6.2,
// C10.7.2.3.1 and 10.7.3.7 (gamma_DR 1.10 structural, 0.00 geotechnical, Table 3.4.1-1 note), and its effect on the structural check and on the
// required driving resistance (CTDOT rule, BDM 02/24: factored load / phi + scour + downdrag). Hand case, an independent bisection on thin
// strips, and: off by default, nothing changes. The page's main script runs in a vm context as in pile-soft-surface.test.mjs.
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
  vm.runInContext(lines.slice(a, b).join('\n') + '\n;globalThis.__pd = { computeAll, hpNeutralPlane, hpNPLines, hpNPNotes, DEFAULT_INPUTS };', ctx, { filename: FILE });
  return ctx.__pd;
}
const P = loadPage();
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`);
const clay = (top, Su, gamma) => ({ topDepth: top, type: 'clay', staticType: 'clay', Su, alpha: 0.8, su: Su * 1000, gamma, eps50: 0.01, k: 100, kh: 150, nh: 60, phi: 0 });
const sand = (top, N60, gamma) => ({ topDepth: top, type: 'sand', staticType: 'sand', N60, gamma, phi: 30, k: 60, nh: 60, kh: 150, su: 0, eps50: 0.02 });
// HP14x117 (14.2 x 14.9 in, p = 4.85 ft, A_p = 1.4693 ft2), toe 60 ft; clay 0-30 ft (S_u 0.5 ksf, alpha 0.8: q_s 0.40 ksf) over sand (N1,60 = 30: q_s 0.60 ksf)
const base = { pileType: 'hpile', hpD: 14.2, hpBf: 14.9, hpTf: 0.805, hpTw: 0.805, hpAxis: 'strong', solverLembed: 60, solverFree: 0, STL: 250, Tu: 0, loadCases: [], hpSptBasis: 'N160', groupEnable: false,
  soilLayers: [clay(0, 0.5, 50), sand(30, 30, 60)] };
const run = o => P.computeAll(JSON.parse(JSON.stringify({ ...P.DEFAULT_INPUTS, ...base, ...o })));
const p = 2 * (14.2 + 14.9) / 12, Ap = 14.2 * 14.9 / 144;

test('hand case: Q_d 120 kip, 30 % of the tip mobilized -> neutral plane 32.56 ft, DR 65.6 kip', () => {
  const n = run({ hpNP: 'show', hpNPQd: 120, hpNPTip: 30 }).hpileGeo.np;
  near(n.Rs, p * (0.4 * 30 + 0.6 * 30), 1e-9, 'R_s = 4.85(12 + 18) = 145.5'); near(n.Rp, 8 * 30 * Ap, 1e-9, 'R_p = q_L A_p = 240(1.4693) = 352.6'); near(n.Rt, 0.3 * 240 * Ap, 1e-9, 'R_t = 105.8');
  const S = (145.5 + 0.3 * 240 * Ap - 120) / 2; near(n.Sreq, S, 1e-9, '(145.5 + 105.8 - 120)/2 = 65.65'); near(n.z, 30 + (S - 4.85 * 12) / (4.85 * 0.6), 1e-9, 'z = 30 + (65.65 - 58.2)/2.91 = 32.56'); near(n.z, 32.558, 1e-3, 'z');
  near(n.DR, S, 1e-9, 'DR'); near(n.Q, 120 + S, 1e-9, 'Q_NP'); near(n.Q, n.Rbelow, 1e-9, 'load = resistance at the neutral plane'); assert.equal(n.layer, 2);
  // independent: bisection on 0.001 ft strips
  let lo = 0, hi = 60; const q = z => z < 30 ? 0.4 : 0.6, sum = (a, b) => { let s = 0; const m = Math.max(1, Math.round((b - a) / 0.001)), h = (b - a) / m; for (let i = 0; i < m; i++) s += q(a + (i + 0.5) * h) * p * h; return s; };
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (120 + sum(0, m) < sum(m, 60) + 0.3 * 240 * Ap) lo = m; else hi = m; } near(n.z, lo, 0.002, 'bisection');
});

test('limits: full tip -> toe; settling soil; toe that cannot move; load above the resistance; bias; missing strength', () => {
  const np = o => run({ hpNP: 'show', hpNPQd: 120, ...o }).hpileGeo.np;
  near(np({}).z, 60, 1e-9, 'tip 100 % (default): neutral plane at the toe, the largest DR'); near(np({}).DR, 145.5, 1e-9, 'DR = R_s');
  const s = np({ hpNPzS: 25 }); near(s.z, 25, 1e-9, 'not below the settling soil'); near(s.DR, 4.85 * 0.4 * 25, 1e-9, 'DR'); assert.equal(s.limited, true);
  const r = np({ hpNPzS: 30, hpNPTip: 0, hpNPRigid: true }); near(r.z, 30, 1e-9, 'rigid toe: bottom of the settling soil'); near(r.DR, 58.2, 1e-9, 'DR');
  const o = np({ hpNPQd: 600 }); assert.equal(o.over, true); near(o.z, 0, 1e-9, 'no neutral plane'); near(o.DR, 0, 1e-9, 'DR 0');
  near(np({ hpNPBias: 1.2 }).DR, 1.2 * 145.5, 1e-9, 'bias'); assert.ok(np({ hpNPQd: 60, hpNPTip: 30 }).DR > np({ hpNPQd: 120, hpNPTip: 30 }).DR, 'a smaller permanent load: larger DR');
  assert.deepEqual(JSON.parse(JSON.stringify(np({ soilLayers: [sand(0, 0, 50), sand(30, 30, 60)] }).zero)), [1]);
  near(np({ hpNPTip: 30, scourDepth: 10 }).DR, np({ hpNPTip: 30 }).DR, 1e-9, 'all soil present: scour does not lower DR');
});

test('"use": DR in the structural check, R_dd under the CTDOT rule only; "show": neither', () => {
  const o = { hpNPQd: 120, hpNPTip: 30, hpResMethod: 'dyn_qc' }, S = (145.5 + 0.3 * 240 * Ap - 120) / 2;
  const u = run({ ...o, hpNP: 'use', hpDR: 10 }), d = u.hpileStruct.drag; near(d.DR, S, 1e-9, 'computed DR, not the typed 10'); near(d.Pu, 250 + 1.10 * S, 1e-9, 'STL + 1.10 DR = 322.2'); near(d.Pu, 322.2, 0.05, 'P_u'); assert.equal(d.pass, true);
  near(u.hpileGeo.drv.Rndr, 250 / 0.65, 1e-9, 'AASHTO rule: R_ndr without a drag term (10.7.3.7)'); near(u.hpileGeo.phiRn_comp, run({}).hpileGeo.phiRn_comp, 1e-12, 'geotechnical strength unchanged');
  const c = run({ ...o, hpNP: 'use', hpDriveOwner: 'ctdot', hpRsDD: 5 }); near(c.hpileGeo.drv.Rdd, S, 1e-9, 'CTDOT: computed'); near(c.hpileGeo.drv.Rndr, 250 / 0.65 + S, 1e-9, 'R_ndr = 384.6 + 65.6 = 450.3');
  const cs = run({ ...o, hpNP: 'use', hpDriveOwner: 'ctdot', scourDepth: 10 }).hpileGeo; near(cs.drv.Rdd, S - 4.85 * 0.4 * 10, 1e-9, 'the scoured part is in the scour term'); near(cs.drv.Rndr, 250 / 0.65 + S, 1e-9, 'counted once');
  const w = run({ ...o, hpNP: 'show', hpDR: 10, hpDriveOwner: 'ctdot', hpRsDD: 5 }); near(w.hpileStruct.drag.DR, 10, 1e-12, 'show: the typed DR'); near(w.hpileGeo.drv.Rdd, 5, 1e-12, 'show: the typed R_dd');
  const w2 = run({ ...o, hpNP: 'use', STL: 1100 }).hpileStruct.drag; assert.equal(w2.pass, w2.phiPo >= 1100 + 1.1 * S);
});

test('group: the perimeter shear per pile when greater (C3.11.8)', () => {
  const r = run({ hpNP: 'use', hpNPQd: 120, hpNPTip: 30, groupEnable: true, groupNrows: 3, groupNcols: 3, groupSpacingIn: 48 }), n = r.hpileGeo.np, X = (96 + 14.9) / 12;
  near(n.grp.DR, 4 * X * (0.5 * 30 + 0.6 * (n.z - 30)) / 9, 1e-9, '36.97(15 + 1.53)/9 = 67.9'); assert.ok(n.grp.DR > n.DR); near(r.hpileStruct.drag.DR, n.grp.DR, 1e-12, 'greater used');
});

test('off (default): no field written, same results as without the option; the lines end on the values used', () => {
  for (const k of ['hpNP', 'hpNPQd', 'hpNPTip', 'hpNPzS', 'hpNPBias', 'hpNPRigid']) assert.ok(!(k in P.DEFAULT_INPUTS), k);
  const J = r => JSON.stringify(r, (k, v) => typeof v === 'number' && !isFinite(v) ? String(v) : v);
  assert.equal(J(run({})), J(run({ hpNP: 'off', hpNPQd: 120 }))); assert.equal(run({}).hpileGeo.np, undefined);
  const T = P.hpNPLines(run({ hpNP: 'use', hpNPQd: 120, hpNPTip: 30 }).hpileGeo.np).join('\n'); assert.match(T, /\(145\.5 \+ 105\.8 − 120\.0\)\/2 = 65\.6 kip → z = 32\.56 ft/); assert.match(T, /4\.850 × \(0\.400 × 30\.00 \+ 0\.600 × 2\.56\) = 65\.6 kip/);
});
