# Fix log — apps/cc-wind/ (Components and Cladding Wind)

A folder app (engineer request 2027-01-02: "Yes, use the Steel Bridge Design app as the basis for the UI, the app layout, and what features to add, etc.", for a new app on wind pressures on components and cladding, first of all architectural fins and sunshades; pressures only, no connections).
Its page is `apps/cc-wind/index.html`; `engine/` (no DOM), `report/`, `ui/`. Classic scripts, opens from `file://`.
Libraries (already used here, same versions): KaTeX 0.16.9; three.js r128 and OrbitControls 0.128.0, loaded when the 3D view is opened.
Tests: `node tests/engine/run.mjs cc-wind`; `node tests/smoke/cc-wind.mjs`.

## 2027-01-02 — [#2338](https://github.com/mlococo88/All-Structural/pull/2338) — [CALC] the app (new files)

### What it does
- **Components, as many as needed in one project:** fins and sunshades (upright or level, at any angle to the wall), walls, roofs of low slope, parapets, and "Other" with coefficients entered from any figure of Chapter 30 or from a test.
- **Velocity pressure** by height, with exposure, hills, ground elevation and internal pressure. **Zones** of the walls and the roof.
- **Pressures** at strength level and times 0.6 for allowable stress design, zone by zone, with every step worked and linked.
- **Screens, as the Steel Bridge app:** pressures column, input tabs (Project, Site, Building, Components, Factors), Summary, calculation tabs, Coefficients, 3D view, Report (print, PDF), Drawings (DXF, print), Nomenclature, Undo and Redo, saved projects, JSON files, GitHub sync.

### Governing provisions
| Item | ASCE 7-16 | ASCE 7-22 |
|---|---|---|
| Velocity pressure | Eq. 26.10-1, with K_d | Eq. 26.10-1, without K_d |
| K_z; K_zt; K_e | Table 26.10-1; Section 26.8; Table 26.9-1 | the same; K_z with z_g 3,280, 2,460, 1,935 ft and α 7.5, 9.8, 11.5 |
| Internal pressure | Table 26.13-1 | Table 26.13-1 |
| Walls and roofs, h up to 60 ft | Eq. 30.3-1, Figs. 30.3-1, 30.3-2A | Eq. 30.3-1, the same figures |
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
- **Parapet of 3 ft or more:** roof zone 3 as zone 2. For h up to 60 ft the positive coefficient of roof zones 2 and 3 is that of wall zones 4 and 5.

### Coefficients: what was found in print, and what was not
The figures of ASCE 7 could not be read here. The end values are in `engine/coef.js` and on the Coefficients tab. **Compare them with your copy.**

| Set | Found in print | Support |
|---|---|---|
| Walls, h up to 60 ft | all | Fanella's examples, read from the figure |
| Walls, h above 60 ft | all (equations) | [guide to ASCE 7-10](https://studylib.net/doc/27879214/wind-loads-guide-to-the-wind-load-provisions-of-asce-7-10) |
| Flat roof, h up to 60 ft, 10 ft² | all | [GAF guide](https://www.gaf.com/en-us/document-library/documents/installation-instructions-&-guides/guide__a_guide_to_using_asce_716.pdf) |
| Flat roof, 500 ft², zones 1, 2, 3 | −1.0, −1.4, −1.4, quoted for ASCE 7-22 | [windload.solutions](https://windload.solutions/components-cladding-wind-load-calculation-asce-7-pressure-analysis-building-design), as shown by a search, page not read |
| Flat roof, zone 1′ from 100 to 1,000 ft², −0.9 to −0.4 | **not the values** | [STRUCTURE](https://www.structuremag.org/article/roofs-of-major-logistic-centers/) says 40 % below ASCE 7-10 (−0.9) at 500 ft² and up to 60 % beyond; this line gives 39 % and 56 % |
| Roof, h above 60 ft | equations of the three zones | search results, not the pages themselves |
| Parapet of 3 ft on a building above 60 ft: zone 3 as zone 2 | **no** | from memory |
| ASCE 7-22 as ASCE 7-16 for these walls and roofs | indirectly | [STRUCTURE, October 2022](https://www.structuremag.org/article/asce-7-22-changes-to-component-and-cladding-wind-provisions/): the changes it lists are to gable and hip roofs and overhangs |

### Check cases, by hand (the project the app opens with: ASCE 7-16, V 115 mph, Exposure C, 120 × 80 ft, h 45 ft)
- **q_h:** K_h = 2.01(45/900)^(2/9.5) = 1.070. q_h = 0.00256(1.070)(0.85)(115²) = **30.8 psf**.
- **Fin,** 4 ft between brackets, 2 ft projection, 75° to the wall: A = 8 ft². Zone 5: 1.0 + 1.4 = 2.4. p = 30.8(2.4) = **73.9 psf** either way. Along the wall 73.9 sin 75° = **71.4**, square to it 73.9 cos 75° = **19.1 psf**. Zone 4: 2.1, **64.7 psf**.
- **Wall panel,** 10 × 4 ft: A = 40 ft². Zone 5: 0.9(−1.7532 + 0.3532 log 40) = −1.069. p = 30.8(−1.069 − 0.18) = **−38.4 psf**. Toward the wall 0.9(1.1766 − 0.1766 log 40) = 0.804, 30.8(0.804 + 0.18) = **30.3 psf**.
- **Zone 5:** a = least of 0.1(80) and 0.4(45) = **8.0 ft**.

### Checked against published examples (`tests/engine/cc-wind-published.test.mjs`)
| Example | Published | App |
|---|---|---|
| Fanella, Solutions Manual to Structural Loads (ASCE 7-16), Problem 5.2, wall of 133.3 ft² | 24.9, −27.4, −30.0 psf; a 14.4 ft | the same within 0.1 |
| The same, joist of a gable roof, coefficients entered | −17.3, −30.0, −50.3; 12.2, so 16 psf | the same within 0.1 |
| The same book, masonry wall of 75 ft², V 130 mph | 38.2, −41.9, −47.1 psf | within 0.5 (the book rounds the coefficients) |
| STRUCTURE, October 2022, ASCE 7-22, Exposure B, 897 ft elevation | q 15.8 psf | 15.8 psf |

### Saved data
New keys only: `ccwind.project.current`, `ccwind.project.unreadable`, `ccwind.projects.v1`, `ccwind.ui`, `ccwind.open`. File format `cc-wind.project`, version 1.

### Other copies
None. `ASCE7-16 Load Generator.html` works the wind on the main system and not Chapter 30; its constants for K_z, K_zt, K_e and the internal pressure are the same.
