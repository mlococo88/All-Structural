# Fix log — apps/steel-connection/ (Steel Connection Design)

A folder app (engineer request 2026-12-31: an app like RAM Connection or RISAConnection, laid out like the Steel Bridge app): beam shear and beam moment
connections to steel columns and girders. Classic scripts, opens from `file://`. Libraries (already used here, same versions): KaTeX 0.16.9 (cdnjs);
three.js r128 (cdnjs) and OrbitControls 0.128.0 (jsDelivr), loaded when the 3D view is first opened.
Tests: `node tests/engine/run.mjs steelconn`; `node tests/smoke/steel-connection.mjs`.

## 2026-12-31 — PR #2313: https://github.com/mlococo88/All-Structural/pull/2313 — [CALC] the app (new files)
**Engineer decisions (2026-12-31):** beam shear and beam moment connections first; AISC 360-16 and the 15th Ed. Manual; LRFD or ASD, one setting per
project; a table of load combinations per connection, pasted from Excel or typed.

### What it does
- **Shear:** single plate (conventional and extended), double angles (each leg bolted or welded), shear end plate; to a column flange, a column web or a girder web; copes.
- **Moment, to a column flange:** flanges welded directly, bolted flange plates, four-bolt extended end plate; column flange, web, panel zone, stiffeners and doubler plate.
- Every load row is checked; each check shows the row that governs. **Find sizes that pass**, **3D view**, **Drawings** (DXF, print), **Report**, GitHub sync.

### Where (all new)
- `engine/`: `model.js` (project, defaults, file, pasted loads), `groups.js` (bolt and weld groups, instantaneous center and elastic), `checks.js` (common limit
  states), `shear.js`, `column.js`, `moment.js`, `run.js` (all checks, sizes, worked dimensions), `notes.js` (the assumptions, by tab), `parts.js` (solids for
  the 3D view and drawings), `drawings.js` (sheets).
- `report/builders.js`: the cards of every tab and of the Report, one definition. `ui/`: `app.js`, `project.js`, `inputs.js`, `size.js`, `dash.js`, `outputs.js`, `report.js`, `drawings.js`, `view3d.js`.

### Governing provisions
| Item | Provision |
|---|---|
| Bolts: shear, tension, both together, bearing, tearout, slip | AISC 360-16 Sections J3.6 to J3.10, Tables J3.2, J3.3, J3.4 |
| Bolt and weld groups under eccentric load | AISC Manual 15th Ed. Parts 7 and 8 (instantaneous center of rotation) |
| Fillet welds, base metal | Sections J2.2b, J2.4, J4.2; Tables J2.4, J2.5 |
| Yielding, rupture, block shear, plate in compression | Sections J4.1 to J4.4 |
| Single plate | Manual Part 10: conventional limits (Table 10-9), extended method, largest plate thickness, lateral-torsional buckling |
| Double angles, shear end plate | Manual Part 10; prying: Part 9 |
| Coped beams | Manual Part 9; Section F11 with copes at both flanges |
| Axial force with shear | Manual Part 12 interaction; support web by yield lines, Part 9 |
| Bolted flange plates, directly welded flanges | Manual Part 12; Sections J4, F13.1 |
| Extended end plate | AISC Design Guides 4 and 16 (yield lines, no prying at 1.11 times the strength needed) |
| Column | Section J10: flange bending J10.1, web yielding J10.2, crippling J10.3, buckling J10.5, panel zone J10.6, stiffeners J10.8, doublers J10.9 |

### Assumptions
Stated in the app on each tab and in the Report (`engine/notes.js`). The main choices made here:
- **Double angles welded to the support:** the elastic strength is used, not the greater instantaneous-center value of the v16.0 example (check case 3).
- **Single plate, conventional:** the eccentricity is a/2, or a with an axial force. **Extended:** each bolt keeps its own strength and direction, and the group stops at the first bolt that reaches its limit.
- **Moment connections:** the flanges carry the whole moment and half of the axial force each; the web connection carries the shear.
- **Panel zone:** |M1/dm1 − M2/dm2| + |N|/2, less the column shear entered.

### Saved data (new keys only)
`stconn.project.current`, `stconn.projects.v1`, `stconn.open`, `stconn.ui`, `stconn.project.unreadable`. File format `steel-connection.project`, version 1.

### Check cases (by hand)
**1. Single plate, LRFD** (the app's first connection; Example A-17A). W16X50 to W14X90, V_u = 49.6 kip; PL 1/4 x 11 1/2, F_y 50, F_u 65; four 3/4 in A325-N, a = 3 in.
1. Shear yielding: 1.00(0.60)(50)(11.5)(0.25) = **86.25 kip**. Ratio 0.58.
2. Shear rupture: A_nv = (11.5 − 4(0.875))(0.25) = 2.00 in²; 0.75(0.60)(65)(2.00) = **58.5 kip**. Ratio **0.85**.
3. Block shear: A_gv = 2.563, A_nv = 1.797, A_nt = 0.266 in²; R_n = 39(1.797) + 65(0.266) = 87.3 kip (upper limit 94.1); 0.75 R_n = **65.5 kip**. Ratio 0.76.

**2. Directly welded flanges, LRFD** (the app's default). W18X50 to W14X99, M_u = 230 kip-ft, V_u = 42 kip.
1. d_m = 18.0 − 0.570 = 17.43 in; P_fu = 230(12)/17.43 = **158.3 kip**.
2. Beam flange: 0.90(50)(7.50)(0.570) = **192.4 kip**, 0.82. Column flange bending: 0.90(6.25)(50)(0.780)² = **171.1 kip**, **0.93**.
3. Web yielding: 50(0.485)(5(1.38) + 0.570) = **181.1 kip**, 0.87. Panel zone: 0.90(0.60)(50)(14.2)(0.485) = **185.9 kip**, 0.85.

**3. Double angles welded to the support** (Example A-2A). l = 23.5 in, leg e = 4 in, 5/16 in weld (D = 5).
R_n = 2(23.5)(0.60)(70)(0.707)(5/16) / √(1 + 12.96(4)²/(23.5)²) = 436.2/1.173 = 371.9 kip. LRFD **278.9 kip**, ASD **185.9 kip**. The v16.0 example gives 318 and 212.

**4. Extended end plate bolts, LRFD** (the app's default). M_u = 180 kip-ft; P_fu = 123.9 kip; h_0 = 19.46 in, h_1 = 15.39 in; 7/8 in A325, P_t = 54.1 kip.
φM_n = 0.75(2)(54.1)(19.46 + 15.39) = **2830 kip-in**, against 123.9(17.43) = 2160. Ratio **0.76**.

### Published examples (`tests/engine/steelconn.test.mjs`), LRFD and ASD
| AISC Design Examples v16.0 | What is compared |
|---|---|
| A-1A, A-1B, A-2A | double angles, bolted, with an axial force, welded to the support |
| A-4, A-5 to A-8 | coped beams, angles welded to the beam |
| A-11A, A-11B | shear end plate |
| A-17A, A-17B, A-19A, A-19B | single plate, conventional and extended, with and without an axial force |
| A-24 to A-27 | bolt and weld groups |
| B-1, J.7 | bolted flange plates; web yielding and crippling |

The strengths compared agree within about 1.5 % (a few read from charts or rounded coefficients within 3 %). Those examples follow AISC 360-22; these limit states have the same equations in 360-16.

### How verified
- `node tests/engine/run.mjs steelconn`: the examples above, hand cases, yield lines against a separate virtual-work calculation, 700 random connections, the report's links and the drawings.
- `node tests/smoke/steel-connection.mjs`: every type and tab, every link, paste, sizes, Undo, saving, DXF, 3D view, 390 px.
- `home-page.mjs`, `home-projects.mjs`, `home-sync.mjs` with the new app.

**Open items:** `pending/steel-connection.md`.

## 2026-12-31 — PR #2314: https://github.com/mlococo88/All-Structural/pull/2314 — note on the welds of double angles to the support   [notes only; no computed value changes]
**Engineer decision (2026-12-31):** keep the elastic strength for double angles welded to the support, and say so in a note. Closes question 1 of the pending log.
- **Where:** `engine/notes.js`, `of()`, the `c.ang.out === 'weld'` line of the weld notes; `ui/inputs.js`, tab "Plates & bolts", after `wd('@ang.wo', 'Fillet weld, support')`.
- **Before:** one note on the Welds tab and in the Report: "The welds of the support legs are a vertical line at each toe … Their strength is elastic: … The method of the instantaneous center of rotation gives up to about 30 % more …". Nothing beside the input.
- **After:** two notes. The first says that the elastic strength is used, that the instantaneous center method gives 2 to 30 % more for common sizes, and the values of Example A-2A (318 and 212 kips there; 279 and 186 here). The second says how the welds are taken to turn, and that the bearing of the angles on the beam web is not counted in a load row with an axial force (the old note left that out; the calculation is unchanged). Beside the weld size: "The support weld uses the elastic strength, lower than in the AISC Design Examples v16.0", with a link to the worked strength.
- **Governing provision:** AISC 360-16 Section J2.4; AISC Manual 15th Ed. Parts 8 and 10.
- **Check case:** check case 3 above, unchanged: 278.9 kips (LRFD), 185.9 kips (ASD).
- **How verified:** `node tests/engine/run.mjs steelconn` (new: the note, and the ratio of the two methods for lengths of 5.5 to 35.5 in and legs of 2.5 to 6 in); `node tests/smoke/steel-connection.mjs` (the note's link).
