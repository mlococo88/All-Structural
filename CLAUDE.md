# CLAUDE.md — Standing rules for this repository

This repo is a collection of HTML structural/bridge engineering tools. They are used by a licensed PE for real design work. **Accuracy and
stability matter more than code elegance.**

See `AUDIT.md` for the current inventory, known issues, and the work plan, and
`HANDOFF.md` for how tools pass data to each other.

## 1. No-install architecture (single-file rule removed by the engineer, 2026-10-29)

- A tool may be one HTML file or a folder of plain HTML/JS/CSS files
  (`apps/<tool>/`), and tools may load shared files from `shared/`. Split or
  share code where it makes tools cheaper to change and test; small or stable
  tools can stay single files.
- No build step, no npm, no bundlers, no transpile step: the files in the repo
  are what runs.
- Tools must still run by **double-clicking** on a locked-down work laptop with
  no install rights (opened via `file://`, from a copy of the whole repo
  folder). Because of `file://`:
  - load code with classic `<script src="relative/path.js">` tags: no
    JavaScript modules (`type="module"`/`import`), which browsers block from
    `file://`;
  - no `fetch`/XHR of local files: put data (tables, shapes, vehicles) in
    `.js` files;
  - use relative paths only.
- Shared files use one global namespace per file (e.g. `window.SharedUnits`),
  never loose globals.

## 2. External libraries

- External libraries are allowed **only via CDN `<script>`/`<link>` tags**
  (e.g., KaTeX, Plotly, Leaflet, proj4js, three.js).
- **Do not add new libraries without asking first.**
- Pin exact versions in CDN URLs when you touch a tag. Don't change a
  library version unless the task asks for it.

## 3. Shared code

- Logic used by more than one tool belongs once in `shared/`, tested in Node
  where it is calculation code (`tests/`).
- A PR that changes a shared file runs the tests of **every tool that loads
  it** and **lists those tools in the PR description**. A shared file's
  computed results fall under §4 like any tool's.
- Moving existing duplicated code into `shared/` is planned work (see the
  rebuild plan), not a drive-by change. Until a snippet is moved, keep its
  copies in step and list in the PR which tools contain it.
- Known duplicated snippets not yet moved: none of the `bridgeSuite.v1.*`
  bootstrap/handoff code: since 2026-11-28 it is one file,
  `shared/bridge-suite-boot.js` (the BridgeXfer helper is still pasted in
  the other tools, HANDOFF.md §5). (The ACI rebar development-length app
  now exists only as the Development & Splice tab of
  `Concrete Beam Capacity.html`: its standalone file was retired 2026-11-05.)
  The old single-file `Steel Bridge Design.html` was archived 2026-11-19 (see
  below); copies taken from it (e.g. the SBD-SHARED line-girder block in
  `apps/ps-bridge/engine/pbd-model.js`)
  are not kept in step with the archived copy, which is not maintained.
  See `AUDIT.md`.
- Prestressed Bridge Design is the folder app `apps/ps-bridge/` (2026-11-28).
  `Prestressed Bridge Design.html` (the old single-file app until 2026-11-28)
  and `psbeam.html` are redirect pages to it; the old app's last text is in
  the git history (pinned in `tests/engine/psbridge-source.mjs`).
- Pile Designer is the folder app `apps/pile-designer/` (2026-12-31), its p-y solver
  in `shared/py-engine.js`. `Pile Designer.html` (the old single-file app until then)
  is a redirect page to it.
- Steel Bridge Design is the folder app `apps/steel-bridge/` (2026-11-19). The
  old single-file app (GirderDetail; `Steel Bridge Design.html` until
  2026-11-19, `Steel Bridge Beam Modules.html` until 2026-10-22) is archived,
  not maintained, as `archive/Steel Bridge Design (archived 2026-11-19).html`.
  ST-Girder's only copy is that file's `st-src` block (`stgirder.html` was
  deleted at the cut-over, 2026-10-22, #422); the engine parity tests read
  GirderDetail, PlateLine (`pl-src`) and ST-Girder (`st-src`) from it
  (`tests/check-syntax.mjs` checks both blocks).

## 4. Engineering calculations: change control

- **Never** change engineering formulas, load factors, resistance factors,
  units, unit conversions, or code references (spec, edition, article,
  equation, table) without calling it out explicitly in the PR description.
  Each callout needs:
  - the **before and after** values or expressions,
  - the **governing code section**, with its edition (e.g., AASHTO LRFD 9th
    Ed. Art. 5.7.3.3), and
  - a **worked check case** the engineer can verify by hand: inputs,
    intermediate values, and the final result, before and after.
- A pure refactor must not change any computed result. If you claim one
  doesn't, say how you checked.
- Don't fix calculation issues "while you're in there". Raise them and ask.

## 5. Saved data is sacred

- **Do not change existing localStorage / sessionStorage / IndexedDB keys or
  saved-data formats** (including JSON project export/import formats and the
  `bridgeSuite.v1.*` cross-tool handoff keys).
- If a change is unavoidable, include a **migration** that reads the old key or
  format, converts it, and preserves the existing user data. Never silently
  discard it.
- Note: in Chromium-based browsers (Chrome/Edge), every page opened from
  `file://` shares **one** localStorage origin. Every tool sees every other
  tool's keys, so new keys must be prefixed per tool and must never be generic
  (no `activeTab`, `settings`, etc.).

## 6. UI and behavior

- Preserve each tool's existing UI layout and behavior unless the task
  specifically asks to change it.
- Show the work and link to it (engineer's guideline, 2026-10-14): every
  computed value is worked somewhere in the tool (equation symbolically →
  values substituted → result). Wherever a value is used or quoted away from
  where it is worked (another tab, module or report section), link to that
  derivation: an in-app link to the tab, module or card on screen, and a
  "see §x.y" reference in the printed calculation report.
- State assumptions in the tool (engineer's rule, 2026-11-10): every
  assumption or decision a change makes (including each "Decision (pending
  engineer review)" in a PR or fixlog entry) is also stated as a note in the
  tool, in the section it applies to: the tab or card on screen and the
  matching section of the calculation report. The note says what the code
  actually does, cites the governing provision where there is one
  (paraphrased), and does not say "pending engineer review". Purely UI or
  implementation choices with no engineering meaning (storage keys, layout)
  need no note.

## 7. Scope of changes

- **One tool per PR** unless the engineer says otherwise. Exceptions: a cross-tool connection (see `HANDOFF.md`, approved 2026-10-04) may change the sending and receiving tools in one PR; a change to a shared file may include the tools that load it (2026-10-29).
- Keep diffs minimal and focused on the task. No drive-by reformatting,
  renaming, or reorganizing.
- Do not move, rename, or delete tool files unless asked. When a tool moves
  into `apps/<tool>/`, its old file name stays as a small redirect page.
  Other tools link to
  some of them by file name (`index.html`, `lldf.html`, `psbeam.html`,
  `elastomeric_design_module.html`, `Steel Bridge Design.html`, which since
  2026-11-19 is a redirect page to `apps/steel-bridge/index.html`;
  `Steel Bridge Beam Modules.html` is kept as a redirect page to the same;
  `Prestressed Bridge Design.html`, which since 2026-11-28 is a redirect page
  to `apps/ps-bridge/index.html`, as is `psbeam.html`;
  `Pile Designer.html`, which since 2026-12-31 is a redirect page to
  `apps/pile-designer/index.html`).

## 7a. Merging (engineer, 2026-12-03)

- Merge a PR as soon as its work is complete and the local tests of the
  changed code pass; CI then runs after the merge. Watch CI on main and fix
  forward at once if it turns red.
- A calculation change (§4) may merge early too, after preliminary tests:
  its own new or changed tests (each with the §4 check case) and the engine
  tests of the files it changes. A small calculation change should not wait
  hours for CI.
- Be cautious: wait for green CI before merging when an early merge could
  harm the app, e.g. a shared file used by other tools (§3), a saved-data or
  storage change (§5), or a large refactor.

## 8. Fix log

- Every change to a tool is recorded in `fixlog/<tool file name without .html>.md` (for a folder tool, `fixlog/<folder name>.md`; for a shared file, `fixlog/shared-<file name without .js>.md`), in the same PR. See `fixlog/README.md` for the entry format.
- Each entry must contain enough to re-apply the fix by hand: the function, anchor text, the exact before/after code, the governing provision, and a check case.

## 8a. Pending logs (engineer, 2026-12-03)

- Each tool has a pending log, `pending/<tool file name without .html>.md` (for a folder tool, `pending/<folder name>.md`), with its open items and notes from other chats. See `pending/README.md`.
- Before working on a tool, read its pending log.
- When you find an issue in a different tool, add a note to that tool's pending log (any PR may carry it; §7 still means you don't change that tool's code). Never put project names or private data in a note.
- The PR that fixes or decides an item removes it from the pending log.

## 9. When unsure, ask

- If a requirement, code provision, edition, or intended behavior is unclear,
  **ask instead of assuming**.
