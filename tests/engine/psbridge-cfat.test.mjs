// CFAT (2026-12-10, §4): PS Bridge Fatigue I on the continuous unit and the fatigue of the deck bars over the pier (apps/ps-bridge/engine/
// contfat.js). Check case (fixlog/ps-bridge.md CFAT): the default girder on an 80-110-80 ft unit made continuous for composite loads; the
// fatigue-truck pier moment of two equal spans by the closed-form influence line; the worked steps against the engine.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { loadShared, test, ROOT } from './harness.mjs';
const APP = path.join(ROOT, 'apps/ps-bridge');
const page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const W = loadShared(...[...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => path.join(APP, m[1])));
const J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
function cells(spans, g = 2) { const M = W.PSBModel, P = M.newProject(); P.spans.lengths = spans; if (spans.length > 1) P.spans.continuity = 'composite'; W.PSBBridge.fill(P);
  const P2 = M.importJSON(M.exportJSON(P)).project; return W.PSBBridge.cells(P2).filter(z => z.g === g).map(c => { const i = W.PSBDesign.cellInputs(P2, c.k, g); return { i, R: W.PSBHoldDown.compute(J(i)) }; }); }

test('CFAT: the pier moment of two equal 100 ft spans under the fatigue truck = the closed-form influence line', () => {
  // M_B for a unit load at distance a from the outer support of either span: −a (L² − a²) / (4 L²) (L in ft, kip-ft per kip);
  // the truck 8, 32, 32 kips at 0, 14, 44 ft, every position over both spans, both directions; × 1.15 (IM)
  const L = 100, il = X => { const a = X <= L ? X : 2 * L - X; return X <= 0 || X >= 2 * L ? 0 : -a * (L * L - a * a) / (4 * L * L); };
  let mn = 0; for (let q = -44; q <= 2 * L; q += 0.05) for (const T of [[[8, 0], [32, 14], [32, 44]], [[32, 0], [32, 30], [8, 44]]]) mn = Math.min(mn, T.reduce((s, [w, o]) => s + w * Math.min(il(q + o), 0), 0));
  const E = W.PSBContFat.envelope([L, L], 1), sup = E[E.length - 1];
  near(sup.min, 1.15 * mn, 0.005 * Math.abs(mn), 'M_B,min per lane with IM');
  console.log(`    hand check: M_B,min = 1.15 × ${mn.toFixed(2)} = ${(1.15 * mn).toFixed(2)} kip-ft per lane; the engine ${sup.min.toFixed(2)}`);
});

test('CFAT check case: 80-110-80 ft, default girder (span 2 and span 1)', () => {
  const rows = cells([80, 110, 80]), r2 = rows.find(r => r.R.fe && r.R.fe.s === 2), r1 = rows.find(r => r.R.fe && r.R.fe.s === 1);
  for (const [r, old, nw, conc, bar] of [[r2, 4.049, 2.944, [0.814, 1.801], [6.802, 7.417, 23.281]], [r1, 2.838, 3.377, [0.349, 1.880], [7.616, 7.444, 23.271]]]) {
    const { i, R } = r, F = R.fat, C = F.cont, S = C.gS, cp = R.cp;
    near(C.old.dfStrand, old, 0.002, 'before: strand range'); near(F.dfStrand, nw, 0.002, 'after: strand range');
    near(S.dfb, 1.75 * S.dM * 12 / cp.Sbc, 1e-12, 'Δf_b'); near(S.dfp, (S.cr ? 1.5 : 1) * (+i.str.Ep / cp.Ecg) * S.dfb, 1e-12, 'Δf_p');
    near(F.conc.top, conc[0], 0.002, 'concrete top'); near(F.conc.bot, conc[1], 0.002, 'concrete bottom');
    const Q = F.pier; assert.ok(Q && !Q.off, 'deck bars checked');
    near(Q.rng, bar[0], 0.002, 'bar range'); near(Q.fmin, bar[1], 0.002, 'f_min'); near(Q.TH, bar[2], 0.002, '(ΔF)_TH');
    near(Q.TH, 26 - 22 * Q.fmin / Q.fy, 1e-12, 'Eq. 5.5.3.2-1');
    const k = R.checks.find(c => c.n === 'Fatigue I (deck bars, pier, 5.5.3.2)'); assert.ok(k && k.pass); near(k.r, Q.rng / Q.TH, 1e-12, 'ratio');
    assert.equal(R.checks.find(c => c.n === 'Fatigue I (strand)').v, F.dfStrand);
    // the worked steps show the engine's values
    const S2 = W.PSBWorkedStress.stresses(i, R), ids = S2.steps.map(s => s.id);
    ['fat.cont', 'fat.dM', 'fat.dfs', 'fat.cTop', 'fat.cBot', 'fat.bar.rng', 'fat.bar.th', 'fat.bar.r'].forEach(id => assert.ok(ids.some(x => x.endsWith(id)), id));
    S2.pairs.forEach(q => near(q.shown, q.engine, 1e-9 * Math.max(1, Math.abs(q.engine)), q.id));
  }
});

test('CFAT: a simple span is unchanged', () => {
  const [{ i, R }] = cells([120]); assert.ok(!R.fat.cont && !R.fat.pier);
  assert.ok(!R.checks.some(c => /deck bars, pier/.test(c.n)));
  const S2 = W.PSBWorkedStress.stresses(i, R); assert.ok(S2.steps.some(s => s.id.endsWith('fat.M1')));
});

test('CFAT: no deck bars entered over the pier: reported, not checked', () => {
  const rows = cells([80, 110, 80]), { i } = rows.find(r => r.R.fe && r.R.fe.s === 2); i.cont.As = 0;
  const R = W.PSBHoldDown.compute(J(i)); assert.ok(R.fat.cont);
  assert.ok(!R.pcr || !R.fat.pier || R.fat.pier.off, 'not checked'); assert.ok(!R.checks.some(c => /deck bars, pier/.test(c.n)));
});
