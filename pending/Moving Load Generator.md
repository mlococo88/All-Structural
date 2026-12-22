# Pending: Moving Load Generator

Open items, decisions for the engineer and notes from other chats for `Moving Load Generator.html`. Rules and format: [README.md](README.md).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->

- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/engine/mlg-published.test.mjs` (Caltrans BDM 4.7 Table 4.7.2, HL-93 simple spans 30 and 100 ft, match) and `tests/engine/mlg-published-nhi.test.mjs` (FHWA-NHI-15-047 4.4.3.1, two 100 ft continuous spans, match). Reopen when a source is added; not compared (no usable local source): continuous negative moment / interior reaction with the 90 % two-truck case (3.6.1.3.1), E80 and the deflection envelope. The comparisons are recorded in the fix log and in each test's header.
- 2026-12-15, from the steel-bridge chat (MBE30): the Legal-Lane preset still searches every headway of 30 ft and more (its label says "30 ft+"); Steel Bridge now rates it at exactly 30 ft (MBE Fig. D6A-5, engineer's decision) through the new optional `m.mHmax` of shared/moving-load.js. Ask the engineer whether this page should also fix it at 30 ft (a max-headway input, or hmax in shared/vehicles.js).
