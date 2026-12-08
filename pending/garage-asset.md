# Pending: Garage asset

Open items, decisions for the engineer and notes from other chats for `apps/garage-asset/`. Rules and format: [README.md](README.md).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-08, from the steel-bridge chat (engineer's request, all apps): **Verification against published worked examples.** Search the internet for worked, verified example calculations this tool can be checked against (suggested sources: published parking-structure condition / rating examples relevant to what this tool computes (check the tool first), ACI 562 / ACI 318 examples). For each example found: enter its inputs, compare every intermediate and final value with the tool's, and record the match or a reasonable explanation of each difference (code edition, assumption, rounding, method). Keep the sources' URLs and the comparison in a test where the example's numbers can be pinned (tests/engine or tests/smoke) and a short summary in the fix log. A difference that points to a wrong result is a **[CALC]** item for the engineer (CLAUDE.md §4): note it here, don't change the calculation without the engineer's decision. Never copy copyrighted text into the repo; cite and paraphrase.
  - Overnight run 2026-12-08 (bounded; item left open for the engineer to close): the tool has no capacity or rating calculation, only the NBI condition scale; its names and Good/Fair/Poor bands are pinned against the FHWA Coding Guide (Items 58–60) and 23 CFR 490.409 in `tests/engine/garage-nbi-published.test.mjs`: **match**. No published parking-structure worked example applies. Question for the engineer: close this item, or should the scale also cite the SNBI (2022), which replaces the Coding Guide for NBI submittals?
  - Engineer 2026-12-08: no SNBI (2022) citation wanted; the NBI scale stays as cited.
