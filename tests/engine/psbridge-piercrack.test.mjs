// apps/ps-bridge PCR (2026-12-03, engineer: "deck crack control at the pier", pending/ps-bridge.md; fixlog/ps-bridge.md PCR; CLAUDE.md §4):
// crack control by distribution of reinforcement (AASHTO LRFD 10th Ed. Art. 5.6.7) of the longitudinal deck bars over an interior support,
// Service I (engine/piercrack.js). Hand checks (made-up bridges):
//   1. solid deck slab 18×48 with a 5 in topping, two 40 ft spans made continuous, A_s 6.0 in² at d_top 2.5 in, s = 6 in, Class 2: the
//      compression zone is in the slab (a rectangle 48 in wide): x by the quadratic, I_cr, f_ss, β_s, s_max by hand; the two checks.
//   2. PCI BT-72, two 100 ft spans, A_s 16 in² at 4.5 in (the defaults): x past the bottom flange: the cracked section of the T-shaped
//      outline (flange 26 × 6, taper to the 6 in web over 4.5 in) integrated by hand piece by piece = the engine's strips.
//   3. d_c blank = 2.5 in (engineer 2026-12-03); no spacing entered: R.pcr reported, no check; Class 1 and d_c entered; 5.6.7 not triggered when f_t ≤ 0.80 f_r (no check then).
//   4. a simple span or two simple spans: no R.pcr, R unchanged; every tab design: the checks and warnings as without the module.
//   5. the worked steps (fx.pcr.*) = the engine values.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
import { TAB_CASES } from './psbridge-tab-cases.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const files = [...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => m[1]);
const W = loadShared(...files.map(f => path.join(APP, f))), M = W.PSBModel;
const J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''}: ${a} vs ${b}`);
const norm = P => M.importJSON(M.exportJSON(P)).project;
const tc = TAB_CASES(() => M.defaultProject());
const cell = (P, g, f) => { const c = W.PSBBridge.cells(P).find(z => z.g === g); const i = W.PSBDesign.cellInputs(P, c.k, c.g); if (f) f(i); return { i, R: W.PSBHoldDown.compute(J(i)) }; };
const slab = f => { const P = J(tc['solid deck slab 18×48 with a 5 in topping, 40 ft, 6 slabs']); P.spans = { lengths: [40, 40], continuity: 'composite' };
  Object.assign(P.base.cont, { on: true, restraint: false, As: 6.0, dTop: 2.5, sBar: 6 }); if (f) f(P); P.types = W.PSBBridge.newTypes(P); W.PSBBridge.syncSpans(P); return norm(P); };
const bt = f => { const P = M.newProject(); P.spans = { lengths: [100, 100], continuity: 'composite' }; Object.assign(P.base.cont, { on: true, restraint: false });
  if (f) f(P); P.types = W.PSBBridge.newTypes(P); W.PSBBridge.syncSpans(P); return norm(P); };
const names = W.PSBPierCrack.NAMES, ck = (R, nm) => R.checks.find(c => c.n === nm);

test('PCR 1: solid deck slab, x in the slab (rectangle 48 in): x, I_cr, f_ss, β_s, s_max by hand; s = 6 in against s_max', () => {
  const { i, R } = cell(slab(), 3), p = R.pcr, c = R.cont, cp = R.cp;
  assert.ok(p, 'R.pcr'); assert.equal(R.g.w, 48); assert.equal(+i.cont.sBar, 6);
  // M_s = M_DC2 + M_DW + m M_LL+IM + M_r at the pier (γ = 1.0), the moments of the Strength I pier section
  near(p.Ms, c.MDC2n + c.MDWn + c.MLLn, 1e-9, 'M_s');
  near(p.ft, p.Ms * 12 / cp.Std, 1e-12, 'f_t'); near(p.fr, 0.24 * Math.sqrt(4), 1e-12, 'f_r = 0.24 √4 = 0.48'); assert.equal(p.applies, p.ft > 0.384);
  // rectangle: n A_s (d − x) = b x² / 2
  const n = 29000 / cp.Ecg, nA = n * 6, d = cp.hc - 2.5, b = 48, x = (-nA + Math.sqrt(nA * nA + 2 * b * nA * d)) / b;
  near(d, 20.5, 1e-9, 'd = 23 − 2.5'); near(p.x, x, 2e-3, 'x'); assert.ok(x < 18, 'in the slab');
  const Icr = b * x ** 3 / 3 + nA * (d - x) ** 2; near(p.Icr, Icr, Icr * 1e-4, 'I_cr');
  const fss = n * p.Ms * 12 * (d - x) / Icr; near(p.fss, fss, fss * 1e-4, 'f_ss');
  const beta = 1 + 2.5 / (0.7 * (23 - 2.5)); near(p.beta, beta, 1e-12, 'β_s = 1 + 2.5 / (0.7 × 20.5) = 1.17422'); near(beta, 1.17422, 5e-6);
  const smax = 700 * 0.75 / (beta * fss) - 2 * 2.5; near(p.smax, smax, 1e-3, 's_max');
  // the published check case (fixlog PCR): these inputs
  near(p.Ms, 213.865, 5e-3, 'M_s'); near(x, 4.729, 5e-3, 'x'); near(Icr, 10157, 1, 'I_cr'); near(fss, 22.60, 0.01, 'f_ss'); near(smax, 14.78, 0.01, 's_max');
  const k1 = ck(R, names.M), k2 = ck(R, names.F);
  assert.ok(k1 && k2, 'the two checks'); near(k1.r, 6 / smax, 1e-9); assert.equal(k1.pass, true); near(k2.r, fss / 36, 1e-6); assert.equal(k2.pass, true);
  // a wider spacing fails
  const { R: R2 } = cell(slab(P => { P.base.cont.sBar = 15; }), 3); assert.equal(ck(R2, names.M).pass, false);
});

test('PCR 2: PCI BT-72, x past the bottom flange: the T-shaped outline by hand = the engine', () => {
  const { R } = cell(bt(Q => { Q.base.cont.sBar = 6; }), 2), p = R.pcr, cp = R.cp, G = R.g;
  const [, , tbf, tbf2] = G.d; assert.deepEqual([G.bbf, G.bw, tbf, tbf2], [26, 6, 6, 4.5], 'BT-72 bottom: 26 × 6, taper 4.5 to the 6 in web');
  const n = 29000 / cp.Ecg, As = 16, d = cp.hc - 4.5;
  // pieces: flange 26 × 6; taper (linear 26 → 6 over 4.5 in); web 6 wide above y = 10.5. Q(x) = Σ A_i (x − y_i), I(x) = Σ (I_i + A_i (x − y_i)²)
  const pieces = x => { const out = [{ A: 26 * 6, y: 3, I: 26 * 6 ** 3 / 12 }];
    const h = Math.min(x, 10.5) - 6; if (h > 0) { const b0 = 26, b1 = 26 - 20 * h / 4.5, A = (b0 + b1) / 2 * h, yb = h * (b0 + 2 * b1) / (3 * (b0 + b1));
      const I = h ** 3 * (b0 * b0 + 4 * b0 * b1 + b1 * b1) / (36 * (b0 + b1)); out.push({ A, y: 6 + yb, I }); }
    if (x > 10.5) { const hw = x - 10.5; out.push({ A: 6 * hw, y: 10.5 + hw / 2, I: 6 * hw ** 3 / 12 }); }
    return out; };
  const f = x => pieces(x).reduce((s, q) => s + q.A * (x - q.y), 0) - n * As * (d - x);
  let lo = 10.5, hi = 40; for (let k = 0; k < 200; k++) { const m = (lo + hi) / 2; if (f(m) > 0) hi = m; else lo = m; }
  const x = hi, Icr = pieces(x).reduce((s, q) => s + q.I + q.A * (x - q.y) ** 2, 0) + n * As * (d - x) ** 2, fss = n * p.Ms * 12 * (d - x) / Icr;
  near(p.x, x, 5e-3, 'x'); near(x, 23.20, 0.01, 'x = 23.20 in'); near(p.Icr, Icr, Icr * 5e-4, 'I_cr'); near(p.fss, fss, fss * 5e-4, 'f_ss'); near(fss, 22.85, 0.01, 'f_ss 22.85 ksi');
  assert.equal(p.dc, 2.5, 'd_c blank: 2.5 in'); near(p.beta, 1 + 2.5 / (0.7 * (p.hc - 2.5)), 1e-12, 'β_s'); near(p.beta, 1.04608, 5e-6);
  near(p.smax, 700 * 0.75 / (p.beta * p.fss) - 5, 1e-9, 's_max'); near(p.smax, 16.97, 0.01, 's_max 16.97 in');
  assert.equal(ck(R, names.M).pass, true);
});

test('PCR 3: no spacing: reported, no check; Class 1 and d_c entered; not triggered: no check', () => {
  const { R } = cell(bt(), 2); assert.ok(R.pcr); assert.equal(R.pcr.s, null); assert.equal(ck(R, names.M), undefined); assert.equal(ck(R, names.F), undefined);
  const { R: R1 } = cell(bt(Q => { Q.base.cont.sBar = 6; Q.base.cont.cls1 = true; Q.base.cont.dc = 2.5; }), 2), p = R1.pcr;
  assert.equal(p.cls, 1); assert.equal(p.ge, 1); assert.equal(p.dc, 2.5); assert.equal(p.dcIn, true);
  near(p.smax, 700 / ((1 + 2.5 / (0.7 * (p.hc - 2.5))) * p.fss) - 5, 1e-9, 's_max Class 1, d_c 2.5');
  // a light live load: f_t ≤ 0.80 f_r: 5.6.7 does not apply, no check even with s entered
  const { R: R2 } = cell(bt(Q => { Q.base.cont.sBar = 6; Q.base.loads.llAuto = false; Q.base.loads.MLL = 1; Q.base.loads.VLL = 1; }), 2, i => { i.cont.As = 16; });
  if (R2.pcr && !R2.pcr.applies) { assert.equal(ck(R2, names.M), undefined); assert.equal(ck(R2, names.F), undefined); }
  const { R: R3 } = cell(bt(Q => { Q.base.cont.sBar = 6; }), 2, i => { i.mat.fcd = 40; }); assert.equal(R3.pcr.applies, false, 'f_r of a 40 ksi deck: not triggered');
  assert.equal(ck(R3, names.M), undefined);
});

test('PCR 4: simple spans and continuity off: no R.pcr; every tab design: checks and warnings as without the module', () => {
  const P = M.newProject(); const { R } = cell(norm(P), 2); assert.equal(R.pcr, undefined);
  const Q = bt(Z => { Z.spans.continuity = 'simple'; }); assert.equal(cell(Q, 2).R.pcr, undefined, 'two simple spans');
  const save = W.PSBPierCrack; let nPcr = 0;
  for (const [name, P0] of Object.entries(TAB_CASES(() => M.defaultProject()))) {
    const Pn = norm(J(P0)), c = W.PSBBridge.cells(Pn)[0], i = W.PSBDesign.cellInputs(Pn, c.k, c.g);
    const A = W.PSBHoldDown.compute(J(i)); W.PSBPierCrack = undefined; const B = W.PSBHoldDown.compute(J(i)); W.PSBPierCrack = save;
    if (A.error) continue; if (A.pcr) nPcr++;
    // CFAT (2026-12-10): the deck-bar fatigue check (engine/contfat.js) reads this module's cracked section: not this module's check
    const noF = cs => J(cs).filter(c => c.n !== 'Fatigue I (deck bars, pier, 5.5.3.2)');
    assert.deepEqual(noF(A.checks), noF(B.checks), name + ': checks'); assert.deepEqual(J(A.warns), J(B.warns), name + ': warnings');
  }
  assert.ok(nPcr >= 1, 'a continuous tab design reports R.pcr');
});

test('PCR 5: the worked steps fx.pcr.* = the engine values', () => {
  [cell(slab(), 3), cell(bt(Q => { Q.base.cont.sBar = 6; }), 2), cell(bt(), 2)].forEach(({ i, R }) => {
    const S = W.PSBWorkedStrength.flexure(i, R), ids = S.pairs.filter(q => /^fx\.pcr\./.test(q.id)).map(q => q.id);
    assert.ok(ids.includes('fx.pcr.Ms') && ids.includes('fx.pcr.fss') && ids.includes('fx.pcr.smax'), ids.join(', '));
    S.pairs.forEach(q => near(q.shown, q.engine, 1e-9 * Math.max(1, Math.abs(q.engine)), q.id));
    assert.ok(S.steps.some(s => s.id === 'fx.pcr.x'), 'x step');
  });
});
