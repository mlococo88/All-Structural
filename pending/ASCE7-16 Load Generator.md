# Pending: ASCE 7-16 Load Generator

Open items, decisions for the engineer and notes from other chats for `ASCE7-16 Load Generator.html`. Rules and format: [README.md](README.md).

## Engineer checks and decisions (moved from ENGINEER_CHECKS.md, 2026-12-28)

The tool runs as described until answered; "rec" is the recommendation it follows. Some may have been settled since by a later fix: check the fix log first.

- Printed 7.6.1 / Fig. 7.6-1 minimum l_u for unbalanced snow (rec 25 ft)
- 780 CMR amendments to hurricane-prone / debris rules
- 7.7.2 windward drift reading.

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->

- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/engine/asce7-published.test.mjs` (three published examples, all match: wind q_z, snow drift, a low-seismic ELF case). Reopen when a source is added; not compared: MWFRS C_p / G / GC_pi, C&C, Ch. 29, unbalanced snow and the multi-level distribution examples. **The local `ASCE 7-16.pdf` has no extractable text:** the file is cut off at 12,615,680 bytes with no trailer or cross-reference table, so no page opens (poppler, pypdf, PyMuPDF). Re-save or re-copy the complete PDF into the references to reopen this item and pin the commentary examples. The comparisons are recorded in the fix log and in each test's header.
