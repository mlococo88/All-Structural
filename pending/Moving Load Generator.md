# Pending: Moving Load Generator

Open items, decisions for the engineer and notes from other chats for `Moving Load Generator.html`. Rules and format: [README.md](README.md).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/engine/mlg-published.test.mjs` (Caltrans BDM 4.7 Table 4.7.2, HL-93 simple spans 30 and 100 ft, match) and `tests/engine/mlg-published-nhi.test.mjs` (FHWA-NHI-15-047 4.4.3.1, two 100 ft continuous spans, match). Reopen when a source is added; not compared (no usable local source): continuous negative moment / interior reaction with the 90 % two-truck case (3.6.1.3.1), E80 and the deflection envelope. The comparisons are recorded in the fix log and in each test's header.
- 2026-12-10, from the steel-bridge chat (OPOP, engineer's request: "make that standard across all my apps"): add output pop-out windows as Steel Bridge has them (`apps/steel-bridge/index.html`, anchor `OPOP (2026-12-10`; `fixlog/steel-bridge.md` OPOP; smoke `tests/smoke/steel-bridge-popout.mjs`): a small arrow (↗) beside each output tab name opens that tab in a new results-only window (`?popout=<tab>`; any number of windows, movable to another screen). The window hides the inputs, reads the project the main window autosaves, never writes to localStorage (a read-only storage wrapper; no autosave, saved-project list, UI key, hand-off or cloud sync writes), and follows input changes in the main window by `storage` events (debounced), recalculating its tab. A tool with no separate output tabs: one arrow for its results area. Display only: no result changes (CLAUDE.md §5: no new keys). Consider a shared helper in `shared/` if several tools take it (CLAUDE.md §3).
