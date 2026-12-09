# Fix log: shared/deck-geometry.js

## 2026-12-09 — DKG-S: new file, the deck geometry hand-off's receiver part, moved from the Steel Bridge app   [NEW FILE; moved code; no computed result changes]
- **Request:** the Prestressed Bridge app's Export to Revit is to be placed by Bridge Geometry like the steel app's (engineer 2026-12-09, pending/ps-bridge.md, the Revit item: "DKG placement by Bridge Geometry"). The steel app's reader (`apps/steel-bridge/engine/deckgeo.js`) is moved here first, so both receivers use one copy (CLAUDE.md §3).
- **What:** `window.SharedDeckGeo = { SCHEMA, VER, CH, UNITS, check, record, placer }`. The body is the steel file's IIFE, with the following changes only. Everything else is byte for byte.
  - `check(pl, P)` became `check(pl, J)`. The steel project's fields are replaced by J's:
    - `P.spans.lengths` → `J.L`;
    - `P.xs.nb` → `J.nb`;
    - `P.xs.bays` → `J.bays`;
    - `P.xs.ohL` / `ohR` → `J.ohL` / `J.ohR`;
    - `P.xs.skews` → `J.skews`;
    - the deck: `+dk.tdeck || +dk.ts` → `J.deck.total`, `+dk.ts` → `J.deck.structural`, `+dk.haunch` → `J.deck.haunch`. The haunch row shows "—" when `haunch` is null, which steel never sends.
  - `placer(P, G, dg)` became `placer(dg, J)`, with `J = { nb, ys, ns, xbY, wsIn }`:
    - `G.sup.length − 1` → `J.ns`;
    - `xbY` and `wsIn` are now passed in. The steel wrapper computes them with the steel file's own two lines.
  - `RX` (the receiver id) is left to each receiver.
- **Loaded by (§3):** Steel Bridge Design (`apps/steel-bridge/index.html`, before `engine/deckgeo.js`). The PS Bridge app will load it in the next DKG step.
- **Check case:** the default steel project with the 3-span hand-off of `tests/engine/sb-deckgeo.test.mjs` (110-140-110 ft, girders at −19 … 19 ft). Both `SBDDeckGeo.check(...)` and the placed Revit model file (`SBDRevit.build(P, { tag: 'SB1', elev: 100 })`, then `R.write`) were run on origin/main and on this branch. The outputs are **byte-identical** (657 297 bytes).
- **Tests run:**
  - sb-deckgeo (its file list adds `deck-geometry.js`), sb-revit and the other sb-* tests;
  - smokes `deck-geometry-handoff` and `steel-bridge-revit`;
  - check-syntax.
