# Pending: Spread Footing

Open items, decisions for the engineer and notes from other chats for `Spread Footing.html`. Rules and format: [README.md](README.md).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-13, engineer decision (X-4, blocked verification items closed; applied to this log 2026-12-22): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/engine/spread-footing-published.test.mjs` (FHWA GEC 6 Example 1 and C-1, FHWA HI-98-032 §8.5; matches and explained differences in fix log SFVER). Reopen when a source is added; not compared (none local): the structural ACI 318 footing examples (candidates in the fix log, 2026-12-22).
- 2026-12-23, from the abutment calculator chat: a results pop-out window (`shared/popout.js`) still shows the page header, the tab bar and, where the tool has one, the summary column around the tab (display only). On the abutment the engineer asked to see only the tab (fix log OPOP2 of `abutment_calculator`). Question for the engineer: the same here? Suggested: add those parts to the `hide` list of `SharedPopout.init`, with a way back for links to other tabs.
