# Pending: Gusset Plate Rating

Open items, decisions for the engineer and notes from other chats for `Gusset Plate Rating.html`. Rules and format: [README.md](README.md).

## Open

- **Gusset:** the rating keeps the MBE 3rd Ed. φ (engineer); MBE article numbers still flagged "verify" (no MBE copy available).
- **Save PDF, shared-file causes worked around in this tool (GPPDF, 2026-12-08; display only):** (1) shared/report-pdf.js `splitTex` trims each part of a split equation, so a TeX control space `\ ` just before an operator becomes a lone `\`, and shared/steps.js `render` then throws on it (`/^\\([A-Za-z]+|.)/.exec` returns null at the end of the string); this tool writes `\ ` as `~` in the PDF model (`gprPdfModel`). (2) report-pdf.js uses the page's MathJax when one is loaded; with `fontCache: "global"` its SVGs `<use>` glyphs outside themselves and svg2pdf fails; this tool switches the page's MathJax to `fontCache: "none"` on the Save PDF click. (3) ⇒ is not in the embedded fonts ("?" in the search text). Suggested for a shared-file PR: keep a trailing control space in `splitTex` (or guard the lone `\` in steps.js), and set `fontCache: 'none'` on the output jax in report-pdf.js `load()` when the page already has MathJax; then the two workarounds here can go.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-08, from the steel-bridge chat (engineer's request, all apps): **Verification against published worked examples.** Search the internet for worked, verified example calculations this tool can be checked against (suggested sources: FHWA Guidance on gusset plate load rating (FHWA-IF-09-014) and its worked examples, NCHRP Report 197 examples, state DOT gusset rating examples). For each example found: enter its inputs, compare every intermediate and final value with the tool's, and record the match or a reasonable explanation of each difference (code edition, assumption, rounding, method). Keep the sources' URLs and the comparison in a test where the example's numbers can be pinned (tests/engine or tests/smoke) and a short summary in the fix log. A difference that points to a wrong result is a **[CALC]** item for the engineer (CLAUDE.md §4): note it here, don't change the calculation without the engineer's decision. Never copy copyrighted text into the repo; cite and paraphrase.
