# Pending: Base Plate & Anchor Designer

Open items, decisions for the engineer and notes from other chats for `BasePlateAnchorDesigner.html`. Rules and format: [README.md](README.md).

## Open

- 2026-12-22 **[CALC] Column stiffeners in the plate FEA (BPFEA):** the tool has no stiffener inputs, so the plate finite element analysis (and the DG1 thickness check) model a bare column. Stiffeners would need inputs (position, size), a DG1 basis for the thickness check, and stiffener shells in `shared/plate-fea.js`. Not started; no decision needed until a design has them.

## Known limits (no action planned)

- Base Plate & Anchor built-in PROFIS check tab: msa3a (φN_cbg −42%, φV_cbg +127%) and struct2v1 (φN_cbg +17%, φV_cbg +52%) differ from their PROFIS 3.1.34 targets on main; to be reviewed. The struct2 cases also predate the 3.1.36 open stand-off behaviour (BP-C1).
- PROFIS export (Base Plate & Anchor, closed by the engineer 2026-10-16): W shapes other than W10X15, plate/column steel grades and the stand-off nut and washer height are not mapped — the export dialog and the file's report notes list them as "select/check in PROFIS"; W columns need a 90° rotation in PROFIS (noted in the dialog).

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-22, from the Base Plate chat (BPFEA): in the Save PDF, the Summary's "Worked in" column prints the tab id ("tabPlate", "tabConc") instead of "see §n.k" (display). `shared/report-pdf.js` splits `[[tab:wk|tabPlate|pbBend|0|see §4.2]]` at the first "|" and takes the second part; `shared/report.js` takes the last part. Suggested fix: take the last part in `report-pdf.js` too (shared file: test every tool that loads it).
- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/smoke/bpad-published.mjs` (AISC Design Examples V16.0 J.6, base plate bearing: A_2, φ_cP_p, m, n, n′, X, λ, ℓ, t_min match). Reopen when a source is added; not compared (no local copy): an ACI 318-19 Ch. 17 anchor example and an AISC DG1 moment base-plate example. The comparisons are recorded in the fix log and in each test's header.
