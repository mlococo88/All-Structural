# Fix log — shared/shoring-view3d.js (`window.SharedShoringView3d`)

Loaded by `apps/sheet-pile-wall/index.html`, `apps/soldier-pile-wall/index.html`. A value for the other wall is worked on the same line (`kind` "sheet" or "soldier"), so test both apps after a change.

## 2026-12-31 — PR #2312: https://github.com/mlococo88/All-Structural/pull/2312 — new file
- **What:** The 3D view (three.js r128, OrbitControls 0.128.0, loaded when the tab is first opened).
- **Before:** no file. **After:** `shared/shoring-view3d.js`; its header gives the functions and units. To re-apply, copy the file; no other tool uses it.
- **Governing provision:** none.
- **Check case:** no computed result of its own; the design it shows is checked in `fixlog/sheet-pile-wall.md`.
- **How verified:** `node tests/engine/run.mjs shoring-app`; `node tests/smoke/shoring-walls.mjs`.
- **Other copies:** none. **Open items:** `pending/sheet-pile-wall.md`, `pending/soldier-pile-wall.md`.

## 2026-12-31 — PR #2319: https://github.com/mlococo88/All-Structural/pull/2319 — wales drawn the wrong way round
- **What:** wales with their webs level, tiebacks through the middle of the wale.
- **Why, before / after:** `fixlog/sheet-pile-wall.md`, the same date and PR.
- **How verified:** `node tests/engine/run.mjs shoring-app`; `node tests/smoke/shoring-walls.mjs`.

## 2026-12-31 — PR #2321: https://github.com/mlococo88/All-Structural/pull/2321 — [CALC] stages where the supports are taken out
- **What:** the braces; the view opens at the full excavation.
- **Provision, check case:** `fixlog/sheet-pile-wall.md`, the same date and PR.
- **How verified:** `node tests/engine/run.mjs shoring`; `node tests/smoke/shoring-walls.mjs`.
