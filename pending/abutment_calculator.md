# Pending: Abutment calculator

Open items, decisions for the engineer and notes from other chats for `abutment_calculator.html`. Rules and format: [README.md](README.md).

## Open

Checked against the code 2026-12-03. Done since the 2026-10-20 review and removed here (see the fix log): k_h0 = 1.2·A_s for Site Class A, B, B/C (ABCHK), approach slab (#391, APS), wingwalls attached and independent, pile group efficiency η (piles.etaG), unbalanced water in front of the wall (ABM6), SubLoads BR couple (#1408, #1445–#1449), CE and FR loads (ABCF, 2026-12-03); FR = μ·(DC + DW) and WS on the substructure (ABFR, ABWSS, engineer decision 2026-12-08); keeper block / shear key by shear friction and the stem bar cut-off check (ABKEY, ABCUT, engineer decision 2026-12-08); keeper φ = 1.0 in Extreme Event I and the larger default block (ABKEYPHI, ABKEYDEF), and the stem cut-off as built, confirmed by the engineer 2026-12-08.

- **Strength II** (owner permit vehicle, T.3.4.1-1 γ_LL = 1.35) is not a limit state in the tool. Needs an owner permit-load input (reactions per girder) before it can be added.
  - Proposed (overnight run 2026-12-08, awaiting engineer): add Strength II as a limit state only when an owner permit vehicle is entered (new optional input: permit reactions per girder, P / V_x / V_y like LL), with γ_LL = 1.35 and the other factors of AASHTO LRFD 10th Ed. Table 3.4.1-1 (Strength II row); no permit input = no Strength II rows. Reason: the factor needs a permit load the tool cannot derive.
  - Engineer 2026-12-08: FUTURE UPDATE (the permit input and Strength II rows as proposed, later).
- **Compaction pressure** on the stem and backwall (e.g. Ingold / FHWA-NHI for compacted granular backfill) is not modelled; **strip and line surcharges** (3.11.6.2, Boussinesq) are not modelled either (only the uniform ES q and LS).
  - Proposed (overnight run 2026-12-08, awaiting engineer): compaction: an optional pressure envelope per FHWA-NHI-07-071 / Duncan & Seed (horizontal pressure from a roller line load, capped by the at-rest/passive line), off by default, applied to the stem and backwall Service and Strength checks as EH; strip / line surcharges: AASHTO 10th Ed. 3.11.6.2 Boussinesq (Eq. 3.11.6.2-1 strip, 3.11.6.2-2 line) as ES, an input list of loads with offset and width. Reason: both are code-based and additive; the defaults keep results unchanged.
  - Engineer 2026-12-08: FUTURE UPDATE (compaction and Boussinesq surcharges, later).
- **Anchor bolts (14.8.3) and pedestal design (5.6.5 bearing + 5.7.4 shear friction)** are not designed. The keeper block / shear key by shear friction (5.7.4.3) and the stem bar cut-off (5.10.8.1.2a) were built by the engineer decision of 2026-12-08 (ABKEY, ABCUT; fix log); the anchor bolts and the pedestals stay as notes (the owners detail these by standard sheets).
- **Keeper block (AB-4 built 2026-12-13; corbel rule and defaults decided 2026-12-15).** The block's flexure at the seat (5.6.3.2, 5.6.3.3) and the development of its bars on both sides of the interface (5.7.4.1, 5.10.8) are checked once the block height and the seat embedment are entered (fix log AB-4). Still as stated in the tool: the whole transverse force goes to the keeper (none to the bearings' shear stiffness). Shear friction and flexure are checked separately with the same bars.
  - Engineer 2026-12-15 (corbel rule): "Calculate it but dont make it a failing criteria". Built: the bracket / corbel rule A_s ≥ (2/3)A_vf + A_n (AASHTO LRFD 10th Ed. Eq. 5.8.4.2.2-5) is calculated and worked on Tab 5 §5.6b and in the Report as information only, not a design check (no dashboard row, warning or status change); A_vf = the shear-friction steel the 5.7.4 check requires, A_n = 0 (no tension across the interface in the tool). Fix log ABCORB. Default new project: A_s,req 0.465 in² ≤ 0.93 in² provided (satisfied).
- **Batter piles**: vertical piles only.
  - Proposed (overnight run 2026-12-08, awaiting engineer): leave vertical-only unless asked; batter piles change the rigid-cap statics (axial and lateral from the batter geometry) in shared/pile-group.js, a shared-file change for both this tool and the Retaining Wall Designer. Reason: shared change, needs its own PR and check case.
  - Engineer 2026-12-08: stays as proposed (vertical piles only; flag).
- **Scour, settlement and global stability** (10.6.2.4, 11.6.3.7; MassDOT EE II check flood, CTDOT Extreme Event III): flags and references to the evaluation by others only.
  - Proposed (overnight run 2026-12-08, awaiting engineer): keep as flags and references (evaluation by others): global stability 11.6.3.4 / 11.6.2.3 and settlement 10.6.2.4 need a geotechnical model the tool does not have. Reason: outside the tool's scope.
  - Engineer 2026-12-08: stays as proposed (flags and references only).
- **FR basis (ABFR, 2026-12-08).** FR = μ·(DC + DW) uses the unfactored permanent reactions with γ_FR = 1.00; 14.6.3.1 (H_u = μP_u with the factored reaction) would give a larger force, and Table 14.7.2.5-1 is titled for the service limit state (14.7.2.5: μ at the stress level of the load combination considered). The table values were checked against the 10th Ed. 2026-12-08 (fix log ABPTFE: woven rows corrected, coldest row −49 °F).
  - Engineer 2026-12-08: FR from the factored load is a FUTURE UPDATE.
- **Wind on the substructure: pressure entered (ABWSS, 2026-12-08).** WS on the abutment (3.8.1.2.4) is built (off by default, panel I-8) with the design pressure p_WS entered at the Strength III wind speed (default 0.040 ksf, the proposal's value). Open: whether the tool should compute p_WS by Eq. 3.8.1.2.1-1 (P_z = 2.56×10⁻⁶ V² K_z G C_D, C_D for the substructure) from V_III, and whether the backwall / footing / wing faces should be loaded automatically (now through the added area).
  - Engineer 2026-12-08: computed p_WS is a FUTURE UPDATE.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->

- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/smoke/abutment-published.mjs` (FHWA-NHI-04-041 Design Step 7, fix log ABPUB). Reopen when a source is added; not compared (no local copy): the Arizona DOT Example 2.1. The comparisons are recorded in the fix log and in each test's header.
