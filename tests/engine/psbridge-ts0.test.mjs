// apps/ps-bridge TS0 [CALC] (2026-12-22): a type (k) girder with no deck slab (t_s = 0) on a skewed bridge. The engine's guard t_s³ → 1e-6 made
// r_M = 1 − c₁ tan^1.5 θ negative from 30° (LL moments with the wrong sign) and c_V ≈ 1.0. Now r_M = 1.0 and c_V = 1 + 0.20 (0.85) tanθ
// (AASHTO LRFD 10th Ed. Tables 4.6.2.2.2e-1, 4.6.2.2.3c-1; 0.85: Table 4.6.2.2.1-3, type (k)). Independent hand values.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
const APP = path.join(ROOT, 'apps/ps-bridge'), page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const W = loadShared(...[...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => path.join(APP, m[1])));
const J = v => JSON.parse(JSON.stringify(v)), near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m || ''} ${a} vs ${b}`);
const run = (girder, ts, sk, g, f) => { const P = W.PSBModel.newProject(); P.base.girder = girder; P.base.ts = ts; P.xs.nb = 5; P.xs.bays = [8, 8, 8, 8]; P.xs.ohL = P.xs.ohR = 3;
  P.spans.lengths = [80]; P.xs.skews = [sk, sk]; if (f) f(P); W.PSBBridge.fill(P); const c = W.PSBBridge.cells(P).find(z => z.g === (g || 3));
  const inp = W.PSBDesign.cellInputs(P, c.k, g || 3); return { P, inp, R: W.PSBHoldDown.compute(J(inp)) }; };

test('TS0 (1): r_M = 1.0 and c_V = 1 + 0.17 tanθ with no slab; DF_M never negative, never below the unskewed value', () => {
  for (const name of ['MassDOT NEDBT 56', 'PCI BT-72']) for (const g of [3, 1]) {
    const R0 = run(name, 0, 0, g).R; assert.ok(!R0.df.ns, 'no skew: nothing changes');
    for (const [sk, cV] of [[20, 1.06187], [30, 1.09815], [45, 1.17]]) {   // 1 + 0.20 × 0.85 × tan θ: tan 20° 0.36397, tan 30° 0.57735, tan 45° 1
      const { R } = run(name, 0, sk, g), m = `${name} G${g} ${sk}°`;
      assert.equal(R.df.skM, 1, m); near(R.df.skV, cV, 1e-5, m);
      near(R.dfm, R0.dfm, 1e-12, m); near(R.dfv, R0.dfv * cV, 2e-5, m); assert.ok(R.MLL > 0, m);
      assert.ok(sk < 30 || R.df.ns.rM0 < 0, m + ': the engine\'s r_M was negative');
    }
  }
});
test('TS0 (2): without the complete cross-section record (inputs.lever) too; a slab, NEXT D and boxes unchanged', () => {
  const { inp } = run('PCI BT-72', 0, 45), i2 = J(inp); delete i2.lever; const R = W.PSBHoldDown.compute(i2);
  assert.equal(R.df.skM, 1); near(R.df.skV, 1.17, 1e-12);
  assert.ok(!run('PCI BT-72', 8, 45).R.df.ns); near(run('PCI BT-72', 8, 45).R.df.skM, 0.884626, 1e-6);
  const nx = run('MassDOT NEXT 36D', 0, 45).R; assert.ok(!nx.df.ns); near(nx.df.skM, 0.75, 1e-12); near(nx.df.skV, 1.2, 1e-12);
  assert.ok(!run('AASHTO BIII-48 (39in)', 0, 45, 3).R.df.ns);
});
test('TS0 (3): the worked steps reproduce the factors, no c₁ step; the note on the Loads & LLDF tab', () => {
  const { P, inp, R } = run('PCI BT-72', 0, 30), L = W.PSBWorked.loads(inp, R), st = JSON.stringify(L);
  assert.ok(!/"ld\.c1"/.test(st) && /none taken, no deck slab/.test(st) && /4\.6\.2\.2\.1-3/.test(st));
  const h = W.PSBUiLoads.output({ P, inp, R, W: { loads: L }, ui: {} });
  assert.ok(h.includes('id="ts0Note"') && h.includes('no skew reduction is taken')); 
  const e = run('PCI BT-72', 8, 30); assert.ok(!W.PSBUiLoads.output({ P: e.P, inp: e.inp, R: e.R, W: { loads: W.PSBWorked.loads(e.inp, e.R) }, ui: {} }).includes('ts0Note'));
});
