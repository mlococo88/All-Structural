# Pending: Prestressed Bridge Design

Open items, decisions for the engineer and notes from other chats for `apps/ps-bridge/`. Rules and format: [README.md](README.md).

## Open (2026-12-03)

- PSLINK-Q1: remove the MIDAS (MCT) features that only fed the old PS app (demands hand-off and lock, demands JSON export, PS/ST Load Combos passthrough, PS-Beam capacity zone)? PSLINK-Q2: remove the MCT composite-section auto-fill from the PS app?
  - Engineer (2026-12-03): Q1 yes, Q2 yes: remove both from the MIDAS MCT generator (index.html; one PR for that tool, saved keys left in storage untouched, CLAUDE.md §5). Noted in pending/index.md.

## Parked (moved from PENDING.md §3, 2026-12-03; brought up to date with the code the same day)

- **Status:** switched over 2026-11-28 (`docs/ps-bridge-plan.md`): `apps/ps-bridge/` is the app, `Prestressed Bridge Design.html` and `psbeam.html` redirect to it. Done since the entry was written: the MassDOT Part II standard shapes in the library (NEBT, NEDBT, NEXT F / D, spread box B36 / B48, adjacent box beams, deck beams; `engine/sections.js`), auto design (#1802–#1809), per-row strand positions (4b), MBE 4th Ed. labels (MBE4L), drawings + DXF, 3D view, Summary with run all, every-girder superReactions and bearing hand-offs, handling (Mast) and deck (A13.4) tabs, the comparison document (`tests/psbridge-oldnew.mjs`; the engineer had no projects saved in the old app).
- Standard shapes still not in the library: PCEF, and other owners' standard sheets (the library is MassDOT Part II only).
- Not yet built: restraint moments in the MBE ratings (today left out, citing MBE Art. 6A.5.10); temperature-gradient and axial restraint; continuous-span LL deflection and fatigue (simple-span estimates today).
- Later phases still to come (plan): prelim + Suggest, strain-compatibility flexure option, owner deck tables, rating vehicle library, combined report.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-03, from this app's chat (NL1-FG): `tests/psbridge-compare.mjs` reports every tab design as DIFF on HEAD: the new page's check list has "Fatigue I (strand)" (index 15, limit 18 ksi), which the old app lacks, and the harness compares `checks.<i>` by position, so every check after it (str / shear / end / camb / own) is reported (e.g. 159 of 2877 values for the box BIII-36 RIDOT design). Proposed: match the checks by name (`n`) in the harness, the strand fatigue check listed as an intended difference. Test-only; no app result is wrong.
- 2026-12-03, from the steel chat (#1823): the Steel Bridge sheets now keep every callout leader clear of text (a test asserts zero leader–text crossings on every sheet, both paper sizes), and the typical section with a fence on the barrier starts each deck-edge extension line at the top of the barrier / sidewalk / fence instead of running it through them. The PS Bridge typical section and sheets may have the same clutter (barrier + fence dimensions, leaders starting on text); worth the same check (tests/engine/sb-leader-arrows.test.mjs LDRO, tests/engine/sb-fence-on-barrier.test.mjs SBFNC). Display only. (Leaders: no PS Bridge sheet draws a callout leader, fixlog/ps-bridge.md PSDA; the fence extension lines are still to check.)
- 2026-12-03, from the steel chat (#1816): the Steel Bridge typical section now draws and dimensions the deck at its TOTAL thickness (structural slab + integral wearing surface), not the structural slab alone (engineer report: "the section DXF shows the structural deck thickness, not the actual thickness"). Check whether the PS Bridge typical section / girder section sheets draw the deck at t_s only. Display only.
- 2026-12-03, from this app's chat (PSFIL): the section-fill stipple (`ui/fills.js`) is an adapted copy of the Steel Bridge app's (`apps/steel-bridge/engine/drawings.js` SFIL `stipple`, `inPoly`, `hsh`); PS adds holes (voids) and band SOLIDs. Move both to one shared file when the drawings code is shared (CLAUDE.md §3); until then keep the two in step.
- 2026-12-03, from this app's chat (PSMIX: each girder type its own section): two choices kept as they were, for the engineer: (1) LL-O "Exterior not less than interior" (`engine/lldf-opt.js` `adjust`) compares the exterior with an interior girder of the exterior's own section; in a span of mixed I-girder / bulb-tee sections it could instead use the interior type's own factor (adjacent box beams and deck slabs: the option no longer applies, engineer 2026-12-03). (2) The deck design (`engine/deckdist.js` `apply`) takes the clear span from the line's own top flange on both sides of the bay; with a neighbour of another flange width the clear span is S − (b_f,own + b_f,nbr) / 2.
