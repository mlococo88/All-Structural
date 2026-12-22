# Pending: MIDAS MCT generator (index)

Open items, decisions for the engineer and notes from other chats for `index.html`. Rules and format: [README.md](README.md).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-10, from the steel-bridge chat (OPOP, engineer's request: "make that standard across all my apps"): add output pop-out windows as Steel Bridge has them (`apps/steel-bridge/index.html`, anchor `OPOP (2026-12-10`; `fixlog/steel-bridge.md` OPOP; smoke `tests/smoke/steel-bridge-popout.mjs`): a small arrow (↗) beside each output tab name opens that tab in a new results-only window (`?popout=<tab>`; any number of windows, movable to another screen). The window hides the inputs, reads the project the main window autosaves, never writes to localStorage (a read-only storage wrapper; no autosave, saved-project list, UI key, hand-off or cloud sync writes), and follows input changes in the main window by `storage` events (debounced), recalculating its tab. A tool with no separate output tabs: one arrow for its results area. Display only: no result changes (CLAUDE.md §5: no new keys). Consider a shared helper in `shared/` if several tools take it (CLAUDE.md §3).
- 2026-12-12, from the MIDAS Beam add-in chat (checking its vehicle list against this tool at 226e3cf): **Harsco TS-30 surge car weight.** The vehicle record `HARSCO-TS30` has axles 46.65 k + 56.35 k = **103.0 k**, but `gvwKips: 103.4`, the label and description "(103.4 k)", and the rating tonnage `'HARSCO-TS30': 51.7` (103.4 ÷ 2) use 103.4 k. The influence-line results use the axles; the rating in tons (RF × W) uses 51.7 t, 0.4 % above 51.5 t (unconservative by that much if the axles are right). The same record is in `Stone Masonry Arch Load Rating.html` (`TS30`, tons 51.7, gvw 103.4). Question for the engineer: which is the source value, the axle loads or the 103.4 k weight? Then make the axles, gvw, label and tonnage agree (in both tools).
