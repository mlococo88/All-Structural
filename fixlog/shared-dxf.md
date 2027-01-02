# Fix log — shared/dxf.js (window.SharedDxf)

One DXF R12 (AC1009) writer for the repo (docs/REBUILD_PLAN.md §3). Loaded by: `apps/steel-bridge/index.html` (engine:
`apps/steel-bridge/engine/drawings.js`). Tests: `node tests/engine/run.mjs drawings`.

Future users (not switched in this PR; each keeps its own copy until its next PR switches it, with that tool's tests):
- `BasePlateAnchorDesigner.html` `bpDxfWriter()` (DX-1, #436), the source of the file format here;
- `Gusset Plate Rating.html` `GPDXF.write`, from which Base Plate's writer was adapted;
- `Steel Bridge Design.html` (GirderDetail) `class DxfW` (its R12 export); its paper-space layouts use ezdxf in Pyodide and are replaced
  in the new app by this file;
- `Section Property Calculator.html`, `Bridge Geometry.html` (their DXF exports), as listed in REBUILD_PLAN §3.

## 2026-10-30 — PR: sbd2-drawings-3d — created (new file)
### Where
- `shared/dxf.js` (new), one namespace `window.SharedDxf`:
  - `drawing({ prefix })`: a display list with `layer`, `ltype` (CENTER / HIDDEN / DASHED / PHANTOM scaled to the drawing scale `D.k`),
    `line`, `pline`, `rect`, `circle`, `arc`, `text` (justification, rotation), linear dimensions `dim`, `dimH`, `dimV`, chained
    `chainH`, `chainV` (a run of equal spaces as one "n@s" dimension), `mark`, `bbox`, `move`, `toDXF()`.
  - `toSVG(D, { i0, i1 })`: the same entities as an SVG string (the app's previews are the file).
  - `str()` (text clean-up), `frac()`, `fmtIn()`, `fmtFtIn()`, `dimGeo()`, `parse()`, `validate()`, `download()`.
- Copied from (CLAUDE.md §3: the sources stay as they are):
  - `BasePlateAnchorDesigner.html`, anchor `function bpDxfWriter(){`: number format (`f8`: 6 decimals, trailing zeros removed, no "-0"),
    CRLF line ends, group codes right-aligned in 3 columns, HEADER ($ACADVER AC1009, $EXTMIN/$EXTMAX, $LTSCALE, $INSUNITS), LTYPE / LAYER /
    STYLE tables, LINE, POLYLINE … VERTEX … SEQEND, CIRCLE, TEXT, non-ASCII as `\U+XXXX`.
  - `Steel Bridge Design.html`, anchor `class DxfW {`: TEXT justification (72, 11/21/31) and rotation (50), scaled linetypes
    (`ltype`: pattern × k × 0.4), DIMENSION entities with an anonymous block `*Dn` holding their geometry (`_dimGeo`: extension lines,
    dimension line, 45° ticks, text) and a DIMSTYLE per scale, `_runs` (chained dimensions), `bbox`, `move`; anchors `function dxfStr(s)`,
    `function dxfFI(inch)`, `const dxfIn =` (text clean-up, feet-inches and inches to 1/8 in).
- New here: ARC (10/20/30, 40, 50, 51); `parse()` and `validate()` (structure checks: SECTION/ENDSEC pairs, HEADER first, $ACADVER
  AC1009, ENTITIES present, 0 EOF last, integer group codes in pairs, POLYLINE closed by SEQEND, every layer, linetype, dimension style and
  dimension block defined); `toSVG()`; `download()` (Blob + a[download], which works from file:// in Chrome, Edge and Firefox).
### Decisions
- File format details from Base Plate (CRLF, padded group codes) rather than GirderDetail's DxfW (LF, unpadded): both are valid R12; Base
  Plate's is the newer proven export (DX-1) and the one this file should replace first.
- `frac()` rounds to 1/16 by default (GirderDetail's `frac`, used for plate sizes such as 9/16); `fmtIn()` and `fmtFtIn()` round to 1/8 in
  (GirderDetail `dxfIn`, `dxfFI`, used for dimensions).
- A dimension's text is written as its override (group 1) in full, the same text as its block, so a viewer that does not regenerate dimensions
  shows the same value as one that does.
### Governing provision
- None (drawing output; no engineering value).
### Check case
- Sample drawing (tests/engine/drawings.test.mjs): one LINE, a closed POLYLINE on CENTER_12, a CIRCLE r 5, an ARC 30° to 120°, a TEXT
  "TOP FL. 16 × 3/4, 15°, ℄ BRG., Ø7/8, é" (centered, rotated 30°) → "TOP FL. 16 x 3/4, 15%%d, CL BRG., %%c7/8, \U+00E9", dimensions 100 in →
  `8'-4"`, a chain 0/25/50/75/100 → one `4@2'-1"`, 20 in → `D = 1'-8"`. CENTER_12 pattern 1.25, −0.25, 0.25, −0.25 × 0.4 × 12 = 6, −1.2, 1.2, −1.2.
- `frac(0.5625)` = 9/16; `fmtIn(0.5625)` = 5/8" (4.5 eighths rounds to 5); `fmtFtIn(148.5)` = 12'-4 1/2".
### How verified
- `node tests/engine/run.mjs drawings`: structure, values read back, broken files rejected; ezdxf 1.4.4 (Python, in this container) opens the
  sample and the Steel Bridge drawings (7 files) as AC1009 with no audit error and the same entity counts.
- Browser: the Steel Bridge Drawings tab downloads the file (Download DXF) from file://; validate() passes on the downloaded file.
### Other copies
- None yet (new file). The writers it was copied from are unchanged: `BasePlateAnchorDesigner.html` (bpDxfWriter), `Gusset Plate Rating.html`
  (GPDXF), `Steel Bridge Design.html` (DxfW).
### Open items
- Switch Base Plate, Gusset, Section Properties and Bridge Geometry to this file, one tool per PR, with their own DXF tests.
- Paper-space layouts (border, title block, viewports at a plot scale), which GirderDetail writes with ezdxf in Pyodide, are not in R12 from
  this writer; the drawings are model space at full size with the plot scale stated in each title.

## 2026-10-30 — PR: sb2-dwg-panzoom — SharedDxf.viewer: pan and zoom of the SVG preview (engineer's request)
No drawing, file or engineering value changes: a browser helper for the preview of toSVG().
### Where
- `shared/dxf.js`, new `viewer(host, svg, opt)` (anchor `function viewer(host, svg, opt) {`), exported as `SharedDxf.viewer`.
- The navigation changes the SVG `viewBox` only, so text and lines stay vector and sharp at any zoom.
  - Mouse wheel: zoom about the cursor (exp(−0.0015·deltaY) per event). `preventDefault` on the drawing, so the page does not scroll; at fit the wheel zooms in.
  - Drag: pan with the left or middle button, or one finger.
  - Two fingers: pinch zoom and pan about their midpoint.
  - Double-click or double-tap (two taps within 300 ms): fit.
  - On-canvas buttons: + (×1.5), − (÷1.5), Fit.
- Zoom range 0.5 to 64 × fit. `opt.onchange(level)` lets a page sync its own zoom control.
### Check case
- Smoke test: the FS1 sheet.
  - Four wheel steps zoom to over 200 %; the page does not scroll; the drawing point under the cursor stays put.
  - Dragging changes the viewBox. + multiplies the zoom by exactly 1.5. The drop-down set to 200 % gives a zoom of 2.
  - Double-click restores the original viewBox and the drop-down reads "Fit".
### How verified
- `tests/smoke/steel-bridge-drawings.mjs` (headless Chromium) checks the wheel, the drag, the + button, the drop-down and double-click fit.
- Pinch and double-tap are not driven by the headless test; they use the same zoom and pan functions as the wheel and the drag.
### Other copies
- None.

## 2026-10-31 — PR: sbd-stiffener-tab — SOLID entity (solid fills)
- `drawing()`: new `D.solid(l, pts)` (3 or 4 corners in polygon order); `write()`: DXF R12 `SOLID` with corners 1, 2, 4, 3 (a triangle repeats its third corner); `toSVG()`: solids drawn first, translucent (`opt.fill`, default 0.4), so lines and text stay on top. No change to existing entities or output of drawings without solids. Verified: `validate()` passes on every Shear & stiffeners graphic (tabgraphics-b test). Reason: the engineer found ratio hatching confusing.

## 2026-11-03 — PR: claude/dxf-print-sheets (PR #749: https://github.com/mlococo88/All-Structural/pull/749) — print the sheets to 11 × 17 pages at their plot scale (sheetSVG, printSheets; engineer's request)
No drawing, file or engineering value changes: a browser print path for the sheet previews, and an option of `toSVG()`.
### Where
- `toSVG(D, opt)`: new `opt.frame = [x0, y0, x1, y1]`: the viewBox is exactly that rectangle (pad ignored).
  - Before: `const pad = opt.pad != null ? opt.pad : 0.02 * Math.max(b[2] - b[0], b[3] - b[1]), x0 = b[0] - pad, y1 = b[3] + pad, W = b[2] - b[0] + 2 * pad, H = b[3] - b[1] + 2 * pad;`
  - After: `const pad = …, F = opt.frame;` then `const x0 = F ? F[0] : b[0] - pad, y1 = F ? F[3] : b[3] + pad, W = F ? F[2] - F[0] : b[2] - b[0] + 2 * pad, H = F ? F[3] - F[1] : b[3] - b[1] + 2 * pad;`
  - Without `frame` the output is the same string as before (600 random drawings × 3 option sets compared with origin/main's file: 0 different).
- New `sheetSVG(D, s, opt)`: `toSVG` of the sheet's entities `s.i0..s.i1` with `frame: [s.ox, 0, s.ox + s.W, s.H]` (the sheet's outer border;
  every tool draws its sheets side by side from x = ox, y = 0), `bg: '#fff'`, `title`.
- New `printSheets(items, opt)` (anchor `function printSheets(items, opt) {`), items = SVG strings or `{ svg, title }`, `opt.paper` = [w, h] in
  (default [17, 11]):
  - adds `<div id="sdx-print">` (one `.sdx-sheet` per item, each SVG set to width 17in, height 11in) at the end of body, the class
    `sdx-printing` on body and `<style id="sdx-print-css">` with `@page sdxsheet { size: 17in 11in !important; margin: 0 !important; every margin box content: none !important }`
    and, under `@media print` only, rules that hide every other child of body and give each sheet `page: sdxsheet`, 17 × 11 in, a page break after;
  - calls `window.print()`; on `afterprint` (and, where print() does not block, on the next click / key / focus after 0.5 s) removes the
    box, the style and the class. On `beforeprint` it moves its style last in the head.
  - A proportion check: a sheet whose viewBox is not 17:11 (±0.2 %) is printed to fit and a console warning says it is not at its scale.
- New `PRINT_NOTE`: the UI note (Tabloid / 11 × 17, Landscape, Margins None, Scale 100 %) for the tools to show next to the buttons.
### Decisions
- One page per sheet; the sheet's outer border is the page edge (the SVG viewBox is the border, the page has no margin), so a B-size sheet
  drawn at plot scale k prints at 1:k exactly: 1 in on paper = k in full size.
- Named page with `!important`, and the style moved last at beforeprint: headless Chromium 153 let a later unnamed `@page` (the Report's
  `#rp-page` letter page with its running header, added by a tool's beforeprint handler) override an earlier named page, which printed the
  sheets on letter paper with the Report's header. With `!important` the named page wins in either order (checked both).
- The tools' own beforeprint / afterprint handlers still run (a capture listener on window does not run before the earlier non-capture ones
  in Chromium for window-targeted events, so they cannot be stopped reliably). The print rules outrank shared/report.js's
  `body.rp-printing>*:not(#rp-print)` (`html body.sdx-printing>div#sdx-print#sdx-print`), so a tool preparing its Report print cannot take
  the pages over; its afterprint restores its own state as after any print.
- No library added. Nothing is stored.
### Governing provision
- None (drawing output; no engineering value).
### Check case
- Spread Footing default project, FOOTING PLAN at 1/2" = 1'-0" (k = 24): footing 10 × 8 ft = 120 × 96 in → 5 × 4 in = 360 × 288 pt on the
  PDF. Measured (pdftocairo -svg of the printed page): 360.00 × 288.00 pt. Page 1224 × 792 pt; the outer border at (0, 0)-(1224, 792) pt.
- `tests/engine/drawings.test.mjs` "sheetSVG / toSVG frame": a 17 × 11 sheet at k = 24 at x offset 500 → viewBox `0 0 408 264` even with a
  text past the border; a 120 × 96 rectangle → points `100,214 220,214 220,118 100,118`.
### How verified
- `node tests/smoke/dxf-print-sheets.mjs` (new): per tool, Print sheet → 1 page 17 × 11 in, border on the page edge, the known dimension
  to scale; Print all sheets → one 17 × 11 page per sheet; the print box removed afterwards; then the page's own print (no button) is the
  Report on letter pages without any sheet; 0 console errors. The PDFs were looked at.
- Tests of every tool that loads shared/dxf.js (CLAUDE.md §3): Spread Footing, Light Pole and Sign Post, apps/steel-bridge — see the PR.
### Other copies
- None.

## 2026-11-03 — PR: claude/dxf-sheet-inset (PR #754: https://github.com/mlococo88/All-Structural/pull/754) — the sheets' outer border 0.25 in inside the paper edge (SHEET_INSET, sheetBorder; engineer's decision)
No engineering value changes. The drawing geometry and the plot scales are unchanged; only the outer border line of each sheet moves.
### Where
- New `SHEET_INSET = 0.25` and `sheetBorder(D, l, ox, W, H, k)` (anchor `function sheetBorder(D, l, ox, W, H, k) {`):
  `D.rect(l, ox + 0.25 k, 0.25 k, ox + W - 0.25 k, H - 0.25 k)`.
- Used by the three tools that draw sheets, in place of their outer-border rect (before `rect(ox, 0, ox + W, H)`):
  `Spread Footing.html` (SFPS-2), `Light Pole and Sign Post.html` (LPPS-2), `apps/steel-bridge/engine/sheets.js` (SBPS-1),
  `Bridge Geometry.html` (BGDW-2) and `Section Property Calculator.html` (SPDW-2) (their Drawings tabs, #752 and #753).
- `sheetSVG` and `printSheets` are unchanged: the printed page is still the whole W × H sheet, so the sheet keeps its scale, and the outer
  border now prints 0.25 in (18 pt) inside the page edge.
### Decisions
- The engineer asked for the inset in print and in the DXF sheet. The border is moved in the DXF as well (one entity per sheet), so the file and
  the print match. The inner border, title block and drawing area are where they were.
- Steel Bridge D sheets (34 × 22) get the same 0.25 in on the full-size sheet. A half-size print of a D sheet on 11 × 17 puts it 0.125 in
  inside the page edge (the half-size print is the next PR; noted there).
### Governing provision
- None (drawing output).
### Check case
- Spread Footing FOOTING PLAN at k = 24: outer border before (0, 0)-(408, 264) model in, after (6, 6)-(402, 258); printed (18, 18)-(1206, 774) pt
  on the 1224 × 792 pt page; the 10 × 8 ft footing still measures 360 × 288 pt.
- Display lists origin/main vs branch (default projects): Spread Footing 502 entities, 7 sheets; Light Pole 276, 5; Steel Bridge 4014, 15, paper D
  and paper B; Bridge Geometry 1300, 9; Section Property Calculator (welded plate girder) 273, 2. Sheet scales and offsets identical; exactly one entity per sheet differs, the outer border, moved 0.25 k inward on every side.
### How verified
- See the PR (tests of every tool that loads this file).
### Other copies
- None.

## 2026-11-30 — PR #1757: display/drawing-dims-1-16 (DIM16) — feet-inches to 1/16 in (`fmtFtIn16`) and closing repeated dimensions (`runText`, `drawing({ close })`) for the Steel Bridge and PS Bridge drawings   [display only]
No engineering value changes. Engineer's decision (2026-11-30): the bridge drawings label the girder spacing "10@4'-7 1/4"" for S = 46.000 / 10 = 4.600 ft = 4'-7.2"; 10 × 4'-7 1/4" = 46'-2 1/2", not the 46'-0" W_cc, so the string does not close. Show feet-inch dimensions to the nearest 1/16 in; where n × the shown space still is not the total, show the sum and a small note with the total and the exact space.
### Where
- New `fmtFtIn16(inch)` after `fmtFtIn` (anchor `function fmtFtIn16(inch) {`):
  ```js
  function fmtFtIn16(inch) {
    const a = Math.round(Math.abs(inch) * 16) / 16, s = inch < 0 && a > 0 ? '-' : ''; if (a < 12 - 1e-9) return `${s}${frac(a, 16)}"`;
    let ft = Math.floor(a / 12 + 1e-9), r = a - ft * 12; if (r >= 12 - 1e-9) { ft++; r = 0; } return `${s}${ft}'-${frac(r, 16)}"`;
  }
  ```
- New `runText(n, d, fmt, o)` (anchor `function runText(n, d, fmt, o) {`): `{ t: "n@<fmt(d)>", note: '' }`, or, when `fmt(n × round16(d)) !== fmt(o.total)`,
  `{ t: "n@<fmt(d)> = <fmt(n × round16(d))>", note: "(<o.name || TOTAL> <fmt(total)>: SPACING EXACT <total/n/12, 3 dp> FT)" }` (under 12 in: `IN`).
- `drawing(opt)`: `fmt: opt.fmt || fmtFtIn };` → `fmt: opt.fmt || fmtFtIn, close: !!opt.close };`.
- `D.chainH` / `D.chainV` take an optional 5th argument `o` (`o.name(a, b, n)`: the note's name of a run's total). Without `close` they run the old expression unchanged
  (`D.dimH(l, a, b, y, yref, n > 1 ? \`${n}@${D.fmt(d)}\` : '')`). With `close` a run of n > 1 is written with `runText`, its note as a TEXT of 0.7 h on the side of the
  dimension line away from its text (chainH: centred on the run, 1.1 h below the line; chainV: rotated 90°, 1.1 h right of the line).
- Export: `fmtFtIn16, runText` added to `window.SharedDxf`; API header lines added.
- `fmtFtIn` (1/8 in), `fmtIn`, `frac` and the default `drawing()` are unchanged: every other tool that loads this file gets the same output.
### Governing provision
- None (drawing labels; no value computed or changed).
### Check case
- 4.600 ft = 55.2 in: 55.2 × 16 = 883.2 → 883/16 = 55.1875 = **4'-7 3/16"** (was `fmtFtIn`: 55.2 × 8 = 441.6 → 442/8 = 55.25 = 4'-7 1/4").
  10 × 55.1875 = 551.875 in = 45'-11 7/8" ≠ 552 in = 46'-0" → `10@4'-7 3/16" = 45'-11 7/8"` and `(W_cc 46'-0": SPACING EXACT 4.600 FT)`.
- Carry: 11.97 in → 191.52 → 192/16 = 12 in → `1'-0"`; 23.97 in → `2'-0"`; 11.95 → 191 → `11 15/16"`. Zero: 0 and −0.01 → `0"` (`fmtFtIn(-0.01)` still gives `-0"`, unchanged). Negative: −55.2 → `-4'-7 3/16"`.
- Exact runs get no note: 4@9'-6" (114 in), 4@9'-0".
### How verified
- `tests/engine/dims16.test.mjs` (formatter, runText, chainH / chainV with and without close, the two apps' sheets). Full engine suite (shared change: every tool's tests) in the PR.
- Tools that load shared/dxf.js (CLAUDE.md §3): Light Pole and Sign Post, abutment_calculator, Retaining Wall Designer, Section Property Calculator, Bridge Substructure Loading, Concrete Beam Capacity, Bridge Geometry, BasePlateAnchorDesigner, Spread Footing, apps/crane-pick, apps/steel-bridge, apps/ps-bridge. Only the last two opt in (`fmt: fmtFtIn16, close: true`).
### Other copies
- None.

## 2026-12-02 — branch leader-arrows (LDRA) — opt-in filled dimension arrowheads (`drawing({ dimArrows: true })`) and opaque arrowhead solids (`D.solid(l, pts, { opaque: true })`); Steel Bridge only   [display only]
### Request
- Engineer (2026-12-02), Steel Bridge DXF sheets: arrows on the leaders, then "put arrowheads on the DIMENSIONS too, matching the leader arrows (filled arrows instead of the current 45° architectural ticks)". Every other tool's output must stay byte-identical: opt-in.
### Where / before / after (shared/dxf.js)
- `function drawing(opt)`, after `const D = { E: [], …, close: !!opt.close };`: added `if (opt.dimArrows) D.dimArrows = true;`.
- `dstyle`: before `` const nm = `SD${num(D.k)…}`; … D.ds[nm] = { k: D.k, t: D.h / D.k } ``; after `` `SD${D.dimArrows ? 'A' : ''}${…}` `` and with arrows `{ k, t, a: 0.6 * D.h / D.k }` (a = DIMASZ).
- `D.dim`: the entity gets `ar = 1` when `D.dimArrows` (else the entity is as before).
- `D.solid(l, pts)` → `D.solid(l, pts, o)`: `o.opaque` sets `e.op = 1` (an arrowhead). DXF unchanged (SOLID); `toSVG` draws an `op` solid opaque in entity order (`<polygon … fill="c" stroke="none"/>`), other solids as before (translucent, behind).
- `dimGeo(e)`: before `const tk = 0.07 * k; [d1, d2].forEach(d => g.push({ t: 'LINE', … ticks }))`; after the ticks are built as `ticks`; with `e.ar`, two `{ t: 'SOLID', op: 1, pts: [tip, …] }` arrowheads inside the dimension line, tips at d1 and d2, length `min(0.75 hh, L / 2)` (a short dimension: half the line each, still inside; no outside placement), 0.3 hh × len / 0.75 hh each side; the ticks' end points returned as `x` (extent only); without `e.ar` the ticks are pushed as before and no `x`.
- `bbox`: a DIM also extends to `dimGeo(e).x` (so $EXTMIN/$EXTMAX and every layout that measures a drawing are unchanged by the option).
- `write` DIMSTYLE: `g(41, 0.07)` → `g(41, q.a ? num(q.a) : 0.07)`; `g(142, 0.07)` → `g(142, q.a ? 0 : 0.07)` (DIMTSZ 0 = arrowheads, DIMBLK '' = closed filled). The anonymous `*D` blocks carry the SOLID arrowheads (layer 0) from dimGeo.
- `toSVG` DIM: a SOLID of the dimension geometry is drawn as an opaque polygon.
### Governing provision
- None (drawing symbols; no value computed or changed).
### Check case
- Steel Bridge typical section at 1:32: D.h = 3.2 in, D.k = 32: style `SDA32`, DIMSCALE 32, DIMASZ 0.06 (× 32 = 1.92 in = 0.75 h), DIMTSZ 0. A dimension from (0, 0) to (24, 0): arrowheads (0,0)-(1.92, ±0.8) and (24,0)-(22.08, ±0.8).
- Without the option: `SD32`, DIMASZ 0.07, DIMTSZ 0.07, ticks (as before).
### How verified
- Byte-identity for every other tool: a Node script loads origin/main's `shared/dxf.js` and this one in two contexts and builds the same 400 random drawings through every API call (line, pline, rect, circle, arc, solid, text, dim, dimH, dimV, chainH / chainV with and without close, mark / move, several scales and linetypes): toDXF, toSVG, sheetSVG, bbox, the entity list, dimGeo and validate are identical (3200 outputs, 0 different). The full engine suite (every tool's tests: CLAUDE.md §3) passes; `tests/engine/sb-leader-arrows.test.mjs` checks the option off (ticks, 0.07 / 0.07, no SOLID) and on.
- Tools that load shared/dxf.js: BasePlateAnchorDesigner, Bridge Geometry, Bridge Substructure Loading, Concrete Beam Capacity, Light Pole and Sign Post, Retaining Wall Designer, Section Property Calculator, Spread Footing, abutment_calculator, apps/crane-pick, apps/ps-bridge, apps/steel-bridge (the only one that turns the option on).
### Other copies
- None.

## 2026-12-02 — branch section-fills (SFIL) — opt-in background entities (`o.bg`) for section fills; Steel Bridge only   [display only]
### Request
- Engineer (approved mockups): section fills in the Steel Bridge drawings at a chosen opacity on screen and in the printed sheets, drawn behind the outlines. Every other tool's output must stay byte-identical: opt-in.
### Where / before / after (shared/dxf.js)
- New helper before `function drawing(opt)`: `function bgOf(e, o) { if (!o || !o.bg) return e; e.bg = 1; if (o.opacity != null) e.fo = o.opacity; if (o.color) e.sc = o.color; if (o.poly) e.pp = (copy); if (o.noPreview) e.np = 1; return e; }`.
- `D.pline = (l, pts, closed, lt) => { D.E.push({ … }); }` → `(l, pts, closed, lt, o) => { D.E.push(bgOf({ … }, o)); }`; `D.circle = (l, x, y, r)` → `(l, x, y, r, o)` with `bgOf`; `D.solid(l, pts, o)`: `D.E.push(e)` → `D.E.push(bgOf(e, o))` (`o.opaque` as before).
- `D.move`: also moves `e.pp` where an entity has one.
- `toSVG`: a bg entity goes into the fills group (drawn first, behind every other entity, in its order): SOLID → `<polygon points="(pp, else pts)" fill="(sc, else the layer colour)" fill-opacity="(fo, else opt.fill)" stroke="none"/>` (nothing for `np`); CIRCLE → a filled dot; PL / LINE → a line at 0.35 × the line width. Every entity without `bg`: the same branch as before.
- `write` (DXF): unchanged (a bg entity is the same LINE / POLYLINE / CIRCLE / SOLID; the caller puts it before what it is behind).
### Governing provision
- None (drawing display; no value computed or changed).
### Check case
- `D.solid(l, [[0,0],[1,0],[1,1]], { bg: true, opacity: 0.5, color: '#123456', poly: [[0,0],[1,0],[1,1]] })` plus a `noPreview` part: one `<polygon … fill="#123456" fill-opacity="0.5" stroke="none"/>` before the first line of the SVG; two SOLIDs in the DXF; the SVG with that polygon removed is the SVG of the same drawing without the two bg solids.
### How verified
- Byte-identity for every other tool: a Node script loads the base branch's `shared/dxf.js` (origin/ccr-1f996397-a4f582) and this one in two contexts and builds the same 400 random drawings through every API call without the option (line, pline, rect, circle, arc, solid, opaque solid, text, dim, dimH, dimV, chainH / chainV with and without close, dimArrows on and off, move, several scales, layer and entity linetypes): toDXF, toSVG (also with i0 / i1 / frame / fill), sheetSVG, bbox, the entity list and validate are identical. `tests/engine/sb-section-fills.test.mjs` SFIL 8; the tools' own tests (`tests/engine/affected.mjs`).
- Tools that load shared/dxf.js: BasePlateAnchorDesigner, Bridge Geometry, Bridge Substructure Loading, Concrete Beam Capacity, Light Pole and Sign Post, Retaining Wall Designer, Section Property Calculator, Spread Footing, abutment_calculator, apps/crane-pick, apps/ps-bridge, apps/steel-bridge (the only one that uses `o.bg`).
### Other copies
- None.

## 2026-12-05 — branch dxf-svg-unicode (DXUN) — SVG preview / printed sheets show the characters of `\U+XXXX` text escapes   [display only]
### Problem
- `str` writes every non-ASCII character of a text as the DXF escape `\U+XXXX` (correct in the DXF: CAD decodes it). `toSVG` (the Drawings tab previews, and `sheetSVG` / `printSheets`, the printed sheets) drew the escaped text as it is, so e.g. Steel Bridge CF3 "ℓ/r ≤ 140" in the DESIGN SUMMARY showed as `\U+2113/r \U+2264 140`. Display only (pending/steel-bridge.md note of 2026-12-04, SBELB).
### Where / before / after (shared/dxf.js, `function toSVG`, anchor `esc = s => String(s)`)
- Before: `esc = s => String(s).replace(/%%d/g, '°')…`
- After: `esc = s => String(s).replace(/\\U\+([0-9A-F]{4})/g, (m, h) => String.fromCharCode(parseInt(h, 16))).replace(/%%d/g, '°')…` (decoded first, then the `%%d` / `%%c` / `%%p` codes and the XML escapes as before). `str` escapes UTF-16 code units, so a character outside the BMP (two escapes, its surrogate halves) is joined back by `fromCharCode`.
- API header comment of `toSVG`: one clause added.
- `str`, `write` / `toDXF` (the DXF) unchanged.
### Governing provision
- None (drawing text display; no value computed or changed).
### Check case
- `D.text('T', 0, 0, 1, 'CF3 ℓ/r ≤ 140, Δ = 0.5 in, φ = 0.9, 15° ±1 a&b')`: DXF text `CF3 \U+2113/r \U+2264 140, \U+0394 = 0.5 in, \U+03C6 = 0.9, 15%%d %%p1 a&b` (before and after); SVG text before `CF3 \U+2113/r \U+2264 140, \U+0394 …`, after `CF3 ℓ/r ≤ 140, Δ = 0.5 in, φ = 0.9, 15° ±1 a&amp;b`.
### How verified
- `tests/engine/dxf-svg-unicode.test.mjs` (DXUN): toSVG and sheetSVG show ℓ ≤ Δ φ (and a non-BMP character), no `\U+` left; the DXF keeps the escapes.
- Byte-identity: a Node script loads origin/main's `shared/dxf.js` and this one in two contexts and builds the same 400 random drawings (lines, circles, dimensions, texts with ASCII, ° ± Ø × − quotes, ℓ ≤ Δ φ ½ and a non-BMP character): toDXF identical in all 400; with ASCII-only texts toSVG identical too (400/400); with non-ASCII texts only the SVG text differs. Existing DXF baselines (tests/smoke/steel-bridge-dxf-unchanged.mjs, engine tests) unchanged.
- Tools that load shared/dxf.js (CLAUDE.md §3): BasePlateAnchorDesigner, Bridge Geometry, Bridge Substructure Loading, Concrete Beam Capacity, Light Pole and Sign Post, Retaining Wall Designer, Section Property Calculator, Spread Footing, abutment_calculator, apps/crane-pick, apps/ps-bridge, apps/steel-bridge; all use toSVG / sheetSVG through the same `esc`, so each one's previews show the characters.
### Other copies
- None.

## 2026-12-10 — MDSTY — opt-in MassDOT plot style: black lines by pen weight, ℄, RomanS text style   [display only]
### Problem
- Engineer: "the cad drawings the apps produce are not as professional looking"; the house style is to be MassDOT's (Bridge Manual Part I Ch. 4.1: drawings per the MassDOT Highway Division CAD Standards; PDDG Ch. 18 Vol. I sheet 1.2/1.3: black linework by lineweight 0.00197 to 0.0315 in, bridge text DOT-BR in RomanS). The previews and prints drew every line in its layer colour at one width.
### Where / before / after (shared/dxf.js)
- `function toSVG`, anchor `const col = l =>`: new `opt.pen = { k, lw(layer, colour) }`. Before: `stroke="<layer colour>" stroke-width="<sw>"`, text in the layer colour. After (with pen only): `stroke="#000"`, width `(lw(layer, colour) ?? PEN_LW[colour] ?? 0.007) × k`; text black; a whole-word `CL` drawn as `℄` (regex `(^|[^A-Za-z0-9])CL(?![A-Za-z0-9])`). Fills and hatching (bg entities and translucent SOLIDs) keep their layer colours (engineer 2026-12-10: keep the coloured fill / hatch option; new `colF`); opaque SOLIDs (arrowheads) black. Without pen: unchanged (`esc0`, `sw`).
- New `PEN_LW` (exported): `{ 1: 0.0098, 2: 0.0098, 3: 0.0138, 4: 0.0138, 5: 0.0197, 6: 0.0098, 7: 0.0071, 8: 0.0051, 9: 0.0051, 30: 0.0138 }` (in, from the MassDOT standard lineweight list).
- `function drawing`: `opt.font` → `D.font`; `toDXF` STYLE table, before `g(3, 'txt')`, after `g(3, D.font || 'txt')`.
### Governing provision
- None (display and DXF text style only; no value computed or changed). Style source: MassDOT PDDG Ch. 18 Vol. I, General Style Sample Plans, sheets 1.2 and 1.3.
### Check case
- Layer GRDR colour 5 at k = 48: stroke-width 0.0197 × 48 = 0.9456; colour 8: 0.2448; colour 7: 0.3408; text "CL BRG. ABUT. 1, CLR. 2", BCL" → "℄ BRG. ABUT. 1, CLR. 2", BCL" (tests/engine/dxf-pen.test.mjs).
### How verified
- Byte-identity for every tool that does not opt in: a Node script loads origin/main's `shared/dxf.js` and this one in two contexts and builds the same 400 random drawings (lines with linetypes, circles, texts with CL, °, ±, Ø, ℓ, ≤, &, dimensions with and without arrows, solids, polylines) through `toDXF`, `toSVG` and `sheetSVG`: 400 of 400 identical.
- Full engine suite (QUICK=1) and check-syntax.
- Tools that load shared/dxf.js (CLAUDE.md §3): BasePlateAnchorDesigner, Bridge Geometry, Bridge Substructure Loading, Concrete Beam Capacity, Light Pole and Sign Post, Retaining Wall Designer, Section Property Calculator, Spread Footing, abutment_calculator, apps/crane-pick, apps/ps-bridge, apps/steel-bridge. Only Steel Bridge opts in (this PR).
### Other copies
- None.

## 2026-12-23 — FTIN0 — feet with a fraction and no whole inch: 10'-0 3/4", not 10'-3/4"   [display only]
### Problem
- A dimension of 120.75 in read `10'-3/4"`. The zero inches must be written, or the text can be misread (10'-3" and a stray 1/4, or 10 3/4"). Pending item RVW-26 of the Retaining Wall Designer.
### Where / before / after (shared/dxf.js)
- `fmtFtIn` (1/8 in) and `fmtFtIn16` (1/16 in). New helper above `fmtFtIn`: `const inOfFt = (r, den) => (r > 1e-9 && r < 1 - 1e-9 ? '0 ' : '') + frac(r, den);`
- Before: `` return `${s}${ft}'-${frac(r, 8)}"`; `` and `` return `${s}${ft}'-${frac(r, 16)}"`; ``
- After: `` return `${s}${ft}'-${inOfFt(r, 8)}"`; `` and `` return `${s}${ft}'-${inOfFt(r, 16)}"`; ``
- Dimensions under 12 in (3/4"), whole feet (10'-0") and one inch or more (10'-1 3/4") read as before.
### Governing provision
- None (drafting convention; no computed value changes).
### Check case
- 120.75 in: 10 ft + 0.75 in: `10'-0 3/4"` (was `10'-3/4"`); 12.0625 in: `1'-0 1/16"`; -24.5 in: `-2'-0 1/2"`; 0.75 in: `3/4"`.
### How verified
- `tests/engine/dims16.test.mjs`, test FTIN0. The engine tests and the drawing smokes of every tool that loads shared/dxf.js (CLAUDE.md §3): BasePlateAnchorDesigner, Bridge Geometry, Bridge Substructure Loading, Concrete Beam Capacity, Light Pole and Sign Post, Retaining Wall Designer, Section Property Calculator, Spread Footing, abutment_calculator, apps/crane-pick, apps/ps-bridge, apps/steel-bridge.
- The sheet baselines of the Steel Bridge drawings (`tests/baselines/dxf-sheets.json`, `dxf-sheets-off.json`; tests SBXS and SFIL 2) re-recorded for the sheets with such a dimension: `RECORD_DXF=plan,plan2,plan3,plan4,erect,erectp2,elev,elevp2,gelev1,gelev1p2,gelev3,gelev3p2 node tests/engine/run.mjs dxf-sheets` and the same ids in `RECORD_DXF_OFF` with `sb-section-fills`. First compared line by line with origin/main, 248 sheets (5 projects, paper D and B) with the fills on and off: 21 sheets changed. Every scale is the same and no number differs; `104'-1/8"` reads `104'-0 1/8"`. The longer texts move or wrap a little: tables and notes by up to 0.25 in plotted, plan labels re-placed clear of them (largest 2.7 in plotted, one label). One paper-B framing plan (the `gd_builtin28` payload) now has room for a `TOP FL. 18 x 1 1/2` label it left out, so its note "WHERE A TOP FLANGE IS NOT LABELED..." is gone.
### Other copies
- None.

## 2026-12-25 — PR: claude/drawing-sheet-arrows-1225 (SHNAV) — viewer: previous / next sheet arrows (`opt.nav`)   [display only; no result changes]
- **Why (engineer, 2026-12-25):** the Steel Bridge app's Drawings tab has arrows to go to the next or previous sheet; "Can we add those to all the other apps that have the drawings?"
- **Where:** `shared/dxf.js` `viewer(host, svg, opt)`, before `if (opt.level && opt.level !== 1)`; the API comment at the top.
- **After:** new option `opt.nav = { list, cur, go(id) }`: list = the sheets in order (`{ id, title, n? }`), cur = the one shown, go = the tool's own function that shows a sheet. With two sheets or more, a 6 px gap and "▲" (Previous sheet) and "▼" (Next sheet) follow the Fit button, styled as it (`data-dnav` −1 / 1); disabled at the first / last sheet; the title names the target sheet. Pressed from the keyboard, the arrow of the redrawn preview takes the focus, so Enter goes on. Moved here from `apps/steel-bridge/ui/drawings.js` (DWNAV, 2026-12-14).
- **Without `opt.nav`** the viewer is as before (the Retaining Wall figures, `apps/retaining-wall/gravity-draw.js`).
- **Tools that load it:** Base Plate & Anchor, Bridge Geometry, Bridge Substructure Loading, Concrete Beam Capacity, Light Pole and Sign Post, Retaining Wall, Section Property Calculator, Spread Footing, Abutment, Crane Pick, PS Bridge, Steel Bridge.
- **Check case:** Spread Footing, Drawings: sheet 1 of 8 shows +, −, Fit, ▲ (off), ▼; ▼ shows sheet 2, ▲ sheet 1; sheet 8: ▼ off.
- **How verified:** `tests/smoke/drawings-nav.mjs` (new, 11 tools), `tests/smoke/steel-bridge-drawings-nav.mjs` (unchanged, passes). `tests/smoke/list-input.mjs` (Base Plate part) leaves the two arrows out of the page text it compares with its baseline; every other character, the results and the saved data are identical.

## 2027-01-02 — [#2339](https://github.com/mlococo88/All-Structural/pull/2339) — opt-in line width of a layer, and a filled shape of several opaque solids   [display only; no result changes]
- **Why (engineer, 2027-01-02):** the reinforcement of Concrete Column Design, to scale. At the usual width the outline of a #4 tie was as wide as the tie, and a bar built of several solids showed seams in the preview.
- **Where / after (shared/dxf.js):**
  - `D.layer(name, color, lt, w)`: `w` (default 1) is kept as `D.L[nm].w`. In `toSVG`: before `const swOf = l => PN ? lwOf(l) : sw;`, after `const swOf = l => PN ? lwOf(l) : sw * ((D.L[l] || {}).w || 1);`. Not in the DXF (R12 has no line weights), and not with `opt.pen`.
  - `D.solid(l, pts, { opaque: true, poly })` and `{ opaque: true, noPreview: true }`, as the background entities already had: the preview draws the first as the polygon `poly` (`e.pp`) and leaves the others out (`e.np`). The DXF has every SOLID.
- **Without them** the file and the preview are as before. Only Concrete Column Design passes them (searched in every tool).
- **Tools that load it:** Base Plate & Anchor, Bridge Geometry, Bridge Substructure Loading, Concrete Beam Capacity, Light Pole and Sign Post, Retaining Wall, Section Property Calculator, Spread Footing, Abutment, Concrete Column, Crane Pick, Drilled Shaft, GRS-IBS, MSE Wall, PS Bridge, Sheet Pile Wall, Soldier Pile Wall, Steel Bridge, Steel Connection.
- **Check case:** a layer with `w` 0.35: its lines are 0.35 times as wide as those of the other layers, and the DXF is the same text with and without it. Two solids with a `poly` of 6 corners: one polygon of 6 points in the preview, two SOLIDs in the DXF.
- **How verified:** `tests/engine/dxf-filled.test.mjs` (new), and the engine tests that load the file.
