# Pending: Steel Beam Design - AISC 15th

Open items, decisions for the engineer and notes from other chats for `Steel Beam Design - AISC 15th.html`. Rules and format: [README.md](README.md).

## Questions for the engineer

Findings of the review of 2026-12-24 (whole tool: strength, detailing, inputs, outputs). None is changed in the code; each needs a decision (CLAUDE.md §4). "Unsafe" = the tool can pass a design that the provision does not. The first and second numbers are the tool's result now and the result with the change. ✔ = run a second time in the tool while writing this list; the others come from one run of the review.

**Unsafe, or can hide a failing check**

1. **[CALC] ✔ Composite: the slab and deck weight is not in the final strength combinations, and nothing says so.** The Dead case holds only the tributary DL pressure and the self weight; the construction stage works out the slab weight on its own. W18X35, 40 ft, 10 ft spacing, default slab, DL 15 psf, LL 40 psf: slab + deck 10(6/12)(145) + 20 = 745 plf missing; M_u 172 → 351 kip-ft, D/C 0.284 → 0.578. Recommend: with composite on, compare the Dead load in the combinations with the pre-composite dead load and show a REVIEW line when it is smaller; option to add the slab as its own Dead load.
2. **[CALC] ✔ Composite, shored: the total deflection leaves the slab, deck and self weight out, while the note beside it says that the entire dead load is included.** `constructionStage`, `(out.shored?0:out.dPreNet)`. Same beam: total 0.446 in, D/C 0.223 PASS; w = 0.780 klf on I_LB adds about 0.87 in (more with long-term I). Recommend: add 5wL⁴/(384EI_LB) of the pre-composite load when shored.
3. **[CALC] ✔ Composite with the tributary generator off and no beam spacing: construction tributary width 0 and b_eff = L/8 each side.** W18X35, 40 ft: pre-composite D/C 0.307 PASS; with 10 ft entered 9.76 FAIL. Recommend: spacing required (input error), not blank = none (I3.1a needs it).
4. **[CALC] ✔ Compression: L_cy and L_cz default to the unbraced length of the TOP flange.** A brace at one flange does not hold the section against twist (E4) nor the other flange. W18X50, 30 ft, L_b 5 ft top and bottom taken as column braces: φP_n 534.9; twist free over 30 ft 281.8; no brace at all 69.8 kip. Recommend: default L_cy, L_cz = the member length, with a note; the shorter length entered on purpose.
5. **[CALC] ✔ Cantilever columns get K = 1.0 without a word.** W8X31, 15 ft, fixed-free, P_u 150: 0.652; with K = 2.1 (Commentary Table C-A-7.1) 2.55. Recommend: a REVIEW line when an end is free and K_x or K_y = 1.0.
6. **✔ Entered T_u without a torsion case is ignored and the page stays "all pass".** T_u = 20 kip-in: no torsion row, no warning. Recommend: REVIEW line "T_u entered, torsion not evaluated". Also: with a small torsion case, the entered T_u is still ignored.
7. **[CALC] ✔ Torsion case "one end warping fixed" (conc_pf): the fixed end is always the left one**, although the location is measured from the left. The same W12X40 propped beam and its mirror image: 8.41 against 6.66. Recommend: take the fixed end from the supports, or ask for it.
8. **[CALC] ✔ Negative entries pass.** Member mode: service load −6 klf gives a deflection D/C of −1.40 PASS (+1.40 FAIL for +6); a negative reaction R skips every J10 check (R = 90 kip: 1.48 and 2.51). Recommend: |value| in both.
9. **✔ J10 with only one bearing length entered.** W16X26 with 40 kip at midspan and only the support length entered: WLC 0.67; with 1 in at the load 1.08 FAIL. The load point is skipped in silence. Recommend: REVIEW line for each concentrated force without a bearing length.
10. **✔ Live load is on all spans at once; no pattern loading and no message on the results.** Three 30 ft spans: live deflection 0.651, with spans 1 and 3 loaded 0.897. Recommend: note on the Summary for two spans or more now; pattern cases later.
11. **✔ Snow deflection rows are off by default.** A beam with snow as its only variable load shows 0.320 (dead only); with the rows on 0.868. An imported roof live load has no service row at all. Recommend: switch a row on when its load case is not zero.
12. **[CALC] Batch: a negative M_ux row gets the positive composite strength** (0.589 → 1.234). Recommend: bare steel for M_ux < 0, as in beam mode.
13. **[CALC] Composite studs: the number between a concentrated load and the nearest zero moment is not checked** (I8.2c). Recommend: add the check for point loads, or a note.
14. **[CALC] J10.5 web compression buckling and J10.7 unframed ends are not evaluated** (a pair of opposite forces: 1.32 FAIL case). Recommend: add J10.5; note for J10.7.
15. **[CALC] Continuous composite beams: deflection with I_LB over the full length** although the negative regions are bare steel; b_eff of the longest span used in every span. Recommend: note now; per-span b_eff.

**Other**

16. [CALC] Member mode: H3.3 leaves out the self-weight moment. 17. [CALC] `cant_conc` applies the torque twice (conservative). 18. [CALC] Square HSS gets the LTB limit state (F7.4 User Note: does not apply; conservative). 19. [CALC] Deflected shape of multi-span beams with applied couples drifts (up to −14 % against a direct solution). 20. [CALC] F4: a_w limit of 10 not applied. 21. [CALC] Edge beams: the slab overhang is not in the construction tributary width. 22. [CALC] Lightweight concrete with f′c above 6 ksi accepted (I1.3). 23. No reversed wind combinations by default. 24. Default "top flange continuously braced" hides LTB until it is unticked: state it on the Summary. 25. Composite detailing NGs (stud spacing, height, cover) never reach the Summary. 26. 7/8 in studs marked NG in a solid slab; minimum pitch 6d where 4d applies in deck ribs. 27. Citations: F6.2(c) for F6.3, F8.2(c) for F8.3, I8.2 for I8.1, I3.2a(a)/(b), Eq. numbers C-I3-6/-7 the other way round.
28. SBD-O5 (kept 2026-10 as conservative): the calculated C_b window is cut at the inflection points. One case went the other way, 0.945 with it and 1.058 with the window over the full unbraced length. Reopen?

## To check in past work (engineer)

- 2026-12-22: batch rows with a thin round HSS and a blank L_x used L_bx as the member length for torsion and shear (#2131). Example, HSS20x0.250: φT_n 291.9 → 231.4 kip-ft. Reopen such batches and enter L_x.

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
