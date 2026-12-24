# Pending: Steel Beam Design - AISC 15th

Open items, decisions for the engineer and notes from other chats for `Steel Beam Design - AISC 15th.html`. Rules and format: [README.md](README.md).

## Questions for the engineer

## To check in past work (engineer)

- 2026-12-22: batch rows with a thin round HSS and a blank L_x used L_bx as the member length for torsion and shear (#2131). Example, HSS20x0.250: φT_n 291.9 → 231.4 kip-ft. Reopen such batches and enter L_x.
- 2026-12-24 (SBR12): results that change when a saved project is opened again: compression with blank L_cy or L_cz (now the span: φP_n can drop a lot, e.g. W18X50, 30 ft: 534.9 → 69.8 kip); beams of two spans or more with live load (pattern check); snow deflection; calculated C_b with long L_b; composite beams (slab weight, spacing, studs at point loads, detailing). Reopen designs that relied on these.

## Open

- `tests/smoke/list-input.mjs`, part sbeam: set its `base` to the merge commit of SBR12 (its results changed on purpose).
- Not generated or evaluated, stated in the tool: partial live load within one span; §I3.2a(b) elastic composite strength (h/t_w above 3.76√(E/F_y): blocked); transverse stud spacing (§I8.2d); §J10.7.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
