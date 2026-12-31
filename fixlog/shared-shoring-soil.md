# Fix log — shared/shoring-soil.js (`window.SharedShoringSoil`)

Loaded by `apps/sheet-pile-wall/index.html`, `apps/soldier-pile-wall/index.html`. A value for the other wall is worked on the same line (`kind` "sheet" or "soldier"), so test both apps after a change.

## 2026-12-31 — PR #2312: https://github.com/mlococo88/All-Structural/pull/2312 — [CALC] new file
- **What:** Earth, water, surcharge and earthquake pressures, all unfactored and kept apart (EH, ES, LS, WA, EQ, PP): `ka`, `kp`, Mononobe-Okabe, clay layers (φ = 0) with their least pressure, seepage, strip / line / point loads by the elastic solution, apparent pressure diagrams.
- **Before:** no file. **After:** `shared/shoring-soil.js`; its header gives the functions and units. To re-apply, copy the file; no other tool uses it.
- **Governing provision:** AASHTO LRFD 10th Ed. Arts. 3.11.5.3, 3.11.5.6, 3.11.5.7, 3.11.6.1, 3.11.6.2, 11.6.5.3, 11.8.6; GEC 4.
- **Check case:** φ 30°: K_a = tan²(45 − 15) = 1/3, K_p = 3. Sand behind several supports: K_a γ H² / (1.5H − 0.5H_1 − 0.5H_n+1) = 0.310(0.125)(50)²/(75 − 5 − 5) = 1.490 ksf (Caltrans Bridge Design Practice 11.2.4). K_AE at φ 30°, k_h 0.15, no wall friction = 0.433.
- **How verified:** `node tests/engine/run.mjs shoring-soil shoring-published`; `node tests/smoke/shoring-walls.mjs`.
- **Other copies:** none. **Open items:** `pending/sheet-pile-wall.md`, `pending/soldier-pile-wall.md`.

## 2026-12-31 — PR #2317: https://github.com/mlococo88/All-Structural/pull/2317 — [CALC] least active pressure for sand with cohesion; earthquake message on a steep slope
- **What:** `side`: least active pressure of a drained layer with cohesion; new outputs `raw`, `mn`. `model`: `eq.Kae` in place of Mononobe-Okabe.
- **Before / after, provision, check case:** `fixlog/sheet-pile-wall.md`, the same date and PR.
- **How verified:** `node tests/engine/run.mjs shoring`; `node tests/smoke/shoring-walls.mjs`.

## 2026-12-31 — PR #2318: https://github.com/mlococo88/All-Structural/pull/2318 — [CALC] railroad surcharge (Cooper E80) and the BNSF/UPRR limits
- **What:** `rail`: one track as a strip; `one` takes the type `rail`.
- **Provision, check case:** `fixlog/sheet-pile-wall.md`, the same date and PR.
- **How verified:** `node tests/engine/run.mjs shoring`; `node tests/smoke/shoring-walls.mjs`.
