# Fix log — shared/splitter.js (window.SharedSplitter)

## 2026-12-31 — PR: claude/upbeat-keller-whft5i (PDLY) — new shared file: the grab bar between an input and an output panel   [display only]
### Where
- New file `shared/splitter.js` (classic script, one namespace, browser only). `init({ bar, main, input, output, dash, cssVar, key, mq, minIn, minOut, event })` → `{ apply, reset, setPx }`; the header describes each option.
- Made from `apps/steel-bridge/ui/splitter.js` (SBW, 2026-11-09). Differences: the elements, the CSS custom property, the storage key, the media query and the smallest widths are options; the event name is optional.
- The Steel Bridge and Prestressed Bridge apps keep their own copies for now (note in `pending/steel-bridge.md` and `pending/ps-bridge.md`).
### Saved data
No key of its own. Each page passes its key (`Pile Designer.html`: `pd_splitRatio_v1`); it is written only after a drag or a key press.
### Tests
Smoke `tests/smoke/pile-layout.mjs` (keyboard, drag, limits, reset).
### Tools that load it
`Pile Designer.html`.

## 2026-12-31 — PR: claude/upbeat-keller-whft5i — PDFA: header comment names the folder app   [comment only]
`Loaded by` now says `apps/pile-designer/index.html` (was `Pile Designer.html`). Tools that load it: that app.
