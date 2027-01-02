# Fix log — shared/project-registry.js (window.SharedProjectRegistry)

Loaded by: see `shared/README.md` (row `project-registry.js`). Tests: `node tests/engine/run.mjs project-registry` (Node) and
`node tests/smoke/home-projects.mjs` (browser: each tool's own Save, then the home page).

## 2026-11-05 — PR: claude/home-saved-projects (PR #818: https://github.com/mlococo88/All-Structural/pull/818) (HSP PR 1) — created (new file): where each tool keeps its saved-project list   [read only; no result change]
- **Why:** engineer request 2026-11-05: a "Saved projects" view on the home page (`tools.html`) across the apps. The home page cannot run a
  tool's code, so it needs to know, per tool, the list key and how the tool reads the saved time.
- **What:** one entry per tool with a saved-project list and GitHub sync (16 at 2026-11-05: the 14 of #811, the Abutment Calculator (#815) and Elastomeric Bearing Design (#817), whose own Projects dialogs are newest first by `ts`): `tool` / `label` (the tool's `ctx.cloud`),
  `name` (shown), `href` (page to open; the rebar calculator opens `Concrete%20Beam%20Capacity.html#dev`), `key` (the tool's own list key),
  `time` / `sort` (the tool's own `mapStore` options). `all()`, `get(tool)`, `store(entry, storage)` (a `SharedProjects.mapStore` with
  those options), `list(entry, storage)` (`{ ok, error, items }`; an unreadable list is reported, never changed).
- **Keys / formats (CLAUDE.md §5):** none new, none changed; the file only reads.
- **Decision (pending engineer review):** the entries repeat the key / time / sort / tool / label each tool passes to `mapStore` and
  `ctx.cloud` (the tools are not changed to read them from here, to keep this task off the 14 tool files while other tools are being
  changed in parallel). Drift is caught by the tests: the Node test checks that each tool's page contains the same key and the same
  `cloud:{tool:'…',label:'…'`; the browser test checks the home page lists the same names, order and saved times as each tool's own dialog.
- **Check case:** `{"B":{"x":1},"A":{"y":2}}` in `sfd_projects` → `A`, `B` (by name, no time); `movingLoadGen.projects.v1` with
  `savedAt` 2026-01-01 / 2026-11-01 → newest first, as the Moving Load Generator's dialog; `{bad` → `{ ok:false, error:'unreadable' }` and
  the text is left as it is; the storage is byte-identical after every call.
- **Formulas, factors, units, code references:** none (§4 does not apply).

## 2026-11-05 — PR: claude/home-sync-all (PR #821: https://github.com/mlococo88/All-Structural/pull/821) (HSP PR 2) — file text and sync engine per tool, for the home page's GitHub status and Sync all   [storage only; no result change]
- **What:** each entry gets `space` and `toFile`, copied from the tool's `ctx.cloud` (one-line wrappers of the stored item, no calculation). The 17 entries (Bridge Geometry, #819, added in this PR) are:
  - `i => i.d` (Section Property, Shear & Moment, Steel Beam, Timber);
  - `i => i.state` (Abutment, Elastomeric); Bridge Geometry (#819) `(i, n) => { const o = Object.assign({}, i, { name: n }); delete o.savedAt; return o; }` (list: by name, time `savedAt`);
  - Light Pole `{ tool, format:'lpp-project', version:1, name, state }`;
  - Retaining Wall `{ format:'RetainCalcPro.project', version:1, name, fields }`;
  - Base Plate `Object.assign({ _bpad:'project', _bpadVersion:1 }, i)`;
  - Gusset `{ _schema:'gusset-rating-project', version: custom pattern ? 2 : 1, app:'Gusset Plate Rating', data: i }`, i.e. the tool's `GPR.exportProject` without `savedAt`, written out; its rule for `version` is the tool's;
  - none (the stored item itself) for the rest.

  `sync: false` (list only) is available for a tool whose file needs the tool's own code; no tool uses it yet. New `fileText(entry, item, name)` makes the same text as the engine's `fileText`. New `engine(entry, storage, fetch, o)` returns `SharedGitHubSync.engine` with the tool's tool / label / key / toFile / space, so it shares the tool's bookkeeping key, queue, lock and conflict rules. Its `fromFile` refuses ("open <app> …"), so the home page never writes a GitHub file into a tool's list.
- **Byte-identical files:** `tests/smoke/home-sync.mjs` uploads from the home page, then opens each of the 17 tools with sync on. Each tool's own engine computes its own file text and compares its git blob sha with GitHub's. It reports "synced" and uploads nothing (0 writes after its background check), and the bookkeeping `l` of every project equals the git sha of the file on GitHub. Each tool's sync file is its Export JSON (tested for Spread Footing in `tests/smoke/github-sync.mjs`, and per tool in #811 / #815 / #817).
- **Drift guard (Node):** each tool page's `cloud:{…}` has the same `space`, and has a `toFile` exactly when the entry has one; `fileText` = engine `fileText`; home Upload all followed by a tool engine shows synced with no write, for every entry (`tests/engine/run.mjs project-registry`).
- **Shared files (§3):** `shared/github-sync.js` and `shared/projects.js` are unchanged (only loaded by `tools.html` too). No tool loads `project-registry.js`.
- **Formulas, factors, units, code references:** none (§4 does not apply).

## 2026-11-05 — PR: claude/ghsync-sbapp (PR #823: https://github.com/mlococo88/All-Structural/pull/823) (GHS2) — entry for the Steel Bridge app; optional `view` for a list that is not a mapStore   [storage only; no result change]
- **What:** new optional entry field `view(storage)` → a read-only by-name store with the mapStore interface (`key`, `read`, `list`, `has`, `item`; `save` / `duplicate` / `rename` / `remove` refuse with "open the app"). `store(e, storage)`: new first line `if (e.view) return e.view(storage);` (entries without `view` unchanged). New `sbd2View(storage)`: `sbd2.lib.index` (schema `sbd2.library`) + `sbd2.lib.p.<id>`, each name = its newest item by `saved` (the same rule as the app's own sync, `apps/steel-bridge/index.html` `ghStore`); `saved` before 1971 (a rebuilt index) shown as none, as the app; an unreadable index is reported and left as it is. New entry (first: its card comes before Moving Load Generator's) `{ tool: 'steel-bridge-app', label: 'Steel Bridge Design (new app)', href: 'apps/steel-bridge/index.html', key: 'sbd2.lib.index', toFile: t => t, view: sbd2View }`.
- **Home sync and conflicts:** a conflict found from the home page cannot keep both (the view refuses `duplicate`): nothing is uploaded, the home page shows the engine's message, and the app resolves it when opened.
- **Tests:** `tests/engine/project-registry.test.mjs`: drift guard: for a `view` entry the key may be in the app folder's own `.js` files (`engine/model.js` KEYS); the generic fileText / home-then-tool test skips `view` entries; new test for the app view (list newest per name, file text = stored text, home Upload all then the app engine over the same view: synced, no write; a conflict from home: nothing uploaded; the app keys unchanged; unreadable index kept). `tests/smoke/home-projects.mjs`: `sbapp` in `FOLDER`, `OWN_ROWS`, new `OWN_DATE` (the saved-time cell index). `tests/smoke/project-library.mjs`: `sbapp` entry (used by github-sync-tools / home-projects; `noRun` here).
- **Loaded by:** `tools.html` (home page). No tool loads it.
- **How verified:** `node tests/engine/run.mjs project-registry github-sync projects`: 26 / 26. `node tests/smoke/home-projects.mjs`: ALL PASS. `node tests/smoke/home-sync.mjs`: ALL PASS.
- **Formulas, factors, units, code references:** none.

## 2026-11-05 — PR: claude/ghsync-sbd (PR #826: https://github.com/mlococo88/All-Structural/pull/826) (GHS2) — entry for Steel Bridge Design (GirderDetail)   [storage only; no result change]
- New first entry `{ tool: 'steel-bridge-design', label: 'Steel Bridge Design', name: 'Steel Bridge Design (GirderDetail)', href: 'Steel%20Bridge%20Design.html', key: 'girderdetail_projects_v1', space: 2, toFile: (i, n) => ({ app: 'SteelBridgeDesign', v: 1, name: n, data: i }) }` (the tool's own toFile with its `SBD_V` = 1; `tests/smoke/home-sync.mjs` fails if they ever differ). Card order: first (its card precedes the new app's).
- `tests/smoke/home-projects.mjs` `FOLDER`: `gd`; `tests/smoke/project-library.mjs`: `gd` entry (`noRun`).
- **How verified:** `node tests/engine/run.mjs project-registry github-sync projects`; `node tests/smoke/home-projects.mjs`; `node tests/smoke/home-sync.mjs` (see the PR).

## 2026-11-06 — PR: claude/cbc-stds-capacity (PR #854: https://github.com/mlococo88/All-Structural/pull/854) (STDS) — entry for Concrete Beam Capacity, Beam Capacity tab   [storage only; no result change]
- New entry before `aci-rebar-development`: `{ tool: 'concrete-beam-capacity', label: 'Concrete Beam Capacity', name: 'Beam Capacity (Concrete Beam Design Suite)', href: 'Concrete%20Beam%20Capacity.html#capacity', key: 'rcbeam_v2_projects', time: i => i && i.__savedAt || null, sort: 'saved', space: 2 }` (the tool's own mapStore options and ctx.cloud; the file = the stored record).
- Tests: `tests/smoke/home-projects.mjs` `FOLDER` and `tests/smoke/github-sync-tools.mjs` `FOLDER`: `cbc`; `github-sync-tools` allows the suite's other tab's bookkeeping key (`SUITE`: rebar ↔ cbc share one page); `tests/smoke/project-library.mjs`: new `cbc` entry (frame `#suite-frame-capacity`).
- Loaded by: `tools.html` (home page) only.
- **How verified:** `node tests/engine/run.mjs project-registry github-sync projects`; `node tests/smoke/home-projects.mjs`; `node tests/smoke/home-sync.mjs` (all tools): pass.

## 2026-11-06 — PR: claude/cbc-stds-asd (PR #856: https://github.com/mlococo88/All-Structural/pull/856) (STDS) — entry for Concrete Beam Capacity, ASD tab   [storage only; no result change]
- New entry before `aci-rebar-development`: `{ tool: 'concrete-beam-asd', label: 'Concrete Beam ASD Rating', name: 'ASD Beam Rating (Concrete Beam Design Suite)', href: 'Concrete%20Beam%20Capacity.html#asd', key: 'asd_v1_projects', time: i => i && i.when || null, space: 2, toFile: i => i.data }` (the tool's own mapStore options and ctx.cloud).
- Tests: `tests/engine/project-registry.test.mjs`: a `{ when, data }` item for `concrete-beam-asd`; `home-projects.mjs` / `github-sync-tools.mjs` `FOLDER`: `asd`; `github-sync-tools` `SUITE` lists the three synced tabs of the suite page; `project-library.mjs`: new `asd` entry (frame `#suite-frame-asd`). Loaded by `tools.html` only.
- **How verified:** engine `project-registry github-sync projects`; `home-projects`; `home-sync` (all tools): pass.

## 2026-11-06 — PR: claude/pile-stds (PR #859: https://github.com/mlococo88/All-Structural/pull/859) (STDS-P) — Pile Designer entry (`pile-designer`, read-only view over the tool's name mirror, sync: false)
- **What:** new `pileView(storage)` and `TOOLS.push({ tool: 'pile-designer', label: 'Pile Designer', name: 'Pile Designer', href: 'Pile%20Designer.html', key: 'micropile_lrfd_index_v1', view: pileView, sync: false, space: 2, toFile })` before `const all = () => TOOLS.slice();`.
- **Why a mirror, not async lists:** the projects are in IndexedDB `micropile_lrfd_db`. The home page must not open that database: opening it before the tool has created it would create it empty (version 1, no store), and the tool's upgrade would then never run. Pile Designer writes the names and times to the new key `micropile_lrfd_index_v1` after each change; the view reads it (newest record of each name, as the tool's sync). No async support was needed in github-sync.js or project-registry.js. `sync: false`: the home page lists Pile projects; "open the app to sync" (the file text needs the records).
- **Other entries:** unchanged.
- **How verified:** `node tests/engine/run.mjs project-registry`; `node tests/smoke/home-projects.mjs --tool pile,sbapp`.

## 2026-11-06 — PR: claude/sbd-standard-save (PR #862: https://github.com/mlococo88/All-Structural/pull/862) (STDS-G) — Steel Bridge Design entry: a two-list view (`sbdPairView`) and the file with both parts
- **What:** new `sbdPairView(storage)` (read-only, by name, over `girderdetail_projects_v1` and `plateline_projects_v1`: item `{ gd?, pl? }`, the parts that exist; `keys()`, `stamp()`; save / rename / duplicate / remove refuse "Open Steel Bridge Design…"). Entry `steel-bridge-design`: `view: sbdPairView`; toFile before `(i, n) => ({ app: 'SteelBridgeDesign', v: 1, name: n, data: i })`, after `(i, n) => { const f = { app: 'SteelBridgeDesign', v: 1, name: n }; if (i.gd !== undefined) f.data = i.gd; if (i.pl !== undefined) f.pl = { app: 'PlateLine', v: 1, name: n, data: i.pl }; return f; }` (= the tool's `sbdPairFile`; a modules-only project gives the same text as before). key, tool, label, space unchanged.
- **Why:** the tool's one Save now writes both lists under one name and syncs one file with both parts; the home page must list and upload the same file text (tests/smoke/home-sync.mjs).
- **Other entries:** unchanged. Loaded by `tools.html` only.
- **How verified:** `node tests/engine/run.mjs project-registry github-sync projects` (new test: names of both lists, file text with `pl` only when saved, modules-only = the GHS2 text byte for byte, home upload, reads only, unreadable list kept); `home-projects --tool gd`, `home-sync --tool gd`: ALL PASS.

## 2026-11-06 — PR: claude/bss-shared-mct (PR #863: https://github.com/mlococo88/All-Structural/pull/863) (BSS) — the Bridge Suite's projects on the home page (synced)
- **What:** new `suiteView(storage)` (read-only by-name view of `bridgeSuite.v1.projects`: each name is its newest entry by `savedAt`, as `shared/bridge-suite-projects.js` `ghStore`) and the entry `{ tool: 'bridge-suite', label: 'Bridge Suite (MCT, LL & DL, Prestressed)', name: 'Bridge Suite (MCT generator, LL & DL, Prestressed)', href: 'index.html', def: 'shared/bridge-suite-projects.js', key: 'bridgeSuite.v1.projects', view: suiteView, toFile: (e, n) => ({ app: 'BridgeSuite', v: 1, name: n, savedAt: e && e.savedAt || null, slices: e && e.slices || {} }) }`, placed after the Steel Bridge app's card. New optional field `def` (the file holding the tool's `ctx.cloud` and key, when it is not the page: a list shared by several pages); `tests/engine/project-registry.test.mjs` reads it.
- **Sync:** on (the file is made from the stored entry alone: byte-identical to the suite's own; the engine test and `home-sync.mjs --tool index` prove it: after the home page's Upload all, the MCT page's own dialog shows "synced" and uploads nothing). A conflict found from the home page keeps nothing and uploads nothing (the view refuses duplicate), as for the other views.
- **How verified:** `node tests/engine/run.mjs project-registry` (7 / 7 after merging #862, new "Bridge Suite view"), `node tests/smoke/home-projects.mjs`, `node tests/smoke/home-sync.mjs`.
- **Formulas, factors, units, code references:** none.

## 2026-11-08 — PR: claude/sf-display-rename (PR #1236: https://github.com/mlococo88/All-Structural/pull/1236) (SFNM) — Spread Footing entry: displayed name "Shallow Foundation Design"   [display only; no result change]
- **What:** entry `spread-footing`: before `{ tool: 'spread-footing', label: 'Spread Footing', name: 'Spread Footing', href: 'Spread%20Footing.html', key: 'sfd_projects' }`; after `label: 'Shallow Foundation Design', name: 'Shallow Foundation Design'`. `tool` (GitHub folder `projects/spread-footing/`), `href`, `key` unchanged.
- **Why:** engineer request 2026-11-08 (the app designs spread, combined and wall footings). `label` must equal the tool's own `ctx.cloud.label` (changed in `Spread Footing.html` in the same PR; tests/engine/project-registry.test.mjs checks it); it is the prefix of GitHub commit messages only, never a path or key. `name` is the home page's Saved projects heading.
- **Tools that load this file:** `tools.html` (changed in this PR: card), `Pile Designer.html`, `Steel Bridge Design.html` (unchanged; they show no Spread Footing label).
- **How verified:** `node tests/engine/run.mjs project-registry github-sync projects`; `home-projects`, `home-sync` (all tools); `project-library --tool spreadfooting`: pass.

## 2026-11-14 — PR: claude/registry-ps-bridge-app (PR #1565: https://github.com/mlococo88/All-Structural/pull/1565) (PS5-D3) — the PS Bridge app's saved projects on the home page (`ps-bridge-app`, read-only view of its items-by-id list, synced)   [storage listing only; no result change]
- **Request:** PS5-D3 (fixlog/ps-bridge.md, PR #1546): the home page (tools.html, Saved projects) did not list the new PS Bridge app's saved projects. The app's own Save, Saved projects dialog and Cloud sync (tool `'ps-bridge-app'`) are unchanged.
- **What (additive):** before the comment `/* sbdPairView(storage) (STDS-G, 2026-11-06)`, a new `psb2View(storage)`: a copy of `sbd2View` with the app's keys (`psb2.lib.index` `{ schema: 'psb2.library', items: [{ id, name, number, saved, size }] }`, items `psb2.lib.p.<id>` = the Export JSON text) and its own read-only message ("Open Prestressed Bridge Design (new app) to change its saved projects."). By name, each name its newest item (by `saved`), as the app's own `ghStore` (apps/ps-bridge/index.html `ghIds`: `LIB.list`, newest first). Then the entry, inserted right after `steel-bridge-app` (so after the Bridge Suite card, which is placed after the Steel Bridge app later in the file):
  `{ tool: 'ps-bridge-app', label: 'Prestressed Bridge Design (new app)', name: 'Prestressed Bridge Design (new app)', href: 'apps/ps-bridge/index.html', key: 'psb2.lib.index', toFile: t => t, view: psb2View }`
  - `tool`, `label` and `toFile` are the app's own `ctx.cloud` (projectBar `cloud: { tool: 'ps-bridge-app', label: 'Prestressed Bridge Design (new app)', toFile: t => t, … }`); `space` default 1 (unused: the file is the stored text). Sync on: the file is the stored item text, byte-identical to the app's own file.
  - `sbd2View` and every other entry are unchanged.
- **Saved data (§5):** no key or format is written or changed; the view only reads `psb2.lib.index` / `psb2.lib.p.<id>`; save / duplicate / rename / remove refuse ("open the app"), as the Steel Bridge app's view.
- **Tools that load this file:** `tools.html` only (Pile Designer.html, Steel Bridge Design.html and shared/bridge-suite-projects.js only mention it in comments).
- **Tests:** `tests/engine/project-registry.test.mjs`: new test "PS Bridge app view" (list newest per name, file text as stored, home Upload all then the tool's engine finds it synced with no upload, save refused, the app's and the Steel Bridge app's keys unchanged, an unreadable index reported and kept); the first test checks the entry against the app (key in its .js files, ctx.cloud tool / label in its page). `tests/smoke/project-library.mjs`: new `psbapp` entry (not run by that file); `tests/smoke/home-projects.mjs` `FOLDER`: `psbapp: 'ps-bridge-app'` (so home-projects and home-sync cover it).
- **Formulas, factors, units, code references:** none.
- **How verified:** `node tests/engine/run.mjs project-registry github-sync projects`: 4 files, 47 passed, 0 failed; `node tests/smoke/home-projects.mjs` (every tool, psbapp included): 60 checks, ALL PASS; `node tests/smoke/home-sync.mjs` (every synced tool): 41 checks, ALL PASS (psbapp: after the home page's Sync all, the app's own dialog shows "synced", no upload: its file = the home page's file); `node tests/check-syntax.mjs`: all scripts pass.

## 2026-11-16 — PR: claude/crane-c1-shell (PR #1600: https://github.com/mlococo88/All-Structural/pull/1600) (C1-1) — the Crane Pick Analyzer's saved projects on the home page (`crane-pick`)
- **What (additive):** one entry at the end of the `TOOLS` array literal (after `bridge-geometry`):
  `{ tool: 'crane-pick', label: 'Crane Pick Analyzer', name: 'Crane Pick Analyzer', href: 'apps/crane-pick/index.html', def: 'apps/crane-pick/ui/project.js', key: 'crane.projects.v1', time: i => i && i.savedAt || null, sort: 'saved', space: 1, toFile: i => ({ format: 'crane-pick.project', version: 1, project: i }) }`.
  `tool`, `label`, `space`, `toFile` = the app's own `ctx.cloud` (`apps/crane-pick/ui/project.js`, `def`); `key`, `time`, `sort` = its mapStore.
- **Saved data (§5):** no key or format changed; the new key is the new app's own list.
- **Tools that load this file:** `tools.html` only (card added in the same PR, `fixlog/tools.md`).
- **Formulas, factors, units, code references:** none.
- **How verified:** `node tests/engine/run.mjs project-registry github-sync projects` (all pass; the "one entry per tool" test reads the
  key and ctx.cloud from `def`); `node tests/smoke/home-projects.mjs` and `node tests/smoke/home-sync.mjs` with the crane entry
  (`tests/smoke/project-library.mjs` TOOLS `crane`, `home-projects.mjs` FOLDER `crane`).

## 2026-11-19 — PR: claude/archive-old-steel-app (PR #1647: https://github.com/mlococo88/All-Structural/pull/1647) (SBDA) — Steel Bridge Design entries: the new app named "Steel Bridge Design", the old one "(archived)"   [display/link only; keys unchanged]
- **Where / Before / After:**
  - `sbd2View` read-only message: `'Open Steel Bridge Design (new app) to change its saved projects.'` → `'Open Steel Bridge Design to change its saved projects.'`
  - `steel-bridge-app` entry: `label: 'Steel Bridge Design (new app)', name: 'Steel Bridge Design (new app)'` → `label: 'Steel Bridge Design', name: 'Steel Bridge Design'` (label = the app's ctx.cloud.label, changed with it).
  - `steel-bridge-design` entry (kept: it lists the old app's `girderdetail_projects_v1` / `plateline_projects_v1`): `name: 'Steel Bridge Design (GirderDetail)', href: 'Steel%20Bridge%20Design.html'` → `name: 'Steel Bridge Design (archived)', href: 'archive/Steel%20Bridge%20Design%20(archived%202026-11-19).html'`; key, tool, label, toFile, view unchanged.
- **Saved data:** none changed. **Loaded by:** `tools.html` (home page Saved projects); covered by tests/smoke/home-projects.mjs and home-sync.mjs, tests/engine/project-registry.test.mjs.

## 2026-12-02 — PR #1818 (carried, main was red): elastomeric-bearing label follows the tool's rename to "Bearing Assembly Design"
- **Problem:** `tests/engine/project-registry.test.mjs` "one entry per tool; its page passes the same key, tool and label" failed on main since e4f7764 (Bearing Assembly Design Module), which renamed the page's `ctx.cloud` label to "Bearing Assembly Design" (`elastomeric_design_module.html`, `cloud:{ tool:"elastomeric-bearing", label:"Bearing Assembly Design", …}`) but not the registry entry.
- **Change:** `shared/project-registry.js`, entry `tool: 'elastomeric-bearing'`: before `label: 'Elastomeric Bearing Design'`, after `label: 'Bearing Assembly Design'`. `tool` (the cloud folder), `key` ('edm_v1_projects'), `name` and `toFile` unchanged: no saved data or synced file moves (§5); the label is display text in the Saved projects dialog.
- **Tools that load shared/project-registry.js:** the home page (index.html) and the tools' Saved projects dialogs (shared/projects-ui.js); CI runs every engine test and smoke for a shared change.
- **How verified:** project-registry.test.mjs: 7 passed, 1 failed on main → 8 passed with the change.

## 2026-12-19 — PR #2103: https://github.com/mlococo88/All-Structural/pull/2103 (SSAVE) — entry for Suspension Bridge Deflection Theory   [list only; no existing entry changed]
- **Where:** `TOOLS`, after the `crane-pick` entry. **Before:** no entry. **After:** `{ tool: 'suspension-bridge', label: 'Suspension Bridge Deflection Theory', name: 'Suspension Bridge Deflection Theory', href: 'Suspension%20Bridge%20Deflection%20Theory.html', key: 'susbridge.v1.projects', time: i => i && i.savedAt || null, sort: 'saved', space: 1, toFile: i => ({ app: 'susbridge', v: 1, model: i.model }) }` (the tool's own mapStore options and ctx.cloud; v = the tool's SUS_VERSION, 1).
- **Saved data:** none changed. **Loaded by:** `tools.html` (home page Saved projects). **Check:** a project "A" saved in the tool is listed on the home page with the same name and saved time; home Upload gives the tool's own file text (tests/smoke/home-projects.mjs, home-sync.mjs `--tool sus`; tests/engine/project-registry.test.mjs).

## 2026-12-30 — PR #2303: https://github.com/mlococo88/All-Structural/pull/2303 — GRS-IBS Abutment Design (`grs-ibs`): entry for the new app   [list only; no existing entry changed]
- **Where:** `TOOLS`, after the `suspension-bridge` entry. **Before:** no entry. **After:** `{ tool: 'grs-ibs', label: 'GRS-IBS Abutment Design', name: 'GRS-IBS Abutment Design', href: 'apps/grs-ibs/index.html', def: 'apps/grs-ibs/ui/project.js', key: 'grsibs.projects.v1', time: i => i && i.savedAt || null, sort: 'saved', space: 1, toFile: i => ({ format: 'grs-ibs.project', version: 1, project: i }) }` (the app's own mapStore options and ctx.cloud).
- **Saved data:** none changed. **Loaded by:** `tools.html` (home page Saved projects). **Check:** a project saved in the app is listed on the home page with the same name and saved time (tests/smoke/home-projects.mjs, home-sync.mjs `--tool grsibs`; tests/engine/project-registry.test.mjs).

## 2026-12-31 — PR #2312: https://github.com/mlococo88/All-Structural/pull/2312 — Sheet Pile Wall Design (`sheet-pile-wall`) and Soldier Pile Wall Design (`soldier-pile-wall`): entries for the new apps   [list only; no existing entry changed]
- **Where:** `TOOLS`, after the `grs-ibs` entry. **Before:** no entries. **After:** two entries with the apps' own mapStore options and ctx.cloud (`def: 'shared/shoring-app.js'`): keys `spwall.projects.v1` and `soldierwall.projects.v1`, `sort: 'saved'`, `space: 1`, `toFile: i => ({ format: 'sheet-pile-wall.project', version: 1, project: i })` and the same with `soldier-pile-wall.project`.
- **Saved data:** none changed. **Loaded by:** `tools.html` (home page Saved projects). **Check:** a project saved in either app is listed on the home page with the same name and saved time (`home-projects.mjs`, `home-sync.mjs` `--tool shsheet,shsoldier`; `tests/engine/project-registry.test.mjs`).

## 2026-12-31 — PR #2313: https://github.com/mlococo88/All-Structural/pull/2313 — Steel Connection Design (`steel-connection`): entry for the new app   [list only; no existing entry changed]
- **Where:** `TOOLS`, after the `soldier-pile-wall` entry. **Before:** no entry. **After:** `{ tool: 'steel-connection', label: 'Steel Connection Design', name: 'Steel Connection Design', href: 'apps/steel-connection/index.html', def: 'apps/steel-connection/ui/project.js', key: 'stconn.projects.v1', time: i => i && i.savedAt || null, sort: 'saved', space: 1, toFile: i => ({ format: 'steel-connection.project', version: 1, project: i }) }` (the app's own mapStore options and ctx.cloud).
- **Saved data:** none changed. **Loaded by:** `tools.html` (home page Saved projects). **Check:** a project saved in the app is listed on the home page with the same name and saved time (tests/smoke/home-projects.mjs, home-sync.mjs `--tool stconn`; tests/engine/project-registry.test.mjs).

## 2026-12-31 — PR: claude/upbeat-keller-whft5i — Pile Designer (`pile-designer`): its page is now the folder app (PDFA)   [link only]
- **Where:** `TOOLS`, the `pile-designer` entry. **Before:** `href: 'Pile%20Designer.html'`. **After:** `href: 'apps/pile-designer/index.html', def: 'apps/pile-designer/ui/library.js'` (`def` = the file that holds the list's code, read only by the test).
- **Saved data:** none changed (same key `micropile_lrfd_index_v1`). **Loaded by:** `tools.html`. **Check:** `tests/engine/project-registry.test.mjs`, `tests/smoke/home-projects.mjs`.

## 2026-12-31 — [#2325](https://github.com/mlococo88/All-Structural/pull/2325) — MSE Wall Design (`mse-wall`): entry for the new app   [list only; no existing entry changed]
- **Where:** `TOOLS`, after the `steel-connection` entry. **Before:** no entry. **After:** `{ tool: 'mse-wall', label: 'MSE Wall Design', name: 'MSE Wall Design', href: 'apps/mse-wall/index.html', def: 'apps/mse-wall/ui/app.js', key: 'msewall.projects.v1', time: i => i && i.savedAt || null, sort: 'saved', space: 1, toFile: i => ({ format: 'mse-wall.project', version: 1, project: i }) }` (the app's own mapStore options and ctx.cloud).
- **Saved data:** none changed. **Loaded by:** `tools.html` (home page Saved projects). **Check:** a project saved in the app is listed on the home page with the same name and saved time (tests/smoke/home-projects.mjs, home-sync.mjs `--tool msewall`; tests/engine/project-registry.test.mjs).

## 2027-01-01 — [#2335](https://github.com/mlococo88/All-Structural/pull/2335) — Drilled Shaft Design (`drilled-shaft`): entry for the new app   [list only; no existing entry changed]
- **Where:** `TOOLS`, after the `mse-wall` entry. **Before:** no entry. **After:** `{ tool: 'drilled-shaft', label: 'Drilled Shaft Design', name: 'Drilled Shaft Design', href: 'apps/drilled-shaft/index.html', def: 'apps/drilled-shaft/ui/app.js', key: 'drilledshaft.projects.v1', time: i => i && i.savedAt || null, sort: 'saved', space: 1, toFile: i => ({ format: 'drilled-shaft.project', version: 1, project: i }) }` (the app's own mapStore options and ctx.cloud).
- **Saved data:** none changed. **Loaded by:** `tools.html` (home page Saved projects). **Check:** a project saved in the app is listed on the home page with the same name and saved time (tests/smoke/home-projects.mjs, home-sync.mjs `--tool dshaft`; tests/engine/project-registry.test.mjs).

## 2027-01-01 — [#2336](https://github.com/mlococo88/All-Structural/pull/2336) — Concrete Column Design (`concrete-column`): entry for the new app   [list only; no existing entry changed]
- **Where:** `TOOLS`, after the `drilled-shaft` entry. **Before:** no entry. **After:** `{ tool: 'concrete-column', label: 'Concrete Column Design', name: 'Concrete Column Design', href: 'apps/concrete-column/index.html', def: 'apps/concrete-column/ui/app.js', key: 'concretecolumn.projects.v1', time: i => i && i.savedAt || null, sort: 'saved', space: 1, toFile: i => ({ format: 'concrete-column.project', version: 1, project: i }) }` (the app's own mapStore options and ctx.cloud).
- **How verified:** `node tests/engine/run.mjs project-registry`; `node tests/smoke/home-projects.mjs`. Tools that load this file: `tools.html`.

## 2027-01-02 — [#2338](https://github.com/mlococo88/All-Structural/pull/2338) — Components and Cladding Wind (`cc-wind`): entry for the new app   [list only; no existing entry changed]
- **Where:** `TOOLS`, after the `concrete-column` entry. **Before:** no entry. **After:** `{ tool: 'cc-wind', label: 'Components and Cladding Wind', name: 'Components and Cladding Wind', href: 'apps/cc-wind/index.html', def: 'apps/cc-wind/ui/app.js', key: 'ccwind.projects.v1', time: i => i && i.savedAt || null, sort: 'saved', space: 1, toFile: i => ({ format: 'cc-wind.project', version: 1, project: i }) }` (the app's own mapStore options and ctx.cloud).
- **How verified:** `node tests/engine/run.mjs project-registry`; `node tests/smoke/home-projects.mjs --tool ccwind`; `node tests/smoke/home-sync.mjs --tool ccwind`. Tools that load this file: `tools.html`.
