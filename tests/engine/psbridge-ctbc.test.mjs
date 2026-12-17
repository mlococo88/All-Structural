// apps/ps-bridge CTBC (2026-12-17; fixlog/ps-bridge.md): a library box beam (the CTDOT plate boxes) set wider than the beam width + 6 in
// takes the spread box equations, type (b) / (c) of Table 4.6.2.2.1-1, from shared/lldf.js (engine/lldf-shared.js spreadBox), as the
// MassDOT spread boxes (LLSH-BC). Butted boxes keep types (f) / (g) (engine/lldf-fg.js). Made-up bridges.
//   1. Every line of a spread matrix = SharedLLDF.computeBridge type 'bc'; df.bc and df.sh.ctbc set; no df.fg.
//   2. Butted (S = b) and S = b + 6 in: types (f) / (g) as before (df.fg, no df.bc).
//   3. Hand check, BII-48 (33 in) @ 8 ft, L 90 ft, 5 girders, interior: before (f) / after (b, c).
//   4. Applicability: the shear skew correction's range 6.0 ≤ S ≤ 11.5 ft (Table 4.6.2.2.3c-1, types b, c) is tested with a skew.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const PBDF = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const ENG = ['sections', 'model', 'rigid', 'lldf-shared', 'lldf-lever', 'lldf-fg', 'lldf-next', 'lldf-opt', 'ut', 'pl', 'applicability', 'shear-sp', 'reltension', 'fatskew', 'holddown', 'pierblock', 'rating-along', 'demands', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'ownergeo', 'worked', 'worked-stress', 'worked-strength', 'worked-end', 'worked-hdr'];
const W = loadShared('steps.js', 'lldf.js', 'owner-geometry.js', ...PBDF, ...ENG.map(n => path.join(APP, `engine/${n}.js`)));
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
const B48 = 'AASHTO BII-48 (33in)', B36 = 'AASHTO BIII-36 (39in)';

test('CTBC spread CTDOT boxes = shared/lldf.js computeBridge type (b) / (c)', () => {
  let n = 0;
  for (const [name, P, sk] of [['B48 5@8 L90', bridge(B48, 5, [8, 8, 8, 8], 3, 90), 0], ['B36 5@7 L80', bridge(B36, 5, [7, 7, 7, 7], 3, 80), 0],
    ['B48 4@10 skew 30', bridge(B48, 4, [10, 10, 10], 3, 100, P => { P.xs.skews = [30, 30]; }), 30]]) {
    for (let g = 1; g <= P.xs.nb; g++) {
      const c = cell(P, g), df = c.R.df, m = shared(P, c, sk).members[g - 1];
      assert.ok(df.bc && df.sh && df.sh.ctbc, `${name} G${g}: df.bc / ctbc`); assert.ok(!df.fg, 'no (f) / (g)');
      if (df.nl1) continue;
      near(c.R.dfm, m.gM, 1e-12, `${name} G${g} DF_M`); near(c.R.dfv, m.gV, 1e-12, `${name} G${g} DF_V`);
      near(c.R.fat.dfFat, m.fatM, 1e-12, `${name} G${g} fatigue`);
      n++;
    }
  }
  assert.ok(n >= 12, 'lines ' + n);
});

test('CTBC butted boxes (S ≤ b + 6 in) keep types (f) / (g)', () => {
  for (const S of [47.5 / 12, (47.5 + 6) / 12]) {
    const P = bridge(B48, 6, [S, S, S, S, S], 1.5, 90), c = cell(P, 3);
    assert.ok(c.R.df.fg && !c.R.df.bc, `S ${S}: (f) / (g)`);
  }
});

test('CTBC hand check: BII-48 (33 in) @ 8 ft, L 90 ft, interior', () => {
  const P = bridge(B48, 5, [8, 8, 8, 8], 3, 90), c = cell(P, 3), S = 8, L = 90, d = 33;
  const x = S * d / (12 * L * L), m1 = Math.pow(S / 3, 0.35) * Math.pow(x, 0.25), m2 = Math.pow(S / 6.3, 0.6) * Math.pow(x, 0.125);
  const v1 = Math.pow(S / 10, 0.6) * Math.pow(d / (12 * L), 0.1), v2 = Math.pow(S / 7.4, 0.8) * Math.pow(d / (12 * L), 0.1);
  near(c.R.dfm, Math.max(m1, m2), 1e-12, 'DF_M'); near(c.R.dfv, Math.max(v1, v2), 1e-12, 'DF_V');
  // x = S d / (12 L²) = 264 / 97,200 = 0.0027160; m1 = 0.32179, m2 = 0.55143 (governs); v1 = 0.61711, v2 = 0.75092 (governs)
  near(m2, 0.55143, 5e-5, 'm2'); near(v2, 0.75092, 5e-5, 'v2');
  const before = W.PSBLldfFG.compute(c.i, c.R.g, c.R.cp, c.R.df);   // the type (f) result used before CTBC
  console.log(`    before (f): DF_M ${before.dfm.toFixed(4)}, DF_V ${before.dfv.toFixed(4)}; after (b, c): DF_M ${c.R.dfm.toFixed(4)}, DF_V ${c.R.dfv.toFixed(4)}`);
});

test('CTBC applicability: shear skew correction range 6.0 ≤ S ≤ 11.5 ft', () => {
  const ok = cell(bridge(B48, 4, [10, 10, 10], 3, 100, P => { P.xs.skews = [30, 30]; }), 2).R.ap, q = ok.items.find(i => i.key === 'Sv');
  assert.equal(ok.family, 'bc'); assert.ok(q && q.ok, 'S 10 in range');
  const wide = cell(bridge(B48, 4, [12, 12, 12], 3, 100, P => { P.xs.skews = [30, 30]; }), 2).R.ap.items.find(i => i.key === 'Sv');
  assert.ok(wide && !wide.ok, 'S 12 out of range');
  const noSk = cell(bridge(B48, 4, [12, 12, 12], 3, 100), 2).R.ap.items.find(i => i.key === 'Sv');
  assert.equal(noSk, undefined, 'no skew: not tested');
});
