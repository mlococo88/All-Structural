# Pending: Steel Bridge Design

Open items, decisions for the engineer and notes from other chats for `apps/steel-bridge/`. Rules and format: [README.md](README.md).

## Open (2026-12-03)

- 2026-12-08, from the steel-bridge chat (SBPUB-1) **[CALC]**: `engine/flexure.js` `ltbFnc` uses F_yr = max(min(0.7F_yc, F_yw), 0.5F_yc) for the LTB resistance too (Eqs. 6.10.8.2.3a-2 and -5). AASHTO LRFD 10th Ed. Art. 6.10.8.2.3a defines F_yr there as 0.5F_yc for longitudinally unstiffened webs; the min(0.7F_yc, F_yw) ≥ 0.5F_yc form is the FLB F_yr of 6.10.8.2.2 (and the 9th Ed. one). Unconservative in the inelastic LTB range. Check case (FHWA-NHI-15-058 pier section: 14 x 2-3/4 compression flange, D_c = 30.39 in, t_w = 0.5 in, F_y = 50 ksi, L_b = 20 ft, C_b = 1.0): r_t = 3.799 in, L_p = 100.65 in; app F_yr = 35 ksi, L_r = 343.57 in, F_nc = 41.40 ksi; with F_yr = 25 ksi, L_r = 406.52 in, F_nc = [1 − 0.5(240 − 100.65)/(406.52 − 100.65)]50 = 38.61 ksi (C_b = 1.294: 50.00 vs 49.96 ksi). The MIDAS MCT generator (index.html) already uses 0.5F_yc (fixlog/index.md #347). The same code is in GirderDetail's archived copy (parity tests). Question for the engineer: change the LTB F_yr to 0.5F_yc (keep the FLB F_yr)? The known limit below stays.
  - 2026-12-08, from the main chat: the engineer left SBPUB-1 to this app's chat to decide and build. Checked in AASHTO LRFD 10th Ed. Art. 6.10.8.2.3a: F_yr for LTB is 0.5F_yc for longitudinally unstiffened webs (smaller of 0.5F_yc and F_crw if stiffened).

## Audit list (moved from PENDING.md §1a, 2026-12-03)

Checked against the code on 2026-12-02. Items found done or only about the archived single-file app were closed (the comparison table, docs/steel-bridge-comparison.md, marks them). Each question names where it is detailed. **Q** = a question that can change computed results; **S** = a sign-off of something already built and stated in the tool (no result change expected).

**Calculation questions (Q)**
- Known limit (engineer 2026-12-03: build when a project needs it): noncomposite girder in reverse curvature, LTB of both flanges (6.10.8.2.3 / A6.3.3) not built (C-26 / O13).

**Decided 2026-12-08 (engineer):** SBLTB (SBPUB-1), F_yr of lateral-torsional buckling, AASHTO LRFD 10th Ed.: (1) 6.10.8 LTB uses F_yr = 0.5F_yc (Art. 6.10.8.2.3a, Eqs. 6.10.8.2.3a-2 and -5) in the inelastic equation and in L_r, for every caller (Flexure, deck placement, overhang, the rolled W diaphragm); 6.10.8 FLB keeps max(min(0.7F_yc, F_yw), 0.5F_yc) (Art. 6.10.8.2.2); (2) App. A6 LTB uses F_yr = 0.5F_yc for welded and 0.7F_yc for rolled sections (Art. A6.3.3.1, Eqs. A6.3.3.1-2 and -5) in M_nc,LTB and L_r; A6 FLB keeps its F_yr (Art. A6.3.2); (3) App. A6 FLB k_c = 0.76 for rolled shapes, Eq. A6.3.2-6 only for built-up sections (rolled = on a rolled-shape segment). Built: fixlog/steel-bridge.md 2026-12-08 SBLTB. Follow-up answers (engineer, 2026-12-08): the overhang OH2 LTB takes F_yr = 0.5F_yc too (kept as built); at a joint between a rolled-shape segment and a built-up segment, the built-up values (A6 k_c, LTB F_yr) govern (SBLTB2, fixlog).

**Decided 2026-12-08 (engineer):** HYB-1, hybrid girders: (a) the web yield strength used in every calculation is min(F_yw, 1.20 F_y of the lower-strength flange), with a warning where the cap applies (AASHTO LRFD 10th Ed. Art. 6.10.1.3); (b) the Art. 6.10.1.3 minimum web yield strength now enters the verdict, the Summary and the Executive summary (N.G. when it fails). Built: fixlog/steel-bridge.md 2026-12-08 HYB-1. The minimum-web requirement and the App. A6 condition F_yw ≤ 70 ksi use the web grade as specified (stated in the tool).

**Decided 2026-12-05 (engineer):** LLDF spacing stays per girder (interior: average of the two adjacent bays; exterior: the adjacent bay), as built; lldf.html is to change back to this (note in pending/lldf.md).

**Decided 2026-12-03 (engineer):** construction R_h keeps the computed value (6.10.1.10.1) at deck placement (fixlog SBDEC6); diaphragm fatigue (GD9) a note in the tool, not checked (SBDEC6); the rating options MBV-1, LPR 1, 2, 5, 6, 8 and MBV 1, 3, 5–8 stay options the user sets, with the current defaults (SBDEC6). The other audit questions were accepted as built or built (fixlog SBAPPR4, which lists them; the tensile portion #1368 kept as built at the engineer's request to use judgement). Also: MassDOT mountable sidewalk takes the two live-load cases (GD16, fixlog MCURB); MassDOT "two adjacent beams" negative share set to 0 (GD14, fixlog GD14); accepted as built (fixlog SBAPPR5): RCURB m on LL+IM only, GD15, GD17, GD20, the skew f_ℓ items #1642 (2), (3), (5)–(9), N3, N4 (2) and (4), BEFF (1), (2), (4), SBALLOW2, LGA mapping D1–D9 (#1643, also SBAPPR4).

**Decided 2026-12-02 (engineer):** every sign-off of the audit (no result change) approved as a group, listed in fixlog/steel-bridge.md SBAPPR3; LLDF section stays at mid-span (C-10 closed); CP2 at stiffener / connection-plate weld toes stays with the Fatigue tab's Cp-stiff detail, the Shear tab notes it (C-30 closed).

**Larger work (offered; engineer 2026-12-03: none requested now except "both LL deflection cases shown", built in #1830)**
- Auto design parity on the 15 pending projects (C-25, F-14).
- Ports from the old app: framing checks X1–X4 and owner skew warnings (F-4); flange-stress plots (F-2); jacking / seismic reaction columns (F-3, needs a §4 callout and the load basis).
- Auto design: diaphragm shapes (F-5); per-bay stiffener design (F-6); steel grade as a design variable (needs prices per grade, GD66 (e)).
- MassDOT exterior sidewalk beam Case I / II (3.5.3.11; DF6 warning today, GD63 (c)).
- Paper-space DXF layouts (F-12; needs an R2000+ writer in shared/dxf.js): still wanted?
- Design-basis manual as a report appendix (F-11).
- Rating: fixed 30 ft headway and the NRL vehicle (shared/moving-load.js, shared/vehicles.js); deck Extreme Event II overhang (A13.4) and minimum reinforcement 5.6.3.3.
- Blocked on documents (§2): RIDOT / CTDOT / MassDOT standard details (GD38 (e)).

## From the archived ST-Girder / GirderDetail apps (moved from PENDING.md)

- **ST-Girder:** RIDOT 6d minimum pitch not in the ownerRules hand-off; GirderDetail's example 7/8 × 4 in. studs fail h/d ≥ 5.0.
- **GirderDetail:** the Bearing stiffeners module has no flange grade / continuity input for the hybrid rule (note only).

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-03, from the ps-bridge chat (PSFIL): PS Bridge's section fills (`apps/ps-bridge/ui/fills.js`) adapt this app's SFIL stipple (`engine/drawings.js` `stipple`, `inPoly`, `hsh`) and add holes (girder voids) and band SOLIDs. Move both to one shared file later (CLAUDE.md §3); until then a change to the stipple here should be copied there.
- 2026-12-08, from the steel-bridge chat (engineer's request, all apps): **Verification against published worked examples** (SBPUB, 2026-12-08: compared from the local PDF; test `tests/engine/sb-published.test.mjs`).
  - Compared: FHWA-NHI-15-058, *LRFD for Highway Bridge Superstructures - Design Examples* (Aug. 2015, AASHTO LRFD 7th Ed. + 2015 interims), steel example, Design Step 3 (pp. 3-3 to 3-70): the 2015 update of NHI-04-041. Interior girder, positive section at 0.4L and the pier section.
  - Matched (to the example's rounding): every section property of Tables 3-4 and 3-5 (steel, 3n, n, steel + bars); positive M_p (7535.4 exact vs 7538 kip-ft from rounded arms), Y-bar, D_cp = 0, M_AD, M_y (4677 kip-ft), M_n = 1.3R_hM_y = 6080 kip-ft, ductility 0.42D_t; Strength I and Service II flange stresses at both sections; pier PNA, D_c = 30.39 in, R_b = 1.0, λ_f, λ_pf, r_t, F_nc = 50 ksi with the example's C_b = 1.294, f_bu = 48.67 ksi; V_n unstiffened 305.6 and stiffened (d_o = 120 in) 515.8 kip; K_g of the regions and the interior-girder distribution factors (0.472 / 0.696 / 0.750 / 0.935); Category C' fatigue: Fatigue I, (ΔF)_n = 12.0 ksi.
  - Differences explained (pinned with the reason): edition (L_p factor 1.0 → 1.1; C_b equation; fatigue γ 1.50/0.75 → 1.75/0.80, so the C' ADTT threshold 745 → 974 and the Fatigue I range 11.24 → 13.11 ksi); assumption (D_t of M_n counts the haunch, 66.375 vs 63.625 in, same M_n here); the example's L_r = 23.98 ft is close to π r_t √(E/F_yc), not √(E/F_yr).
  - Still open: the FHWA Steel Bridge Design Handbook Design Example 2A (FHWA-IF-12-052, 5th Ed.) is App. A6 / moment redistribution at the pier, which this app does not have; not compared. SBPUB-1 (the LTB F_yr) decided 2026-12-08 and built (SBLTB, Audit list above).
