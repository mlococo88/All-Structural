# Pending: Abutment calculator

Open items, decisions for the engineer and notes from other chats for `abutment_calculator.html`. Rules and format: [README.md](README.md).

## Open

Checked against the code 2026-12-03. Done since the 2026-10-20 review and removed here (see the fix log): k_h0 = 1.2·A_s for Site Class A, B, B/C (ABCHK), approach slab (#391, APS), wingwalls attached and independent, pile group efficiency η (piles.etaG), unbalanced water in front of the wall (ABM6), SubLoads BR couple (#1408, #1445–#1449), CE and FR loads (ABCF, 2026-12-03).

- **Strength II** (owner permit vehicle, T.3.4.1-1 γ_LL = 1.35) is not a limit state in the tool. Needs an owner permit-load input (reactions per girder) before it can be added.
- **Compaction pressure** on the stem and backwall (e.g. Ingold / FHWA-NHI for compacted granular backfill) is not modelled; **strip and line surcharges** (3.11.6.2, Boussinesq) are not modelled either (only the uniform ES q and LS).
- **Keeper blocks / anchor bolts / shear key** (14.8.3, 5.7.4.3 / 5.8.4 shear friction): notes and owner flags only, no design.
- **Stem bar cut-offs and pedestal design**: the stem is designed at the base and at the shelf only; no cut-off location check (5.10.8.1.2) and no pedestal design.
- **Batter piles**: vertical piles only.
- **Scour, settlement and global stability** (10.6.2.4, 11.6.3.7; MassDOT EE II check flood, CTDOT Extreme Event III): flags and references to the evaluation by others only.
- **PTFE / sliding bearing friction coefficient** is not computed here: FR is entered (or imported from SubLoads) as reactions. WS on the substructure (the stem and wings) is not applied.
- **Hand-offs:** SubLoads sends A_s but not the site class or the owner, so k_h0 = 1.2·A_s for Site Class A, B, B/C must be selected here by hand. Independent wingwall → Retaining Wall Designer hand-off not built.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-03, from the Steel Bridge chat (#1830): the smoke `tests/smoke/abutment-subloads-exchange.mjs` (section B2, SubLoads pull) fails on main since 62ca87a2 (ABCF, CE/FR loads): its check "the location offered in the bridge-wide group; information: BR / CE height row, no TU / WS / WL, LS or ΔP_AE row" fails (CI smokes shard 5, red on main and on every PR). It looks like the test was not updated for the new CE row, not like a wrong result. Suggested fix: bring the smoke's expected rows in line with ABCF, or fix the picker if the row is wrong.
