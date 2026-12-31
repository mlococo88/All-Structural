# Fix log — shared/aisc-hp-c.js (`window.SharedAiscHpC`)

Loaded by `apps/sheet-pile-wall/index.html`, `apps/soldier-pile-wall/index.html`.

## 2026-12-31 — PR #2312: https://github.com/mlococo88/All-Structural/pull/2312 — new file (data only)
- **What:** AISC HP shapes (soldier piles) and C and MC channels (double-channel wales), with `get(name)` and `names(type)`.
- **Before:** no file. **After:** the rows of `DB.HP`, `DB.C` and `DB.MC` of `Steel Beam Design - AISC 15th.html` (AISC Shapes Database v16.0), copied by script with no value changed. That tool keeps its own copy.
- **Governing provision:** AISC Shapes Database v16.0.
- **Check case:** HP14X73: A 21.4 in², I_x 729 in⁴, Z_x 118 in³.
- **How verified:** `tests/engine/aisc-hp-c.test.mjs` compares every value with that tool's table.
- **Other copies:** `Steel Beam Design - AISC 15th.html` (kept in step by the test).
