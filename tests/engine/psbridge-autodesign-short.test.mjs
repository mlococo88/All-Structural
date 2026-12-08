// apps/ps-bridge 2026-12-01 (PSAD-E, the engineer's "Do all your recommendations" of 2026-12-01: short MassDOT deck beams): Auto design's
// top strand variable (vars.top), release steel variable (vars.relAs, the engine's base.opt.relAs of 5.9.2.3.1b) and the MassDOT Part II
// standard pattern option (mdStd, engine/md-strands.js, dwg 10.1.7 / 10.1.8).
//   1. absent = Lock / off: the run equals the run with them entered as Lock / off (the defaults change nothing);
//   2. the standard locations: the sheet's counts per row and the top row's depth; rowsOf with the option: each row at most the sheet's
//      count and at most what the strand fit allows;
//   3. MassDOT S36-12, 25 ft (straight strands only, MassDOT 3.7.2.2): no design with the defaults; top strands Auto: a design with 2 top
//      strands at the highest height that fits; every check passes after Apply;
//   4. release steel Auto: A_s = the least on the 0.05 in² grid ≥ the engine's A_s,req (0.05 in² less fails the check); Apply writes it;
//   5. the standard pattern option: the rows proposed are within the sheet's counts.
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
const strip = R => J(R.spans.map(sp => sp.sections.map(e => ({ name: e.name, pass: e.pass, types: e.types.map(q => ({ why: q.res.why, best: q.res.best ? { N: q.res.best.N, nh: q.res.best.nh, rows: q.res.best.rows, harp: q.res.best.harp, fc: q.res.best.fc, fci: q.res.best.fci, gov: q.res.best.ev.gov } : null })) }))));
const ctx0 = o => ({ cache: new Map(), fit: new Map(), rows: new Map(), runs: 0, first: {}, stopped: false, o });
/* the built-in tab case of a solid deck slab on a MassDOT deck beam, owner MassDOT, span L */
const deck = (name, L, ad) => { const P = load(CASES.find(c => c[0].startsWith('solid deck slab 18'))[1]); P.base.owner = 'MassDOT'; P.base.girder = 'MassDOT ' + name;
  P.spans.lengths = [L]; P.base.rows = [{ n: 12, y: 2.25, nd: 0, dbnd: 0 }, { n: 8, y: 4.25, nd: 0, dbnd: 0 }]; P.autodesign = Object.assign({ vars: { section: 'lock' } }, ad || {}); return P; };
const allPass = (P, k) => { const ctx = ctx0(Object.assign(AD.settings(P), { vars: Object.assign({}, AD.settings(P).vars, { relAs: 'lock' }) })); return AD.evalCand(P, k, B.effBase(P, k), ctx, true); };

test('Auto design PSAD-E: absent = Lock / off; the run equals the run with them entered', () => {
  const o = AD.settings({}); assert.equal(o.vars.top, 'lock'); assert.equal(o.vars.relAs, 'lock'); assert.equal(o.mdStd, false); assert.equal(o.relAsMax, 2.0);
  const P = deck('S36-18', 40), a = AD.runSync(P);
  P.autodesign = { vars: { section: 'lock', top: 'lock', relAs: 'lock' }, mdStd: false }; const b = AD.runSync(P);
  assert.equal(JSON.stringify(strip(a)), JSON.stringify(strip(b)));
  const Q = load(M.defaultProject()); Q.autodesign = { vars: { section: 'lock', conc: 'lock' } }; const c = AD.runSync(Q, Object.assign(AD.settings(Q), { fracs: [0.40, 0.45] }));
  Q.autodesign.vars.top = 'lock'; Q.autodesign.vars.relAs = 'lock'; const d = AD.runSync(Q, Object.assign(AD.settings(Q), { fracs: [0.40, 0.45] }));
  assert.equal(JSON.stringify(strip(c)), JSON.stringify(strip(d)));
});

test('Auto design PSAD-E: the MassDOT standard strand locations (dwg 10.1.7 / 10.1.8) and the rows with the option', () => {
  assert.deepEqual(J(MS.rowsOf('MassDOT S36-12')), [{ y: 2.25, cap: 14 }, { y: 4.25, cap: 16 }]);
  assert.deepEqual(J(MS.topOf('MassDOT S36-12', 12)), { n: 4, y: 8.25 }, 'the top row 3¾ in below the top');
  assert.deepEqual(J(MS.topOf('MassDOT S48-21', 21)), { n: 4, y: 18.25 }, 'the top row 2¾ in below the top');
  assert.equal(MS.of('MassDOT B36-24 adj.'), null); assert.equal(MS.of('Deck slab 18×48 (solid)'), null);
  assert.equal(Object.keys(MS.BEAMS).length, 8);
  const P = deck('S36-12', 25), e = B.effBase(P, 0);
  const off = AD.rowsOf(P, 0, e, ctx0(AD.settings(P))), on = AD.rowsOf(P, 0, e, ctx0(Object.assign(AD.settings(P), { mdStd: true })));
  assert.equal(off[0].cap, 16, 'the strand fit alone: 16 in the bottom row'); assert.deepEqual(J(on), [{ y: 2.25, cap: 14 }, { y: 4.25, cap: 16 }], 'the sheet: 14, then 16');
  const P2 = deck('S36-18', 30), on2 = AD.rowsOf(P2, 0, B.effBase(P2, 0), ctx0(Object.assign(AD.settings(P2), { mdStd: true })));
  on2.forEach((r, i) => assert.ok(r.cap <= MS.BEAMS['S36-18'].rows[i], `row ${i + 1} within the sheet's count`));
});

test('Auto design PSAD-E: S36-12 at 25 ft: no design with the defaults; top strands Auto finds one, every check passing after Apply', () => {
  const P = deck('S36-12', 25), a = AD.runSync(P);
  assert.equal(a.spans[0].cands.length, 0, 'the defaults: no design (the debond length limit of 5.9.4.3.3 and the release checks)');
  P.autodesign.vars.top = 'auto'; const R = AD.runSync(P), c = R.spans[0].cands[0]; assert.ok(c, 'a design with top strands');
  const b = c.types[0].res.best, top = b.rows.filter(r => r.y > 6);
  assert.equal(b.topAuto, true); assert.equal(b.nTop, 2); assert.equal(top.length, 1); assert.equal(top[0].n, 2);
  assert.equal(top[0].y, 10, 'the highest height that fits: 2 in below the top of the 12 in beam');
  assert.equal(AD.topRow(P, 0, B.effBase(P, 0), 2, ctx0(AD.settings(P))), 10);
  assert.ok(b.ev.pass); assert.ok(!(b.ev.debW && b.ev.debW.length));
  assert.ok(c.types[0].res.tops.length >= 2, 'what was tried is listed');
  const Q = J(P); AD.apply(Q, R, {}); const r = allPass(Q, 0); assert.ok(r.pass, 'every check passes after Apply: ' + r.fails.join(', '));
  console.log(`       (MassDOT S36-12, 25 ft, top strands Auto: ${b.N} strands: ${b.rows.map(q => `${q.n} at ${q.y} in${q.nd ? ` (${q.nd} debonded ${q.dbnd} ft)` : ''}`).join(', ')}; f′c ${b.fc} / f′ci ${b.fci}; governing ${b.ev.gov.n} ${b.ev.gov.r.toFixed(3)})`);
});

test('Auto design PSAD-E: release steel Auto: the least A_s on the 0.05 in² grid that carries A_s,req; Apply writes it', () => {
  const P = deck('S36-12', 25, { vars: { section: 'lock', relAs: 'auto' } }), R = AD.runSync(P), c = R.spans[0].cands[0]; assert.ok(c, 'a design with the release steel sized');
  const b = c.types[0].res.best; assert.ok(b.relAs > 0 && b.relAs <= 2.0);
  const req = Math.max(...b.ev.lines.map(l => l.R.checks.find(q => q.n === AD.REL_N).v));
  assert.equal(b.relAs, Math.round(Math.ceil(req / 0.05 - 1e-9) * 0.05 * 1e6) / 1e6, 'the least on the grid ≥ A_s,req');
  assert.ok(b.ev.lines.every(l => l.R.checks.find(q => q.n === AD.REL_N).pass));
  const Q = J(P); AD.apply(Q, R, {}); assert.equal(B.effBase(Q, 0).opt.relAs, b.relAs); assert.ok(allPass(Q, 0).pass);
  const Q2 = J(Q), e2 = B.effBase(Q2, 0); e2.opt.relAs = Math.round((b.relAs - 0.05) * 100) / 100; B.setOvr(Q2, 0, e2);
  const r2 = allPass(Q2, 0); assert.ok(r2.fails.includes(AD.REL_N), '0.05 in² less fails the release steel check');
  const P3 = deck('S36-12', 25, { vars: { section: 'lock', relAs: 'auto' }, relAsMax: 0.3 }); assert.equal(AD.runSync(P3).spans[0].cands.length, 0, 'at most relAsMax');
  console.log(`       (MassDOT S36-12, 25 ft, release steel Auto: ${b.N} straight strands, A_s,req ${req.toFixed(3)} in² → A_s ${b.relAs} in²; governing ${b.ev.gov.n} ${b.ev.gov.r.toFixed(3)})`);
});

test('Auto design PSAD-E: the MassDOT standard pattern: the rows proposed are within the sheet counts', () => {
  for (const [nm, L] of [['S36-12', 25], ['S48-12', 35], ['S48-18', 40]]) {
    const P = deck(nm, L, { vars: { section: 'lock', top: 'auto', relAs: 'auto' }, mdStd: true }), R = AD.runSync(P), c = R.spans[0].cands[0];
    assert.ok(c, `${nm}, ${L} ft: a design`); const b = c.types[0].res.best, sh = MS.BEAMS[nm];
    b.rows.filter(r => r.y < 6.5).forEach(r => { const i = Math.round((r.y - 2.25) / 2); assert.ok(Math.abs(r.y - (2.25 + 2 * i)) < 1e-9 && r.n <= sh.rows[i], `${nm}: ${r.n} at ${r.y} in within the sheet`); });
    console.log(`       (${nm}, ${L} ft, standard pattern: ${b.N} strands: ${b.rows.map(q => `${q.n} at ${q.y} in`).join(', ')}${b.relAs != null ? `, A_s ${b.relAs} in²` : ''})`);
  }
});
