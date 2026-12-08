// apps/ps-bridge 2026-12-01 (PSAD-F, the engineer's "Do all your recommendations" of 2026-12-01: rejected-section reasons and the candidates
// in the Report and the Compare tab): engine/autodesign.js worstFail, reason, res.n1; engine/compare.js mode 'ad'.
//   1. every section tried on the new project: a design names its strand count; no design names the check that rules it out with its
//      ratio (> 1, or a rule check / a check with no ratio that fails) at the closest trial, and the lower bound n1 where the search got that
//      far; worstFail is the failing check with the highest ratio of that trial;
//   2. the Compare tab's 'Auto design candidates': a candidate's row is the engine call of the candidate's inputs on the line shown (its
//      core checks' ratios equal the auto design's own evaluation of that line); the current design row is the inputs as entered;
//   3. the defaults: the run's designs are unchanged by the reasons (strip equal to a run without reading them).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const PBDF = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const W = loadShared('steps.js', ...PBDF, ...['sections', 'md-strands', 'model', 'rigid', 'lldf-fg', 'reltension', 'holddown', 'pierblock', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'autodesign', 'compare'].map(n => path.join(APP, `engine/${n}.js`)),
  path.join(APP, 'ui/vizkit.js'), path.join(APP, 'ui/strands.js'));
const M = W.PSBModel, B = W.PSBBridge, AD = W.PSBAutoDesign, CMP = W.PSBCompare, J = v => JSON.parse(JSON.stringify(v));
const load = P => M.importJSON(M.exportJSON(P)).project;
const fewer = o => Object.assign(o, { fracs: [0.40, 0.45] });   // a shorter drape search (as the other behaviour tests)

test('Auto design PSAD-F: every section tried has its strand count or the check that rules it out, with its ratio', () => {
  const P = load(M.newProject()), R = AD.runSync(P, fewer(AD.settings(P))), sp = R.spans[0];
  let nOk = 0, nOut = 0;
  sp.sections.forEach(e => e.types.forEach(q => { const r = AD.reason(q.res);
    if (q.res.best) { assert.ok(r.ok); assert.equal(r.N, q.res.best.N); nOk++; return; }
    assert.equal(r.ok, false); assert.ok(r.n, `${e.name}: a check named`); nOut++;
    const c = q.res.closest; if (!c) return;
    if (r.r != null && !AD.RULE.test(r.n)) assert.ok(r.r > 1 + 1e-4, `${e.name}: ${r.n} ${r.r} rules it out (over 1)`);
    assert.ok(c.fails.includes(r.n) || r.n === 'strand fit (input check)', `${e.name}: ${r.n} is a failing check of the closest trial (${c.fails.join(', ')})`);
    if (r.n1 != null) assert.ok(r.n1 >= 2 && r.n1 % 2 === 0, 'n1 an even count'); }));
  assert.ok(nOk >= 1 && nOut >= 1, `designs ${nOk}, ruled out ${nOut}`);
  console.log(`       (new project: ${sp.sections.map(e => `${e.name}: ${e.types.map(q => { const r = AD.reason(q.res); return r.ok ? `${r.N} strands` : `${r.n}${r.r != null ? ' ' + r.r.toFixed(3) : ''}${r.n1 != null ? `, n1 ${r.n1}` : ''}`; }).join(' / ')}`).join('; ')})`);
});

test('Auto design PSAD-F: worstFail is the failing check with the highest ratio; no ratio: the strand fit or the debonding limits', () => {
  const lines = [{ g: 1, R: { checks: [{ n: 'Flexure', r: 1.2, pass: false }, { n: 'Shear', r: 1.5, pass: false }, { n: 'LL deflection', r: 2.0, pass: true }] } },
    { g: 2, R: { checks: [{ n: 'Shear', r: 1.6, pass: false }] } }];
  assert.deepEqual(J(AD.worstFail({ lines, fails: ['Flexure', 'Shear'] }, { o: { maxRatio: 1 } })), { n: 'Shear', r: 1.6, g: 2 });
  assert.equal(AD.worstFail({ lines, fails: [] }, { o: { maxRatio: 0.9 } }).n, 'LL deflection', 'over the target counts as failing');
  assert.equal(AD.worstFail({ fit: ['x'], fails: ['strand fit (input check)'] }, null).n, 'strand fit (input check)');
  assert.equal(AD.worstFail({ lines: [], fails: ['Debonding (5.9.4.3.3)'] }, null).n, 'Debonding (5.9.4.3.3)');
});

test('Auto design PSAD-F: Compare "Auto design candidates": a candidate row is the engine call of its inputs on the line shown', () => {
  const P = load(M.newProject()); P.autodesign = { vars: { section: 'lock', conc: 'lock' } }; const R = AD.runSync(P, fewer(AD.settings(P)));
  const c = R.spans[0].cands[0]; assert.ok(c); const q = c.types[0], b = q.res.best, g = B.typeLines(P, q.k)[0];
  assert.ok(CMP.MODES.some(m => m[0] === 'ad')); assert.deepEqual(J(CMP.presets({ L: 100 }, 'ad')), []);
  const inp = AD.lineInputs(P, q.k, g, b.eff), cur = W.PSBDesign.cellInputs(P, q.k, g);
  const rows = CMP.run(cur, 'ad', [{ label: 'the current design', cur: true, inp: null }, { label: '#1', inp }]);
  const line = b.ev.lines.find(l => l.g === g).R, core = line.checks.filter(x => !CMP.NOT_CORE.test(x.n));
  assert.ok(Math.abs(rows[1].maxDC - Math.max(...core.map(x => x.r))) < 1e-9, 'the candidate row = its own line evaluation');
  assert.equal(rows[1].pass, core.every(x => x.pass));
  const R0 = W.PSBHoldDown.compute(J(cur)); assert.ok(Math.abs(rows[0].maxDC - Math.max(...R0.checks.filter(x => !CMP.NOT_CORE.test(x.n)).map(x => x.r))) < 1e-9, 'the current row = the inputs as entered');
  console.log(`       (new project, section and f′c locked: current max D/C ${rows[0].maxDC.toFixed(3)} (${rows[0].gov}); candidate #1 ${rows[1].maxDC.toFixed(3)} (${rows[1].gov}))`);
});
