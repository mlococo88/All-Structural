# Pending: Abutment calculator

Open items, decisions for the engineer and notes from other chats for `abutment_calculator.html`. Rules and format: [README.md](README.md).

## Open

- **abutment:** k_h0 = 1.2·A_s for Site Class A, B, B/C (11.6.5.2.1) not applied (Substructure Loading does apply it).
- **Abutment calculator — open items (review 2026-10-20, see scratchpad abrev2/review.md):**
  - Approach slab module — done 2026-10-20 (#391, fixlog APS: LS removal per MassDOT 3.3.1.3 / CTDOT CT11.1 / AASHTO 3.11.6.5, slab DC+HL-93 reaction on a backwall shelf, shelf corbel 5.8.4.2, integral sliding friction, slab one-way design, EE inertia). DOT rules: CTDOT 11.14CT 16 ft × 1.25 ft, skew ≤ 35° follows skew, required on State highways; MassDOT 3.10.4 / RIDOT 11.3.2 required with integral abutments, sliding at the abutment.
  - Keeper blocks / anchor bolts / shear key (14.8.3); settlement (10.6.2.4) and global stability (11.6.3.7) beyond flags; scour cases (MassDOT EE II check flood, CTDOT Extreme Event III); CE, FR/PTFE, Strength II, WS on the substructure; pile group effects and batter piles; compaction pressure, water head, strip surcharge; stem bar cut-offs, pedestal design.
  - Hand-offs: SubLoads → abutment owner and site class (and CE/FR/BR couple); independent wingwall → Retaining Wall Designer.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-03, from the Steel Bridge chat (#1830): the smoke `tests/smoke/abutment-subloads-exchange.mjs` (section B2, SubLoads pull) fails on main since 62ca87a2 (ABCF, CE/FR loads): its check "the location offered in the bridge-wide group; information: BR / CE height row, no TU / WS / WL, LS or ΔP_AE row" fails (CI smokes shard 5, red on main and on every PR). It looks like the test was not updated for the new CE row, not like a wrong result. Suggested fix: bring the smoke's expected rows in line with ABCF, or fix the picker if the row is wrong.
