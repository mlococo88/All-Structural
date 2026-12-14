# Fix log — shared/aashto-hook.js (window.SharedAashtoHook)

AASHTO LRFD 10th Ed. hooked-bar development length ℓ_dh (5.10.8.2.4a). Loaded by `Concrete Beam Capacity.html` (the Rebar Development frame, `suite-frame-dev`). Planned next user: Prestressed Bridge Design (`apps/ps-bridge`, PCINE-SDB-2), through a wrapper; the frozen `engine/pbd-*.js` are not changed.

## 2026-12-13 — X-5: new file, the AASHTO hook ℓ_dh moved from Concrete Beam Capacity   [move: no result changes]
- **Why:** engineer approval 2026-12-13 (X-5): move Concrete Beam Capacity's AASHTO hook ℓ_dh code into `shared/` so Prestressed Bridge Design can compute ℓ_dh, where it now takes it as an input (pending/ps-bridge.md, PCINE-SDB-2). CLAUDE.md §3: one copy of logic used by more than one tool.
- **Moved verbatim:** the AASHTO branch of `calcHook(inp,f)` in the Rebar Development frame of `Concrete Beam Capacity.html`, including the RBDX doubling for #14 / #18 (C5.10.8.2.4, #1939), into `SharedAashtoHook.ldh(o)`.
  - The only edit: the reads of the frame's `inp` / `f` objects became named arguments (`db, Ab, barNum, fc, fc4, fy, excess, lambda, lamRl, coated, lamRc, lamRcRaw, lamRc0, lamRc0Raw, confined, R`), in the same arithmetic order.
  - The returned object is the same: `{Dmin, Rmin, Rentered, R, v_raw, v, Fh, cf, rlcf, ties, conf, big, lam_rc_h, lam_rc_h_raw, num, den, ldb, ld, ldh_eq, ldh_calc, min1, min2, ldh, gov}`.
- **Governing provision (unchanged):** AASHTO LRFD 10th Ed. 5.10.8.2.4a (Eqs. 5.10.8.2.4a-1, -2), 5.10.8.2.1a (Eqs. -1, -2), 5.10.8.2.1b, 5.10.8.2.1c, 5.10.8.2.4b, 5.10.2.1 / Table 5.10.2.3-1, Table 5.8.2.5.3a-1 (ν), C5.10.8.2.4 (#14 / #18).
- **Check case (hand, in `tests/engine/shared-aashto-hook.test.mjs`):** #8, f'c 4 ksi, f_y 60 ksi, normal weight, uncoated, λ_rc 1.0.
  - Bend and hook force: R = (6/2 + 0.5)(1.0) = 3.5 in; ν = 0.85 − 4/20 = 0.65; F_h = 1.0(3.5)(0.65)(4) = 9.10 kip.
  - Development: (60 − 9.10/0.79)/(1.97·4^0.25) = 48.481/2.786 = 17.4016; ℓ_db = 0.17(1.0)(17.4016)² = 51.479 in; ℓ_dh = 51.479 + 3.5 + 0.5 = **55.479 in**.
  - Ties: ℓ_dh_eq × 0.8. #14: ties ignored and doubled.
- **How verified (no result change):**
  - `tests/engine/shared-aashto-hook.test.mjs` runs the Rebar Development frame's `computeFactors` + `calcHook` from git `29f0fcb8` (before the move) and from this tree (calling the shared file). It compares the returned objects field by field (NaN, ±Infinity and undefined kept distinct) over 5,376 AASHTO input sets: bars #3 to #18; f'c 3 to 16 ksi, normal and lightweight; f_y 60 / 80; top bar; coated; ties; an entered R; c_b with k_tr; excess steel. All identical.
  - Smokes `rebar-big-hook`, `rebar-comp-lap`, `rebar-redirect`, `cbc-drawing-marks` (the Beam Capacity drawings call the frame's `calcHook`), `cbc-bar-size`.
  - `node tests/check-syntax.mjs`.
- **Tools that load it:** Concrete Beam Capacity.html (its tests above). `ACI Rebar Development Length.html` is a redirect page to Concrete Beam Capacity's Development tab (it loads no code), so it uses the shared file through that page.

## 2026-12-13 — X-5 part 2: loaded by Prestressed Bridge Design   [new user; the file is unchanged]
- `apps/ps-bridge/index.html` loads `../../shared/aashto-hook.js` before `engine/pcine.js`. `engine/pcine.js` (not a frozen `pbd-*` file) calls `SharedAashtoHook.ldh` for the PCI Northeast closure-joint bar lap (fixlog/ps-bridge.md, X-5).
- Tools that load the file now: Concrete Beam Capacity, Prestressed Bridge Design. Tests: `tests/engine/shared-aashto-hook.test.mjs`, `tests/engine/psbridge-pcine.test.mjs`, smokes `rebar-big-hook`, `rebar-comp-lap`, `rebar-redirect`, `cbc-drawing-marks`, `cbc-bar-size`, `ps-bridge-pcine`.
