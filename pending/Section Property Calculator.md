# Pending: Section Property Calculator

Open items, decisions for the engineer and notes from other chats for `Section Property Calculator.html`. Rules and format: [README.md](README.md).

## Open

- 2026-12-08, overnight run (SPPDF): ↗ ⊕ ᵀ ∮ ⇒ (written as "?" by "Save PDF") are now written as ↑ (+) T ∫ → in the PDF text (shared/report-pdf.js FALLBACK, RPFIX 2026-12-08, fixlog/shared-report-pdf.md). Left for a Section Property PR: tests/smoke/spc-report-pdf.mjs still allows the old known warning; tighten it to no warnings.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-08, from the steel-bridge chat (engineer's request, all apps): **Verification against published worked examples.** Search the internet for worked, verified example calculations this tool can be checked against (suggested sources: AISC Manual tabulated properties (W, HSS, built-up), textbook worked section-property examples, AISC Design Guide examples). For each example found: enter its inputs, compare every intermediate and final value with the tool's, and record the match or a reasonable explanation of each difference (code edition, assumption, rounding, method). Keep the sources' URLs and the comparison in a test where the example's numbers can be pinned (tests/engine or tests/smoke) and a short summary in the fix log. A difference that points to a wrong result is a **[CALC]** item for the engineer (CLAUDE.md §4): note it here, don't change the calculation without the engineer's decision. Never copy copyrighted text into the repo; cite and paraphrase.
  - Overnight run 2026-12-08 (SPVER, fixlog): `tests/engine/spc-aisc-verify.test.mjs` pins the engine against the AISC Manual 16th Ed. Part 1 tabulated properties (Shapes Database v16.0) for W36X135, HSS10X6X1/2, Pipe6STD, L4X4X1/2, 2L4X4X1/2 (3/8 in gap) and WT18X67.5: each plate model equal to a closed-form hand value, and within 0.5–1.5 % of the table for A, I, Z (J within 10 %), every difference explained (fillets / toe radii neglected, rounded detailing dimensions, thin-wall J; tee Cw = 0 in thin-wall theory, stated on the Torsion tab). No difference points to a wrong result. Still open: a worked built-up example (e.g. AISC Design Examples E.12, built-up I-shape with unequal flanges) and a textbook composite / transformed-section example: the sources were not reachable from the session (aisc.org, studylib.net blocked by the network settings).
