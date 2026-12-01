// apps/ps-bridge 4b (2026-12-01; docs/ps-bridge-plan.md §5 row 4b, the PS-33 follow-up): per-row strand positions for box beams and voided
//   slabs (engine/rowpos.js). A straight row may carry pos = 'gaps' (strands only between and outside the voids, CTDOT BDM plates 5.1.3-5.1.6)
//   or 'webs' (half the strands in each web of a box, plates 5.2.2 / 5.2.3); no pos = the contiguous centred row (every project saved before).
//   Engineer's answers 2026-12-01: Q1 the outermost symmetric pairs first; Q2 an odd count has its odd strand at x = 0 (an input error when
//   x = 0 does not fit); Q3 'webs' with an odd count is an input error. Checked: (1) the positions by hand; (2) the input check's messages;
//   (3) the drawn positions (PSBStrandGfx.xy); (4) the engine's result identical with and without pos (it reads
//   only y and n); (5) a row without pos is the same object as before (strandSys unchanged), export / import keeps pos and adds none;
//   (6) the Girders & strands tab's Placement column.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import vm from 'node:vm';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const W = loadShared(...[...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => path.join(APP, m[1])));
const RP = W.PSBRowPos, IC = W.PSBInputCheck, J = v => JSON.parse(JSON.stringify(v));
const project = (girder, rows) => { const P = W.PSBModel.newProject(); P.base.girder = girder; P.base.rows = rows.map(r => ({ nd: 0, dbnd: 0, ...r }));
  P.base.harp = { n: 0, yEnd: 8, yMid: 4, frac: 0.4 }; P.base.ts = 6; P.xs.bays = [4, 4, 4, 4]; P.spans.lengths = [60]; return P; };
const gOf = girder => { const inp = W.PSBDesign.inputs(project(girder, [{ n: 2, y: 2 }])); return vm.runInContext('girderGross', W)(Object.assign({}, inp, { S: 4 })); };
const errs = P => J(IC.collect(P).errors).filter(e => /^base\.rows\./.test(e.path));

test('4b (1): "between the voids": the 2 in slots that fit, the outermost pairs first (Q1); an odd count at x = 0 (Q2)', () => {
  // AASHTO SIII-48 (18in): Ø10 voids at x = 0, ±14.25 in, y = 9 in (bottom at 4 in); at y = 4 in a slot fits where it is 1.25 in clear
  // of a void: x = 6.5 in (even grid ±1, ±3, …): to the centre void √(6.5² + 5²) − 5 = 3.20 in, fits; x = 7 in is the odd grid
  const g = gOf('AASHTO SIII-48 (18in)'), all = RP.place(g, { n: 40, y: 4, pos: 'gaps' });
  assert.match(all.err, /^only 10 strands fit between and outside the voids at y = 4 in/);
  const p4 = RP.place(g, { n: 4, y: 4, pos: 'gaps' }), p10 = RP.place(g, { n: 10, y: 4, pos: 'gaps' });
  assert.equal(p10.err, ''); assert.equal(p10.xs.length, 10);
  assert.deepEqual(J(p10.xs), J(p10.xs.map(x => -x).reverse()), 'symmetric');
  const out = Math.max(...p10.xs.map(Math.abs)); assert.deepEqual(J(p4.xs.map(Math.abs).sort((a, b) => b - a).slice(0, 2)), [out, out], 'Q1: the outermost pair first');
  p10.xs.forEach(x => assert.equal(IC.misfit(g, null || polyOf(g), { x, y: 4 }), '', `x = ${x} fits`));
  // hand: a slot under the centre void (x = 1, y = 4: √(1 + 25) − 5 = 0.10 in < 1.25) is not used; x = ±23 is 1 in from the edge (w = 48)
  assert.ok(!p10.xs.includes(1) && !p10.xs.includes(23));
  // Q2: an odd count needs x = 0, inside the centre void's clearance here: an input error with the reason
  assert.match(RP.place(g, { n: 5, y: 4, pos: 'gaps' }).err, /^an odd count needs a strand at the centre \(x = 0 in\), and a strand there is 0 in from a void/);
  // two voids (SIII-36): x = 0 is between them: an odd count fits there
  const q = RP.place(gOf('AASHTO SIII-36 (18in)'), { n: 5, y: 4, pos: 'gaps' }); assert.equal(q.err, ''); assert.ok(q.xs.includes(0)); assert.equal(q.xs.length, 5);
});
function polyOf(g) { const h = vm.runInContext('halfPolygon', W)(g); return h.concat(h.slice().reverse().map(p => [-p[0], p[1]])); }

test('4b (1): "in the webs": n/2 a web on the web centre line, midway between the outer face and the void face (hand); odd n an error (Q3)', () => {
  // AASHTO BIII-36 (39in): w = 36 in, void 23.5 wide (faces at ±11.75 in) from y = 5.5 to 33.5 in; outer face at y = 10 in: 17.75 in
  // (the shear key above): web centre (11.75 + 17.75) / 2 = 14.75 in; 2 a web: 14.75 ± 1 = 13.75, 15.75 in
  const g = gOf('AASHTO BIII-36 (39in)');
  assert.deepEqual(J(RP.place(g, { n: 2, y: 10, pos: 'webs' }).xs), [-14.75, 14.75]);
  assert.deepEqual(J(RP.place(g, { n: 4, y: 10, pos: 'webs' }).xs), [-15.75, -13.75, 13.75, 15.75]);
  assert.equal(RP.place(g, { n: 3, y: 10, pos: 'webs' }).err, 'n must be even: half in each web (3 entered)');
  assert.match(RP.place(g, { n: 2, y: 4, pos: 'webs' }).err, /^y = 4 in is not beside the void \(the webs are beside it from y = 5.5 to 33.5 in\)/);
  assert.equal(RP.place(gOf('AASHTO SIII-48 (18in)'), { n: 2, y: 8, pos: 'webs' }).err, 'strands "in the webs" need a box beam');
  assert.equal(RP.place(g, { n: 2, y: 10 }), null, 'no pos: contiguous (null)');
});

test('4b (2): the input check: the CTDOT box pattern with web columns fits; placement errors on the Placement field; contiguous rows as before', () => {
  // plate 5.2.2 / 5.2.3 (36 in box): 16 at 2 in, 16 at 4 in, then the web columns one strand a web every 2 in
  const box = project('AASHTO BIII-36 (39in)', [{ n: 16, y: 2 }, { n: 16, y: 4 }, ...[8, 10, 12, 14, 16].map(y => ({ n: 2, y, pos: 'webs' }))]);
  assert.deepEqual(errs(box), [], 'the standard pattern fits');
  const cont = project('AASHTO BIII-36 (39in)', [{ n: 16, y: 2 }, { n: 2, y: 10 }]);   // the same height as a contiguous row: in the void
  assert.match(errs(cont)[0].msg, /row 2: 2 strands at y = 10 in do not fit the AASHTO BIII-36 \(39in\): the strand at x = -1 in is inside a void/);
  const odd = project('AASHTO BIII-36 (39in)', [{ n: 16, y: 2 }, { n: 3, y: 10, pos: 'webs' }]);
  assert.deepEqual(errs(odd).map(e => [e.path, e.msg]), [['base.rows.1.pos', 'Straight strand rows, row 2: 3 strands at y = 10 in cannot be placed in the webs of the AASHTO BIII-36 (39in): n must be even: half in each web (3 entered).']]);
  // (row 3 at 6 in, 2 in above row 2: rows closer than the strand spacing are an error of their own, RSP / AASHTO 5.9.4.1)
  const slab = project('AASHTO SIII-48 (18in)', [{ n: 22, y: 2 }, { n: 10, y: 4, pos: 'gaps' }, { n: 12, y: 6, pos: 'gaps' }]);
  assert.deepEqual(errs(slab).map(e => e.path), ['base.rows.2.pos']); assert.match(errs(slab)[0].msg, /only \d+ strands fit between and outside the voids at y = 6 in/);
  // a row that cannot be placed: no spacing error on its fallback drawing (RSP skips the design; the placement error is the one to fix)
  const close = project('AASHTO SIII-48 (18in)', [{ n: 22, y: 2 }, { n: 10, y: 4, pos: 'gaps' }, { n: 12, y: 4.5, pos: 'gaps' }]);
  assert.deepEqual(errs(close).map(e => e.path), ['base.rows.2.pos'], 'only the placement error');
  // a placed row 1 in above another placed row: the spacing error (both drawn at their placed positions)
  const near1 = project('AASHTO SIII-48 (18in)', [{ n: 22, y: 2 }, { n: 4, y: 4, pos: 'gaps' }, { n: 4, y: 5, pos: 'gaps' }]);
  assert.ok(errs(near1).some(e => e.path === 'base.rows.2.y' && /Table 5\.9\.4\.1-1/.test(e.msg)), JSON.stringify(errs(near1).map(e => e.path)));
  // web columns 2 in apart vertically (the CTDOT box pattern above): no spacing error (checked on the drawn positions)
  const wrong = project('PCI BT-72', [{ n: 10, y: 2, pos: 'gaps' }]), bad = project('AASHTO SIII-48 (18in)', [{ n: 22, y: 2, pos: 'x' }]);
  assert.match(errs(wrong)[0].msg, /placement "between the voids" needs a section with voids/); assert.equal(errs(wrong)[0].path, 'base.rows.0.pos');
  assert.match(errs(bad)[0].msg, /placement "x" is not one of the options/);
  // a contiguous row (no pos) is checked exactly as before: the 4 in row of the slab inside the voids' clearance
  assert.match(errs(project('AASHTO SIII-48 (18in)', [{ n: 10, y: 4 }]))[0].msg, /do not fit/);
});

test('4b (3): the drawn positions follow pos (every figure, the Report figures included, draws PSBStrandGfx.xy); (4) the engine result is identical with and without pos', () => {
  const rows = [{ n: 16, y: 2 }, { n: 16, y: 4 }, ...[8, 10, 12].map(y => ({ n: 2, y, pos: 'webs' }))];
  const P1 = project('AASHTO BIII-36 (39in)', rows), P0 = project('AASHTO BIII-36 (39in)', rows.map(({ pos, ...r }) => r));
  const R1 = W.PSBHoldDown.compute(W.PSBDesign.inputs(P1)), R0 = W.PSBHoldDown.compute(W.PSBDesign.inputs(P0));
  assert.ok(!R0.error && !R1.error);
  assert.deepEqual(J(R1.ss.rows.map(r => r.pos || '')), ['', '', 'webs', 'webs', 'webs'], 'the strand system carries pos');
  const strip = R => { const o = J(R); o.ss.rows.forEach(r => delete r.pos); return JSON.stringify(o); };
  assert.equal(strip(R1), JSON.stringify(J(R0)), 'every value identical (the engine reads y and n only)');
  const pts = W.PSBStrandGfx.xy(R1, 0).filter(p => p.y === 10).map(p => p.x).sort((a, b) => a - b);
  assert.deepEqual(J(pts), [-14.75, 14.75]);
  assert.deepEqual(J(W.PSBStrandGfx.xy(R0, 0).filter(p => p.y === 10).map(p => p.x).sort((a, b) => a - b)), [-1, 1], 'without pos: contiguous');
});

test('4b (5): saved data: no pos field is added; pos round-trips through export / import; rows without pos give the same strand system', () => {
  const P0 = project('AASHTO SIII-48 (18in)', [{ n: 22, y: 2 }]), t0 = W.PSBModel.exportJSON(P0);
  assert.ok(JSON.parse(t0).base.rows.every(r => !('pos' in r)), 'no field added');
  const P1 = project('AASHTO SIII-48 (18in)', [{ n: 22, y: 2 }, { n: 10, y: 4, pos: 'gaps' }]), t1 = W.PSBModel.exportJSON(P1);
  const back = W.PSBModel.importJSON(t1); assert.ok(back.ok, back.error);
  const Q = back.project;
  assert.equal(Q.base.rows[1].pos, 'gaps'); assert.ok(!('pos' in Q.base.rows[0]));
  const inp = W.PSBDesign.inputs(P0), g = gOf('AASHTO SIII-48 (18in)'), ss = vm.runInContext('strandSys', W)(inp, g);
  assert.ok(ss.rows.every(r => !('pos' in r)));
});

test('4b (6): the Girders & strands tab: a Placement column for a box beam and a voided slab only', () => {
  const html = P => W.PSBInputsUI.cards('gird', P);
  const tb = html(project('AASHTO BIII-36 (39in)', [{ n: 16, y: 2 }, { n: 2, y: 10, pos: 'webs' }]));
  assert.ok(tb.includes('>Placement</th>') && tb.includes('data-path="base.rows.1.pos" data-kind="rowpos"') && /<option value="webs" selected>in the webs<\/option>/.test(tb));
  // follow-up: the column right after "y from soffit" (in view without scrolling), the select after the row's y input
  const th = [...tb.matchAll(/<th[^>]*>([^<]*)/g)].map(m => m[1]); assert.equal(th[th.indexOf('y from soffit') + 1], 'Placement', JSON.stringify(th));
  assert.ok(/data-path="base\.rows\.1\.y"[^>]*><\/td><td><select data-path="base\.rows\.1\.pos"/.test(tb), 'select right after y');
  const ts = html(project('AASHTO SIII-48 (18in)', [{ n: 22, y: 2 }]));
  assert.ok(ts.includes('>Placement</th>') && !ts.includes('value="webs"'), 'slab: contiguous / between the voids');
  assert.ok(!html(project('PCI BT-72', [{ n: 10, y: 2 }])).includes('>Placement</th>'));
  assert.ok(!html(project('Deck slab 18×48 (solid)', [{ n: 10, y: 2 }])).includes('>Placement</th>'), 'a solid slab: none');
  // the change handler: "contiguous" removes the field (a row as saved before 4b)
  const P = project('AASHTO BIII-36 (39in)', [{ n: 2, y: 10, pos: 'webs' }]);
  W.PSBInputsUI.onChange({ dataset: { path: 'base.rows.0.pos', kind: 'rowpos' }, value: '' }, P); assert.ok(!('pos' in P.base.rows[0]));
  W.PSBInputsUI.onChange({ dataset: { path: 'base.rows.0.pos', kind: 'rowpos' }, value: 'gaps' }, P); assert.equal(P.base.rows[0].pos, 'gaps');
});
