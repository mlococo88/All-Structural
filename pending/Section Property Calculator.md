# Pending: Section Property Calculator

Open items, decisions for the engineer and notes from other chats for `Section Property Calculator.html`. Rules and format: [README.md](README.md).

## Open

- 2026-12-08, overnight run (SPPDF): the Report's "Save PDF" writes the characters ↗ ⊕ ᵀ ∮ ⇒ of this tool's report texts as "?" (not in the embedded font subsets of `shared/report-pdf-fonts.js`; report-pdf.js lists them in a warning). Display only. Needs a shared-file change (add the glyphs to the subsets, or map them to text such as "(T)", "oint") — not done in a tool PR (CLAUDE.md §3). Pinned as the known warning in tests/smoke/spc-report-pdf.mjs.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-08, from the steel-bridge chat (engineer's request, all apps): **Verification against published worked examples.** Search the internet for worked, verified example calculations this tool can be checked against (suggested sources: AISC Manual tabulated properties (W, HSS, built-up), textbook worked section-property examples, AISC Design Guide examples). For each example found: enter its inputs, compare every intermediate and final value with the tool's, and record the match or a reasonable explanation of each difference (code edition, assumption, rounding, method). Keep the sources' URLs and the comparison in a test where the example's numbers can be pinned (tests/engine or tests/smoke) and a short summary in the fix log. A difference that points to a wrong result is a **[CALC]** item for the engineer (CLAUDE.md §4): note it here, don't change the calculation without the engineer's decision. Never copy copyrighted text into the repo; cite and paraphrase.
