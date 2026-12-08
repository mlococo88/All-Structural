// apps/ps-bridge 2026-12-01 (PSAD-J: the quick reject and step 1 of the search with an over-reinforced section): engine/autodesign.js overR.
//   1. MassDOT S48-12, 35 ft (owner MassDOT, straight strands only): every row full (88 strands) fails Strength I flexure because the
//      midspan section is compression-controlled (φ = 0.75, ε_t < 0.002, the engine's flexGrid); the search no longer stops there and finds
//      a design that passes every check (12 strands);
//   2. an under-reinforced rejection is unchanged: the new project's AASHTO Type I still ends at the quick reject.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
import { TAB_CASES } from './psbridge-tab-cases.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const PBDF = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const W = loadShared('steps.js', ...PBDF, ...['sections', 'md-strands', 'model', 'rigid', 'lldf-fg', 'reltension', 'holddown', 'pierblock', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'autodesign'].map(n => path.join(APP, `engine/${n}.js`)),
  path.join(APP, 'ui/vizkit.js'), path.join(APP, 'ui/strands.js'));
const M = W.PSBModel, B = W.PSBBridge, AD = W.PSBAutoDesign, J = v => JSON.parse(JSON.stringify(v));
const load = P => M.importJSON(M.exportJSON(P)).project;
const CASES = Object.entries(TAB_CASES(() => M.defaultProject()));
const ctx0 = o => ({ cache: new Map(), fit: new Map(), rows: new Map(), runs: 0, first: {}, stopped: false, o });

test('Auto design PSAD-J: an over-reinforced "every row full" no longer ends the search (MassDOT S48-12, 35 ft)', () => {
  const P = load(CASES.find(c => c[0].startsWith('solid deck slab 18'))[1]); P.base.owner = 'MassDOT'; P.base.girder = 'MassDOT S48-12'; P.spans.lengths = [35];
  P.base.rows = [{ n: 12, y: 2.25, nd: 0, dbnd: 0 }, { n: 8, y: 4.25, nd: 0, dbnd: 0 }]; P.autodesign = { vars: { section: 'lock' } };
  const o = AD.settings(P), ctx = ctx0(o), e = J(B.effBase(P, 0)); e.harp.n = 0; e.mat.fc = 8; e.mat.fci = 6.4; const rows = AD.rowsOf(P, 0, e, ctx), cap = rows.reduce((a, r) => a + r.cap, 0);
  e.rows = AD.fill(rows, cap, []); const full = AD.evalCand(P, 0, e, ctx, true, true);
  assert.ok(full.fails.includes('Flexure') && AD.overR(full), 'every row full: flexure fails, over-reinforced');
  const m = full.lines[0].R.flexGrid[full.lines[0].R.flexGrid.length - 1]; assert.ok(m.et < 0.002 && m.phi === 0.75, `ε_t ${m.et}, φ ${m.phi}`);
  const R = AD.runSync(P), c = R.spans[0].cands[0]; assert.ok(c, 'a design: ' + R.spans[0].sections[0].types[0].res.why);
  const b = c.types[0].res.best; assert.ok(b.ev.pass); assert.ok(b.N < cap);
  const m2 = b.ev.lines[0].R.flexGrid[b.ev.lines[0].R.flexGrid.length - 1]; assert.ok(m2.et >= 0.005 && m2.phi === 1, 'the design is tension-controlled');
  console.log(`       (S48-12, 35 ft: every row full ${cap} strands: ε_t ${(m.et * 1000).toFixed(2)}‰, φ ${m.phi}, flexure ${full.lines[0].R.checks.find(q => q.n === 'Flexure').r.toFixed(3)}; design ${b.N} strands: ε_t ${(m2.et * 1000).toFixed(2)}‰, φ 1.00, governing ${b.ev.gov.n} ${b.ev.gov.r.toFixed(3)})`);
});

test('Auto design PSAD-J: an under-reinforced section is still rejected at every row full', () => {
  const P = load(M.newProject()), o = Object.assign(AD.settings(P), { fracs: [0.40] }), ctx = ctx0(o), it = AD.search(P, 0, 'AASHTO Type I', o, ctx, []);
  let r = it.next(); while (!r.done) r = it.next(); assert.equal(r.value.best, null); assert.match(r.value.why, /every row full|live-load deflection/); assert.ok(ctx.runs <= 6, `${ctx.runs} engine runs`);
});
