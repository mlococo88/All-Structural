# Pending: Bridge Substructure Loading

Open items, decisions for the engineer and notes from other chats for `Bridge Substructure Loading.html`. Rules and format: [README.md](README.md).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->

- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/smoke/bsl-published.mjs` (FHWA-NHI-04-043, prestressed example Design Step 7.2.1 intermediate pier loads; the matches and the explained differences are in fix log SLPUB). Reopen when a source is added; not compared (no usable local copy): the steel example's pier, FHWA-NHI-04-041 Design Step 8. The local FHWA steel PDF (111 pp.) has no usable text layer. The comparisons are recorded in the fix log and in each test's header.
- 2026-12-23, from the abutment calculator chat: a results pop-out window (`shared/popout.js`) still shows the page header, the tab bar and, where the tool has one, the summary column around the tab (display only). On the abutment the engineer asked to see only the tab (fix log OPOP2 of `abutment_calculator`). Question for the engineer: the same here? Suggested: add those parts to the `hide` list of `SharedPopout.init`, with a way back for links to other tabs.
