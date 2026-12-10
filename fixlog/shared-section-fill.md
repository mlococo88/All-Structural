# shared/section-fill.js — fix log

## 2026-12-10 — PR: claude/shared-fill (PSFIL) — new shared file: the section-fill stipple   [PURE REFACTOR: display / export only; no drawing changes]
### Where
New file `shared/section-fill.js` (window.SharedSectionFill = { inPoly, hsh, stipple }; classic script, no DOM). Loaded by
`apps/steel-bridge/index.html` and `apps/ps-bridge/index.html` (after `shared/dxf.js`, before the drawing code).
### What
The concrete stipple of the drawings' section fills (AR-CONC-like dots and small open triangles), moved here unchanged from its two copies:
the Steel Bridge app's `engine/drawings.js` (SFIL, anchor `function stipple(D, l, P)`) and PS Bridge's `ui/fills.js` (PSFIL, anchor
`function stipple(D, l, O, H)`, the same with holes). The shared `stipple(D, l, O, H)` is the PS copy with `H = H || []`: with no holes the
test `!H.some(...)` is always true, so it draws exactly what the steel copy drew. Nothing here computes an engineering value.
The adapted copies in single-file tools (Concrete Beam Capacity, Spread Footing, Retaining Wall Designer, Section Property Calculator, Bridge
Geometry) are not moved (they are not loaders of either app file; CLAUDE.md §3 planned work).
### Before / after
Before: the code below in each app file. After: each app keeps a one-line wrapper (`const stipple = ... window.SharedSectionFill.stipple(...)`).
### Check case
48 sheet DXFs hashed (sha-256) on origin/main and on this branch, identical: Steel Bridge (the default project and an 11-girder, 30° skew
bridge with a sidewalk and fence) and PS Bridge (a new project, a two-span composite bridge, a BIII-36 box beam and an SIII-36 voided slab), each
on paper D and B, fill off / color / hatch / both (same entity counts, e.g. steel default D hatch 9223 entities).
`tests/engine/section-fill.test.mjs`: inPoly (square, L), hsh pinned (hsh(1, 2, 3) = 0.3976792402099818), stipple of a 60 × 40 box at D.k = 12:
1800 dots and 485 triangles; with a 20 × 20 hole at its middle 1501 and 391, none touching the hole; no holes = holes [].
### How verified
The hash comparison above; `node tests/engine/run.mjs` (every engine test, both apps); the smokes `tests/smoke/ps-bridge-fills.mjs`,
`steel-bridge-drawings.mjs`, `steel-bridge-drawings-select.mjs`; `node tests/check-syntax.mjs`.
### Tools that load it
Steel Bridge Design (`apps/steel-bridge/index.html`) and PS Bridge (`apps/ps-bridge/index.html`).
