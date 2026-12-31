# Fix log — shared/shoring-inputs.js ((registers its tabs with `SharedShoringApp`))

Loaded by `apps/sheet-pile-wall/index.html`, `apps/soldier-pile-wall/index.html`. A value for the other wall is worked on the same line (`kind` "sheet" or "soldier"), so test both apps after a change.

## 2026-12-31 — PR #2312: https://github.com/mlococo88/All-Structural/pull/2312 — new file
- **What:** The input tabs.
- **Before:** no file. **After:** `shared/shoring-inputs.js`; its header gives the functions and units. To re-apply, copy the file; no other tool uses it.
- **Governing provision:** none.
- **Check case:** no computed result of its own; the design it shows is checked in `fixlog/sheet-pile-wall.md`.
- **How verified:** `node tests/engine/run.mjs shoring-app`; `node tests/smoke/shoring-walls.mjs`.
- **Other copies:** none. **Open items:** `pending/sheet-pile-wall.md`, `pending/soldier-pile-wall.md`.

## 2026-12-31 — PR #2317: https://github.com/mlococo88/All-Structural/pull/2317 — [CALC] least active pressure for sand with cohesion; earthquake message on a steep slope
- **What:** `soil.clayMin` shown for layers with cohesion; `eq.Kae`.
- **Before / after, provision, check case:** `fixlog/sheet-pile-wall.md`, the same date and PR.
- **How verified:** `node tests/engine/run.mjs shoring`; `node tests/smoke/shoring-walls.mjs`.

## 2026-12-31 — PR #2318: https://github.com/mlococo88/All-Structural/pull/2318 — [CALC] railroad surcharge (Cooper E80) and the BNSF/UPRR limits
- **What:** "Add a railroad track", its fields, the switch for the limits.
- **Provision, check case:** `fixlog/sheet-pile-wall.md`, the same date and PR.
- **How verified:** `node tests/engine/run.mjs shoring`; `node tests/smoke/shoring-walls.mjs`.

## 2026-12-31 — PR #2319: https://github.com/mlococo88/All-Structural/pull/2319 — wales drawn the wrong way round
- **What:** "Gap between webs" and the note on the direction of the wale.
- **Why, before / after:** `fixlog/sheet-pile-wall.md`, the same date and PR.
- **How verified:** `node tests/engine/run.mjs shoring-app`; `node tests/smoke/shoring-walls.mjs`.

## 2026-12-31 — PR #2320: https://github.com/mlococo88/All-Structural/pull/2320 — [CALC] connections of the supports: anchor plates, webs, stiffeners, brackets, welds
- **What:** the switch and the box "Connections" of each support.
- **Provision, check case:** `fixlog/sheet-pile-wall.md`, the same date and PR.
- **How verified:** `node tests/engine/run.mjs shoring`; `node tests/smoke/shoring-walls.mjs`.

## 2026-12-31 — PR #2321: https://github.com/mlococo88/All-Structural/pull/2321 — [CALC] stages where the supports are taken out
- **What:** the box "Taking the supports out".
- **Provision, check case:** `fixlog/sheet-pile-wall.md`, the same date and PR.
- **How verified:** `node tests/engine/run.mjs shoring`; `node tests/smoke/shoring-walls.mjs`.

## 2026-12-31 — PR #2324: https://github.com/mlococo88/All-Structural/pull/2324 — several design sections in one project
- **What:** "this section only" in the heads of the boxes on the Basis and Factors tabs that belong to one section.
- **Provision, check case:** no calculation changed. `fixlog/sheet-pile-wall.md`, the same date and PR.
- **How verified:** `node tests/engine/run.mjs shoring`; `node tests/smoke/shoring-walls.mjs`.

## 2026-12-31 — PR #2324: https://github.com/mlococo88/All-Structural/pull/2324 — [CALC] deflection on soil springs, stage by stage
- **What:** the box "Deflection", the lock-off load, the movements of a layer.
- **Provision, check case:** `fixlog/sheet-pile-wall.md`, the same date and PR.
- **How verified:** `node tests/engine/run.mjs shoring`; `node tests/smoke/shoring-walls.mjs`.
