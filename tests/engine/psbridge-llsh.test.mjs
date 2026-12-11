// apps/ps-bridge LLSH-K (2026-12-11; fixlog/ps-bridge.md): the type (k) live-load distribution factors from shared/lldf.js
// (engine/lldf-shared.js, window.PSBLldfShared), N_L from the clear roadway (Art. 3.6.1.1.1). Made-up bridges (PCI BT-72 unless named).
//   1. Every type (k) line of a matrix of bridges (N_b 3–5, S 6–17 ft, equal and unequal bays, overhangs, skew, spans, shapes):
//      DF_M, DF_V before skew = SharedLLDF.computeBridge (lldf.html) of the same bridge without skew; DF = r_M / c_V (the engine's, the line's
//      own S in c_1) × those; df.sh set. A roadway of one lane (NL1, engine/rigid.js) is left to its own test.
//   2. Hand check, 4 @ 16 ft, overhangs 3.5 ft, traffic faces 1.5 ft: w = 52 ft, N_L = 4; G1 shear: the rigid section with 3 lanes governs.
//   3. inputs.loads.NL = the roadway's lanes; the entered N_L is used only without a complete cross-section.
//   4. The worked steps ld.* reproduce the values used (pairs), the note names shared/lldf.js and N_L.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const PBDF = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const ENG = ['sections', 'model', 'rigid', 'lldf-shared', 'lldf-lever', 'lldf-fg', 'lldf-next', 'lldf-opt', 'ut', 'pl', 'applicability', 'shear-sp', 'reltension', 'holddown', 'pierblock', 'rating-along', 'demands', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'worked', 'worked-stress', 'worked-strength', 'worked-end', 'worked-hdr'];
const W = loadShared('steps.js', 'lldf.js', ...PBDF, ...ENG.map(n => path.join(APP, `engine/${n}.js`)));
const M = W.PSBModel, D = W.PSBDesign, SL = W.SharedLLDF;
const J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''}: ${a} vs ${b}`);
const cell = (P, g) => { const B = W.PSBBridge, k = P.types.findIndex((t, i) => B.typeLines(P, i).includes(g)); const i = D.cellInputs(P, k, g); return { i, R: W.PSBHoldDown.compute(J(i)) }; };
const bridge = (nb, bays, oh, L, f) => { const P = M.newProject(); P.xs.nb = nb; P.xs.bays = bays.slice(); P.xs.ohL = P.xs.ohR = oh; P.spans.lengths = Array.isArray(L) ? L.slice() : [L]; if (f) f(P); return M.importJSON(M.exportJSON(P)).project; };
function shared(P, c) {
  const i = c.i, G = c.R.g, cp = c.R.cp, de1 = D.deOf(P, 1), den = D.deOf(P, P.xs.nb);
  return SL.computeBridge({ type: 'k', L: +i.L, spans: [+i.L], ts: +i.ts, depth: G.h, skew: 0, skewV: null, OL: +P.xs.ohL, OR: +P.xs.ohR, rL: +P.xs.ohL - de1, rR: +P.xs.ohR - den,
    Nb: P.xs.nb, spacings: P.xs.bays.slice(), I: G.I, A: G.A, eg: (G.h + (+i.th) + (+i.ts) / 2) - G.yb, n: cp.Ecg / cp.Ecd, boxB: 0, boxI: 0, boxJ: 0, truckGaps: [] });
}
const MATRIX = () => [
  ['5@9 L100', bridge(5, [9, 9, 9, 9], 3, 100)], ['5@9 L60', bridge(5, [9, 9, 9, 9], 3, 60)], ['5@9 L140', bridge(5, [9, 9, 9, 9], 3, 140)],
  ['4@16 L120', bridge(4, [16, 16, 16], 3.5, 120)], ['oh1.5', bridge(5, [9, 9, 9, 9], 1.5, 100)], ['oh5', bridge(5, [9, 9, 9, 9], 5, 100)],
  ['oh0.5 (d_e < -1)', bridge(5, [9, 9, 9, 9], 0.5, 100)],
  ['unequal 8/10/10/8', bridge(5, [8, 10, 10, 8], 3, 100)], ['unequal 6/16/6', bridge(4, [6, 16, 6], 3, 100)], ['skew 35', bridge(5, [9, 9, 9, 9], 3, 100, P => { P.xs.skews = [35, 35]; })],
  ['skew 50 unequal', bridge(5, [8, 10, 10, 8], 3, 100, P => { P.xs.skews = [50, 50]; })], ['nb3', bridge(3, [9, 9], 3, 90)], ['nb3 unequal', bridge(3, [8, 11], 3, 100)],
  ['S17', bridge(5, [17, 17, 17, 17], 4, 130)], ['S17 unequal', bridge(4, [12, 18, 12], 3.5, 120)], ['ts9', bridge(5, [9, 9, 9, 9], 3, 100, P => { P.base.ts = 9; })],
  ['BT-54', bridge(5, [8, 8, 8, 8], 3, 90, P => { P.base.girder = 'PCI BT-54'; })], ['Type III', bridge(5, [8, 8, 8, 8], 3, 70, P => { P.base.girder = 'AASHTO Type III'; })],
  ['NEBT 1600', bridge(5, [9, 9, 9, 9], 3, 100, P => { P.base.girder = 'MassDOT NEBT 1600'; })], ['3-span', bridge(5, [9, 9, 9, 9], 3, [80, 110, 80])],
  ['road 22 ft (2 lanes of 11 ft)', bridge(3, [9.5, 9.5], 3, 80)]
];

test('LLSH-K every type (k) line = shared/lldf.js computeBridge (before skew); DF = r_M, c_V of the line × those', () => {
  let n = 0;
  for (const [name, P] of MATRIX()) {
    for (let g = 1; g <= P.xs.nb; g++) {
      const c = cell(P, g), m = shared(P, c).members[g - 1], df = c.R.df;
      assert.ok(df.sh, `${name} G${g}: df.sh`);
      if (df.nl1) continue;
      near(df.dfmRaw, m.gM, 1e-12, `${name} G${g} g_M`); near(df.dfvRaw, m.gV, 1e-12, `${name} G${g} g_V`);
      near(c.R.dfm, m.gM * df.skM, 1e-12, `${name} G${g} DF_M`); near(c.R.dfv, m.gV * df.skV, 1e-12, `${name} G${g} DF_V`);
      near(c.R.fat.dfFat, m.fatM, 1e-12, `${name} G${g} fatigue (no skew)`);
      n++;
    }
  }
  assert.ok(n >= 80, 'lines ' + n);
});

test('LLSH-K hand check: 4 @ 16 ft, w = 52 ft, N_L = 4; G1 shear by the rigid section of 3 lanes (was 2 lanes: 1.0625)', () => {
  const P = bridge(4, [16, 16, 16], 3.5, 120), c = cell(P, 1), df = c.R.df;
  // girders 0, 16, 32, 48 ft: x̄ = 24, X_ext = 24, Σx² = 2(24² + 8²) = 1280; d_e = 3.5 − 1.5 = 2.0 ft; e_j = 24 + 2 − 5 − 12 j = 21, 9, −3, −15
  // n = 1: 1.2(1/4 + 24·21/1280) = 0.7725; n = 2: 1.0(2/4 + 24·30/1280) = 1.0625; n = 3: 0.85(3/4 + 24·27/1280) = 1.06781; n = 4: 0.65(1 + 24·12/1280) = 0.79625
  const r3 = 0.85 * (3 / 4 + 24 * 27 / 1280);
  assert.equal(df.sh.NL, 4); assert.equal(c.i.loads.NL, 4); near(df.sh.roadway, 52, 1e-9, 'w');
  near(df.rigid, r3, 1e-12, 'R (3 lanes)'); assert.equal(df.rigidNL, 3);
  near(df.rigid1, 1.2 * (1 / 4 + 24 * 21 / 1280), 1e-12, 'R_1');
  // e_V g_V2 = (0.6 + 2/10)(0.2 + 16/12 − (16/35)²) = 0.8(1.32435) = 1.05948; lever (one lane) 1.2 · 0.5(16/16 + 10/16) = 0.975
  near(df.dfvRaw, Math.max(0.8 * (0.2 + 16 / 12 - Math.pow(16 / 35, 2)), 1.2 * 0.5 * (1 + 10 / 16), r3), 1e-12, 'g_V = R');
  near(c.R.dfv, 1.067813, 1e-6, 'DF_V 1.0678');
  near(W.PSBRigid.rigidOf([0, 16, 32, 48], 1, 2, 2).R, 1.0625, 1e-12, 'before: the entered N_L = 2 (default) gave 1.0625');
});

test('LLSH-K N_L = INT(w/12) from the roadway, whatever is entered', () => {
  for (const [bays, oh, NL] of [[[9, 9, 9, 9], 3, 3], [[6, 6, 6], 2, 1], [[16, 16, 16], 3.5, 4], [[9.5, 9.5], 3, 2], [[12, 12, 12, 12], 4, 4]]) {
    const P = bridge(bays.length + 1, bays, oh, 100); P.base.loads.NL = 1;
    const Q = M.importJSON(M.exportJSON(P)).project, w = bays.reduce((a, v) => a + v, 0) + 2 * (oh - 1.5);
    assert.equal(W.PSBRigid.lanesOf(w), NL, 'lanes of ' + w);
    for (let g = 1; g <= Q.xs.nb; g++) assert.equal(cell(Q, g).i.loads.NL, NL, `w ${w} G${g}`);
  }
});

test('LLSH-K worked steps: the pairs reproduce the values used; the rigid-section note names N_L from the roadway', () => {
  for (const [P, g] of [[bridge(4, [16, 16, 16], 3.5, 120), 1], [bridge(5, [8, 10, 10, 8], 3, 100), 5], [bridge(5, [9, 9, 9, 9], 0.5, 100), 1], [bridge(3, [9, 9], 3, 90), 2], [bridge(5, [17, 17, 17, 17], 4, 130), 1]]) {
    const c = cell(P, g), K = W.PSBWorked.loads(c.i, c.R);
    let n = 0; K.pairs.forEach(p => { if (/^ld\./.test(p.id) && p.engine != null && p.shown != null) { n++; near(p.shown, p.engine, 1e-9, p.id); } });
    assert.ok(n >= 6, 'pairs ' + n);
    if (c.R.df.ext) { const r = K.steps.find(s => /(^|\.)rigid$/.test(s.id)); assert.ok(r && /N_L = \d lanes \(N_L from the clear roadway/.test(r.note), 'rigid note'); }
  }
});
