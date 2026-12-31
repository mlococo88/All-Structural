# Pending: Retaining Wall Designer

Open items, decisions for the engineer and notes from other chats for `Retaining Wall Designer.html`. Rules and format: [README.md](README.md).

## Engineer checks and decisions (moved from ENGINEER_CHECKS.md, 2026-12-28)

The tool runs as described until answered; "rec" is the recommendation it follows. Some may have been settled since by a later fix: check the fix log first.

- **B12, result changed in the 2026-10-12 sweep, please review** (#128): Rock bearing uses linear pressure; ACI base friction default tan(⅔φ).
- φb 0.45 on rock (rec)
- w_c in E_c.

## Open

**PMW, engineer request 2026-12-31: [CALC] add a prefabricated modular block wall as a wall type, by IBC and by AASHTO.** It goes beside "Gravity, mass concrete" (`apps/retaining-wall/gravity.js`), with the same two code modes. Blocks stacked without reinforcement in the soil: large precast blocks, and bins or cribs filled with soil. Walls with reinforcement in the soil are the MSE wall app (`apps/mse-wall/`), not this type. Outline, to confirm in the printed codes before it is built:
- Geometry: courses (height, depth, setback or batter), block weight and infill, leveling pad, embedment, wider blocks at the base.
- AASHTO LRFD 10th Ed. Art. 11.11: the wall as a gravity wall, with sliding and eccentricity checked at the base and at every course. Table 11.5.7-1, prefabricated modular walls: bearing 0.55, sliding 1.0 (soil shear), passive 0.50, overall stability by Art. 11.6.3.7 (read in Caltrans' amendments to the 10th Ed., which do not mark these values as changed). To check: the part of the infill that counts against overturning (0.80 is remembered, not read), and the wall friction on a stepped back.
- IBC (edition of the tool, see RVW-18): §1807.2 retaining walls, soil loads of §1610, safety factor 1.5 against sliding and overturning (§1807.2.3), at the base and at every course; 1.1 with 0.7E (as the tool does now).
- Block to block: shear and friction from the maker's tests, entered.
- Track what the abutment calculator would need of it (its pending log), if the pressures or the shared gravity code change.

**RVW, 2026-12-23: deep review of the calculations and graphics (cantilever and gravity wall, ACI / IBC and AASHTO).** The engineer approved fixing the calculation errors first, then the drawings and 3D (2026-12-23); RVW-1 to 10 and γ3 are done (fix log RVWA, RVWB, RVWC), items 11, 12, 14, 17, 28, 30 (RVIR, RVKC, RVK0, RVD4, RVAX, RVPB), and the graphics items 20 to 24 and 29 (RVWG) and 26 (shared-dxf FTIN0). The "Decisions for the engineer" need an answer first (CLAUDE.md §4). [R] = reproduced twice (reviewer and a second run or the code); [1] = one reviewer only. No code books were available: confirm each article before a fix. Lines are of `Retaining Wall Designer.html` on 2026-12-23. The load, stability and member-force arithmetic otherwise agreed with independent calculations.

Decisions for the engineer (not clear errors):
- RVW-13 [1] Toe soil cover is not in the bearing pressure (both walls). It matters if q_a is a gross value: say which it is.
- RVW-15 [R] Gravity: no joint friction check in the "Code limit" mode. AASHTO: a dead load at the front of the crest is left out of the eccentricity.
- RVW-16 [1] Gravity: plain concrete in SDC C is not in the seismic warning (IBC §1905).
- RVW-18 [R] Editions: IBC 2018 is cited with ACI 318-19 and both ASCE 7-16 and 7-22. IBC 2018 refers to ACI 318-14; IBC 2021 to ACI 318-19 and ASCE 7-16. The snow factors used are those of 7-16.
- RVW-19 [1] ACI hook ψ_r = 1.6 always; 1.0 applies to No. 11 and smaller at s ≥ 6d_b (conservative now). Hook depth available does not deduct the F2 bar (3480).
- RVW-31 Heel shear is checked at the stem back face. Where the upward bearing at the face is larger than the load on the heel, the largest V_u is up to about 1.5 ft out (0.2 to 4 % more than at the face in the cases seen; none in 36 usual proportions).
- RVW-32 (clean-up) Seven older SVG chart builders are never called: `buildBearingDiagram`, `buildStemPressureDiagram`, `buildFootingLoadDiagram`, `buildSMDiagram`, `buildStemSMDiagram`, `buildHeelSMDiagram`, `buildToeSMDiagram`.
- RVW-33 Cantilever wall, AASHTO Extreme Event I: k_v reduces P_AE but not the weights of the wall and soil (the fault fixed in the gravity wall, GRAVK 1). With k_v 0.03 the sliding D/C is 1.125 against 1.160 in one case. Found while fixing RVW-15. Engineer 2026-12-23, for the abutment calculator: k_v also reduces the weights that have horizontal inertia (wall, footing, soil; built there, fix log ABRW item 2). The abutment and the wall were to be decided together, so the same change is suggested here. ACI / IBC mode has the same question since RVIR: k_v is in P_AE only.
- RVW-34 Cantilever wall, ACI / IBC mode, spread footing: the service bearing pressure and the eccentricity with earthquake use 1.0E (engineer decision RW2H1, 2026-11-07). The gravity wall and the pile combinations use 0.7E (ASCE 7-16 §2.4). Since RVIR added the inertia to E, the difference is larger: default wall, k_h 0.1, q_max 1803 psf with 1.0E. Keep 1.0E, or use 0.7E as the gravity wall does?
- RVW-35 Cantilever wall, **spread footing, tension at the bottom of the heel** (found while fixing RVW-30, 2026-12-23): the heel takes the largest moment with tension on top over the factored sets. A set with the opposite sign (upward pressure larger than the load on the heel: heavy column load, short heel, long toe) is not designed for its own largest value. Example: ACI, L_t 5 ft, L_h 3 ft, column 60 kip dead on 4 ft: the tool designs the bottom face for 2963 lb-ft/ft; U = 1.4D + 1.6H gives about 6640 at the stem back face (q 3786 psf there, 4288 psf at the heel end, load 2646 psf). In AASHTO mode with the same wall only the top face is designed. The usual wall (soil over the heel heavier than the average pressure) is not affected. Suggested: the largest bottom moment over all sets, on F2 at full footing width, as on piles (RVPB). The abutment calculator has the same open item.
- RVW-36 AASHTO, spread footing: with a net upward vertical load (ΣV ≤ 0, large water uplift) the bearing pressure is set to 0 and the bearing check passes. Other checks fail in that state. Suggested: say "no contact" and FAIL, as for a resultant off the base. Found in the review RVTS, 2026-12-23.
- RVW-37 Rebar tab, "Least clear distance between bars": 1.5d_b ≥ 1.5 in is the AASHTO rule (Art. 5.10.3.1.1) and is shown in ACI mode too. ACI 318-19 §25.2.1 is the largest of 1 in, d_b and (4/3)d_agg. The tool has no input for the aggregate size: add one, or state 1 in aggregate? Found in the review RVTS, 2026-12-23.
- RVW-38 Quantities: the concrete of the shear key is not in the concrete volume. Found in the review RVTS, 2026-12-23.
- RVW-39 Mass-concrete gravity wall and cantilever wall, AASHTO Extreme Event I: the bearing check counts the live-load surcharge on the back (and the reactions on top) with γ_EQ, even where that weight reduces the pressure by moving the resultant back. Without it the pressure is up to 29 % larger in the cases tried (H 12 ft, k_h 0.15, γ_EQ 1: 4866 against 3764 psf; at γ_EQ 0.5 up to 10 %). The block wall takes the larger of the two. Suggested: the same for these walls. Found while building PMBW, 2026-12-31.
- PMBW, 2026-12-31, prefabricated modular block wall, to confirm against the Specifications (the AASHTO text was not available here; the rules come from two manufacturers' design manuals):
  - PMBW-1 Art. 3.11.5.9: the limit of 34° on φ_f of granular backfill without tests (the tool warns above 34°).
  - PMBW-2 Art. 11.11.4.1 (stability checked at every joint) and the eccentricity limit 0.45b used there (Art. 11.6.3.3, base on rock).
  - PMBW-3 Soil on the steps behind the pressure plane is left out. Published Example 1 counts it (983 against 245 lb/ft); counting it would help sliding and eccentricity.
  - PMBW-4 Extreme Event I keeps the vertical part of the thrust for block walls; the mass-concrete wall neglects it.
  - PMBW-5 No published ACI / IBC (factor of safety) example was compared, only the two AASHTO ones and hand calculations.

Graphics and drawings:
- RVW-27 Drawing content to consider: drainage, joints and waterstop details; F1 and F2 at full footing width; larger text and scale; subscripts (H_S, D_F).

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-13, engineer decision (X-4, blocked verification items closed; applied to this log 2026-12-22): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/smoke/retaining-wall-published.mjs` (FHWA HI-98-032 §11.4 geotechnical checks; matches and explained differences in fix log RWVER). Reopen when a source is added; not compared (none local): a structural ACI 318 wall example (StructurePoint, Tekla Tedds: links in the fix log, 2026-12-22), and settlement (not in the tool).
- 2026-12-24, from the abutment calculator chat: **[CALC] Cantilever wall on piles, heel top bars:** `heelCase` takes the top moment at the stem back face only (`Mstd = Md − Mup`). With a pile row close behind the stem the largest top moment is at that row: in the abutment calculator three rows at 7 ft with a 10 ft heel gave 41.4 kip-ft/ft at the row against 34.5 at the face, and the service moment for crack control 17.4 against 7.1. Between the rows no larger value is possible, so the face and each row are enough; on a spread footing the face governs in usual proportions. Not checked with numbers in this tool. The engineer decided for the abutment calculator, 2026-12-24: the largest value along the heel (fix log ABHM). Suggested: the same here; RVW-31 asks the same for the shear.
