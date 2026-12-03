# Pending: Prestressed Bridge Design

Open items, decisions for the engineer and notes from other chats for `apps/ps-bridge/`. Rules and format: [README.md](README.md).

## Open (2026-12-03)

- One design lane (N_L = 1): the one-lane-only rule (NL1) is applied to I-girders and bulb tees (type k) only. Box beams, slabs (engine/lldf-fg.js types f/g) and NEXT still use the multi-lane term. After that, re-check RIDOT case 2 on a narrow bridge (N_L = 1, d_e limit).
- Auto design (#1802–#1809) placeholders to review: release top steel cap relAsMax 2.0 in²; cost terms and unit prices; shipping weight = precast girder alone; owner standard patterns are MassDOT only; strand positions beside the voids not represented; auto design builds contiguous rows only (not the between-voids / in-webs placement).
- PSLINK-Q1: remove the MIDAS (MCT) features that only fed the old PS app (demands hand-off and lock, demands JSON export, PS/ST Load Combos passthrough, PS-Beam capacity zone)? PSLINK-Q2: remove the MCT composite-section auto-fill from the PS app?

## Parked (moved from PENDING.md §3, 2026-12-03)

- **Prestressed Bridge Design (PS-Beam grown into a bridge-level app, engineer decisions 2026-10-22):** **rebuild under way (no longer on hold; engineer 2026-11-12, PS-1…PS-14):** new folder app `apps/ps-bridge/` like the Steel Bridge app, PS engine moved in unchanged; plan `docs/ps-bridge-plan.md` (supersedes `docs/prestressed-rebuild-plan.md`); phases 1–3 being built; girder library and auto-design wait for the engineer's standard girder sheets (NEBT/NEDBT/NEXT/box); 5–10 real projects requested for the switch-over comparison. Old app: phase 1 done 2026-10-22: harness (#413), capacity label (#415), rename with `psbeam.html` redirect (#417), shell (#418), owner rules (#419), RIDOT connection M_cr on the composite section with the deck/diaphragm f_r (#420), continuous analysis 5.12.3.3 with C5.12.3.3.2 restraint (#421), PS-Beam overlay removed from the MCT (#424). Remaining:
  - Standard shapes (NEBT/NEDBT/NEXT D/F, PCEF, spread box, deck-box) + span/depth: **blocked on the engineer's section-property and strand-grid sheets** (not in the Part I manuals).
  - Engineer to note: the default BT-72 fails MassDOT/CTDOT hold-down (94.8 vs 74.3 kip, 2·n_h·f_pbt·A_b·sin α ≤ 0.75 W, reading confirmed) and, with continuity + restraint on (AASHTO/CTDOT default), the pier check (1.136) and bottom compression near the pier (1.047) from the negative differential-shrinkage restraint. Real results; default design not changed.
  - Not yet built: deck bar crack control at the pier (5.6.7; needs bar spacing/exposure inputs); restraint moments in the MBE ratings; temperature-gradient and axial restraint; continuous-span LL deflection and fatigue (simple-span estimates today).
  - Later phases (PLAN): prelim + Suggest, design all + every-girder superReactions + bearings, strain-compatibility flexure option, handling (PCI/Mast), deck A13.4 + owner tables, rating vehicle library, DXF + bridge 3D, combined report.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-03, from the steel-bridge chat (#1821 LDRA, #1823 LDRO): the Steel Bridge DXF sheets and tab graphics now have filled arrowheads on every callout leader and every dimension (in place of the 45° ticks), at the engineer's request (2026-12-02). `apps/ps-bridge` was left as it was (one tool per PR): its leaders still end in plain lines and its dimensions in ticks, so the two apps' drawing sets no longer match. The parts are in place: `shared/dxf.js` `SharedDxf.drawing({ dimArrows: true })` (opt-in; fixlog/shared-dxf.md LDRA) and `D.solid(l, pts, { opaque: true })` for leader arrowheads; the Steel Bridge helper `SBDDrawings.arrow(D, l, tip, from, o)` (apps/steel-bridge/engine/drawings.js) draws one 0.75 h long, 0.3 h each side (h = the view's text height). Display only, no computed value. Suggested fix: turn on `dimArrows` in ps-bridge's `SharedDxf.drawing(…)` calls (ui/sheets.js for the drawing sheets, ui/svgdxf.js for the tab graphics), add an arrowhead at the part end of each callout leader, and check that no leader starts in or crosses a text (as Steel Bridge's LDRO, tests/engine/sb-leader-arrows.test.mjs). Question for the engineer: same as Steel Bridge (arrows on leaders and dimensions, same size)?
