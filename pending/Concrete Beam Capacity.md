# Pending: Concrete Beam Capacity

Open items, decisions for the engineer and notes from other chats for `Concrete Beam Capacity.html`. Rules and format: [README.md](README.md).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-08, from the steel-bridge chat (drawing upgrades; engineer asked to carry them to the other drawing apps): recent Steel Bridge drawing work that this tool could adopt (display / export only, no computed result). (1) Filled arrowheads on dimensions and leaders: `shared/dxf.js` `drawing({ dimArrows: true })` and `D.solid(l, pts, { opaque: true })` for leader arrows (LDRA, fixlog/shared-dxf.md and fixlog/steel-bridge.md); opt-in, off here today. (2) Feet-inch dimensions to 1/16 in and chained dimensions that show their sum where they don't add up: `SharedDxf.fmtFtIn16`, `drawing({ fmt, close })` (DIM16). (3) No callout leader starting in or crossing a text (LDRO, fixlog/steel-bridge.md: how the leaders were rerouted). (4) Section fills (Settings toggle Off / Color / Hatch / Color + hatch): `shared/dxf.js` background entities `{ bg: true, … }` (SFIL; PS Bridge's `apps/ps-bridge/ui/fills.js` adapts it). (5) Δ, ≤, φ, ℓ already show correctly in this tool's previews since #1864 (DXUN), nothing to do. (6) Title block on 11×17 (paper B): Steel Bridge's is 1.3 in tall with smaller text, the freed height given to the drawing (SBTB, `apps/steel-bridge/engine/sheets.js` `TBH`/`AREA_H`); check this tool's title block size on 11×17. (7) Bookmarked PDF of the calculation report (`shared/report-pdf.js`, used by Steel and PS Bridge): PDF outline from the report's § headings. Suggested: adopt (1)–(4) in one drawing PR, then (6), and (7) in its own PR; check the previews and DXF of every sheet.
