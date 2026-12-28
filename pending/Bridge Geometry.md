# Pending: Bridge Geometry

Open items, decisions for the engineer and notes from other chats for `Bridge Geometry.html`. Rules and format: [README.md](README.md).

## Engineer checks and decisions (moved from ENGINEER_CHECKS.md, 2026-12-28)

The tool runs as described until answered; "rec" is the recommendation it follows. Some may have been settled since by a later fix: check the fix log first.

- **B8, result changed in the 2026-10-12 sweep, please review** (#148, #160): Skew sent for moment = smallest skew (absolute) (0 if adjacent supports differ > 10°); shear uses the largest. LL & DL now applies both from one hand-off.
- Chord vs radial skew
- Seat haunch method
- Curved vs chorded girders
- NAD83/WGS84 and a combined scale factor input.

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->

- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/engine/bgeo-published.test.mjs` (a textbook sag vertical curve and a circular curve, both match). Reopen when a source is added; not compared (no local source): a bridge-specific published example (skewed bearing lines, deck and seat elevations). The comparisons are recorded in the fix log and in each test's header.
