# Pending: Steel Beam Design - AISC 15th

Open items, decisions for the engineer and notes from other chats for `Steel Beam Design - AISC 15th.html`. Rules and format: [README.md](README.md).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-08, from the steel-bridge chat (engineer's request, all apps): **Verification against published worked examples.** Search the internet for worked, verified example calculations this tool can be checked against (suggested sources: AISC Design Examples (companion to the 15th Ed. Manual), AISC Manual tables (Zx, φMn charts), textbook examples). For each example found: enter its inputs, compare every intermediate and final value with the tool's, and record the match or a reasonable explanation of each difference (code edition, assumption, rounding, method). Keep the sources' URLs and the comparison in a test where the example's numbers can be pinned (tests/engine or tests/smoke) and a short summary in the fix log. A difference that points to a wrong result is a **[CALC]** item for the engineer (CLAUDE.md §4): note it here, don't change the calculation without the engineer's decision. Never copy copyrighted text into the repo; cite and paraphrase.
  - Overnight run 2026-12-08 (bounded; item left open): AISC Design Examples 15th Ed. F.1-1A, F.1-2A/B, F.1-3A/B (W18X50 flexure: yielding, inelastic and elastic LTB) and G.1A (W24X62 shear) pinned in `tests/engine/sbeam-published.test.mjs`; all **match** (F.1-2: 305.4 kip-ft from unrounded Lb, Lp, Lr: rounding only). The AISC PDF could not be opened from the session's network (aisc.org not allowed); inputs from search summaries, results re-derived by hand. Next: composite beam (I.1), HSS (F.7/F.8) and combined forces (H.1) examples once the PDF can be read.
