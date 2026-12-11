// apps/ps-bridge INCL-1 (2026-12-01; fixlog/ps-bridge.md): the Analysis table's Strength I minimum branch (M_u −, V_u −) with the minimum
// permanent-load factors of AASHTO LRFD 10th Ed. Table 3.4.1-2 where the permanent load reduces the effect (engine/strmin.js, window.PSBStrMin),
// applied after the frozen engine. Made-up bridges (PCI BT-72).
//   1. Every value but the two columns is unchanged: the result with engine/strmin.js = the result without it, M_StrI_neg / V_StrI_neg and
//      R.strMin left out (checks, ratings, every other diagram value).
//   2. Hand checks: a simple span at midspan (0.90 DC + 0.65 DW, no live-load minimum), the support shear, a two-span continuous unit near the
//      pier (DC positive, LL negative), an owner η = 1.1025 (η_min = 1/η), a noncomposite utility (UT, UF).
//   3. The worked steps an.MuMin / an.VuMin reproduce the values.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
import { TAB_CASES } from './psbridge-tab-cases.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const PBDF = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const ENG = ['sections', 'model', 'rigid', 'lldf-shared', 'lldf-lever', 'lldf-fg', 'lldf-next', 'lldf-opt', 'ut', 'pl', 'applicability', 'shear-sp', 'haunch', 'reltension', 'holddown', 'strmin', 'pierblock', 'rating-along', 'demands', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'worked'];
const load = list => loadShared('steps.js', 'lldf.js', 'deck.js', ...PBDF, ...list.map(n => path.join(APP, `engine/${n}.js`)));
const W = load(ENG), W0 = load(ENG.filter(n => n !== 'strmin'));
const M = W.PSBModel;
const J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''}: ${a} vs ${b}`);
const strip = R => JSON.stringify(R, (k, v) => (k === 'M_StrI_neg' || k === 'V_StrI_neg' || k === 'strMin' ? undefined : typeof v === 'function' ? 'fn' : typeof v === 'number' && !isFinite(v) ? String(v) : v));
const cell = (Wx, P, g) => { const B = Wx.PSBBridge, k = P.types.findIndex((t, i) => B.typeLines(P, i).includes(g)); const i = Wx.PSBDesign.cellInputs(P, k, g); return { i, R: Wx.PSBHoldDown.compute(J(i)) }; };
const imp = (Mx, P) => Mx.importJSON(Mx.exportJSON(J(P))).project;
const cont2 = Mx => { const P = Mx.newProject(); P.spans.lengths = [100, 100]; P.spans.continuity = 'composite'; P.xs.skews = [0, 0, 0]; Mx === M ? W.PSBBridge.syncSpans(P) : W0.PSBBridge.syncSpans(P); return P; };
/* the minimum branch by hand from the station's unfactored columns: η LL + Σ (Q > 0 ? η_min γ_min Q : η γ_max Q) */
const hand = (r0, e, eta, ut) => {
  const M_ = e === 'M', X0 = M_ ? r0.M_StrI_neg : r0.V_StrI_neg, DC = M_ ? r0.M_DC : r0.V_DC, DW = M_ ? r0.M_DW : r0.V_DW;
  const ll = X0 / eta - 1.25 * DC - 1.5 * DW - (ut || 0), em = Math.min(1, 1 / eta);
  const f = (Q, a, b) => (Q > 0 ? em * b * Q : eta * a * Q);
  return { ll, v: eta * ll + f(DC, 1.25, 0.90) + f(DW, 1.5, 0.65) };
};

test('INCL-1: only M_StrI_neg / V_StrI_neg change (every other value, check and rating as without engine/strmin.js)', () => {
  const cases = Object.assign({ newProject: M.newProject(), cont2: cont2(M) }, TAB_CASES(() => M.defaultProject()));
  let n = 0, nChanged = 0;
  for (const [name, P0] of Object.entries(cases)) {
    const P = imp(M, P0), P2 = imp(W0.PSBModel, P0);
    const lines = P.types ? [...new Set(P.types.flatMap((t, k) => W.PSBBridge.typeLines(P, k)))] : [];
    for (const g of lines) {
      const a = cell(W, P, g), b = cell(W0, P2, g);
      assert.equal(strip(a.R), strip(b.R), `${name} G${g}: result`); n++;
      if (a.R.strMin) { assert.equal(JSON.stringify(a.R.strMin.M0), JSON.stringify(b.R.diagrams.map(r => r.M_StrI_neg)), `${name}: M0`); nChanged += a.R.strMin.nM + a.R.strMin.nV; }
      // the maximum branch is the same and the minimum is never above it
      a.R.diagrams.forEach((r, i) => { assert.equal(r.M_StrI_pos, b.R.diagrams[i].M_StrI_pos); assert.ok(r.M_StrI_neg <= b.R.diagrams[i].M_StrI_neg + 1e-9, `${name} ${i}`); assert.ok(r.V_StrI_neg <= b.R.diagrams[i].V_StrI_neg + 1e-9); });
    }
  }
  assert.ok(n >= 20 && nChanged > 0, `cells ${n}, changed ${nChanged}`);
});

test('INCL-1 hand checks: simple span midspan and support; continuous unit near the pier; owner η', () => {
  // simple span (new project, G2): midspan M_LL− = 0, so M_u,min = 0.90 M_DC + 0.65 M_DW; at x = 0 V_DC > 0: 0.90 V_DC + 0.65 V_DW + 1.75 V_LL−
  const P = imp(M, M.newProject()), a = cell(W, P, 2), b = cell(W0, imp(W0.PSBModel, M.newProject()), 2), D = a.R.diagrams, D0 = b.R.diagrams;
  const im = D.reduce((k, r, i) => Math.abs(r.x - a.R.L / 2) < Math.abs(D[k].x - a.R.L / 2) ? i : k, 0), r = D[im], r0 = D0[im];
  assert.equal(r.M_LLneg, 0);
  near(r.M_StrI_neg, 0.90 * r.M_DC + 0.65 * r.M_DW, 1e-9, 'M_u,min midspan');
  near(r0.M_StrI_neg, 1.25 * r.M_DC + 1.50 * r.M_DW, 1e-9, 'engine (before)');
  near(D[0].V_StrI_neg, 0.90 * D[0].V_DC + 0.65 * D[0].V_DW + 1.75 * D[0].V_LLneg, 1e-9, 'V_u,min support');
  near(D0[0].V_StrI_neg, 1.25 * D[0].V_DC + 1.50 * D[0].V_DW + 1.75 * D[0].V_LLneg, 1e-9, 'V engine (before)');
  const last = D.length - 1; near(D[last].V_StrI_neg, D0[last].V_StrI_neg, 1e-9, 'right support: V_DC < 0, γ_p max kept');
  // continuous unit (2 × 100 ft, composite), span 1, G2: a station near the pier with M_DC > 0 and M_LL− < 0
  const Pc = imp(M, cont2(M)), c = cell(W, Pc, 2), c0 = cell(W0, imp(W0.PSBModel, cont2(W0.PSBModel)), 2);
  const k = c.R.diagrams.findIndex((q, i) => q.x > 0.7 * c.R.L && q.M_DC > 0 && q.M_LLneg < 0);
  assert.ok(k > 0, 'a station with M_DC > 0 and M_LL− < 0');
  const h = hand(c0.R.diagrams[k], 'M', 1);
  near(c.R.diagrams[k].M_StrI_neg, h.v, 1e-9, 'continuous M_u,min');
  assert.ok(c.R.diagrams[k].M_StrI_neg < c0.R.diagrams[k].M_StrI_neg - 1, 'the minimum is smaller there');
  // at the pier: M_DC < 0 (DC2 continuous) and M_DW < 0: γ_p max kept
  const kp = c.R.diagrams.length - 1, rp = c.R.diagrams[kp];
  if (rp.M_DC <= 0 && rp.M_DW <= 0) near(rp.M_StrI_neg, c0.R.diagrams[kp].M_StrI_neg, 1e-9, 'pier: γ_p max');
  // owner η = 1.05 × 1.05 (RIDOT η_R, η_I): η_min = 1/η
  const Po = M.newProject(); Po.base.owner = 'RIDOT'; Po.base.opt = Object.assign({}, Po.base.opt, { etaR: true, etaI: true });
  const o = cell(W, imp(M, Po), 2), o0 = cell(W0, imp(W0.PSBModel, Po), 2), eta = o.R.own ? o.R.own.eta : 1;
  near(eta, 1.1025, 1e-12, 'η'); const ho = hand(o0.R.diagrams[0], 'V', eta);
  near(o.R.diagrams[0].V_StrI_neg, ho.v, 1e-9, `owner η = ${eta}`);
});

test('INCL-1 inputs.ut directly: the parts and the value at midspan and the support', () => {
  const P = imp(M, M.newProject()), i = W.PSBDesign.cellInputs(P, 0, 2), i0 = W0.PSBDesign.cellInputs(imp(W0.PSBModel, M.newProject()), 0, 2);
  const ut = { wUT: 0.30, wUF: 0.10, wNC0: +i.loads.wNC || 0 };
  [i, i0].forEach(x => { x.ut = ut; x.loads = Object.assign({}, x.loads, { wNC: (+x.loads.wNC || 0) + 0.40 }); });
  const R = W.PSBHoldDown.compute(J(i)), R0 = W0.PSBHoldDown.compute(J(i0)), L = R.L;
  assert.ok(R.ut && R.strMin, 'R.ut');
  const im = R.diagrams.reduce((k, r, j) => Math.abs(r.x - L / 2) < Math.abs(R.diagrams[k].x - L / 2) ? j : k, 0), x = R.diagrams[im].x, r = R.diagrams[im], r0 = R0.diagrams[im];
  const MUT = 0.30 * x * (L - x) / 2, MUF = 0.10 * x * (L - x) / 2, DCp = r.M_DC - MUT - MUF;
  // engine/ut.js's branch: 1.25 M_DC + 1.5 M_DW + (0.65 − 1.25) M_UT − 1.25 M_UF (UF absent); M_LL− = 0
  near(r0.M_StrI_neg, 1.25 * r.M_DC + 1.5 * r.M_DW - 0.6 * MUT - 1.25 * MUF, 1e-9, 'ut.js branch (before)');
  near(r.M_StrI_neg, 0.90 * DCp + 0.65 * r.M_DW + 0.65 * MUT, 1e-9, 'M_u,min with UT / UF');
  const VUT = 0.30 * L / 2, VUF = 0.10 * L / 2, s = R.diagrams[0], s0 = R0.diagrams[0];
  near(s0.V_StrI_neg, 1.25 * s.V_DC + 1.5 * s.V_DW + 0.25 * VUT + 1.75 * s.V_LLneg, 1e-9, 'ut.js shear branch (before)');
  near(s.V_StrI_neg, 0.90 * (s.V_DC - VUT - VUF) + 0.65 * s.V_DW + 0.65 * VUT + 1.75 * s.V_LLneg, 1e-9, 'V_u,min with UT / UF');
});

test('INCL-1 worked steps an.MuMin, an.VuMin reproduce the values', () => {
  for (const P0 of [M.newProject(), cont2(M)]) {
    const P = imp(M, P0), c = cell(W, P, 2), A = W.PSBWorked.analysis(c.i, c.R), S = A.steps;
    const f = id => S.find(s => s.id === id);
    const m = f('an.MuMin'), v = f('an.VuMin');
    assert.ok(m && v, 'steps');
    ['an.MuMin', 'an.VuMin'].forEach(id => { const q = A.pairs.find(z => z.id === id); assert.ok(q, id); near(q.shown, q.engine, 1e-9, id + ' shown'); });
    const im = c.R.diagrams.reduce((k, r, j) => Math.abs(r.x - c.R.L / 2) < Math.abs(c.R.diagrams[k].x - c.R.L / 2) ? j : k, 0);
    near(m.value, c.R.diagrams[im].M_StrI_neg, 1e-9, 'MuMin'); near(v.value, c.R.diagrams[0].V_StrI_neg, 1e-9, 'VuMin');
    assert.match(m.note, /Table 3\.4\.1-2/);
  }
});
