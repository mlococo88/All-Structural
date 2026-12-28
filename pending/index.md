# Pending: MIDAS MCT generator (index)

Open items, decisions for the engineer and notes from other chats for `index.html`. Rules and format: [README.md](README.md).

## To check in past work (engineer)

- 2026-12-22: composite sections in continuous spans keep the old moment capacity until their staged moments are entered; then M_n is limited to 1.3·R_h·M_y (#2126). FHWA example: 7,535 → 6,080 kip-ft. The zone shows a warning until then.

## Engineer checks and decisions (moved from ENGINEER_CHECKS.md, 2026-12-28)

The tool runs as described until answered; "rec" is the recommendation it follows. Some may have been settled since by a later fix: check the fix log first.

- **B11, result changed in the 2026-10-12 sweep, please review** (#135): Rolled-shape capacity from AASHTO App. A6/6.10.8 when plates and L_b are entered (old zones keep Fy·Zx with a red warning); composite D_p/D_t reduction; Service II/III LL scaled by g(1+IM); MBE permit γLL table.
- **B17, result changed in the 2026-10-12 sweep, please review** (#166): CIP slab DFs (per 1-ft strip) are now refused by index, PS-Beam, ST-Girder and Steel Bridge (they were applied as girder DFs).
- Staged section moduli for Service II/III (rec yes)
- HL-93 variable axle / 90 % two-truck case (rec yes)
- MBE permit table values and special permits
- GFS lane-load placement
- Bolted two-girder φs 0.85
- AREMA printed checks
- φs on shear
- Service III 0.6/0.3 ksi caps (rec yes)
- Drop index from HANDOFF §4.4 superReactions (rec).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-10, from the steel-bridge chat (OPOP, engineer's request: "make that standard across all my apps"): add output pop-out windows as Steel Bridge has them (`apps/steel-bridge/index.html`, anchor `OPOP (2026-12-10`; `fixlog/steel-bridge.md` OPOP; smoke `tests/smoke/steel-bridge-popout.mjs`): a small arrow (↗) beside each output tab name opens that tab in a new results-only window (`?popout=<tab>`; any number of windows, movable to another screen). The window hides the inputs, reads the project the main window autosaves, never writes to localStorage (a read-only storage wrapper; no autosave, saved-project list, UI key, hand-off or cloud sync writes), and follows input changes in the main window by `storage` events (debounced), recalculating its tab. A tool with no separate output tabs: one arrow for its results area. Display only: no result changes (CLAUDE.md §5: no new keys). Consider a shared helper in `shared/` if several tools take it (CLAUDE.md §3).
- 2026-12-12, from the MIDAS Beam add-in chat (checking its vehicle list against this tool at 226e3cf): **Harsco TS-30 surge car weight.** The vehicle record `HARSCO-TS30` has axles 46.65 k + 56.35 k = **103.0 k**, but `gvwKips: 103.4`, the label and description "(103.4 k)", and the rating tonnage `'HARSCO-TS30': 51.7` (103.4 ÷ 2) use 103.4 k. The influence-line results use the axles; the rating in tons (RF × W) uses 51.7 t, 0.4 % above 51.5 t (unconservative by that much if the axles are right). The same record is in `Stone Masonry Arch Load Rating.html` (`TS30`, tons 51.7, gvw 103.4). Question for the engineer: which is the source value, the axle loads or the 103.4 k weight? Then make the axles, gvw, label and tonnage agree (in both tools).
- 2026-12-22, from the steel-bridge chat (**every tool opened from `file://`; saved data, for the engineer**): in Chromium 158 on Linux (headless, the test container; also seen once in GitHub CI, `tests/smoke/lib-seed-once.mjs`, "2 of 3"), a page opened from `file://` sometimes starts with an EMPTY localStorage: 20 to 48 % of reloads in the trials, both in the headless shell and in full Chromium, private and on-disk profiles; never over `http://` (0 of 40). The next load usually has the data again.
  - What was measured: the saved values are not overwritten. A value written during such an empty session did not replace the saved one (11 of 12 trials read the saved value again; in the other one, 6 loads in a row were empty), and was itself never seen again: work autosaved during that session would be lost.
  - Not known: whether Chrome or Edge on Windows does it (not tested here). Sign to look for: a tool opens as new, without the last project, and is normal again after a refresh.
  - Possible fix if it is seen (a shared-file change, §3, §5): at start, when storage is empty but the page was used before (a marker outside localStorage, e.g. IndexedDB or the sync folder), show a banner "saved data not loaded: refresh" and hold the autosave.
