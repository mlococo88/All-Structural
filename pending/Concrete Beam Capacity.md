# Pending: Concrete Beam Capacity

Open items, decisions for the engineer and notes from other chats for `Concrete Beam Capacity.html`. Rules and format: [README.md](README.md).

## Questions for the engineer

Findings of the review of 2026-12-24 (whole tool: strength, detailing, inputs, outputs). None is changed in the code; each needs a decision (CLAUDE.md §4). "Unsafe" = the tool can pass a design that the provision does not. The first and second numbers are the tool's result now and the result with the change. ✔ = run a second time in the tool while writing this list; the others come from one run of the review.

**Unsafe, or can hide a failing check: Beam Capacity**

1. **[CALC] ✔ Shear with torsion, stirrups of more than two legs: all legs are credited for the sum of A_v and 2A_t.** ACI 318-19 R9.5.4.3: only the outer legs count in the sum. b 20, h 30, V_u 110, T_u 70, #4 @ 6 in: needed 0.104 in²/in; four legs 0.133, D/C 0.781 PASS; two outer legs 0.067, D/C 1.56 FAIL. Recommend: outer legs only in the combined check.
2. **[CALC] ✔ Compatibility torsion of T-beams: T_u is reduced to φT_cr of the web alone.** ACI 9.2.4.4 counts the overhanging flange (each side up to h − h_f and 4h_f) in A_cp and p_cp, so the reduction (22.7.3.2) goes too far: φT_cr 23.49 → 28.78 kip-ft, D/C 0.92 → 1.12. The web alone was kept in 2026-10 as conservative (CBC-O10), which is right for the threshold torsion but not here. Recommend: flange included in T_cr for the reduction.
3. **[CALC] ✔ Clear spacing is checked for the outermost tension layer only.** b 12, 2-#8 outside and 6-#8 in the second layer: second layer (12 − 2(1.5 + 0.5) − 6)/5 = 0.40 in clear with 1.5 in cover and #4 stirrups, 1.33 needed (25.2.1), shown PASS. Recommend: every layer.
4. **[CALC] ✔ AASHTO: clear distance between layers uses 1.0 in.** 5.10.3.1.3: the larger of 1.0 in and d_b. #11: 1.00 → 1.41 in. Recommend: change.
5. **[CALC] ✔ AASHTO: compression-controlled strain limit f_y/E_s above 60 ksi.** 5.6.2.1: 0.002 at 60 ksi to 0.004 at 100 ksi by interpolation. f_y 80: 0.00276 → 0.00300; a case at D/C 0.988 becomes 1.008. This answers the open item CBC-O4. Recommend: change.
6. **[CALC] ✔ Crack control with a single tension bar reads N/A.** 24.3.3: the width of the tension face may not be larger than the spacing limit. b 16, 1-#11: 16 in against 8.75 in. Recommend: add.
7. **Per-combination "worst", status and the Validation tab leave out** 22.7.7.1, 5.7.3.5, 5.6.3.3 and the deflection, so they can say PASS while the header chip (correct) says FAIL. Recommend: the same list everywhere.
8. **[CALC] Rows of 5.3 with a load left out are made only for M or V**, not for T, nor for a moment of the other sign (T_u 75 → 90). Recommend: add.
9. [CALC] Lateral support of compression bars counted in the strength (ACI 9.7.6.4, AASHTO 5.10.5) is not checked: add, or a note. 10. [CALC] Effective flange width is entered without the limits of 6.3.2.1: add a check with s_w and ℓ_n. 11. [CALC] Minimum diameter of the torsion bars (9.7.5.2) is worked but not checked. 12. [CALC] Minimum thickness stays FAIL when the deflection passes (9.3.2.1 allows it). 13. [CALC] f_s of the crack control with lightweight concrete uses E_c of normalweight. 14. f_y above 100 ksi only warns. 15. Citations: 22.5.8.5.3 for 22.5.10.5.3; 9.7.5.2 for 9.7.6.3.4; ACI sections named in AASHTO mode.

**ASD Beam Calcs**

16. **✔ Live load moment zero or blank: "RF — ✓", "Section rates adequately", even with M_DL 400 against M_all 25.9 kip-ft.** Recommend: no rating without M_LL+I, and FAIL when M_DL > M_all.
17. The new page starts with M_DL 250 and M_LL+I 400 on a 12 × 18 section: RF −0.56 FAIL before anything is entered. Recommend: blank moments. 18. The sign of the moments in the negative sense is not stated; M_LL+I includes impact and distribution (state it). 19. The MBE worked example of a reinforced concrete T-beam gives 0.92 / 1.55 here (n = 9) and 0.91 / 1.54 there (n = 10): pin it as a test.

**Development & Splice**

20. **[CALC] ✔ The epoxy factor chosen is not checked against c_b.** Table 25.4.2.5 / AASHTO 5.10.8.2.1b: 1.5 when the cover is below 3d_b. #8 with c_b 1.5 in and "other cases (1.2)": ℓ_d 56.9 → 71.2 in. Recommend: REVIEW line when 1.2 is chosen and c_b < 3.5d_b.
21. **[CALC] Bar Schedule: the selected bar's epoxy factor, Class A and K_tr are applied to every size without a mark** (#8 row 34.2 → 42.7 in; Class A 47.4, B 61.7). Recommend: per row, or a note at the row.
22. **[CALC] ✔ Hook location factor 1.0 is described as valid for a wall core.** Table 25.4.3.2 names a column core only (23.9 → 29.9 in). The wording came with edit F5 of 2026-10-04. Recommend: correct the text.
23. [CALC] Hook ψ_r = 1.0 box: the conditions A_th ≥ 0.4A_hs or s ≥ 6d_b are not stated (14.9 → 23.9 in). 24. [CALC] ACI Class B: 1.3 is applied to the 12 in minimum too (#3: 15.6 → 12.0 in, conservative; 25.5.2.1). 25. Ties at a hook at a discontinuous end (25.4.3.4): no note. 26. Citations: 25.5.5.4 for 25.5.5.2; the 1.7 cap is a footnote of Table 25.4.2.5; λ_rc references the other way round.

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: no published example is local; the hand-check regression tests already pinned are `tests/engine/cbc-loads.test.mjs`, `cbc-lineloads.test.mjs`, `cbc-deflection.test.mjs`, the smokes `tests/smoke/cbc-*.mjs` (including `cbc-asd-mbe4.mjs` for the ASD Beam Calcs tab) and the rebar smokes `rebar-big-hook.mjs`, `rebar-comp-lap.mjs`. Reopen when a source is added; not compared (no local copy): ACI SP-17 / MNL-17 or PCA Notes examples (the local ACI 318-19 has no worked examples), and the Mathalino WSD examples for the ASD tab (the item moved here from Concrete Beam ASD). The comparisons are recorded in the fix log and in each test's header.
- 2026-12-10, from the steel-bridge chat (OPOP, engineer: "make that standard across all my apps"): output pop-out windows. **Still to build here** (checked 2026-12-22: the page does not load `shared/popout.js`; the other tools took it on 2026-12-13, fixlog/shared-popout.md). Left out of those PRs because it needs its own design: the three calculators (Capacity, ASD Beam Calcs, Development & Splice) are embedded pages (`srcdoc` frames), each with its own tabs, autosave key and report, so a pop-out window must open one frame's tab with that frame's inputs hidden. Use `shared/popout.js` (its header lists the API). It also covers the retired `ACI Rebar Development Length.html`, now the Development & Splice tab. Display only, no new storage key.
