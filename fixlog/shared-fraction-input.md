# Fix log — shared/fraction-input.js (window.SharedFraction)

Loaded by: see `shared/README.md`. Tests: `node tests/engine/run.mjs shared-fraction-input` (the parser; every page with a number field loads the file) and `node tests/smoke/fraction-entry.mjs` (browser).

## 2026-12-29 — PR: claude/fraction-input — created: fractions in the number fields of every tool (FRAC)   [data entry]
- **Why:** engineer, 2026-12-29: "I think we got to fix all the fraction issues" (found in the Section Property Calculator review, SPFR). Chrome and Edge drop "/" and the space in a field with `type="number"`, without a message.

| Typed | Read before | Read now |
|---|---|---|
| `3/4` | 34 | 0.75 |
| `1/8` | 18 | 0.125 |
| `1 3/4` | 134 | 1.75 |
| `1-3/4` | blank | 1.75 |
| `3/`, `3/0` | 3, 30 | not a number: outlined in red, the tool keeps its last value |

- **How:** listeners on `window` in the capture phase, so the page only loads the file before its own scripts. `beforeinput` of "/", a space or "-" after a digit, or of a pasted fraction, turns the number field into a text field of the same look (`start()`); the text around the cursor comes from the page's selection (`around()`), because a number field does not give it. Until the field is left the tool gets no `input` event and `.value` stays its last number (`hold()`: some tools redraw a field while it is typed in, which left 13/4). On Tab, Enter, a click elsewhere or a shortcut such as Ctrl+S, `finish()` puts the decimal in, restores the number field and sends `input` and `change`.
- **Text fields** with `inputmode="decimal"` are covered too; `SharedFraction.fields({ also, not })` adds or leaves out others.
- No formula, factor or unit changed in any tool; nothing is stored. Governing provision: none (data entry).
- **Check:** Spread Footing, any dimension: type `1 3/4`, Tab: 1.75. Swept in every tool on the day it was added: about 900 number fields, `1 3/4` read as 1.75 in each.
