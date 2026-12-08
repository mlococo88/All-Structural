# Pending: Timber Beam Check

Open items, decisions for the engineer and notes from other chats for `Timber Beam Check.html`. Rules and format: [README.md](README.md).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-08, from the steel-bridge chat (engineer's request, all apps): **Verification against published worked examples.** Search the internet for worked, verified example calculations this tool can be checked against (suggested sources: AWC NDS 2018 Commentary and the AWC/NDS design examples (Structural Wood Design Examples), textbook examples). For each example found: enter its inputs, compare every intermediate and final value with the tool's, and record the match or a reasonable explanation of each difference (code edition, assumption, rounding, method). Keep the sources' URLs and the comparison in a test where the example's numbers can be pinned (tests/engine or tests/smoke) and a short summary in the fix log. A difference that points to a wrong result is a **[CALC]** item for the engineer (CLAUDE.md §4): note it here, don't change the calculation without the engineer's decision. Never copy copyrighted text into the repo; cite and paraphrase.
  - Overnight run 2026-12-08 (bounded; nothing pinned, item left open): searched for NDS 2018 ASD sawn-beam and glulam worked examples (AWC 2018 Manual, Dlubal knowledge-base article 001587 "Timber Beam Design as per the 2018 NDS Standard", university lecture notes on wood beam design, Breyer "Design of Wood Structures" design problems 6.9/6.10). The search summaries gave only the factor framework, not the example numbers, and the pages (dlubal.com, umich.edu lecture PDFs) could not be opened from the session's network. Next: with those hosts allowed, pin the Dlubal 001587 example (inputs, every adjustment factor, C_L, F_b', f_b, ratio) and one AWC glulam example in a `tests/engine/timber-published.test.mjs` through `tbc-source.mjs` (`tbcRun`).
