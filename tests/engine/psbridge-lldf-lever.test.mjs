// apps/ps-bridge LV-3 (2026-12-01; fixlog/ps-bridge.md): the lever rule of AASHTO LRFD 10th Ed. Art. 4.6.2.2 for I-girders / bulb tees (type k)
// with three girders (Tables 4.6.2.2.2b-1, 4.6.2.2.3a-1, 4.6.2.2.2d-1, 4.6.2.2.3b-1: N_b = 3) or a spacing above 16 ft (Art. 4.6.2.2.1),
// engine/lldf-lever.js (window.PSBLldfLever) over the frozen engine's distFactors. Made-up bridges (PCI BT-72).
//   1. Every in-range bridge (N_b ≥ 4, S ≤ 16 ft; the harness B designs, a new project, unequal bays, skew, the LL-O options, a box beam and
//      NEXT with N_b = 3): no inputs.lever and every result equal to the app without engine/lldf-lever.js.
//   2. N_b = 3 and S = 17 ft: the factors of every girder line = shared/lldf.js computeBridge (lldf.html) for the same bridge, and the hand checks.
//   3. Unequal bays (PS-19 rigid section on the real lines) keeps the lever-rule term; LL-O "exterior not less than interior" compares with it.
//   4. The worked steps ld.lv.* reproduce the engine's values; the step text names the rule.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
import { TAB_CASES } from './psbridge-tab-cases.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const PBDF = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const ENG = ['sections', 'model', 'rigid', 'lldf-shared', 'lldf-lever', 'lldf-fg', 'lldf-next', 'lldf-opt', 'ut', 'pl', 'applicability', 'shear-sp', 'reltension', 'holddown', 'pierblock', 'rating-along', 'demands', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'worked', 'worked-stress', 'worked-strength', 'worked-end', 'worked-hdr'];
const load = list => loadShared('steps.js', 'lldf.js', ...PBDF, ...list.map(n => path.join(APP, `engine/${n}.js`)));
const W = load(ENG), W0 = load(ENG.filter(n => n !== 'lldf-shared', 'lldf-lever'));
const M = W.PSBModel, D = W.PSBDesign, SL = W.SharedLLDF;
const J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''}: ${a} vs ${b}`);
const strip = R => JSON.stringify(R, (k, v) => (typeof v === 'function' ? 'fn' : typeof v === 'number' && !isFinite(v) ? String(v) : v));
const cell = (Wx, P, g) => { const B = Wx.PSBBridge, k = P.types.findIndex((t, i) => B.typeLines(P, i).includes(g)); const i = Wx.PSBDesign.cellInputs(P, k, g); return { i, R: Wx.PSBHoldDown.compute(J(i)) }; };
/* a new project (PCI BT-72, t_s = 8 in, barriers 1.5 ft) with nb girders at the bays, overhangs oh, span L */
const bridge = (Mx, nb, bays, oh, L, f) => { const P = Mx.newProject(); P.xs.nb = nb; P.xs.bays = bays.slice(); P.xs.ohL = P.xs.ohR = oh; P.spans.lengths = [L]; if (f) f(P); return Mx.importJSON(Mx.exportJSON(P)).project; };
/* shared/lldf.js computeBridge of the same bridge (the lldf.html engine) */
function shared(P, c) {
  const i = c.i, G = c.R.g, cp = c.R.cp, de1 = D.deOf(P, 1), den = D.deOf(P, P.xs.nb);
  const p = { type: 'k', L: +i.L, spans: [+i.L], ts: +i.ts, depth: G.h, skew: +i.loads.skew || 0, skewV: null, OL: +P.xs.ohL, OR: +P.xs.ohR, rL: +P.xs.ohL - de1, rR: +P.xs.ohR - den,
    Nb: P.xs.nb, spacings: P.xs.bays.slice(), I: G.I, A: G.A, eg: (G.h + (+i.th) + (+i.ts) / 2) - G.yb, n: cp.Ecg / cp.Ecd, boxB: 0, boxI: 0, boxJ: 0, truckGaps: [] };
  return SL.computeBridge(p);
}

test('LV-3 in range (N_b >= 4, S <= 16 ft) and other shapes: no lever rule (df.lv); DF_M, DF_V, fatigue = the app without engine/lldf-lever.js (LLSH-K: the shared factors = the engine\'s in range)', () => {
  const cases = Object.assign({
    newProject: M.newProject(), skew35: bridge(M, 5, [9, 9, 9, 9], 3, 100, P => { P.xs.skews = [35, 35]; }), unequal: bridge(M, 4, [6, 16, 6], 3, 100),
    s16: bridge(M, 4, [16, 16, 16], 3.5, 120), lldfopt: bridge(M, 5, [8, 10, 10, 8], 3, 100, P => { P.xs.lldf = { skewV: 'ext', extMin: true }; }),
    box3: bridge(M, 3, [4, 4], 2, 60, P => { P.base.girder = 'AASHTO BIII-36 (27in)'; }), next3: bridge(M, 3, [8, 8], 2, 60, P => { P.base.girder = 'NEXT 36F'; })
  }, TAB_CASES(() => M.defaultProject()));
  let n = 0;
  for (const [name, P0] of Object.entries(cases)) {
    const P = M.importJSON(M.exportJSON(J(P0))).project, P2 = W0.PSBModel.importJSON(W0.PSBModel.exportJSON(J(P0))).project;
    const lines = P.types ? [...new Set(P.types.flatMap((t, k) => W.PSBBridge.typeLines(P, k)))] : [];
    for (const g of lines) {
      const a = cell(W, P, g), b = cell(W0, P2, g);
      if (!/box3|next3/.test(name)) { assert.equal(a.R.df.lv, undefined, `${name} G${g}: df.lv`); const D0 = a.R.df; if (a.i.lever && +a.i.ts > 0 && a.i.loads.dfAuto && !D0.isNext && !D0.nx && !D0.fg && !D0.pci) assert.ok(a.R.df.sh, `${name} G${g}: df.sh`); }
      else { assert.ok(a.R.df.fg || a.R.df.isNext, `${name}: a box / NEXT (${a.i.girder})`); assert.equal(strip(a.R), strip(b.R), `${name} G${g}: result`); }
      ['dfm', 'dfv'].forEach(f => near(a.R[f], b.R[f], 1e-12, `${name} G${g} ${f}`)); if (a.R.fat) near(a.R.fat.dfFat, b.R.fat.dfFat, 1e-12, `${name} G${g} fatigue`); n++;
    }
  }
  assert.ok(n >= 30, 'cells ' + n);
});

test('LV-3 N_b = 3 (3 @ 9 ft, L 90 ft) and S = 17 ft: every line = shared/lldf.js (lldf.html); hand checks', () => {
  const runs = [['nb3', bridge(M, 3, [9, 9], 3, 90)], ['nb3skew', bridge(M, 3, [9, 9], 3, 90, P => { P.xs.skews = [35, 35]; })], ['s17', bridge(M, 5, [17, 17, 17, 17], 4, 130)], ['nb3s17', bridge(M, 3, [17, 17], 4, 130)],
    ['nb3unequal', bridge(M, 3, [8, 11], 3, 100)], ['s17unequal', bridge(M, 4, [12, 18, 12], 3.5, 120)]];
  const got = {};
  for (const [name, P] of runs) {
    for (let g = 1; g <= P.xs.nb; g++) {
      const c = cell(W, P, g), m = shared(P, c).members[g - 1];
      assert.ok(c.i.lever, `${name} G${g}: inputs.lever (LLSH-K: every line of a complete cross-section)`); assert.equal(!!c.R.df.lv, P.xs.nb === 3 || D.lineS(P, g) > 16, `${name} G${g}: df.lv`);
      near(c.R.dfm, m.gM, 1e-12, `${name} G${g} DF_M`); near(c.R.dfv, m.gV, 1e-12, `${name} G${g} DF_V`);
      if (!c.R.df.ext && !(+c.i.loads.skew > 0)) near(c.R.fat.dfFat, m.fatM, 1e-12, `${name} G${g} fatigue`);   // the engine's fatigue factor has no skew reduction (as before)
      got[`${name}.${g}`] = c.R;
    }
  }
  // hand checks. 3 @ 9 ft, overhangs 3 ft, traffic faces 1.5 ft in: girders 3, 12, 21 ft from the left deck edge, roadway 1.5 to 22.5 ft (21 ft:
  // two lanes, 3.6.1.1.1). Interior G2, one truck: a wheel on G2 (c = 1) and one 6 ft away (c = 1 − 6/9): R = 0.5(1 + 0.3333) = 0.6667, g = 1.2 R
  const g1 = 1.2 * 0.5 * (1 + 3 / 9);
  // two trucks (4 ft apart): wheels s, s+6, s+10, s+16 with 3.5 ≤ s ≤ 4.5: c = (s−3)/9 + (s+3)/9 + (11−s)/9 + (5−s)/9 = 16/9; R = 8/9, m = 1.0
  const g2 = 1.0 * 0.5 * 16 / 9;
  const i2 = got['nb3.2'];
  near(i2.df.lv.l1.df, g1, 1e-12, 'lever 1'); near(i2.df.lv.l2.df, g2, 1e-12, 'lever 2');
  near(i2.dfv, Math.max(g1, g2), 1e-12, 'g_V int = lever'); near(i2.dfv, 0.888889, 1e-6, 'g_V 0.8889');
  near(i2.dfm, Math.max(Math.min(i2.df.lv.eq.m1, g1), Math.min(i2.df.lv.eq.m2, g2)), 1e-12, 'g_M int = max(min(eq, lever))');
  near(i2.df.lv.eq.v2, 0.2 + 9 / 12 - Math.pow(9 / 35, 2), 1e-12, 'the equation kept in lv.eq (0.8839)');
  // S = 17 ft (5 girders, overhangs 4 ft, faces 1.5 ft: girders at 4, 21, 38, 55, 72 ft; roadway 73 ft, 6 lanes). Interior G2: one truck
  // c = 1 + 11/17 → g = 1.2(0.5)(28/17) = 0.9882; two trucks, a wheel 6 ft left of G2: c = 11/17 + 1 + 13/17 + 7/17 = 48/17 → R = 24/17,
  // m = 1.0: 1.4118 (three trucks: 56/17 → 0.85(28/17) = 1.4000, less)
  const s2 = got['s17.2'];
  near(s2.df.lv.l1.df, 1.2 * 0.5 * 28 / 17, 1e-12, 'S17 lever 1'); near(s2.df.lv.l2.df, 24 / 17, 1e-12, 'S17 lever 2');
  near(s2.dfm, 24 / 17, 1e-12, 'S17 g_M int'); near(s2.dfv, 24 / 17, 1e-12, 'S17 g_V int'); near(s2.fat.dfFat, 0.5 * 28 / 17, 1e-12, 'S17 fatigue int = lever 1 / 1.2');
  // exterior G1 (d_e = 4 − 1.5 = 2.5 ft): wheels 3.5, 9.5 (one truck): c = 17.5/17 + 11.5/17 → 1.2(0.5)(29/17) = 1.0235; two trucks add 13.5,
  // 19.5: c = 7.5/17 + 1.5/17 → R = 0.5(38/17) = 1.1176 (m 1.0). e g_interior (0.9 + … extrapolated) not used.
  const s1 = got['s17.1'];
  near(s1.df.lever, 1.2 * 0.5 * 29 / 17, 1e-12, 'S17 ext lever 1'); near(s1.df.lv.tM, 19 / 17, 1e-12, 'S17 ext lever 2'); near(s1.dfm, Math.max(19 / 17, s1.df.lever, s1.df.rigid), 1e-12, 'S17 ext g_M');
  near(s1.dfm, 1.117647, 1e-6, 'S17 ext 1.1176');
});

test('LV-3 unequal bays: the rigid section on the real lines (PS-19) keeps the lever-rule term; LL-O compares with the lever-rule interior', () => {
  const P = bridge(M, 3, [8, 11], 3, 100), c = cell(W, P, 3);
  assert.ok(c.i.rigidX && c.R.df.rigidX && c.R.df.lv, 'rigid + lever');
  near(c.R.df.dfmRaw, Math.max(c.R.df.lv.tM, c.R.df.lever, c.R.df.rigid), 1e-12, 'g_M ext'); near(c.R.df.dfvRaw, Math.max(c.R.df.lv.tV, c.R.df.lever, c.R.df.rigid), 1e-12, 'g_V ext');
  const Q = bridge(M, 5, [17, 17, 17, 17], 4, 130, X => { X.xs.lldf = { extMin: true }; }), e = cell(W, Q, 1), i = cell(W, Q, 2);
  assert.ok(e.R.df.opt && e.R.df.opt.int && e.R.df.opt.int.lv, 'LL-O interior by the lever rule');
  near(e.R.df.opt.int.dfm, i.R.dfm, 1e-12, 'interior DF_M compared'); near(e.R.dfm, Math.max(e.R.df.opt.dfm0, i.R.dfm), 1e-12, 'ext raised to the interior');
});

test('LV-3 worked steps: ld.lv.* reproduce the engine values and name the rule', () => {
  for (const [P, g] of [[bridge(M, 3, [9, 9], 3, 90), 2], [bridge(M, 3, [9, 9], 3, 90), 1], [bridge(M, 5, [17, 17, 17, 17], 4, 130), 2], [bridge(M, 5, [17, 17, 17, 17], 4, 130), 5]]) {
    const c = cell(W, P, g), K = W.PSBWorked.loads(c.i, c.R), ids = K.steps.map(s => s.id);
    assert.ok(ids.some(id => id.startsWith('ld.lv.')), 'lv steps'); let n = 0;
    K.pairs.forEach(p => { if (/^ld\.(lv\.|m1|m2|v1|v2|dfmRaw|dfvRaw|dfm$|dfv$)/.test(p.id)) { n++; near(p.shown, p.engine, 1e-9, p.id); } });
    assert.ok(n >= 8, 'pairs ' + n);
    const txt = K.steps.map(s => s.label + ' ' + (s.ref || '')).join(' ');
    if (P.xs.nb === 3) assert.match(txt, /lever rule \((Table 4\.6\.2\.2\.3a-1|Tables 4\.6\.2\.2\.2d-1 and 4\.6\.2\.2\.3b-1|Tables 4\.6\.2\.2\.2b-1 and 4\.6\.2\.2\.3a-1), N_b = 3\)/);
    else assert.match(txt, /Art\. 4\.6\.2\.2\.1, S > 16/);
    const m1 = K.steps.find(s => s.id === 'ld.m1'); if (!c.R.df.ext) near(m1.value, c.R.df.lv.eq.m1, 0, 'g_M1 step = the equation');
  }
});
