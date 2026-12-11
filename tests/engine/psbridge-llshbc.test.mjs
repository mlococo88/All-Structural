// apps/ps-bridge LLSH-BC (2026-12-11; fixlog/ps-bridge.md): spread box beams (MassDOT B36 / B48 spread) as cross-section type (b) / (c)
// of Table 4.6.2.2.1-1, from shared/lldf.js (engine/lldf-shared.js adjustBC). Made-up bridges.
//   1. Every line of a matrix (B36-33 / B48-42, N_b 4–5, S 8–12 ft, unequal bays, skew 0/20/35/50°, overhangs): DF_M, DF_V =
//      SharedLLDF.computeBridge type 'bc' (lldf.html) of the same bridge with the line's own S (equal bays: the same) and its skew;
//      fatigue = g_M,1 r_M / 1.2 = shared fatM; df.bc and df.sh set.
//   2. Hand check, B36-33 @ 9 ft, L 90 ft, 5 girders, overhangs 3 ft, traffic faces 1.5 ft (d_e 1.5 ft), no skew: interior and exterior.
//   3. The worked steps: pairs reproduce, the type (b) / (c) steps are there; applicability family 'bc' with its ranges.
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
const bridge = (girder, nb, bays, oh, L, f) => { const P = M.newProject(); P.base.girder = girder; P.xs.nb = nb; P.xs.bays = bays.slice(); P.xs.ohL = P.xs.ohR = oh; P.spans.lengths = [L]; if (f) f(P); return M.importJSON(M.exportJSON(P)).project; };
function shared(P, c, skew) {
  const i = c.i, de1 = D.deOf(P, 1), den = D.deOf(P, P.xs.nb);
  return SL.computeBridge({ type: 'bc', L: +i.L, spans: [+i.L], ts: +i.ts, depth: c.R.g.h, skew, skewV: null, OL: +P.xs.ohL, OR: +P.xs.ohR, rL: +P.xs.ohL - de1, rR: +P.xs.ohR - den,
    Nb: P.xs.nb, spacings: P.xs.bays.slice(), I: 0, A: 0, eg: 0, n: 1, boxB: 0, boxI: 0, boxJ: 0, truckGaps: [] });
}
const B36 = 'MassDOT B36-33 spread', B48 = 'MassDOT B48-42 spread';
const MATRIX = () => [
  ['B36 5@9 L90', bridge(B36, 5, [9, 9, 9, 9], 3, 90), 0], ['B48 5@10 L110', bridge(B48, 5, [10, 10, 10, 10], 3, 110), 0],
  ['B36 4@12 L80', bridge(B36, 4, [12, 12, 12], 3.5, 80), 0], ['B48 5@8 L120', bridge(B48, 5, [8, 8, 8, 8], 2.5, 120), 0],
  ['B36 skew 20', bridge(B36, 5, [9, 9, 9, 9], 3, 90, P => { P.xs.skews = [20, 20]; }), 20],
  ['B36 skew 35', bridge(B36, 5, [9, 9, 9, 9], 3, 90, P => { P.xs.skews = [35, 35]; }), 35],
  ['B48 skew 50', bridge(B48, 5, [10, 10, 10, 10], 3, 110, P => { P.xs.skews = [50, 50]; }), 50],
  ['B36 oh 5', bridge(B36, 5, [9, 9, 9, 9], 5, 90), 0]
];

test('LLSH-BC every spread box line = shared/lldf.js computeBridge type (b) / (c); fatigue = shared fatM', () => {
  let n = 0;
  for (const [name, P, sk] of MATRIX()) {
    for (let g = 1; g <= P.xs.nb; g++) {
      const c = cell(P, g), df = c.R.df, m = shared(P, c, sk).members[g - 1];
      assert.ok(df.sh && df.bc, `${name} G${g}: df.bc`); assert.equal(df.sh.type, 'bc');
      if (df.nl1) continue;
      near(c.R.dfm, m.gM, 1e-12, `${name} G${g} DF_M`); near(c.R.dfv, m.gV, 1e-12, `${name} G${g} DF_V`);
      near(c.R.fat.dfFat, m.fatM, 1e-12, `${name} G${g} fatigue`);
      assert.equal(df.rigid, 0, 'no rigid section');
      n++;
    }
  }
  assert.ok(n >= 35, 'lines ' + n);
});

test('LLSH-BC hand check: B36-33 @ 9 ft, L 90 ft, d 33 in, d_e 1.5 ft (before: type (k))', () => {
  const P = bridge(B36, 5, [9, 9, 9, 9], 3, 90), ci = cell(P, 3), ce = cell(P, 1), S = 9, L = 90, d = 33;
  const x = S * d / (12 * L * L), m1 = Math.pow(S / 3, 0.35) * Math.pow(x, 0.25), m2 = Math.pow(S / 6.3, 0.6) * Math.pow(x, 0.125);
  const v1 = Math.pow(S / 10, 0.6) * Math.pow(d / (12 * L), 0.1), v2 = Math.pow(S / 7.4, 0.8) * Math.pow(d / (12 * L), 0.1);
  // interior: g_M = max(0.4554, 0.6006) = 0.6006; g_V = max(0.6888, 0.8251) = 0.8251 (no skew: r_M = c_V = 1)
  near(m2, 0.60059, 5e-5, 'm2'); near(v2, 0.82512, 5e-5, 'v2');
  near(ci.R.dfm, Math.max(m1, m2), 1e-12, 'int DF_M'); near(ci.R.dfv, Math.max(v1, v2), 1e-12, 'int DF_V');
  // exterior, d_e = 3 − 1.5 = 1.5 ft: e_M = 0.97 + 1.5/28.5 = 1.02263, e_V = 0.80 + 0.15 = 0.95; lever (one lane): wheels 2 and 8 ft from the
  // traffic face, x = d_e − 2 = −0.5 and −6.5 ft from G1: R = 0.5(9 − 0.5)/9 + 0.5(9 − 6.5)/9 = 0.61111; g = 1.2 R = 0.73333
  const eM = 0.97 + 1.5 / 28.5, eV = 0.95, lev = 1.2 * (0.5 * 8.5 / 9 + 0.5 * 2.5 / 9);
  near(ce.R.df.lever, lev, 1e-12, 'lever'); near(lev, 0.733333, 1e-6, 'lever value');
  near(ce.R.dfm, Math.max(lev, eM * m2), 1e-12, 'ext DF_M'); near(ce.R.dfv, Math.max(lev, eV * v2), 1e-12, 'ext DF_V');
  // before (type k equations, the engine's own): sh.eng
  assert.ok(ci.R.df.sh.eng.dfm > ci.R.dfm, 'type (k) was higher for the interior moment');
});

test('LLSH-BC worked steps and applicability', () => {
  for (const [P, g] of [[bridge(B36, 5, [9, 9, 9, 9], 3, 90, Q => { Q.xs.skews = [35, 35]; }), 1], [bridge(B36, 5, [9, 9, 9, 9], 3, 90, Q => { Q.xs.skews = [35, 35]; }), 3], [bridge(B48, 4, [12, 12, 12], 3.5, 80), 4]]) {
    const c = cell(P, g), K = W.PSBWorked.loads(c.i, c.R), ids = K.steps.map(s => s.id);
    let n = 0; K.pairs.forEach(p => { if (/^ld\./.test(p.id) && p.engine != null && p.shown != null) { n++; near(p.shown, p.engine, 1e-9, p.id); } });
    assert.ok(n >= 3, 'pairs ' + n);
    for (const id of ['ld.bc.type', 'ld.m1', 'ld.m2', 'ld.v1', 'ld.v2', 'ld.skM', 'ld.skV', 'ld.dfmRaw', 'ld.dfvRaw', 'ld.dfm', 'ld.dfv']) assert.ok(ids.includes(id), id + ' in ' + ids.join(' '));
    if (c.R.df.ext) for (const id of ['ld.bc.eM', 'ld.bc.eV', 'ld.bc.lev1.g']) assert.ok(ids.includes(id), id);
    const st = id => K.steps.find(s => s.id === id);
    near(st('ld.skM').value, c.R.df.skM, 1e-12, 'r_M'); near(st('ld.skV').value, c.R.df.skV, 1e-12, 'c_V');
    const ap = c.R.ap; assert.equal(ap.family, 'bc'); assert.ok(ap.items.some(q => q.key === 'd'), 'd item'); assert.equal(ap.level === 'fail', false, 'inside the ranges');
  }
});
