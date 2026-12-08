# Pending: Light Pole and Sign Post

Open items, decisions for the engineer and notes from other chats for `Light Pole and Sign Post.html`. Rules and format: [README.md](README.md).

## Open

- 2026-12-08, overnight run (LPPDF): the bookmarked PDF of the report (`shared/report-pdf.js`). (a) and (b) fixed in the shared file (RPFIX, 2026-12-08, fixlog/shared-report-pdf.md): `splitTex` now writes a control space `\ ` left at a split piece's end as `~` (no lone `\`), and ∥ ⇒ U+20D7 are written as || → (nothing) in the PDF text. This tool's workaround (the pole C_f step's `\;`, LPPDF) can now go back to `\ ` in a Light Pole PR if wanted (display only). Left: (c) On a two-post sign the 4-column "Key design inputs" table is set at 6.2 pt with words broken. Display / export only.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-08, from the steel-bridge chat (engineer's request, all apps): **Verification against published worked examples.** Search the internet for worked, verified example calculations this tool can be checked against (suggested sources: AASHTO LRFD Specifications for Structural Supports for Highway Signs, Luminaires and Traffic Signals (LRFDLTS) examples, FHWA/NCHRP sign structure examples, state DOT examples). For each example found: enter its inputs, compare every intermediate and final value with the tool's, and record the match or a reasonable explanation of each difference (code edition, assumption, rounding, method). Keep the sources' URLs and the comparison in a test where the example's numbers can be pinned (tests/engine or tests/smoke) and a short summary in the fix log. A difference that points to a wrong result is a **[CALC]** item for the engineer (CLAUDE.md §4): note it here, don't change the calculation without the engineer's decision. Never copy copyrighted text into the repo; cite and paraphrase.
  - 2026-12-08, overnight run (LPVER): searched for a worked IBC §1807.3.2.1 embedment example and LRFDLTS sign / luminaire examples. Candidates found but not readable from the session (network allowlist): a Maple Flow "Flagpole footing" sheet (IBC 2018, aws.webstore.maplesoft.com), an Eng-Tips thread on constrained / non-constrained poles (www.eng-tips.com), Scribd flagpole-embedment spreadsheets. Still to do: fetch one of these (or an FHWA / NCHRP LRFDLTS example) and pin its numbers in a test. Nothing compared yet; the item stays open.
