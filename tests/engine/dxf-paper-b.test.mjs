// SBELB (2026-12-04, engineer: on paper B the girder elevation of a one-span 54'-8 1/16" bridge was drawn about 1 1/2 in long, its
// dimensions, bubbles and labels piled into one another): the elevation sheet (elevation, plate schedule, moment envelope, camber
// tables and diagram; the text and tables are a fixed plotted size) was taller than paper B's 14.75 x 6.45 in drawing area (7.75 in
// tall since SBTB, 2026-12-04: the paper-B title block 1.3 in) at every
// scale, so the sheet fell to the last scale of the list (1" = 100'-0", s.over) and the girder shrank to 54.67 x 12 / 1200 = 0.55 in.
// Checks on paper B (engine/sheets.js, engine/drawings.js), with the check results and the stud zones as the Drawings tab builds them:
// 1. that bridge (girder D 14 in, top flange 14 x 1, bottom flange 16 x 7/8): the girder elevation's first sheet fits (not s.over) at
//    1:96 or larger, the girder at least half the drawing area's width, and no text of the drawing over another text; the sheets after
//    it are numbered "(i OF n)" at the first sheet's scale. Hand check: at 1/4" = 1'-0" (1:48) the girder is 54.6715 x 12 / 48 =
//    13.67 in long in the 14.75 in wide area (before: 1:1200, 0.55 in).
// 2. every sheet on paper B of four bridges (built-in, that one-span bridge, four spans 150-200-200-150 ft with six splices, built-in
//    on a 30 deg skew with six girders) fits its drawing area at a scale of the list (none at the 1" = 100'-0" fallback).
import assert from 'node:assert/strict';
import { test } from './harness.mjs';
import { load } from './gfx-fixture.mjs';
import { textOverlaps, describe } from './overlap.mjs';

const W = load(), M = W.SBDModel, DW = W.SBDDrawings, SH = W.SBDSheets, X = W.SharedDxf, J = o => JSON.parse(JSON.stringify(o));
const L1 = 54.6715;   // 54'-8 1/16"
function short() { const P = J(M.defaultProject()); P.spans = { lengths: [L1], continuity: 'continuous' };
  P.girders.forEach(g => { g.segments = [{ x0: 0, x1: L1, D: 14, tw: 0.75, topB: 14, topT: 1, botB: 16, botT: 0.875 }]; });
  P.framing = { ...M.defaultFraming(), splices: [] }; P.xs.skews = [0, 0]; return P; }
function long() { const P = J(M.defaultProject()); P.spans = { lengths: [150, 200, 200, 150], continuity: 'continuous' };
  P.girders.forEach(g => { g.segments = [[0, 120, 1], [120, 170, 2], [170, 330, 1], [330, 370, 2], [370, 530, 1], [530, 580, 2], [580, 700, 1]].map(([a, b, t]) => ({ x0: a, x1: b, D: 78, tw: 0.625, topB: t === 2 ? 22 : 18, topT: t === 2 ? 2 : 1, botB: t === 2 ? 22 : 20, botT: t === 2 ? 2.5 : 1.25 })); });
  P.framing = { ...M.defaultFraming(), splices: [100, 190, 310, 390, 510, 600] }; P.xs.skews = [0, 0, 0, 0, 0]; return P; }
function skew() { const P = J(M.defaultProject()); Object.assign(P.xs, { nb: 6, bays: [8, 8, 8, 8, 8], skews: P.xs.skews.map(() => 30) }); P.framing = { ...M.defaultFraming(), splices: [82] }; return P; }
// the set as the Drawings tab builds it: the check results, and the model with the stud zones of the fatigue results
function setB(P) { const G = DW.model(P); assert.equal(G.errors.length, 0, G.errors.join(' ')); const RS = SH.results(P, G);
  let zones = null; for (const pg of RS.pgs) { const F = RS.pg[pg].fat; if (F && F.SR && F.SR.zones && F.SR.zones.length) { zones = F.SR.zones.map(q => ({ x1: q.x1, x2: q.x2, nr: q.nr, p: q.p })); break; } }
  return SH.build(zones ? DW.model(P, { studZones: zones }) : G, RS, { paper: 'B', date: '2026-12-04' }); }

test('SBELB: paper B, one-span 54\'-8 1/16" bridge: the girder elevation fits at 1:96 or larger, the girder at least half the area wide, no text over text', () => {
  const B = setB(short()), ss = B.sheets.filter(s => /^gelev1(p\d+)?$/.test(s.id)), s = ss[0];
  assert.equal(s.id, 'gelev1'); assert.ok(!s.over, `gelev1 does not fit (1:${s.k})`); assert.ok(s.k <= 96, `gelev1 at 1:${s.k}`);
  const Lp = L1 * 12 / s.k; assert.ok(Lp >= 0.5 * 14.75, `girder plotted ${Lp.toFixed(2)} in long`);
  ss.forEach((q, i) => { assert.match(q.title, new RegExp(`\\(${i + 1} OF ${ss.length}\\)$`), q.title); assert.equal(q.k, s.k, `${q.id}: the scale of sheet 1`); assert.ok(!q.over, q.id); });
  const bad = textOverlaps({ ...B.D, E: B.D.E.slice(s.i0, s.iC) }, X).map(describe);
  assert.deepEqual(bad, [], bad.slice(0, 10).join('\n'));
  console.log(`       gelev1 at 1:${s.k} (${DW.SCALE_NAME[s.k]}): girder ${Lp.toFixed(2)} in of 14.75 in; ${ss.length} sheets; no text over text`);
}, { quick: 'skip' });

test('SBELB: every paper-B sheet of four bridges fits its drawing area at a scale of the list', () => {
  const out = [];
  for (const [name, f] of [['built-in', () => J(M.defaultProject())], ['one span 54.67 ft', short], ['four spans', long], ['30 deg skew, 6 girders', skew]]) {
    const B = setB(f()); B.sheets.forEach(s => { assert.ok(!s.over, `${name} ${s.id} (${s.title}): does not fit (1:${s.k})`); assert.ok(DW.SCALE_NAME[s.k], `${name} ${s.id}: 1:${s.k}`); });
    out.push(`${name} ${B.sheets.length}`); }
  console.log(`       every sheet fits (sheets: ${out.join(', ')})`);
}, { quick: 'skip' });
