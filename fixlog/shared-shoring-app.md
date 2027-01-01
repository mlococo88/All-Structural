# Fix log — shared/shoring-app.js (`window.SharedShoringApp`)

Loaded by `apps/sheet-pile-wall/index.html`, `apps/soldier-pile-wall/index.html`. A value for the other wall is worked on the same line (`kind` "sheet" or "soldier"), so test both apps after a change.

## 2026-12-31 — PR #2312: https://github.com/mlococo88/All-Structural/pull/2312 — new file
- **What:** Page shell, project, autosave, Undo, check summary.
- **Before:** no file. **After:** `shared/shoring-app.js`; its header gives the functions and units. To re-apply, copy the file; no other tool uses it.
- **Governing provision:** none.
- **Check case:** no computed result of its own; the design it shows is checked in `fixlog/sheet-pile-wall.md`.
- **How verified:** `node tests/engine/run.mjs shoring-app`; `node tests/smoke/shoring-walls.mjs`.
- **Other copies:** none. **Open items:** `pending/sheet-pile-wall.md`, `pending/soldier-pile-wall.md`.

## 2026-12-31 — PR #2317: https://github.com/mlococo88/All-Structural/pull/2317 — [CALC] least active pressure for sand with cohesion; earthquake message on a steep slope
- **What:** cautions above the result tabs.
- **Before / after, provision, check case:** `fixlog/sheet-pile-wall.md`, the same date and PR.
- **How verified:** `node tests/engine/run.mjs shoring`; `node tests/smoke/shoring-walls.mjs`.

## 2026-12-31 — PR #2324: https://github.com/mlococo88/All-Structural/pull/2324 — several design sections in one project
- **What:** the "Design sections" box, the choice above the input tabs, the other sections in the check summary; `sections()`, `section(i)`; a link can name a section (`out|sum||1`).
- **Provision, check case:** no calculation changed. `fixlog/sheet-pile-wall.md`, the same date and PR.
- **How verified:** `node tests/engine/run.mjs shoring`; `node tests/smoke/shoring-walls.mjs`.

## 2027-01-01 — [#2335](https://github.com/mlococo88/All-Structural/pull/2335) — SHSC: a link to a worked step no longer pushes the page up   [layout only: no result, saved key or format changed]
- **Problem:** clicking a check scrolled the output panel to the step, and sometimes the whole page with it: the title bar went off the top and a blank band showed at the bottom (up to 342 px). The hidden text that KaTeX puts beside each equation is positioned against the page, so the page was taller than the window.
- **Where:** `shared/shoring-app.css`, rule `#out`.
- **Before:** `#out{flex:1 1 auto;min-height:0;overflow-y:auto;`. **After:** `#out{flex:1 1 auto;min-height:0;position:relative;overflow-y:auto;`. The input panel already has it.
- **Loaded by:** `apps/sheet-pile-wall`, `apps/soldier-pile-wall`, `apps/mse-wall`, `apps/drilled-shaft`.
- **Check case:** 1500 × 950 window, click every line of the check summary. Largest scroll of the page, before and after: Drilled Shaft 342 and 0 px, Sheet Pile Wall 341 and 0, MSE Wall 228 and 0.
- **How verified:** that measurement; `tests/smoke/drilled-shaft.mjs` (now checks it), `tests/smoke/shoring-walls.mjs`, `tests/smoke/mse-wall.mjs`.
