# Fix log — shared/list-input.js (window.SharedListInput)

Loaded by: see `shared/README.md`. Tests: `node tests/engine/run.mjs list-input` (Node, the pure helpers) and
`node tests/smoke/list-input.mjs` (browser: the widget on a test page, and every tool that loads the file, main vs the branch).

## 2026-11-02 — PR: claude/list-input, PR #681: https://github.com/mlococo88/All-Structural/pull/681 — created (new file): editable list tables in place of comma-separated boxes (LIST)   [display only]
- **Why:** engineer decision 2026-11-02: no more comma-separated inputs. The short list inputs (about 25, survey of 33 in all)
  become small tables, one box per value, "+ Add" and "×" per row; multi-column lists (x:P pairs, a–b ranges) get one box per
  column. The multi-line paste boxes (Excel load combinations, USGS Sa table, survey points, hole coordinates, the masonry
  arch's lists) stay, each with a table of what was read next to it, which can be edited (later PRs). This PR is phase 1:
  the shared file and its first user, `Shear and Moment Diagrams.html` (Custom x).
- **API** (file header has the full list):
  - Pure, no DOM: `splitPaste(text, ncol, { columns, parse })`, `fromText(text, { rowSplit = ',', colSplit, ncol })`,
    `toText(rows, { rowSep = ', ', colSep = ', ' })`, `fromNumbers(array)`, `toNumbers(rows, col, num)`, `filled(rows)`,
    `same(a, b, columns)`, `checkCell(text, col)`. Rows are arrays of cell strings, kept as typed.
  - Column spec: `{ label, unit, type: 'number' | 'text', min, max, minExclusive, maxExclusive, integer, lenient, rangeNote,
    required, placeholder, width }`; `label`, `unit`, `min`, `max` may be functions.
  - DOM: `mount(host, o)` → `ctl { el, get, rows, set, setColumns, relabel, problems, focus, destroy }`;
    `bindInput(input, o)` (a list kept as TEXT in an existing `<input>`: the input stays, hidden, as the source; edits write
    `toText(rows)` and fire its `input` / `change`; a script that sets `input.value` redraws the table);
    `slot(name)` + `mountSlot(root, name, o)` (tools that build HTML strings); `react(React)` → `ListTable` (no JSX, no build step).
  - Keyboard: Enter moves down, and from the last row adds a row; in a one-column number table "," and ";" do the same.
    Pasting (or typing) a list with commas, semicolons, tabs or new lines splits it into rows from the cell on; an Excel column
    (one value per line) keeps "1,234" in one cell; a header line with no number is dropped.
  - Accessibility: table caption (the list's name, visually hidden by default), column headers with `scope="col"`, each box
    labelled "x (ft), row 2 — <list name>", remove buttons "Remove row 2", `aria-invalid` and `aria-describedby` → the cell's
    message.
  - Checks: "Not a number", "Must be ≥ 0", "Must be ≤ 36 (outside the beam, not used)", "Must be a whole number", "Read as 4"
    (lenient: the tool reads with parseFloat). Shown per cell, red / amber. A check never changes or drops a value: the
    tool's own parser decides what it uses, as before.
- **Saved data (§5):** the file stores nothing and chooses no key. Text fields stay text in the same format (`fromText` with the
  tool's own separator, `toText` joins rows with ", "); a blank row is never saved; cell text is kept as typed (no
  re-formatting); `bindInput` writes back only when the text changes (adding a blank row does not mark the project changed).
  Arrays stay arrays (`fromNumbers` / `toNumbers`).
- **Check case:** `tests/engine/list-input.test.mjs` (9 tests): `fromText("2.5, 5")` = `[["2.5"],["5"]]` and `toText` of it is
  `"2.5, 5"` byte for byte; older spellings (`"2.5,5"`, `" 2.5 ,  5 "`, `"2.5,,5,"`, `"1, abc, 7"`, `"4ft, 8"`, `"2.50, 05"`)
  give the same numbers through Shear and Moment's and Steel Beam Design's own parsers before and after a save, and a second
  save writes the same text; a Shear and Moment `userXs` written by the table (`"2.5, 5, 12.75"`) reads `[2.5, 5, 12.75]` in
  Steel Beam Design's parser; `[110, 140, 110.5]` → rows → the same array; x:P `"20:1.5, 40:1.5"` and range `"0-80, 140-220"`
  round trips; paste splitting; checks.
- **Browser:** `tests/smoke/list-input.mjs --part widget`: Enter adds a row, "," adds a row, an Excel column paste fills
  rows, a paste overwrites from the cell down, × removes, cell marks (class, `aria-invalid`, message), labels, `bindInput`
  (hidden input, write back + `input` event, scripted value redraws, blank row changes nothing), React wrapper (rows from
  state, typing updates state, an unreadable value being typed is not wiped by the parent's echo, an outside state change
  redraws); 0 console errors.
- **Formulas, factors, units, code references:** none (§4 does not apply).
- **Open items:** the other tools (survey list) are converted one per PR after this; React tools (index.html, Prestressed
  Bridge Design.html) use `react(React)`.

## 2026-11-02 — PR: claude/list-input-sbeam, PR #683: https://github.com/mlococo88/All-Structural/pull/683 — loaded by Steel Beam Design - AISC 15th.html (no change to the shared file)
- Output Stations, Custom stations x (`mount`). `tests/smoke/list-input.mjs` gains the part `sbeam`. The widget and `smd` parts were re-run: all pass.

## 2026-11-02 — PR: claude/list-input-bsl, PR #688: https://github.com/mlococo88/All-Structural/pull/688 — loaded by Bridge Substructure Loading.html (no change to the shared file)
- Bridge tab, span lengths and girder spacings (`bindInput` on `#f_spans` / `#f_bays`, `events: ['input']`, commit on leaving the
  table). `tests/smoke/list-input.mjs` gains the part `bsl` and two hooks for any tool: `typeNew` (fill the table a tool's own
  way) and `expect` (the saved form when it is not the typed text, e.g. an array), plus `fillTable()` (replace a table's rows).

## 2026-11-02 — PR: claude/list-input-bgeo, PR #690: https://github.com/mlococo88/All-Structural/pull/690 — loaded by Bridge Geometry.html (no change to the shared file)
- Per-span girder offsets (`slot` + `mountSlot`, one table per span) and the survey-point paste box's table (`mount`).
  `tests/smoke/list-input.mjs` gains the part `bgeo` and two entry options: `extra` (checks on the branch only, e.g. a paste box
  and its table) and `over` (a sideways scroll at 390 px that main already had).

## 2026-11-02 — PR: claude/list-input-gusset, PR #692: https://github.com/mlococo88/All-Structural/pull/692 — loaded by Gusset Plate Rating.html (no change to the shared file)
- Members, "Gage(s) g" (`bindInput`, text cells). `tests/smoke/list-input.mjs` gains the part `gusset`.
- Note for later: a column `check` function (a tool's own number reader, e.g. Gusset's `num()` with fractions) would let such
  cells be marked; not added here (a shared-file change).

## 2026-11-02 — PR: claude/list-input-secprop, PR #694: https://github.com/mlococo88/All-Structural/pull/694 — loaded by Section Property Calculator.html (no change to the shared file)
- Library "Save to the library", Tags (`mount`, one text column). `tests/smoke/list-input.mjs` gains the part `secprop`.

## 2026-11-02 — PR: claude/list-input-index, PR #701: https://github.com/mlococo88/All-Structural/pull/701 — loaded by index.html (no change to the shared file)
- `react(React)` → `ListTable`: `NumberListInput` (4 GFS lists, arrays) and the AREMA girder spacings (text). `tests/smoke/list-input.mjs`
  gains the part `index` and the entry options `ignore` (a console message to ignore), `serial` (A then B, not in parallel)
  and `timeout` (page load); `tests/lib.mjs` `openPage()` takes an optional `timeout` (default unchanged).

## 2026-11-02 — PR: claude/list-input-stonearch, PR #704: https://github.com/mlococo88/All-Structural/pull/704 — loaded by Stone Masonry Arch Load Rating.html (no change to the shared file)
- Paste boxes with a table of what was read (`mount`, the tool's own `pasteTable()`: survey points, depth overrides, SDL line
  items) and track offsets (`bindInput`, one value per line). `tests/smoke/list-input.mjs` gains the part `stonearch` and the
  entry option `shotPrep`.
- Harness: the `gusset` part no longer reads the Report tabs (`report`, `report2`): #702 retired Gusset's old Report tab, so side A
  (before the gage table) and today's tool differ there for a reason that has nothing to do with the table. The `stonearch` part
  normalises the rating sweep's timing note and white space. A string difference is printed around its first differing character.

## 2026-11-02 — PR: claude/list-input-pbd, PR #705: https://github.com/mlococo88/All-Structural/pull/705 — loaded by Prestressed Bridge Design.html (no change to the shared file)
- Bridge bar, span lengths (`react(React)` → `ListTable`, committed when the focus leaves). `tests/smoke/list-input.mjs` gains the part `pbd`.

## 2026-11-02 — PR: claude/list-input-bpad, PR #707: https://github.com/mlococo88/All-Structural/pull/707 — loaded by BasePlateAnchorDesigner.html (no change to the shared file)
- Reinforcement, depths of the stacked hairpins (`bindInput`). `tests/smoke/list-input.mjs` gains the part `bpad`.

## 2026-11-02 — PR: claude/list-input-steelbridge, PR #708: https://github.com/mlococo88/All-Structural/pull/708 — loaded by apps/steel-bridge/index.html (no change to the shared file)
- `apps/steel-bridge/ui/lists.js` binds a table (`bindInput`) to nine list inputs as the modules draw them (see `fixlog/steel-bridge.md`).
  `tests/smoke/list-input.mjs` gains the part `sbridge` and the entry option `archive` (a folder tool's files for side A).

## 2026-11-02 — PR: claude/spc-rename-dialog, PR #709: https://github.com/mlococo88/All-Structural/pull/709 — Section Property Calculator: the library Rename dialog's tags (`mount`; no change to the shared file)
- `tests/smoke/list-input.mjs` gains the part `secpropren`.

## 2026-11-06 — PR: claude/list-input-rebaseline (PR #873: https://github.com/mlococo88/All-Structural/pull/873) (RLI) — tests/smoke/list-input.mjs re-baselined (test only; `shared/list-input.js` and every tool unchanged)
- **Problem:** the browser test compared each tool with its main commit from before its table landed (`a` per entry). Later display PRs (the standard save card and header chip, Report tab additions, renamed save buttons, "Suite sync" → "Hand-off locks") changed the page text, so 8 parts failed on main: smd, sbeam, bsl, secprop, index, pbd, sbridge, secpropren (16 failures). bgeo, gusset, stonearch, bpad and the widget passed.
- **Checked before re-baselining (origin/main 9ea00c1, raw readouts with the new `--out`):** in every failing part, every result, input and saved-data field was identical (smd `tabR, userX, shD, moD, deD, env, nodeR, saved`; sbeam `AN, userX, S`; bsl `P, C, stored`; secprop `M, R, lib`; index `cfg`; pbd `ls`; sbridge `an, sec, loads, stored`; all `savedText`). Only text differed:
  - smd: header project line and chip, "Save and open" card and Project tab (title block, templates, shared project info moved into it).
  - sbeam: Project tab (Save and open card, title block, hand-off group; the old "Project Save / Load" card gone); Report tab (Include boxes, §1.1 Governing result, a results table per check section, longer title block). The rest of the input text is identical.
  - bsl: Report tab holds the whole calculation package (chapter choice, §1.3, the chapters after §9); the manual's printing paragraph reworded.
  - secprop / secpropren: Project tab (Save and open card with Export JSON / Import JSON instead of Save file / Open file…, title block, DXF and shared project info, "16. Notes and assumptions" heading); a "Drawings" output tab.
  - index: the old project bar ("Bridge Project … Save to Project, Export JSON, Import JSON, reset to defaults") replaced by the chip / Save / Saved projects…; "Suite sync" → "Hand-off locks"; the dialog title. With those removed, the text of both steps is identical.
  - pbd: header (project line, chip, Save / Saved projects… instead of Open… / Save / Save as… / New / Export / Import / Reset), "Hand-off locks", the dialog title. From "Design status" to the end every tab's text is identical (every result in the tab text).
  - sbridge: the "Save and open" card above the Project inputs; the rest identical.
- **Change (`tests/smoke/list-input.mjs`):** new `const BASE = '6c3b1bcc62'` (origin/main at the re-baseline; the tools above are the same as at 9ea00c1) is the default A; `--orig` uses each entry's old `a` as before; `--a <ref>` as before. A side types into the table when the page has it (`T.tableSel` present), else into the old box (`typeOld`) as before. New `--out <dir>`: raw readouts A / B per tool and case. Header comment: how to re-baseline. `tests/README.md`: the command line and a "Re-baselining list-input.mjs" section.
- **How verified:** `node tests/smoke/list-input.mjs` on the branch (tools = origin/main): all passed (89 checks). `--part gusset --orig`: all passed (old path still works).
- **Open items:** none.

## 2026-11-24 — PR: claude/list-input-rebaseline-1124 (PR #1688: https://github.com/mlococo88/All-Structural/pull/1688) (RLI2) — tests/smoke/list-input.mjs re-baselined to origin/main 7c45638c9c; Stone Arch run-time notes normalized (test only; `shared/list-input.js` and every tool unchanged)
- **Problem:** on origin/main (b968560) the test failed 24 checks: the "results, page text and saved data identical" check of the default and the custom case of all 12 tool parts (smd, sbeam, bsl, bgeo, gusset, secprop, stonearch, index, bpad, pbd, sbridge, secpropren). The widget part passed. A was still `BASE` 6c3b1bcc62 (2026-11-06; bsl f572c90, sbridge 89a12db), and about 800 commits had merged since, many of them to these tools (Shear and Moment Diagrams 13, Steel Beam Design 34, Gusset 25, Base Plate 26, and so on). Recent PRs had not touched SMD or Steel Beam, but older ones since the base had.
- **How each difference was traced:** a separate detached worktree was checked out at each first-parent commit since the part's base that touched the part's tool file (or folder) or a shared file it loads. The test (main's `tests/`) was run on that commit with `--a <previous such commit> --part <part> --out <dir>`, one run at a time, so each difference shows up on the commit that caused it. Each readout was then checked for (a) changed numbers or booleans in the result / input / saved-data fields and (b) numbers that dropped out of the text fields (page, tab and input text).
- **Result:** every result, input or saved-data difference is on a merged PR that meant to make it. Every other difference is display text (save card, Hand-offs card, notes as lists, assumptions notes, citations, Report additions, new buttons). No regression was found, and no tool is changed here.
  - smd: #1082 (CMB3, default combinations), #1096 (PATL, `patLL`), #1115 (L1–L9: results table at tenth points of each span, labels "End A"), #1118 (FERX, closed-form fixed-end forces, ~1e-5). Text: #890 #1084 #1108 #1130 #1211 #1316 #1390.
  - sbeam: #1065 (minor-axis flange case 10 → 13). Text: #1056 #1207 #1212 #1239 #1273 #1310 #1364 #1474 #1476 #1479 #1483 #1484.
  - bsl: #1436 (new projects: seismic earth pressure location (b), `br.hEQr`). Text: #1438 (tab graphics).
  - bgeo: #1116 #1119 #1122 #1126 #1131 #1135 (new scalars and their defaults: per-span chords, skew basis, seat terms, superelevation table, dual-bearing offsets, elevation precision). Text: #1103 #1133 (the haunch-check L column is now the girder bearing-to-bearing length, as PR #1133's fixlog says) #1197 #1209 #1314.
  - gusset: §4 PRs #1031 #1036 #1051 #1057 #1063 #1353 #1355 #1357 #1358 #1361; new inputs #1044 #1049 #1058; citation / flag strings in the check objects #1067 #1318 #1344. Text: #1026 #1040 #1187 #1195 #1294.
  - secprop and secpropren: #1086 (sloped-flange shapes), #1098 (J with n), #1107 (PNA in a gap), #1070 (a warning). Text: #1180 #1389.
  - stonearch: #1064 (MCV), #1072 (BWC), #1075 (MQN), #1114 (new input). The other differences on this part were the rating run time in the text (see the change below).
  - index: #1360 (MBE 4th Ed.; `cfg.rating.ps3GamLL` 0.8 → null). Text: #916 (HDRS) #1384.
  - bpad: #886 #906 (BC-7, BC-8 defaults of `conc.circHefReduce`); result numbers in the tab text: #962 #964 #968 #970 #971 #976 #978 (BPH1, BPH2, BPM2–BPM5, BPL2). Text: #917 #1171 #1186 #1191 #1248 #1273 #1300.
  - pbd: #916 (HDRS header) only; text.
  - sbridge: structured readouts and the saved project identical at every commit; result numbers in the tab text: #1644 (N2, A2, A3) #1648 (Loads tab per flange width) #1674 (legal and permit rating). Text: #1642 #1643 #1652 #1662 #1665 #1680 #1681 #1686.
- **Change 1 (`tests/smoke/list-input.mjs`):** `const BASE = '6c3b1bcc62'` → `const BASE = '7c45638c9c'` (origin/main at this re-baseline, after #1686). The `base` of the bsl entry (`'f572c90'`) and of the sbridge entry (`'89a12db'`) → `'7c45638c9c'`. The comment above `BASE` names the PRs.
- **Change 2 (`tests/smoke/list-input.mjs`, stonearch `read`):** anchor `.replace(/ ?Computed in [\d.]+ s;[^.]*\./g, '')`.
  - Before: `return k.innerText.replace(/ ?Computed in [\d.]+ s;[^.]*\./g, '').replace(/\s+/g, ' '); }, t); }`
  - After: the same, plus `.replace(/\b(Computed|rated) in [\d.]+ s\b/g, '$1 in (time) s')` before the white-space step.
  - Why: the tool prints its rating run time on the Rating and Verification tabs ("(rated in 0.7 s)", PR #1064; "Run time: Computed in 0.8 s.", PR #1188), which the old pattern did not match. On the walk the same tool state compared different on run time alone. Only the run-time number is masked, so the test is not weaker.
- **Governing provision:** none (test only; no formula, factor, unit, reference or saved data changed).
- **How verified:** `node tests/smoke/list-input.mjs` on the branch (tools = origin/main 7c45638): all passed (89 checks). `--part stonearch` twice more: all passed. `--part bsl,sbridge --a 96b7124` (before #1686): bsl identical, sbridge input text only (the new "Send bearing loads" group). `node tests/check-syntax.mjs`: 261 files, all pass.
- **Decision (pending engineer review):** RLI2-D1. The header of the script and `tests/README.md` ("Re-baselining list-input.mjs", step 4) say a result difference is never re-baselined. Here, result differences that a merged PR meant to make (§4 PRs the engineer reviewed, new defaults) are re-baselined, as the bsl entry was on 2026-11-10 and 2026-11-11. Each one is named above. The README text is left unchanged for the engineer to decide on.
- **Open items:** none.

## 2026-12-01 — PR: tests/list-input-sbridge-rebaseline (RLI3) — tests/smoke/list-input.mjs: the sbridge part re-baselined to origin/main 6a11c8e3 (test only; `shared/list-input.js` and every tool unchanged)
- **Problem:** on origin/main (and on the new GitHub Actions run of PR #1765) the sbridge part failed "results, page text and saved data identical" for the default and the custom case. Its reference `base: '7c45638c9c'` predates Steel Bridge display-text changes.
- **How each difference was checked:** `node tests/smoke/list-input.mjs --part sbridge --out <dir>` on origin/main 6a11c8e3 (A = 7c45638c9c, B = 6a11c8e3); the A and B readouts (JSON) compared field by field, and the numbers of each differing text compared as sequences.
  - Identical: `stored` (the saved project), `savedText`, `loads` (Loads tab text), `errs`, `blocked`, `over`.
  - `sec` (Section properties text): 1,180 numbers in both, none changed; the step text "2587.50 < 3700.80 = no" / "= yes" now reads "2587.50 < 3700.80, no" / ", yes" (NGREL, #1712).
  - `an` (Analysis text): no number changed or removed. "Every input here is on the Loads input tab." → "These settings: Settings › Analysis and limit states; the other inputs here: Loads input tab." (Settings window, #1733). Default case only: A was read while it still showed "Calculating the factored diagrams…"; B shows the drawn Strength I envelope and its worked step (254 numbers added, none changed).
  - `inputs.*` (input-panel text, the same on every input tab): no number changed or removed (19 added, from the notes' own text). Notes "In Settings › <group>: <fields>." added before the rows moved to the Settings window (#1733 and its follow-ups, e.g. #1776), and the deck-edge labels by side ("Left deck edge: Edge type", "Left deck edge: Barrier width at deck", …).
- **Change (`tests/smoke/list-input.mjs`, `TOOLS.sbridge`):** anchor `base: '7c45638c9c',` in the sbridge entry.
  - Before: `base: '7c45638c9c',`
  - After: `base: '6a11c8e3',` with a comment naming this re-baseline (RLI3). `BASE` and the other parts are unchanged.
- **Governing provision:** none (test only; no formula, factor, unit, reference or saved data changed).
- **How verified:** `node tests/smoke/list-input.mjs --part sbridge` on the branch (tools = origin/main 6a11c8e3).
- **Open items:** none.

## 2026-12-01 — PR: claude/sb-beff-calc (PR #1731) (RLI-BEFF) — tests/smoke/list-input.mjs, the sbridge part: #1731's b_eff override box, its saved field and its display text (test only)
- **Problem:** with #1731 (b_eff calculated per girder line, an optional "Override b_eff" per type; §4, approved; the saved field `girders[i].beffOv` accepted by the engineer 2026-12-01) the sbridge part failed "results, page text and saved data identical" against its base 6a11c8e3: (1) the stored project gained `girders[i].beffOv`; (2) the page text gained the Section tab's "b_eff (G<j>) … § b_eff" row, the Override row, the worked b_eff of each line (`#beffWork`), "(override)" on the b_eff label, a space before the line table's "(type uses …, override)" note, and the b_eff row's own line breaks; (3) in the custom case (bays 9 / 9.5 ft typed into a project the new app made, beffOv false) the per-line b_eff results: plastic NA 61.821 → 61.770 in, Δ_LL / Δ_lim 0.339 → 0.340.
- **Change (`TOOLS.sbridge`), each anchored on #1731's own markup, absent at the base, so nothing else is accepted:**
  - `typeNew`, after the pours (anchor `// BEFF (#1731, engineer accepted 2026-12-01): an app with "Override b_eff"`): the Girders & plates tab is opened and each type selected in turn (up to 3 tries while the panel redraws), its `#i_beffOv[data-beffov="<gi>"]` ticked where it exists, then the type selected before is selected again. The same clicks run on both sides; the box exists only on #1731's side. **Why the case ticks Override (coordinator's decision, 2026-12-01):** with Override every line takes the type's stored b_eff, the rule of every project before #1731, so the results stay comparable with the base; the per-line results of these unequal bays are #1731's §4 change and are checked in `tests/engine/sb-beff.test.mjs` ("unequal bays 9 / 9.5 ft …": y_p 61.821 → 61.770 in, Δ_LL 0.7114 → 0.7150 in, 0.339 → 0.340).
  - `read`, the stored project: `girders[i].beffOv` deleted before the comparison (the one field #1731 adds).
  - `read`, the output text (`sec`, `loads`, `an`): `.kv > div` holding `a[data-beffgo]` removed (the Section tab's b_eff row).
  - `read`, the input text: `#beffWork` and the `.fRow` of `#i_beffOv` removed; " (override)" cut from the end of `label[for^="i_girders."][for$=".beff"]`; the white-space text node before `a[data-beffgo] + span.note` removed; `\n\s*(Effective flange width beff)\n\s*` → `$1` (the row's line breaks in its new block).
- **Governing provision:** none (test only; no formula, factor, unit, reference or saved data changed; the calculation change is #1731's, see fixlog/steel-bridge.md BEFF).
- **How verified:** `node tests/smoke/list-input.mjs --part sbridge` on #1731's branch: default and custom "results, page text and saved data identical" (hashes aa14529a0d16 = aa14529a0d16, 280b832d016d = 280b832d016d), saved text and console errors ok. A debug run showed both types' `beffOv` true after the clicks on #1731's side and absent on the base.
- **Open items:** none.

## 2026-12-01 — PR #1759 (claude/sb-an-includes, INCL) — list-input sbridge part: the Analysis "Includes:" lines left out of the readout (RLI4)   [tests only]
- **Why:** #1759 adds an "Includes:" line (`.an-incl`) under each Analysis table and graph and makes the Shears chart title match the Moments one ("Shears (unfactored, per girder; LL+IM with g; V = sum of forces to the left, up +)"); the sbridge part compared the Analysis tab's text with its base 6a11c8e3 and failed on that text alone (default aa14529a0d16 → d832422615da, custom 280b832d016d → 991ae8dac7d0).
- **Checked first (`--out`, A = 6a11c8e3, B = the branch merged with main):** stored project, saved text, Section properties and Loads tab text, input panels, error counts identical; the Analysis tab text differed only by the "Includes:" lines and that title.
- **Where / Before / After (`tests/smoke/list-input.mjs`, `TOOLS.sbridge.read`):** the output-tab readout removes `.an-incl` with `[data-sli],script,style,input,select,textarea,.unit` (before: without `.an-incl`) and maps the new Shears title back to "Shears (V = sum of forces to the left, up +)". No other part, value or base changed.
- **Check:** `node tests/smoke/list-input.mjs --part sbridge`: default aa14529a0d16 / aa14529a0d16, custom 280b832d016d / 280b832d016d (the hashes of before), all passed.

## 2026-12-01 — PR: steel-skew-fl-setting (PR #1792) (RLI4) — tests/smoke/list-input.mjs, the sbridge part: the new SKOFF setting's label taken out of the input-panel readout (test only)
- **Why:** #1792 adds the Settings entry "Flange lateral bending from skew (C6.10.1 estimate)" (`framing.flSkOn`, drawn on the Framing & bracing tab and moved to Settings). The input-panel text of every tab read (layout, xsec, loads, fs, spl) gained that label twice: in the "In Settings › Detailing standards: …" line (followed by "; ") and as the hidden row's own label. CI failed `list-input.mjs` sbridge, default aa14529a0d16 → e27729b61ba5, custom 280b832d016d → b9412747814a.
- **Checked:** raw readouts A (base 6a11c8e3) vs B (--out), both cases: the only differences are those label strings in `.inputs.*`; the saved project (`stored`), the saved text, the Section properties, Loads & LLDF and Analysis output text are identical. No result, input value or saved-data field differs.
- **Change (`TOOLS.sbridge.read`, anchor `return k.innerText.replace(/\n\s*(Effective flange width beff)\n\s*/g, '$1')`):** after it, `.replace(/Flange lateral bending from skew \(C6\.10\.1 estimate\)(; )?/g, '')` (that label only; absent at BASE). `base` and `BASE` unchanged.
- **How verified:** `node tests/smoke/list-input.mjs --part sbridge`: default aa14529a0d16 / aa14529a0d16, custom 280b832d016d / 280b832d016d, saved text equal, 0 console errors.
## 2026-12-01 — PR #1758 (claude/owner-geometry-warn) — RLI5: sbridge part, two new input labels taken out of the input-panel readout (tests only)
`tests/smoke/list-input.mjs` TOOLS.sbridge `read()`: the input-panel text drops the two labels "Sidewalk curb width (owner width checks)" and
"Approach curb reveal (CTDOT curb check)" (the owner geometry settings xs.sidewalks.curbW / curbH, OGW). Checked with `--a origin/main --out`:
the only differences of both cases were those two labels on the layout, xsec, loads, fs and spl input panels; the saved project, the saved
text, the Section properties, Loads and Analysis text identical (the new fields are written only when entered). Coordinator's OK 2026-12-01.

## 2026-12-03 — PR #1831 (RHYB) — tests/smoke/list-input.mjs, the sbridge part: the R_h = 1.0 step's "max" read as "min" (test only)
- **Why:** RHYB (#1831, CLAUDE.md §4 in its PR) sets R_h = 1.0 only when F_yw ≥ max(F_yt, F_yb) (was min). For the smoke's all-50 ksi project R_h is 1.0 on both sides; only the worked step's text on the Section properties tab differs ("≥ max(F_yt, F_yb)" for "≥ min(F_yt, F_yb)", in its KaTeX source and rendered forms).
- **Checked:** raw readouts A vs B (`--part sbridge --out`), both cases, character diff: the only differences are "min" → "max" in that step (6 places per case); the saved project, saved text, Loads, Analysis and input-panel text identical.
- **Change (`TOOLS.sbridge.read`, anchor `return k.innerText.replace('Shears (unfactored, per girder;`):** appends `.replace(/\\max\(F_\{yt\}, F_\{yb\}\)/g, '\\min(F_{yt}, F_{yb})').replace(/max(⁡?)\(Fyt/g, 'min$1(Fyt')`.
- **How verified:** `node tests/smoke/list-input.mjs --part sbridge`: all passed (it failed before the change: default 7e65977a9d99 / eb2201c2a599, custom ec04790b9834 / 78eaed612852).

## 2026-12-04 — RIPN (steel-bridge) — RLI7: sbridge part, the positive-flexure "Not counted" step note read as before (test only)
- **Why:** RIPN changes only the note text of the Section properties step `Prx` (the deck rebar excluded from positive M_p) to name where the setting is.
- **Checked:** `--part sbridge` before the change: the only difference in both cases was that note in `.sec` (@12965); saved project, saved text, other tab and input-panel text identical.
- **Change (`TOOLS.sbridge.read`, after `.replace(/max(⁡?)\(Fyt/g, 'min$1(Fyt')`):** `.split('Not counted: "Deck rebar in positive M_p" is set to Exclude for this project (Cross-section tab, Deck card, or Settings › Section properties). Leaving the bars out is conservative.').join('Not counted (option: deck rebar excluded from the positive-flexure plastic moment, conservative).')`.
- **How verified:** `node tests/smoke/list-input.mjs --part sbridge`: all passed.
## 2026-12-04 — branch IOUT (steel-bridge worked steps to the output tabs) — RLI8: sbridge part, the new Section properties card "Effective flange width" left out of the readout (tests only)
- **Why:** IOUT moves the worked b_eff of each line from the Girders & plates input tab (not read by this part) to a new Section properties card (`#beffWork`). The `sec` readout differed only by that card (display text; absent at BASE).
- **Checked first:** `node tests/smoke/list-input.mjs --part sbridge` before the change: both cases failed only at `.sec` @2597 (the card's text before "Worked steps"); saved project, saved text, Loads, Analysis and input-panel text identical.
- **Change (`TOOLS.sbridge.read`, anchor `// BEFF (#1731): the Section tab's "b_eff (G<j>) … § b_eff" row`):** after that line, `k.querySelectorAll('#beffWork').forEach(x => { const c = x.closest('section'); (c || x).remove(); });`. `base` and `BASE` unchanged.
- **How verified:** `node tests/smoke/list-input.mjs --part sbridge`: default 7e65977a9d99 / 7e65977a9d99, custom ec04790b9834 / ec04790b9834 (the hashes before), saved text equal, 0 console errors.
## 2026-12-05 — SBMD (steel-bridge, MassDOT superimposed DL by beam class) — RLI9: sbridge part, the by-method DC2 / PL rows set to "MassDOT pile-cap" on B; the rule's display text read as before (tests only)
- **Why:** SBMD (engineer's decision 2026-12-03, CLAUDE.md §4 callout in fixlog/steel-bridge.md SBMD) distributes the MassDOT method's DC2 / PL rows that follow the method by beam class (`md353`). The smoke project's method is MassDOT, so the custom case's G3 DC2 moved (0.1610 → 0.1600 klf, the §4 change) and both cases' Loads text changed (method label, the rule's note, the rule name of each row).
- **Checked first:** `--part sbridge` on SBMD before this change: both cases failed only at `.loads` (default 7e65977a9d99 / a725a4c6adeb, custom ec04790b9834 / f07980fea1b9); saved project, saved text, Section, Analysis and input-panel text identical.
- **Change (`TOOLS.sbridge`), as BEFF #1731:** `setup` (anchor `// RLI9 (SBMD, engineer's decision 2026-12-03`): on an app with `SBDLoads.DIST.md353` (B only) the stored project has every row that `SBDLoads.compute` takes as `md353` set to "MassDOT pile-cap" by hand (`xs.overrides[id] = { dist: 'pilecap' }`; an added row `u<k>`: `xs.extra[k].dist = 'pilecap'`), which is BASE's rule, so the results stay comparable; `read`: those override entries (`{"dist":"pilecap"}`, none at BASE) left out of `out.stored`; `#ld-md353-out` / `#ld-md353-note` removed from the tab readout; the method's new label `MassDOT 3.5.3 (superimposed DC and pedestrian LL by beam class; wearing surface equally)` read as the old one. No result re-baselined; `base` and `BASE` unchanged. The §4 change itself is checked in `tests/engine/sb-massdot-class.test.mjs`.
- **How verified:** `node tests/smoke/list-input.mjs --part sbridge`: default 7e65977a9d99 / 7e65977a9d99, custom ec04790b9834 / ec04790b9834 (the hashes before SBMD), saved text equal, 0 console errors; all passed.
## 2026-12-08 — BPDW2 / BPPDF (BasePlateAnchorDesigner, drawing upgrades and Save PDF) — RLI10: bpad part, the new Drawings-tab controls and notes and the Report-tab "Save PDF" left out of the readout (tests only)
- **Why:** BPDW2 adds to the Drawings tab the buttons "Print selected (n)" / "Download DXF of selected (n)", the "Section fills" select, the selection bar, a checkbox column in the sheet index and four note lines (Dimensions, Leaders, Section fills, Selection); BPPDF adds the Report tab's "Save PDF" button and its status line. Display text only (none of them at the baseline).
- **Checked first:** `node tests/smoke/list-input.mjs --part bpad` before this change: both cases failed only in the page text (`.tabs[7]` default, `.tabs[8]` custom, @329 / @340: the Drawings tab's new buttons); results, `S` and the stored autosave identical; saved text "3, 6.5, 10" equal.
- **Change (`TOOLS.bpad.read`, anchor `// RLI10 (BPDW2 / BPPDF, 2026-12-08`):** after `k.querySelectorAll('[data-sli],script,style').forEach(x => x.remove());` the clone drops `#bpdwPrintSel`, `#bpdwDxfSel`, `.bpdwSelBar`, `[data-rpdf]`, `.rp-pdfx`, the `<label>` of `#bpdwFill` (each with the white-space text node before it), the first cell of each `.bpdwIdx` row that holds a checkbox, and the `.bpNLu` list items headed "Dimensions:", "Leaders:", "Section fills:", "Selection:". Every result, input and saved-data field is still compared (`out.S`, `out.stored`, every other tab text); `a` and `BASE` unchanged; nothing re-baselined.
- **How verified:** `node tests/smoke/list-input.mjs --part bpad`: default 73738d268db2 / 73738d268db2, custom 590923ec22e1 / 590923ec22e1 (the hashes before BPDW2), saved text equal, 0 console errors; all passed.

## 2026-12-08 — SLD16 / SLPDF (Bridge Substructure Loading, 1/16 in dimension text and Save PDF) — RLI11: bsl part, the tab graphics' dimension labels and the Report-tab "Save PDF" left out of the readout (tests only)
- **Why:** SLD16 writes the dimension labels inside the tab graphics (Geometry, Earth, Live load, Braking, Wind, Temperature) to 1/16 in (`9'-3.75"` → `9'-3 13/16"`, `Cap 44'-4"` → `Cap 44'-4 1/16"`); SLPDF adds the Report tab's "Save PDF" button. Display text only.
- **Checked first:** `node tests/smoke/list-input.mjs --part bsl` before this change: both cases failed only in the page text of those tabs (the labels above and "Print reportSave PDF"); results, `P`, `MODEL.C`, the stored autosave and the side-panel values identical; saved text equal.
- **Change (`TOOLS.bsl.read`, anchor `// RLI11 (SLD16 / SLPDF, 2026-12-08`):** after the `.slSubT sub` replacement the clone drops `[data-rpdf]`, `.rp-pdfx`, and each `svg text` whose whole text is a feet-inch length, optionally after "Stem " or "Cap " (regex `/^((Stem|Cap) )?\d+'-[\d./ ]+"$/`). Applied to both sides; every other text, result, input and saved field still compared; `a` and `base` unchanged; nothing re-baselined.
- **How verified:** `node tests/smoke/list-input.mjs --part bsl`: default 2090a53ecceb / 2090a53ecceb, custom f9142f145e65 / f9142f145e65, saved text equal, 0 console errors; all passed.

## 2026-12-08 — ARNW (Stone Masonry Arch, node worked calculation and Nodal-tab note) — RLI12: stonearch part, the reworded shallow-fill note left out of the readout (tests only)
- **Why:** ARNW makes the Nodal-tab note name the shallow-fill width basis in use: "the shallow-fill distribution width E (the tire contact width, 1.667 ft; …)" instead of always "the Art. 3.24.3.2 distribution width E = 4 + 0.06S". It also adds a "Credited spread rows:" line. Display text only.
- **Checked first:** `node tests/smoke/list-input.mjs --part stonearch` before this change: the default case failed only in `.tabs.nodes`, at the two places above. The custom case passed, and the stored autosave and every other tab were identical.
- **Change (`TOOLS.stonearch.read`, anchor `// RLI12 (ARNW, 2026-12-08`):** the tab text reads the width clause as the one token `the width shown is (E) and`, on both sides, and drops the "Credited spread rows: … as in Art. 6.4.2." line. Every result, input and saved field is still compared; `a` is unchanged; nothing is re-baselined.
- **How verified:** `node tests/smoke/list-input.mjs --part stonearch`: default 4bf99ce3ce0d / 4bf99ce3ce0d, custom 582902416c28 / 582902416c28, saved text equal, 0 console errors; all passed.

## 2026-12-14 — GLFR (Gusset Plate Rating, LFR per MBE 4th Ed. App. L6B.2.6, #2070) — RLI13: gusset part re-baselined on its own (tests only)
- **Why:** GLFR (§4, engineer 2026-12-13) moves the LFR gusset checks from FHWA-IF-09-014 to MBE 4th Ed. Appendix L6B.2.6: new LFR defaults (Fv325L 46 → 43, Fv490L 57 → 53 ksi, phiYL 0.95 → 1.00, phiBSL 0.80 → 0.85, KL 1.2 → 0.5, OmL 0.74 → 0.88, phiVUL 0.80 → 0.85, thrL removed) and new LFR-only parameters, the LFR Whitmore L_mid (middle length in place of the average), and the LFR references and wording on every tab. The default project rates LFR too, so its LFR rating factors change (the governing LFR rating factor 1.165 → 1.556).
- **Checked first:** `node tests/smoke/list-input.mjs --part gusset` against BASE 7c45638c9c with the LFR entries left out of the readout (R.p LFR keys, every `cap.lfr`, the LFR cases' `rf[j]` / `gov[j]` / plate-interaction rows, `W.LmidF` / `W.avgLF`, the words " (used for LFR)"): the results object `R`, `P` and the stored autosave were identical; what was left differed in page text only (LFR references, the LFR rating rows, the "verify" badge of the fastener check). So every result difference is an LFR one meant by GLFR.
- **Change (`TOOLS.gusset`, anchor `// re-baselined on its own 2026-12-14 (GLFR, #2070)`):** `base: 'eace9ad729'`, the #2070 branch with origin/main merged in (#2070 is merged with a merge commit so this commit stays in main's history). No other change to the readout.
- **How verified:** `node tests/smoke/list-input.mjs --part gusset`: default and custom identical, saved text equal, 0 console errors; all passed.

## 2026-12-16 — LGSYNC (#2088) / DKOH (Steel Bridge) — RLI14: sbridge part, the Loads tab read on G2 and the new t_OH input left out (tests only)
- **Why:** after #2088 the Steel Bridge Loads & LLDF tab opens on the girder bar's line (the built-in project's interior type, design line G2); BASE
  opens on G1, so the `sbridge` part failed on main ("LLDF: girder G1" vs "G2"). DKOH adds an optional input row (Thickened overhang t_OH) and its
  note to the Cross-section tab's Deck card (blank: no change), absent at BASE.
- **Change (`TOOLS.sbridge`):** before reading the Loads output tab, both sides select `#o_lg` = 1 (G2), anchor `// LGSYNC (#2088, 2026-12-16)`;
  the inputs readout removes the `.fRow` of `[id="i_deck.tOH"]` and `#xs-tohnote`, anchor `// DKOH (2026-12-16)`.
- **How verified:** `node tests/smoke/list-input.mjs --part sbridge`: default and custom identical, saved text equal, 0 console errors.

## 2026-12-17 — SHLL-1 (Steel Bridge, LLDF at the piers, §4) — RLI15: sbridge part re-baselined on its own (tests only)
- **Why:** SHLL-1 (AASHTO LRFD 10th Ed. Table C4.6.2.2.1-1; engineer 2026-12-17) changes Steel Bridge results on purpose: in the pier regions the
  positive LL+IM moment takes the span's g_M (was the pier's), and the interior LL+IM reaction takes the pier region's g_V at ½(L₁ + L₂)
  (was the larger of the adjacent spans'). The station table shows g_M max / min (was one g_M column).
- **Checked first:** `node tests/smoke/list-input.mjs --part sbridge --out <dir>` against BASE 6a11c8e3, the readouts of A and B compared line
  by line and character by character: default project: in the Analysis tab only the pier-region rows' M_LL+IM max and g_M (0.716 → 0.708)
  and the pier-region note differ (M_LL+IM min and every other column identical); custom project (10° skew): the same, plus the interior
  LL+IM reactions 218.53 → 217.31 kip (min −17.94 → −17.84). Sections, Loads, inputs, saved project and saved text identical.
- **Change (`TOOLS.sbridge`, anchor `// re-baselined on its own 2026-12-17 (SHLL-1`):** `base: '8a2ea89bdd'` (was `'6a11c8e3'`), the SHLL-1 code
  commit; the PR is merged with a merge commit so the commit stays in main's history. No change to the readout.
- **How verified:** `node tests/smoke/list-input.mjs --part sbridge`: default and custom identical, saved text equal, 0 console errors.

## 2026-12-21 — SHLL-A, SHLL-C (Steel Bridge) — RLI16: sbridge part, the two new basis notes left out (tests only)
- **Why:** the Loads & LLDF tab's Basis list says two new things (c_1 with each girder's own S; one design lane), absent at BASE 8a2ea89bdd. The
  results compared do not change: the built-in and custom projects have skews under 30° and three design lanes.
- **Change (`TOOLS.sbridge`):** before reading the Loads tab, `#ld-c1s` and `#ld-nl1` are removed, anchor `// SHLL-A, SHLL-C (2026-12-21)`.
  Every number and all other text are compared as before.
- **How verified:** `node tests/smoke/list-input.mjs --part sbridge`: default and custom identical, saved text equal, 0 console errors.

## 2026-12-22 — BPFEA (BasePlateAnchorDesigner, plate finite element option, #2121) — RLI17: bpad part, the reworded Manual 0.3.1 read as at the baseline (tests only)
- **Why:** BPFEA rewords one sentence of Manual 0.3.1 (what a flexible plate does to the anchor forces) and adds the 22 × 22 in example after it. Display text only.
- **Checked first:** `node tests/smoke/list-input.mjs --part bpad` before this change: both cases failed only in the Manual tab (`.tabs[11]` default, `.tabs[12]` custom), at that sentence. `S`, the stored autosave, every other tab and the saved text identical.
- **Change (`TOOLS.bpad`):** new list `BPAD_WORDING` of exact texts `[text now, text at the baseline]`, applied to the tab texts at the end of `read`, anchor `// RLI17 (BPFEA, 2026-12-22)`. Every other character is still compared; `BASE` unchanged; nothing re-baselined.
- **How verified:** `node tests/smoke/list-input.mjs --part bpad`: default 2cdb16ac9405 / 2cdb16ac9405, custom a939b4acb7d9 / a939b4acb7d9, saved text equal, 0 console errors; all passed.

## 2026-12-22 — BPDEF (BasePlateAnchorDesigner, default column of a new project) — RLI18: bpad part, the same column set on both sides (tests only)
- **Why:** BPDEF changes the default column of a new project from W12X65 to W10X33, so the default project's plate bending moves on purpose (0.662 → 0.894; `tests/smoke/bpad-default.mjs`).
- **Change (`TOOLS.bpad.setup`):** both sides set `S.col` to the W10X33 and call `refreshAll()` before the readout, anchor `// RLI18 (BPDEF, 2026-12-22)`. Everything is still compared; `BASE` unchanged; nothing re-baselined.
- **How verified:** `node tests/smoke/list-input.mjs --part bpad`: default 0855b4e207a0 / 0855b4e207a0, custom caf997f39779 / caf997f39779, saved text equal, 0 console errors; all passed.

## 2026-12-22 — PFCK (BasePlateAnchorDesigner, PROFIS check tab) — RLI19: bpad part, the corrected parts of the Validation tab left out, the Manual 0.35 row read as at the baseline (tests only)
- **Why:** PFCK corrects the built-in PROFIS check cases and their notes. That tab does not depend on the project; `tests/smoke/bpad-profis-check.mjs` checks the new values and texts.
- **Change (`TOOLS.bpad.read`, anchor `// RLI19 (PFCK, 2026-12-22`):** on both sides, the breakout and pryout rows of msa3a, the shear breakout row of each case, the notes, diagnostics and summary line under each table, and the lines "Exact matches", "Pedestal check" and "May differ" of the box at the top are left out. `BPAD_WORDING`: the Manual 0.35 rows, exact text. Every other row and text of the tab, every other tab, `S`, the stored autosave and the saved text are still compared; `BASE` unchanged; nothing re-baselined.
- **How verified:** `node tests/smoke/list-input.mjs --part bpad`: default 349859a7a075 / 349859a7a075, custom 9601c6a6d5b5 / 9601c6a6d5b5, saved text equal, 0 console errors; all passed.

## 2026-12-22 — SHLL-E, LLTW (Steel Bridge, the pier region, §4) — RLI17: sbridge part re-baselined on its own (tests only)
- **Why:** SHLL-E and LLTW change Steel Bridge results on purpose at the ends of the pier regions (fixlog/steel-bridge.md).
- **Checked first:** `node tests/smoke/list-input.mjs --part sbridge --out <dir>` against 8a2ea89bdd, the readouts of A and B compared character by character:
  default project: x = 78, 282 ft: M_LL+IM min −1081.9 → −1021.2, g_M min 0.716 → 0.708; 142, 218 ft: −786.7 → −729.8; 143, 217 ft: −775.4 → −719.3,
  g_M min 0.716 → 0.664; the station note, the steps M.cf.p1, p2 and the notes of M.LL.p1, p2. Custom project: the same 6 stations. Nothing else.
- **Change (`TOOLS.sbridge`, anchor `// re-baselined on its own 2026-12-22 (SHLL-E, LLTW`):** `base: '40a852127a'` (was `'8a2ea89bdd'`); the PR is merged with a merge
  commit so the commit stays in main's history. No change to the readout.
- **How verified:** `node tests/smoke/list-input.mjs --part sbridge`: default and custom identical, saved text equal, 0 console errors.

## 2026-12-24 — BPTXT (BasePlateAnchorDesigner, manual text, #2207) — RLI20: bpad part re-baselined on its own (tests only)
- **Why:** #2207 reworded eight places of the Manual tab on purpose; the part compared the page text with BASE 7c45638c9c and failed on main.
- **Checked:** `node tests/smoke/list-input.mjs --part bpad --a 06d753e --out <dir>` (the commit before #2207 against it): the only field that
  differs is the text of the Manual tab, in the default and the custom case; every other tab's text, the project `S` and the stored project are
  identical. `node tests/bpad-profis.mjs` had shown the computed results and the report text identical.
- **Change:** `TOOLS.bpad.base = '745598c'` (`tests/smoke/list-input.mjs`). `shared/list-input.js` is not changed.

## 2026-12-24 — BPSM (BasePlateAnchorDesigner, peak bearing pressure, §4) — RLI21: bpad part re-baselined on its own (tests only)
- **Checked:** `--part bpad --a origin/main` (6ad9afd) against the BPSM code commit 734969cfea, word by word: only σ_max (e.g. 1.017 → 1.029 ksi), the bearing
  D/C (0.368 → 0.372), the isostress labels and the new working of σ_max in the plate bending step differ (tabs 3, 4 and 8 of the default case, 3, 4
  and 9 of the custom one). The project and the saved data are identical.
- **Change:** `TOOLS.bpad.base = '734969cfea'` (was 745598c). `shared/list-input.js` is not changed.

## 2026-12-24 — GFX-E (BasePlateAnchorDesigner, figures and manual text, display only) — RLI22: bpad part re-baselined on its own (tests only)
- **Checked:** `--part bpad --a origin/main` (6597cac) against the GFX-E code commit 8cc2b28c6e, word by word: only `tabs` differs: the labels of the plate bending and shear case figures
  (tabs 2 and 5, and the report), the anchor key ("leading row" → "rear row, Case 2", no "compression" entry), the figure numbers after them in the report, one line break in the
  biaxial bending step, and "+x" → "−x anchors" in the Manual. The project and the saved data are identical, in the default and the custom case.
- **Change:** `TOOLS.bpad.base = '8cc2b28c6e'` (was 734969cfea). `shared/list-input.js` is not changed.

## 2026-12-24 — GFX-H (BasePlateAnchorDesigner, 3-D view, display only) — RLI23: bpad part re-baselined on its own (tests only)
- **Checked:** `--part bpad --a origin/main` against the GFX-H code commit 75c2eeb3b6, word by word: the text of the 3-D & Visuals tab (buttons, layer boxes, notes), and in the project and
  the stored project only `ui.layers3d` (`breakout` true → false for a new project; `breakoutV`, `forces` added). Every other tab, input and saved field identical, default and custom case.
- **Change:** `TOOLS.bpad.base = '75c2eeb3b6'` (was 8cc2b28c6e). `shared/list-input.js` is not changed.

## 2026-12-24 — GFX-I (BasePlateAnchorDesigner, 2D drawings, display only) — RLI24: bpad part re-baselined on its own (tests only)
- **Checked:** `--part bpad --a origin/main` against the GFX-I code commit 06c5a5f23a, word by word: only `tabs` differs: the labels of the 2D drawings (subscripts without "_", V_x, V_y, T on the
  plan, ledges, "Pedestal drawn broken", "looking along −x"), the figure captions and the note under the schematics, on the Input, Anchor Bolts, Concrete, Rebar and Report tabs and in the Manual. The project and the saved data are identical, in the default and the custom case.
- **Change:** `TOOLS.bpad.base = '06c5a5f23a'` (was 75c2eeb3b6). `shared/list-input.js` is not changed.

## 2026-12-29 — SB2CASE (Steel Bridge, Loads tab, display only, #2279) — RLI25: sbridge part re-baselined on its own (tests only)
- **Why:** #2279 changed text of the Loads tab on purpose; the part compared it with 40a852127a and failed on main (CI, smokes 5).
- **Checked:** `node tests/smoke/list-input.mjs --part sbridge --out <dir>` on c586e3ed07, the readouts of A and B compared word by word: only `loads` differs, in the
  default and the custom case, at two places: the result quoted beside the topic "Cross-section geometry and live-load faces" (N_L = 3, before Σx² = 902.50 / 855.70 ft²; both
  values are still worked in the topic) and one blank line before "Span regions: …". Every other field, input and the saved data identical.
- **Change (`TOOLS.sbridge.base`):** `'c586e3ed07'` (was `'40a852127a'`). `shared/list-input.js` is not changed.
- **How verified:** `node tests/smoke/list-input.mjs --part sbridge`: default e093d028edb9 / e093d028edb9, custom b31843f56cda / b31843f56cda, saved text equal, 0 console errors.

## 2026-12-29 — SBPOS (Steel Bridge, the Position and Design line fields removed) — RLI26: sbridge part re-baselined on its own (tests only)
- **Why:** SBPOS removed two fields and two table columns of the Girder types card on purpose; the part reads the text of the input tabs.
- **Checked:** `node tests/smoke/list-input.mjs --part sbridge --out <dir>` before the merge, the readouts of A (c586e3ed07) and B compared word by word: only the input panel's text
  differs, in the default and the custom case, by the words Position, interior / exterior, Design line and its G2 / G1. Every output tab's text, every result and the saved data identical
  (the project has separate Interior and Exterior types, so the calculation change of SBPOS does not reach it).
- **Change (`TOOLS.sbridge.base`):** `'8f29f1126a'` (was `'c586e3ed07'`). `shared/list-input.js` is not changed.
- **How verified:** `node tests/smoke/list-input.mjs --part sbridge` against the new reference: all passed.

## 2026-12-29 — PR: claude/fraction-input — a pasted fraction goes in as its decimal (FRAC)
- **Where:** `mount()` → `insert()`. **Before:** `rows[ri][c + j] = v;` **After:** `rows[ri][c + j] = W.SharedFraction && isNumCol(cols[c + j]) ? W.SharedFraction.toDecimal(v) : v;`
- A column 1/4, 2 1/2, 7 pasted from Excel is 0.25, 2.5, 7 (before: "Not a number", or "Read as 1"). Text columns, and pages that do not load `shared/fraction-input.js`, are as before. A fraction typed in a cell: `shared/fraction-input.js`.
- Check: `tests/smoke/fraction-entry.mjs --part 1` (Shear and Moment Diagrams, Custom x).

## 2026-12-29 — SBGXS (Steel Bridge, plates and dimensions on the Section properties tab) — RLI27: sbridge part re-baselined on its own (tests only)
- **Why:** SBGXS added a card to the Section properties tab on purpose; the part reads the text of the output tabs.
- **Checked:** `node tests/smoke/list-input.mjs --part sbridge --out <dir>` before the merge, the readouts of A (8f29f1126a) and B compared field by field: the only difference is the
  new card's text on the Section properties tab, in the default and the custom case. Every result, every input and the saved data identical.
- **Change (`TOOLS.sbridge.base`):** `'71cf1b4284'` (was `'8f29f1126a'`). `shared/list-input.js` is not changed.
- **How verified:** `node tests/smoke/list-input.mjs --part sbridge` against the new reference: all passed.

## 2026-12-29 — SBJACK (Steel Bridge, jacking to replace a bearing) — RLI28: sbridge part re-baselined on its own (tests only)
- **Why:** SBJACK added a card, "Jacking for bearing replacement", to the Stiffeners input tab on purpose; the part reads the text of the input tabs.
- **Checked:** `node tests/smoke/list-input.mjs --part sbridge --out <dir>` on main after the merge, the readouts of A (71cf1b4284) and B compared field by field: the only
  difference is the card's label text ("Jacking for bearing replacement", "Method") in the input text, in the default and the custom case. Every result, every input and the
  saved data identical (both cases are AASHTO without jacking).
- **Change (`TOOLS.sbridge.base`):** `'f23f04fe29'` (was `'71cf1b4284'`). `shared/list-input.js` is not changed.
- **How verified:** `node tests/smoke/list-input.mjs --part sbridge` against the new reference: all passed.

## 2026-12-30 — SBXMIN (Steel Bridge, the exterior girders keep their own distribution factors) — RLI29: sbridge part re-baselined on its own (tests only)
- **Why:** SBXMIN removed the setting "Exterior not less than interior" from the Loads input tab and Settings, and added a note to the Loads & LLDF tab, on purpose; the part reads the text of the tabs.
- **Checked:** `node tests/smoke/list-input.mjs --part sbridge --out <dir>` before the merge, the readouts of A (f23f04fe29) and B compared field by field: the only differences are the
  setting's label in the input text and the note's text on the Loads & LLDF tab, in the default and the custom case. Every number, every other input and the saved data identical (both cases
  were saved with the setting at No).
- **Change (`TOOLS.sbridge.base`):** `'fd9da460f0'` (was `'f23f04fe29'`). `shared/list-input.js` is not changed.
- **How verified:** `node tests/smoke/list-input.mjs --part sbridge` against the new reference: all passed.

## 2026-12-30 — GRSB (Steel Bridge, "Send to GRS-IBS Abutment Design") — RLI30: sbridge part re-baselined on its own (tests only)
- **Why:** GRSB (#2306) added a row with a button and a note to the Hand-offs of the Project input tab, on purpose; the part reads the text of the input tabs, so it failed on main.
- **Checked:** at main before #2306 (0169bd8c, with SBSKL on top) the part passed against `fd9da460f0`; after #2306 it fails only from character 1313 of the input text, where the new
  row starts. #2306 changes one file of this app, `ui/handoffs.js` (the row, its send function and the quiet option of the two existing sends).
- **Change (`TOOLS.sbridge.base`):** `'00413943e7'` (was `'fd9da460f0'`). `shared/list-input.js` is not changed. The new reference is before SBSKL, so the part also shows that SBSKL does
  not change these pages for the two cases it reads.
- **How verified:** `node tests/smoke/list-input.mjs --part sbridge` against the new reference: all passed.
