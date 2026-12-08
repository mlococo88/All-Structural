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
- 2026-12-08, from the steel-bridge chat (drawing upgrades; engineer asked to carry them to the other drawing apps): recent Steel Bridge drawing work that this tool could adopt (display / export only, no computed result). (1) Filled arrowheads on dimensions and leaders: `shared/dxf.js` `drawing({ dimArrows: true })` and `D.solid(l, pts, { opaque: true })` for leader arrows (LDRA, fixlog/shared-dxf.md and fixlog/steel-bridge.md); opt-in, off here today. (2) Feet-inch dimensions to 1/16 in and chained dimensions that show their sum where they don't add up: `SharedDxf.fmtFtIn16`, `drawing({ fmt, close })` (DIM16). (3) No callout leader starting in or crossing a text (LDRO, fixlog/steel-bridge.md: how the leaders were rerouted). (4) Section fills (Settings toggle Off / Color / Hatch / Color + hatch): `shared/dxf.js` background entities `{ bg: true, … }` (SFIL; PS Bridge's `apps/ps-bridge/ui/fills.js` adapts it). (5) Δ, ≤, φ, ℓ already show correctly in this tool's previews since #1864 (DXUN), nothing to do. (7) Bookmarked PDF of the calculation report (`shared/report-pdf.js`, used by Steel and PS Bridge): PDF outline from the report's § headings. Suggested: adopt (1)–(4) in one drawing PR, and (7) in its own PR; check the previews and DXF of every sheet.
- 2026-12-08, from the steel-bridge chat (sheet selection; engineer asked to carry it to every app with DXF output): the engineer wants to print or export any assortment of drawing sheets, not just one sheet or the whole set: a checkbox next to each sheet in the sheet list (an All / None control, optionally a range box such as "5-10, 12"), a "Print selected (n)" button that prints exactly the ticked sheets in sheet order with the tool's usual page and scale rules, and, where it can be done without changing the full-set DXF, a "Download DXF of selected" option. The selection survives a redraw (mapped by sheet id); a remembered selection, if any, uses a key prefixed for this tool (CLAUDE.md §5). Being built in Steel Bridge's Drawings tab (`apps/steel-bridge/ui/drawings.js`; see fixlog/steel-bridge.md once merged). Display / export only. Where this tool has a single drawing rather than a sheet set, a selection of its views (or nothing) applies instead.
