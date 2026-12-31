# Fix log — shared/shoring-wall.js (`window.SharedShoringWall`)

Loaded by `apps/sheet-pile-wall/index.html`, `apps/soldier-pile-wall/index.html`. A value for the other wall is worked on the same line (`kind` "sheet" or "soldier"), so test both apps after a change.

## 2026-12-31 — PR #2312: https://github.com/mlococo88/All-Structural/pull/2312 — [CALC] new file
- **What:** Equilibrium of the wall: embedment, support loads, shear, moment, deflection. Cantilever (simplified method), one support (free earth support), several supports (hinges at the supports), sheet piles per foot or single piles.
- **Before:** no file. **After:** `shared/shoring-wall.js`; its header gives the functions and units. To re-apply, copy the file; no other tool uses it.
- **Governing provision:** AASHTO LRFD 10th Ed. Arts. 3.11.5.6, 11.8.4.1; GEC 4; Broms (1964) for single piles in clay; Caltrans Trenching and Shoring Manual (2025) Eq. 7-2-1 for the passive width of a single pile, 0.08φ at most 3 (`archOf`, `pasWidth`).
- **Check case:** sheet piles, dry sand φ 30°, 120 pcf, H 15 ft, one support at 4 ft, passive safety factor 1.5: 27 + 6.6D − 0.8D² − 0.0667D³ = 0, D = 7.698 ft; T = 4.5 + 0.6D − 0.1D² = 3.193 kip/ft; M at zero shear (12.64 ft) = 14.12 kip-ft/ft.
- **How verified:** `node tests/engine/run.mjs shoring-wall shoring-published`; `node tests/smoke/shoring-walls.mjs`.
- **Other copies:** none. **Open items:** `pending/sheet-pile-wall.md`, `pending/soldier-pile-wall.md`.

## 2026-12-31 — PR #2321: https://github.com/mlococo88/All-Structural/pull/2321 — [CALC] stages where the supports are taken out
- **What:** `solve` takes `rem`; `over`, `behind`: one low brace; `multi` works with no diagram; the message for a support set too low.
- **Provision, check case:** `fixlog/sheet-pile-wall.md`, the same date and PR.
- **How verified:** `node tests/engine/run.mjs shoring`; `node tests/smoke/shoring-walls.mjs`.

## 2026-12-31 — PR #2324: https://github.com/mlococo88/All-Structural/pull/2324 — [CALC] deflection on soil springs, stage by stage
- **What:** `behind(W, m, q, up)`: `up` gives the passive pressure behind the wall above the excavation, on the full pile spacing.
- **Provision, check case:** `fixlog/sheet-pile-wall.md`, the same date and PR.
- **How verified:** `node tests/engine/run.mjs shoring`; `node tests/smoke/shoring-walls.mjs`.
