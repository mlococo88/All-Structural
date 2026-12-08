// apps/ps-bridge PSMIX (engineer 2026-12-05; fixlog/ps-bridge.md PSMIX; CLAUDE.md §4): a span of mixed girder types (engine/design.js mix).
//   1. LL-O "Exterior not less than interior" (engine/lldf-opt.js): the exterior line of type T2 (PCI BT-72) compares with the interior line of
//      S_int nearest it (G2, type T3, AASHTO Type IV): DF_int = that line's own interior factor (its K_g), not BT-72's at S_int (before).
//   2. Deck distribution steel (engine/deckdist.js): a neighbour of another top flange width: S_eff = S − (b_tf + b_tf,nbr)/24 + (b_tf − b_w)/24.
//   3. Another type of the same section: the same results; every tab design: inputs as before (= noMix).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { loadShared, test, ROOT } from './harness.mjs';
import { TAB_CASES } from './psbridge-tab-cases.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const files = [...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => m[1]);
const W = loadShared(...files.map(f => path.join(APP, f))), M = W.PSBModel, B = W.PSBBridge, D = W.PSBDesign;
const GIRDERS = vm.runInContext('GIRDERS', W);
const J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''}: ${a} vs ${b}`);
const norm = P => M.importJSON(M.exportJSON(P)).project;
function mixed(f) {
  const P0 = M.newProject(); P0.xs.lldf = { extMin: true }; P0.base.deck.on = true; P0.xs.bays = [12, 12, 12, 12]; if (f) f(P0);
  const P = norm(P0); P.types = B.newTypes(P); B.syncSpans(P);
  const k = B.addType(P, 0, { lines: [2, 3, 4], label: 'Interior IV' }); P.types[k].ovr = Object.assign({}, P.types[k].ovr, { girder: 'AASHTO Type IV' });
  return P;
}
const cellOf = (P, g) => B.cells(P).find(c => c.g === g);
const run = (P, g, noMix) => { const c = cellOf(P, g), i = D.cellInputs(P, c.k, c.g, noMix); return { i, R: W.PSBHoldDown.compute(J(i)) }; };

test('PSMIX 1: exterior BT-72 with Type IV interiors: DF_int = the interior line G2\'s own factor (Type IV K_g); before: BT-72\'s', () => {
  const P = mixed(), e = run(P, 1), i2 = run(P, 2), before = run(P, 1, true);
  const q = e.R.df.opt.int, q0 = before.R.df.opt.int;
  assert.equal(e.i.lldf.int.g, 2); assert.equal(e.i.lldf.int.type, 'Interior IV'); assert.equal(e.i.lldf.int.inp.girder, 'AASHTO Type IV');
  near(q.dfm, i2.R.df.dfm, 1e-12, 'DF_M,int = G2\'s own'); near(q.dfv, i2.R.df.dfv, 1e-12, 'DF_V,int = G2\'s own');
  // by hand: 4.6.2.2.2b-1, two or more lanes: g = 0.075 + (S/9.5)^0.6 (S/L)^0.2 (K_g / (12 L t_s^3))^0.1 with the interior line's K_g
  const L = e.R.L, S = 12, ts = e.i.ts, Kg = r => r.R.df.Kg != null ? r.R.df.Kg : null;
  const KgI = Kg(i2), KgE = Kg(e);
  if (KgI) { const g2 = 0.075 + Math.pow(S / 9.5, 0.6) * Math.pow(S / L, 0.2) * Math.pow(KgI / (12 * L * ts ** 3), 0.1); near(q.m2, g2, 1e-9, 'g_M2,int by hand'); }
  console.log(`  PSMIX 1: L ${L} ft, S ${S} ft, t_s ${ts} in; K_g Type IV ${KgI && KgI.toFixed(0)}, BT-72 ${KgE && KgE.toFixed(0)} in⁴; DF_M,int before ${q0.dfm.toFixed(4)} → after ${q.dfm.toFixed(4)}; DF_V,int ${q0.dfv.toFixed(4)} → ${q.dfv.toFixed(4)}; DF_M,ext ${e.R.df.opt.dfm0.toFixed(4)}; used DF_M ${before.R.df.dfm.toFixed(4)} → ${e.R.df.dfm.toFixed(4)}, DF_V ${before.R.df.dfv.toFixed(4)} → ${e.R.df.dfv.toFixed(4)}`);
  assert.ok(q.dfm < q0.dfm, 'Type IV (smaller K_g) gives a smaller interior moment factor than BT-72');
});

test('PSMIX 2: deck: G1 (BT-72, b_tf 42) next to G2 (Type IV, b_tf 20): S_eff = S − (42 + 20)/24 + (42 − b_w)/24; G2: S − (20 + 42)/24 + (20 − b_w)/24; G3: as before', () => {
  const P = mixed(), S = 12;
  for (const [g, nbr] of [[1, 20], [2, 42], [3, null]]) {
    const { i, R } = run(P, g), dd = R.deck.dd, bt = +R.g.btf, bw = +R.g.bw;
    const hand = S - (bt + (nbr == null ? bt : nbr)) / 24 + (bt - bw) / 24;
    near(dd.Seff, hand, 1e-12, 'G' + g); near(R.deck.distPct, Math.min(220 / Math.sqrt(hand), 67), 1e-12, 'pct G' + g);
    if (nbr == null) assert.equal(i.deckNbr, undefined); else { assert.equal(i.deckNbr.bf, nbr); assert.equal(dd.bfN, nbr); assert.equal(dd.S, S); }
    const b0 = run(P, g, true).R.deck;
    console.log(`  PSMIX 2: G${g} b_tf ${bt}, b_w ${bw}${nbr != null ? `, b_tf,nbr ${nbr}` : ''}: S_eff ${b0.dd.Seff.toFixed(3)} → ${dd.Seff.toFixed(3)} ft; ${b0.distPct.toFixed(2)} → ${R.deck.distPct.toFixed(2)} %`);
    const Wk = W.PSBWorkedHDR.deck(i, R).steps.find(q => q.id === 'dk.distSe'); near(Wk.value, hand, 1e-12, 'worked');
  }
});

test('PSMIX 3: another type of the same section: the same results; every tab design: the inputs = noMix', () => {
  const P = mixed(); P.types[2].ovr = Object.assign({}, P.types[2].ovr, { girder: P.base.girder });   // the same section on every line
  for (const c of B.cells(P)) { const i = D.cellInputs(P, c.k, c.g), R = W.PSBHoldDown.compute(J(i)), R0 = W.PSBHoldDown.compute(J(D.cellInputs(P, c.k, c.g, true)));
    assert.ok(!i.deckNbr, 'G' + c.g + ': the same flange width: no deck change');
    assert.equal(JSON.stringify(R.checks), JSON.stringify(R0.checks), 'G' + c.g + ': another type of the same section: the same results'); assert.equal(R.df.dfm, R0.df.dfm); assert.equal(R.df.dfv, R0.df.dfv); }
  let n = 0;
  for (const [name, P0] of Object.entries(TAB_CASES(() => M.defaultProject()))) {
    const Q = norm(P0); B.fill(Q); if (!B.hasTypes(Q)) continue;
    B.cells(Q).forEach(c => { assert.equal(JSON.stringify(D.cellInputs(Q, c.k, c.g)), JSON.stringify(D.cellInputs(Q, c.k, c.g, true)), `${name} G${c.g}`); n++; });
  }
  assert.ok(n > 0, String(n));
});
