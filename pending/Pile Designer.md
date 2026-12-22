# Pending: Pile Designer

Open items, decisions for the engineer and notes from other chats for `Pile Designer.html`. Rules and format: [README.md](README.md).

## Open

- **Pile Designer — open items (review 2026-10-20, see scratchpad pdrev/review.md):** Nordlund/β/CPT/rock-socket static methods; neutral plane, downdrag settlement and group settlement (10.7.2.3); group uplift (10.7.3.11); battered piles; pipe, concrete-filled and prestressed piles; liquefaction/seismic; pier pile-cap design (no tool covers it); §6 work for H-pile modules 01/03–09; resistance-vs-depth and P-M figures; interactive figures like the abutment's.
  - Proposed (overnight run 2026-12-08, awaiting engineer): these are new features, not fixes, and each needs its own scope decision. Suggested order, highest value first: (1) neutral plane and downdrag (10.7.3.7): it changes the required driving resistance the tool already reports; (2) group uplift (10.7.3.11) for H-piles (the micropile module already has it, PDA-M6a); (3) Nordlund and β static methods for H-piles in sand (10.7.3.8.6), so the SPT method is no longer the only one; (4) the resistance-vs-depth figure; (5) the rest (pipe and prestressed piles, battered piles, seismic, pier cap) as separate tools or modules.
  - Engineer 2026-12-08: **keep all as future updates** (none built now).

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-13, engineer decision (X-4, blocked verification items closed; applied to this log 2026-12-22): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/engine/pile-published.test.mjs` (FHWA HI-98-032 §9.4 SPT and §9.6 HP pile; matches and explained differences in fix log VERIFY). Reopen when a source is added; not compared (none local): a displacement-pile (pipe) SPT example (needs the future pipe-pile module), Nordlund (not in the tool) and an H-pile example to a current AASHTO LRFD edition (candidates in the fix log, 2026-12-22).
- 2026-12-10, from the steel-bridge chat (OPOP, engineer: "make that standard across all my apps"): output pop-out windows. **Still to build here** (checked 2026-12-22: the page does not load `shared/popout.js`; the other tools took it on 2026-12-13, fixlog/shared-popout.md). Left out of those PRs because it needs its own design: this page is one React app whose module and report tabs are rendered by the app, so the arrows and the results-only view go into its tab components. Use `shared/popout.js` (its header lists the API). Display only, no new storage key.
- 2026-12-22, from the ps-bridge chat (tests only, no result): `tests/smoke/pile-library.mjs` compares the working tree with `origin/main` as it is when the job runs (`--a`, default `origin/main`), so a pull request of another tool fails when a Pile Designer change merges while its CI waits in the queue (seen on #2123 after #2134). Suggested: compare with the merge base (in CI the pull request's base commit).
