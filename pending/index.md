# Pending: MIDAS MCT generator (index)

Open items, decisions for the engineer and notes from other chats for `index.html`. Rules and format: [README.md](README.md).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-08, from the steel-bridge chat (engineer's request, all apps): **Verification against published worked examples** (IXPUB, 2026-12-08: compared from the local PDFs; test `tests/engine/index-published.test.mjs`).
  - Compared (Steel Calc and Composite zones, the page's own functions in Node): FHWA Steel Bridge Design Handbook Design Example 2A (FHWA-IF-12-052 Vol. 21, Nov. 2012, AASHTO LRFD 5th Ed.), Sections 1 and 2 of the steel section alone (constructibility, App. A6, Secs. 8.2.2 and 8.3), unstiffened V_n (Secs. 8.2.1.4, 8.3) and the composite M_p / M_n of Section 1 (Secs. 8.1.1.3, 8.3); FHWA-NHI-15-058 (Aug. 2015, 7th Ed.) steel example, Design Step 3: composite positive M_p and the pier V_n (unstiffened and d_o = 120 in).
  - Matched (to rounding): λ_f, λ_pf, D_c, D_cp, R_pt, r_t, J (Section 2), h, M_p of both steel sections, R_pcM_yc and M_n⁻ = 4098 kip-ft at the pier (Section 2), V_n 263.2 / 392.8 / 305.6 / 515.8 kip, composite M_p 6418 and M_n 6235 kip-ft ([2A], with b = 96 in, see below), composite M_p 7535.4 (7538 published, rounded arms).
  - Differences explained (pinned with the reason): edition (L_p factor 1.0 → 1.1; LTB F_yr 35 → 25 ksi, so L_r 341.4 → 415.2 in and Section 1 M_nc(LTB) 2214 → 2119.6 kip-ft); the example's Section 1 J (13.56 in⁴) leaves out the (1 − 0.63t_f/b_f) terms; its Section 2 S_xc (958.6 in³) does not follow from its own I and NA (951.3; zone 951.6), hence R_pc 1.026 vs 1.034 and F_nc 51.3 vs 51.7 ksi; its Section 1 P_s = 2611 kip is b = 96 in, not the stated 102 in (zone with 102 in: M_p 6462.4, M_n 6316.1 kip-ft); the zone's D_t counts the haunch above the steel (66.375 vs 63.625 in, same M_n). The examples' pier strength checks use steel + deck bars (D_c 23.06 in, 30.39 in); a Steel Calc zone uses the steel section alone, so R_b, F_nc and M_nc at strength were not compared there.
  - **[CALC]** (fixlog/index.md "Needs engineer" N7, still open; this example quantifies it): the Composite zone's M_n⁺ does not apply Mn ≤ 1.3R_hM_y (AASHTO LRFD 10th Ed. Eq. 6.10.7.1.2-3, continuous spans). FHWA-NHI-15-058 positive section (Design Step 3.10; 14 x 3/4, 54 x 1/2, 14 x 7/8, b_eff 117 in, t_s 8 in): the example's M_n = 1.3(1.0)(4677) = 6080 kip-ft governs over M_p = 7538; the zone gives M_n = 7535.4 kip-ft (24 % higher). Needs the staged M_y (N7's suggested optional inputs). Question for the engineer: build N7?
    - Engineer 2026-12-08: **future update** (keep open; no inputs added now).
