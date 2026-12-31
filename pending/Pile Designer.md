# Pending: Pile Designer

Open items, decisions for the engineer and notes from other chats for `Pile Designer.html`. Rules and format: [README.md](README.md).

## Engineer checks and decisions (moved from ENGINEER_CHECKS.md, 2026-12-28)

The tool runs as described until answered; "rec" is the recommendation it follows. Some may have been settled since by a later fix: check the fix log first.

- **B1, result changed in the 2026-10-12 sweep, please review** (#144): Micropile casing tension through threaded joints now **0 %** by default (FHWA: neglect unless joint capacity is documented); old projects too. Default tension capacity 626 → 53 kip. Enter the supplier's joint efficiency if documented.
- Confirm micropile group widths (f_m on casing OD, η/block on d_h)
- O50: should toggle-off Group rows follow the web direction
- GEC 12 section for the corrosion allowance (GEC 12 is not in the references)
- Typed M_max with no LPILE profile now fails the uncased check — import the profile
- Small: CFST M_r φ, Extreme φ on CFST/block factors
- Map Client/Date to shared project info?
- 2026-11-07 decisions (PDA-H2, M1, M3, M4/M5, M6, L6; see the fix log): Module 10 automatic with stickup/scour; uncased P–M as a linear interim with the bar-only φM_n; plunge bond τ 0.15 ksi on the inner casing surface at φ_CC and bar development λ_er = force/f_yA_b with other λ = 1.0; Davisson E_s = smaller S_u, 25 % below 3B, group reduction always on; group-uplift block with buoyant γ, soil only; self-weight γ_DC 1.25, not credited in uplift

## Open

- **Pile Designer — open items (review 2026-10-20, see scratchpad pdrev/review.md):** Nordlund/β/CPT/rock-socket static methods; t-z / q-z neutral plane analysis (C3.11.8 recommends it over the simplified one built 2026-12-22, PDNP; its reference, FHWA GEC 12 / Hannigan et al. 2016, is not in the local library), downdrag settlement (10.7.2.5) and group settlement (10.7.2.3); battered piles; pipe, concrete-filled and prestressed piles; liquefaction/seismic; pier pile-cap design (no tool covers it); §6 work for H-pile modules 01/03–09; interactive figures like the abutment's (the interaction figure was rebuilt 2026-12-24, PDPM).
  - Proposed (overnight run 2026-12-08, awaiting engineer): these are new features, not fixes, and each needs its own scope decision. Suggested order, highest value first: (3) Nordlund and β static methods for H-piles in sand (10.7.3.8.6), so the SPT method is no longer the only one; (5) the rest (pipe and prestressed piles, battered piles, seismic, pier cap) as separate tools or modules.
  - Engineer 2026-12-08: **keep all as future updates** (none built now). Overnight run 2026-12-22 (engineer: address the open items of all apps): built as options, off by default: group uplift (PDHU, fix log); simplified neutral plane and drag load (PDNP, fix log). Also built: the resistance-against-depth figure (PDRD, display only).

- **From the review of 2026-12-24 (fix log, same date), not changed:**
  - [CALC] Cyclic p-y curves exist for sand and soft clay only; stiff clay and weak rock stay static with cyclic loading on. The tool says so. Suggested: add the Welch & Reese (1972) cyclic form for stiff clay when a benchmark is available.
  - Projects saved with z typed for loads at the cap top: z is measured from the pile heads (cap bottom), so z = 0 leaves out V × cap thickness. The tool can't tell which was meant; it says how z is measured.

- **From the deep review of 2026-12-31 (fix log, same date), not changed:**
  - [CALC] Bearing and punching at the cap are checked for a micropile only. An H-pile's head on the cap concrete is not checked.
  - [CALC] No check that the embedment is long enough for lateral stability (deflection against pile length). The tool shows the depth to fixity only.
  - [CALC] No upper-bound and lower-bound soil runs. Suggested: one button that solves the active case with the soil stiffness factored up and down.
  - [CALC] "Nonlinear P-crit" uses the moment-curvature curve at the axial load of the active case, also for the other cases of "Run all cases".
  - [CALC] Micropile group uplift: a profile with both sand and clay uses one of the two forms (Eq. 10.7.3.11-1 or the block weight), named in Module 11.
  - [CALC] The verification test bar is sized for the design bond only; the bond above the scour line, which is there during the test, is not added.
  - [CODE] Integral mode, interaction below P/P_r = 0.2: compare the form used with MassDOT Bridge Manual 3.10.11.3.
  - [CODE] Soil on the cap is factored with the DC factor of the cap. AASHTO LRFD Table 3.4.1-2 has its own factor for vertical earth load (EV, 1.35 / 1.00).
  - [CALC] Weak rock (Reese): the peak shear is about 16 % low with the default 120 nodes (11.8 kip; 12.7 at 200 and 14.0 at 400). The moment is not affected.
  - [UI] The cap embedment of a micropile is entered twice (in under Pile geometry, ft under Cap geometry). The tool notes a difference; one field would be better.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-13, engineer decision (X-4, blocked verification items closed; applied to this log 2026-12-22): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/engine/pile-published.test.mjs` (FHWA HI-98-032 §9.4 SPT and §9.6 HP pile; matches and explained differences in fix log VERIFY). Reopen when a source is added; not compared (none local): a displacement-pile (pipe) SPT example (needs the future pipe-pile module), Nordlund (not in the tool) and an H-pile example to a current AASHTO LRFD edition (candidates in the fix log, 2026-12-22).
- 2026-12-10, from the steel-bridge chat (OPOP, engineer: "make that standard across all my apps"): output pop-out windows. **Still to build here** (checked 2026-12-22: the page does not load `shared/popout.js`; the other tools took it on 2026-12-13, fixlog/shared-popout.md). Left out of those PRs because it needs its own design: this page is one React app whose module and report tabs are rendered by the app, so the arrows and the results-only view go into its tab components. Use `shared/popout.js` (its header lists the API). Display only, no new storage key.
