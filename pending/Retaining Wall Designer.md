# Pending: Retaining Wall Designer

Open items, decisions for the engineer and notes from other chats for `Retaining Wall Designer.html`. Rules and format: [README.md](README.md).

## Open

**RVW, 2026-12-23: deep review of the calculations and graphics (cantilever and gravity wall, ACI / IBC and AASHTO).** The engineer approved fixing the calculation errors first, then the drawings and 3D (2026-12-23); RVW-1 to 10 and γ3 are done (fix log RVWA, RVWB, RVWC), and the graphics items 20 to 24 and 29 (RVWG) and 26 (shared-dxf FTIN0). The "Decisions for the engineer" need an answer first (CLAUDE.md §4). [R] = reproduced twice (reviewer and a second run or the code); [1] = one reviewer only. No code books were available: confirm each article before a fix. Lines are of `Retaining Wall Designer.html` on 2026-12-23. The load, stability and member-force arithmetic otherwise agreed with independent calculations.

Decisions for the engineer (not clear errors):
- RVW-11 [1] ACI seismic: no wall and soil inertia for the cantilever wall (RWSQ); the gravity wall has it. FS 1.36 against 0.96 with 0.7k_hW in one case.
- RVW-12 [1] Shear key: passive to the key bottom, active only to the footing base. Sliding D/C 0.86 against 1.02 (AASHTO), FS 1.55 against 1.16 (ACI).
- RVW-13 [1] Toe soil cover is not in the bearing pressure (both walls). It matters if q_a is a gross value: say which it is.
- RVW-14 [R] At-rest K₀ takes no account of the backfill slope and falls below K_a for steep slopes (φ 30, β 27: 0.500 against 0.552). At least max(K₀, K_a).
- RVW-15 [R] Gravity: no joint friction check in the "Code limit" mode. AASHTO: a dead load at the front of the crest is left out of the eccentricity.
- RVW-16 [1] Gravity: plain concrete in SDC C is not in the seismic warning (IBC §1905).
- RVW-17 [1] U = 1.4D is not in the ACI combinations of the cantilever wall (gravity wall: done, GRAVK).
- RVW-18 [R] Editions: IBC 2018 is cited with ACI 318-19 and both ASCE 7-16 and 7-22. IBC 2018 refers to ACI 318-14; IBC 2021 to ACI 318-19 and ASCE 7-16. The snow factors used are those of 7-16.
- RVW-19 [1] ACI hook ψ_r = 1.6 always; 1.0 applies to No. 11 and smaller at s ≥ 6d_b (conservative now). Hook depth available does not deduct the F2 bar (3480).
- RVW-28 AASHTO mode: the stem axial check (Col. Axial) uses the ASCE 7 column combinations and ACI 318-19 §22.4, not the AASHTO load factors (1.25 DC + 1.75 LL is larger than 1.2D + 1.6L) and Art. 5.6.4. Found while fixing RVW-3.
- RVW-30 **Footing on piles, heel bottom face:** between the stem and the heel pile row the factored moment reverses to tension on the bottom, and no transverse bar is there (F2 stops ℓ_d past the stem front face). Default ACI wall on piles: M_u 4.63 k-ft/ft at 3.6 ft from the stem back face; F2 ends 0.5 ft before that face. The design checks the heel at the face only. Suggested: F2 at full footing width on piles, checked for the largest bottom moment. Seen on the signed heel chart (RVWG).
- RVW-31 Heel shear is checked at the stem back face. Where the upward bearing at the face is larger than the load on the heel, the largest V_u is up to about 1.5 ft out (0.2 to 4 % more than at the face in the cases seen; none in 36 usual proportions).
- RVW-32 (clean-up) Seven older SVG chart builders are never called: `buildBearingDiagram`, `buildStemPressureDiagram`, `buildFootingLoadDiagram`, `buildSMDiagram`, `buildStemSMDiagram`, `buildHeelSMDiagram`, `buildToeSMDiagram`.
- RVW-33 Cantilever wall, AASHTO Extreme Event I: k_v reduces P_AE but not the weights of the wall and soil (the fault fixed in the gravity wall, GRAVK 1). With k_v 0.03 the sliding D/C is 1.125 against 1.160 in one case. Found while fixing RVW-15. Engineer 2026-12-23, for the abutment calculator: k_v also reduces the weights that have horizontal inertia (wall, footing, soil; built there, fix log ABRW item 2). The abutment and the wall were to be decided together, so the same change is suggested here.

Graphics and drawings:
- RVW-27 Drawing content to consider: drainage, joints and waterstop details; F1 and F2 at full footing width; larger text and scale; subscripts (H_S, D_F).

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-13, engineer decision (X-4, blocked verification items closed; applied to this log 2026-12-22): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/smoke/retaining-wall-published.mjs` (FHWA HI-98-032 §11.4 geotechnical checks; matches and explained differences in fix log RWVER). Reopen when a source is added; not compared (none local): a structural ACI 318 wall example (StructurePoint, Tekla Tedds: links in the fix log, 2026-12-22), and settlement (not in the tool).
