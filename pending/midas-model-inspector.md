# Pending: MIDAS model inspector

Open items, decisions for the engineer and notes from other chats for `apps/midas-model-inspector/`. Rules and format: [README.md](README.md).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-08, from the steel-bridge chat (engineer's request, all apps): **Verification against published worked examples.** Search the internet for worked, verified example calculations this tool can be checked against (suggested sources: MIDAS Civil sample models with known properties (check that the inspector reads them correctly)). For each example found: enter its inputs, compare every intermediate and final value with the tool's, and record the match or a reasonable explanation of each difference (code edition, assumption, rounding, method). Keep the sources' URLs and the comparison in a test where the example's numbers can be pinned (tests/engine or tests/smoke) and a short summary in the fix log. A difference that points to a wrong result is a **[CALC]** item for the engineer (CLAUDE.md §4): note it here, don't change the calculation without the engineer's decision. Never copy copyrighted text into the repo; cite and paraphrase.
  - Overnight run 2026-12-08 (nothing doable offline; item left open): the inspector computes nothing (it reads `/db/` endpoints, diffs snapshots and exports), so no published worked example applies. The only meaningful check is reading a MIDAS Civil NX sample model with known contents (e.g. the Simple_Beam sample of the MIDAS API manual) and comparing node, element, section and load records; that needs a live Civil NX session and the MIDAS API server, neither reachable from a test environment. Question for the engineer: close the item, or run that check on the office PC (Snapshot → Export JSON, then compare with the sample's known model data)?
