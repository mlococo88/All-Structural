# Pending: Concrete Beam Capacity

Open items, decisions for the engineer and notes from other chats for `Concrete Beam Capacity.html`. Rules and format: [README.md](README.md).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: no published example is local; the hand-check regression tests already pinned are `tests/engine/cbc-loads.test.mjs`, `cbc-lineloads.test.mjs`, `cbc-deflection.test.mjs`, the smokes `tests/smoke/cbc-*.mjs` (including `cbc-asd-mbe4.mjs` for the ASD Beam Calcs tab) and the rebar smokes `rebar-big-hook.mjs`, `rebar-comp-lap.mjs`. Reopen when a source is added; not compared (no local copy): ACI SP-17 / MNL-17 or PCA Notes examples (the local ACI 318-19 has no worked examples), and the Mathalino WSD examples for the ASD tab (the item moved here from Concrete Beam ASD). The comparisons are recorded in the fix log and in each test's header.
- 2026-12-10, from the steel-bridge chat (OPOP, engineer's request: "make that standard across all my apps"): add output pop-out windows as Steel Bridge has them (`apps/steel-bridge/index.html`, anchor `OPOP (2026-12-10`; `fixlog/steel-bridge.md` OPOP; smoke `tests/smoke/steel-bridge-popout.mjs`): a small arrow (↗) beside each output tab name opens that tab in a new results-only window (`?popout=<tab>`; any number of windows, movable to another screen). The window hides the inputs, reads the project the main window autosaves, never writes to localStorage (a read-only storage wrapper; no autosave, saved-project list, UI key, hand-off or cloud sync writes), and follows input changes in the main window by `storage` events (debounced), recalculating its tab. A tool with no separate output tabs: one arrow for its results area. Display only: no result changes (CLAUDE.md §5: no new keys). Consider a shared helper in `shared/` if several tools take it (CLAUDE.md §3).
