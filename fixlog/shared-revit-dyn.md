# Fix log: shared/revit-dyn.js

## 2026-12-09 — REVX-3: new file, the Dynamo graph for download   [NEW FILE; generated; no computed results]
- **Request:** engineer 2026-12-09: "Can the .dyn file be available for download right from the app too?"
- **What:** `shared/revit-dyn.js` (`window.SharedRevitDyn = { file, text, download() }`) holds `tools/revit/AllStructural_Build.dyn` as a JavaScript string. An app opened from `file://` cannot read a local file (CLAUDE.md §1), so the graph travels in a `.js` file.
- **Generated, not edited:** `tools/revit/update_dyn.py` now writes it after embedding `build_model.py` in the `.dyn`. `tests/engine/revit-builder.test.mjs` fails if its text differs from the `.dyn`.
- **Loaded by (CLAUDE.md §3):** Steel Bridge Design (`apps/steel-bridge/index.html`) only.
- **Check case:** smoke `steel-bridge-revit`: "Download Dynamo graph (.dyn)" saves `AllStructural_Build.dyn`, byte for byte equal to the repo file.

## 2026-12-09 — REVX-2 (PS Bridge) and REVX-R: a second user; regenerated
- **Loaded by (CLAUDE.md §3):** Steel Bridge Design and, since #1957, Prestressed Bridge Design (`apps/ps-bridge/index.html`).
- **Regenerated** by `tools/revit/update_dyn.py` after the REVX-R change to `tools/revit/build_model.py` (fixlog/shared-revit-export.md): the strand bar types and the U-shaped bars. Not edited by hand.
- **Check case:** smokes `steel-bridge-revit` and `ps-bridge-revit`: the downloaded `.dyn` equals the repo file byte for byte; `revit-builder` test: the file equals the `.dyn`.

## 2026-12-09 — REVX-4 (PS Bridge): regenerated
- **Regenerated** by `tools/revit/update_dyn.py` after the REVX-4 change to `tools/revit/build_model.py` (text notes; fixlog/shared-revit-export.md). Not edited by hand.
- **Check case:** smokes `steel-bridge-revit` and `ps-bridge-revit`: the downloaded `.dyn` equals the repo file byte for byte.
