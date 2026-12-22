# Fix log — shared/subtabs.js (window.SharedSubtabs)

## 2026-12-22 — PR: claude/ps-subtabs (SUBT-PS) — new shared file: sub-tabs of an app's long output tabs   [display only; loaded by apps/ps-bridge/index.html]
### Where
- New file `shared/subtabs.js` (classic script, one namespace, browser only). `init({ out, tab, SUB, key, store, open, fail })` → `{ apply, pick, reveal }`; the header describes each option.
- Made from the Steel Bridge app's SUBT block (`apps/steel-bridge/index.html`, 2026-12-10). Differences: a card may be named by a CSS selector as well as by its header text;
  `fail` (a red dot on a sub-tab that holds a failing result); a window `resize` event after a choice, so a graphic resized while hidden is fitted when shown; the print CSS is in the file.
- The Steel Bridge app keeps its own block. Moving it to this file is noted in `pending/steel-bridge.md`; until then keep the two in step.
### Tests
Smoke `tests/smoke/ps-bridge-subtabs.mjs`.
### Tools that load it
`apps/ps-bridge/index.html`.
