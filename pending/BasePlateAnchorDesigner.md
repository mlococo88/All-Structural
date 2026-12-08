# Pending: Base Plate & Anchor Designer

Open items, decisions for the engineer and notes from other chats for `BasePlateAnchorDesigner.html`. Rules and format: [README.md](README.md).

## Open

## Known limits (no action planned)

- Base Plate & Anchor built-in PROFIS check tab: msa3a (φN_cbg −42%, φV_cbg +127%) and struct2v1 (φN_cbg +17%, φV_cbg +52%) differ from their PROFIS 3.1.34 targets on main; to be reviewed. The struct2 cases also predate the 3.1.36 open stand-off behaviour (BP-C1).
- PROFIS export (Base Plate & Anchor, closed by the engineer 2026-10-16): W shapes other than W10X15, plate/column steel grades and the stand-off nut and washer height are not mapped — the export dialog and the file's report notes list them as "select/check in PROFIS"; W columns need a 90° rotation in PROFIS (noted in the dialog).

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-08, from the steel-bridge chat (engineer's request, all apps): **Verification against published worked examples.** Search the internet for worked, verified example calculations this tool can be checked against (suggested sources: AISC Design Guide 1 (base plates) examples, ACI 318 Ch. 17 anchor examples (ACI 355.3R, PCA Notes), Hilti/Simpson worked examples). For each example found: enter its inputs, compare every intermediate and final value with the tool's, and record the match or a reasonable explanation of each difference (code edition, assumption, rounding, method). Keep the sources' URLs and the comparison in a test where the example's numbers can be pinned (tests/engine or tests/smoke) and a short summary in the fix log. A difference that points to a wrong result is a **[CALC]** item for the engineer (CLAUDE.md §4): note it here, don't change the calculation without the engineer's decision. Never copy copyrighted text into the repo; cite and paraphrase. Overnight run 2026-12-08: searched the web for ACI 318-19 Ch. 17 cast-in headed-anchor worked examples (results: ACI 355.3R-11 examples, older Appendix D; Caltrans Bridge Design Memo 5.51 (ACI 318-14 Ch. 17); unofficial Scribd copies of Appendix D examples, not used). The two usable public sources could not be read from the session (hosts www.concrete.org and dot.ca.gov not reachable from it), so no example is pinned yet; still open. Next: allow those hosts (or supply the example PDFs) and pin e.g. the Caltrans BDM 5.51 example and an AISC DG1 2nd Ed. base-plate example in a test.
  - 2026-12-08 (BPVER), local PDFs: AISC Design Examples V16.0 Companion Vol. 1, Example J.6 (base plate bearing on concrete, pp. J-20 to J-23) pinned in `tests/smoke/bpad-published.mjs`: A2, φcPp 875 kips, m, n, n′, X, λ, ℓ and t_min 1.54 in all match. No [CALC] item. Still open: an ACI 318-19 Ch. 17 anchor example (none in the local AISC or ACI 318-19 copies) and a DG1 moment base-plate example (no DG1 copy locally).

- 2026-12-08, overnight run (Save PDF, BPPDF): fixed in the shared file (RPFIX, 2026-12-08, fixlog/shared-report-pdf.md): `splitTex` keeps a `\begin{gathered} … \end{gathered}` step whole (set by MathJax, scaled down if too wide), and ∝ ⇒ are written as ~ → in the PDF text. Nothing left to change in this tool; if tests/smoke/bpad-report-pdf.mjs pins the old "?" warning or the 4 steps as text, relax that pin in the next Base Plate PR.