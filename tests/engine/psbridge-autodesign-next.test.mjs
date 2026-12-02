// apps/ps-bridge 2026-12-01 (PSAD-NX, the engineer's request of 2026-12-01): Auto design's straight rows on NEXT F / NEXT D beams
// (engine/autodesign.js nextOf, stacked, rowsOf, modRows).
//   Bug: the drawn NEXT positions (ui/strands.js xy, PS-27) wrap a row's strands onto the stem's columns past floor((B − 4) / 2) + 1, so
//   the input check's fit (each drawn position) passed every count; rowsOf found a capacity of 80 in every row up to h − 2 (800 to 960
//   strands) and the strand search never found a NEXT design.
//   1. rowsOf on a NEXT: cap = 2 × the stem's columns (a pair per level, PS-12), every strand at its own drawn position, inside the
//      concrete with the input check's covers, one more pair stacked; only rows with y ≤ h / 2;
//   2. every other shape: stacked() is false and the rows are the input check's fit alone (unchanged);
//   3. modRows on a NEXT puts a pair onto a new row when the row's stem columns are full;
//   4. Auto design on the recorded NEXT 36F finds a design whose rows are within the stems, and every check passes after Apply;
//   5. owner MassDOT, NEXT 32F, two simple spans: the straight design with debonding (MassDOT 3.7.2.2), every check passing after Apply.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
import { TAB_CASES } from './psbridge-tab-cases.mjs';
import { recordedCases } from './psbridge-cases.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const PBDF = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const W = loadShared('steps.js', ...PBDF, ...['sections', 'model', 'rigid', 'lldf-fg', 'reltension', 'holddown', 'pierblock', 'demands', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'legacy', 'autodesign'].map(n => path.join(APP, `engine/${n}.js`)),
  path.join(APP, 'ui/vizkit.js'), path.join(APP, 'ui/strands.js'));
const M = W.PSBModel, B = W.PSBBridge, AD = W.PSBAutoDesign, J = v => JSON.parse(JSON.stringify(v));
const load = P => M.importJSON(M.exportJSON(P)).project;
const CASES = Object.entries(TAB_CASES(() => M.defaultProject()));
const ctx0 = o => ({ cache: new Map(), fit: new Map(), rows: new Map(), runs: 0, first: {}, stopped: false, o });
const nextCase = girder => { const P = load(CASES.find(c => c[0].startsWith('NEXT 36F'))[1]); P.base.girder = girder; return P; };
/* the drawn positions of one row of n strands at y (the input check's positions) */
const drawn = (P, e, n, y) => { const inp = AD.lineInputs(P, 0, B.typeLines(P, 0)[0], Object.assign({}, e, { rows: [{ n, y, dbnd: 0, nd: 0 }], harp: Object.assign({}, e.harp, { n: 0 }) }));
  const g = W.girderGross(inp); return { g, pts: W.PSBStrandGfx.xy({ g, ss: W.strandSys(inp, g) }, 0) }; };

test('NEXT rows (rowsOf): a pair per stem level up to the stem columns, every strand at its own position inside the input check\'s fit, rows y ≤ h / 2', () => {
  for (const gname of ['NEXT 24F', 'NEXT 36F', 'MassDOT NEXT 24F', 'MassDOT NEXT 32F', 'MassDOT NEXT 36D']) {
    const P = nextCase(gname), e = B.effBase(P, 0), ctx = ctx0(AD.settings(P)), rows = AD.rowsOf(P, 0, e, ctx), h = W.PSBInputCheck.depthOf(e);
    const { g } = drawn(P, e, 2, rows[0].y), cols = Math.floor((g.next.B - 4) / 2) + 1;
    assert.ok(AD.nextOf(P, 0, e), `${gname}: a NEXT`); assert.ok(rows.length >= 4, `${gname}: rows`);
    rows.forEach(r => {
      assert.equal(r.cap, 2 * cols, `${gname} y ${r.y}: cap = 2 stems × ${cols} columns (B = ${g.next.B} in)`);
      assert.ok(r.y <= h / 2 + 1e-9, `${gname} y ${r.y}: in the lower half (h = ${h})`);
      const { pts } = drawn(P, e, r.cap, r.y);
      assert.equal(new Set(pts.map(q => `${q.x},${q.y}`)).size, r.cap, `${gname} y ${r.y}: ${r.cap} distinct positions`);
      pts.forEach(q => assert.ok(Math.abs(Math.abs(q.x) - g.next.stemCC / 2) <= (g.next.B - 4) / 2 + 1e-9, `${gname}: x ${q.x} inside a stem with 2 in cover`));
      assert.deepEqual(J(AD.fitErrors(P, 0, Object.assign({}, e, { rows: [{ n: r.cap, y: r.y, dbnd: 0, nd: 0 }], harp: { n: 0 } }), ctx)), [], `${gname} y ${r.y}: the input check accepts the full row`);
      assert.ok(AD.stacked(P, 0, e, r.cap + 2, r.y, ctx), `${gname} y ${r.y}: one more pair is stacked`);
      assert.ok(!AD.stacked(P, 0, e, r.cap, r.y, ctx), `${gname} y ${r.y}: the full row is not stacked`); });
    const gr = W.PSBSections.rowGrid ? W.PSBSections.rowGrid(gname) : null, step = gr ? gr.step : 2, yN = rows[rows.length - 1].y + step;
    assert.ok(yN > h / 2 || rows.length === 12, `${gname}: the rows end at h / 2`);
  }
});

test('NEXT hand check: NEXT 36F, B = 13 in, stems at ±30 in: 5 columns a stem (x = ±30 + {−4, −2, 0, 2, 4} in), cap 10 per row, rows 2 to 18 in', () => {
  const P = nextCase('NEXT 36F'), e = B.effBase(P, 0), rows = AD.rowsOf(P, 0, e, ctx0(AD.settings(P))), { g, pts } = drawn(P, e, 10, 2);
  assert.equal(g.next.B, 13); assert.equal(g.next.stemCC, 60); assert.equal(Math.floor((13 - 4) / 2) + 1, 5);
  assert.deepEqual(J(pts.map(q => q.x).sort((a, c) => a - c)), [-34, -32, -30, -28, -26, 26, 28, 30, 32, 34]);
  assert.deepEqual(J(rows.map(r => r.y)), [2, 4, 6, 8, 10, 12, 14, 16, 18]); assert.ok(rows.every(r => r.cap === 10));
  assert.equal(drawn(P, e, 12, 2).pts.filter(q => q.x === -34).length, 2, '12 strands: the 6th of a stem wraps onto x = −34 (stacked)');
});

test('other shapes: stacked() is false and the rows are the input check\'s fit alone (unchanged)', () => {
  for (const [name, P0] of CASES.filter(c => !/NEXT/.test(c[0])).slice(0, 8)) {
    const P = load(P0), k = B.cells(P)[0].k, e = B.effBase(P, k), ctx = ctx0(AD.settings(P)), rows = AD.rowsOf(P, k, e, ctx);
    assert.equal(AD.nextOf(P, k, e), null, name);
    const gr = W.PSBSections.rowGrid && W.PSBSections.rowGrid(e.girder), f0 = gr ? gr.first : 2, st = gr ? gr.step : 2, h = W.PSBInputCheck.depthOf(e), ref = [];
    for (let i = 0; i < 12; i++) { const y = Math.round((f0 + st * i) * 1e6) / 1e6; if (!(y < h - 2 - 1e-9)) break;
      let cap = 0; for (let n = 2; n <= 80; n += 2) { assert.ok(!AD.stacked(P, k, e, n, y, ctx)); if (AD.fitErrors(P, k, Object.assign({}, e, { rows: [{ n, y, dbnd: 0, nd: 0 }], harp: Object.assign({}, e.harp, { n: 0 }) }), ctx).length) break; cap = n; }
      if (cap < 4) break; ref.push({ y, cap }); }
    assert.deepEqual(J(rows), ref, name);
  }
});

test('NEXT modRows: a pair goes onto a new row once the stem columns of the rows are full', () => {
  const P = nextCase('NEXT 36F'), e = B.effBase(P, 0), ctx = ctx0(AD.settings(P));
  const r = AD.modRows(P, 0, e, [{ n: 10, y: 2, dbnd: 0, nd: 0 }, { n: 10, y: 4, dbnd: 0, nd: 0 }], 24, ctx);
  assert.deepEqual(J(r.map(q => [q.n, q.y])), [[10, 2], [10, 4], [4, 6]]);
});

test('Auto design on the recorded NEXT 36F: a design within the stems, every check passing after Apply', () => {
  const c = recordedCases().find(q => q.name === 'shape_NEXT_36F'), cv = W.PSBLegacy.convert({ inputs: J(c.saved), kind: 'file', label: c.name }); assert.ok(cv.ok);
  const P = load(cv.project), R = AD.runSync(P), cand = R.spans[0].cands[0]; assert.ok(cand, 'a design');
  const b = cand.types[0].res.best, ctx = ctx0(AD.settings(P)), caps = AD.rowsOf(P, b.k != null ? b.k : 0, b.eff, ctx);
  assert.ok(b.N < 60, `N ${b.N}`);
  b.rows.filter(q => q.y < W.PSBInputCheck.depthOf(b.eff) / 2).forEach(q => { const g = caps.find(z => Math.abs(z.y - q.y) < 1e-9); assert.ok(g && q.n <= g.cap && q.n % 2 === 0, `row ${q.n} at ${q.y}`); });
  const Q = J(P); AD.apply(Q, R, {});
  B.results(Q, inp => W.PSBHoldDown.compute(J(inp))).cells.forEach(z => z.R.checks.forEach(q => assert.ok(q.pass, `${z.label} G${z.g}: ${q.n} ${q.r}`)));
});

test('Auto design, owner MassDOT, MassDOT NEXT 32F, two simple 65 ft spans, 4 in² release steel: straight with debonding (3.7.2.2), every check passing after Apply', () => {
  const P0 = M.defaultProject(); P0.base.girder = 'MassDOT NEXT 32F'; P0.base.owner = 'MassDOT'; P0.base.ts = 6; P0.base.harp.n = 0; P0.base.opt.relAs = 4;
  P0.spans = { lengths: [65, 65], continuity: 'simple' }; P0.xs.nb = 5; P0.xs.bays = [8, 8, 8, 8]; P0.xs.skews = [0, 0, 0]; P0.design = { g: 2, s: 1 };
  P0.base.rows = [{ n: 10, y: 2.5, nd: 0, dbnd: 0 }, { n: 10, y: 4.5, nd: 0, dbnd: 0 }];
  const P = load(P0); B.syncSpans(P); const R = AD.runSync(P);
  R.spans.forEach(sp => { const c = sp.cands[0]; assert.ok(c, `span ${sp.s}: a design`);
    c.types.forEach(q => { const b = q.res.best; assert.equal(b.pattern, 'straight'); assert.equal(b.nh, 0); assert.ok(q.res.md, 'MassDOT 3.7.2.2 note'); assert.ok(b.rows.every(r => r.n <= 10), 'within the stems'); }); });
  const Q = J(P); AD.apply(Q, R, {});
  B.results(Q, inp => W.PSBHoldDown.compute(J(inp))).cells.forEach(z => z.R.checks.forEach(q => assert.ok(q.pass, `${z.label} G${z.g}: ${q.n} ${q.r}`)));
});
