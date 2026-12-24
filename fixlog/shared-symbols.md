# Fix log — shared/symbols.js (window.SharedSymbols)

Loaded by (2026-12-24): `Concrete Beam Capacity.html` (all three frames).
Tests: `node tests/smoke/cbc-figures.mjs` (every page of the three tabs), and the tool's other smokes (`cbc-*`, `rebar-*`).

## 2026-12-24 — branch ccr-1e389d6a-nudjqq — new file (CBSYM; display only)

- **What it does:** symbols typed as plain text ("M_u", "φV_n", "A_s,min", "ε_cu") are shown with a real subscript. `watch(root)` converts the text under an element now and as it changes (a MutationObserver); `svg(markup)`, `tex(s)` and `model(M)` do the same for an SVG string, a plain string and a SharedReport model. A symbol is one or two letters (φ before, ′ after allowed), "_", 1 to 8 letters or digits and one ",qualifier"; longer names with underscores (file and storage names) are left alone.
- **No number, key or saved value is read or changed.** The "_" stays in the text as a character of zero size, so copying, searching and `textContent` still give "M_u". Form fields, option lists, code, KaTeX and Plotly are not touched.
- **Re-apply by hand:** load the file after `shared/steps.js`; at the end of `<body>`: `if(window.SharedSymbols) SharedSymbols.watch(document.body);`; at the end of the function that returns the Report model: `return window.SharedSymbols?SharedSymbols.model(M):M;`.
- **Check case:** `SharedSymbols.tex("φM_n and A_s,min")` → `$\phi M_{n}$ and $A_{s,min}$`; `SharedSymbols.tex("rcbeam_v2_auto")` unchanged.
- **Not used by** `Steel Beam Design - AISC 15th.html`, which has its own (`sbSubs`, `sbrNt`; its symbol list differs). A candidate for one shared copy later.
