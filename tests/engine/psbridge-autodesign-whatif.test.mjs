// apps/ps-bridge 2026-12-01 (PSAD-K, the engineer's "Do all your recommendations" of 2026-12-01: a what-if mode, "Check one change"):
// engine/autodesign.js settings.mode 'check', settings.change, changed(), run().
//   1. one girder fewer on the new project: the changed layout (applyLayout), the current design of every type beside the changed one
//      (refined to suit), Apply writes the count and the designs and every check passes;
//   2. the next lighter section and 0.5 in strand: the change applied, refined; a change that is not possible says why;
//   3. absent = New design (the default unchanged).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const PBDF = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const W = loadShared('steps.js', ...PBDF, ...['sections', 'md-strands', 'model', 'rigid', 'lldf-fg', 'reltension', 'holddown', 'pierblock', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'autodesign'].map(n => path.join(APP, `engine/${n}.js`)),
  path.join(APP, 'ui/vizkit.js'), path.join(APP, 'ui/strands.js'));
const M = W.PSBModel, B = W.PSBBridge, AD = W.PSBAutoDesign, J = v => JSON.parse(JSON.stringify(v));
const load = P => M.importJSON(M.exportJSON(P)).project;
const fewer = o => Object.assign(o, { fracs: [0.40, 0.45] });
const ctx0 = o => ({ cache: new Map(), fit: new Map(), rows: new Map(), runs: 0, first: {}, stopped: false, o });
const allPass = Q => { const ctx = ctx0(AD.settings({})); return B.types(Q).map((T, k) => k).filter(k => B.typeLines(Q, k).length).every(k => AD.evalCand(Q, k, B.effBase(Q, k), ctx, true).pass); };

test('Auto design PSAD-K: absent = New design; the changes listed', () => {
  assert.equal(AD.settings({}).mode, 'new'); assert.equal(AD.settings({ autodesign: { mode: 'check' } }).change, 'nb-1');
  assert.deepEqual(J(AD.CHANGES), ['nb-1', 'nb+1', 'sec+', 'sec-', 's0.5', 's0.6']);
});

test('Auto design PSAD-K: one girder fewer: the current design beside the changed one; Apply writes both', () => {
  const P = load(M.newProject()); P.autodesign = { mode: 'check', change: 'nb-1' }; const R = AD.runSync(P, fewer(AD.settings(P)));
  assert.ok(R.check && !R.check.why, JSON.stringify(R.check)); assert.match(R.check.txt, /Girder count 5 → 4/);
  assert.ok(Object.keys(R.curP).length >= 2, 'the current designs'); const c = R.spans[0].cands[0]; assert.ok(c, 'a changed design'); assert.equal(c.nb, 4);
  const Q = J(P); const A = AD.apply(Q, R, {}); assert.ok(!A.err); assert.equal(Q.xs.nb, 4); assert.ok(allPass(Q), 'every check passes after Apply');
  console.log(`       (new project, one girder fewer: ${R.check.txt}; ${c.types.map(q => `type ${q.k}: ${q.res.best.girder} ${q.res.best.N} strands, f′c ${q.res.best.fc}, ${q.res.best.ev.gov.n} ${q.res.best.ev.gov.r.toFixed(3)}`).join('; ')})`);
});

test('Auto design PSAD-K: the next lighter section and 0.5 in strand; a change that is not possible says why', () => {
  const P = load(M.newProject()); P.autodesign = { mode: 'check', change: 'sec-' }; const ch = AD.changed(P, AD.settings(P));
  assert.match(ch.txt, /span 1: PCI BT-72 → /); assert.equal(B.effBase(ch.Q, 0).girder, ch.txt.split('→ ')[1]);
  P.autodesign.change = 's0.5'; const ch2 = AD.changed(P, AD.settings(P)); assert.equal(B.effBase(ch2.Q, 0).str.size, '0.5 in'); assert.match(ch2.txt, /0\.6 in → 0\.5 in/);
  P.autodesign.change = 's0.6'; assert.match(AD.changed(P, AD.settings(P)).why, /already 0\.6 in/);
  P.autodesign.change = 'sec-'; const R = AD.runSync(P, fewer(AD.settings(P))); assert.ok(R.check && R.spans.length);
  const c = R.spans[0].cands[0]; if (c) c.types.forEach(q => assert.equal(q.res.best.girder, ch.txt.split('→ ')[1]));
});
