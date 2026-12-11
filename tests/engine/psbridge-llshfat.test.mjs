// apps/ps-bridge LLSH-FAT (2026-12-11; fixlog/ps-bridge.md): the fatigue distribution factor × r_M (engine/fatskew.js), as shared/lldf.js.
//   1. Skew 35° / 50° (type k) and 30° (type f): DF_fat = shared/lldf.js computeBridge fatM of the same bridge (with skew), every line.
//   2. Consistency: every Fatigue I value equals the frozen engine's own block run with that factor entered (loads.fatM), to 1e-12.
//   3. No change: no skew, θ < 30° (type k), an entered fatigue factor, entered distribution factors.
//   4. Hand check and the worked steps (st.fat.dfg, st.fat.df = r_M g_fat; pairs).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const PBDF = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const ENG = ['sections', 'model', 'rigid', 'lldf-shared', 'lldf-lever', 'lldf-fg', 'lldf-next', 'lldf-opt', 'ut', 'pl', 'applicability', 'shear-sp', 'reltension', 'fatskew', 'holddown', 'pierblock', 'rating-along', 'demands', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'worked', 'worked-stress', 'worked-strength', 'worked-end', 'worked-hdr'];
const W = loadShared('steps.js', 'lldf.js', ...PBDF, ...ENG.map(n => path.join(APP, `engine/${n}.js`)));
const M = W.PSBModel, D = W.PSBDesign, SL = W.SharedLLDF;
const J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''}: ${a} vs ${b}`);
const cell = (P, g) => { const B = W.PSBBridge, k = P.types.findIndex((t, i) => B.typeLines(P, i).includes(g)); const i = D.cellInputs(P, k, g); return { i, R: W.PSBHoldDown.compute(J(i)) }; };
const bridge = (nb, bays, oh, L, f) => { const P = M.newProject(); P.xs.nb = nb; P.xs.bays = bays.slice(); P.xs.ohL = P.xs.ohR = oh; P.spans.lengths = [L]; if (f) f(P); return M.importJSON(M.exportJSON(P)).project; };
function shared(P, c, type) {
  const i = c.i, G = c.R.g, cp = c.R.cp, fg = c.R.df.fg, de1 = D.deOf(P, 1), den = D.deOf(P, P.xs.nb);
  return SL.computeBridge({ type, L: +i.L, spans: [+i.L], ts: +i.ts, depth: fg ? fg.d : G.h, skew: +i.loads.skew || 0, skewV: null, OL: +P.xs.ohL, OR: +P.xs.ohR, rL: +P.xs.ohL - de1, rR: +P.xs.ohR - den,
    Nb: P.xs.nb, spacings: P.xs.bays.slice(), I: G.I, A: G.A, eg: (G.h + (+i.th) + (+i.ts) / 2) - G.yb, n: cp.Ecg / cp.Ecd, boxB: fg ? fg.b : 0, boxI: fg ? fg.I : 0, boxJ: fg ? fg.J : 0, truckGaps: [] });
}
const sk = a => P => { P.xs.skews = [a, a]; };
const box = (a, ts) => P => { P.base.girder = 'AASHTO BIII-36 (27in)'; P.base.ts = ts; P.xs.skews = [a, a]; };

test('LLSH-FAT DF_fat = shared/lldf.js fatM (with skew) on every line; every Fatigue I value = the engine with that factor entered', () => {
  let n = 0;
  for (const [name, P, type] of [['k 35', bridge(5, [9, 9, 9, 9], 3, 100, sk(35)), 'k'], ['k 50', bridge(5, [9, 9, 9, 9], 3, 100, sk(50)), 'k'], ['f 30', bridge(5, [3, 3, 3, 3], 1.5, 60, box(30, 5)), 'f']]) {
    for (let g = 1; g <= 5; g++) {
      const c = cell(P, g), m = shared(P, c, type).members[g - 1], F = c.R.fat;
      assert.ok(F.rM > 0 && F.rM < 1, `${name} G${g} r_M`);
      near(F.dfFat, m.fatM, 1e-12, `${name} G${g} DF_fat`); near(F.dfFat, F.dfFat0 * c.R.df.skM, 1e-15, `${name} G${g} r_M g`);
      // the engine's own block with the factor entered
      const i2 = J(c.i); i2.loads.fatM = F.dfFat; const E = W.computeAll(i2).fat;
      ['dfFat', 'Mfat1', 'dfbFat', 'fbMinFat', 'dfStrand', 'dc'].forEach(k => near(F[k], E[k], 1e-12, `${name} G${g} ${k}`));
      assert.equal(F.cracksFat, E.cracksFat); assert.equal(F.ok, E.ok);
      ['top', 'dTop', 'v', 'x', 'dc'].forEach(k => near(F.conc[k], E.conc[k], 1e-12, `${name} G${g} conc.${k}`)); assert.equal(F.conc.where, E.conc.where);
      const ck = nm => c.R.checks.find(q => q.n === nm);
      near(ck('Fatigue I (strand)').v, F.dfStrand, 1e-12); near(ck('Fatigue I (strand)').r, F.dc, 1e-12);
      near(ck('Fatigue I (concrete, 5.5.3.1)').v, F.conc.v, 1e-12); near(ck('Fatigue I (concrete, 5.5.3.1)').r, F.conc.dc, 1e-12);
      n++;
    }
  }
  assert.equal(n, 15);
});

test('LLSH-FAT no change: no skew, θ = 20° (type k), an entered fatigue factor, entered DF', () => {
  for (const P of [bridge(5, [9, 9, 9, 9], 3, 100), bridge(5, [9, 9, 9, 9], 3, 100, sk(20))]) {
    const c = cell(P, 2); assert.equal(c.R.fat.rM, undefined); assert.equal(c.R.fat.dfFat0, undefined);
  }
  const P = bridge(5, [9, 9, 9, 9], 3, 100, sk(35)); P.base.loads.fatM = 0.5;
  const c = cell(M.importJSON(M.exportJSON(P)).project, 2); assert.equal(c.R.fat.rM, undefined); assert.equal(c.R.fat.dfFat, 0.5);
  const Q = bridge(5, [9, 9, 9, 9], 3, 100, sk(35)); Q.base.loads.dfAuto = false; Q.base.loads.dfm = 0.7; Q.base.loads.dfv = 0.8;
  const d = cell(M.importJSON(M.exportJSON(Q)).project, 2); assert.equal(d.R.fat.rM, undefined); near(d.R.fat.dfFat, 0.7 / 1.2, 1e-12);
});

test('LLSH-FAT hand check (5 @ 9 ft, L 100 ft, skew 35°, interior G2) and the worked steps', () => {
  const c = cell(bridge(5, [9, 9, 9, 9], 3, 100, sk(35)), 2), df = c.R.df, F = c.R.fat;
  // r_M = 1 − c₁ (tan 35°)^1.5, c₁ = 0.25 (K_g / 12 L t_s³)^0.25 (S / L)^0.5; DF_fat = r_M g_M1 / 1.2
  const c1 = 0.25 * Math.pow(df.Kg / (12 * 100 * 512), 0.25) * Math.pow(9 / 100, 0.5), rM = 1 - c1 * Math.pow(Math.tan(35 * Math.PI / 180), 1.5);
  near(df.skM, rM, 1e-12, 'r_M'); near(F.dfFat0, df.m1 / 1.2, 1e-12, 'g_M1 / 1.2'); near(F.dfFat, rM * df.m1 / 1.2, 1e-12, 'DF_fat');
  near(F.dfFat0, 0.4358, 5e-5, 'before 0.4358'); near(F.dfFat, 0.4093, 5e-5, 'after 0.4093');
  const K = W.PSBWorkedStress.stresses(c.i, c.R), f = id => K.steps.find(s => s.id === id);
  assert.ok(f('st.fat.dfg') && f('st.fat.df'), 'steps'); near(f('st.fat.dfg').value, F.dfFat0, 0); near(f('st.fat.df').value, F.dfFat, 0);
  let n = 0; K.pairs.forEach(p => { if (/^st\.fat\./.test(p.id) && p.engine != null) { n++; near(p.shown, p.engine, 1e-9, p.id); } }); assert.ok(n >= 5, 'pairs ' + n);
  const dfp = K.pairs.find(p => p.id === 'st.fat.df'); assert.ok(dfp, 'pair st.fat.df');
});
