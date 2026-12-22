# Pending: Retaining Wall Designer

Open items, decisions for the engineer and notes from other chats for `Retaining Wall Designer.html`. Rules and format: [README.md](README.md).

## Open

- 2026-12-22, GRAV, for the engineer: **confirm the basis for plain-concrete strength in AASHTO mode of the gravity wall.** AASHTO LRFD gives none for unreinforced mass concrete, so the tool uses ACI 318-19 Ch. 14 with φ = 0.60 and the AASHTO factored loads, extreme events included. Where: `apps/retaining-wall/gravity.js`, `PHI_PC`; stated in the tool under Assumptions. Fix log GRAV, decision 1.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-13, engineer decision (X-4, blocked verification items closed; applied to this log 2026-12-22): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/smoke/retaining-wall-published.mjs` (FHWA HI-98-032 §11.4 geotechnical checks; matches and explained differences in fix log RWVER). Reopen when a source is added; not compared (none local): a structural ACI 318 wall example (StructurePoint, Tekla Tedds: links in the fix log, 2026-12-22), and settlement (not in the tool).
