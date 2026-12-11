// apps/ps-bridge LLSH-PIER (2026-12-11; fixlog/ps-bridge.md): the negative moment near an interior support of a continuous unit with the
// distribution factor at L = ½(L_1 + L_2) (AASHTO LRFD 10th Ed. Table C4.6.2.2.1-1; engine/lldf-pier.js). Made-up bridges (PCI BT-72).
//   1. 80-110-80 ft, 5 girders at 9 ft: span 2 (both ends at piers, L_pier 95 ft both) and span 1 (right end): DF_M,pier = the girder's DF_M
//      of a 95 ft span (the same chain); in the region M_w < 0 the negative moment = DF_M,pier × per lane, elsewhere DF_M × per lane;
//      the pier design's M_LL,n = −DF_M,pier M_LL,lane; the positive moment and the shears unchanged.
//   2. No change: a simple span, entered distribution factors, two equal assumed spans.
//   3. Worked steps ld.pier.* and an.pier.dfm / pier.MLL reproduce the values.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const PBDF = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const ENG = ['sections', 'model', 'rigid', 'lldf-shared', 'lldf-pier', 'lldf-lever', 'lldf-fg', 'lldf-next', 'lldf-opt', 'ut', 'pl', 'applicability', 'shear-sp', 'reltension', 'fatskew', 'holddown', 'pierblock', 'rating-along', 'demands', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'worked', 'worked-stress', 'worked-strength', 'worked-end', 'worked-hdr'];
const W = loadShared('steps.js', 'lldf.js', ...PBDF, ...ENG.map(n => path.join(APP, `engine/${n}.js`)));
const M = W.PSBModel, D = W.PSBDesign;
const J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''}: ${a} vs ${b}`);
const run = (P0, g, s) => { const P = J(P0), B = W.PSBBridge; (P.types || []).forEach(t => { t.span = s; }); const k = Math.max(0, (P.types || []).findIndex((t, j) => B.typeLines(P, j).includes(g))); const i = D.cellInputs(P, k, g); return { i, R: W.PSBHoldDown.compute(J(i)) }; };
const bridge = (L, f) => { const P = M.newProject(); P.xs.nb = 5; P.xs.bays = [9, 9, 9, 9]; P.xs.ohL = P.xs.ohR = 3; P.spans.lengths = L.slice(); if (L.length > 1) P.spans.continuity = 'composite'; if (f) f(P); return M.importJSON(M.exportJSON(P)).project; };
const dfAt = (i, L) => { const j = J(i); j.L = L; if (j.cont) j.cont.on = false; return W.PSBHoldDown.compute(j).dfm; };

test('LLSH-PIER 80-110-80: DF_M,pier at L = 95 ft in the pier regions; the pier design uses it', () => {
  const P = bridge([80, 110, 80]);
  for (const [g, s] of [[3, 2], [1, 2], [3, 1]]) {
    const { i, R } = run(P, g, s), p = R.pierDF;
    assert.ok(i.cont && i.cont.on, 'continuity on'); assert.ok(p, `G${g} span ${s}: pierDF`);
    assert.equal(p.sides.length, s === 2 ? 2 : 1);
    const d95 = dfAt(i, 95), dS = dfAt(i, s === 2 ? 110 : 80);
    near(R.dfm, dS, 1e-12, 'span DF unchanged');
    p.sides.forEach(q => { near(q.Lavg, 95, 1e-12, 'L_pier'); near(q.dfmP, d95, 1e-12, `G${g} s${s} ${q.side} DF_M,pier`); near(q.r, d95 / dS, 1e-12, 'r'); assert.ok(q.n >= 2, 'nodes'); });
    // the pier design
    const c = R.cont, nd = c.pier.nd; assert.ok(nd.Mn0 != null, 'Mn0');
    near(c.MLLn, -d95 * nd.Mn0, 1e-9, 'M_LL,n = −DF_M,pier M_LL,lane');
    if (s === 2) { const d0 = R.diagrams[0], dm = R.diagrams.reduce((b, r) => (Math.abs(r.x - 55) < Math.abs(b.x - 55) ? r : b));
      near(d0.M_LLneg, d95 * R.fe.endL.Mn0, 1e-6, 'envelope at the left pier: DF_M,pier × per lane');
      const fe = W.PBD.contFE(R.fe.spans, R.fe.s); assert.ok(fe.Mw(dm.x) > 0, 'midspan outside the region'); near(dm.M_LLneg, dS * fe.at(dm.x, 'Mn'), 1e-6, 'midspan: the span DF');
      near(dm.M_LLpos, dS * fe.at(dm.x, 'Mp'), 1e-6, 'positive moment: the span DF'); }
    if (g === 3 && s === 2) console.log(`  LLSH-PIER hand values: span 2 interior DF_M (L 110) ${dS.toFixed(4)}, DF_M,pier (L 95) ${d95.toFixed(4)}; M_LL,lane ${nd.Mn0.toFixed(1)} kip-ft; M_LL,n ${(-dS * nd.Mn0).toFixed(1)} → ${c.MLLn.toFixed(1)}`);
  }
});

test('LLSH-PIER no change: simple span, entered DF, one span entered (assumed two equal spans)', () => {
  assert.equal(run(bridge([100]), 3, 1).R.pierDF, undefined, 'simple');
  const P = bridge([80, 110, 80], Q => { Q.base.loads.dfAuto = false; Q.base.loads.dfm = 0.7; Q.base.loads.dfv = 0.8; });
  assert.equal(run(P, 3, 2).R.pierDF, undefined, 'entered DF');
  const Q = bridge([100], X => { X.base.cont = Object.assign({}, X.base.cont, { on: true }); }); const r = run(Q, 3, 1).R;
  if (r.pierDF) r.pierDF.sides.forEach(q => near(q.r, 1, 1e-12, 'assumed equal spans: r = 1'));
});

test('LLSH-PIER worked steps: ld.pier.* and the pier design steps reproduce', () => {
  const P = bridge([80, 110, 80]), { i, R } = run(P, 3, 2), K = W.PSBWorked.loads(i, R), ids = K.steps.map(s => s.id);
  for (const id of ['ld.pier.l.L', 'ld.pier.l.dfm', 'ld.pier.l.r', 'ld.pier.r.L', 'ld.pier.r.dfm']) assert.ok(ids.includes(id), id);
  K.pairs.forEach(p => { if (/^ld\.pier/.test(p.id)) near(p.shown, p.engine, 1e-9, p.id); });
  const S = W.PSBWorkedStrength && W.PSBWorkedStrength.flexure ? W.PSBWorkedStrength.flexure(i, R) : null;
  if (S) { const st = S.steps.find(z => /pier\.MLL$/.test(z.id)); assert.ok(st, 'pier.MLL'); near(st.value, R.cont.MLLn, 1e-9, 'pier.MLL value');
    S.pairs.forEach(p => { if (/pier\./.test(p.id) && p.shown != null) near(p.shown, p.engine, 1e-6, p.id); }); assert.ok(S.steps.some(z => /pier\.dfm$/.test(z.id)), 'pier.dfm'); }
  else console.log('  (PSBWorkedStrength.flexure not found: strength steps not checked here)');
});
