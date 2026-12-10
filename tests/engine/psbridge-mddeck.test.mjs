// MDTAB (2026-12-10): PS Bridge, the MassDOT Part II deck table (Dwg 7.2.2) as the owner's minimum (apps/ps-bridge/engine/mddeck.js).
// Check case (fixlog/ps-bridge.md MDTAB): MassDOT NEBT 1600, two 100 ft spans made continuous, S = 9 ft, t_s = 8 in, b_eff = 108 in.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { loadShared, test, ROOT } from './harness.mjs';
const APP = path.join(ROOT, 'apps/ps-bridge');
const page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const W = loadShared(...[...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => path.join(APP, m[1])));
const J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const N = W.PSBMdDeck.NAMES;
function cell(girder, spans, f) { const M = W.PSBModel, P = M.newProject(); P.base.girder = girder; P.base.owner = 'MassDOT'; P.base.deck.on = true; P.spans.lengths = spans;
  if (spans.length > 1) P.spans.continuity = 'composite'; if (f) f(P); W.PSBBridge.fill(P); const P2 = M.importJSON(M.exportJSON(P)).project;
  const c = W.PSBBridge.cells(P2).find(z => z.g === 2), i = W.PSBDesign.cellInputs(P2, c.k, 2); return { i, R: W.PSBHoldDown.compute(J(i)) }; }
const ck = (R, k) => R.checks.find(c => c.n === N[k]);

test('MDTAB check case: NEBT 1600, 2 × 100 ft continuous, S 9 ft: the 9\'-0" row of Dwg 7.2.2 (8 in, #5 at 6 in, #4 at 6 in)', () => {
  const { i, R } = cell('MassDOT NEBT 1600', [100, 100]), q = R.mdDeck;
  assert.equal(q.T.Srow, 9); assert.equal(q.T.t, 8); assert.equal(q.T.trB, 5); assert.equal(q.T.lgT, 4);
  near(q.T.AsTr, 0.62, 1e-12, 'A_s,tab = 12 (0.31) / 6'); near(q.AsB, 12 * 0.31 / 6, 1e-12, 'bottom entered (the default #5 at 6)');
  near(q.beff, 108, 1e-9, 'b_eff'); near(q.AsLgReq, 2 * 0.40 * 108 / 12, 1e-12, 'A_s,tab over the pier = 2 (0.40)(108/12) = 7.20 in²');
  for (const k of ['t', 'b', 'p', 'l']) assert.ok(ck(R, k) && ck(R, k).pass, k);
  near(ck(R, 'l').r, 7.2 / 16, 1e-12, 'pier ratio 7.20 / 16');
  // the worked steps show the engine's values
  const D = W.PSBWorkedHDR.deck(i, R), F = W.PSBWorkedStrength.flexure(i, R);
  ['dk.md.row', 'dk.md.t', 'dk.md.AsTab', 'dk.md.b', 'dk.md.p'].forEach(id => assert.ok(D.steps.some(s => s.id === id), id));
  ['fx.md.lgReq', 'fx.md.lg'].forEach(id => assert.ok(F.steps.some(s => s.id === id), id));
  [...D.pairs, ...F.pairs].forEach(p => near(p.shown, p.engine, 1e-9 * Math.max(1, Math.abs(p.engine)), p.id));
});

test('MDTAB: less than the table fails (thickness 7.5 in, #4 bars at 6 in, A_s over the pier 6 in²)', () => {
  const { R } = cell('MassDOT NEBT 1600', [100, 100], P => { P.base.ts = 7.5; Object.assign(P.base.deck, { barBot: 0.20, barTop: 0.20 }); P.base.cont.As = 6; });
  assert.equal(ck(R, 't').pass, false); near(ck(R, 't').r, 8 / 7.5, 1e-12, 't');
  assert.equal(ck(R, 'b').pass, false); near(ck(R, 'b').r, 0.62 / 0.40, 1e-12, 'bottom 0.62 / 0.40 = 1.55');
  assert.equal(ck(R, 'p').pass, false); assert.equal(ck(R, 'l').pass, false); near(ck(R, 'l').r, 7.2 / 6, 1e-12, 'pier 7.20 / 6');
});

test('MDTAB: applies to MassDOT NEBT and spread box beams only; outside 5–15 ft a note; deck design off: no transverse checks', () => {
  assert.ok(cell('MassDOT B36-33 spread', [80]).R.mdDeck, 'spread box');
  for (const [g, own] of [['PCI BT-72', 'MassDOT'], ['MassDOT NEBT 1000', 'AASHTO'], ['MassDOT B36-33 adj.', 'MassDOT']]) {
    const { R } = cell(g, [80], P => { P.base.owner = own; }); assert.equal(R.mdDeck, undefined, g + ' ' + own); assert.ok(!R.checks.some(c => /MassDOT Part II/.test(c.n)));
  }
  const { R: Ro } = cell('MassDOT NEBT 1000', [80], P => { P.xs.bays = P.xs.bays.map(() => 16); }); assert.ok(Ro.mdDeck && Ro.mdDeck.out, 'outside: ' + JSON.stringify(Ro.mdDeck)); assert.ok(!Ro.checks.some(c => /MassDOT Part II/.test(c.n)));
  const { R: Rf } = cell('MassDOT NEBT 1000', [80], P => { P.base.deck.on = false; }); assert.ok(Rf.mdDeck && Rf.mdDeck.AsB == null); assert.ok(!Rf.checks.some(c => /MassDOT Part II/.test(c.n)));
});
