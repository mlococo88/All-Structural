# Fix log — apps/soldier-pile-wall/ (Soldier Pile Wall Design)

A folder app (engineer request 2026-12-31). Its page is `apps/soldier-pile-wall/index.html`. The engine and the screens are in `shared/shoring-*.js`,
used by the Sheet Pile Wall and the Soldier Pile Wall apps, each with its own log (`fixlog/shared-shoring-<file>.md`).
Classic scripts, opens from `file://`. Libraries (already used here, same versions): KaTeX 0.16.9; three.js r128 and OrbitControls 0.128.0.
Tests: `node tests/engine/run.mjs shoring`; `node tests/smoke/shoring-walls.mjs soldier`.

## 2026-12-31 — PR #2312: https://github.com/mlococo88/All-Structural/pull/2312 — [CALC] the app (new files)
**Engineer decisions (2026-12-31):**
- Design basis: a switch between AASHTO LRFD 10th Ed. and allowable stress with safety factors.
- Use: temporary or permanent, chosen per project. Permanent adds steel loss, the earthquake, anchor protection and a permanent facing.
- Supports: none (cantilever), tiebacks on wales, deadmen with tie rods, struts, rakers.
- Lagging: timber, precast concrete, cast-in-place facing, steel plate or sheeting.
- Several supports: keep the hinge method (AASHTO Fig. C11.9.5.1-2) for the load on the lowest support.
- Single piles: passive resistance on 0.08φ pile widths, at most 3 (3 in clay), unless a number is entered.
- Permanent walls by allowable stress: bending not more than 0.55 F_y (FHWA GEC 4). "AISC 360-16 only" can be chosen for an owner who does not follow GEC 4.
- Tie rod on a deadman: within a sixth of the block's height of the middle of the pressure.
- Layout and formatting: as the Steel Bridge app.

### What it does
- **Pressures**, **Wall analysis** (every construction stage), **Soldier piles**, **Supports**, **Lagging**, **Stability**: each value worked.
- **Find sizes that pass**: tries larger parts through the whole design and shows the changes before they are made.
- **3D view**, **Drawings** (DXF, print), **Report**, **Nomenclature**, results windows, GitHub sync.

### Governing provisions
| Item | Provision |
|---|---|
| Load and resistance factors, Strength I, Service I, Extreme Event I | AASHTO LRFD 10th Ed. (2024) Tables 3.4.1-1, 3.4.1-2, 11.5.7-1 (each one an input) |
| Active and passive pressure | Arts. 3.11.5.3, 3.11.5.4 (Rankine by default, Coulomb by choice, or entered) |
| Single piles: passive on 0.08φ widths, at most 3 | Caltrans Trenching and Shoring Manual (2025) Eq. 7-2-1; Art. 3.11.5.6 allows 3 |
| Single piles in clay: 3 widths, 1.5b left out | Art. 3.11.5.6; 9 s_u limit: Broms (1964) |
| Permanent wall, allowable stress: F_b = 0.55 F_y | FHWA-IF-99-015 (GEC 4) Sect. 5.4.1; AISC 360-16 where less |
| Apparent pressure behind several supports | Art. 3.11.5.7: in sand p_a = K_a γ H² / (1.5H − 0.5H_1 − 0.5H_n+1) by LRFD; FHWA-IF-99-015 (GEC 4) Fig. 24, 0.65 K_a γ H² in all, by allowable stress |
| Support loads, several supports | hinge method, Art. C11.9.5.1 and Fig. C11.9.5.1-2 |
| Surcharges | Arts. 3.11.6.1, 3.11.6.2 |
| Nongravity cantilevered walls, simplified method, D = 1.2 D_0 | Art. 11.8.4.1 |
| Anchored walls, tendon, bond, unbonded length, tests | Arts. 11.9.4.2, 11.9.8.1 |
| Earthquake (permanent) | Arts. 11.6.5.3, 11.8.6 (Mononobe-Okabe, increment spread over H) |
| Steel members, LRFD and ASD | AISC 360-16 Ch. D, E, F, G, H |
| Timber lagging | NDS 2018 §3.3, §3.4; 0.67 of the pressure for arching, AASHTO LRFD Art. C11.8.5.2; least thickness by FHWA-IF-99-015 Table 12 |
| Concrete lagging and facing, studs | ACI 318-19 §7.6.1, §21.2, §22, Ch. 17 |

### Saved data (new keys only)
`soldierwall.project.current`, `soldierwall.projects.v1`, `soldierwall.open`, `soldierwall.ui`, `soldierwall.project.unreadable`. File format `soldier-pile-wall.project`, version 1.

### Check case (by hand, the engine both apps share; `tests/engine/shoring-app.test.mjs` "one tieback, allowable stress, by hand")
Sheet piles, allowable stress. H = 15 ft, one tieback at 4 ft, 8 ft apart, 15° down. Dry sand φ 30°, γ 120 pcf, no surcharge, passive safety factor 1.5.
1. K_a = 1/3, so γK_a = 0.04 ksf/ft. K_p / FS = 3 / 1.5 = 2, so 0.24 ksf/ft.
2. Moments about the tieback, active less passive: 0.02(15 + D)²(⅔(15 + D) − 4) − 0.12D²(11 + ⅔D) = 0. This is 27 + 6.6D − 0.8D² − 0.0667D³ = 0, so **D = 7.698 ft**.
3. T = 0.02(15 + D)² − 0.12D² = 4.5 + 0.6D − 0.1D² = **3.193 kip/ft**.
4. Zero shear: 0.02z² = 3.193, z = 12.64 ft. M = 3.193(12.64 − 4) − 0.02(12.64)³/3 = **14.12 kip-ft/ft**.
5. Wale: T L²/10 = 3.193(8)²/10 = **20.4 kip-ft**. Anchor: 3.193(8)/cos 15° = **26.4 kip**.
6. The same wall by LRFD (EH 1.5, passive 0.75) has the balance of a passive safety factor of 1.5/0.75 = 2, with T and M 1.5 times as large.

Single piles (`tests/engine/shoring-wall.test.mjs` "cantilever soldier piles"): above the excavation the pressure acts over the pile spacing s; below it the active side acts over b and the passive side over f_p b, but not more than s. H = 12 ft, s = 8 ft, b = 2 ft, sand φ 34°, 125 pcf, passive safety factor 1.5: K_a = 0.2827, K_p/FS = 3.537/1.5 = 2.358, f_p = 0.08(34) = 2.72, so b_p = 5.44 ft.
1. Moments about the tip, over γ: load 0.2827[8(12²/2)(D + 4) + 2(12D²/2 + D³/6)]; resistance 2.358(5.44)D³/6.
2. At **D_0 = 11.26 ft**: load 0.2827(8787 + 1995) = 3048; resistance 2.138(1426) = 3048. With 3 widths, D_0 = 10.72 ft.

Permanent wall, allowable stress, no steel loss (`tests/engine/shoring-app.test.mjs` "permanent wall, allowable stress"): PZC 18, F_y 50 ksi: 0.55(50)(33.5)/12 = **76.8 kip-ft/ft**, against 50(33.5)/12/1.67 = 83.6 by AISC. HP14X73: 0.55(50)(107)/12 = **245.2 kip-ft**.

### Published examples (`tests/engine/shoring-published.test.mjs`)
| Example | Published | Here |
|---|---|---|
| Caltrans Bridge Design Practice 11.2.4 (2022), four anchors, LRFD, hinge method | horizontal loads 255.45, 124.20, 166.51, 152.35 kip; embedment 8.19 ft | within 0.5 % |
| Caltrans Bridge Design Practice 11.2.3, cantilever soldier piles, LRFD | D_0 15.07 ft, moment 654.3 kip-ft, shear 198.6 kip | up to 2 % more: the surcharge is carried on below the excavation |
| Caltrans Trenching and Shoring Manual (2025) 8-2, four anchors | 163.57, 88.27, 116.24 kip; moment 279.7 kip-ft | within 0.1 % |
| The same manual, 8-1, one anchor | largest pressure 934 psf, moment 22.49 kip-ft/ft; load 14.39 kip/ft, embedment 6.09 ft | the first two within 0.1 %; load 5 % less and embedment 8 % more, because the wall is hinged at the excavation here |
| The same manual, 7-2, two layers and water; Table 8-1, strip load | pressures at 5 and 5 depths | within 0.3 %; within 1 psf |
| FHWA-IF-99-015 (GEC 4) Design Example 1, two anchors | 43.6 kPa, 76 kN-m/m, total load 377 kN/m | within 0.7 % |

### How verified
- `node tests/engine/run.mjs shoring aisc-hp-c`: the published examples above, hand cases for every pressure, balance and member, 16 varied projects through the whole design, report and drawings.
- `node tests/smoke/shoring-walls.mjs`: every tab, choice and link, saving, DXF, 3D view, 390 px.
- `home-projects.mjs`, `home-sync.mjs`, `home-page.mjs` with the new app.

**Open items:** `pending/soldier-pile-wall.md`.

## 2026-12-31 — PR #2317: https://github.com/mlococo88/All-Structural/pull/2317 — [CALC] least active pressure for sand with cohesion; earthquake message on a steep slope
**Engineer decision (2026-12-31):** a drained layer with cohesion gets the least active pressure of clay, with a warning on screen.

### 1. Drained layer with cohesion (`shared/shoring-soil.js`, `side`)
- **Problem:** cohesion could take away nearly the whole active pressure with no warning. Start example of the sheet pile app with c = 500 psf: anchor load 17.2 kip, embedment 0.56 ft, against 79.1 kip and 9.35 ft with no cohesion.
- **Before:** `EH = max(0, K_a σ'v − 2c√K_a)`.
- **After:** `EH = max(0, K_a σ'v − 2c√K_a, p_min)` with `p_min = min(max(0.25σ'v, 0.035z), K_a σ'v)`. The least pressure is not taken above the pressure with no cohesion. The switch on the Soil tab (`soil.clayMin`) now covers these layers too.
- **Governing provision:** AASHTO LRFD 10th Ed. Art. 3.11.5.6 gives the least pressure for clay. Using it for a drained layer with cohesion is the engineer's decision.
- **Check case:** φ 30°, γ 120 pcf, c 500 psf, at 10 ft: σ'v = 1.2 ksf; 0.333(1.2) − 2(0.5)(0.577) = −0.177; p_min = max(0.300, 0.350) = 0.350 ≤ 0.400. **Before 0, after 0.350 ksf.** The start example with c = 500 psf: anchor 17.2 → 62.1 kip, embedment 0.56 → 4.18 ft. With c = 0 nothing changes.
- A caution names the layers and their cohesion, above every result tab and in the report. It does not change the result of the checks.
- The Pressures tab now works the formula, the least pressure and the value used as three steps (clay as well).

### 2. Earthquake with no Mononobe-Okabe solution (`shared/shoring-design.js`, `run`, `pressures`)
- **Problem:** where φ < θ + β the formula has no solution. The wall failed, as it should, but with "The passive resistance never balances the load". The steps showed no number.
- **After:** "Earthquake: the Mononobe-Okabe formula has no solution, because a friction angle is less than θ + β". A coefficient K_AE from a limit equilibrium analysis can be entered (Loads tab, new field `eq.Kae`, blank by default): ΔK = K_AE(1 − k_v) − K_A cos δ.
- **Governing provision:** AASHTO LRFD 10th Ed. Art. 11.6.5.3 and Appendix A11.
- **Check case:** k_h 0.2, slope 20°: θ = arctan 0.2 = 11.3°, θ + β = 31.3° > φ = 30°. With K_AE = 0.7 entered: ΔK = 0.7 − K_A(θ = 0).

### 3. Earthquake steps when it is off
- **Problem:** the Pressures tab showed the earthquake steps with k_h = 0.1 while the earthquake was switched off. They were not used in any result.
- **After:** the steps are shown only when the earthquake is on.

**How verified:** `node tests/engine/run.mjs shoring` (new tests in `shoring-soil.test.mjs` and `shoring-app.test.mjs`; the published examples have no cohesion and did not change); `node tests/smoke/shoring-walls.mjs`.
**Saved data:** one new field with a default, `eq.Kae` (null). Older projects load unchanged. **Other copies:** none.

## 2026-12-31 — PR #2318: https://github.com/mlococo88/All-Structural/pull/2318 — [CALC] railroad surcharge (Cooper E80) and the BNSF/UPRR limits
**Engineer decision (2026-12-31):** add a railroad surcharge preset.

- **What:** a new type of local load, "Railroad track" (Loads tab), and the railroads' limits for a wall beside a track. No existing load or result changes.
- **Load** (`shared/shoring-soil.js`, `rail`, `one`): `W = 9 + H1` ft, `p = P_axle / (5 W)`, a live strip load centered on the track that starts at the top of the wall, with the strip formula already in the app: `Δp = (2p/π)(δ − sin δ cos(δ + 2α))`. No impact. Tracks add up in full.
- **Limits** (`shared/shoring-design.js`, `railLimits`; the switch is `crit.rail`, on by default, Loads tab): 15 ft from the wall to the centerline of the track; a cantilever wall 10 ft deep at most (sheet piles) or 8 ft (soldier piles); a safety factor of 1.5 on the passive resistance (allowable stress); deflection 3/8 in under 18 ft from the track, 1/2 in under 25 ft, then 1 % of the depth. The wall counts as inside Zone A.
- **Governing provision:** AASHTO LRFD 10th Ed. Eq. 3.11.6.2-1 (strip load). BNSF/UPRR Guidelines for Temporary Shoring (December 2021), as given in the Caltrans Trenching and Shoring Manual, July 2025, Chapter 9: Eq. 9-4-1, Sections 9-2 and 9-3, Figure 9-4. The guidelines themselves could not be opened from here, so check the current edition.
- **Check case:** Caltrans Example 9-1, E80, centerline 14 ft from the wall, ties level with its top. W = 9 ft, p = 80/(5 × 9) = 1.778 ksf, from 9.5 to 18.5 ft. At 5 ft deep: α = arctan(9.5/5) = 1.0863, δ = arctan(18.5/5) − α = 0.2204, Δp = 2(1.778)/π (0.2204 − sin 0.2204 cos 2.3931) = 0.431 ksf (published 431 psf). At 10, 15, 30 and 32 ft: 449, 326, 98 and 85 psf, as published.
- **Largest moment of that example:** 883 kip-ft here. The manual reports 1,044.9, which is the driving moment only: its Eq. 9-4-44 also works a resisting moment that is not taken off. The net by its own numbers is 835. The rest of the difference is its straight lines between points 5 ft apart. An independent sum of the pressures gives 883.
- Checks of one group now stand together in the summary.
- **How verified:** `node tests/engine/run.mjs shoring` (new: Example 9-1 in `shoring-published.test.mjs`); `node tests/smoke/shoring-walls.mjs` with a track in its cases.
- **Saved data:** new fields with defaults: `E`, `S`, `H1` of a local load, `crit.rail`. Older projects load unchanged. **Other copies:** none.

## 2026-12-31 — PR #2319: https://github.com/mlococo88/All-Structural/pull/2319 — wales drawn the wrong way round
- **Problem:** the strength of a wale is worked about its strong axis (Z_x), which needs its web level. The drawings showed the other way: the section, elevation, plan and 3D view drew a double-channel wale with its webs vertical, and the section and elevation did the same with a W or HP wale. Built as drawn, 2-C12X20.7 would have Z_y = 3.47 in³ each in place of Z_x = 25.6 in³. No computed result was wrong, only the figures, the DXF and the 3D view.
- **Fix:** `shared/shoring-draw.js`, new `waleOf(ws)`: the outline of the wale with its web level, the depth `d` out from the wall, and a height of `2 b_f + gap` for two channels back to back or `b_f` for one shape. The section, elevation and plan use it. The tieback now passes through the middle of the wale. `shared/shoring-view3d.js` follows the same rule.
- **New input:** the gap between the webs of the two channels (`ws.gap`, 8 in by default, Supports tab). It is used in the drawings only.
- **Text:** the callout in the section says "WEBS LEVEL"; the notes on the Supports tab and in the report say why.
- **How verified:** new test in `shoring-app.test.mjs`: the drawn outline has the depth of the shape out from the wall, and its moment of inertia about the vertical axis is I_x of the AISC table within 5 % (fillets left out). Both smoke tests; the section looked at on screen.
- **Computed results:** unchanged. **Saved data:** `ws.gap` is a new field with a default. **Other copies:** none.

## 2026-12-31 — PR #2320: https://github.com/mlococo88/All-Structural/pull/2320 — [CALC] connections of the supports: anchor plates, webs, stiffeners, brackets, welds
**Engineer decision (2026-12-31):** add the connections of the supports.

- **What:** a new engine file, `shared/shoring-connect.js` (`window.SharedShoringConnect`), called for each support by `connect` in `shared/shoring-design.js`. Results: more checks in the group of each support, a card "Connections" on the Supports tab and in the report, a general note per level on the drawings, and new steps in "Find sizes". **No existing check or result changes.**
- **Governing provision:** AISC 360-16, both bases, E70 fillets. In each pair below, φ then Ω.
  - Anchor plate, a simple beam between the webs of a double channel: `S = g + t_w`, `M = T(S/4 − d_n/8)`, `M_n = F_y (b_e − d_h) t²/4` with `b_e = d_n + S ≤ b` (F11; 0.90, 1.67); shear `0.6 F_y A` (J4.2; 1.00, 1.50); its height past both fillets, `g + 2k`; its weld to the wale for `R tan α`.
  - Gap the anchor needs: `d_t/cos α + d tan α`.
  - Webs of the wale and the soldier pile: yielding J10.2 (1.00, 1.50), crippling J10.3 (0.75, 2.00), buckling of the wale web at a soldier pile J10.5 (0.90, 1.67). Upper channel at a tieback: `k1 = 1/2 + d tan α/(2S)` of the load.
  - Stiffeners, for the load over the strength of the web (J10.8): column 0.75h long with 25 t_w of the web (E3, J4.4; 0.90, 1.67), with the moment `P e` where there is one on the open side of a channel; end bearing 1.8 F_y A (J7; 0.75, 2.00); weld; b/t of Table B4.1a.
  - Wale bracket: `V = n_s V_s + w s_b` (1.25 w in LRFD), `(V/V_c)² + (M/M_c)²` with F11 (lateral buckling over the depth of the wale) and J4.2; weld `r_v = V/(2nd)`, `r_b = 3M/(nd²)` (J2.4; 0.75, 2.00); base metal J4.2(b); least weld, Table J2.4.
  - End weld of a strut or raker for its vertical part. Deadman plate: bearing J8 (0.65, 2.31), bending F11.
- **Assumptions, stated in the app (Supports tab, report):** the anchor passes through the middle of the wale, so its bracket load acts `d/2` from the wall; a strut or raker acts at `d`. No friction. Separators between the two channels by default: the moment they carry is given, they are not sized. Permanent wall: the steel loss is taken off both faces of plates and off weld legs; the 0.55 F_y limit of GEC 4 is not applied to plates.
- **Not worked, the check stays open:** an anchor through a wale of one W or HP shape, and an anchor straight on a soldier pile.
- **Check case (LRFD):** tieback at 20°, R = 60 kip, 2-C12X20.7 with the webs 10 in apart, HP14X73 at 8 ft. Gap 4.5/cos 20° + 12 tan 20° = 9.16 in. S = 10.28 in, T = 63.85 kip, M = 63.85(10.28/4 − 5/8) = 124.2 kip-in; plate 14 × 14 × 1 1/2, F_y 50: 0.9(50)(10.5)(1.5²)/4 = 265.8; D/C 0.467. Upper web 0.712(60) = 42.7 kip. Bracket V = 21.84 + 0.41 = 22.25 kip, M = 133.5 kip-in.
- **Check case, web:** W14X90 (F_y 50), 200 kip over 8 in: yielding 320.1 kip, crippling 435.0 kip, buckling 216.3 kip nominal; D/C = 200/(0.9 × 216.3) = 1.03.
- **Check case, bracket:** 2 plates 1/2 × 10 in, F_y 36, V = 40 kip, M = 240 kip-in, 5/16 in fillets: M_n = 814 kip-in; (40/216)² + (240/732.6)² = 0.142; weld 3.74 kip/in against 6.53 (base metal): 0.573.
- **Saved data:** new fields with defaults: `conn`, and `con` of each support. **A project saved before this opens with `conn: false`**, so its checks are the same as before; switch it on at the top of the Supports tab. The starting project now has the channels 10 in apart, so that its 20° anchor fits.
- **Drawings:** the section shows the bracket, and the anchor plate at its size.
- **How verified:** new `tests/engine/shoring-connect.test.mjs` (hand cases above and more); `node tests/engine/run.mjs shoring`; both smoke tests; an old project gives the same ratios.
- **Other copies:** none.

## 2026-12-31 — PR #2321: https://github.com/mlococo88/All-Structural/pull/2321 — [CALC] stages where the supports are taken out
**Engineer decision (2026-12-31):** work the stages where struts are removed as the permanent structure is built.

- **What:** a new box "Taking the supports out" (Supports tab). Each step sets a permanent brace (a slab, by the depth of its middle), then takes out the lowest supports still there. The wall, the embedment, the supports left, their connections, the lagging and the deflection are worked after each step, and the largest demand of all stages governs. New: the loads on the permanent braces (Supports results), general notes on the drawings, the stages in the 3D view. **A project with no steps gives the same results as before.**
- **Method** (`shared/shoring-wall.js`, `solve` with `rem`; stages in `stagesOf`, `shared/shoring-design.js`):
  - Load: the apparent pressure diagram of the full excavation where one is used, else the active pressure, both at the full depth.
  - Statics: the hinge method already in the app (AASHTO LRFD 10th Ed. Fig. C11.9.5.1-2), with the braces as supports.
  - A support can only push: one that would have to pull is left out, and the wall is worked again.
  - One low brace left, with the load above turning the wall over it (`over`): moments about the brace, `RP ∫(p_p,behind)(z − z_b) − EH ∫(p_a,front)(z − z_b) = M_o`. Load on the brace `T = ΣF_above + F_toe`. Surcharge and water behind the toe are left out.
  - Unbraced length for compression: also the spans of these stages, and 2.1 times the cantilever above the highest support left.
- **Assumptions, stated in the app (Wall analysis, report):** braces are rigid and have their strength before the supports go; backfill is not worked as soil; the earthquake is worked with the full excavation only; the lowest supports go first.
- **Check case:** H = 18 ft, sand 30°, 120 pcf, FS 1.5 on the passive resistance, slab at 17.5 ft, no other support. Above: P = 0.04(18²)/2 = 6.48 kip/ft at 12 ft, M_o = 6.48(5.5) = 35.64 kip-ft/ft. Below, at x: 2(0.12)(18 + x) − 0.04x = 4.32 + 0.2x at the arm 0.5 + x, so 2.16D + 2.21D² + 0.0667D³ = 35.64: D = 3.41 ft. T = 6.48 + 4.32D + 0.1D² = 22.4 kip/ft. Largest moment 0.04(17.5³)/6 = 35.7 kip-ft/ft.
- **Check case, two left:** H = 20 ft, the same sand, a support at 5 ft and a slab at 19.5 ft: T_1 = 0.04(19.5³)/6/14.5 = 3.41 kip/ft.
- **Also corrected, display only:** the worked line "Vertical part of the anchor loads" could show the anchor loads of another stage than the one its result came from. The result was right.
- **Also corrected, wording:** where the load above a single support turns the wall over it, the message said to lower the support. It now says to raise it, or to add one above it.
- **Saved data:** one new field, `rem` (a list of `{ name, z, n }`), empty in projects saved before. **Other copies:** none.
- **How verified:** new hand cases in `tests/engine/shoring-wall.test.mjs` and `shoring-app.test.mjs`; `node tests/engine/run.mjs shoring`; `node tests/smoke/shoring-walls.mjs`; 32 projects with no steps give the same checks and worked steps as the version before. The test of "Find sizes" is now its own file, `shoring-size.test.mjs`, so that it can run beside the others.

## 2026-12-31 — PR #2324: https://github.com/mlococo88/All-Structural/pull/2324 — several design sections in one project
**Engineer decision (2026-12-31):** let one project hold several wall sections, for a wall whose depth, soil or loads change along its length.

- **What:** a new box "Design sections" (Project tab): add (a copy of the one shown), name, open, remove. With more than one section there is also a choice of section above the input tabs, a table of all sections on the Summary tab, the other sections in the check summary, one report of all sections (or of the one shown), and three drawing sheets per section in one DXF file. **A project with one section looks and works as before. No formula, factor or code reference changed.**
- **What each section holds:** excavation, soil, water, surcharges, earthquake, method, supports, removal steps, embedment, wall, vertical load, lagging, global stability (`SEC`, `shared/shoring-model.js`). Shared by all: design basis, use of the wall, factors, steel loss, connections switch, title block, notes. On the Basis and Factors tabs, a box that belongs to one section says "this section only".
- **How:** the fields of the section shown stay at the top of the project, where the engine and every input read them. `sections(P)` gives each section as a project of its own, and `SharedShoringDesign.run` works it unchanged.
- **Stated in the app (Project tab, report):** the step from one section to the next, and corners, are not worked.
- **Saved data:** two new fields. `secs`: `[{ name, d }]`, with `d` the fields of a section that is not shown, `null` for the one shown; empty for a project with one section. `at`: the place of the one shown. Projects saved before have neither and open as one section with the same inputs. The storage keys, the file format and its version are the same. A copy of the app from before this change opens a file with several sections, shows only the one that was open, and keeps the others in the file. A section stored without data is left out.
- **Check case:** `tests/engine/shoring-app.test.mjs`, "design sections": three sections (the start example; soft clay at H = 24 ft; a cantilever wall) have the same checks and worked steps in one project as each has alone, with any one of them open, and after a save to a file and back.
- **Other copies:** none.
- **How verified:** `node tests/engine/run.mjs shoring`; `node tests/smoke/shoring-walls.mjs` (add, name, open, report, drawings, remove); 32 projects with one section give the same checks and worked steps as the version before.

## 2026-12-31 — PR #2324: https://github.com/mlococo88/All-Structural/pull/2324 — [CALC] deflection on soil springs, stage by stage
**Engineer decision (2026-12-31):** add soil springs (p-y) for better deflections next to tracks, utilities and buildings.

- **What:** the deflection can be worked on soil springs, one construction stage after another (Basis tab, "Deflection"; on for a new project). New: the results, figure and worked steps under "Soil springs" (Wall analysis tab, report); the lock-off load of each support; the movements of each layer. The deflection limit and the BNSF/UPRR limit use this deflection. **The strength design does not change.** With the springs off, every result is the same as before.
- **Method** (`shared/shoring-springs.js`, called by `springs` in `shared/shoring-design.js`): FHWA-RD-98-066 (1998), Vol. II, Section 3.3. A continuous beam at service loads, with a spring on each side at every depth:
  - `p = p_a + (p_p − p_a)(y_a ∓ (y − y_0))/(y_a + y_p)`, between p_a and p_p. Sand: y_a 0.05 in, y_p 0.5 in (Section 3.3.2.1). Clay: Table 23, and Table 25 for the toe of a soldier pile.
  - Toe of a soldier pile in sand (Eqs. 3.21 to 3.24): `P = A P_u tanh(k z y/(A P_u))`, `P_u = min((C_1 z + C_2 b)σ'v, C_3 b σ'v)`, `A = 3 − 0.8 z/b ≥ 0.9`, not more than `K_p σ'v s`. Worked as two springs, slopes 0.6201 and 0.2458 of k z, strengths 0.5085 and 0.4915 of A P_u (within 3.5 %). k read off Fig. 91 (table `K91`); C_1 to C_3 by their closed forms with α = φ/2, β = 45° + φ/2, K_0 = 0.4, which match Fig. 91. The active pressure behind the toe less that in front is a constant load.
  - Movement past a limit stays in the soil (y_0) for the next stage.
  - Supports: `T = T_0 + k(y − y_0)`, never below zero. Tieback `k = A E cos²α/(L_u + L_b/2)`, E 28,500 ksi (strand) or 30,000 (bar), AASHTO LRFD 10th Ed. Art. 5.4.4.2; rod `A E/x`; strut `2 A E/L`; raker `A E cos²/L`. T_0 = 75 % of the service load for a tieback unless changed (GEC 4 Section 7.5).
- **Before / after, largest deflection of the example walls:** sheet pile, one tieback 0.21 → 0.76 in; sheet pile cantilever 0.54 → 1.56 in; soldier pile, one tieback 0.50 → 0.88 in; soldier pile cantilever 1.27 → 1.74 in. Before, the soil below the excavation and the supports did not move.
- **No balance:** with no safety factor the springs may find none, or the wall may move more than 2 ft (`YMAX`). That is a failed check (`de.sp`) when a deflection limit is set, and a caution otherwise. The deflection is never passed on the old method.
- **Check case** (soldier pile example, 18 ft deep): tieback 0.868 in², 20°, L = 15 + 25/2 = 27.5 ft: k = 0.868(28,500)cos²20°/(12(27.5)) = 66.2 kip/in; T_0 = 0.75(37.49) = 28.12 kip; the wall moves 0.208 in at the anchor after that: T = 28.12 + 66.2(0.208) = 41.9 kip. Toe, 5.19 ft below the excavation, φ 34°, b 2.5 ft, σ'v 0.649 ksf: P_us = (2.72(5.19) + 3.25(2.5))(0.649) = 14.45, P_ud = 47.3(2.5)(0.649) = 76.8, A = 1.34, P_t = 19.4 held to 3.54(0.649)(8) = 18.37 kip/ft; slope 1.728(113)(5.19) = 1014 ksf; y = 0.107 in: 9.04(0.6201 + 0.2458) = 7.83 kip/ft. Balance: 66.92 + 12.75 = 41.90 + 37.77 = 79.67 kip.
- **Check case, a measured wall** (Texas A&M, 25 ft, one anchor, 5 ft toe; Section 3.4.1), half the active pressure: top 0.55 in (0.76 measured, 0.61 predicted there); at the anchor 0.23 in (0.25 measured); 21 ft down 0.77 in (0.33 measured): on the large side near a short toe. Moments +141/−56 kip-ft (+119/−53 predicted there).
- **Assumptions, stated in the app (Wall analysis, report):** settlement, movement of the whole soil mass, creep and lost ground are left out; wales are rigid; deadmen and raker blocks do not move; struts are held at their middle; the surcharges act at every stage; the report says that such an analysis should not be relied on for an accurate deflection.
- **Saved data:** new fields `spr` ({ on, ka }), `lock` in a support, `ya` and `yp` in a layer. A project saved before opens with the springs off (`normalize`). **Other copies:** none.
- **How verified:** new `tests/engine/shoring-springs.test.mjs` (closed form, limit equilibrium, yielding by hand, the toe, the stages, the measured wall, the design); `node tests/engine/run.mjs shoring`; `node tests/smoke/shoring-walls.mjs`; 32 projects without the new fields give the same checks and worked steps as the version before.
