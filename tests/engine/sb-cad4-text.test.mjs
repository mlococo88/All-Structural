// CAD-4 (2026-12-13): every text on the paper D (22 x 34) sheet set at least 0.125 in plotted (the engineer: "make everything at least
// 0.125 in"; MassDOT CAD standard minimum text height). Before: base text 0.10 in (SBDDrawings TXT) with notes at 0.08, weld sizes at 0.07
// and diagram values at 0.06 in. After: engine/sheets.js draws paper D at a base of 0.125 in and floors every text height there at
// 0.125 in (sheetD, runFn); the sheets relaid out so that every sheet still fits the drawing area (side tables, coarser detail scales, the
// work point table in columns, wrapped titles). Paper B (11 x 17) is unchanged (base 0.10 in). Drawing only, no computed value changes.
// Check (built-in project, results on; and with end/intermediate diaphragms):
//   paper D (SBSET, 2026-12-29: one drawing a sheet, 28 sheets; then the plans and the design sheets, which put several drawings on a sheet): no text under 0.125 in (main: 3786 / 3837 texts under it), every sheet fits its scale (none "over"),
//            no more than 8 text-on-text overlaps in the set (main: 3; the rest are listed in pending/steel-bridge.md);
//   paper B (CAD-5, 2026-12-13, the engineer: "Yes for the 11x17"): every text at least 0.125 in too (main: smallest 0.06 in), every
//            sheet fits (main: none over for these two; 16 of 393 over in six project files before, 105 with the floor alone), 60 / 62
//            sheets before, 68 / 71 after (tables continued, the cover and the splice / diaphragm details on more sheets), no more
//            than 17 text overlaps in the set (main: 8 / 8).
import assert from 'node:assert/strict';
import { test } from './harness.mjs';
import { FILES } from './gfx-fixture.mjs';
import { loadShared } from './harness.mjs';
import { textBoxes, textOverlaps } from './overlap.mjs';

const W = loadShared(...FILES.slice(0, 8), 'barrier.js', 'railings.js', ...FILES.slice(8)), M = W.SBDModel, CF = W.SBDCrossframes, X = W.SharedDxf, J = o => JSON.parse(JSON.stringify(o));
const projects = () => { const P2 = J(M.defaultProject()); P2.crossframes = { ...J(M.defaultCrossframes()), dia: { ...J(CF.DEF.dia), on: 'yes', shape: 'C12x20.7' } };
  return [['built-in', M.defaultProject(), 75], ['built-in with diaphragms', P2, 78]]; };
const sheetTexts = (B, s) => textBoxes({ ...B.D, E: B.D.E.slice(s.i0, s.iC) }, X);

test('CAD-4: paper D, every text at least 0.125 in plotted, every sheet fits', () => {
  for (const [name, P] of projects()) { const G = W.SBDDrawings.model(P), RS = W.SBDSheets.results(P, G);
    for (const [set, nD] of [[undefined, 28], ['P', 13], ['D', 6]]) { const B = W.SBDSheets.build(G, RS, { paper: 'D', date: '2026-12-13', set });
    assert.equal(B.sheets.length, nD, `${name} ${set || 'one a sheet'}: ${nD} sheets`);   // SBSET (2026-12-29): 24 in one set before
    let nT = 0, minH = Infinity, ov = 0;
    B.sheets.forEach(s => { const tb = sheetTexts(B, s); nT += tb.length;
      tb.forEach(b => { const hp = b.hh / s.k; minH = Math.min(minH, hp); assert.ok(hp >= 0.125 - 1e-6, `${name} ${s.id}: "${b.s || b.t}" ${hp.toFixed(4)} in`); });
      assert.ok(!s.over, `${name} ${s.id} (${s.title}): fits at 1:${s.k}`);
      ov += textOverlaps({ ...B.D, E: B.D.E.slice(s.i0, s.iC) }, X).length; });
    assert.ok(ov <= 8, `${name}: ${ov} text overlaps`);
    console.log(`       ${name} ${set || 'one a sheet'}: ${B.sheets.length} sheets, ${nT} texts, smallest ${minH.toFixed(4)} in, ${ov} text overlaps`);
  } }
});

test('CAD-5: paper B (11 x 17), every text at least 0.125 in plotted, every sheet fits', () => {
  for (const [name, P, nB] of projects()) {
    const G = W.SBDDrawings.model(P), B = W.SBDSheets.build(G, W.SBDSheets.results(P, G), { paper: 'B', date: '2026-12-13' });
    assert.equal(B.sheets.length, nB, `${name}: ${nB} sheets`);
    let minH = Infinity, ov = 0;
    B.sheets.forEach(s => { sheetTexts(B, s).forEach(b => { const hp = b.hh / s.k; minH = Math.min(minH, hp); assert.ok(hp >= 0.125 - 1e-6, `${name} ${s.id}: "${b.s || b.t}" ${hp.toFixed(4)} in`); });
      assert.ok(!s.over, `${name} ${s.id} (${s.title}): fits at 1:${s.k}`);
      ov += textOverlaps({ ...B.D, E: B.D.E.slice(s.i0, s.iC) }, X).length; });
    assert.ok(ov <= 17, `${name}: ${ov} text overlaps`);
    console.log(`       ${name}: paper B ${B.sheets.length} sheets, smallest text ${minH.toFixed(4)} in, ${ov} text overlaps`);
  }
});
