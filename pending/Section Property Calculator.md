# Pending: Section Property Calculator

Open items, decisions for the engineer and notes from other chats for `Section Property Calculator.html`. Rules and format: [README.md](README.md).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->

- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/engine/spc-aisc-verify.test.mjs` (AISC Shapes Database v16.0 tabulated properties) and `tests/engine/spc-published.test.mjs` (AISC Design Examples V16.0 E.12 and F.14). Reopen when a source is added; not compared (none local): a textbook composite / transformed-section example. The comparisons are recorded in the fix log and in each test's header.
- 2026-12-23, from the abutment calculator chat: a results pop-out window (`shared/popout.js`) still shows the page header, the tab bar and, where the tool has one, the summary column around the tab (display only). On the abutment the engineer asked to see only the tab (fix log OPOP2 of `abutment_calculator`). Question for the engineer: the same here? Suggested: add those parts to the `hide` list of `SharedPopout.init`, with a way back for links to other tabs.
