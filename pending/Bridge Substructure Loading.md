# Pending: Bridge Substructure Loading

Open items, decisions for the engineer and notes from other chats for `Bridge Substructure Loading.html`. Rules and format: [README.md](README.md).

## Open

- **Substructure Loading:** 4.7.4.5 displacement amplification not implemented.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-03, from the abutment calculator chat: the abutment's SubLoads import (`subloads-abutment-v1`) now takes `loadCases.CE` (P, Vx, Vy per girder) and `loadCases.FR` (Vx, Vy; the case pushing toward the span, rise/fall reversed in the abutment's permutations). No change is needed on this side; two things to know. (1) The payload sends A_s but not the site class or the owner, so the abutment can't apply k_h0 = 1.2·A_s for Site Class A, B, B/C (11.6.5.2.1) from the import and the engineer selects it there. **[CALC]** for the receiver only. Suggested fix or question for the engineer: add `siteClass` (and the owner) to the abutment payload? (2) The abutment does not import the FR vertical P (couple) and applies FR at the bridge seat, as this tool does since SLFH. Suggested fix: none unless the engineer wants FR P carried.
- 2026-12-03, from the abutment calculator chat (ABCF2): the "Pull abutment" dialog's information row (from `shared/abutment-def.js`) is now "Height of BR and CE" and no longer says the calculator has no CE: the calculator takes CE at the bridge seat and its own BR couple. Display text only; nothing to change in SubLoads unless its own wording mentions the old row.
