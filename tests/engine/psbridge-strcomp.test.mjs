// apps/ps-bridge SCF (2026-12-04, engineer: "We can add strain compatibility but that should be off by default"; fixlog/ps-bridge.md SCF;
// CLAUDE.md §4): the flexural resistance by strain compatibility (AASHTO LRFD 10th Ed. 5.6.3.2.5) as an option, base.opt.flexStrain
// (absent / false = the approximate method of 5.6.3.1.1, as before), engine/strcomp.js. Hand checks:
//   1. the Hatchery Road bridge as the LEAP run has it (NEXT 24F, 34 strands 0.6 in, L = 54.667 ft): every strand layer's strain and stress
//      worked by hand from the engine's f_pe and section; C = T; M_n by hand. f_ps 263.53 ksi, φM_n 3611.9 kip-ft (LEAP, strain
//      compatibility: 264.3 ksi, 3616.1 kip-ft); the approximate method 252.43 ksi, 3457.4 kip-ft; Flexure M_u/φM_n 1.023 → 0.979;
//   2. the PCI strand curve at its points;
//   3. off by default: every tab design without the option = the result without the module; with it, every station in equilibrium;
//   4. the worked steps fx.* = the engine values (strain compatibility);
//   5. saved data: the input absent, true, false; export / import keeps it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
import { TAB_CASES } from './psbridge-tab-cases.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const files = [...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => m[1]);
const W = loadShared(...files.map(f => path.join(APP, f))), M = W.PSBModel, SC = W.PSBStrComp;
const J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''}: ${a} vs ${b}`);
const norm = P => M.importJSON(M.exportJSON(P)).project;
const cell = (P, g) => { const c = W.PSBBridge.cells(P).find(z => z.g === g) || W.PSBBridge.cells(P)[0]; const i = W.PSBDesign.cellInputs(P, c.k, c.g); return { i, R: W.PSBHoldDown.compute(J(i)) }; };
const ck = (R, n) => R.checks.find(c => c.n === n);
/* the Hatchery Road bridge as the LEAP run has it (the project file of the LEAP comparison) */
function hatchery() {
  const P = M.newProject(), b = P.base;
  P.spans = { lengths: [54.667], continuity: 'simple' }; b.owner = 'RIDOT'; b.girder = 'NEXT 24F';
  b.ovr = { on: true, A: 966, I: 51823, yb: 14.95, Sb: 3466.4, St: 5726.3, wsw: 1.0063 };
  b.ts = 8; b.th = 0; b.tsSeparate = true; b.tsDL = 9;
  Object.assign(b.mat, { fci: 5.75, fc: 8.5, fcd: 5.0, wc: 0.150, wcLoad: 0.150, wcd: 0.150, wcdLoad: 0.150, H: 75, ti: 0.75 });
  b.rows = [{ n: 6, y: 2.5, nd: 2, dbnd: 5 }, { n: 8, y: 4.5, nd: 2, dbnd: 5 }, { n: 8, y: 6.5, nd: 2, dbnd: 5 }, { n: 8, y: 8.5, nd: 0, dbnd: 0 }, { n: 4, y: 20.5, nd: 0, dbnd: 0 }];
  b.harp.n = 0; Object.assign(b.loads, { wNC: 0, wDW: 0, dfAuto: false, dfm: 1.0, dfv: 1.0 });
  Object.assign(b.opt, { lossMethod: 'approx', corrosion: 'normal', gLLs3: 0.6667, stirAv: 0.4, sEnd: 9, sInt: 9, llMult: 1.2 });
  Object.assign(P.xs, { nb: 5, bays: [8, 8, 8, 8], ohL: 4, ohR: 4, skews: [0, 0] });
  P.xs.dl = { mode: 'distributed', method: 'aashto', barL: { bw: 0, w: 0 }, barR: { bw: 0, w: 0 }, swL: { w: 2.01, t: 14.925, fence: 0.09, fenceX: 1 }, swR: { w: 2.01, t: 14.925, fence: 0.09, fenceX: 1 }, ped: 93.284, fws: 0, extra: [] };
  P.types = W.PSBBridge.newTypes(P); W.PSBBridge.syncSpans(P); P.design = { g: 2, s: 1 }; return norm(P);
}


const on = i => { const x = J(i); x.opt.flexStrain = true; return x; };

test('SCF 1: Hatchery Road (LEAP model): strain compatibility at midspan by hand; f_ps 263.5 ksi, φM_n 3611.9 kip-ft (LEAP 264.3, 3616.1)', () => {
  const { i, R: A } = cell(hatchery(), 2), R = W.PSBHoldDown.compute(on(i)), f = R.fMid, q = f.sc;
  assert.equal(R.flexMethod, 'strain'); assert.equal(A.flexMethod, undefined);
  // before (the approximate method, unchanged)
  near(A.fMid.fps, 252.43, 0.005); near(A.fMid.phiMn / 12, 3457.4, 0.05); near(ck(A, 'Flexure').r, 1.023, 5e-4);
  // by hand: f_pe and the girder section from the engine; ε_1 = f_pe / E_p, ε_2 = (P_e/E_c)(1/A + e(y_b − y)/I), ε_3 = 0.003(d − c)/c
  const fpe = R.fpe, Ep = 28500, G = R.g, cp = R.cp, at = R.ss.at(f.x), Pe = fpe * at.Aps, e = G.yb - at.cgs, c = f.c;
  near(fpe, 167.11, 0.005); assert.equal(q.layers.length, 8);
  const rows = [[2.5, 6], [4.5, 8], [6.5, 8], [8.5, 8], [20.5, 4]];
  let T = 0, Td = 0;
  rows.forEach(([y, nn]) => {
    const d = cp.hc - y, eps = fpe / Ep + Pe / cp.Ecg * (1 / G.A + e * (G.yb - y) / G.I) + 0.003 * (d - c) / c;
    const fs = eps <= 0.0086 ? 28500 * eps : 270 - 0.04 / (eps - 0.007);   // midspan: every strand developed
    T += nn * 0.217 * fs; Td += nn * 0.217 * fs * d;
    q.layers.filter(l => l.y === y).forEach(l => { near(l.eps, eps, 1e-12, 'ε at y ' + y); near(l.f, fs, 1e-9, 'f at y ' + y); });
  });
  near(q.T, T, 1e-6); near(T / (34 * 0.217), f.fps, 1e-9); near(f.fps, 263.53, 0.005);
  // equilibrium: the block in the deck (rectangular), C = 0.85 f′c_deck b β_1 c = T
  assert.equal(f.rect, true); const C = 0.85 * 5.0 * cp.beff * f.b1 * c; near(C, T, 1e-5 * T, 'C = T');
  near(f.Mn, Td - C * f.a / 2, 1e-6, 'M_n = Σ A f d − C a/2'); near(f.phiMn / 12, 3611.9, 0.05);
  near(f.fps, 264.3, 0.01 * 264.3, 'LEAP f_ps within 1 %'); near(f.phiMn / 12, 3616.1, 0.01 * 3616.1, 'LEAP φM_n within 1 %');
  // the bottom row by hand (y = 2.5 in): d = 29.5 in, ε = 0.01836, f = 270 − 0.04/(0.01836 − 0.007) = 266.48 ksi
  const l0 = q.layers[0]; near(l0.d, 29.5, 1e-9); near(l0.eps, 0.01836, 5e-6); near(l0.f, 266.48, 0.005);
  near(ck(R, 'Flexure').r, 0.979, 5e-4); assert.equal(ck(R, 'Flexure').pass, true);
  // the same strand areas; φ and ε_t as the engine's (d_t = h_c − y_low)
  near(f.et, 0.003 * ((cp.hc - R.ss.yLow) / c - 1), 1e-12); assert.equal(f.phi, 1);
});

test('SCF 2: the PCI strand curve (270 and 250 ksi)', () => {
  near(SC.curve(0.005, 270), 142.5, 1e-9); near(SC.curve(0.0086, 270), 245.1, 1e-9); near(SC.curve(0.01, 270), 270 - 0.04 / 0.003, 1e-9);
  near(SC.curve(0.0087, 270), 270 - 0.04 / 0.0017, 1e-9); near(SC.curve(0.05, 270), 269.07, 0.005);
  near(SC.curve(0.0076, 250), 216.6, 1e-9); near(SC.curve(0.01, 250), 250 - 0.04 / 0.0036, 1e-9);
});

test('SCF 3: off by default: every tab design as without the module; with it every station in equilibrium (C = T)', () => {
  const save = W.PSBStrComp; let n = 0;
  for (const [name, P0] of Object.entries(TAB_CASES(() => M.defaultProject()))) {
    const Pn = norm(J(P0)), c = W.PSBBridge.cells(Pn)[0], i = W.PSBDesign.cellInputs(Pn, c.k, c.g);
    assert.equal(i.opt.flexStrain, undefined, name + ': absent by default');
    const A = W.PSBHoldDown.compute(J(i)); W.PSBStrComp = undefined; const B = W.PSBHoldDown.compute(J(i)); W.PSBStrComp = save;
    if (A.error) continue; n++;
    assert.deepEqual(J(A.checks), J(B.checks), name + ': checks'); assert.deepEqual(J(A.flexFull), J(B.flexFull), name + ': flexFull');
    assert.deepEqual(J(A.shear), J(B.shear), name + ': shear'); assert.deepEqual(J(A.warns), J(B.warns), name + ': warnings');
    const S = W.PSBHoldDown.compute(on(i)); if (S.error) continue;
    assert.equal(S.flexMethod, 'strain', name); assert.ok(S.fMid.sc, name);
    const q = S.fMid.sc; near(q.C, q.T, 1e-6 * Math.max(1, q.T), name + ': C = T at midspan');
    S.flexFull.forEach(r => assert.ok(isFinite(r.phiMn) && r.phiMn >= 0, name + ' x ' + r.x));
    const k = ck(S, 'Flexure'); near(k.r, S.flexGov.Mu / S.flexGov.phiMn, 1e-12, name);
  }
  assert.ok(n >= 10, 'tab designs computed: ' + n);
});

test('SCF 4: the worked steps fx.* = the engine values (strain compatibility)', () => {
  const { i } = cell(hatchery(), 2), x = on(i), R = W.PSBHoldDown.compute(x), S = W.PSBWorkedStrength.flexure(x, R), ids = S.steps.map(s => s.id);
  ['fx.sc.e1', 'fx.sc.0.e2', 'fx.sc.0.e3', 'fx.sc.0.f', 'fx.sc.T', 'fx.sc.C', 'fx.c', 'fx.a', 'fx.fps', 'fx.dp', 'fx.Mn', 'fx.phiMn'].forEach(id => assert.ok(ids.includes(id), id));
  assert.ok(!ids.includes('fx.k'));
  S.pairs.forEach(q => near(q.shown, q.engine, 1e-9 * Math.max(1, Math.abs(q.engine)), q.id));
  const get = (o, p) => p.split('.').reduce((v, k) => (v == null ? v : v[k]), o);
  Object.entries(S.paths).forEach(([id, p]) => { const st = S.steps.find(s => s.id === id); if (st) near(get(R, p), st.value, 1e-9 * Math.max(1, Math.abs(st.value)), id + ' ' + p); });
  // off: the approximate method's steps, as before
  const T0 = W.PSBWorkedStrength.flexure(i, cell(hatchery(), 2).R); assert.ok(!T0.steps.some(s => /^fx\.sc\./.test(s.id)));
  assert.match(T0.steps.find(s => s.id === 'fx.fps').eq, /f_\{pu\}/);
});

test('SCF 5: saved data: base.opt.flexStrain absent, true or false; export / import keeps it; an input check of the switch', () => {
  const P = hatchery(); assert.equal(P.base.opt.flexStrain, undefined);
  assert.deepEqual(J(W.PSBInputCheck.collect(P).errors.filter(e => /flexStrain/.test(e.path || ''))), []);
  for (const v of [true, false]) { const Q = J(P); Q.base.opt.flexStrain = v; const Q2 = norm(Q); assert.equal(Q2.base.opt.flexStrain, v);
    assert.deepEqual(J(W.PSBInputCheck.collect(Q2).errors.filter(e => /flexStrain/.test(e.path || ''))), []); }
  const Q = J(P); Q.base.opt.flexStrain = 'yes'; assert.ok(W.PSBInputCheck.collect(Q).errors.some(e => /flexStrain/.test(e.path || '')));
});
