# Fix log — apps/cc-wind/ (Components and Cladding Wind)

A folder app (engineer request 2027-01-02: "Yes, use the Steel Bridge Design app as the basis for the UI, the app layout, and what features to add, etc.", for a new app on wind pressures on components and cladding, first of all architectural fins and sunshades; pressures only, no connections).
Its page is `apps/cc-wind/index.html`; `engine/` (no DOM), `report/`, `ui/`. Classic scripts, opens from `file://`.
Libraries (already used here, same versions): KaTeX 0.16.9; three.js r128 and OrbitControls 0.128.0, loaded when the 3D view is opened.
Tests: `node tests/engine/run.mjs cc-wind`; `node tests/smoke/cc-wind.mjs`.

## 2027-01-02 — [#2338](https://github.com/mlococo88/All-Structural/pull/2338) — [CALC] the app (new files)

### What it does
- **Components, as many as needed in one project:** fins and sunshades (upright or level, at any angle to the wall), walls, flat, gable, hip and single-slope roofs, roof overhangs, attached canopies, parapets, and "Other" with coefficients entered from any figure of Chapter 30 or from a test.
- **Velocity pressure** by height, with exposure, hills, ground elevation and internal pressure. **Zones** of the walls and the roof.
- **Pressures** at strength level and times 0.6 for allowable stress design, zone by zone, with every step worked and linked.
- **Screens, as the Steel Bridge app:** pressures column, input tabs (Project, Site, Building, Components, Factors), Summary, calculation tabs, Coefficients, 3D view, Report (print, PDF), Drawings (DXF, print), Nomenclature, Undo and Redo, saved projects, JSON files, GitHub sync.

### Governing provisions
| Item | ASCE 7-16 | ASCE 7-22 |
|---|---|---|
| Velocity pressure | Eq. 26.10-1, with K_d | Eq. 26.10-1, without K_d |
| K_z; K_zt; K_e | Table 26.10-1; Section 26.8; Table 26.9-1 | the same; K_z with z_g 3,280, 2,460, 1,935 ft and α 7.5, 9.8, 11.5 |
| Internal pressure | Table 26.13-1 | Table 26.13-1 |
| Walls and flat roofs, h up to 60 ft | Eq. 30.3-1, Figs. 30.3-1, 30.3-2A | Eq. 30.3-1, the same figures |
| Gable roofs, 7° to 20°, 27°, 45° | Figs. 30.3-2B, 2C, 2D | Figs. 30.3-2B, 2C, 2D |
| Hip roofs, 7° to 20°, 27°, 45° | Figs. 30.3-2E, 2G, 2H | Figs. 30.3-2E, 2F, 2G |
| Roofs with one slope, 3° to 10° | Fig. 30.3-5A | Fig. 30.3-5A |
| Roof overhangs | Section 30.10, the same figures | Section 30.7 |
| Attached canopies, h up to 60 ft | Section 30.11, Figs. 30.11-1A, 1B | Section 30.9, Figs. 30.9-1A, 1B |
| Walls and roofs, h above 60 ft | Eq. 30.5-1, Fig. 30.5-1 | Eq. 30.4-1, Fig. 30.4-1 |
| Parapets | Eq. 30.8-1 | Eq. 30.6-1 |
| Least pressure 16 psf | Section 30.2.2 | Section 30.2.2 |
| Effective wind area | Section 26.2 | Section 26.2 |

### Decisions (each stated in the app, at the foot of its tab and in the report)
- **Fins and sunshades.** ASCE 7 has no coefficient for them. Net coefficient = positive wall coefficient on one face less the negative wall coefficient on the other, as load case B of a parapet; q at the mean roof height, or at the top of a fin above the roof; no 10 % reduction; both directions; the same for every angle, which only splits the pressure into parts along and square to the wall. The effective area is span times projection, without the L/3 rule, which would lower the pressure. A net coefficient can be entered instead, with its source.
- **Why this is on the safe side:** the peaks on the two faces do not occur together ([STRUCTURE, screen walls](https://www.structuremag.org/article/a-deep-dive-into-wind-loading-on-roof-mounted-screen-walls/), on parapets).
- **Vibration and fatigue of thin fins** are not worked, and the app says so.
- **The pressure governs by the worst zone** unless a zone is chosen.
- **Above 60 ft** the internal pressure uses q_h in both directions. The coefficients allowed between 60 ft and 90 ft in place of those of tall buildings are not used.
- **Steeper roofs.** A number printed at a bend of a curve is used, even where the line is drawn a little off it. ASCE 7-16 hip roofs: up to 20° the coefficient is interpolated between h/B 0.5 and 0.8, with B the smaller side; above 27° the ends of each curve are worked from the slope with the equations of Fig. 30.3-2H, and where that figure prints both 5 ft² and 9 − 0.135θ for zone 3, the larger area is used. ASCE 7-22 hip roofs from 27° to 45° are interpolated by the slope. Above 60 ft and above 10° the same figures are used, with q_h.
- **Overhangs.** ASCE 7-16: the net coefficient of the figure. ASCE 7-22 above 7°: the roof coefficient and the positive wall coefficient, added. The internal pressure is added to the upward pressure, which is on the safe side. Downward: the roof coefficient, no internal pressure.
- **Canopies.** q_h, no internal pressure. The curve of the band of h_c/h_e applies; the eave height is worked from h and the slope, or entered. The effective area is projection times width, without the L/3 rule.
- **Not built in, with a message that names the figure:** overhangs of ASCE 7-16 hip roofs of 7° to 20° and 27° to 45° (Figs. 30.3-2F, 2I) and of single-slope roofs above 3°; single slopes above 10° (Fig. 30.3-5B); canopies on buildings above 60 ft (ASCE 7-22 Figs. 30.9-2A, 2B).
- **Parapet of 3 ft or more:** roof zone 3 as zone 2. For h up to 60 ft the positive coefficient of roof zones 2 and 3 is that of wall zones 4 and 5.

### Coefficients: where they come from
The end values are in `engine/coef.js` and on the Coefficients tab. Chapters 26 and 30 of the standard were not at hand when the app was built, so the values rest on the sources below. **Compare them with your copy.**

| Set | Support |
|---|---|
| Walls, h up to 60 ft | Fanella's examples, read from the figure; the International Residential Code (IRC) of [2021](https://up.codes/viewer/connecticut/irc-2021/chapter/3/building-planning) and [2024](https://up.codes/viewer/mississippi/irc-2024/chapter/3/building-planning), within 0.005 |
| Walls, h above 60 ft | equations in a [guide to ASCE 7-10](https://studylib.net/doc/27879214/wind-loads-guide-to-the-wind-load-provisions-of-asce-7-10) |
| ASCE 7-16 flat, gable and hip roofs (Figs. 30.3-2A to 2E, 2G, 2H), and the overhangs of the flat and gable roofs and of the hip roof of 20° to 27° | the figures themselves, reprinted in a [product letter of 2023, pages 6 to 12](https://design.roof-tech.us/PDF/Stamped-PE-Letters/RT_MINI_II_7_16/RT_Mini_II_ASCE_7-16_AR.pdf); the IRC 2021 table |
| ASCE 7-22 gable and hip roofs | the IRC 2024 table, 72 values within 0.005; [STRUCTURE, October 2022](https://www.structuremag.org/article/asce-7-22-changes-to-component-and-cladding-wind-provisions/) |
| Roof with one slope, 3° to 10° | Fanella, Problem 5.8, areas of 33 and 1,200 ft² (ASCE 7-16) |
| Attached canopies, h up to 60 ft | read from the curves of Figs. 30.11-1A and 1B, reprinted in [slides of ASCE Northeast Texas](https://branches.asce.org/northeasttexas/sites/branches.asce.org.northeasttexas/files/ASCE7-16_PPT_2021.pdf), to about 0.02, and rounded to the larger side; an [example of Meca Enterprises](https://www.mecaenterprises.com/wind-load-on-a-canopy/) |
| Roof, h above 60 ft | equations of the three zones, from search results, not the pages themselves |
| Parapet of 3 ft on a building above 60 ft: zone 3 as zone 2 | **from memory, not found in print** |
| ASCE 7-22: walls, flat roofs, one slope, tall buildings and canopies as in ASCE 7-16 | walls and example values found; **the rest is taken from the lists of changes, which do not name them** |

**Where the app and the IRC 2021 table differ.** The table follows the lines as drawn, the app the printed numbers. Gable roof of 20° to 27°, toward the roof at 10 ft²: app 0.535 (the figure falls from 0.7 at 2 ft²), table 0.70. The same roof, zone 3r at 10 ft²: app −2.95, table −3.00. Hip roof of 45°, zones 2e, 2r and 3: the app has the larger suction, by up to 0.30 (zone 3 at 10 ft²: app −2.82, table −2.52). Everything else is within 0.035. The IRC 2024 table lets the suction on flat roofs reach its least value at 100 ft² and not at 500 ft². The app keeps the curve of the ASCE 7-16 figure in both editions, which gives the larger suction.

### Check cases, by hand (the project the app opens with: ASCE 7-16, V 115 mph, Exposure C, 120 × 80 ft, h 45 ft)
- **q_h:** K_h = 2.01(45/900)^(2/9.5) = 1.070. q_h = 0.00256(1.070)(0.85)(115²) = **30.8 psf**.
- **Fin,** 4 ft between brackets, 2 ft projection, 75° to the wall: A = 8 ft². Zone 5: 1.0 + 1.4 = 2.4. p = 30.8(2.4) = **73.9 psf** either way. Along the wall 73.9 sin 75° = **71.4**, square to it 73.9 cos 75° = **19.1 psf**. Zone 4: 2.1, **64.7 psf**.
- **Wall panel,** 10 × 4 ft: A = 40 ft². Zone 5: 0.9(−1.7532 + 0.3532 log 40) = −1.069. p = 30.8(−1.069 − 0.18) = **−38.4 psf**. Toward the wall 0.9(1.1766 − 0.1766 log 40) = 0.804, 30.8(0.804 + 0.18) = **30.3 psf**.
- **Zone 5:** a = least of 0.1(80) and 0.4(45) = **8.0 ft**.

The next four: ASCE 7-16, V 115 mph, Exposure C, 60 × 100 ft, h 30 ft, q_h = 28.3 psf.
- **Gable roof, 25°, 20 ft², zone 3r** (Fig. 30.3-2C: −3.6 up to 4 ft², −1.8 from 50 ft²): −3.6 + 1.8 log(20/4)/log(50/4) = −2.453. p = 28.3(−2.453 − 0.18) = **−74.4 psf**.
- **Hip roof, 35°, 20 ft², zone 3** (Fig. 30.3-2H): 1.25 − 0.108(35) = −2.53 up to 5 ft² (9 − 0.135(35) = 4.3 is less), −1.0 from 50 ft². −2.53 + 1.53 log(20/5)/log(50/5) = −1.609. p = 28.3(−1.609 − 0.18) = **−50.6 psf**.
- **Overhang of a flat roof, 10 ft², corner** (Fig. 30.3-2A): −3.2. p = 28.3(−3.2 − 0.18) = **−95.5 psf**.
- **Canopy, 30 ft², h_c 12 ft, gable roof of 20° with the ridge along the 100 ft side:** h_e = 30 − ½(30) tan 20° = 24.5 ft; h_c/h_e = 0.49, so the lowest band. Downward 0.9 − 0.25 log(30/10) = 0.781: 28.3(0.781) = **22.1 psf**. Upward −0.57 + 0.10 log(30/10) = −0.522: 28.3(−0.522) = −14.8, so **−16 psf**.

### Checked against published examples (`tests/engine/cc-wind-published.test.mjs`)
| Example | Published | App |
|---|---|---|
| Fanella, Solutions Manual to Structural Loads (ASCE 7-16), Problem 5.2, wall of 133.3 ft² | 24.9, −27.4, −30.0 psf; a 14.4 ft | the same within 0.1 |
| The same, joist of a gable roof, coefficients entered | −17.3, −30.0, −50.3; 12.2, so 16 psf | the same within 0.1 |
| The same joist, 456.3 ft², worked by the app | the same | within 0.1 |
| The same book, Problem 5.8, roof with one slope of 5°: joists of 1,200 ft² | −47.5, −51.2, −62.3, −66.0 psf | within 0.1 |
| The same roof, deck of 33.3 ft² | −1.10, −1.25, −1.55, −1.50, −2.10 | within 0.025 (the book reads to 0.05) |
| IRC 2024, gable and hip roofs, 18 zones at 10, 20, 50 and 100 ft² | 72 pressures | within 0.005 on the coefficient |
| IRC 2021, gable and hip roofs, 30 zones at the same areas | 120 pressures | within 0.035, but for the differences listed above |
| STRUCTURE, October 2022, hip roof of 35°, zone 3, 20 ft² | −1.82 (ASCE 7-22) | −1.82 |
| Meca Enterprises, canopy of 50 ft² | +0.725, −0.710; upper −0.82, lower −0.695 | +0.725, −0.719; −0.840, −0.695 |
| The same book, masonry wall of 75 ft², V 130 mph | 38.2, −41.9, −47.1 psf | within 0.5 (the book rounds the coefficients) |
| STRUCTURE, October 2022, ASCE 7-22, Exposure B, 897 ft elevation | q 15.8 psf | 15.8 psf |

### Saved data
New keys only: `ccwind.project.current`, `ccwind.project.unreadable`, `ccwind.projects.v1`, `ccwind.ui`, `ccwind.open`. File format `cc-wind.project`, version 1.

### Other copies
None. `ASCE7-16 Load Generator.html` works the wind on the main system and not Chapter 30; its constants for K_z, K_zt, K_e and the internal pressure are the same.
