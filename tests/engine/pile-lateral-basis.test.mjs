// Pile Designer.html, lateral basis (2026-12-31, PDLE / PDSL / PDLS / PDE5 / PDPW; fixlog/Pile Designer.md): the linear estimate against closed forms,
// the scour ground line, the Davisson layer, the LPILE soil read-out and the notes. The page's main script runs in a vm context.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test, ROOT, loadShared } from './harness.mjs';

const FILE = path.join(ROOT, 'Pile Designer.html');
const NAMES = ['computeAll', 'DEFAULT_INPUTS', 'solveLateral', 'soilLayerAt', 'pileToeFt', 'scourDatumFt', 'scourNote', 'linNote', 'caseBasisNote', 'belowTipDemand', 'extractLpileInputs', 'parseLP13O', 'lpMapLayers', 'eps50Default', 'mergeSavedInputs'];
function loadPage() {
  const lines = fs.readFileSync(FILE, 'utf8').split('\n');
  let a = -1;
  for (let j = 0; j < lines.length - 1; j++) if (lines[j].trim() === 'const {' && lines[j + 1].trim() === 'useState,') { a = j; break; }
  assert.ok(a > 0, 'main script found');
  let b = a; while (!/^\s*<\/script>/.test(lines[b])) b++;
  const any = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? (() => '') : any(), apply: () => any(), construct: () => any() });
  const React = new Proxy({ useState: v => [typeof v === 'function' ? v() : v, () => {}], useRef: v => ({ current: v }), useMemo: f => f(), useCallback: f => f, createElement: () => null, forwardRef: f => f, memo: f => f,
    createContext: v => ({ _v: v }) }, { get: (t, k) => k in t ? t[k] : any() });
  const ctx = loadShared('steps.js');
  Object.assign(ctx, { setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, React, ReactDOM: any(), THREE: any(), Plotly: any(), document: any(), navigator: { userAgent: '' },
    addEventListener() {}, removeEventListener() {}, location: { href: 'file:///x', search: '', hash: '' }, matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: { getItem: () => null, setItem() {}, removeItem() {} } });
  vm.runInContext(lines.slice(a, b).join('\n') + `\n;globalThis.__pd = { ${NAMES.join(', ')}, notes: () => LAST_LOAD_NOTES };`, ctx, { filename: FILE });
  return ctx.__pd;
}
const P = loadPage(), D = P.DEFAULT_INPUTS;
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`);
const run = (o, opts) => P.computeAll(JSON.parse(JSON.stringify({ ...D, loadCases: [], ...o })), opts);
const HP = { pileType: 'hpile', hpD: 11.8, hpBf: 12, hpTf: 0.435, hpTw: 0.435, hpAxis: 'strong', solverFree: 0, solverLembed: 40 };

// long pile, constant k (Hetenyi): lam = (k/4EI)^(1/4)
const EI = 10000, k = 200, V = 10, lam = Math.pow(k / (4 * EI), 0.25);
const S = o => P.solveLateral({ P: V, e: 0, EI, kh: k, nh: 0, soilType: 'cohesive', Lembed: 60, headFixity: 'free', ...o });

test('PDLE: the linear solution is the closed form: free head, fixed head, head moment, head spring', () => {
  let s = S({}); near(s.headDefl_in / 12, 2 * V * lam / k, 3e-5, 'free y0'); near(s.Mmax, 0.3224 * V / lam, 0.02, 'free Mmax');
  s = S({ headFixity: 'fixed' }); near(s.Mhead, -V / (2 * lam), 0.02, 'fixed head moment'); near(s.headDefl_in / 12, V * lam / k, 2e-5, 'fixed y0');
  s = S({ Mh: 50 }); near(s.headDefl_in / 12, 2 * V * lam / k + 2 * 50 * lam * lam / k, 1e-4, 'free + head moment'); near(s.Mhead, 50, 1e-9, 'M at the head');
  const Kr = 500, a = 2 * V * lam * lam / k, b = 4 * Math.pow(lam, 3) / k; near(S({ Krot: Kr }).Mhead, -Kr * a / (1 + Kr * b), 0.01, 'head spring');
});

test('PDLE: the solution starts at the pile head: deflection and fixed-head moment with a 5 ft stickup', () => {
  const e = 5, M0 = V * e, yg = 2 * V * lam / k + 2 * M0 * lam * lam / k, th = 2 * V * lam * lam / k + 4 * M0 * Math.pow(lam, 3) / k;
  let s = S({ e }); near(s.Mgrade, 50, 0.02, 'M at grade'); near(s.yGrade_in / 12, yg, 1e-4, 'y at grade'); near(s.headDefl_in / 12, yg + th * e + V * e ** 3 / (3 * EI), 2e-4, 'y at the head'); assert.equal(s.z[0], -5);
  s = S({ e, headFixity: 'fixed' }); near(s.Mhead, -(2 * V * lam * lam / k + 4 * M0 * Math.pow(lam, 3) / k + V * e * e / (2 * EI)) / (4 * Math.pow(lam, 3) / k + e / EI), 0.03, 'fixed head above grade');   // before: 18.8 for any stickup
  near(S({ e: -4 }).z[0], 4, 0, 'buried head');
});

test('PDSL: linear estimate, 10 ft of scour in sand = the same pile with a 10 ft stickup; the box keeps n_h z from grade', () => {
  const q = { nh: 60, kh: 0, soilType: 'cohesionless', Lembed: 45 }, a = S({ ...q, scour: 10, datum: 10 }), b = S({ ...q, e: 10, Lembed: 35 });
  near(a.Mmax, b.Mmax, 1e-6, 'Mmax'); near(a.headDefl_in, b.headDefl_in, 1e-6, 'y0'); assert.ok(S({ ...q, scour: 10 }).Mmax < a.Mmax);
  assert.equal(P.scourDatumFt({ scourDepth: 10 }), 10); assert.equal(P.scourDatumFt({ scourDepth: 10, scourKeepOB: true }), 0);
  assert.match(P.scourNote({ scourDepth: 10, pileType: 'hpile', lateralSource: 'py' }), /ground line of the lateral analysis is lowered.*2\.6\.4\.4\.2/); assert.match(P.scourNote({ scourDepth: 10, scourKeepOB: true, lateralSource: 'py' }), /from the original grade/);
  assert.equal(P.scourNote({ scourDepth: 0 }), ''); assert.equal('scourKeepOB' in D, false, 'saved only when ticked');
});

test('PDLE: the calculated moment goes into the checks, not the typed one', () => {
  const r = run({ ...HP, lateralSource: 'solver', STL: 100, Plat: 10, Mmax: 17.5 }, { pyMmax: 63.6 }); assert.equal(r.MmaxUsed, 63.6); assert.equal(r.MmaxSource, 'linear'); assert.equal(r.hpileStruct.Mu, 63.6);
});

test('PDLE: uncased demand of the linear estimate = the largest |M| from the casing tip down', () => {
  const s = S({ headFixity: 'fixed' }), q = P.belowTipDemand({ pileType: 'micropile', lateralSource: 'solver', Lcased: 6, solverFree: 0 }, null, s, null);
  let m = 0; s.z.forEach((z, i) => { if (z >= 6 - 1e-9) m = Math.max(m, Math.abs(s.M[i])); }); assert.equal(q.src, 'linear'); near(q.M, m, 1e-9, 'M below the tip');   // before: null, the tip moment was used
});

test('PDSL: Davisson fixity uses the soil at the scour line (HP14x89, 10 ft of scour through dense sand onto soft clay)', () => {
  const h = { pileType: 'hpile', hpD: 13.8, hpBf: 14.7, hpTf: 0.615, hpTw: 0.615, hpCapEmbed: 24, solverFree: 0, solverLembed: 90, STL: 150 };
  const sand = { topDepth: 0, type: 'sand', nh: 100, kh: 150, gamma: 125, phi: 38, k: 60 }, clay = { topDepth: 10, type: 'clay', nh: 10, kh: 60, gamma: 50, su: 400, Su: 0.4, eps50: 0.02 };
  const b = run({ ...h, scourDepth: 10, soilLayers: [sand, clay] }, { pyMmax: 20 }).buckling; assert.equal(b.bklSu, 0.4); assert.match(b.bklSoilSrc, /layer at 10\.0 ft below grade: clay/); near(b.phiPn_buck, 196, 1, 'phi Pn');   // before: 280 (sand)
  assert.match(run({ ...h, solverFree: 10, soilLayers: [sand, clay] }, { pyMmax: 20 }).buckling.bklSoilSrc, /top layer: sand/);
});

const rep = (e50, extra = '') => `LPile Version 2022\nDepth of ground surface below top of pile = 2.0000 ft\n${extra}
Layer 1 is soft clay, p-y criteria by Matlock, 1970
   Distance from top of pile to top of layer    =  2.0000 ft
   Distance from top of pile to bottom of layer = 12.0000 ft
   Effective unit weight at top of layer        = 50.0000 pcf
   Undrained cohesion at top of layer           = 400.0000 psf
   Epsilon-50 at top of layer                   = ${e50}
Layer 2 is liquefied something, p-y criteria by others
   Distance from top of pile to top of layer    = 12.0000 ft
   Distance from top of pile to bottom of layer = 20.0000 ft
Layer 3 is sand, p-y criteria by Reese et al., 1974
   Distance from top of pile to top of layer    = 20.0000 ft
   Distance from top of pile to bottom of layer = 60.0000 ft
   Effective unit weight at top of layer        = 60.0000 pcf
   Friction angle at top of layer               = 36.0000 deg.
   Subgrade k at top of layer                   = 90.0000 pci
`;
test('PDLS / PDE5: LPILE layers keep their strengths, their depth from the ground surface and a strain by strength', () => {
  const q = P.parseLP13O(rep('0.0000'), true); assert.ok(q.ok); const L = P.lpMapLayers(q.data);
  assert.deepEqual([...L].map(x => [x.topDepth, x.type, x.type === 'clay' ? x.su : x.phi, x.gamma]), [[0, 'clay', 400, 50], [18, 'sand', 36, 60]]);   // before: the sand at 10 ft (the skipped 8 ft were lost)
  assert.equal(L[0].eps50, 0.02); assert.ok(q.warn.some(w => /taken as 0\.02 for s_u = 400 psf/.test(w))); assert.equal(P.lpMapLayers(P.parseLP13O(rep('0.0150'), true).data)[0].eps50, 0.015);
  assert.deepEqual([300, 700, 1500, 3000, 5000].map(P.eps50Default), [0.02, 0.01, 0.007, 0.005, 0.004]);
  assert.equal(P.extractLpileInputs(rep('0.0')).soilFull, undefined, 'a layer that cannot be modelled: the soil is not changed');
  const two = rep('0.0').replace(/Layer 2 is[\s\S]*?(?=Layer 3)/, '').replace('Layer 3', 'Layer 2'), f = P.extractLpileInputs(two).soilFull; assert.equal(f.length, 2); assert.equal(f[0].su, 400);   // before: su dropped (1000 psf used)
  assert.equal(P.extractLpileInputs(two.replace(/ +Undrained[^\n]*\n/, '')).soilFull, undefined, 'no strength: the soil is not changed');
});

test('PDPW: a close pile group solved with a p-multiplier of 1.00 gives a note; none with the automatic row factors, a wide group or a single pile', () => {
  const g = { ...HP, lateralSource: 'py', groupEnable: true, groupNrows: 3, groupNcols: 3, groupSpacingDia: 3, groupSpacing: 36, groupSpacingIn: 36 }, has = o => run(o, { pyMmax: 30 }).inputNotes.some(t => /p-multiplier 1\.00/.test(t));
  assert.equal(has(g), true); assert.equal(has({ ...g, groupPmAuto: true }), false); assert.equal(has({ ...g, pyPM: 0.5 }), false); assert.equal(has({ ...g, groupEnable: false }), false); assert.equal(has({ ...g, groupSpacingIn: 120 }), false);
});

test('Notes: load notes of an older project, the case-table basis', () => {
  const N = o => { P.mergeSavedInputs(JSON.parse(JSON.stringify({ pdaRev: 9, hpPhiRev: 2, ...o }))); return [...P.notes()].filter(t => /2026-12-31/.test(t) && /^(Linear estimate|Design scour|"Run all cases")/.test(t)); };
  assert.equal(N({ lateralSource: 'solver', Mmax: 17.5 }).length, 1); assert.match(N({ lateralSource: 'solver', Mmax: 17.5 })[0], /typed M_max \(17\.5 kip/); assert.equal(N({ lateralSource: 'py', scourDepth: 5 }).length, 1);
  assert.equal(N({ lateralSource: 'py' }).length, 0); assert.equal(N({ lateralSource: 'solver', pdaRev: 10 }).length, 0); assert.equal(N({ lateralSource: 'input', loadCases: [{ name: 'a', type: 'service', STL: 1 }] }).length, 1);
  assert.match(P.caseBasisNote({ lateralSource: 'input', Mmax: 44 }, [{ type: 'service' }]), /service cases are not checked/); assert.equal(P.caseBasisNote({ lateralSource: 'py' }, [{ type: 'service' }]), ''); assert.match(P.caseBasisNote({ lateralSource: 'py' }, [{ type: 'strength' }]), /No service case/);
});
