# Pending: Spread Footing

Open items, decisions for the engineer and notes from other chats for `Spread Footing.html`. Rules and format: [README.md](README.md).

## Open

- **Spread Footing:** ~~depth-factor option keeps Vesić (building-footing tool, engineer 2026-10-19); the 10th Ed. arctan form is noted only.~~ The depth-factor option now uses the 10th Ed. Eq. 10.6.3.1.2a-10 arctan form with d_q ≤ 1.4 (SFLW L6, #1062, 2026-11-07). Q-SF1–Q-SF4 decided 2026-11-12 (engineer; fix log SFDL): nothing open.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-08, from the steel-bridge chat (drawing upgrades): (1)–(6) done (fix log SFDA, 2026-12-08: arrowheads, 1/16 in dimensions, leaders checked clear of text, section fills; the title block is already 1.0 in tall). Left: (7) a bookmarked PDF of the calculation report (`shared/report-pdf.js`, used by Steel and PS Bridge): PDF outline from the report's § headings, in its own PR.
- 2026-12-08, from the steel-bridge chat (engineer's request, all apps): **Verification against published worked examples.** Search the internet for worked, verified example calculations this tool can be checked against (suggested sources: FHWA/NHI shallow foundation design examples (LRFD), ACI/CRSI footing examples, textbook worked examples). For each example found: enter its inputs, compare every intermediate and final value with the tool's, and record the match or a reasonable explanation of each difference (code edition, assumption, rounding, method). Keep the sources' URLs and the comparison in a test where the example's numbers can be pinned (tests/engine or tests/smoke) and a short summary in the fix log. A difference that points to a wrong result is a **[CALC]** item for the engineer (CLAUDE.md §4): note it here, don't change the calculation without the engineer's decision. Never copy copyrighted text into the repo; cite and paraphrase.
