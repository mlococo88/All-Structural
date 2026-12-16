// Steel Bridge Design DKOH (2026-12-16, engineer request and decisions): the thickened deck overhang, deck.tOH (in, optional): the overhang's
// total thickness from the deck edge to the exterior girder's top flange tip (a step at the flange tip), both sides. It adds
// b_x (t_OH − t)/12 w_c to the exterior girders' DC1 (b_x = o − b_f,0/2), the same slab to the deck overhang loads (DK3, DK6, DK7, DK8), and the
// thicker section to DK8 at the barrier face; it fills the Constructibility tab's t_OH. Not in the composite section properties. Made-up bridges only.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const W = loadShared(...['units.js', 'steps.js', 'lldf.js', 'deck.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/owners.js', 'engine/lldf.js', 'engine/loads.js', 'engine/deck.js', 'engine/constructibility.js'].map(E)));
const M = W.SBDModel, DK = W.SBDDeck, LD = W.SBDLoads;
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m || ''}: ${a} vs hand ${b}`);
const BAR = { eeTL: 'TL-4', eeRw: 120, eeLc: 10, eeMc: 17, eeH: 34 };
const hand = (tOH, o) => { const P = M.newProject(); P.deck.ts = 8.5; P.deck.tdeck = 8.5; if (tOH != null) P.deck.tOH = tOH;
  P.deckDesign = { on: true, barBot: 0.31, sBot: 6, coverB: 1.0, barTop: 0.31, sTop: 6, coverT: 2.5, ...(o || {}) }; return P; };
const loads = P => { const q = LD.fromModel(P, { girder: 0 }); return LD.compute(q.b, q.p); };

test('saved data: deck.tOH optional; absent: every result as before; round trip; validation', () => {
  const P0 = hand(), P1 = hand(); P1.deck.tOH = undefined; delete P1.deck.tOH;
  assert.equal('tOH' in M.defaultProject().deck, false); assert.equal('tOH' in M.newProject().deck, false);
  const a = loads(P0).dead; assert.equal(a.ohx, undefined);
  const P = hand(10.5), back = M.importJSON(M.exportJSON(P)).project; assert.equal(back.deck.tOH, 10.5);
  assert.equal(M.validate(hand(10.5)).errors.filter(e => e.path === 'deck.tOH').length, 0);
  assert.equal(M.validate(hand(8)).errors.filter(e => e.path === 'deck.tOH').length, 1, 'thinner than the deck: an error');
  assert.equal(M.validate(hand(8.5)).errors.filter(e => e.path === 'deck.tOH').length, 0, 'equal: allowed (no thickening)');
});

test('DC1 hand check: t_OH 10.5 in on an 8.5 in deck; exterior girders only', () => {
  const R0 = loads(hand()).dead, R = loads(hand(10.5)).dead, N = R.N, wc = R.uc, bf = R.bf;
  const bL = R.ub[0] - bf / 2, bR = R.Wd - R.ub[N - 1] - bf / 2;
  near(R.ohb[0], bL, 1e-12, 'b_x left'); near(R.ohb[1], bR, 1e-12, 'b_x right');
  const dL = bL * 2 / 12 * wc, dR = bR * 2 / 12 * wc;
  near(R.deck[0] - R0.deck[0], dL, 1e-12, 'G1 extra'); near(R.deck[N - 1] - R0.deck[N - 1], dR, 1e-12, 'Gn extra');
  near(R.dc1[0] - R0.dc1[0], dL, 1e-12, 'G1 DC1');
  for (let i = 1; i < N - 1; i++) assert.equal(R.deck[i], R0.deck[i], `G${i + 1} unchanged`);
  const st = R.steps.find(s => s.id === 'dl.G1.deck'); assert.ok(Object.is(st.value, R.deck[0])); assert.match(st.eq, /t_\{OH\}/);
  console.log(`       o_L ${R.ub[0].toFixed(3)} ft, b_f,0 ${(bf * 12).toFixed(2)} in, b_x ${bL.toFixed(4)} ft, w_c ${wc.toFixed(3)} kcf: Δw = ${bL.toFixed(4)}(2/12)(${wc.toFixed(3)}) = ${dL.toFixed(5)} klf; G1 deck ${R0.deck[0].toFixed(4)} → ${R.deck[0].toFixed(4)} klf`);
});

test('deck: overhang loads, DK3 and DK8 at the barrier face with the thicker section', () => {
  const A = DK.calc(hand(null, BAR)), B = DK.calc(hand(10.5, BAR)), dd = loads(hand(10.5)).dead;
  ['L', 'R'].forEach((sd, k) => { const bx = dd.ohb[k], q = 2 / 12 * dd.uc, oh = B.oh[sd].O.oh, dM = q * ((oh) ** 2 - (oh - bx) ** 2) / 2;
    near(B.oh[sd].O.MohDC - A.oh[sd].O.MohDC, dM, 1e-12, `${sd} M_DC extra`);
    assert.ok(B.oh[sd].O.DC.some(L => L.id === 'ohx'));
    near(B.oh[sd].cap.Mn, A.oh[sd].cap.Mn, 1e-12, 'design section M_n unchanged (in t_s)');
    const e = B.ee.cases.find(z => z.key === `ee${sd}1`), s = e.s;
    assert.ok(e.cT, 'barrier face in the thickened overhang');
    const As = 0.31 * 12 / 6, d = 10.5 - 2.5 - Math.sqrt(0.31 * 4 / Math.PI) / 2, a = As * 60 / (0.85 * B.in.fc * 12), Mn = As * 60 * (d - a / 2) / 12;
    near(e.Mn, Mn, 1e-9, 'M_n at the face');
    const dMs = q * ((s) ** 2 - Math.max(s - bx, 0) ** 2) / 2, eA = A.ee.cases.find(z => z.key === `ee${sd}1`);
    near(e.MDC - eA.MDC, dMs, 1e-12, 'DL at the face');
    if (sd === 'L') console.log(`       L: o ${oh.toFixed(3)} ft, b_x ${bx.toFixed(3)} ft: ΔM_DC = ${dM.toFixed(4)} kip-ft/ft; DK3 ${A.oh.L.cap.dc.toFixed(3)} → ${B.oh.L.cap.dc.toFixed(3)}; barrier face (s ${s.toFixed(3)} ft): d ${d.toFixed(3)} in, a ${a.toFixed(3)} in, M_n ${eA.Mn.toFixed(3)} → ${Mn.toFixed(3)}, ratio ${eA.r.toFixed(3)} → ${e.r.toFixed(3)}`);
  });
  assert.ok(B.steps.some(s => s.id === 'dk.eeL1.MnT'));
});

test('Constructibility fill: t_OH from the thickened overhang', () => {
  assert.equal(W.SBDConstr.ohFill(hand(10.5), 0).vals.tOH, 10.5); assert.equal(W.SBDConstr.ohFill(hand(), 0).vals.tOH, 8.5);
});
