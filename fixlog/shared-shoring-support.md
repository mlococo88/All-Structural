# Fix log — shared/shoring-support.js (`window.SharedShoringSupport`)

Loaded by `apps/sheet-pile-wall/index.html`, `apps/soldier-pile-wall/index.html`. A value for the other wall is worked on the same line (`kind` "sheet" or "soldier"), so test both apps after a change.

## 2026-12-31 — PR #2312: https://github.com/mlococo88/All-Structural/pull/2312 — [CALC] new file
- **What:** Strength of the members and supports, LRFD or ASD: piles, wales, tiebacks, deadmen with tie rods, struts, rakers, timber / concrete / steel lagging, facing studs.
- **Before:** no file. **After:** `shared/shoring-support.js`; its header gives the functions and units. To re-apply, copy the file; no other tool uses it.
- **Governing provision:** permanent wall in allowable stress: 0.55 F_y S (`permM`), FHWA-IF-99-015 Sect. 5.4.1; timber lagging thickness: FHWA-IF-99-015 Table 12 (`lagTable`), its metric values read as whole feet and inches; AISC 360-16 Ch. D, E, F, G, H; AASHTO LRFD 10th Ed. Art. 11.9; NDS 2018 §3.3, §3.4; ACI 318-19 §7.6.1, §21.2, §22, Ch. 17.
- **Check case:** wale at 3.193 kip/ft over 8 ft: M = T L²/10 = 20.4 kip-ft. Tieback at 15°: 3.193 (8)/cos 15° = 26.4 kip.
- **How verified:** `node tests/engine/run.mjs shoring-support shoring-published`; `node tests/smoke/shoring-walls.mjs`.
- **Other copies:** none. **Open items:** `pending/sheet-pile-wall.md`, `pending/soldier-pile-wall.md`.

## 2026-12-31 — PR #2320: https://github.com/mlococo88/All-Structural/pull/2320 — [CALC] connections of the supports: anchor plates, webs, stiffeners, brackets, welds
- **What:** `cap` is exported; no formula changed.
- **Provision, check case:** `fixlog/sheet-pile-wall.md`, the same date and PR.
- **How verified:** `node tests/engine/run.mjs shoring`; `node tests/smoke/shoring-walls.mjs`.

## 2026-12-31 — PR #2324: https://github.com/mlococo88/All-Structural/pull/2324 — the worked line of a member loaded past its buckling load
- **Problem:** where α P ≥ P_e1 the amplifier B_1 has no limit, and the line "Compression and flexure together" printed a dash inside the equation. KaTeX cannot read it, so `tests/engine/tex.test.mjs` failed on main (seen at #2321). Seen on struts; the piles and sheet piles use the same function.
- **Fix** (`interact`): the ratio of moments is written `\infty`, and a note says that the member buckles. **No result changes:** the check was, and is, not met.
- **Before:** `sub: … \\frac{8}{9}(${n(mr, 3)})`. **After:** `… \\frac{8}{9}(${m})` with `m = isFinite(mr) ? n(mr, 3) : '\\infty'`.
- **Provision:** AISC 360-16 Eqs. H1-1a and A-8-3 (not changed). **Check case:** A 16.1 in², r 2 in, 30 ft: P_e1 = π²(29,000)(16.1)(2²)/360² = 142 kip. With P = 200 kip the check is not met.
- **How verified:** new test in `tests/engine/shoring-support.test.mjs`; `node tests/engine/run.mjs shoring tex`. **Other copies:** none.
