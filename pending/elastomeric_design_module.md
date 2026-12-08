# Pending: Elastomeric / Bearing Assembly Design

Open items, decisions for the engineer and notes from other chats for `elastomeric_design_module.html`. Rules and format: [README.md](README.md).

## Open


## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-08, verification run (engineer's request via the steel-bridge chat; local copies of the sources, engineer approved 2026-12-08): **Verification against published worked examples: done for two examples**, pinned in `tests/smoke/edm-published.mjs` (fix log EDPUB). Sources: FHWA-NHI-15-058, *LRFD for Highway Bridge Superstructures, Design Examples* (Aug. 2015, AASHTO LRFD 7th Ed. 2014 + 2015 interims): (A) Steel Bridge Design Example, Design Step 6 (abutment expansion bearing, Method A, pp. 6-2 to 6-13); (B) Prestressed Concrete Bridge Design Example, Design Step 6.1 (fixed pier bearing, Method B, pp. 6-4 to 6-13). Matched to the examples' rounding: (A) S, S_i²/n, σ_d / σ_L / σ_s, 1.25GS, h_rt, 2Δ_s, h_total vs L/3, h_s service and fatigue, the 0.15 P_DL anchor force; (B) S, σ_st / σ_cy, γ_a, γ_r, the combined strain about L (3.89), stability A / B (stable), h_s service and fatigue, total height. Differences, explained and pinned at the app's values: (A) compressive deflection by the linear Eq. C14.7.5.3.6-1 (app) vs the design chart (example): δ_L 0.040 vs 0.086 in (both allowed; they diverge for S > 6; covers included since EDCOV, 2026-12-08: was 0.037); cover limit 0.3125 in (10th Ed.) vs 0.26 in (7th Ed.); (B) the app's ±15 % G tolerance (set to 0 to compare; default γ_a,st 1.71 vs 1.45); the 0.005 rad tolerance also about W for a rectangular pad (EDOW, owner AASHTO): combined strain about W 6.40 > 5.0, so the app fails the example's pad, which the example checks about L only (3.89, OK). Not compared: CDOT BDM Example 2 (Method A; not among the local sources) and the 2003 prestressed example's pre-2009 Method B (superseded by (B)).
  - 2026-12-08, verification run, for awareness: with owner AASHTO the 0.005 rad tolerance about W (EDOW, 2026-12-01) makes a wide rectangular pad (example (B), W 24 in, h_ri 0.5 in) fail the combined strain where the published example passes it. The app follows the engineer's decision; confirm it is meant for pads whose transverse rotation is not a design rotation.
