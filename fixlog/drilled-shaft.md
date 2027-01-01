# Fix log — apps/drilled-shaft/ (Drilled Shaft Design)

A folder app (engineer request 2026-12-31: "I think just the shaft, but should it be part of this pile design/analysis app?"; answer 2027-01-01: a separate app, opened from the Pile Designer, on the same p-y solver; laid out as the steel bridge app).
Its page is `apps/drilled-shaft/index.html`; `engine/` (no DOM), `report/`, `ui/`. Classic scripts, opens from `file://`.
The lateral analysis uses `shared/py-engine.js`, unchanged. Libraries (already used here, same versions): KaTeX 0.16.9; three.js r128 and OrbitControls 0.128.0, loaded when the 3D view is opened.
Tests: `node tests/engine/run.mjs drilled-shaft`; `node tests/smoke/drilled-shaft.mjs`.

## 2027-01-01 — [#2335](https://github.com/mlococo88/All-Structural/pull/2335) — [CALC] the app (new files)

### What it does
- **Ground:** layers of clay, sand, gravel, cohesive IGM or rock, or a layer that gives nothing. Groundwater, scour (Strength and Extreme Event), layers that liquefy, permanent casing, a narrower rock socket.
- **Axial resistance:** side and tip for each layer, compression and uplift, Strength and Extreme Event.
- **Settlement:** load against movement by load transfer along the shaft, a quick estimate beside it, drag load with the neutral plane.
- **Lateral loads:** p-y analysis of every load with a cracked shaft, the pushover analysis for the strength of the ground, service deflection, depth of fixity.
- **Concrete shaft:** axial load with bending, shear, and the rules for bars, hoops or spiral, along the whole depth. A lighter cage below a depth.
- **Group:** reduction factor, block failure, p-multipliers.
- **Find sizes that pass:** length, diameter, bars, hoops, through the whole design. The changes are shown before they are made.
- **3D view**, **Drawings** (DXF, print), **Report**, **Nomenclature**, results windows, GitHub sync.

### Governing provisions
| Item | Provision |
|---|---|
| Procedure | AASHTO LRFD 10th Ed. (2024) Art. 10.8; FHWA-NHI-18-024 (GEC 10, 2018) |
| Resistance factors | AASHTO Table 10.5.5.2.4-1, Arts. 10.5.5.2.4, 10.5.5.3 (each one an input) |
| Clay | Arts. 10.8.3.5.1b, 10.8.3.5.1c (α method; tip N_c S_u, at most 80 ksf) |
| Sand and gravel | Arts. 10.8.3.5.2b, 10.8.3.5.2c (β method; tip 1.2N_60, at most 60 ksf), 10.4.6.2.4 |
| Rock, IGM | Arts. 10.8.3.5.4b, 10.8.3.5.4c, 10.8.3.5.5; FHWA-NHI-10-016 Fig. 13-9 for α of IGM |
| Uplift | Art. 10.8.3.7.2 |
| Group | Arts. 10.8.3.6, 10.7.3.9, Table 10.7.2.4-1 |
| Settlement, drag load | Arts. 10.8.2.2, 3.11.8, 10.7.3.7, 10.8.1.6.2; GEC 10 Secs. 10.5, App. C |
| Lateral loads | Arts. 10.8.3.8, 10.8.2.3; GEC 10 Sec. 9.3.3 (pushover with 1/φ, φ 0.67 and 0.80, limit 10 % of the diameter) |
| Axial load with bending | Arts. 5.6.2, 5.6.4.4, 5.6.6.1, 5.5.4.2; Extreme Event 0.9, Art. 5.11.4.1.2 |
| Shear | Arts. 5.7.2.5, 5.7.2.6, 5.7.2.8, 5.7.3.3, 5.7.3.4.2 |
| Reinforcement and layout | Arts. 5.12.9.5.2, 5.6.4.2, 10.8.1.3, Table 5.10.1-1 |

### Decisions (each stated in the app, on the tab it applies to and in the report)
- **Side and tip** are added at their nominal values, each with its own resistance factor. Either one can be left out.
- **Weight of the shaft** is not added to the factored compression loads, as in the examples of GEC 10. It can be switched on.
- **Lateral strength of the ground:** the pushover analysis of GEC 10. AASHTO gives the factor 1.0 and no limit on the movement.
- **Moments and shears** come from the factored loads on a cracked shaft. The axial load is taken as constant along the shaft.
- **Extreme Event, concrete:** 0.9 for axial load and bending, AASHTO's value for columns in an earthquake in Seismic Zones 2 to 4. It is used for every Extreme Event load; 1.0 (Art. 1.3.2.1) can be entered for the others.
- **Scour** is general scour: the soil above it is gone over the whole site. The β of sand keeps the stress before scour.
- **Shear:** both legs of a hoop count. GEC 10 counts one in its example.
- **Least steel:** 0.8 % of the gross area in the ground; that of a column over a free length.
- **Group:** every shaft carries the largest load entered; the p-multiplier is the mean of the rows.
- **Not covered** (listed in the app): bells, batter, torsion, confinement steel, seismic detailing, bar anchorage in the cap, the casing as strength, settlement of the group.

### Saved data (new keys only)
`drilledshaft.project.current`, `drilledshaft.project.unreadable`, `drilledshaft.projects.v1`, `drilledshaft.open`, `drilledshaft.ui`. File format `drilled-shaft.project`, version 1.

### Check case, by hand (the project the app opens with)
5 ft shaft, 65 ft long, f'c 4 ksi, 20 #11, #5 hoops at 6 in; 15 ft of silty sand, 18 ft of sand, then stiff clay with S_u 2.5 ksf.
- **Clay side:** S_u/p_a = 2.5/2.12 = 1.18, less than 1.5: α = 0.55. q_s = 0.55(2.5) = 1.375 ksf. R_s = π(5)(65 − 33)(1.375) = **691 kip**.
- **Tip:** N_c = 9. q_p = 9(2.5) = 22.5 ksf. R_p = π(5)²/4 (22.5) = **442 kip**.
- **Compression, Strength:** 0.55(193.0 + 407.7) + 0.45(691.2) + 0.40(441.8) = 641 + 177 = **818 kip**. 780/818 = **0.95**.
- **Axial resistance of the concrete:** P_o = 0.85(4)(2827 − 31.2) + 60(31.2) = 11,379 kip. Strength 0.75(0.85)P_o = **7,254 kip**. Extreme Event 0.9(0.85)P_o = **8,705 kip**.
- **Bending, Extreme Event I** (540 kip): M_n = [1532(22.32) + 18,138]/12 = 4,361 kip-ft. M_r = 0.9(4,361) = **3,925 kip-ft**. 1,078/3,925 = **0.27**.
- **Shear:** d_v = 0.9(30 + 46.59/π) = 40.35 in. V_c = 0.0316(4.8)√4(60)(40.35) = 734 kip. V_s = 0.62(60)(40.35)/(6 tan 29°) = 451 kip. V_r = 0.9(1,186) = **1,067 kip**.

### Published examples (tests/engine/drilled-shaft-published.test.mjs)
| Example | What agrees |
|---|---|
| GEC 10 (2010) Ex. 13-1 to 13-4 | side resistance of sand and clay, a rock socket, silty sand over gravel and its settlement |
| GEC 10 (2018) Ex. 10-1 to 10-6 | sand over clay, a 6 ft rock socket, settlement |
| GEC 10 (2018) App. A | axial resistance with 38 ft of scour and with none, pushover analyses (Tables A-7, A-8), moments and shears, the 96 in section |
| GEC 10 (2018) Ch. 12, Sec. 9.3.3.3.4 | a 60 in section, a 4 ft shaft in stiff clay under lateral load |

Each difference from the printed examples is explained in the test. The main ones: rounding of the middle depth of a layer, GEC 10's overconsolidation ratio of at least 1, and a stiffness in its largest shear.

### How verified
Engine tests (12 groups of hand checks and 18 kinds of project through the whole design, the report and the drawings; 11 published examples). Browser test: every tab, choice and link, bad values, saving, the DXF file, the 3D view, 390 px, and the link in the Pile Designer. Not yet checked against LPILE or SHAFT, or in CAD (pending log).
