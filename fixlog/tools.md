# tools.html — fix log

## 2026-11-05 — PR #803: https://github.com/mlococo88/All-Structural/pull/803 (TLCB; home page only)

- **Where:** `tools.html`, the tool cards. Anchors: `<section><h2>Superstructure &amp; rating</h2>` and `<section><h2>Members &amp; detailing</h2>`.
- **Before:** "Superstructure & rating" listed two cards: `Concrete Beam Design Suite` (`href="Concrete%20Beam%20Capacity.html"`) and `Concrete Beam ASD Rater` (`href="Concrete%20Beam%20Capacity.html#asd"`).
- **After:** the `Concrete Beam ASD Rater` card is removed (the ASD rating is a tab of the suite). The `Concrete Beam Design Suite` card line is moved unchanged to the first card of "Members & detailing".
- **Problem:** engineer request (2026-11-05): the ASD rater duplicated the suite's ASD tab, and the suite is a member-design tool, not a superstructure/rating tool.
- **Governing provision:** none (navigation only).
- **Check case:** home page shows the suite once, under "Members & detailing"; "Superstructure & rating" shows Stone Masonry Arch and Gusset Plate. The `Concrete Beam Capacity.html#asd` deep link still opens the ASD tab (used by the retired `Concrete Beam ASD.html` redirect, unchanged).
- **How verified:** diff (1 line moved, 1 removed); page opened headless, no console errors.
- **Other copies:** none.
- **Open items:** none.

## 2026-11-05 — PR: claude/retire-aci-rebar, PR #804: https://github.com/mlococo88/All-Structural/pull/804 (RBRT; home page only)

- **Where:** `tools.html`. Anchors: the card `<div class="name">Rebar Development &amp; Splices</div>` in "Members & detailing", and `<li><b>Concrete Beam ASD:</b> retired (2026-11-01)` in "Open engineer checks" → "Checks (your own action)".
- **Before:** `<a class="card" href="ACI%20Rebar%20Development%20Length.html" target="_blank"><div class="name">Rebar Development &amp; Splices</div><div class="desc">Development, hooks, compression and lap splices.</div>…`
- **After:** `<a class="card" href="Concrete%20Beam%20Capacity.html#dev" target="_blank"><div class="name">Rebar Development &amp; Splices</div><div class="desc">Development, hooks, compression and lap splices. Part of the Concrete Beam Design Suite: opens its Development &amp; Splice tab.</div>…` (tags unchanged), and a new line after the Concrete Beam ASD note: `<li><b>ACI Rebar Development Length:</b> retired (2026-11-05); it now opens the Development &amp; Splice tab of Concrete Beam Capacity (the same calculator). Projects saved in the browser are listed there; old project files (.json) open with its Import JSON.</li>`. The same status line is added to `ENGINEER_CHECKS.md`.
- **Problem:** engineer decision (2026-11-05): the standalone "ACI Rebar Development Length.html" is retired (now a redirect page, see `fixlog/ACI Rebar Development Length.md`); the card is kept and opens the suite tab directly.
- **Governing provision:** none (navigation only).
- **Check case:** the card opens `Concrete Beam Capacity.html#dev` on the Development & Splice tab (headless, file://).
- **How verified:** diff (1 card line changed, 1 line added); `node tests/smoke/rebar-redirect.mjs` (the suite opens on the tab for `#dev`).
- **Other copies:** none.
- **Open items:** none.

## 2026-11-05 — PR: claude/home-saved-projects, PR #818: https://github.com/mlococo88/All-Structural/pull/818 (HSP PR 1: "Saved projects" panel, the projects saved in this browser across the apps; home page only, no result change)

- **Where:** `tools.html`. New `<details class="projects" id="projects">` just before `<details class="checks" open>`; new CSS rules after `details.checks li{…}` (classes `projects`, `spTools`, `spBar`, `spMsg`, `spG`, `spL`, `spD`, `spSt`, `spNote`); `<script src="shared/projects.js">` and `<script src="shared/project-registry.js">` before `</head>`; a new script before `</body>` (anchor `HSP (2026-11-05): "Saved projects" panel`).
- **Before:** the home page listed tools only.
- **After:** a closed panel **Saved projects (N in this browser, M apps)** above the open engineer checks. Opened (or with `tools.html#projects`), it lists every project saved in this browser by each app of `shared/project-registry.js`, grouped by app in the card order, with the saved time where the app records one (US Eastern, as in the app's own dialog), a search box and an app filter. Clicking a project or an app's name opens the app in a new tab (no project is loaded automatically: engineer answer 3, 2026-11-05). An app's list that cannot be read is reported and left as it is. The existing cards, filter and layout are unchanged (the panel is not a `<section>`, so the tool filter does not touch it).
- **Problem:** engineer request (2026-11-05): see the saved projects of all apps from the home page.
- **Saved data (CLAUDE.md §5):** read only. The panel reads each app's own list key through `SharedProjectRegistry.list` (`SharedProjects.mapStore.read/list`); it writes nothing (no key of its own: the panel's open state is not remembered) and makes no network request.
- **Governing provision:** none (navigation and display only; no calculation, no tool file changed).
- **Check case:** each of the 16 apps saves "HSP A" and `HSP <b>bold</b> & "q" ü` with its own Save button → the home page lists both under that app, in the order and with the saved times of the app's own Saved projects dialog; the second name shows as text (no bold); search "hsp a" leaves one per app; at 390 px the page does not scroll sideways.
- **How verified:** `node tests/smoke/home-projects.mjs` (ALL PASS: names / order / times equal to each tool's dialog for all 16 apps (the Abutment Calculator and Elastomeric Bearing, own Projects dialogs: names and order, and a time shown), storage byte-identical before / after the home page's load, search, filter and refresh, no request, no console errors, 390 px); `node tests/engine/run.mjs project-registry`; `node tests/check-syntax.mjs tools.html`; screenshots at 1280 and 390 px looked at.
- **Other copies:** none.
- **Open items:** GitHub status and "Sync all" follow in HSP PR 2.

## 2026-11-05 — PR: claude/home-sync-all, PR #821: https://github.com/mlococo88/All-Structural/pull/821 (HSP PR 2: GitHub status and "Sync all to GitHub" in the Saved projects panel; home page only, storage only, no result change)

- **Where:** `tools.html`. The panel script (anchor `HSP (2026-11-05): "Saved projects" panel`) is replaced by a version with sync (new header lines `HSP PR 2:`); `<script src="shared/github-sync.js">` added before `shared/project-registry.js` in `<head>`. CSS unchanged (the `spSt` status classes were added in PR 1).
- **Before:** the panel listed this browser's projects only.
- **After (sync off):** as before, plus a line in the bar: "Cloud sync (GitHub): off. To set it up, open any app with Saved projects…, then Cloud sync (GitHub)…". No request, nothing written.
- **After (sync on, the shared setting `bridgeSuite.v1.githubSync`):** opening the panel (once per page load) or **Check GitHub** reads the repository's file list. It is ONE `GET …/git/trees/<branch>?recursive=1`, shared by every app's engine within one check (`ghFetch` memo). Each project then shows its status, with the apps' own labels: synced / waiting to upload / this browser only / not on GitHub (deleted there) / GitHub newer / conflict / on GitHub only. Each status has a hint (title) saying what to do in the app. GitHub-only projects are listed under their app. **Sync all to GitHub…** asks first, then runs `uploadAll()` of each app's engine (`SharedProjectRegistry.engine`) one app at a time and reports the files uploaded, the conflicts kept (the engine's notices) and any app busy in another tab or not finished; it then checks GitHub again. Getting a GitHub version, choosing after a conflict, opening / downloading a GitHub-only project and deleting stay in the app (clicking opens the app).
- **Problem:** engineer answers 1 and 2 (2026-11-05): GitHub status on the home page, and one action that syncs every app.
- **Saved data (CLAUDE.md §5):** no new key. While only looking, nothing is written. Sync all writes what the app's own "Upload all" writes: the app's bookkeeping key `bridgeSuite.v1.githubSync.tool.<tool>` (same format: `asked`, `seen`, `base`, `queue`, `conflicts`, `lock`), and on a conflict the copy `<name> (conflict <device> <date>)` in the app's own list (`mapStore.duplicate`, item unchanged), exactly as the app does. Apps with no saved project are skipped (no bookkeeping key made for them). Nothing is deleted. The home page never downloads into an app's list.
- **Governing provision:** none (storage and display only; no calculation, no tool file changed).
- **Check case:** 17 apps (with Bridge Geometry, whose sync merged in #819 during this PR; its 5 example bridges are uploaded too), each saving "HSP A" and `HSP <b>bold</b> & "q" ü` with sync off (0 requests). GitHub already holds a different Spread Footing "HSP A" and a "HSP remote". The panel then shows "this browser only" for every project, Spread Footing "HSP A" as conflict and "HSP remote" as on GitHub only; this takes 1 request and storage is unchanged. Sync all uploads every project (33 test files plus Bridge Geometry's examples) and the conflict copy "HSP A (conflict Home <date>)"; GitHub's "HSP A" is unchanged; no DELETE. Each app opened afterwards shows "synced" in its own dialog, no first-sync offer, and makes 0 writes after its 3 s check. A file then changed on GitHub shows "GitHub newer"; Sync all again makes 0 writes.
- **How verified:**
  - `node tests/smoke/home-sync.mjs` (ALL PASS, 17 apps);
  - `node tests/smoke/home-projects.mjs` (ALL PASS);
  - `node tests/engine/run.mjs project-registry github-sync projects`;
  - `node tests/check-syntax.mjs`;
  - screenshots at 1280 and 390 px looked at.
- **Other copies:** none (the status labels repeat `LABEL` of `shared/github-sync.js`, which does not export it).
- **Open items:** none.

## 2026-11-08 — PR: claude/tools-notes-split (PR #1235: https://github.com/mlococo88/All-Structural/pull/1235) (TLNL: long notes on the tools list as a lead and a short list; display only)

### TLNL. Long notes split into a lead and a list   [display only] [no result change]
- **Request (engineer, 2026-11-07, approved for all apps):** "There are some sections that just have this block of text. Can we split this up into a numbered list or bullets or some other way so it's not just a text that will likely get overlooked because it's too long." Pattern of Spread Footing SFNL-1 (#1167). The left summary panel (Part B of the same request) does not apply: this page lists the tools and has no checks.
- **CSS** (after `.spNote{…}`), page-scoped, no new colours (dark and light use the page's variables), anchor `/* TLNL (2026-11-08`:
  ```css
  ul.nlU{margin:2px 0 0;padding-left:18px}ul.nlU>li{margin:1px 0}
  .desc ul.nlU{margin:2px 0 0}.spNote ul.nlU{margin:2px 0 0}
  ```
- **Notes changed (anchor = the old opening text).** Each is now its first sentence (or bold name) followed by `<ul class="nlU">` with one item per sentence or per decision. Every word, number, link and citation is kept in the same order, except "(see ENGINEER_CHECKS.md)", which moves up into the lead of the Gusset item (it has no digits). Exact before / after: the PR diff.
  1. Saved projects, `<p class="spNote">Click a project…` → `<div class="spNote">How to use this list:` + Open / Where they are kept / A file you can keep.
  2. Checks, "Concrete Beam ASD: retired (2026-11-01); …" → two items.
  3. Checks, "ACI Rebar Development Length: retired (2026-11-05); …" → three items.
  4. Checks, "Cloud sync (GitHub), in the tools with a Saved projects dialog: …" → four steps.
  5. Results changed, "Gusset: 2026-11-07 review decisions to confirm: …" → seven decisions.
  6. Results changed, "Pile: 2026-11-07 decisions to confirm: …" → six decisions.
  7. Results changed, "SubLoads: 2026-11-07 review decisions to confirm: …" → six decisions.
  8. Results changed, "Steel Beam: … Timber: … Moving Load: …" → lead "Steel Beam, Timber, Moving Load:" and one item per tool.
  9. Card "Steel Bridge Design (GirderDetail)" description → Includes / Sends.
  10. Card "Steel Bridge Design (new, in development)" description → So far / Not for design use yet.
  11. Card "Light Pole & Sign Post" description → Anchor groups / Not for.
  12. Card "Base Plate & Anchor Designer" description → Also / Hand-off / Report tab.
- **Not changed:** the Saved projects status bar (generated with its Refresh button), the short card descriptions, the page subtitle and footer, and the tool filter script. The filter still matches the same text, because a card's `textContent` keeps every word.
- **Formulas, factors, units, code references:** none (§4 does not apply). **Saved data:** none (§5).
- **Check case:** the Gusset item. Before: one 436-character line. After: a lead and seven items; "23.8 ksi" and "1.403 → 1.165" are unchanged.
- **How verified:** headless Chromium, origin/main vs the branch, at 1440 and 390 px: the digit sequence of the page text is identical; the filter "anchor" shows the same two cards; no sideways scroll at 390 px; 0 console errors. Tests: check-syntax, home-projects, home-sync (ALL PASS).
- **Other copies:** none. **Open items:** none.

## 2026-11-08 — PR: claude/sf-display-rename (PR #1236: https://github.com/mlococo88/All-Structural/pull/1236) (SFNM) — Spread Footing card renamed   [display only]
- **Where:** Foundations section, card `href="Spread%20Footing.html"`.
- **Before:** `<div class="name">Spread Footing</div><div class="desc">Spread and combined footings: bearing, stability, flexure, shear, pedestals.</div>`
- **After:** `<div class="name">Shallow Foundation Design</div><div class="desc">Spread, combined and wall footings: bearing, stability, flexure, shear, pedestals.</div>`
- The Saved projects panel heading comes from `shared/project-registry.js` `name` (changed in the same PR). Link target unchanged.
- **Formulas, factors, units, code references:** none. **Saved data:** none.
- **How verified:** home-projects, home-sync: pass. **Other copies:** none.

## 2026-11-12 — PR: ps-bridge-skeleton, PR #1444: https://github.com/mlococo88/All-Structural/pull/1444 (PSB1) — card for the new Prestressed Bridge Design app (in development)   [navigation only]
- **Where:** "Bridge suite (linked apps)" section, after the card `href="Prestressed%20Bridge%20Design.html"` (anchor `Formerly psbeam.html.</div>`).
- **Before:** no card for `apps/ps-bridge/index.html`.
- **After:** `<a class="card" href="apps/ps-bridge/index.html" target="_blank"><div class="name">Prestressed Bridge Design (new, in development)</div>…<li><b>Not for design use yet:</b> use the card above.</li>…<span class="tag">AASHTO LRFD 10th</span></a>` (the Steel Bridge app's precedent, #465).
- **Formulas, factors, units, code references:** none. **Saved data:** none.
- **How verified:** home-projects pass; the card opens the app (file://). **Other copies:** none. **Open items:** none.

## 2026-11-12 — PR: claude/tools-canopy-link (CNL1) — card for the Canopy MIDAS MCT Generator   [navigation only]
- **Where:** "Loads & analysis" section, before the card `href="Shear%20and%20Moment%20Diagrams.html"`.
- **Before:** no link to the canopy app.
- **After:** `<a class="card" href="https://mlococo88.github.io/Canopy-MCT-Generator/" target="_blank" rel="noopener"><div class="name">Canopy MIDAS MCT Generator</div>…` with Also (anchorage groups, report / Excel, Drawings tab) and Online (separate app on GitHub Pages, needs internet) items; tags ASCE 7-16, MIDAS Civil.
- The canopy app lives in its own repository (mlococo88/Canopy-MCT-Generator) and embeds this repo's Base Plate & Anchor Designer and shared/dxf.js; it is not in this folder, so the card is the only absolute (online) link on the page.
- **Formulas, factors, units, code references:** none. **Saved data:** none.
- **How verified:** headless Chromium: the card shows in its section, the filter "canopy" and "anchor" find it, no sideways scroll at 390 px, 0 console errors. **Other copies:** none. **Open items:** none.

## 2026-11-12 — PR: claude/tools-canopy-rename (CNL2) — canopy card renamed   [display only]
- **Where:** "Loads & analysis" section, card `href="https://mlococo88.github.io/Canopy-MCT-Generator/"` (CNL1).
- **Before:** `<div class="name">Canopy MIDAS MCT Generator</div>`
- **After:** `<div class="name">Steel Canopy Designer</div>` (engineer's name for it). Link, description and tags unchanged.
- **Formulas, factors, units, code references:** none. **Saved data:** none.
- **How verified:** headless Chromium: the card shows the new name, the filter "canopy" finds it, 0 console errors. **Other copies:** none. **Open items:** none.

## 2026-11-13 — PR: claude/sbeam-hss-entry (PR #1473: https://github.com/mlococo88/All-Structural/pull/1473) (SBHSS) — card "HSS Beam Design" (an entry into Steel Beam Design)   [navigation only]
- **Where:** "Members & detailing" section, right after the card `href="Steel%20Beam%20Design%20-%20AISC%2015th.html"` (anchor `Multi-span steel beam analysis and design, composite, torsion, batch.`).
- **Before:** no HSS card.
- **After:** `<a class="card" href="Steel%20Beam%20Design%20-%20AISC%2015th.html#hss" target="_blank"><div class="name">HSS Beam Design</div><div class="desc">Rectangular, square and round HSS: … Part of Steel Beam Design: opens it with an HSS section for a new project; a project already open is kept.</div><span class="tag">AISC 360-16</span></a>`. This is the same pattern as the `Concrete%20Beam%20Capacity.html#dev` card. The link is relative, so it works from file://.
- **Engineer's decision (2026-11-13):** an HSS entry point, not a new tool. What `#hss` does in the tool: `fixlog/Steel Beam Design - AISC 15th.md` (SBHSS).
- **Formulas, factors, units, code references:** none. **Saved data:** none.
- **How verified:** headless Chromium: the card is shown, its href is the relative `#hss` link, and the link opens the tool with HSS preselected (fresh profile); home-projects passes; 0 console errors. **Other copies:** none. **Open items:** none.

## 2026-11-16 — PR: claude/crane-c1-shell (PR #1600: https://github.com/mlococo88/All-Structural/pull/1600) (C1-1) — card "Crane Pick Analyzer (new, in development)" in a new section "Construction & erection"   [navigation only]
- **Where:** a new `<section><h2>Construction &amp; erection</h2>` before "Survey & geometry".
- **After:** `<a class="card" href="apps/crane-pick/index.html" target="_blank">` "Crane Pick Analyzer (new, in development)", "Lift-planning aid on a map or a plan sheet." with Now / Next lines; tags "OSHA 1926 Subpart CC", "Lift planning".
- **Why:** the new tool (engineer decisions 2026-11-16); the card comes with the tool (§7 practice). The home page's Saved projects panel lists its projects through `shared/project-registry.js` (`fixlog/shared-project-registry.md`).
- **Formulas, factors, units, code references:** none. **Saved data:** none.
- **How verified:** `node tests/smoke/home-projects.mjs`, `node tests/smoke/home-sync.mjs` (crane included). **Other copies:** none.

## 2026-11-17 — PR: claude/midas-continuous-beam (MCB1) — card "MIDAS Civil NX API: Continuous Beam (demo)"   [navigation only]
- **Where:** "Loads & analysis" section, right after the card `href="Shear%20and%20Moment%20Diagrams.html"`.
- **Before:** no link.
- **After:** `<a class="card" href="apps/midas-continuous-beam/index.html" target="_blank"><div class="name">MIDAS Civil NX API: Continuous Beam (demo)</div>…` with Needs (Civil NX open and connected, internet) and Not for design use items; tags "MIDAS Civil NX API", "Analysis". Relative link, works from file://.
- **Why:** the new app (engineer request 2026-11-17); the card comes with the tool (§7 practice). What the app does: `fixlog/midas-continuous-beam.md`.
- **Formulas, factors, units, code references:** none. **Saved data:** none.
- **How verified:** headless Chrome: see the PR. **Other copies:** none. **Open items:** none.

## 2026-11-17 — PR: claude/midas-beam-i-section (MCB2) — card renamed for the I-girder version   [display only]
- **Where:** "Loads & analysis", card `href="apps/midas-continuous-beam/index.html"` (MCB1).
- **Before:** `MIDAS Civil NX API: Continuous Beam (demo)` / "Variable-depth (haunched) continuous beam built in MIDAS Civil NX through its API".
- **After:** `MIDAS Civil NX API: Continuous I-Girder (demo)` / "Variable-depth (haunched) steel I-girder built in MIDAS Civil NX through its API". Link and tags unchanged.
- **Formulas, factors, units, code references:** none. **Saved data:** none. **How verified:** see the PR. **Other copies:** none. **Open items:** none.

## 2026-11-17 — PR: claude/midas-beam-hl93 (MCB6) — card text: HL-93 moving load   [display only]
- **Where:** card `href="apps/midas-continuous-beam/index.html"`.
- **Before:** "…pulls beam forces and reactions, and plots shear and moment diagrams against a built-in stiffness solver."
- **After:** "…runs an HL-93 moving-load analysis, pulls beam forces and reactions, and plots shear and moment envelopes against a built-in stiffness / influence-line solver."
- **Formulas, factors, units, code references:** none on this page. **Saved data:** none. **How verified:** see the PR.

## 2026-11-17 — PR: claude/midas-model-inspector (MI1) — card "MIDAS Civil NX API: Model Inspector"   [navigation only]
- **Where:** "Loads & analysis", right after the card `href="apps/midas-continuous-beam/index.html"`.
- **Before:** no link. **After:** `<a class="card" href="apps/midas-model-inspector/index.html" target="_blank"><div class="name">MIDAS Civil NX API: Model Inspector</div>…` with Needs / Read-only items; tags "MIDAS Civil NX API", "Utility". Relative link.
- **Formulas, factors, units, code references:** none. **Saved data:** none. **How verified:** see the PR.

## 2026-11-19 — PR: claude/archive-old-steel-app (PR #1647: https://github.com/mlococo88/All-Structural/pull/1647) (SBDA) — Steel Bridge Design cards   [navigation only]
- **Where:** `tools.html`, `<section><h2>Steel Bridge Design</h2>`.
- **Before:** card 1 `href="Steel%20Bridge%20Design.html"` "Steel Bridge Design (GirderDetail)"; card 2 `href="apps/steel-bridge/index.html"` "Steel Bridge Design (new, in development)" with "So far: …" and "Not for design use yet: use the card above."
- **After:** card 1 `href="apps/steel-bridge/index.html"` "Steel Bridge Design" ("Steel girder bridge design (one engine, worked steps for every value)."); card 2 `href="archive/Steel%20Bridge%20Design%20(archived%202026-11-19).html"` "Archived: old Steel Bridge Design (GirderDetail)", tag "Archived", text: archived 2026-11-19, not maintained, results may differ (lacks the 2026-11 fixes), kept to open old saved projects.
- **Why:** engineer decision 2026-11-19 (archive the old single-file app). **Check case:** both cards open their pages from file:// (Playwright, no console errors).

## 2026-11-28 — PR: claude/ps-switch-over (PS Bridge switch-over) — Bridge suite: one Prestressed Bridge Design card, the new app   [display only]
- **Before:** two cards: "Prestressed Bridge Design (PS-Girder)" → `Prestressed%20Bridge%20Design.html`, and "Prestressed Bridge Design (new, in development)" → `apps/ps-bridge/index.html` with "So far: …" and "Not for design use yet: use the card above."
- **After:** one card "Prestressed Bridge Design (PS-Girder)" → `apps/ps-bridge/index.html`, its description (girders × spans, the result tabs, worked steps, Report, Drawings, 3D; the old app's designs offered for import; formerly psbeam.html and Prestressed Bridge Design.html, both opening this app), tags AASHTO LRFD 10th, AASHTO MBE.

## 2026-12-01 — PR: claude/ps-unlink-links (PSLINK) — Bridge suite card: the name no longer carries the old app's name   [display only]
- **Why:** engineer, 2026-12-01: "The ps girder app is totally obsolete at this point so I don't want to further develop it and want to remove links to it." (the old single-file PS app, PS-Beam / PS-Girder, and ST-Girder). Display and navigation only; no key, saved-data format, payload, hand-off id or computed result changed (CLAUDE.md §4 and §5 do not apply).
- **Where:** Bridge suite section, anchor `<a class="card" href="apps/ps-bridge/index.html"`.
- **Before:** `<div class="name">Prestressed Bridge Design (PS-Girder)</div>` **After:** `<div class="name">Prestressed Bridge Design</div>`. The link already opened `apps/ps-bridge/index.html` directly. The description's sentence on the old file names (both now open this app) is kept, for engineers looking for an old bookmark.
- **Check case:** open tools.html: the card reads "Prestressed Bridge Design" and opens apps/ps-bridge/index.html.
- **How verified:** `tests/engine/psbridge-switchover.test.mjs` (its card assertion updated to the new name).

## 2026-12-22 — ECUP: "Open engineer checks" brought in step with ENGINEER_CHECKS.md   [display only]
- **Removed (settled; what settled each is in ENGINEER_CHECKS.md, "Settled and removed 2026-12-22"):** Gusset "LFR unknown-origin rivets 23.8 ksi" (engineer 2026-11-10: 25.0 ksi, #1361), "bolt slip required by the MBE?" (#1357) and C14.7-1; Bridge suite "exterior-girder b_eff/DL and fatigue DFs; Service II rating" (results of the obsolete ST-Girder and PS-Beam).
- **Reworded:** Gusset check A8 to the FHWA-IF-09-014 values that are left; the "Decisions" line now also points to the logs under `pending/`.
- **Kept:** the Concrete Beam ASD entry, because it holds the link to `Concrete Beam ASD.html#old`.
- **How verified:** `node tests/check-syntax.mjs`; `git diff` shows list items only.

## 2026-12-22 — PR: claude/tools-hss-card-1222 (THSS) — the "HSS Beam Design" card is removed; HSS is named on the Steel Beam Design card   [navigation only]
- **Why (engineer, 2026-12-22):** the two cards open the same app and look like two apps ("It's a little bit confusing … Get rid of that"). The card was added 2026-11-13 (SBHSS, above).
- **Where:** `tools.html`, the section with `<div class="name">Steel Beam Design</div>`.
- **Before:** two cards. (1) `<div class="desc">Multi-span steel beam analysis and design, composite, torsion, batch.</div>` (2) `<a class="card" href="Steel%20Beam%20Design%20-%20AISC%2015th.html#hss" target="_blank"><div class="name">HSS Beam Design</div><div class="desc">Rectangular, square and round HSS: flexure, shear, compression, tension, torsion and interaction (beam, member check and batch). Part of Steel Beam Design: opens it with an HSS section for a new project; a project already open is kept.</div><span class="tag">AISC 360-16</span></a>`
- **After:** card (2) deleted; card (1) `<div class="desc">Multi-span steel beam analysis and design, composite or non-composite: W, S, HP, M, channel, and HSS (rectangular, square, round) and pipe sections; member check, torsion, batch.</div>`
- **Not changed:** `Steel Beam Design - AISC 15th.html`. Its `#hss` address still starts an HSS beam, so a bookmark of the old card keeps working. No calculation, key or saved format is touched.
- **How to start an HSS beam now:** Steel Beam Design → Section & Material → Shape family → HSS.
- **How verified:** `tests/smoke/home-projects.mjs`, `tests/smoke/home-sync.mjs`, `tests/check-syntax.mjs`; the page shows one Steel Beam card and no link with `#hss`.

## 2026-12-25 — PR: claude/left-right-center — new "Games" section with a Left Right Center card   [navigation only]
- **Why (engineer, 2026-12-25):** add the Left Right Center dice game to this repo and reach it from the splash page.
- **Where:** `tools.html`, a new last `<section>` just before `<p class="note">Fix history for each tool`.
- **Before:** no Games section. **After:** `<section><h2>Games</h2>` with one card, `href="apps/left-right-center/index.html"`, tag "Game".
- **Check case:** open tools.html: the last section is Games, and its card opens the game.

## 2026-12-25 — PR: claude/family-tree — new "Family" section with a Family Tree card   [navigation only]
- **Why (engineer, 2026-12-25):** put the family tree site in this repo and reach it from the splash page.
- **Where:** `tools.html`, a new last `<section>` after Games, just before `<p class="note">Fix history for each tool`.
- **Before:** no Family section. **After:** `<section><h2>Family</h2>` with one card, `href="apps/family-tree/index.html"`, tag "Family".
- **Check case:** open tools.html: the last section is Family, and its card opens the tree.

## 2026-12-25 — PR: claude/family-tree-kin — Family Tree card: description names brothers, sisters and cousins   [display only]
- **Before:** "seven generations: tap a name for its story" **After:** "seven generations with brothers, sisters and cousins: tap a name for its story".

## 2026-12-28 — PR: claude/tools-compact-index (SPLA) — new layout: compact index, recent projects, a pending log for each tool   [display and navigation only; no calculation, key or saved format]
- **Why (engineer, 2026-12-28):** "I want to rethink this splash page layout. I don't really like the way it looks." Of three mockups: "I like option a, I like the recent projects list. The open items list should just be hidden by default. Also is it really needed with pending logs being maintained, maybe we can add an option to view the pending log for each app."
- **Where:** `tools.html`, the whole page body and its styles; anchors `<header class="sign">`, `<div class="rec" id="recent">`, `<main>`, `<dialog id="plog">`, and in the scripts `SPLA (2026-12-28)`.
- **Before:** title, filter, Saved projects panel, the "Open engineer checks" list (always open, two screens), 13 groups of cards with a description and tags each (page 6,465 px high at 1400 px wide; 10,570 px at phone width).
- **After:**
  - **Header** like a highway sign: title, filter (`#q`), button **Pending logs**.
  - **Recent projects** (`#recent`): the four projects saved or opened last, over all apps of `shared/project-registry.js`. Time = the later of the list's own saved time and the last Save / Open noted by the project bar (`bridgeSuite.v1.projectsUI.<tool>.start`, read only). A click opens the app, as in the panel. An app that records neither has its projects only in the panel; today only Shallow Foundation Design has the second one.
  - **All saved projects** (`#spAll`) opens the Saved projects panel (`#projects`, its script and `tools.html#projects` unchanged).
  - **28 tools in 6 groups** as rows: name, one short line, and a log button. The filter also looks in the group name and in search words kept from the old descriptions and tags (`data-k`).
  - **Pending log window** (`#plog`): from the row's button, or the header button for the list of all tools and "Items for all tools" (`PENDING.md`). The text is read when asked for: from the website, the file beside the page; from a double-clicked copy (`file://`), the current file on GitHub's main branch, which needs internet (without it, a message and a link). Shown by a small Markdown reader (`md()`), which escapes everything first.
  - **Footer:** Family Tree, Left Right Center, the archived Steel Bridge app.
- **Removed:** the "Open engineer checks" list. Its items were a copy of `ENGINEER_CHECKS.md`; every open item of that file (A, B, C) is moved in full to the pending log of its tool, section "Engineer checks and decisions", with its number (A1, B4, GPR-H1, …), and the suite-wide ones to `PENDING.md`. `ENGINEER_CHECKS.md` keeps the background and the "Settled" table. Also removed: the card Rebar Development & Splices (it only opened a tab of the Concrete Beam Design Suite; "rebar" in the filter finds the suite; `Concrete Beam Capacity.html#dev` still opens the tab), and the long card descriptions.
- **Typeface:** Overpass, `fonts/overpass-latin.woff2` (package @fontsource-variable/overpass 5.3.1, SIL Open Font License, `fonts/overpass-OFL.txt`). A file of the repository, so no request to another site and the same look without internet; if it is missing the page falls back to Segoe UI.
- **Saved data (CLAUDE.md §5):** read only, no new key.
- **Governing provision:** none.
- **Check case:** open tools.html, press the log button beside Base Plate & Anchor Designer: its log opens at "Questions for the engineer". Type "rebar" in the filter: only Concrete Beam Design Suite is left.
- **How verified:** `tests/smoke/home-page.mjs` (new), `home-projects.mjs`, `home-sync.mjs`; `node tests/engine/run.mjs psbridge-switchover project-registry github-sync projects`; `node tests/check-syntax.mjs tools.html`; screenshots at 1280 and 390 px, light and dark, looked at.
- **Test changed:** `tests/engine/psbridge-switchover.test.mjs` looked for the card between two section headings that are gone; it now looks at the tool's own row (same check).
- **Other copies:** none.

## 2026-12-28 — PR: claude/home-recent-names — Recent projects: the app's short name   [display only]
- **Where:** `tools.html`, the saved-projects script, before `function recent(){`: new `rows_` and `appName(n)`; the card uses `esc(appName(r.e.name))`.
- **Before:** `esc(r.e.name.replace(/ \(.*\)$/,''))`: "Suspension Bridge Deflection Theory, Dec 22" wrapped to a second line. **After:** the name as on the app's row of the page ("Suspension Bridge, Dec 22").
- **Check case:** a saved suspension bridge project shows "Suspension Bridge" under its name.
- **How verified:** `tests/smoke/home-page.mjs` (extended; it also waits for the panel to open before reading the button's state).

## 2026-12-30 — PR #2303: https://github.com/mlococo88/All-Structural/pull/2303 — GRS-IBS Abutment Design: card for the new app   [navigation only]
- **Where:** `tools.html`, section "Foundations and walls", after the Abutment Calculator row (anchor `data-log="abutment_calculator"`).
- **Before:** no row. **After:** a row like the others: link `apps/grs-ibs/index.html`, name "GRS-IBS Abutment Design", hint "Reinforced soil, in development", log button `data-log="grs-ibs"`, search words "GRS IBS geosynthetic reinforced soil …".
- **Check case:** type "geosynthetic" in the filter: only this tool is left. Its log button opens `pending/grs-ibs.md`.
- **How verified:** `tests/smoke/home-page.mjs`, `tests/smoke/home-projects.mjs --tool grsibs`.

## 2026-12-31 — PR #2312: https://github.com/mlococo88/All-Structural/pull/2312 — Sheet Pile Wall Design and Soldier Pile Wall Design: cards for the new apps   [navigation only]
- **Where:** `tools.html`, section "Foundations and walls", after the Retaining Wall Designer row (anchor `data-log="Retaining Wall Designer"`).
- **Before:** no rows. **After:** two rows like the others: links `apps/sheet-pile-wall/index.html` and `apps/soldier-pile-wall/index.html`, log buttons `data-log="sheet-pile-wall"` and `data-log="soldier-pile-wall"`, search words "shoring", "tieback", "waler", "deadman" and others.
- **Check case:** type "waler" in the filter: only these two tools are left.
- **How verified:** `tests/smoke/home-page.mjs`, `tests/smoke/home-projects.mjs --tool shsheet,shsoldier`.

## 2026-12-31 — PR #2313: https://github.com/mlococo88/All-Structural/pull/2313 — Steel Connection Design: card for the new app   [navigation only]
- **Where:** `tools.html`, section "Members and connections", after the Steel Beam Design row (anchor `data-log="Steel Beam Design - AISC 15th"`).
- **Before:** no row. **After:** a row like the others: link `apps/steel-connection/index.html`, name "Steel Connection Design", hint "Shear and moment, in development", log button `data-log="steel-connection"`, search words "shear tab", "double angle", "end plate" and others.
- **Check case:** type "doubler" in the filter: only this tool is left. Its log button opens `pending/steel-connection.md`.
- **How verified:** `tests/smoke/home-page.mjs`, `tests/smoke/home-projects.mjs --tool stconn`.

## 2026-12-31 — PR: claude/upbeat-keller-whft5i — Pile Designer: card opens the folder app (PDFA)   [navigation only]
- **Where:** `tools.html`, the Pile Designer row. **Before:** `href="Pile%20Designer.html"`, `data-log="Pile Designer"`. **After:** `href="apps/pile-designer/index.html"`, `data-log="pile-designer"`.
- **Check case:** the card opens the app; its log button opens `pending/pile-designer.md`. **How verified:** `tests/smoke/home-page.mjs`.

## 2026-12-31 — [#2325](https://github.com/mlococo88/All-Structural/pull/2325) — MSE Wall Design: card for the new app   [navigation only]
- **Where:** `tools.html`, section "Foundations and walls", after the Soldier Pile Wall Design row (anchor `data-log="soldier-pile-wall"`).
- **Before:** no row. **After:** a row like the others: link `apps/mse-wall/index.html`, name "MSE Wall Design", hint "Strips and geogrids, in development", log button `data-log="mse-wall"`, search words "mechanically stabilized earth", "geogrid", "modular block" and others.
- **Check case:** type "geotextile" in the filter: only this tool is left. Its log button opens `pending/mse-wall.md`.
- **How verified:** `tests/smoke/home-page.mjs`, `tests/smoke/home-projects.mjs --tool msewall`.

## 2027-01-01 — [#2335](https://github.com/mlococo88/All-Structural/pull/2335) — Drilled Shaft Design: card for the new app   [navigation only]
- **Where:** `tools.html`, section "Foundations and walls", after the Pile Designer row (anchor `data-log="pile-designer"`).
- **Before:** no row. **After:** a row like the others: link `apps/drilled-shaft/index.html`, name "Drilled Shaft Design", hint "Axial, lateral and concrete, in development", log button `data-log="drilled-shaft"`, search words "caisson", "bored pile", "rock socket" and others.
- **Check case:** type "caisson" in the filter: this tool is left. Its log button opens `pending/drilled-shaft.md`.
- **How verified:** `tests/smoke/home-page.mjs`, `tests/smoke/home-projects.mjs --tool dshaft`.

## 2027-01-01 — [#2336](https://github.com/mlococo88/All-Structural/pull/2336) — Concrete Column Design: card for the new app   [navigation only]
- **Where:** `tools.html`, after the Concrete Beam Design row (`href="Concrete%20Beam%20Capacity.html"`).
- **Before:** no row. **After:** a row like the others: link `apps/concrete-column/index.html`, name "Concrete Column Design", hint "ACI or AASHTO, in development", log button `data-log="concrete-column"`, search words "column", "pier", "interaction diagram", "biaxial" and others.
- **Check case:** type "interaction" in the filter: this tool is listed. Its log button opens `pending/concrete-column.md`.

## 2027-01-02 — [#2338](https://github.com/mlococo88/All-Structural/pull/2338) — Components and Cladding Wind: card for the new app   [navigation only]
- **Where:** `tools.html`, section "Loads and analysis", after the ASCE 7-16 Load Generator row (anchor `data-log="ASCE7-16 Load Generator"`).
- **Before:** no row. **After:** a row like the others: link `apps/cc-wind/index.html`, name "Components and Cladding Wind", hint "Fins, walls, roofs, in development", log button `data-log="cc-wind"`, search words "fin", "sunshade", "curtain wall", "parapet" and others.
- **Check case:** type "sunshade" in the filter: this tool is left. Its log button opens `pending/cc-wind.md`.
- **How verified:** `tests/smoke/home-page.mjs`, `tests/smoke/home-projects.mjs --tool ccwind`.
