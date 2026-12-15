// Steel Bridge Design DKEE (2026-12-15, engineer request and decisions): DK8, Extreme Event II Design Case 1 of the deck overhang, AASHTO
// LRFD 10th Ed. A13.4.2, from the barrier's R_w, L_c, M_c and H entered per project. Sections: the inside face of the barrier (X = 0) and
// the exterior girder's negative-moment design section, spread at 45° (L_x = L_c + 2H + 2X); DC + DW at 1.0 added; M_u/M_n + T/(A_s f_y) <= 1.
// Made-up bridges only.
//  1. saved data: the inputs optional (not in DEF), blank = no key; absent: no DK8, the checks as before; partly entered: a warning.
//  2. hand check (the default bridge with an 8.5 in slab, #5 at 6 in top): every value of both sections, both sides.
//  3. NG with light top bars; steps, topics, marks; report sub-section.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const W = loadShared(...['units.js', 'steps.js', 'lldf.js', 'deck.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/owners.js', 'engine/lldf.js', 'engine/loads.js', 'engine/deck.js', 'ui/deck.js'].map(E)));
const M = W.SBDModel, DK = W.SBDDeck;
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m || ''}: ${a} vs hand ${b}`);
const BAR = { eeTL: 'TL-4', eeRw: 120, eeLc: 10, eeMc: 17, eeH: 34 };
const hand = o => { const P = M.newProject(); P.deck.ts = 8.5; P.deck.tdeck = 8.5;
  P.deckDesign = { on: true, barBot: 0.31, sBot: 6, coverB: 1.0, barTop: 0.31, sTop: 6, coverT: 2.5, ...(o || {}) }; return P; };

test('saved data: the barrier inputs are optional (not in DEF); absent: no DK8; blank removes the key; partly entered: a warning, no DK8', () => {
  ['eeTL', 'eeRw', 'eeLc', 'eeMc', 'eeH'].forEach(k => assert.equal(k in DK.DEF, false));
  const P0 = hand(), R0 = DK.calc(P0); assert.ok(!R0.checks.some(c => c.id === 'DK8')); assert.equal(R0.ee.ok, false); assert.equal(R0.ee.part, false);
  const txt = M.exportJSON(P0); assert.equal(M.exportJSON(M.importJSON(txt).project), txt);
  const P = hand(BAR), back = M.importJSON(M.exportJSON(P)).project; assert.equal(back.deckDesign.eeMc, 17); assert.ok(DK.calc(back).checks.some(c => c.id === 'DK8'));
  const Pp = hand({ eeRw: 120 }), Rp = DK.calc(Pp); assert.ok(!Rp.checks.some(c => c.id === 'DK8')); assert.ok(Rp.warn.some(w => /Extreme Event II \(DK8\)/.test(w)));
  const el = (k, v) => ({ dataset: { dk: k }, value: v }); const Q = hand(BAR);
  assert.equal(W.SBDDeckUI.onChange(el('eeMc', ''), Q), true); assert.equal('eeMc' in Q.deckDesign, false);
  assert.equal(W.SBDDeckUI.onChange(el('eeTL', ''), Q), true); assert.equal('eeTL' in Q.deckDesign, false);
  W.SBDDeckUI.onChange(el('eeMc', '18.5'), Q); assert.equal(Q.deckDesign.eeMc, 18.5);
  assert.match(W.SBDDeckUI.inputs(P0), /id="dk_eeRw" data-dk="eeRw" value=""/);
});

test('DK8 hand check: R_w 120 kip, L_c 10 ft, M_c 17 kip-ft/ft, H 34 in; both sections, both sides', () => {
  const R = DK.calc(hand(BAR)), EE = R.ee; assert.equal(EE.ok, true);
  const H = 34 / 12, L0 = 10 + 2 * H; near(EE.L0, L0, 1e-12, 'L_c + 2H = 15.667 ft');
  const mAt = (L, s) => L.q != null ? L.q * ((s - Math.min(Math.max(L.x0, 0), s)) ** 2 - (s - Math.min(Math.max(L.x1, 0), s)) ** 2) / 2 : L.w * Math.max(s - L.x, 0);
  let n = 0; ['L', 'R'].forEach(sd => { const q = R.oh[sd], O = q.O, c = q.cap, s1 = O.face, s2 = O.oh - R.in.xneg / 12;
    [[1, s1], [2, s2]].forEach(([k, s]) => { const X = s - s1, Lx = L0 + 2 * X, Mcoll = 17 * L0 / Lx, T = 120 / Lx;
      const DL = O.wSlab * s * s / 2 + [...O.DC, ...O.DW].reduce((t, L) => t + mAt(L, s), 0), Mu = Mcoll + DL, r = Mu / c.Mn + T / (c.As * c.fy);
      const e = EE.cases.find(z => z.key === `ee${sd}${k}`); assert.ok(e, `ee${sd}${k}`);
      near(e.Lx, Lx, 1e-12, 'L_x'); near(e.Mcoll, Mcoll, 1e-12, 'M_coll'); near(e.T, T, 1e-12, 'T'); near(e.MDC + e.MDW, DL, 1e-9, 'DL'); near(e.Mu, Mu, 1e-9, 'M_u'); near(e.r, r, 1e-9, 'ratio');
      if (sd === 'L') console.log(`       ${sd}${k}: s ${s.toFixed(3)} ft, X ${X.toFixed(3)}, L_x ${Lx.toFixed(3)}, M_coll ${Mcoll.toFixed(3)}, T ${T.toFixed(3)}, M_DC+DW ${DL.toFixed(3)}, M_u ${Mu.toFixed(3)}, M_n ${c.Mn.toFixed(3)}, A_s f_y ${(c.As * c.fy).toFixed(3)}, ratio ${r.toFixed(3)}`);
      n++; }); });
  assert.equal(n, 4);
  const c = R.checks.find(x => x.id === 'DK8'), g = EE.cases.reduce((a, q) => (q.r > a.r ? q : a));
  assert.equal(c.r, g.r); assert.equal(c.step, `dk.${g.key}.r`); assert.ok(Object.is(R.steps.find(s => s.id === c.step).value, c.r));
  const T = DK.topics(DK.metaOf(R.steps)); ['ee', 'eeL1', 'eeL2', 'eeR1', 'eeR2'].forEach(k => assert.ok(T.some(t => t.key === k), k));
});

test('NG: #4 at 12 in top bars: DK8 fails, its step is marked; without the barrier the tab says "not checked"', () => {
  const R = DK.calc(hand({ ...BAR, barTop: 0.2, sTop: 12 })), c = R.checks.find(x => x.id === 'DK8'); assert.equal(c.ok, false); assert.ok(c.r > 1);
  assert.ok(R.steps.some(s => /^dk\.ee[LR][12]\.r$/.test(s.id) && s.ok === false));
  const mk = W.SBDDeckUI.marks(R); if (mk) assert.equal(mk.get(c.step), 'fail');
});
