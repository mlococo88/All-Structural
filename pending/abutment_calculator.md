# Pending: Abutment calculator

Open items, decisions for the engineer and notes from other chats for `abutment_calculator.html`. Rules and format: [README.md](README.md).

## Questions for the engineer

Answered 2026-12-23 ("make the new defaults") and built for new projects (fix log ABNEW): FR by the factored reaction, the approach slab's volume deducted from the soil over the heel, the wind pressure on the substructure computed from the site's wind speed.

Answered 2026-12-23 ("go with your recommendations on all three") and built: p-multipliers by pile row (fix log ABROW), the bridge seat factor m for a stress that is not uniform (ABM56), bottom tension in the heel of a spread footing and the failing row for q_n = 0 (ABHBS, ABQN0).

Answered 2026-12-23 ("fix both gaps") and built: the piles checked in every load combination (fix log ABRPC), the largest shear along the heel (ABHV).

1. **[CALC] Heel top moment, section used (found while building ABHV, 2026-12-23).** M_u for the top bars is taken at the stem back face. With a pile row close behind the stem the largest top moment is at that row: three rows at 7 ft, heel 10 ft, 41.4 kip-ft/ft at the row against 34.5 at the face; two rows at 11 ft, heel 6 ft, 6.2 against 0 (φM_n about 150 in both). No difference on spread footings (8 cases) or on the default pile grid. Recommended: take the largest top moment along the heel, as the bottom moment and the shear.
2. **[CALC] Heel shear beside a pile row (ABHV, 2026-12-23).** The shear is taken at the pile's center line. AASHTO LRFD 10th Ed. 5.7.3.2 permits the section d_v from the pile face where the pile reaction compresses the end region, which would lower V_u next to a row. Kept as is (conservative) unless a heel on piles fails by it.

Calculation review of 2026-12-23 against AASHTO LRFD 10th Ed.: its findings are fixed (fix log ABR10, ABSEAT, ABRW). The parts left out of it were compared 2026-12-23: the K_PE values against the printed Figure A11.4-2 (c = 0; every point on its marker), the friction coefficients against Table 14.7.2.5-1 (all 48 values equal), the bearing area rule of 5.6.5 (agrees; the choice for a stress that is not uniform is ABM56) and the pile group effects (ABROW).

## Open

Checked against the code 2026-12-03. Done since the 2026-10-20 review and removed here (see the fix log): k_h0 = 1.2·A_s for Site Class A, B, B/C (ABCHK), approach slab (#391, APS), wingwalls attached and independent, pile group efficiency η (piles.etaG), unbalanced water in front of the wall (ABM6), SubLoads BR couple (#1408, #1445–#1449), CE and FR loads (ABCF, 2026-12-03); FR = μ·(DC + DW) and WS on the substructure (ABFR, ABWSS, engineer decision 2026-12-08); keeper block / shear key by shear friction and the stem bar cut-off check (ABKEY, ABCUT, engineer decision 2026-12-08); keeper φ = 1.0 in Extreme Event I and the larger default block (ABKEYPHI, ABKEYDEF), and the stem cut-off as built, confirmed by the engineer 2026-12-08.

- **Compaction pressure** on the stem and backwall: held 2026-12-22, a document is needed. AASHTO LRFD 10th Ed. 3.11.2 requires the added pressure to be considered where compaction equipment works within half the wall height behind the wall, but gives no method; C3.11.2 refers to Clough and Duncan (1991). No local reference gives a method or its numbers (searched 2026-12-22: the 43 of 50 PDFs with searchable text; the temporary works guide, a scan, by eye; the other six are scans or files not readable here, on other subjects). Needed: Clough and Duncan (1991), *Earth Pressures* (Foundation Engineering Handbook, 2nd Ed., Ch. 6), or Duncan, Williams, Sehn and Seed (1991), ASCE J. Geotech. Eng. 117(12), or an owner / FHWA design pressure for compacted backfill. The tool now states in Tab 1 §1.0 that this pressure is not included. (Strip, line and point surcharges: built, fix log ABSTS.)
- **Keeper block (AB-4 built 2026-12-13; corbel rule and defaults decided 2026-12-15).** The block's flexure at the seat (5.6.3.2, 5.6.3.3) and the development of its bars on both sides of the interface (5.7.4.1, 5.10.8) are checked once the block height and the seat embedment are entered (fix log AB-4). Still as stated in the tool: the whole transverse force goes to the keeper (none to the bearings' shear stiffness). Shear friction and flexure are checked separately with the same bars.
  - Engineer 2026-12-15 (corbel rule): "Calculate it but dont make it a failing criteria". Built: the bracket / corbel rule A_s ≥ (2/3)A_vf + A_n (AASHTO LRFD 10th Ed. Eq. 5.8.4.2.2-5) is calculated and worked on Tab 5 §5.6b and in the Report as information only, not a design check (no dashboard row, warning or status change); A_vf = the shear-friction steel the 5.7.4 check requires, A_n = 0 (no tension across the interface in the tool). Fix log ABCORB. Default new project: A_s,req 0.465 in² ≤ 0.93 in² provided (satisfied).
- **Wind on the substructure: loaded faces (ABWSS 2026-12-08).** Still open: whether the backwall, footing and wing faces should be loaded automatically (now through the added area of panel I-8).

## Decided: not in this tool

- Batter piles (vertical piles only), scour, settlement and global stability (flags and references only): engineer 2026-12-08.
- Anchor bolts (14.8.3) and pedestal design (5.6.5, 5.7.4): notes only; the owners detail these by standard sheets (engineer 2026-12-08).
- Hand-off of the independent wingwall to the Retaining Wall Designer: engineer 2026-12-13.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->

- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/smoke/abutment-published.mjs` (FHWA-NHI-04-041 Design Step 7, fix log ABPUB). Reopen when a source is added; not compared (no local copy): the Arizona DOT Example 2.1. The comparisons are recorded in the fix log and in each test's header.
