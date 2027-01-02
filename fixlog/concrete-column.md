# Fix log — apps/concrete-column/ (Concrete Column Design)

A folder app (engineer request 2027-01-01: "How about a new app. Concrete columns per aci and aashto. Use the steel bridge app as a go by for formatting and ui design", and "Look at commercial software to see what features they have. And check result of the appp against published examples").
Its page is `apps/concrete-column/index.html`; `engine/` (no DOM), `report/`, `ui/`. Classic scripts, opens from `file://`.
Libraries (already used here, same versions): KaTeX 0.16.9; three.js r128 and OrbitControls 0.128.0, loaded when the 3D view is opened.
Tests: `node tests/engine/run.mjs concrete-column`; `node tests/smoke/concrete-column.mjs`.

## 2027-01-02 — [#2339](https://github.com/mlococo88/All-Structural/pull/2339) — the reinforcement drawn to scale in the drawings, the figures and the 3D view   [display, and the tie lengths in the quantities; no design result changes]

**Ask:** "Make improvements to the rebar in the drawings and graphics, u want them drawn to scale and as realistic as possible" (engineer, 2027-01-02).

### Problem
- Ties were single lines with square corners. Vertical bars were lines in the elevation. Hooks, bends, laps and the ends of the bars in the members above and below were not drawn.
- The tie lengths in the quantities left out the bends (rectangular ties), or the lap and the hooks (round ties).

### Where and what
- **`engine/rebar.js` (new, `window.CCRebar`):** one source for the true shape of every bar and tie. `set(r)` one set of ties, `bars(r)` the vertical bars, `helix(r)` the spiral, `levels(r)` and `outer(r)` the heights of the ties, `stub(r)` the concrete drawn above and below. Each path is the centerline of a bar, with its length `L`. `index.html` loads it before `engine/drawings.js`.
- **`engine/drawings.js`:** `strip`, `leg` and `cut` draw a bar from the side, a level tie and a cut bar, filled and outlined at their diameters. `section` and `elevation` use them from far to near, so that nearer steel hides what is behind it. New layer `CC-REBAR-FILL`; in the preview the lines of the bars and ties are 0.35 times as wide. `figState` shows the outer tie, and the bars at their diameters. `held`, `ended`, `pitch`, `levels` and `height` moved to `rebar.js`, unchanged.
- **Labels of the elevation:** each tie spacing now points at a tie with that spacing. The spacing over a lap or at mechanical splices has its own label. `leads` keeps the labels clear of each other and swaps two whose leaders would cross.
- **`ui/view3d.js`, `column(r)`:** tubes along the same paths, with ribs (a texture drawn on a canvas, no file). Epoxy-coated bars are green. The blocks at the ends are as large as the bars need.
- **`shared/dxf.js`:** two options, see `fixlog/shared-dxf.md`.
- **`engine/notes.js` `drawings`, `report/builders.js` part `rf`:** how the bars are drawn, on the Drawings tab and in the report.

### Governing provisions (for the shapes only; no check uses them)
| Item | ACI 318-19 | AASHTO LRFD 10th Ed. |
|---|---|---|
| Hooks of the vertical bars | Table 25.3.1 | Art. 5.10.2 |
| Hooks of the ties | Table 25.3.2 | Art. 5.10.2 |
| Crossties turned end for end | 25.3.5 | — |
| Round ties: lap of 6 in, hooks around bars | 25.7.2.4 | — |
| Spiral: 1.5 extra turns at each end | 25.7.3.4 | — |
| Offset bends at a lap, 1 in 6 | 10.7.4.1 | — |

### Before and after: lengths of the ties in the quantities
| Project | Mark | Before (in) | After (in) |
|---|---|---|---|
| As the app opens (24 × 24 in, #4 ties, cover 1.5 in) | T1, outer tie | 2(20.5 + 20.5) + 2(3) = 88.00 | **89.78** |
| | T2 and T3, crossties | 20.5 + 2(3) = 26.50 | **28.91** |
| | All the steel | 755 lb | **766 lb** |
| Round, 36 in | T1, round tie | 102.10, without the lap | **122.50**, with its lap and hooks |
| Round, spiral at 3 in | S1 | 5,720 | **5,950**, with the end turns |

### Decisions (each stated in the app, on the Drawings tab and in the report)
- **Corner bars:** the calculations place them against both legs of the tie. The bend of the tie is wider than the bar, so the drawings show them (1.0 − 0.564)(1 − 1/√2) = 0.13 in closer to the middle each way (#9 in a #4 tie). The calculations are not changed.
- **Laps:** the upper bar starts against the inside of the lower one and is bent back into line at 1 in 6. The ties near those bends must hold 1.5 times the outward force (ACI 318-19 10.7.6.4). That is not worked.
- **Hooks in the member below** turn outward, or toward the middle of the column where the seismic rules are those of a special moment frame. Hooks in the member above turn inward. Hooks that would meet are turned a little or set deeper.
- **Members above and below** are drawn only as large as the ends of the bars need.

### Check case, by hand (24 × 24 in, cover 1.5 in, #4 ties, #9 bars)
- Side of the tie along its centerline: 24 − 3 − 0.5 = 20.5 in. Inside diameter of the bend 4d_b = 2 in, so 1.25 in to the centerline.
- **Outer tie:** 4(20.5 − 2.5) + 3(1.25)(π/2) + 2[1.25(3π/4) + 3] = 72.00 + 5.89 + 11.89 = **89.78 in**.
- **Crosstie:** (20.5 − 2.5) + [1.25(π/2) + 3] + [1.25(3π/4) + 3] = 18.00 + 4.96 + 5.95 = **28.91 in**.
- **Round tie:** 2π(16.25) = 102.10; lap to the next bar 102.10/12 = 8.51 (6 in or more); hooks 11.89: **122.50 in**.
- **Spiral:** three end turns 3(102.10) = 306; between them 165.7/3 = 55.2 turns of √(102.10² + 3²) = 102.15 in: 5,642. Together 5,948, drawn in steps of 7.5°: **5,950 in**.

### How verified
- Every step and every check of 36 kinds of project through the engine of `main` and this one: 2,898 steps and 718 checks, all the same.
- `tests/engine/concrete-column-app.test.mjs`, "the bars and ties are drawn true to size": the lengths above, the bends, the cover, no bar or tie running through another, the ends inside the concrete, each spacing label at a tie with that spacing, and no two leaders crossing, for all 36.
- `tests/smoke/concrete-column.mjs`: ribbed bars in the 3D view. The 225 choices now run from the four starts side by side, with a pause after each. In one piece the page grew to 3 to 4 GB and the test took minutes, also with the old drawings. The choices and what is checked after each are the same.

### Saved data
None changed.

## 2027-01-01 — [#2337](https://github.com/mlococo88/All-Structural/pull/2337) — [CALC] all the seismic rules for the column, splices and anchorage

**Ask:** "Lets make sure we include all the seismic detailing requirements" (engineer, 2027-01-01).

### What was missing, and is now worked
Before, the app had one seismic switch: special moment frame (ACI), or Zones 2 to 4 (AASHTO). It checked dimensions, steel ratio, spacing and confinement, and took the design shears as entered.

| Rule | ACI 318-19 | AASHTO LRFD 10th Ed. |
|---|---|---|
| Systems to choose | ordinary (18.3), intermediate (18.4) and special (18.7) moment frames, columns outside the seismic system (18.14.3) | Zone 1 with S_D1 0.10 to 0.15 (5.11.2), Zone 2 (5.11.3), Zones 3 and 4 (5.11.4) |
| Design shear from the moments at the ends | 18.3.3, 18.4.3.1 (M_n), 18.7.6.1 (M_pr with 1.25f_y) | 3.10.9.4.3 (1.3M_n) |
| Strong column and weak beam | 18.7.3.2 | — |
| Second-order effect of the displacement | — | 4.7.4.5 |
| Materials | 18.2.5, 18.2.6, 20.2.2.4 | 5.4.3.3; ties no stronger than the bars, 5.11.4.1.4 |
| Splitting along the bars | 18.7.4.3 | — |
| Lap splices and their place | 18.7.4.4, 25.5 | 5.11.4.1.6, 5.10.8.4 |
| Ends of the bars in the joint and the footing | 18.8.2.2, 18.8.5, 18.13.2, 25.4 | 5.11.4.3 (1.25 times), 5.10.8.2 |
| Depth of the joint for the beam bars and the beams | 18.8.2.3 | — |
| Under a discontinued wall | 18.4.3.6, 18.7.5.6 | — |
| Cover over 4 in | 18.7.5.7 | — |
| Construction joint | — | 5.11.4.4 |
| Wall-type pier (height under 2.5 times the width) | — | 5.11.4.2 |
| Hooks, crossties, ties into the joint and the footing, splices staggered | general notes of the drawings | general notes of the drawings |

Where: new `engine/seismic.js` (the rules, the end moments, and `list()`: every clause with its status) and `engine/develop.js` (development, laps, anchorage); `engine/shear.js` takes the end shears as added loads; new Seismic input tab and Seismic output tab, the first card of which lists every clause; splices and ends of the bars on the Section and Reinforcement tabs; the lap on the elevation, in the quantities and in the 3D view.

### Before and after
- **No seismic rules chosen:** no result changes. 17 kinds of project were run through the old and the new engine: every step and every check has the same value.
- **Seismic rules chosen:** the shear is now that of the end moments, unless "As entered on the Loads tab" is chosen. In the project the app opens with, as a special moment frame: V_u 29 → **147.6 kip**, shear ratio 0.18 → **0.94**, in the end regions 0.11 → **0.56**. The ties at 10 in between the end regions then need 9.67 in (d/2): ratio **1.03**.

### Decisions (each stated in the app, on the Seismic, Shear or Reinforcement tab and in the report)
- **End moments:** hinges at the ends held against rotation, in double curvature, about one axis at a time, at the axial load (between the least and the largest with earthquake) that gives the most moment. V_c has the least axial load.
- **Beams that limit the moment (18.7.6.1.1):** entered as the most they can deliver to each end. 0 is no limit.
- **Zone 2:** the hinging shear, as in Zones 3 and 4. Article 3.10.9.3 allows the elastic shears: enter them and choose "As entered".
- **Extreme events other than earthquake** (collision, ice, flood) have their own choice on the Loads tab, "Extreme Event, other". The shears of hinging replace the shears of Extreme Event I only. Before, there was one choice for all of them. Check: a collision of 600 kip beside the earthquake governs the shear; entered as Extreme Event I it gives way to the hinging.
- **AASHTO axial load at hinging:** that of the loads with earthquake. The change from the overturning of the bent is not worked.
- **AASHTO confinement:** the larger of the two equations; the code asks for either.
- **Ties in shear:** f_yt up to 60 ksi. ACI 318-19 allows 80 ksi in special moment frames.
- **Laps:** in tension, Class B, every bar at one level. Compression laps are not worked.
- **Ends of the bars:** no ties counted in the member above or below, its concrete as strong as the column's, and the compression length as well as the tension length. In intermediate frames the general hook of Chapter 25 is used, longer than that of 18.8.5.
- **Not worked:** the shear strength of the joints (18.8.4; 5.11.4.3), because it needs the beams or the cap; the AASHTO Guide Specifications (displacement method).

### Check cases, by hand (the project the app opens with: 24 × 24 in, f'c 5 ksi, 12 #9 Grade 60, #4 ties with 4 legs, 14 ft clear)
- **Design shear, special moment frame:** with 75 ksi the strength peaks at P = 850 kip. c = 11.35 in, a = 0.80c = 9.08 in, C_c = 0.85(5)(24)(9.08) = 926.1 kip at 12 − 4.54 = 7.46 in. The bars add 5,489 kip-in. M_pr = (926.1(7.46) + 5,489)/12 = **1,033 kip-ft**. V_e = 2(1,033.1)/14 = **147.6 kip**.
- **Strong column:** ΣM_nb = 400 kip-ft. M_nc at 380 kip = (578.3(9.17) + 4,441)/12 = 811.8 kip-ft. 1.2(400)/(2 × 811.8) = **0.30**.
- **Splitting:** ties at 10 in: K_tr = 40(0.20)/10 = 0.80 in. (2.564 + 0.80)/1.128 = 2.98, so 2.5. ℓ_d = (3/40)(60,000)/(70.7 × 2.5) × 1.128 = **28.7 in**. 1.25(28.7)/84 = **0.43**.
- **Lap:** 1.3(28.7) = **37.3 in**, against half of the height, 84 in: **0.44**.
- **Hook:** ℓ_dh = 60,000(1.6)(0.933)/(55 × 70.7) × 1.128^1.5 = **27.6 in**; in a joint 60,000(1.128)/(65 × 70.7) = **14.7 in**; in compression 0.0003(60,000)(1.128) = **20.3 in**.
- **Discontinued wall:** P_E = 400 kip against 0.1(576)(5) = 288 kip: **1.39**, ties at the end spacing over the whole height.
- **Gravity column**, P_u = 1,500 kip against 0.35(3,117) = 1,091 kip: half of 0.643 in² = **0.321 in²**.
- **AASHTO Zones 3 and 4**, cover 2 in, P_u 380 kip: M_n = 787.0 kip-ft. 1.3M_n = 1,023 kip-ft. V = 2(1,023.1)/14 = **146.2 kip**. Δ = 3 in: 380(3)/12/(0.25 × 0.9 × 787.0) = **0.54**. Construction joint: 0.9(12 × 60 + 0.75 × 380) = **904.5 kip**.
- **Wall-type pier** 96 × 24 in, 14 ft: 168/96 = 1.75. ρ_h = 4(0.20)/(24 × 10) = **0.0033**. V_r = (0.063√5 + 0.00333 × 60)(0.9)bd = 0.307bd.

### How verified
- The end moments and M_nc against a separate strip calculation in the test: within 0.3 %.
- ℓ_d, ℓ_dh and ℓ_dc of both codes against the Rebar Development code of Concrete Beam Capacity: 240 cases, the same.
- AASHTO rules against the [FHWA seismic design manual, FHWA-NHI-15-004](https://www.fhwa.dot.gov/bridge/seismic/nhi130093.pdf), Chapter 8: φ = 0.9, overstrength 1.3, P-Δ limit, end regions, V_c, either of two equations for ρ_s, no laps outside the lowest zone, pier limit 2.5.
- **Not checked against the printed text:** ACI 318-19 Chapter 18. Its rules were written from knowledge of the code and compared with what secondary sources quote. Check the clauses against your copy (pending log).
- Tests: `node tests/engine/run.mjs concrete-column` (23 in the app file, with 36 kinds of project; 14 published), `node tests/smoke/concrete-column.mjs` (225 choices).
- `shared/aashto-hook.js` is used and not changed.

### Saved data
New fields in the same format, with defaults: `seis.vk, ok, disc, pe, om, nt, nb, x, y`, more values of `seis.aci` and `seis.aashto`, and `join`; loads may have `ls: 'ex2'`. A project saved before opens with no splices, hooked ends and the shear from the end moments.

## 2027-01-01 — [#2336](https://github.com/mlococo88/All-Structural/pull/2336) — [CALC] the app (new files)

### What it does
- **Code:** ACI 318-19 or AASHTO LRFD 10th Ed. (2024), one switch.
- **Section:** rectangular or round, with ties or a spiral, and its bars.
- **Loads:** factored loads, one row each (they can be pasted from a spreadsheet), or load cases that the app combines.
- **Slenderness:** moment magnification, braced or free to sway, for each axis. K is entered, or worked from the stiffness ratios ψ.
- **Axial load and bending:** about both axes on the real section, with interaction diagrams, the M_x–M_y contour and control points.
- **Shear**, **ties and spirals**, **seismic detailing** (ACI special moment frames; AASHTO Seismic Zones 2 to 4), **crack control** (AASHTO Service I).
- **Find sizes that pass:** section, bars and ties, through the whole design. The changes are shown before they are made.
- **3D view** of the column and of the strength surface, **Drawings** (DXF, print), **Report**, **Nomenclature**, GitHub sync.

### Governing provisions
| Item | ACI 318-19 | AASHTO LRFD 10th Ed. (2024) |
|---|---|---|
| Combinations | Table 5.3.1, Sec. 5.3.3 | Tables 3.4.1-1, 3.4.1-2 |
| Strength factors | Tables 21.2.1, 21.2.2 | Arts. 5.5.4.2, 5.11.4.1.2 |
| Axial load with bending | Secs. 22.2, 22.4 | Arts. 5.6.2, 5.6.4.4, 5.6.4.5 |
| Slenderness | Secs. 6.2.5, 6.6.4 | Arts. 4.5.3.2.2b, 5.6.4.3, 4.6.2.5 |
| Shear | Secs. 22.5, 10.6.2, 10.7.6.5 | Arts. 5.7.2.5, 5.7.2.6, 5.7.2.8, 5.7.3.3, 5.7.3.4.2, 5.7.3.5 |
| Bars, ties, spirals | Secs. 10.6.1, 10.7, 25.2, 25.7 | Arts. 5.6.4.2, 5.6.4.6, 5.10.3, 5.10.4 |
| Seismic | Secs. 18.7.2, 18.7.4, 18.7.5, 18.7.6 | Arts. 5.11.3, 5.11.4.1 |
| Cracks | — | Art. 5.6.7 |

### Decisions (each stated in the app, on the tab it applies to and in the report)
- **Ratio for bending:** the moment over the strength at the same axial load. Where the curve gives several strengths, the smallest is used.
- **Two axes:** the neutral axis is turned on the real section until the strength has the direction of the moment. The approximate equations are shown to compare, not as a check.
- **Round section:** the two moments are combined into one. The bars are turned two ways, and the smaller strength is used.
- **Concrete behind the bars** in the stress block is taken off.
- **Yield strain:** f_y/E_s, also for Grade 60 (ACI allows 0.002).
- **AASHTO Extreme Event:** one factor of 0.9 for the whole curve. It is an input; 1.0 can be entered for collision, ice or the check flood.
- **Moments at the two ends:** where no axis needs magnifying, each end is checked with its own pair of moments. Where one does, the largest about both axes are taken together.
- **Stiffness for buckling:** the larger of the two equations of each code.
- **ACI least moment M_2,min:** about one axis at a time, and only where the moments are magnified.
- **Sidesway:** the sums over the frame are entered as multiples of this column. The shears are not magnified.
- **AASHTO shear:** the general procedure with the design moment of the same load. Both legs of a hoop count.
- **Extra tension from shear (Art. 5.7.3.5):** not added at the ends of a column, where the load or the support presses on the compression face.
- **ACI special moment frame:** the earthquake shear is taken as more than half of the total.
- **AASHTO Zones 3 and 4, rectangular ties:** the larger of the two equations for the confinement steel.
- **Crack control:** checked wherever a bar is in tension, also below 80 % of the cracking stress.
- **Load combinations not worked:** listed in the app, with the other things it does not cover.

### Saved data (new keys only)
`concretecolumn.project.current`, `concretecolumn.project.unreadable`, `concretecolumn.projects.v1`, `concretecolumn.open`, `concretecolumn.ui`. File format `concrete-column.project`, version 1.

### Check case, by hand (the project the app opens with, ACI)
24 × 24 in, f'c 5 ksi, 12 #9 Grade 60, #4 ties at 10 in with 4 legs each way, cover 1.5 in, clear height 14 ft, braced.
- **Axial strength:** P_0 = 0.85(5)(576 − 12) + 12(60) = **3,117 kip**. φP_n,max = 0.65(0.80)(3,117) = **1,621 kip**. 850/1,621 = **0.52**.
- **Slenderness:** r = 0.30(24) = 7.2 in. Kℓ_u/r = 14(12)/7.2 = **23.3**. The limit for 1.2D + 1.6L is 34 − 12(90/110) = **24.2**, so no moment is magnified.
- **Bending**, P_u = 700 kip, M_u = √(240² + 30²) = **241.9 kip-ft**. φM_n = 606.6 kip-ft. Ratio **0.40**.
- **Shear**, P_u = 380 kip, V_u = 29 kip: d = 19.34 in (mean of the bars in the tension half). N_u/(6A_g) = 380,000/3,456 = 110 psi. V_c = (2√5,000 + 110)(24)(19.34)/1,000 = **116.7 kip**. V_s = 0.80(60)(19.34)/10 = **92.8 kip**. φV_n = 0.75(209.5) = **157.1 kip**. 29/157.1 = **0.18**.

More hand checks, in `tests/engine/concrete-column-app.test.mjs`:
- **Braced and slender** (ℓ_u 24 ft): Kℓ_u/r = 40. P_c = 3,315 kip. C_m = 0.927. δ = 1.41. M_c = 155.0 kip-ft.
- **Free to sway** (K 2, 14 ft, 700 kip): P_c = 3,897 kip. δ_s = 1.315. M_2 = 313 kip-ft.
- **Special moment frame:** A_sh needed 0.643 in², 0.80 in² given.
- **AASHTO shear** (P_u 50 kip, M_u 250 kip-ft, V_u 40 kip): V_r = 185.7 kip.

### Published examples and other programs (tests/engine/concrete-column-published.test.mjs)
| Source | Result |
|---|---|
| FHWA LRFD design example, prestressed bridge, Step 7.2.3: 42 in round, 16 #8 | 14 points of the interaction curve within 0.07 %. Kℓ_u/r 43.2 and 24.7, P_e 8,490 and 22,917 kip, δ 1.20 and 1.07, M 1,004 kip-ft: the same |
| FHWA LRFD design example, steel bridge, Step 8.9: 186 × 54 in, 76 #10 | M_rx 10,454 (10,440 printed), M_ry 36,244 (36,113 printed) kip-ft. Linear equation 0.44, P_e 81,701 kip, δ_s 1.04: the same. V_c 914 kip with β = 2.0: the same |
| Caltrans Bridge Design Practice 5.7 (2022), Sec. 5.7.10: 72 in round, 36 #11 | P_0 14,768 kip at 1 % of steel (14,716 printed). d_e 56.3 in, d_v 50.7 in, V_c 437.7 kip with β = 2.0, V_s 400.5 kip for one leg at 45°, the upper limit 3,285 kip: the same |
| StructurePoint, tied column 16 × 16 in, 8 #9 (ACI 318-19) | the 8 control points of spColumn: the same to the last digit printed |
| StructurePoint, spiral column 20 in round, 8 #10 (ACI 318-19) | φP_o, φP_n,max, tension and 4 points between: the same |
| StructurePoint, bending about both axes (ACI 318-19): 16 in round, 16 × 20 in, 16 × 16 in | φP_n, φM_nx, φM_ny within 0.1 %. The neutral axis found by the app: 12.64 in, as spColumn |
| StructurePoint, column free to sway, 22 × 22 in, nine load combinations (ACI 318-19) | φM_n of spColumn for all nine. δ_s 1.19 to 1.28, M_2, and the ratio to the first-order moment: the same |
| StructurePoint, braced column 17 × 17 in, and K of three frames (ACI 318-19) | I_se 360 in⁴, Kℓ_u/r 23.45, M_c 105 kip-ft; K 0.959, 1.693, 0.690, 1.527, 1.614, 1.282, 1.154: the same |
| concreteproperties 0.8.0 (open-source program) | bending about both axes, 11 points on three sections: within 0.21 % |
| A separate fibre solution | cracked elastic section, 5 points: the same |
| Drilled Shaft Design | round section: within 1 % |

Differences from the printed examples:
- **Step 7.2.3** keeps one bar at the edge. The app also tries a gap at the edge and takes the smaller strength, 0.32 % lower at one point.
- **Step 8.9** uses r = √(I/A). The app uses 0.30h (Art. C5.6.4.3).
- **Shear in Step 8.9 and Caltrans:** the examples take β = 2.0 and θ = 45°. The app works them from the strain. Caltrans also counts one leg of the hoop; the app counts two.
- **StructurePoint, sway:** the app takes the larger stiffness of Eqs. 6.6.4.4.4(a) and (b), here (a), so it is compared with the results the example prints for (a). spColumn itself uses (b), which gives larger moments here: 173 against 162 kip-ft in combination 4, and 1.47 against the limit 1.40 in combination 5.
- **StructurePoint, least moment:** where M_2,min governs, the example takes C_m from the end moments (91.5 kip-ft in combination 1). The app takes C_m = 1.0 (99.8 kip-ft). Section 6.6.4.5.4 allows both.
- **Spiral column:** pure bending 288.1 kip-ft with a bar at the edge; the app gives 283.7, with a gap at the edge.

Sources: [FHWA 7.2.3](https://www.fhwa.dot.gov/bridge/lrfd/pscus72.cfm), [FHWA 8.9](https://www.fhwa.dot.gov/bridge/lrfd/us_ds8.cfm), [Caltrans 5.7](https://dot.ca.gov/-/media/dot-media/programs/engineering/documents/bridge-design-practices/202210bdpchapter57concretecolumna11y.pdf), [StructurePoint design examples](https://structurepoint.org/publication/design-examples.asp).

### How verified
Engine tests (18 in the app file, with 22 kinds of project through the whole design, the report and the drawings; 14 against published results and other programs). Browser test: every tab, choice and link, saving, the DXF file, the 3D view, 390 px. Not yet checked in CAD, or by the engineer on a design of their own (pending log).
