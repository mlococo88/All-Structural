# Pending: Steel Bridge Design

Open items, decisions for the engineer and notes from other chats for `apps/steel-bridge/`. Rules and format: [README.md](README.md).

## Open (2026-12-03)

- None beyond the known limit below.
- **HYB-1 [CALC] Web yield strength of a hybrid girder whose web is stronger than a flange (2026-12-08).** The engineer recalled that Art. 6.10.1.3 limits the web F_y used in calculations to 120 % of the lower-strength flange's F_y where the web is the stronger. No copy of that text is in the repo and the app applies no such limit: F_yw is used as entered in shear (6.10.9), the web bend-buckling limit (F_yw/0.7), F_yr, the plastic moment (P_w) and ρ of R_h. Example: an HPS70W web with 50W flanges would use 1.2(50) = 60 ksi in place of 70. Applying it would change results (§4). Also to decide: should the new Art. 6.10.1.3 minimum web yield requirement (report section "Hybrid girder", HYB) enter the verdict, the Summary and the Executive summary (today it is shown only in that section and on the card)? See `fixlog/steel-bridge.md` 2026-12-08 HYB.
  - Proposed (overnight run 2026-12-08, awaiting engineer): (a) apply the limit as a cap on the value used, F_yw,calc = min(F_yw, 1.20 F_y of the lower-strength flange), in every place listed above (shear 6.10.9, bend-buckling, F_yr, P_w of M_p, ρ of R_h), with a warning naming the cap and the entered grade; the provision to cite is AASHTO LRFD Art. 6.10.1.3 (hybrid sections), but its exact wording and edition (9th / 10th Ed.) must first be confirmed from the engineer's copy, since no copy is in the repo and the overnight run could not open one. Reason: the web's extra strength cannot be developed with the flanges yielding first, so using the full F_yw overstates shear and web resistance; the cap only ever lowers resistance. (b) Yes, put the Art. 6.10.1.3 minimum-web requirement (F_yw ≥ max(0.70 F_yf,higher, 36 ksi)) into the verdict, the Summary and the Executive summary as an N.G. when failed: it is a "shall" material requirement of the same article, and today a failing section can show an overall OK.

## Audit list (moved from PENDING.md §1a, 2026-12-03)

Checked against the code on 2026-12-02. Items found done or only about the archived single-file app were closed (the comparison table, docs/steel-bridge-comparison.md, marks them). Each question names where it is detailed. **Q** = a question that can change computed results; **S** = a sign-off of something already built and stated in the tool (no result change expected).

**Calculation questions (Q)**
- Known limit (engineer 2026-12-03: build when a project needs it): noncomposite girder in reverse curvature, LTB of both flanges (6.10.8.2.3 / A6.3.3) not built (C-26 / O13).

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
- 2026-12-08, from the steel-bridge chat (engineer's request, all apps): **Verification against published worked examples.** Search the internet for worked, verified example calculations this tool can be checked against (suggested sources: FHWA Steel Bridge Design Handbook design examples (2A/2B, 3-span continuous), FHWA LRFD Steel Girder Superstructure Design Example, NSBA examples, AASHTOWare BrDR steel tutorials, state DOT steel examples). For each example found: enter its inputs, compare every intermediate and final value with the tool's, and record the match or a reasonable explanation of each difference (code edition, assumption, rounding, method). Keep the sources' URLs and the comparison in a test where the example's numbers can be pinned (tests/engine or tests/smoke) and a short summary in the fix log. A difference that points to a wrong result is a **[CALC]** item for the engineer (CLAUDE.md §4): note it here, don't change the calculation without the engineer's decision. Never copy copyrighted text into the repo; cite and paraphrase.
  - Overnight run 2026-12-08 (search recorded, item stays open): web searches found the FHWA LRFD Steel Girder Superstructure Design Example (FHWA NHI-04-041, Dec. 2003, Design Step 3.8, M_p positive / negative), the FHWA Steel Bridge Design Handbook Design Example 2A (FHWA-HIF-16-002, 2015, 7th Ed.; NSBA B952-22, 2022, 9th Ed.) and WisDOT Bridge Manual Ch. 24 (D6.1 method). Every PDF host (fhwa.dot.gov, rosap.ntl.bts.gov, aisc.org, user.eng.umd.edu, abc-utc.fiu.edu, wisconsindot.gov) was blocked by the session's network, and the search summaries gave only fragments (one M_p value without its section), not enough inputs to enter in the engine: nothing pinned. Next time: allow one of those hosts (or put a copy of the PDF where the session can read it), then pin Design Step 3 section properties, M_p (D6.1 cases) and M_n / V_n of NHI-04-041 in `tests/engine/sb-published.test.mjs`.
