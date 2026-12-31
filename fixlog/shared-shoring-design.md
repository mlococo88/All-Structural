# Fix log — shared/shoring-design.js (`window.SharedShoringDesign`)

Loaded by `apps/sheet-pile-wall/index.html`, `apps/soldier-pile-wall/index.html`. A value for the other wall is worked on the same line (`kind` "sheet" or "soldier"), so test both apps after a change.

## 2026-12-31 — PR #2312: https://github.com/mlococo88/All-Structural/pull/2312 — [CALC] new file
- **What:** The whole design: construction stages, load cases, checks, worked steps.
- **Before:** no file. **After:** `shared/shoring-design.js`; its header gives the functions and units. To re-apply, copy the file; no other tool uses it.
- **Governing provision:** AASHTO LRFD 10th Ed. Arts. 3.4.1, 3.11.5, 11.8, 11.9; AISC 360-16 (ASD) for general shoring.
- **Check case:** the check case of `fixlog/sheet-pile-wall.md`, through the whole design.
- **How verified:** `node tests/engine/run.mjs shoring-app`; `node tests/smoke/shoring-walls.mjs`.
- **Other copies:** none. **Open items:** `pending/sheet-pile-wall.md`, `pending/soldier-pile-wall.md`.

## 2026-12-31 — PR #2317: https://github.com/mlococo88/All-Structural/pull/2317 — [CALC] least active pressure for sand with cohesion; earthquake message on a steep slope
- **What:** `run`: `cautions`, the earthquake message, no earthquake model when it is off; `pressures`: the least pressure as its own steps.
- **Before / after, provision, check case:** `fixlog/sheet-pile-wall.md`, the same date and PR.
- **How verified:** `node tests/engine/run.mjs shoring`; `node tests/smoke/shoring-walls.mjs`.

## 2026-12-31 — PR #2318: https://github.com/mlococo88/All-Structural/pull/2318 — [CALC] railroad surcharge (Cooper E80) and the BNSF/UPRR limits
- **What:** `railLimits` and its checks, the worked steps of a track, a caution on wall friction beside a track; checks of one group stand together.
- **Provision, check case:** `fixlog/sheet-pile-wall.md`, the same date and PR.
- **How verified:** `node tests/engine/run.mjs shoring`; `node tests/smoke/shoring-walls.mjs`.

## 2026-12-31 — PR #2320: https://github.com/mlococo88/All-Structural/pull/2320 — [CALC] connections of the supports: anchor plates, webs, stiffeners, brackets, welds
- **What:** `connect`, its checks in the group of each support.
- **Provision, check case:** `fixlog/sheet-pile-wall.md`, the same date and PR.
- **How verified:** `node tests/engine/run.mjs shoring`; `node tests/smoke/shoring-walls.mjs`.

## 2026-12-31 — PR #2321: https://github.com/mlococo88/All-Structural/pull/2321 — [CALC] stages where the supports are taken out
- **What:** `stagesOf` adds the removal stages; `on`, `T`, `B`, `hs` of a case; `br`, the loads on the permanent braces; `work` for one low brace; the anchor loads shown in `vertical`.
- **Provision, check case:** `fixlog/sheet-pile-wall.md`, the same date and PR.
- **How verified:** `node tests/engine/run.mjs shoring`; `node tests/smoke/shoring-walls.mjs`.

## 2026-12-31 — PR #2324: https://github.com/mlococo88/All-Structural/pull/2324 — [CALC] deflection on soil springs, stage by stage
- **What:** `springs`: calls the springs and writes their worked steps; the deflection, its limits and the caution use them; `res.spr`.
- **Provision, check case:** `fixlog/sheet-pile-wall.md`, the same date and PR.
- **How verified:** `node tests/engine/run.mjs shoring`; `node tests/smoke/shoring-walls.mjs`.
