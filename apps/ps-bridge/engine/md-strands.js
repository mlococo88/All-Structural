/* apps/ps-bridge/engine/md-strands.js — MassDOT standard strand locations of the adjacent prestressed deck beams (window.PSBMDStrands).
   Classic script, data only (CLAUDE.md §1: data in a .js file, no fetch). Created 2026-12-01 (PSAD-E, the engineer's "Do all your
   recommendations" of 2026-12-01: short MassDOT deck beams, the "MassDOT Part II standard pattern" option of Auto design).

   Source: MassDOT Bridge Manual Part II, Conventional Bridge Standard Details, Adjacent Prestressed Deck Beams, "Strand pattern layout of
   36 in wide beams" (dwg 10.1.7, p. 196) and "of 48 in wide beams" (dwg 10.1.8, p. 197), issue of April 2024. The sheets draw the
   possible strand locations (straight strands; none debonded on the sheet) of each beam: the rows of the bottom flange at 2¼ in above the
   soffit and every 2 in above (the PS-41 grid, engine/sections.js rowGrid), and a row of top strands below the top surface (the sheets'
   Note 4: 0.6 in strands pretensioned to 44 kips may be used at some or all of the locations, if required by design). The sheets are
   marked "not to scale": the counts below are the locations drawn in each row, counted on the sheet; the heights are the sheets'
   dimensions (bottom row 2¼ in, rows 2 in apart; the top row's depth below the top surface as dimensioned: 3¾ in or 2¾ in).

   NOT REPRESENTED: the sheets place the upper bottom-flange rows of the voided beams beside and between the voids (gaps in the row); the
   app's strand table has no position within a row (its strand fit places a row's strands side by side from the centre line, PS-28), so
   Auto design uses a row's count only as far as that fit allows (Decision PSAD-E3, pending engineer review).

     BEAMS[name]  { rows: [count per row, bottom-up from 2.25 in, every 2 in], top: count of top locations, topDepth (in below the top
                    surface), dwg, page }
     of(name)     the entry of a library section name ('MassDOT S36-12' …) or null
     rowsOf(name) [{ y, cap }] bottom-up, or null; topOf(name, h) { n, y } (y = h − topDepth) or null */
(function () {
  'use strict';
  const BEAMS = {
    'S36-12': { rows: [14, 16], top: 4, topDepth: 3.75, dwg: '10.1.7', page: 196 },
    'S36-15': { rows: [10, 8, 4], top: 6, topDepth: 2.75, dwg: '10.1.7', page: 196 },
    'S36-18': { rows: [14, 6, 4], top: 4, topDepth: 3.75, dwg: '10.1.7', page: 196 },
    'S36-21': { rows: [14, 8, 4], top: 4, topDepth: 2.75, dwg: '10.1.7', page: 196 },
    'S48-12': { rows: [20, 22], top: 4, topDepth: 3.75, dwg: '10.1.8', page: 197 },
    'S48-15': { rows: [14, 8, 4], top: 4, topDepth: 2.75, dwg: '10.1.8', page: 197 },
    'S48-18': { rows: [20, 8, 2], top: 4, topDepth: 3.75, dwg: '10.1.8', page: 197 },
    'S48-21': { rows: [20, 12, 2], top: 4, topDepth: 2.75, dwg: '10.1.8', page: 197 }
  };
  const FIRST = 2.25, STEP = 2;
  const of = name => { const m = /^MassDOT (S(?:36|48)-(?:12|15|18|21))$/.exec(String(name || '')); return m && BEAMS[m[1]] ? Object.assign({ beam: m[1] }, BEAMS[m[1]]) : null; };
  const rowsOf = name => { const e = of(name); return e ? e.rows.map((cap, i) => ({ y: Math.round((FIRST + STEP * i) * 1e6) / 1e6, cap })) : null; };
  const topOf = (name, h) => { const e = of(name); return e && isFinite(+h) ? { n: e.top, y: Math.round((+h - e.topDepth) * 1e6) / 1e6 } : null; };
  window.PSBMDStrands = { BEAMS, FIRST, STEP, of, rowsOf, topOf };
})();
