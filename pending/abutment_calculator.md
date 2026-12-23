# Pending: Abutment calculator

Open items, decisions for the engineer and notes from other chats for `abutment_calculator.html`. Rules and format: [README.md](README.md).

## Questions for the engineer

Asked 2026-12-22. Engineer, 2026-12-22: "add the questions to the pending log for each and we will address later". The tool runs as described until answered.

1. **[CALC] Friction force FR: should the factored reaction be the default for new projects?** Now μ·(DC + DW), unfactored (your decision 2026-12-08); AASHTO LRFD 10th Ed. 14.6.3.1 asks for the factored reaction at the strength and extreme event limit states. Default project, Strength I: 23.3 against 59.2 kip; stem flexure D/C 0.395 → 0.432, bearing 0.907 → 0.951. Recommended: yes. Details: "FR basis" below.
2. **[CALC] Approach slab: should the soil weight over the heel leave out the slab's volume by default?** It is counted twice now (your decision 2026-11-10: "leave as is", reported then as conservative). It is not conservative for eccentricity (D/C 0.429 → 0.445) and sliding (0.782 → 0.797). Recommended: yes. If yes: for new projects only, or for all? Details: "Soil over the heel" below.
3. **[CALC] Wind on the substructure: is the 0.040 ksf default still right?** It equals about 99 mph. Eq. 3.8.1.2.1-1 gives 0.054 ksf at 115 mph, exposure C (AASHTO LRFD 10th Ed. 3.8.1.2.3b). Recommended: for new projects, compute it from the site's wind speed; the option is in the tool.

Calculation review of 2026-12-23 against AASHTO LRFD 10th Ed.: its findings are fixed (fix log ABR10, ABSEAT). Not compared in that review: the K_PE chart, the p-multipliers, the bearing area text of 5.6.5 and the friction coefficients behind FR.

## Open

Checked against the code 2026-12-03. Done since the 2026-10-20 review and removed here (see the fix log): k_h0 = 1.2·A_s for Site Class A, B, B/C (ABCHK), approach slab (#391, APS), wingwalls attached and independent, pile group efficiency η (piles.etaG), unbalanced water in front of the wall (ABM6), SubLoads BR couple (#1408, #1445–#1449), CE and FR loads (ABCF, 2026-12-03); FR = μ·(DC + DW) and WS on the substructure (ABFR, ABWSS, engineer decision 2026-12-08); keeper block / shear key by shear friction and the stem bar cut-off check (ABKEY, ABCUT, engineer decision 2026-12-08); keeper φ = 1.0 in Extreme Event I and the larger default block (ABKEYPHI, ABKEYDEF), and the stem cut-off as built, confirmed by the engineer 2026-12-08.

- **Compaction pressure** on the stem and backwall: held 2026-12-22, a document is needed. AASHTO LRFD 10th Ed. 3.11.2 requires the added pressure to be considered where compaction equipment works within half the wall height behind the wall, but gives no method; C3.11.2 refers to Clough and Duncan (1991). No local reference gives a method or its numbers (searched 2026-12-22: the 43 of 50 PDFs with searchable text; the temporary works guide, a scan, by eye; the other six are scans or files not readable here, on other subjects). Needed: Clough and Duncan (1991), *Earth Pressures* (Foundation Engineering Handbook, 2nd Ed., Ch. 6), or Duncan, Williams, Sehn and Seed (1991), ASCE J. Geotech. Eng. 117(12), or an owner / FHWA design pressure for compacted backfill. The tool now states in Tab 1 §1.0 that this pressure is not included. (Strip, line and point surcharges: built, fix log ABSTS.)
- **Keeper block (AB-4 built 2026-12-13; corbel rule and defaults decided 2026-12-15).** The block's flexure at the seat (5.6.3.2, 5.6.3.3) and the development of its bars on both sides of the interface (5.7.4.1, 5.10.8) are checked once the block height and the seat embedment are entered (fix log AB-4). Still as stated in the tool: the whole transverse force goes to the keeper (none to the bearings' shear stiffness). Shear friction and flexure are checked separately with the same bars.
  - Engineer 2026-12-15 (corbel rule): "Calculate it but dont make it a failing criteria". Built: the bracket / corbel rule A_s ≥ (2/3)A_vf + A_n (AASHTO LRFD 10th Ed. Eq. 5.8.4.2.2-5) is calculated and worked on Tab 5 §5.6b and in the Report as information only, not a design check (no dashboard row, warning or status change); A_vf = the shear-friction steel the 5.7.4 check requires, A_n = 0 (no tension across the interface in the tool). Fix log ABCORB. Default new project: A_s,req 0.465 in² ≤ 0.93 in² provided (satisfied).
- **FR basis (built 2026-12-22 as an option, fix log ABFRB; one point for the engineer).** Panel I-10 now offers μ·(DC + DW) unfactored (default, engineer decision 2026-12-08) or μ·P_u with the factored reaction of each combination. AASHTO LRFD 10th Ed. 14.6.3.1 (Eq. 14.6.3.1-1) asks for the factored one at the strength and extreme event limit states, so the default is below the code force (default project, Strength I: 23.28 kip against 59.22 kip, stem M_u 119.5 against 130.9 kip-ft/ft). Tab 1 §1.6b shows both. Default for new projects: question 1 above.
- **Wind on the substructure: loaded faces (ABWSS 2026-12-08, ABWSP 2026-12-22).** The pressure can be entered (default 0.040 ksf) or computed by Eq. 3.8.1.2.1-1 (fix log ABWSP). Still open: whether the backwall, footing and wing faces should be loaded automatically (now through the added area).
- **Soil over the heel and the approach slab (EV overlap; for the engineer, 2026-12-22).** With an approach slab, the soil weight over the heel runs to the full soil height, so the slab's volume there is counted twice. Engineer 2026-11-10: "leave as is" (it was reported as conservative). It is not conservative where the weight helps: default project with the slab on, 33.0 of 501.6 kip; deducting it raises the eccentricity D/C 0.429 → 0.445 and, where the final stage governs, sliding 0.782 → 0.797 (toe +0.4 %), and lowers bearing 0.835 → 0.834 and heel shear by 3 %. The default is kept; the deduction is a choice in panel I-0b and Tab 1 §1.2 shows the checks both ways (fix log ABEVN). Default: question 2 above.
- **[CALC] Spread footing, bottom tension in the heel** (seen while fixing ABRW, 2026-12-23). Where the bearing pressure under the heel gives more moment than the loads on it (the resultant toward the heel; seen with an integral abutment on a spread footing, 7.7 kip-ft/ft in one case), the net upward moment is taken as 0 and no bottom steel is checked. On piles this is checked since ABRW (Tab 5 §5.4a). Suggested: the same section for a spread footing.
- **[CALC] A combination with q_n = 0** (only with q_n computed from the soil parameters) is skipped in the bearing check with an error message, so the bearing row can still read PASS. Suggested: fail the row, as for a resultant off the base (ABRW).

## Decided: not in this tool

- Batter piles (vertical piles only), scour, settlement and global stability (flags and references only): engineer 2026-12-08.
- Anchor bolts (14.8.3) and pedestal design (5.6.5, 5.7.4): notes only; the owners detail these by standard sheets (engineer 2026-12-08).
- Hand-off of the independent wingwall to the Retaining Wall Designer: engineer 2026-12-13.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->

- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/smoke/abutment-published.mjs` (FHWA-NHI-04-041 Design Step 7, fix log ABPUB). Reopen when a source is added; not compared (no local copy): the Arizona DOT Example 2.1. The comparisons are recorded in the fix log and in each test's header.
