# Fix log: shared/shoring-connect.js

Loaded by `apps/sheet-pile-wall/index.html` and `apps/soldier-pile-wall/index.html`.

## 2026-12-31 — PR #2320: https://github.com/mlococo88/All-Structural/pull/2320 — [CALC] connections of the supports: anchor plates, webs, stiffeners, brackets, welds
- **What:** new file: `support`, `web`, `stiff`, `bracket`, `flat`.
- **Provision, check case:** `fixlog/sheet-pile-wall.md`, the same date and PR.
- **How verified:** `node tests/engine/run.mjs shoring`; `node tests/smoke/shoring-walls.mjs`.
