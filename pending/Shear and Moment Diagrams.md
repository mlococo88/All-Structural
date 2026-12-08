# Pending: Shear and Moment Diagrams

Open items, decisions for the engineer and notes from other chats for `Shear and Moment Diagrams.html`. Rules and format: [README.md](README.md).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-08, from the steel-bridge chat (engineer's request, all apps): **Verification against published worked examples.** Search the internet for worked, verified example calculations this tool can be checked against (suggested sources: AISC Manual Table 3-23 beam diagrams and formulas, textbook continuous-beam examples (three-moment / moment distribution)). For each example found: enter its inputs, compare every intermediate and final value with the tool's, and record the match or a reasonable explanation of each difference (code edition, assumption, rounding, method). Keep the sources' URLs and the comparison in a test where the example's numbers can be pinned (tests/engine or tests/smoke) and a short summary in the fix log. A difference that points to a wrong result is a **[CALC]** item for the engineer (CLAUDE.md §4): note it here, don't change the calculation without the engineer's decision. Never copy copyrighted text into the repo; cite and paraphrase.
  - Overnight run 2026-12-08 (bounded search; item left open): AISC Manual Table 3-23 continuous-beam cases pinned in `tests/smd-verify.mjs` section 4 (two equal spans with P at each centre and at one centre; three equal spans with a uniform load: reactions, support and span moments, deflection), all **match** (the 3-span end-span peak reads 47.998 vs 0.08wL² = 48 because the peak at 0.4L falls between stations: display sampling only). No textbook moment-distribution / three-moment example with unequal spans could be read from search summaries (Wikipedia's example lost its numbers in the summary; other pages could not be opened from the session's network). Next: pin one such example (e.g. the Wikipedia "Moment distribution method" example or a Hibbeler example) once its numbers can be read.
