# Pending: Base Plate & Anchor Designer

Open items, decisions for the engineer and notes from other chats for `BasePlateAnchorDesigner.html`. Rules and format: [README.md](README.md).

## Open

| Priority | Item | Tool | What to confirm | Where |
|---|---|---|---|---|
| 7 | Circular pier as an equivalent square — chord through the anchor row (BCSQ, 2026-11-18) | Base Plate & Anchor Designer | Interpretation of the sketch: s_d = 2√(R² − o_d²) for each edge, square concentric with the pier; shear toward an edge on that edge's square, tension / pryout / side-face blowout on the smallest; rectangular §17.6.2.1.2 for the squares (circHefReduce for the exact circle only); bearing, §17.9 and the pier cage on the true circle. **Finding:** the chord square can be larger than the pier (Ø36, anchors ±6: s² = 1152 > πR² = 1018 in²) and then gives a higher φN_cbg than the exact circle (50.29 vs 30.04 kip). Default stays "Exact circle". | fixlog/BasePlateAnchorDesigner.md BCSQ |

- BCSQ — Proposed (overnight run 2026-12-08, awaiting engineer): keep "Exact circle" as the default and, for the chord method, cap each equivalent square at the area of the pier (side s_d ≤ √π·R = 0.886 D, the equal-area square) so the projected areas A_Nc / A_Vc never count concrete that is not there (ACI 318-19 §17.6.2.1 and §17.7.2.1: the projected area is limited by the member's edges); with the cap the worked case (Ø36, anchors ±6) gives s = 31.90 in instead of 33.94 in and no longer exceeds the exact circle's φN_cbg by 67 %. Accept BCSQ-1 … BCSQ-4 otherwise as built.

## Known limits (no action planned)

- Base Plate & Anchor built-in PROFIS check tab: msa3a (φN_cbg −42%, φV_cbg +127%) and struct2v1 (φN_cbg +17%, φV_cbg +52%) differ from their PROFIS 3.1.34 targets on main; to be reviewed. The struct2 cases also predate the 3.1.36 open stand-off behaviour (BP-C1).
- PROFIS export (Base Plate & Anchor, closed by the engineer 2026-10-16): W shapes other than W10X15, plate/column steel grades and the stand-off nut and washer height are not mapped — the export dialog and the file's report notes list them as "select/check in PROFIS"; W columns need a 90° rotation in PROFIS (noted in the dialog).

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-08, from the steel-bridge chat (engineer's request, all apps): **Verification against published worked examples.** Search the internet for worked, verified example calculations this tool can be checked against (suggested sources: AISC Design Guide 1 (base plates) examples, ACI 318 Ch. 17 anchor examples (ACI 355.3R, PCA Notes), Hilti/Simpson worked examples). For each example found: enter its inputs, compare every intermediate and final value with the tool's, and record the match or a reasonable explanation of each difference (code edition, assumption, rounding, method). Keep the sources' URLs and the comparison in a test where the example's numbers can be pinned (tests/engine or tests/smoke) and a short summary in the fix log. A difference that points to a wrong result is a **[CALC]** item for the engineer (CLAUDE.md §4): note it here, don't change the calculation without the engineer's decision. Never copy copyrighted text into the repo; cite and paraphrase. Overnight run 2026-12-08: searched the web for ACI 318-19 Ch. 17 cast-in headed-anchor worked examples (results: ACI 355.3R-11 examples, older Appendix D; Caltrans Bridge Design Memo 5.51 (ACI 318-14 Ch. 17); unofficial Scribd copies of Appendix D examples, not used). The two usable public sources could not be read from the session (hosts www.concrete.org and dot.ca.gov not reachable from it), so no example is pinned yet; still open. Next: allow those hosts (or supply the example PDFs) and pin e.g. the Caltrans BDM 5.51 example and an AISC DG1 2nd Ed. base-plate example in a test.

- 2026-12-08, overnight run (Save PDF, BPPDF): fixed in the shared file (RPFIX, 2026-12-08, fixlog/shared-report-pdf.md): `splitTex` keeps a `\begin{gathered} … \end{gathered}` step whole (set by MathJax, scaled down if too wide), and ∝ ⇒ are written as ~ → in the PDF text. Nothing left to change in this tool; if tests/smoke/bpad-report-pdf.mjs pins the old "?" warning or the 4 steps as text, relax that pin in the next Base Plate PR.