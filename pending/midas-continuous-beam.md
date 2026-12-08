# Pending: MIDAS continuous beam

Open items, decisions for the engineer and notes from other chats for `apps/midas-continuous-beam/`. Rules and format: [README.md](README.md).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-08, from the steel-bridge chat (engineer's request, all apps): **Verification against published worked examples.** Search the internet for worked, verified example calculations this tool can be checked against (suggested sources: continuous-beam textbook examples and MIDAS verification examples (compare the generated model's results with hand results)). For each example found: enter its inputs, compare every intermediate and final value with the tool's, and record the match or a reasonable explanation of each difference (code edition, assumption, rounding, method). Keep the sources' URLs and the comparison in a test where the example's numbers can be pinned (tests/engine or tests/smoke) and a short summary in the fix log. A difference that points to a wrong result is a **[CALC]** item for the engineer (CLAUDE.md §4): note it here, don't change the calculation without the engineer's decision. Never copy copyrighted text into the repo; cite and paraphrase.
  - Overnight run 2026-12-08 (bounded; item left open): the check solver and HL-93 envelope pinned in `tests/engine/midas-cb-published.test.mjs` against AISC Manual Table 3-23 (two and three equal spans, uniform load) and Caltrans BDM 4.7 Table 4.7.2 (HL-93 simple spans 30 and 100 ft, with and without IM): all **match**. Open: a published continuous-span HL-93 envelope (negative moment with the 90 % two-truck case) and a comparison with an actual MIDAS run of the generated model (needs Civil NX).
