// apps/steel-bridge SBLB (2026-12-01, engineer decision "we should fix that"): ONE input for the deck's longitudinal bars.
// Made-up bridges only. engine/model.js deckRebar / rebarAt / validate, engine/sections.js rebarIn / withRebar / plastic / card.
//   1. the bars: A_r = A_b b_eff / s on each line's b_eff, centroid = clear cover + transverse bar + half the bar (d_b = sqrt(4 A_b / pi)), hand-checked;
//   2. App. D6.1 positive M_p with the bars (#5 at 6 in, b_eff 45 in, include on), hand-checked: 9756.21 kip-ft (Case I);
//   3. not entered: simple spans A_r = 0 (M_p with "include" = M_p without rebar); continuous: an input error on deckDesign.barLongTop;
//   4. a project saved before (deck.rebar areas, no bars): its areas and centroids as saved, every value as the same areas given directly;
//      once bars are picked (deck.longBars) the saved areas are not used; nothing deleted;
//   5. the new template's bars; LB_DEF = SBDDeck.DEF; rebarIn leaves an area layer as it is.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const W = loadShared(...['units.js', 'steps.js', 'lldf.js', 'deck.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/owners.js', 'engine/lldf.js', 'engine/loads.js', 'engine/deck.js'].map(E)));
const M = W.SBDModel, S = W.SBDSections, DK = W.SBDDeck;
const J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs hand ${b}`);
const pos = { D: 60, tw: 0.5625, topB: 16, topT: 0.75, botB: 16, botT: 1.125 }, neg = { D: 60, tw: 0.5625, topB: 18, topT: 1.5, botB: 18, botT: 2 };
const mat = { Fyt: 50, Fyb: 50, Fyw: 50, Fyr: 60, fc: 5 };
const bars = (o, P0) => { const P = P0 || M.defaultProject(); P.deckDesign = { on: false, barLongTop: 0.31, sLongTop: 6, barLongBot: 0.31, sLongBot: 6, ...(o || {}) }; return P; };
const card = (P, p, beff, region, inc) => S.card(p, { ts: 8, haunch: 2, beff, rebar: M.deckRebar(P) }, mat, 7, { region, rebarInPositive: !!inc });

test('the bars: A_r = A_b b_eff / s on each b_eff; centroid from the clear cover, the transverse bar and half the bar (hand check)', () => {
  const P = bars(), R = M.deckRebar(P), db = Math.sqrt(4 * 0.31 / Math.PI);
  assert.equal(R.top.src, 'bars'); assert.equal(R.bot.src, 'bars'); near(db, 0.62825, 1e-5, 'd_b #5');
  near(R.top.c, 2.5 + db + db / 2, 1e-12, 'c_rt'); near(R.top.c, 3.4424, 1e-4, 'c_rt'); near(R.bot.c, 1.0 + db + db / 2, 1e-12, 'c_rb'); near(R.bot.c, 1.9424, 1e-4, 'c_rb');
  near(M.rebarAt(P, 45).top.A, 2.325, 1e-12, 'A_rt at 45 in'); near(M.rebarAt(P, 114).top.A, 5.89, 1e-12, 'A_rt at 114 in'); near(M.rebarAt(P, 96).bot.A, 4.96, 1e-12, 'A_rb at 96 in');
  near(M.arTotal(P, 114), 11.78, 1e-12, 'A_r top + bottom');
  const st = card(P, neg, 45, 'neg').steps, at = id => st.find(s => s.id === id);
  assert.ok(at('sec.cr.Art') && at('sec.cr.crt') && at('sec.cr.Arb') && at('sec.cr.crb'), 'worked steps'); near(at('sec.cr.Art').value, 2.325, 1e-12, 'step A_rt'); near(at('sec.cr.crb').value, R.bot.c, 1e-12, 'step c_rb');
  assert.match(at('sec.cr.Art').sub, /0\.310.*45\.00.*6\.00/);
});

test('App. D6.1 positive M_p with the bars (#5 at 6 in, b_eff 45 in, include on): 9756.21 kip-ft, Case I (hand check)', () => {
  const P = bars(), c = card(P, pos, 45, 'pos', true), R = M.rebarAt(P, 45);
  const Ps = 0.85 * 5 * 45 * 8, Pc = 50 * 16 * 0.75, Pw = 50 * 60 * 0.5625, Pt = 50 * 16 * 1.125, Prt = 60 * R.top.A, Prb = 60 * R.bot.A, D = 60;
  assert.ok(Pt + Pw >= Pc + Ps + Prt + Prb, 'Case I: PNA in the web');
  const Y = D / 2 * ((Pt - Pc - Ps - Prt - Prb) / Pw + 1), Mp = (Pw / (2 * D) * (Y * Y + (D - Y) ** 2) + Ps * (Y + 0.75 + 2 + 4) + Prt * (Y + 0.75 + 2 + 8 - R.top.c) + Prb * (Y + 0.75 + 2 + R.bot.c) + Pc * (Y + 0.375) + Pt * (D - Y + 0.5625)) / 12;
  near(Y, 3.1733, 1e-4, 'Ybar'); near(Mp, 9756.21, 0.01, 'hand M_p'); assert.equal(c.pl.cs, 'I'); near(c.Mp, Mp, 1e-6, 'app M_p');
  near(card(P, pos, 45, 'pos', false).Mp, 9485.27, 0.01, 'excluded');
});

test('not entered: simple spans A_r = 0 (no error; "include" adds nothing); continuous: an input error on deckDesign.barLongTop', () => {
  const P = M.defaultProject(); delete P.deckDesign; const R = M.deckRebar(P);   // a new project (deck.longBars) with its bars cleared: the template areas kept for older copies are not used
  assert.equal(R.top.src, 'none'); assert.equal(R.bot.src, 'none'); assert.equal(R.none, true); assert.equal(R.cont, true);
  const e = M.validate(P).errors; assert.ok(e.some(q => q.path === 'deckDesign.barLongTop' && /Continuous girder: enter the longitudinal deck bars/.test(q.msg)), JSON.stringify(e));
  const Q = J(P); Q.spans = { lengths: [120], continuity: 'simple' }; Q.girders[0].segments = [{ ...pos, x0: 0, x1: 120 }]; Q.xs.skews = [0, 0]; Q.framing.splices = [];
  assert.deepEqual(J(M.validate(Q).errors), []);
  near(card(Q, pos, 45, 'pos', true).Mp, card(Q, pos, 45, 'pos', false).Mp, 1e-9, 'M_p with include = without rebar'); near(card(Q, pos, 45, 'pos', true).Mp, 9485.27, 0.01, 'M_p');
  const N = J(P); N.deck.composite = false; assert.ok(!M.validate(N).errors.some(q => /^deckDesign/.test(q.path)), 'noncomposite: no deck bars needed');
  const one = bars({ barLongBot: undefined, sLongBot: undefined }); assert.ok(!M.validate(one).errors.some(q => /^deckDesign/.test(q.path)), 'top bars only: no error');
  const part = bars({ sLongBot: undefined }); assert.ok(M.validate(part).warnings.some(q => q.path === 'deckDesign.barLongBot'), 'bar without spacing: a warning');
});

test('a project saved before (deck.rebar, no bars): the areas and centroids as saved, results as the same areas given directly; picked bars replace them', () => {
  const P = M.defaultProject(); delete P.deckDesign; delete P.deck.longBars; P.deck.rebar = { top: { A: 6.6, c: 2.5 }, bot: { A: 3.2, c: 1.75 } }; const t = JSON.stringify(P);
  const R = M.deckRebar(P); assert.deepEqual([R.top.src, R.top.A, R.top.c, R.bot.src, R.bot.A, R.bot.c], ['legacy', 6.6, 2.5, 'legacy', 3.2, 1.75]); assert.equal(R.legacy, true);
  assert.deepEqual(J(M.validate(P).errors), []); assert.equal(JSON.stringify(P), t, 'nothing written');
  for (const [p, be, rg] of [[pos, 114, 'pos'], [neg, 114, 'neg'], [neg, 45, 'neg'], [pos, 96, 'pos']]) for (const inc of [false, true]) {
    const a = card(P, p, be, rg, inc), b = S.card(p, { ts: 8, haunch: 2, beff: be, rebar: { top: { A: 6.6, c: 2.5 }, bot: { A: 3.2, c: 1.75 } } }, mat, 7, { region: rg, rebarInPositive: inc });
    const v = x => JSON.stringify([x.Mp, x.cr, x.c3, x.cn, x.Dc, x.Dcp, x.Rh, x.pl], (k, y) => (k === 'steps' ? undefined : y));   // the values (the legacy layer adds a flagged step)
    assert.equal(v(a), v(b), `${rg} ${be} ${inc}`); }
  // one layer picked (a project saved with DKL bars): that layer from its bars, the other as saved
  const Q = J(P); Q.deckDesign = { on: false, barLongBot: 0.31, sLongBot: 8 }; const RQ = M.deckRebar(Q); assert.deepEqual([RQ.top.src, RQ.bot.src], ['legacy', 'bars']);
  // the card's pickers were used (deck.longBars): the saved areas are not used any more, and are kept
  Q.deck.longBars = true; const RL = M.deckRebar(Q); assert.deepEqual([RL.top.src, RL.bot.src], ['none', 'bars']); assert.deepEqual(J(Q.deck.rebar), { top: { A: 6.6, c: 2.5 }, bot: { A: 3.2, c: 1.75 } });
  const back = M.importJSON(M.exportJSON(P)); assert.equal(back.ok, true); assert.deepEqual(J(back.project.deck.rebar), J(P.deck.rebar)); assert.equal(M.deckRebar(back.project).top.src, 'legacy');
});

test('the new template: top #6 at 7.5 in, bottom #5 at 8 in, deck.longBars; deck.rebar kept for an older copy only; LB_DEF is SBDDeck.DEF; rebarIn leaves an area layer as it is', () => {
  [M.defaultProject(), M.newProject()].forEach(P => { assert.equal(P.deck.longBars, true); assert.deepEqual(J(P.deck.rebar), { top: { A: 6.6, c: 2.5 }, bot: { A: 3.2, c: 1.75 } });
    assert.deepEqual(J(P.deckDesign), { on: false, barLongTop: 0.44, sLongTop: 7.5, barLongBot: 0.31, sLongBot: 8 });
    assert.deepEqual(J(M.validate(P).errors), []); });
  const P = M.newProject(); near(M.rebarAt(P, 114).top.A, 6.688, 1e-12, 'top 114'); near(M.rebarAt(P, 114).bot.A, 4.4175, 1e-12, 'bottom 114'); near(M.rebarAt(P, 96).top.A, 5.632, 1e-12, 'top 96');
  near(M.deckRebar(P).top.c, 2.5 + Math.sqrt(4 * 0.31 / Math.PI) + Math.sqrt(4 * 0.44 / Math.PI) / 2, 1e-12, 'c_rt');
  Object.keys(M.LB_DEF).forEach(k => assert.equal(M.LB_DEF[k], DK.DEF[k], k));
  const L = { top: { A: 6.6, c: 2.5 }, bot: { A: 0, c: 1 } }; assert.deepEqual(J(S.rebarIn(L, 50)), J(L));
  const B = S.rebarIn(M.deckRebar(P), 114); assert.deepEqual(J(S.rebarIn(B, 114)), J(B), 'idempotent');
});
