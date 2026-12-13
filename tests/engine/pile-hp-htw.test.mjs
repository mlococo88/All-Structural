// Pile Designer.html, PD-2 (engineer decision 2026-12-13): HP_AISC index 13 is the AISC h/t_w (it held the warping statical
// moment W_no). AASHTO LRFD 10th Ed. Art. 6.9.4.2.1 / Table 6.9.4.2.1-1 (web lambda_r = 1.49 sqrt(E/F_y)) and 6.9.4.2.2 (A_eff).
// Pins the fix log's check cases (fixlog/Pile Designer.md, PD-2): soil-braced pile, F_cr = F_y = 50 ksi, P_n = F_y A_eff.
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
  vm.runInContext(lines.slice(a, b).join('\n') + '\n;globalThis.__pd = { HP_AISC, hpileSection, hpileAeff };', ctx, { filename: FILE });
  return ctx.__pd;
}
const P = loadPage();
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`);
const sec = k => { const T = P.HP_AISC[k]; return P.hpileSection({ d: T[1], bf: T[2], tf: T[3], tw: T[4], Fy: 50, E: 29000, shape: k }); };

// AISC Shapes Database h/t_w of the 22 HP shapes, in the table's order (same as the HP rows of Section Property Calculator.html)
const HTW = { HP8X36: 14.2, HP10X42: 18.9, HP10X57: 13.9, HP12X53: 22.3, HP12X63: 18.9, HP12X74: 16.1, HP12X84: 14.2, HP12X89: 13.6,
  HP14X73: 22.6, HP14X89: 18.5, HP14X102: 16.2, HP14X117: 14.2, HP16X88: 22, HP16X101: 19, HP16X121: 15.9, HP16X141: 13.6, HP16X162: 11.9,
  HP16X183: 10.5, HP18X135: 18.2, HP18X157: 15.6, HP18X181: 13.6, HP18X204: 12.1 };

test('PD-2: HP_AISC index 13 is the AISC h/t_w for all 22 shapes, and no HP shape has a slender web at F_y = 50 ksi', () => {
  assert.deepEqual(Object.keys(P.HP_AISC), Object.keys(HTW));
  for (const k of Object.keys(HTW)) {
    assert.equal(P.HP_AISC[k][13], HTW[k], k);
    const hp = sec(k); assert.equal(hp.tab, k); assert.equal(hp.web_htw, HTW[k], k + ' web_htw');
    const ae = P.hpileAeff(hp, 29000, 50, 50);
    near(ae.web_lr_comp, 1.49 * Math.sqrt(29000 / 50), 1e-12, 'lambda_r');
    assert.equal(ae.webSlender, false, k + ': h/t_w <= 35.88');
  }
  // the same values as Section Property Calculator.html's HP rows (column h/t_w)
  const spc = fs.readFileSync(path.join(ROOT, 'Section Property Calculator.html'), 'utf8');
  for (const k of Object.keys(HTW)) {
    const m = spc.match(new RegExp('\\["' + k + '",([^\\]]*)\\]')); assert.ok(m, k + ' in SPC');
    assert.equal(+m[1].split(',')[20], HTW[k], k + ' SPC h/t_w');
  }
});

test('PD-2 check case HP14X117, F_y = 50, F_cr = F_y: A_eff 27.36 -> 34.40 in^2, P_n 1,368 -> 1,720 kip', () => {
  const hp = sec('HP14X117');
  const after = P.hpileAeff(hp, 29000, 50, 50);
  assert.equal(after.anySlender, false); near(after.Aeff, 34.4, 1e-12, 'A_eff = A_g'); near(50 * after.Aeff, 1720, 1e-9, 'P_n after');
  // before (pinned): web_htw = W_no = 49.9 > 35.88 -> slender web, h = 49.9 x 0.805 = 40.17 in
  const before = P.hpileAeff(Object.assign({}, hp, { web_htw: 49.9 }), 29000, 50, 50);
  assert.equal(before.webSlender, true); near(before.hW, 40.1695, 1e-9, 'h before');
  near(before.Aeff, 27.36, 0.005, 'A_eff before'); near(50 * before.Aeff, 1368, 0.25, 'P_n before');
});

test('PD-2 largest change HP18X204: A_eff 14.47 -> 60.20 in^2, P_n 724 -> 3,010 kip (+316 %)', () => {
  const hp = sec('HP18X204');
  const after = P.hpileAeff(hp, 29000, 50, 50);
  assert.equal(after.anySlender, false); near(50 * after.Aeff, 3010, 1e-9, 'P_n after');
  const before = P.hpileAeff(Object.assign({}, hp, { web_htw: 77.7 }), 29000, 50, 50);
  assert.equal(before.webSlender, true); near(before.Aeff, 14.47, 0.005, 'A_eff before'); near(50 * before.Aeff, 723.6, 0.3, 'P_n before');
});

test('PD-2 HP14X73 (slender flange stays): A_eff 18.56 -> 20.88 in^2, P_n 928 -> 1,044 kip', () => {
  const hp = sec('HP14X73');
  const after = P.hpileAeff(hp, 29000, 50, 50);
  assert.equal(after.flangeSlender, true); assert.equal(after.webSlender, false);
  near(after.Aeff, 20.88, 0.005, 'A_eff after'); near(50 * after.Aeff, 1044, 0.25, 'P_n after');
  const before = P.hpileAeff(Object.assign({}, hp, { web_htw: 47.8 }), 29000, 50, 50);
  assert.equal(before.webSlender, true); near(before.Aeff, 18.56, 0.005, 'A_eff before'); near(50 * before.Aeff, 928, 0.25, 'P_n before');
});
