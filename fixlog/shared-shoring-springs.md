# Fix log: shared/shoring-springs.js

Loaded by `apps/sheet-pile-wall/index.html` and `apps/soldier-pile-wall/index.html`.

## 2026-12-31 — PR #2324: https://github.com/mlococo88/All-Structural/pull/2324 — [CALC] deflection on soil springs, stage by stage
- **What:** new file: `ref`, `api`, `k91`, `beam`, `stiff`, `run`.
- **Provision, check case:** `fixlog/sheet-pile-wall.md`, the same date and PR.
- **How verified:** `node tests/engine/run.mjs shoring-springs`.
