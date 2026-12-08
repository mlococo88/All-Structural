# Pending: Steel Beam Design - AISC 15th

Open items, decisions for the engineer and notes from other chats for `Steel Beam Design - AISC 15th.html`. Rules and format: [README.md](README.md).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-08, from the steel-bridge chat (engineer's request, all apps): **Verification against published worked examples.** Search the internet for worked, verified example calculations this tool can be checked against (suggested sources: AISC Design Examples (companion to the 15th Ed. Manual), AISC Manual tables (Zx, φMn charts), textbook examples). For each example found: enter its inputs, compare every intermediate and final value with the tool's, and record the match or a reasonable explanation of each difference (code edition, assumption, rounding, method). Keep the sources' URLs and the comparison in a test where the example's numbers can be pinned (tests/engine or tests/smoke) and a short summary in the fix log. A difference that points to a wrong result is a **[CALC]** item for the engineer (CLAUDE.md §4): note it here, don't change the calculation without the engineer's decision. Never copy copyrighted text into the repo; cite and paraphrase.
  - Overnight run 2026-12-08 (bounded; item left open): AISC Design Examples 15th Ed. F.1-1A, F.1-2A/B, F.1-3A/B (W18X50 flexure: yielding, inelastic and elastic LTB) and G.1A (W24X62 shear) pinned in `tests/engine/sbeam-published.test.mjs`; all **match** (F.1-2: 305.4 kip-ft from unrounded Lb, Lp, Lr: rounding only). The AISC PDF could not be opened from the session's network (aisc.org not allowed); inputs from search summaries, results re-derived by hand. Next: composite beam (I.1), HSS (F.7/F.8) and combined forces (H.1) examples once the PDF can be read.
  - 2026-12-08 (SBVER2), against the local PDF AISC Design Examples V16.0 Companion Vol. 1: F.1-1A (p. F-8), F.1-2B (pp. F-10, F-11), F.1-3B (pp. F-14, F-15), G.1A/B (pp. G-3, G-4) re-checked from the PDF; all match (F.1-2B published 304 kip-ft vs tool 305.4: rounded Lb/Lp/Lr in the example, now pinned). Added F.2-1B, F.2-2B (C15X33.9 flexure, pp. F-18 to F-21) and G.2B (channel shear, p. G-6): all match. No [CALC] item. Still open: composite beam (I.1), HSS (F.7/F.8), combined forces (H.1).
