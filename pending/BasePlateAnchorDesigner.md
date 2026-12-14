# Pending: Base Plate & Anchor Designer

Open items, decisions for the engineer and notes from other chats for `BasePlateAnchorDesigner.html`. Rules and format: [README.md](README.md).

## Open

## Known limits (no action planned)

- Base Plate & Anchor built-in PROFIS check tab: msa3a (φN_cbg −42%, φV_cbg +127%) and struct2v1 (φN_cbg +17%, φV_cbg +52%) differ from their PROFIS 3.1.34 targets on main; to be reviewed. The struct2 cases also predate the 3.1.36 open stand-off behaviour (BP-C1).
- PROFIS export (Base Plate & Anchor, closed by the engineer 2026-10-16): W shapes other than W10X15, plate/column steel grades and the stand-off nut and washer height are not mapped — the export dialog and the file's report notes list them as "select/check in PROFIS"; W columns need a 90° rotation in PROFIS (noted in the dialog).

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/smoke/bpad-published.mjs` (AISC Design Examples V16.0 J.6, base plate bearing: A_2, φ_cP_p, m, n, n′, X, λ, ℓ, t_min match). Reopen when a source is added; not compared (no local copy): an ACI 318-19 Ch. 17 anchor example and an AISC DG1 moment base-plate example. The comparisons are recorded in the fix log and in each test's header.
- 2026-12-14, from the pop-out roll-out (OPOP batch 4, #2066): **Phone width: the sub-tab rows inside the output tabs are cut off at 390 px.** When `tests/smoke/phone-layout.mjs` also clicks the main output tabs (Summary, Base Plate, Anchor Bolts, Concrete Embedment …), the sub-tab buttons there (e.g. "Base Plate · Base Plate thickness", "Anchor Bolts · Steel …", "Concrete Embedment · …") run past the right edge without a sideways-scrolling box. The test does not visit those tabs today (its 9 views are the input tabs), so it passes; the pop-out key was kept off `data-tab` so the test's coverage did not change in that PR. Fix: let those sub-tab rows wrap or scroll inside their own box, then add the main tab buttons to the bpad entry's `tabs` selector. Display only.
