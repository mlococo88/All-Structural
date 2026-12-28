# Pending: Bridge Substructure Loading

Open items, decisions for the engineer and notes from other chats for `Bridge Substructure Loading.html`. Rules and format: [README.md](README.md).

## Engineer checks and decisions (moved from ENGINEER_CHECKS.md, 2026-12-28)

The tool runs as described until answered; "rec" is the recommendation it follows. Some may have been settled since by a later fix: check the fix log first.

- **B3, result changed in the 2026-10-12 sweep, please review** (#149): Seismic Zones 2–4: pier foundations use R/2 (Zone 2) or 1.0 (Zones 3–4), bearings R = 0.8 (AASHTO 3.10.9 / Table 3.10.7.1-2). Old Zone 2–4 projects get larger forces; a "Unit R" option restores the old numbers.
- **B4, result changed in the 2026-10-12 sweep, please review** (#147, #152, EEP): Extreme Event I γEH: per Table 3.4.1-1 of the 10th Ed. (EEP, 2026-10-20) the permanent loads, EH included, are 1.00 in Extreme Event I and II for new projects (mode "γp" now means the table value 1.00); a save that stores a fixed γEH keeps it as "agency policy". If a fixed value is not your policy, switch those projects to the table value. (Updated 2026-11-07: this line said γp 1.50/0.90.)
- 2026-11-07 review decisions to confirm:
  - no-water case enveloped with the design flood (DRY)
  - Several fixed bearing lines in a segment each take the full Zone 1 segment force (Z1F)
  - Skew correction on both sides of every support, exterior + first interior girders, K_g estimated from the girder shape (SKC)
  - Seismic regularity uses the longitudinal pier stiffness (SMA)
  - Service IV vertical wind kept at 0.020 ksf, 0.010 ksf per 3.8.2 as an option (VW4; less conservative)
  - E_c uses w_c of Table 3.5.1-1 (EC10)
  - Wind Z = average height of the top of the superstructure over the supports (WZ).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->

- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/smoke/bsl-published.mjs` (FHWA-NHI-04-043, prestressed example Design Step 7.2.1 intermediate pier loads; the matches and the explained differences are in fix log SLPUB). Reopen when a source is added; not compared (no usable local copy): the steel example's pier, FHWA-NHI-04-041 Design Step 8. The local FHWA steel PDF (111 pp.) has no usable text layer. The comparisons are recorded in the fix log and in each test's header.
