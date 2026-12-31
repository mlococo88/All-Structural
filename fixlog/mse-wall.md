# Fix log — apps/mse-wall/ (MSE Wall Design)

A folder app (engineer request 2026-12-31: "Let's do the mse wall app at a minimum, should be laid out and formatted just like the steel bridge app").
Its page is `apps/mse-wall/index.html`; `engine/` (no DOM), `report/`, `ui/`. Classic scripts, opens from `file://`.
Libraries (already used here, same versions): KaTeX 0.16.9; three.js r128 and OrbitControls 0.128.0, loaded when the 3D view is opened.
Tests: `node tests/engine/run.mjs msewall`; `node tests/smoke/mse-wall.mjs`.

## 2026-12-31 — [#2325](https://github.com/mlococo88/All-Structural/pull/2325) — [CALC] the app (new files)

### What it does
- **Reinforcement:** ribbed steel strips, bar mats or grids, two-wire strips, geogrid or geotextile, geostrips. Up to one type per layer.
- **Facing:** precast panels, modular blocks, large blocks, welded wire.
- **Ground behind:** level, an infinite slope, or a slope with a level crest. Live and dead surcharge.
- **External stability, Internal stability** (every layer), **Extreme events** (earthquake, barrier impact), **Facing** (panel), **Layout and stability**: each value worked.
- **Find sizes that pass**: length of the reinforcement, embedment, and the type and number in each layer, through the whole design. The changes are shown before they are made.
- **3D view**, **Drawings** (DXF, print), **Report**, **Nomenclature**, results windows, GitHub sync.

### Governing provisions
| Item | Provision |
|---|---|
| Procedure | FHWA-HIF-24-002 (GEC 11, August 2023), based on AASHTO LRFD 9th Ed. |
| Load factors | AASHTO LRFD 10th Ed. (2024) Tables 3.4.1-1, 3.4.1-2 (each one an input) |
| Resistance factors | Table 11.5.7-1: sliding 1.0, bearing 0.65, strips 0.75, grids 0.65, geosynthetics 0.80 (geostrips 0.55), pullout 0.90 steel and 0.70 geosynthetic. Simplified Method with geosynthetics: 0.90 (GEC 11 Table 22) |
| Earth pressure behind the block | Coulomb, δ = 2/3 of the smaller φ: GEC 11 §4.4.9.4.1, Eq. 66 |
| Sliding, eccentricity, bearing | GEC 11 Eqs. 42–60; limits of AASHTO Arts. 10.6.3.1.2, 10.6.3.4, 11.6.3.3 |
| Coherent Gravity Method | GEC 11 Eqs. 67–75 |
| Simplified Method | GEC 11 Eqs. 79–86, Fig. 65 |
| Stiffness Method | GEC 11 Eqs. 91–101, 106 (soil failure) |
| Corrosion | GEC 11 Table 10; AASHTO Art. 11.10.6.4.2a |
| Rupture, pullout | GEC 11 Eqs. 114, 116, Table 8; AASHTO Art. 11.10.6.3.2 |
| Block connections | GEC 11 §4.4.9.8.2, Eqs. 119, 121 |
| Earthquake | AASHTO Arts. 11.6.5.1, 11.6.5.3; GEC 11 §6.1, Eqs. 157–179 |
| Barrier impact | GEC 11 §6.2 |
| Panel | GEC 11 §4.4.10.1, Eqs. 124–132; AASHTO Arts. 5.6.3, 5.7.3 |
| Length, embedment, spacing, settlement, slope safety factor | AASHTO Arts. 11.10.2.1, 11.10.2.2, 11.10.4.1, 11.6.3.7; GEC 11 §2.4.3, §4.4.6, §4.4.9.3, §4.4.10, §4.4.11 |

### Decisions (each stated in the app, on the tab it applies to and in the report)
- **Coherent Gravity Method:** the vertical part of the earth pressure has the factor 1.50 in the stress of a layer (GEC 11 Eq. 71). Its examples use 1.35 for rupture.
- **Slope behind, Simplified and Stiffness Methods:** the average height over 0.7H (Eqs. 79, 94).
- **Slope with a crest:** worked as infinite when the crest is 2H or more behind the face. The live surcharge starts at the crest.
- **Live surcharge** counts above the wall only where it adds load.
- **Eccentricity limit:** L/3 on soil, 0.45L on rock (AASHTO). GEC 11 prints L/4 and 3L/8, which can be entered.
- **Bearing:** the embedment is not counted. A sloping front needs an entered resistance.
- **Pullout:** C_u taken as 4 when not entered; α for geosynthetics from AASHTO.
- **Earthquake:** both combinations of AASHTO Art. 11.6.5.1 (GEC 11 works the first); P_AE at a third of the height; bearing factor 0.90; pullout factor F* × 0.8.
- **Connections** take the whole tension of the layer.
- **Embedment:** none needed on rock at the surface but for scour (GEC 11 §2.4.3).

### Saved data (new keys only)
`msewall.project.current`, `msewall.projects.v1`, `msewall.open`, `msewall.ui`, `msewall.project.unreadable`. File format `mse-wall.project`, version 1.

### Check case (by hand: the project the app starts with)
H = 20 ft, L = 15 ft, level ground, 250 psf live. Fill 125 pcf, φ 34°. Soil behind and below 120 pcf, φ 30°. Eight layers at 2.5 ft, two strips 2 in × 5/32 in, Grade 60, in every 5 ft.
1. δ = 2/3(30°) = 20°, K_ab = **0.297**.
2. V_1 = 0.125(20)(15) = 37.5 kip/ft. F_1 = 0.5(0.297)(0.120)(20)² = 7.14 kip/ft: 6.71 across, 2.44 down. F_2 = 0.297(0.250)(20) = 1.49 kip/ft: 1.40 across, 0.51 down.
3. Sliding: V = 37.5 + 1.5(2.44) + 1.75(0.51) = 42.05. Resistance 42.05 tan 30° = 24.28. Force 1.5(6.71) + 1.75(1.40) = 12.50. **12.50/24.28 = 0.51**.
4. Eccentricity: 7.5 − (349.5 − 91.5)/42.05 = 1.36 ft against 15/3 = 5 ft: **0.27**.
5. Bearing: V = 1.35(37.5) + 1.75(3.75) + 1.5(2.44) + 1.75(0.51) = 61.74, e = 0.93 ft. σ = 61.74/(15 − 1.86) = 4.70 ksf. q_n = 0.5(0.120)(13.14)(22.4) = 17.66 ksf. 4.70/(0.65(17.66)) = **0.41**.
6. Steel in 75 years: zinc 2 + (3.4 − 1.16)/0.16 = 16 years; loss 2(0.47)(59)/1000 = 0.0555 in. A_c = 2(0.1563 − 0.0555) = 0.2016 in², 12.09 kip a strip.
7. Layer 8, z = 18.75 ft: K = 0.441 − (0.441 − 0.283)(18.75)/20 = 0.293. σ_v = (1.35(35.16) + 1.5(2.14) + 1.75(4.23))/(15 − 1.42) = 4.28 ksf. T = 0.293(4.28)(2.5) = 3.13 kip/ft. Strength 0.75(2)(12.09)/5 = 3.63. **3.13/3.63 = 0.86**.
8. Pullout of layer 8: L_e = 15 − 0.6(1.25) = 14.25 ft, F* = 0.745, R_c = 4/60. P_r = 0.90(2)(0.745)(2.344)(0.0667)(14.25) = 2.99 kip/ft. T with no live load above = 2.76. **2.76/2.99 = 0.92**.

### Published examples, FHWA 2023 (`tests/engine/msewall-published.test.mjs`)
| Example of GEC 11, Appendix C | Compared | Here |
|---|---|---|
| C1, 30 ft wall, level, live load | forces, sliding, eccentricity, bearing; 12 layers of strips by both methods; geogrid by the Stiffness Method | as published, within rounding |
| C2, 30 ft wall, 2H:1V slope | the same | as published, within rounding, but for the four points below |

Where the printed C2 results do not follow the manual's own equations, the app follows the equations:
- Stiffness Method: the example takes the slope at its full height at the back (13.5 ft), not the average of Eq. 94 (5.25 ft).
- Simplified Method, pullout: the example takes the whole slope over L, not the average over 0.7H.
- Geogrid: the example prints pullout with 0.90 (Table 22: 0.70), and strengths without the factor 0.80.
- Geogrid, layer 4: the example uses the strength of grade 1 for a layer of grade 2.

C1 also puts 1.2 on the live load for soil failure, where the manual's text gives 1.0. The app starts with 1.0 (an input).

### Published examples, FHWA 2009 and Caltrans (`tests/engine/msewall-published2.test.mjs`)
Older rules, all by the Simplified Method. Where a rule has changed, the test gives the engine the rule of the example.

| Example | Compared | Agreement |
|---|---|---|
| FHWA-NHI-10-025 (2009) E1: 20 ft of blocks, broken 2H:1V slope, geogrid | external stability; tension, rupture, pullout of 11 layers | within 0.5 percent, pullout within 1 percent |
| E2: bearing | q_n 17.44 ksf; with groundwater C_w 0.77, 13.43 ksf | within 0.5 percent |
| E3: 30 ft, 2H:1V slope, steel strips | external stability; 12 layers | within 0.5 percent |
| E4: 25.64 ft, live load, bar mats | external stability; 10 layers | within 0.5 percent |
| E6: barrier impact on E4 | tension and pullout of the two top layers | within 0.5 percent |
| E7: earthquake on E4 | α 1.0245, K_AE 0.4782, P_AE 19.65 kip/ft, inertia, forces and moments at the base, rupture | within 0.5 percent |
| Caltrans Bridge Design Practice 11.2.5.3 and .4 (October 2022): 25.6 ft, wire mats | external stability; tension, rupture, pullout of 11 layers; panel bending and shear | within 1 percent, but for the eccentricity (3.86 against 3.8 ft) and the moment of the live load thrust (26.2 against 25.6 kip-ft/ft), which the example works from rounded forces |

**Two corrections came from this comparison:**
- *Groundwater factor on bearing* (`external.js`, `qn`): `max(0, s.zw) / (1.5 * P.geom.L)` became `/ (1.5 * Lp)`, the effective width L − 2e (AASHTO Art. 10.6.1.3, Table 10.6.3.1.2a-2). Check (E2): water 10 ft below the base, L − 2e = 12.46 ft: C_w = 0.5 + 0.5(10)/(1.5(12.46)) = 0.77. Before, with L = 18 ft: 0.69.
- *Height factor α on the seismic coefficient* (`extreme.js`, `coeff`): the limit α ≤ 1 is taken out. GEC 11 Eq. 160 has none. Check (E7): H 25.64 ft, k_h0 0.206, S_1 0.177, site B: α = 1.2(1 + 0.2564(0.5(0.177)/0.206 − 1)) = 1.0245. Before: 1.0.

**Rules that differ, as the app has them (GEC 11, 2023):**
- friction on the back of the block 2/3 φ (2009: along the slope; Caltrans: none);
- tension from the stress at the layer (2009: the average over its height). E4, top layer: 6.85 against 6.25 kip per panel;
- F* measured from where the failure surface meets the slope (2009: from the top of the wall), which gives less resistance;
- Simplified Method, live load above the wall: 1.35 (Caltrans: 1.75, `pending/mse-wall.md` question 5);
- impact: 1.0 on the soil and 0.5 on the live load (2009: 1.35 on both); grids 0.85 (2009: 1.0);
- pullout with the earthquake: 1.0 (2009: 1.2); the inertia is shared by the resisting lengths (2009: in equal parts).

Not compared: E5 and the 2023 Example C3 (a bridge footing on the wall, which the app does not cover); WSDOT's design examples (only totals, by an older method with safety factors).

### How verified
- `node tests/engine/run.mjs msewall`: the published examples (20 tests); hand cases for the earthquake, the barrier impact, the panel, a block connection and the layout rules; 14 varied projects through the whole design, report and drawings.
- `node tests/smoke/mse-wall.mjs`: every tab, choice and link, the layer table, saving, DXF, 3D view, 390 px.
- `home-projects.mjs`, `home-sync.mjs`, `home-page.mjs` with the new app.
- The equation, table and section numbers of GEC 11 quoted in the steps were compared with the manual.

**Open items:** `pending/mse-wall.md`.
