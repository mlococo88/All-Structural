# Pending: Concrete Beam Capacity

Open items, decisions for the engineer and notes from other chats for `Concrete Beam Capacity.html`. Rules and format: [README.md](README.md).

## Questions for the engineer

## To check in past work (engineer)

- 2026-12-24 (CBOL to DSB, see the fixlog entry): results that change when a saved project is opened again: shear with torsion and stirrups of more than two legs (D/C up to twice as large with 4 legs); compatibility torsion of T-beams (φT_cr larger); more than one layer of bars (spacing of every layer); a T-beam flange wider than 6.3.2.1; compression bars needed for strength without enough ties; AASHTO with f_y above 60 ksi; ASD ratings saved without a live load moment; Development & Splice with coating factor 1.2 and c_b < 3.5d_b, and lengths read from the Bar Schedule for other sizes than the selected one. Reopen designs that relied on these.

## Engineer checks and decisions (moved from ENGINEER_CHECKS.md, 2026-12-28)

The tool runs as described until answered; "rec" is the recommendation it follows. Some may have been settled since by a later fix: check the fix log first.

- **B13, result changed in the 2026-10-12 sweep, please review** (#140): ACI ε_t ≥ ε_ty + 0.003; #14/#18 hooks lose ψr/ψo = 1.0 (l_dh ×1.6–2.0).
- Sign off A_ℓ,min (9.6.4.3) and A_v,min trigger (9.6.3.1), both less conservative per 318-19
- Headed Bar tab (rec yes).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: no published example is local; the hand-check regression tests already pinned are `tests/engine/cbc-loads.test.mjs`, `cbc-lineloads.test.mjs`, `cbc-deflection.test.mjs`, the smokes `tests/smoke/cbc-*.mjs` (including `cbc-asd-mbe4.mjs` for the ASD Beam Calcs tab) and the rebar smokes `rebar-big-hook.mjs`, `rebar-comp-lap.mjs`. Reopen when a source is added; not compared (no local copy): ACI SP-17 / MNL-17 or PCA Notes examples (the local ACI 318-19 has no worked examples), and the Mathalino WSD examples for the ASD tab (the item moved here from Concrete Beam ASD). The comparisons are recorded in the fix log and in each test's header.
- 2026-12-10, from the steel-bridge chat (OPOP, engineer: "make that standard across all my apps"): output pop-out windows. **Still to build here** (checked 2026-12-22: the page does not load `shared/popout.js`; the other tools took it on 2026-12-13, fixlog/shared-popout.md). Left out of those PRs because it needs its own design: the three calculators (Capacity, ASD Beam Calcs, Development & Splice) are embedded pages (`srcdoc` frames), each with its own tabs, autosave key and report, so a pop-out window must open one frame's tab with that frame's inputs hidden. Use `shared/popout.js` (its header lists the API). It also covers the retired `ACI Rebar Development Length.html`, now the Development & Splice tab. Display only, no new storage key.
