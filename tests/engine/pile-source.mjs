// The Pile Designer (apps/pile-designer) in Node, for the pile-*.test.mjs files: its scripts run in one context in the page's own order (the pdLoad lists of
// index.html), with stand-ins for React, Plotly and the page. The hand-off scripts (xfer/) and the page-only shared scripts are left out.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { ROOT, loadShared } from './harness.mjs';

export const PILE = 'apps/pile-designer/index.html';
const DIR = path.join(ROOT, path.dirname(PILE));
/* the page's own files (paths in the app's folder), in the order the page loads them */
export const pileFiles = () => [...fs.readFileSync(path.join(ROOT, PILE), 'utf8').matchAll(/^\s*'((?:engine|ui|report|xfer)\/[\w-]+\.js)'/gm)].map(m => m[1]);
/* pilePage(names, more): { name: value } of the app's (or the p-y engine's) top-level names; more: extra members as source text (setters of the app's own variables) */
export function pilePage(names, more = '') {
  const any = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? (() => '') : any(), apply: () => any(), construct: () => any() });
  const store = {};
  const React = new Proxy({ useState: v => [typeof v === 'function' ? v() : v, () => {}], useEffect() {}, useLayoutEffect() {}, useRef: v => ({ current: v }),
    useMemo: f => f(), useCallback: f => f, useReducer: (r, v) => [v, () => {}], createElement: () => null, Fragment: 'F', forwardRef: f => f, memo: f => f,
    createContext: v => ({ Provider: 'P', _v: v }), useContext: c => c && c._v }, { get: (t, k) => k in t ? t[k] : any() });
  const ctx = loadShared('steps.js', 'py-engine.js');
  Object.assign(ctx, { setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, React, ReactDOM: any(), THREE: any(), Plotly: any(),
    document: any(), navigator: { userAgent: '' }, addEventListener() {}, removeEventListener() {}, location: { href: 'file:///x', search: '', hash: '' },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } });
  for (const f of pileFiles()) if (!f.startsWith('xfer/')) vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), ctx, { filename: path.join(DIR, f) });
  const get = n => `${n}: typeof ${n} === "undefined" ? SharedPy.${n} : ${n}`;
  return vm.runInContext(`({ ${names.map(get).join(', ')}${more ? ', ' + more : ''} })`, ctx);
}
