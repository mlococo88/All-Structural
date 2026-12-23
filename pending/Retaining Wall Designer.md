# Pending: Retaining Wall Designer

Open items, decisions for the engineer and notes from other chats for `Retaining Wall Designer.html`. Rules and format: [README.md](README.md).

## Open

**RVW, 2026-12-23: deep review of the calculations and graphics (cantilever and gravity wall, ACI / IBC and AASHTO).** The engineer approved fixing the calculation errors first, then the drawings and 3D (2026-12-23); RVW-1, 2, 4, 5 and γ3 are done (fix log RVWA). The "Decisions for the engineer" need an answer first (CLAUDE.md §4). [R] = reproduced twice (reviewer and a second run or the code); [1] = one reviewer only. No code books were available: confirm each article before a fix. Lines are of `Retaining Wall Designer.html` on 2026-12-23. The load, stability and member-force arithmetic otherwise agreed with independent calculations.

Calculations, a wall can pass that should not:
- RVW-3 [R] **Wind reaction P_WL is not in stability, bearing or the footing (ACI and AASHTO), and there is no warning** (2496). L_h 4, φ 34, μ 0.6, D 4 k/ft, W −12 k/ft: FS sliding 2.70 with or without W; with D + 0.6W, 1.31. ASCE 7 §2.4.1.
- RVW-6 [R] **"45° spread" collision uses the spread length at the stem base at every height** (3059, 3516, 3971; `gravity.js` 151). Cantilever TL-5: D/C 1.36 above the end of S1, shown as pass. Gravity TL-5 at 1 ft: 0.61 shown, 1.53 at the level. The default (full section) is not affected.
- RVW-7 [R] **Bearing shows 0.00 ksf, PASS, when the resultant is off the base** (2801, 2781). Other checks catch it unless the eccentricity limit is "none" (older ACI projects).
- RVW-8 [R] **Column reaction arm** (2499): taken at the centre or back of the stem base, not of the stem top, with the front face vertical. Stem 24/12, D 10 k/ft: arm 4.0 ft against 3.5; q 3.14 against 3.39 ksf.
- RVW-9 [1] **Barrier yield line compares R_w with the pseudo-static collision force** (3166; 28 kip for TL-4) and not F_t of Table A13.2-1 (54 kip).
- RVW-10 [1] AASHTO: permanent column load left out of Strength Ia; no column load in Extreme Event II bearing.

Decisions for the engineer (not clear errors):
- RVW-11 [1] ACI seismic: no wall and soil inertia for the cantilever wall (RWSQ); the gravity wall has it. FS 1.36 against 0.96 with 0.7k_hW in one case.
- RVW-12 [1] Shear key: passive to the key bottom, active only to the footing base. Sliding D/C 0.86 against 1.02 (AASHTO), FS 1.55 against 1.16 (ACI).
- RVW-13 [1] Toe soil cover is not in the bearing pressure (both walls). It matters if q_a is a gross value: say which it is.
- RVW-14 [R] At-rest K₀ takes no account of the backfill slope and falls below K_a for steep slopes (φ 30, β 27: 0.500 against 0.552). At least max(K₀, K_a).
- RVW-15 [R] Gravity: k_v reduces the thrust but not the weights (FS 1.22 to 1.26 at k_v 0.1; it should fall). No joint friction check in the "Code limit" mode. AASHTO: a dead load at the front of the crest is left out of the eccentricity.
- RVW-16 [1] Gravity: ACI bearing and eccentricity are not checked without the surcharge; the toe and heel show M_u = ∞ on some stable seismic walls; plain concrete in SDC C is not in the seismic warning (IBC §1905).
- RVW-17 [1] U = 1.4D is not in the ACI combinations.
- RVW-18 [R] Editions: IBC 2018 is cited with ACI 318-19 and both ASCE 7-16 and 7-22. IBC 2018 refers to ACI 318-14; IBC 2021 to ACI 318-19 and ASCE 7-16. The snow factors used are those of 7-16.
- RVW-19 [1] ACI hook ψ_r = 1.6 always; 1.0 applies to No. 11 and smaller at s ≥ 6d_b (conservative now). Hook depth available does not deduct the F2 bar (3480).

Graphics and drawings:
- RVW-20 [R] **Analysis diagram, sloped backfill:** the fill is drawn level, and the pressure is taken over H, not H′ (β 10°: 707 psf at the base against 820 on Drawings sheet 3; the tooltip puts P_a at H/3 = 6.75 ft against 7.99 ft in the analysis).
- RVW-21 [R] **Drawings sheet 1:** the "S1" callout points to an S3 bar (12977). S1D and S3 have no callout.
- RVW-22 [R] Sheet 1: toe grade ticks drawn through the footing when the grade is at its top; with piles, the row labels run into the scale bar, and dimension texts and the F3 note cross the pile lines. Sheet 2: the F1, F3 and hook leaders run along the bars. Sheet 3: no pile rows; the B/4 soil limit is quoted for a pile footing. Sheet 5: "FROM THE TOE" overprints the B dimension.
- RVW-23 [R] 3D: stripes on the footing and key faces (faces in the same plane as the soil and pressure blocks); the bars are hidden in the first view (opacity 100 %); with the section cut, the load arrows and the bearing block stay on the removed half.
- RVW-24 [R] Charts: the legend overprints the axis title (bearing, footing loads, lateral pressure); the stem M and V panels have different depth scales; no φM_n line on the moment charts.
- RVW-25 [R] The gravity wall has no drawings, 3D or Analysis diagram; its one figure has few dimensions.
- RVW-26 [R] Feet-inches with zero inches and a fraction read 10'-3/4", not 10'-0 3/4" (`shared/dxf.js`, `fmtFtIn16`; used by other tools too).
- RVW-27 Drawing content to consider: drainage, joints and waterstop details; F1 and F2 at full footing width; larger text and scale; subscripts (H_S, D_F).

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-13, engineer decision (X-4, blocked verification items closed; applied to this log 2026-12-22): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/smoke/retaining-wall-published.mjs` (FHWA HI-98-032 §11.4 geotechnical checks; matches and explained differences in fix log RWVER). Reopen when a source is added; not compared (none local): a structural ACI 318 wall example (StructurePoint, Tekla Tedds: links in the fix log, 2026-12-22), and settlement (not in the tool).
