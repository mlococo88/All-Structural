# tests/ — headless test kit (developer tooling only)

The tools stay single, self-contained HTML files with no build step and no npm (CLAUDE.md §1). Nothing in this folder is loaded by any tool. It exists so that a change can be checked the same way every time: open a tool headless, offline, on two versions (usually `origin/main` and the working tree), wait until it has finished its automatic work, and compare every computed result.

**Engine tests (Node only, no browser):** `node tests/engine/run.mjs` loads the classic scripts in `shared/` into a Node `vm` context and runs every `tests/engine/*.test.mjs` (add a name fragment to run some: `node tests/engine/run.mjs moving-load`). See `shared/README.md`.

**Only the affected tests (2026-11-26):** `node tests/engine/affected.mjs [<git range>]` (default `origin/main...HEAD`) prints the engine test files a branch's changes affect, worked out from what each test file actually loads (its `loadShared` / `path.join` paths and its local helper modules), not from file names. For a PR that touches one app only, the pre-merge full run is `node tests/engine/run.mjs $(node tests/engine/affected.mjs)`. A change to shared code (`shared/**`), to `tests/engine/harness.mjs` / `run.mjs` / `affected.mjs`, to `tests/libs/**`, or to any path it cannot place prints every file, so it runs everything (CLAUDE.md §3). `--why` lists on stderr how each changed path was mapped. A full file name given to `run.mjs` (ending `.test.mjs`) now runs that file only (`legacy.test.mjs` no longer also runs `psbridge-legacy.test.mjs`); a name fragment still matches every file containing it. The mapping rules are in the header of `tests/engine/affected.mjs`. Browser smokes are not covered: run the changed tool's smokes as before.

**Narrower: recorded loads (2026-12-01):** `tests/engine/loads-map.json` lists, per test file, the repository files and folders it actually read in a full run (each file run alone with `tests/engine/loads-hook.mjs` preloaded, which records every `node:fs` read). `affected.mjs` uses it: a changed file under `apps/`, a root page, `archive/**`, `tests/projects/**` or any other path outside `tests/engine` that the map knows selects only the test files that read it (or read its folder), e.g. a change to `apps/steel-bridge/engine/lga.js` alone selects 13 files instead of 127. Kept wide (the rules above): a test file whose entry is missing or stale (the test or one of its helper modules changed since it was recorded: a hash in the entry), a test that starts other processes (13 files), and a path the map does not know (a file added since); `shared/**`, `harness.mjs`, `run.mjs`, `affected.mjs`, `test-deps.mjs` and `tests/libs/**` still run everything. The CLI is unchanged. Re-record after adding or changing test files: `node tests/engine/record-test-loads.mjs` (every file, as long as a full run; `JOBS=2` processes at once; `RESUME=1` continues a stopped recording) or `node tests/engine/record-test-loads.mjs <name fragments>` (those files only), and commit `loads-map.json`. Run it in a test slot (it is a full run). Known limit: a test that starts reading an existing file without its own source changing (e.g. a page that loads one more existing script) is missed until the map is re-recorded; the full pre-merge run still catches it.

**Quick mode (2026-12-01):** `QUICK=1 node tests/engine/run.mjs ...` runs the heavy tests of the 10 slowest files in a smaller version (fewer lines, payloads, designs or candidates; the same assertions on them) or skips them with a line `skip <file> :: <test>  skipped (quick)`; the summary line then ends `, N skipped (quick)`. Without `QUICK` (full mode, the default) every test runs in full with every assertion, as before. Use quick mode while working on a branch; the pre-merge gated run is in full mode. Each test line now ends with its time in seconds, and a file whose import takes 1 s or more gets a `load <file> (… s)` line. A test chooses what quick mode does with `test(name, fn, { quick: 'skip' })` or `test(name, fn, { quick: smallerFn })` (`tests/engine/harness.mjs`); a file can also read `QUICK` from harness.mjs. What quick mode does per test:

| File | Test | Quick mode |
|---|---|---|
| autodesign-joint | jointRun (Refine) | skipped |
| autodesign-splices | Auto run: candidates on rule-abiding layouts | skipped |
| autodesign | Every candidate passes every module on the full check | topN 1 (the best candidate; full: topN 2) |
| autodesign | CTDOT: the splice bolt fit (DT10) | skipped |
| autodesign-types | the run project works each line as the Summary does | Exterior on G5 and "Exterior alone differs" (full: also G1 and Interior on G4) |
| autodesign-types | Refine for the Exterior type of a new project | skipped |
| autodesign-vars | Auto finds a passing design on recorded projects | builtin_AASHTO only (full: also util_AASHTO) |
| deflection-tab | every girder line, its own dead loads | lines G1 and G2 by the engine-call assertions (full: every line, the allLines overview and the report's camber table) |
| analysis | the two payload parity tests | 3 payloads (gd_builtin28_AASHTO_G1, gd_util_AASHTO_G1, gd_xsA_RIDOT_G1; full: the 11 of the sample, SBD_AN_ALL=1 all 100) |
| psbridge-autodesign | Auto design on the harness B designs | 4 designs, at least 1 with a candidate (full: all 19, at least 8) |
| psbridge-summary | Report, PS-26 §2 Owner rules; Report links | skipped |
| handoffs | superReactions with girder types | reactions compared with a full run on G1 and G2 (full: every line) |

**Steel Bridge Design (2026-11-19, SBDA):** the old single-file app is archived as `archive/Steel Bridge Design (archived 2026-11-19).html`; the GirderDetail / Preliminary sizing / ST-Girder tests and scripts below read that file (constant `SBD_ARCHIVE_FILE` in `tests/engine/harness.mjs`, re-exported by `tests/lib.mjs`), and a git ref older than the archiving is read under its old name. `Steel Bridge Design.html` is now a redirect page to `apps/steel-bridge/index.html`.

**PS Bridge switch-over comparison (2026-11-28):** `node tests/psbridge-oldnew.mjs [--out <json>] [--md <table>]` computes every harness A case and harness B design in the old app (its own engine from the pinned page) and in the new app (imported through "From the old app"), and places each difference on its cause; its output is the table of `docs/ps-bridge-comparison.md`.

## Requirements

- Node 18 or later (tested on Node 22).
- The `playwright` npm package, either in a local `node_modules` or installed globally (`npm i -g playwright`; it is preinstalled globally in the Claude Code cloud container). The scripts find it in either place.
- A Chromium. The scripts use `/opt/pw-browsers/chromium` when it exists (the preinstalled one), or the path in the `PW_CHROMIUM` environment variable, else Playwright's own browser. **No browser is downloaded.**
- No network. Every CDN library the bridge-suite tools load is served from `tests/libs` (see below). Google Fonts requests get an empty answer. Any other request is blocked and listed in the output as `blocked`.

## Commands (run from the repository root)

```bash
# tests/lib.mjs openPage(file, { ls }): the localStorage seed is written once, before the first load (a blank file:// page, then the tool),
# never again on a reload (SEED1, 2026-11-14: before, an init script re-seeded whenever Chromium had dropped the tab's sessionStorage marker)
# SEED2 (2026-12-23): Chromium 159 sometimes gives a file:// page an empty localStorage that is not connected to the stored data (35 of 120 runs of this
# test failed on a loaded machine). openPage starts the browser with CHROMIUM_ARGS (0 of 121 failed) and reads the seed back; a script that launches its own browser passes
# CHROMIUM_ARGS too. A tool's XMLHttpRequest or fetch of a local file is still refused, as for a user
node tests/smoke/lib-seed-once.mjs

# GirderDetail: origin/main vs the working tree, built-in project, owner AASHTO (Tier 1)
node tests/compare.mjs --tool gd

# GirderDetail: several projects and owners (each combination is one case; A and B run in parallel)
node tests/compare.mjs --tool gd --project builtin,builtin28,xsA,curb --owner AASHTO,RIDOT,MassDOT,CTDOT
node tests/compare.mjs --tool gd --project xsA --owner RIDOT --mode mod      # Design modules mode (button click)

# ST-Girder (since the cut-over, 2026-10-22: the Design & Rating view of Steel Bridge Design.html, read in its frame): built-in example (no hand-off), then a
# GirderDetail hand-off payload applied (by message, the same gdAdopt path as Send to ST-Girder); every result and the text of every tab
node tests/compare.mjs --tool st --payload builtin,def15_AASHTO_G2,def15_RIDOT_Iyes_G2,xsA_RIDOT_Iyes_G1
node tests/compare.mjs --tool st --payload all                               # built-in + every payload in projects/st

# Steel Bridge Design (merged tool, from PR 1 of the merge): its ST-Girder view (frame) for every girder vs stgirder.html (by default the last copy in the repository history) with the same payloads
node tests/compare.mjs --tool sbd --project builtin,xsA --owner AASHTO,RIDOT

# Baselines: record A's section hashes (A = origin/main), later compare B against them without running A
node tests/compare.mjs --tool gd --project builtin --owner AASHTO --record-baseline tests/baselines/gd.json
node tests/compare.mjs --tool gd --project builtin --owner AASHTO --baseline tests/baselines/gd.json --b "archive/Steel Bridge Design (archived 2026-11-19).html"

# Regenerate the per-girder hand-off payloads in projects/st from GirderDetail (B) for the projects and owners of the run
node tests/compare.mjs --tool gd --project builtin,builtin28,xsA,curb,util --owner AASHTO,RIDOT,MassDOT,CTDOT --save-st

# Any tool: smoke load (console errors) + page text and localStorage after load
node tests/compare.mjs --tool page --file lldf.html

# Two versions other than main / working tree
node tests/compare.mjs --tool gd --a 3ef3506 --b my-branch                  # git refs (same file name)
node tests/compare.mjs --tool st --a a8bf5e7:stgirder.html --payload all      # the old stand-alone page (a ref; read as a page) vs the view (read in its frame)

# Steel Bridge (apps/steel-bridge) Report tab: browser smoke test with print emulation (0 console errors, 0 KaTeX errors, links, print)
node tests/smoke/steel-bridge-report.mjs

# "Save PDF" on the Steel Bridge and PS Bridge Report tabs (shared/report-pdf.js, 2026-11-30; in Print report's place there): no Print report,
# CDNs refused -> red message with what to do in the sticky bar; the PDF written ("<project>-report.pdf"): outline = the § sections, Contents page
# numbers, internal links, embedded fonts, every number of the report's text and figures in the PDF's text. Node test: node tests/engine/run.mjs report-pdf
node tests/smoke/report-pdf.mjs [--app steel|ps] [--keep <dir>]
# Print report unchanged in every other tool page that loads shared/report.js (and print: false / printLive() of the two bridge apps)
node tests/smoke/report-print-default.mjs

# Steel Bridge Report fixes (SBRF, 2026-11-25): a made-up 10-girder bridge with a mountable sidewalk and two girder types; the girder-type
# bar on the screen and not printed, "Type: <label> on line G6", the b_eff note, bracketed substitutions, Z_r once; 0 console / KaTeX
# errors, 0 unresolved § links. Engine test: node tests/engine/run.mjs sb-report-fixes (every worked step's substitution scanned)
node tests/smoke/steel-bridge-report-fixes.mjs

# Steel Bridge Report, governing line (SBGL, 2026-11-26): the made-up 10-girder sidewalk bridge; the Interior type worked on its governing
# line G9 with the table of its lines, then "Work the line chosen above the tab (report of before)" (G2, no table); 0 unresolved § links,
# both printed (page counts); SBGN (2026-11-28): the "Girder checked" note in both, its link opens the Flexure tab on G9 (engine test 4: each
# girder section names its line, each check the line that governs it). Engine test: node tests/engine/run.mjs sb-report-governing
node tests/smoke/steel-bridge-report-governing.mjs

# shared/report.js: a § link ends with its target at the top of the reading area although the report above it is still being laid out
# (content-visibility, a figure that grows late), in the window and in a scroll container; a key pressed meanwhile stops it (RGS)
node tests/smoke/report-go-scroll.mjs [--dir <folder with a shared/ folder, e.g. an origin/main checkout>]

# Steel Bridge remaining fatigue life (MBE 4th Ed. Section 7): turn the evaluation on, Example demands, the Category E gusset's Y_REM,
# an entered g, the Summary / left column notes, the Report subsection, 390 px, 0 console errors
node tests/smoke/steel-bridge-fatlife.mjs

# Steel Bridge legal-load and permit rating (MBE 4th Ed. 6A.4.4, 6A.4.5): nothing ticked = as before; tick vehicles, the results table, a vehicle's rows,
# graph and worked steps, the Summary column "RF L/P", the Report subsection, 390 px, 0 console errors
node tests/smoke/steel-bridge-rating-vehicles.mjs [--shots <dir>]

# Steel Bridge, decisions of 2026-11-23: the "Shear skew correction along the girder" drop-down (whole length / tapered, 4.6.2.2.3c), its notes
# and steps, the stud edition note, the live load deflection on the bridge stiffness (2.5.2.6.2); 0 console errors
node tests/smoke/steel-bridge-skewv-defl.mjs

# Steel Bridge Settings window (SET, 2026-11-26): the gear button, moved rows hidden on their tabs, edit / Save / Undo / Redo / Cancel / Esc,
# focus trap, Auto design and owner fields, links from the output tabs and the error banner to the window, phone width, 0 console errors
node tests/smoke/steel-bridge-settings.mjs [<dir for sb-settings.png, sb-settings-phone.png>]

# Steel Bridge rolled-beam (AISC W-shape) girder segments (ROLL, 2026-11-23): the "Section type" card (search, grouped list, read-only plate
# fields, Undo, back to Plate girder), a 60 ft simple span of W36X135 (Section properties names the shape and works the three plates; Welds
# "not applicable"; Summary, Report, Nomenclature, drawings name the shape; Auto design says it sizes plates only), an unknown shape name
# (warning, stored plates kept); 0 console errors. Engine tests: node tests/engine/run.mjs sb-rolled (hand check, parity), aisc-w (shape data)
node tests/smoke/steel-bridge-rolled.mjs [<dir for the sb-rolled-*.png screenshots>]

# Steel Bridge Field splices with custom values: Custom demands (errors shown after Calculate, a changed value changes the result), every entered
# plate / bolt / basis field changes the FS1 result and is saved (SPERR; about 6 min)
node tests/smoke/steel-bridge-splices.mjs

# Drawings "Print sheet" / "Print all sheets" (shared/dxf.js printSheets): headless print-to-PDF, 17 x 11 in pages, a known dimension
# measured to scale on the PDF (pdfinfo, pdftocairo), the Report still printed by Ctrl+P (one entry per tool in TOOLS)
node tests/smoke/dxf-print-sheets.mjs [--tool sf,...] [--out <dir for the PDFs>]
# (tools: sf, lp, sbd, bg, spc, cbc, bp, rw = Retaining Wall Designer: the graphic scale bar of the ELEVATION AND NOTES sheet is the measured rectangle)

# Spread Footing: the page itself never scrolls in the two-panel layout (links, scrollIntoView, focus, wheel, touch; 3 window sizes)
node tests/smoke/spread-footing-scroll.mjs [--libs <folder with the pinned katex, plotly, three; default tests/libs>]

# Spread Footing: Bearing 3.5 "Stress below footing (Boussinesq)" (SFBQ): the hand checks in the card (square 10 x 10 ft, q_net = 3 ksf:
# centre z = 5, 10, 20 ft, corner z = 10 ft), gross basis, section along L, plan view, custom profile point, net uplift (no bulb, card and
# Report), a picked uplift combination, partial contact, the migration of a save without the field, R / P2 independent of it; 1400 and
# 390 px, figure text >= 10 px, no horizontal scroll, 0 console errors
node tests/smoke/spread-footing-boussinesq.mjs [--file <file or git ref>] [--shots <dir>]

# Spread Footing SFBQ probe: origin/main (a checkout with its shared/ folder) vs the working tree on 11 projects: R, P2, dashboard, every
# result tab without card 3.5, the Report model without S-bous (anchor numbers and Plotly's random ids masked): identical
node tests/smoke/spread-footing-boussinesq-probe.mjs --a <folder with the origin/main checkout> [--b <folder>]

# Timber Beam Check, AASHTO LRFD 10th Ed. code switch (TBA1, phase T1): engine tests (AASHTO table values pinned with their table and row,
# Art. 8.4.4 factors, hand checks, saved data) and the NDS parity of the engine (origin/main vs the working tree, ~4,000 NDS projects, exact)
node tests/engine/run.mjs timber-aashto
node tests/timber-nds-parity.mjs [--a <git ref>] [--random <n>]
# browser: NDS parity of every output tab, the governing strip, the left column and the Report text (origin/main with its shared/ folder,
# extracted with git archive) and the AASHTO mode (no PASS / FAIL, values, Report, autosave / reload, 390 px); --shots: the AASHTO Materials card
node tests/smoke/timber-aashto.mjs [--a <folder> | --ref <git ref>] [--shots <dir>]
# Timber Beam Check, AASHTO phase T2 (TBA2): bridge loads (dead loads, distribution factors incl. the lever rule, IM for wood, load factors,
# saved data version 5) in Node (the timber-aashto filter above runs timber-aashto-loads too); browser: the wet-service default of a project
# switched to AASHTO and the kept NDS setting, the Loads tab inputs, the Bridge Loads tab (values = engine, no PASS / FAIL), Report, 390 px
# TBA3 (T2 part 2): HL-93 envelopes by influence lines (hand checks on 20 / 30 ft spans, the wood shear rule, Strength I demands, a
# continuous beam against shared/moving-load.js) in tests/engine/timber-aashto-env.test.mjs (also run by the timber-aashto filter); the
# smoke above also checks the envelope cards, the diagrams, the demands in the left column and Strength II with a permit vehicle
node tests/smoke/timber-aashto-t2.mjs [--shots <dir>]

# Spread Footing: the calculation review of 2026-12-24 (SFRV-1 to SFRV-7), each against a value worked by hand in the test
node tests/smoke/spread-footing-calc-review.mjs

# Spread Footing: figures and layout (SFGX, SFUI): sections and markers at the governing locations with the design values, elevation caption,
# pressure map maximum, 3D camera fit and corner pressures, section marks of the plan sheet, dashboard names, dropdown widths, Report copies
node tests/smoke/spread-footing-figures.mjs

# Spread Footing: no service combination with a bearing solution (SFNB): no console error, Bearing FAIL with a reason, card 2.6, Report;
# a renderer that throws marks its tab "Out of date"
node tests/smoke/spread-footing-nobear.mjs [--file <file or git ref>] [--shots <dir>]

# Spread Footing: wall loads entered per foot (SFWP): p = 12 kip/ft x 20 ft gives the results of P = 240 kip; switching converts;
# a b_y change keeps per-foot values; wall along x; length 0 error; foundationLoads import switches a per-foot wall to totals; 390 px
node tests/smoke/spread-footing-wall-perft.mjs [--file <file or git ref>] [--shots <dir>]

# Spread Footing: Reinforcement-tab element cards in numbered sections (SFRU, display only): 9 projects opened and edited through the
# card in origin/main and the working tree: saved JSON, R, P2, dashboard, result tabs and Report identical; each input visible, enabled
# and stored at its data-path; only the inputs that apply shown; no wall-only rows on a Pedestal after a rebuild; 390 px
node tests/smoke/spread-footing-rebar-ui.mjs --a <folder with the origin/main checkout> [--b <folder>]

# Retaining Wall Designer: required inputs (RWIE) and the self-consistency panel (RWSC): a blank / invalid input gives the "Input error: no results" banner on the check
# summary, every output tab, the Drawings and the Report, the field marked with its reason, a working link; REVIEW does not block
node tests/smoke/retaining-wall-checks.mjs [--file <file or git ref>]

# Bridge Substructure Loading layout parity (SLGP) and twelve input tabs (SLIT): check summary column (collapsed below 1800 px, open at 1920 px,
# the Combinations envelope, a click opens the tab), I-1…I-12 input tabs and I-n.m sections (every field in exactly one tab, the input-check
# counts and links follow the field, unit buttons keep a loading tab), numbered output tabs, the grab bar (subloads_splitRatio_v1), the Input ID
# (header, Report title block, stable across a reload), 390 px, 0 console errors. ~2 min
node tests/smoke/bsl-gap-layout.mjs [--shots <dir>]

# Bridge Substructure Loading graphics and tooltips (SLGX, SLTT): the tab graphics in the Steel Bridge option C style (vizkit palette, label halo),
# plan / elevation labels >= 10 px at 1440 and >= 7.5 px at 390 px with no overlaps (three projects), every tab graphic >= 7.5 px at 390 in its own
# scrolling box, the Drawings tab's DXF identical to --ref (default origin/main), a tooltip on every input field of every input tab and unit. ~1 min
node tests/smoke/bsl-graphics.mjs [--ref <git ref>] [--shots <dir>]

# Bridge Substructure Loading: the response spectrum and the reaction influence line in the SLGX style with the tab's own values marked (SLGX2);
# every label of every tab graphic >= 10 px at 1400 and 390 px, no overlapping labels (5 projects), Report figures >= 7.5 px in print, 0 console errors
node tests/smoke/bsl-graphics2.mjs [--shots <dir>]

# Bridge Substructure Loading, show the work on the tabs (SLWS): each load tab's "Worked steps" card = the Report's own steps (one for one, every
# unit, default and water_wall), "see §n.m" opens the Report, the Combinations Strength I worked line, the Report's M_t / V_l labels as
# subscripts (plain text unchanged), no card in the Report's package or while an input is invalid, 390 px, 0 console errors. ~1 min
node tests/smoke/bsl-show-work.mjs [--shots <dir>]

# Bridge Substructure Loading foundationLoads per-project copies (SLFC, HANDOFF.md §5.1): the send writes the channel key, .by.subloads and
# .by.subloads.<project id> (the published payload), one copy per project (the last unit sent), none for a blank project, no request with sync off;
# FPU: a copy per unit (.by.subloads.<project id>.support-<n>), and with Cloud sync (gh-mock) both copies uploaded. ~30 s
node tests/smoke/bsl-fdx-copies.mjs

# Abutment Calculator foundationLoads per-project copies (FPU, HANDOFF.md §4.6, §5.1): .by.abutment.<project id> (the published payload), per unit
# (.<unit id>) when the project was pulled from a SubLoads abutment, none for a blank project, no request with sync off, 0 console errors. ~20 s
node tests/smoke/abutment-fdx-copies.mjs

# Pile Designer, project picker of the foundation-load pull (PDPK, HANDOFF.md §4.6, §5.1): SubLoads per-project copies and each sender's
# latest copy listed (sender, project, unit, date), the open project's newest copy preselected, an older copy flagged, the chosen copy imported,
# "Latest sent" and old single-key data as before, main-vs-branch probe of the imported inputs, 390 px, 0 console errors; FPU: per-unit copies
# (SubLoads units, the Abutment project copy, GitHub unit copies with Cloud sync) each a row, default = the unit last pulled, per-unit "older". ~2 min
node tests/smoke/pile-fdx-picker.mjs [--a origin/main]

# Spread Footing, project picker of the foundation-load pull (SFPK, HANDOFF.md §4.6, §5.1): as pile-fdx-picker (copies of both senders, the
# open project's newest copy preselected by the title block's Project Name, older copy flagged, "Latest sent" and old data as before), a pull
# into a per-foot wall switches it to Total (SFWP), main-vs-branch probe of the state and results, 390 px, 0 console errors; FPU per-unit rows
# as pile-fdx-picker. ~2.5 min
node tests/smoke/spread-footing-fdx-picker.mjs [--a origin/main]

# Phone / tablet layout (PHN): at 390 and 768 px the page never scrolls sideways, on load and on every tab (one entry per tool in TOOLS)
node tests/smoke/phone-layout.mjs [--tool smd,...] [--file <file or git ref>] [--w 390,768]

# Decimal entry (DECE): every visible number field takes "9.6", "0.75", "-1.5" and "9.6" with the number-pad "." typed key by key, keeps
# the focus and shows what was typed (default: the Concrete Beam Capacity suite, cbc,cbc2,cbasd,cbdev, with its behaviour checks; ~4 min).
# Other tools are in TOOLS for a sweep (--list prints every field; an integer field that rounds shows e.g. 9.6 -> "9"). Some fail today.
node tests/smoke/decimal-entry.mjs [--tool cbc,...] [--file <file>] [--strings 9.6,0.75,-1.5] [--max <n per view>] [--list]

# Gusset Plate Rating: the MBE 4th Edition (2026) values adopted 2026-11-10 (hand-check values of the default project and the validation model;
# a project saved before keeps its φ_s; owner RIDOT; Validation tab; 0 console errors). ~1 min
node tests/smoke/gusset-mbe4.mjs

# LL & DL Distribution (lldf.html): two-panel layout (inputs / results in tabs; page never scrolls; links open the right tab; the
# Dead load tab with the 4D steps; Ctrl+P prints the Report from every tab; 390 px stacked; inside index.html's frame). ~7 min
node tests/smoke/lldf-layout.mjs [--shots <dir>] [--no-index]

# Light Pole and Sign Post: every computed result, every cable value, tab text and drawings, origin/main vs the working tree (13 cases)
# (both sides are opened with lpp_comboView_v1 = all, so every combination row is compared: LPGD, 2026-11-23)
node tests/lightpole-compare.mjs [--cases default,sign1] [--old-saves] [--tol 1e-12]

# Light Pole and Sign Post, shaft projection above grade p (LPPJ): cable values identical at p = 2 ft, hand-off payload byte-identical at
# p = 0 / old save, the grade actions M_F = B·M + V·p + F_s·p/2 recomputed from the base actions (IBC pole, LRFDLTS two-post sign), post
# length clr + s − p and its input errors, DXF / Report with p. ~2 min
node tests/smoke/lightpole-projection.mjs

# Light Pole and Sign Post, base reactions and base moment build-up (LPBM, 2026-11-19; display only): the two cards first on the Loading
# tab, the shown M / V / N = the envelope tables' text, the build-up result = the envelope M (pole and sign, cables, stiff, projection),
# KaTeX, links, the collapsed derivations (open for print), the Report subsections with § links resolved, 390 px, 0 console errors.
# The reconciliation for every combination and direction is in tests/engine/lightpole-bmb.test.mjs. ~3 min
node tests/smoke/lightpole-basemoment.mjs [--shots <dir>]
# The mast wind per pole segment (LPSG, 2026-11-19): tests/engine/lightpole-segments.test.mjs (hand check of the default pole's 10 segments,
# the part of a segment above a cut, the LRFDLTS engine's segments).
# The "All load combinations / Governing combination only" switch (LPCV, 2026-11-23; display only): default = all; the switch on one tab
# changes every tab (per-browser key lpp_comboView_v1, not in the project, kept over a reload); the rows shown in the governing view =
# the engine's governing records of every check (IBC pole and sign per post, LRFDLTS), each named, numbers as in the "all" view; the
# note and "show all"; Summary / check panel / hand-off payload identical in both views; the Report in both views (§ references, the
# view statement); links; print; 390 px; 0 console errors. 8 cases at 1400 px, 2 at 390 px. ~5 min
# LPGD (2026-11-23): a fresh browser opens on "Governing combination only"; a saved "all" (or "gov") is honoured over a reload; each
# of the five bars is really VISIBLE on its tab in both views and both modes (computed display, size, both buttons), not only in the DOM.
node tests/smoke/lightpole-combo-view.mjs [--shots <dir>]
# The new-project sign on its default inputs (LPDF, 2026-11-23): no failing check for the monopost and the two-post sign (IBC; LRFDLTS with a
# Broms soil), the IBC monopost's governing post / base plate D/C within 0.60 to 0.95; a project saved with the former sign defaults keeps
# its values and results; the default pole unchanged; the combination count in the hint, the Report caption and the Manual = the number
# of combinations in COMBOS; "segments" and t_d in the ice notes; the LRFDLTS Report without unresolved references. ~1 min
node tests/smoke/lightpole-default-sign.mjs
# The Shaft output in sub-tabs that follow the load path (LPSS, 2026-11-23; display only): 1 · Forces, 2 · Embedment, 3 · Soil bearing,
# 4 · Reinforcement (LRFDLTS: no soil bearing), each showing only its cards, every output element in exactly one sub-tab; the summary strip
# = the engine's depth and the check panel's largest D/C; per-browser key lpp_shaftSub_v1 (not in the project, kept over a reload); the
# combination-view switch in every sub-tab; links open their sub-tab; the post selector; the Report's one "Drilled shaft" chapter in the
# same order with every § reference resolved; nothing hidden in print; the LRFDLTS Post sub-tabs; 390 px. 8 cases. With --base <ref> it also
# compares every output element of the Shaft / Post / Anchorage pages, the Summary, the check panel and the hand-off payload with that
# version (run against the parent commit for the PR: 731 items, 0 differ). ~6 min, ~8 min with --base
# LPGD (2026-11-23): the strip's 4 · Reinforcement = the largest strength D/C with its name + "Detailing OK / NG (failed limits)"; case
# detail_ng (strength passes, tie spacing fails) is marked NG. 9 cases. --base compares both versions in the "all" view.
node tests/smoke/lightpole-shaft-subtabs.mjs [--shots <dir>] [--base <ref|file>]

# Saved-project list and Undo / Redo (shared/projects.js, PLIB): main vs the working tree (results on load, after an input change, B on
# main's autosave and project list), Undo / Redo / Ctrl+Z / Ctrl+Y, the dialog (rename, duplicate, delete, open), quota refusal, 390 px
node tests/smoke/project-library.mjs --tool asce7 [--a origin/main] [--shots <dir>]
# --tool rebar (and phone-layout --tool aci): since 2026-11-05 the rebar calculator is tested in the Development & Splice tab of
# Concrete Beam Capacity (opened as #dev, run inside its frame); its standalone file is a redirect page (RBRT)

# GitHub sync of the saved projects (shared/github-sync.js, GHS): the whole flow in the page (Spread Footing, the pilot) with
# api.github.com routed to the in-memory GitHub of tests/engine/gh-mock.mjs: sync off makes no request and no key; Test connection;
# Upload all; the file equals the tool's Export JSON; background save / update with sha; conflict kept as a copy; GitHub-only Open;
# offline queue; cloud delete only on request; the token only in the Authorization header; 390 px. ~1 min
node tests/smoke/github-sync.mjs [--tool spreadfooting] [--shots <dir>]
# The same in every tool with sync, shorter: the tool's own Save -> file on GitHub, update with sha, a GitHub-only copy opened gives the
# same results as the saved project, 0 console errors (tool keys as in project-library.mjs, whose TOOLS it imports). ~4 min
node tests/smoke/github-sync-tools.mjs [--tool asce7,baseplate,...]
# The standard save (projects-ui.js projectBar + standard dialog, STDS) on a fixture page (tests/smoke/standard-save-fixture.html), mock
# GitHub: header order, Ctrl+S / Ctrl+Shift+S, Save never asks, Save as an existing name blocked ("Replace it"), Save as file, the one-table
# dialog (filter, Export, Open asks on unsaved changes), "This browser only" not uploaded until Upload, reload finds the open project, 390 px. ~40 s
node tests/smoke/standard-save.mjs [--shots <dir>]
# Start-of-session chooser (projects-ui.js projectBar ctx.start, START; trial in Spread Footing): nothing without projects; the "Recent
# projects" strip with an autosave (Continue keeps the state; Open = the dialog's Open, same state / results / storage; first edit and × close
# it; most recently saved / opened first; autosave time in US Eastern); the dialog by itself without an autosave; "Show this when the app
# opens"; suppressed with a fresh unpulled hand-off, a URL #hash and print; GitHub-only projects (mock GitHub); 390 px; 0 console errors. ~2 min
node tests/smoke/start-chooser.mjs [--shots <dir>]

# Fractions typed or pasted in number fields (shared/fraction-input.js, FRAC): a page of its own, a list table, then a few tools. ~1.5 min
node tests/smoke/fraction-entry.mjs [--part 1|2] [--tool <file>,…] [--max <n>]
# Section Property Calculator, finite element option (SPFEA): checkbox, old project, joints, pictures, stresses, Report, phone. ~30 s
node tests/smoke/spc-fea.mjs [--shots <dir>]
# Section Property Calculator: plastic moment, n and 3n, AASHTO welds, tabulated shape, results to Excel. ~30 s
node tests/smoke/spc-more.mjs [--shots <dir>]
# Section Property Calculator: typed fractions in every kind of number field, overlapping holes, crossing polygon, Report sections with loads. ~10 s
node tests/smoke/spc-entry.mjs
# Home page (tools.html, SPLA): every tool link and pending log named on the page exists; filter; recent projects (order, days, links); the
# pending-log window from file:// (GitHub's main branch, answered from the working tree), from a website and without internet; HTML in a log is
# text; every log drawn; nothing written, nothing asked from the network before a log is opened; 390 px. ~10 s
node tests/smoke/home-page.mjs [--shots <dir>]
# Home page "Saved projects" panel (tools.html, HSP; registry shared/project-registry.js): each registry tool saves two projects through
# its own Save, then tools.html#projects lists the same names, order and saved times as each tool's own dialog; the home page writes
# nothing and makes no request; HTML in a name is text; unreadable list reported; search, app filter, 390 px. ~2 min
node tests/smoke/home-projects.mjs [--tool asce7,spreadfooting,...] [--shots <dir>]
# Home page GitHub status and "Sync all" (HSP PR 2), api.github.com routed to tests/engine/gh-mock.mjs: tools save with sync off (no
# request); the panel checks GitHub with one request and writes nothing; Sync all uploads every project, keeps a conflict as a copy, deletes
# nothing; then each tool's own dialog shows "synced" and the tool uploads nothing (its file = the home page's file); GitHub newer; token. ~4 min
node tests/smoke/home-sync.mjs [--tool asce7,spreadfooting,...] [--shots <dir>]

# Crane Pick Analyzer (apps/crane-pick): the shell, the map (base layers with mocked tiles, scale bar, cursor coordinates = proj4, go to
# lat/long and State Plane), title block, Undo / Redo, saved projects, Export / Import JSON, Cloud sync (mock GitHub, token checks), keys
# crane.* only, offline tiles notice, Site / Report tabs, 390 px. Engine (coordinates against Snyder's published examples, OSHA Table A):
# node tests/engine/run.mjs crane. ~1 min
node tests/smoke/crane-shell.mjs   # SHOTS=<dir> for screenshots
# Crane Pick Analyzer plan sheets (C1-2): PNG and PDF (pdf.js) underlays, calibration and georeference by clicks on the map, move / rotate
# handles with undo, opacity / lock, images in IndexedDB (reload, missing image, Export / Import JSON with images, clean up), Report, 390 px. ~1 min
node tests/smoke/crane-sheets.mjs  # SHOTS=<dir> for screenshots
# Crane Pick Analyzer site items (C1-3): every drawing tool by clicks, Table A clearances and the plan buffer, vertex / body / handle
# drags with live values (throttled to animation frames) and one undo step each, add / remove points, typed coordinates, delete, items
# moving with a georeferenced sheet, zone change, save / reload, Site and Report, 390 px. ~1 min
node tests/smoke/crane-draw.mjs    # SHOTS=<dir> for screenshots

# Sheet Pile Wall and Soldier Pile Wall (apps/sheet-pile-wall, apps/soldier-pile-wall): every tab, choice and link, a bad value, Find sizes
# that pass, saving, the DXF file, the 3D view, 390 px. Both apps at the same time, or one.
node tests/smoke/shoring-walls.mjs  # [sheet|soldier]  SHOTS=<dir> for screenshots

# MSE Wall Design (apps/mse-wall): every tab, choice and link, a bad value, the layer table, Find sizes that pass, saving, the DXF file, the
# 3D view, 390 px. ~50 s. Engine (the FHWA GEC 11 examples of 2023 and 2009, the Caltrans example, hand checks): node tests/engine/run.mjs msewall
node tests/smoke/mse-wall.mjs       # SHOTS=<dir> for screenshots
# Drilled Shaft Design (apps/drilled-shaft): every tab, choice and link, a bad value, layers and loads, Find sizes that pass, saving, the DXF
# file, the 3D view, 390 px, the link in the Pile Designer. ~50 s. Engine (the FHWA GEC 10 examples of 2018 and 2010, hand checks): node tests/engine/run.mjs drilled-shaft
node tests/smoke/drilled-shaft.mjs  # SHOTS=<dir> for screenshots
# Concrete Column Design (apps/concrete-column): every tab, choice and link, a bad value, loads and a pasted table, Find sizes that pass, saving, the
# DXF file, both 3D views, 390 px. ~50 s. Engine (published examples, independent programs, hand checks): node tests/engine/run.mjs concrete-column
node tests/smoke/concrete-column.mjs  # SHOTS=<dir> for screenshots
# Components and Cladding Wind (apps/cc-wind): every tab, choice and link, a bad value, components added and removed, saving, the DXF file, the 3D
# view, 390 px. ~80 s. Engine (published examples, hand checks): node tests/engine/run.mjs cc-wind
node tests/smoke/cc-wind.mjs        # SHOTS=<dir> for screenshots

# Steel Connection Design (apps/steel-connection): every connection type, tab and link, change of type, copes, pasted loads, fractions, ASD,
# Find sizes that pass, Undo, the DXF file, the 3D view, saving and storage keys, 390 px, the HSS joints. Engine (the AISC design examples, hand
# checks, the HSS yield lines by virtual work, the Report and the drawings): node tests/engine/run.mjs steelconn. ~40 s
node tests/smoke/steel-connection.mjs  # SHOTS=<dir> for screenshots

# GRS-IBS Abutment Design (apps/grs-ibs): every tab, every link to a worked step, the pull with the Steel Bridge app's own payloads, Undo,
# a different Abutment 2, save / reload / export, storage keys, DXF, 3D view, 390 px. Engine (the FHWA guide's two worked examples, hand
# checks, the Report and the drawings): node tests/engine/run.mjs grsibs. ~30 s
node tests/smoke/grs-ibs.mjs       # SHOTS=<dir> for screenshots
# The Steel and Prestressed Bridge apps' "Send to GRS-IBS Abutment Design" and the pull, end to end; the geometry not sent. ~20 s each
node tests/smoke/grs-ibs-send.mjs  # [steel|ps]

# Bridge Suite standard save (BSS, shared/bridge-suite-projects.js) in index.html / lldf.html / Prestressed Bridge Design.html (a page that
# does not load the adapter yet is skipped): seeded suite list with a duplicate name; chip, header order, the dialog's rows, Save as (new /
# "Replace it" into the newest entry, other parts and demands kept), Ctrl+S, Rename / Duplicate / Delete, sync off = no request and no key,
# 390 px; mock GitHub: Save uploads at once, the file = { app, v, name, savedAt, slices } (no demands), a later change waits for the 30 s pause. ~4 min
node tests/smoke/bridge-suite-save.mjs [--app mct,lldf,psb] [--no-gh] [--shots <dir>]
# The same pages, origin/main (a worktree) vs the working tree: results, every localStorage key, the Report, Export JSON on load, after an
# edit (autosaved into the open project) and after a reload (lldf.html, Prestressed). index.html: index-report.mjs --mode state / rep on both.
node tests/smoke/bridge-suite-compare.mjs --a <folder with origin/main> [--app lldf,psb]

# Retired rebar calculator (RBRT): the redirect page (?query, #dev, in a frame, one-time .json offer), the suite on its Development &
# Splice tab, the takeover of the old page's storage, and an Export JSON from the OLD standalone (git ref --old) importing identically. ~1 min
node tests/smoke/rebar-redirect.mjs [--old f9ec0f9]

# Development & Splice tab, AASHTO compression lap splice (CBCL): m = 1.33 for f'c < 3.0 ksi (#8, f_y 60 / 80 ksi, f'c 2.5 ksi: 39.90 / 63.84 in.),
# f'c >= 3.0 ksi and ACI unchanged, #14 same-size N/P banner / Report step / bar-schedule footnote cite 5.10.8.4.5a, basis note on the tab and
# in the Report, 1400 and 390 px, 0 console errors. ~30 s
node tests/smoke/rebar-comp-lap.mjs [--file <Concrete Beam Capacity.html>]

# Beam Capacity tab, service load cases (CBSL, ACI 318-19 Table 5.3.1): a new project opens in service mode; the hand check typed into the
# fields (D 5 / 2, L 3 / 1.2, W ±2 / ±0.8: 11 rows, flexure governed by (5.3.1d) +W, M_u 11.00); the input-table link opens the card on the
# Load Combinations tab (symbolic, substituted, result); the Flexure card links back; the Report's "Load combinations" section after Inputs;
# reload keeps it (14 rows); factored mode and AASHTO use the typed rows; an older save opens in factored mode; 1400 and 390 px, 0 console errors. ~1 min
# CBOM (5.3.2): 14 rows in that hand check (3 "W omitted"); a mixed-sign case (D 5, L -3, W +-2): 18 rows, governing 8.00 with L omitted.
# (the builder itself: node tests/engine/run.mjs cbc-loads)
node tests/smoke/cbc-loads.mjs [--file <Concrete Beam Capacity.html>] [--shots <dir>]

# Beam Capacity tab, service mode, line loads per load case (CBLL): w or q x tributary width, simple span / cantilever, V at the face or at d,
# self-weight as D (off by default). Hand check typed into the fields (20 ft simple span, D 100 psf x 10 ft + 0.2 klf, L 50 psf x 10 ft:
# M_D 60.00 / V_D 12.00, M_L 25.00 / V_L 5.00; 1.2D + 1.6L: M_u 112.00, V_u 22.40); the Line Loads card (symbolic, substituted, result,
# entered + line = total); the Report links; reload; cantilever and V at d; an older service save opens with no line loads and the same
# rows; 1400 and 390 px, 0 console errors. ~1 min (the functions themselves: node tests/engine/run.mjs cbc-lineloads)
node tests/smoke/cbc-lineloads.mjs [--file <Concrete Beam Capacity.html>] [--shots <dir>]

# Beam Capacity tab, ACI: section size limit V_u <= phi(V_c + 8 sqrt(f'c) b_w d) (22.5.1.2) and V_c <= 5 lambda sqrt(f'c) b_w d (22.5.5.1.1) (CBSZ):
# hand check b_w 12, d 20, f'c 4 (V_c 30.36, limit 113.84, V_c,max 75.89; V_u 50 / 120 -> D/C 0.439 / 1.054), check summary, the All
# Combinations x Limit States column, Shear tab, Report, AASHTO without the row, 1400 and 390 px, 0 console errors. ~30 s
node tests/smoke/cbc-shear-limit.mjs [--file <Concrete Beam Capacity.html>]

# Beam Capacity tab, ACI: stirrup leg spacing across the width, Table 9.7.6.2.2 (CBLW): b_w 36, d 20, #4: 2 legs 32.50 in > 20 FAIL, 3 legs
# 16.25 PASS; the tight switch of the along-length check (#5, V_u 250: 16.19 > 10 FAIL); N/A without stirrups; no row in AASHTO mode; check
# summary, Detailing card, Report; 1400 and 390 px, 0 console errors. ~30 s
node tests/smoke/cbc-leg-width.mjs [--file <Concrete Beam Capacity.html>]

# Beam Capacity tab, ACI: member type One-way slab (CBSB): a saved project opens as a beam; slab = 12 in strip, bars at a spacing; hand
# check h 9, d 6.25, #5 @ 12, f'c 4 (phi M_n 8.40, A_s,min 0.194 (7.6.1.1), s <= 18 (7.7.2.3), V_c 6.09, A_v,min only where V_u > phi V_c
# (7.6.3.1), S&T rho 0.00185 / s <= 18 (24.4.3)); back to beam; Input Echo, Report, 1400 and 390 px, 0 console errors. ~30 s
node tests/smoke/cbc-slab.mjs [--file <Concrete Beam Capacity.html>]

# Concrete Beam Capacity suite: no input select or box cuts off its value (CBIF): every visible select / number / text input of Beam Capacity
# (beam and slab, every input and output tab), ASD Beam Calcs and Development & Splice measured (text width in its font vs the content box,
# less a native select's arrow; scrollWidth vs clientWidth) at 1400, 1500, 1920 and 390 px; 0 console errors. ~3 min
node tests/smoke/cbc-input-fit.mjs [--file <Concrete Beam Capacity.html>] [--w 1400,1500,1920,390] [--shots <dir>]

# Beam Capacity header chip and layer bar size (CBBS): the engineer's slab (#5 @ 4, Set d 6.25, no T&S): size kept, phi M_n 23.29, chip
# "DCR >>1" (was NO CAPACITY) naming the not-entered checks; provided = 0 (A_s,min, no top bars) "DCR >>1" (was DCR 172800000000.00);
# torsion with no stirrups still NO CAPACITY; an imported unknown size: INPUT INVALID "Layer T1: choose a bar size", no page error; CBBZ (CB-15): a blank saved
# layer size stays blank (was #5) with the same error; stirrup size blank / unknown (was a page error), unknown skin / S&T size: input errors;
# RBBZ: Development & Splice saved Bar Size blank / unknown (was a page error): input error, data kept, #8 gives results; 1400 / 390 px. ~3 min
node tests/smoke/cbc-bar-size.mjs [--file <Concrete Beam Capacity.html>]

# Beam Capacity, one-way slab: shrinkage and temperature bars drawn (CBTS): h 9, #5 @ 12 bottom, c_c 0.75, T&S #4 @ 12: T&S bar on the
# bottom bars at 7.375 in from the top, d unchanged (7.9375); section sketch, slab elevation, Input Echo / Visuals / Report overview, 3-D,
# DXF section, elevation and bar schedule row TS; top bars only: under them; 1400 and 390 px, 0 console errors. ~1 min
node tests/smoke/cbc-slab-st-drawings.mjs [--file <Concrete Beam Capacity.html>] [--shots <dir>]

# Concrete Beam Capacity: the drawings measured against the inputs (section, bars, stirrup; ASD section in both senses; slab strip), the capacity curves
# against the checks, real subscripts and kip-ft on every page of the three tabs, chip "NO LOADS" (CBSEC, CBASV, ASBAR, CBSYM). ~25 s
node tests/smoke/cbc-figures.mjs [--file <Concrete Beam Capacity.html>]

# Steel Beam Design: the beam schematic (one scale, sense of couples, uplift, no colliding text) and the steel outlines of every shape against the
# tabulated area; no raised stand-in letters (SBSCH, SBFMT, SBFIG). ~15 s
node tests/smoke/steel-beam-schematic.mjs [--file <Steel Beam Design - AISC 15th.html>]

# Steel Beam Design: the check cases of the 2026-12-24 review fixes, each worked in the test from the provision (composite slab weight, shored
# deflection, L_cy / L_cz, torsion fixed end, pattern live load, I8.2c, J10.5, C_b, detailing ...), and the REVIEW lines (SBR12). ~25 s
node tests/smoke/steel-beam-review-2026-12.mjs [--file <Steel Beam Design - AISC 15th.html>]

# Concrete Beam Capacity suite, the calculation fixes of 2026-12-24: the check case of each (V + T on the outer legs, T-beam torsion with the flange, spacing
# of every layer, AASHTO 5.10.3.1.3 and ε_cl, one tension bar, one check list per combination, 5.3.2 for T_u, compression-bar ties, flange width, torsion bar
# size, 9.3.2.1, lightweight E_c, f_y > 100, ASD without a live load, MBE Example A2B, coating factor, Bar Schedule, Class B), old files. ~5 s
node tests/smoke/cbc-review-2026-12.mjs [--file <Concrete Beam Capacity.html>]

# Beam Capacity tab, ACI: minimum thickness, Tables 9.3.1.1 / 7.3.1.1 (CBMH): span blank = N/A "not checked"; beam 20 ft both ends continuous
# 11.43 in (f_y 80: 13.71), cantilever 10 ft 15.00 (lightweight, w_c 90: 18.00; w_c 110: 16.50); slab 12 ft simply supported 7.20 PASS at
# h 9, FAIL at h 7; check summary, card, Report; AASHTO without the row; 1400 and 390 px, 0 console errors. ~30 s
node tests/smoke/cbc-min-thickness.mjs [--file <Concrete Beam Capacity.html>]

# Pile Designer's saved-project library is in IndexedDB (not covered above): page text and autosave main vs the working tree, Undo / Redo,
# Save as new / rename / duplicate / refused write / load / delete (React 18.3.1 served from the kit's 18.2.0, test-only). ~1 min
node tests/smoke/pile-library.mjs [--a origin/main]

# Pile Designer.html redirects to apps/pile-designer/index.html (PDFA): ?query and #hash, saved inputs and library found, and the .json offer where
# each file has its own storage (Firefox, Safari from file://). ~5 s
node tests/smoke/pile-redirect.mjs

# Pile Designer: the options of 2026-12-24 (marginal ground PDMG, H-pile weight PDHW: panel, Modules 01 and 11, Report, hand-off, saved field)
# and the case table cleared by a changed resistance factor (PDRC). ~1 min
node tests/smoke/pile-options.mjs

# Steel Bridge Design (STDS-G): the standard save over two lists (girderdetail_projects_v1 + plateline_projects_v1, one name). main vs the
# working tree: every localStorage key, Export JSON text, the open module's report and the page text, on load and after an input change;
# then Save / Save as / Replace it, Preliminary sizing's Save and Ctrl+S, older one-list saves, Rename / Duplicate / Delete on both lists,
# a refused write, 390 px, console errors. ~6 min
node tests/smoke/sbd-standard-save.mjs [--a origin/main] [--shots <dir>]

# Steel Beam Design - AISC 15th (SBSF): a built-up section stays built-up after the Validation, User Manual and Report tabs, an edit,
# Undo / Redo, Save as, Export JSON and a reload (phiVn 283.5 kip, not the rolled 315); a save that lost builtUp opens as before with a
# notice; 0 console errors. Fails on main before SBSF (at "after Validation"). ~1 min
node tests/smoke/steel-beam-builtup.mjs [--file <tool html>]

# Steel Beam Design - AISC 15th (SBXH): the header's Export Excel button for HSS (rect A500 B, rect A1085, round beam and member mode,
# round torsion with no member span, Pipe) and a W-shape: the download arrives, reads back as .xlsx, has the HSS steps and the app's
# phiMn / phiVn / phiTn in its formula cells; 0 console errors. Fails on main before SBXH (no download: "unresolved ref"). ~30 s.
# The sheet's every numeric cell against the app: node tests/engine/run.mjs sbeam-hss-xlsx (Node, ExcelJS from tests/libs).
node tests/smoke/steel-beam-xlsx-hss.mjs [--file <tool html>]

# Editable list tables (shared/list-input.js, LIST): the widget on a test page (typing, Enter, ",", paste from Excel, remove, checks,
# labels, bindInput, the React wrapper) and every tool that loads it: the reference commit (BASE in the script; --a <ref> for another,
# --orig for each tool's commit before its table landed) vs the working tree on the default project and one with custom stations
# (results, page text, saved text identical; 0 console errors); --shots: the table at 1400 and 390 px; --out: raw readouts A / B (JSON).
# Re-baseline: see "Re-baselining list-input.mjs" below.
node tests/smoke/list-input.mjs [--part widget,smd,sbeam,bsl,bgeo,gusset,secprop,index,stonearch,pbd,bpad,sbridge,secpropren] [--a <ref> | --orig] [--shots <dir>] [--out <dir>]

# MIDAS MCT generator (index.html) Report step (IXRX): seeded MIDAS results (mct_results_v1 → IndexedDB), capacity zones and rating
# cases (base, lfr, arema); old = the retired window reports as written (main), rep = the Report as printed, state = results, storage
# and the text of every step / sub-tab, route = Print from every step returns to it. The file must sit in a full copy of the repository.
node tests/smoke/index-report.mjs --file <index.html> --case base|lfr|arema --mode old|rep|state|route [--nokatex] [--out <json>]

# Syntax check (Tier 0): every inline script; JSX transpiled with the offline Babel; embedded pages (pl-src, st-src, iframe srcdoc) included
node tests/check-syntax.mjs                                                   # no arguments: every repo-root tool HTML, apps/*/index.html, apps/**/*.js, shared/*.js
node tests/check-syntax.mjs "archive/Steel Bridge Design (archived 2026-11-19).html"                    # one tool: the merged tool includes its embedded pages (pl-src, st-src)
```

Options of `compare.mjs`: `--tool gd|st|sbd|page`, `--a` (default `origin/main`; for `sbd` the last `stgirder.html` in the repository history, removed at the cut-over), `--b` (default the working-tree file), `--file` (tool file; default per tool), `--project` (`builtin`, `builtin28` = built-in with all skews 28°, `xsA`, `curb`, `util`, or a path to a localStorage JSON), `--owner`, `--skew`, `--mode pl|mod`, `--payload` (`builtin` = no hand-off, a name in `projects/st`, a path, or `all`; default `builtin,def15_AASHTO_G2`), `--quiet` (ms the project data must stay unchanged; default 8000), `--jobs N` (cases run N at a time, each in its own browsers; default the number of CPUs; each case's report is printed whole, in case order; added 2026-10-22), `--max-diffs` (values listed per section; default 25), `--out` (folder for the raw readouts; default `<tmp>/allstruct-tests/out`), `--wait` (page tool, ms), `--save-st [dir]` (gd: write B's per-girder payloads as `gd_<project>_<owner>_G<n>.json` to `projects/st` or `dir`), `--record-baseline FILE` (write A's section hashes per case), `--baseline FILE` (use those hashes as A; A is not run, so differing values are not listed: rerun with `--a <ref>` for them).

A git ref is written with `git show` to `<tmp>/allstruct-tests/<sha>/` and opened from there (`file://`). Fetch first (`git fetch origin main`) so `origin/main` is current.

## Syntax check (`check-syntax.mjs`)

- **No arguments** (since 2026-11-02): checks every `*.html` at the repository root, every `apps/*/index.html`, every `apps/**/*.js` and every `shared/*.js`. Before this change, a run with no arguments checked nothing and still printed "all scripts pass", so it missed a syntax error in Light Pole that only the file-specific run caught (#658).
- **HTML files** are checked the same way in both kinds of run:
  - each inline classic script goes through `node --check`;
  - `text/babel` scripts are transpiled first with the offline Babel;
  - the `pl-src` / `st-src` pages are un-escaped and checked;
  - each `<iframe srcdoc="…">` page is decoded and checked as its own page. Concrete Beam Capacity embeds three such pages. Before this change, the outer scan read their still-escaped scripts and reported 4 false failures.
- **`.js` files** go through `node --check` on the file itself.
- The run prints the number of files checked and exits 1 if any script fails. It takes about 15 s.

## Steel Bridge Design: checks beyond compare.mjs (`sbd-verify.mjs`, `a610-prop.mjs`)

```bash
node tests/sbd-verify.mjs     # redirect, saved data, the Design & Rating (ST-Girder) view, live link and Update banner, Design all summary,
                              # title block, Girder report chapter and Print appendix, one project file (export, import, versions)
node tests/a610-prop.mjs      # the SBD-SHARED block and its placeholder in pl-src; A610 functions bit-identical to the expressions they replaced (10,000 random inputs each)
```

Both exit 0 when every check passes. The A610 references in `a610-prop.mjs` are the expressions as written before they were shared (main at cb584ac); never edit them to make the test pass.

## ST-Girder on interior spans (`st-span.mjs`, added 2026-10-22)

Every payload in `projects/st` is a whole 3-span girder (spans 110/140/110 ft), and ST-Girder applies a hand-off on span 1 (`gdAdopt` takes the first span and overwrites any `_selSpan` in the payload). Another span is chosen only with the "Span n" buttons on its Inputs tab (`pickSpan`). So `compare.mjs --tool st` covers end span 1 only, and the span cannot be put in a payload file. `st-span.mjs` applies a payload as `compare.mjs --tool st` does (publish, then `#gdpull`), clicks "Span n", waits until the saved session holds that span, and reads the same `st.*` sections. Each span runs in a fresh browser.

```bash
node tests/st-span.mjs                                         # every gd_* payload, spans 2 and 3, origin/main vs the working tree
node tests/st-span.mjs --payload gd_xsA_RIDOT_G2 --span 2
node tests/st-span.mjs --baseline tests/baselines/st_interior.json --b stgirder.html             # B only, against the baseline
node tests/st-span.mjs --target sbd --baseline tests/baselines/st_interior.json                 # the merged tool's ST-Girder frame (gd-st)
node tests/st-span.mjs --a origin/main --record-baseline tests/baselines/st_interior.json        # A only
```

Options: `--target st|sbd` (`sbd`: "Steel Bridge Design.html" opens the project, owner and girder named by the payload `gd_<project>_<owner>_G<n>`, `window.gdStOpen(n)` loads the frame, and the span button is clicked in the frame), `--payload` (names in `projects/st`, comma list, or `all` = every `gd_*` payload; default `all`), `--span` (default `2,3`), `--jobs` (default 2), `--timeout` (page default timeouts, ms; default 120000), `--tries` (attempts per span after a timeout or a closed browser; default 3), `--resume` (with `--record-baseline`: skip the spans already in the file), `--a`, `--b`, `--file`, `--baseline`, `--record-baseline`, `--out`, `--max-diffs`. Case names are `payload <name> / span <n>`. `baselines/st_interior.json` holds spans 2 and 3 of the 100 `gd_*` payloads (200 cases), recorded on `origin/main` `stgirder.html` (cb584ac and 0fc31d9, the same `stgirder.html`); since S2-1 (2026-10-22) re-recorded in full from the Steel Bridge Design frame (`--target sbd`, the default), every section. The readout code is a copy of `compare.mjs`'s (the header of `st-span.mjs` lists it); keep the two in step.

## Shear and Moment Diagrams: solver regression test (`smd-verify.mjs`, added 2026-11-07)

```bash
node tests/smd-verify.mjs                                   # the working tree
node tests/smd-verify.mjs --file "<path>/Shear and Moment Diagrams.html"   # another copy (for example an extracted older tree)
```

The solver is inline in the tool, so the test drives the page headless (file://) through its own globals (`applyProject`, `readIn`, `solve`, `nodeR`, `shD`, `moD`, `deD`, `env`) and checks:
1. closed forms (simple span, propped cantilever, fixed-fixed, cantilever triangle, couple, two equal spans);
2. the 27 cases of the 2026-11-07 review (`tests/smd/cases.json`) against the independent solver `tests/smd/indep.mjs` (fine-mesh Hermite elements, no code shared with the tool). Tolerances: R and M_R 1e-5, M 5e-4, V 1e-4, δ 3e-3 relative (station sampling and the double integration of the deflection);
3. the review fixes, by hand values:
   - combination 3 (220 and 245 kip·ft) and an old save keeping its list;
   - pattern live load (87.5 kip·ft / R_A 27.75 kip), an old save without `patLL`, and a 3-span pattern envelope against an exhaustive independent one;
   - the envelope moment reaction (220 / −5 kip·ft);
   - the zero-factor case note;
   - the solver input check;
   - kip-ft vs lb-in;
   - no console errors;
4. published continuous-beam coefficients (AISC Manual Table 3-23: two equal spans with P at each centre and at one centre, three equal spans with a uniform load; added 2026-12-08, SMVER).

Exit code 0 when every check passes. The test takes about 10 s. Run against the review's base (a84df4f), it fails on the closed-form fixed-end forces, combination 3 and pattern loading, as it should.

## Shear and Moment Diagrams: cantilever deflection limit (`smd-cantilever-defl.mjs`, added 2026-11-10, SMCL)

```bash
node tests/smd-cantilever-defl.mjs                                   # the working tree
node tests/smd-cantilever-defl.mjs --file "<path>/Shear and Moment Diagrams.html"
```

Engineer's decision 2026-11-10 (open item O3 closed): a cantilever overhang, an end span whose outer end node is Free, is checked against l = 2 × its length (IBC 2018 Table 1604.3 footnote i); every other span keeps its own length. Drives the page headless through `applyProject`, `deflSpans`, `updStats`, `renderKaTeX` and `smrModel` and checks by hand values: a 10 ft cantilever with P = 10 kip at the tip (δ = PL³/3EI = 0.039911 ft against 2L/360 = 0.055556 ft, ratio 0.7184 OK; was L/360, 1.4368 NG), the "Cantilever overhang" template with a W18×50 (tip δ = 1683/EI = 0.010446 ft against 12/360; span 1 keeps 16/360), a left cantilever, a 3-span beam with a right overhang, two cantilevers off one fixed support, and three beams with no Free end (every span L/x, no "2L" shown); the result card, the Engineering Calculations panel and the Report quote 2L, and the "Span length:" note states the basis; no console errors. Run against the tool before SMCL, it fails, as it should.

## Base Plate & Anchor Designer: PROFIS export (`bpad-profis.mjs`)

```bash
node tests/bpad-profis.mjs        # origin/main vs working tree results + export to PROFIS (.pe) checks
```

Compares `computeAll()`, the governing combination, every combination's capacities, the validation messages and the print-report text between `--a` (default `origin/main`) and `--b` (default the working tree) on the default project and every built-in `VALIDATION_CASES` project. Then, on `--b`: exports a design that reproduces `projects/bpad/profis-example.pe` (the engineer's PROFIS file, also the template embedded in the tool) and compares every XML leaf field with it, listing the expected differences; exports a design with no known catalog IDs and checks the "select in PROFIS" list; clicks the dialog's Download button and parses the file; checks what the dialog says about MomentZ with and without a torsion T (2026-12-24). The `shared/` folder of a git ref is extracted next to its page. The tool's CDN libraries are not in `libs/` and are blocked; the tool runs without them (KaTeX falls back to plain text, the same on both sides).

## Base Plate & Anchor Designer: bolt circle, circular pier, torsion (`bpad-circle.mjs`)

```bash
node tests/bpad-circle.mjs        # origin/main vs working tree on 31 rectangular projects + bolt-circle / round-pier / torsion / hand-off checks
```

Section 1 compares `computeAll()`, every combination's capacities, `allChecks()`, the validation messages, the print-report text and the Report-tab model between `--a` (default `origin/main`; its `shared/` folder is extracted next to it) and `--b` on 31 rectangular projects (default, the PROFIS validation cases, the anchor comparison's C1/C3/C4/C5 in four force-model variants, eleven reinforcement / stand-off / option variants) and, on the computed results only, 2 round-pier projects with the pier cage: any difference fails. Section 2, on `--b`: 4 bolts at 45° on BC = 12√2 must equal the 2×2 grid (≤ 1e-9 relative, 16 cases), hand checks H1 (8-bolt elastic group), H2 (circular plate, LRFDLTS bending line), H3 (round pier: A_Nc by clipping, ψ factors, φN_cbg with and without §17.6.2.1.2), H4 (torsion, vector-sum anchor shear), H5 (`anchorGroup` import with the `lightPole-v1` sign mapping, the anchor-group picker, the `anchorGroupResult` payload), and every worked line of those designs must typeset in KaTeX (the test kit's KaTeX 0.16.9 is injected when the tool's version is not in `libs/`).

## Base Plate & Anchor Designer: circular pier as an equivalent square (`bpad-circsq.mjs`)

```bash
node tests/bpad-circsq.mjs        # origin/main vs working tree on round-pier saves + hand checks of the three pier models
node tests/bpad-circsq.mjs --shots <dir>   # also screenshots of the selector, derivation, figure and comparison
```

BCSQ (2026-11-18): §1 round-pier saves without `conc.circModel` give identical computed results on `--a` (default `origin/main`) and `--b`, and on `--b` the same results as `"exact"`. §2 hand case (Ø36 in pier, 4 anchors at (±6, ±6), h_ef 12 in, uplift 40 kip, V_x 10 kip) for the exact circle, the chord square and the inscribed square: c_a, h_ef, A_Nc, A_Nco, ψ_ed,N, N_b, N_cbg, φN_cbg against values worked in the test, and the shear Case 1 / 2 c_a1. §3 per-direction chord squares with a plate offset. §4 the Input & Schematics card (figure, comparison, state restored), the Report, the validation block for an anchor outside the square, and KaTeX for every worked line. One browser at a time.

## Anchor parity, Light Pole vs Base Plate (`anchor-parity.mjs`)

```bash
node tests/anchor-parity.mjs      # Light Pole anchorBolts() in Node vs the Base Plate & Anchor Designer, 38 pole anchor groups
```

The Light Pole tool's own `anchorBolts()` (`engine/lp-source.mjs`) and the Base Plate & Anchor Designer (bolt circle, circular plate, double nut, elastic group, V/n per anchor) on the comparison cases C1–C6 and 4 / 6 / 8 / 12 bolts × round / square shaft × T 0 / 6 kip·ft × clear stand-off 0 / 1.5 in. Fails unless T_max and ΣT agree to 1e-9, φN_sa / φN_pn / φV_sa to 0.1 % (A_se table vs formula), the Base Plate shear per bolt equals the vector sum and does not exceed the Light Pole's sum of magnitudes, and no design has a validation error. The concrete modes are listed with their known causes.

## Suggest panel checks (`suggest.mjs`)

```bash
# default settings: the panel's Quick suggestion and Full design give the same results as origin/main's Suggest tab (quick suggestion, then Full design)
node tests/suggest.mjs same --project builtin,xsA --owner AASHTO,RIDOT      # add --full no to skip Full design (about 80 s per case)
# modes honoured (web depth Range/List/Locked, girder count List/Range, overhangs Locked, spacing near piers Locked), Cancel, Apply and module sync,
# saved data both ways (main opens a project with the new fields; an older project opens in the branch), Design modules hides the button
node tests/suggest.mjs locks
# girder count varying: the panel objective chooses which counts the study designs in full (SGF-a); Locked: the study's own objective
node tests/suggest.mjs objpicks
# objectives (cost, steel weight, shallowest), maximum structure depth, the short list of options, Show the work and Apply of an option (part 2)
node tests/suggest.mjs options
```

Each `same` case opens A (`--a`, default `origin/main`) and B (`--b`, default the working tree) in parallel, waits for idle, sets the owner like `compare.mjs`, and compares the Suggest results (web depth and type, plates, splices, stiffeners, cross-frame spacing, cost, the fast-sizing candidates, the quick check or Full design candidates and ratios) exactly. Exit code 0 when everything passes.

## Bridge Substructure Loading: results baseline (`bsl-compare.mjs`, added 2026-11-11)

```bash
node tests/bsl-compare.mjs --baseline tests/baselines/bsl.json     # the regression test: the working tree against the baseline (~30 s)
node tests/bsl-compare.mjs                                          # origin/main vs the working tree, the values that differ listed
node tests/bsl-compare.mjs --text                                   # plus the display sections: the main-vs-branch probe of a display-only PR
node tests/bsl-compare.mjs --a origin/main --record-baseline tests/baselines/bsl.json   # re-record (only after a change meant to move a result)
```

Six cases: `default` (built-in example, empty storage) and the projects in `projects/bsl/` (opened with the tool's own `openProject`, the Import JSON path): `water_wall` (wall pier in water: design and check flood, scour, flow angle, debris, dynamic ice, barge collision with B_B 50 ft; hammerhead in water), `pile_ham_massdot` (owner MassDOT, curve R 1500 ft at 50 mph, expansion joint at Pier 1; pile bent with vehicle collision; hammerhead with ship and vehicle collision), `abut_coulomb` (Coulomb and at-rest abutments, approach slab with live load, ES, water table; S_a table, site class D; seismic earth pressure location (c) at 0.45H; load-factor overrides), `rect_indiv` (rectangular columns on individual footings, pinned base; joint at Pier 2; sidewalks), `skew30` (30° skew, L_ab and L_ftg entered). Numeric sections (the baseline holds these): `bsl.inputs`, `bsl.checks` (Summary checks and input check list), per unit `bsl.u<k>.defs`, `.comps` (every load component of every limit state: every unfactored effect at every location, with the live load lane search), `.combine` (every limit state's maximum and minimum of every force, and the envelope), `.conc` (concurrent design sets), `.found` (the foundationLoads payload at every level, every limit state), `bsl.pay.abutmentLoads`, `bsl.tab.<tab>` (every table value cell and fact of each output tab, for every unit selected in turn) and `bsl.report.values` (the Report's table cells and key-value rows that hold a digit, and every worked step's value). The display sections (`--text`: every tab's whole text per unit, the Report text, every localStorage key) are never in the baseline: a display-only PR changes them, and its PR lists which. A git ref (`--a`) is read with its `shared/` folder (the tool file and `shared/` extracted once to `<tmp>/allstruct-tests/bsl-<sha>`). Any numeric change fails the baseline (checked by a load factor changed by 1e-7: 16 sections of `default` differ).

## PS Bridge: harness B, new tabs vs the old app (`psbridge-compare.mjs`, added 2026-11-12, PR 2c-1)

`node tests/psbridge-compare.mjs [--tabs loss,str,flex,shear] [--case <part of a name>] [--verbose] [--control]`: for each design of
`tests/engine/psbridge-tab-cases.mjs`, the new app (`apps/ps-bridge/index.html`) shows its result tabs and the old `Prestressed Bridge Design.html`
(frozen) computes the same engine inputs; every value a compared tab shows (its `data-ev` R path, as formatted) and every worked step with an
R path must equal the old app's `computeAll` value (text and number, `Object.is`). Also checks that a seeded `psbeam.*` key stays byte-identical
and that only `psb2.*` keys are written. `--control` changes one value by 1e-9 and must be reported. Exit 0 equal, 1 a difference, 2 an error.

## Output

For each case, one line per section with the hash of A and B and `same` or `DIFFERENT`, then for each different section the values that differ (path, A, B), then console errors, dialogs, blocked requests and how long the idle wait took. The exit code is 0 when every section is identical, 1 on a difference, 2 on an error (including console errors). Not counted as console errors: "Failed to load resource" and Babel's size note "[BABEL] Note: The code generator has deoptimised the styling …" (ST-Girder's JSX script passed 500 KB with SBD stage 2, S2-6; the note concerns only the formatting of Babel's output; `compare.mjs`, `st-span.mjs`, `sbd-verify.mjs`, as `ps-compare.mjs` already did). Raw readouts (JSON) are saved in `--out`.

Volatile values are normalized before comparing: ISO time stamps and dates (`2026-10-22`), local date/time text (`10/22/2026, 10:05:19 AM`), millisecond time stamps under `ts`/`savedAt`/`producedAt`/`updatedAt`/`seenAt`-like keys, the `file://` folder a page was opened from, and GirderDetail's file name (`Steel Bridge Beam Modules.html` and `Steel Bridge Design.html` both read `(GirderDetail file)`, so the rename of the merge compares equal).

## Re-baselining `list-input.mjs`

`tests/smoke/list-input.mjs` compares the page text of each tool too, so a later PR that changes only display text (a new header, a Report tab section, a button label) makes it fail although no result moved. The reference is one commit, `BASE` near the top of the script (until 2026-11-06 each tool's own commit before its table landed, still used with `--orig`). To re-baseline:

1. `git fetch origin main`, check out `origin/main` (a clean worktree), run `node tests/smoke/list-input.mjs --out <dir>`.
2. For every failing part, compare `<dir>/<part>-<case>-A.json` with `-B.json` field by field. Only text fields (page / tab / input-panel text) may differ, and only in display text. Every result, input and saved-data field (e.g. `tabR`, `AN`, `S`, `P`, `C`, `R`, `M`, `saved`, `stored`, `savedText`) must be identical.
3. If so, set `BASE` to that `origin/main` commit (and say which differences were accepted in the comment above it and in the PR). Run the script again: it must pass. To re-baseline one part only, give its entry a `base` commit (with the same comment) instead; `bsl` has one (2026-11-10).
4. A difference in a result, an input or saved data is never re-baselined: raise it.

## Baselines (`baselines/`)

`baselines/gd.json` (and `st.json`) hold the section hashes of every case of the standard matrix, recorded on `origin/main` (the commit is in each case's `a`) with `--record-baseline`. `--baseline FILE` compares B against them without running A. A case passes when every section hash is the same; the values are in the raw readouts of the recording run, not in the repository. Re-record after a change to the tool on main that is meant to change a result.

### Sections

- **gd** (`Steel Bridge Design.html`, named `Steel Bridge Beam Modules.html` until 2026-10-22; a git ref older than the rename is read under the old name): `gd.project` (GirderDetail project data without `ui`), `pl.project` (Preliminary sizing project data), `pl.checks` (every Preliminary sizing check item: location, status, ratio, cells), `pl.analysis` (envelopes, deflections, reactions per girder type), `gd.stPayloads` (the "Send to ST-Girder" payload of every girder, `gdStPayload(g, true)`), `mod.<id>` for df, sa, gs, cf, oh, fa, ts, sc, wt, bstf, splice (every check item after Get demands from Preliminary sizing for the detail modules), `rpt.<id>` (that module's calculation report as text lines, every section, every item worked: the Girder report options; plot images and MathJax rendering are not compared, the TeX source is), `sa.girder1` (Structural analysis of girder 1), `gd.dxf` (DXF export as built in the browser before Pyodide/ezdxf runs: the sheet list with scales, sheets not generated, title block cells, layers, entity count and a hash of every entity; and the R12 writer's sheet list, layers and entity count).
- **st** (ST-Girder: the Design & Rating view of `Steel Bridge Design.html`, frame `gd-st`, read after the tool is idle so its title block is in place; a stand-alone `stgirder.html` given with `--a`/`--b` is read as a page): `st.session` (the inputs after the hand-off was applied, or the built-in example), `st.status`, `st.checks`, `st.rating`, `st.governing`, `st.sections`, `st.stations`, `st.R` (the full computed state `computeAll(session)`, functions stripped), `st.tab.<tab>` (the visible text of every tab, as lines, once it stops changing), `st.report.all` (the Report tab with every section chip on and detail "every station tabulated").
- **sbd** (merged tool vs `stgirder.html`, by default the last copy in the repository history): the **st** sections per girder, prefixed `G1 `, `G2 `, … B opens the case's project in the merged tool (as **gd**), then for each girder calls `window.gdStOpen(g)` (the "Design & Rating (ST-Girder)" view: sends `gdStPayload(g)` to the ST-Girder frame named `gd-st` by message and resolves with the payload once the frame applied it) and reads the frame. A opens `stgirder.html` once and applies the same payloads one after the other with `#gdpull` (G1, then G2, …, as the user does today with "Send to ST-Girder"). The time to open the ST view of each girder is printed (`B: ST view open … ms`).
- **page**: `page.text`, `page.storage`.
- **bsl** (`baselines/bsl.json`, `tests/bsl-compare.mjs`, added 2026-11-11): see "Bridge Substructure Loading: results baseline" above.

## Waiting for GirderDetail to be idle

Opening a project can start automatic work: the bridge is published from Preliminary sizing, demands are refreshed, cross-frames are auto-designed, and a second pass may follow. This takes 20–50 s. Never read results at a fixed time. GirderDetail has `window.gdIdle({ quiet, max, step })` (since 2026-10-15). It returns a Promise that resolves when no demand request is in flight or waiting, no second pass is pending, Preliminary sizing is loaded and ready, and the project data has been unchanged for `quiet` ms (default 8000). It rejects after `max` ms (default 150000). Call `plEnsure()` first if Preliminary sizing may not be loaded yet. `compare.mjs` uses `gdIdle` when the page has it, and the same logic from outside when it doesn't (copies older than 2026-10-15).

## Test projects (`projects/`)

- `gd/xsA.json`, `gd/curb.json`: localStorage seeds (keys `plateline_autosave_v1`, `girderdetail_autosave_v1`, and for curb `girderdetail_inbox_v1`). Both were saved by older versions (2026-10-13), before newer features existed, so they trigger the automatic refresh and migrations on open. These are the standard "xsA" and "curb" projects of the verification matrix. The built-in project (`builtin`) is the app's own example with empty storage; `builtin28` sets all support skews to 28° in Preliminary sizing.
- `gd/util.json` (added 2026-10-15): the built-in project (15° skews) under **MassDOT** with two utility rows in LLDF and DLs: existing utility (UT) 0.30 klf and future utility bay (UF) 0.25 klf at x = 17.5 ft, two adjacent beams, so G2 and G3 carry 0.150 klf existing and 0.125 klf future (OWN16, GD54b/GD54c). Use `--project util --owner MassDOT`.
- `st/util_MassDOT_G2.json` (added 2026-10-15): the "Send to ST-Girder" payload of `gd/util.json`, girder G2, made by the branch claude/gd-st-utilities (GD54c): it carries `M_UT`/`V_UT`/`M_UF`/`V_UF` and `girderDetail.utilities`. Main's ST-Girder ignores the utility fields; the branch applies them (`--payload util_MassDOT_G2`).
- `st/def15_AASHTO_G2_loads.json`, `st/util_MassDOT_G2_loads.json` (added 2026-10-19): the same two cases (built-in 15° under AASHTO, G2; `gd/util.json` under MassDOT, G2) sent by the branch claude/gd-stgirder-load-inputs (GDL): they also carry `girderDetail.loads`, the load inputs ST-Girder shows on its Inputs tab (display only). Main's ST-Girder ignores the field; every result is the same either way.
- `st/def15_AASHTO_G2_gdx.json`, `st/util_MassDOT_G2_gdx.json` (added 2026-10-19): the same two cases sent by the branch claude/gd-stgirder-import-all (GDX): they also carry `girderDetail.details` (stiffeners, studs, fatigue). Updated 2026-10-19 by claude/gd-stgirder-gd70 (GD70): `details` now also has `rowsBy`, `supports` and `cyclesBy`, from which ST-Girder takes the governing d_o, bearing stiffener type, stud zone and n. ST-Girder takes the transferred inputs from them, so against a main older than GDX the constructibility, live load deflection, deck overhang, transverse stiffener, fatigue and stud fatigue checks differ (fixlog/stgirder.md GDX); the `_loads` payloads (loads, no details) change only the first three.
- `st/gd_<project>_<owner>_G<n>.json` (added 2026-10-22, for the merge of GirderDetail and ST-Girder): the "Send to ST-Girder" payload of every girder of `builtin`, `builtin28`, `xsA`, `curb` and `util` under each owner (AASHTO, RIDOT, MassDOT, CTDOT), made by main at the commit in `baselines/gd.json` with `--save-st` (pedestrian load added to LL+IM, the checkbox default). `--tool st --payload all` runs them all. Regenerated 2026-10-22 with `--save-st` by the SBD stage 2 branch claude/sbd-s2-6-studs-per-zone (S2-6): they now carry `girderDetail.details.studs.results` (GirderDetail's Shear connectors results, which ST-Girder checks per zone); the only other difference from the first version is `producerFile` ("Steel Bridge Design.html"). The other payloads (`def15_*`, `util_*`, `xsA_*`) are older and keep ST-Girder's own single-zone stud check.
- `st/s29_builtin28_RIDOT_G2.json`, `st/s29_xsA_MassDOT_G1.json` (added 2026-10-22, S2-9): two `gd_*` hand-offs regenerated by the S2-9 branch, which carry `girderDetail.checks.negFlex` (GirderDetail's negative-flexure result, HANDOFF.md §4.9), so `--tool st` covers ST-Girder's Neg flex / Neg tens taken from GirderDetail (a pass → fail and a fail → pass of the change).
- `st/*.json` (the others): GirderDetail "Send to ST-Girder" payloads (`{ payload }`, channel `girderDemands`, HANDOFF.md §4.9), made by main at 4193ddc: built-in 15° under AASHTO, girder 2; built-in under RIDOT with η_I = yes, girder 2; xsA under RIDOT with η_I = yes, girder 1.

- `bsl/<case>.json` (added 2026-11-11): SubLoads projects (the tool's Export JSON format, date fixed) built from the built-in example for `bsl-compare.mjs`; the cases are described there.

None of these contain personal data; they are the tools' own examples.

## Libraries (`libs/`)

`libs/MANIFEST.json` maps each CDN URL the bridge-suite tools load (index, lldf, psbeam, stgirder, GirderDetail and its Preliminary sizing page) to a local copy at the **exact pinned version**. The copies were taken from the npm package of the same version (`npm pack`). A CDN copy can differ from the npm copy in a header comment or source-map line, but not in code. Total ≈ 31 MB.

| Folder | npm package | License | Used by |
|---|---|---|---|
| `react@18.2.0`, `react-dom@18.2.0` | react, react-dom 18.2.0 | MIT | index, psbeam, stgirder |
| `babel-standalone@7.23.5` | @babel/standalone 7.23.5 | MIT | index, psbeam, stgirder (also `check-syntax.mjs`) |
| `plotly.js@2.26.0` | plotly.js-dist-min 2.26.0 | MIT | index |
| `plotly.js@2.27.0` | plotly.js-dist-min 2.27.0 | MIT | psbeam, stgirder, GirderDetail |
| `three@0.128.0` | three 0.128.0 (r128 + OrbitControls) | MIT | index, GirderDetail |
| `mathjax@3.2.2` | mathjax 3.2.2 (`es5/tex-svg.js`) | Apache-2.0 | GirderDetail, Preliminary sizing |
| `katex@0.16.9` | katex 0.16.9 (js, css, woff2 fonts) | MIT | index, psbeam, stgirder |
| `chart.js@4.4.1` | chart.js 4.4.1 (`dist/chart.umd.js`) | MIT | index |

Added 2026-11-03 (the versions the other tools pin, so their headless tests need no copies outside the repository):

| Folder | npm package | License | Used by |
|---|---|---|---|
| `plotly.js@2.35.2` | plotly.js-dist-min 2.35.2 | MIT | Spread Footing, abutment_calculator, elastomeric_design_module, ASCE7-16 Load Generator, Retaining Wall Designer |
| `plotly.js@2.32.0` | plotly.js-dist-min 2.32.0 | MIT | Pile Designer, Concrete Beam Capacity, Base Plate & Anchor Designer |
| `plotly.js-basic@2.27.0`, `@2.35.2`, `@3.7.0` | plotly.js-basic-dist-min, same versions | MIT | Shear and Moment Diagrams; Timber Beam Check, Steel Beam Design; Bridge Geometry |
| `katex@0.16.11` | katex 0.16.11 (js, css, woff2 fonts, auto-render) | MIT | Spread Footing, Concrete Beam Capacity, Base Plate, Timber, Steel Beam Design, Section Property Calculator, abutment_calculator, elastomeric_design_module |
| `three@0.160.0` | three 0.160.0 (`build/three.min.js`) | MIT | Spread Footing, Concrete Beam Capacity, Base Plate |
| `react@18.3.1`, `react-dom@18.3.1` | react, react-dom 18.3.1 | MIT | Pile Designer |
| `leaflet@1.9.4`, `proj4@2.11.0` | leaflet 1.9.4 (dist js, css, images), proj4 2.11.0 (`dist/proj4.js`) | BSD-2-Clause, MIT | Bridge Geometry |
| `exceljs@4.4.0` | exceljs 4.4.0 (`dist/exceljs.min.js`) | MIT | ASCE7-16 Load Generator, Steel Beam Design |
| `pdfjs-dist@3.11.174` | pdfjs-dist 3.11.174 (`pdf.min.js`, `pdf.worker.min.js`) | Apache-2.0 | Base Plate (jsDelivr), Pile Designer (cdnjs pdf.js) |
| `xlsx@0.18.5` | xlsx 0.18.5 (`dist/xlsx.full.min.js`) | Apache-2.0 | Bridge Substructure Loading, Gusset Plate Rating |

Also added: `mathjax@3.2.2/es5/tex-chtml.js` with its `output/chtml/fonts/woff-v2` (Retaining Wall Designer), three r128's `CSS2DRenderer.js`, and routes for the other URLs of versions already here (cdn.plot.ly and jsDelivr Plotly 2.27.0, unpkg / jsDelivr three 0.128.0). Still not included: the Tailwind Play CDN script (`cdn.tailwindcss.com/3.4.5`, Pile Designer; not an npm release) and the files MathJax fetches on demand (speech-rule-engine, wicked-good-xpath).

Each folder has the package's `LICENSE`. Not included: Pyodide and ezdxf (GirderDetail's DXF export only; very large), and libraries of tools outside the bridge suite. When a tool pins a new version, add it the same way (`npm pack <pkg>@<exact version>`, copy the file, add a route) and keep the version identical to the tool's tag.

## Notes

- Results are compared exactly (no rounding). A pure refactor must give `all sections identical`. A deliberate result change shows up as the listed values. Put those in the PR's §4 callout with a hand check.
- Running A and B in parallel roughly doubles CPU load. GirderDetail cases take about 2 min each; with `--jobs` (default: one case per CPU) a matrix takes about as long as its slowest cases. Use `--jobs 1` on a slow machine if idle waits time out.
- Never commit licensed references (owner manuals, AASHTO text) here or anywhere in the repo.

# PS Bridge Settings window (SET, 2026-11-26): the gear button, moved rows hidden on their tabs, edit / Save / Undo / Redo / Cancel / Esc, focus
# trap, per-girder-type values under the "Entered values for" selector, owner and Auto design fields, links and the error banner, phone width
node tests/smoke/ps-bridge-settings.mjs [<dir for ps-settings.png, ps-settings-phone.png>]
