# Pending: Stone Masonry Arch Load Rating

Open items, decisions for the engineer and notes from other chats for `Stone Masonry Arch Load Rating.html`. Rules and format: [README.md](README.md).

## Open

- **Stone Arch:** Live Load tab worked example and node text treat axles under 2 ft as concentrated even when a spread credit is selected (display only).

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-08, from the steel-bridge chat (engineer's request, all apps): **Verification against published worked examples.** Search the internet for worked, verified example calculations this tool can be checked against (suggested sources: published masonry arch rating examples (MEXE method, UK CS 454 / BD 21 worked examples, RING/Archie-M comparisons, research papers with load tests)). For each example found: enter its inputs, compare every intermediate and final value with the tool's, and record the match or a reasonable explanation of each difference (code edition, assumption, rounding, method). Keep the sources' URLs and the comparison in a test where the example's numbers can be pinned (tests/engine or tests/smoke) and a short summary in the fix log. A difference that points to a wrong result is a **[CALC]** item for the engineer (CLAUDE.md §4): note it here, don't change the calculation without the engineer's decision. Never copy copyrighted text into the repo; cite and paraphrase.
