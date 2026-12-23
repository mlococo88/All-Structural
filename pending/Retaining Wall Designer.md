# Pending: Retaining Wall Designer

Open items, decisions for the engineer and notes from other chats for `Retaining Wall Designer.html`. Rules and format: [README.md](README.md).

## Open

- 2026-12-23, GRAVV, for the engineer: **gravity wall, AASHTO Strength I (min): factor on the vertical part of the earth thrust, 0.90 (now) or 1.50?** The tool uses 0.90, as decided for the cantilever wall (RWBK, 2026-11-07). The published gravity example (Rischio, AASHTO 10th Ed.) and FHWA HI-98-032 §11.4 use 1.50, the factor of the horizontal part. It matters more for a gravity wall with Coulomb pressure: on the published 4 m wall, sliding capacity / demand is 0.868 with 0.90 and 0.919 with 1.50. Where: `apps/retaining-wall/gravity.js`, `S.Fn`, `EHv`. Fix log GRAVV.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-13, engineer decision (X-4, blocked verification items closed; applied to this log 2026-12-22): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/smoke/retaining-wall-published.mjs` (FHWA HI-98-032 §11.4 geotechnical checks; matches and explained differences in fix log RWVER). Reopen when a source is added; not compared (none local): a structural ACI 318 wall example (StructurePoint, Tekla Tedds: links in the fix log, 2026-12-22), and settlement (not in the tool).
