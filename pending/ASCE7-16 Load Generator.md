# Pending: ASCE 7-16 Load Generator

Open items, decisions for the engineer and notes from other chats for `ASCE7-16 Load Generator.html`. Rules and format: [README.md](README.md).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->

- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/engine/asce7-published.test.mjs` (three published examples, all match: wind q_z, snow drift, a low-seismic ELF case). Reopen when a source is added; not compared: MWFRS C_p / G / GC_pi, C&C, Ch. 29, unbalanced snow and the multi-level distribution examples. **The local `ASCE 7-16.pdf` has no extractable text:** the file is cut off at 12,615,680 bytes with no trailer or cross-reference table, so no page opens (poppler, pypdf, PyMuPDF). Re-save or re-copy the complete PDF into the references to reopen this item and pin the commentary examples. The comparisons are recorded in the fix log and in each test's header.
- 2026-12-23, from the abutment calculator chat: a results pop-out window (`shared/popout.js`) still shows the page header, the tab bar and, where the tool has one, the summary column around the tab (display only). On the abutment the engineer asked to see only the tab (fix log OPOP2 of `abutment_calculator`). Question for the engineer: the same here? Suggested: add those parts to the `hide` list of `SharedPopout.init`, with a way back for links to other tabs.
