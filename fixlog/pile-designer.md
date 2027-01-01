# Fix log: apps/pile-designer/ (Pile Designer)

The folder app that was the single file `Pile Designer.html` until 2026-12-31. Its history up to then, with every earlier fix, is in
[Pile Designer.md](Pile%20Designer.md); the entry codes in the code's comments (F29, PDSP and so on) refer to that log.
Tests: `node tests/engine/run.mjs pile-` and the browser smokes `tests/smoke/pile-*.mjs`.

## 2027-01-01 — [#2335](https://github.com/mlococo88/All-Structural/pull/2335) — DSHF: link to the new Drilled Shaft Design app   [navigation only: no formula, factor, unit, default or saved format changed]
- **Problem:** the app designs micropiles and H-piles only. Engineer, 2027-01-01: build drilled shafts as a separate app opened from here, on the same p-y solver.
- **Where:** `apps/pile-designer/ui/header.js`, `PdTypeCard`, after the pile type buttons (anchor `PD_TYPES.map(([key, lbl]) =>`).
- **Before:** the note of the chosen type follows the buttons. **After:** one line between them:
  ```js
  e("div", { className: "text-[10px] text-slate-500 mt-1.5 no-print", id: "pdShaftLink" }, "Drilled shafts have their own app: ", e("a", { href: "../drilled-shaft/index.html", target: "_blank", rel: "noopener", className: "underline" }, "Drilled Shaft Design"), "."),
  ```
- **No data is passed.** `shared/py-engine.js` is now loaded by both apps and is unchanged.
- **Check case:** click the link: the new app opens in its own tab.
- **How verified:** `tests/smoke/drilled-shaft.mjs` (last group), `node tests/engine/run.mjs pile-`, `tests/smoke/pile-library.mjs` (the rest of the page's text and the saved inputs are the same as before; the test leaves out this one line while the published version lacks it).

## 2026-12-31 — PR: claude/upbeat-keller-whft5i — PDFA: the single file is now a folder app   [pure move: no formula, factor, unit, default, saved format or screen changed]
### Why
Engineer, 2026-12-31 ("Please go ahead" to the speed and structure list): one 2.2 MB, 23,600-line file was slow to change and to test, and its p-y
solver could not be used by another tool.
### Where
`apps/pile-designer/index.html` loads the files below in this order, as classic scripts (they share one set of names, so keep the order). Each file is
one or more line ranges of the old page, `git show dad69cbc:"Pile Designer.html"`, byte for byte, under a one-line header. To rebuild a file by hand, copy the lines.

| File | Old lines | What |
|---|---|---|
| `xfer/bridge-xfer.js` | 683-755 | BridgeXfer v1, the cross-tool hand-off helper (HANDOFF.md §5; pasted in every tool that sends or receives, kept word for word) |
| `xfer/project-info.js` | 758-799 | shared project info (HANDOFF.md §4.1): the buttons and the field map |
| `xfer/foundation-loads.js` | 802-1434 | the foundation-load hand-off, receiver (HANDOFF.md §4.6) |
| `xfer/pile-results.js` | 1437-1637 | the pile results hand-off, sender (HANDOFF.md §4.10) |
| `ui/text.js` | 1640-1720 | React names; symbols with subscripts in the page text; equations (KaTeX) |
| `engine/integral-abutment.js` | 1721-1988 | integral-abutment piles: MassDOT 3.10 tables, equivalent column, linear and nonlinear solve at an imposed head displacement |
| `ui/plot.js` | 1989-2122 | colours, chart layout and the chart component (Plotly) |
| `engine/base.js` | 2123-2323 | units, soil presets, number format, input checks (blank and negative inputs) |
| `engine/phi.js` | 2324-2422, 2444-2564 | moment zero crossings and the depth-to-fixity wording; resistance factor presets and their sources |
| `engine/hpile.js` | 2864-3407 | driven H-pile: section, slender elements, flexure, geotechnical axial resistance, driving methods, neutral plane |
| `engine/hpile-group.js` | 3408-3585 | driven H-pile group: axial group resistance, uplift, weak layer below the toe |
| `engine/lateral.js` | 3874-3929, 3956-4031, 4055-4064 | the lateral result: rows, "did not converge", large-deflection warning, matched depth to fixity |
| `engine/group-lateral.js` | 4065-4651 | pile group, lateral: row p-multipliers, equal-deflection distribution, biaxial shear, spacing, demand below the casing tip |
| `engine/compute.js` | 4652-6860 | computeAll: every check of the active case |
| `engine/lateral-linear.js` | 6861-7171 | worked M_n and scour column lines; the linear (constant modulus) lateral solver |
| `ui/fields.js` | 7172-7480 | input fields, status marks, the documentation window |
| `ui/modules.js` | 7481-7627 | summary rows of the code limits, module numbering, the sub-tab views, the module card |
| `ui/drawings.js` | 7628-8143 | pile section and pile elevation drawings |
| `ui/graphics.js` | 8144-8779 | soil profile beside the pile, p-y curves, pile sections |
| `ui/hpile-panels.js` | 8780-9025 | H-pile figures against depth, resistance method and neutral plane inputs, soil profile tab |
| `ui/loads-group.js` | 9026-9249 | group plan drawing and the Loads & group input tab |
| `ui/figures.js` | 9250-9926 | interaction, cap plan and response-against-depth figures |
| `ui/library.js` | 9927-10174 | browser storage: autosave keys, the project library (IndexedDB), save, undo |
| `ui/manual.js` | 10175-10188 | the manual, embedded, and its download |
| `engine/defaults.js` | 10189-10483 | DEFAULT_INPUTS: every input and its starting value |
| `engine/lpile-output.js` | 10484-10820 | reads LPILE output files |
| `engine/saved-inputs.js` | 10821-10966 | saved inputs merged over the defaults, with the migrations of older projects |
| `report/parts.js` | 10967-11609 | the pieces of the calculation report |
| `report/print-report.js` | 11610-13298 | the calculation report |
| `engine/lpile-input.js` | 13299-13626 | reads LPILE input files |
| `ui/load-cases.js` | 13627-13833 | casing and bar catalogs, the load case table |
| `ui/summary.js` | 13834-14083 | summary of checks: rows, left column, summary card |
| `ui/lateral-kit.js` | 14084-14558 | lateral values, marks and keys of the graphs; the to-scale elevation |
| `engine/cap-loads.js` | 14559-14871 | pile group cap: load points and cases, fixed heads, rigid-cap distribution |
| `ui/group.js` | 14872-15476 | pile group workspace, group cases, 3D view |
| `ui/group-lateral.js` | 15477-15844 | group p-multiplier inputs and tables, bond stress table |
| `ui/soil-layers.js` | 15845-16235 | the soil layer table, soil import, cyclic loading note |
| `ui/buckling.js` | 16236-16555 | the buckling module |
| `ui/py-panel.js` | 16556-17025 | the p-y module and the legacy layer table |
| `report/report-tab.js` | 17026-17729 | the Report tab: the report model, figures, printing, Save PDF, comments |
| `ui/header.js` | 17730-17794 | input error banner, pile type card, notes bar |
| `ui/app.js` | 17795-22518 | App: state, the solves, every input panel and module |
| `ui/shell.js` | 22519-22799 | hand-offs panel, panels, input tabs |
| `ui/lateral-graphs.js` | 22800-23325 | the Lateral graphs tab |
| `ui/out-tabs.js` | 23326-23603 | the output tabs, Nomenclature tab, pop-out windows, folding of long notes |
| `shared/py-engine.js` | 2423-2443, 2565-2863, 3586-3873, 3930-3955, 4032-4054 | p-y soil models, moment-curvature, the lateral solver (now `window.SharedPy`) |

Not a straight copy, all of it here:
- `engine/base.js`: one added line at the top, `const { ... } = window.SharedPy;`, which gives the app the moved solver's names.
- `shared/py-engine.js`: wrapped in a function that sets `window.SharedPy`; it has its own copy of the number format `fmt` for its messages.
- `ui/app.js`, "All tools" link: before `href: "tools.html"`, after `href: "../../tools.html"`.
- `index.html`: the old `<style>` block unchanged; the shared scripts at `../../shared/`; the app's own scripts written with `?v=<Last-Modified>`
  (`pdLoad`, as the Steel Bridge app), so a new version is not mixed with cached files; the last line of the old script (`ReactDOM.createRoot ... render`) at the end.
- `Pile Designer.html` is now a redirect page. It keeps `?query` and `#hash`. Firefox and Safari keep the storage of each file opened from the
  computer apart, so there it stops and offers the old page's last design and saved projects as .json files (the app's Import JSON reads them). It only reads.
### Saved data
No key, format or database changed (`micropile_lrfd_*`, `pd_*`, IndexedDB `micropile_lrfd_db`). Hand-off payloads keep `producerFile: "Pile Designer.html"`.
### Links
`tools.html` (card and pending log), `shared/project-registry.js` (href), `PENDING.md`, `HANDOFF.md` §4.10, `AUDIT.md`, `CLAUDE.md` §3 and §7, `shared/README.md`,
`tests/libs/MANIFEST.json`. The pending log is now `pending/pile-designer.md`.
### Governing provision
None (no calculation).
### Check
- The old scripts rebuilt from the new files and compared line by line with the old page: 22,913 lines, 0 different (the edits above undone).
- `computeAll`, the p-y runs and the case envelopes of 14 designs (micropile, H-pile, integral abutment; groups; LPILE) before and after: identical files.
- 60 random piles through the p-y solver and the integral-abutment solve, before and after: 0 different, bit for bit.
- Report and print, 7 designs: identical text and drawings (42 pages of HTML compared; only the generated ids differ).
- `node tests/engine/run.mjs pile-` (73 tests); smokes `pile-*`, `retwall-pile-handoff`, `decimal-entry`, `fraction-entry`, `home-page`, `home-projects`, `home-sync`, `github-sync-tools`; new `pile-redirect`.
### Tests
The ten `tests/engine/pile-*.test.mjs` files each had a copy of the code that loads the page; it is now one file, `tests/engine/pile-source.mjs`.
