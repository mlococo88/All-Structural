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

## 2026-12-09 — REVX-R: the builder makes strand bar types and U-shaped bars   [tools/revit/build_model.py; no computed results]
- **Request:** PS Bridge's strands and mild reinforcement in the Revit export (engineer 2026-12-09, decision (c); fixlog/ps-bridge.md REVX-R).
- **`tools/revit/build_model.py`:**
  - after `BAR_DIA = {…}`: new `BAR_DIA.update({'0.5 in strand': 0.5, '0.6 in strand': 0.6, '0.7 in strand': 0.7})`.
  - `bar_type(size, create)`: before `pat = re.compile(r'^(#|no\.?\s*)?\s*' + num + …)` → after `… + re.escape(num) + …` (the same for "#5"; a strand size has a "."); before `for bt in types:` (the diameter match) → after `for bt in ([] if 'strand' in size else types):` (a 0.6 in strand was matched to #5, 0.625 in, within 0.03 in; a 0.5 in strand to #4).
  - `make_bar(b, host, bt, view)`: before `d1 = (last segment); norm = d0.CrossProduct(d1).Normalize()` → after the first later segment not parallel to the first gives the plane (`c = d0.CrossProduct(d1); if c.GetLength() > 1e-6: norm = c.Normalize(); break`), else as before. A U-shaped stirrup's last leg is parallel to its first: the cross product was zero and every such bar failed ("zero vector").
- `tools/revit/AllStructural_Build.dyn` and `shared/revit-dyn.js` regenerated (`python3 tools/revit/update_dyn.py`). `tools/revit/FORMAT.md`: the rebar `size` may be a strand size.
- **Check case:** new test in `tests/engine/revit-builder.test.mjs`: a 0.6 in strand bar ("Created rebar bar type 0.6 in strand", not the mock project's #5) and two U-shaped #4 stirrups ("Made rebar V: 2"; before: FAILED, zero vector). The committed sample model is unchanged.
- **Tools that use it (§3):** Steel Bridge Design (its bars: none with parallel end legs, no strands; its model file unchanged), Prestressed Bridge Design. Tests run: revit-export, revit-builder, sb-revit, psbridge-revit; smokes steel-bridge-revit, ps-bridge-revit.

## 2026-12-09 — REVX-4 (PS Bridge): text notes in the sheets' views   [shared/revit-export.js, tools/revit/build_model.py; no computed results]
- **Request:** PS Bridge's girder elevations carry notes of the strand pattern and debond lengths (engineer 2026-12-09, decision (e); fixlog/ps-bridge.md REVX-4).
- **`shared/revit-export.js` `M.setSheets`:** after the `(v.dims || []).forEach(…)` reference check, new `(v.notes || []).forEach(n => { if (!String(n.text || '').trim()) bad.push(\`view ${v.id}: a note without text\`); });`. A view without notes is checked as before.
- **`tools/revit/build_model.py`:** new `make_note(vw, n, scale)`: `TextNote.Create(doc, vw.Id, at + unit(away) × rows × ROW × scale, text with \n → \r, doc.GetDefaultElementTypeId(ElementTypeGroup.TextNoteType))`, width `w / 12` when given. New `view_rows(v)`: before `rows_ = [float(max([d.get('rows', 1) for d in v.get('dims', [])] or [0])) + 1.0 for v in vs]` → after `rows_ = [view_rows(v) for v in vs]`, which is the same for a view without notes and for one with notes the larger of that and each note's rows + 0.5 × its line count, + 1. In `build_sheets`, after each view's dimensions: `attempt_s(made, 'text notes', …, make_note(vw, n, k))`.
- `tools/revit/mock_revit.py`: `TextNote.Create` (checks an XYZ position, non-empty text, no \n), `ElementTypeGroup.TextNoteType`, `Doc.GetDefaultElementTypeId`. `tools/revit/FORMAT.md`: the `notes` item. `.dyn` and `shared/revit-dyn.js` regenerated.
- **Check case:** `tests/engine/psbridge-revit.test.mjs` "sheets": "Made text notes: 5" with 0 FAILED; Steel Bridge's block (no notes) builds as before (sb-revit "sheets": Made sheets 3, views 7, grids 9, reference planes 42, dimensions 15).
- **Tools that use it (§3):** Steel Bridge Design (no notes: its file and stacking unchanged), Prestressed Bridge Design. Tests run: revit-export, revit-builder, sb-revit, psbridge-revit, psbridge-model; smokes steel-bridge-revit, ps-bridge-revit; check-syntax.
