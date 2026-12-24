# Pending: Pile Designer

Open items, decisions for the engineer and notes from other chats for `Pile Designer.html`. Rules and format: [README.md](README.md).

## Questions for the engineer

Asked 2026-12-22. Engineer, 2026-12-22: "add the questions to the pending log for each and we will address later". The tool runs as described until answered.

1. **[CALC] Micropiles: a check box for the 20 % lower bond resistance factor?** AASHTO LRFD 10th Ed. 10.5.5.2.5 asks for it in potentially creeping or highly plastic soils, weak rock or other marginal ground. The tool only says so in a note; it does not apply it. Recommended: yes, off by default.
2. **[CALC] Raise φ_c for steel-only piles?** The presets seed 0.90 and the app default is 0.80; AASHTO LRFD 10th Ed. 6.5.4.2 allows 0.95 for steel only (0.90 composite). Today's values are conservative. Recommended: 0.95 in the steel-only presets, and leave the app default at 0.80.

## Open

- **Pile Designer — open items (review 2026-10-20, see scratchpad pdrev/review.md):** Nordlund/β/CPT/rock-socket static methods; t-z / q-z neutral plane analysis (C3.11.8 recommends it over the simplified one built 2026-12-22, PDNP; its reference, FHWA GEC 12 / Hannigan et al. 2016, is not in the local library), downdrag settlement (10.7.2.5) and group settlement (10.7.2.3); battered piles; pipe, concrete-filled and prestressed piles; liquefaction/seismic; pier pile-cap design (no tool covers it); §6 work for H-pile modules 01/03–09; interactive figures like the abutment's (the interaction figure was rebuilt 2026-12-24, PDPM).
  - Proposed (overnight run 2026-12-08, awaiting engineer): these are new features, not fixes, and each needs its own scope decision. Suggested order, highest value first: (3) Nordlund and β static methods for H-piles in sand (10.7.3.8.6), so the SPT method is no longer the only one; (5) the rest (pipe and prestressed piles, battered piles, seismic, pier cap) as separate tools or modules.
  - Engineer 2026-12-08: **keep all as future updates** (none built now). Overnight run 2026-12-22 (engineer: address the open items of all apps): built as options, off by default: group uplift (PDHU, fix log); simplified neutral plane and drag load (PDNP, fix log). Also built: the resistance-against-depth figure (PDRD, display only).

- **From the review of 2026-12-24 (fix log, same date), not changed:**
  - [CALC] The H-pile's own weight is not in the axial demand (HP14×117, 60 ft: 7 kip before load factors). Suggested: an option, off by default, as the micropile note.
  - [CALC] Cyclic p-y curves exist for sand and soft clay only; stiff clay and weak rock stay static with cyclic loading on. The tool says so. Suggested: add the Welch & Reese (1972) cyclic form for stiff clay when a benchmark is available.
  - Projects saved with z typed for loads at the cap top: z is measured from the pile heads (cap bottom), so z = 0 leaves out V × cap thickness. The tool can't tell which was meant; it says how z is measured.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-13, engineer decision (X-4, blocked verification items closed; applied to this log 2026-12-22): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/engine/pile-published.test.mjs` (FHWA HI-98-032 §9.4 SPT and §9.6 HP pile; matches and explained differences in fix log VERIFY). Reopen when a source is added; not compared (none local): a displacement-pile (pipe) SPT example (needs the future pipe-pile module), Nordlund (not in the tool) and an H-pile example to a current AASHTO LRFD edition (candidates in the fix log, 2026-12-22).
- 2026-12-10, from the steel-bridge chat (OPOP, engineer: "make that standard across all my apps"): output pop-out windows. **Still to build here** (checked 2026-12-22: the page does not load `shared/popout.js`; the other tools took it on 2026-12-13, fixlog/shared-popout.md). Left out of those PRs because it needs its own design: this page is one React app whose module and report tabs are rendered by the app, so the arrows and the results-only view go into its tab components. Use `shared/popout.js` (its header lists the API). Display only, no new storage key.
