# Fix log — apps/crane-pick/ (Crane Pick Analyzer)

A new folder app (engineer decisions 2026-11-16): an interactive, graphics-driven lift-planning aid. The site is drawn on a map or on a
plan sheet; cranes, picks and sets (phase C2) are dragged on it and every result updates live. Built like the bridge apps
(`apps/steel-bridge/`, `apps/ps-bridge/`): `index.html`, `engine/` (no DOM, Node-tested), `ui/`, `report/`; classic scripts, opens from
`file://`. Phases: C1 shell / map / plan sheet / drawing tools; C2 crane library + drag placement + live capacity; C3 elevation /
clearance / 3D; C4 ground (outriggers, mats, bearing, Boussinesq); C5 rigging + tandem; C6 lift plan sheets, DXF, Report, multi-lift.
Tests: `node tests/engine/run.mjs crane`; `node tests/smoke/crane-shell.mjs`.

Libraries (engineer-approved 2026-11-16, CDN only, exact versions): Leaflet 1.9.4 (unpkg, `dist/leaflet.css` + `leaflet.js`), proj4js
2.11.0 (cdnjs `proj4js/2.11.0/proj4.js`): the versions and URLs `Bridge Geometry.html` already pins; pdf.js 3.11.174 (jsDelivr, as
`BasePlateAnchorDesigner.html`) from C1-2; three.js comes with C3. Offline copies for the tests: `tests/libs` (already there).

Labelling (engineer, 2026-11-16): "lift-planning aid" in the header and in the Report; no other disclaimers for now.

## 2026-11-16 — C1-1: the app shell, saved projects, the map (new files)
PR #1600: https://github.com/mlococo88/All-Structural/pull/1600
### Where (all new)
- `apps/crane-pick/index.html`: header (title, "LIFT-PLANNING AID" badge, units line, project chip, Undo / Redo), input panel (tabs
  Project, Site & map) and output panel (tabs Plan, Site, Report); below 900 px the output panel (the map, 62 vh, full width) comes first
  and the input panels below it. Loads Leaflet 1.9.4 and proj4js 2.11.0 (static tags, pinned), the app's scripts with `?v=<lastModified>`
  (the bridge apps' loader), and `shared/steps.js`, `report.js`, `projects.js`, `projects-ui.js`, `github-sync.js` (all unchanged).
- `engine/geo.js` (`window.CranePickGeo`): State Plane zones as proj4 strings, conversions, plane geometry (distance, azimuth, quadrant
  bearing, length, area (shoelace), perimeter, centroid, point–line distance, point in polygon, plan buffer rings), plan-sheet placement
  (pixel ↔ grid, 2-point scale calibration, 2-point georeference with rotation, rescale / rotate about a pixel, the move of items with a
  sheet), zone change (`reproject`), angle / number parsing.
- `engine/model.js` (`window.CranePickModel`): project v1 `{ schema: 'crane-pick.project', v: 1, title, notes, site: { zone }, view,
  sheets, items }`, `normalize`, `load` / `save` (autosave), the file `{ format: 'crane-pick.project', version: 1, project (, images) }`.
- `engine/worked.js` (`window.CranePickWorked`): worked steps (shared/steps.js format) of distances / bearings, lengths / areas, the sheet
  scale calibration and the georeference, and the power-line clearance.
- `engine/osha.js` (`window.CranePickOSHA`): 29 CFR 1926.1408 Table A lookup (used by the drawing tools in C1-3; values below).
- `ui/app.js` (controller: project, autosave, undo / redo, tabs, notices), `ui/project.js` (Save and open = `shared/projects-ui.js`
  `projectBar`, title block, notes), `ui/map.js` (Plan tab: Leaflet map), `ui/sitetab.js` (Site & map tab), `ui/site.js` (Site output
  tab), `report/builders.js` + `ui/report.js` (Report tab in `shared/report.js`).
### Coordinates (CLAUDE.md §4: no engineering formula changed; new code, stated here for review)
Positions are kept in the project's State Plane grid, US survey feet (a metre zone is shown / entered in metres; 1 ftUS = 1200/3937 m).
Distances and bearings are grid values (no combined scale or elevation factor). NAD 83 is shown on the web map as WGS 84 (≈1–1.5 m).
Zones (proj4 strings in `engine/geo.js`; EPSG parameters, ftUS false origins converted to metres as EPSG gives them):

| Zone | Projection | Parameters | False E / N |
|---|---|---|---|
| EPSG:2249 NAD83 / Massachusetts Mainland (ftUS) | LCC 2SP, GRS80 | φ1 42°41′, φ2 41°43′, φ0 41°00′, λ0 71°30′ W | 656,166.667 / 2,460,625 ftUS (200,000.0001016 / 750,000 m) |
| EPSG:26986 NAD83 / Massachusetts Mainland (m) | same | same | 200,000 / 750,000 m |
| EPSG:2234 NAD83 / Connecticut (ftUS) | LCC 2SP, GRS80 | φ1 41°52′, φ2 41°12′, φ0 40°50′, λ0 72°45′ W | 1,000,000 / 500,000 ftUS (304,800.6096 / 152,400.3048 m) |
| EPSG:3438 NAD83 / Rhode Island (ftUS) | TM, GRS80 | φ0 41°05′, λ0 71°30′ W, k0 0.99999375 | 328,083.3333 / 0 ftUS (99,999.99998984 m) |

`Bridge Geometry.html` carries the same 2249 / 2234 strings; its 3438 string has `x_0=100000` (the NGS metre definition) where this app
uses EPSG's ftUS value 99,999.99998984 m (0.01 mm apart).
**Check cases** (`tests/engine/crane-geo.test.mjs`): (1) proj4 reproduces Snyder, *Map Projections — A Working Manual*, USGS PP 1395
(1987): LCC ellipsoid example p. 296 (Clarke 1866, φ1 33°, φ2 45°, φ0 23°, λ0 96° W; 35° N 75° W → x 1,894,410.9 m, y 1,564,649.5 m;
proj4 1,894,410.898 / 1,564,649.478) and TM ellipsoid example p. 269 (k0 0.9996, λ0 75° W; 40°30′ N 73°30′ W → x 127,106.5 m,
y 4,484,124.4 m; proj4 127,106.467 / 4,484,124.434). (2) Each zone's grid origin maps to its false easting / northing (to 0.001 ft).
(3) Points across each zone agree with Snyder's formulas coded independently in the test with the zone parameters, to 1 mm.
(4) The m and ftUS MA variants agree; round trips to 1e-9°. Hand check: Boston City Hall plaza area (42.3601° N, 71.0589° W) shows
E 775,383.60, N 2,956,557.87 ftUS (= 236,337 / 901,159 m), inside the MA Mainland grid as expected.
### Saved data (§5)
New keys only, all prefixed `crane.`: `crane.project.current` (autosave), `crane.projects.v1` (saved projects, `shared/projects.js`
mapStore `{ name: project + savedAt }`), `crane.open` (the open saved project's name), `crane.ui` (tabs and base map, per browser).
GitHub sync (off until set up): tool `crane-pick`, files `projects/crane-pick/<name>.json` = `{ format, version, project }`.
### Shared files
Loaded unchanged: `shared/steps.js`, `report.js`, `projects.js`, `projects-ui.js`, `github-sync.js`. Changed: `shared/project-registry.js`
(one entry, `fixlog/shared-project-registry.md`). Home page card: `tools.html` (`fixlog/tools.md`), with the new tool per §7 practice.
### Decisions (pending engineer review)
- Map tiles: Esri World Imagery (attribution "Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community")
  and OpenStreetMap (© OpenStreetMap contributors). OpenStreetMap's tile policy asks browser apps to send a Referer; a page opened from
  `file://` sends none, so OSM may refuse tiles there (Esri does not). The app then says tiles are not loading and offers "no base map".
- "Go to" by address is not offered (no geocoder): latitude / longitude (decimal or d m s) or a State Plane coordinate. A positive
  longitude above 60 without E/W is read as west (New England), and the message says so.
- KaTeX is not loaded (not on the approved list for this tool): worked steps use `shared/steps.js`'s built-in renderer; the strings are
  KaTeX-valid (tested) in case KaTeX is added later.
### How verified
`node tests/engine/run.mjs crane` (10 tests); `node tests/smoke/crane-shell.mjs` (11 checks); `node tests/engine/run.mjs project-registry
github-sync projects`; `node tests/smoke/home-projects.mjs`, `node tests/smoke/home-sync.mjs` (with the crane entry);
`node tests/check-syntax.mjs`.

## 2026-11-16 — C1-2: plan-sheet underlays (calibration, georeference, images in IndexedDB)
PR #1602: https://github.com/mlococo88/All-Structural/pull/1602
### Where
- `apps/crane-pick/ui/sheets.js` (new, `window.CranePickSheets`): the Plan sheets input tab; a PNG / JPG, or a PDF page rendered by pdf.js
  (page and resolution 3,000 / 5,000 / 7,000 px long side), placed at the map centre; move and rotate handles (drag, one undo step each,
  per-animation-frame updates); opacity, show, lock; scale calibration (two points picked on the map, real distance D); the plan's stated
  scale on a PDF's page size; georeference (two picked points, their State Plane coordinates; "move the items drawn on this sheet with it");
  rotation input; Replace / Reload image; Remove; Images in this browser (count, MB, include in Export JSON, Clean up unused). Site tab and
  Report sections (sheet table, worked steps).
- `apps/crane-pick/ui/sheetstore.js` (new, `window.CranePickSheetStore`): IndexedDB `crane.sheets.v1`, store `img` (one record per sheet
  id: `{ id, blob, type, name, w, h, size, at }`); in memory when IndexedDB is not available (the page says so).
- `engine/model.js` `normSheet`: new sheet fields `pageIn` (`{ w, h }` in, PDF page size), `planScale` (ft per in, a number), `basis`
  (`none | plan | cal | geo`, `BASIS`). Before: `planScale: str(s.planScale)` (text, unused); after: a number or null. No project was ever
  saved with a sheet before this PR (sheets could not be added), so no migration is needed.
- `engine/worked.js`: `planScale(sheet)` steps (below).
- `ui/map.js`: the map's status line is an overlay on the map (`#mbStatus`), so the map no longer moves while the user picks points (it
  sat in the bar above the map, whose height changed with the text); a ResizeObserver keeps Leaflet's size in step with its box.
- `ui/site.js`: `CranePickSite.steps(list)` (worked steps as the bridge apps show them, `shared/steps.js` `line()`).
- `index.html`: the two scripts, CSS (handles, sheet cards, chips, the status overlay).
### Formulas (new; CLAUDE.md §4: no existing formula changed)
- Calibration: s = D / d_px, d_px = √((p_x2 − p_x1)² + (p_y2 − p_y1)²); the placement is rescaled about the two points' midpoint (it keeps
  its grid position). Check case: points (600, 1200) and (1800, 1200), D = 100 ft → d_px = 1200, s = 0.083333 ft/px.
- Stated plan scale (PDF): s = S · W_in / W_px. Check case: 17 × 11 in page rendered 3,000 px wide, 1 in = 20 ft → s = 20 × 17 / 3000 =
  0.113333 ft/px. Valid only for a full-size PDF; the step's note says to check it against a known dimension.
- Georeference (two points): s = L_g / d_px, θ = atan2(ΔN, ΔE) − atan2(−Δp_y, Δp_x), origin from point 1 (`engine/geo.js` `georef`).
  Check case (`tests/engine/crane-geo.test.mjs`): a sheet at 0.2 ft/px rotated 30°, pixel (0, 0) at (5000, 6000): points (120, 80) and
  (2400, 1700) → d_px = 2,796.927, L_g = 559.385 ft, s = 0.2, θ = 30.0000°, origin (5000, 6000) recovered; with a calibration of 0.25 ft/px
  the check shows +25.00 %.
### Saved data (§5)
New: IndexedDB database `crane.sheets.v1` (prefixed per tool). The saved project keeps placement and calibration only (no pixels in
localStorage); Export JSON may add `images: { <sheet id>: data URL }` (option, on by default); the GitHub copy never has images.
### Decisions (pending engineer review)
- Images are kept per browser in IndexedDB, not in the saved-project list or on GitHub (localStorage is about 5 MB for every tool together).
  A project opened elsewhere shows each sheet's outline and asks for the file again; the calibration is kept. Export JSON with images
  carries everything in one file.
- Images are never deleted automatically (Undo of a Remove needs them); "Clean up unused images" removes those no saved project, autosave
  or open project uses (an unreadable saved-project list removes nothing).
- A replaced / reloaded image of a different pixel size keeps the sheet's ground size (s scales by the width ratio; picked points too).
- When a sheet is georeferenced, a later scale calibration is recorded as a check only (the georeference governs).
### How verified
`node tests/smoke/crane-sheets.mjs` (8 checks, below); `node tests/smoke/crane-shell.mjs` (11); `node tests/engine/run.mjs crane` (10);
`node tests/check-syntax.mjs`.

## 2026-11-16 — C1-3: site items (drawing, dragging, editing), OSHA power-line clearance, Site and Report sections
PR #1604: https://github.com/mlococo88/All-Structural/pull/1604
### Where
- `apps/crane-pick/ui/draw.js` (new, `window.CranePickDraw`): the Draw bar above the map and the "Site items" input tab. Tools:
  obstruction (area; height above grade, top elevation), power line (line; voltage, "not known, ≤ 350 kV", the utility / RPE clearance
  over 1,000 kV, lowest wire height for C3), utility line and utility area (kind utility / culvert / wall / other; depth to top, top
  elevation, size; for the C4 stress-at-depth checks), exclusion zone (area; reason), label (text, size), dimension (two points; distance
  and bearing, live while drawing). Drawing: clicks; double-click / Enter / Finish / a click on the first point ends; Backspace, Esc.
  Editing: click to select; vertex handles (drag; double-click removes), "+" handles (drag adds a point), ✥ handle, body drag (mouse),
  a selected label drags by its text; properties and vertex coordinates (zone units) in the tab; Delete key / ×. Every finished drag or
  edit is one undo step; drag redraws are throttled to one per animation frame (`CranePickMap.raf`) and the tab's computed values follow
  live. Site tab: one table per type with the computed values and the worked steps (links from the tab); Report: §"Site items" with a
  site-plan SVG figure (north up, scale bar, buffers), tables, the OSHA Table A note and the worked steps.
- `engine/osha.js` (added in C1-1, now loaded), `index.html` (the two scripts, CSS), `ui/app.js` (`itab` event), `ui/map.js` (a tool
  click is flagged so it does not clear the selection; while a tool is active the items let clicks through, class `crTool`; fractional
  zoom 0.25 so a fitted sheet fills the view), `ui/sheets.js` (the sheet's handles and blue outline only while the Plan sheets tab is open).
### OSHA values used (CLAUDE.md §4: new code reference; engineer to confirm)
29 CFR 1926.1408 Table A "Minimum Clearance Distances" (Cranes and Derricks in Construction, 75 FR 47906, Aug. 9, 2010; current eCFR):

| Voltage (nominal, kV, AC) | Minimum clearance (ft) |
|---|---|
| up to 50 | 10 |
| over 50 to 200 | 15 |
| over 200 to 350 | 20 |
| over 350 to 500 | 25 |
| over 500 to 750 | 35 |
| over 750 to 1,000 | 45 |
| over 1,000 | as established by the utility owner/operator or a registered professional engineer who is a qualified person with respect to electrical power transmission and distribution |

Table note: the value after "to" is included in its row ("over 50 to 200" includes 200 kV). Source check: the official eCFR / OSHA pages
could not be opened from this session (network); the values were confirmed against search results limited to osha.gov, ecfr.gov,
govinfo.gov (CFR 2012 / 2014 annual editions of § 1926.1408) and federalregister.gov (75 FR 47906), which agree with each other.
**Engineer to confirm against the current eCFR text before relying on it.**
Check cases (`tests/engine/crane-geo.test.mjs`, `tests/smoke/crane-draw.mjs`): 0.12 / 13.8 / 50 kV → 10 ft; 50.01 / 115 / 200 kV → 15 ft;
230 / 345 / 350 kV → 20 ft; 350.1 / 500 kV → 25 ft; 735 / 750 kV → 35 ft; 765 / 1,000 kV → 45 ft; 1,100 kV → not set until entered.
The plan buffer drawn around the line has radius D_min (tested: every point of a vertex circle at D_min from the vertex).
### Decisions (pending engineer review)
- Voltage not known: 50 ft (1926.1409's Option 2 distance for lines over 350 kV, conservative); 20 ft when the user ticks "the utility
  says 350 kV or less" (1926.1408(a)(2)(ii) Option 2). Table A only with an entered voltage (Option 3 needs the utility's voltage).
- The buffer is the horizontal (plan) distance only; the step note and the tab say the clearance applies in 3D to any part of the
  equipment, load line or load (checked in C3).
- "Items drawn on a sheet" (moved by a georeference) = items whose every point lies inside the sheet's footprint before the move.
- A click on the empty map clears the selection; a click that ends a drag, or that lands on a handle or label, does not.
### Tests
`node tests/smoke/crane-draw.mjs` (7 checks), `crane-sheets.mjs` (8), `crane-shell.mjs` (11); `node tests/engine/run.mjs crane` (10);
`node tests/check-syntax.mjs`.

## 2026-11-16 — C2-1: crane library (GitHub / files), project cranes, crane cards, crane editor (paste from Excel)
PR #1606: https://github.com/mlococo88/All-Structural/pull/1606
### Where
- `apps/crane-pick/engine/cranes.js` (new, `window.CranePickCranes`, no DOM): crane files of schema `crane-pick.crane.v1` (the private
  library's SCHEMA.md): `parse` (structure check: schema, make / model, grid shape (one row per radius, one value per boom length),
  numbers or null, radii increasing, boom lengths non-decreasing, zones, duplicate ids → errors; capacity increasing with radius, blanks
  between rated cells, preliminary, rating basis not found → warnings), `lookup` (below), `ratingBasis` (the % of tipping read from the
  config notes, or entered), `interpPermitted` (the notes mention interpolation and do not forbid it), `groups` / `zoneOf` / `chartFor`
  (zone charts, used by C2-2), `planDims` (the map symbol's dimensions from the file's dims, with the user's overrides), `hookBlocks`,
  `pasteChart` / `chartText` (Excel paste: radius rows × boom-length columns), `fingerprint` (FNV-1a of the crane without `app_inputs`).
- `apps/crane-pick/ui/cranes.js` (new): the Cranes input tab: "Load crane library from GitHub" (repository / branch / folder settings,
  defaults mlococo88/Structural_References, crane-charts, "Crane Load Charts/library/"; read with the Cloud sync token through
  `shared/github-sync.js` `client` (unchanged): token only in the Authorization header to api.github.com), "Load crane file(s)",
  the library list (Add to project, ×), the project's crane cards (source document, revision, date, pages, file, where it was loaded
  from, fingerprint, PRELIMINARY, terms, configs with the rating basis (entered where the notes do not state it), zone sectors, plan
  dimensions with what was assumed, the phase-4 inputs "for outrigger loads (phase 4)": upperworks weight and CG, carrier / carbody weight
  and CG, float / shoe size), "Use the library copy" when the chart data differ, Remove; the Cloud sync repository check; Report §Cranes.
- `apps/crane-pick/ui/craneedit.js` (new): the crane editor dialog (crane data, plan-dimension overrides, configs, the chart as
  tab-separated text with a checked preview; an edited chart is marked `app_inputs.edited`).
- `engine/model.js`: `P.cranes` (+ `normCrane`), keys below. `ui/project.js`: Save asks `CranePickCraneUI.beforeSave(name)` first
  (below). `index.html`: three scripts, CSS, footer v0.2. Tests: `tests/engine/crane-lib.test.mjs`, `crane-library-real.test.mjs`,
  `tests/smoke/crane-library.mjs`, fake cranes `tests/smoke/crane-fake-wheeled.json`, `crane-fake-crawler.json` (synthetic values);
  `tests/smoke/crane-draw.mjs` (the input-tab list now ends with Cranes).
### Chart data stays out of this repository
All-Structural is public; the manufacturer chart data (the engineer's extraction) is only in the private references repository
(branch crane-charts). Nothing numeric from it is committed: the tests use two synthetic cranes ("FAKECO … (FAKE TEST DATA)");
`crane-library-real.test.mjs` checks the real files' structure only, and only where `CRANE_LIB_DIR` points to a local copy (run
locally: every file loads; a file without charts loads with a warning).
Where chart data can end up once loaded: this browser's `crane.library.v1`; every project that uses a crane (`crane.project.current`,
`crane.projects.v1`, Export JSON files); the Cloud sync copy of a saved project (`projects/crane-pick/<name>.json` in the repository set
in Cloud sync); the Report (C2-2 on: the cells used).
**Sync-repository finding:** `shared/github-sync.js` copies saved projects to the repository the user typed in Cloud sync (owner / repo /
branch, default repository name `structural-projects`); nothing stops it from being `mlococo88/All-Structural` or another public
repository (the shared dialog's "Test connection" only warns when it is public). So this tool checks it: when the project holds cranes and
sync is set up, GET /repos/{owner}/{repo} (the same token, header only) records `private` in `crane.syncCheck`; the Cranes tab shows
where chart data go and warns when the repository is PUBLIC, unchecked, or named All-Structural; Save asks first (Cancel = not saved)
unless the repository was checked private or the name is held as "This browser only".
### Chart lookup (CLAUDE.md §4: new calculation; Decision pending engineer review)
Rule (conservative, as the engineer set it): **no interpolation**: C = chart cell at L_tab = the smallest tabulated boom length ≥ L and
R_tab = the smallest tabulated radius ≥ R. Not permitted: R below the smallest or above the largest tabulated radius, L above the longest
length, a blank cell (null), a cell the file marks "special equipment" (e.g. an over-rear-only value printed in a 360° chart).
Added for review (conservative): when L lies between two tabulated lengths and the next shorter length's cell at R_tab is rated and lower,
the lower value is used (one library chart's notes ask for "the lesser of adjacent boom lengths"); repeated columns at one length
(telescoping modes) give the lowest unless a mode is chosen. Optional (project setting, C2-2; only where the notes are read to permit it):
linear interpolation between the two tabulated radii in the L_tab column.
**Check cases** (fake crane `or-full-360`, `tests/engine/crane-lib.test.mjs`): L 50 ft, R 17 ft → L_tab 60, R_tab 20 → C = 58,000 lb
(the 40 ft cell, 60,000, is higher: not used); L 90, R 65 → L_tab 100, R_tab 70 → 10,500, the 80 ft cell 10,000 is lower → C = 10,000 lb;
L 60, R 5 / 70.5 / L 100.5 → not permitted; L 40, R 40 → blank → not permitted; with interpolation (notes permit): L 60, R 25 →
58,000 + (39,000 − 58,000)(25 − 20)/(30 − 20) = 48,500 lb (without: 39,000).
Rating basis: read from the notes by the pattern "NN % of (static) tipping" (where the extracted notes do not state it, the card asks
for it). Shown on each card and in the Report; not used in a calculation.
### Saved data (§5)
New keys only: `crane.library.v1` (the library: `{ v: 1, cranes: { <make-model>: { def, src, at, fp } } }`), `crane.libsrc` (the GitHub
library settings), `crane.syncCheck` (`{ owner, repo, private, at }`). Project: new field `cranes` (absent in older projects = none; no
migration). The Cloud sync settings key is read only (the token and, for the "This browser only" hold, the tool's sync state).
### Decisions (pending engineer review)
- The library is kept in localStorage (`crane.library.v1`, about 15–20 kB per crane), not IndexedDB: simple and synchronous; a full
  storage says so and the crane can still be added to the project.
- A project carries a full copy of each crane it uses (self-contained, as decided); "Use the library copy" replaces it when the library's
  chart data differ (the fingerprint shows it); the entered inputs (`app_inputs`) are kept.
- Zone sectors (over-front / over-rear half-angles) are inputs on the crane card (the files do not give the working-area diagram);
  not set = the zone chart is not used (the 360° or over-side chart applies), the conservative reading.
- Plan dimensions missing from a file are assumed and listed (carrier centred between the outrigger beams, crawler centred on rotation,
  gauge = width over tracks − shoe); display and plan clearances only.
- An edited chart is marked "edited here" on the card and in the Report; the library copy is changed only when the user ticks it.
### How verified
`node tests/engine/run.mjs crane` (27 tests, 0 failed); `CRANE_LIB_DIR=<local copy> node tests/engine/run.mjs crane-library-real`
(structure, local only); `node tests/smoke/crane-library.mjs` (9 checks: files, cards, inputs, Undo / Redo, mocked GitHub with the
token only in the Authorization header, the public-repository warning and Save question, the editor (paste, kip, edit, restore),
reload, Report, 390 px, 0 console errors); `crane-shell.mjs` (11), `crane-sheets.mjs` (8), `crane-draw.mjs` (7);
`node tests/check-syntax.mjs`.

## 2026-11-16 — C2-2: crane placement on the map, live capacity, plan clearances, Lifts tab
PR #1607: https://github.com/mlococo88/All-Structural/pull/1607
### Where
- `apps/crane-pick/engine/lift.js` (new, `window.CranePickLift`, no DOM): `evalAt` (radius, slew angle, zone, chart lookup through
  `engine/cranes.js`, % of chart, class), `evaluate` (total load, pick, set, swing path, governing point), `sweep` / `pathPoints`,
  `footprint` (carrier / carbody, crawler tracks, outrigger beams and floats at the chart's spread, tail swing), `clearances`
  (plan), `settingsOf`, `toGrid`, `minDist`.
- `apps/crane-pick/ui/place.js` (new): the map symbols and handles (✥ move, ↻ rotate the carrier, P / S points), boom lines, swing
  path coloured by the governing class, live labels at the hook (R, C, % of chart), updates once per animation frame
  (`CranePickMap.raf`) and one undo step per drag; the Lifts input tab: settings (caution / critical / limit %, interpolation where the
  notes permit), setups (chart group, boom length with the tabulated lengths listed, telescoping mode, support and spread drawn, heading,
  rotation E / N, picks), picks (load, rigging, hook block from the crane's list or entered, other deductions and what they are, the
  chart's deduction notes, swing shortest / clockwise / counter-clockwise, pick / set E / N) and the live card (pick / set / governing
  table, W, swing, R_max, thresholds, rating basis, not-permitted reasons, clearance flags, worked steps).
- `engine/model.js`: `P.setups`, `P.picks`, `P.lift` (+ `normSetup`, `normPick`, `normLift`). `engine/geo.js` `reproject`: setups
  (position and heading: a point 100 ft ahead is moved too) and pick / set points follow a zone change. `ui/cranes.js` (C2-1) shows
  "Place on the map" on each crane card. `index.html`: two scripts, CSS. Tests: `tests/engine/crane-lift.test.mjs`,
  `tests/smoke/crane-place.mjs`; `crane-library.mjs` (the input tabs now end with Lifts).
### Calculations (CLAUDE.md §4: new; Decisions pending engineer review)
- Radius: R = √(Δx² + Δy²) from the centre of rotation (the setup's point) to the hook (pick or set point), grid ft.
- Slew angle θ = α − α_front (azimuth of the hook from the rotation centre minus the carrier heading), −180° … 180°; zone: over front if
  |θ| ≤ the entered front half-angle, over rear if |θ| ≥ 180° − the rear half-angle, otherwise over side; a zone's own chart is used in
  its zone, else the 360° chart; no chart → not permitted. Only when the chosen chart group has zone charts; else the 360° chart.
- C = chart capacity at (L, R): C2-1 lookup (next longer boom, next larger radius; outside = not permitted).
- Total load W = W_load + W_rigging + W_hook + W_other (the charts are gross; the deduction notes of the chart are shown beside the inputs).
- %chart = W / C × 100. Classes: ≥ limit (default 100 %) over the chart; ≥ critical (default 75 %) critical lift; ≥ caution (default
  75 %) caution. Thresholds are project inputs (`P.lift`); the chart's rating basis (% of tipping) is shown with them.
- Swing path: from the pick to the set about the rotation centre, shortest way by default (a half turn: clockwise), the radius changing
  uniformly with the angle; checked every degree and on both sides of each zone boundary; R_max = max(R_pick, R_set); governing = the
  highest % of chart (any not-permitted point governs; a tie with an end is reported at that end).
- **Check case** (fake crane, outriggers full 360°, boom 60 ft, rotation E 1,000 N 2,000, heading 0): pick (1,030, 2,000): R = 30.00 ft →
  L_tab 60, R_tab 30 → C = 39,000 lb; W = 20,000 + 1,000 + 1,000 + 0 = 22,000 lb → 56.41 %; set (1,000, 2,020): R = 20.00 ft → 58,000 lb
  → 37.93 %; swing −90° (counter-clockwise), R_max = 30.00 ft, governing at the pick 56.4 % (within the chart). With W = 30,000 lb:
  76.9 % = critical lift. Set at 75 ft: beyond the largest radius → not permitted.
- Plan clearances (flags only; heights are C3): power line: distance in plan from the swept boom sector (rotation centre + swing path)
  and from the footprint to the line < D_min (C1-3 OSHA Table A value) → red flag (check: a 115 kV line 10 ft east of the pick → D_min
  15 ft, closest 10.0 ft → flagged; 13.8 kV (10 ft) → not flagged); exclusion zone: load path crosses it / boom swings over it /
  footprint or tail-swing circle in it → amber; obstruction: footprint overlaps it → red; tail-swing circle reaches it → amber; boom
  passes over it → note (height check in C3).
### Saved data (§5)
Project fields only, new: `setups`, `picks`, `lift` (absent in older projects = none / the defaults; no migration). No new storage key.
### Decisions (pending engineer review)
- The radius is measured from the rotation centre (the chart radius); the boom-foot offset is drawn only (the boom line starts at the
  rotation centre).
- The swing path assumes the radius changes uniformly with the swing angle (boom luffed steadily between the two radii). Other paths
  (luff first, then swing) can reach the larger radius earlier in the swing; the zone check uses R_max where the zones differ only through
  the check points, so a planner wanting the worst case should put the pick and the set at the larger radius.
- The tail-swing circle is checked as a full circle (the counterweight can be anywhere during the setup's work).
- Footprint uses the outrigger spread named by the chart's support (outriggers-full → "full"); "on rubber" draws no outriggers.
- The rotate handle sits 6 ft ahead of the carrier front and is drawn above the pick / set points.
### How verified
`node tests/engine/run.mjs crane` (35 tests: the check case, thresholds, swing directions, zones with sectors, footprint, clearances,
zone change, KaTeX of every step); `node tests/smoke/crane-place.mjs` (9 checks: place, hand check on the map labels and the live card,
pick dragged with the values following mid-drag and live updates ≤ frames, one undo step, crane moved and rotated, thresholds, not
permitted, interpolation, clockwise swing, chart group, power-line flag, steps, reload, 390 px, 0 console errors); `crane-library.mjs` (9),
`crane-shell.mjs` (11), `crane-sheets.mjs` (8), `crane-draw.mjs` (7); `node tests/check-syntax.mjs`.

## 2026-11-16 — C2-3: Picks tab, Report §Lifts
PR #1608: https://github.com/mlococo88/All-Structural/pull/1608
### Where
- `apps/crane-pick/ui/picks.js` (new): the Picks output tab (between Plan and Site): one row per pick (pick, crane setup, chart, boom,
  R pick / set / max, C pick / set, W, governing point and its capacity, % of chart, status, flags) with links (the pick: selected on the
  map; "worked": its flags and worked steps below the table; "Report": its § in the Report); the Report's §Lifts: Basis (the lookup rule,
  W, % of chart, thresholds, the swing-path and zone method, plan-only clearances, a § link to §Cranes), Summary of picks (§ link to each
  pick), a plan figure (setups to scale, tail-swing circles, boom lines, swing paths coloured by status, P / S with R and %, power-line
  D_min buffers, obstructions, exclusion zones), and one subsection per pick (inputs with a § link to its crane, result, flags,
  not-permitted reasons, worked steps of the total load, the pick, the set, the swing path and the governing point).
- `ui/app.js` `outTab`: optional `before` (the tab id it goes in front of; Picks before Site). `ui/place.js`: "worked: Report" link
  on the live card; settings labels. `ui/project.js`: the About text. `index.html`: the script, CSS. Tests:
  `tests/smoke/crane-picks.mjs` (new), `crane-shell.mjs` (the output tabs now Plan · Picks · Site · Report).
### Calculations
None new (CLAUDE.md §4): the values are engine/lift.js's (C2-2), shown again. Checked: the Picks tab's first row equals the C2-2 hand
check (R 30.00 / 20.00 ft, C 39,000 / 58,000 lb, W 22,000 lb, 56.4 %); every value in the tab is the engine's for the stored project.
### Saved data (§5)
None changed.
### How verified
`node tests/smoke/crane-picks.mjs` (5 checks: two fake cranes, three picks; the table against the engine; links to the map, the steps
and the Report; Report §Lifts with no unresolved or duplicate keys and no NaN, § links to the picks and the cranes; Undo updates the tab;
390 px; 0 console errors); `crane-place.mjs` (9), `crane-library.mjs` (9), `crane-shell.mjs` (11), `crane-sheets.mjs` (8),
`crane-draw.mjs` (7); `node tests/engine/run.mjs crane` (35); `node tests/check-syntax.mjs`. Locally (not committed): all ten real library
files load in the app and two real cranes place and compute with 0 console errors.

## 2026-11-16 — C3-1: heights (boom angle, boom tip, hook, load bottom, hook reach), crane elevation geometry, pick heights
PR #1609: https://github.com/mlococo88/All-Structural/pull/1609
### Where
- `apps/crane-pick/engine/elev.js` (new, `window.CranePickElev`, no DOM): `geomOf` (the crane's elevation geometry: entered / file /
  assumed), `chartAngle` (the config's printed boom-angle table), `angleAt`, `tipAt`, `point` (heights at the pick or the set with their
  steps), `evaluate` (pick, set, travel height, the hook reach along the swing, flags, geometry steps), `el0`, `padEl`, `FROM`.
- `engine/model.js`: `setup.pad` (crane pad elevation, ft), `pick.elev = { pg, ph, sg, sh, rig, blk, trav, L, W, H }` (`normElev`);
  the crane's `app_inputs.geom = { footH, head, boomW, cwBot, cwTop }` (kept as entered by `normCrane`).
- `ui/cranes.js` (card: "Elevation geometry" inputs with the file's values as placeholders and the assumptions listed; Report §Cranes:
  the geometry with where each value comes from), `ui/craneedit.js` (editor section "Elevation geometry"), `ui/place.js` (`evalPick` adds
  `ev.elev` and its flags; setup: "Crane pad elevation"; pick: "Heights" inputs; live card line `#lfHeights`; worked steps "Heights …"),
  `ui/picks.js` (Picks tab: columns θ pick / set, tip el. pick / set, hook reach min (after Flags); the worked steps; Report §Lifts: the
  basis note, a "Hook reach min" summary column, each pick's heights and steps; `gotoReport` jumps again at 160 / 420 ms because the
  shared viewer's lazy parts can move the target after the first jump), `index.html` (script, notes, footer v0.3).
- Tests: `tests/engine/crane-elev.test.mjs` (new), `tests/smoke/crane-elev.mjs` (new); the synthetic fake wheeled crane
  (`tests/smoke/crane-fake-wheeled.json`) gains made-up heights (boom-foot pin 8 ft, counterweight 4 / 10 ft, maximum boom angle 80°)
  and a made-up boom-angle table on `or-full-360` (geometric angle with e = 2 ft, rounded, minus 1°).
### Formulas (CLAUDE.md §4: new calculation; no existing formula changed)
- d_h = R − e (e: boom-foot pin ahead of the rotation centre); θ_g = acos(d_h / L); θ_c = the chart's printed (loaded) boom angle at
  (L, R) where the config prints a table and L is one of its columns (read at R, else linear between the two printed radii; telescoping
  modes without a mode: the lowest); θ = θ_c where available (both shown, an info flag when they differ by more than 0.5°), else θ_g.
  d_h > L: not reachable (red); θ above the file's maximum boom angle: red.
- z_tip = z_pad + h_f + L sin θ (tip plumb above the hook); z_lb = z_g + h_b; z_hk = z_lb + H + h_r; z_bk = z_hk + h_bk;
  m = z_tip − H_hd − z_bk ≥ 0 (hook reach / two-block; red when negative); ℓ = z_tip − z_bk.
- Travel: z_tr = entered, else max(z_lb,pick, z_lb,set); m_tr = min over the swing path (every degree) of z_tip(R) − H_hd − z_bk,tr.
**Check case** (fake crane, `tests/engine/crane-elev.test.mjs` and `tests/smoke/crane-elev.mjs`): L 60, e 2 (file), h_f 8 (file),
H_hd 3 (entered), z_pad 100. Pick R 30: d_h 28 → θ_g = acos(28/60) = 62.1819°, chart 61° → z_tip = 100 + 8 + 60 sin 61° = 160.4772;
ground 98 + 4 → z_lb 102.00; H 6, h_r 12, h_bk 5 → z_hk 120.00, z_bk 125.00; m = 160.4772 − 3 − 125 = 32.4772 ft. Set R 20: θ_g 72.5424°,
chart 72° → z_tip 165.0634; z_lb 120.00, z_hk 138.00, z_bk 143.00, m = 19.0634 ft. Travel 120.00 → z_bk,tr 143.00; lowest tip on the
swing at R 30 → m_tr = 14.4772 ft. R 25: θ_c = 72 + (61 − 72)(5/10) = 66.5° (θ_g 67.4597°). Set load bottom 60 ft → z_bk 183,
m = −20.9366 ft → red flag.
### Saved data (§5)
New fields only (`setup.pad`, `pick.elev`, `app_inputs.geom`); absent in older projects = not entered (the defaults below); no
migration, no new storage key.
### Decisions (pending engineer review)
- Missing crane geometry is assumed and listed on the card, in the Report and as an info flag on every pick: boom-foot pin 0 ft high
  and on the rotation centre, head allowance 0, boom width 0 (centre line), counterweight bottom 0, top not limited. These give the
  lowest boom: conservative for the hook reach and for anything under the boom, not for a power line above it (said where used).
- The chart's printed boom angle governs where present (as asked); the tip is placed plumb above the hook at that angle.
- No elevation entered = the crane pad is the datum 0.00; a pick / set ground not entered = the pad.
- Elevations are in ft whatever the zone's plan unit.
### How verified
`node tests/engine/run.mjs crane` (42 tests, 0 failed: the C2 tests unchanged, so no C2 result changed with the fixture additions);
`node tests/smoke/crane-elev.mjs` (7 checks), `crane-picks.mjs` (5), `crane-place.mjs` (9), `crane-library.mjs` (9), `crane-shell.mjs`
(11), `crane-sheets.mjs` (8), `crane-draw.mjs` (7); `node tests/check-syntax.mjs`.

## 2026-11-16 — C3-2: 3D clearances along the path, the path model setting, the elevation view
PR #1610: https://github.com/mlococo88/All-Structural/pull/1610
### Where
- `apps/crane-pick/engine/clear3d.js` (new, `window.CranePickClear`, no DOM): `segSeg3`, `cpPoly`, `ptPrism`, `discPrism`, `segPrism`,
  `spanRect`, `envelope` (the site item as prisms), `check` (every power line, obstruction and exclusion zone against the boom, load line,
  load and counterweight along the path; results with worked steps and flags).
- `engine/lift.js`: `pathPoints(setup, a, b, dir, model)` (new `model`: 'uniform' as C2, or 'luff'; returns `at(t)`, `tL`, `model`);
  `evaluate` passes `s.path`, zone-boundary points from `at`, the governing text "on the luff at the pick, R = …", a path-model step,
  `path.at / tL / model`, `govT`; `settingsOf` adds `path`, `obstClr` (2 ft); `cfgAt` (the config at a hook position without the lookup);
  `clearances(…, { skip3d })` leaves out the plan flags the 3D check replaces (power line vs the boom / load swing, exclusion zone vs the
  load path and the boom, obstruction vs the tail swing and the boom passing over); the footprint flags stay.
- `engine/elev.js`: the swing-reach loop uses `cfgAt`; no strings formatted in the quiet (path) calls (speed only; same values).
- `engine/model.js`: items `obst.gradeEl`, `power.gradeEl / sag / sway`; `lift.path`, `lift.obstClr`.
- `ui/draw.js`: the item inputs (grade elevation; power line: sag and sway allowances; "lowest wire" hint). `ui/place.js`: `evalPick`
  adds `ev.c3` (flags first), memoized per state (pick, setup, settings, a revision bumped by every other change); the map shows each
  red / amber 3D result as a marker at the closest point with a dashed line to the item; settings "Path model" and "Clearance to
  obstructions"; steps "3D clearance: <item>". `ui/picks.js`: column "Closest 3D"; Report: the 3D basis note, a table per pick and the
  steps. `ui/elev.js` (new): the elevation view (a dock under the map, live while dragging: at the pick / the set / the capacity governing
  point / the closest 3D clearance) and Report §Elevations (pick and set per pick). `index.html`: scripts, CSS, notes.
- Tests: `tests/engine/crane-clear3d.test.mjs` (new), `tests/smoke/crane-clear3d.mjs` (new); `crane-lift.test.mjs` (settings defaults),
  `crane-place.mjs` (the power-line flag is now the 3D one), `crane-picks.mjs` (the exclusion-zone text).
### Calculations (CLAUDE.md §4: new; the C2 plan flags they replace are listed above)
- Components: boom = segment foot pin (rotation centre + e along the slew, z_pad + h_f) → tip (plumb above the hook, z_tip), less
  b_w / 2; load line = vertical from the load top to the tip; load = vertical cylinder, radius √(L² + W²)/2, load bottom to top (the whole
  vertical travel while hoisting at the pick / lowering at the set); counterweight = tail-swing cylinder, z_pad + z_cb … z_pad + z_ct.
- Positions: hoisting at the pick, every path point (every degree; luff every 1 ft; zone boundaries), lowering at the set; the closest
  point refined by golden-section search between its neighbours (to 1e-6 of the path).
- Power line: per span a prism, plan = span ± s_h, height z_w − s_v … z_w, z_w = z_gr + h_w (grade: entered, else the pad); height not
  entered = a vertical plane (plan distance). D ≥ D_min (29 CFR 1926.1408 Table A, as C1-3) for every component; the true minimum and its
  component are reported (red below D_min, info otherwise).
- Obstruction: prism up to z_top (top elevation, else grade + height); contact red, below the project clearance (2 ft) amber; height not
  entered: amber only when within the clearance in plan. Exclusion zone: no height limit (plan): any component over it amber.
- Distances: segment–segment (Ericson, Real-Time Collision Detection, §5.1.9); point / segment to a prism (end points and the prism's
  edges, 0 when the segment meets it); cylinder to prism √(max(0, d_plan − r)² + Δz²).
**Check cases** (hand-computed, `tests/engine/crane-clear3d.test.mjs`): segments (0,0,0)-(10,0,0) to (5,5,−5)-(5,5,5) = 5,
(0,3,4)-(0,13,4) = 5, parallel 5, crossing 0; square prism 0…10 × 0…10 × 0…20: side 5, above 5, vertical edge 7/√2 = 4.9497, through 0;
cylinder (20,5) r 3 z 0…5 to the prism z 8…20: √58 = 7.6158. Lift (C3-1 hand check, pick R 30, tip 160.4772, foot pin (1,002, 2,000,
108)): 115 kV line at x = 1,040, wire el. 150: load line 10.00 ft < 15 → red; boom 13.76 ft (t = 0.92372); sway 3: 7.00; wire height not
entered: the 40 × 4 load (r 20.10) reaches the plane: 0. Obstruction 1,015…1,025 × 2,010…2,020, top 110: point load over it at travel
120: 10.00 ft; governing the counterweight √325 − 15 = 3.03 ft; top 125: contact. Wall 15 ft west, top 103 vs counterweight bottom 104:
1.00 ft amber. Paths: uniform 91 points; luff 10 + 91, tL = 10 / (10 + 10π) = 0.241453; an exclusion square crossed by the uniform path
(load 0) is 2.63 ft (√512 − 20) from the luff path.
### Decisions (pending engineer review)
- Path model default "uniform" (C2); "luff then swing" is a project setting. A "worst of both" option is not offered.
- Load: any orientation in plan (radius √(L² + W²)/2); counterweight: the full tail-swing circle at every slew angle (C2).
- Obstruction clearance 2 ft (setting); obstructions extend down without limit; the footprint vs power-line check stays in plan.
- Sag lowers the envelope from the lowest-wire height; sway widens it sideways (a box, conservative for a swinging wire).
- Engineer instruction 2026-11-16 (speed up): the elevation view joined this PR; lighter checks (syntax, crane engine tests, the crane
  smokes touched and one new smoke) instead of every crane smoke after each change.
### How verified
`node tests/engine/run.mjs crane` (48 tests, 0 failed); `node tests/smoke/crane-clear3d.mjs` (8 checks, incl. the elevation dock live
mid-drag and Report §Elevations), `crane-elev.mjs` (7), `crane-place.mjs` (9), `crane-picks.mjs` (5); `node tests/check-syntax.mjs`.

## 2026-11-16 — C3-3: the 3D view (three.js)
PR #1611: https://github.com/mlococo88/All-Structural/pull/1611
### Where
- `apps/crane-pick/ui/view3d.js` (new, `window.CranePickView3D`): three.js r128 + OrbitControls (engineer-approved for C3; the pinned
  files `apps/steel-bridge/index.html` uses: `https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js`,
  `https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js`), loaded when the 3D view is first opened (as
  `ui/sheets.js` loads pdf.js). The scene: plan sheets as the ground texture (else a grid), obstructions (prisms to their top; height
  not entered: a 30 ft wireframe), exclusion zones (translucent), power lines at the lowest-wire elevation with their D_min (+ sway)
  tubes (height not entered: a vertical plane), every setup (carrier / carbody, tracks, floats, outrigger beams, tail-swing circle), and
  for the selected pick: the boom at the chosen point (pick / set / capacity governing / closest 3D), the counterweight at that slew, the
  load line, hook block, rigging, load box (L along the boom), the swing envelope (the boom's swept surface; the tip path; the hook path
  at the travel height) and the red / amber 3D clearance flags (closest points). Orbit / pan / zoom; renders on demand; the camera is
  kept while the same pick is shown. WebGL not available or three.js not loaded: a message (the elevation view and every check work).
  Report: §"3D view", a snapshot of the view as last shown (a picture only; not saved with the project).
- `ui/elev.js`: the dock switches between "Elevation" and "3D" (`crane.ui.elev.mode`, per browser). `index.html`: the script, CSS,
  notes, footer. `tests/libs/MANIFEST.json`: three@0.128.0 `used_by` adds apps/crane-pick (the files were already there).
- Tests: `tests/smoke/crane-3d.mjs` (new).
### Calculations
None (CLAUDE.md §4): display of the values of engine/lift.js, elev.js, clear3d.js (checked: the boom's middle at x 16.00, el. +34.24
= ((2 + 30) / 2, (8 + 60.4772) / 2) from the rotation centre and the pad in the C3-1 hand check).
### Saved data (§5)
None in the project; the view mode in `crane.ui` (per browser).
### Decisions (pending engineer review)
- three.js is loaded on demand (no download for users who never open the 3D view; offline: a message), not as a static tag.
- Display-only simplifications: the carrier body is drawn to the counterweight bottom height (5 ft when not known), the counterweight as
  a block behind the rotation centre at the shown slew (the checks use the full tail-swing cylinder), the load box with L along the boom
  (the checks use any orientation).
- Engineer instruction 2026-11-16 (speed up): lighter checks (syntax, crane engine tests, the touched smokes, one new smoke).
### How verified
`node tests/smoke/crane-3d.mjs` (7 checks: three.js from tests/libs, scene contents, the canvas drawn, orbit, the boom following a plan
drag mid-drag, Undo / Redo, Report snapshot, 390 px, 0 console errors, WebGL-unavailable message), `crane-clear3d.mjs` (8);
`node tests/engine/run.mjs crane` (48); `node tests/check-syntax.mjs`.

## 2026-11-16 — C4: ground and supports (outrigger / track loads along the swing, mats, ground bearing, stress at depth)
PR #1612: https://github.com/mlococo88/All-Structural/pull/1612
### Where
- `apps/crane-pick/engine/ground.js` (new, `window.CranePickGround`, no DOM): `inputsOf` (weights / CGs and where each comes from; mode
  rigid / estimate / none), `supports` (floats FL FR RL RR at (x_F, ±b), (−x_R, ±b); crawler tracks), `parts` / `resultant`,
  `floatDist`, `trackP` / `trackDist`, `rigidAt`, `boundAt` / `boundCandidates` / `restBox` (estimate), `matOf` / `bearing` (mats and
  bearing), `evaluate` (every 1° of the swing path, the max per support with its slew angle, bearing, mats, stress at depth, flags,
  worked steps), `stressAt` / `depthOf`, `U` (unit conversions).
- `shared/boussinesq.js` is loaded by the app (unchanged; reused, not copied — §3: no shared file changed, so no Spread Footing re-test
  is needed; its tools: `Spread Footing.html`, now also `apps/crane-pick/index.html`).
- `apps/crane-pick/ui/ground.js` (new): Ground input tab (per setup: mat / plate type, B, L, t, F_b', F_v', E or F_y, unit weight,
  spread k, allowable bearing pressure in psf or ksf; per buried utility / culvert / wall: an optional allowable stress increase),
  Ground output tab (per pick: method label, per float / track load, governing slew angle, R, q_g, q_g/q_a, mat M/M_a and V/V_a,
  stress at depth, flags, worked steps), the map (pressure-coloured float / mat / track areas in their own pane; float-load labels that
  follow every drag), Report §Ground (basis with sources, summary, per pick tables and steps).
- `ui/place.js` `evalPick0`: `ev.ground` and its flags appended (as C3's results). `ui/cranes.js`: crane-card inputs boom weight,
  boom CG fraction, counterweight (override), counterweight CG radius, gross operating weight (`app_inputs.ph4.boomLb, boomCgF, cwLb,
  cwRad, grossLb`); Report §Cranes lists them. `engine/model.js`: `setup.ground` (`normSetupGround`), project `ground.caps`
  (`normGround`). `index.html`: three scripts, CSS, footer v0.4.
- Tests: `tests/engine/crane-ground.test.mjs` (new), `tests/smoke/crane-ground.mjs` (new); `crane-shell.mjs`, `crane-picks.mjs` (output
  tabs now Plan · Picks · Ground · Site · Report), `crane-library.mjs` (input tabs end with Ground; the card heading text).
### Calculations (CLAUDE.md §4: new calculation; no existing formula changed)
Crane frame: x forward, y left, θ from the carrier front + clockwise, boom direction û = (cos θ, −sin θ).
- Weights: carrier W_c at (x_c, 0); upperworks W_u at x_u·û; counterweight W_cw (chart configuration, or entered) at −r_cw·û (r_cw
  entered, else the tail-swing radius, assumed); boom W_b at (e + f_b(R − e))·û (e = boom-foot offset, C3-1; f_b entered, else 0.5);
  hook W at R·û. V = ΣW, X = ΣWx/V, Y = ΣWy/V (M = V·(X, Y) about the rotation centre).
- Floats (rigid body, plane of loads; standard statics, cf. CIRIA C703 (2003) "Crane stability on site", paraphrase): u = (X − x̄)/a,
  v = Y/b, x̄ = (x_F − x_R)/2, a = (x_F + x_R)/2; |u| + |v| ≤ 1: P = V/4 (1 ± u ± v); > 1: heaviest V(|u| + |v|)/2, same end
  V(1 − |v|)/2, same side V(1 − |u|)/2, opposite 0; |u| or |v| > 1: not stable (red flag).
- Tracks: V_L,R = V(1/2 ± Y/g); e = X on both tracks; |e| ≤ L_t/6: q = V_t/(sL_t)(1 ± 6|e|/L_t); else L_b = 3(L_t/2 − |e|),
  q_max = 2V_t/(sL_b) (eccentric bearing statics).
- Estimate: V = G + W_cw + W, crane-without-load CG anywhere in the rest box, resultant in (W·h + Q·box)/V ∩ supports, each support's
  worst value over it (floats: box corners, crossings with |u| ± |v| = 1, (±1, 0), (0, ±1); tracks: largest |Y| toward the track and
  largest |X|).
- Mats: a = f√π/2; B_e = min(B, a + 2kt), L_e = min(L, a + 2kt); q = P/A_e; q_g = q + γt; c = max(B_e − a, L_e − a)/2; M = qc²/2,
  V = qc per ft; timber M_a = F_b't²/6, V_a = 2F_v't/3; steel M_a = F_y t²/(4 × 1.67) (AISC 360-16 F11.1, ASD), V_a = 0.60F_y t/1.50
  (J4.2(a)); δ = qc⁴/(8EI) (information). Crawler mats: B_e = min(B, s + 2kt), q = q_max s/B_e, c = (B_e − s)/2. No mat:
  q_g = P/(πf²/4). Bearing ratio q_g/q_a.
- Stress at depth: `SharedBoussinesq` uniformRect (Newmark corner superposition, FHWA GEC 6 (2002) §5.3.2, Fig. 5-11) per float over its
  bearing area (mat effective area, else the equal-area square), `stress` (linear / triangular) per track; summed; at the governing slew
  of each support, the pick and the set; points along the item every max(z/3, 0.5) ft within 5z + 20 ft and the closest point to each
  support. z = depth to top, else pad el. − top el.
- Units: psf = lb/ft², ksf × 1000 = psf, kip × 1000 = lb, in / 12 = ft, psi × 144 = psf, ksi × 144,000 = psf.
**Check cases** (fake cranes; `tests/engine/crane-ground.test.mjs`): A symmetric (W_c 40,000 @ 0, W_u 30,000 @ 0, W_cw 20,000 @ r 10,
W_b 6,000, e 2, f_b 0.5, W 22,000 @ R 30, θ 0): V 118,000, X 4.711864, u 0.392655 → front 41,083.33, rear 17,916.67 lb each.
B eccentric (x_c 1.5, x_u −2, θ 60°): X 2.610169, Y −3.640242, u 0.217514, v −0.303354 → FL 26,967.74, FR 44,865.60, RL 14,134.40,
RR 32,032.26. C three floats (B with W 60,000): V 156,000, u 0.469017, v −0.756847 → FR 95,617.40, FL 18,965.93, RR 41,416.67, RL 0.
D crawler (L_t 26, g 18, s 3): W 60,000 → V 490,000, X 1.632653 (kern), q_max 4,324.46 / q_min 1,957.59 psf; W 150,000 → X 7.586207,
L_b 16.241379, q_max 11,903.75 psf. E mats (P 44,865.60, float 2 ft): timber 4 × 4 × 12 in → A_e 14.231407, q_g 3,202.58 psf,
M 1,576.29 vs 28,800, V 3,152.58 vs 14,400; steel 1 in, F_y 36 → q_g 11,972.58, M 41.43 vs 5,389.22, V_a 172,800; no mat 14,281.16 psf.
F stress at depth under FL (A, z 3 ft, no mat): q 13,077.23 psf, m = n = 0.295409, I 0.036362 → 1,902.14 psf. Newmark I(1, 1) =
0.1752. Estimate at θ 0 (G 76,000): FL bound 107,000 lb (u = 1, v = 0.813559).
### Saved data (§5)
New fields only: `setup.ground`, project `ground` (`caps`), `app_inputs.ph4.boomLb / boomCgF / cwLb / cwRad / grossLb`; `crane.ui.grMap`
(map layer on / off, per browser, existing key). Absent in older projects = not entered; no migration, no new storage key.
### Decisions (pending engineer review)
- Engineer instruction 2026-11-16 (speed): one PR, lighter checks.
- Estimate rest box: outriggers — the float rectangle (necessary for the unloaded crane to stand); crawlers — 70 % of the half track
  length and half gauge (stated assumption; without a limit the bound is infinite). For heavy crawler lifts the estimate can still reach
  the track end: it is then reported as unbounded (red flag: enter the weights and CGs); in the random test ~25 % of crawler cases.
- The estimate puts the counterweight with the rest of the crane (anywhere in the rest box); a gross weight that already includes the
  counterweight is double-counted (conservative).
- Tracks: the same eccentricity e = X on both tracks (≥ the plane-of-pressure value on the heavier track); crawler centred on rotation.
- Float = round, size = diameter (as drawn); bearing on πf²/4; mats and Boussinesq use the equal-area square.
- Mat spread k : 1 (default 1 : 1) from the float / shoe edge, limited by the mat; crawler mats: across the track only; shear checked at
  the face; the mat is treated as a solid section (timber) / plate (steel).
- Counterweight CG radius not entered: the tail-swing radius; boom CG fraction not entered: 0.5.
- Stress at depth: at the governing slew angle of every support and at the pick and the set (not every degree); in the estimate the
  per-support bounds are summed (each support at its own worst; conservative) and each track takes the worst of e = −, 0, + max|X|.
- On-rubber charts: no tyre loads (not computed, said so).
### How verified
`node tests/engine/run.mjs crane` (61 tests incl. 13 new: hand checks A–F, statics, 8,000 random bound ≥ rigid cases, dense-grid check
of the bound candidates, brute-force swing sweep, track pressure plane integration, KaTeX of every step); `node tests/engine/run.mjs
boussinesq` (13, the shared file unchanged); `node tests/smoke/crane-ground.mjs` (5 checks: card inputs, estimate label, hand check A
in the Ground tab with a timber mat and q_a 4 ksf, Δσ_z at a water main, steps; map areas and labels changing mid-drag, one undo step;
Report §Ground; reload; 390 px; 0 console errors), `crane-shell` (11), `crane-library` (9), `crane-place` (9), `crane-picks` (5),
`crane-elev` (7), `crane-clear3d` (8), `crane-3d` (7), `crane-sheets` (8); `node tests/check-syntax.mjs`. `crane-draw.mjs` times out at
`#itKind` on origin/main as well (not changed here; reported).

## 2026-11-16 — C5: girder lifts (one crane or two in tandem): load share, the girder path, per-step checks, ground per crane
PR #1613: https://github.com/mlococo88/All-Structural/pull/1613
### Where
- `apps/crane-pick/engine/tandem.js` (new, `window.CranePickTandem`, no DOM): `object` (the girder; paired girders with cross-frames as one
  object), `share` (load share and hook loads), `at` / `outline` / `hooks` (plan geometry of a pose), `path` (the steps), `evaluate` (each
  crane at every step: radius, zone, chart capacity by the C2 lookup rule (`engine/lift.js` `evalAt`), % of chart, the tandem limit,
  heights / hook reach (`engine/elev.js`), the governing step per crane, 3D clearances (`engine/clear3d.js` shapes, the girder as a box),
  crane to crane, girder level, ground per crane), `where`.
- `apps/crane-pick/ui/tandem.js` (new, `window.CranePickTandemUI`): input tab "Girder lifts" (project tandem limit; lifts list; the card:
  crane slots with "Place for crane i", girder, paired girders, hooks / rigging, pick and set poses, travel elevation, waypoints; the live
  result: load share, governing steps, scrubber with Play, the step's table, an elevation of both cranes, crane–crane, Ground, flags with
  links to their steps, worked steps); the map (girder at the pick (blue) and the set (green) to scale, the centre's path, the girder at
  the scrubbed step with each crane's boom line and a live label R / C / % chart, G1 / G2 governing-step rings, red / amber 3D clearance
  markers; handles when selected: P / S move, ↻ turn, ◆ CG, H1 / H2 lifting points, W1… waypoints; one undo step per drag); the Picks tab
  section "Girder lifts" (one row per crane per lift); Report §"Tandem lifts" (basis, summary, per lift: inputs, flags, load share,
  path, the steps table (≤ 40 rows + the ends and the governing steps), an elevation at crane 1's governing step, the governing steps'
  worked values per crane, girder level, crane–crane, clearances, ground per crane, stress at depth from both cranes).
- `engine/ground.js` `evaluate(crane, setup, pick, P, idp, o)`: new optional `o = { W, pts }` (the hook load and the hook positions in
  place of `LF.total(pick)` and the pick's swing path; without `o` nothing changes: the C4 tests pass unchanged); the governing-step label
  says "over the girder lift's steps" then. New `depthPair` (stress at depth from two setups summed) and `toGrid`.
- `ui/ground.js`: `CranePickGroundUI` also exports `supTable`, `depthTable`, `stepsHtml`, `modeChip`, `inputsNote`, `BASIS` (reused).
- `ui/elev.js`: the dock under the map shows the selected girder lift (both cranes at its step) while the Girder lifts tab is open (or
  when there is no pick); 3D then centres on the lift. `ui/view3d.js`: the lift (girder box, both booms, load lines, blocks, the
  centre's path) via `CranePickTandemUI.draw3d`. `ui/picks.js`: appends the Girder lifts rows. `ui/project.js`: About text.
  `engine/model.js`: `tandems`, `normTandem`, `lift.tandem`. `index.html`: scripts, CSS, footer v0.5.
- Tests: `tests/engine/crane-tandem.test.mjs` (new), `tests/smoke/crane-tandem.mjs` (new), `tests/smoke/crane-place.mjs` (the saved
  `lift` settings now include `tandem: 75`).
### Calculations (CLAUDE.md §4: new; no existing formula changed)
- Combined object: W_g = W_1 + W_2 + W_xf; x_cg = (W_1 x_1 + W_2 x_2 + W_xf x_xf)/W_g; t_cg = (W_1 (t_c − s/2) + W_2 (t_c + s/2))/W_g
  (girder 1 at −s/2, girder 2 at +s/2, cross-frames on the axis). One girder: W_g = W, x_cg entered (else L/2), t_cg = t_c.
- Load share, hooks plumb (statics; moments about lifting point 2): R_1 = W_g (x_2 − x_cg)/(x_2 − x_1), R_2 = W_g − R_1; each hook
  W_i = R_i + W_rig,i + W_hook,i + W_other,i (the chart capacities are gross). CG outside the lifting points (R < 0) or x_1 = x_2: red.
  One crane: the hook plumb above the CG, W = W_g + W_rig + W_hook + W_other.
- Hook i in plan: p = c + (x_i − L/2) â + t_cg n̂, â = (sin h, cos h), n̂ = (cos h, −sin h) (h = heading of end A → B, azimuth).
- Path: hoist at the pick pose (girder bottom z_pick → z_tr, every 1 ft), travel through the waypoints (each leg: the centre linear in
  plan, the heading linear the shorter way, at z_tr), lower at the set (z_tr → z_set, every 1 ft); z_tr entered, else max(z_pick, z_set);
  z not entered = crane 1's pad. Each leg in n = ceil(max over the cranes of (hook travel / 1 ft, slew / 1°)) equal steps (measured on
  48 sub-steps of the leg), at most 2,000 (a warning says when coarser).
- At every step, each crane: R, θ, zone, C (C2 rule), %chart = W_i/C × 100; tandem: over at %chart ≥ the tandem limit (project input,
  default 75 %, separate from the single-crane thresholds); one crane: the lift thresholds (C2). z_hk = z_b + H + h_r, z_bk = z_hk + h_bk,
  z_tip (C3-1), m = z_tip − H_hd − z_bk (red < 0). Governing step per crane: the highest %chart (any not-permitted step governs).
- Clearances (C3-2 shapes): each crane's boom (foot pin → tip, less b_w/2), load line (girder top → tip), counterweight (tail-swing
  cylinder), and the girder as a box (plan rectangle L × B, a pair L × (s + B), z_b … z_b + H): d = √(d_plan² + Δz²); power lines
  (D_min, 29 CFR 1926.1408 Table A as C1-3), obstructions (contact red, < the obstruction clearance amber), exclusion zones (amber).
- Crane–crane: the least 3D distance between crane 1's boom / load line and crane 2's (segment–segment, Ericson §5.1.9), less the boom
  half-widths; contact red, < the obstruction clearance (2 ft) amber. Girder level: Δz_hk = h_r,1 − h_r,2 (information).
- Ground (C4 method): each crane with its own W_i at its own hook at every step (rigid body or estimate as C4). Stress at depth from both
  cranes: Δσ_z(p) = Δσ_z,1(p) + Δσ_z,2(p) (superposition), the two cranes at the same step, at the union of both setups' sample points,
  at the steps where any support of either crane governs and the first and last step; each crane's loads at its own depth below its pad.
**Check cases** (`tests/engine/crane-tandem.test.mjs`, fake crane only):
- Load share: L 100, W 100,000, hooks 10 / 90: CG 50 → 50,000 / 50,000; CG 45 → R_1 = 100,000 (90 − 45)/80 = 56,250, R_2 = 43,750;
  + rigging 2,000, block 1,500, other 500 / rigging 1,200, block 1,000 → W_1 60,250, W_2 45,950; CG 95 → R_1 = −6,250 (red).
  Paired: W_1 80,000, W_2 60,000 (CG 50), cross-frames 10,000 at 30, s 8 → W_g 150,000, x_cg = 7,300,000/150,000 = 48.6667,
  t_cg = (80,000(−4) + 60,000(4))/150,000 = −0.5333; R_1 = 150,000 (90 − 48.6667)/80 = 77,500, R_2 = 72,500.
- Tandem path (80 ft boom, pad 100, cranes at (1,000, 2,000) / (1,100, 2,000)): L 60, W 40,000, CG 28, hooks 10 / 50 → R_1 = 40,000 ×
  22/40 = 22,000, R_2 = 18,000; + 2,000 each → W 24,000 / 20,000. Pick (1,050, 1,980) el. 105, set (1,050, 2,000) el. 120, heading 90°:
  15 hoist steps; travel: hook travel 20 ft, slew atan(20/30) = 33.69° → n = 34 → 50 steps. Set: R 30.00, C(80, 30) = 37,000 → 64.86 % /
  54.05 %. Pick: R = √(30² + 20²) = 36.06 → C(80, 40) = 27,000 → 88.89 % (≥ 75 %: over) / 74.07 %. Step 32 (travel step 17): hook 1
  (1,030, 1,990), R = √1,000 = 31.62 → 27,000 → 88.89 %. Governing: both at step 0. Heights at the set (H 6, h_r 10, h_bk 4): z_hk 136,
  z_bk 140, θ 69° (chart) → z_tip = 108 + 80 sin 69° = 182.686, m = 42.69. Tandem limit 90 %: no capacity flag.
- Crane–crane: symmetric cranes, tips at one height, 40.00 ft apart at every step (segment–segment hand case 40.00); hooks 1 ft apart →
  1.00 ft < 2 ft amber; rigging heights 10 / 12 → girder level 2.00 ft (information).
- Girder box: pier 10 × 10 ft, top 112, under the pick: the girder at 105 … 111 → contact (red); picked at 120 → 8.00 ft.
- Ground per crane (C4 weights of hand check A): crane 1 at the set, θ 90°, R 30, W 24,000: V 120,000, Y = −616,000/120,000 = −5.1333,
  v = −0.4278 → FL = RL = 17,166.67, FR = RR = 42,833.33 lb.
- Stress at depth, two setups: cranes at (1,000, 2,000) and (1,030, 2,000), heading 0, hooks 30 ft ahead (W 22,000: front floats
  41,083.33 lb), a pipe along x = 1,015 at depth 3 ft: at (1,015, 2,012), own front float q = 13,077.23 psf × 2 [I(1.295409, 0.295409) −
  I(0.704591, 0.295409)] = 13,077.23 × 2 (0.083359 − 0.067889) = 404.63 psf, + the crane's other floats → 404.69 psf per crane;
  both: 809.38 psf (one setup alone, as C4: 404.69). With an allowable of 700 psf: OK for one crane, over for both.
### Saved data (§5)
New fields only: project `tandems: [ … ]` (`normTandem`; absent in older projects = []) and `lift.tandem` (default 75). No new storage key.
### Decisions (pending engineer review)
- Hooks plumb (no sling angle, no hook drift); the girder rigid and carried level; the girder's vertical CG is information only (it does
  not change the load share with plumb hooks; lifting stability is not checked here).
- Rigging per hook is one weight (slings, spreader / lifting beam, hardware together) plus the hook block and "other deductions"; the
  spreader length is drawn only.
- At the tandem limit counts as over (%chart ≥ limit). A one-crane girder lift uses the C2 thresholds.
- Path: centre linear in plan and heading linear (shorter way) between poses / waypoints; vertical hoist at the pick and lowering at the
  set; travel elevation = the higher of pick and set unless entered; girder elevations not entered = crane 1's pad; at most 2,000 steps
  per leg (warned).
- Governing step = the highest %chart (the first of equal steps). Crane–crane clearance = the project's obstruction clearance (2 ft).
- Ground: each crane at its hook positions at the lift's steps (in place of the C2 swing path); the both-cranes stress at depth at the
  steps where a support governs and the first / last step (not every step); each crane's depth from its own pad. The map's float labels
  and the Ground tab still show the C2 picks only; girder lifts show their ground in the card and in Report §Tandem lifts.
- The elevation is the vertical plane through the two cranes' centres (one crane: through it and its hook).
### How verified
`node tests/engine/run.mjs crane` (70 tests, 0 failed; 9 new in crane-tandem incl. KaTeX of every step); `node tests/engine/run.mjs
boussinesq` (13, shared file unchanged); `node tests/smoke/crane-tandem.mjs` (6 checks: the hand case typed in, card = engine, map
labels; CG and lifting-point drags change both cranes' labels mid-drag, one undo step each, redo; scrubber steps 49 and 32, Play, the
dock's elevation and 3D; ground per crane and the both-cranes sum; Picks rows, Report §Tandem lifts, reload, 390 px, 0 console errors),
`crane-place` (9), `crane-picks` (5), `crane-ground` (5), `crane-3d` (7), `crane-clear3d` (8), `crane-elev` (7), `crane-shell` (11);
`node tests/check-syntax.mjs`.

## 2026-11-16 — C6: the trucking route (path, vehicle, kinematic swept path, overhead clearances, axle loads, haul road, posted bridges, staging)
PR #1614: https://github.com/mlococo88/All-Structural/pull/1614
### Where
- `apps/crane-pick/engine/route.js` (new, `window.CranePickRoute`, no DOM): the route's path (tangents + curves), the vehicle and load
  inputs with defaults, the kinematic simulation, the closed-form steady state, turns, site conflicts, overhead / power-line travel
  clearances, axle loads, haul-road tyre bearing, posted bridges, staging (C2 pick or C5 girder lift), the swept outlines for drawing.
- `apps/crane-pick/ui/route.js` (new, `window.CranePickRouteUI`): the Route input tab (draw tools: Route, Overhead clearance point / line,
  Haul road / mats, Posted bridge; the selected route's inputs and live card; the selected mark's inputs; the list), the map layers (the
  drawn line, the path with its curves, the swept path (union of the outlines every 2 ft, non-zero fill), the load's corner traces, the
  vehicle at the chosen position (default the stop), turn labels "T1 r 50 · OT 16.5 ft", flag markers), vertex handles (drag: the
  route is re-simulated once per animation frame at 1 ft steps and redrawn with the live card; one undo step at the end; "+" adds a
  vertex, a double-click removes one), the Route output tab (before Site) and Report §Route (figure, vehicle, flags, turns table and
  worked steps, conflicts, overhead table and steps, axle-load table and steps, haul road, posted bridges, staging).
- `engine/osha.js`: `travel()` — 29 CFR 1926.1411 Table T (new; Table A unchanged). `engine/model.js`: `normRoute`, `normRouteMark`,
  `routes: []`, `routeMarks: []` in the project. `index.html`: the two scripts, CSS (route labels; drawing-tool clicks pass through the
  route lines), the comment and the footer (v0.6).
- `tests/smoke/crane-draw.mjs` (first, separate fix): the smoke timed out waiting for `#itKind` on main (broken since C3-2, not C4).
  **Cause:** the test clicks fixed pixel offsets in the map up to y = 680 px (the utility line's second point at y = 650, the utility
  area at y = 680); C3-2 added the elevation dock under the map (67 px), so at the 860 px viewport the map is only 631 px tall: the
  clicks landed on the dock, the utility line got one point, was never finished, and `#itKind` never appeared. The app was right; the
  test now uses a 960 px viewport (map 731 px). Before / after: `vh: 860` → `vh: 960`. All 7 checks pass.
### Calculations (CLAUDE.md §4: new calculation; no existing formula changed; Decisions pending engineer review)
1. Path: the drawn points are the steer-axle centre's path. At each interior vertex a circular curve of radius r (per vertex, else the
   route default, 50 ft): Δ = atan2(û_in × û_out, û_in · û_out) (+ left), T = r tan(|Δ|/2); T limited to the available tangent (half of a
   segment between two curves, the whole of an end segment): r = T_avail / tan(|Δ|/2) (flagged warn).
2. Kinematic off-tracking (low speed, no tyre slip; standard tractor-semitrailer kinematics: SAE J695 "Turning Ability and Off Tracking
   — Motor Vehicles"; NCHRP Report 505 (2003) "Review of Truck Characteristics as Factors in Roadway Design", ch. 3; AASHTO Green Book,
   7th Ed. 2018, §2.1.4 design-vehicle turning paths; paraphrased): every unit's rear axle-group centre moves along the unit's axis
   (a steered axle along the axis turned by δ): dθ/ds = (v_H · n̂_δ) / (L cos δ); tractor: H = the steer axle on the path, δ = 0;
   kingpin e ahead of the drive-group centre; optional jeep (kingpin → jeep axle Lj, bolster ej ahead); body (trailer or the load itself)
   from the kingpin / bolster to the rear axle group or dolly pivot (L2). Rear dolly (types "steerable rear dolly", "jeep + dolly"):
   δ = −k γ, γ = articulation between the unit ahead and the body, |δ| ≤ δ_max (Decision: a proportional steering law with an effective
   ratio k standing for hydraulic / steerman steering; enter the dolly maker's ratio). RK4 every 0.25 ft (1 ft while dragging); the
   vehicle starts straight on the first tangent. Steady state (closed form): R_T² = R² − L1², R_K² = R_T² + e², (jeep R_J² = R_K² − Lj²,
   R_H² = R_J² + ej²), R_D² = R_H² − L2², OT = R − R_D; steered: o_x = −L2 − o_y tan δ, o_x² + o_y² = R_H², R_D = o_y / cos δ, δ = −k γ
   by iteration.
3. Swept path: outlines of the tractor (front overhang to rear overhang, width), jeep, trailer deck (or the rear dolly) and the load
   (front f = L − L2 − r ahead of the hitch, rear overhang r behind the rear group, width) every 1 ft. Per turn (curve start to one
   vehicle length past its end): OT_max (rear group / dolly pivot from the path), R_in (least distance from the curve centre to an outline
   in the curve's sector), R_out (largest, corners in the sector: the load's swing-out shows here), swept width R_out − R_in; r < R_min
   (the vehicle's minimum turning radius, input) → stop.
4. Conflicts: an outline meeting an obstruction, an exclusion zone or a crane footprint (C2 plan footprint) → stop; within a power line's
   Table A plan buffer → warn (the vertical check governs); over a buried utility → info (wheel loads on it not computed).
5. Overhead: H_top = h_deck + h_load. Marks reached by an outline: c = h − H_top < margin (default 1 ft) warn, < 0 stop, height not
   entered stop. Power lines: d_h = least plan distance outline → wire less the sway allowance; d_v = max(0, h_wire − sag − H_top);
   d = √(d_h² + d_v²); 29 CFR 1926.1411 Table T: up to 0.75 kV 4 ft; over 0.75 to 50 kV 6 ft; over 50 to 345 kV 10 ft; over 345 to 750
   kV 16 ft; over 750 to 1,000 kV 20 ft; over 1,000 kV as set by the utility owner/operator or an RPE (paraphrased; the value after "to"
   in its row); d < D_T stop; d < 20 ft warn: a dedicated spotter (1926.1411(b)(4)). Voltage not known: 20 ft. Source check: the
   official pages (ecfr.gov, osha.gov, govinfo.gov) could not be opened from this session (proxy); the values were confirmed in search
   results limited to ecfr.gov, osha.gov, govinfo.gov (CFR 2023 ed., title 29 vol. 8, § 1926.1411) and federalregister.gov (75 FR 47906,
   Aug. 9, 2010), as C1 did for Table A. **Engineer to confirm against the current eCFR text.**
6. Axle loads (statics, or entered): R_b = (W_tl x_tl + W_L x_L)/L2 (dolly types: W_L x_L / L2, the dolly tare W_d added at the pivot);
   R_H = W_tl + W_L − R_b; jeep: R_J = (R_H (Lj − ej) + W_j Lj)/Lj, R_K = R_H + W_j − R_J; tractor: R_drive = (W_tr x_t + R_K (L1 − e))/L1,
   R_steer = W_tr + R_K − R_drive; x_L = c_L − f. Per axle = group / n; per tyre = group / (n × tyres). An uplift is flagged.
7. Haul road (marks; a corridor of width w): the heaviest tyre through C4's `bearing()` (tyre area A as the equal-area round float
   f = √(4A/π), so a = √A; mat spread k : 1, mat weight, mat bending / shear); q_g vs q_a.
8. Posted bridges (marks; on the route when the steer-axle path is within w/2): gross (tons of 2,000 lb) vs the gross posting and the
   vehicle-type posting; the heaviest single axle vs the axle posting.
9. Staging: C5 girder lift linked: the girder's mid-length point c = H + (f − L/2) û and end-A→B heading at the stop vs the lift's pick
   pose (offset ≤ tolerance, 2 ft default; heading within 2°), and the C5 evaluation's first step (both cranes at the pick pose: % of
   chart; worked in the Girder lifts tab) — "Move the girder lift's pick pose to the girder on the truck" sets it. C2 pick linked: the
   load CG vs the pick point and the crane's chart at that radius (`evalAt`); "Move the pick point to the load". Turnaround: information
   (the tractor's outer front corner radius at R_min).
### Check cases (`tests/engine/crane-route.test.mjs`, hand-computed)
- Steady state: semi L1 20, e +1, L2 40, R 60: R_T = √3,200 = 56.5685, R_K = 56.5774, R_D = √1,601 = 40.0125, OT = 19.9875 ft; semi L1 15,
  e −1, L2 50: R_D = √876 = 29.5973, OT = 30.4027; jeep (18, 1, 12, 0.5, 90) at R 150: R_D = √13,933.25 = 118.0392, OT = 31.9608. The
  simulation on a circular path (72-gon whose curves form the circle, 3 laps) reaches these within 0.002 ft. Steered dolly (L2 100,
  k 0.5, R 150): simulation = fixed-point closed form (R_D 135.7758, δ −13.4887°); steering reduces OT by more than 5 ft.
- Axle loads, semi: tractor 20,000 lb at 8 ft, L1 20, e 1; trailer 15,000 lb at 25 ft, L2 40; load 50 ft, 40,000 lb, r 2: f = 8,
  x_L = 17; R_rear = 1,055,000/40 = 26,375; R_K = 28,625; R_drive = 703,875/20 = 35,193.75; R_steer = 13,431.25; gross 75,000.
  Jeep + dolly (jeep 8,000 lb, Lj 10, ej 0.5; dolly 12,000 lb; L2 90; load 100 ft, 80,000 lb, r 5): R_rear 52,000, R_J 46,000,
  R_drive 9,900, R_steer 12,100, gross 120,000.
- Overhead: load top 11.00; h 14.5 → c 3.50 OK; 11.5 → 0.50 warn; 10 → stop. Power line crossed, wire 20 ft, sag 1: d = 8.00: 13.8 kV
  (6 ft) spotter warn; 115 kV (10 ft) stop. A line 15 ft beside the route, wire 12 ft: d = √(10.75² + 1) = 10.7964 (warn, spotter).
- Posting: 37.50 t vs 40 OK, 36 stop; heaviest axle 8.7984 t vs 10 OK, 8 stop. Haul road: heaviest tyre 6,715.625 lb on 100 in² →
  9,670.50 psf vs 10,000 (0.967). Staging: straight route ending at x 300: load CG at x 264; C5 lift pose at 275, 270° → 11.00 ft, 0°.
- Curve fit: 90° between two 100 ft end segments, r 150 asked → r 100 (flagged).
### Saved data (§5)
New project fields only: `routes: [ … ]`, `routeMarks: [ … ]` (`normRoute`, `normRouteMark`; absent in older projects = []). No new
storage key.
### Decisions (pending engineer review)
- The drawn route is the steer-axle centre path; curves are circular arcs of the entered radius (no spirals; no automatic road routing);
  the vehicle approaches straight along the first tangent.
- Load inputs: length, weight, width, CG from the front, height above the deck and the rear overhang (behind the rear group / dolly
  pivot); the front position follows (f = L − L2 − r). With a C5 girder lift linked, L, W, width (pair: s + B), depth and CG come from
  its girder object; "end A toward the tractor / to the rear" chooses which way it rides.
- Rear dolly: proportional steering δ = −k γ with a limit δ_max (default 45°); the dolly's axles are lumped at its pivot.
- The tractor, jeep and dolly are assumed lower than the load top (the load top governs overhead).
- Overhead margin default 1 ft; staging tolerance default 2 ft and 2°.
- 29 CFR 1926.1411 Table T is applied to the haul vehicle and its load as instructed (2026-11-16); the section is written for cranes /
  derricks travelling without a load. Unknown voltage: 20 ft.
- Haul road: tyres one at a time (overlapping spread under adjacent tyres not combined); tyre area default 100 in².
- Defaults when not entered (shown as placeholders): tractor L1 20, e 1, front overhang 4, rear 3, width 8.5 ft; L2 40, width 8.5; deck
  3 / 4 ft ahead / behind; jeep 10 / 0; dolly 12 ft long; R_min 45 ft; deck height 5 ft; tractor 20,000 lb at 8 ft; trailer 15,000 lb at
  25 ft; jeep 8,000 lb; dolly 12,000 lb; axles 1 / 2 / 2 / 3, tyres 2 / 4 / 4 / 4; load 50 ft, 40,000 lb, 8 ft wide, r 2, 6 ft high.
### How verified
`node tests/engine/run.mjs crane-route` (9 tests incl. KaTeX of every step); `node tests/engine/run.mjs crane` (all crane tests);
`node tests/smoke/crane-route.mjs` (5 checks: route drawn by clicks, live card = engine; an obstruction in turn 1 → stop, the vertex drag
changes the swept path and the card mid-drag and clears it, one undo step; overhead line, posted bridge, power line (Table T, spotter);
Route tab tables and the turn link; C5 link and "move the pick pose"; Report §Route; reload; 390 px; 0 console errors);
`crane-draw` (7, fixed), `crane-shell` (11) and `crane-picks` (5) (their output-tab lists now include Route), `crane-tandem` (6), `crane-ground` (5), `crane-place` (9); `node tests/check-syntax.mjs`.

## 2026-11-16 — C7: lift-plan drawings (DXF), Summary tab, multi-lift summary, Report polish
PR #1615: https://github.com/mlococo88/All-Structural/pull/1615
### Where
- `apps/crane-pick/ui/drawset.js` (new, `window.CranePickDrawSet`, no DOM, Node-tested): `summary(P, ctx)` (one row per lift: single picks,
  girder lifts per crane, trucking routes), `notesModel(P, ctx)` (the general notes = Report §2 Basis), `build(P, ctx, opt)` (the drawing set
  as one `shared/dxf.js` display list): cover and sheet index (lift summary table, trucking routes, revisions), general notes, a lift plan
  per single pick (plan to scale: site items clipped to the view, plan-sheet outlines, power-line D_min buffers, the crane footprint,
  outrigger beams, floats, mats, tail swing, boom at the pick / set / governing point, swing path, P / S / G, 3D clearance flags F1…,
  north arrow, scale bar, State Plane grid ticks; elevations at the pick and the set to the same scale with the site items the section
  crosses; the lift data table, flags, notes, "REPORT SEC. x.y"), a lift plan per girder lift (both cranes, the girder at the pick and set
  poses, the path, waypoints, each crane's boom and hook at its governing step; the elevation at each crane's governing step) and its
  rigging / load-share sheet (girder, CG, lifting points, R1 / R2 and the hook loads, dimensions from end A, the engine's load-share
  steps as text, the rigging table), the ground sheet (one plan panel per setup with floats / tracks, mats and the largest loads; tables
  of float / track loads and bearing, the mat specification and allowable, stress at depth incl. both cranes summed), a route sheet per
  trucking route (C6: path, swept outlines, marks, the vehicle at the stop, turn labels outside the curves, the load CG; tables of turns,
  axle loads, overhead clearances, posted bridges; flags). The sheet frame and block-sheet code is an adapted COPY of
  `apps/ps-bridge/ui/sheets.js` (itself from the steel app; to move to `shared/` later, CLAUDE.md §3). `addSheets(fn)` for later modules.
- `apps/crane-pick/ui/drawings.js` (new): Drawings output tab (Paper D / B, sheet, preview zoom, Download DXF (validated first), Print sheet /
  Print all sheets (11 × 17; D half size), the sheet index with links to the input / output tabs and the Report §).
- `apps/crane-pick/ui/summary.js` (new): Summary output tab (every lift per crane and every route; links: map, worked, Report, drawing).
- `apps/crane-pick/report/builders.js`: §1 "Summary" (was "Project": title block, statement, the lift table with § links (and routes),
  notes); §2 "Basis" (the general notes, § links); the added sections ordered Site, Plan sheets, Site items, Cranes, Lifts, Tandem lifts,
  Ground, Route, Elevations, 3D view (`ORDER`); figures numbered "Figure n."; § links of §1 / §2 only to sections present; running
  header "Crane Pick Analyzer — LIFT-PLANNING AID" + "The crane manufacturer's charts, the lift plan and the site checks govern" on every
  printed page. Section ids / keys unchanged.
- `apps/crane-pick/ui/ground.js`: the Report note "Lift results: §Lifts (see the pick)" is now a § link to the pick.
- `apps/crane-pick/ui/route.js` (C6, coordinator's list): Report figure: swept outlines every max(2 ft, L / 150) (a long route's figure
  stays small; caption says the spacing); turn labels on the outside of each curve; a note after the staging steps with the § link to
  the girder lift (§Tandem lifts) or the pick it serves.
- `apps/crane-pick/index.html`: loads `shared/dxf.js` (unchanged) and the three scripts; notes; footer v0.7.
- Tests: `tests/engine/crane-dwg.test.mjs` (new), `tests/smoke/crane-drawings.mjs` (new); `crane-shell.mjs`, `crane-picks.mjs` (output tabs
  now Plan · Summary · Picks · Ground · Route · Site · Drawings · Report); `crane-library.mjs` (input tabs: + Girder lifts, Route — it
  failed on main since C5).
### Calculations
None (CLAUDE.md §4): every number on the sheets, in the Summary tab and in Report §1 / §2 is an engine value (engine/lift.js, elev.js,
clear3d.js, ground.js, tandem.js, route.js through the page's evalPick / evalT / evalRoute), formatted. New display rules (not
calculations): "closest clearance" = the power line / obstruction (known height) with the smallest margin over its requirement (as the
Picks tab's "Closest 3D"); "max float / track load" = the largest load on any float or track of the lift (tandem: either crane);
"bearing ratio" = the largest q_g / q_a; route "least overhead clearance" = the smallest of c (overhead) and d − D_T (power line).
**Check cases** (`tests/engine/crane-dwg.test.mjs`, fake crane): lift plan: P R 30.00 ft, C 39,000 lb, 56.4 %; S R 20.00 ft, 58,000 lb,
37.9 %; W 22,000 lb. Ground: front float 41.08 kip (C4 case A, hook 30 ft over the front at the pick; less on the swing to the set),
4 × 4 × 12 in timber mat: q_g = 41,083.33 / 14.231407 + 50 = 2,936.80 → "2,937" psf, ratio 0.73 (q_a 4,000). Tandem: R1 22,000,
R2 18,000, W1 24,000, W2 20,000 lb, governing step 0: R 36.06, C 27,000, 88.9 % / 74.1 %. Route: gross 20,000 + 15,000 + 40,000 =
75,000 lb (37.50 t). Each value found as text on its sheet; every sheet inside its border at a listed scale; DXF `SharedDxf.validate` OK.
### Saved data (§5)
No new key; `crane.ui` gains `dwg: { paper, sheet, z }` (per browser view state). Project format unchanged.
### Shared files
`shared/dxf.js`, `shared/report.js` loaded unchanged (no shared file changed).
### Decisions (pending engineer review)
- The drawing set is display only and is regenerated from the project every time (no stored drawing data); paper D default, B option;
  each sheet at the smallest standard scale at which it fits (lift / tandem plans from 1/4" = 1'-0", rigging from 1/2" = 1'-0").
- Lift plan layout: plan and elevations in one row at one scale, the data table, flags and notes below; elevations at the pick and the
  set (single pick) and at each crane's governing step (girder lift).
- Ground sheet: one panel per setup (not one site plan) so floats stay legible; the largest load per float / track over all the lifts of
  that setup (single picks and girder lifts).
- Report § references on the sheets as "REPORT SEC. x.y" (the § sign is not plain ASCII for DXF R12 text).
- The sheet-frame / block-sheet code is a third copy (ps-bridge, steel); moving it to `shared/` is planned work, not done here.
- Route tools on the Plan's Draw bar (coordinator's list): not added (the bar is rebuilt by ui/draw.js; a cross-module change better
  done on its own); the route tools stay on the Route tab.
- Engineer instruction 2026-11-16 (speed): one PR, lighter checks.
### How verified
`node tests/engine/run.mjs crane` (all crane engine tests incl. 6 new); `node tests/smoke/crane-drawings.mjs` (5 checks: Summary tab =
engine (56.4 %, 41.08 kip, 0.73; 88.9 % / 74.1 %; route 75,000 lb), its links; Drawings: 7 sheets render, index links, Download DXF valid,
Print all = 7 pages, Print sheet = 1, paper B; Report order, §1 / §2, figure numbers, staging link, no unresolved keys / NaN; 390 px;
0 console errors); `crane-shell` (11), `crane-picks` (5), `crane-ground` (5), `crane-tandem` (6), `crane-route` (5), `crane-place` (9),
`crane-clear3d` (8), `crane-elev` (7), `crane-3d` (7), `crane-sheets` (8), `crane-library` (9); `node tests/check-syntax.mjs`.

## 2026-11-16 — C8: preliminary terrain from USGS 3DEP (levelness, blocking, ground elevations, pad grading, route grades, contours)
PR #1616: https://github.com/mlococo88/All-Structural/pull/1616
Engineer decision 2026-11-16: USGS 3DEP online ONLY for now (no survey import, no clicked spot elevations). Every terrain value is labelled
"preliminary terrain (USGS 3DEP, ~1–3 m)"; the Terrain tab and Report §Terrain state that it is not adequate to certify crane levelness
or grades — survey data governs.
### Where
- `apps/crane-pick/engine/terrain.js` (new, `window.CranePickTerrain`, no DOM): the request body and the answer parsers (getSamples, EPQS),
  the grid (`gridSpec`, `nodes`, `makeGrid`), `at` (bilinear), `grad`, `cellSlope`, `bilStep` (worked), `level` (levelness, blocking,
  badge), `padGrade` (cut / fill), `profile` (route grades, crests / sags, long-load ground clearance), `contours` (marching squares).
- `apps/crane-pick/ui/terrain.js` (new, `window.CranePickTerrainUI`): Terrain input tab (area: map view / site extent; grid spacing
  3.28 (≈ 1 m native) / 5 (default) / 10 / 20 ft; "Fetch terrain for this site"; source, fetch date, grid, native resolution, datum,
  cache state; "Use terrain for ground elevations"; contours (interval) and slope colours; per setup: level tolerance, blocking limit,
  levelling datum, grading pad; per route: maximum grade, grade base, load / deck underside height, clearance margin), Terrain output tab
  (before Site: levelness table, slopes, badge, blocking, pad cut / fill, route profile chart, segment grades, crests / sags, clearance,
  worked steps), the map (contours and slope cells on a canvas pane under the overlays; a level badge per crane that follows every drag;
  the ground elevation in the cursor coordinates box), Report §Terrain (after §Route by the C7 order rule).
- Changed existing code (each before → after):
  - `engine/elev.js` `padEl` / `el0`: before `const padEl = u => isNum(u && u.pad) ? u.pad : 0;` and
    `const el0 = k => Object.assign({ pg: null, … H: null }, k && k.elev || {});`; after: a terrain provider (`setTerrain(p)`, set by
    ui/terrain.js only while "use terrain" is on and a grid is loaded): `padEl(u)` = the entered pad, else the provider's pad (the
    levelling datum under the crane), else 0; `el0(k)` fills `pg` / `sg` from the provider's ground at the pick / set point when not
    entered and records `E.from` ('entered' | 'terrain'). The step notes say "USGS 3DEP preliminary terrain" where used. With the
    provider off (the default; every project saved before C8) the values are unchanged (tested: `EL.padEl({ pad: null })` = 0).
  - `engine/ground.js` `depthOf`: before `const pad = isNum(setup.pad) ? setup.pad : 0, z = pad - it.topEl;`; after: with the pad not
    entered and the provider on, `pad` = the lowest ground under the supports (the smallest depth: conservative), the note says so.
  - `ui/map.js` `showCoord`: appends `CranePickMap.coordExtra(ll)` (the terrain elevation) when set.
  - `ui/place.js` `evalPick0`: `ev.level = CranePickTerrainUI.levelOf(u)` and its flags appended (as C3 / C4).
  - `ui/picks.js`: Picks table column "Level (terrain)" (after Hook reach min; a link to the Terrain tab) and Report §Lifts summary column
    "Level / blocking (terrain)". `ui/summary.js` (C7): Summary column "Level (terrain)" per crane row and routes column "Max grade · ground
    clearance (terrain)".
  - `engine/model.js`: `terrain` (`normTerrain`), `setup.lvl` (`normLvl`), `route.grade` (`normGrade`), KEYS.terrainDb.
  - `index.html`: two scripts, CSS (badges, contour labels), comment, footer v0.8.
- Tests: `tests/engine/crane-terrain.test.mjs` (new), `tests/smoke/crane-terrain.mjs` (new); `crane-shell` / `crane-picks` (output tabs
  include Terrain), `crane-library` (input tabs include Terrain), `crane-clear3d` (the Picks column index of "Closest 3D" 17 → 18).
### Data (USGS) — endpoint and verification
- Used: USGS The National Map 3DEP Elevation ImageServer, `getSamples` (ArcGIS REST "Get Samples"), POST
  `https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/getSamples`, form body `geometry={"points":[[lon,lat],…],
  "spatialReference":{"wkid":4326}}&geometryType=esriGeometryMultipoint&returnFirstValueOnly=true&interpolation=RSP_BilinearInterpolation&f=json`
  (a CORS "simple" request: no preflight); answer `samples[{ location, locationId, value (string, metres), rasterId, resolution }]`, read
  by `locationId` (by order if absent); "NoData" → no data; `{ error }` → the message shown. 400 points per request (the service's
  documented default limit is about 1,000), 3 requests at a time, 45 s timeout, at most 10,000 points per fetch (the spacing grows by
  ×1.25 until it fits, and the app says so). Fallback for ≤ 60 points when getSamples fails: EPQS `https://epqs.nationalmap.gov/v1/json?
  x=<lon>&y=<lat>&wkid=4326&units=Feet&includeDate=false` (`value`, feet).
- NOT verified live: elevation.nationalmap.gov, epqs.nationalmap.gov and developers.arcgis.com were blocked from the build container
  (proxy 403 / not resolvable). The parameters and the answer format were taken from Esri's ArcGIS REST API "Get Samples" reference as
  found by web search (its mirrors on several agency servers) and the USGS service path; the EPQS v1 parameters from general knowledge
  (not confirmed). The parsers are tested against mocked answers in that format. **Engineer to try "Fetch terrain" once from the work
  laptop and the GitHub Pages copy** (CORS from `file://` sends `Origin: null`; ArcGIS servers normally answer `Access-Control-Allow-
  Origin: *`, not confirmed for this one). Offline / blocked → the message "Could not reach the USGS 3DEP elevation service …
  everything else in the app still works".
- Units and datum: 3DEP values are metres above NAVD 88 (CONUS); converted to US survey feet, 1 m = 3937/1200 ftUS = 3.280833 ftUS (the
  plan coordinates' unit; 2 ppm from the international foot, 0.0004 ft at 200 ft). With "use terrain" on, the pad / pick / set
  elevations not entered are NAVD 88 ftUS (said on the Terrain tab and in the Report).
- Cache: IndexedDB `crane.terrain.v1`, store `grid` (new; the 12 latest fetches kept); the project keeps only `terrain.src` (id, fetch
  date, service, grid geometry, counts, range, zone).
### Calculations (CLAUDE.md §4: new calculation; no existing formula changed — the elev / ground changes above only supply ground
elevations when the user turns terrain on; Decisions pending engineer review)
1. Grid: nodes on the multiples of the spacing s in the site frame (State Plane grid ftUS) covering the area; elevation anywhere by
   bilinear interpolation: t = (x − x_i)/s, u = (y − y_j)/s, z = (1 − t)(1 − u)z00 + t(1 − u)z10 + (1 − t)u z01 + t u z11 (null outside the
   grid or with a no-data corner).
2. Levelness (crane frame from C4 `supports()`): floats FL, FR, RL, RR at (x_F, ±b), (−x_R, ±b); crawler track ends (±L_t/2, ±g/2).
   s_L = 100[(z_front pair mean) − (z_rear pair mean)]/(x_F + x_R) (crawler L_t); s_T = 100[(z_left mean) − (z_right mean)]/(2b);
   s_max = √(s_L² + s_T²) — the steepest slope of the least-squares plane through the four points (for a rectangle the LS gradient is
   exactly these pair means); twist w = (z_FL + z_RR − z_FR − z_RL)/4 (information). Blocking b_i = z_datum − z_i, z_datum = the highest
   support (or an entered datum). Badge: green s_max ≤ tolerance; amber above it (or a datum below a support: cut); red when a blocking
   exceeds the blocking limit or terrain is missing under a support.
3. Use terrain: crane pad z_pad = z_datum (cribbing at the highest support not added); pick / set ground = z at the point; stress at depth
   z = lowest support ground − top el.
4. Pad grading (grid method): pad B × W on the carrier axis centred on the rotation centre (default: float rectangle + float + 4 ft;
   crawler L_t + 4 by g + s + 4); cells ≤ s and ≤ min(B, W)/10; z_i = bilinear at each cell centre; V_fill = Σ a max(z_pad − z_i, 0),
   V_cut = Σ a max(z_i − z_pad, 0); z_pad default = the mean ground (cut ≈ fill); cy = ft³/27; bank volumes, no shrink / swell, no slopes.
5. Route profile: the C6 steer-axle path every min(2, s/2) ft (≥ 0.5 ft); z(s) bilinear; grade g(s) = 100[z(s + ℓ_g/2) − z(s − ℓ_g/2)]/ℓ_g
   (ℓ_g default 20 ft, clipped at the ends); per path segment (tangent / curve) the steepest |g| vs the maximum grade (default 8 %);
   crests / sags at grade breaks A = g(s + ℓ_g/2) − g(s − ℓ_g/2), |A| ≥ 2 % (crest A < 0, sag A > 0), each run reported at its largest |A|.
6. Long-load ground clearance (rigid load / deck): stations behind the steer axle along the path: hitch H = L1 − e (+ Lj − ej with a
   jeep), rear support R = H + L2; underside line through z(s_R) + h_u and z(s_H) + h_u, extended over the front overhang f = L − L2 − r
   and the rear overhang r; c = line − z at every station from the rear tip to the front tip, for every vehicle position (the whole
   vehicle on the route), min reported with where (between the supports = crest; overhang = sag); c < 0 stop, c < margin (0.5 ft) warn.
   h_u default: deck height (dolly / jeep: the load spans the bolsters) or deck height − 1 ft (semi / stretch: deck structure, assumed).
   Off-tracking and suspension travel not included; the tractor and jeep not checked.
7. Map: contours by marching squares (saddles by the cell mean), every 5th interval heavier and labelled; slope cells coloured
   < 1 / 1–2 / 2–5 / 5–10 / ≥ 10 %.
### Check cases (`tests/engine/crane-terrain.test.mjs`, hand-computed)
- A: plane z = 100 + 0.02x − 0.01y reproduced exactly; a 2 ft bump on a node: 102.00 at the node, 101.00 half way, 100.50 at a cell centre.
- B: floats x_F 10, x_R 8, b 9, heading 0, z = 100 + 0.02x + 0.03y: FL 100.12, FR 100.48, RL 99.58, RR 99.94; s_L = 100(100.30 − 99.76)/18
  = 3.000 %; s_T = 100(99.85 − 100.21)/18 = −2.000 %; s_max = √13 = 3.6056 %; blocking FL 0.36, FR 0, RL 0.90, RR 0.54 ft; tolerance 1 %
  → amber; limit 0.5 ft → red (10.8 in); datum 100.00 → FR −0.48 (cut). Rotated crane: s_max √13 again. Crawler L_t 20, g 16, heading 90:
  s_L 2 %, s_T 3 %.
- C: z = 100 + 0.02x, pad 40 × 20 along x at el. 100: fill = cut = W s B²/8 = 20 × 0.02 × 1,600/8 = 80 ft³ (2.963 cy); el. 101: fill 800,
  cut 0; not entered: mean 100.00.
- D: route (0,0)→(300,0), semi L1 20, e 1, L2 40, load 50 ft, r 2 (f 8), deck 5 → h_u 4. Crest z = 107.5 − 0.05|x − 150|: max grade 5 %,
  crest at 150, c(a) = 4 − 0.1a + 0.0025a² → 3.00 ft at a = 20 (between the supports). Sag z = 100 + 0.05|x − 150|: sag at 150, front
  overhang c = 3.2 + 0.1a → 3.20 ft (rear overhang 3.8 + 0.1a). Max grade 4 % → flagged; margin 3.5 → warn; h_u 0.5 → stop.
- Mocked answers: by locationId, "NoData", order fallback, `{ error }` text, EPQS value; 30.48 m = 99.9998 ftUS; the request body.
### Saved data (§5)
New: project `terrain` (`normTerrain`: use, spacing, ext, contour, src), `setup.lvl`, `route.grade` (absent before C8 = defaults / null:
no migration); IndexedDB `crane.terrain.v1` (new database, prefixed); `crane.ui.trC` / `trS` (map layers, existing per-browser key).
No existing key or format changed.
### Decisions (pending engineer review)
- getSamples batches (no raster decoder library); 400 points per request, 10,000 per fetch; EPQS only for ≤ 60 points.
- Elevations in US survey feet (3937/1200 per metre), as the plan coordinates.
- Levelness from the four support points' plane (not the terrain inside the footprint); the level tolerance default 1 % ("enter the crane
  manual's requirement"); blocking limit default 24 in (assumed); datum default the highest support.
- With terrain on, z_pad = the levelling datum (the highest support ground; cribbing there not added); stress-at-depth z from the lowest
  support ground (conservative).
- Grading pad default size and elevation as above; route maximum grade default 8 %, grade base 20 ft, crest / sag break 2 %, clearance
  margin 0.5 ft, h_u defaults as above; the profile follows the steer-axle path (off-tracking ignored).
- Fetching turns "use terrain" on (the tab says so; it can be turned off); an entered pad / pick / set elevation always overrides.
### How verified
`node tests/engine/run.mjs crane` (all crane engine tests incl. 9 new: A–D, grid spec, contours, mocked answers, the elevation provider,
KaTeX of every step); `node tests/smoke/crane-terrain.mjs` (7 checks: offline message with the app still working; mocked getSamples →
grid = the made-up surface, contours and slope overlay drawn, cursor elevation; the level badge green on the flat and amber mid-drag onto a
5 % slope, Terrain tab = engine, pad = datum with "use terrain"; route profile chart, 5 % grade, sag at the grade break; Report §Terrain
statement, Picks and Summary columns; reload restores the grid from IndexedDB; 390 px; 0 console errors (the browser's own "Failed to load
resource" lines of the deliberate offline fetch excluded)); `crane-shell` (11), `crane-picks` (5), `crane-library` (9; its input-tab list
had failed on main since C5 — fixed by C7, Terrain added), `crane-drawings` (5), `crane-clear3d` (8), `crane-place` (9), `crane-ground` (5),
`crane-elev` (7), `crane-route` (5), `crane-tandem` (6); `node tests/check-syntax.mjs`.

## 2026-11-17 — Plan sheets: "Align to map (2 points)" (engineer request)
PR #1617: https://github.com/mlococo88/All-Structural/pull/1617
Engineer request 2026-11-17: "When adding a sheet, the two point feature should work by selecting a point on the plan then a point on the
map; doing this twice should be enough to orient the plan correctly." Added as the main way to place a sheet; scale calibration, the
plan's stated scale and the State Plane georeference stay as alternatives.
### What the user sees
Plan sheets tab → the sheet's card → **Align to map (2 points)** → "Align to map…" (also a button on the notice shown when a sheet is
added). The map's status bar walks through 1/4 "Click point A on the sheet" → 2/4 "Click the same point A on the map" (the sheet fades to
15 % opacity so the map shows; with no base map: "on the site grid") → 3/4 "point B on the sheet" → 4/4 "B on the map". Markers: sheet
points = white squares with a red A / B (the point is the box's top-right corner, marked by a red dot); map points = blue circles A′ / B′;
a dashed red line from each sheet point to its map point. After the fourth click the sheet is placed and the status bar and the card show
the scale (ft per image px; 1″ = … ft at … dpi for a PDF page), the rotation (° CCW from grid east and the bearing the sheet's "up"
points to), A–B on the sheet (px, and ft at the scale before) vs on the map (ft); warnings: points closer than 5 % of the sheet's longer
side; a scale more than 2 % off a calibrated / plan scale, with a choice "Keep the map points" (default) or "Keep the calibrated scale"
(rotation and position from the points, scaled about the A–B midpoint; how far A, B then miss is shown). Until **Done**, map markers drag
(the sheet re-solves live) and sheet markers drag (re-pick that point on the sheet; the sheet holds still during the drag). Done = one
undo step. Esc / Cancel = no change. Backspace, or Undo / Ctrl+Z while aligning, takes back the last click. A locked sheet asks to unlock
(unlocked at Done); a georeferenced sheet asks before its georeference is replaced. "Move the items drawn on this sheet with it" (default
on, as the georeference): items whose points all lie inside the sheet's footprint before the alignment get the same transform.
### Where
- `engine/geo.js`: new `align2(p1, p2, m1, m2, w, h)` (+ `ALIGN_MIN_PX` 1, `ALIGN_MIN_FT` 0.01, `ALIGN_CLOSE` 0.05). The solve is the
  existing `georef()` (unchanged); `align2` adds the rejection of degenerate points, the "close" flag and the up-azimuth. `reproject()`:
  added `if (s.align) ['m1', 'm2'].forEach(k => { s.align[k] = mv(s.align[k]); });` before the `s.geo` line (the map points are grid ft).
- `engine/worked.js`: new `align(sheet, pre, refS)` (worked steps: d_px, L_m, s, θ, o_x, o_y; check vs the calibrated / plan scale; the
  kept scale).
- `engine/model.js`: `BASIS.align = 'aligned to the map (two points: sheet → map)'`; `normSheet` keeps an optional `align`
  `{ p1, p2 (px), m1, m2 (grid ft), keep: 'pts' | 'ref' }` (only when complete; not added to sheets without it).
- `ui/sheets.js`: the alignment section (`startAlign`, `alClick`, `alBack`, `alKey`, `endAlign`, `alEnd`, `alDone`, `alInfo`, `alSummary`,
  `alStatus`, `alDraw`, `alMove`, `alCard`, `refScale`, `alSolve`); `sync` (fade / show the sheet while aligning); `drawHandles` (no
  handles while aligning: `|| al`); `card` (`${alCard(s)}` before "Scale calibration"); `onClick` / `onChange` (align, alDone, alBack,
  alCancel, alMove, alKeep); `basisChip` ('aligned to map'); `sheetSteps` (the align steps; the calibration titled "a check: the map
  alignment governs"); `addImage` notice (text + "Align to map" button); the 'project' handler ends an alignment without restoring.
  Changed existing behaviour (before → after):
  - `applyCal`: `const geo = !!s.geo;` → `const geo = !!s.geo || s.basis === 'align';` (a calibration on an aligned sheet is kept as a
    check and does not rescale it, as for a georeferenced sheet); notice text names which.
  - `applyPlanScale`: `if (s.geo) {…}` → `if (s.geo || s.basis === 'align') {…}` (same reason).
- `index.html`: CSS `.crAl`, `.crAlS`, `.crAlM`, `.alSteps`.
- Tests: `tests/engine/crane-align.test.mjs` (new), `tests/smoke/crane-align.mjs` (new).
### Calculation (CLAUDE.md §4: no existing formula changed; the new placement uses the existing georef() solve)
2-D similarity, pixel axes with up positive u = (p_x, −p_y): s = L_m / d_px; θ = atan2(Δy_m, Δx_m) − atan2(−Δp_y, Δp_x); o = A′ − s·R(θ)·u_A;
grid of any pixel = o + s·R(θ)·u. Sheet "up" azimuth = −θ (mod 360). Keep the calibrated scale: the placement rescaled to s_ref about
the A–B pixel midpoint (`rescaleAbout`), A and B then miss by |L_m − s_ref·d_px| / 2 each along A–B.
Check case (`crane-align.test.mjs`, by hand): A (0, 0), B (100, 0) px → A′ (1000, 2000), B′ (1000, 2050) ft: d_px = 100, L_m = 50,
s = 0.5 ft/px; θ = atan2(50, 0) − atan2(0, 100) = 90°; o = (1000, 2000); C = pixel (0, 40): u = (0, −40), R(90°)u = (40, 0) →
C′ = (1000 + 0.5·40, 2000) = (1020, 2000); sheet up → azimuth 270°. Reference scale 0.55: (0.55 − 0.5)/0.5 = +10 %; kept → A, B miss by
|50 − 55| / 2 = 2.50 ft. Also: 200 random transforms recovered (round trip); 45° / scale 2 sign check; degenerate points rejected
(same point, < 1 px, < 0.01 ft, NaN); normSheet / reproject.
### Saved data (§5)
The placement is stored as before (`sheet.place`); new optional `sheet.align` and `basis: 'align'`. Older projects read unchanged (no
`align` key added). An older copy of the app reading a newer project: `basis` 'align' → 'none' (placement kept). No key changed.
### Decisions (pending engineer review)
- "Too close" warning below 5 % of the sheet's longer side; scale-conflict report above 2 %; points < 1 px / < 0.01 ft rejected.
- The alignment replaces a georeference (`s.geo` cleared at Done, after a prompt; Undo restores it); a calibration is kept as a check.
- A locked sheet is unlocked at Done (not re-locked). Items "on the sheet" = all points inside the footprint before (as the georeference).
- Undo / Ctrl+Z while aligning takes back a click (not a project undo). Map-marker drags show the sheet live; drawn items move at Done.
- Moving / rotating an aligned sheet by its handles keeps basis 'align' (as for a georeferenced sheet today).
### How verified
`node tests/engine/run.mjs crane` (12 files, 100 tests incl. 6 new); `node tests/smoke/crane-align.mjs` (5 checks: 4 real clicks with
Backspace, fade, markers and dashed lines, lands 0.007 / 0.019 ft from the targets; map-marker drag re-solves; sheet-marker drag re-picks;
Done one undo step, Undo / Redo; item moved; Site tab / Report steps; Esc / Cancel unchanged; Ctrl+Z takes back a click; lock prompt;
10 % calibration conflict and "keep the calibrated scale"; 390 px touch taps land within 0.03 ft; 0 console errors);
`node tests/smoke/crane-sheets.mjs` (8 checks); `node tests/check-syntax.mjs`.

## 2026-11-17 — C9: the Crane output tab (graphics of the crane as the analysis uses it), Report §Cranes figures, Crane drawing sheets
PR #1618: https://github.com/mlococo88/All-Structural/pull/1618
Engineer request 2026-11-17: "We should have a crane output tab that has graphics for the crane showing what is being used in the analysis."
### Where
- `apps/crane-pick/ui/cranefig.js` (new, `window.CranePickCraneFig`, no DOM, Node-tested): `options` (the picker: each setup of each project crane;
  a crane not placed: each chart group), `model` (one crane + setup + the chosen lift and point: the values the engines use, each with its source
  and where it is used), the figures as primitive lists `plan` / `elev` / `chart` / `weights`, the renderers `svg` (labels carry `data-v` /
  `data-val` / `data-src` / `data-assumed`) and `dxf` (shared/dxf.js), `rows` (the input table), `sheets` (the Crane drawing sheets).
  The plan view is one function (`plan(m)`), so it can switch to the shared crane-symbol module another agent is building when it lands.
- `apps/crane-pick/ui/cranetab.js` (new, `window.CranePickCraneTab`): the Crane output tab after Summary, before Picks (Plan · Summary · Crane ·
  Picks …: the crane is what every lift tab below it uses; Summary stays the first table after the map): picker (crane / setup), lift and point
  (pick / set / governing; a girder lift: first step, last step, the crane's governing step), zone chart (zoned groups); 1. plan (crane frame,
  carrier front up, to scale: carrier / carbody, tracks (length, gauge, shoe) or outrigger beams at the chart's spread and floats, rotation
  centre, boom-foot pin, tail-swing circle, counterweight CG on the boom line, heading arrow with the grid azimuth, zone-sector rays where the
  group has zone charts); 2. side elevation along the boom (pad, counterweight bottom / top and tail radius, h_f, e, R, boom L and θ (chart or
  geometry), tip el., head allowance, block, rigging, load, W, hook reach margin); 3. the load chart (every rated cell a marker, each tabulated
  boom length as the lookup reads it (thin steps), the boom in use bold, capacity × each threshold dashed (caution / critical / limit, tandem
  limit when a tandem uses the setup), the operating points of every pick (P / S / G) and every tandem step, coloured by status; rating basis
  and source document / revision / preliminary beside it); 4. weights and CGs of C4 (arrows at their CG radii projected on the boom line at the
  governing slew, value and source; estimate mode: Q = G + W_cw over the rest box; the largest float / track loads); 5. the input table (value,
  unit, source, used in, links to the worked steps: Picks tab details, Ground tab, Girder lifts, Cranes / Lifts tabs). Live: redrawn per drag
  frame while shown. View state in `crane.ui.crn` (existing per-browser key).
- `ui/cranes.js` Report §Cranes: each crane's subsection appends `CranePickCraneTab.reportItems(P, craneId)` (per setup used by a lift: plan,
  elevation at the governing point, chart, weights, input table). Drawings: `CranePickDrawSet.addSheets` → a sheet "CRANE: <setup>" per setup
  used by a lift (plan, elevation, chart (not to scale), input table; C7 sheet frame).
- `index.html`: two scripts, CSS (`.crn*`), header comment, footer v0.9. Tests: `tests/engine/crane-fig.test.mjs` (new), `tests/smoke/crane-cranetab.mjs`
  (new); `crane-shell.mjs`, `crane-picks.mjs` (output tabs + Crane), `crane-drawings.mjs` (10 sheets: + crane-u0 / u1 / u2).
### Provenance added to the engines (CLAUDE.md §4: no value changed)
- `engine/cranes.js` `planDims`: new field `src` (`{ 'tail' | 'boomFoot' | 'body.front' | 'body.rear' | 'body.width' | 'outr.xFront' | 'outr.xRear' |
  'outr.spreads.<k>' | 'outr.float' | 'crawler.length' | 'crawler.gauge' | 'crawler.shoe': { from: 'file' | 'derived' | 'assumed' | 'entered', key,
  page, note } }`), recorded where each value is set; helpers `firstAt`, `dpage`; exports `dval`, `dpage`. Every value expression is as before.
- `engine/elev.js` `geomOf`: new field `page` (the printed page of each value read from the file); `pick(k, entered, file, dflt, why)` →
  `pick(k, entered, file, dflt, why, pg)`.
- `engine/ground.js`: `fileGross` reads the key list `GROSS_KEYS` (same list); new `fileGrossAt(c)` (its key and page).
- How checked: a script compared `planDims`, `geomOf` (without `src` / `page`) and `fileGross` of origin/main and this branch for the two fake
  cranes and the 10 private library files (each with and without `app_inputs` overrides): identical (24 cases); `node tests/engine/run.mjs crane`
  unchanged results (the 94 earlier tests pass unchanged).
### Calculations
None (CLAUDE.md §4): every number drawn is an engine value. The only arithmetic is drawing geometry, and for a single pick's governing point
on the swing the elevation values engine/elev.js forms there itself (z_tip = tipAt(R), z_bk = z_tr + H + h_r + h_bk (elev.js swing.zBk),
m = z_tip − H_hd − z_bk, as elev.js's travel check). The chart's step lines are `CranePickCranes.lookup` sampled at the tabulated radii and
4 points in each interval (the rule applied, incl. the lesser-of-adjacent-lengths and the optional interpolation).
**Check cases** (`tests/engine/crane-fig.test.mjs`, fake crane): plan: tail 15.00 ft [file p.1], spread (full) 24.00 [file p.1], x_F = x_R 12.00,
carrier front 26.00 [file p.1 (derived)], rear 14.00, width 10.00, float 2.00, r_cw 10.00 [entered]; elevation at the pick (C3-1): R 30.00,
θ 61° (chart), z_tip = 100 + 8 + 60 sin 61° = 160.4772, W 22,000 lb, head allowance 0 [ASSUMED (default)] (amber); chart: 23 rated cells,
step at L 60: 39,000 lb for 20 < R ≤ 30; operating points 22,000 / 39,000 = 56.41 % (P), 22,000 / 58,000 = 37.93 % (S); tandem crane 1: one point
per step (50), governing step 0: 88.89 %, thresholds caution 75 / limit 100 / tandem 75; weights (C4 case A): V 118,000 lb, FL 41,083.33 lb; crawler
fake crane: boom foot, heights, head allowance, boom width assumed; Crane sheets inside their borders, DXF valid.
### Saved data (§5)
None in the project; `crane.ui` gains `crn` (per-browser view state; existing key).
### Decisions (pending engineer review)
- Tab position: after Summary, before Picks (reason above).
- Thresholds equal to the defaults are labelled "project setting (= default)" (not amber): they are project inputs, not crane data.
- "Not given" values (e.g. weights not entered) are highlighted like assumed ones.
- Float / shoe size: the drawn size (footprint: file, else 2 ft / 3 ft) and the size the bearing calculation uses (entered float / shoe size,
  else the file's, else 2 ft / 3 ft) are both listed when they differ.
- The chart graphic shows the zone chart used at the chosen point (a selector for the others); points rated on another zone chart are counted.
- Tandem steps: every step a small dot; only the governing step labelled. Chart columns: with more than 6 boom lengths only the boom in use, the
  shortest and the longest are named.
- Crane sheet: one per setup used by a lift; the elevation at the governing point of its first lift; the input table without "used in" (on the
  tab and in the Report); a tall tandem elevation can push the sheet to 1" = 20'-0".
- Engineer instruction 2026-11-16 (speed): one PR, lighter checks.
### How verified
`node tests/check-syntax.mjs`; `node tests/engine/run.mjs crane` (12 files, 99 tests, 0 failed; 5 new); `node tests/smoke/crane-cranetab.mjs`
(6 checks: tab order; single-pick crane labels = engine (R, tip, margin, %, front float), sources, amber assumed values, table and its links;
picker → tandem crane: 50 operating points, governing 88.9 %, tandem-limit curve, point selector; a pick moved live with the tab shown
(R 30 → 40 ft, C 28,000 lb, 78.6 % mid-drag), one undo step; Report §Cranes figures (12), no unresolved keys / NaN; Drawings: 3 Crane sheets;
390 px; 0 console errors), `crane-shell` (11), `crane-picks` (5), `crane-drawings` (5), `crane-library` (9). Screenshots (fake crane; real-crane
shots local only, not committed): scratchpad `crane/cranetab-*.png`.

## 2026-11-17 — Manual output tab (how to use the app; filter, print, optional Report appendix)
PR #1619: https://github.com/mlococo88/All-Structural/pull/1619
Engineer request 2026-11-17: "We should also add a manual or a tab that explains how to use the app." Built like the suite's manuals (Spread
Footing "User Manual", Timber "Method & Manual"): the text lives in the app's files, the tab has a filter box and prints on its own, and the
Report takes it as an optional appendix (as Spread Footing's "Include this manual" box; off by default).
### What the user sees
Output tab **Manual** (after Drawings, before Report): a filter box ("n of 27 topics"; every word typed must be in the topic; matches marked;
Esc clears), **Print manual** (prints the whole manual alone), **Include this manual in the Report (appendix)**, part buttons, then 7 parts:
1. Quick start (ten steps: new project → zone → base map / plan sheet → Align to map → site items → Cloud sync token for the private library →
   load the library / add a crane → place crane, pick, set → read the results → ground, Report, Drawings, save); 2. Workflows (single pick,
   tandem girder lift, trucking route, terrain, plan sheets; a "coming" line for the aerial site-plan sheet (PNG + world file), not on main
   when this was written); 3. What each tab does (every input and output tab, incl. C9's Crane tab); 4. Methods and limits (chart lookup rule,
   thresholds / tandem limit, 3D clearances and OSHA Tables A / T with "verify against the current eCFR", outrigger loads entered vs estimate,
   mats, Boussinesq, off-tracking, terrain, the ASSUMED defaults table with where to replace each); 5. Crane data (private Structural_References,
   crane-charts; terms; pasting a chart; the in-cab chart for the serial number governs; never in a public repository + the sync warning);
   6. Troubleshooting (GitHub "Not found": fine-grained token with Structural_References and Contents, classic `repo`; tiles / OSM from file://;
   USGS errors; sheet images per browser; full storage); 7. Keyboard and mouse.
Every link ([[in:/out:/rpt:/man: …]] in the text) opens the tab and brings the card (heading or element id) or the Report section (shared/report.js
`jump`) into view with a brief outline; a Report section not in the report yet gives a notice. The Project tab's stale "Coming next: …" line is
replaced by a link to the Manual.
### Where
- `apps/crane-pick/ui/manual.js` (new, `window.CranePickManual`: `PARTS`, `links`, `topics`, `go`, `filter`, `text`): the content, the tab, the
  links, the print, the Report appendix (`CranePickReport.add`: section id / key `manual`, "Appendix: User manual"; only while ticked).
- `apps/crane-pick/index.html`: loads `ui/manual.js` last. Before: `'ui/terrain.js'         // C8: …` (last entry); after: `'ui/terrain.js',        // C8: …`
  then `'ui/manual.js'          // Manual output tab (2026-11-17) …`.
- `apps/crane-pick/report/builders.js`: `ORDER` before `[… 'elev', 'v3']`, after `[… 'elev', 'v3', 'manual']` (the appendix last); after the C7
  §1 / §2 link clean-up, new: in the `manual` section a note's " ([[key]])" is removed when that key is not in this report (an empty project
  has no §Lifts …), so the appendix never leaves an unresolved § reference.
- `apps/crane-pick/ui/report.js` `onGoto`: before `if (k === 'item' && …) …select(id, true); else A.showOTab(k);`, after `… else if (k === 'in')
  A.showITab(id); else A.showOTab(k);` (a `[[tab:in:<id>|…]]` link in the Report opens an input tab).
- `apps/crane-pick/ui/project.js`: About text "Coming next: the trucking route (C6), lift plan sheets, DXF and the multi-lift Report (C7)." →
  "How to use the app: the Manual tab (…)" with a link (`data-goman`).
- Tests: `tests/smoke/crane-manual.mjs` (new); `crane-shell.mjs`, `crane-picks.mjs`, `crane-cranetab.mjs` (output-tab lists + Manual).
### Calculations
None (CLAUDE.md §4): no formula, factor, unit or code reference changed. The Methods part summarises the existing methods (as in this log, C1–C9)
and links to the Report section where each is worked (CLAUDE.md §6).
### Saved data (§5)
No new key; `crane.ui` (existing per-browser view key) gains `manRpt` (true = the appendix is in the Report). Project format unchanged.
### Decisions (pending engineer review)
- The appendix choice is per browser (`crane.ui.manRpt`), not saved with the project (Spread Footing keeps its box in the project): the project
  format stays unchanged. Off by default.
- In the appendix, input-tab and output-tab links are Report tab links; links to Report sections print as "see §x.y"; manual-to-manual links print
  as plain text.
- Fine-grained token advice: one token for both repositories (sync writes the projects repository, the library is read), Contents: Read and
  write; a classic token needs `repo` (the Cloud sync dialog asks for a fine-grained token; `shared/github-sync.js` accepts either form).
- The OSHA values are quoted as the app uses them, with "verify against the current eCFR" (as C1 / C6 recorded).
- Lighter checks per the engineer's speed rule (below).
### Open items (not changed here)
- The Picks tab's note still says "Clearances: plan only (heights in C3)" (`ui/picks.js`); 3D clearances exist since C3-2. UI text only.
### How verified
`node tests/smoke/crane-manual.mjs` (8 checks: the tab before Report, 7 parts, 88 links each naming an existing tab; a populated project (fake
crane: pick, tandem lift, route, power line, buried utility, plan sheet, mocked terrain source): every link resolves to its tab and card /
element / Report section, spot checks (card outlined, `<details>` opened, Report scrolled to §Lifts › Basis); 35 button labels the manual quotes
are on the page and in the text; filter ("token", "fine-grained repo" → the GitHub topic only, nonsense → message, Esc, a man: link clears it);
Print manual (whole manual, filter restored, no stale restore); Report appendix off by default / last when ticked, no unresolved or duplicate
keys, no NaN, its tab links open the input tab, empty project clean; 390 px no sideways scroll and a link brings the input card into view;
0 console errors); `crane-shell` (11), `crane-picks` (5), `crane-cranetab` (6), `crane-drawings` (5); `node tests/engine/run.mjs crane`
(13 files, 105 passed); `node tests/check-syntax.mjs`. Screenshots: scratchpad `crane/manual-*.png` (1280, 390, filter, methods, report).

## 2026-11-17 — Crane plan symbol (map, sheets, DXF, Crane tab) and the aerial site plan (engineer requests A and B)
PR #1620: https://github.com/mlococo88/All-Structural/pull/1620
### What changed
- `apps/crane-pick/engine/cranegfx.js` (new, `window.CranePickCraneGfx`, no DOM): ONE plan symbol of a crane for every renderer. `dims(crane)`
  (with `from` / `assumed`), `symbol(crane, setup, { hook | slew + R, load {L, W} | loadPolys, detail, labels })`, `draw(sym, out)`, `svg()`,
  `GROUPS` (DXF layers CRANE-CARRIER, CRANE-OUTRIGGER, CRANE-FLOAT, CRANE-UPPER, CRANE-CWT, CRANE-BOOM, CRANE-HOOK, CRANE-LOAD, CRANE,
  CRANE-TEXT). Engine geometry reused unchanged: carrier / carbody, tracks, outrigger beams, floats = `CranePickLift.footprint`; tail radius =
  `planDims().tail`; boom-foot offset = `geomOf().footE`; tip over the hook at R. Schematic parts from the file or a stated assumption: axles
  (count from type / length), tyres, carrier cab, beam width 1.5 ft, tumbler radius / centres, shoe pitch, upperworks width (`upper_width`),
  counterweight width (`upper_width_over_counterweight`) and depth (0.22 R_t, min 2.5 ft) with its rear corners ON the tail-swing circle
  (a_rear = −√(R_t² − (w_cw/2)²)), operator cab (left, 3.5 × 7.5 ft), boom width (Heights-tab boom width if entered, else 3 ft telescopic /
  6 ft lattice), 5 telescopic sections tapering to 55 %, lattice lacing, head sheaves, hook block 1.4 × 1.8 ft, load L along the boom.
  Optional overrides in `crane.app_inputs.gfx` (boomType, axles, tyreD, tyreW, beamW, tumblerR, shoePitch, upperW, cwW, cwD, upperFront,
  cabSide, boomW, sections) — read only; no editor added.
- `ui/place.js` (map): the footprint layers stay (clickable; what the checks use); `makeSym` / `placeSym` / `symGeo` add one multipolygon +
  one multipolyline per group, turned to the setup's selected (else first) pick; updated on every drag frame of the setup or its pick and on
  `zoomend`; "simple" detail (no wheels' detail / lacing / shoes) when the tail radius is under 40 screen px.
- `ui/drawset.js`: `setupLayer` draws the symbol (layers above) with `{ hook, load }`; lift plans: at the pick; tandem plans: each crane at its
  governing hook; ground sheet: the setup's first pick. Slew / heading labels ("SLEW +45 DEG FROM FRONT, R 30.0 FT"). New `aerialPlan`,
  `aerialSheet`, `siteWindow`, `buildView`; `build(P, ctx, { aerial: true })` adds "SITE PLAN - AERIAL" (whole site, after the general notes)
  and "SITE PLAN - AERIAL: <lift>" after each lift plan; each such sheet record carries `aerial = { e (frame entity), w (window), h }`.
  Without `opt.aerial` the set is unchanged.
- `ui/aerial.js` (new, `window.CranePickAerial`): tiles → one image per sheet window (see the header: zoom choice, ≤ 64 tiles, ≤ 3,000 px,
  crossOrigin 'anonymous', one affine fit with its residual reported), `inject` (image + status note into the sheet SVG), world files
  (`worldFile`, `pgw`: DXF inches and State Plane native unit), downloads. In-memory cache only.
- `ui/drawings.js`: "Aerial site-plan sheets" checkbox (`crane.ui.dwg.aerial`, default on), the imagery in the preview and the print (the
  print waits up to 25 s for loading images), "Download aerial image (PNG + world file)", "World file in State Plane coordinates", the
  imagery note; Report §Site plan (aerial) (figure + note); the Plan tab's ⎙ "Print plan view" (Leaflet control; one 11 × 17 sheet of the
  current map view through `buildView`).
- `ui/cranefig.js` `plan(m)` (Crane tab, coordinator request): the footprint primitives replaced by the shared symbol (classes carrier,
  outrigger, upper, cwt, boom, hook, load → DXF CRANE-*), the boom drawn in full when R ≤ 1.4 × the figure span, else the upperworks turned
  and the existing cut boom line; dimension labels and source flags unchanged.
- `ui/cranes.js`: crane card and Report §Cranes list the symbol's assumptions. `report/builders.js`: ORDER + 'aerial'. `index.html`: the two
  scripts. `ui/manual.js`: "Coming: the site-plan sheet" → "Crane symbols and the aerial site plan"; Drawings topic. `ui/picks.js`: the stale
  note "Clearances: plan only (heights in C3)" → plan and 3D (C3-2) (the open item of the Manual entry above).
- Tests: `tests/engine/crane-gfx.test.mjs` (new), `crane-dwg.test.mjs` (+ symbol layers, aerial sheets), `crane-fig.test.mjs` (+ symbol in
  the Crane plan); `tests/smoke/crane-aerial.mjs` (new); `crane-drawings.mjs` (aerial off in its seed; + Report section, § shift);
  `tests/lib.mjs` mock tiles answer with `Access-Control-Allow-Origin: *`.
### Anchors (re-apply by hand)
- `ui/drawset.js setupLayer`: before `if (f.body) drawPoly(D, V, lC, f.body, true); f.tracks.forEach(...); f.beams.forEach(...); f.floatC.forEach(q => drawCircle(D, V, lF, q, q.r));`
  after `CG.draw(CG.symbol(c.def, u, { hook: o.hook, load: o.load, loadPolys: o.loadPolys, labels: true }), { poly → drawPoly(D, V, layer(GROUPS[g]), …), circle → drawCircle, text → D.text(...) })`
  (the old lines kept as the fallback when `CranePickCraneGfx` is absent).
- `ui/drawset.js pickPlan`: `setupLayer(D, V, P, u)` → `setupLayer(D, V, P, u, { hook: k.pick, load: loadOf(k) })`.
- `ui/place.js makeSetup`: after the `g.front` line, `g.sym = makeSym(u, add, col);`; `placeSetup`: after `g.front.setLatLngs(...)`, `placeSym(u, g.sym);`; `livePick`: `+ if (g) placeSym(u, g.sym);`.
### Calculations
None (CLAUDE.md §4): no formula, factor, unit or code reference changed; no check reads the symbol or the image. How checked: every crane
engine test unchanged and passing (111); the lift-plan sheet scale with and without the symbol compared (1/8" = 1'-0" both); the
Summary / Picks / Drawings smoke values unchanged.
### Check cases (hand)
- Wheeled fake AT, centre (500, 2,000), heading 30°, full spread 24 ft, beams 12 / 12 ft, float 2 ft: front-left float centre
  (500 + 12 sin 30° − 12 cos 30°, 2,000 + 12 cos 30° + 12 sin 30°) = (495.608, 2,016.392), r = 1.000 (= the engine footprint). Hook 30 ft at
  azimuth 75°: slew +45° from the front, tip = hook, foot 2 ft ahead = (501.932, 2,000.518); counterweight width = upperworks width =
  carrier width 10 − 1 = 9 ft (assumed): rear face at a = −√(15² − 4.5²) = −14.309 ft, its rear corners at |p − c| = 15.000 = R_t.
- World file: window E 1,000 … 1,300, N 2,000 … 2,200 ft, 600 × 400 px → s = 0.5 ft/px; grid: A 0.5, D 0, B 0, E −0.5, C 1,000.25,
  F 2,199.75; DXF (frame lower-left (40, 30) in, 12 units/ft): A 6, E −6, C 43, F 30 + 2,400 − 3 = 2,427.
- Tile zoom at 42° N: res(z) = 156,543.03 cos 42° / 2^z m: z 18 = 0.444 m, z 17 = 0.888 m; an image of 2 ft/px (0.610 m) → z 18.
### Saved data (§5)
No new key, no project-format change. `crane.ui` (existing per-browser view key) gains `dwg.aerial` (false = no aerial sheets). The images
are not stored (memory only). `crane.app_inputs.gfx` overrides are read if present; nothing writes them.
### Decisions (pending engineer review)
- Aerial sheets: one for the whole site AND one per lift (the site sheet shows how lifts, routes and power lines relate; the per-lift sheet is
  at the lift plan's own window and scale, so the ground under the floats / mats is readable). Default on; a checkbox turns them off.
- Imagery placed by one affine fit per image (three window corners, grid → lat/long by proj4 → Web Mercator); the residual at the fourth
  corner and the centre is shown (0.002 ft in the smoke's site). Image ≤ 3,000 px, ≤ 64 tiles, 150 dpi at full size, not finer than zoom 19.
- The .pgw that matches the PNG's name is in the DXF's coordinates (inches, as placed on that sheet), not in grid feet: the DXF itself is
  sheets side by side in inches, so this is what lands the image under the plan in CAD. The grid version (State Plane native unit) is a
  second download, to rename for GIS / civil files.
- The symbol on the map follows the selected (else first) single pick of the setup; a setup used only in a girder lift shows the upperworks
  over the carrier front, no boom (the girder-lift layer draws its own booms).
- No jib drawn: the crane files have main-boom configurations only.
- Load L × W drawn with L along the boom (its orientation is not an input; the clearance check uses the enclosing cylinder).
- Map hides the symbol's detail below 40 px tail radius; lacing and shoes only at "full" detail.
- Attribution text on every aerial sheet / figure: "Tiles (c) Esri - Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community"
  (ASCII for R12) + "IMAGERY DATE VARIES; NOT A SURVEY".
- Lighter checks per the engineer's speed rule.
### How verified
`node tests/smoke/crane-aerial.mjs` (5 checks: map symbol with CW corners on R_t = 15.000 ft, lattice chords, the upperworks following a
mouse-dragged pick at ~17 ms per move, simple detail at zoom 15; Drawings aerial sheets with the image (mocked striped tiles with CORS) and the
attribution, PNG + .pgw = the sheet frame in the DXF, State Plane .pgw, DXF valid with the CRANE-* layers, print with the image; offline
(tiles refused) "AERIAL NOT AVAILABLE - PRINTED WITHOUT BACKGROUND" and still prints; Print plan view; Report figure and notes; 390 px; 0
console errors); `crane-drawings` (5), `crane-cranetab` (6), `crane-place` (9), `crane-picks` (5), `crane-manual` (8);
`node tests/engine/run.mjs crane` (14 files, 111 passed); `node tests/check-syntax.mjs`. Screenshots: scratchpad `crane/accurate-*.png`.

## 2026-11-17 — Route: Snap to road (OpenStreetMap) and the fitted alignment (tangents + circular curves) (engineer feedback)
PR #1621: https://github.com/mlococo88/All-Structural/pull/1621
Engineer (2026-11-17): "I have to make many clicks to follow the curve of the road and each one is modeled as a turn which isn't really
true. Can I simply select the road and the app can pull out info like radius of curves and such?"
### Where
- `apps/crane-pick/engine/align.js` (new, `window.CranePickAlign`, no DOM): Douglas–Peucker `simplify`, `resample`, total-least-squares
  `fitLine`, `fitCircle` (Kåsa + Gauss–Newton), `fitRadius` (the arc tangent to both tangents, least squares), `runs` (heading-change
  rate), `fit(pts, opt)` -> `al` (PIs, radius / kind / fit per PI), `deviation`, `offset` (right-hand lane), `sta` (12+34.56).
- `apps/crane-pick/engine/osm.js` (new, `window.CranePickOSM`, no DOM, no fetch): the Overpass query (drivable `highway=*` ways, `out geom`),
  `graph` (nodes by OSM node id, edges along each way), `snap`, `dijkstra` (binary heap), `route` (start / via / end: virtual nodes on
  the snapped edges, the path, road names along it, one-way roads travelled against their direction), `ATTR`, `NOT_SURVEY`.
- `apps/crane-pick/ui/road.js` (new, `window.CranePickRoadUI`): Route tab buttons **Snap to road (OpenStreetMap)** (clicks, Enter /
  Finish -> fetch or cache -> route) and **Trace** (pointer drag on the map, map panning off while tracing); the per-browser cache
  (IndexedDB `crane.osm.v1`, store `roads`, keyed by the query box; a cached box containing the new one is reused); the offline message.
- `engine/route.js`: `fitted(r)`, `pathAl(r)` (method 1b) — `path(r)` calls it first for `mode: 'fit'` and is otherwise unchanged
  (anchor `function path(r) {`: one added line `if (fitted(r)) return pathAl(r);`); `turnsOf`: fitted curves get their name ("Curve 1",
  "Intersection turn 2"), the PI number, and three steps first (radius fitted, arc length L = rΔ, tangent T with PC / PI / PT stations);
  legacy labels and flags unchanged (`nm = t.lbl || \`Turn ${k + 1}\``); `alignOf` (deviation, smallest radius, OSM flags) added to
  `evaluate` only for fitted routes (`res.align`; a legacy result has no new key).
- `engine/model.js`: `normRouteFit` — `mode`, `al`, `src`, `lane` kept only when present (an old route gains no field).
- `ui/route.js`: new routes (clicks) are fitted; the route card's **Alignment** block (Curves: Fitted alignment / Each vertex is a turn
  (legacy); the line's source, road names, attribution; lane offset (OSM); summary; curve table with kind and radius inputs; Add
  intersection turn; Refit from the line; Fit settings); map: the raw line (grey dashed), the tangents, PI handles, radius handles, "+"
  handles (add an intersection turn), labels "C1 R 300 · OT 3.3 ft"; Leaflet attribution "Roads: © OpenStreetMap contributors (ODbL),
  from OpenStreetMap — not survey" while an OSM route exists; Route output tab "Alignment (fitted)" (curve table No. / kind / R / Δ / L /
  T / PC / PI / PT stations / OT / radius source); Report §Route note + curve table + figure with the raw line; `addRoute`, `refit`.
- `ui/drawset.js`: route sheet labels of fitted curves "C1 R 300" (legacy "T1" unchanged); an OSM route's sheet carries "ROAD GEOMETRY
  FROM OPENSTREETMAP - NOT SURVEY. (C) OPENSTREETMAP CONTRIBUTORS, ODBL.".
- `ui/manual.js`: the trucking-route workflow, the Route input tab line, new topics "Fitted route alignment and OpenStreetMap roads"
  (methods) and "Snap to road (OpenStreetMap) errors" (troubleshooting), the ASSUMED defaults row.
- `index.html`: the three scripts; CSS for the radius / PI handles. Tests: `tests/engine/crane-road.test.mjs` (new),
  `tests/smoke/crane-road.mjs` (new), `tests/smoke/crane-route.mjs` (a new click route is now fitted: it checks that, then switches the
  route to legacy for the C6 checks, which are unchanged), `tests/smoke/crane-manual.mjs` (+2 quoted labels).
### Calculations (CLAUDE.md §4: new calculation; no existing formula, factor or reference changed; Decisions pending engineer review)
Legacy ("each vertex is a turn"): unchanged. **Before / after for a saved route: none** — a route without `mode` computes exactly as
on main (checked: `evaluate()` JSON identical, old vs new engine, on four routes incl. the C6 cases; Node test G pins main's numbers).
New routes: **before** every interior vertex was a curve of the route default radius (50 ft); **after** the drawn / traced / OSM line is
fitted with tangents and circular curves:
1. Douglas–Peucker simplification, tolerance 1.5 ft; resampled every h = max(1, w / 10) ft.
2. Smoothed heading θ̄(s) = direction of the chord s − w/2 → s + w/2 (w = 50 ft); κ(s) = (θ̄(s + w/2) − θ̄(s − w/2)) / w; curved where
   |κ| > 1 / R_max (5,000 ft). Same-sign runs closer than w merged; |Δ| < 3° dropped; a run whose central 90 % of heading change lies
   within 12 ft is an intersection turn (a corner), not a curve.
3. Tangents: total least squares through the line's points between curves; PI = intersection of the tangents either side; start / end
   = projections of the line's ends.
4. Curve radius: R minimising Σ d_i² from the line's points (middle of the tangent before to the middle of the one after) to the
   tangent–curve–tangent with T = R tan(|Δ|/2), R ≤ the half tangents next to it (48 log-spaced trials, then golden section). Check
   value: the free least-squares circle (Kåsa, then Gauss–Newton on |p − c| − R) through the curve's core points.
5. Path (1b): PIs + radii as in C6 method 1, except a shared tangent too short for T_i + T_i+1 scales both in proportion (legacy:
   halves); intersection turns: the entered radius, else the route default. The kinematic off-tracking / swept path (C6 method 2–3) is
   then run on this path, so a road curve is one curve with its real radius. Stations along the steer-axle path.
6. Radius handle: R = E / (sec(Δ/2) − 1), E = the distance from the PI to the handle (the curve's mid-point).
7. Max deviation: the largest distance from the line (every 2 ft) to the alignment (intersection turns measured to their PI); > 10 ft warns.
8. OSM: Dijkstra over the road graph (edge weight = grid distance, ft); one-way tags not obeyed (warning: "travels against the one-way
   direction of …"); clicks more than 150 ft from every road are refused; lane offset w/2 to the right (default lane 12 ft), mitred.
### Check cases (`tests/engine/crane-road.test.mjs`, hand-computed)
- Free circle: R 200 ft, 90° arc, σ = 0.5 ft noise, 30 seeds: every R_LS within 1 % (worst 0.43 %); exact points R = 200.000.
- T–C–T: 300 ft tangent, left R 250 ft Δ 60°, 300 ft tangent (σ 0.3): PI x = 300 + 250 tan 30° = 444.34, y 0; one curve, R within 1 %,
  L = RΔ ≈ 261.80 ft; reverse curves R 200 (40° L) / R 300 (50° R) found with their signs and radii.
- Clicks every 10° on R 150 (Δ 90°): legacy 10 turns of r 50; fitted 1 curve R 151.2 (chords inside the circle by ≤ 150 (1 − cos 5°) =
  0.57 ft).
- Corners (0,0)-(200,0)-(200,160)-(400,160): PIs on the clicks, 2 intersection turns r 50: path L = 560 − 200 + 50π = 517.08 ft; radii
  150 / 50 on the 160 ft tangent: T 150 + 50 > 160 → × 0.8: r 120 and 40 (flagged; 40 < R_min 45 stop).
- Lane offset: a left arc R 100 offset 6 ft right → 106 ft from its centre. Stations 1,234.567 → "12+34.57".
- Mocked OSM block: square 300 ft + diagonal: near A → near C = 10 + 424.26 + 10 ft along the diagonal; diagonal one-way C→A: same path,
  one "against" warning of 424.26 ft; footways ignored.
- Smoke (mocked Overpass): Main Street with a 300 ft, 60° curve (OSM nodes every 5°): one curve R 300.0, Δ 60.00°, L 314.2, T 173.2
  (= 300 tan 30°), max deviation 0.29 ft.
### Saved data (§5)
New route fields only when present: `mode` ('fit' | 'legacy'), `al`, `src`, `lane` (`normRouteFit`); a saved route without them is a
legacy route, computes as before and gains no field. New per-browser cache: IndexedDB database `crane.osm.v1` (prefixed per tool; the
OSM answers only, not project data). No localStorage key added or changed.
### Decisions (pending engineer review)
- New routes (also click routes) default to the fitted alignment; saved routes stay legacy until switched.
- Fit defaults: tolerance 1.5 ft, window 50 ft, straight over R 5,000 ft, curves under 3° ignored, corner within 12 ft; compound curves
  of one direction are fitted as one simple curve (add a PI to split); no spirals.
- Intersection turn radius default = the route default radius (50 ft), limited by the tangents ("from the corner geometry": OSM has no
  curb returns); enter the real radius.
- Drivable highway values: motorway … residential, service, track, living_street, road, *_link, construction, busway; footway, path,
  cycleway, steps, bridleway, platform, proposed, abandoned left out. One-way = warning only. Snap limit 150 ft; query box padded 600 ft
  and rounded out to 0.001°; cache never expires (fetch date shown; delete the browser's site data to refresh).
- Lane offset: right-hand lane, half the lane width (12 ft default), off by default; the OSM line is taken as the road centreline.
- Max-deviation warning at 10 ft.
- **Not verified against the live Overpass API** (overpass-api.de was blocked from this session: proxy 403). Built to the documented
  format (OSM wiki "Overpass API": POST `data=`, `out geom` gives each way `nodes` and `geometry`; CORS handled by the server); the
  engineer to press "Snap to road" once on file:// and once on GitHub Pages.
### How verified
`node tests/engine/run.mjs crane` (15 files, 119 passed; crane-road 8 incl. KaTeX of the new steps); `node tests/check-syntax.mjs`;
`node tests/smoke/crane-road.mjs` (8 checks: snap between two clicks follows the mocked road, curve table R 300 / 60°, attribution on
card / map / flags, radius typed → off-tracking 3.35 → 7.77 ft, Refit, radius-handle and PI drags with one undo step each; second snap:
intersection turn + one-way warning from the cache (1 request in all); Trace of a 200 ft quarter circle → one curve R 199.3; offline
message and click drawing still works; legacy saved route = engine legacy, card "legacy"; Route tab / Report / DXF with curve table and
attribution; 390 px; 0 console errors); `crane-route` (5), `crane-manual` (8), `crane-drawings` (5), `crane-terrain` (7), `crane-shell`
(11). Legacy equivalence: old vs new `engine/route.js` + `model.js`, `evaluate()` JSON identical on 4 routes. Screenshots: scratchpad
`crane/road-*.png`.

## 2026-11-17 — QA walkthrough fixes 1: "Load not entered" flag; Drawings index Report links (PR #1622)
Found by the QA walkthrough of a real project (local only; no project data in this repo): its pick has no load entered, and every tab
showed "0.0 %, within the chart" with no flag; the Drawings sheet index showed "Report plan (aerial)§6".
### Fix 1 — `ui/place.js` `evalPick0()` (anchor: `// C8: crane levelness on the preliminary terrain`)
Before: `... ev.flags = ev.flags.concat(ev.level.flags || []); }` then `return ev;`
After (inserted before `return ev;`):
```js
if (!(typeof k.load === 'number' && k.load > 0)) ev.flags.unshift({ level: 'warn', text: `Load not entered: W = ${ev.W.toLocaleString('en-US')} lb (rigging, hook block and other deductions only), so the % of chart and the float / track loads are for an empty hook. Enter the load on the Lifts tab.` });
```
No calculation changes (§4): W, C, % of chart, class and the ground loads are computed exactly as before; one flag is added (the live
card, the Picks tab flag dots, Summary / Report / cover-sheet flag counts: one more "check").
Check case: FAKECO wheeled crane, boom 60, pick at 30 ft, load not entered, rigging 1,000 + hook 1,000 lb: W = 2,000 lb, C = 39,000 lb,
% = 2,000 / 39,000 = 5.1 % (unchanged) + flag "Load not entered: W = 2,000 lb"; load 20,000 lb entered: W = 22,000 lb, 56.4 %, no flag.
### Fix 2 — `ui/drawings.js` sheet index link label (anchor: `const link = w => w[0] === 'rpt'`)
Before: `esc(w[2].replace(/§\S*/, '') + (ref(w[1]) || '§'))` — removed only the first word after "§": "Report §Site plan (aerial)" became
"Report plan (aerial)§6", "Report §Tandem lifts (load share)" became "Report lifts (load share)§8".
After: `esc(w[2].replace(/§.*$/, '') + (ref(w[1]) || '§'))` — "Report §6". Labels "Report §Route" etc. unchanged ("Report §10.1").
### Decisions (pending engineer review)
- "Load not entered" is a check (amber) flag, not a stop; it fires when the load is blank or ≤ 0 (rigging / hook alone are not a load).
### How verified
`node tests/check-syntax.mjs`; `node tests/engine/run.mjs crane` (15 files, 119 passed); smokes `crane-place` (9), `crane-picks` (5),
`crane-drawings` (5); new `tests/smoke/crane-qa.mjs` (3: the flag on card / Picks / Summary and gone once the load is entered, % = W / C
unchanged; index labels "Report §n"; 0 console errors).

## 2026-11-17 — QA walkthrough fixes 2: plan sheet placement vs its alignment (PR #1623)
Found by the QA walkthrough: a sheet aligned to the map and then moved, rotated or reloaded at another size kept basis "aligned". The Site
tab and Report §Plan sheets showed the current placement and, below it, "Align to map" steps giving a different scale and rotation,
with nothing saying they disagree.
### Fix 1 — `ui/sheets.js` `onFile()` reload at a different size (anchor: `if (s.cal) { s.cal.p1 = sc(s.cal.p1);`)
Before: the calibration and georeference sheet points were rescaled (× k = new width / old width), the alignment points were not.
After: appended `if (s.align) { s.align.p1 = sc(s.align.p1); s.align.p2 = sc(s.align.p2); }`. This is not a calculation change. The
recorded alignment keeps describing the same ground points. Check: the image reloaded at 2 × the width means the points double, so
d_px doubles and s = L_m / d_px halves, which equals the placement's s / 2 after the reload.
### Fix 2 — `ui/sheets.js` new `alignDrift(s)` / `driftText()` (after `refScale()`), shown in `alCard()`, the Site-tab section and the
Report items
`alignDrift` re-solves the recorded alignment (`G.align2`, and with keep = 'ref' the same `rescaleAbout` as `alSolve`). It compares where
that placement and the current `s.place` put the sheet points A and B. Over 0.10 ft in either gives a warning: "The placement no longer
matches the alignment: … (A is now x ft and B y ft from where the alignment put them) … Align the sheet again …". Nothing computed
changes. The saved data is unchanged (§5).
Check case (smoke): sheet 1000 × 600 px, A (100, 100) → A′ (1000, 3000), B (900, 500) → B′ (1080, 2960). s = 89.443 / 894.43 = 0.1 ft/px.
Untouched gives no warning. Rotated +2° about the centre (500, 300): A and B are 447.21 px × 0.1 = 44.72 ft from it. Each moves
2 × 44.72 × sin 1° = 1.561 ft. The app gives 1.561 / 1.561 and shows the warning.
### Decisions (pending engineer review)
- Tolerance 0.10 ft. The touch alignment in `crane-align` lands within 0.025 ft, so no false warning.
- Moving by hand stays allowed (the sheet is unlocked after Done, as before); only a warning is added. Georeferenced sheets moved by hand
  are not checked (needs the zone unit conversion).
### How verified
`node tests/check-syntax.mjs`; `node tests/engine/run.mjs crane` (119 passed); smokes `crane-align` (5), `crane-sheets` (8),
`tests/smoke/crane-qa.mjs` (4, new step 3).

## 2026-11-17 — Route: girder length drives the hauler geometry, height stack-up, the vehicle and load drawn to scale (engineer requests; QA items)
PR #1625: https://github.com/mlococo88/All-Structural/pull/1625
Engineer (2026-11-17): "wouldn't the route analysis need the girder length?"; "where is the truck height entered?"; "a Route output section
with a to-scale graphic of the truck carrying the girder".
### Where
- `apps/crane-pick/engine/route.js`:
  - `VDEF` + `cab: 8`; `LDEF` + `fF: 2, hB: 0`; `OH_REAR = 10` (anchor `const VDEF = {`).
  - `vehOf(r, P)` (was `vehOf(r)`; callers in ui/route.js, ui/drawset.js, engine/terrain.js now pass P): `v.hV`, `v.L2c`, `v.xMax`;
    `v.L2src` = `'load'` only for dolly / jeep with `veh.L2src === 'load'`, else `'entered'` / `'default'`; with `'load'`:
    `v.L2 = l.L - l.fF - l.r` (`from.L2 = 'load'`, `v.L2calc`). `simulate`: a non-positive derived L2 gives its own message.
  - `loadOf`: `l.dflt` (L, W, B, h not entered); `l.from` 'entered / default' then.
  - `overhead()`: before `Htop = v.hDeck + l.h`; after `LT = v.hDeck + hB + l.h`, `Htop = hV != null ? max(hV, LT) : LT` (Htop = the
    height used in the checks); steps `Htop` (h_deck + h_B + h_load) and `H` (max, only with a vehicle height); clearance / d_v use Htop;
    result + `LT, hB, hV`; each list item + `LT`.
  - new `geometry(r, P, idp)` (method 10, header comment) → `res.geo` in `evaluate` (its flags join `res.flags`).
  - `turnsOf` (QA): the OT step label states the search window and, when it runs into the next curve, that the value can include its
    off-tracking (conservative); `otWin`, `otOver` added. Values unchanged.
  - Tangent steps (QA): eq `r \tan\frac{|\Delta|}{2}` → `r \tan(|\Delta|/2)`, sub likewise (plain text read "r tan (|Δ|)/2").
- `apps/crane-pick/engine/truckgfx.js` (new, `window.CranePickTruckGfx`, no DOM): `model`, `plan(m, pose)`, `side(m)`, `svg`, `dxf`,
  `dxfScale` — the one drawing of the vehicle carrying its load (map vehicle, Route tab, Report, drawing sheet).
- `apps/crane-pick/engine/model.js`: `normRoute` keeps `veh.cab, hV, L2c, xMax, L2src`, `load.fF, hB` only when present; new
  `normRouteSet` / `P.routeSet = { ohRear }`.
- `apps/crane-pick/ui/route.js`: route card — "Body wheelbase L2: from the load length / entered" (dolly, jeep), inputs back of cab,
  vehicle height, stretch closed L2 / largest extension, front overhang a_F, blocking, Rear overhang limit (project); the geometry box
  (#rtGeo: L2 worked, deck vs load, overhangs, cab reach, overall size, geometry flags) and the line "Height of the load top above the
  road = deck + blocking + load" (#rtHeight); the map vehicle drawn by `truckgfx.plan` at the route pose (outlines, tyres, axles, cab
  back, CG); Route tab "Vehicle and load" (plan + side SVG to scale, table, worked steps `rt-<id>-geo`); overhead column "Top checked";
  Report §Route: the two figures, the geometry steps, load row with blocking / load top / vehicle; "DEFAULT" marks on the load (QA);
  new routes get `veh.L2src = 'load'` (unless copying a vehicle with an entered L2).
- `apps/crane-pick/ui/drawset.js`: new sheet `routeveh-<i>` "TRUCKING ROUTE: <name> - VEHICLE AND LOAD" right after each route sheet
  (plan + side at 1 ft = 12 units, scale bar, geometry table, notes); the route sheet's LOAD row + blocking / top and a note pointing to it.
- `apps/crane-pick/ui/manual.js`: the trucking-route workflow (2 paragraphs), the Route output line, new methods topic "Vehicle and
  load geometry, height stack-up", the ASSUMED defaults row. `index.html`: the script, the comment, `.tgWrap` CSS.
- Tests: `tests/engine/crane-truck.test.mjs` (new, 6), `tests/smoke/crane-truck.mjs` (new, 6), `tests/smoke/crane-drawings.mjs` (sheet list
  + `routeveh-0`: 11 sheets on D, 12 on B (the cover index takes a second B sheet)).
### Calculations (CLAUDE.md §4: new calculations; the C6 formulas, factors and references unchanged)
- **L2 from the load** (dolly / jeep, `L2src: 'load'`): before L2 = the entered value (default 40 ft); after L2 = L − a_F − r. Check:
  L 120, a_F 3, r 5 → 112 ft; f = 3 = a_F; load 90,000 lb, CG 60: x_L 57, R_b 45,803.57, rear dolly 57,803.57, R_H 44,196.43,
  drive 49,986.61, steer 14,209.82, gross 122,000 lb. Steady OT at R 150 (L1 20, e 1): R_T 148.6607, R_K 148.6641, R_D 97.7599,
  OT 52.2401 ft; girder 100 ft → L2 92 → R_D 116.7776, OT 33.2224 ft.
- **Deck fit** (semi / stretch): L_deck = dF + L2 + dR; o_F = f − dF; o_R = r − dR (info flag when > 0). Check: L2 40, dF 3, dR 4 → 47;
  girder 60, r 6 → f 14, o_F 11, o_R 2. Stretch: L2 < closed, or > closed + extension → stop (closed 40 + 30: 75 and 35 stop, 60 OK).
- **Rear overhang** beyond the deck (r − dR) or the rear dolly (r − Ld/2) vs P.routeSet.ohRear (default 10 ft) → warn. r 16, dR 4 → 12 >
  10 warn; limit 15 → none. Dolly r 10, Ld 12 → 4 ft.
- **Front reach**: c_cab = (L1 − e) [+ (Lj − ej)] − x_cab; f ≥ c_cab → stop (warn while x_cab is the default); f > 0 and
  ρ = √(f² + (B/2)²) > c_cab → warn (corner swing). Check: c = 20 − 1 − 8 = 11; f 14 → reaches; f 8, B 8 → ρ 8.9443 clear; B 20 → ρ
  12.8062 warn; jeep (Lj 10, ej 0.5) c = 20.5.
- **Height stack-up**: before H_top = h_deck + h_load; after H_top = h_deck + h_B + h_load and the checks use H = max(h_veh, H_top) when
  h_veh is entered. With h_B = 0 and no h_veh: unchanged. Check: 5 + 0.5 + 6 = 11.5; overhead 12.0 → c 0.5 warn; h_veh 13.5 → c −1.5
  stop; power line 20 ft, sag 1 → d_v = 7.5 ft.
- **Overall** length (front-most − rear-most point, straight), width max(Wt, Wb, B), height max(h_veh, H_top). Check: default semi +
  50 ft load: front +4, rear −63 (deck) → 67 ft.
- **Legacy routes keep their numbers**: a route without `L2src` uses its L2 as before. Checked: `evaluate()` of 5 routes (semi, jeep +
  girder lift, dolly, stretch, fitted dolly) on main's route.js / model.js vs this branch — every number identical incl. every step value
  (JSON compare, new keys removed: geo, LT / hB / hV, l.fF / hB / dflt, otWin / otOver, the geo / load flags); `crane-road` G (main's
  per-turn values) and C6 tests unchanged and green.
### Saved data (§5)
New optional fields only, kept only when present: `route.veh.{cab, hV, L2c, xMax, L2src}`, `route.load.{fF, hB}`; new project field
`routeSet: { ohRear }` (normalize gives `{ ohRear: null }`). No storage key added or changed.
### Decisions (pending engineer review)
- Rear-overhang limit default 10 ft as a project input (Route card) — **not a state limit**; the flag says "check the permit's overhang,
  flagging and lighting requirements". Rear overhang measured beyond the deck rear (semi / stretch) or the rear dolly's end (D − Ld/2).
- Back of the cab / headache rack default 8 ft behind the steer axle (ASSUMED); while it is the default the "reaches the cab" flag is
  a warn, entered → stop. The corner-swing check is about the hitch only (with a jeep the tractor–jeep articulation is not added).
- Load front overhang a_F default 2 ft. New routes take L2 from the load (dolly / jeep); saved routes keep "entered" until switched.
- Blocking default 0; the vehicle height optional (not entered = the C6 assumption that the vehicle is lower than the load top).
  The route profile's load-underside default (engine/terrain.js, h_deck for dolly / jeep) does **not** add the blocking — not changed
  here (open item, raise with the engineer).
- The drawing's axle spread 4.5 ft, tyres 3.4 × 0.9 ft, frame and cab (9 ft when no vehicle height) are schematic and stated; the
  outlines, stations, heights and axle loads are the engine's.
- The vehicle drawing is its own sheet right after the route sheet (a route plan at 1" = 20' or smaller would make a 2 ft dimension
  unreadable); the route sheet notes point to it.
- QA (agent A): turn off-tracking window — kept (curve start to one vehicle length past its end; a long vehicle's own peak can come after
  the next PC), now stated in the step label with "runs into Curve n …: the value can include its off-tracking (conservative)". The
  load defaults (not entered) are flagged warn and marked "DEFAULT" (Route tab, Report).
### Report cross-references (coordinator: `tests/smoke/crane-tandem.mjs` failed on main at its unresolved-key check)
Cause: two Report § links to sections that exist only with a single pick, in a project with only a girder lift: `ui/cranetab.js`
(the weights figure caption, before `see [[${pt && pt.lift.kind === 'pick' ? 'gr-' + pt.lift.id : 'ground'}]]`; after: a pick →
`gr-<id>`, a girder lift → `tandem-<id>` (its support loads are worked in §Tandem lifts), no lift → no link) and `ui/drawings.js` (the
aerial note, before `([[lifts]])`; after: `[[lifts]]` when there are picks, `[[tandem]]` when there are girder lifts). Text only; no value.
### How verified
`node tests/check-syntax.mjs`; `node tests/engine/run.mjs crane` (17 files after merging main, 131 passed; crane-truck 6 incl. KaTeX of the new steps); smoke `crane-tandem` (6, was failing on main), `crane-cranetab` (6), `crane-aerial` (5);
smokes `crane-truck` (6), `crane-route` (5), `crane-road` (8), `crane-drawings` (5), `crane-manual` (8); the legacy JSON comparison
above. Screenshots: scratchpad `crane/truck-*.png`.

## 2026-11-17 — Manufacturer geometry: floats where the manufacturer puts them, dimension check, float table / stake-out CSV, mats to scale, plan clearance dimensions (PR #1624)
Engineer: "A big priority is to get the cranes drawing as accurately as possible. I need to see exactly where the outriggers sit."
The private crane library (Structural_References, branch crane-charts) now carries a `geometry` block per crane (`crane-pick.geometry.v1`,
values read from the manufacturers' dimension drawings, page and basis per value; SCHEMA.md there). No real geometry is in this repo.
### Fix 1 — `engine/cranes.js` `planDims()` (anchor: `const ov = c && c.app_inputs && c.app_inputs.plan;`) + new `applyGeometry`, `geometryOf`, `geomVal`
Before: float positions / spreads / float size / carrier outline / tail from `dims` (outrigger beams and carrier partly assumed).
After: `applyGeometry(c, p)` runs first; it takes the geometry's **printed or derived** values only (`basis: 'scaled'` values are drawing
only, never used in a calculation): `outr.xFront`, `outr.xRear`, `outr.spreads.<key>`, `outr.float` (+ `floatShape`), `body` (front /
rear / width), `tail`, crawler `length` / `gauge` / `shoe`. `app_inputs.plan` still overrides. `src` = `{ from: 'file', key: 'geometry.…', page, basis }`.
§4 callout (float centres feed the outrigger loads, AASHTO not applicable; method: rigid-body plane of loads, CIRIA C703 (2003), unchanged):
- before: x_F, x_R, b from `dims`; after: from `geometry` where the crane file has it. Formula unchanged: P_i = V/4 (1 + s_x u + s_y v),
  u = (X − x̄)/a, x̄ = (x_F − x_R)/2, a = (x_F + x_R)/2, v = Y/b.
- Check case (FAKECO, `tests/engine/crane-geometry.test.mjs` G2; weights of C4 case A, V = 118,000 lb, X = 4.711864 ft, Y = 0):
  before (dims: x_F = x_R = 12, spread 24): x̄ = 0, a = 12, u = 0.392655 → front 29,500 × 1.392655 = **41,083.33 lb** each, rear **17,916.67 lb**;
  after (geometry: x_F = 13, x_R = 11, spread 22): x̄ = 1, a = 12, u = (4.711864 − 1)/12 = 0.309322 → front 29,500 × 1.309322 = **38,625.00 lb**, rear **20,375.00 lb**.
- Projects keep the crane copy they carry: nothing changes until the engineer presses **Use the library copy** (Cranes tab; the fingerprint
  includes the geometry block). The Crane tab flags a project copy without the block when the library copy has one.
### Fix 2 — `engine/lift.js` `footprint()` (anchor: `const key = any ? K().spreadKey(any, p) : null;`)
Floats get ids FL / FR / RL / RR and local lx / ly; square floats are square polygons (clearances); staggered floats (`x_by_float`) and
different front spreads (`spreads_front`) are drawn where the manufacturer shows them. New `setup.spread` (model, optional, '' = the
chart's spread): another spread is drawn only (`drawOnly`); `clearances()` adds a stop flag "Outriggers drawn at … but the chart group is for …";
ground loads stay at the chart's spread.
### Fix 3 — `engine/cranegfx.js`: drawing from the geometry (any basis): axles, tyre size, carrier outline, cab side / length, upper width,
counterweight width / depth, tumbler centres, the manufacturer's boom-foot pin marker (⊕, drawing only: the Heights tab offset e is
unchanged); new `matsOf` (mats to scale: floats B along the carrier × L across; crawlers n mats B × w per track, new mat inputs `w`, `n`,
drawing only), `floatTable`, `stakeoutCsv`, `dimCheck`, `clearDims` (display only).
### Fix 4 — UI: Crane tab §6 Dimension check and §7 float table + "Download stake-out CSV" (`ui/cranetab.js`); setup card "Outriggers
drawn at", float table, "Float / support coordinates on the map" (`ui/place.js`); mats on the map (symbol group `mat`); Ground input
labels "B (along the carrier)", "L (across)", crawler mat width / count (`ui/ground.js`); lift-plan sheet: clearance dimensions from
each float / track and the tail-swing circle to the nearest obstruction / utility / exclusion / power line, support rows; ground sheet:
float / track location table (`ui/drawset.js`).
### Fix 5 — QA items (agent A): `ui/cranefig.js svg()` labels never overlap (dimension labels first, then texts, each moved by 1.25 text
heights to the first free place); `ui/elev.js` hook / load-bottom / ground labels kept 12 px apart; lift-plan sheet elevations stacked in
one column (`viewSheet`, `stackElev`) so the plan gets a larger scale; Crane tab Weights figure: "CHECK THE ENTERED WEIGHTS" when
carrier + upperworks + boom + counterweight < 80 % of the file's gross working weight (nothing changed).
### Decisions (pending engineer review)
- Engines use printed / derived geometry only; scaled values (±0.5 ft off the drawing) are drawn only.
- Where mm and ft-in disagree: positions / spreads / float sizes take the smaller, tail radius the larger.
- Square floats: bearing keeps the round-float area π f²/4 (smaller than f², conservative).
- Crawler centre offset (|x_centre| ≤ 0.13 ft in the library) not used: crawler kept centred on the rotation centre.
- Staggered floats: ground uses the smaller x_F / x_R (smaller base, larger float loads).
- Manufacturer boom pivot behind the rotation centre (telescopics) is marked only; the height checks keep the Heights tab offset e.
- Weights flag threshold 80 % of the file's gross working weight.
- Lift-plan elevations stacked in one column (was one row).
### How verified
`node tests/check-syntax.mjs`; `node tests/engine/run.mjs crane` (16 files, 125 passed, new `crane-geometry.test.mjs` G1–G5 hand checks);
smokes: new `crane-geometry` (7), `crane-cranetab` (6), `crane-drawings` (5), `crane-ground` (5), `crane-place` (9), `crane-elev` (7), `crane-qa` (4),
`crane-picks` (5) pass; `crane-tandem` fails at its Report duplicate-key check (§5.1 / §6.1 keys) — it fails the same way on origin/main
before this change (not caused here; reported to the coordinator).
Real library (local only, never committed): screenshots in the scratchpad, drawn plan beside the PDF dimension page.

## 2026-11-17 — Snap to road: the real error, Test connection, Overpass endpoint fallbacks, MassDOT / MassGIS roads, road data settings (PR #1626)
PR #1626: https://github.com/mlococo88/All-Structural/pull/1626
Engineer bug report (2026-11-17, screenshot, Greenwood, Wakefield MA): "Snap to road: no OpenStreetMap roads (offline or blocked)" while
the OSM street tiles loaded. The fetch to overpass-api.de threw. Not reproducible here (overpass-api.de blocked from the build session).
### Where
- `engine/roadsrc.js` (new, `window.CranePickRoadSrc`, no DOM, fetch passed in): `OVERPASS` (overpass-api.de, overpass.private.coffee,
  maps.mail.ru: `/api/interpreter`, status `/api/status`), `MASSDOT` (MassDOT Road Inventory 2024
  `https://gis.massdot.state.ma.us/arcgis/rest/services/Roads/RoadInventoryYearEndFiles/FeatureServer/10`; MassGIS-MassDOT Roads
  `https://services1.arcgis.com/hGdibHYSPO59RG1h/ArcGIS/rest/services/MassDOTRoads_gdb/FeatureServer/0`), `inMA`, `statusUrl`,
  `overpassOrder(custom, last)`, `massdotOrder`, `overpassAttempts` (POST `data=` form, then GET `?data=`), `arcgisQueryUrl` (envelope,
  inSR / outSR 4326, f=geojson | json, resultOffset), `classify` (network / timeout / http / json / server), `run` (attempts in order, 15 s
  each; after a timeout or HTTP 429 / 5xx that endpoint's other form is skipped), `fetchOverpass`, `fetchMassDOT` (f=geojson, f=json on a
  server / JSON error; pages on exceededTransferLimit, ≤ 10), `toOverpass` (ArcGIS features -> Overpass ways: name St_Name / STREET_NAME /
  STREETNAME / STREET_NAM, ref RT_NUMBER, Oneway FT -> yes, TF -> -1, highway 'road'), `summary(log)`.
- `ui/road.js` `roads(b, fresh, ll)` (anchor `/* the roads in box b (centre ll)`): replaces the single `fetch(OSM.URL, POST)` (before:
  one POST to overpass-api.de, 30 s; any throw -> status bar "Snap to road: no OpenStreetMap roads (offline or blocked).") with the
  sources in order (settings; Automatic adds MassDOT in Massachusetts), each from the cache first. `failText(x)`: the status bar
  "Snap to road: could not get the <source> roads: <error> — <host> <POST|GET>; N more endpoints also failed[; MassDOT / MassGIS also
  failed (…)]. Test connection" (link = the first endpoint's status URL, new tab); the Route tab: per source one line per endpoint
  ("host POST + GET: error") with a Test connection link each, and what to do. Success says which server answered ("a fallback endpoint",
  or "OpenStreetMap failed: …" when MassDOT was used). Road data settings (`setHtml`, `setAct`): source select, Overpass endpoint URL,
  MassDOT layer URL, Save / Defaults. Cache: entries carry `src` (none = OSM, as cached before); MassDOT ids `massdot:<box>`.
- `engine/osm.js`: `SOURCES` / `srcInfo(src)`; `route(g, pts, o)` takes `o.label` for its messages (default 'OpenStreetMap': unchanged).
- `engine/route.js` `alignOf` (anchor `if (src.kind === 'osm') flags.push`): flag texts from `srcInfo` — OSM text identical.
- `ui/route.js`: `SI(r)`, `attrHtml(id)` / `syncAttr` per source, `srcText`, Route-tab "Roads along the … path", Report figure caption and
  alignment note per source (OSM text identical). `ui/drawset.js` route sheet label = `srcInfo(rt.src).dxf` (OSM text identical).
- `engine/model.js`: `KEYS.road = 'crane.road'`; `normRouteFit` keeps `src.data = 'massdot'` (only then).
- `ui/manual.js`: troubleshooting "Snap to road (OpenStreetMap) errors" rewritten (message / meaning / what to do table, Test connection,
  MassDOT, Trace / Route); the workflow line links Road data settings. `index.html`: loads `engine/roadsrc.js` after `engine/osm.js`.
### Calculations (CLAUDE.md §4)
None changed: road graph, snapping, Dijkstra and the fitted alignment as before; MassDOT data enter the same graph. Check case
(`tests/engine/crane-roadsrc.test.mjs` E): a 300 ft square block + diagonal A–C as ArcGIS features, diagonal `Oneway: TF`: clicks 10 ft
beyond A and C snap to A and C; route = the diagonal 300√2 = 424.26 ft (not 600 ft round the block); one "against the one-way direction"
warning of 424.26 ft. Existing crane-road numbers unchanged (smoke: R 300.0 ft, off-tracking 3.35 -> 7.77 ft).
### Saved data (§5)
New localStorage key `crane.road` (per browser: `{ src, ovp, md, lastOvp, lastMd }`). New optional route field `src.data` ('massdot').
IndexedDB `crane.osm.v1` records gain `src` (old records read as OSM). No key or format changed.
### Decisions (pending engineer review)
- Endpoints found by web search (OSM wiki "Overpass API" instance list; MassDOT ArcGIS Server / MassGIS ArcGIS Online), **not reachable
  from the build session**: CORS and the MassDOT field names not verified live. Both layer URLs and an Overpass endpoint are editable in
  Road data settings. overpass.kumi.systems left out (the wiki lists it as the former name of overpass.private.coffee).
- 15 s per request; Massachusetts = the box 41.18–42.89° N, 73.51–69.86° W; MassDOT routes stored as `src.kind 'osm'` + `data: 'massdot'`;
  every MassDOT feature drivable; one-way from Oneway FT / TF only; MassDOT ways joined at identical end coordinates.
### How the engineer diagnoses it
Press Snap to road; read the status bar (error type + endpoint); click **Test connection**: no status page in the new tab = the network
blocks that server (ask IT, or type a reachable mirror in Route tab → Road data settings); the page opens = the server refused this page
(busy / rate limit / CORS): try later, or Road data: MassDOT / MassGIS, or Trace.
### How verified
`node tests/check-syntax.mjs` (237 files); `node tests/engine/run.mjs crane` (18 files, 136 passed; new `crane-roadsrc` 5);
`tests/smoke/crane-road.mjs` (11 checks: + mocked failure status / Test connection / request order, fallback endpoint, MassDOT by choice);
`crane-manual` (8), `crane-route` (5), `crane-drawings` (5), `crane-shell` (11).

## 2026-11-17 — Snap to road: the state road source follows the site's state (MA / RI / CT), ArcGIS { error } and layer look-up, Overpass backoff, Retry, Diagnose road data (PR #1627)
PR #1627: https://github.com/mlococo88/All-Structural/pull/1627
Engineer bug report (2026-11-17 ~6 AM, after #1626, project "Greenwood"): overpass-api.de/api/status answered "502 Gateway Timeout —
This Overpass API server is currently at capacity … Retry your request using exponential backoff"; the app said "OpenStreetMap failed:
timed out after 15 s …", then "Snap to road: no drivable MassDOT / MassGIS roads in the area. 0 road segments in the area (MassDOT /
MassGIS from gis.massdot.state.ma.us …)". Engineer's correction: the site is Greenwood, Warwick, **Rhode Island** (Post Road / US 1,
Kernick St, Greene St). Cause: #1626's "in Massachusetts" test was the box 41.18–42.89° N, 73.51–69.86° W, which also covers all of RI
and most of CT, so MassDOT was asked for an RI site and rightly had no roads there. No server reachable from the build session.
### Where
- `engine/states.js` (new, `window.CranePickStates`, data only): MA / RI / CT outer rings `[[lng, lat], …]` (MA 155, RI 67, CT 56 points),
  decoded from us-atlas 3.0.1 `states-10m.json` (US Census cartographic boundaries 2017, simplified; ISC) by a decoder written for this
  (not the package's code), rounded to 0.0001°. Coarse (~1 km at borders).
- `engine/roadsrc.js` (anchor `/* stateOf(lat, lng, zone, S)`): before `const MA = { s: 41.18, w: -73.51, n: 42.89, e: -69.86 }; const inMA = …`
  (removed); after `stateOf`: point in polygon -> the state; if the zone's state differs and the site is within `BORDER_KM` = 2 km of
  the zone state's outline, the zone decides; off every outline but within 5 km of the zone's state -> the zone; else none.
  `ZONE_STATE` EPSG:2249 / 26986 -> MA, 3438 -> RI, 2234 -> CT. `STATES` (before `MASSDOT` only): MA MassDOT Road Inventory
  FeatureServer/10 + MassGIS-MassDOT Roads FeatureServer/0 (unchanged URLs); RI `https://risegis.ri.gov/hosting/rest/services/RIDOT/Road_Centerlines/MapServer/0`;
  CT `https://gisportal.dot.ct.gov/server/rest/services/Datamart/State_Routes_and_Local_Roads/FeatureServer/1` (Local Roads) `also` …/0
  (State Routes), merged.
- `arcgisQueryUrl`: before `['geometry', [b.w, b.s, b.e, b.n].join(',')]`; after `['geometry', JSON.stringify({ xmin: b.w, ymin: b.s,
  xmax: b.e, ymax: b.n, spatialReference: { wkid: 4326 } })]` (+ optional extra params: `resultRecordCount=1` for Diagnose).
- `errOf(j)` (new): any JSON `{ error: { code, message, details } }` -> server error "code N: message: details" (also in `checkOverpass`,
  `checkArcgis`, `checkInfo`); `one()` now returns the HTTP status with the value and puts it on thrown errors, so a 200-with-error is
  reported "HTTP 200, the server reported an error: code 499: Token Required".
- `fetchState(b, fetchFn, { st })` (replaces `fetchMassDOT`, kept as `fetchState(…, { st: 'MA' })`): per layer f=geojson, f=json if
  refused (server / JSON error / HTTP 400 / 404); an answer with 0 road lines (0 features or features without line geometry) -> layer
  info `<layer>?f=json` + service info `<service>?f=json` (+ per-layer info for ≤ 4 road-like layers when the root lists no geometry
  types) -> `pickLayer`: `geometryType esriGeometryPolyline`, not a Table, ranked by name `/road|inventory|centerline|centreline|street|arc|route|rdwy|roadway/i`,
  then the current layer, then lowest id -> that layer once with f=json; then the next layer of the state. `reps[]` (what, layer, name,
  f, HTTP, error, features, road lines; `repText`) shown in the Route tab. Result `empty: true` when layers answered with no roads.
- `run()` backoff (anchor `A "busy" answer`): with `o.backoff` (Overpass only; `BACKOFF = { delays: [2000, 4000, 8000], budget: 30000,
  codes: [429, 502, 503, 504] }`) a timeout or busy code -> the same attempt again after the next delay while (time on that endpoint +
  delay) ≤ 30 s; then that endpoint's GET is skipped (as before). `sleep` / `now` injectable. `summary()` adds "(N tries, backoff 2 + 4 + 8 s)"
  and `hosts` (all tried). `diagnose(fetchFn, ll, o)`: per Overpass endpoint the status page + `[out:json][timeout:10];way["highway"](around:30,lat,lon);out ids 1;`
  (GET); per layer of the site's state: layer info, service info, a 1-record query (0.001° box); raw HTTP, time, first 300 characters.
  `toOverpass` also reads names ROAD_NAME / ROADNAME / RD_NAME / FULLNAME / FULL_NAME / NAME and ROUTE_NUM; one-way only MassDOT FT / TF.
- `engine/osm.js`: `SOURCES.ri` ("RIGIS / RIDOT", rigis.org) and `SOURCES.ct` ("CTDOT / CT DEEP", portal.ct.gov/dot) with "… road
  centrelines — not survey" and DXF texts; `srcInfo(src)` reads `src.data` or an id (unknown = OpenStreetMap). `query(b)`: before
  `way["highway"~"^(…)$"](bbox);out geom;` after `way["highway"~"^(…)$"]["service"!~"^(parking_aisle|drive-through)$"](bbox);out geom;`
  ([timeout:25] unchanged).
- `ui/road.js`: `orderOf` by `RS.stateOf(centre, P.site.zone)`; Road data: Automatic (OSM, then the state roads) / OpenStreetMap only /
  State roads only; settings `ri`, `ct`, `lastRi`, `lastCt` + a layer URL per state; `PAD_FT` 600 -> 400; busy text and status bar count
  the backoff ("… is busy: asking again in 4 s (retry 2 of 3)"); failure bar "… Tried: overpass-api.de, overpass.private.coffee,
  maps.mail.ru. Test connection Retry"; per-source request report; the state note ("the site is in Rhode Island (the project's State
  Plane zone is Massachusetts)"); `snapRoads(clicks, fresh)` (Retry, status bar and "Retry snap"); **Diagnose road data** (Route tab).
- `engine/model.js` `normRouteFit`: keeps `src.data` 'massdot' | 'ri' | 'ct' (before: 'massdot' only). `ui/route.js` map attribution for every
  source in `SOURCES`. `ui/manual.js`: workflow line + troubleshooting table (backoff, ArcGIS error codes, 0 features / picked layer,
  state vs zone, no state source). `index.html` loads `engine/states.js` before `engine/roadsrc.js`.
### Calculations (CLAUDE.md §4)
None changed (road graph, snapping, Dijkstra, fitted alignment as before). Check case (`crane-roadsrc` H): the 300 ft block + diagonal
served by a layer found by the look-up: route A -> C = 300√2 = 424.26 ft, as test E. Existing smoke numbers unchanged (crane-road: Main
Street 1342 ft, R 300.0 ft, off-tracking 3.35 -> 7.77 ft).
### Saved data (§5)
`crane.road`: `src: 'massdot'` (saved by #1626) is read as `'state'` (migration in `settings()`; rewritten on the next save); new optional
fields `ri`, `ct`, `lastRi`, `lastCt`. Route `src.data` may also be `'ri'` / `'ct'`. IndexedDB `crane.osm.v1` entries `ri:<box>`, `ct:<box>`
(MassDOT entries keep `massdot:<box>`). No key renamed.
### Decisions (pending engineer review)
- The state from the site's location; the State Plane zone decides only within 2 km of a border (the outlines are coarse) — because a
  project left at the default MA zone in RI would otherwise ask MassDOT again (the reported case).
- RI and CT services found by web search, **not reachable from the build session** (risegis.ri.gov, gisportal.dot.ct.gov,
  gis.massdot.state.ma.us blocked here): RIDOT layer index 0 assumed (the look-up corrects a wrong index); field names unverified. Each
  URL is editable in Road data settings; Diagnose road data shows what the servers answer.
- Backoff 2 / 4 / 8 s, ≤ 30 s per Overpass endpoint (worst case ~1.5 min with 15 s timeouts on all three); ArcGIS not retried.
- Lighter query: parking aisles and drive-throughs left out (driveways kept); box padding 400 ft (was 600).
### How the engineer checks it
Route tab → Snap to road at Greenwood: if OpenStreetMap is busy the status bar counts the retries, then RIGIS / RIDOT is asked (never
MassDOT for an RI site) and the Route tab lists each request. If it still fails: **Retry**, or **Diagnose road data** and screenshot the list.
Set the project's State Plane zone to Rhode Island in Site & map.
### How verified
`node tests/check-syntax.mjs`; `node tests/engine/run.mjs crane` (18 files, 143 passed; `crane-roadsrc` 12: + F state, G ArcGIS {error},
H look-up, I second service, J backoff, K RI / CT, L diagnose); smokes `crane-road` (11), new `crane-road-states` (4: Greenwood RI with
Overpass 502 + RIDOT 0 features -> picked layer -> POST RD, 0 MassDOT requests; Tried + Retry; Diagnose 9 rows; 'massdot' setting
migration, 390 px, 0 console errors), `crane-manual` (8), `crane-route` (5), `crane-drawings` (5), `crane-shell` (11).
## 2026-11-17 — Input tabs reorganised: "Cranes & setups" (setups under their crane), one "Lifts" tab for every lift (engineer decision; PR #1628, https://github.com/mlococo88/All-Structural/pull/1628)
Display / UX only. Engineer decision 2026-11-17: (1) the Cranes input tab becomes **Cranes & setups**: the library as before, and under each
project crane its setups (moved from the Lifts tab: name, chart group, boom length, telescoping mode, heading, position, pad elevation,
outrigger spread drawn, links to its Ground / Terrain inputs and the Crane tab) with **Add setup (place on the map)**; one crane definition,
any number of setups (two identical cranes in a tandem = one crane, two setups). (2) One **Lifts** tab: the settings together at the top
(caution / critical / limit, interpolation, tandem limit, path model, obstruction clearance), every lift in one list (single picks and girder
lifts of one or two cranes, with type badges), **Add single pick** (setup chosen) / **Add girder lift (tandem, two cranes)** / **Add girder
lift (one crane)**, and the card of the selected lift (the existing pick card or girder-lift card, moved, not rewritten). (3) The Girder lifts
input tab is removed.
### What changed (re-apply by hand)
- `ui/app.js` (anchor `try { Object.assign(ui, JSON.parse(`): `ITAB_ALIAS = { tandem: 'lifts' }`; a saved `crane.ui` with `itab: 'tandem'`
  opens `lifts` with `ui.liftCard = 'tandem'`; `showITab(id)` maps the alias first (`id = ITAB_ALIAS[id] || id;`).
- `ui/place.js`: `sEl` (the Cranes & setups pane) and `card()` / `setCard(k)` (`A.ui.liftCard`: 'pick' | 'tandem'). New `setupsBlock(craneId)`
  ("Setups of this crane (n)", the one-definition-many-setups note, the setup rows `data-selu` / `data-delu`, `data-ca="place"` **Add setup
  (place on the map)**, the selected setup's `setupHtml(u)`), `orphansBlock()` (setups whose crane is not in the project), `drawSetups()`,
  `usesHtml(u)` (the lifts using a setup: picks `data-selk`, girder lifts `data-selt`), `attachSetups(pane)`, `reveal(id)`. `setupHtml`:
  "Add a pick" → **Add a single pick** (`data-la="addPick"`, opens Lifts), the picks list → "Lifts using this setup", the `#luLinks` line
  (Ground tab `groundIn`, Terrain tab `terrainIn`, Crane tab `craneOut`). `pickHtml`: `#lkSetup` row with **edit setup: Cranes & setups tab**
  (`data-la="editSetup"`). `drawTab()`: the settings (plus `CranePickTandemUI.settingsHtml()`), "Lifts (n)" (`#lkNewU` + `addPickTo`,
  `data-ta="newT"` / `"newS"`, `#lfList` rows), then `pickHtml(k)` or `CranePickTandemUI.cardHtml(t)` per `card()`; it also calls
  `drawSetups()`. `select(uid, kid)`: with a pick → Lifts tab (card 'pick'), without → Cranes & setups tab. `placeCrane`: shows Cranes &
  setups (the new setup's card) instead of Lifts; it still makes the setup's first pick, as before. `data-selk` selects the pick's own setup.
  `liveSetupFields` reads the fields from `sEl`. Exports `drawTab, setupsBlock, orphansBlock, attachSetups, setCard, card`.
- `ui/tandem.js`: no `A.inTab` (the Girder lifts tab is gone): `attach(pane)` (the Lifts pane's click / change / input / toggle, as the old
  `build`), `settingsHtml()` (the tandem limit and its note, now "uses the thresholds above"), `drawTab()` → `CranePickPlace.drawTab()`;
  `select(id)` and `newLift` set `setCard('tandem')` and show `lifts`; `active()` (the elevation dock): `itab === 'lifts' && card === 'tandem'`
  (before `itab === 'tandem'`). Exports `attach, cardHtml, settingsHtml, sumText`.
- `ui/cranes.js`: tab label **Cranes & setups**; `cardHtml` puts `<div class="crSetups" data-crane>` + `setupsBlock` under the card head;
  the card's "Place on the map" button moved into that block as **Add setup (place on the map)** (same `data-ca="place"`); `#crSetupsOrphan`
  after the cards; `build` calls `CranePickPlace.attachSetups(p)`.
- Links / wording to the new tabs: `ui/cranetab.js` (Settings rows → "Lifts tab (settings)", Setup rows and boom → "edit setup (Cranes &
  setups tab)" = `CranePickPlace.select(setupId)`; girder lift → `lifts`), `ui/summary.js`, `ui/route.js` (`data-ra="tandem"` opens the
  route's girder lift on Lifts), `ui/drawset.js` + `ui/cranefig.js` (Drawings index sources), `ui/picks.js`, `ui/elev.js`, `ui/ground.js`,
  `ui/project.js`, `engine/route.js` (staging flag "Lifts tab"), `engine/elev.js` ("Cranes & setups tab"). `index.html`: CSS `.chip.chipG`,
  `.crSetups`, `h4.crSetH`; script comments.
- `ui/manual.js`: quick start (still ten steps: "Add a setup, then the pick and the set"), workflows single pick / tandem, "Input tabs",
  thresholds, the assumed-values table, crane data; every `in:tandem` link → `in:lifts>Lift settings` / `in:lifts>Lifts`.
- Tests: `tests/smoke/crane-tabs.mjs` (new); crane smokes: `setF` switches to the tab of the field (`#lu*` Cranes & setups; `#lk*` / `#ls*` /
  `#tl*` Lifts); `[data-itab=tandem]` → `lifts`; crane-library tab list; crane-place first-tab assertion; crane-manual quoted labels.
### Calculations (CLAUDE.md §4)
None changed. No engine function touched except two message strings (tab names). Check: the saved project JSON and the text of every output
tab (Plan, Summary, Crane, Picks, Ground, Route, Terrain, Site, Drawings, Report) and the Report text of five projects — FAKECO single pick
(with a 115 kV line), FAKECO tandem + one-crane girder lift, FAKECO route to a tandem, FAKECO crawler with ground inputs and a water main, and
a private local project (import only, not committed) — compared between origin/main and this branch: 60 files, identical after
normalising the tab names (e.g. "Cranes tab" → "Cranes & setups tab", "Girder lifts input tab" → "Lifts input tab (girder lift)").
### Saved data (§5)
No key or format changed. `crane.ui` (the page's tab preferences) gains the optional field `liftCard`; an old `itab: 'tandem'` maps to
`lifts` (and its girder-lift card); `'cranes'` / `'lifts'` keep their ids.
### Decisions (pending engineer review)
- **Add setup** keeps the old "Place on the map" behaviour: it places the crane at the map centre **with a first pick** (as before), and now
  opens the setup card on Cranes & setups (before: the Lifts tab). A map click on a crane opens its setup card on Cranes & setups; a click on
  P / S opens the pick on Lifts.
- The setups sit at the top of each crane card (before the chart data), the selected setup's card inside it; single picks are listed before
  girder lifts, each group in project order. The Lifts tab shows one card at a time (the last pick or girder lift opened).
- `tests/smoke/crane-terrain.mjs` fails on origin/main as well (Report "Terrain … not adequate to certify" assertion), not from this change.
### How verified
`node tests/check-syntax.mjs`; `node tests/engine/run.mjs crane` (18 files, 136 passed); crane smokes 3d, aerial, align, clear3d, cranetab,
draw, drawings, elev, geometry, ground, library, manual (8), picks, place, qa, road, route, sheets, shell, tandem, truck, **tabs** (new, 5)
pass with 0 console errors (terrain: fails the same way on main); 390 px checked in crane-tabs / crane-manual.
## 2026-11-17 — "Add setup" makes the setup only (no first pick); neutral boom "no lift yet"; crane-terrain smoke reads §Terrain's own text (PR #1629, https://github.com/mlococo88/All-Structural/pull/1629)
Engineer request 2026-11-17: the engineer mostly does girder lifts; the empty pick that "Add setup (place on the map)" made (carried over from
the old "Place on the map") showed "Load not entered" and cluttered Lifts / Summary / Picks / Drawings. Now a new setup is the setup only;
single picks are made only by **Add single pick** (Lifts tab) / **Add a single pick** (setup card). Existing saved picks are untouched.
### What changed (re-apply by hand)
- `ui/place.js` `placeCrane(craneId, at)` (anchor `const u = M.normSetup({ name: \`Crane ${n}: ${K.name(c.def)}\``): before
  `const k = M.normPick({ name: \`Pick ${A.P.picks.length + 1}\`, setupId: u.id, pick: { x: ctr.x + d.R, y: ctr.y }, set: { x: ctr.x, y: ctr.y + d.R }, load: null, rigging: null, hook: null, ded: null, swing: 'short' });`
  `A.update(P => { P.setups.push(u); P.picks.push(k); }, 'setups', { id: u.id });`
  `selU = u.id; selK = k.id; setCard('pick'); A.showOTab('plan'); …`; after (no `k`): `A.update(P => { P.setups.push(u); }, 'setups', { id: u.id });`
  `selU = u.id; selK = null; A.showOTab('plan'); A.showITab('cranes'); renderAll(); drawTab(); reveal('luCard');`. The setup itself is
  unchanged: map centre, heading 0, `defaults(c)` chart group and the shortest tabulated boom. "Place for crane i" on a girder-lift card
  (`ui/tandem.js placeFor`) already made no pick (unchanged).
- `ui/place.js` new `usedByGirder(u)`, `idleBoom(u)` (before `function symOpt(u)`): a setup with no pick and no girder lift ->
  `{ R, tip: LF.toGrid(u, R, 0) }`, R = (min + max)/2 of the radii the setup's chart (`360` config, else the first zone) rates for the
  setup's boom length (capacity > 0), else of all its radii, else 30 ft. `symOpt(u)`: `if (idle) return { slew: u.heading || 0, R: idle.R, … }`
  (the crane symbol draws the boom along the heading to R). `IDLE_HTML` / `placeIdle(u, g)`: a marker `g.idle` (class `crIdle`, "no lift
  yet — add a single pick or a girder lift (Lifts tab)") at the tip, opacity 0 when the setup has a lift; made in `makeSetup`, moved in
  `placeSetup`; the `change` handler re-places it (and the symbol) on `tandem` changes. `index.html`: CSS `.crIdle`.
- `ui/elev.js` / `ui/ground.js` empty states: before "No pick yet: add a crane setup (Cranes & setups tab) and a pick (Lifts tab)." /
  "No pick yet: place a crane (Lifts tab)."; after (both) "No pick yet: add a crane setup (Cranes & setups tab: "Add setup"), then a single
  pick (Lifts tab: "Add single pick")."
- `ui/manual.js`: quick start step "Add a setup, then the pick and the set" (placed at the map centre, heading 0, default chart and boom,
  no lift yet; then **Add single pick** or a girder lift) and workflow "A single pick" step 3 ("choose the setup and press **Add single
  pick** (a setup is made without a pick; a girder lift needs none)").
- `tests/smoke/crane-terrain.mjs` (Report assertion, anchor `const rp =`): before `const rp = await txt('#out [data-opane=rpt]');`; after
  the `textContent` of the Report section whose heading is "n. Terrain".
- Tests: crane smokes 3d, clear3d, elev, ground, picks, terrain: **Add a single pick** after Add setup; crane-place: Add setup -> 0 picks,
  "no lift yet", then Add a single pick -> 1 pick; new `tests/smoke/crane-setup-nopick.mjs`.
### crane-terrain on origin/main (cause)
Failed since #1625 (passes at 626c706 / #1624, fails at 7d829bb / #1625). The test jumps to §Terrain and reads the Report tab's
`innerText`. The Report's subsections are `content-visibility: auto` (`shared/report.js` `.rp-sub`): after `jump('terrain')` scrolls
§10 into view, the subsections above it are rendered at their real height; #1625 put three to-scale figures in §9.1 Route (far taller
than the 800 px placeholder), so §10 is pushed ~2,500 px below the view and its body is skipped by `innerText` (rendered text only). The
statement is in the Report ("Preliminary terrain from USGS 3DEP (about 1–3 m data): not adequate to certify crane levelness or grades;
survey data governs.", `engine/terrain.js` `CERT`), so the test was wrong; it now reads §Terrain's `textContent`. Open item (not
changed, shared file): `shared/report.js` `go()` scrolls once (search already re-scrolls after layout), so a § link to a section below
tall figures can land short of it; raise for a shared-file PR.
### Calculations (CLAUDE.md §4)
None changed. A pick, girder lift, ground, elevation, 3D, drawing or report value is computed exactly as before; the only difference is
that a new setup no longer has an empty pick. The neutral boom is display only (map), nothing is computed from it; Drawings / DXF / Report
draw a setup without a lift as before (no boom). Check (FAKECO TEST-AT 100, chart "outriggers full 360", default boom 40 ft): rated radii
for 40 ft = 10, 15, 20, 30 ft (40 ft and beyond blank) -> R = (10 + 30)/2 = 20 ft; heading 0 -> tip 20 ft north of the rotation centre,
heading 90 -> 20 ft east (crane-setup-nopick).
### Saved data (§5)
No key or format changed. Saved projects keep their picks (including any empty first pick made before this change).
### Decisions (pending engineer review)
- A setup with no lift shows its boom (along the heading, at the chart's mid radius for the boom, label "no lift yet") rather than no boom:
  the map then always shows the crane's boom and reach, and the label says why nothing is checked. A setup used by a girder lift shows the
  girder lift's boom (as before); Drawings / DXF / Report keep no boom for a setup without a lift (no fictitious boom on a drawing).
- crane-terrain: the test was fixed, not the app (the Report has the statement); the § jump scrolling short is an open item for
  `shared/report.js`.
### How verified
`node tests/check-syntax.mjs` (all pass); `node tests/engine/run.mjs crane` (18 files, 143 passed); smokes place (9), picks (5), 3d (7),
clear3d (8), elev (7), ground (5), terrain (7, passes again), tabs (5), tandem (6), manual (8), drawings (5), new **setup-nopick** (6: Add
setup -> 0 picks, neutral boom R 20 ft at heading 0 / 90; every output tab, dock, 3D and DXF with a setup and no lift and with a setup used
only by a one-crane girder lift: no NaN / undefined, no "Load not entered"; Place for crane 1 -> setup without pick; 390 px; 0 console
errors). Screenshot of Cranes & setups after Add setup checked by eye.

## 2026-11-20 — PR: claude/crane-terrain-hu-note (CRHU) — route profile h_u: the blocking is not added, now stated (text only)   [no computed value changes]
- **Engineer decision (2026-11-20):** the dolly / jeep route-profile load-underside default stays h_deck, without the blocking height h_B. This closes the open item of the PR #1625 entry ("The route profile's load-underside default … does not add the blocking"). Reason: the clearance c = z_R + h_u + (z_H − z_R)(s − s_R)/L_2 − z(s) grows one-for-one with h_u, so adding h_B would raise every clearance and could clear "load grounds" / margin flags. The conservative default is kept; a user who wants the blocking included enters h_u = h_deck + h_B on the Terrain input tab. Semi / stretch (h_deck − 1 ft): unchanged, since the blocking sits on top of the deck.
- **Where 1:** `apps/crane-pick/engine/terrain.js`, `vehStations()`, anchor `huFrom: (v.type === 'dolly' || v.type === 'jeep') ?`.
  - Before: `'default: the deck / bolster height h_deck (the load spans between the bolsters)'`
  - After: `'default: the deck / bolster height h_deck (the load spans between the bolsters); the blocking height h_B is not added (conservative): enter h_u = h_deck + h_B to include it'`
- **Where 2:** `apps/crane-pick/ui/terrain.js`, the `trHu_` input, placeholder.
  - Before: `'deck height (−1 ft on a trailer deck)'`
  - After: `'deck height, blocking not added (−1 ft on a trailer deck)'`
- **Check:** no computed value changes (text only). Dolly, h_deck 5.0 ft, h_B 0.5 ft, supports at 100.00, crest 104.20: c = 105.00 − 104.20 = 0.80 ft, as before; with h_u entered 5.50: c = 1.30 ft, as before.

## 2026-12-08 — overnight run: drawing upgrades carried from Steel Bridge (LDRA, SBTB, SBSEL) and "Save PDF" on the Report tab (CPPDF)   [drawing / export only: no computed result, no saved-data format change; DXF output changes]
- **Why:** pending/crane-pick.md notes of 2026-12-08 from the steel-bridge chat (drawing upgrades; sheet selection) and from the ps-bridge paper-B chat (SBTB).
- **Applied:** (1) LDRA filled arrowheads; (2) SBTB 1.3 in title block on paper B; (3) SBSEL sheet selection; (4) bookmarked report PDF.
- **Not applicable / not done (judgment calls):**
  - DIM16 (feet-inch to 1/16 in, chain sums): this tool dimensions in decimal feet to 0.01 ft on purpose (the R / X_CG / lifting-point dimensions repeat the engine values in the same form as the tables and the Report); it has no feet-inch dimensions and no chained runs. Kept decimal feet; stated in the Drawings tab note.
  - LDRO (leaders clear of text): the sheets have no callout leaders (labels sit beside their points); nothing to reroute.
  - SFIL (section fills): no sheet has a cut section (plans, elevations along the boom, schematic figures); nothing to fill.
  - (5) Δ, ≤, φ, ℓ in previews: already done by #1864 (DXUN).
- **Where (re-apply by hand):**
  1. `apps/crane-pick/ui/drawset.js`, after `const PAPER = { D: [34, 22], B: [17, 11] };`: new `TBH(p)` (B 1.3, D 2.6), `AREA_H(p)` (B 11 − 3.25 = 7.75, D 22 − 4.55 = 17.45), `tWs`, `wrapLines` (copies of apps/ps-bridge/ui/sheets.js), and `arrowHead(D, l, x, y, fx, fy)` (an opaque SOLID, tip at (x, y), 0.75 h long, 0.3 h each side, at most the line's length). Exported on `CranePickDrawSet` (`TBH`, `AREA_H`, `arrowHead`).
  2. `sheet()`: `ah = ph - 4.55` → `ah = AREA_H(S.paper)`; `th = 2.6 * k` → `th = TBH(S.paper) * k`. Paper D: the same cells and texts as before (the value size is `0.18 * k`, `.slice(0, 60)`, as before for D). Paper B (new branch): a footer strip 0.45 in tall across the block (line at ty + 0.45 k), the six cells over the inner border's width above it (`cX = cx => ox + (0.75 + (cx − 0.75)(pw − 1.25)/32.75) k`), labels 0.08 in at ty + th − 0.2 k, values 0.12 in wrapped in their cell (up to two lines; three or more at 0.09 in, at most three lines; before: 0.13 in, cut at 40 / 60 characters), the lift-planning-aid line and the plot note 0.07 in wrapped over the strip's width (at most three lines). Before (paper B): `const ty = 0.5 * k, th = 2.6 * k, …; cells.forEach(… D.text(tb, xx + 0.15 * k, ty + 1.0 * k, (pw < 20 ? 0.13 : 0.18) * k, U(val).slice(0, pw < 20 && i === 2 ? 40 : 60)); }); D.text(tb, ox + 0.9 * k, ty + 0.55 * k, 0.1 * k, 'LIFT-PLANNING AID: …'); D.text(tb, ox + 0.9 * k, ty + 0.25 * k, 0.08 * k, `GENERATED BY …`)`.
  3. `build()`: `const [pw, ph] = …, ah = ph - 4.55;` → `const [pw] = …, ah = AREA_H(opt.paper);` (the cover / notes block pages). `build()` and `buildView()`: `X_().drawing({ prefix: 'C-' })` → `X_().drawing({ prefix: 'C-', dimArrows: true })` (every DIM: style `SDA<k>`, DIMTSZ 0, DIMASZ 0.75 h; opt-in flag of shared/dxf.js, shared file not changed).
  4. `clrDimLayer()` (anchor `CG.clearDims(c.def, u, P.items)`): before `D.line(lD, x0, y0, x1, y1); [[x0, y0, 1], [x1, y1, -1]].forEach(([x, y, sg]) => { D.line(lD, x, y, x + sg * t * Math.cos(a + 0.4), …); D.line(lD, x, y, x + sg * t * Math.cos(a - 0.4), …); });` (t = 0.5 h); after `D.line(lD, x0, y0, x1, y1); arrowHead(D, lD, x0, y0, x1, y1); arrowHead(D, lD, x1, y1, x0, y0);`.
  5. `rigging()`: the W_G arrow and each lifting-point arrow, `D.pline(lA, [tip, …], true)` → `D.solid(lA, [same three points], { opaque: true })`.
  6. `apps/crane-pick/ui/cranefig.js` `dxf()` and `apps/crane-pick/engine/truckgfx.js` `dxf()`, the `'dim'` primitive: when `D.dimArrows` (the Drawings tab's set) an opaque SOLID at each end (0.75 h × 0.3 h, at most half the line) in place of the two 45° ticks (0.35 h each side); otherwise the ticks as before. cranefig `'arrow'`: the head `D.solid(…, { opaque: true })` when `D.dimArrows`, else the outline as before.
  7. `apps/crane-pick/ui/drawings.js` (SBSEL): `SEL = { ids: new Set(), rng: '' }` in memory (nothing stored), `parseRange`, `runsOf`, `subsetDXF(D, list)` (Steel Bridge's, plus `dimArrows`); top bar "Print selected (n)" (`#dwg_printSel`) and "Download DXF of selected (n)" (`#dwg_dxfSel`); the sheet index: a bar "n of N sheets selected · All · None · Sheets [e.g. 5-10, 12] Tick · Print selected · Download DXF of selected" and a message, a tick-box column (`[data-dsel]`, header `#dwg_selAll`, indeterminate when some); `refreshSel()` after each draw and on each change (no redraw); `prt('sel')` prints the ticked sheets in sheet order (paper D half size as Print all); `download(true)` writes `<project>_lift_plan_sheets_<runs>.dxf`. `api.sel`, `api.parseRange`.
  8. In-tool notes (§6): the Drawings tab, "Dimensions: in decimal feet to 0.01 ft … filled arrowheads … Paper B: the title block is 1.3 in tall (paper D: 2.6 in), so the drawing area is 7.75 in tall."; the sheet-selection note under the index.
  9. CPPDF: `apps/crane-pick/index.html` script list after `'../../shared/report.js'`: `'../../shared/report-pdf.js'`; `apps/crane-pick/ui/report.js` `draw()`, after `SharedReport.mount(…)`: `if (window.SharedReportPdf) window.SharedReportPdf.attach(el.querySelector('#rptHost'), m, { file: \`${(A.P.title && A.P.title.name) || 'crane-lift-plan'}-report\` });`. Print report is kept; "Save PDF" after it. jsPDF 2.5.1 / svg2pdf.js 2.2.3 / MathJax 3.2.2 are loaded by the shared file on the first click only (approved 2026-11-30 for the shared file).
- **What changes in the DXF:** every DIM gets arrowheads (style SDA…); the clearance dimensions' open arrows, the rigging load arrows and the crane / vehicle figure dimension ticks become opaque SOLIDs; paper B: the title block (1.3 in, the footer strip, wrapped values) and, with the larger drawing area, some sheets at a larger scale (smoke project: rigging 1:96 → 1:64, route 1:720 → 1:600) and the cover on one sheet (was two; paper B 11 sheets, was 12). Paper D: only the arrowheads. The Plan tab's "Print plan view" (paper B) gets the new title block too. No value or text changes otherwise.
- **Decisions (stated in the tool where they have meaning):** dimensions stay decimal feet (note above); the selection is in memory only (no key); "Save PDF" beside Print report (kept, as the abutment tool).
- **Governing provision:** none (drawing / export only).
- **Check case:** smoke project (tests/smoke/crane-drawings.mjs): 6 DIMs, all `ar`, style SDA; rigging sheet 3 opaque arrowheads (W_G, H1, H2); lift plan 5 clearance dimensions → 10 arrowheads; paper B title block lines at 0.95 in and 1.8 in above the paper edge (0.5 + 0.45, 0.5 + 1.3); paper D at 3.1 in (0.5 + 2.6, unchanged). SBSEL "9, 3-4, x, 40" → sheets 3, 4, 9 ticked, "not read: x; no sheet 40 (sheets 1 to 11)"; DXF of sheets 3, 5, 9: 375 of 1,543 TEXT. Report PDF: 48 pages, 342 equations (0 not set), 11 § bookmarks with 21 subsections.
- **How verified:** `node tests/check-syntax.mjs`; `QUICK=1 node tests/engine/run.mjs` crane-* (19 files) and report-pdf; new smokes `tests/smoke/crane-drawings-select.mjs` (LDRA / SBTB / SBSEL, 4 checks) and `tests/smoke/crane-report-pdf.mjs` (3 checks); `tests/smoke/crane-drawings.mjs` updated deliberately: the index's "worked on" column moved one to the right (tick-box column) and paper B now 11 sheets (was 12: the cover fits one B sheet with the 7.75 in area); every other crane smoke re-run.
- **Saved data (§5):** none changed; no new key.
- **Other copies:** the sheet frame is a copy of apps/ps-bridge/ui/sheets.js (SBTB now in step for paper B); not moved to shared/.
- **Open item found (pending log):** on paper B, 7 of 11 sheets of the smoke project do not fit the area even at 1:4800 (their data tables / text blocks are wider or taller than the area at 0.10 in text; already so before this change, 7 of 12), e.g. the lift plan's table and notes reach into the title block. Display only; needs a paper-B layout (tables split to a continuation sheet, as Steel Bridge SBELB).

## 2026-12-08 — overnight run: verification against a published worked example (tests only)
- New `tests/engine/crane-verify.test.mjs` V1: mat sizing by required bearing area (a crane-mat supplier's load-spread guide, URL in the test; numbers from a web-search summary, the page not reachable from the session): 50 t reaction, 100 kPa allowable → 4.905 m² (52.797 ft², a 7.2662 ft square mat). `engine/ground.js bearing` with that mat (float 6 ft, 12 in timber, spread 1 : 1, γ = 0) gives q_g = 2,088.5 psf = 100.0 kPa: match. Difference (not an error): the tool adds the mat's weight γ t (timber 50 pcf assumed: +50 psf, 2.4 %), the source does not; conservative and shown in the tool's worked step. No calculation changed.

## 2026-12-08 — CPB: paper B (17 x 11) sheets that did not fit split over numbered continuation sheets   [drawing / export only: no computed value, no saved-data format, no key changed; paper-B DXF and prints change; paper D byte-identical]
- **Why:** pending/crane-pick.md open item (overnight run 2026-12-08, from the SBTB entry above). Engineer's decision (2026-12-08): lift plans are printed on 11 x 17 (paper B); fix it, as Steel Bridge's SBELB.
- **Problem (before):** with the smoke project of `tests/smoke/crane-drawings.mjs`, 7 of the 11 paper-B sheets did not fit the 14.75 x 7.75 in drawing area at any scale of the list (their tables and notes are 0.10 in text, the same size on paper at every scale), so `sheet()` fell to the last scale, 1:4800 (1" = 400'-0"), with `over` set: the plan of 1 or 2 in drawn as a speck and the tables / notes running past the area into the title block. Plotted size of the drawing (w x h, in) before: cover 15.27 x 6.45, lift plan 12.92 x 9.20, tandem plan 18.41 x 6.63, ground 18.31 x 9.74, crane sheets 19.88 x 5.08, 20.99 x 5.18, 20.95 x 5.18.
- **Change (paper B only, `apps/crane-pick/ui/drawset.js`):**
  1. `build()`: `const C = {…}, list = [];` → `const C = {…}; let list = [];`; `ah = AREA_H(opt.paper);` → `…, B = opt.paper === 'B';`; after `if (!sum.length) miss.push(['LIFT PLAN SHEETS', …]);` new `if (B) list = splitB(list, C, aw, ah);`. The notes and the cover pages: `blockPages(notesBlocks(P, ctx), aw, ah)` → `blockPages(…, aw, ah, B)` and `blockPages(coverBlocks(…), aw, ah)` → `blockPages(…, aw, ah, B)`. The sheet loop: `S2 = { ...S, paper: …` → `kAt = S.kAt ? (sheets.find(q => q.id === S.kAt) || {}).k : null, S2 = { ...S, kmin: Math.max(S.kmin || 1, kAt || 1), paper: …` (kAt is null on paper D: kmin as before).
  2. New (before `/* ---------- the set ---------- */`): `KVIEW = 480`, `fitKB(fn, c, kmin, aw, ah)` (the scale loop of `sheet()` on a scratch drawing), `viewParts(S, X)`, `groundParts(S, X)`, `splitB(list, C, aw, ah)`. splitB: a sheet with `partsB` that does not fit at any scale (fitKB null) is replaced by its parts, ids `id`, `idp2`, `idp3`…, titles `TITLE (i OF n)`, the first keeping the id (the Summary tab's drawing link, the selection); a sheet that fits stays one sheet. Parts of a lift / tandem plan (`viewParts`): the plan and the elevations together (`C.part 'view'`) where they fit at 1:480 or larger, else the plan (`'plan'`) and the elevations side by side (`'elev'`, `kAt` the plan's sheet: at the plan's scale or smaller; left out if no elevation can be drawn); then `blockPages(viewBlocks(C), aw, ah, true)` pages (scale AS NOTED). Ground (`groundParts`): the setups' plan panels, as many side by side on a sheet as fit at the scale of the first of them alone, then the `groundBlocks` pages.
  3. `viewSheet()`: `C.part` 'view' / 'plan' / 'elev' (returns before the table); no part: as before. New `viewBlocks(C)` (the LIFT DATA table, FLAGS, NOTES as blocks; the same texts).
  4. `groundTables()` → `groundBlocks(C)` (the same tables and notes as blocks; `key: 2` on the float, location and depth tables) and `groundTables(D, C)` drawing the blocks one under the other exactly as before (`table(… 0, 0 …)`, then each at `y − h`; notes `notesBlk(…, 110)`). `groundSheet()`: `C.only` (setup indexes) and `C.part 'panels'`.
  5. `notesBlk(…, plain)` → `notesBlk(…, plain, n0)`, the number `${i + 1}.` → `${n0 + i + 1}.` (n0 = 0 unless given); `blockDraw` passes `b.n0`. `blockPages(blocks, aw, ah)` → `blockPages(blocks, aw, ah, splitB)`: with splitB, `colSplit` (a table wider than the area over its columns, the first `b.key` columns (default 1) repeated, "(COLUMNS i OF n)", the fewest parts with the widths evened out) and `notesSplit` (a notes block taller than the area over its notes, "(CONTINUED)", numbering carried on) first. `blockPages` exported on `CranePickDrawSet` (tests).
  6. `apps/crane-pick/ui/cranefig.js`: `sheets()` entries get `partsB` and `fn: (D, C) => sheetFn(D, C.m, C.part, C.rows)` (was `sheetFn(D, C.m)`); `sheetFn(D, m, part, trs)`: 'tbl' (the input table of rows trs only), 'chart' (the load chart alone, kx 12, scale AS NOTED), 'pe' (plan and elevation), 'fig' (plan, elevation, chart), none: as before. The chart's notes moved verbatim into `chartNotes(D, m, lT, h, bb)` (same texts, same order). `partsB`: 'fig' where it fits at 1:480 or larger, else 'pe' and 'chart'; then the input table over 'tbl' sheets of the rows that fit.
  7. `apps/crane-pick/ui/drawings.js`: the Drawings tab's paper-B note states the behaviour (§6).
- **After (smoke project, paper B, 23 sheets, every one inside its area):** cover (1 OF 2) and (2 OF 2) (the lift summary "(COLUMNS 1 OF 2)" / "(2 OF 2)"), notes, lift plan 1:360 + its table / flags / notes sheet, tandem plan 1:240 (plan) + elevations 1:240 + table sheet, rigging 1:64 (unchanged), ground 1:240 (2 panels) + 1:240 (1 panel) + tables sheet, route 1:600 and vehicle 1:240 (unchanged), each crane: plan and elevation 1:240 / 1:360, load chart (AS NOTED), input table. Before: 11 sheets, 7 at 1:4800 and over.
- **Paper D:** not split (splitB, colSplit, notesSplit, partsB used only on B). Verified byte-identical DXF before / after for the smoke project: paper D (MD5 prefix 81df7ce4b7d6, 746,832 bytes) and paper D half size (ff7418e7feb3), and both with the aerial sheets on (git HEAD copy vs this change, same headless build).
- **Decisions (stated in the tool, Drawings tab note):** split only a sheet that does not fit at any scale; plan and elevations kept together up to 1:480 (1" = 40'-0"); elevations at the plan's scale or smaller; the load chart (not to scale) on its own sheet; continuation sheets of tables "AS NOTED"; a wide table split by columns with its key columns repeated.
- **Governing provision:** none (drawing / export only).
- **Check case:** smoke project above: lift plan (1 OF 2) at 1" = 30'-0" (plot 1:360), drawing 12.04 x 6.04 in, (2 OF 2) LIFT DATA 27 rows, FLAGS: NONE, NOTES 1-2; sheet "n OF 23" in every title block; the cover index lists all 23 titles; Print all (B) = 23 pages.
- **How verified:** `node tests/check-syntax.mjs`; `QUICK=1 node tests/engine/run.mjs crane` (19 files, 145 passed; `crane-dwg.test.mjs`: paper B ids = the D ids plus the continuation sheets, every B sheet not over and inside x 1.25-16.0, y 2.25-10.0 in; new test of `blockPages` column / notes splitting and the unchanged no-splitB call); `tests/smoke/crane-drawings.mjs` (paper B: the 23 ids, every sheet inside the area, scales ≤ 1:480, titles "(i OF n)", the cover index, Print all = 23) and `tests/smoke/crane-drawings-select.mjs` (every B sheet fits; the range "15, 6, 4-5, x, 40" on B, 23 sheets; before "9, 3-4" with 11) updated deliberately; every other crane-* smoke re-run (27 files pass; crane-tandem's scrubber check and home-projects are timing-flaky, pass on re-run and on the base copy). `tests/smoke/dxf-print-sheets.mjs` has no crane tool entry (not run for this tool).
- **Saved data (§5):** none changed; no new key (the sheet selection is in memory, by sheet id).
- **Other copies:** the block-sheet frame is a copy of apps/ps-bridge/ui/sheets.js; `colSplit` / `notesSplit` / the `n0` numbering are crane-only (not in the PS / Steel Bridge copies; paper-D output of all three unchanged).

## 2026-12-08 — CPB-360: paper-B continuation sheets keep a plan and its elevations together only at 1" = 30'-0" (1:360) or larger (engineer decision 2026-12-08 on the CPB pending item, #1915; was 1:480)   [display / export only; no computed result changes]
- **Problem:** CPB (#1915) kept a lift plan's plan and elevations (a crane sheet's plan, elevation and load chart) on one paper-B sheet where they fit at 1" = 40'-0" (1:480) or larger, the implementing chat's choice. The engineer asked for 1" = 30'-0" (1:360) or larger. At a smaller scale, the parts go on sheets of their own.
- **Where / before / after:**
  1. `apps/crane-pick/ui/drawset.js`, anchor `const KVIEW =`:
     - before: `const KVIEW = 480;   // the largest plot scale (1:480, 1" = 40'-0") …`
     - after: `const KVIEW = 360;   // the smallest plot scale (1:360, 1" = 30'-0"; engineer 2026-12-08, was 1:480) …`
     - The CPB header comment says 30'-0" (KVIEW).
  2. `splitB`, anchor `const X = { aw, ah,`: adds `kview: KVIEW,` to the X object passed to each sheet's `partsB`.
  3. `window.CranePickDrawSet` exports `KVIEW`.
  4. `apps/crane-pick/ui/cranefig.js` `partsB`, the crane sheet:
     - before: `kf && kf <= 480 ? [{ c: fig }]`
     - after: `kf && kf <= X.kview ? [{ c: fig }]`
     - One limit for both sheet kinds; the comment says 30'-0".
  5. `apps/crane-pick/ui/drawings.js` Drawings tab note, Paper B:
     - before: "a lift plan's plan and elevations together where they fit at 1" = 40'-0" or larger"
     - after: "a lift plan's plan and elevations (a crane sheet's plan, elevation and load chart) together only where they fit at 1" = 30'-0" or larger".
- **Governing provision:** none (drawing layout). No engine value, check or input changes.
- **Check case:**
  - A crane sheet whose plan, elevation and chart fit together only at 1:480: before, one sheet "(1 OF n)" with all three. After, the plan + elevation ('pe') and the chart on their own sheets.
  - The same sheet fitting at 1:360: unchanged (one sheet).
  - The smoke project's paper-B set is unchanged: 23 sheets. Lift plan 1:360, tandem plan 1:240, crane sheets 1:240 / 1:360 / 1:360, all at or under the limit.
- **How verified:**
  - `tests/smoke/crane-drawings.mjs`, new CPB-360 checks: `KVIEW` = 360; the crane `partsB` with a stubbed fit of 1:360 gives ['fig'] and with 1:480 starts with 'pe'; every first lift / tandem / crane sheet at 1:360 or larger. The 23 paper-B sheets are unchanged.
  - `QUICK=1 node tests/engine/run.mjs crane-dwg` and `node tests/check-syntax.mjs`.
  - `tests/smoke/dxf-print-sheets.mjs` still has no crane key. It needs the smoke's whole loaded-crane project and a known drawn rectangle, so it was not added here; paper-B printing stays covered by the Print all check in crane-drawings.
- **Saved data (§5):** none. **Other copies:** none (Steel Bridge's SBELB split has no plan + elevation join limit).

## 2026-12-10 — RPTOC — Report tab: the contents tree stays beside the report (pinned) in a narrower output panel   [UI only]
### Problem
- Engineer, 2026-12-10 (reported in Steel Bridge; the same rule here, pending note from the steel-bridge chat): the Report's navigation tree was a short box that scrolled away with the report. Verified in a browser at 1200 × 900: the report is 812 px wide, below the 1000 px container rule, which stacked the tree above the report as a static box (186 px; after scrolling, 746 px above the screen). At 1440 × 900 (1052 px) it was already beside the report.
### Where / before / after
- `apps/crane-pick/index.html` CSS (anchor `RPTOC (2026-12-10`). Before: `@container (max-width:999.98px){ #out .rp-body{grid-template-columns:minmax(0,1fr);} #out .rp-toc{position:static;max-height:220px;} #out .rp-doc{padding:0.3in 0.35in 0.5in;} }`. After: below 1000 px a 180 px sticky tree column beside the report (`top: calc(var(--rp-stick) + var(--rp-top))`, `max-height: calc(100vh − 150px − …)`, as the shared report's rule); stacked as before only below 560 px. As Steel Bridge (`fixlog/steel-bridge.md` RPTOC).
### Check case
- 1200 × 900: report 812 px, tree sticky, in view after scrolling (before: static, off screen). 1440 × 900: unchanged (sticky).
### How verified
- Browser measurements before / after; smoke tests listed in the PR.

## 2026-12-13 — PR: claude/a1213-popout-b5 (OPOP, pending-log item X-1) — output pop-out windows (shared/popout.js)   [DISPLAY ONLY; no computed value, key or saved-data format changed]
- **Request:** pending/crane-pick.md, note of 2026-12-10 from the steel-bridge chat (engineer: "make that standard across all my apps"; approved for every tool 2026-12-10), closed.
- **Where / before / after:**
  1. After the line (anchor) `<!-- Leaflet 1.9.4 and proj4js 2.11.0 (engineer-approved 2026-11-16; the versions and URLs Bridge Geometry.html already pins, CLAUDE.md §2) -->` added:
     ```
     <script src="../../shared/popout.js"></script>   <!-- OPOP (2026-12-13): output pop-out windows (?popout=<tab>: results only, read only); first script: it guards storage in a pop-out window -->
     ```
  2. `apps/crane-pick/ui/app.js`: After the line (anchor) `if (H) H.reset();` added:
     ```
         /* OPOP (2026-12-13; the Steel Bridge app's, engineer: "make that standard across all my apps"; shared/popout.js): the arrow beside each
            output tab opens it in a results-only window (index.html?popout=<tab>) that hides the inputs, writes nothing to storage and reloads
            when the main window's autosave (crane.project.current) changes. Display only. */
         if (window.SharedPopout) {
           SharedPopout.tabs({ bar: tb, tab: 'button[data-otab]', key: b => b.dataset.otab });
           SharedPopout.init({ tool: 'Crane Pick Analyzer', keys: [M.KEYS.current], hide: '#inputPanel,#hdrBtns', banner: { before: $('main') } });
         }
     ```
- **Behaviour:** an arrow (↗) after each output tab name opens that tab in a new results-only window (`?popout=<tab>`, any number of them): the input panel and the header buttons (#inputPanel, #hdrBtns) hidden, a "Results window (read only)" banner, the title "<tab> — <tool> (results window)". The window runs the tool's own start-up on what the main window saved, writes nothing to storage (shared/popout.js keeps its writes in memory) and reloads, scroll kept, when the autosave crane.project.current changes in the main window. The main window is unchanged except the arrows.
- **Governing provision:** none (display only).
- **Check case:** `node tests/smoke/crane-popout.mjs`: an arrow after every output tab; the Summary window hides the inputs, shows that tab, makes 0 real localStorage writes, reloads and reads the main window's new value after a change there; 0 console errors.
- **How verified:** the smoke above; `node tests/check-syntax.mjs`.
- **Other copies:** none (the shared file: fixlog/shared-popout.md).

## 2026-12-13 — CRDWIDX: Drawings tab, the sheet index beside the preview (Steel Bridge DWIDX)   [layout only; no computed result, drawing or stored data changes]
- **Request:** engineer, 2026-12-10 (Steel Bridge "and probably other apps"; pending log note from the steel-bridge chat): "in the drawings tab … move the sheet index to the left in a 1/3 screen width panel". The note is closed by this entry.
- **What:** the "Sheet index" section and the preview section side by side in a size container: grid `minmax(0,1fr) minmax(0,2fr)`, the index left (its table scrolling in about the preview's height, `max-height: calc(68vh + 40px)`, its header row sticky), the preview right. In the side-by-side layout the "Entered and worked on" column is hidden and its links are shown under each title (`.dwg-wo`), the index at 9 pt. Below 900 px of panel width (`@container (max-width:899.98px)`) they stack as before: the preview first, then the index with its own column. The index keeps its scroll position across a redraw (a row click redraws the tab).
- **Where (anchors), `apps/crane-pick/ui/drawings.js`:**
  1. `draw()`: before `lastBuild = B; const sh = B.sheets,` new `const ix0 = el.querySelector('.dwg-ix .tscroll'), ixTop = …;` and, after `el.innerHTML = …`, before `const zs = el.querySelector('#dwg_z')`, `{ const ix1 = …; if (ix1) ix1.scrollTop = ixTop; }`.
  2. The template: before, the preview `<div class="sec"><div class="secHead">${esc(cur.n + '. ' + cur.title)}` … then `<div class="sec"><div class="secHead">Sheet index</div>` …; after, `<div class="dwg-wrap"><div class="dwg-split">` + the index section (class `sec dwg-ix`) + the preview section (class `sec dwg-pv`) + `</div></div>`, contents unchanged except:
  3. The index table: `<th class="dwg-wc">Entered and worked on</th>`; each row's title cell gains `<div class="dwg-wo">` + the same links; the scale cell `class="dwg-sc"`; the last cell `class="dwg-wc"`.
  4. `css()`: after `.dwg-bar input.dwg-rng{width:9em;}` the rules `.dwg-wrap`, `.dwg-split`, `.dwg-ix .tscroll`, the sticky header, `.dwg-wo` / `.dwg-wc` / `.dwg-sc` and the `@container` block (as Steel Bridge's `dwg-css`).
  5. The CRDWIDX comment above `function draw()`.
- **Governing provision:** none (layout).
- **Check case:** the smoke project (one pick, one tandem lift, one route, a power line; 11 sheets), 1440 × 900 px: the index 347 px left of the 693 px preview (1/3 : 2/3), tops aligned, the worked-on links under the titles (31 links); a row click on the scrolled list previews that sheet and the list stays at its scroll. 390 px: stacked as before, the column shown.
- **Test changed deliberately:** `tests/smoke/crane-drawings.mjs` clicked the first `#dwgIdx tr:nth-child(3) [data-dgr]`; each link now exists twice (the column and its folded copy, one of them hidden), so it clicks the visible one (`>> visible=true`).
- **How verified:** new `tests/smoke/crane-drawings-index.mjs`; `crane-drawings.mjs` (with the selector above), `crane-drawings-select.mjs`, `crane-sheets.mjs` pass; screenshots at 1440 and 390 px checked (no overlapping text, no sideways scroll).
- **Saved data (§5):** none. **Other copies:** none.

## 2026-12-22 — PCLN: pending-log clean-up   [docs only; no tool code, result or saved data changes]
- **Why:** notes closed on 2026-12-13 had come back into `pending/crane-pick.md` when a merge script kept both sides of the pending-log conflicts. Each was checked against the code and this log, and the ones that are done were deleted. Details that were only in the deleted notes are kept here.
- **Closed:** verification against published worked examples (X-4, engineer 2026-12-13), sheet index beside the preview (CRDWIDX, #2057), output pop-out windows (OPOP, #2066).
- **Sources looked for on 2026-12-08 and not reachable (for a later comparison):** ITI "Ground bearing pressure – practical applications" slides; the CICA / CANZ guidance note (its sample outrigger reaction); an engrXiv paper on HDPE mats; a CSCE 2017 paper. Wanted: a worked outrigger-reaction example (rigid-body float loads from crane weights and CGs, e.g. a manufacturer's outrigger-load printout) and a Boussinesq stress-at-depth example.

## 2026-12-23 — OPOP3: pop-out window shows its own tab only   [DISPLAY ONLY; no computed value, key or saved-data format changed]
- **Request:** engineer 2026-12-23, first for the abutment calculator ("I just want to see that tab"), then "Yes, fix both gaps and the other pop-out windows".
- **Where:** `apps/crane-pick/ui/app.js`, the start-up lines with the anchor `SharedPopout.init(`.
- **Before:**
     ```
     SharedPopout.init({ tool: 'Crane Pick Analyzer', keys: [M.KEYS.current], hide: '#inputPanel,#hdrBtns', banner: { before: $('main') } });
     ```
- **After:**
     ```
     SharedPopout.init({ tool: 'Crane Pick Analyzer', keys: [M.KEYS.current], hide: '#hdr,#appFoot,#inputPanel', banner: { before: $('main') } });
     ```
- **Behaviour:** the window of an output tab shows that tab alone, over the full width, under the "Results window (read only)" line. Hidden besides the inputs: the page header (#hdr), the footer (#appFoot). The tab bar is hidden by `shared/popout.js`; a link that shows another tab opens it in the same window with "← Back to <its tab>" in that line (fixlog/shared-popout.md, OPOP3). The main window is unchanged.
- **Governing provision:** none (display only).
- **Check case:** `node tests/smoke/crane-popout.mjs`: nothing visible beside the tab, no tab bar, the tab at least 90 % of the window's width; another tab opens with the Back button in view, Back returns to the tab at the scroll it had; 0 storage writes, follows the main window; 0 console errors. On the code before, it fails ("hidden in the window").
- **How verified:** the smoke above; every output tab opened in its window and its content compared with the same tab of the main window; `node tests/check-syntax.mjs`.
- **Other copies:** none (the shared file: fixlog/shared-popout.md).

## 2026-12-25 — PR: claude/drawing-sheet-arrows-1225 (SHNAV) — Drawings tab: previous / next sheet arrows on the preview   [display only; no result changes]
- **Why (engineer, 2026-12-25):** the Steel Bridge app's sheet arrows in every app with drawings.
- **Where:** `apps/crane-pick/ui/drawings.js`, `viewer = SharedDxf.viewer(el.querySelector('.dwg-box'), …)`.
- **After:** the options gain `nav: { list: sh, cur, go: id => set('sheet', id) }`.
- **Behaviour:** ▲ previous and ▼ next sheet after +, − and Fit; a click shows the sheet as the Sheet list does. Details: `fixlog/shared-dxf.md` (SHNAV). No key, saved format, DXF or print output changes.
- **How verified:** `tests/smoke/drawings-nav.mjs --tool crane`.

## 2026-12-29 — PR: claude/fraction-input — number fields take fractions (FRAC)   [data entry]
- **Before:** Chrome and Edge drop "/" and a space typed in a number field, without a message: 3/4 was read as 34, 1/8 as 18, 1 3/4 as 134.
- **After:** 3/4, 1 3/4, 1-3/4 and -1/2 are read as 0.75, 1.75, 1.75 and -0.5; the field shows the decimal once it is left. Decimals are entered as before.
- **To re-apply:** `<script src="../../shared/fraction-input.js"></script>` in the head, before the app's own scripts.
- The number boxes here are text boxes; a fraction was refused as not a number.
- No formula, factor, unit or saved format changed (governing provision: none, data entry). **Check:** type `1 3/4` in a dimension field and press Tab: it shows 1.75. Tests: `tests/smoke/fraction-entry.mjs`, `tests/engine/shared-fraction-input.test.mjs`. The script itself: `fixlog/shared-fraction-input.md`.
