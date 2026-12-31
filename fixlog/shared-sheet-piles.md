# Fix log — shared/sheet-piles.js (`window.SharedSheetPiles`)

Loaded by `apps/sheet-pile-wall/index.html`, `apps/soldier-pile-wall/index.html` (the second does not use it: both pages load the same files).

## 2026-12-31 — PR #2312: https://github.com/mlococo88/All-Structural/pull/2312 — new file (data only)
- **What:** properties per foot of wall of the PZC 12 to PZC 28, PZ 35 and PZ 40 hot-rolled Z sheet piles, with `names()`, `get(name)` and `pick(name, S)` (the lightest shape with at least S).
- **Before:** no file. **After:** the maker's values. PZC: Gerdau "PZC Sheet Piling Properties" (2019). PZ 35 and PZ 40: the Gerdau sheet piling catalogue. PZ 22 and PZ 27 are left out: the catalogue gives no values for them.
- **Governing provision:** none (maker's data, nominal).
- **Check case:** PZC 18: S 33.5 in³/ft, I 255.5 in⁴/ft; 2I/h = 2(255.5)/15.25 = 33.5.
- **How verified:** `tests/engine/shoring-published.test.mjs`: for every shape S = 2I/h and weight = 3.4 A within rounding.
- **Other copies:** none.
