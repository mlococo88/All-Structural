# Pending: LL & DL Distribution

Open items, decisions for the engineer and notes from other chats for `lldf.html`. Rules and format: [README.md](README.md).

## Engineer checks and decisions (moved from ENGINEER_CHECKS.md, 2026-12-28)

The tool runs as described until answered; "rec" is the recommendation it follows. Some may have been settled since by a later fix: check the fix log first.

- **B8, result changed in the 2026-10-12 sweep, please review** (#148, #160): Skew sent for moment = smallest skew (absolute) (0 if adjacent supports differ > 10°); shear uses the largest. LL & DL now applies both from one hand-off.
- **B9, result changed in the 2026-10-12 sweep, please review** (#160): Concrete girders: n = E_c,girder/E_c,deck from f′c (was 1); d_e no longer clamped at the upper bound.
- **B17, result changed in the 2026-10-12 sweep, please review** (#166): CIP slab DFs (per 1-ft strip) are now refused by index, PS-Beam, ST-Girder and Steel Bridge (they were applied as girder DFs).
- f′c defaults 8/4 ksi and w_c
- N_b = 3 exterior rule
- Negative-region K_g
- MassDOT "two adjacent beams" relief.

## Open (2026-12-03)

- MassDOT Case II (3.5.3.11), engineer 2026-12-03: kept shown only (Strength II), worked in the printed report since LLC2. Planned: a cross-tool PR sending g_II to the Steel and PS apps as its own Strength II factor (a new handoff field, §5 review; a Strength II Case II combination in each receiving app, §4).
  - Engineer 2026-12-08: the cross-tool g_II hand-off stays a **future update**.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-30, from the steel-bridge chat (SB64, engineer's request) **[CALC]**: **RIDOT 60/40 with a sidewalk over two or more girders.** lldf.html's `r64` does this for the sidewalk slab only: the barrier, railing, curb and fence on that side still give their 60% to the fascia beam alone. RIDOT BDM (April 2026) 3.3.1: 60% of the sidewalk, barrier, railing and sidewalk superimposed dead loads goes evenly to the beams carrying the sidewalk, 40% to the remaining interior beams. Engineer: "This would also apply to railing and barriers, if a sidewalk is in place to distribute the load." Consider the same here. The fix, the check case (0.45 klf barrier: G1, G2 0.135, G3–G5 0.060; before G1 0.270, G2–G5 0.045) and the note's wording: fixlog/steel-bridge.md SB64. Then `tests/engine/lldf-ridot.test.mjs` can compare the left railing with the Steel Bridge app again.
