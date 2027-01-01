# Fix log — apps/concrete-column/ (Concrete Column Design)

A folder app (engineer request 2027-01-01: "How about a new app. Concrete columns per aci and aashto. Use the steel bridge app as a go by for formatting and ui design", and "Look at commercial software to see what features they have. And check result of the appp against published examples").
Its page is `apps/concrete-column/index.html`; `engine/` (no DOM), `report/`, `ui/`. Classic scripts, opens from `file://`.
Libraries (already used here, same versions): KaTeX 0.16.9; three.js r128 and OrbitControls 0.128.0, loaded when the 3D view is opened.
Tests: `node tests/engine/run.mjs concrete-column`; `node tests/smoke/concrete-column.mjs`.

## 2027-01-01 — [#PRNUM](https://github.com/mlococo88/All-Structural/pull/PRNUM) — [CALC] the app (new files)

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
