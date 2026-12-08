# Pending: Section Property Calculator

Open items, decisions for the engineer and notes from other chats for `Section Property Calculator.html`. Rules and format: [README.md](README.md).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-08, from the steel-bridge chat (drawing upgrades; engineer asked to carry them to the other drawing apps): (7) Bookmarked PDF of the calculation report (`shared/report-pdf.js`, used by Steel and PS Bridge): PDF outline from the report's § headings, in its own PR. (Items (1)–(4) done 2026-12-08, fixlog SPDW2; (5) nothing to do.)
- 2026-12-08, from the steel-bridge chat (engineer's request, all apps): **Verification against published worked examples.** Search the internet for worked, verified example calculations this tool can be checked against (suggested sources: AISC Manual tabulated properties (W, HSS, built-up), textbook worked section-property examples, AISC Design Guide examples). For each example found: enter its inputs, compare every intermediate and final value with the tool's, and record the match or a reasonable explanation of each difference (code edition, assumption, rounding, method). Keep the sources' URLs and the comparison in a test where the example's numbers can be pinned (tests/engine or tests/smoke) and a short summary in the fix log. A difference that points to a wrong result is a **[CALC]** item for the engineer (CLAUDE.md §4): note it here, don't change the calculation without the engineer's decision. Never copy copyrighted text into the repo; cite and paraphrase.
