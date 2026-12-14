# Pending: Timber Beam Check

Open items, decisions for the engineer and notes from other chats for `Timber Beam Check.html`. Rules and format: [README.md](README.md).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: no published example is local (no NDS example on disk); the hand-check tests already pinned are `tests/engine/timber-aashto.test.mjs`, `timber-aashto-checks.test.mjs`, `timber-aashto-env.test.mjs`, `timber-aashto-loads.test.mjs` and the `tests/smoke/timber-*.mjs` smokes. Reopen when a source is added; not compared: an AWC / NDS 2018 sawn or glulam example (e.g. Dlubal 001587). The comparisons are recorded in the fix log and in each test's header.
- 2026-12-10, from the steel-bridge chat (OPOP, engineer's request: "make that standard across all my apps"): add output pop-out windows as Steel Bridge has them (`apps/steel-bridge/index.html`, anchor `OPOP (2026-12-10`; `fixlog/steel-bridge.md` OPOP; smoke `tests/smoke/steel-bridge-popout.mjs`): a small arrow (↗) beside each output tab name opens that tab in a new results-only window (`?popout=<tab>`; any number of windows, movable to another screen). The window hides the inputs, reads the project the main window autosaves, never writes to localStorage (a read-only storage wrapper; no autosave, saved-project list, UI key, hand-off or cloud sync writes), and follows input changes in the main window by `storage` events (debounced), recalculating its tab. A tool with no separate output tabs: one arrow for its results area. Display only: no result changes (CLAUDE.md §5: no new keys). Consider a shared helper in `shared/` if several tools take it (CLAUDE.md §3).
