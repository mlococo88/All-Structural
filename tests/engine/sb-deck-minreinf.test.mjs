// Steel Bridge Design DKMR (2026-12-15, engineer request; γ3 by the engineer's decision): DK7, minimum reinforcement of the transverse
// deck bars, AASHTO LRFD 10th Ed. Art. 5.6.3.3: φM_n ≥ min(M_cr, 1.33 M_u), M_cr = γ3 (γ1 f_r) S_c, γ1 = 1.6, γ3 = 0.67 (A615 Grade 60,
// default) or 0.75 (A706 Grade 60, input deckDesign.rebarSpec), S_c = 12 t_s² / 6 per foot, f_r = 0.24 λ √f'c. Made-up bridges only.
//  1. saved data: rebarSpec optional (not in DEF), survives export / import; absent = A615; the input card and onChange (a string).
//  2. hand check (sb-deck-tscrack's bridge: 5 girders at 9 ft, 8.5 in slab, f'c 4 ksi, w_c 0.150 kcf, #5 at 6 in top and bottom).
//  3. NG: a thin slab with light bars where M_cr governs and exceeds φM_n; the steps, topics, report table and Summary.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const W = loadShared(...['units.js', 'steps.js', 'lldf.js', 'deck.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/owners.js', 'engine/lldf.js', 'engine/loads.js', 'engine/deck.js', 'ui/deck.js'].map(E)));
const M = W.SBDModel, DK = W.SBDDeck;
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m || ''}: ${a} vs hand ${b}`);
const hand = o => { const P = M.newProject(); P.xs.bays = P.xs.bays.map(() => 9); P.deck.ts = 8.5; P.deck.tdeck = 8.5;
  P.deckDesign = { on: true, barBot: 0.31, sBot: 6, coverB: 1.0, barTop: 0.31, sTop: 6, coverT: 2.5, ...(o || {}) }; return P; };

test('saved data: rebarSpec optional (not in DEF), stored in P.deckDesign, survives export / import; absent = A615 (γ3 0.67)', () => {
  assert.equal('rebarSpec' in DK.DEF, false);
  const P = hand({ rebarSpec: 'A706' }), back = M.importJSON(M.exportJSON(P)); assert.equal(back.ok, true); assert.equal(back.project.deckDesign.rebarSpec, 'A706');
  assert.equal(DK.calc(back.project).mr.g3, 0.75);
  const P0 = hand(), txt = M.exportJSON(P0), R0 = M.importJSON(txt); assert.equal(M.exportJSON(R0.project), txt, 'a project without rebarSpec: byte-identical');
  assert.equal('rebarSpec' in R0.project.deckDesign, false); assert.equal(DK.calc(P0).mr.spec, 'A615'); assert.equal(DK.calc(P0).mr.g3, 0.67);
  const h = W.SBDDeckUI.inputs(P0); assert.match(h, /id="dk_rebarSpec" data-dk="rebarSpec"><option value="A615" selected>/);
  const el = { dataset: { dk: 'rebarSpec' }, value: 'A706' }; assert.equal(W.SBDDeckUI.onChange(el, P0), true); assert.equal(P0.deckDesign.rebarSpec, 'A706');
});

test('DK7 hand check: 8.5 in slab, f′c 4 ksi: f_r 0.48 ksi, S_c 144.5 in³/ft, M_cr 6.197 (A615) / 6.936 (A706) kip-ft/ft; each section min(M_cr, 1.33 M_u) / φM_n', () => {
  const R = DK.calc(hand()), Q = R.mr; assert.equal(R.in.fc, 4);
  const fr = 0.24 * 1.0 * Math.sqrt(4), Sc = 12 * 8.5 * 8.5 / 6, Mcr = 0.67 * 1.6 * fr * Sc / 12;   // 0.48 ksi; 144.5 in³; 0.67(1.6)(0.48)(144.5)/12 = 6.19616
  near(Q.fr, 0.48, 1e-12, 'f_r'); near(Q.Sc, 144.5, 1e-12, 'S_c'); near(Q.Mcr, Mcr, 1e-12, 'M_cr'); near(Mcr, 6.19616, 1e-5, 'M_cr value');
  near(DK.calc(hand({ rebarSpec: 'A706' })).mr.Mcr, 0.75 * 1.6 * 0.48 * 144.5 / 12, 1e-12, 'M_cr A706 = 6.936');
  assert.equal(Q.cases.length, 4);   // one bay: positive, negative; two overhangs
  const sec = [R.bays[0].pos, R.bays[0].neg, R.oh.L.cap, R.oh.R.cap];
  Q.cases.forEach((q, i) => { const c = sec[i], req = Math.min(Mcr, 1.33 * Math.abs(c.Mu));
    near(q.Mreq, req, 1e-12, q.name); near(q.r, req / c.phiMn, 1e-12, q.name); assert.equal(q.ok, c.phiMn >= req); });
  const c = R.checks.find(x => x.id === 'DK7'), g = Q.cases.reduce((a, q) => (q.r > a.r ? q : a));
  assert.equal(c.r, g.r); assert.equal(c.ok, Q.cases.every(q => q.ok)); assert.equal(c.step, `dk.${g.key}.r`); assert.equal(c.dem.v, g.Mreq); assert.equal(c.cap.v, g.phiMn);
  const st = R.steps.find(s => s.id === c.step); assert.ok(st && Object.is(st.value, c.r));
  assert.ok(R.steps.some(s => s.id === 'dk.mr.Mcr' && Object.is(s.value, Q.Mcr)));
  console.log(`       M_cr ${Q.Mcr.toFixed(4)}; ` + Q.cases.map(q => `${q.key}: M_u ${q.Mu.toFixed(3)}, M_req ${q.Mreq.toFixed(3)} (${q.by}), φM_n ${q.phiMn.toFixed(3)}, ratio ${q.r.toFixed(3)}`).join('; '));
});

test('NG: 10 in slab, #4 at 18 in bottom: M_cr governs over φM_n; the step is NG, the check fails; a non-Grade 60 F_yr warns', () => {
  const P = hand({ barBot: 0.2, sBot: 18 }); P.deck.ts = 10; P.deck.tdeck = 10;
  const R = DK.calc(P), q = R.mr.cases[0], c = R.checks.find(x => x.id === 'DK7');
  assert.equal(q.key, 'mrp1'); assert.equal(q.by, 'Mcr', `M_cr ${R.mr.Mcr} vs 1.33 M_u ${q.M133}`); assert.equal(q.ok, false); assert.equal(c.ok, false); assert.ok(c.r > 1);
  assert.equal(R.steps.find(s => s.id === 'dk.mrp1.r').ok, false);
  assert.ok(!R.warn.some(w => /DK7/.test(w)), 'Grade 60: no warning');
  const P2 = hand(); P2.materials.rebar.Fyr = 75; assert.ok(DK.calc(P2).warn.some(w => /DK7 minimum reinforcement/.test(w)));
  const T = DK.topics(DK.metaOf(R.steps)); ['mr', 'mrp1', 'mrn1', 'mrohL', 'mrohR'].forEach(k => assert.ok(T.some(t => t.key === k), k));
});
