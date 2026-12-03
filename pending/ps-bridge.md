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
- 2026-12-03, from the steel-bridge chat (#1824 SFIL, open on 2026-12-03; build on it once merged): Steel Bridge drawings get section fills, a setting "Section fills" Off / Color (50 % transparent) / Hatch (black and white) / Color + hatch, default Color, on screen and in the printed / PDF sheets and the DXF, drawn behind the outlines. Colours: concrete (slab, haunch) #8f9aa5, barriers / curbs / sidewalks / medians #b9935a, steel #2f6db3; Hatch: concrete and barriers stippled (as AR-CONC), steel solid #222; Color + hatch: colour at 30 % under the stipple. Parts: `shared/dxf.js` opt-in background entities (`D.solid / D.pline / D.circle (…, { bg: true, color, opacity, poly, noPreview })`; fixlog/shared-dxf.md SFIL; every other tool byte-identical) and the Steel Bridge helper `SBDDrawings.fills` (modeOf, attach, scope, poly, triangulate; apps/steel-bridge/engine/drawings.js) on `<layer>-FILL` / `-HATCH` layers. Saved data: a new optional project field (Steel Bridge `drawings.fill`, written only when not the default). Display only, no computed value. Engineer (2026-12-03): add the same to PS Bridge. For PS Bridge: the precast girder (concrete, with its voids left open), deck, haunch and barriers on the typical section, girder section and other section views (ui/sheets.js; ui/svgdxf.js tab graphics as the engineer chooses); the setting in a new optional `psb2.project` field (CLAUDE.md §5: optional, default when absent). Engineer (2026-12-03): the precast girder gets a colour of its own (not the deck grey), the same stipple in Hatch; propose a shade with a screenshot when built.
- 2026-12-03, from this app's chat (NL1-FG): `tests/psbridge-compare.mjs` reports every tab design as DIFF on HEAD: the new page's check list has "Fatigue I (strand)" (index 15, limit 18 ksi), which the old app lacks, and the harness compares `checks.<i>` by position, so every check after it (str / shear / end / camb / own) is reported (e.g. 159 of 2877 values for the box BIII-36 RIDOT design). Proposed: match the checks by name (`n`) in the harness, the strand fatigue check listed as an intended difference. Test-only; no app result is wrong.
