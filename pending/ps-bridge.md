# Pending: Prestressed Bridge Design

Open items, decisions for the engineer and notes from other chats for `apps/ps-bridge/`. Rules and format: [README.md](README.md).

## Open (2026-12-03)

- One design lane (N_L = 1): the one-lane-only rule (NL1) is applied to I-girders and bulb tees (type k) only. Box beams, slabs (engine/lldf-fg.js types f/g) and NEXT still use the multi-lane term. After that, re-check RIDOT case 2 on a narrow bridge (N_L = 1, d_e limit).
- Auto design (#1802–#1809) placeholders to review: release top steel cap relAsMax 2.0 in²; cost terms and unit prices; shipping weight = precast girder alone; owner standard patterns are MassDOT only; strand positions beside the voids not represented; auto design builds contiguous rows only (not the between-voids / in-webs placement).
- PSLINK-Q1: remove the MIDAS (MCT) features that only fed the old PS app (demands hand-off and lock, demands JSON export, PS/ST Load Combos passthrough, PS-Beam capacity zone)? PSLINK-Q2: remove the MCT composite-section auto-fill from the PS app?

## Parked (moved from PENDING.md §3, 2026-12-03; brought up to date with the code the same day)

- **Status:** switched over 2026-11-28 (`docs/ps-bridge-plan.md`): `apps/ps-bridge/` is the app, `Prestressed Bridge Design.html` and `psbeam.html` redirect to it. Done since the entry was written: the MassDOT Part II standard shapes in the library (NEBT, NEDBT, NEXT F / D, spread box B36 / B48, adjacent box beams, deck beams; `engine/sections.js`), auto design (#1802–#1809), per-row strand positions (4b), MBE 4th Ed. labels (MBE4L), drawings + DXF, 3D view, Summary with run all, every-girder superReactions and bearing hand-offs, handling (Mast) and deck (A13.4) tabs, the comparison document (`tests/psbridge-oldnew.mjs`; the engineer had no projects saved in the old app).
- Standard shapes still not in the library: PCEF, and other owners' standard sheets (the library is MassDOT Part II only).
- Engineer to note: the default BT-72 fails MassDOT/CTDOT hold-down (94.8 vs 74.3 kip, 2·n_h·f_pbt·A_b·sin α ≤ 0.75 W, reading confirmed) and, with continuity + restraint on (AASHTO/CTDOT default), the pier check (1.136) and bottom compression near the pier (1.047) from the negative differential-shrinkage restraint. Real results; default design not changed.
- Not yet built: deck bar crack control at the pier (5.6.7; needs bar spacing/exposure inputs); restraint moments in the MBE ratings (today left out, citing MBE Art. 6A.5.10); temperature-gradient and axial restraint; continuous-span LL deflection and fatigue (simple-span estimates today).
- Later phases still to come (plan): prelim + Suggest, strain-compatibility flexure option, owner deck tables, rating vehicle library, combined report.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-03, from the steel-bridge chat (#1821 LDRA, #1823 LDRO): the Steel Bridge DXF sheets and tab graphics now have filled arrowheads on every callout leader and every dimension (in place of the 45° ticks), at the engineer's request (2026-12-02). `apps/ps-bridge` was left as it was (one tool per PR): its leaders still end in plain lines and its dimensions in ticks, so the two apps' drawing sets no longer match. The parts are in place: `shared/dxf.js` `SharedDxf.drawing({ dimArrows: true })` (opt-in; fixlog/shared-dxf.md LDRA) and `D.solid(l, pts, { opaque: true })` for leader arrowheads; the Steel Bridge helper `SBDDrawings.arrow(D, l, tip, from, o)` (apps/steel-bridge/engine/drawings.js) draws one 0.75 h long, 0.3 h each side (h = the view's text height). Display only, no computed value. Suggested fix: turn on `dimArrows` in ps-bridge's `SharedDxf.drawing(…)` calls (ui/sheets.js for the drawing sheets, ui/svgdxf.js for the tab graphics), add an arrowhead at the part end of each callout leader, and check that no leader starts in or crosses a text (as Steel Bridge's LDRO, tests/engine/sb-leader-arrows.test.mjs). Question for the engineer: same as Steel Bridge (arrows on leaders and dimensions, same size)?
