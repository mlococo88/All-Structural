# Fix log: shared/nomen.js

Tools that load it: `Pile Designer.html`.

## 2026-12-31 — PR: claude/upbeat-keller-whft5i — created (PDNM): a Nomenclature output tab from a report's worked steps   [display only]
- **What it does:** `window.SharedNomen = { isSym, collect, arts, match, html, render }`. `collect(model, { group, keep })` goes through a SharedReport model and gives one row per symbol and group (description, value, unit, decimals, article; further uses of the symbol in the same group in a list). `render(host, { groups, note, goto })` draws the search box and the tables. The API is described in the file's header.
- **Why shared:** Steel Bridge Design and Prestressed Bridge Design each have a Nomenclature tab in their own `ui/nomen.js`; this is a third use, so the general parts are here once. The two apps keep their own files (notes in their pending logs).
- **Calculation:** none. Every value is the step's own.
- **Saved data (§5):** none. The search text lasts for the page view.
- **Check case:** `tests/engine/nomen.test.mjs`: a two-section model with A_g, R_n (used twice), KL/r and P_e gives 4 rows; the check `STL / φR_n` is left out; R_n shows 479.6 kip with "+ 1 more here: 119.5 kip"; a value that is not a number shows "—". In the page: `tests/smoke/pile-nomen-review.mjs`.
