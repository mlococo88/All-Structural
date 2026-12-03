# Pending: Base Plate & Anchor Designer

Open items, decisions for the engineer and notes from other chats for `BasePlateAnchorDesigner.html`. Rules and format: [README.md](README.md).

## Open

| Priority | Item | Tool | What to confirm | Where |
|---|---|---|---|---|
| 7 | Circular pier as an equivalent square — chord through the anchor row (BCSQ, 2026-11-18) | Base Plate & Anchor Designer | Interpretation of the sketch: s_d = 2√(R² − o_d²) for each edge, square concentric with the pier; shear toward an edge on that edge's square, tension / pryout / side-face blowout on the smallest; rectangular §17.6.2.1.2 for the squares (circHefReduce for the exact circle only); bearing, §17.9 and the pier cage on the true circle. **Finding:** the chord square can be larger than the pier (Ø36, anchors ±6: s² = 1152 > πR² = 1018 in²) and then gives a higher φN_cbg than the exact circle (50.29 vs 30.04 kip). Default stays "Exact circle". | fixlog/BasePlateAnchorDesigner.md BCSQ |

## Known limits (no action planned)

- Base Plate & Anchor built-in PROFIS check tab: msa3a (φN_cbg −42%, φV_cbg +127%) and struct2v1 (φN_cbg +17%, φV_cbg +52%) differ from their PROFIS 3.1.34 targets on main; to be reviewed. The struct2 cases also predate the 3.1.36 open stand-off behaviour (BP-C1).
- PROFIS export (Base Plate & Anchor, closed by the engineer 2026-10-16): W shapes other than W10X15, plate/column steel grades and the stand-off nut and washer height are not mapped — the export dialog and the file's report notes list them as "select/check in PROFIS"; W columns need a 90° rotation in PROFIS (noted in the dialog).

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
