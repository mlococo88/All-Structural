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
- 2026-12-03, from this app's chat (PSFIL): the section-fill stipple (`ui/fills.js`) is an adapted copy of the Steel Bridge app's (`apps/steel-bridge/engine/drawings.js` SFIL `stipple`, `inPoly`, `hsh`); PS adds holes (voids) and band SOLIDs. Move both to one shared file when the drawings code is shared (CLAUDE.md §3); until then keep the two in step.
- 2026-12-03, from this app's chat (PSMIX: each girder type its own section): two choices kept as they were, for the engineer: (1) LL-O "Exterior not less than interior" (`engine/lldf-opt.js` `adjust`) compares the exterior with an interior girder of the exterior's own section; in a span of mixed I-girder / bulb-tee sections it could instead use the interior type's own factor (adjacent box beams and deck slabs: the option no longer applies, engineer 2026-12-03). (2) The deck design (`engine/deckdist.js` `apply`) takes the clear span from the line's own top flange on both sides of the bay; with a neighbour of another flange width the clear span is S − (b_f,own + b_f,nbr) / 2.
- 2026-12-03, from this app's chat (CKN, the compare harness now matches checks by name): `tests/psbridge-compare.mjs` still reports differences in all 24 designs that are not about the check order (it lists 25 per design). By path: the Report's analysis table `diagrams.<i>.M_StrI_neg` / `V_StrI_neg` (engine/strmin.js, the Str I minimum envelope); `pcr.*` and `cont.svc.*` (the deck crack control at the pier, PCR); `shear.<i>.*` (beta, Vc, phiVn, dc, sReq, VsReq) in some designs; `relSteel.Ttop` / `Tbot` / `AsReq` and check "Release tens. steel (5.9.2.3.1b)" (4th significant figure); `checks.<i>.r` / `.v` of those checks. These look like intended changes made after the harness was last brought up to date: teach the harness each one (as it does for HDC, PS-35) or find its source. Test-only.
