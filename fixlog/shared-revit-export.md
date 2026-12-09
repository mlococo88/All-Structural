# Fix log — shared/revit-export.js (window.SharedRevitExport) and tools/revit/

## 2026-12-09 — REVX-1: new Revit export toolkit (browser half, Dynamo builder, format, lessons)   [NEW FILES; geometry only, no engineering value; loaded by no tool yet]
### Request (engineer, 2026-12-08 / 2026-12-09)
Export to Revit with true 3D geometry. The toolkit lives in this repo: `shared/revit-export.js` (browser half) and `tools/revit/` (the Dynamo builder, its README, LESSONS.md and the format spec). Engineer 2026-12-09: "Revit export first".
### Where
- `shared/revit-export.js`: ported from the trial's geometry module (a single-span DOT sample bridge built in Revit 2025 with 0 failures), made generic:
  - 2D: `area2`, `untangle`, `simplify(P, tol)`, `ladder`, `earclip` (best ear; a quad keeps its first valid diagonal), `rect`, `circle`.
  - Solids: `prism`, `loft`, `box`, `addFace` (planar to 1e-6 ft, else triangulated), `finish`, `volume`, `exportFaces`, `transform`.
  - Checks: `meshCheck` (closed, warp ≤ 1e-5 ft, edge ≥ 0.003 ft, volume > 0; strict adds slivers ≥ 2° and self-intersection), `modelCheck`. Ported from the trial's `check_mesh.py`, plus the volume test.
  - File: `model({ tag, name, coords, level })` with `comp`, `inst` (one piece placed by frames: studs, bolts) and `bar`; `write` (ASCII, 1e-6 ft); `read`; `download`.
- `tools/revit/build_model.py`: the trial's `build_bridge.py`, made generic:
  - the tag comes from the file;
  - stages come from the file (plus `"all"`);
  - materials can be overridden in the file;
  - new: `instances` (built once, placed with `SolidUtils.CreateTransformed`, merged or one element each) and `params` (text instance parameters in the shared-parameter group "All-Structural"; "Mark" goes to the built-in Mark);
  - the format and version are checked.
  The rebar and concrete-family code is unchanged from the trial.
- `tools/revit/AllStructural_Build.dyn`: the trial's graph with new node ids and names and the generic script (`update_dyn.py` embeds it).
- `tools/revit/mock_revit.py`: the trial's mock, extended (Transform, SolidUtils, parameter bindings; takes the file as an argument; exit code 1 on FAILED).
- `tools/revit/README.md`, `LESSONS.md` (project details removed), `FORMAT.md`, `sample-model.json`.
### Check cases (tests/engine/revit-export.test.mjs, revit-builder.test.mjs)
- Volumes:
  - box 2 × 3 × 4 = 24 ft³;
  - L prism 6 ft² × 2 = 12 ft³;
  - sheared loft 1 × 1 × 5 = 5 ft³;
  - sloped top z = 1 + 0.1x over 4 × 2: 8 + 0.1(16/2)(2) = 9.6 ft³.
- untangle of (0,0)(10,0)(10,4)(3,4)(5,6)(5,3)(0,3): cut at (5,4), area 35 ft².
- meshCheck flags an open face, a warped face, a 0.002 ft edge, a sliver (concrete only) and overlapping shells.
- The sample model dry-runs in the mock with 0 FAILED: deck 1, steel 1, studs 6 (merged), bearings 2, rebar S1 2.
### How verified
`QUICK=1 node tests/engine/run.mjs revit-export revit-builder`; `python3 tools/revit/mock_revit.py tools/revit/sample-model.json`; `node tests/check-syntax.mjs`. Not yet run in Revit: the first real run is the sample model (README "Check run" / "Build").
### Tools that load it
None yet. Steel Bridge's export (girders, attachments, deck) follows in its own PR.
### Open items
- First run in Revit of the generic builder (the new parts: instances, parameters). Send the build_log.txt.

## 2026-12-09 — REVX-2: first tool loads it
- `apps/steel-bridge/index.html` loads `shared/revit-export.js` for its Export to Revit (fixlog/steel-bridge.md REVX-2). No change to the shared file.

## 2026-12-09 — DKG: meshCheck's self-intersection test sweeps bounding boxes   [speed only; same result]
- **Why:** the Steel Bridge export placed by Bridge Geometry lofts the deck through every grid step. The strict check tested every pair of triangles, O(T²), which took about 7 s for the default bridge.
- **Where:** `meshCheck`, the `if (strict) {` block.
  - Before: `for (let i …) for (let j …) { if (i === j || shared vertex) continue; for each edge of i: segHitsTri(edge, triangle j) }`.
  - After: each triangle's bounding box. The triangles are sorted by x-min, then swept. Only pairs whose boxes overlap in x, y and z, with no shared vertex, are tested, both ways (`hit(i, j) + hit(j, i)`). An edge can cross a triangle only at a point inside both boxes, so `selfHits` is the same count.
- **Check:** `tests/engine/revit-export.test.mjs`, "the same count as testing every pair of triangles". The test keeps the old double loop as the reference and compares it on 5 solids: a box, two overlapping boxes, three crossing boxes, two overlapping cylinders, and a warped loft. The counts are equal, and the overlapping cases are > 0.
- **Tools that load it:** Steel Bridge (`apps/steel-bridge/index.html`); its tests sb-revit and sb-deckgeo pass.

## 2026-12-09 — REVX-4: the optional `sheets` block   [NEW FIELD in the model file (version stays 1: older builders ignore it); no computed results]
- **Request:** engineer 2026-12-09: "can the dynamo script create sheet files too in revit?"; answers: framing plan, girder elevations, typical section; the first title block loaded; with dimensions.
- **Where:** `model()` gets `M.setSheets(S)`. It checks that grid and plane names and view ids are unique, that every dimension's references are a grid or plane, and that every sheet's views exist; it throws otherwise. `plain()` (and so `write()`) carries `sheets` as given. The header API lists it.
- **Loaded by (CLAUDE.md §3):** Steel Bridge Design only (tests: revit-export, sb-revit, sb-deckgeo, revit-builder).
- **Check case:** `tests/engine/sb-revit.test.mjs` "sheets": the default project's block passes `setSheets`, and the file dry-runs in the mock builder (Made sheets 3, views 7, grids 9, reference planes 42, dimensions 15).
