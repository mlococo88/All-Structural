// apps/ps-bridge 2026-12-01 (PSAD-I, the engineer's "Do all your recommendations" of 2026-12-01: the strand size and owner standard patterns
// as variables): engine/autodesign.js vars.str, searchStr, SIZES; settings.stdOnly.
//   1. absent = Lock: the entered size; Auto: 0.5 in and 0.6 in searched, the smaller N × A_b chosen (both listed in res.sizes); Apply writes
//      the size and every check passes;
//   2. owner standard patterns only: only the MassDOT deck beams are searched (their sheet rows); another family: none, with the reason.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
import { TAB_CASES } from './psbridge-tab-cases.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const PBDF = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const W = loadShared('steps.js', ...PBDF, ...['sections', 'md-strands', 'model', 'rigid', 'lldf-fg', 'reltension', 'holddown', 'pierblock', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'autodesign'].map(n => path.join(APP, `engine/${n}.js`)),
  path.join(APP, 'ui/vizkit.js'), path.join(APP, 'ui/strands.js'));
const M = W.PSBModel, B = W.PSBBridge, AD = W.PSBAutoDesign, MS = W.PSBMDStrands, J = v => JSON.parse(JSON.stringify(v));
const load = P => M.importJSON(M.exportJSON(P)).project;
const CASES = Object.entries(TAB_CASES(() => M.defaultProject()));
const AB = { '0.5 in': 0.153, '0.6 in': 0.217 };   // the engine's STRANDS A_b (pbd-library.js)
const fewer = o => Object.assign(o, { fracs: [0.40, 0.45] });
const ctx0 = o => ({ cache: new Map(), fit: new Map(), rows: new Map(), runs: 0, first: {}, stopped: false, o });

test('Auto design PSAD-I: strand size Auto: 0.5 and 0.6 in searched, the smaller N × A_b; Apply writes it', () => {
  assert.equal(AD.settings({}).vars.str, 'lock');
  const P = load(M.newProject()); P.autodesign = { vars: { section: 'lock', conc: 'lock', str: 'auto' } }; const R = AD.runSync(P, fewer(AD.settings(P)));
  const c = R.spans[0].cands[0]; assert.ok(c); const q = c.types[0], b = q.res.best;
  assert.equal(q.res.sizes.length, 2, 'both sizes tried: ' + q.res.sizes.join(' / ')); assert.ok(b.strAuto && AD.SIZES.includes(b.size));
  const aps = s => { const m = /^(0\.\d) in: (\d+) strands/.exec(s); return m ? +m[2] * AB[m[1] + ' in'] : Infinity; };
  assert.ok(Math.abs(b.N * AB[b.size] - Math.min(...q.res.sizes.map(aps))) < 1e-9, 'the smaller A_ps');
  const Q = J(P); AD.apply(Q, R, {}); assert.equal(B.effBase(Q, q.k).str.size, b.size);
  const ctx = ctx0(Object.assign(AD.settings(Q), { vars: Object.assign({}, AD.settings(Q).vars, { str: 'lock' }) }));
  c.types.forEach(t => assert.ok(AD.evalCand(Q, t.k, B.effBase(Q, t.k), ctx, true).pass, 'passes after Apply'));
  console.log(`       (new project, section and f′c locked: ${c.types.map(t => `type ${t.k}: ${t.res.sizes.join('; ')} → ${t.res.best.size}`).join(' | ')})`);
});

test('Auto design PSAD-I: owner standard patterns only: the MassDOT deck beams only; another family none', () => {
  const P = load(CASES.find(x => x[0].startsWith('solid deck slab 18'))[1]); P.base.owner = 'MassDOT'; P.base.girder = 'MassDOT S36-18'; P.spans.lengths = [30]; P.autodesign = { stdOnly: true };
  const o = AD.settings(P), S = AD.sections(P, 1, o); assert.ok(S.list.length >= 1 && S.list.every(q => MS.of(q.name)), S.list.map(q => q.name).join(', '));
  assert.ok(AD.rowsOf(P, 0, B.effBase(P, 0), ctx0(o)).every((r, i) => r.cap <= MS.BEAMS['S36-18'].rows[i]), 'the sheet rows');
  const Q = load(M.newProject()); Q.autodesign = { stdOnly: true }; const S2 = AD.sections(Q, 1, AD.settings(Q)); assert.equal(S2.list.length, 0); assert.match(S2.why, /owner standard patterns only/);
});
