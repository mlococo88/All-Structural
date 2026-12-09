# Fix log: shared/revit-dyn.js

## 2026-12-09 — REVX-3: new file, the Dynamo graph for download   [NEW FILE; generated; no computed results]
- **Request:** engineer 2026-12-09: "Can the .dyn file be available for download right from the app too?"
- **What:** `shared/revit-dyn.js` (`window.SharedRevitDyn = { file, text, download() }`) holds `tools/revit/AllStructural_Build.dyn` as a JavaScript string. An app opened from `file://` cannot read a local file (CLAUDE.md §1), so the graph travels in a `.js` file.
- **Generated, not edited:** `tools/revit/update_dyn.py` now writes it after embedding `build_model.py` in the `.dyn`. `tests/engine/revit-builder.test.mjs` fails if its text differs from the `.dyn`.
- **Loaded by (CLAUDE.md §3):** Steel Bridge Design (`apps/steel-bridge/index.html`) only.
- **Check case:** smoke `steel-bridge-revit`: "Download Dynamo graph (.dyn)" saves `AllStructural_Build.dyn`, byte for byte equal to the repo file.
