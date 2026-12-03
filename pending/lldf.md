# Pending: LL & DL Distribution

Open items, decisions for the engineer and notes from other chats for `lldf.html`. Rules and format: [README.md](README.md).

## Open (2026-12-03)

- MassDOT Case II (truck on the sidewalk) is shown but not folded into the design factors.
- The steel and PS apps apply the pile cap to every beam.
- The overhang soffit concrete is not in DC1 (MassDOT 3.5.3.3).

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-03, from the Steel Bridge chat (sb-massdot-loads): **[CALC]** MassDOT "two adjacent beams" dead-load distribution (lldf F6, GirderDetail XS7; ENGINEER_CHECKS GD14): a load outside the exterior beam gives the first interior beam a negative share (relief) −P·a/S. The engineer decided on 2026-12-03 to ignore the relief: negative shares set to zero (conservative); the exterior beam keeps P(1 + a/S). The Steel Bridge app (apps/steel-bridge/engine/loads.js `two`) now does this; GD14 says the decision applies to both tools, so lldf.html should do the same. Suggested fix: in lldf.html's two-adjacent-beams distribution, take the first interior beam's share as 0 where the lever rule gives −P·a/S, with a §4 callout (check case: 5 beams at 8 ft, 3 ft overhang, 0.50 klf at 1.0 ft from the deck edge: exterior 0.625 klf, first interior −0.125 → 0 klf).
