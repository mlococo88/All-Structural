# Fix log — apps/steel-connection/ (Steel Connection Design)

A folder app (engineer request 2026-12-31: an app like RAM Connection or RISAConnection, laid out like the Steel Bridge app): beam shear and beam moment
connections to steel columns and girders; HSS to HSS welded joints since PR #2315. Classic scripts, opens from `file://`. Libraries (already used here, same versions): KaTeX 0.16.9 (cdnjs);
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

## 2026-12-31 — PR #2315: https://github.com/mlococo88/All-Structural/pull/2315 — [CALC] HSS to HSS welded joints (new types; the six W-shape types are unchanged)
**Engineer decisions (2026-12-31):** HSS beams butt welded to an HSS with fillet and groove welds, under shears, moments, axial force and torsion; end-to-end
splices; T, Y and cross joints, also with moment; K and N joints with a gap or overlapped. Square and rectangular HSS only. Both ways to size the welds, as a
switch. Go ahead without AISC Design Guide 24.

### What it does
Four new types in the Connections list, group "HSS to HSS, welded":
| Type | Loads | Checks |
|---|---|---|
| **HSS beam butt welded to an HSS** (column or girder) | V, Vh, M, Mh, N, T; Po, Mc in the support | beam walls; welds; support: face or side walls for N, M, Mh, all together, distortion, wall around the beam for all six forces, side walls in shear |
| **HSS splice, end to end** (partial or full penetration, or fillets to a plate) | V, Vh, M, Mh, N, T | walls of both members; welds |
| **HSS T, Y or cross joint** | N, M, Mh; Po, Mc in the chord | branch walls; welds; chord as above |
| **HSS K or N joint** (gap or overlap) | N1, N2; Po, Mc in the chord | each branch as a K joint, the unbalanced part as a Y or a cross joint; welds; chord |

### Where
- **New files:** `engine/hss.js` (the checks, limits, worked dimensions, sizes), `engine/hss-drawings.js` (solids and views), `ui/inputs-hss.js` (Members and Welds tabs); tests `tests/engine/steelconn-hss.test.mjs`. Reads `shared/aisc-hss.js` (not changed).
- **`engine/model.js`:** four `KINDS` with `fam: 'hss'`; `FAMS`, `HSUP`, `HMATS`, `matOf()`; the `hs` block of a connection and its defaults; load fields `Vh, Mh, T, N2, Po, Mc`; `rehss()` for a change of type; `stamp()`.
- **`engine/run.js`:** `eng(c)` sends an HSS type to `SCHss`; `tabs(c)` and `group(c, tab)` give the tabs of a type and their names; `LOADS`, the loads of each HSS type.
- **`engine/notes.js`:** `ofHss()`, the assumptions; `basis(P)`: the "Not covered" line now says round HSS and HSS to W-shapes, and two HSS notes appear when the project has an HSS joint.
- **`engine/parts.js`, `engine/drawings.js`, `report/builders.js`, `ui/inputs.js`, `ui/outputs.js`, `ui/size.js`, `ui/dash.js`, `ui/view3d.js`, `index.html`:** one branch each to the HSS code; tabs that a type does not use are hidden.

### Governing provisions
| Item | Provision |
|---|---|
| Branch wide not more than 0.85 of the chord: yield lines | AISC 360-16 Commentary K1.2, K4; equations 360-10 K2-13, K3-11, K3-15 (φ 1.00, Ω 1.50) |
| Wider branch: side walls yield, cripple, buckle | Section J10.2, J10.3, J10.5 with k = 1.5t; 360-10 K3-12, K3-16 for moments |
| Shear of the chord wall around the branch | Eq. J4-3, J4-4, Bep of Eq. K3-17 (φ 0.95 and 0.75, Ω 1.58 and 2.00) |
| Uneven load of the branch walls | Eq. K1-1; 360-10 K2-18, K3-13, K3-17 (φ 0.95, Ω 1.58) |
| Chord distortion | Eq. K4-7 |
| Axial force and moments together | Eq. K4-8, K4-9 |
| Chord stress | Qf: Eq. K2-4, K3-14, K3-15 |
| K joint with a gap; overlapped | Eq. K3-7 to K3-9 and G4; Eq. K3-10 to K3-13; unbalanced part: Commentary K1 |
| Welds by effective lengths | Section K5, Table K5.1 (no increase for the direction of the load) |
| Welds that develop the branch | Commentary K5: throat of 1.1 times the branch wall, Fy up to 50 ksi |
| Weld metal and base metal | Table J2.5, Eq. J4-4; flare-bevel throat Table J2.2 with R = 2t |
| Walls of the member | Sections D2, E7, F7, G4, H3.1; all forces Eq. H3-6 |
| Limits of the equations | Tables K3.2A, K4.2A |

### Assumptions (stated in the app on each tab and in the Report)
- The equations of 360-10 stand in for the limit states that 360-16 names without an equation. They are checked by virtual work, not against a printed example.
- The worst inch of a weld takes all the forces: axial force and moments across it, shears and torsion along it. Each shear is carried by the two lines along it; the torsion flows as T/2A.
- The wall around the beam: the lines yield over their effective length for N, M and Mh; the shears and the torsion combine with them as squares.
- Side walls of the support in shear: the moment is two forces 2Z/A apart. The shear of the column above and below is not counted.
- A shear across the support acts half its depth from its axis and adds to the distortion moment.
- Bending in the plane, chord face: the printed equation is used. A pattern with twisted side strips gives less when Hb > 1.7(B − Bb): 2 % in check case 1, 28 % at the most (β = 0.85, Hb = 2Bb). The tab states it for each joint (`SCHss.twist`); the engineer decides (pending log). **Changed by PR #2316: the lower one is used.**
- Where two weld types are used around one member, the weaker one counts all round.

### Saved data
No key and no existing field changes. A connection gains `hs` and the load rows gain `Vh, Mh, T, N2, Po, Mc`, with defaults when a file does not have them. A project that holds an HSS joint is written as `v: 2`, so an earlier copy of the app refuses it with a message instead of misreading it. All other projects stay `v: 1`. The file format stays `steel-connection.project`, version 1.

### Check cases (by hand, LRFD; before: not available in the app)
**1. HSS beam on a column** (the app's first joint of this type). HSS8x4x3/8 on HSS8x8x1/2, A500 Gr. C, 3/8 in fillets; V 20, Vh 3, N 10 kip; M 15, Mh 4, T 3 kip-ft. B = 8, t = 0.465, Bb = 4, Hb = 8, tb = 0.349 in; β = 0.5, η = 1.
1. Yield lines: Pn = 50(0.465)²(2/0.5 + 4/√0.5) = **104.4 kip**; Mn,ip = 50(0.465)²(8)(0.5 + 2/√0.5 + 1/0.5) = **460.9 kip-in**; Mn,op = 50(0.465)²(0.5(8)(1.5)/0.5 + √(2(8)(4)(1.5)/0.5)) = **279.5 kip-in**.
2. Together: 10/104.4 + 180/460.9 + 48/279.5 = **0.658**.
3. Weld: Be = 2.0 in (held to Bb/2); le = 20 in; Sip = 64/3 + 16 = 37.33 in², Sop = 32 + 16/3 − 8/12 = 36.67 in². Across: 10/20 + 180/37.33 + 48/36.67 = 6.63 kip/in. Along: 20/16 + 36/64 = 1.81 kip/in. Strength 0.75(0.60)(70)(0.265) = 8.35 kip/in. Ratio √(6.63² + 1.81²)/8.35 = **0.823**.
4. Column wall: rv = 0.75(0.60)(62)(0.465) = 12.97 kip/in, Bep = 10(0.465)/8(4) = 2.325 in; lengths and moduli 20.65 in, 50.60 and 38.60 in²; √((10/267.9 + 180/656.4 + 48/500.8)² + (1.81/12.97)²) = **0.431**.

**2. Splice.** HSS8x6x3/8, partial penetration E = 1/4 in all around; V 25, Vh 4, N 20 kip; M 25, Mh 5, T 5 kip-ft. Lines 7.75 × 5.75 in: length 27.0 in, moduli 64.58 and 55.58 in². Across 20/27 + 300/64.58 + 60/55.58 = 6.47 kip/in; along 25/15.5 + 60/(2(7.75)(5.75)) = 2.29 kip/in. Strengths 0.80(0.60)(70)(0.25) = 8.40 and 0.75(0.60)(62)(0.25) = 6.98 kip/in. Ratio √((6.47/8.40)² + (2.29/6.98)²) = **0.837**.

**3. K joint, 2 in gap.** Two HSS5x5x1/4 at 45° on HSS8x8x3/8, 70 kip tension and compression, chord −100 kip. γ = 8/0.698 = 11.46, βeff = 0.625, U = 100/(50)(10.4) = 0.192, Qf = 1.0. Pn = 50(0.349)²(9.8)(0.625)√11.46/0.7071 = 178.6 kip; 0.90 Pn = **160.7 kip**, ratio **0.44**. Weld 1/4 in: le = 2(4.72)/0.7071 + 2(4.72) = 22.79 in, 3.07/5.57 = **0.55**.

### How verified
- `node tests/engine/run.mjs steelconn`: hand cases in LRFD and ASD for each type; the yield-line equations against least work of folded-plate mechanisms (axial and in the plane equal within 0.02 %; out of the plane the printed equation is 0.3 to 0.7 % above the least work); the weld and wall moduli by integration; a column and a girder of the same size give the same joint; 1500 random joints; more load never helps; sizes that pass do pass.
- 900 random W-shape connections, before and after this change: every ratio, step, limit, figure and report is the same, but for the "Not covered" line.
- `node tests/smoke/steel-connection.mjs`: the four types in the browser.

## 2026-12-31 — PR #2316: https://github.com/mlococo88/All-Structural/pull/2316 — [CALC] HSS joints, bending in the plane: the lower of two yield-line patterns
**Engineer decision (2026-12-31):** "Use the lower value and add a note about it". Closes the pending item on the twisted side strips.
- **Problem:** the AISC equation is the work of one pattern, whose side strips fold along a diagonal. A pattern whose side strips twist evenly takes less work for some proportions, so the AISC equation alone was unconservative against it. **The change can only lower a strength.**
- **Where:** `engine/hss.js`, `bendIn()`, after `O.add('y', 'Chord face, yield lines', …)`; `engine/notes.js`, `ofHss()`, the support notes. `SCHss.twist` is removed (only the old note used it).
- **Before:** Mn,ip = Fy t² Hb (1/(2η) + 2/√(1 − β) + η/(1 − β)) Qf only (360-10 Eq. K3-11). The note gave the difference and said that the lower value was not used.
- **After:** a second limit state beside it, with the same φ = 1.00 and Ω = 1.50, and the same reduction near an open end. The least of all limit states counts, as before:
```js
O.add('t', 'Chord face, yield lines with twisted side strips', …,
  j.Fy * j.t ** 2 * j.lb * (1 + (1 + b) / (4 * j.eta) + 2 / sq1(b) + j.eta / (2 * (1 - b))) * Q * ke, PHI.v, …);
```
  The note on the Support or Chord tab and in the Report now names both patterns, says that the lower one is used, and by how much for the joint.
- **Governing provision:** yield-line analysis, AISC 360-16 Commentary K, for a branch not wider than 0.85 of the chord. The AISC equation is 360-10 Eq. K3-11. The second equation is not an AISC equation.
- **Derivation:** mp = Fy t²/4, a = (B − Bb)/2, unit turn of the branch. One half side strip (a wide, Hb/2 long) takes mp(a + Hb²/2a) folded, and mp(Hb + Hb²/4a + a/2) twisted: twist, its two edges, its end. The four half strips differ by Fy t² (Hb²/4a − Hb + a/2). Taken off the AISC equation this gives the second equation.
- **When it is lower:** Hb > 1.7(B − Bb), or Hb < 0.3(B − Bb). Within the limits of Table K4.2A: up to 28 % for deep beams (β = 0.85, Hb = 2Bb), up to 9 % for shallow narrow ones (β = 0.25, Hb = 0.5Bb).
- **What changes:** only `mi` (bending in the plane) and `jt` (all together) of the types `hb` and `ht`, for β ≤ 0.85.

**Check case (LRFD, check case 1 of PR #2315).** HSS8x4x3/8 on HSS8x8x1/2, Fy = 50 ksi, t = 0.465 in, β = 0.5, η = 1, Qf = 1.
1. AISC: 50(0.465)²(8)(0.5 + 2.828 + 2) = 86.49(5.328) = **460.9 kip-in**.
2. Twisted strips: 86.49(1 + 1.5/4 + 2.828 + 1/(2(0.5))) = 86.49(5.203) = **450.0 kip-in**. This one governs.
3. Bending in the plane: 180/460.9 = 0.391 before, 180/450.0 = **0.400** after.
4. All together: 10/104.4 + 180/450.0 + 48/279.5 = **0.667** (0.658 before). The welds still govern this joint at 0.823.

Larger effect, HSS10x5 on a face 6 in wide (β = 0.833, η = 1.667): the bracket is 0.3 + 4.899 + 10 = 15.20 before, 1 + 0.275 + 4.899 + 5 = **11.17** after, 26 % lower.

- **How verified:** `node tests/engine/run.mjs steelconn` (the second equation against the work of the pattern on a mesh for six shapes, each pattern governing some of them; the hand case above; the notes). `node tests/smoke/steel-connection.mjs`.
- **Separate numerical search (not in the repository):** a linear program looked for the hinge pattern with the least work among all lines of a fine mesh. It found 4 to 9 % less than the lower of the two equations (four shapes; the same with a mesh twice as fine). The AISC equation for axial force has the same margin, 3 to 9 %. Plate bending only: the reserve from membrane action and strain hardening is not counted.
