# Pending: Base Plate & Anchor Designer

Open items, decisions for the engineer and notes from other chats for `BasePlateAnchorDesigner.html`. Rules and format: [README.md](README.md).

## Open

## Known limits (no action planned)

- Base Plate & Anchor built-in PROFIS check tab: msa3a (φN_cbg −42%, φV_cbg +127%) and struct2v1 (φN_cbg +17%, φV_cbg +52%) differ from their PROFIS 3.1.34 targets on main; to be reviewed. The struct2 cases also predate the 3.1.36 open stand-off behaviour (BP-C1).
- PROFIS export (Base Plate & Anchor, closed by the engineer 2026-10-16): W shapes other than W10X15, plate/column steel grades and the stand-off nut and washer height are not mapped — the export dialog and the file's report notes list them as "select/check in PROFIS"; W columns need a 90° rotation in PROFIS (noted in the dialog).

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/smoke/bpad-published.mjs` (AISC Design Examples V16.0 J.6, base plate bearing: A_2, φ_cP_p, m, n, n′, X, λ, ℓ, t_min match). Reopen when a source is added; not compared (no local copy): an ACI 318-19 Ch. 17 anchor example and an AISC DG1 moment base-plate example. The comparisons are recorded in the fix log and in each test's header.

