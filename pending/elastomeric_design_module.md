# Pending: Elastomeric / Bearing Assembly Design

Open items, decisions for the engineer and notes from other chats for `elastomeric_design_module.html`. Rules and format: [README.md](README.md).

## Questions for the engineer

Asked 2026-12-22. Engineer, 2026-12-22: "add the questions to the pending log for each and we will address later". The tool runs as described until answered.

1. **[CALC] An input for the segment's permanent load, so that the tool also computes the longitudinal seismic force at a fixed line?** AASHTO LRFD 10th Ed. 3.10.9.2: longitudinally, the fixed bearings carry the whole segment. The tool computes the transverse force only; the longitudinal one is entered by hand. Recommended: yes, as an optional input. Bridge Substructure Loading already computes it (Z1F).

## To check in past work (engineer)

- 2026-12-22: Anchor bolts at a fixed bearing sized **longitudinally** with this tool's seismic connection force may be low: the note said until 2026-12-22 that the force applies in either horizontal direction, but it is the transverse force. In the example, 11.76 kip per bearing against 23.52 kip longitudinally (fix log EDEQ).

## Engineer checks and decisions (moved from ENGINEER_CHECKS.md, 2026-12-28)

The tool runs as described until answered; "rec" is the recommendation it follows. Some may have been settled since by a later fix: check the fix log first.

- 14.7.6.3.2/14.7.6.3.5 printed check
- Plain-pad rotation form
- MassDOT 0.03 rad / 4.75 limits
- Anchorage basis
- Review 2026-11-07 decisions (pending): H1 Method A / plain H_bu and PAD G use the highest durometer G; abutment G echo kept as specified G (fixlog H1); H3 Method A stability "total thickness" = h_rt + (n + 1)h_s (default pad 0.875 → 1.084 FAIL). M5: minimum laminate as pass/fail without a D/C. M3: compressive deflection by the linear Eq. C14.7.5.3.6-1 (plain 1×5 pads then fail 0.09 h_ri), Method B limits 0 = report only, a_cr 0.35. M2: with "bonded external plates" ticked the 14.7.5.4 restraint test still runs (conservative); construction case not modelled. LOW: P_min in the Girder Run scaled by each girder's P_DL (L3); low-temperature multiplier sent as PAD.Gmult only — the abutment does not apply it yet (L11); slip check H not multiplied.

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->

- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/smoke/edm-published.mjs` (FHWA-NHI-15-058 examples (A) and (B), fix log EDPUB). Reopen when a source is added; not compared (no local copy): CDOT BDM Example 2. The comparisons are recorded in the fix log and in each test's header.
