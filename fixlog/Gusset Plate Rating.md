# Fix log — Gusset Plate Rating.html

Governing basis: AASHTO MBE 3rd Ed. (with interims) Art. 6A.6.12.6 and AASHTO LRFD 10th Ed. (2024) Art. 6.13 and 6.14.2.8, with NCHRP Web-Only Document 197, for LRFR; AASHTO MBE 3rd Ed. Section 6B with FHWA-IF-09-014 (and AASHTO Standard Specifications 17th Ed. Art. 10.54, 10.56) for LFR.

**The reference documents were not available when this tool was written.** Every code coefficient is an editable parameter (Code parameters tab), each with its default, article reference and a "verify" badge. The values flagged "least certain" are listed under "Needs verification" below. The engineer must confirm all of them before using results.

## 2026-10-05 — PR: claude/gusset-phase1 (PR #42: https://github.com/mlococo88/All-Structural/pull/42)

### C1. New tool: Gusset Plate Rating (Phase 1: engine, 2D drawing, calc sheet)   [new tool]

- **Type:** new file `Gusset Plate Rating.html` (single file, no build step). CDN: MathJax 3.2.2 (pinned, `cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/tex-svg.js`; already used by Steel Bridge Beam Modules), Google Fonts Barlow (as GirderDetail). No other libraries. three.js is not used yet (3D is Phase 2).
- **Look and feel:** CSS, header, binder-tab module bar, sidebar input tabs, status bar, cards, "where" tables, badges and the calculation-sheet report/print CSS are copied from `Steel Bridge Beam Modules.html` (GirderDetail) and stay duplicated (CLAUDE.md §3). The "where" table has an added source column.
- **Storage (new keys only):** `gussetRating.autosave.v1` (`{data, name}`), `gussetRating.projects.v1` (map name → project). Export/import JSON: `{ _schema:"gusset-rating-project", version:1, app:"Gusset Plate Rating", savedAt, data }`; import refuses another `_schema` or a newer version.
- **Hand-off:** the "← All tools" link, the BridgeXfer v1 helper (verbatim from HANDOFF.md §5) and "Use / Share project info" on channel `bridgeSuite.v1.projectMeta` (all eight fields mapped, see HANDOFF.md §4.1). No other channel.
- **Other copies:** the BridgeXfer v1 helper is duplicated verbatim in every tool that uses it; this file adds one more copy. The project-info glue is the same as in the other tools except `TOOL`/`FILE` and the field map.

#### Method as implemented (units kip, in, ksi; member forces tension +, unfactored, whole joint)

- **Geometry.** Origin at the work point (WP), +x along the chord, +y up. Plate = polygon of (x, y) vertices. Member i: work line at angle θ (from +x, CCW), unit vector u = (cos θ, sin θ), v = (−sin θ, cos θ). Fastener rows at s = e + k·p (k = 0 … n_r − 1; e = WP to the row nearest the WP); gage lines at t = cumulative gages centred on the work line + transverse offset. Hole d_h = d + 1/16 (standard) or per LRFD Table 6.13.2.4.2-1 (oversize). Net width per hole d_h + 1/16 (= d + 1/8, LRFD 6.8.3).
- **Whitmore section** (each web member): W = g_s + 2L tan 30°, with g_s = spread of the outer gage lines and L = (n_r − 1)p, placed perpendicular to the member at the row nearest the WP, centred on the fastener group; clipped at the plate polygon (the part inside the plate that contains the centre). Not clipped at adjacent members; a warning is given when it crosses another member's outline. Net width W_n = W_g − Σ(d_h + 1/16) over every hole (any member) whose centre is within d_h/2 of the section. Overridable.
- **L_mid:** average of L1, L2, L3 measured from the two ends and the middle of the clipped Whitmore section, parallel to the member toward the WP, to the nearest fastener-field outline of another member (a continuous chord's two fields count as one) or the plate edge (NCHRP W-197 / MBE 6A.6.12.6.8 as implemented). Overridable.
- **Block shear** (tension only): tension plane across the row nearest the WP between the outer gage lines (L_tg = g_s, L_tn = g_s − (n_ℓ − 1)(d_h + 1/16)); two shear planes along the outer gage lines from that row to the plate edge in the member direction (L_vg = L_v1 + L_v2 from the polygon, L_vn = L_vg − 2(n_r − 0.5)(d_h + 1/16)). Single-line patterns: N/A. Overridable.
- **Partial shear planes:** automatic planes through the top and bottom lines of chord fasteners (loaded side above / below), plus user planes through two points (loaded side: away from the WP, or left/right). L_g = total length of the line inside the polygon; L_n = L_g − Σ(d_h + 1/16) for holes on the line. Demand V = Σ F_i (u_i · e) over members whose fastener centroid is on the loaded side. Overridable.
- **Continuous chord:** the two chord members' fasteners together carry ΔF = Σ F_i (u_i · u_right) (fastener shear and bearing); long-joint length = overall length of the chord field. No Whitmore/block shear for the chord. "Spliced" mode checks each chord member like a web member (splice plates ignored, warning).
- **Summing plates:** plate resistances are computed per plate with its own thickness after section loss (uniform per plate) and added. Fastener shear planes N = (fasteners per plate) × N_p for single shear on each face, or × 2 when fasteners pass through both plates (`Ns = 2`).
- **Resistances (LRFR):** fastener shear φ_s N F_v A_b R_L R_F (rivets) or φ_s N (0.56 or 0.45) A_b F_ub R_L R_F (bolts); bearing φ_bb Σ_plates Σ_holes min(2.4 d t F_u, 1.2 L_c t F_u), L_c in the direction the fastener pushes on the plate (tension: away from the WP; compression: toward it), to the next hole of the same group or to the plate edge; Whitmore yield φ_y F_y W_g Σt; fracture φ_u F_u U min(W_n Σt, 0.85 W_g Σt); block shear φ_bs R_p (0.58 F_u A_vn + U_bs F_u A_tn) ≤ φ_bs R_p (0.58 F_y A_vg + U_bs F_u A_tn); buckling φ_c P_n with LRFD 6.9.4.1.1 (P_e = π²E A_g/(K L_mid/r)², r = t/√12, K = 0.5); shear yield φ_vy 0.58 F_y A_g Ω (Ω = 0.88); shear fracture φ_vu 0.58 F_u A_vn.
- **Resistances (LFR):** same geometry; fastener φF_v from Std. Spec. Table 10.56A; bearing min(1.8 d t F_u, 0.9 L_c t F_u) (φ included); compression φ_c A_s F_cr with Std. Spec. 10.54.1.1 column curve, K = 1.2; shear yield Ω = 0.74; other φ as LRFR. All flagged.
- **Rating:** LRFR RF = (φ_cφ_s C − γ_DC DC − γ_DW DW)/(γ_LL (LL+IM)), φ_cφ_s ≥ 0.85; LFR RF = (C − A1 D)/(A2 L(1+I)). Each live load column is rated where its sign matches the limit state (tension-only: WY, WF, BS; compression-only: WB; both: FS, BR, planes, chord). Dead load opposite to the live load uses γ_DC,min = 0.90, γ_DW,min = 0.65 (LRFR) or A1,min = 1.0 (LFR). Design columns → Inventory/Operating; legal/permit → column γ_LL (LRFR) or A2 operating (LFR).
- **Inputs:** project block; plates (number, t, steel presets incl. MBE Table 6A.6.2.1-1 unknown steels, F_y, F_u, loss per plate as thickness or %); polygon table with preview; members (any number; label, role, θ, section type and widths for the drawing, fastener type/grade/d/threads/hole size/hole making, rows × lines, pitch, gage list, WP-to-inner-row, offset, shear planes, filler); live load columns; forces typed, pasted from a spreadsheet (column mapping + preview) or pasted from a MIDAS truss force table (Elem/Load/Part/Axial; element → member and load case → DC/DW/LL mapping, summed, scale factor, preview).
- **Default model:** 5-member Warren-with-verticals lower-chord panel point L2: continuous chord L1-L2 / L2-L3 (4 lines × 6 rows, 4 in gage/pitch), diagonals at 130° and 50° (4 lines × 6 rows, 3.5 in gage, 3 in pitch, inner row 26 in from the WP), vertical at 90° (2 lines × 5 rows); 7/8 in rivets, pre-1936/unknown; two 1/2 in A36 plates.

#### Code parameters (defaults)

| Key | Method | Parameter | Default | Unit | Reference | Flag |
|---|---|---|---|---|---|---|
| `E` | Both | Modulus of elasticity of steel | 29000 | ksi | LRFD 10th Ed. 6.4.1 | verify |
| `thW` | Both | Whitmore spread angle, each side | 30 | deg | LRFD 10th Ed. 6.14.2.8 (C6.14.2.8); MBE 3rd Ed. 6A.6.12.6.7, 6A.6.12.6.8 | verify |
| `hStd` | Both | Standard hole: hole diameter minus fastener diameter | 0.0625 | in | LRFD 10th Ed. Table 6.13.2.4.2-1 | verify |
| `hOv78` | Both | Oversize hole allowance, d ≤ 7/8 in | 0.1875 | in | LRFD 10th Ed. Table 6.13.2.4.2-1 | verify |
| `hOv1` | Both | Oversize hole allowance, d = 1 in | 0.25 | in | LRFD 10th Ed. Table 6.13.2.4.2-1 | verify |
| `hOvL` | Both | Oversize hole allowance, d ≥ 1 1/8 in | 0.3125 | in | LRFD 10th Ed. Table 6.13.2.4.2-1 | verify |
| `dNet` | Both | Added to the hole diameter for net width (net width per hole = d_h + Δ) | 0.0625 | in | LRFD 10th Ed. 6.8.3 | verify |
| `fillT` | Both | Filler thickness at and above which the filler reduction applies | 0.25 | in | LRFD 10th Ed. 6.13.6.1.5 | verify |
| `fillRv` | Both | Apply the filler reduction to rivets (1 = yes, 0 = no) | 1 |  | LRFD 10th Ed. 6.13.6.1.5 (written for bolts) | verify — **least certain** |
| `U` | Both | Shear-lag factor on the Whitmore net section | 1 |  | LRFD 10th Ed. 6.13.5.2, 6.14.2.8; MBE 6A.6.12.6.7 | verify |
| `capAn` | Both | Upper limit on A_n/A_g for the Whitmore net section (connection element) | 0.85 |  | LRFD 10th Ed. 6.13.5.2 | verify — **least certain** |
| `Ubs` | Both | Block shear tension-stress factor | 1 |  | LRFD 10th Ed. 6.13.4 | verify |
| `RpD` | Both | Hole reduction factor, drilled or subpunched and reamed holes | 1 |  | LRFD 10th Ed. 6.13.4 | verify |
| `RpP` | Both | Hole reduction factor, holes punched full size | 0.9 |  | LRFD 10th Ed. 6.13.4 | verify |
| `phiSr` | LRFR | Rivets in shear | 0.8 |  | MBE 3rd Ed. 6A.6.12.6.2 | verify — **least certain** |
| `phiSb` | LRFR | High-strength bolts in shear | 0.8 |  | LRFD 10th Ed. 6.5.4.2 | verify |
| `phiBB` | LRFR | Bearing of fasteners on the gusset plate | 0.8 |  | LRFD 10th Ed. 6.5.4.2 | verify |
| `phiY` | LRFR | Tension yielding, Whitmore gross section | 0.95 |  | LRFD 10th Ed. 6.5.4.2 | verify |
| `phiU` | LRFR | Tension fracture, Whitmore net section | 0.8 |  | LRFD 10th Ed. 6.5.4.2 | verify |
| `phiBS` | LRFR | Block shear rupture | 0.8 |  | LRFD 10th Ed. 6.5.4.2 | verify |
| `phiC` | LRFR | Compression, Whitmore section | 0.9 |  | LRFD 10th Ed. 6.5.4.2 | verify |
| `phiVY` | LRFR | Shear yielding, gross plane | 1 |  | LRFD 10th Ed. 6.5.4.2; MBE 6A.6.12.6.6 | verify — **least certain** |
| `phiVU` | LRFR | Shear fracture, net plane | 0.8 |  | LRFD 10th Ed. 6.5.4.2; MBE 6A.6.12.6.6 | verify |
| `FvR0` | LRFR | Rivet nominal shear strength: built before 1936 or of unknown origin | 23 | ksi | MBE 3rd Ed. 6A.6.12.5.1, Table 6A.6.12.5.1-1 | verify — **least certain** |
| `FvR1` | LRFR | Rivet nominal shear strength: ASTM A502 Grade 1 | 29 | ksi | MBE 3rd Ed. Table 6A.6.12.5.1-1 | verify — **least certain** |
| `FvR2` | LRFR | Rivet nominal shear strength: ASTM A502 Grade 2 | 35 | ksi | MBE 3rd Ed. Table 6A.6.12.5.1-1 | verify — **least certain** |
| `cBx` | LRFR | Bolt shear coefficient, threads excluded (R_n = c A_b F_ub N_s) | 0.56 |  | LRFD 10th Ed. Eq. 6.13.2.7-1 | verify |
| `cBi` | LRFR | Bolt shear coefficient, threads included | 0.45 |  | LRFD 10th Ed. Eq. 6.13.2.7-2 | verify |
| `Fu325` | LRFR | Bolt tensile strength, F3125 Grade A325 | 120 | ksi | LRFD 10th Ed. 6.4.3.1 | verify |
| `Fu490` | LRFR | Bolt tensile strength, F3125 Grade A490 | 150 | ksi | LRFD 10th Ed. 6.4.3.1 | verify |
| `LjB` | LRFR | Bolts: connection length above which the long-joint factor applies | 38 | in | LRFD 10th Ed. 6.13.2.7 | verify |
| `RjB` | LRFR | Bolts: long-joint reduction factor | 0.83 |  | LRFD 10th Ed. 6.13.2.7 | verify |
| `LjR` | LRFR | Rivets: connection length above which the long-joint factor applies | 50 | in | MBE 3rd Ed. 6A.6.12.5.1 | verify — **least certain** |
| `RjR` | LRFR | Rivets: long-joint reduction factor | 0.8 |  | MBE 3rd Ed. 6A.6.12.5.1 | verify — **least certain** |
| `brA` | LRFR | Bearing coefficient on d t F_u | 2.4 |  | LRFD 10th Ed. Eq. 6.13.2.9-1 | verify |
| `brB` | LRFR | Bearing coefficient on L_c t F_u | 1.2 |  | LRFD 10th Ed. Eq. 6.13.2.9-2 | verify |
| `K` | LRFR | Effective length factor, Whitmore compression | 0.5 |  | LRFD 10th Ed. 6.14.2.8; MBE 3rd Ed. 6A.6.12.6.8; NCHRP W-197 | verify |
| `Om` | LRFR | Shear reduction factor, partial shear planes | 0.88 |  | MBE 3rd Ed. 6A.6.12.6.6; LRFD 10th Ed. 6.14.2.8; NCHRP W-197 | verify |
| `gDC` | LRFR | Dead load DC | 1.25 |  | MBE 3rd Ed. Table 6A.4.2.2-1 | verify |
| `gDW` | LRFR | Dead load DW | 1.5 |  | MBE 3rd Ed. Table 6A.4.2.2-1 | verify |
| `gDCmin` | LRFR | DC when it counteracts the live load effect | 0.9 |  | LRFD 10th Ed. Table 3.4.1-2 | verify — **least certain** |
| `gDWmin` | LRFR | DW when it counteracts the live load effect | 0.65 |  | LRFD 10th Ed. Table 3.4.1-2 | verify — **least certain** |
| `gInv` | LRFR | Live load, design load inventory | 1.75 |  | MBE 3rd Ed. Table 6A.4.2.2-1 | verify |
| `gOp` | LRFR | Live load, design load operating | 1.35 |  | MBE 3rd Ed. Table 6A.4.2.2-1 | verify |
| `phiCSmin` | LRFR | Lower limit on the product of condition and system factors | 0.85 |  | MBE 3rd Ed. Eq. 6A.4.2.1-3 | verify |
| `FvR0L` | LFR | Rivet design shear strength: built before 1936 or of unknown origin | 30 | ksi | FHWA-IF-09-014; AASHTO Std. Spec. 17th Ed. Table 10.56A | verify — **least certain** |
| `FvR1L` | LFR | Rivet design shear strength: ASTM A502 Grade 1 | 30 | ksi | AASHTO Std. Spec. 17th Ed. Table 10.56A | verify — **least certain** |
| `FvR2L` | LFR | Rivet design shear strength: ASTM A502 Grade 2 | 38 | ksi | AASHTO Std. Spec. 17th Ed. Table 10.56A | verify — **least certain** |
| `Fv325L` | LFR | Bolt design shear strength: A325, threads excluded | 46 | ksi | AASHTO Std. Spec. 17th Ed. Table 10.56A | verify — **least certain** |
| `Fv490L` | LFR | Bolt design shear strength: A490, threads excluded | 57 | ksi | AASHTO Std. Spec. 17th Ed. Table 10.56A | verify — **least certain** |
| `thrL` | LFR | Bolts with threads in the shear plane: factor on φF_v | 0.8 |  | AASHTO Std. Spec. 17th Ed. 10.56.1.3.2 | verify — **least certain** |
| `LjL` | LFR | Connection length above which the long-joint factor applies (rivets and bolts) | 50 | in | FHWA-IF-09-014 | verify — **least certain** |
| `RjL` | LFR | Long-joint reduction factor (rivets and bolts) | 0.8 |  | FHWA-IF-09-014 | verify — **least certain** |
| `brAL` | LFR | Bearing coefficient on d t F_u (φ included) | 1.8 |  | AASHTO Std. Spec. 17th Ed. 10.56.1.3.2 | verify — **least certain** |
| `brBL` | LFR | Bearing coefficient on L_c t F_u (φ included) | 0.9 |  | AASHTO Std. Spec. 17th Ed. 10.56.1.3.2 | verify — **least certain** |
| `phiYL` | LFR | Tension yielding, Whitmore gross section | 0.95 |  | FHWA-IF-09-014 | verify — **least certain** |
| `phiUL` | LFR | Tension fracture, Whitmore net section | 0.8 |  | FHWA-IF-09-014 | verify — **least certain** |
| `phiBSL` | LFR | Block shear rupture | 0.8 |  | FHWA-IF-09-014 | verify — **least certain** |
| `phiCL` | LFR | Compression (P_u = φ_c A_s F_cr) | 0.85 |  | AASHTO Std. Spec. 17th Ed. 10.54.1.1; FHWA-IF-09-014 | verify |
| `KL` | LFR | Effective length factor, Whitmore compression | 1.2 |  | FHWA-IF-09-014 | verify — **least certain** |
| `phiVYL` | LFR | Shear yielding, gross plane | 1 |  | FHWA-IF-09-014 | verify — **least certain** |
| `OmL` | LFR | Shear reduction factor, partial shear planes | 0.74 |  | FHWA-IF-09-014 | verify |
| `phiVUL` | LFR | Shear fracture, net plane | 0.8 |  | FHWA-IF-09-014 | verify — **least certain** |
| `A1` | LFR | Dead load factor | 1.3 |  | MBE 3rd Ed. 6B.4.3 | verify |
| `A2i` | LFR | Live load factor, inventory | 2.17 |  | MBE 3rd Ed. 6B.4.3 | verify |
| `A2o` | LFR | Live load factor, operating (also legal and permit loads) | 1.3 |  | MBE 3rd Ed. 6B.4.3 | verify |
| `A1min` | LFR | Dead load factor when dead load counteracts the live load effect | 1 |  | Judgment (not given in MBE 6B) | verify — **least certain** |

#### Needs verification (least certain defaults)

- **Rivet shear strengths, LRFR** (MBE Table 6A.6.12.5.1-1 as recalled): F_v = 23 ksi (before 1936 or unknown origin), 29 ksi (A502 Gr. 1), 35 ksi (A502 Gr. 2). The table, its row labels and any grip-length or long-joint adjustments must be checked. Rivet φ_s = 0.80.
- **Rivet long-joint reduction, LRFR:** 0.80 above 50 in (not certain the MBE applies one to rivets).
- **All LFR fastener values:** rivets φF_v = 30 ksi (unknown origin, taken equal to A502 Gr. 1), 30 (Gr. 1), 38 (Gr. 2); bolts 46 (A325), 57 (A490), × 0.80 with threads included; long-joint 0.80 above 50 in; bearing 1.8 d t F_u / 0.9 L_c t F_u.
- **LFR plate resistance factors** (φ_y 0.95, φ_u 0.80, φ_bs 0.80, φ_vy 1.00, φ_vu 0.80) and **LFR K = 1.2** for Whitmore buckling (FHWA-IF-09-014 as recalled). LFR Ω = 0.74 (FHWA) vs LRFR Ω = 0.88 (MBE/NCHRP W-197) are kept separate as the brief requires.
- **φ_vy = 1.00** for LRFR gross shear yielding of the partial plane.
- **A_n ≤ 0.85 A_g** applied to the Whitmore net section (LRFD 6.13.5.2); it governs the validation case. Since C4 (2026-10-05) a switch, code parameter `capAnOn` (default 1 = applied; 0 = A_n = W_n Σt); the ratio `capAn` remains.
- **Filler reduction applied to rivets** (LRFD 6.13.6.1.5 is written for bolts); γ is taken as t_filler / t_plate (thinnest gusset plate), an approximation of A_f/A_p.
- **Counteracting dead load factors:** γ_DC,min 0.90, γ_DW,min 0.65 (LRFR) and A1,min 1.0 (LFR) are judgment.
- **Condition and system factors** default 1.0; MBE Table 6A.4.2.4-1 lists φ_s = 0.90 for riveted members in truss bridges. Confirm what the owner applies to gusset plates.
- **Article numbers** of MBE 6A.6.12.6.x and LRFD 6.14.2.8.x sub-articles are cited as recalled.
- **Unknown-steel presets** (MBE Table 6A.6.2.1-1): before 1905 26/52, 1905–1936 30/60, 1936–1963 33/66, after 1963 36/66 ksi.

#### Confirmed

Moved here from "Needs verification" (engineer-confirmed 2026-10-05, see C4.4):

- **Whitmore section:** 30° spread from the first fastener row (the row farthest from the WP) to the row nearest the WP (code parameter `thW` now shows "engineer-confirmed 2026-10-05").
- **L_mid:** average of three lengths to the nearest fastener line of another member or the plate edge.
- **Block shear:** tension only (rectangular block).
- **Partial shear planes:** automatic planes through the top and bottom lines of chord fasteners (through the holes).
- **L_mid at a clipped Whitmore end** (C6.1 rule: closed plate outline; along the plate edge where the plate does not continue toward the WP): engineer-confirmed 2026-10-05 (see C7; closes O14).
- **L_mid along a plate edge stops at the other member's fastener field** (O18): engineer's decision 2026-10-05, implemented in C7. A field counts even when another field lies between it and the edge (engineer's decision 2026-10-05: rule kept; the tool warns in that case, C8).
- **Custom hole patterns (C10), engineer's answers 2026-10-06 (see C11):** the Whitmore far row of a staggered pattern includes the next row when it is staggered and at most one pitch away, each spread line starting at its own outer hole (rule C11, amended 2026-10-07); a path through a nearby complete row inside the band may govern the Whitmore net width (confirmed); block shear with a missing corner hole uses the rectangle and warns, and stepped block shapes are not searched (engineer's decision); the bearing "in line" test (centre offset < mean radius) is kept for staggered holes (confirmed); custom members are stored with rows / gage lines = 0 so older copies stop with an input error (decision). Still to verify: the stagger search band s_b = 2√(L d_n); not answered: a partly staggered next row (not grouped).

#### Validation (hand checks)

Validation model (`GPR.validationModel()`, also on the Validation tab): one diagonal D at θ = 45°, 2 lines × 4 rows of 7/8 in A502 Gr. 1 rivets, gage 5 in, pitch 3 in, inner row 20 in from the WP (rows at s = 20, 23, 26, 29 in), drilled standard holes d_h = 15/16 in, net width per hole 1.000 in; two 1/2 in A36 plates (F_y 36, F_u 58 ksi); plate end edge perpendicular to the diagonal at s = 30.5 in; plate side edges at t = ±8.485 in; continuous two-line chord with holes at y = 0 and y = −5 in, x = ±1.5 … ±16.5 in; rectangular plate part x = ±20 in, y = ±8 in. Forces on D: DC = +40, DW = +6, HL-93 = +60 (LRFR), HS20 = +50 (LFR), HL-93 reversal = −40 kip. Default code parameters.

| Quantity | Hand calculation | Hand | Tool |
|---|---|---|---|
| A_b | π(0.875)²/4 | 0.6013 in² | 0.6013 |
| Fastener shear, LRFR | 0.80 × (8 × 2 = 16 planes) × 29 × 0.6013 × 1.0 × 1.0 | 223.21 kip | 223.21 |
| Fastener shear, LFR | 16 × 30 × 0.6013 | 288.63 kip | 288.63 |
| Bearing per hole | 2.4(0.875)(0.5)(58) = 60.90; end row (tension): L_c = 1.5 − 0.46875 = 1.03125 → 1.2(1.03125)(0.5)(58) = 35.89; interior L_c = 3 − 0.9375 = 2.0625 → 71.78 > 60.90 | | |
| Bearing, LRFR, tension | 0.80 × 2 plates × 2 lines × (3 × 60.90 + 35.89) | 699.48 kip | 699.48 |
| Bearing, LRFR, compression | 0.80 × 2 × 8 × 60.90 (L_c to the WP side is large) | 779.52 kip | 779.52 |
| Whitmore W_g | 5 + 2(3 × 3) tan 30° = 5 + 10.392 (not clipped) | 15.392 in | 15.392 |
| Whitmore W_n | 15.392 − 2 × 1.000 | 13.392 in | 13.392 |
| Whitmore yield, LRFR | 0.95 × 36 × 15.392 × (2 × 0.5) | 526.42 kip | 526.42 |
| Whitmore fracture, LRFR | A_n = min(13.392, 0.85 × 15.392 = 13.083) = 13.083 in²; 0.80 × 58 × 13.083 × 1.0 | 607.07 kip | 607.07 |
| Block shear, per plate | A_vg = 2(10.5)(0.5) = 10.5; A_vn = (21 − 2 × 3.5 × 1.0)(0.5) = 7.0; A_tn = (5 − 1.0)(0.5) = 2.0; 0.58(58)(7.0) + 58(2.0) = 351.48; cap 0.58(36)(10.5) + 116 = 335.24 | 335.24 kip | |
| Block shear, LRFR | 0.80 × 2 × 335.24 | 536.38 kip | 536.38 |
| L1, L2, L3 | Whitmore ends at y = 14.142 ∓ 5.442 = 8.700, 19.584; middle y = 14.142; distance to the chord top line y = 0 along the 45° line = y√2: 12.304, 20.000, 27.696 | | |
| L_mid | (12.304 + 20.000 + 27.696)/3 | 20.000 in | 20.000 |
| Buckling, LRFR | r = 0.5/√12 = 0.14434; KL/r = 0.5(20)/0.14434 = 69.28; A_g = 7.696 in²/plate; P_e/P_o = π²(29000)/69.28² / 36 = 1.6564 ≥ 0.44; P_n = 0.658^(1/1.6564)(36)(7.696) = 215.20/plate; 0.90 × 2 × 215.20 | 387.35 kip | 387.36 |
| Buckling, LFR (since GLFR, 2026-12-13: K = 0.5, MBE 4th Ed. L6B.2.6.4) | KL/r = 0.5(20)/0.14434 = 69.28 ≤ C_c = √(2π²E/F_y) = 126.10; F_cr = 36[1 − 36/(4π²29000)(69.28)²] = 30.566 ksi; 0.85 × 2 × 7.696 × 30.566 (until GLFR, K = 1.2: KL/r = 166.28 > C_c; F_cr = π²E/(KL/r)² = 10.352 ksi; 135.44 kip) | 399.91 kip | 399.91 |
| Shear plane (top chord line, y = 0) | L_g = 40.0 in; 12 chord holes → L_n = 40 − 12(1.0) = 28.0 in | | |
| Shear yield, LRFR | 1.00 × 0.58 × 36 × 40 × (2 × 0.5) × 0.88 | 734.98 kip | 734.98 |
| Shear fracture, LRFR | 0.80 × 0.58 × 58 × 28 × 1.0 | 753.54 kip | 753.54 |
| Plane demand, DC | members above y = 0: D only; 40 cos 45° | 28.284 kip | 28.284 |
| RF, LRFR Inventory (D-FS, governs) | (1.00 × 223.21 − 1.25 × 40 − 1.50 × 6)/(1.75 × 60) = 164.21/105 | 1.564 | 1.564 |
| RF, LFR Inventory (D-FS, governs) | (288.63 − 1.3 × 46)/(2.17 × 50) = 228.83/108.5 | 2.109 | 2.109 |
| RF, LRFR Inventory, reversal (D-WB) | LL = −40 (compression), dead load counteracts: (387.36 + 0.90 × 40 + 0.65 × 6)/(1.75 × 40) | 6.10 | 6.10 |

Hand values were computed independently with a short node script of the formulas above (not the tool engine); the Validation tab runs the engine on the same model and compares 17 quantities (all match within 0.05 %).

**Default 5-member model results** (default parameters): LRFR Inventory HL-93 RF = 1.17 (L2-U1/L2-U3 rivet shear), LRFR Operating 1.52; LFR Inventory HS20 1.40 (L2-U1 Whitmore buckling, K = 1.2), LFR Operating 2.34. Shear plane above the chord: LRFR Inventory 1.76.

- **How verified:**
  - `node --check` on every inline script of the file (5 blocks): no failures.
  - Engine run in node on the default and validation models; 17 validation quantities match the independent hand calculation.
  - jsdom load (CDN scripts not fetched): every main tab (Summary, Drawing, Checks, Rating, Code parameters, Validation, Report, Method) and every input tab renders with no runtime error; editing t = 7/16 in and Ω = 0.80 recomputes and autosaves under `gussetRating.autosave.v1`; add member / LL column / plane / vertex; spreadsheet paste (tab with header, unknown member reported, applied); MIDAS paste (Elem/Load/Part/Axial, J-end duplicates dropped, DC1 + DC2 summed into DC); Share project info → `bridgeSuite.v1.projectMeta`, then Use shared project info in a second window fills the fields through the input handler and reaches the autosave; Export JSON; Print report builds the calc sheet. The only jsdom message is its CSS parser not understanding the `@page` margin boxes (same code as GirderDetail; browsers accept it).
  - Parser unit tests in node: tab/comma/quoted CSV with thousands separators, header detection, row-order matching, non-numeric cells, MIDAS header detection and error, project export/import round trip (identical RFs), wrong `_schema` / newer version refused, invalid inputs reported.
  - Chromium (Playwright) with MathJax 3.2.2 served locally: all 172 equations on the Checks tab and the report typeset with no MathJax errors; screenshots reviewed.
- **Open items (Phase 2/3):**
  - O1. Chord splice check and combined shear/axial/moment on a plane (NCHRP W-197); spliced chord currently checked through the gusset only.
  - O2. Whitmore clipping at adjacent members (warning only now).
  - O3. Free-edge slenderness / edge buckling; localized section loss along specific planes (loss is uniform per plate now).
  - O4. Eccentric fastener groups; unequal force sharing between plates of different thickness.
  - O5. 3D view (three.js r128) — Phase 2. (Done: see C2 below.)
  - O6. Live load concurrency: shear-plane and chord ΔF demands treat the entered member LL forces as concurrent; envelope forces from different truck positions should be entered as separate columns. (Answered 2026-10-05: kept, note added; see C4.2.)
  - O7. MIDAS import supports the long table format (Elem, Load, Part, Axial); direct .mct/result-file import is not implemented.
  - O8. All items under "Needs verification".

## 2026-10-05 — PR: claude/gusset-phase2 (PR #43: https://github.com/mlococo88/All-Structural/pull/43)

### C2. 3D view of the connection (Phase 2)   [new feature; no calculation changes]

- **Type:** display only. New "3D" tab (after Drawing) and an optional "3D view (snapshot)" section in the Report (off by default). **No engineering formula, load factor, resistance factor, parameter default, unit or code reference was changed.** The engine `<script>` (`const GPR = (function () {` … `})();`) is byte-for-byte identical to Phase 1.
- **Library:** three.js **r128**, pinned: `https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js` and `https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js`. Loaded lazily (script tags added only when the 3D tab or the report snapshot needs them; 20 s timeout). If the CDN is unreachable the 3D tab shows "The 3D view could not be loaded … All other tabs work without it." with a "Try again" button; if WebGL is unavailable it says so. All other tabs work without three.js.
- **Storage (new key only):** `gussetRating.view3d.v1` = `{ layers: {plates, members, fasteners, fillers, work, whitmore, planes, lmid, labels, dc}, transp, opacity, stub, rpt }` (3D view options and the report-snapshot checkbox; per browser, not per project). `gussetRating.autosave.v1`, `gussetRating.projects.v1` and the project export/import JSON are unchanged (no new fields in the project data). The 3D tab's "D/C for" selector writes the existing `ui.dcCase` field, the same one as the Rating input tab. `ui.otab` may now hold `'3d'` (an older copy of the tool shows an empty panel for that value until another tab is clicked).
- **What is drawn** (inches; origin at the WP, +x along the chord, +y up in the plate plane, z out of plane), all from the model and the engine geometry (`R.G`, `R.poly`, `R.ts`, `R.planes`):
  - Gusset plates: the plate polygon extruded by each plate's thickness after section loss (`R.ts`). Inner faces at z = ±max(d2/2 + filler) over the members; plate 1 on +z, plate 2 on −z, extra plates stacked outward alternately; one plate: +z only. Transparent toggle and opacity slider.
  - Members: a stub from the member end (`cut`) to the last fastener row + stub length (view option, default 12 in, minimum 1.5 in), built from the section type and its two widths: box/channel pair = two channels with webs on the plates and flanges turned in (a cover plate on the upper side if the description contains "cover"; lacing lines if it contains "lac"); built-up H/I and rolled W = flanges on the plates, web at the work line; angle/double angle = one angle per face. Missing widths: plain box sized from the outer gage lines plus edge distance (and the widest entered member out of plane), with a note. Continuous chord: the two chord stubs meet at the WP; spliced chord: 1/4 in gap at the WP, with a note. Element thicknesses, flange widths and fastener head/nut/washer sizes are nominal drawing sizes (stated under the view).
  - Fasteners at every hole (`g.holes`): one shear plane per plate → plate(s) + member element on each face; two planes → through the whole member. Rivets: shank + button heads both ends; bolts: shank + hex head + washer + hex nut.
  - Fillers (`fast.tf` > 0) between the member face and the plate(s), over the fastener field.
  - Overlays (toggles), on the +z face just above the fastener heads: work lines + WP, Whitmore section (`W.A`–`W.B`) with the 30° spread lines, L1/L2/L3 arrows, partial shear planes (also as translucent bands through the plate stack), labels (member, live-load force of the selected case with T/C, DC, DW, governing D/C and check id; plate label; SP labels).
  - Colour by D/C for the rating case selected (same scale and colours `DCOL`/`dcCls` as the 2D drawing): members = all their checks (continuous chord: CH-FS, CH-BR); plates = Whitmore, block shear, shear planes; fastener groups = fastener shear and bearing. Legend under the view and in the PNG.
- **Controls:** orbit/pan/zoom (OrbitControls), Front / Top / Side / Iso / Fit, layer chips, transparent plates + opacity, member stub length, D/C case, Screenshot (PNG; labels and legend drawn into the image; `preserveDrawingBuffer: true`). The scene is rebuilt (geometries and materials disposed) only when the model changes **and** the 3D tab is shown (or a report snapshot is needed); rendering is on demand (no animation loop); ResizeObserver handles resizing.
- **Edits to existing code (UI script; anchors for re-applying by hand):**
  - CSS: block `/* 3D view (Phase 2) */` appended before `</style>` after `@media print { .gdwg { … } }`.
  - Header pill: `…6B (LFR), Phase 1</span>` → `…6B (LFR), Phase 2</span>`; report front page `Prepared with Gusset Plate Rating (Phase 1).` → `(Phase 2).`
  - Tab bar: after `data-tab="drawing">Drawing</button>` added `<button type="button" class="tab-btn" data-tab="3d">3D</button>`; panels: after `<div class="tab-panel" id="tab-drawing"></div>` added `<div class="tab-panel" id="tab-3d"></div>`.
  - New `<script>` defining `const GP3D = (function () { … })();` inserted immediately before the UI script (`Gusset Plate Rating: user interface`).
  - `recompute()`: `… DIRTY.add(t)); crMarkStale();` → `… DIRTY.add(t)); crMarkStale(); GP3D.markDirty();`
  - `renderTab(t)`: `report: renderReportTab }[t]; if (!f) return;` / `if (t === 'report') { f(); return; }` → `report: renderReportTab, '3d': GP3D.render }[t]; if (!f) return;` / `if (t === 'report' || t === '3d') { f(); return; }`
  - `renderErrors()`: `DIRTY.clear(); drawPreview(); }` → `DIRTY.clear(); GP3D.showErrors(); drawPreview(); }`
  - `SCOPE_OUT`: removed the last item `'3D view (Phase 2)'`.
  - `crOpts()`: `o.detail = r.detail || 'full'; return o; }` → `o.detail = r.detail || 'full'; o.view3d = GP3D.reportOn(); return o; }`
  - `buildReport(o)`: before `if (o.validation) {` added `if (o.view3d) body += GP3D.reportSection(H1);`
  - `renderReportTab()`: `${CR_OPTS.map(chip).join('')}</div>` → `${CR_OPTS.map(chip).join('')}${GP3D.reportChip()}</div>`
- **Governing provision:** none (display only).
- **Check case:** results unchanged. Default 5-member model: LRFR Inventory HL-93 RF = 1.172 (L2-U1-FS), Operating 1.519; LFR Inventory HS20 1.403 (L2-U1-WB), Operating 2.342 — before and after. Validation model: LRFR Inv 1.564 / Op 2.027, LFR Inv 2.109 / Op 3.521, reversal LRFR Inv 3.759 / Op 4.872 (all D-FS) — before and after; Validation tab 17 of 17 match.
- **How verified:**
  - `node --check` on every inline script (6 blocks): pass.
  - Engine in node (engine script extracted from the file) on the default and validation models, before and after: every check's capacity (both methods, both directions), every RF of every case, the governing RF per case, the warnings and the Whitmore/L_mid/block-shear geometry written to JSON and compared — identical (`cmp`). The engine script block is byte-identical.
  - jsdom with every external resource refused (THREE undefined): all 9 tabs render; the 3D tab shows the fallback message and "Try again" with no runtime error; layer chips, view buttons, Screenshot and Try again do nothing harmful; the 3D "D/C for" select updates `ui.dcCase` and the Rating-tab select; an input error shows on the 3D tab and clears when fixed; Report: the 3D chip is present and off by default; switching it on adds a "3D view" section that says the snapshot is unavailable; Print builds; autosave keys and `ui`/`ui.rpt` fields unchanged; only new key `gussetRating.view3d.v1`; reload with the 3D tab saved as current works.
  - Chromium (Playwright, three.js r128 and OrbitControls served locally by routing the two CDN URLs): default 5-member model (Iso, Front, Top, Side, opaque plates), validation model (Iso, Front), and a variant (spliced chord, 3 plates with loss on one, A325 bolts with two shear planes, A490 bolts with a 1 in filler, W, L and missing-dimension sections). Screenshots reviewed: members on their work lines on the correct side, fasteners at the hole positions of the 2D drawing, plates on both faces of the members, Whitmore/L_mid/shear-plane overlays in the same places as the 2D drawing. PNG download and the report snapshot (1500 × 950 image) work; no page errors.
- **Other copies:** none (the new code is only in this file).
- **Open items:**
  - O5 (3D view) closed by this entry.
  - O9. The 3D member stubs use nominal element thicknesses and flange widths because Phase 1 stores only the two outer widths and a description of each section. If true section dimensions are wanted in the 3D view, section fields would have to be added to the project data (a format change needing a migration) — not done.
  - O10. Members narrower than the clear space between the plates and without a filler are drawn with the gap (noted under the view); the tool does not check fit-up.

## 2026-10-05 — PR: claude/gusset-phase3 (PR #44: https://github.com/mlococo88/All-Structural/pull/44)

### C3. CAD exchange: DXF templates, export and import (Phase 3)   [new feature; no calculation changes]

- **Type:** geometry input/output only. New "CAD (DXF)" section on the Members input tab (after the "Add member / Load 5-member template" buttons): template select + **Download template**, **Export current model**, **Import DXF…**, and **Undo import** (shown after an import until the next edit). Import opens a modal with a preview (current model and the drawing as read, side by side, same scale), the warnings, a removal checkbox when members would be removed, and a table of every change (field, current, imported); **Apply** or **Cancel**.
- **No engineering formula, load factor, resistance factor, parameter default, unit or code reference was changed.** The engine `<script>` (`const GPR = (function () {` … `})();`), the 3D `<script>` (`const GP3D`) and the BridgeXfer `<script>` are byte-for-byte identical to Phase 2. No library added (the DXF writer and reader are written by hand).
- **Storage:** no new key; `gussetRating.autosave.v1`, `gussetRating.projects.v1`, the project export/import JSON and `gussetRating.view3d.v1` are unchanged (no new fields in the project data). The template choice and the undo snapshot are kept in memory only. Apply and Undo go through the normal `autosave()`; preview and Cancel do not write anything. `P.ui.col` may hold the new section id `in-sec-cad` (collapsed state, same mechanism as every other section).
- **What Apply changes:** the plate outline (`plates.poly`); per member `ang`, `fast.nR`, `fast.nL`, `fast.p`, `fast.g`, `fast.e`, `fast.off`, and `fast.d` only when it must be inferred (see below); plus any GP-DATA value given (list in the reference below). Members added in the drawing get the default member data of `normalize()` (box 12 × 12, rivet r0 7/8 in, etc.) unless GP-DATA gives them, and **zero forces** (warning "forces needed"); members missing from the drawing are removed **only after the removal checkbox is ticked** (Apply is refused otherwise). Not changed: member forces (DC, DW, LL), live load columns, code parameters, shear-plane definitions, condition/system factors, method, report and view settings, derived-geometry overrides (a warning is given when a member with overrides changes geometry). When a member's angle changes by more than 1°, a warning says its forces are kept as entered.
- **Hole pattern fit (import):** holes are transformed into member coordinates (s along the work line, t across it, + to the left). Gage lines = clusters of t (gap > 1/16 in starts a new one; centre = median); clusters with fewer than half the holes of the largest are not lines (their holes are assigned to the nearest line). Rows = clusters of s, same rule; pitch p from the first and last well-populated rows, `p = (s_last − s_first)/round((s_last − s_first)/median spacing)`, e = s_first; every hole is assigned to the nearest grid point (row k = round((s − e)/p)). Gages = differences between line centres (stored as one value if all equal within 1e-6, else a comma list); offset = mid-point of the outer lines. A hole more than 1/16 in from its grid point, a missing grid point or two holes at one grid point make the pattern irregular: the best-fit regular pattern is imported and **every difference is listed hole by hole** (with "the model has N holes where the drawing has M"); the preview marks such holes red and missing ones dashed. The model cannot store irregular patterns, so nothing is dropped silently.
- **Fastener diameter:** circle diameter = hole diameter. If GP-DATA gives `M<n>.D` it is used; otherwise the member's current `d` is kept when its hole diameter (d + Δ_std or oversize, current code parameters) matches the median circle within 1/64 in; otherwise d is inferred as hole − Δ_std (standard holes; for oversize holes the standard size whose oversize hole matches) and rounded to 1/16 in if within 0.002 in, with a warning. Any remaining mismatch between circles and d is warned.
- **Angle:** from the GP-M<n>-WL LINE (longest if several), direction from the end nearer the WP to the farther end, rounded to 0.01°, in [0°, 360°); an equivalent current angle (equal mod 360 within 0.005°) is kept. Warning when the line misses the WP by more than 1/16 in. Without a work line the angle is the principal axis of the holes (the one of the two axes nearer the direction to the hole centroid), with a warning.
- **Plate outline:** closed LWPOLYLINE/POLYLINE (bulges and ARCs segmented at ≤ 5°), or LINE/ARC pieces joined end to end (0.01 in) with a warning; the largest of several outlines (warning); duplicate and collinear points removed (0.001 in); made counterclockwise (first vertex kept). No outline → the current outline is kept (warning).
- **Reader:** ASCII DXF R12 and later, either line ending, group codes and values trimmed, UTF-8 or Windows-1252, `\U+XXXX` and `%%d/%%p/%%c` decoded. Entities: LINE, LWPOLYLINE (bulge → arc segments), POLYLINE/VERTEX/SEQEND (2D; meshes ignored), CIRCLE, ARC, TEXT, MTEXT (formatting codes stripped, `\P` = new line). OCS extrusion (0,0,−1) mirrored. Paper-space entities ignored. INSERT → "explode blocks before export"; other entity types counted and reported; entities on other layers counted by layer. Binary DXF ("AutoCAD Binary DXF" sentinel) and DWG ("AC10xx" header) → error "save as ASCII DXF". `$INSUNITS` 1 in, 2 ft, 4 mm, 5 cm, 6 m converted to inches (warning when not inches); absent or 0 → inches assumed with a warning; other codes → error.
- **Writer:** ASCII DXF R12 (`$ACADVER` AC1009), CRLF; HEADER (`$ACADVER`, `$INSBASE`, `$EXTMIN`, `$EXTMAX`, `$LTSCALE`, `$INSUNITS` = 1); TABLES (LTYPE CONTINUOUS, DASHED, CENTER; LAYER with colours; STYLE STANDARD); empty BLOCKS; ENTITIES with POLYLINE/VERTEX/SEQEND (closed flag 1), LINE, CIRCLE, TEXT. Coordinates to 8 decimals. Non-ASCII text written as `\U+XXXX`. Work line length = max(outer row, member end) + 12 in; member outline from the member end to the outer row + 6 in, width = width in the plate plane; filler outline = fastener field + 1.5 in (when TF > 0); splice line at x = 0 when the chord is spliced; title block / notes and a WP marker on GP-NOTES; GP-DATA block to the right of the drawing.
- **Templates** (`GPDXF.TEMPLATES`, data: member ids taken from `GPR.defaults()` plus an optional outline): 5 members (the "Load 5-member template" geometry: L1-L2, L2-L3, L2-U1, L2-U3, L2-U2, default outline); 4 members chord + 2 diagonals (L1-L2, L2-L3, L2-U1, L2-U3, default outline); 4 members chord + vertical + diagonal (L1-L2, L2-L3, L2-U2, L2-U3; outline (−24,−9) (24,−9) (24,9) (33.25,28.25) (22.125,37.625) (−8,37.625) (−24,9)); 3 members chord + vertical (L1-L2, L2-L3, L2-U2; outline (−24,−9) (24,−9) (24,9) (10,32) (−10,32) (−24,9)). A template's GP-DATA writes only CHORD and per member ROLE, W, CUT, D, HOLE; the other keys are written blank (blank = keep the current value), so a template does not overwrite the project's plate, material or names.
- **Edits to existing code (anchors for re-applying by hand):**
  - CSS: block `/* CAD (DXF) exchange (Phase 3) */` (10 rules) inserted before `</style>` (after `@media (max-width: 900px) { .v3-wrap { height: 60vh; } }`).
  - New `<script>` defining `const GPDXF = (function () { … })();` inserted between the 3D script and the UI script (`Gusset Plate Rating: user interface`).
  - Modal: before `<div id="calc-rpt" class="crdoc"></div>` added `<div class="modal" id="cad-modal" hidden>…</div>` (`#cad-title`, `#cad-sub`, `#cad-body`, `#cad-cancel`, `#cad-apply`).
  - `paneMembers()`: after `data-act="tpl5">Load 5-member template</button></div></div>` added `${secHd('sec-cad', 'CAD (DXF)')}<div class="sec-body one-col" id="sec-cad">${cadPane()}</div>`.
  - New UI block `/* ---------- CAD (DXF) exchange (Phase 3) … */` (`cadPane`, `cadMsg`, `cadEdited`, `cadDownload`, `cadShow`, `cadApply`, `cadUndo`, click/change listeners) inserted before `/* ---------- paste importers ---------- */`.
  - An edit ends the undo (`cadEdited()`): `onInput`: `if (!el.dataset || !el.dataset.k) return;` → `… return; cadEdited();`; ACT click listener: `if (r === false || r === 'norebuild') return; rebuild();` → `… return; cadEdited(); rebuild();`; `loadData`: `{ P = GPR.normalize(d);` → `{ cadEdited(); P = GPR.normalize(d);`; paste Apply: `r.list.forEach(x => { const m = P.members[x.idx];` → `cadEdited(); r.list.forEach(…`; method tabs: `() => { P.method = b.dataset.meth;` → `() => { cadEdited(); P.method = b.dataset.meth;`.
  - `methodHtml()`: before `<h3>Not included in Phase 1</h3>` added `<h3>CAD (DXF) exchange</h3>` with the layer scheme (below).
  - Header pill `…6B (LFR), Phase 2</span>` → `…Phase 3</span>`; report front page `(Phase 2).` → `(Phase 3).`
- **Governing provision:** none (geometry input/output only).
- **Check case:** results unchanged. Default 5-member model: LRFR Inventory HL-93 RF = 1.172 (L2-U1-FS), Operating 1.519; LFR Inventory HS20 1.403 (L2-U1-WB), Operating 2.342 — before and after. Validation model: LRFR Inv 1.564 / Op 2.027, LFR Inv 2.109 / Op 3.521, reversal LRFR Inv 3.759 / Op 4.872 (all D-FS) — before and after. Round trip: default model → DXF → import onto the default model → 0 changes, identical RFs.
- **How verified:**
  - `node --check` on every inline script (7 blocks): pass.
  - Engine in node before and after (every check capacity, every RF, warnings, Whitmore/L_mid/block-shear geometry for the default and validation models written to JSON): `cmp` identical. Engine, 3D and BridgeXfer script blocks byte-identical.
  - Round trip in node (export → parse → map onto the same model) for the default model, the validation model, each of the 4 templates and a variant (spliced chord, 3 plates, custom steel, A325 oversize punched holes with a gage list 3, 4.5, 3, offset 0.75 in, 2 shear planes, 3/8 in filler, a 49.37° member, a one-row member, non-ASCII text): 0 changes, every geometry field equal within 1e-6, member forces identical, every RF and capacity identical. Hole positions written = engine hole positions (max difference 0).
  - ezdxf 1.4.4: every exported file (`readfile` + `audit`): 0 errors, 0 fixes; a DXF written by ezdxf (R2010, LWPOLYLINE with a bulge corner, millimetres, MTEXT with formatting) imported correctly.
  - Hand-written test DXFs, each giving the expected result/warning: LWPOLYLINE with bulges and a collinear vertex; millimetres; MTEXT with formatting + `\U+2013` + `%%d` + an unknown key + a bad value + a non KEY=VALUE line; block INSERT, SPLINE/HATCH and another layer; missing work line (angle 130° recovered from the holes); irregular patterns (one hole missing + one hole 0.25 in off; staggered); extra member M6 with GP-DATA; binary DXF; DWG; exploded plate outline + 2 members removed + splice line on a continuous chord + outline width/end mismatch + FY with a preset steel + invalid values + no `$INSUNITS`; feet with an R12 POLYLINE plate, a second closed outline and an ARC on a WL layer; varying pitch; not a DXF.
  - jsdom (CDN blocked, no `TextDecoder` → fallback decoder exercised): CAD section and 4 templates render; template and export downloads (R12, CRLF) do not touch the autosave; re-importing the export shows "nothing would change" with Apply disabled; import preview (2 SVGs, change table, warnings) and Cancel leave the model and autosave unchanged; Apply adds the member (zero forces; forces, LL columns and code parameters kept) and autosaves; Undo restores the original exactly (autosaved data identical) and hides the button; removal refused without the tick, applied with it; an edit after an import clears the undo; binary DXF and DWG show their errors without Apply; all 9 tabs render; Method tab has the layer scheme; only key `gussetRating.autosave.v1` written; Phase 2 jsdom regression test passes unchanged.
  - Chromium (Playwright): screenshots of the import preview (irregular pattern, removed members, ezdxf R2010 file) and of the Drawing tab after Apply reviewed; no page errors (only the blocked Google Fonts request).
- **Other copies:** none (the new code is only in this file).
- **Open items:**
  - O11. Irregular fastener patterns (missing, staggered or unevenly pitched holes) can only be imported as the best-fit regular grid, because the model stores rows × gage lines at one pitch. The best fit may count holes that are not in the drawing (unconservative for fastener shear and bearing); the warning lists each one. Storing irregular patterns would need new project fields (a format change with a migration) — not done. (2026-10-05: Apply now needs a confirmation tick; see C4.3.)
  - O12. Non-ASCII text is written as `\U+XXXX` (AutoCAD shows it as the character; ezdxf leaves R12 text as written).
  - O13. Opening the exported R12 file in AutoCAD and MicroStation themselves was not possible here (checked with ezdxf and with this tool's own reader).

#### DXF layer scheme (reference)

Units: inches (the import converts ft, mm, cm, m from `$INSUNITS`). Origin = work point (WP), +x along the chord (to the right), +y up. Keep the WP at 0,0. Explode blocks; save as ASCII DXF (R12 or later).

| Layer | Contents | Import |
|---|---|---|
| `GP-PLATE` | One closed polyline: the plate outline | Plate outline (largest if several; lines/arcs joined; collinear points removed; counterclockwise) |
| `GP-M<n>-WL` | LINE from the WP outward: work line of member n (n = order on the Members tab) | Member angle θ (0.01°); missing → from the hole pattern, warning |
| `GP-M<n>-BOLT` | CIRCLEs: holes of member n, diameter = hole diameter | Rows, gage lines, pitch, gages, WP to inner row, offset (1/16 in tolerance; irregular → best fit + hole-by-hole warning); d if needed |
| `GP-M<n>-OUTL` | Member outline (member end to past the last row, width in the plate plane) | Check only (width, member end) |
| `GP-SPLICE` | Chord splice line | Information (warning if the chord is continuous) |
| `GP-FILL` | Filler outlines | Information |
| `GP-DATA` | TEXT/MTEXT `KEY=VALUE` (inches, ksi; blank = keep) | Values below |
| `GP-NOTES` | Title block, notes, WP marker | Ignored |
| other | — | Ignored (counted) |

GP-DATA keys: `FORMAT` (written, ignored), `PROJECT`, `BRIDGE`, `JOINT`, `NP` (plates), `T_PLATE`, `STEEL` (A36, u1905, u1936, u1963, u1964, A572, custom), `FY`, `FU` (only with STEEL=custom), `CHORD` (continuous, spliced); per member `M<n>.NAME`, `.ROLE` (chord, web), `.SECTION` (box, H, W, L), `.DESC`, `.W` (width in the plate plane), `.D2` (width out of plane), `.CUT` (member end from WP), `.FASTENER` (r0, r1, r2, A325, A490), `.D` (fastener diameter), `.HOLE` (standard, oversize; a number = hole diameter, checked only), `.PREP` (drilled, punched), `.THREADS` (excl, incl), `.NS` (1, 2), `.TF` (filler thickness). New member: add layers `GP-M<n>-WL` and `GP-M<n>-BOLT` with the next n.

## 2026-10-05 — PR: claude/gusset-followup1 (PR #45: https://github.com/mlococo88/All-Structural/pull/45)

### C4. Engineer's answers (2026-10-05): 0.85 A_g cap switch, live-load concurrency note, DXF best-fit confirmation, confirmed geometry conventions   [calculation option added; default results unchanged]

Four items from the engineer's answers to the Phase 1–3 open questions. φ_c = φ_s = 1.0 defaults are kept (engineer: keep).

#### C4.1 Whitmore net section: A_n ≤ 0.85 A_g made a switch (code parameter `capAnOn`, default 1 = applied)

- **Before:** the Whitmore net section was always capped: A_n = min(W_n Σt, capAn × W_g Σt) with capAn = 0.85 (editable ratio).
- **After:** new code parameter `capAnOn` (Code parameters tab, group "Material and geometry", directly below `capAn`): "Apply A_n ≤ 0.85 A_g to the Whitmore net section (1 = yes, 0 = no)", default **1**, reference LRFD 10th Ed. 6.13.5.2, "verify" + "least certain" badges (same as `capAn`). 1 (any value ≥ 0.5): A_n = min(W_n Σt, capAn × W_g Σt), exactly as before. 0: A_n = W_n Σt (net Whitmore area only). The `capAn` ratio is unchanged and is used only when the switch is on. The calc sheet (Checks tab and report) shows which branch was used: the equation is `A_n = min(W_n Σt, 0.85 W_g Σt)` or `A_n = W_n Σt`, and the "where" table has a new row A_n saying "limit applied: 0.85 W_g Σt governs (W_n Σt = …)" / "limit applied: W_n Σt governs (0.85 W_g Σt = …)" / "limit is not applied (code parameter switched off)". When the switch is off, `capAn` is no longer listed among the check's parameters (`keys`); `capAnOn` always is.
- **Governing provision:** AASHTO LRFD 10th Ed. (2024) Art. 6.13.5.2 (A_n ≤ 0.85 A_g for splice and connection elements in tension); the Whitmore section per LRFD 10th Ed. Art. 6.14.2.8 and MBE 3rd Ed. Art. 6A.6.12.6.7. Whether the 0.85 limit applies to gusset plates is the engineer's decision (switch).
- **Saved data:** no format change. Code parameters are stored only as overrides in `data.code` (a key is written only when its value differs from the default) and are merged over the defaults by `GPR.prm()` (`const o = { ...PDEF }; … o[k] = +code[k]`). A project, autosave (`gussetRating.autosave.v1`), saved project (`gussetRating.projects.v1`) or exported JSON written before this change has no `capAnOn` key and therefore gets the default 1 = cap on = old behaviour. Turning the cap off writes the additive key `data.code.capAnOn = 0`. An older copy of the tool ignores the unknown key (`prm()` only copies keys that exist in `PDEF`) and applies the cap. DXF GP-DATA does not carry code parameters (unchanged).
- **Where (anchors):**
  - `PARAMS` (engine, `const PARAMS = [`): new row inserted after the `capAn` row (anchor `'Set to 1.0 if the 0.85 A_g limit is not applied to gusset plates.'],`).

    Before:

    ```js
        ['capAn', 'both', 'Material and geometry', 'A_n/A_g', 'Upper limit on A_n/A_g for the Whitmore net section (connection element)', 0.85, '', 'LRFD 10th Ed. 6.13.5.2', 1, 'Set to 1.0 if the 0.85 A_g limit is not applied to gusset plates.'],
    ```

    After:

    ```js
        ['capAn', 'both', 'Material and geometry', 'A_n/A_g', 'Upper limit on A_n/A_g for the Whitmore net section (connection element)', 0.85, '', 'LRFD 10th Ed. 6.13.5.2', 1, 'Set to 1.0 if the 0.85 A_g limit is not applied to gusset plates.'],
        ['capAnOn', 'both', 'Material and geometry', '-', 'Apply A_n ≤ 0.85 A_g to the Whitmore net section (1 = yes, 0 = no)', 1, '', 'LRFD 10th Ed. 6.13.5.2', 1, 'Yes: A_n = min(W_n Σt, (A_n/A_g limit above) × W_g Σt). No: A_n = W_n Σt (net Whitmore area only).'],
    ```
  - `capWF()` (engine, anchor `function capWF(g, meth)`): the four lines of the function.

    Before:

    ```js
        function capWF(g, meth) { const lrfr = meth === 'lrfr', phi = lrfr ? p.phiU : p.phiUL, W = g.W, An0 = W.Wn * sumT, Ag = W.Wg * sumT, An = Math.min(An0, p.capAn * Ag), Rn = Fu * An * p.U, C = phi * Rn;
          return { C, phi, sym: T`\phi_uP_{nu} = \phi_u\,F_u\,A_n\,U, \quad A_n = \min\left(W_n\textstyle\sum t,\ ${f2(p.capAn)}\,W_g\sum t\right)`, subst: T`A_n = \min(${f3(W.Wn)}(${f4(sumT)}),\ ${f2(p.capAn)}(${f3(W.Wg)})(${f4(sumT)})) = ${f3(An)}\ \text{in}^2, \quad \phi_uP_{nu} = ${f2(phi)}(${f1(Fu)})(${f3(An)})(${f2(p.U)}) = ${f1(C)}\ \text{kip}`,
            where: [whitWhere(g), wr('W<sub>n</sub>', `Net Whitmore width: W<sub>g</sub> − Σ(d<sub>h</sub> + ${f4(p.dNet)}) for the ${W.cross.length} hole${W.cross.length === 1 ? '' : 's'} on the section${W.ovN != null ? ' (overridden)' : ''}`, f3(W.Wn), 'in', W.ovN != null ? 'Override' : 'LRFD 6.8.3'), wr('U', 'Shear-lag factor', f2(p.U), '', 'LRFD 6.13.5.2'), wr('φ<sub>u</sub>', 'Resistance factor, fracture', f2(phi), '', lrfr ? 'LRFD 6.5.4.2' : 'FHWA-IF-09-014'), ...plateWhere()],
            keys: ['thW', 'dNet', 'U', 'capAn', lrfr ? 'phiU' : 'phiUL'], An, An0 }; }
    ```

    After:

    ```js
        function capWF(g, meth) { const lrfr = meth === 'lrfr', phi = lrfr ? p.phiU : p.phiUL, W = g.W, An0 = W.Wn * sumT, Ag = W.Wg * sumT, capOn = p.capAnOn >= 0.5, An = capOn ? Math.min(An0, p.capAn * Ag) : An0, Rn = Fu * An * p.U, C = phi * Rn;
          return { C, phi, sym: capOn ? T`\phi_uP_{nu} = \phi_u\,F_u\,A_n\,U, \quad A_n = \min\left(W_n\textstyle\sum t,\ ${f2(p.capAn)}\,W_g\sum t\right)` : T`\phi_uP_{nu} = \phi_u\,F_u\,A_n\,U, \quad A_n = W_n\textstyle\sum t`, subst: (capOn ? T`A_n = \min(${f3(W.Wn)}(${f4(sumT)}),\ ${f2(p.capAn)}(${f3(W.Wg)})(${f4(sumT)})) = ${f3(An)}\ \text{in}^2` : T`A_n = ${f3(W.Wn)}(${f4(sumT)}) = ${f3(An)}\ \text{in}^2`) + T`, \quad \phi_uP_{nu} = ${f2(phi)}(${f1(Fu)})(${f3(An)})(${f2(p.U)}) = ${f1(C)}\ \text{kip}`,
            where: [whitWhere(g), wr('W<sub>n</sub>', `Net Whitmore width: W<sub>g</sub> − Σ(d<sub>h</sub> + ${f4(p.dNet)}) for the ${W.cross.length} hole${W.cross.length === 1 ? '' : 's'} on the section${W.ovN != null ? ' (overridden)' : ''}`, f3(W.Wn), 'in', W.ovN != null ? 'Override' : 'LRFD 6.8.3'), wr('A<sub>n</sub>', capOn ? `Net area, A<sub>n</sub> ≤ ${f2(p.capAn)} A<sub>g</sub> limit applied: ${An < An0 - 1e-9 ? `${f2(p.capAn)} W<sub>g</sub>Σt governs (W<sub>n</sub>Σt = ${f3(An0)} in²)` : `W<sub>n</sub>Σt governs (${f2(p.capAn)} W<sub>g</sub>Σt = ${f3(p.capAn * Ag)} in²)`}` : `Net area W<sub>n</sub>Σt; the A<sub>n</sub> ≤ ${f2(p.capAn)} A<sub>g</sub> limit is not applied (code parameter switched off)`, f3(An), 'in²', 'LRFD 6.13.5.2'), wr('U', 'Shear-lag factor', f2(p.U), '', 'LRFD 6.13.5.2'), wr('φ<sub>u</sub>', 'Resistance factor, fracture', f2(phi), '', lrfr ? 'LRFD 6.5.4.2' : 'FHWA-IF-09-014'), ...plateWhere()],
            keys: ['thW', 'dNet', 'U', ...(capOn ? ['capAn'] : []), 'capAnOn', lrfr ? 'phiU' : 'phiUL'], An, An0 }; }
    ```
- **Check case (validation model, `GPR.validationModel()`, default parameters otherwise):** diagonal D, 2 lines × 4 rows, gage 5 in, pitch 3 in; two 1/2 in A36 plates (Σt = 1.0 in, F_u = 58 ksi); φ_u = 0.80 (LRFR and LFR), U = 1.0.
  - W_g = 5 + 2(3 × 3) tan 30° = 5 + 10.392 = 15.392 in; W_n = 15.392 − 2(15/16 + 1/16) = 13.392 in.
  - **Switch on (default, = before):** W_n Σt = 13.392 in²; 0.85 W_g Σt = 0.85 × 15.392 × 1.0 = 13.083 in²; A_n = min(13.392, 13.083) = **13.083 in²** (0.85 A_g governs); φ_u P_nu = 0.80 × 58 × 13.083 × 1.0 = **607.07 kip** (303.54 kip per plate).
  - **Switch off:** A_n = W_n Σt = 13.392 × (0.5 + 0.5) = **13.392 in²** (6.696 in² per plate); φ_u P_nu = 0.80 × 58 × 13.392 × 1.0 = **621.40 kip** (310.70 kip per plate). Tool: 621.402945 kip.
  - D-WF rating factors (DC 40, DW 6, HL-93 60, HS20 50 kip): LRFR Inventory (607.07 − 1.25 × 40 − 1.50 × 6)/(1.75 × 60) = 548.07/105 = 5.220 → (621.40 − 59)/105 = 562.40/105 = **5.356**; LRFR Operating 548.07/81 = 6.766 → 562.40/81 = **6.943**; LFR Inventory (607.07 − 1.3 × 46)/(2.17 × 50) = 547.27/108.5 = 5.044 → 561.60/108.5 = **5.176**; LFR Operating 547.27/65 = 8.420 → 561.60/65 = **8.640**. Reversal columns: fracture not applicable (compression).
  - **Fracture does not govern any rating** in the validation model: governing remains D-FS (LRFR Inventory 1.564, Operating 2.027; LFR Inventory 2.109, Operating 3.521; reversal 3.759 / 4.872), switch on or off.
  - Default 5-member model: only L2-U2 (vertical) changes: W_g = 21.166 in, W_n = 19.166 in, Σt = 1.0 in; on: A_n = min(19.166, 0.85 × 21.166 = 17.991) = 17.991 in², φP = 0.80 × 58 × 17.991 = 834.78 kip; off: A_n = 19.166 in², φP = 889.29 kip; RF (LRFR Inv / Op, LFR Inv / Op) 8.06 / 10.45 / 8.93 / 14.90 → 8.63 / 11.18 / 9.56 / 15.95. The diagonals L2-U1 / L2-U3 are not affected (W_n/W_g = 22.547/26.547 = 0.849 < 0.85, so W_n governs either way: 1000.86 kip). Governing RFs unchanged (LRFR Inventory 1.172 L2-U1-FS, LFR Inventory 1.403 L2-U1-WB).

#### C4.2 Live-load concurrency: note only (no calculation change)

- **Decision (engineer, 2026-10-05):** keep the calculation. Forces in one live-load column are treated as one concurrent load position for the shear-plane demand V = Σ F_i (u_i · e) and the chord ΔF = Σ F_i (u_i · u_right), as in NCHRP Web-Only Document 197 / FHWA-IF-09-014 (concurrent member forces from the same loading).
- **Text added** (constant `CONC_NOTE`, defined after `demandHtml()`): "Forces in each live-load column are treated as concurrent (same load position). If envelope forces are entered, verify they are concurrent; envelopes of different load positions may be unconservative or conservative."
  - Forces input tab, `paneForces()`: after `<p class="note">Unfactored, total for the joint (both gusset plates). LL includes impact (IM) and distribution. Positive = tension.</p>` added `<p class="note">${CONC_NOTE} This applies to the shear-plane checks and the chord force difference ΔF.</p>`.
  - Calc sheet (Checks tab and report), `demandHtml(c)`: after the demand table, for checks without a member (`c.mem == null`: the chord ΔF checks CH-FS / CH-BR and every shear-plane check) added `<p class="note-p"><b>Live load concurrency.</b> ${CONC_NOTE}</p>`. Member checks are unchanged.
  - `demandHtml()` return line (anchor `return `<p class="note-p"><b>Demand.</b>`):

    Before:

    ```js
      return `<p class="note-p"><b>Demand.</b> ${what}.</p><div class="tscroll"><table class="tbl narrow"><thead><tr><th>Load</th><th class="right">Value (kip)</th></tr></thead><tbody><tr><td class="lbl">DC</td><td class="val">${f2(c.dem.DC)}</td></tr><tr><td class="lbl">DW</td><td class="val">${f2(c.dem.DW)}</td></tr>${P.ll.map((l, k) => `<tr><td class="lbl">${esc(l.name)} (LL+IM)</td><td class="val">${f2(c.dem.LL[k])}</td></tr>`).join('')}</tbody></table></div>`;
    }
    ```

    After:

    ```js
      return `<p class="note-p"><b>Demand.</b> ${what}.</p><div class="tscroll"><table class="tbl narrow"><thead><tr><th>Load</th><th class="right">Value (kip)</th></tr></thead><tbody><tr><td class="lbl">DC</td><td class="val">${f2(c.dem.DC)}</td></tr><tr><td class="lbl">DW</td><td class="val">${f2(c.dem.DW)}</td></tr>${P.ll.map((l, k) => `<tr><td class="lbl">${esc(l.name)} (LL+IM)</td><td class="val">${f2(c.dem.LL[k])}</td></tr>`).join('')}</tbody></table></div>${c.mem != null ? '' : `<p class="note-p"><b>Live load concurrency.</b> ${CONC_NOTE}</p>`}`;
    }
    const CONC_NOTE = 'Forces in each live-load column are treated as concurrent (same load position). If envelope forces are entered, verify they are concurrent; envelopes of different load positions may be unconservative or conservative.';
    ```
- **Governing provision:** none changed (text only). **Check case:** results unchanged (engine dump identical, see How verified).

#### C4.3 DXF import: irregular hole pattern needs a confirmation before Apply

- **Before:** an irregular pattern was imported as the best-fit regular grid with a hole-by-hole warning only; Apply was enabled whenever there were changes.
- **After:** `GPDXF.toModel()` returns `irregular: [{ n, tag }]`, one entry per member whose best-fit grid differs from the drawing (`fitPattern(...).issues` not empty: a hole moved off its grid position by more than 1/16 in, a grid position with no hole (added by the fit), or several holes at one grid position). The import dialog then shows a red box with the checkbox `#cad-fit-ok`: "I confirm the best-fit regular grid is acceptable for M3 (L2-U1), … (the model may count holes not in the drawing, which is unconservative for fastener shear and bearing). Required to apply." Apply stays disabled until it is ticked (`cadApplyState()`, re-evaluated on the checkbox `change`), and `cadApply()` itself refuses (alert "Tick the box to confirm the best-fit regular hole pattern, or Cancel.", model and autosave unchanged) when it is not ticked. The removed-members checkbox (`#cad-rm-ok`) is unchanged. Imports with regular patterns are unaffected.
- **Where (anchors):** `toModel()`: `const nm = P.members.length, newMembers = [], removed = [], added = [];` → `…, added = [], irregular = [];`; before `if (F.issues.length) W.push(` added `if (F.issues.length) irregular.push({ n, tag });`; `return { Q, changes, warnings: W, errors: E, removed, added, fits, raw, present };` → `… removed, added, irregular, fits, raw, present };` (and the comment above `function toModel`). UI below.
  - `cadShow()` / `cadApply()` / change listener:

    Before:

    ```js
      const pv = GPDXF.previewPair(P, res), ch = res.changes, W = res.warnings, rm = res.removed;
      $('#cad-apply').hidden = false; $('#cad-apply').disabled = !ch.length; $('#cad-modal').hidden = false;
    function cadApply() {
      const res = CAD_RES; if (!res || res.error) return;
    document.addEventListener('change', e => { if (e.target.id === 'cad-tpl') { CAD_TPL = e.target.value; return; } if (e.target.id !== 'cad-file') return; const f = e.target.files[0]; if (!f) return; const rd = new FileReader();
    ```

    After:

    ```js
      const pv = GPDXF.previewPair(P, res), ch = res.changes, W = res.warnings, rm = res.removed, irr = res.irregular || [];
        ${irr.length ? `<div class="alert fail"><label class="ck-row" style="padding:0"><input type="checkbox" id="cad-fit-ok"><label for="cad-fit-ok">I confirm the best-fit regular grid is acceptable for <b>${irr.map(r => esc(r.tag)).join(', ')}</b> (the model may count holes not in the drawing, which is unconservative for fastener shear and bearing). Required to apply.</label></label></div>` : ''}
      $('#cad-apply').hidden = false; cadApplyState(); $('#cad-modal').hidden = false;
    /* Apply is enabled only with changes and, for an irregular hole pattern, the best-fit confirmation ticked */
    const cadFitOk = res => !(res.irregular || []).length || !!($('#cad-fit-ok') || {}).checked;
    function cadApplyState() { const res = CAD_RES, b = $('#cad-apply'); if (!b || !res || res.error) return; b.disabled = !res.changes.length || !cadFitOk(res); }
    function cadApply() {
      const res = CAD_RES; if (!res || res.error) return;
      if (!cadFitOk(res)) { alert('Tick the box to confirm the best-fit regular hole pattern, or Cancel.'); cadApplyState(); return; }
    document.addEventListener('change', e => { if (e.target.id === 'cad-tpl') { CAD_TPL = e.target.value; return; } if (e.target.id === 'cad-fit-ok') { cadApplyState(); return; } if (e.target.id !== 'cad-file') return; const f = e.target.files[0]; if (!f) return; const rd = new FileReader();
    ```
  - The checkbox line is inserted directly after the removed-members `${rm.length ? `<div class="alert fail">…Required to apply.</label></label></div>` : ''}` line in `cadShow()`.
  - `methodHtml()`: "An irregular pattern is imported as the best-fit regular pattern and every difference is listed hole by hole." → "…hole by hole; Apply stays disabled until the box confirming the best-fit grid is ticked."
- **Governing provision:** none (input control; LRFD 10th Ed. 6.13.2.7 fastener shear and 6.13.2.9 bearing are the checks that would be unconservative with extra holes). **Check case:** test file `13_varying_pitch.dxf` (pitch 3.1 in with holes ±0.1–0.2 in off the grid on M3): checkbox for "M3 (L2-U1)", Apply disabled; `cadApply()` refused; ticked → enabled → applied. `06_irregular.dxf` (M4 one hole moved, one missing; M5 4 missing): checkbox for "M4 (L2-U3), M5 (L2-U2)"; Apply disabled (also no changes). `07_extra_member.dxf` (regular): no checkbox, Apply enabled.

#### C4.4 Geometry conventions confirmed by the engineer (2026-10-05)

- Confirmed: Whitmore 30° spread from the first fastener row (the row farthest from the WP, where the member force enters the plate) to the row nearest the WP; L_mid = average of three lengths to the nearest fastener line of another member or the plate edge; block shear for tension only; automatic shear planes through the top and bottom chord fastener lines. See "Confirmed" (under "Needs verification" in C1).
- In the tool only `thW` (Whitmore spread angle) carried a "verify" badge for these conventions. It now shows "engineer-confirmed 2026-10-05" (green badge) on the Code parameters tab and "engineer-confirmed 2026-10-05" in the Status column of the report's code-parameter table. The L_mid, block-shear and shear-plane conventions had no badge or "verify" note in the tool (only in this fix log), so nothing else in the tool changed. Every other parameter keeps its flags (rivet strengths, LFR K, LFR φ factors, fastener values and the rest remain "verify" / "least certain").
  - `PARAMS` row `thW` and the row mapping:

    Before:

    ```js
        ['thW', 'both', 'Material and geometry', '\\theta_W', 'Whitmore spread angle, each side', 30, 'deg', 'LRFD 10th Ed. 6.14.2.8 (C6.14.2.8); MBE 3rd Ed. 6A.6.12.6.7, 6A.6.12.6.8', 0, 'Spread from the outer fasteners of the row farthest from the work point to the row nearest it.'],
      ].map(r => ({ key: r[0], meth: r[1], grp: r[2], sym: r[3], desc: r[4], def: r[5], unit: r[6], ref: r[7], unc: !!r[8], note: r[9] }));
    ```

    After:

    ```js
        ['thW', 'both', 'Material and geometry', '\\theta_W', 'Whitmore spread angle, each side', 30, 'deg', 'LRFD 10th Ed. 6.14.2.8 (C6.14.2.8); MBE 3rd Ed. 6A.6.12.6.7, 6A.6.12.6.8', 0, 'Spread from the outer fasteners of the row farthest from the work point to the row nearest it.', 'engineer-confirmed 2026-10-05'],
      ].map(r => ({ key: r[0], meth: r[1], grp: r[2], sym: r[3], desc: r[4], def: r[5], unit: r[6], ref: r[7], unc: !!r[8], note: r[9], conf: r[10] || '' }));
    ```
  - `renderParams()`: `<td><span class="badge warn">verify</span>${p.unc ?` → `<td>${p.conf ? `<span class="badge pass" title="Convention confirmed by the engineer">${esc(p.conf)}</span>` : '<span class="badge warn">verify</span>'}${p.unc ?`
  - `crParams()`: `<td>verify${p.unc ? '; least certain' : ''}` → `<td>${p.conf ? esc(p.conf) : 'verify'}${p.unc ? '; least certain' : ''}`
- **Governing provision:** none changed (status label only; θ_W = 30° per LRFD 10th Ed. 6.14.2.8 / MBE 3rd Ed. 6A.6.12.6.7 unchanged).

#### How verified (C4)

- `node --check` on every inline script (7 blocks): pass.
- Engine dump in node, before (main 60b469a) and after, default and validation models, default parameters: every check capacity (both methods, both directions), every RF, warnings, shear-plane demands, Whitmore W_g / W_n / L_mid and block-shear lengths written to JSON: `cmp` identical. With `capAnOn = 0` the only differences are L2-U2-WF (default model) and D-WF (validation model), values as in the check case above; governing RFs and warnings unchanged.
- Old saved data (jsdom): main (60b469a) with the validation model and overrides `{Om: 0.8, capAn: 0.9, phiSr: 0.75}`: its autosave blob and its exported project JSON (no `capAnOn` key) loaded into the new file (autosave at boot; JSON through Import): `data.code` unchanged, `capAnOn` resolves to 1, every capacity, RF, warning and Whitmore / L_mid value identical to main; default model identical to main.
- jsdom UI: `capAnOn` row (value 1, LRFD 10th Ed. 6.13.5.2, verify + least certain); `thW` row shows "engineer-confirmed 2026-10-05" and no "verify" (only parameter so marked); D-WF calc sheet shows "limit applied … 0.85 W_g Σt governs", 607.1 kip; typing 0 stores `code.capAnOn = 0` (autosave format `{data, name}` unchanged), D-WF shows "not applied", 621.4 kip; concurrency note on the Forces tab, in SP1-Y and CH-FS calc sheets and in the report, not on member checks; DXF irregular-pattern tests as in C4.3; all other gp3 test DXFs: checkbox shown only when `irregular` is not empty.
- Phase 1–3 regression scripts re-run on the new file: Phase 3 jsdom CAD test (31 PASS, no runtime errors), DXF test cases and round trips (output identical to main), Phase 2 and Phase 1 jsdom smoke tests (every tab and input tab renders; validation 17 of 17 match; only differences are the expected page-size changes and paste timestamps).
- **Other copies:** none.
- **Open items:** O6 (live-load concurrency) is answered: kept as is, with the note (C4.2). O11 (irregular DXF patterns) is now guarded by the confirmation (C4.3); the model still cannot represent irregular patterns.

## 2026-10-05 — PR: claude/gusset-templates2 (PR #46: https://github.com/mlococo88/All-Structural/pull/46)

### C5. DXF templates: heel joint and upper-chord panel points   [new templates; no calculation changes]

- **Type:** template data and template builder only. Three entries added to `GPDXF.TEMPLATES` (CAD (DXF) section on the Members tab, Template select, now 7 entries; the existing four keep their order, labels and output):
  - `t2h` "2 members: heel joint, chord ends + end post": bottom chord **L0-L1** (role chord, 0°, copy of L2-L3: box 18 × 14, 6 rows × 4 lines, p = 4, g = 4, e = 1.5) and end post **L0-U1** (web, 50°, copy of L2-U3: box 14 × 12 "2 C12 laced", member end 24.5, 6 × 4, p = 3, g = 3.5, e = 26). **CHORD = spliced** (see "Heel joint: chord mode" below). Plate outline (−6, −9) (24, −9) (24, 9) (33.25, 28.25) (22.125, 37.625) (−6, 9): left edge 6 in left of the WP (7.5 in from the first chord row), top-right corner the same as the default diagonal's, left edge rising along the end post.
  - `t5u` "5 members: upper chord + vertical + two diagonals (members below)": U1-U2 (chord, 180°), U2-U3 (chord, 0°), U2-L1 (230°), U2-L3 (310°), U2-L2 (270°); copies of L1-L2, L2-L3, L2-U1, L2-U3, L2-U2. Outline = default outline mirrored about the chord, counterclockwise: (−24, 9) (−24, −9) (−33.25, −28.25) (−22.125, −37.625) (22.125, −37.625) (33.25, −28.25) (24, −9) (24, 9). Chord continuous.
  - `t4u` "4 members: upper chord + vertical + diagonal (Pratt, members below)": U1-U2 (180°), U2-U3 (0°), U2-L2 (270°), U2-L3 (310°); outline = the `t4v` outline mirrored: (−24, 9) (−24, −9) (−8, −37.625) (22.125, −37.625) (33.25, −28.25) (24, −9) (24, 9). Chord continuous.
- **Forces:** the existing templates take their members (with their forces) from `GPR.defaults()` by id; forces are not written to the DXF (no force keys in GP-DATA), so they only exist in `templateModel()`. Members of the new templates get **zero forces** (DC = DW = 0, every LL column 0); no balanced set is invented (a heel joint cannot be balanced by its two members without the bearing reaction).
- **No engineering formula, load factor, resistance factor, parameter default, unit or code reference was changed.** The engine `<script>` (`const GPR`), the 3D `<script>` (`const GP3D`), the BridgeXfer and project-info scripts are byte-identical to main (5c1a078). No storage key or saved-data format changed; no library added.
- **Where (anchors):**
  - `GPDXF.TEMPLATES` (anchor `const TEMPLATES = [`): after the `t3` entry (`… [-10, 32], [-24, 9]] }` → `… [-10, 32], [-24, 9]] },`) added the comment `/* templates with their own member list (mem): … */` and the three entries:

    ```js
        { key: 't2h', label: '2 members: heel joint, chord ends + end post', short: '2-member heel joint, chord ends at the joint + end post', file: 'gusset_template_2-member_heel.dxf', chord: 'spliced',
          mem: [{ from: 'L2-L3', id: 'L0-L1' }, { from: 'L2-U3', id: 'L0-U1' }], poly: [[-6, -9], [24, -9], [24, 9], [33.25, 28.25], [22.125, 37.625], [-6, 9]] },
        { key: 't5u', label: '5 members: upper chord + vertical + two diagonals (members below)', short: '5-member upper chord panel point, members below', file: 'gusset_template_5-member_upper_chord.dxf',
          mem: [{ from: 'L1-L2', id: 'U1-U2' }, { from: 'L2-L3', id: 'U2-U3' }, { from: 'L2-U1', id: 'U2-L1', ang: 230 }, { from: 'L2-U3', id: 'U2-L3', ang: 310 }, { from: 'L2-U2', id: 'U2-L2', ang: 270 }],
          poly: [[-24, 9], [-24, -9], [-33.25, -28.25], [-22.125, -37.625], [22.125, -37.625], [33.25, -28.25], [24, -9], [24, 9]] },
        { key: 't4u', label: '4 members: upper chord + vertical + diagonal (Pratt, members below)', short: '4-member upper chord panel point, vertical + diagonal below', file: 'gusset_template_4-member_upper_chord_vert_diag.dxf',
          mem: [{ from: 'L1-L2', id: 'U1-U2' }, { from: 'L2-L3', id: 'U2-U3' }, { from: 'L2-U2', id: 'U2-L2', ang: 270 }, { from: 'L2-U3', id: 'U2-L3', ang: 310 }],
          poly: [[-24, 9], [-24, -9], [-8, -37.625], [22.125, -37.625], [33.25, -28.25], [24, -9], [24, 9]] }
    ```
  - `templateModel()`:

    Before:

    ```js
        d.members = t.ids.map(id => d.members.find(m => m.id === id)); if (t.poly) d.plates.poly = t.poly.map(q => q.slice());
    ```

    After:

    ```js
        if (t.mem) { d.members = t.mem.map(o => { const { from, ...ov } = o; return GPR.deepMerge(JSON.parse(JSON.stringify(d.members.find(m => m.id === from))), { ...ov, F: { DC: 0, DW: 0, LL: d.ll.map(() => 0) } }); }); if (t.chord) d.chord = t.chord; }
        else d.members = t.ids.map(id => d.members.find(m => m.id === id)); if (t.poly) d.plates.poly = t.poly.map(q => q.slice());
    ```
  - Download file name (UI click listener, `if (id === 'cad-dl-tpl')`): ``cadDownload(GPDXF.exportTemplate(t.key).text, `gusset_template_${…}.dxf`)`` → ``cadDownload(GPDXF.exportTemplate(t.key).text, t.file || `gusset_template_${…}.dxf`)`` (the file names of the four existing templates are unchanged).
  - `methodHtml()`, "CAD (DXF) exchange": "download a template (3, 4 or 5 members), export" → "download a template (lower chord with 3, 4 or 5 members; upper chord with 4 or 5 members below the chord; heel joint with the chord ending at the joint, chord “spliced”), export".
- **Heel joint: chord mode.** "continuous" needs exactly two chord members (validation error with one), so the heel template uses the existing **"spliced"** mode: the single chord member is checked like a web member for its **full force** through the gusset plates (fastener shear and bearing on all its fasteners, Whitmore yielding / fracture / buckling, block shear), and there is no chord ΔF check. That is the correct load path for a chord that ends at the joint. Results checked (template geometry, test forces 100 kip): L0-L1 W_g = 25.633 (clipped at the bottom edge y = −9 and at the left sloping edge, (1.5, 16.633)); block shear L_vg = 2 × 22.5 = 45.0 (inner row x = 1.5 to the right plate edge x = 24, the chord pulls out to the right), L_tg = 12.0; L0-U1 W_g = 20.236 (clipped both sides), L_mid = (8.384 + 16.874 + 25.114)/3 = 16.790 (two ends stop at the chord fastener field, one at the left plate edge); SP1 (y = 6) carries only L0-U1, demand = F cos 50° = 0.643 F; SP2 (y = −6) has no member on its loaded side ("not applicable"). See open items O14–O17 for what the engineer should confirm.
- **Upper chord (members below).** Every check of `t5u` / `t4u` equals the corresponding check of `t5` / `t4v` (lower chord) with the same forces on corresponding members (all capacities, both methods and directions, all RFs, Whitmore W_g / W_n, L_mid, block-shear lengths), with the loaded shear plane being "below" (SP2) instead of "above" (SP1): automatic planes through the chord fastener lines, demand from the members below. 2D drawing and 3D view (plate below the chord, members pointing down, L_mid arrows up to the chord fastener field) checked in Chromium.
- **Governing provision:** none changed (LRFD 10th Ed. 6.14.2.8 Whitmore and MBE 3rd Ed. 6A.6.12.6.5–6A.6.12.6.8 block shear, partial shear planes and L_mid are applied by the unchanged engine).
- **Check case (hand check, `t5u`, member U2-L3 at 310°):** 6 rows × 4 lines, p = 3, g = 3.5, e = 26, 7/8 in rivets (d_h = 0.9375, d_h + 1/16 = 1.0). g_s = 3 × 3.5 = 10.5, L = 5 × 3 = 15; half width = 5.25 + 15 tan 30° = 13.910; centre c = 26(cos 310°, sin 310°) = (16.713, −19.917), across-member direction v = (0.766, 0.643). End A = c − 13.910 v = (6.057, −28.858) (inside); end B is clipped at the plate edge (24, −9)–(33.25, −28.25) at t = +11.659: B = (25.644, −12.422). **W_g = 13.910 + 11.659 = 25.570 in**, W_n = 25.570 − 4 × 1.0 = **21.570 in** (tool: 25.570 / 21.570). L_mid, direction toward the WP (−0.643, 0.766): from A to the U2-L2 fastener field edge x = 2.5: (6.057 − 2.5)/0.643 = 5.533 (y = −24.62, within −28 … −14); from the midpoint (15.851, −20.640) to the chord fastener field y = −6: (−6 + 20.640)/0.766 = 19.112; from B: (−6 + 12.422)/0.766 = 8.384; **L_mid = (5.533 + 19.112 + 8.384)/3 = 11.010 in** (tool: 11.010; lower-chord L2-U3 in `t5`: 11.010). Before/after: the four existing templates and the default and validation models are unchanged (see How verified).
- **How verified:**
  - `node --check` on every inline script (7 blocks): pass. Script blocks 0–4 (MathJax config, BridgeXfer, project info, `GPR`, `GP3D`) byte-identical to main.
  - Existing templates `t5`, `t4d`, `t4v`, `t3`: exported DXF and `templateModel()` JSON before (main 5c1a078) and after: `cmp` identical. Engine dump (every capacity, RF, warning, shear-plane demand, Whitmore / L_mid / block-shear geometry) for the default and validation models: `cmp` identical.
  - Round trip in node for all 7 templates and the default, validation and variant models (export → parse → `toModel` onto the same model): 0 changes, geometry equal within 1e-6, forces and every RF identical. Importing each new template onto the default 5-member model gives the expected removed-member list and "angle changes … forces kept" warnings (member names are blank in templates and keep the current names, as for the existing templates).
  - ezdxf 1.4.4 `readfile` + `audit` of all 7 template files: 0 errors, 0 fixes.
  - Mirror check in node: `t5` vs `t5u` (23 checks) and `t4v` vs `t4u` (17 checks), same forces: 0 differences after swapping SP1/SP2.
  - jsdom: Template select lists 7 templates; Download for each gives the expected file name and text identical to `GPDXF.exportTemplate()`; localStorage unchanged (only `gussetRating.autosave.v1`); Method tab text; no runtime errors. Phase 3 jsdom CAD test re-run: all pass except its "4 templates" count (now 7, expected).
  - Chromium (Playwright): Drawing tab and 3D view (iso, front) of each new template reviewed; no page errors (only the blocked Google Fonts request).
- **Other copies:** none.
- **Open items (engine behaviour found while checking; not changed, engineer to decide):**
  - O14. (Closed by C6.1, 2026-10-05; rule engineer-confirmed 2026-10-05, see C7.) L_mid at a Whitmore end that lies on the plate edge depends on the edge's orientation: on a bottom horizontal edge the ray runs along the edge (lower-chord L1-L2: 25.5 in), on a sloping edge it is 0 (heel L0-L1: L_mid = (7.5 + 7.5 + 0)/3 = 5.0 in), and on a **top horizontal edge it is NaN ("outside the plate")**. For a continuous chord this does not matter (the chord's Whitmore is not used). It does when the chord is "spliced" at an upper-chord joint: the default model mirrored to an upper chord with CHORD = spliced gives L1-L2-WB / L2-L3-WB capacity NaN and RF NaN, and a NaN RF is skipped when the governing check is picked (the lower-chord equivalent has L_mid = 10.833 in and a finite RF). Unconservative if that check would govern. The new templates do not trigger it (upper-chord templates are continuous; the heel template is a lower chord).
  - O15. (Partly done in C6.3: warning reworded.) Heel joint wording: the "spliced" mode is the right load path, but its texts speak of a splice: the warning "Chord spliced at the joint … any splice plates are ignored … The chord splice check is not in Phase 1", the 3D note "chord spliced at the joint; drawn with a small gap at the work point", and the DXF writer draws a GP-SPLICE line at x = 0 (information layer) in the heel template. Cosmetic; a "chord ends at the joint" option or wording would need a UI/engine change.
  - O16. (Note added in C6.3; no combined check.) Heel joint shear plane SP1 (top chord fastener line): the demand is the end post's horizontal component only. At a heel the vertical component (≈ 0.77 F of the end post) also crosses this plane as a normal force and is not balanced by another member (it goes to the bearing); the partial-shear-plane check (MBE 6A.6.12.6.6) does not combine shear with normal force (the NCHRP W-197 combined check is listed as out of scope). Engineer to confirm whether a combined check or another plane (e.g. vertical, between the chord end and the end post) is needed for heel joints.
  - O17. (Note added in C6.3.) Heel joint equilibrium: with real forces the joint-equilibrium note always shows a residual (the bearing reaction), as for a panel-point load. The chord member is drawn from the WP (member end ≥ 0 in the input), not from its actual end left of the WP.

## 2026-10-05 — PR: claude/gusset-lmid-fix (PR #47: https://github.com/mlococo88/All-Structural/pull/47)

### C6. L_mid at clipped Whitmore ends, checks that cannot be computed, heel-joint notes   [calculation change: L_mid at clipped Whitmore ends; default and validation results unchanged]

Engineer's decisions (2026-10-05) on open items O14, O16, O17 (see C5).

#### C6.1 L_mid: one rule for every Whitmore point (closes O14)

- **Problem:** the length from a Whitmore end clipped at the plate edge depended on the orientation of that edge. `rayExit()` used the even-odd test `pip()`, which treats a bottom edge as inside and a top edge as outside. Results: on a bottom horizontal edge the ray ran along the edge (lower chord, 25.5 in); on a top horizontal edge it was **NaN** ("outside the plate"); on a sloping edge with the ray pointing out of the plate it was **0** (heel chord: L_mid = (7.5 + 7.5 + 0)/3 = 5.0 in). The NaN made the Whitmore buckling capacity and RF NaN, and the NaN RF was **skipped** when the governing check was picked (unconservative). The 0 shortened L_mid (unconservative).
- **Rule chosen (Method tab and calc sheet):** each of the three points (both Whitmore ends, clipped or not, and the middle) is measured the same way, parallel to the member toward the WP, to the nearest fastener-field outline of another member (a continuous chord's field counts as one, unchanged) or the plate edge, with the plate taken as its **closed** outline:
  1. The plate edge that a clipped end lies on does not stop the line, and a line running along an edge stays in the plate (top and bottom edges now give the same length).
  2. If the plate does not continue from the end toward the WP at all (the end is on an edge or corner and the line would leave the plate at once), the length is measured **along the plate edge** from the end, over the consecutive edges that advance toward the WP, until a fastener-field outline is crossed or the edge turns away (no further advance). The length is the distance gained parallel to the member (projection), so it is comparable with the straight lengths. If neither direction along the edge advances, the length is 0.
  - Why this rule: rule 1 is the existing rule for unclipped ends applied to the closed plate, which removes the edge-orientation dependence without changing any unclipped length. Rule 2 measures the free length of plate beyond the Whitmore section in the member direction at the clipped end; the alternatives were 0 (unconservative, shorter L) or dropping the point from the average (changes the L_mid definition). In every model tested it gave a length no shorter than the old rule wherever the old rule gave a number, and the result depends only on the geometry relative to the point and the member direction, so a mirrored or rotated joint gives the same L_mid.
- **Governing provision (verify):** L_mid = average of L1, L2, L3 per NCHRP Web-Only Document 197 and MBE 3rd Ed. Art. 6A.6.12.6.8 (Whitmore compression, K = 0.5); LRFD 10th Ed. Art. 6.14.2.8 and 6.9.4.1.1 (P_n); LFR: Std. Spec. 17th Ed. Art. 10.54.1.1, FHWA-IF-09-014 (K = 1.2). The documents do not state how to measure from a Whitmore end that lies on the plate edge; the rule above is this tool's interpretation (verify). No formula, factor, K, φ or code reference was changed.
- **Before:** `L_i = rayExit(q, −u, poly)` (NaN when `rayExit` returned null), then the nearest fastener-field crossing.
- **After:** `L_i = lmidLen(q, −u, poly, fields of the other members)` (new geometry function, rules 1 and 2 above).
- **Results that change** (every other result of the 56 models tested is identical, see How verified):
  - Heel template `t2h`, chord L0-L1 (W_g = 25.633 in, both ends clipped): L1/L2/L3 = 7.5 / 7.5 / **0** → 7.5 / 7.5 / **7.5** (top end on the sloping left edge: along the edge to (−6, 9), gain 7.5 in); **L_mid 5.000 → 7.500 in**; L0-L1-WB φP_n LRFR 817.51 → **801.53 kip**, LFR 741.76 → **688.48 kip**.
  - Upper-chord templates `t5u` / `t4u` with CHORD = spliced, chords U1-U2 / U2-U3: the end on the top edge NaN → 25.5 in; **L_mid NaN → 10.833 in** (= lower chord); U1-U2-WB / U2-U3-WB φP_n NaN → **798.66 kip** LRFR, **605.13 kip** LFR.
  - `t5u` / `t4u` continuous: chord L_mid NaN → 18.333 in (= lower chord); not used by any check (no Whitmore checks for a continuous chord).
  - Default model, validation model and the four lower-chord templates (continuous and spliced): **no change** (every capacity, RF, warning, W_g, W_n, L1–L3, L_mid, block-shear length). Governing: default LRFR Inventory 1.172 (L2-U1-FS), LFR Inventory 1.403 (L2-U1-WB); validation 1.564 / 2.109 (D-FS). Validation tab: 17 of 17 match (no hand value changed).
- **Check case (a), heel template `t2h`, chord L0-L1** (0°, 6 rows × 4 lines, p = 4, g = 4, e = 1.5; two 1/2 in A36 plates, E = 29000 ksi): g_s = 12, L = 20, half width = 6 + 20 tan 30° = 17.547 in; Whitmore line x = 1.5, centre y = 0; bottom end clipped at y = −9; top end clipped at the left sloping edge (−6, 9)–(22.125, 37.625): y = 9 + 7.5 × 28.625/28.125 = 16.633; **W_g = 25.633 in**. L1 (bottom end, along the bottom edge y = −9 to x = −6) = 7.5; L2 (middle (1.5, 3.817) to the left edge x = −6) = 7.5; L3 (top end: the line toward −x leaves the plate at once; along the edge to the corner (−6, 9), where the next edge is vertical) gain = 1.5 − (−6) = 7.5. **Before L_mid = (7.5 + 7.5 + 0)/3 = 5.000; after (7.5 + 7.5 + 7.5)/3 = 7.500 in.**
  - LRFR per plate: A_g = 25.633 × 0.5 = 12.817 in², r = 0.5/√12 = 0.14434 in. Before: KL/r = 0.5 × 5.0/0.14434 = 17.32; P_e = π²(29000)(12.817)/17.32² = 12228 kip; P_o = 36 × 12.817 = 461.40; P_e/P_o = 26.50 ≥ 0.44 → P_n = 0.658^(1/26.50) × 461.40 = 454.17; φP_n = 0.90 × 2 × 454.17 = **817.51 kip**. After: KL/r = 25.98; P_e = 5434.6; P_e/P_o = 11.78; P_n = 445.29; φP_n = **801.53 kip**.
  - LFR: C_c = √(2π²E/F_y) = 126.10. Before: KL/r = 1.2 × 5.0/0.14434 = 41.57; F_cr = 36[1 − 36/(4π² × 29000) × 41.57²] = 34.044 ksi; C = 0.85 × 25.633 × 1.0 × 34.044 = **741.76 kip**. After: KL/r = 62.35; F_cr = 31.599; C = **688.48 kip**.
  - RF of L0-L1-WB with test forces (all members compression: DC −100, DW −10, HL-93 −100, HS20 −80 kip): LRFR Inv / Op 3.871 / 5.019 → **3.780 / 4.900**; LFR Inv / Op 3.449 / 5.757 → **3.142 / 5.245**. Governing unchanged: LRFR 2.235 / 2.897 (L0-L1-FS), LFR 0.632 / 1.054 (L0-U1-WB).
- **Check case (b), spliced upper chord** (`t5u`, CHORD = spliced, U1-U2 at 180°, same fasteners as L1-L2): Whitmore line x = −1.5, centre y = 0, ends y = ±17.547; top end clipped at the top edge y = +9: **W_g = 9 + 17.547 = 26.547 in**. L1 (top end, direction +x along the top edge y = 9 to the corner (24, 9)) = 25.5 (before: NaN); L2 (middle (−1.5, −4.274) to the U2-U3 fastener field x = 1.5) = 3.0; L3 (bottom end (−1.5, −17.547) to the U2-L2 field x = 2.5) = 4.0. **L_mid: before NaN; after (25.5 + 3.0 + 4.0)/3 = 10.833 in** (lower chord L1-L2 in `t5` spliced: 10.833, unchanged).
  - LRFR: A_g = 13.274 in²/plate; KL/r = 0.5 × 10.833/0.14434 = 37.53; P_e = 2697.6; P_o = 477.85; P_e/P_o = 5.645; P_n = 443.70; φP_n = 0.90 × 2 × 443.70 = **798.66 kip** (before NaN). LFR: KL/r = 90.07 ≤ 126.10; F_cr = 26.817 ksi; C = 0.85 × 26.547 × 1.0 × 26.817 = **605.13 kip** (before NaN).
  - RF (test forces as in (a)): before NaN (skipped); after LRFR 3.764 / 4.879, LFR 2.662 / 4.444. Governing (U2-L2-FS 0.464 / 0.602 / 1.255 / 2.094) unchanged because the WB check does not govern here; in main it was skipped, so it would not have been reported even if it governed.
- **Check case (c), default and validation models:** no Whitmore end of a member that has Whitmore checks lies on a plate edge with the ray leaving the plate or running along a top edge, so every L1–L3 is unchanged: default L2-U1 / L2-U3 5.533 / 19.112 / 8.384 → L_mid 11.010; L2-U2 8 / 8 / 8 → 8.000; validation D 12.304 / 20.000 / 27.696 → 20.000 (hand value unchanged). No capacity or RF changes; governing RFs as listed above.

#### C6.2 A check that applies but cannot be computed is an error, never skipped

- **Problem:** `gov` (engine), `minRF`, the status bar, Summary, Rating tab, rating matrix, D/C colours (2D and 3D) and the report all reduced RFs with `r.RF < best.r.RF`; a NaN RF never compares lower, so a NaN check was skipped (or, if met first, stuck as "governing" with a NaN shown as "—"). A Whitmore section whose centre is outside the plate dropped the WY/WF/WB checks with only a warning, and a block-shear gage line outside the plate was reported as "not applicable".
- **After:**
  - `rfOne()` returns `null` only when the check is legitimately not applicable for the case (live load effect zero, or of the sign the limit state does not apply to; a check marked `na`, e.g. a shear plane with no member on its loaded side, a single-gage-line block shear). When the check applies but the capacity, dead load demand, live load effect, live load factor, RF or D/C is not finite, or the check itself failed (`c.err`), it returns `{ err: reason }`.
  - Whitmore centre outside the plate: WY, WF and WB checks are created with `err` (the warning is kept). Block shear with an outer gage line outside the plate: `err` instead of `na` (single gage line stays `na`).
  - `gov[j]`: if any check that applies to case j has `err`, the case is **incomplete**: `gov[j] = { c, r, inc, low }` with `c, r` = the first failed check, `inc` = all failed checks, `low` = lowest computed RF (kept for information, not displayed as the rating). `R.incomplete` lists every failed check/case.
  - UI: status bar "Rating incomplete: N checks could not be computed" (error state, "!"), case chips "incomplete"; method tab label "error"; Summary head "Rating incomplete", Lowest rating factor "Incomplete — Not determined", per-case "incomplete" with the failed check ids, a red list of the failed checks with the reason and the cases; member table "error". Checks tab: "error" badge and "Could not be computed: <reason>" alert, error rows in the RF table; "Collapse all but RF < 1 and errors". Rating tab: governing "incomplete / Not determined; could not be computed: <ids>"; matrix cells "error", Governing row "incomplete". D/C colours: a failed check counts as D/C = ∞ (red), captions say "> 1.00 or could not be computed". Report: per-check "not determined … ERROR", Governing line "not determined, rating incomplete".
- **Governing provision:** none changed (MBE 3rd Ed. Eq. 6A.4.2.1-1 and 6B.4.1-1 unchanged; only how a non-number is reported).
- **Check case (1a only, 1b not applied, scratch build):** spliced upper chord `t5u` with the forces of (a)/(b). Main: governing LRFR Inv 0.464 / Op 0.602, LFR Inv 1.255 / Op 2.094 (U2-L2-FS) with U1-U2-WB / U2-U3-WB = NaN silently skipped. 1a alone: all four cases "incomplete (U1-U2-WB, U2-U3-WB): the buckling resistance is not a number (L_mid = not a number, W_g = 26.547 in)", no governing RF shown. 1a + 1b (this PR): 0.464 / 0.602 / 1.255 / 2.094 (U2-L2-FS), U1-U2-WB computed (3.764 / 4.879 / 2.662 / 4.444).
- Results of models with no failed check are unchanged (all 56 dumps: only C6.1 differences).

#### C6.3 Heel-joint notes (text only; closes O16, O17 as notes; O15 in part)

- Joint equilibrium (Forces tab note and Summary card): with one chord member: "The joint has one chord member (the chord ends at the joint, e.g. a heel joint): the residual is the bearing (support) reaction, not an input error."
- Shear planes through a chord fastener line (automatic "above"/"below") when there is one chord member, calc sheet (Checks tab and report): "Heel joint. Shear only. At a heel joint the end-post vertical component (F sin θ) also crosses this plane and is balanced by the bearing reaction; check combined effects separately if they may govern."
- Warning with CHORD = spliced and one chord member: "Chord ends at the joint (single chord member): the chord member is checked like a web member for its full force through the gusset plates (chord mode "spliced at the joint"); there is no chord force-difference (ΔF) check." (two or more chord members: old text). The stored chord value stays "spliced". The 3D note and the DXF GP-SPLICE line (O15) are unchanged.

#### Where (anchors) and exact code

All changes are in `Gusset Plate Rating.html`. Engine (`const GPR`): new `lmidLen()` after `raySeg()` (anchor `function segSeg(a, b, c, d) {`); `compute()` L_mid block (anchor `// L_mid: from the two ends`), block-shear `B.geoErr`, Whitmore-outside error checks (anchor `warn.push(\`Member ${nm}: ${g.W.err}\`)`), block-shear `err`/`na`, heel warning (anchor `P.chord === 'spliced' && chordIdx.length`), `gov` / `incomplete` (anchor `checks.forEach(c => { c.rf = CASES.map`); `capWB()` `why`; `rfOne()` split into `rfOne()` + `rfCalc()`. 3D (`const GP3D`): `govOf` and the colour caption. UI: `eqmNote()`, helpers after `rfBadge`, `minRF`, `chkStatus`, `renderStatus()`, `renderSummary()`, `dcOf()`, `svgDrawing()` (L_mid polyline), `renderDrawing()` caption, `demandHtml()`, `checkBody()`, `renderChecks()`, `ratingMatrix()`, `renderRating()`, `methodHtml()` (L_mid bullet), `buildReport()`.

Exact before/after (unified diff against main 3fd27e8, zero context lines):

```diff
@@ -1325,0 +1326,27 @@ const GPR = (function () {
+  /* L_mid length from a point q of the Whitmore section (an end, clipped or not, or the middle) along the unit direction d (toward the WP), to the nearest
+     fastener-field outline in `stops` or the plate edge. The plate is the closed outline, so the edge a clipped end lies on is not a stop and a ray running
+     along an edge stays in the plate. If the plate does not continue from q in direction d (q on an edge or corner, d pointing out of the plate), the length
+     is measured along the plate edge from q, over the edges that advance in direction d, and is the distance gained in direction d.
+     Orientation-independent: the result depends only on the geometry relative to q and d. */
+  function lmidLen(q, d, poly, stops) {
+    const n = poly.length, cand = [0, ...lineHits(q, d, poly)];
+    poly.forEach(v => { const w = sub(v, q); if (Math.abs(crs(d, w)) < 1e-7) cand.push(dot(w, d)); });
+    const u = []; cand.filter(t => t > -1e-7).sort((a, b) => a - b).forEach(t => { if (!u.length || t - u[u.length - 1] > 1e-7) u.push(t); });
+    let L = 0; for (let k = 0; k + 1 < u.length; k++) { if (!inside(add(q, mul(d, (u[k] + u[k + 1]) / 2)), poly)) break; L = u[k + 1]; }
+    if (L > 1e-7) { let what = 'plate edge';
+      stops.forEach(st => { const fd = st.poly; for (let k = 0; k < fd.length; k++) { const t = raySeg(q, d, fd[k], fd[(k + 1) % fd.length]); if (t != null && t < L - 1e-9) { L = t; what = `fastener line of ${st.name}`; } } });
+      return { L, what, end: add(q, mul(d, L)) }; }
+    // the plate does not continue from q in direction d: walk along the plate edge in both directions, keep the larger gain
+    let vi = poly.findIndex(v => vlen(sub(v, q)) < 1e-6), ei = vi < 0 ? poly.findIndex((a, k) => distSeg(q, a, poly[(k + 1) % n]) < 1e-6) : -1;
+    let best = { L: 0, what: 'plate edge (the plate does not extend toward the work point from this point)', end: q };
+    if (vi < 0 && ei < 0) return best;
+    [1, -1].forEach(s => { let idx = vi >= 0 ? vi + s : (s > 0 ? ei + 1 : ei), cur = q, hit = null; const path = [q];
+      for (let step = 0; step < n; step++) { const v = poly[((idx % n) + n) % n], e = sub(v, cur), le = vlen(e);
+        if (le < 1e-9) { idx += s; continue; }
+        if (dot(e, d) <= 1e-9 * le) break;   // this edge does not advance toward the work point
+        let tm = 1, w = null; stops.forEach(st => { const fd = st.poly; for (let k = 0; k < fd.length; k++) { const t = raySeg(cur, e, fd[k], fd[(k + 1) % fd.length]); if (t != null && t < tm) { tm = t; w = st.name; } } });
+        if (w) { hit = w; cur = add(cur, mul(e, tm)); path.push(cur); break; }
+        cur = v; path.push(cur); idx += s; }
+      const L = dot(sub(cur, q), d);
+      if (L > best.L + 1e-9) best = { L, what: hit ? `fastener line of ${hit}, measured along the plate edge` : 'plate edge, measured along the edge', end: cur, path }; });
+    return best; }
@@ -1474,5 +1501,3 @@ const GPR = (function () {
-        // L_mid: from the two ends and the middle of the Whitmore section, parallel to the member, toward the work point
-        const dir = mul(g.u, -1), pts = [['end 1', W.A], ['middle', add(W.A, mul(sub(W.B, W.A), 0.5))], ['end 2', W.B]];
-        W.L3 = pts.map(([nm, q]) => { let best = rayExit(q, dir, poly), what = 'plate edge'; if (best == null) { best = NaN; what = 'outside the plate'; }
-          stops.forEach(st => { if (st.j.includes(i)) return; const fd = st.poly; for (let k = 0; k < 4; k++) { const t = raySeg(q, dir, fd[k], fd[(k + 1) % 4]); if (t != null && t < best - 1e-9) { best = t; what = `fastener line of ${st.name}`; } } });
-          return { nm, q, L: best, what, end: add(q, mul(dir, best)) }; });
+        // L_mid: from the two ends (clipped or not) and the middle of the Whitmore section, parallel to the member, toward the work point (same rule for every point: lmidLen)
+        const dir = mul(g.u, -1), pts = [['end 1', W.A], ['middle', add(W.A, mul(sub(W.B, W.A), 0.5))], ['end 2', W.B]], other = stops.filter(st => !st.j.includes(i));
+        W.L3 = pts.map(([nm, q]) => ({ nm, q, ...lmidLen(q, dir, poly, other) }));
@@ -1486 +1511 @@ const GPR = (function () {
-        if (L1 == null || L2 == null) { B.ok = false; B.why = 'An outer gage line at the inner row is outside the plate.'; }
+        if (L1 == null || L2 == null) { B.ok = false; B.geoErr = true; B.why = 'An outer gage line at the inner row is outside the plate.'; }
@@ -1575 +1600 @@ const GPR = (function () {
-        where: [whitWhere(g), wr('L<sub>mid</sub>', `Average of L<sub>1</sub>, L<sub>2</sub>, L<sub>3</sub> from the Whitmore ends and middle toward the work point, parallel to the member: ${W.L3.map(z => `${f3(z.L)} (${escH(z.what)})`).join(', ')}${W.ovL != null ? ' (overridden)' : ''}`, f3(L), 'in', W.ovL != null ? 'Override' : 'NCHRP W-197; MBE 6A.6.12.6.8'),
+        where: [whitWhere(g), wr('L<sub>mid</sub>', `Average of L<sub>1</sub>, L<sub>2</sub>, L<sub>3</sub> from the Whitmore ends and middle toward the work point, parallel to the member: ${W.L3.map(z => `${f3(z.L)} (${escH(z.what)})`).join(', ')}${W.ovL != null ? ' (overridden)' : ''}${W.clipA || W.clipB ? `. Whitmore end clipped at the plate edge: measured by the same rule as an unclipped end; the plate edge the end lies on does not stop the line${W.L3.some(z => z.path) ? ', and where the plate does not continue toward the work point from that end the length is measured along the plate edge (distance gained parallel to the member)' : ''}` : ''}`, f3(L), 'in', W.ovL != null ? 'Override' : 'NCHRP W-197; MBE 6A.6.12.6.8'),
@@ -1577 +1602 @@ const GPR = (function () {
-        keys: ['thW', 'E', lrfr ? 'K' : 'KL', lrfr ? 'phiC' : 'phiCL'], per, Pn }; }
+        keys: ['thW', 'E', lrfr ? 'K' : 'KL', lrfr ? 'phiC' : 'phiCL'], per, Pn, ...(isFinite(C) ? {} : { why: `the buckling resistance is not a number (L_mid = ${isFinite(L) ? f3(L) + ' in' : 'not a number'}, W_g = ${isFinite(W.Wg) ? f3(W.Wg) + ' in' : 'not a number'})` }) }; }
@@ -1622 +1647,4 @@ const GPR = (function () {
-      } else warn.push(`Member ${nm}: ${g.W.err}`);
+      } else { warn.push(`Member ${nm}: ${g.W.err}`); const why = `${g.W.err} The Whitmore section could not be placed.`;
+        mk({ id: `${nm}-WY`, ls: 'wy', grp: 'Whitmore tension', mem: i, who: nm, title: `${nm}: Whitmore section, tension yielding`, dirs: '+', dem, err: why, cap: {} });
+        mk({ id: `${nm}-WF`, ls: 'wf', grp: 'Whitmore tension', mem: i, who: nm, title: `${nm}: Whitmore section, tension fracture`, dirs: '+', dem, err: why, cap: {} });
+        mk({ id: `${nm}-WB`, ls: 'wb', grp: 'Whitmore compression', mem: i, who: nm, title: `${nm}: Whitmore section, compression buckling`, dirs: '-', dem, err: why, cap: {} }); }
@@ -1624 +1652 @@ const GPR = (function () {
-      else mk({ id: `${nm}-BS`, ls: 'bs', grp: 'Block shear', mem: i, who: nm, title: `${nm}: block shear rupture (tension)`, dirs: '+', dem, na: g.B.why, cap: {} });
+      else mk({ id: `${nm}-BS`, ls: 'bs', grp: 'Block shear', mem: i, who: nm, title: `${nm}: block shear rupture (tension)`, dirs: '+', dem, ...(g.B.geoErr ? { err: g.B.why } : { na: g.B.why }), cap: {} });
@@ -1636 +1664,2 @@ const GPR = (function () {
-    } else if (P.chord === 'spliced' && chordIdx.length) warn.push('Chord spliced at the joint: each chord member is checked like a web member for its full force through the gusset plates only; any splice plates are ignored (conservative). The chord splice check is not in Phase 1.');
+    } else if (P.chord === 'spliced' && chordIdx.length === 1) warn.push('Chord ends at the joint (single chord member): the chord member is checked like a web member for its full force through the gusset plates (chord mode "spliced at the joint"); there is no chord force-difference (ΔF) check.');
+    else if (P.chord === 'spliced' && chordIdx.length) warn.push('Chord spliced at the joint: each chord member is checked like a web member for its full force through the gusset plates only; any splice plates are ignored (conservative). The chord splice check is not in Phase 1.');
@@ -1648,2 +1677,6 @@ const GPR = (function () {
-    const gov = CASES.map((cs, j) => { let best = null; checks.forEach(c => { const r = c.rf[j]; if (r && (!best || r.RF < best.r.RF)) best = { c, r }; }); return best; });
-    return { errors: [], warnings: warn, P, p, poly, ts, Np, Fy, Fu, G, holes, planes, checks, cases: CASES, gov, eqm, span, stops };
+    // governing check per case. A check that applies to the case but could not be computed (r.err) is never skipped: the case is then incomplete,
+    // gov[j] = { c, r } of the first failed check (r.err set), inc = every failed check, low = lowest computed RF (for information only).
+    const gov = CASES.map((cs, j) => { let best = null; const inc = []; checks.forEach(c => { const r = c.rf[j]; if (!r) return; if (r.err) { inc.push({ c, r }); return; } if (!best || r.RF < best.r.RF) best = { c, r }; });
+      return inc.length ? { c: inc[0].c, r: inc[0].r, inc, low: best } : best ? { ...best, inc } : null; });
+    const incomplete = checks.flatMap(c => c.rf.map((r, j) => r && r.err ? { c, j, err: r.err } : null).filter(Boolean));
+    return { errors: [], warnings: warn, P, p, poly, ts, Np, Fy, Fu, G, holes, planes, checks, cases: CASES, gov, incomplete, eqm, span, stops };
@@ -1658 +1691,3 @@ const GPR = (function () {
-  function rfOne(c, cs, p, fac) { const L = c.dem.LL[cs.k]; if (!isFinite(L) || Math.abs(L) < 1e-9) return null;
+  /* rating factor of check c for rating case cs: null = not applicable (no live load effect, or the limit state does not apply in its direction);
+     { err } = applies but could not be computed (non-finite capacity, demand, factor, RF or D/C, or the check itself failed: c.err) */
+  function rfOne(c, cs, p, fac) { const L = c.dem.LL[cs.k]; if (!isFinite(L)) return { err: `the live load effect (${cs.name}) is not a number` }; if (Math.abs(L) < 1e-9) return null;
@@ -1659,0 +1695 @@ const GPR = (function () {
+    if (c.err) return { err: c.err };
@@ -1660,0 +1697,4 @@ const GPR = (function () {
+    const r = rfCalc(c, cs, p, fac, cap, d, L), why = !isFinite(cap.C) ? (cap.why || `the resistance is not a number (C = ${cap.C})`) : !(isFinite(r.DC ?? r.D) && isFinite(r.DW ?? 0)) ? 'the dead load demand is not a number'
+      : !isFinite(cs.g) ? 'the live load factor is not a number' : !isFinite(r.RF) ? `the rating factor is not a number (RF = ${r.RF})` : !isFinite(r.DCr) ? `D/C is not a number (resistance C = ${f1(r.C)} kip)` : '';
+    return why ? { ...r, err: why } : r; }
+  function rfCalc(c, cs, p, fac, cap, d, L) {
@@ -1857 +1897 @@ const GP3D = (function () {
-    const govOf = pred => { let b = null; R.checks.forEach(c => { if (!pred(c)) return; const r = c.rf[j]; if (r && (!b || r.DCr > b.dc)) b = { dc: r.DCr, id: c.id }; }); return b; };
+    const govOf = pred => { let b = null; R.checks.forEach(c => { if (!pred(c)) return; const r = c.rf[j]; const dc = r && (r.err ? Infinity : r.DCr); if (r && (!b || dc > b.dc)) b = { dc, id: c.id }; }); return b; };   // could not be computed: Infinity (red)
@@ -2011 +2051 @@ const GP3D = (function () {
-    c.innerHTML = (V.useDC && cs ? `Colours: governing D/C for <b>${esc(cs.label)}</b> (members: all their limit states; plates: Whitmore, block shear and shear planes; fasteners: shear and bearing): <span style="color:${DCOL.pass}">■</span> ≤ 0.85, <span style="color:${DCOL.warn}">■</span> 0.85 to 1.00, <span style="color:${DCOL.fail}">■</span> &gt; 1.00, <span style="color:${DCOL.na}">■</span> not applicable for this case. ` : '')
+    c.innerHTML = (V.useDC && cs ? `Colours: governing D/C for <b>${esc(cs.label)}</b> (members: all their limit states; plates: Whitmore, block shear and shear planes; fasteners: shear and bearing): <span style="color:${DCOL.pass}">■</span> ≤ 0.85, <span style="color:${DCOL.warn}">■</span> 0.85 to 1.00, <span style="color:${DCOL.fail}">■</span> &gt; 1.00 or could not be computed, <span style="color:${DCOL.na}">■</span> not applicable for this case. ` : '')
@@ -2721 +2761,3 @@ function updateAuto() { $$('[data-auto]').forEach(el => { const [a, i, k] = el.d
-function eqmNote() { const bad = R.eqm.filter(e => e.rel > 0.02); return `<p class="hint${bad.length ? '' : ' static'}">Joint equilibrium of the member forces (ΣF): ${R.eqm.map(e => `${esc(e.name)} ${f1(e.R)} kip`).join(', ')}.${bad.length ? ' A residual can be an applied panel-point load (e.g. a floorbeam reaction); otherwise check the forces. Shear-plane demands use only the members on the loaded side.' : ''}</p>`; }
+const oneChord = () => P.members.filter(m => m.role === 'chord').length === 1;   // chord ends at the joint (heel joint)
+const HEEL_EQM = 'The joint has one chord member (the chord ends at the joint, e.g. a heel joint): the residual is the bearing (support) reaction, not an input error.';
+function eqmNote() { const bad = R.eqm.filter(e => e.rel > 0.02); return `<p class="hint${bad.length ? '' : ' static'}">Joint equilibrium of the member forces (ΣF): ${R.eqm.map(e => `${esc(e.name)} ${f1(e.R)} kip`).join(', ')}.${bad.length ? (oneChord() ? ' ' + HEEL_EQM + ' Shear-plane demands use only the members on the loaded side.' : ' A residual can be an applied panel-point load (e.g. a floorbeam reaction); otherwise check the forces. Shear-plane demands use only the members on the loaded side.') : ''}</p>`; }
@@ -2735,2 +2777,3 @@ const caseIdx = () => R.cases.map((c, j) => j);
-function minRF(c) { let b = null; c.rf.forEach((r, j) => { if (r && (!b || r.RF < b.r.RF)) b = { r, j }; }); return b; }
-function chkStatus(c) { if (c.na) return 'na'; const b = minRF(c); return b ? rfCls(b.r.RF) : 'na'; }
+/* lowest RF of a check over the cases; a case that applies but could not be computed (r.err) comes first and is never skipped */
+function minRF(c) { let b = null; c.rf.forEach((r, j) => { if (!r) return; if (r.err) { if (!b || !b.r.err) b = { r, j }; return; } if (b && b.r.err) return; if (!b || r.RF < b.r.RF) b = { r, j }; }); return b; }
+function chkStatus(c) { if (c.na) return 'na'; const b = minRF(c); return b ? rCls(b.r) : 'na'; }
@@ -2737,0 +2781,7 @@ const rfBadge = (rf, lbl) => rf == null ? '<span class="badge na">n/a</span>' :
+const ERR_BADGE = '<span class="badge fail" title="Could not be computed">error</span>';
+const rCls = r => r == null ? 'na' : r.err ? 'fail' : rfCls(r.RF);                 // class of one rating result (error = fail colour)
+const rTxt = r => r == null ? '—' : r.err ? 'error' : f2(r.RF);                    // text of one rating result
+const govInc = g => !!(g && g.inc && g.inc.length);                               // rating case incomplete (a check that applies could not be computed)
+const govTxt = g => !g ? '—' : govInc(g) ? 'incomplete' : f2(g.r.RF);
+const govIds = g => !g ? '' : govInc(g) ? g.inc.map(x => x.c.id).join(', ') : g.c.id;
+const incNote = () => { const n = new Set(R.incomplete.map(x => x.c.id)).size; return n ? `${n} check${n > 1 ? 's' : ''} could not be computed` : ''; };
@@ -2741,3 +2791,3 @@ function renderStatus() {
-  const low = R.gov.filter(Boolean), worst = low.slice().sort((a, b) => a.r.RF - b.r.RF)[0], nFail = low.filter(g => g.r.RF < 1).length;
-  const v = !worst ? { cls: 'pass', ico: '–', t: 'No live load effect to rate' } : nFail ? { cls: 'fail', ico: '✕', t: `${nFail} rating case${nFail > 1 ? 's' : ''} with RF < 1.00` } : { cls: 'pass', ico: '✓', t: 'All rating factors ≥ 1.00' };
-  const chips = R.cases.map((c, j) => { const g = R.gov[j]; return `<button type="button" class="chip ${g ? rfCls(g.r.RF) : ''}" data-goto="${g ? g.c.id : ''}" title="${esc(c.label)}${g ? ': ' + esc(g.c.title) : ''}"><b>${g ? f2(g.r.RF) : '—'}</b>${esc(c.meth.toUpperCase())} ${esc(c.lvl)}, ${esc(c.name)}</button>`; }).join('');
+  const low = R.gov.filter(g => g && !govInc(g)), worst = low.slice().sort((a, b) => a.r.RF - b.r.RF)[0], nFail = low.filter(g => g.r.RF < 1).length;
+  const v = R.incomplete.length ? { cls: 'fail', ico: '!', t: `Rating incomplete: ${incNote()}` } : !worst ? { cls: 'pass', ico: '–', t: 'No live load effect to rate' } : nFail ? { cls: 'fail', ico: '✕', t: `${nFail} rating case${nFail > 1 ? 's' : ''} with RF < 1.00` } : { cls: 'pass', ico: '✓', t: 'All rating factors ≥ 1.00' };
+  const chips = R.cases.map((c, j) => { const g = R.gov[j]; return `<button type="button" class="chip ${g ? rCls(g.r) : ''}" data-goto="${g ? g.c.id : ''}" title="${esc(c.label)}${g ? ': ' + (govInc(g) ? 'incomplete, could not be computed: ' + esc(govIds(g)) : esc(g.c.title)) : ''}"><b>${govTxt(g)}</b>${esc(c.meth.toUpperCase())} ${esc(c.lvl)}, ${esc(c.name)}</button>`; }).join('');
@@ -2745 +2795 @@ function renderStatus() {
-  ['both', 'lrfr', 'lfr'].forEach(m => { const el = document.querySelector(`.mtab-s[data-s="${m}"]`); if (!el) return; const gs = R.gov.filter((g, j) => g && (m === 'both' || R.cases[j].meth === m)); const mn = gs.length ? Math.min(...gs.map(g => g.r.RF)) : null; el.textContent = P.method === m && mn != null ? f2(mn) : ''; el.className = 'mtab-s' + (P.method === m && mn != null ? (mn < 1 ? ' fail' : mn < 1.2 ? ' warn' : ' pass') : ''); });
+  ['both', 'lrfr', 'lfr'].forEach(m => { const el = document.querySelector(`.mtab-s[data-s="${m}"]`); if (!el) return; const gs = R.gov.filter((g, j) => g && (m === 'both' || R.cases[j].meth === m)); if (gs.some(govInc)) { el.textContent = P.method === m ? 'error' : ''; el.className = 'mtab-s' + (P.method === m ? ' err' : ''); return; } const mn = gs.length ? Math.min(...gs.map(g => g.r.RF)) : null; el.textContent = P.method === m && mn != null ? f2(mn) : ''; el.className = 'mtab-s' + (P.method === m && mn != null ? (mn < 1 ? ' fail' : mn < 1.2 ? ' warn' : ' pass') : ''); });
@@ -2751,2 +2801,2 @@ function renderSummary() {
-  const low = R.gov.filter(Boolean), worst = low.slice().sort((a, b) => a.r.RF - b.r.RF)[0], nFail = low.filter(g => g.r.RF < 1).length;
-  const head = `<div class="sc"><div class="sc-head ${nFail ? 'fail' : 'pass'}"><div class="sc-verdict"><span class="sc-ico">${nFail ? '✕' : '✓'}</span><div><h2>${nFail ? `${nFail} of ${R.cases.length} rating case${R.cases.length > 1 ? 's' : ''} below 1.00` : low.length ? 'All rating factors are at least 1.00' : 'No rating cases'}</h2>
+  const low = R.gov.filter(g => g && !govInc(g)), worst = low.slice().sort((a, b) => a.r.RF - b.r.RF)[0], nFail = low.filter(g => g.r.RF < 1).length, nInc = R.gov.filter(govInc).length, inc = nInc > 0;
+  const head = `<div class="sc"><div class="sc-head ${nFail || inc ? 'fail' : 'pass'}"><div class="sc-verdict"><span class="sc-ico">${inc ? '!' : nFail ? '✕' : '✓'}</span><div><h2>${inc ? `Rating incomplete: ${incNote()} (${nInc} of ${R.cases.length} rating case${R.cases.length > 1 ? 's' : ''} affected)` : nFail ? `${nFail} of ${R.cases.length} rating case${R.cases.length > 1 ? 's' : ''} below 1.00` : low.length ? 'All rating factors are at least 1.00' : 'No rating cases'}</h2>
@@ -2754,2 +2804,2 @@ function renderSummary() {
-    <div class="sc-gov"><div class="k">Lowest rating factor</div><div class="v ${worst && worst.r.RF < 1 ? 'fail' : 'pass'}">${worst ? f2(worst.r.RF) : '—'}</div><div class="w">${worst ? `${esc(R.cases[R.gov.indexOf(worst)].label)}; ${esc(worst.c.id)}` : ''}</div></div></div>
-    <div class="kq">${R.cases.map((c, j) => { const g = R.gov[j]; return `<div><span>${esc(c.label)}</span><b class="${g ? 'n-' + rfCls(g.r.RF) : ''}">${g ? f2(g.r.RF) : '—'}</b> <small class="n-dim">${g ? esc(g.c.id) : ''}</small></div>`; }).join('')}</div></div>`;
+    <div class="sc-gov"><div class="k">Lowest rating factor</div>${inc ? `<div class="v fail">Incomplete</div><div class="w">Not determined: ${esc(incNote())}; see below.</div>` : `<div class="v ${worst && worst.r.RF < 1 ? 'fail' : 'pass'}">${worst ? f2(worst.r.RF) : '—'}</div><div class="w">${worst ? `${esc(R.cases[R.gov.indexOf(worst)].label)}; ${esc(worst.c.id)}` : ''}</div>`}</div></div>
+    <div class="kq">${R.cases.map((c, j) => { const g = R.gov[j]; return `<div><span>${esc(c.label)}</span><b class="${g ? 'n-' + rCls(g.r) : ''}">${govTxt(g)}</b> <small class="n-dim">${g ? esc(govIds(g)) : ''}</small></div>`; }).join('')}</div></div>`;
@@ -2756,0 +2807 @@ function renderSummary() {
+  const errC = R.incomplete.length ? `<div class="alert fail"><b>Rating incomplete. These checks apply but could not be computed; the governing rating factor of the affected cases is not determined.</b><ul class="err-list">${[...new Set(R.incomplete.map(x => x.c))].map(c => `<li><a href="#" data-goto="${esc(c.id)}">${esc(c.id)}</a> (${esc(c.title)}): could not be computed: ${esc(R.incomplete.find(x => x.c === c).err)}. Cases: ${R.incomplete.filter(x => x.c === c).map(x => esc(R.cases[x.j].label)).join('; ')}.</li>`).join('')}</ul></div>` : '';
@@ -2760 +2811 @@ function renderSummary() {
-  who.forEach(w => { const cs = R.checks.filter(c => c.who === w && !c.na); if (!cs.length) return; rows.push(`<tr><td class="lbl">${esc(w)}</td>${R.cases.map((cc, j) => { let b = null; cs.forEach(c => { const r = c.rf[j]; if (r && (!b || r.RF < b.r.RF)) b = { r, c }; }); const gov = b && R.gov[j] && R.gov[j].c === b.c; return `<td class="val${gov ? ' govc' : ''}">${b ? `<a href="#" data-goto="${b.c.id}" class="n-${rfCls(b.r.RF)}">${f2(b.r.RF)}</a> <small class="n-dim">${b.c.id.split('-').pop()}</small>` : '—'}</td>`; }).join('')}</tr>`); });
+  who.forEach(w => { const cs = R.checks.filter(c => c.who === w && !c.na); if (!cs.length) return; rows.push(`<tr><td class="lbl">${esc(w)}</td>${R.cases.map((cc, j) => { let b = null; cs.forEach(c => { const r = c.rf[j]; if (!r || (b && b.r.err)) return; if (r.err || !b || r.RF < b.r.RF) b = { r, c }; }); const gov = b && R.gov[j] && R.gov[j].c === b.c; return `<td class="val${gov ? ' govc' : ''}">${b ? `<a href="#" data-goto="${b.c.id}" class="n-${rCls(b.r)}">${rTxt(b.r)}</a> <small class="n-dim">${b.c.id.split('-').pop()}</small>` : '—'}</td>`; }).join('')}</tr>`); });
@@ -2762 +2813 @@ function renderSummary() {
-  const eqmC = card('sum-eqm', 'Joint equilibrium of the entered forces', '', `<table class="tbl narrow"><thead><tr><th>Load</th><th class="right">ΣF<sub>x</sub> (kip)</th><th class="right">ΣF<sub>y</sub> (kip)</th><th class="right">|ΣF| / max |F|</th></tr></thead><tbody>${R.eqm.map(e => `<tr><td class="lbl">${esc(e.name)}</td><td class="val">${f1(e.Rx)}</td><td class="val">${f1(e.Ry)}</td><td class="val">${f3(e.rel)}</td></tr>`).join('')}</tbody></table><p class="note-p">ΣF of the member forces acting on the joint (F u, with u pointing from the work point along each member). A residual is the applied panel-point load (for example a floorbeam reaction) or an inconsistency in the forces.</p>`);
+  const eqmC = card('sum-eqm', 'Joint equilibrium of the entered forces', '', `<table class="tbl narrow"><thead><tr><th>Load</th><th class="right">ΣF<sub>x</sub> (kip)</th><th class="right">ΣF<sub>y</sub> (kip)</th><th class="right">|ΣF| / max |F|</th></tr></thead><tbody>${R.eqm.map(e => `<tr><td class="lbl">${esc(e.name)}</td><td class="val">${f1(e.Rx)}</td><td class="val">${f1(e.Ry)}</td><td class="val">${f3(e.rel)}</td></tr>`).join('')}</tbody></table><p class="note-p">ΣF of the member forces acting on the joint (F u, with u pointing from the work point along each member). A residual is the applied panel-point load (for example a floorbeam reaction) or an inconsistency in the forces.${oneChord() ? ' ' + HEEL_EQM : ''}</p>`);
@@ -2764 +2815 @@ function renderSummary() {
-  $('#tab-summary').innerHTML = vfy + head + tbl + warns + eqmC + scope;
+  $('#tab-summary').innerHTML = vfy + head + errC + tbl + warns + eqmC + scope;
@@ -2771 +2822 @@ const dcCls = dc => dc == null ? 'na' : dc > 1 + 1e-9 ? 'fail' : dc > 0.85 ? 'wa
-function dcOf(ids) { const j = +P.ui.dcCase || 0; let mx = null; ids.forEach(id => { const c = R.checks.find(q => q.id === id); const r = c && c.rf[j]; if (r && (mx == null || r.DCr > mx)) mx = r.DCr; }); return mx; }
+function dcOf(ids) { const j = +P.ui.dcCase || 0; let mx = null; ids.forEach(id => { const c = R.checks.find(q => q.id === id); const r = c && c.rf[j]; const dc = r && (r.err ? Infinity : r.DCr); if (r && (mx == null || dc > mx)) mx = dc; }); return mx; }   // could not be computed: Infinity (red)
@@ -2796 +2847 @@ function svgDrawing(opt = {}) {
-    if (V.lmid && W.ok && W.L3) W.L3.forEach(z => { if (!isFinite(z.L)) return; h += `<line x1="${X(z.q[0])}" y1="${Y(z.q[1])}" x2="${X(z.end[0])}" y2="${Y(z.end[1])}" stroke="#7048e8" stroke-width="${sw * 0.8}" marker-end="url(#gp-arr)"><title>${esc(m.id)} ${z.nm}: ${f2(z.L)} in to ${esc(z.what)}</title></line>`; });
+    if (V.lmid && W.ok && W.L3) W.L3.forEach(z => { if (!isFinite(z.L)) return; h += z.path ? `<polyline points="${z.path.map(pt).join(' ')}" fill="none" stroke="#7048e8" stroke-width="${sw * 0.8}" marker-end="url(#gp-arr)"><title>${esc(m.id)} ${z.nm}: ${f2(z.L)} in to ${esc(z.what)}</title></polyline>` : `<line x1="${X(z.q[0])}" y1="${Y(z.q[1])}" x2="${X(z.end[0])}" y2="${Y(z.end[1])}" stroke="#7048e8" stroke-width="${sw * 0.8}" marker-end="url(#gp-arr)"><title>${esc(m.id)} ${z.nm}: ${f2(z.L)} in to ${esc(z.what)}</title></line>`; });
@@ -2815 +2866 @@ function renderDrawing() {
-    <p class="cap">${V.dc ? `Colours: D/C for <b>${cs ? esc(cs.label) : '—'}</b> (choose the case on the Rating input tab): <span style="color:${DCOL.pass}">■</span> ≤ 0.85, <span style="color:${DCOL.warn}">■</span> 0.85 to 1.00, <span style="color:${DCOL.fail}">■</span> &gt; 1.00, <span style="color:${DCOL.na}">■</span> not applicable for this case. ` : ''}Thick line: Whitmore section (clipped at the plate edge); thin dashed lines: 30° spread from the outer fasteners of the row farthest from the work point. Violet arrows: L<sub>1</sub>, L<sub>2</sub>, L<sub>3</sub> for L<sub>mid</sub>. Dotted: block-shear path. Dashed: partial shear planes. Scroll to zoom, drag to pan, hover for values.</p>`)
+    <p class="cap">${V.dc ? `Colours: D/C for <b>${cs ? esc(cs.label) : '—'}</b> (choose the case on the Rating input tab): <span style="color:${DCOL.pass}">■</span> ≤ 0.85, <span style="color:${DCOL.warn}">■</span> 0.85 to 1.00, <span style="color:${DCOL.fail}">■</span> &gt; 1.00 or could not be computed, <span style="color:${DCOL.na}">■</span> not applicable for this case. ` : ''}Thick line: Whitmore section (clipped at the plate edge); thin dashed lines: 30° spread from the outer fasteners of the row farthest from the work point. Violet arrows: L<sub>1</sub>, L<sub>2</sub>, L<sub>3</sub> for L<sub>mid</sub>. Dotted: block-shear path. Dashed: partial shear planes. Scroll to zoom, drag to pan, hover for values.</p>`)
@@ -2845 +2896 @@ function demandHtml(c) {
-  return `<p class="note-p"><b>Demand.</b> ${what}.</p><div class="tscroll"><table class="tbl narrow"><thead><tr><th>Load</th><th class="right">Value (kip)</th></tr></thead><tbody><tr><td class="lbl">DC</td><td class="val">${f2(c.dem.DC)}</td></tr><tr><td class="lbl">DW</td><td class="val">${f2(c.dem.DW)}</td></tr>${P.ll.map((l, k) => `<tr><td class="lbl">${esc(l.name)} (LL+IM)</td><td class="val">${f2(c.dem.LL[k])}</td></tr>`).join('')}</tbody></table></div>${c.mem != null ? '' : `<p class="note-p"><b>Live load concurrency.</b> ${CONC_NOTE}</p>`}`;
+  return `<p class="note-p"><b>Demand.</b> ${what}.</p><div class="tscroll"><table class="tbl narrow"><thead><tr><th>Load</th><th class="right">Value (kip)</th></tr></thead><tbody><tr><td class="lbl">DC</td><td class="val">${f2(c.dem.DC)}</td></tr><tr><td class="lbl">DW</td><td class="val">${f2(c.dem.DW)}</td></tr>${P.ll.map((l, k) => `<tr><td class="lbl">${esc(l.name)} (LL+IM)</td><td class="val">${f2(c.dem.LL[k])}</td></tr>`).join('')}</tbody></table></div>${c.mem != null ? '' : `<p class="note-p"><b>Live load concurrency.</b> ${CONC_NOTE}</p>`}${c.plane != null && oneChord() && ['above', 'below'].includes(R.planes[c.plane].kind) ? `<p class="note-p"><b>Heel joint.</b> ${HEEL_SP}</p>` : ''}`;
@@ -2846,0 +2898 @@ function demandHtml(c) {
+const HEEL_SP = 'Shear only. At a heel joint the end-post vertical component (F sin θ) also crosses this plane and is balanced by the bearing reaction; check combined effects separately if they may govern.';
@@ -2850 +2902,3 @@ function checkBody(c, opt = {}) {
-  let b = demandHtml(c);
+  const errs = R.cases.map((cs, j) => [cs, c.rf[j]]).filter(([cs, r]) => r && r.err);
+  if (c.err) return `<div class="alert fail"><b>Could not be computed:</b> ${esc(c.err)}${errs.length ? ` Rating cases affected (rating incomplete): ${errs.map(([cs]) => esc(cs.label)).join('; ')}.` : ' No rating case has a live load effect in the direction this limit state applies to.'}</div>` + demandHtml(c);
+  let b = (errs.length ? `<div class="alert fail"><b>Could not be computed</b> for ${errs.map(([cs, r]) => `${esc(cs.label)}: ${esc(r.err)}`).join('; ')}. The rating is incomplete for ${errs.length > 1 ? 'these cases' : 'this case'}.</div>` : '') + demandHtml(c);
@@ -2854 +2908 @@ function checkBody(c, opt = {}) {
-    const rows = R.cases.map((cs, j) => [cs, c.rf[j], j]).filter(([cs, r]) => cs.meth === meth && r);
+    const rowsAll = R.cases.map((cs, j) => [cs, c.rf[j], j]).filter(([cs, r]) => cs.meth === meth && r), rows = rowsAll.filter(([cs, r]) => !r.err), rowsErr = rowsAll.filter(([cs, r]) => r.err);
@@ -2855,0 +2910,2 @@ function checkBody(c, opt = {}) {
+    const errTr = rowsErr.map(([cs, r]) => `<tr><td class="lbl">${esc(cs.lvl)}, ${esc(cs.name)}</td><td class="val">${f1(r.C)}</td><td class="val">—</td><td class="val n-fail" title="${esc(r.err)}">error</td></tr>`).join('');
+    if (rowsErr.length && !rows.length) b += `<div class="tscroll"><table class="tbl narrow"><thead><tr><th>Rating case</th><th class="right">C (kip)</th><th class="right">D/C</th><th class="right">RF</th></tr></thead><tbody>${errTr}</tbody></table></div>`;
@@ -2859 +2915 @@ function checkBody(c, opt = {}) {
-      b += `<div class="tscroll"><table class="tbl narrow"><thead><tr><th>Rating case</th><th class="right">C (kip)</th><th class="right">D/C</th><th class="right">RF</th></tr></thead><tbody>${rows.map(([cs, r]) => `<tr class="${r === g[1] ? 'gov' : ''}"><td class="lbl">${esc(cs.lvl)}, ${esc(cs.name)}${r === g[1] && rows.length > 1 ? ' <span class="gov-tag">lowest</span>' : ''}</td><td class="val">${f1(r.C)}</td><td class="val">${f3(r.DCr)}</td><td class="val n-${rfCls(r.RF)}">${f2(r.RF)}</td></tr>`).join('')}</tbody></table></div>`; }
+      b += `<div class="tscroll"><table class="tbl narrow"><thead><tr><th>Rating case</th><th class="right">C (kip)</th><th class="right">D/C</th><th class="right">RF</th></tr></thead><tbody>${rows.map(([cs, r]) => `<tr class="${r === g[1] ? 'gov' : ''}"><td class="lbl">${esc(cs.lvl)}, ${esc(cs.name)}${r === g[1] && rows.length > 1 ? ' <span class="gov-tag">lowest</span>' : ''}</td><td class="val">${f1(r.C)}</td><td class="val">${f3(r.DCr)}</td><td class="val n-${rfCls(r.RF)}">${f2(r.RF)}</td></tr>`).join('')}${errTr}</tbody></table></div>`; }
@@ -2867 +2923 @@ function renderChecks() {
-  let h = `<div class="ctl-row"><button type="button" class="dg-btn" data-exp="checks">Expand all</button><button type="button" class="dg-btn" data-col="checks">Collapse all</button><button type="button" class="dg-btn" id="col-ok">Collapse all but RF &lt; 1</button></div>`;
+  let h = `<div class="ctl-row"><button type="button" class="dg-btn" data-exp="checks">Expand all</button><button type="button" class="dg-btn" data-col="checks">Collapse all</button><button type="button" class="dg-btn" id="col-ok">Collapse all but RF &lt; 1 and errors</button></div>`;
@@ -2869 +2925 @@ function renderChecks() {
-    R.checks.filter(c => c.who === w).forEach(c => { const m = minRF(c); h += card('chk-' + c.id, `<span class="cid">${esc(c.id)}</span>${esc(LSNAME[c.ls])}`, '', `<p class="rpt-jump"><a href="#" data-rptjump="cr-chk-${esc(c.id)}">Open in the report</a></p>` + checkBody(c), `${verifyBadge(c.unc)}${c.na ? '<span class="badge na">N/A</span>' : rfBadge(m ? m.r.RF : null, 'min')}`); }); });
+    R.checks.filter(c => c.who === w).forEach(c => { const m = minRF(c); h += card('chk-' + c.id, `<span class="cid">${esc(c.id)}</span>${esc(LSNAME[c.ls])}`, '', `<p class="rpt-jump"><a href="#" data-rptjump="cr-chk-${esc(c.id)}">Open in the report</a></p>` + checkBody(c), `${verifyBadge(c.unc)}${c.na ? '<span class="badge na">N/A</span>' : c.err || (m && m.r.err) ? ERR_BADGE : rfBadge(m ? m.r.RF : null, 'min')}`); }); });
@@ -2871 +2927 @@ function renderChecks() {
-  $('#col-ok').onclick = () => { R.checks.forEach(c => { const m = minRF(c); if (m && m.r.RF < 1) delete P.ui.col['chk-' + c.id]; else P.ui.col['chk-' + c.id] = true; }); applyCollapse(); autosave(); };
+  $('#col-ok').onclick = () => { R.checks.forEach(c => { const m = minRF(c); if (c.err || (m && (m.r.err || m.r.RF < 1))) delete P.ui.col['chk-' + c.id]; else P.ui.col['chk-' + c.id] = true; }); applyCollapse(); autosave(); };
@@ -2883,2 +2939,2 @@ function ratingMatrix(forReport) {
-  const body = live.map(c => `<tr><td>${forReport ? esc(c.id) : `<a href="#" class="cid-link" data-goto="${esc(c.id)}">${esc(c.id)}</a>`}</td><td class="lbl">${esc(c.who)}</td><td class="lbl">${esc(LSNAME[c.ls])}</td>${R.cases.map((cs, j) => { const r = c.rf[j], gov = R.gov[j] && R.gov[j].c === c; return `<td class="${forReport ? 'n' : 'val'}${gov ? ' govc' : ''}">${r ? `<span class="${forReport ? '' : 'n-' + rfCls(r.RF)}">${f2(r.RF)}</span>` : '—'}</td>`; }).join('')}</tr>`).join('');
-  const foot = `<tr class="tot"><td colspan="3">Governing</td>${R.cases.map((cs, j) => { const g = R.gov[j]; return `<td class="${forReport ? 'n' : 'val'}">${g ? `<b>${f2(g.r.RF)}</b><br><small>${esc(g.c.id)}</small>` : '—'}</td>`; }).join('')}</tr>`;
+  const body = live.map(c => `<tr><td>${forReport ? esc(c.id) : `<a href="#" class="cid-link" data-goto="${esc(c.id)}">${esc(c.id)}</a>`}</td><td class="lbl">${esc(c.who)}</td><td class="lbl">${esc(LSNAME[c.ls])}</td>${R.cases.map((cs, j) => { const r = c.rf[j], gov = R.gov[j] && R.gov[j].c === c && !govInc(R.gov[j]); return `<td class="${forReport ? 'n' : 'val'}${gov ? ' govc' : ''}">${r ? `<span class="${forReport ? '' : 'n-' + rCls(r)}"${r.err ? ` title="Could not be computed: ${esc(r.err)}"` : ''}>${r.err && forReport ? 'error (could not be computed)' : rTxt(r)}</span>` : '—'}</td>`; }).join('')}</tr>`).join('');
+  const foot = `<tr class="tot"><td colspan="3">Governing</td>${R.cases.map((cs, j) => { const g = R.gov[j]; return `<td class="${forReport ? 'n' : 'val'}">${g ? `<b${govInc(g) && !forReport ? ' class="n-fail"' : ''}>${govTxt(g)}</b><br><small>${esc(govInc(g) ? 'not computed: ' + govIds(g) : g.c.id)}</small>` : '—'}</td>`; }).join('')}</tr>`;
@@ -2888 +2944 @@ function renderRating() {
-  const caseRows = R.cases.map((c, j) => `<tr><td class="lbl">${esc(c.label)}</td><td>${c.meth === 'lrfr' ? `γ<sub>LL</sub> = ${f2(c.g)}${c.gKey ? '' : ' (column input)'}` : `A<sub>2</sub> = ${f2(c.g)}`}</td><td class="val">${R.gov[j] ? f2(R.gov[j].r.RF) : '—'}</td><td>${R.gov[j] ? `<a href="#" data-goto="${esc(R.gov[j].c.id)}">${esc(R.gov[j].c.title)}</a>` : ''}</td></tr>`).join('');
+  const caseRows = R.cases.map((c, j) => `<tr><td class="lbl">${esc(c.label)}</td><td>${c.meth === 'lrfr' ? `γ<sub>LL</sub> = ${f2(c.g)}${c.gKey ? '' : ' (column input)'}` : `A<sub>2</sub> = ${f2(c.g)}`}</td><td class="val${govInc(R.gov[j]) ? ' n-fail' : ''}">${govTxt(R.gov[j])}</td><td>${govInc(R.gov[j]) ? `Not determined; could not be computed: ${R.gov[j].inc.map(x => `<a href="#" data-goto="${esc(x.c.id)}">${esc(x.c.id)}</a>`).join(', ')}` : R.gov[j] ? `<a href="#" data-goto="${esc(R.gov[j].c.id)}">${esc(R.gov[j].c.title)}</a>` : ''}</td></tr>`).join('');
@@ -2952 +3008 @@ function methodHtml() { return `<div class="man-part active">
-  <li><b>L<sub>mid</sub>:</b> the average of the three lengths from the two ends and the middle of the Whitmore section, measured parallel to the member toward the WP, to the nearest fastener line of another member or the plate edge. A continuous chord's fastener field counts as one.</li>
+  <li><b>L<sub>mid</sub>:</b> the average of the three lengths from the two ends and the middle of the Whitmore section, measured parallel to the member toward the WP, to the nearest fastener line of another member or the plate edge. A continuous chord's fastener field counts as one. A Whitmore end clipped at the plate edge is measured by the same rule, with the plate taken as its closed outline: the edge the end lies on does not stop the line, and a line running along a plate edge stays in the plate. Where the plate does not continue from the end toward the WP (the end lies on an edge or corner and the line would leave the plate at once), the length is measured along the plate edge from the end, over the edges that advance toward the WP, to a fastener line or to where the edge turns away; it is the distance gained parallel to the member. The rule does not depend on the orientation of the joint: a mirrored (upper-chord) or rotated joint gives the same L<sub>mid</sub>.</li>
@@ -3103,2 +3159,2 @@ function buildReport(o) {
-  if (o.checks) { const ws = [...new Set(R.checks.map(c => c.who))]; ws.forEach(w => { body += `<section class="cr-sec">${H1(w)}`; R.checks.filter(c => c.who === w).forEach(c => { const m = minRF(c); body += `<div class="cr-sub">${H2(`${LSNAME[c.ls]} (${c.id})`, c.unc.length ? 'contains parameters to verify' : '', 'cr-chk-' + c.id)}<div class="cr-body">${checkBody(c, { gov: o.detail === 'gov' }).replace(/<span class="badge[^"]*"[^>]*>[^<]*<\/span>/g, '')}</div>${c.na ? '' : `<div class="cr-line cr-res"><div class="cr-d">Lowest rating factor:</div><div class="cr-m"><b>${m ? f2(m.r.RF) : '—'}</b>${m ? ` (${esc(R.cases[m.j].label)})` : ''}</div><div class="cr-r ${m && m.r.RF < 1 ? 'cr-st-fail' : ''}"><b>${m ? (m.r.RF < 1 ? 'RF < 1.00' : 'RF ≥ 1.00') : 'n/a'}</b></div></div>`}</div>`; }); body += `</section>`; }); }
-  if (o.rating) body += `<section class="cr-sec cr-break">${H1('Rating summary')}<div class="cr-body">${ratingMatrix(true)}</div><p class="cr-p cr-concl"><b>Governing:</b> ${R.cases.map((c, j) => `${esc(c.label)}: RF = ${R.gov[j] ? `${f2(R.gov[j].r.RF)} (${esc(R.gov[j].c.id)})` : '—'}`).join('; ')}.</p></section>`;
+  if (o.checks) { const ws = [...new Set(R.checks.map(c => c.who))]; ws.forEach(w => { body += `<section class="cr-sec">${H1(w)}`; R.checks.filter(c => c.who === w).forEach(c => { const m = minRF(c); body += `<div class="cr-sub">${H2(`${LSNAME[c.ls]} (${c.id})`, c.unc.length ? 'contains parameters to verify' : '', 'cr-chk-' + c.id)}<div class="cr-body">${checkBody(c, { gov: o.detail === 'gov' }).replace(/<span class="badge[^"]*"[^>]*>[^<]*<\/span>/g, '')}</div>${c.na ? '' : m && m.r.err ? `<div class="cr-line cr-res"><div class="cr-d">Lowest rating factor:</div><div class="cr-m"><b>not determined</b> (could not be computed for ${esc(R.cases[m.j].label)})</div><div class="cr-r cr-st-fail"><b>ERROR</b></div></div>` : `<div class="cr-line cr-res"><div class="cr-d">Lowest rating factor:</div><div class="cr-m"><b>${m ? f2(m.r.RF) : '—'}</b>${m ? ` (${esc(R.cases[m.j].label)})` : ''}</div><div class="cr-r ${m && m.r.RF < 1 ? 'cr-st-fail' : ''}"><b>${m ? (m.r.RF < 1 ? 'RF < 1.00' : 'RF ≥ 1.00') : 'n/a'}</b></div></div>`}</div>`; }); body += `</section>`; }); }
+  if (o.rating) body += `<section class="cr-sec cr-break">${H1('Rating summary')}<div class="cr-body">${ratingMatrix(true)}</div><p class="cr-p cr-concl"><b>Governing:</b> ${R.cases.map((c, j) => `${esc(c.label)}: RF = ${govInc(R.gov[j]) ? `not determined, rating incomplete (could not be computed: ${esc(govIds(R.gov[j]))})` : R.gov[j] ? `${f2(R.gov[j].r.RF)} (${esc(R.gov[j].c.id)})` : '—'}`).join('; ')}.</p></section>`;
```

#### How verified (C6)

- `node --check` on every inline script (7 blocks): pass.
- Engine dumps before (main 3fd27e8) and after for 56 models: default, validation, default spliced, all 7 templates (zero forces, all-tension and all-compression test forces), the four lower-chord and two upper-chord templates in spliced mode, mirrored models (default, default spliced, validation, heel, `t4v`/`t3`/`t4d` spliced) and rotated models (30°, 137°, 250°): every capacity, RF, governing check, warning, W_g, W_n, L1–L3, L_mid and block-shear length. Differences: only the C6.1 results listed above (heel L0-L1, upper-chord chord members, their mirrored/rotated variants) and the heel warning text (C6.3). Default and validation: identical.
- Mirror / rotation test (25 pairs, checks matched by member, mirrored planes matched): lower chord vs mirrored upper chord for default, default spliced, validation, `t5`/`t5u` and `t4v`/`t4u` (continuous and spliced, tension and compression forces), heel and mirrored heel, mirrored spliced `t4v`/`t3`/`t4d`; rotations of the default spliced, heel and mirrored default spliced: **all 25 identical after** (main: 20 of 25 differed).
- Independent hand calculation (node, no engine code) of check cases (a) and (b): matches the tool to 0.01 kip.
- jsdom (new test): heel and spliced-upper-chord projects saved by main (autosave and export JSON) load unchanged; only L0-L1-WB differs from main; heel notes (Forces tab, Summary, SP1-Y/SP1-U calc sheets, not on member checks), reworded warning, stored chord value unchanged; SP2-Y and tension-only WB still "n/a"; zero live load column → cases "—", not an error; L_mid along-edge polyline drawn; default model: every tab renders, status 1.17, Validation 17 of 17 match, Method text; error state for (i) Whitmore centre outside the plate (validation model, D inner row at 40 in) and (ii) NaN capacity (1a-only build): status bar, Summary (no lowest RF value), Checks badges and reasons, Rating tab and matrix, method label, report Governing line; no runtime errors.
- Regression: Phase 3 DXF round trips (all 7 templates, default, validation, variant) and hand-written DXF cases: output identical to main; Phase 3 CAD jsdom test, Phase 1 and 2 smoke tests and the C4 jsdom test: same results as main (only the known "4 templates" count and page-size / timestamp differences).
- Chromium (Playwright, MathJax served locally): Checks tab of the heel (L0-L1-WB, SP1-Y with the note, SP2-Y N/A) and the spliced upper chord (U1-U2-WB, L_mid 10.833), Drawing tab of both, and the 1a-only error state (Summary, U1-U2-WB, Rating) reviewed; no page errors.
- Saved data: no key or format change (`gussetRating.autosave.v1`, `gussetRating.projects.v1`, export JSON, DXF unchanged).
- **Other copies:** none.
- **Open items:**
  - O14: closed by C6.1. (2026-10-05: rule engineer-confirmed, see C7.)
  - O15: partly done (warning reworded for one chord member); the 3D note and the DXF GP-SPLICE line still say "splice".
  - O16: note added (C6.3); no combined shear + normal check (NCHRP W-197 combined check remains out of scope, O1).
  - O17: note added (C6.3); the chord member is still drawn from the WP.
  - O18 (new; closed by C7, 2026-10-05: the line now stops where the other member's fastener field starts). Along a free bottom/top edge the chord's end length runs under the other chord member's fastener field to the far plate edge (25.5 in in the default geometry), because the field outline is drawn through the hole centres and the edge is outside it. This is the existing rule (unchanged for the lower chord); the engineer may want the line stopped at the other member's outline instead.

## 2026-10-05 — PR: claude/gusset-o18 (PR #48: https://github.com/mlococo88/All-Structural/pull/48)

### C7. L_mid along a plate edge stops at the other member's fastener field (O18); clipped-end rule engineer-confirmed (O14)   [calculation change: L_mid of spliced chord members; default and validation results unchanged]

Engineer's decisions (2026-10-05):
1. The clipped-end L_mid rule of C6.1 is **confirmed** (closes O14). The Method tab shows "engineer-confirmed 2026-10-05" and the L_mid row of the buckling calc sheet says "(rule confirmed by the engineer 2026-10-05)". Moved to "Confirmed" (C1).
2. **O18: stop at the fastener.** A length measured along a plate edge (a free top or bottom edge on the straight line of rule 1, or the along-edge measurement of rule 2) that runs under or alongside another member's fastener field stops where that member's fastener field starts, not at the far plate edge. Same rule for every member (chord and web), lower and upper chord, straight line and along-edge measurement.

#### C7.1 Rule (as implemented)

- **Fastener field:** the same outline the ray stops already use (C6.1 rule 1): `G[j].field`, the outline through the outer hole centres of member j (a continuous chord's two members together count as one field). The member's own field is never a stop (unchanged).
- **Which part of a path:** only the parts that lie on the plate edge. For the straight line (rule 1) these are the parts collinear with a plate edge (e.g. a clipped end on a top or bottom edge with the line running along that edge). For the along-edge measurement (rule 2) every edge walked is on the plate edge. A line through the inside of the plate is unchanged (it stops only where it crosses a field outline, as before).
- **Stop:** project the other member's field outline onto the path line: [a, b] = min / max of (v − P0)·e over the outline vertices (P0 = start of the path segment, e = its unit direction). The path stops at the first point where it enters that projection: at a if a lies beyond the start of the edge part and within it; at the start of the edge part if the field is already alongside there (a ≤ s0 ≤ b), except at the point where the measurement starts (the Whitmore point q): a field whose projection already contains q does not stop the path (the path does not reach where that field starts; e.g. the vertical U2-L2 field above the chord Whitmore line). The nearest stop of all fields and of the existing crossings governs.
- **Touching:** a path collinear with a field outline edge stops where it first touches that edge (over the whole straight line or walked edge; for an edge starting at q it is not a stop, consistent with the above).
- **Length:** unchanged definition: straight line = distance along the member direction; along the edge = distance gained parallel to the member.
- Orientation independent: the stop depends only on the geometry relative to the path, so mirrored (upper-chord) and rotated joints give the same L_mid (25-pair test: all identical).

#### C7.2 §4 callout

- **Governing provision:** L_mid = average of L1, L2, L3 per NCHRP Web-Only Document 197 and AASHTO MBE 3rd Ed. Art. 6A.6.12.6.8 (Whitmore compression, K = 0.5); P_n per AASHTO LRFD 10th Ed. Art. 6.14.2.8 and 6.9.4.1.1; LFR per AASHTO Std. Spec. 17th Ed. Art. 10.54.1.1 and FHWA-IF-09-014 (K = 1.2). The documents do not say how to measure along a plate edge; the rule is this tool's interpretation, **engineer-confirmed 2026-10-05**. No formula, load factor, resistance factor, K, unit or code reference changed.
- **Before:** along a plate edge the length ran to the plate edge (or along-edge: to a field outline crossing or the turn of the edge); a field beside the edge was never crossed because its outline lies inside the plate. **After:** it stops where another member's fastener field starts alongside the edge (C7.1).
- **Direction of the change:** L_mid shorter → buckling capacity higher → RF higher (less conservative than before; per the engineer's decision).

**Check case (a): spliced upper chord U1-U2** (template `t5u`, CHORD = spliced; U1-U2 at 180°, 6 rows × 4 lines, p = 4, g = 4, inner row 1.5 in from the WP; two 1/2 in A36 plates, E = 29000 ksi; test forces all members DC −100, DW −10, HL-93 −100, HS20 −80 kip):
- Whitmore line x = −1.5; half width = 6 + 20 tan 30° = 17.547; top end clipped at the top edge y = +9; **W_g = 9 + 17.547 = 26.547 in**; middle (−1.5, −4.274); bottom end (−1.5, −17.547).
- Direction toward the WP: +x. Other fields: U2-U3 x = 1.5 … 21.5, y = −6 … 6; U2-L2 x = −2.5 … 2.5, y = −28 … −14; U2-L3 x = 12.691 … 30.376; U2-L1 behind (x < −12.7).
- L1 (top end, along the top edge y = 9): projections on the path from x = −1.5: U2-L2 [−2.5, 2.5] contains the start → passed; U2-U3 starts at x = 1.5; U2-L3 at 12.691. **Before 25.5 (to the corner (24, 9)); after 1.5 − (−1.5) = 3.0 in** ("fastener line of U2-U3 (where its fastener field starts alongside the plate edge)").
- L2 (middle) = 3.0 (crosses the U2-U3 outline at x = 1.5, unchanged); L3 (bottom end) = 4.0 (U2-L2 outline at x = 2.5, unchanged).
- **L_mid = (25.5 + 3 + 4)/3 = 10.833 → (3 + 3 + 4)/3 = 3.333 in.**
- LRFR, per plate: A_g = 26.547 × 0.5 = 13.274 in², r = 0.5/√12 = 0.14434 in, P_o = 36 × 13.274 = 477.85 kip.
  - Before: KL/r = 0.5 × 10.833/0.14434 = 37.53; P_e = π²(29000)(13.274)/37.53² = 2697.6 kip; P_e/P_o = 5.645 ≥ 0.44 → P_n = 0.658^(1/5.645) × 477.85 = 443.70; φP_n = 0.90 × 2 × 443.70 = **798.66 kip**.
  - After: KL/r = 0.5 × 3.333/0.14434 = 11.55; P_e = 28493 kip; P_e/P_o = 59.63; P_n = 0.658^(1/59.63) × 477.85 = 474.50; φP_n = 0.90 × 2 × 474.50 = **854.11 kip**.
- LFR (C_c = √(2π²E/F_y) = 126.10):
  - Before: KL/r = 1.2 × 10.833/0.14434 = 90.07; F_cr = 36[1 − 36/(4π² × 29000) × 90.07²] = 26.817 ksi; C = 0.85 × 26.547 × 1.0 × 26.817 = **605.13 kip**.
  - After: KL/r = 27.71; F_cr = 35.131 ksi; C = 0.85 × 26.547 × 1.0 × 35.131 = **792.72 kip**.
- RF of U1-U2-WB (LRFR (C − 1.25 × 100 − 1.50 × 10)/(γ_LL × 100), γ_LL 1.75 / 1.35; LFR (C − 1.3 × 110)/(A_2 × 80), A_2 2.17 / 1.3): before 3.764 / 4.879 / 2.662 / 4.444; **after 4.081 / 5.290 / 3.743 / 6.247**. U2-U3-WB: same. Governing unchanged: LRFR 0.464 / 0.602, LFR 1.255 / 2.094 (U2-L2-FS).

**Check case (b): lower-chord mirror, L1-L2 spliced** (template `t5`, CHORD = spliced, same forces): bottom end (−1.5, −9) on the bottom edge y = −9, direction +x; L2-L3 field starts at x = 1.5 → L = 3.0 (before 25.5); L2-U2 (y = 14 … 28, x = −2.5 … 2.5) contains the start → passed. L1/L2/L3 = 4.0 / 3.0 / 3.0 (before 4.0 / 3.0 / 25.5); **L_mid 10.833 → 3.333 in**; φP_n 798.66 → **854.11**, C 605.13 → **792.72 kip**; RF L1-L2-WB 3.764 / 4.879 / 2.662 / 4.444 → **4.081 / 5.290 / 3.743 / 6.247** (identical to (a)). Governing unchanged: 0.464 / 0.602 / 1.255 / 2.094 (L2-U2-FS).

**Check case (c): heel chord L0-L1** (template `t2h`): **unchanged**, L_mid 7.500 in. L1 (bottom end (1.5, −9), along the bottom edge toward −x to (−6, −9)): the only other field, L0-U1 (x = 12.691 … 30.376, y = 16.5 … 34.8), projects onto the path at x ≥ 12.691, behind the start → no stop; 7.5. L2 (middle): inside the plate, 7.5. L3 (top end on the sloping edge, along the edge to (−6, 9)): e = (−7.5, −7.633)/10.701; L0-U1 vertices project behind (dot < 0) → no stop; gain 7.5. φP_n 801.53 / C 688.48 kip, RF 3.780 / 4.900 / 3.142 / 5.245 (unchanged). L0-U1 unchanged (16.790).

**Default and validation models: no check result changes** (every capacity, RF, governing check, warning, W_g, W_n and block-shear length identical; default LRFR Inventory 1.172 (L2-U1-FS), LFR Inventory 1.403 (L2-U1-WB); validation 1.564 / 2.109 (D-FS); Validation tab 17 of 17, no hand value changed). Only the L_mid of the **continuous** chord members changes, which no check uses (a continuous chord has no Whitmore checks); it shows in the drawing's L_mid arrows and in the engine geometry:
- Default L1-L2 / L2-L3 (continuous): the end on the bottom edge 25.5 → 14.191 (stops at x = ±12.691 where the L2-U3 / L2-U1 field starts alongside the bottom edge; L2-U2 contains the start and is passed); L_mid 18.333 → 14.564 in.
- Validation CL (continuous): the end on the bottom edge (−1.5, −8), toward +x: 21.5 → 13.874 (D field starts at x = 12.374); L_mid 21.720 → 19.178 in. CR and D unchanged (D 12.304 / 20.000 / 27.696 → 20.000).

**Every result that changes (56-model engine dump, main 98dc651 vs this branch; governing check of every model unchanged):**

| Model (test forces) | Member | L_mid (in) | φP_n LRFR (kip) | C LFR (kip) | RF LRFR Inv / Op, LFR Inv / Op |
|---|---|---|---|---|---|
| `t5`, `t4v`, `t3` spliced, compression (`setF` −) | L1-L2 | 10.833 → 3.333 | 798.66 → 854.11 | 605.13 → 792.72 | 4.067 / 5.272 / 2.801 / 4.676 → 4.383 / 5.682 / 3.818 / 6.374 |
| same | L2-L3 | 10.833 → 3.333 | 798.66 → 854.11 | 605.13 → 792.72 | 3.797 / 4.922 / 2.573 / 4.294 → 4.099 / 5.313 / 3.533 / 5.898 |
| `t5u`, `t4u` spliced, compression | U1-U2 / U2-U3 | 10.833 → 3.333 | 798.66 → 854.11 | 605.13 → 792.72 | as L1-L2 / L2-L3 above |
| `t4d` spliced, compression | L1-L2 | 16.512 → 9.012 | 724.03 → 817.10 | 342.70 → 668.93 | 3.640 / 4.719 / 1.379 / 2.301 → 4.172 / 5.408 / 3.147 / 5.254 |
| same | L2-L3 | 16.512 → 9.012 | 724.03 → 817.10 | 342.70 → 668.93 | 3.391 / 4.395 / 1.229 / 2.051 → 3.897 / 5.052 / 2.899 / 4.840 |
| default spliced, the spliced templates with tension forces, mirrored / rotated default spliced | chord members | 10.833 → 3.333 (`t4d`: 16.512 → 9.012) | as above | as above | n/a (chord in tension: WB does not apply) |
| default, validation, `t5`, `t4d`, `t5u` continuous (both chord members); `t4v`, `t4u` continuous (L1-L2 / U1-U2 only) | chord members | 18.333 → 14.564 (`t4d` 24.012 → 20.243, validation CL 21.720 → 19.178) | not used | not used | not used |

- `t4d` spliced L1-L2: L1 = 21.037 (top end, inside the plate, to the L2-U3 field; unchanged), L2 = 3.0, L3 = 25.5 → 3.0: L_mid (21.037 + 3 + 25.5)/3 = 16.512 → (21.037 + 3 + 3)/3 = 9.012; hand check: KL/r 57.20 → 31.22, P_e 1161.1 → 3897.9, P_n 402.24 → 453.95 kip, φP_n 724.03 → 817.10; LFR KL/r 137.28 (> C_c, Euler) → 74.93, F_cr 15.187 → 29.645 ksi, C 342.70 → 668.93 kip. Its governing LFR check is L2-U3-WB (0.530 / 0.885), unchanged.
- Test forces "`setF` −" are those of the 56-model set (member i: DC −(60 + 10i), DW −(8 + i), LL −(100 − 15k + 5i)); the worked cases (a)–(c) use the C6 forces.
- The heel template `t2h` and every web member: unchanged.

#### Where (anchors) and exact code

All changes are in `Gusset Plate Rating.html`, engine (`const GPR`): new `edgeStop()` just before `lmidLen()` (anchor `function lmidLen(q, d, poly, stops) {`); in `lmidLen()` the straight-line branch (anchor `// parts of the line that run along a plate edge`) and the along-edge walk (anchor `const es = edgeStop(cur,`); the L_mid row of the Whitmore buckling calc sheet (anchor `(rule confirmed by the engineer 2026-10-05)`); `methodHtml()` L_mid bullet (anchor `engineer's decision 2026-10-05`). Calc-sheet / drawing text: a stop of this kind reads "fastener line of X (where its fastener field starts alongside the plate edge)"; results carry `edge: true` (computed only, not saved).

Exact before/after (unified diff against main 98dc651, zero context lines):

```diff
@@ -1330 +1330,17 @@ const GPR = (function () {
-     Orientation-independent: the result depends only on the geometry relative to q and d. */
+     Orientation-independent: the result depends only on the geometry relative to q and d.
+     Where the path runs along a plate edge, another member's fastener field also stops it where that field starts alongside the path (edgeStop). */
+  /* Stop along a plate edge (C7, O18): the path segment from P0 in unit direction e, of length len; edgeIv = the parts [s0, s1] of it that lie on the
+     plate edge. Another member's fastener field stops the path at the first point where the path enters the projection of the field outline onto the
+     path line ([a, b] = range of (v - P0).e over the outline vertices): at a if a > s0, or at s0 if the field is already alongside where the edge part
+     begins; except that a field whose projection already contains the point where the measurement starts (q, atStart) does not stop it (the path does
+     not reach where that field starts). Over the whole segment, a path collinear with a field outline edge stops where it first touches that edge.
+     Returns the nearest stop { t, name } with t <= len, or null. */
+  function edgeStop(P0, e, len, edgeIv, stops, atStart) {
+    let best = null; const take = (t, name) => { if (t <= len + 1e-9 && (!best || t < best.t - 1e-9)) best = { t: Math.max(0, t), name }; };
+    stops.forEach(st => { const fd = st.poly, pr = fd.map(v => dot(sub(v, P0), e)), a = Math.min(...pr), b = Math.max(...pr);
+      edgeIv.forEach(([s0, s1]) => { if (a > s0 + 1e-9) { if (a <= s1 + 1e-9) take(a, st.name); } else if (b >= s0 - 1e-9 && !(atStart && s0 <= 1e-9)) take(s0, st.name); });
+      for (let k = 0; k < fd.length; k++) { const A = fd[k], ab = sub(fd[(k + 1) % fd.length], A), la = vlen(ab);
+        if (la < 1e-12 || Math.abs(crs(e, ab)) > 1e-7 * la || Math.abs(crs(e, sub(A, P0))) > 1e-6) continue;   // not collinear with the path
+        const o = [dot(sub(A, P0), e), dot(sub(A, P0), e) + dot(ab, e)], o0 = Math.min(...o), o1 = Math.max(...o);
+        if (o0 > 1e-9) take(o0, st.name); else if (o1 >= -1e-9 && !atStart) take(0, st.name); } });
+    return best; }
@@ -1337,0 +1354,5 @@ const GPR = (function () {
+      // parts of the line that run along a plate edge (collinear with an edge), then the stop where another member's fastener field starts alongside
+      const edgeIv = []; poly.forEach((A, k) => { const ab = sub(poly[(k + 1) % n], A), la = vlen(ab); if (la < 1e-12 || Math.abs(crs(d, ab)) > 1e-7 * la || Math.abs(crs(d, sub(A, q))) > 1e-6) return;
+        const o = [dot(sub(A, q), d), dot(sub(A, q), d) + dot(ab, d)], o0 = Math.max(0, Math.min(...o)), o1 = Math.min(L, Math.max(...o)); if (o1 > o0 + 1e-7) edgeIv.push([o0, o1]); });
+      const es = edgeStop(q, d, L, edgeIv, stops, true);
+      if (es && es.t < L - 1e-9) return { L: es.t, what: `fastener line of ${es.name} (where its fastener field starts alongside the plate edge)`, end: add(q, mul(d, es.t)), edge: true };
@@ -1343 +1364 @@ const GPR = (function () {
-    [1, -1].forEach(s => { let idx = vi >= 0 ? vi + s : (s > 0 ? ei + 1 : ei), cur = q, hit = null; const path = [q];
+    [1, -1].forEach(s => { let idx = vi >= 0 ? vi + s : (s > 0 ? ei + 1 : ei), cur = q, hit = null, hitE = false; const path = [q];
@@ -1347,2 +1368,3 @@ const GPR = (function () {
-        let tm = 1, w = null; stops.forEach(st => { const fd = st.poly; for (let k = 0; k < fd.length; k++) { const t = raySeg(cur, e, fd[k], fd[(k + 1) % fd.length]); if (t != null && t < tm) { tm = t; w = st.name; } } });
-        if (w) { hit = w; cur = add(cur, mul(e, tm)); path.push(cur); break; }
+        let tm = 1, w = null, wE = false; stops.forEach(st => { const fd = st.poly; for (let k = 0; k < fd.length; k++) { const t = raySeg(cur, e, fd[k], fd[(k + 1) % fd.length]); if (t != null && t < tm) { tm = t; w = st.name; } } });
+        const es = edgeStop(cur, mul(e, 1 / le), le, [[0, le]], stops, cur === q); if (es && es.t / le < tm - 1e-12) { tm = es.t / le; w = es.name; wE = true; }   // field starts alongside the edge
+        if (w) { hit = w; hitE = wE; cur = add(cur, mul(e, tm)); if (tm * le > 1e-9) path.push(cur); break; }
@@ -1351 +1373 @@ const GPR = (function () {
-      if (L > best.L + 1e-9) best = { L, what: hit ? `fastener line of ${hit}, measured along the plate edge` : 'plate edge, measured along the edge', end: cur, path }; });
+      if (L > best.L + 1e-9) best = { L, what: hit ? `fastener line of ${hit}${hitE ? ' (where its fastener field starts alongside the plate edge)' : ''}, measured along the plate edge` : 'plate edge, measured along the edge', end: cur, path, ...(hitE ? { edge: true } : {}) }; });
@@ -1600 +1622 @@ const GPR = (function () {
-        where: [whitWhere(g), wr('L<sub>mid</sub>', `Average of L<sub>1</sub>, L<sub>2</sub>, L<sub>3</sub> from the Whitmore ends and middle toward the work point, parallel to the member: ${W.L3.map(z => `${f3(z.L)} (${escH(z.what)})`).join(', ')}${W.ovL != null ? ' (overridden)' : ''}${W.clipA || W.clipB ? `. Whitmore end clipped at the plate edge: measured by the same rule as an unclipped end; the plate edge the end lies on does not stop the line${W.L3.some(z => z.path) ? ', and where the plate does not continue toward the work point from that end the length is measured along the plate edge (distance gained parallel to the member)' : ''}` : ''}`, f3(L), 'in', W.ovL != null ? 'Override' : 'NCHRP W-197; MBE 6A.6.12.6.8'),
+        where: [whitWhere(g), wr('L<sub>mid</sub>', `Average of L<sub>1</sub>, L<sub>2</sub>, L<sub>3</sub> from the Whitmore ends and middle toward the work point, parallel to the member: ${W.L3.map(z => `${f3(z.L)} (${escH(z.what)})`).join(', ')}${W.ovL != null ? ' (overridden)' : ''}${W.clipA || W.clipB ? `. Whitmore end clipped at the plate edge: measured by the same rule as an unclipped end; the plate edge the end lies on does not stop the line${W.L3.some(z => z.path) ? ', and where the plate does not continue toward the work point from that end the length is measured along the plate edge (distance gained parallel to the member)' : ''} (rule confirmed by the engineer 2026-10-05)` : ''}${W.L3.some(z => z.edge) ? '. A length along the plate edge stops where the fastener field of another member starts alongside the edge, i.e. at the start of the projection of that member\'s fastener-field outline onto the edge (engineer\'s decision 2026-10-05)' : ''}`, f3(L), 'in', W.ovL != null ? 'Override' : 'NCHRP W-197; MBE 6A.6.12.6.8'),
@@ -3008 +3030 @@ function methodHtml() { return `<div class="man-part active">
-  <li><b>L<sub>mid</sub>:</b> the average of the three lengths from the two ends and the middle of the Whitmore section, measured parallel to the member toward the WP, to the nearest fastener line of another member or the plate edge. A continuous chord's fastener field counts as one. A Whitmore end clipped at the plate edge is measured by the same rule, with the plate taken as its closed outline: the edge the end lies on does not stop the line, and a line running along a plate edge stays in the plate. Where the plate does not continue from the end toward the WP (the end lies on an edge or corner and the line would leave the plate at once), the length is measured along the plate edge from the end, over the edges that advance toward the WP, to a fastener line or to where the edge turns away; it is the distance gained parallel to the member. The rule does not depend on the orientation of the joint: a mirrored (upper-chord) or rotated joint gives the same L<sub>mid</sub>.</li>
+  <li><b>L<sub>mid</sub>:</b> the average of the three lengths from the two ends and the middle of the Whitmore section, measured parallel to the member toward the WP, to the nearest fastener line of another member or the plate edge. A continuous chord's fastener field counts as one. A Whitmore end clipped at the plate edge is measured by the same rule, with the plate taken as its closed outline: the edge the end lies on does not stop the line, and a line running along a plate edge stays in the plate. Where the plate does not continue from the end toward the WP (the end lies on an edge or corner and the line would leave the plate at once), the length is measured along the plate edge from the end, over the edges that advance toward the WP, to a fastener line or to where the edge turns away; it is the distance gained parallel to the member. <span class="badge pass" title="Convention confirmed by the engineer">engineer-confirmed 2026-10-05</span> Where a length runs along a plate edge (a free top or bottom edge, or the measurement along the edge), it also stops where the fastener field of another member starts alongside it: at the first point where the line enters the projection of that member's fastener-field outline (the outline through the outer hole centres) onto the line. A field that is already alongside the point the length starts from does not stop it; a line that touches or runs along a fastener-field outline stops there. <span class="badge pass" title="Convention confirmed by the engineer">engineer's decision 2026-10-05</span> The rule does not depend on the orientation of the joint: a mirrored (upper-chord) or rotated joint gives the same L<sub>mid</sub>.</li>
```

#### How verified (C7)

- `node --check` on every inline script (7 blocks): pass.
- Engine dumps, main 98dc651 vs this branch, 56 models (as C6): only the L_mid of chord members whose Whitmore end lies on a free top / bottom edge changes (table above); no governing check, warning, W_g, W_n or block-shear length changes; default and validation check results identical.
- Mirror / rotation test (same 25 pairs as C6): all identical.
- Unit cases of `lmidLen()` on synthetic plates (field ahead along a top and a bottom edge, field alongside the start passed, field behind, interior line beside a field unchanged, interior line collinear with a field edge, 37° rotation, heel walk with and without a field along the sloping edge, two-edge walk stopped at the corner): all pass (main fails the 5 cases that need the new stop).
- Independent hand script (no engine code) for (a), (b) and `t4d`: matches the tool (854.11 / 792.72; 817.10 / 668.93; RFs 4.081 / 5.290 / 3.743 / 6.247).
- jsdom: heel autosave saved by main loads, every result identical; spliced upper-chord export JSON saved by main imports, only U1-U2-WB / U2-U3-WB differ (L_mid 10.833 → 3.333); calc sheet, drawing tooltip and report show the edge-stop text and the confirmation; Summary governing unchanged; default model: every tab renders, status 1.17, Validation 17 of 17; Method tab text and badges; no runtime errors.
- Chromium (Playwright): Drawing tab of the spliced upper chord (L_mid arrows of U1-U2 / U2-U3 run 3 in along the top edge and stop at the other chord's first fastener line), U1-U2-WB calc sheet, Method tab, lower-chord spliced drawing; reviewed; no page errors.
- DXF: Phase 3 round trips (`gp3/rt.js`) and hand-written DXF cases (`gp3/cases.js`): output identical to main.
- Saved data: no key or format change (`gussetRating.autosave.v1`, `gussetRating.projects.v1`, export JSON, DXF unchanged).
- **Other copies:** none.
- **Open items:**
  - O14: closed (rule engineer-confirmed 2026-10-05).
  - O18: closed by C7.
  - (Closed by C8, 2026-10-05: the engineer keeps the rule; the tool now warns when the stopping field is not directly beside the edge.) New, for the engineer (not changed): a field "alongside" is any other member's field whose projection on the edge path is ahead of the start, however far it is from the edge, also when another field lies in between (e.g. the continuous chord in the default model stops at the diagonal L2-U3, 14.191 in, although the chord's own field lies between the edge and the diagonal). This only affects continuous chords (L_mid not used) in the models tested. Say if a field should count only when nothing lies between it and the edge.

## 2026-10-05 — PR: claude/gusset-lmid-warn (PR #49: https://github.com/mlococo88/All-Structural/pull/49)

### C8. Warning when an L_mid length along a plate edge is stopped by a fastener field that is not directly beside the edge   [warning only; no calculation change]

Engineer's decision (2026-10-05), on the open item raised in C7: **keep the C7 rule unchanged** (no calculation change) and warn in the app when a length along a plate edge was stopped by a fastener field that is not directly beside the edge, so the engineer can judge it. Example: the default model's continuous chord, L1-L2 end 2 along the bottom edge, stops at the L2-U3 diagonal's field (14.191 in) although the chord's own field lies between the edge and the diagonal.

#### C8.1 Criterion (as implemented)

- **Which lengths:** only the L_1 / L_2 / L_3 lengths that C7 stopped along a plate edge (`edgeStop`, straight line along an edge or the along-edge walk; "where its fastener field starts alongside the plate edge"). Nothing else is examined.
- **Test:** at the stop point S, draw the line perpendicular to the edge path toward the stopping field (the side of the field outline's vertex centroid). h = distance from S along that line to the stopping field's outline (`G[j].field`, the same outline C7 uses). The field is **not directly beside the edge** when any other fastener field (any member's, the member's own included; a continuous chord's two members count as one field) lies on the segment from S to that point (the segment shortened by 1e-6 in at both ends, so fields that only touch S or the stopping field do not count). This is the "another field lies between" criterion; no distance threshold is used (h is reported for information).
- **Ordinary case, no warning:** a field directly beside the edge, e.g. a spliced chord stopping at the other chord's first fastener line (default spliced: S = (1.5, −9), h = 3.0 in to L2-L3's field, nothing between).
- **Length if ignored:** `lmidLen()` run again from the same point with the stopping field removed from the stops, i.e. to the next stop (which may be another field, the plate edge, or the turn of the edge). L_mid if ignored = average with each flagged length replaced by that value.
- **Orientation independent:** the test uses only the geometry relative to S and the edge direction; mirrored and rotated joints give the same flags (test below).

#### C8.2 Where it shows

- **Warnings list** (Summary "Warnings" card, status-bar count, report "Warnings:" list): one warning per member, e.g. "Member L1-L2, L_mid: L3 (end 2) stops along the plate edge where the fastener field of L2-U3 starts alongside the edge, but that field is 32.292 in from the edge at the stop and the fastener field of L1-L2 / L2-L3 (continuous chord) lies between; length used 14.191 in, 25.500 in if that field were ignored (to the plate edge). Automatic L_mid 14.564 in (18.333 in if ignored), not used in any check (continuous chord member, no Whitmore buckling check). Judge whether this stop applies (rule C7, engineer's decision 2026-10-05)." For a member with a WB check it says "used in the Whitmore buckling check <id>-WB"; with an L_mid override, "not used: L_mid is overridden".
- **Whitmore buckling calc sheet** (Checks tab and report), L_mid "where" row, appended: "Warning, stopping field not directly beside the edge: L3 (end 2) stops at the fastener field of …, which is … in from the edge at the stop, with the fastener field of … between; … in used, … in if that field were ignored (…); L_mid would be … in. Judge whether this stop applies". Only members with a WB check have this row.
- **Method tab**, L_mid item: one sentence stating the criterion.

#### C8.3 §4 statement: no calculation change

No formula, factor, unit, L_mid, capacity or rating changes. The engine only gains read-only information: `edgeStop()` also returns the stopping field object (`st`); `lmidLen()` also returns `stop` and `e` (unit edge direction at the stop) for edge stops; the new `farField()` and the warning are computed after `W.LmidAuto` / `W.Lmid` and do not feed back. Checked: 56-model engine dump (every capacity, RF, governing check, W_g, W_n, L_1–L_3, L_mid and block-shear length) identical to main e831071; only the warnings lists differ (below). Governing provision of the underlying rule unchanged: L_mid per NCHRP Web-Only Document 197 / AASHTO MBE 3rd Ed. Art. 6A.6.12.6.8, measurement along the plate edge per C7 (tool interpretation, engineer's decision 2026-10-05).

#### C8.4 Check case (hand)

Default model (continuous chord L1-L2 / L2-L3, 4 lines × 6 rows, 4 in gage / pitch, first row 1.5 in from the WP; bottom plate edge y = −9).
- Fields: chord (one field) x −21.5 … 21.5, y −6 … 6; L2-U3 corners (20.734, 16.543), (30.376, 28.033), (22.333, 34.782), (12.691, 23.292); L2-U2 x −2.5 … 2.5, y 14 … 28.
- L1-L2 end 2: q = (−1.5, −9), path along the bottom edge in +x. C7: L2-U3's projection on the edge starts at x = 12.691 → S = (12.691, −9), L_3 = 12.691 − (−1.5) = 14.191 in (unchanged).
- Perpendicular at S (x = 12.691, upward): reaches L2-U3's outline at its corner (12.691, 23.292): h = 23.292 − (−9) = 32.292 in. The segment x = 12.691, y −9 … 23.292 crosses the chord field (y −6 … 6, x −21.5 … 21.5) → flagged; L2-U2 (x ≤ 2.5) is not on it.
- Ignoring L2-U3: no other field starts alongside the bottom edge ahead of q (L2-U2 projects onto x −2.5 … 2.5, which already contains q.x = −1.5, so it does not stop the length, C7 rule) → plate edge x = 24: 24 − (−1.5) = 25.500 in.
- L_mid = (4.000 + 25.500 + 14.191)/3 = 14.564 in used; (4.000 + 25.500 + 25.500)/3 = 18.333 in if ignored. Continuous chord member: no WB check, not used.
- L2-L3 end 1 is the mirror image (L2-U1, 14.191 / 25.500 in).
- Ordinary case: chord spliced, L1-L2 end 2 stops at L2-L3's field at S = (1.5, −9), h = 3.0 in, the segment x = 1.5, y −9 … −6 crosses no field (L1-L2's own field ends at x = −1.5) → no warning.
- Member with a WB check (synthetic, test only): chord spliced and L2-L3 turned to 30°. L1-L2 end 2 now stops at L2-U3 (14.191 in) with L2-L3's rotated field between → warning "used in the Whitmore buckling check L1-L2-WB", L_mid 6.318 in used, 10.088 in if ignored; L2-L3 end 1 stops along the edge at L2-U2 (3.835 in, h = 23.0 in, own field between; 7.299 in if ignored, to L1-L2's field).

#### Models that now show the warning (56-model set)

19 models gain warnings, all for continuous chord members (L_mid not used in any check): `default`, `mirror_default`, `tpl_t5`, `tpl_t5_Fpos`, `tpl_t5_Fneg`, `tpl_t4d`, `tpl_t4d_Fpos`, `tpl_t4d_Fneg`, `tpl_t5u`, `tpl_t5u_Fpos`, `tpl_t5u_Fneg` (two warnings each: both chord members, 14.191 → 25.500 in; L_mid 14.564 → 18.333 in, `t4d` 20.243 → 24.012 in); `tpl_t4v`, `tpl_t4v_Fpos`, `tpl_t4v_Fneg`, `tpl_t4u`, `tpl_t4u_Fpos`, `tpl_t4u_Fneg` (one: L1-L2 / U1-U2); `validation`, `mirror_validation` (one: CL, 13.874 → 21.500 in, L_mid 19.178 → 21.720 in). No spliced, heel or rotated-spliced model is flagged. No member with a WB check is flagged in the 56 models.

#### Where (anchors) and exact code

All changes are in `Gusset Plate Rating.html`: engine (`const GPR`) `edgeStop()` (anchor `const take = (t, st) =>`), `lmidLen()` straight-line edge stop (anchor `edge: true, stop: es.st, e: d`) and along-edge walk (anchor `hitSt = null, hitU = null`), new `farField()` just before `function segSeg(`, the warning in `compute()` after `W.LmidAuto = ` (anchor `// C8 (warning only, no calculation change)`), the L_mid "where" row of `capWB()` (anchor `Warning, stopping field not directly beside the edge`), and the Method tab L_mid item (anchor `The tool warns (no change to L<sub>mid</sub>)`).

Exact before/after (unified diff against main e831071, zero context lines):

```diff
@@ -1337 +1337 @@ const GPR = (function () {
-     Returns the nearest stop { t, name } with t <= len, or null. */
+     Returns the nearest stop { t, name, st } with t <= len (st = the stopping field), or null. */
@@ -1339 +1339 @@ const GPR = (function () {
-    let best = null; const take = (t, name) => { if (t <= len + 1e-9 && (!best || t < best.t - 1e-9)) best = { t: Math.max(0, t), name }; };
+    let best = null; const take = (t, st) => { if (t <= len + 1e-9 && (!best || t < best.t - 1e-9)) best = { t: Math.max(0, t), name: st.name, st }; };
@@ -1341 +1341 @@ const GPR = (function () {
-      edgeIv.forEach(([s0, s1]) => { if (a > s0 + 1e-9) { if (a <= s1 + 1e-9) take(a, st.name); } else if (b >= s0 - 1e-9 && !(atStart && s0 <= 1e-9)) take(s0, st.name); });
+      edgeIv.forEach(([s0, s1]) => { if (a > s0 + 1e-9) { if (a <= s1 + 1e-9) take(a, st); } else if (b >= s0 - 1e-9 && !(atStart && s0 <= 1e-9)) take(s0, st); });
@@ -1345 +1345 @@ const GPR = (function () {
-        if (o0 > 1e-9) take(o0, st.name); else if (o1 >= -1e-9 && !atStart) take(0, st.name); } });
+        if (o0 > 1e-9) take(o0, st); else if (o1 >= -1e-9 && !atStart) take(0, st); } });
@@ -1358 +1358 @@ const GPR = (function () {
-      if (es && es.t < L - 1e-9) return { L: es.t, what: `fastener line of ${es.name} (where its fastener field starts alongside the plate edge)`, end: add(q, mul(d, es.t)), edge: true };
+      if (es && es.t < L - 1e-9) return { L: es.t, what: `fastener line of ${es.name} (where its fastener field starts alongside the plate edge)`, end: add(q, mul(d, es.t)), edge: true, stop: es.st, e: d };
@@ -1364 +1364 @@ const GPR = (function () {
-    [1, -1].forEach(s => { let idx = vi >= 0 ? vi + s : (s > 0 ? ei + 1 : ei), cur = q, hit = null, hitE = false; const path = [q];
+    [1, -1].forEach(s => { let idx = vi >= 0 ? vi + s : (s > 0 ? ei + 1 : ei), cur = q, hit = null, hitE = false, hitSt = null, hitU = null; const path = [q];
@@ -1368,3 +1368,3 @@ const GPR = (function () {
-        let tm = 1, w = null, wE = false; stops.forEach(st => { const fd = st.poly; for (let k = 0; k < fd.length; k++) { const t = raySeg(cur, e, fd[k], fd[(k + 1) % fd.length]); if (t != null && t < tm) { tm = t; w = st.name; } } });
-        const es = edgeStop(cur, mul(e, 1 / le), le, [[0, le]], stops, cur === q); if (es && es.t / le < tm - 1e-12) { tm = es.t / le; w = es.name; wE = true; }   // field starts alongside the edge
-        if (w) { hit = w; hitE = wE; cur = add(cur, mul(e, tm)); if (tm * le > 1e-9) path.push(cur); break; }
+        let tm = 1, w = null, wE = false, wSt = null; stops.forEach(st => { const fd = st.poly; for (let k = 0; k < fd.length; k++) { const t = raySeg(cur, e, fd[k], fd[(k + 1) % fd.length]); if (t != null && t < tm) { tm = t; w = st.name; } } });
+        const es = edgeStop(cur, mul(e, 1 / le), le, [[0, le]], stops, cur === q); if (es && es.t / le < tm - 1e-12) { tm = es.t / le; w = es.name; wE = true; wSt = es.st; }   // field starts alongside the edge
+        if (w) { hit = w; hitE = wE; if (wE) { hitSt = wSt; hitU = mul(e, 1 / le); } cur = add(cur, mul(e, tm)); if (tm * le > 1e-9) path.push(cur); break; }
@@ -1373 +1373 @@ const GPR = (function () {
-      if (L > best.L + 1e-9) best = { L, what: hit ? `fastener line of ${hit}${hitE ? ' (where its fastener field starts alongside the plate edge)' : ''}, measured along the plate edge` : 'plate edge, measured along the edge', end: cur, path, ...(hitE ? { edge: true } : {}) }; });
+      if (L > best.L + 1e-9) best = { L, what: hit ? `fastener line of ${hit}${hitE ? ' (where its fastener field starts alongside the plate edge)' : ''}, measured along the plate edge` : 'plate edge, measured along the edge', end: cur, path, ...(hitE ? { edge: true, stop: hitSt, e: hitU } : {}) }; });
@@ -1374,0 +1375,13 @@ const GPR = (function () {
+  /* Distant-field flag (C8, warning only; L_mid is not changed): for an L_mid length z stopped along a plate edge by another member's fastener field
+     (z.edge, z.stop = that field, z.end = stop point S, z.e = unit direction of the edge path at S), look from S perpendicular to the edge toward that
+     field. h = distance from S to the field outline along that perpendicular. The field is "not directly beside the edge" when any other fastener field
+     in `all` (including the member's own) lies on that perpendicular segment between S and the field. Returns { name, h, between, Lalt, altWhat } with
+     the length if the stopping field were ignored (lmidLen with that field removed from `stops`), or null in the ordinary case. */
+  function farField(z, q, d, poly, stops, all) {
+    if (!z.edge || !z.stop || !z.e || !isFinite(z.L)) return null;
+    const S = z.end, fd = z.stop.poly, cen = mul(fd.reduce((a, v) => add(a, v), [0, 0]), 1 / fd.length); let n = [-z.e[1], z.e[0]]; if (dot(sub(cen, S), n) < 0) n = mul(n, -1);
+    const hs = lineHits(S, n, fd).filter(t => t > -1e-7); if (!hs.length) return null; const h = hs[0]; if (h < 1e-6) return null;
+    const a = add(S, mul(n, 1e-6)), b = add(S, mul(n, h - 1e-6)), between = all.filter(st => st !== z.stop && segInPolyCross(a, b, st.poly)).map(st => st.name);
+    if (!between.length) return null;
+    const alt = lmidLen(q, d, poly, stops.filter(st => st !== z.stop));
+    return { name: z.stop.name, h, between, Lalt: alt.L, altWhat: alt.what }; }
@@ -1526,0 +1540,5 @@ const GPR = (function () {
+        // C8 (warning only, no calculation change): a length along the plate edge stopped by a fastener field that is not directly beside the edge
+        W.L3.forEach(z => { const ff = farField(z, z.q, dir, poly, other, stops); if (ff) z.far = ff; });
+        if (W.L3.some(z => z.far)) { W.LmidAlt = W.L3.reduce((s, z) => s + (z.far ? z.far.Lalt : z.L), 0) / 3;
+          const use = isChordCont(i) ? 'not used in any check (continuous chord member, no Whitmore buckling check)' : W.ovL != null ? `not used: L_mid is overridden (${f3(W.ovL)} in)` : `used in the Whitmore buckling check ${m.id}-WB`;
+          warn.push(`Member ${m.id}, L_mid: ${W.L3.map((z, k) => z.far ? `L${k + 1} (${z.nm}) stops along the plate edge where the fastener field of ${z.far.name} starts alongside the edge, but that field is ${f3(z.far.h)} in from the edge at the stop and the fastener field of ${z.far.between.join(', ')} lies between; length used ${f3(z.L)} in, ${f3(z.far.Lalt)} in if that field were ignored (to the ${z.far.altWhat})` : null).filter(Boolean).join('; ')}. Automatic L_mid ${f3(W.LmidAuto)} in (${f3(W.LmidAlt)} in if ignored), ${use}. Judge whether this stop applies (rule C7, engineer's decision 2026-10-05).`); }
@@ -1622 +1640 @@ const GPR = (function () {
-        where: [whitWhere(g), wr('L<sub>mid</sub>', `Average of L<sub>1</sub>, L<sub>2</sub>, L<sub>3</sub> from the Whitmore ends and middle toward the work point, parallel to the member: ${W.L3.map(z => `${f3(z.L)} (${escH(z.what)})`).join(', ')}${W.ovL != null ? ' (overridden)' : ''}${W.clipA || W.clipB ? `. Whitmore end clipped at the plate edge: measured by the same rule as an unclipped end; the plate edge the end lies on does not stop the line${W.L3.some(z => z.path) ? ', and where the plate does not continue toward the work point from that end the length is measured along the plate edge (distance gained parallel to the member)' : ''} (rule confirmed by the engineer 2026-10-05)` : ''}${W.L3.some(z => z.edge) ? '. A length along the plate edge stops where the fastener field of another member starts alongside the edge, i.e. at the start of the projection of that member\'s fastener-field outline onto the edge (engineer\'s decision 2026-10-05)' : ''}`, f3(L), 'in', W.ovL != null ? 'Override' : 'NCHRP W-197; MBE 6A.6.12.6.8'),
+        where: [whitWhere(g), wr('L<sub>mid</sub>', `Average of L<sub>1</sub>, L<sub>2</sub>, L<sub>3</sub> from the Whitmore ends and middle toward the work point, parallel to the member: ${W.L3.map(z => `${f3(z.L)} (${escH(z.what)})`).join(', ')}${W.ovL != null ? ' (overridden)' : ''}${W.clipA || W.clipB ? `. Whitmore end clipped at the plate edge: measured by the same rule as an unclipped end; the plate edge the end lies on does not stop the line${W.L3.some(z => z.path) ? ', and where the plate does not continue toward the work point from that end the length is measured along the plate edge (distance gained parallel to the member)' : ''} (rule confirmed by the engineer 2026-10-05)` : ''}${W.L3.some(z => z.edge) ? '. A length along the plate edge stops where the fastener field of another member starts alongside the edge, i.e. at the start of the projection of that member\'s fastener-field outline onto the edge (engineer\'s decision 2026-10-05)' : ''}${W.L3.some(z => z.far) ? `. <b>Warning, stopping field not directly beside the edge:</b> ${W.L3.map((z, k) => z.far ? `L<sub>${k + 1}</sub> (${z.nm}) stops at the fastener field of ${escH(z.far.name)}, which is ${f3(z.far.h)} in from the edge at the stop, with the fastener field of ${escH(z.far.between.join(', '))} between; ${f3(z.L)} in used, ${f3(z.far.Lalt)} in if that field were ignored (to the ${escH(z.far.altWhat)})` : null).filter(Boolean).join('; ')}; L<sub>mid</sub> would be ${f3(W.LmidAlt)} in. Judge whether this stop applies` : ''}`, f3(L), 'in', W.ovL != null ? 'Override' : 'NCHRP W-197; MBE 6A.6.12.6.8'),
@@ -3030 +3048 @@ function methodHtml() { return `<div class="man-part active">
-  <li><b>L<sub>mid</sub>:</b> the average of the three lengths from the two ends and the middle of the Whitmore section, measured parallel to the member toward the WP, to the nearest fastener line of another member or the plate edge. A continuous chord's fastener field counts as one. A Whitmore end clipped at the plate edge is measured by the same rule, with the plate taken as its closed outline: the edge the end lies on does not stop the line, and a line running along a plate edge stays in the plate. Where the plate does not continue from the end toward the WP (the end lies on an edge or corner and the line would leave the plate at once), the length is measured along the plate edge from the end, over the edges that advance toward the WP, to a fastener line or to where the edge turns away; it is the distance gained parallel to the member. <span class="badge pass" title="Convention confirmed by the engineer">engineer-confirmed 2026-10-05</span> Where a length runs along a plate edge (a free top or bottom edge, or the measurement along the edge), it also stops where the fastener field of another member starts alongside it: at the first point where the line enters the projection of that member's fastener-field outline (the outline through the outer hole centres) onto the line. A field that is already alongside the point the length starts from does not stop it; a line that touches or runs along a fastener-field outline stops there. <span class="badge pass" title="Convention confirmed by the engineer">engineer's decision 2026-10-05</span> The rule does not depend on the orientation of the joint: a mirrored (upper-chord) or rotated joint gives the same L<sub>mid</sub>.</li>
+  <li><b>L<sub>mid</sub>:</b> the average of the three lengths from the two ends and the middle of the Whitmore section, measured parallel to the member toward the WP, to the nearest fastener line of another member or the plate edge. A continuous chord's fastener field counts as one. A Whitmore end clipped at the plate edge is measured by the same rule, with the plate taken as its closed outline: the edge the end lies on does not stop the line, and a line running along a plate edge stays in the plate. Where the plate does not continue from the end toward the WP (the end lies on an edge or corner and the line would leave the plate at once), the length is measured along the plate edge from the end, over the edges that advance toward the WP, to a fastener line or to where the edge turns away; it is the distance gained parallel to the member. <span class="badge pass" title="Convention confirmed by the engineer">engineer-confirmed 2026-10-05</span> Where a length runs along a plate edge (a free top or bottom edge, or the measurement along the edge), it also stops where the fastener field of another member starts alongside it: at the first point where the line enters the projection of that member's fastener-field outline (the outline through the outer hole centres) onto the line. A field that is already alongside the point the length starts from does not stop it; a line that touches or runs along a fastener-field outline stops there. <span class="badge pass" title="Convention confirmed by the engineer">engineer's decision 2026-10-05</span> The tool warns (no change to L<sub>mid</sub>) when the stopping field is not directly beside the edge: another member's fastener field (the member's own included) lies on the line from the stop point perpendicular to the edge, between the edge and the stopping field. The warning gives the length used and the length if that field were ignored. The rule does not depend on the orientation of the joint: a mirrored (upper-chord) or rotated joint gives the same L<sub>mid</sub>.</li>
```

#### How verified (C8)

- `node --check` on every inline script (7 blocks): pass.
- Engine dumps, main e831071 vs this branch, 56 models: every capacity, RF, governing check, W_g, W_n, L_1–L_3, L_mid and block-shear length identical; only the warnings lists differ (19 models, listed above). Synthetic WB cases (chord spliced, L2-L3 at 20°, 30°, 35°, 40°): all checks, RFs and L_mid identical to main.
- Mirror / rotation: the 25 pairs of C6 / C7 (`gl/sym.js`): all identical; the new warnings, normalised for member ids and end 1 ↔ end 2, are identical over the same 25 pairs plus default / validation rotated 137° and 30°, default mirrored + rotated 250°, and the synthetic WB case mirrored and rotated (137°, 250°).
- jsdom: default model loaded from an autosave written by main: results identical; Warnings card (2), status bar "2 warnings", report Warnings list show the flag; Validation tab 17 of 17; Method tab sentence present; synthetic WB case: warnings name L1-L2-WB / L2-L3-WB, L1-L2-WB calc sheet L_mid row and report show the warning, L2-U1-WB does not; spliced default: no flag; all tabs render; no runtime errors.
- Chromium (Playwright): Summary Warnings card (default), L1-L2-WB calc sheet and report Warnings list (synthetic WB case); reviewed; no page errors.
- DXF: Phase 3 round trips (`gp3/rt.js`) and hand-written DXF cases (`gp3/cases.js`): output identical to main.
- Saved data: no key or format change (`gussetRating.autosave.v1`, `gussetRating.projects.v1`, export JSON, DXF unchanged); nothing new is saved.
- **Other copies:** none.
- **Open items:**
  - The C7 open item ("should a field count only when nothing lies between it and the edge?"): closed by C8 (engineer: keep the rule, warn).
  - None new.

### C9 — 2026-10-05 — Hide the distant-field L_mid warning when that L_mid is not used (warning display only)

- **Engineer's decision (2026-10-05):** hide the C8 warning when the L_mid it is about is not used in any check.
- **Where:** `GPR` engine, member geometry loop. Anchor: `// C8 (warning only, no calculation change): a length along the plate edge stopped by a fastener field that is not directly beside the edge`. Also `methodHtml()`, the L_mid item (anchor: `The warning gives the length used and the length if that field were ignored.`).
- **Before:**
  ```js
          warn.push(`Member ${m.id}, L_mid: ${W.L3.map(
  ```
- **After:**
  ```js
          // C9: warn only when this L_mid is used in a check (hidden for a continuous chord member or an overridden L_mid)
          if (!isChordCont(i) && W.ovL == null) warn.push(`Member ${m.id}, L_mid: ${W.L3.map(
  ```
  Method tab, appended after "…if that field were ignored.": `It is shown only when that L<sub>mid</sub> is used in a Whitmore buckling check (not for a continuous chord member or an overridden L<sub>mid</sub>).`
- **Problem:** the C8 warning appeared on every continuous chord member (default model 2 warnings, validation model 1), although a continuous chord has no Whitmore buckling check, so the flagged L_mid is never used.
- **Governing provision:** none changed (warning display only). L_mid per NCHRP W-197 / MBE 3rd Ed. 6A.6.12.6.8 with the C7 rule, unchanged.
- **Check case:**
  - Default model: L_mid warnings 2 → 0; every check result and L_mid identical.
  - Validation model: 1 → 0.
  - Synthetic WB case (chord spliced, L2-L3 at 30°): 2 → 2 (L1-L2-WB and L2-L3-WB still warn; the calc-sheet note is unchanged).
  - Same case with L1-L2 L_mid overridden to 10 in: only L2-L3 warns.
- **How verified:** `node --check` on all 7 inline scripts: pass. The synthetic WB cases at 20°, 30°, 35° and 40° have identical capacities, RFs and L_mid to main (`o19/wbcmp.js`). Default and synthetic models: identical RFs and L_mid, warning counts as above (`o19/c9chk.js`).
- **Other copies:** none.
- **Open items:** none.

## 2026-10-06 — PR: claude/gusset-custom-holes (PR #53: https://github.com/mlococo88/All-Structural/pull/53)

### C10. Custom (irregular) hole patterns: hole table, DXF import without best fit, limit states generalized to arbitrary holes (s²/4g)   [calculation change for custom patterns only; every grid member computes exactly as before]

Engineer's request (2026-10-06): "Make this more universal so that custom bolt patterns can be accepted." Until now a member's fasteners could only be a regular grid (rows × gage lines, pitch, gage list, offset), and an irregular DXF hole pattern was forced to a best-fit grid (C3 warning + C4 confirmation box). Engineer's decisions: (a) DXF import keeps the holes exactly as drawn; (b) a hole table per member (along, across), editable, add/delete, paste from Excel; holes drawn in 2D/3D exactly there; (c) stagger s²/4g (LRFD 10th Ed. 6.8.3) on every net section that crosses holes, searching the straight path and zig-zag paths and using the minimum net length; (d) Whitmore spread from the outer holes of the row farthest from the WP (convention confirmed again).

#### C10.1 Model and saved data (§5)

- **Member fields (additive):** `pattern: 'grid' | 'custom'` and `holes: [[along, across], ...]` (inches, member-local: along = from the WP along the work line, + outward; across = + to the left looking out along the member). `memberDef()` defaults them to `'grid'` and `[]`, so old projects, autosaves, named projects and JSON exports load unchanged and give identical results (verified, C10.6). One hole diameter per member, from the existing fastener fields (d, hole size).
- **Grid fields of a custom member:** kept filled with the best-fit grid (`GPDXF.fitPattern`, refreshed on every table edit). This copy does not use them; they exist only so that an older copy of the tool, which ignores `pattern`/`holes`, computes with the nearest grid rather than stale values.
- **JSON project files:** `SCHEMA_VERSION` 1 → 2. A file is written as **version 2 only when a member has a custom pattern**; grid-only projects are still written as version 1 and open in older copies. Older copies check `version <= 1` on import, so they **refuse** a version-2 file ("The project is version 2; this tool reads version 1.") instead of computing with the grid fields. This copy reads versions 1 and 2. `data.v` stays 1 (unused).
- **Browser storage** (`gussetRating.autosave.v1`, `gussetRating.projects.v1`): keys and format unchanged; members simply carry the two new fields. An older copy opening such an autosave/named project has no version check: it ignores the hole list and computes with the best-fit grid in the grid fields (verified: case 1 autosave opened in main gives L2-U1-FS LRFR 531.09 kip, the 24-hole best fit, instead of 486.83 kip). Noted in the PR.
- No migration is needed: absent `pattern` means grid; nothing is renamed or removed.

#### C10.2 Generalized rules (each documented in the Method tab and in the calc sheet "where" rows; checks of a custom member carry a "custom holes: verify" badge)

Rows = holes grouped by along offset, gage lines = grouped by across offset, 1/16 in tolerance (`groups1`, centre = median). sIn / sOut = row nearest / farthest from the WP. For a rectangular grid every rule below reduces to the previous grid formula; grid members still run the original code lines unchanged (`memberGeom` grid branch, block-shear grid formulas, no stagger search).

| Limit state | Grid (unchanged) | Custom (generalized) |
|---|---|---|
| Fastener shear | N = n_r n_ℓ × planes; L_j = (n_r − 1)p | N = number of holes × planes (`nf = g.holes.length`, identical integer for grids); L_j = sOut − sIn |
| Bearing | per hole, L_c to next hole in line or edge | same per-hole rule (`lcHoles`, unchanged code) with the actual neighbours |
| Whitmore gross | g_s + 2L tan θ_W, g_s = outer gage lines, L = (n_r − 1)p | g_s = across spread of the holes of the row farthest from the WP, centred on them; L = sOut − sIn; section through the row nearest the WP. Warning if a hole lies outside the spread lines |
| Whitmore net | W_g − Σ(d_h + Δ), holes within d_h/2 of the line (any member) | max of that deduction and the best staggered chain (below) through the member's own holes within the Whitmore ends and within s_b = 2√(W_g d_n) beyond the line, plus the holes on the line |
| Block shear | L_vn = L_vg − 2(n_r − 0.5)d_n; L_tg = g_s; L_tn = g_s − (n_ℓ − 1)d_n | same planes (tension across row sIn between the outer holes t_min…t_max of the whole pattern; shear along t_min and t_max to the edge). Each plane: holes with centre within d_h/2 counted (corner hole at sIn half), or a staggered chain within s_b = 2√(L d_n) if it deducts more; each plane minimized on its own (conservative). Missing corner hole → warning, rectangle still used |
| Partial shear planes | L_g − Σ(d_h + Δ) of holes within d_h/2 | when any member is custom: max of that and, per plate interval of the line, the best chain through the holes on the line plus custom members' holes within s_b = 2√(L d_n,max) |
| L_mid fields | rectangle through the outer hole centres | convex hull of the hole centres (`hull`), = that rectangle for a grid; continuous chord field unchanged (rectangle along the chord enclosing all chord holes) |
| Chord ΔF | N = Σ n_r n_ℓ; L_j from hole projections | N from actual holes; L_j unchanged (already hole based) |
| Drawing / 3D / DXF | grid holes | actual holes (`g.holes`); Whitmore spread drawn from `g.wo` = outer holes of the far row |

**Staggered chain (`chainDed`, LRFD 10th Ed. 6.8.3):** net = gross − Σ w + Σ s²/4g over consecutive holes of a path, s = offset perpendicular to the section line, g = spacing along it (consecutive holes must be more than 1/16 in apart along the line). Dynamic programming over the candidate holes sorted along the line gives the path with the largest deduction D = Σw − Σs²/4g; optional fixed end points (block-shear corners). The section uses D only when it exceeds the straight-line deduction by more than 1e-9 in. A path may run entirely through a nearby row (no stagger terms), so the net width is never taken larger than at a row within the band. **Band s_b = 2√(L d_n):** a single step of more than s_b from the line costs s²/4g ≥ s_b²/(4L) = d_n, i.e. at least one hole's deduction.

**Why grids cannot change:** for a rectangular grid's own holes every monotone path has at most one hole per gage line (or row) and every stagger term is ≥ 0, so no path deducts more than the straight line through a full row/line; in any case grid members never run the search (all-grid joints: partial planes skip it too).

**Inputs and warnings (no check changed):** errors — no holes, a hole without numbers, along offset ≤ 0, two holes within 1/16 in (`holeErrors`). Warnings — hole outside the plate (existing warning), spacing < 3d (LRFD 10th Ed. 6.13.2.6.1), hole outside the Whitmore spread, missing block-shear corner hole.

#### C10.3 §4 callouts

1. **Fastener count N** (`fsGroup`). Before: `nf = g.nR * g.nL`. After: `nf = g.holes.length`. Grid: identical integer. Custom: actual holes. MBE 3rd Ed. 6A.6.12.6.3 / LRFD 10th Ed. 6.13.2.7. Check: case 1, N = 22 × 2 = 44 planes, φR = 0.80(44)(23)(0.6013) = 486.83 kip (was 48 planes, 531.09 kip).
2. **Long-joint length L_j** (custom): sOut − sIn (grid (n_r − 1)p unchanged). LRFD 6.13.2.7, MBE 6A.6.12.5.1. Case 1: 41 − 26 = 15 in < 50 in, R_L = 1.0 (same as grid).
3. **Whitmore gross width** (custom): g_s from the far row only (convention C4, θ_W = 30°), L = sOut − sIn. LRFD 10th Ed. 6.14.2.8, MBE 6A.6.12.6.7. Case 2: far row = one hole (30.5, +1.5) → g_s = 0, W = 0 + 2(10.5) tan 30° = 12.124 in (grid validation diagonal: 5 + 2(9) tan 30° = 15.392 in).
4. **Net widths/lengths with s²/4g** (custom): before, holes within d_h/2 of the line only; after, max of that and the staggered chain. LRFD 10th Ed. 6.8.3 (s²/4g); applied to Whitmore (6.14.2.8, 6.13.5.2), block shear A_vn / A_tn (6.13.4), partial plane A_vn (6.13.5.3, MBE 6A.6.12.6.6). Case 2 Whitmore: 1.000 → 1.8125 in deduction, W_n 11.124 → 10.312 in.
5. **Block shear net lengths** (custom): counted per plane with half corner holes + chain. LRFD 10th Ed. 6.13.4. Case 1: L_tn 7.500 → 8.500 in (one interior hole of the row nearest the WP removed), φR 916.90 → 963.30 kip.
6. **L_mid fastener field** (custom): convex hull of hole centres. NCHRP W-197 / MBE 6A.6.12.6.8 with C7 rule. Case 1: L_mid 11.010 in (unchanged, the removed holes are inside the hull).

No load factor, resistance factor, unit, code parameter or edition changes. Grid members: no computed result changes (C10.6).

#### C10.4 Check cases (hand)

Default code parameters, two 1/2 in A36 plates (Σt = 1.0 in, F_y 36, F_u 58 ksi), 7/8 in rivets r0 (F_v 23 ksi LRFR, φ_s 0.80; 30 ksi LFR), d_h = 0.9375, d_n = d_h + 1/16 = 1.000 in.

**Case 1 — default model, M3 L2-U1 (6 rows × 4 lines, e = 26, p = 3, g = 3.5 → t = −5.25, −1.75, 1.75, 5.25) with row 1 / gage line 2 (26, −1.75) and row 3 / gage line 3 (32, 1.75) removed: 22 holes.** Before = what the original tool produced from a DXF with these 22 circles (C3/C4 best-fit grid: the full 6 × 4 grid, 24 holes, confirmation box); after = custom, exact holes (same result whether imported from that DXF or typed/pasted).

- Fastener shear LRFR: 0.80 × (22 × 2) × 23 × π(0.875)²/4 = 0.80 × 44 × 23 × 0.6013 = **486.83 kip** (before 0.80 × 48 × 23 × 0.6013 = 531.09). LFR: 44 × 30 × 0.6013 = 793.74 (before 865.90).
- Whitmore: g_s = 10.5 (far row complete), L = 15, W = 10.5 + 2(15) tan 30° = 27.821, clipped at the plate to W_g = 25.570 in (unchanged). Straight line at s = 26 crosses 3 holes → 3.000 in; the chain search finds the full row at s = 29 (4 holes, 3 in from the line, inside s_b = 2√(25.570 × 1.0) = 10.113 in, no stagger terms) → 4.000 in governs → W_n = 21.570 in (unchanged; the missing row-1 hole does not raise W_n because row 2 is complete).
- Block shear: L1 = 17.040, L2 = 17.018, L_vg = 34.058 in. Shear planes t = −5.25 and t = 5.25: 6 holes each, corner half → 5.5 + 5.5 = 11 → L_vn = 23.058 (unchanged). Tension plane at s = 26, t −5.25…5.25: holes at −5.25 (½), 1.75 (1), 5.25 (½) = 2 → L_tn = 10.5 − 2 = **8.500 in** (before 7.500). R_n = min(0.58(58)(23.058) + 58(8.5), 0.58(36)(34.058) + 58(8.5)) = min(1268.67, 1204.13); φR = 0.80 × 1204.13 = **963.30 kip** (before 0.80 × (711.13 + 435) = 916.90).
- Bearing LRFR: tension 2296.27 → 2101.39, compression 2338.56 → 2143.68 kip (2 fewer holes). WY 874.50, WF 1000.86, WB 767.40 / 576.32 kip, L_mid 11.010 in: unchanged.
- RFs (L2-U1 in compression, default forces): FS LRFR Inv / Op / LFR Inv / Op **1.1718 / 1.5189 / 2.5634 / 4.2789 → 1.0032 / 1.3004 / 2.2743 / 3.7963**; BR 8.06 / 10.44 / 7.88 / 13.15 → 7.32 / 9.48 / 7.15 / 11.93; WB unchanged 2.07 / 2.69 / 1.40 / 2.34. Governing: LRFR Inv **1.17 → 1.00 (L2-U1-FS)**, LRFR Op 1.52 → 1.30 (L2-U1-FS), LFR Inv 1.40 (L2-U1-WB, unchanged), LFR Op 2.34 (WB, unchanged). With the L2-U1 forces reversed (tension, test only): BS RF 2.64 / 3.42 / 2.77 / 4.62 → 2.82 / 3.65 / 2.95 / 4.93; WY, WF unchanged.
- The best-fit grid was therefore unconservative for fastener shear and bearing by 24/22 (9 %).

**Case 2 — staggered pattern: validation model, diagonal D (45°) with 2 lines at g = 3 in (t = −1.5, +1.5) staggered by s = 1.5 in: line A at s = 20, 23, 26, 29; line B at 21.5, 24.5, 27.5, 30.5 (8 holes).**

- Rows (1/16 in): 8 rows of one hole. Row nearest the WP: s = 20 (hole A1). Far row: s = 30.5 (one hole, t = +1.5) → g_s = 0, centre t = +1.5, L = 30.5 − 20 = 10.5. W = 0 + 2(10.5)(0.57735) = **12.124 in** (not clipped). Warning: holes A3 (26, −1.5) and A4 (29, −1.5) lie outside the spread lines (half-width at s = 29: 1.5 × tan 30° = 0.866 about t = 1.5).
- Whitmore net: straight line at s = 20 crosses A1 only → 1.000. Band s_b = 2√(12.124 × 1.0) = 6.964 in (holes up to s = 26.96). Best chain A1 (s = 20, t = −1.5) → B1 (21.5, +1.5): s = 1.5, g = 3.0, s²/4g = 2.25/12 = 0.1875; D = 2(1.000) − 0.1875 = **1.8125 in** (> 1.000) → W_n = 12.124 − 1.8125 = **10.312 in**. (Only two gage lines, so no path has more than two holes; equal-value chains A2→B2 etc. are not larger.)
- WY LRFR: 0.95 × 36 × 12.124 × 1.0 = **414.65 kip**. WF: A_n = min(10.312, 0.85 × 12.124 = 10.306) = 10.306 → 0.80 × 58 × 10.306 = **478.18 kip**.
- Block shear: t_min = −1.5, t_max = +1.5, L_tg = 3.0; corner (20, −1.5) has hole A1 (½), corner (20, +1.5) has none (warning). Tension: A1 ½ → L_tn = 3 − 0.5 = **2.5**; no intermediate holes. Shear t = −1.5: A1 ½ + A2, A3, A4 = 3.5; chain via line B costs 3²/(4 × 1.5) = 1.5 > 1.0 per hole, not used. Shear t = +1.5: B1…B4 = 4.0. L1 = L2 = 10.500, L_vg = 21.000, L_vn = 21.0 − 7.5 = **13.500**. R_n = min(0.58(58)(13.5) + 58(2.5), 0.58(36)(21.0) + 58(2.5)) = min(599.14, 583.48) → φR = 0.80 × 583.48 = **466.79 kip**.
- Fastener shear unchanged (8 holes): 223.21 kip LRFR. L_mid 21.500 in (field = hull of the 8 holes); WB LRFR 293.35 kip.
- RFs (validation forces): WY 3.39 / 4.39 / 3.27 / 5.46, WF 3.99 / 5.18 / 3.86 / 6.44, BS 3.88 / 5.03 / 3.75 / 6.26 (grid validation diagonal: WY 4.45, WF 5.22, BS 4.55 LRFR Inv); governing remains D-FS 1.56 / 2.03 / 2.11 / 3.52.
- Partial plane SP1 (chord top line): chain computed (12.000 in, the 12 chord holes on the line) equals the straight deduction → L_n = 28.000 in, unchanged.

**Case 3 — a custom pattern that is an exact grid gives the same results as the grid member.** Every member of the default, validation and default-spliced models converted to custom with its grid holes ("Convert to custom"): 132 + 82 + 188 capacities and RFs compared, maximum relative difference **0** (bit-identical); same governing checks; same warnings (no custom-only warnings). Converting back ("Grid") restores the grid fields; results identical.

#### C10.5 UI (§6: grid UI unchanged)

- Members tab, each member: "Fastener pattern: Grid | Custom" switch (the existing `.seg` control). Grid shows the existing fields unchanged. Custom = "Convert to custom" (copies the current grid holes into the table) and shows the hole table (along, across, fractions accepted, × to delete), "Add hole", count, "Paste from Excel" (two columns, tab or comma, header row optional; Replace the table / Add to the table), and validation (errors: duplicates, missing numbers, along ≤ 0; warnings: outside the plate, spacing < 3d). "Grid" converts back only when the holes form an exact regular grid (within 1/16 in); otherwise it is disabled with the reason in its tooltip and a note.
- Checks/report: "custom holes: verify" badge; W_n, A_vn, A_tn, A_vn (planes) "where" rows show the hole counts and any governing staggered path with its s²/4g terms; inputs section lists every hole of each custom member; Method tab section "Custom (irregular) hole patterns".
- DXF import: no best-fit and no confirmation checkbox (C4 checkbox path removed: `cadFitOk`, `#cad-fit-ok`, the "hole off the regular pattern / missing hole" legend); preview shows holes as read; the change table lists "Holes (pattern, count)" per member; an info box names the custom members. Export writes the actual holes. A custom member whose drawn holes equal its own stays custom unchanged (exact round trip).

#### C10.6 How verified

- `node --check` on all 7 inline scripts: pass.
- **Grid models:** 56-model set (`gl/models.js`: default, validation, all templates with ± forces, spliced, mirrored, rotated). Engine dump, main 381e299 vs this branch: rounded dump (`gl/dump.js`) byte-identical; full-precision dump (every capacity, RF, D/C, LaTeX substitution string, "where" rows, warnings, W_g, W_n, L_1–L_3, L_mid, block-shear lengths, plane lengths, L_mid stop polygons) **byte-identical**.
- Prior suites, main vs branch, identical output: `gl/sym.js` (25 mirror/rotation pairs), `o19/symw.js`, `o18/unit.js` (L_mid unit cases), `o19/hand.js`, `o19/c9chk.js`, `gp3/rt.js` (DXF round trips). `gp3/cases.js` (hand-written DXFs) differs only as intended: `06_irregular` and `13_varying_pitch` now import as custom (06: governing LRFR Inv 1.172 → 0.766, L2-U2-FS with the 6 drawn holes instead of the 10-hole best fit), and every import lists the new "Holes (pattern, count)" row.
- Mirror/rotation with custom members (`gch/symc.js`): 5 custom models vs their mirror images (holes [a, c] → [a, −c]) and 2 models rotated 30°, 137°, 250°: all identical.
- Custom DXF round trips (`gch/rtc.js`): case 1, case 2, an all-custom joint, a custom vertical with filler, an exact-grid custom member: export → import onto itself = 0 changes, holes identical, results identical; onto the all-grid model = custom with exactly the exported holes, results identical.
- Check cases 1–3 (`gch/cases.js`): numbers above; case 1 "before" taken from main importing the 22-hole DXF.
- jsdom (`gch/dom.js`, 45 checks): old autosave, old JSON (version 1) and old named project from main load with identical results; switch; Convert to custom (24 rows, results identical); delete; edit with a fraction; spacing/duplicate/outside-plate messages; paste with header (tab) and without (comma); autosave content; JSON version 2 / 1; main refuses version 2; DXF import of the 22-hole drawing (no checkbox, change row, Apply, autosave, Undo); 2D drawing 104 circles; badges; report hole list; Method text; every tab renders; Validation 17 of 17; no runtime errors.
- Chromium (Playwright): hole table and paste box, 2D drawing (case 1 zoom, case 2), 3D view, L2-U1-WF calc sheet, DXF import preview and change table; reviewed.

- **Other copies:** none (the DXF module's `memGeo` duplicates the engine layout inside this file; both updated).
- **Open items (questions for the engineer):** (answered 2026-10-06 except 3, see C11)
  1. Whitmore for staggered patterns: with 1/16 in row grouping, the "row farthest from the WP" of a staggered pattern is a single hole (g_s = 0, case 2). Should the far "row" include holes within one stagger distance (e.g. the last two staggered rows) for the spread?
  2. Whitmore net width: a path through a nearby full row (within s_b) is allowed to govern (case 1 keeps W_n = 21.570 in). Confirm, or restrict paths to ones that cross the Whitmore line.
  3. Band s_b = 2√(L d_n) for the stagger search: confirm, or give a fixed band (e.g. one pitch).
  4. Block shear with a missing corner hole: the rectangle between the outer lines is used (warning). Should other block shapes (stepped / L-shaped) be searched?
  5. Bearing L_c "in line" test (centres offset < mean hole radius) for staggered holes offset between d_h/2 and d_h: those holes are not treated as in line (edge distance used instead). Keep?
  6. Older copies opening an autosave / named project with a custom member compute with the best-fit grid (no version check in browser storage). Acceptable, or should the custom member's grid fields be made invalid so older copies stop with an input error?

Exact before/after (unified diff against main 381e299, zero context lines; anchors are the hunk headers' function names and the comments containing "C10"):

```diff
@@ -101,0 +102,5 @@ header {
+.seg button:disabled { opacity: .45; cursor: not-allowed; }
+.pat-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
+.pat-row .pat-lbl { font-size: 12px; font-weight: 600; color: var(--text-dim); }
+.hole-box { display: grid; gap: 8px; }
+.hole-box .atbl input { padding: 0 22px 0 6px !important; }
@@ -1214 +1219,3 @@ const GPR = (function () {
-  const SCHEMA = 'gusset-rating-project', SCHEMA_VERSION = 1;
+  /* project file version: 1 = grid fastener patterns only; 2 (C10) = may contain custom hole patterns. A file is written as version 2 only when a member
+     has a custom pattern, so older copies of the tool (which read version 1 only) refuse it instead of computing with the grid fields. */
+  const SCHEMA = 'gusset-rating-project', SCHEMA_VERSION = 2;
@@ -1391,0 +1399,32 @@ const GPR = (function () {
+  /* ---------- C10: custom (irregular) hole patterns ---------- */
+  const TOLH = 1 / 16;   // holes of a custom pattern within 1/16 in along (across) the member form one row (gage line)
+  const medianOf = a => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
+  /* 1-D groups (a gap larger than tol starts a new group), ascending: c = group centres (median), of = group index of each value */
+  function groups1(vals, tol) { const o = vals.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), gs = [], of = [];
+    o.forEach(([x, i]) => { const g = gs[gs.length - 1]; if (g && x - g.last <= tol) { g.ix.push(i); g.last = x; } else gs.push({ ix: [i], last: x }); });
+    gs.forEach((g, k) => g.ix.forEach(i => { of[i] = k; })); return { c: gs.map(g => medianOf(g.ix.map(i => vals[i]))), of }; }
+  /* convex hull, counterclockwise (collinear points: the two extremes; one point: itself) */
+  function hull(pts) { const s = pts.map(q => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => crs(sub(a, o), sub(b, o)), lo = [], up = [];
+    if (s.length < 3) return s;
+    s.forEach(q => { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 1e-9) lo.pop(); lo.push(q); });
+    for (let i = s.length - 1; i >= 0; i--) { const q = s[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 1e-9) up.pop(); up.push(q); }
+    lo.pop(); up.pop(); return lo.concat(up); }
+  /* Staggered holes on a net section (LRFD 10th Ed. 6.8.3): net length = gross length − Σ(d_h + Δ) + Σ s²/4g over consecutive holes of the path.
+     chainDed returns the path (chain) of holes that removes the most, ded = Σ w − Σ s²/(4g), with s = offset of consecutive holes perpendicular to
+     the section line and g = their spacing along it (consecutive holes must be more than 1/16 in apart along the line).
+     pts: [{ a: position along the line, c: perpendicular offset, w: deduction, h }]; A / B: points the chain must start / end at ({ a, c, w }), or null
+     (free end at the plate edge). Result: { v: deduction, chain: [pts], terms: [{ s, g, x: s²/4g }] }. */
+  function chainDed(pts, A, B) {
+    const q = pts.filter(x => (!A || x.a - A.a > TOLH) && (!B || B.a - x.a > TOLH)).sort((x, y) => x.a - y.a), n = q.length, val = [], prv = [];
+    const cost = (x, y) => (y.c - x.c) * (y.c - x.c) / (4 * (y.a - x.a)), ok = (x, y) => y.a - x.a > TOLH;
+    for (let i = 0; i < n; i++) { let best = A ? A.w - cost(A, q[i]) : 0, bp = -1;
+      for (let j = 0; j < i; j++) if (ok(q[j], q[i])) { const x = val[j] - cost(q[j], q[i]); if (x > best + 1e-9) { best = x; bp = j; } }   // ties: the first chain found
+      val[i] = q[i].w + best; prv[i] = bp; }
+    let bv, bi = -1;
+    if (B) { bv = A ? A.w - cost(A, B) : 0; for (let i = 0; i < n; i++) { const x = val[i] - cost(q[i], B); if (x > bv + 1e-9) { bv = x; bi = i; } } bv += B.w; }
+    else { bv = A ? A.w : 0; for (let i = 0; i < n; i++) if (val[i] > bv + 1e-9) { bv = val[i]; bi = i; } }
+    const chain = []; for (let i = bi; i >= 0; i = prv[i]) chain.unshift(q[i]);
+    const path = [...(A ? [A] : []), ...chain, ...(B ? [B] : [])], terms = [];
+    for (let k = 1; k < path.length; k++) { const s = path[k].c - path[k - 1].c, g = path[k].a - path[k - 1].a; if (Math.abs(s) > 1e-9) terms.push({ s, g, x: s * s / (4 * g) }); }
+    return { v: bv, chain, terms }; }
+
@@ -1393 +1432,4 @@ const GPR = (function () {
-  function memberDef(o) { return deepMerge({ id: 'M', role: 'web', ang: 0, sec: { type: 'box', w: 12, d2: 12, desc: '' }, cut: 0,
+  /* pattern (C10): 'grid' = rows × gage lines from the fast fields (absent in older files: grid); 'custom' = holes [[along, across], ...] in inches,
+     member-local (along from the WP, + outward; across + to the left looking out along the member). The grid fields of a custom member hold the
+     best-fit grid for older copies of the tool only; this copy does not use them. */
+  function memberDef(o) { return deepMerge({ id: 'M', role: 'web', ang: 0, sec: { type: 'box', w: 12, d2: 12, desc: '' }, cut: 0, pattern: 'grid', holes: [],
@@ -1398 +1440 @@ const GPR = (function () {
-      v: SCHEMA_VERSION,
+      v: 1,
@@ -1450,0 +1493 @@ const GPR = (function () {
+    if (m.pattern === 'custom') return customGeom(m, idx, p, u, v);
@@ -1460 +1503,16 @@ const GPR = (function () {
-      field: [P_(sIn, tmin), P_(sOut, tmin), P_(sOut, tmax), P_(sIn, tmax)], w, cut, body: (sEnd) => [P_(cut, -w / 2), P_(sEnd, -w / 2), P_(sEnd, w / 2), P_(cut, w / 2)] };
+      field: [P_(sIn, tmin), P_(sOut, tmin), P_(sOut, tmax), P_(sIn, tmax)], w, cut, body: (sEnd) => [P_(cut, -w / 2), P_(sEnd, -w / 2), P_(sEnd, w / 2), P_(cut, w / 2)],
+      custom: false, wo: [P_(sOut, tmin), P_(sOut, tmax)] };
+  }
+  /* C10: geometry of a custom pattern, with the same meaning as for a grid. Rows = holes grouped by the along offset (1/16 in), gage lines = grouped by
+     the across offset. sIn / sOut = the row nearest to / farthest from the WP; gS, tc = across extent and centre of the farthest row's holes (Whitmore spread);
+     Lc = sOut − sIn; tmin / tmax = outer holes of the whole pattern; field (L_mid stops) = convex hull of the hole centres; wo = Whitmore spread origins. */
+  function customGeom(m, idx, p, u, v) {
+    const f = m.fast, P_ = (s, t) => add(mul(u, s), mul(v, t)), d = num(f.d), dh = holeDia(f, p), dn = dh + p.dNet;
+    const hs = (m.holes || []).map(q => [num((q || [])[0]), num((q || [])[1])]), Rg = groups1(hs.map(q => q[0]), TOLH), Lg = groups1(hs.map(q => q[1]), TOLH);
+    const holes = hs.map(([s, t], k) => { const xy = P_(s, t); return { m: idx, row: Rg.of[k], line: Lg.of[k], s, t, x: xy[0], y: xy[1], d, dh, dn }; });
+    const ss = Rg.c, ts = Lg.c, nR = ss.length, nL = ts.length, sIn = ss[0], sOut = ss[nR - 1], tmin = Math.min(...hs.map(q => q[1])), tmax = Math.max(...hs.map(q => q[1]));
+    const t1st = holes.filter(h => h.row === nR - 1).map(h => h.t), t1 = Math.min(...t1st), t2 = Math.max(...t1st), n = hs.length;
+    const w = num(m.sec.w) || 0, cut = num(m.cut) || 0, cs = hs.reduce((a, q) => a + q[0], 0) / n, ct = hs.reduce((a, q) => a + q[1], 0) / n;
+    return { u, v, P: P_, nR, nL, pitch: NaN, e: sIn, off: (tmin + tmax) / 2, ts, ss, gl: ts.slice(1).map((t, j) => t - ts[j]), d, dh, dn, holes, tmin, tmax, tc: (t1 + t2) / 2, gS: t2 - t1, Lc: sOut - sIn, sIn, sOut,
+      centroid: P_(cs, ct), field: hull(holes.map(h => [h.x, h.y])), w, cut, body: (sEnd) => [P_(cut, -w / 2), P_(sEnd, -w / 2), P_(sEnd, w / 2), P_(cut, w / 2)],
+      custom: true, wo: [P_(sOut, t1), P_(sOut, t2)], t1, t2 };
@@ -1463,0 +1522,7 @@ const GPR = (function () {
+  /* C10: errors in a custom hole list (no holes, a hole without numbers, along offset not beyond the WP, two holes at the same position) */
+  function holeErrors(m) { const E = [], hs = Array.isArray(m.holes) ? m.holes : [], q = hs.map(h => [num((h || [])[0]), num((h || [])[1])]);
+    if (!hs.length) E.push('the custom fastener pattern has no holes.');
+    q.forEach(([a, c], k) => { if (!isFinite(a) || !isFinite(c)) E.push(`hole ${k + 1}: enter numbers for along and across.`); else if (!(a > 0)) E.push(`hole ${k + 1}: the along offset must be positive (beyond the work point).`); });
+    const dup = []; for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) if (Math.hypot(q[i][0] - q[j][0], q[i][1] - q[j][1]) <= TOLH) dup.push(`${i + 1} and ${j + 1}`);
+    if (dup.length) E.push(`holes ${dup.slice(0, 6).join(', ')}${dup.length > 6 ? ' and others' : ''} are at the same position (within 1/16 in); delete the duplicate.`);
+    return E; }
@@ -1478,0 +1544,2 @@ const GPR = (function () {
+      if (m.pattern === 'custom') { holeErrors(m).forEach(x => E.push(`${nm}: ${x}`)); }   // C10: custom pattern (the grid fields are not used)
+      else {
@@ -1481 +1548 @@ const GPR = (function () {
-      if (num(f.nL) > 1 && gageList(f.g, Math.round(num(f.nL))).some(g => !(g > 0))) E.push(`${nm}: gages must be positive numbers.`);
+      if (num(f.nL) > 1 && gageList(f.g, Math.round(num(f.nL))).some(g => !(g > 0))) E.push(`${nm}: gages must be positive numbers.`); }
@@ -1482,0 +1550 @@ const GPR = (function () {
+      if (m.pattern !== 'custom') {
@@ -1484 +1552 @@ const GPR = (function () {
-      if (!isFinite(num(f.off))) E.push(`${nm}: transverse offset must be a number.`);
+      if (!isFinite(num(f.off))) E.push(`${nm}: transverse offset must be a number.`); }
@@ -1512,0 +1581,6 @@ const GPR = (function () {
+    // C10, custom patterns (warnings only): spacing below 3d; holes outside the Whitmore spread lines from the row farthest from the WP
+    G.forEach((g, i) => { if (!g.custom) return; const id = P.members[i].id, hs = g.holes, close = [];
+      for (let a = 0; a < hs.length; a++) for (let b = a + 1; b < hs.length; b++) { const s = Math.hypot(hs[a].x - hs[b].x, hs[a].y - hs[b].y); if (s < 3 * g.d - 1e-9) close.push([s, a, b]); }
+      if (close.length) { close.sort((x, y) => x[0] - y[0]); warn.push(`Member ${id} (custom holes): ${close.length} pair${close.length > 1 ? 's' : ''} of holes closer than 3d = ${f3(3 * g.d)} in (closest: holes ${close[0][1] + 1} and ${close[0][2] + 1}, ${f3(close[0][0])} in apart); check the minimum spacing (LRFD 10th Ed. 6.13.2.6.1). Warning only; the checks are not changed.`); }
+      const tn = Math.tan(p.thW * PI / 180), out = hs.filter(h => Math.abs(h.t - g.tc) > g.gS / 2 + (g.sOut - h.s) * tn + 1e-6);
+      if (out.length) warn.push(`Member ${id} (custom holes): ${out.length} hole${out.length > 1 ? 's lie' : ' lies'} outside the ${f1(p.thW)}° Whitmore spread lines from the outer holes of the row farthest from the WP (hole${out.length > 1 ? 's' : ''} ${out.map(h => hs.indexOf(h) + 1).join(', ')}). The Whitmore section is still taken from that row (convention C4); verify it for this pattern.`); });
@@ -1525,0 +1600,19 @@ const GPR = (function () {
+    /* ----- C10: block shear lengths of a custom pattern. The same planes as for a grid: tension plane across the row nearest the WP (s = sIn) between
+       the outer lines of the pattern (t = tmin, tmax); shear planes along t = tmin and t = tmax from that row outward to the plate edge. Net length of each
+       plane: gross − Σ(d_h + Δ) of the member's holes on it (centre within d_h/2; a hole at a corner, where the planes meet, counts half), or the
+       staggered chain (s²/4g) through the member's holes within s_b = 2√(L d_n) of the plane that deducts more; each plane on its own (conservative).
+       For a rectangular grid this gives 2(n_r − 0.5) and (n_ℓ − 1) holes, as before. A missing corner hole is reported (verify). ----- */
+    function bsCustom(g, B, L1, L2) { const hs = g.holes, dn = g.dn, id = P.members[hs[0].m].id;
+      const corner = t => hs.find(h => Math.abs(h.s - g.sIn) <= TOLH && Math.abs(h.t - t) <= TOLH) || null, c1 = corner(g.tmin), c2 = corner(g.tmax);
+      const shear = (tk, ck, Lk) => { const on = hs.filter(h => Math.abs(h.t - tk) < h.dh / 2 - 1e-9 && h.s >= g.sIn - TOLH), K = on.length - (ck ? 0.5 : 0), band = 2 * Math.sqrt(Lk * dn);
+        const ch = chainDed(hs.filter(h => h !== ck && Math.abs(h.t - tk) <= band + 1e-9).map(h => ({ a: h.s - g.sIn, c: h.t - tk, w: dn, h })), { a: ck ? ck.s - g.sIn : 0, c: ck ? ck.t - tk : 0, w: ck ? dn / 2 : 0 }, null);
+        return { n: on.length, K, straight: K * dn, band, ...ch, used: ch.v > K * dn + 1e-9 }; };
+      const Ltg = g.tmax - g.tmin, on = hs.filter(h => Math.abs(h.s - g.sIn) < h.dh / 2 - 1e-9 && h.t >= g.tmin - TOLH && h.t <= g.tmax + TOLH), Kt = on.reduce((s, h) => s + (h === c1 || h === c2 ? 0.5 : 1), 0), bt = 2 * Math.sqrt(Ltg * dn);
+      const cht = chainDed(hs.filter(h => h !== c1 && h !== c2 && h.s - g.sIn <= bt + 1e-9).map(h => ({ a: h.t, c: h.s - g.sIn, w: dn, h })),
+        { a: c1 ? c1.t : g.tmin, c: c1 ? c1.s - g.sIn : 0, w: c1 ? dn / 2 : 0 }, { a: c2 ? c2.t : g.tmax, c: c2 ? c2.s - g.sIn : 0, w: c2 ? dn / 2 : 0 });
+      const s1 = shear(g.tmin, c1, L1), s2 = shear(g.tmax, c2, L2), t = { n: on.length, K: Kt, straight: Kt * dn, band: bt, ...cht, used: cht.v > Kt * dn + 1e-9 };
+      B.cust = { s1, s2, t, c1: !!c1, c2: !!c2 }; B.LvgAuto = L1 + L2;
+      B.LvnAuto = B.LvgAuto - (s1.used || s2.used ? Math.max(s1.v, s1.straight) + Math.max(s2.v, s2.straight) : (s1.K + s2.K) * dn);
+      B.LtgAuto = Ltg; B.LtnAuto = Ltg - (t.used ? t.v : Kt * dn);
+      if (!c1 || !c2) warn.push(`Member ${id} (custom holes), block shear: no hole at ${!c1 && !c2 ? 'either end' : 'one end'} of the row nearest the WP (at the outer line${!c1 && !c2 ? 's' : ''} t = ${[!c1 ? f3(g.tmin) : null, !c2 ? f3(g.tmax) : null].filter(x => x != null).join(' and ')} in). The block is taken as the rectangle between the outer lines of the pattern from that row to the plate edge; other block shapes are not searched (verify).`); }
+
@@ -1532,0 +1626,5 @@ const GPR = (function () {
+        // C10, custom pattern: staggered chains (s²/4g) through the member's own holes within the band s_b = 2√(W_g d_n) beyond the Whitmore line and
+        // within its ends, and the holes on the line; the larger deduction governs (a grid's own holes cannot give a larger one: no change for grids)
+        if (g.custom) { const ded0 = W.WgAuto - W.WnAuto, band = 2 * Math.sqrt(Math.max(0, W.WgAuto) * g.dn), loc = h => ({ a: dot(sub([h.x, h.y], c), g.v), c: dot(sub([h.x, h.y], c), g.u), w: h.dn, h });
+          const cand = [...new Set([...W.cross, ...g.holes.filter(h => { const q = loc(h); return q.a >= tA - 1e-9 && q.a <= tB + 1e-9 && Math.abs(q.c) <= band + 1e-9; })])];
+          const ch = chainDed(cand.map(loc), null, null); W.stag = { band, straight: ded0, ...ch, used: ch.v > ded0 + 1e-9 }; if (W.stag.used) W.WnAuto = W.WgAuto - ch.v; }
@@ -1553 +1651,3 @@ const GPR = (function () {
-        else { B.LvgAuto = L1 + L2; B.LvnAuto = B.LvgAuto - 2 * (g.nR - 0.5) * g.dn; B.LtgAuto = g.gS; B.LtnAuto = g.gS - (g.nL - 1) * g.dn;
+        else if (g.custom) bsCustom(g, B, L1, L2);   // C10: same planes, holes counted along each plane (corner hole half) with staggered chains
+        else { B.LvgAuto = L1 + L2; B.LvnAuto = B.LvgAuto - 2 * (g.nR - 0.5) * g.dn; B.LtgAuto = g.gS; B.LtnAuto = g.gS - (g.nL - 1) * g.dn; }
+        if (B.ok) {
@@ -1567 +1667 @@ const GPR = (function () {
-    function fsGroup(m, g, meth, Lj) { const f = m.fast, fd = FAST[f.grade], d = g.d, Ab = PI * d * d / 4, Ns = num(f.Ns) === 2 ? 2 : 1, nf = g.nR * g.nL, nfast = nf * (Ns === 2 ? 1 : Np), planes = nfast * Ns;
+    function fsGroup(m, g, meth, Lj) { const f = m.fast, fd = FAST[f.grade], d = g.d, Ab = PI * d * d / 4, Ns = num(f.Ns) === 2 ? 2 : 1, nf = g.holes.length, nfast = nf * (Ns === 2 ? 1 : Np), planes = nfast * Ns;
@@ -1579,0 +1680,5 @@ const GPR = (function () {
+    /* C10: text for a staggered (s²/4g) net-section deduction of a custom pattern; st = { v, straight, chain, terms, band, used } */
+    const stagTxt = st => { if (!st) return ''; if (!st.used) return `; custom holes: no staggered path (s²/4g) through holes within ${f3(st.band)} in of the line deducts more (rule C10, verify)`;
+      const sx = st.terms.reduce((s, q) => s + q.x, 0), nh = st.chain.length;
+      return st.terms.length ? `; custom holes: a staggered path through ${nh} hole${nh === 1 ? '' : 's'} governs: Σ(d<sub>h</sub> + Δ) − Σ s²/4g = ${f3(st.v + sx)} − (${st.terms.map(q => `${f3(Math.abs(q.s))}²/(4 × ${f3(q.g)})`).join(' + ')}) = ${f3(st.v)} in, more than ${f3(st.straight)} in on the straight line (LRFD 6.8.3; rule C10, verify)`
+        : `; custom holes: the path through the ${nh} holes of a nearby row (within ${f3(st.band)} in, no stagger) governs: Σ(d<sub>h</sub> + Δ) = ${f3(st.v)} in, more than ${f3(st.straight)} in on the straight line (rule C10, verify)`; };
@@ -1620 +1725 @@ const GPR = (function () {
-        where: [whitWhere(g), wr('W<sub>n</sub>', `Net Whitmore width: W<sub>g</sub> − Σ(d<sub>h</sub> + ${f4(p.dNet)}) for the ${W.cross.length} hole${W.cross.length === 1 ? '' : 's'} on the section${W.ovN != null ? ' (overridden)' : ''}`, f3(W.Wn), 'in', W.ovN != null ? 'Override' : 'LRFD 6.8.3'), wr('A<sub>n</sub>', capOn ? `Net area, A<sub>n</sub> ≤ ${f2(p.capAn)} A<sub>g</sub> limit applied: ${An < An0 - 1e-9 ? `${f2(p.capAn)} W<sub>g</sub>Σt governs (W<sub>n</sub>Σt = ${f3(An0)} in²)` : `W<sub>n</sub>Σt governs (${f2(p.capAn)} W<sub>g</sub>Σt = ${f3(p.capAn * Ag)} in²)`}` : `Net area W<sub>n</sub>Σt; the A<sub>n</sub> ≤ ${f2(p.capAn)} A<sub>g</sub> limit is not applied (code parameter switched off)`, f3(An), 'in²', 'LRFD 6.13.5.2'), wr('U', 'Shear-lag factor', f2(p.U), '', 'LRFD 6.13.5.2'), wr('φ<sub>u</sub>', 'Resistance factor, fracture', f2(phi), '', lrfr ? 'LRFD 6.5.4.2' : 'FHWA-IF-09-014'), ...plateWhere()],
+        where: [whitWhere(g), wr('W<sub>n</sub>', `Net Whitmore width: W<sub>g</sub> − Σ(d<sub>h</sub> + ${f4(p.dNet)}) for the ${W.cross.length} hole${W.cross.length === 1 ? '' : 's'} on the section${stagTxt(W.stag)}${W.ovN != null ? ' (overridden)' : ''}`, f3(W.Wn), 'in', W.ovN != null ? 'Override' : 'LRFD 6.8.3'), wr('A<sub>n</sub>', capOn ? `Net area, A<sub>n</sub> ≤ ${f2(p.capAn)} A<sub>g</sub> limit applied: ${An < An0 - 1e-9 ? `${f2(p.capAn)} W<sub>g</sub>Σt governs (W<sub>n</sub>Σt = ${f3(An0)} in²)` : `W<sub>n</sub>Σt governs (${f2(p.capAn)} W<sub>g</sub>Σt = ${f3(p.capAn * Ag)} in²)`}` : `Net area W<sub>n</sub>Σt; the A<sub>n</sub> ≤ ${f2(p.capAn)} A<sub>g</sub> limit is not applied (code parameter switched off)`, f3(An), 'in²', 'LRFD 6.13.5.2'), wr('U', 'Shear-lag factor', f2(p.U), '', 'LRFD 6.13.5.2'), wr('φ<sub>u</sub>', 'Resistance factor, fracture', f2(phi), '', lrfr ? 'LRFD 6.5.4.2' : 'FHWA-IF-09-014'), ...plateWhere()],
@@ -1622 +1727 @@ const GPR = (function () {
-    function whitWhere(g) { const W = g.W; return wr('W<sub>g</sub>', `Gross Whitmore width: g<sub>s</sub> + 2L tan θ<sub>W</sub> = ${f3(g.gS)} + 2(${f3(g.Lc)})tan ${f1(p.thW)}° = ${f3(W.Wfull)}${W.clipA || W.clipB ? `, clipped at the plate edge to ${f3(W.WgAuto)}` : ''}${W.ovG != null ? ' (overridden)' : ''}`, f3(W.Wg), 'in', W.ovG != null ? 'Override' : 'LRFD 6.14.2.8'); }
+    function whitWhere(g) { const W = g.W; return wr('W<sub>g</sub>', `Gross Whitmore width: g<sub>s</sub> + 2L tan θ<sub>W</sub> = ${f3(g.gS)} + 2(${f3(g.Lc)})tan ${f1(p.thW)}° = ${f3(W.Wfull)}${W.clipA || W.clipB ? `, clipped at the plate edge to ${f3(W.WgAuto)}` : ''}${W.ovG != null ? ' (overridden)' : ''}${g.custom ? '. Custom holes: g<sub>s</sub> = spread of the holes of the row farthest from the WP, L = distance from that row to the row nearest the WP (rule C10, verify)' : ''}`, f3(W.Wg), 'in', W.ovG != null ? 'Override' : 'LRFD 6.14.2.8'); }
@@ -1628,3 +1733,3 @@ const GPR = (function () {
-          wr('A<sub>vn</sub>', `Net shear area: [L<sub>vg</sub> − 2(n<sub>r</sub> − 0.5)(d<sub>h</sub> + Δ)]Σt, n<sub>r</sub> = ${g.nR}`, `${f3(B.Lvn)} × ${f4(sumT)} = ${f3(Avn)}`, 'in²', 'LRFD 6.8.3'),
-          wr('A<sub>tg</sub>', 'Gross tension area: spread of the outer gage lines × Σt', `${f3(B.Ltg)} × ${f4(sumT)} = ${f3(Atg)}`, 'in²', 'Geometry'),
-          wr('A<sub>tn</sub>', `Net tension area: [g<sub>s</sub> − (n<sub>ℓ</sub> − 1)(d<sub>h</sub> + Δ)]Σt, n<sub>ℓ</sub> = ${g.nL}`, `${f3(B.Ltn)} × ${f4(sumT)} = ${f3(Atn)}`, 'in²', 'LRFD 6.8.3'),
+          wr('A<sub>vn</sub>', B.cust ? `Net shear area: [L<sub>vg</sub> − Σ(d<sub>h</sub> + Δ)]Σt; custom holes on the two planes: ${B.cust.s1.n} and ${B.cust.s2.n} (${[B.cust.c1, B.cust.c2].filter(Boolean).length ? 'the hole at the row nearest the WP counts half' : 'no hole at the corners'})${B.cust.s1.used || B.cust.s2.used ? [B.cust.s1, B.cust.s2].map((q, k) => q.used ? stagTxt(q).replace('; custom holes: a', `; plane ${k + 1}: a`) : '').join('') : stagTxt(B.cust.s1)}` : `Net shear area: [L<sub>vg</sub> − 2(n<sub>r</sub> − 0.5)(d<sub>h</sub> + Δ)]Σt, n<sub>r</sub> = ${g.nR}`, `${f3(B.Lvn)} × ${f4(sumT)} = ${f3(Avn)}`, 'in²', 'LRFD 6.8.3'),
+          wr('A<sub>tg</sub>', `Gross tension area: spread of the outer gage lines × Σt${B.cust ? ' (custom holes: outer holes of the whole pattern)' : ''}`, `${f3(B.Ltg)} × ${f4(sumT)} = ${f3(Atg)}`, 'in²', 'Geometry'),
+          wr('A<sub>tn</sub>', B.cust ? `Net tension area: [L<sub>tg</sub> − Σ(d<sub>h</sub> + Δ)]Σt; custom holes on the plane: ${B.cust.t.n} (holes at the ends count half)${stagTxt(B.cust.t)}` : `Net tension area: [g<sub>s</sub> − (n<sub>ℓ</sub> − 1)(d<sub>h</sub> + Δ)]Σt, n<sub>ℓ</sub> = ${g.nL}`, `${f3(B.Ltn)} × ${f4(sumT)} = ${f3(Atn)}`, 'in²', 'LRFD 6.8.3'),
@@ -1650 +1755 @@ const GPR = (function () {
-        where: [wr('A<sub>vn</sub>', `Net area of the plane: [L<sub>g</sub> − Σ(d<sub>h</sub> + Δ)]Σt, ${pl.cross.length} hole${pl.cross.length === 1 ? '' : 's'} on the plane${pl.ovN != null ? ' (length overridden)' : ''}`, `${f3(pl.Ln)} × ${f4(sumT)} = ${f3(An)}`, 'in²', 'LRFD 6.8.3'), wr('φ<sub>vu</sub>', 'Resistance factor, shear fracture', f2(phi), '', lrfr ? 'LRFD 6.5.4.2' : 'FHWA-IF-09-014'), ...plateWhere()], keys: ['dNet', lrfr ? 'phiVU' : 'phiVUL'] }; }
+        where: [wr('A<sub>vn</sub>', `Net area of the plane: [L<sub>g</sub> − Σ(d<sub>h</sub> + Δ)]Σt, ${pl.cross.length} hole${pl.cross.length === 1 ? '' : 's'} on the plane${stagTxt(pl.stag)}${pl.ovN != null ? ' (length overridden)' : ''}`, `${f3(pl.Ln)} × ${f4(sumT)} = ${f3(An)}`, 'in²', 'LRFD 6.8.3'), wr('φ<sub>vu</sub>', 'Resistance factor, shear fracture', f2(phi), '', lrfr ? 'LRFD 6.5.4.2' : 'FHWA-IF-09-014'), ...plateWhere()], keys: ['dNet', lrfr ? 'phiVU' : 'phiVUL'] }; }
@@ -1660 +1765,8 @@ const GPR = (function () {
-      const cross = holes.filter(h => segs.some(([A, B]) => distSeg([h.x, h.y], A, B) < h.dh / 2 - 1e-9)), LnAuto = LgAuto - cross.reduce((s, h) => s + h.dn, 0);
+      const cross = holes.filter(h => segs.some(([A, B]) => distSeg([h.x, h.y], A, B) < h.dh / 2 - 1e-9)); let LnAuto = LgAuto - cross.reduce((s, h) => s + h.dn, 0), stag = null;
+      // C10: with custom patterns in the joint, staggered chains (s²/4g) along each part of the line inside the plate, through the holes on the line and the
+      // holes of custom patterns within s_b = 2√(L d_n) of it; the larger deduction governs (no change when every member is a grid)
+      if (G.some(g => g.custom)) { const ded0 = LgAuto - LnAuto, dnx = Math.max(...holes.map(h => h.dn)), loc = h => ({ a: dot(sub([h.x, h.y], a), e), c: crs(e, sub([h.x, h.y], a)), w: h.dn, h }); let v = 0, bmax = 0; const terms = [], chain = [];
+        segs.forEach(([A, B], k) => { const band = 2 * Math.sqrt((iv[k][1] - iv[k][0]) * dnx); bmax = Math.max(bmax, band);
+          const ch = chainDed(holes.filter(h => { const q = loc(h); return distSeg([h.x, h.y], A, B) < h.dh / 2 - 1e-9 || (G[h.m].custom && q.a >= iv[k][0] - 1e-9 && q.a <= iv[k][1] + 1e-9 && Math.abs(q.c) <= band + 1e-9); }).map(loc), null, null);
+          v += ch.v; terms.push(...ch.terms); chain.push(...ch.chain); });
+        stag = { band: bmax, straight: ded0, v, terms, chain, used: v > ded0 + 1e-9 }; if (stag.used) LnAuto = LgAuto - v; }
@@ -1671 +1783 @@ const GPR = (function () {
-      planes.push({ qi, nm, kind: q.kind, a, e, iv, segs, LgAuto, LnAuto, Lg, Ln, ovG, ovN, cross, mem, comp, dem, sign });
+      planes.push({ qi, nm, kind: q.kind, a, e, iv, segs, LgAuto, LnAuto, Lg, Ln, ovG, ovN, cross, mem, comp, dem, sign, stag });
@@ -1713 +1825,2 @@ const GPR = (function () {
-    checks.forEach(c => { c.ref = ref[c.ls]; c.unc = [...new Set(Object.values(c.cap).flatMap(o => Object.values(o).flatMap(q => q.keys || [])))].filter(k => PBY[k] && PBY[k].unc); });
+    checks.forEach(c => { c.ref = ref[c.ls]; c.unc = [...new Set(Object.values(c.cap).flatMap(o => Object.values(o).flatMap(q => q.keys || [])))].filter(k => PBY[k] && PBY[k].unc);
+      c.cust = c.mem != null ? G[c.mem].custom : c.chord ? G[c.chord.i0].custom || G[c.chord.i1].custom : c.plane != null ? !!planes[c.plane].stag : false; });   // C10: uses a custom hole pattern (generalized rules, verify)
@@ -1787 +1900 @@ const GPR = (function () {
-  function exportProject(P) { return { _schema: SCHEMA, version: SCHEMA_VERSION, app: 'Gusset Plate Rating', savedAt: new Date().toISOString(), data: P }; }
+  function exportProject(P) { return { _schema: SCHEMA, version: (P.members || []).some(m => m.pattern === 'custom') ? 2 : 1, app: 'Gusset Plate Rating', savedAt: new Date().toISOString(), data: P }; }
@@ -1791 +1904 @@ const GPR = (function () {
-    parseTable, guessWide, applyWide, parseMidas, applyMidas, autoLoadTarget, exportProject, importProject, SCHEMA, SCHEMA_VERSION, geo: { pip, lineIntervals, rayExit, distSeg, polyArea } };
+    parseTable, guessWide, applyWide, parseMidas, applyMidas, autoLoadTarget, exportProject, importProject, SCHEMA, SCHEMA_VERSION, geo: { pip, lineIntervals, rayExit, distSeg, polyArea, hull, inside }, holeErrors, chainDed, TOLH };
@@ -1954 +2067 @@ const GP3D = (function () {
-      if (!w0) s.w = g.gS + 2 * Math.max(1.5, 1.75 * g.d); if (!d0) s.d2 = d2Def;
+      if (!w0) s.w = g.tmax - g.tmin + 2 * Math.max(1.5, 1.75 * g.d); if (!d0) s.d2 = d2Def;
@@ -2046 +2159 @@ const GP3D = (function () {
-      const o1 = g.P(g.sOut, g.tmin), o2 = g.P(g.sOut, g.tmax), e1 = add2(W.c, mul2(g.v, -W.hw)), e2 = add2(W.c, mul2(g.v, W.hw));
+      const o1 = g.wo[0], o2 = g.wo[1], e1 = add2(W.c, mul2(g.v, -W.hw)), e2 = add2(W.c, mul2(g.v, W.hw));
@@ -2163,0 +2277,4 @@ const GPDXF = (function () {
+    if (m.pattern === 'custom') {   // C10: the holes as entered (member-local along, across)
+      const dh = holeDia(f, p), hs = (m.holes || []).map(q => [num((q || [])[0]), num((q || [])[1])]), okC = isFinite(th) && hs.length > 0 && hs.every(q => isFinite(q[0]) && isFinite(q[1])) && isFinite(dh);
+      const holes = okC ? hs.map(([s, t], k) => ({ row: k, line: 0, s, t, x: P_(s, t)[0], y: P_(s, t)[1], dh })) : [], ss = hs.map(q => q[0]);
+      return { ok: okC, custom: true, th, u, v, P: P_, nR: NaN, nL: NaN, pitch: NaN, e: okC ? Math.min(...ss) : NaN, off: 0, ts: hs.map(q => q[1]), ss, dh, holes, sOut: okC ? Math.max(...ss) : 0, w: num(m.sec.w) || 0, cut: num(m.cut) || 0, tf: num(f.tf) || 0 }; }
@@ -2451 +2568 @@ const GPDXF = (function () {
-  /* returns { Q (candidate model), changes:[{grp, field, cur, imp}], warnings, errors, removed:[{i,id}], added:[n], irregular:[{n,tag}] (best-fit grid differs from the drawing), fits:{n:fit}, raw } */
+  /* returns { Q (candidate model), changes:[{grp, field, cur, imp}], warnings, errors, removed:[{i,id}], added:[n], custom:[{n,tag,nH}] (imported as a custom hole pattern), fits:{n:fit} (grid members), raw } */
@@ -2473 +2590 @@ const GPDXF = (function () {
-    const nm = P.members.length, newMembers = [], removed = [], added = [], irregular = [];
+    const nm = P.members.length, newMembers = [], removed = [], added = [], custom = [];
@@ -2493,5 +2610,9 @@ const GPDXF = (function () {
-        if (M.holes.length) { const thr = num(m.ang) * PI / 180, F = fitPattern(M.holes, thr); fits[n] = F;
-          const f = m.fast; f.nR = F.nR; f.nL = F.nL; f.e = r6(F.e); if (F.nR > 1) f.p = r6(F.p); f.off = r6(F.off);
-          if (F.nL > 1) { const gs = gStr(F.gages), cg = gageList(base ? base.fast.g : '', F.nL); if (!(cg.length === F.gages.length && cg.every((x, j) => Math.abs(x - r6(F.gages[j])) < 1e-6))) f.g = gs; }
-          if (F.issues.length) irregular.push({ n, tag });
-          if (F.issues.length) W.push(`${tag}: the hole pattern is not a regular grid; the best-fit regular pattern (${F.nR} rows × ${F.nL} gage lines${F.nR > 1 ? `, pitch ${fs(F.p)} in` : ''}) was imported, so the model has ${F.nR * F.nL} holes where the drawing has ${M.holes.length}. Differences, hole by hole: ${F.issues.join('; ')}.`);
+        if (M.holes.length) { const thr = num(m.ang) * PI / 180, F = fitPattern(M.holes, thr), loc = F.loc.map(h => [r6(h.s), r6(h.t)]);
+          // C10: an exact regular grid (every hole within 1/16 in of its grid point, none missing) -> grid as before; otherwise a custom pattern with the
+          // holes exactly as drawn (no best fit). A custom member whose holes are unchanged stays custom with its own values.
+          if (base && base.pattern === 'custom' && sameHoles(base.holes, loc)) { m.pattern = 'custom'; m.holes = base.holes; custom.push({ n, tag, nH: loc.length }); }
+          else { const f = m.fast; f.nR = F.nR; f.nL = F.nL; f.e = r6(F.e); if (F.nR > 1) f.p = r6(F.p); f.off = r6(F.off);
+            if (F.nL > 1) { const gs = gStr(F.gages), cg = gageList(base ? base.fast.g : '', F.nL); if (!(cg.length === F.gages.length && cg.every((x, j) => Math.abs(x - r6(F.gages[j])) < 1e-6))) f.g = gs; }
+            if (!F.issues.length) { m.pattern = 'grid'; m.holes = []; fits[n] = F; }
+            else { m.pattern = 'custom'; m.holes = loc; custom.push({ n, tag, nH: loc.length });   // the grid fields keep the best-fit grid for older copies of the tool only
+              W.push(`${tag}: the hole pattern is not a regular grid; it was imported as a custom pattern with the ${M.holes.length} holes exactly as drawn (offsets along and across the member). For information, the differences from the nearest regular grid: ${F.issues.join('; ')}.`); } }
@@ -2529 +2650 @@ const GPDXF = (function () {
-    return { Q, changes, warnings: W, errors: E, removed, added, irregular, fits, raw, present };
+    return { Q, changes, warnings: W, errors: E, removed, added, custom, fits, raw, present };
@@ -2530,0 +2652,3 @@ const GPDXF = (function () {
+  /* C10: the same set of holes (any order), each within 1e-4 in */
+  function sameHoles(a, b) { const x = (a || []).map(q => [num(q[0]), num(q[1])]), y = (b || []).map(q => [num(q[0]), num(q[1])]); if (x.length !== y.length) return false; const used = new Set();
+    return x.every(q => { const j = y.findIndex((r, k) => !used.has(k) && Math.abs(q[0] - r[0]) <= 1e-4 && Math.abs(q[1] - r[1]) <= 1e-4); if (j < 0) return false; used.add(j); return true; }); }
@@ -2532 +2656 @@ const GPDXF = (function () {
-  const GEO_F = [['ang', 'ang'], ['cut', 'n'], ['sec.w', 'n'], ['fast.d', 'n'], ['fast.hole', 's'], ['fast.nR', 'n'], ['fast.nL', 'n'], ['fast.p', 'p'], ['fast.g', 'g'], ['fast.e', 'n'], ['fast.off', 'n']];
+  const GEO_F = [['ang', 'ang'], ['cut', 'n'], ['sec.w', 'n'], ['fast.d', 'n'], ['fast.hole', 's'], ['fast.nR', 'n'], ['fast.nL', 'n'], ['fast.p', 'p'], ['fast.g', 'g'], ['fast.e', 'n'], ['fast.off', 'n'], ['pattern', 's'], ['holes', 'h']];
@@ -2538,0 +2663 @@ const GPDXF = (function () {
+    if (kind === 'h') return sameHoles(a, b);
@@ -2543,0 +2669,5 @@ const GPDXF = (function () {
+  /* C10: hole count and pattern of a member for the change table; holes in plate coordinates for the comparison */
+  const GRID_F = ['fast.nR', 'fast.nL', 'fast.p', 'fast.g', 'fast.e', 'fast.off'];
+  const holeN = m => m.pattern === 'custom' ? (m.holes || []).length : Math.round(num(m.fast.nR)) * Math.round(num(m.fast.nL));
+  const holeTxt = m => `${m.pattern === 'custom' ? 'custom' : 'grid'}, ${holeN(m)} hole${holeN(m) === 1 ? '' : 's'}`;
+  const holesXY = m => { const G = memGeo(m, GPR.prm({})); return G.holes.map(h => [h.x, h.y]); };
@@ -2553,2 +2683,3 @@ const GPDXF = (function () {
-      const a = P.members[i], b = Q.members[qi++]; if (!b) break; MEM_F.forEach(([path, kind, lbl]) => { const x = getPath(a, path), y = getPath(b, path); if (!same(x, y, kind, a, b)) C.push({ grp: `Member ${i + 1}: ${a.id}`, field: lbl, cur: show(x, kind), imp: show(y, kind) }); }); }
-    for (; qi < Q.members.length; qi++) { const b = Q.members[qi]; C.push({ grp: `New member: ${b.id}`, field: 'Member', cur: '—', imp: 'ADDED (forces = 0)', kind: 'add' }); MEM_F.forEach(([path, kind, lbl]) => C.push({ grp: `New member: ${b.id}`, field: lbl, cur: '—', imp: show(getPath(b, path), kind), kind: 'add' })); }
+      const a = P.members[i], b = Q.members[qi++]; if (!b) break; MEM_F.forEach(([path, kind, lbl]) => { if (b.pattern === 'custom' && GRID_F.includes(path)) return; const x = getPath(a, path), y = getPath(b, path); if (!same(x, y, kind, a, b)) C.push({ grp: `Member ${i + 1}: ${a.id}`, field: lbl, cur: show(x, kind), imp: show(y, kind) }); });
+      if (String(a.pattern) !== String(b.pattern) || !sameHoles(holesXY(a), holesXY(b))) C.push({ grp: `Member ${i + 1}: ${a.id}`, field: 'Holes (pattern, count)', cur: holeTxt(a), imp: holeTxt(b) + (a.pattern === b.pattern && holeN(a) === holeN(b) ? ' (positions changed)' : '') }); }
+    for (; qi < Q.members.length; qi++) { const b = Q.members[qi]; C.push({ grp: `New member: ${b.id}`, field: 'Member', cur: '—', imp: 'ADDED (forces = 0)', kind: 'add' }); MEM_F.forEach(([path, kind, lbl]) => { if (b.pattern === 'custom' && GRID_F.includes(path)) return; C.push({ grp: `New member: ${b.id}`, field: lbl, cur: '—', imp: show(getPath(b, path), kind), kind: 'add' }); }); C.push({ grp: `New member: ${b.id}`, field: 'Holes (pattern, count)', cur: '—', imp: holeTxt(b), kind: 'add' }); }
@@ -2682 +2813 @@ function memberBlock(m, i) {
-  return `<div class="row-blk mem-blk${open ? '' : ' closed'}" data-mi="${i}"><div class="row-hd"><button type="button" class="mem-tog" data-act="togMember" data-i="${i}" aria-expanded="${open}">${CHEV}</button><span>${esc(m.id)}</span><small class="n-dim">${m.role === 'chord' ? 'chord' : 'web'}, ${f1(num(m.ang))}°</small>
+  return `<div class="row-blk mem-blk${open ? '' : ' closed'}" data-mi="${i}"><div class="row-hd"><button type="button" class="mem-tog" data-act="togMember" data-i="${i}" aria-expanded="${open}">${CHEV}</button><span>${esc(m.id)}</span><small class="n-dim">${m.role === 'chord' ? 'chord' : 'web'}, ${f1(num(m.ang))}°${m.pattern === 'custom' ? `, custom holes (${(m.holes || []).length})` : ''}</small>
@@ -2692,0 +2824 @@ function memberBlock(m, i) {
+      ${patSwitch(m, i)}${m.pattern === 'custom' ? holePane(m, i) : `
@@ -2695 +2827 @@ function memberBlock(m, i) {
-      ${fld('WP to inner row', `members.${i}.fast.e`, 'in', 'dim', { note: 'row nearest WP' })}${fld('Transverse offset', `members.${i}.fast.off`, 'in', 'dim', { note: '+ left of member' })}
+      ${fld('WP to inner row', `members.${i}.fast.e`, 'in', 'dim', { note: 'row nearest WP' })}${fld('Transverse offset', `members.${i}.fast.off`, 'in', 'dim', { note: '+ left of member' })}`}
@@ -2704 +2836 @@ function memberBlock(m, i) {
-function paneMembers() { return `<div class="pad"><p class="hint static">Each member: work line from the work point (WP) at angle θ; fastener rows along the member starting at the row nearest the WP; gage lines centred on the work line plus the transverse offset (+ to the left looking out along the member). Gages: one value, or a list between adjacent lines.</p>
+function paneMembers() { return `<div class="pad"><p class="hint static">Each member: work line from the work point (WP) at angle θ; fastener rows along the member starting at the row nearest the WP; gage lines centred on the work line plus the transverse offset (+ to the left looking out along the member). Gages: one value, or a list between adjacent lines. For an irregular hole pattern choose the fastener pattern “Custom” and list each hole (along, across).</p>
@@ -2708,0 +2841,55 @@ function paneMembers() { return `<div class="pad"><p class="hint static">Each me
+/* ---------- C10: custom (irregular) fastener patterns ---------- */
+const r6u = x => { const y = Math.round(x * 1e6) / 1e6; return Object.is(y, -0) ? 0 : y; };
+/* is the hole list an exact regular grid (rows at a constant pitch × gage lines, every hole within 1/16 in of its grid point, none missing)? */
+function gridFit(m) { const hs = (m.holes || []).map(q => [num((q || [])[0]), num((q || [])[1])]);
+  if (!hs.length || hs.some(q => !isFinite(q[0]) || !isFinite(q[1]))) return { ok: false, why: 'Enter numbers for every hole first.' };
+  const F = GPDXF.fitPattern(hs.map(q => ({ x: q[0], y: q[1] })), 0);
+  return F.issues.length ? { ok: false, F, why: `The holes are not a regular grid (rows at a constant pitch × gage lines): ${F.issues.slice(0, 3).join('; ')}${F.issues.length > 3 ? '; …' : ''}.` } : { ok: true, F }; }
+/* grid fields from a fit (the exact grid on Convert to grid; the best fit kept in a custom member's grid fields for older copies of the tool only) */
+function setGridFields(m, F) { const f = m.fast; f.nR = F.nR; f.nL = F.nL; f.e = r6u(F.e); if (F.nR > 1) f.p = r6u(F.p); f.off = r6u(F.off);
+  if (F.nL > 1) { const g = F.gages.map(r6u); f.g = g.every(x => Math.abs(x - g[0]) < 1e-6) ? String(g[0]) : g.join(', '); } }
+function syncFit(m) { if (m.pattern !== 'custom') return; const r = gridFit(m); if (r.F && r.F.nR >= 1 && r.F.nL >= 1 && isFinite(r.F.e) && (r.F.nR === 1 || r.F.p > 0)) setGridFields(m, r.F); }
+/* the current grid holes, member-local (along, across) */
+function gridHoles(m) { return GPDXF.memGeo(m, GPR.prm(P.code)).holes.map(h => [r6u(h.s), r6u(h.t)]); }
+function patSwitch(m, i) { const cu = m.pattern === 'custom', gf = cu ? gridFit(m) : { ok: true };
+  return `<div class="full pat-row"><span class="pat-lbl">Fastener pattern</span><div class="seg" role="group" aria-label="Fastener pattern of ${esc(m.id)}">
+    <button type="button" id="hgrid-${i}" data-hact="toGrid" data-i="${i}" aria-pressed="${!cu}"${cu && !gf.ok ? ' disabled' : ''} title="${cu ? (gf.ok ? 'Convert to grid: the holes form an exact regular grid' : esc('Convert to grid is not available. ' + gf.why)) : 'Rows × gage lines'}">Grid</button>
+    <button type="button" data-hact="toCustom" data-i="${i}" aria-pressed="${cu}" title="${cu ? 'Custom: hole table' : 'Convert to custom: copies the current grid holes into a table, where single holes can be moved or deleted'}">Custom</button></div>
+    ${cu ? `<span class="lbl-note" id="hgridwhy-${i}">${gf.ok ? 'The holes form an exact grid: Grid converts back.' : 'Grid is not available: not a regular grid.'}</span>` : ''}</div>`; }
+function holePane(m, i) { const hs = m.holes || [];
+  const rows = hs.map((q, k) => `<tr><td class="an">${k + 1}</td><td>${cell(`members.${i}.holes.${k}.0`, 'dim', 'in')}</td><td>${cell(`members.${i}.holes.${k}.1`, 'dim', 'in')}</td><td class="ax"><button type="button" class="x-btn" data-hact="delHole" data-i="${i}" data-h="${k}" title="Delete hole ${k + 1}">×</button></td></tr>`).join('');
+  return `<div class="full hole-box"><p class="note">Hole centres in inches: <b>along</b> the member from the WP (+ outward) and <b>across</b> it (+ to the left looking out along the member). All holes have the diameter set above. Holes within 1/16 in along (across) the member form one row (gage line).</p>
+    <table class="atbl"><thead><tr><th></th><th>Along (in)</th><th>Across (in)</th><th></th></tr></thead><tbody>${rows || '<tr><td colspan="4" class="n-dim">No holes.</td></tr>'}</tbody></table>
+    <div class="arr-foot"><button type="button" class="proj-btn" data-hact="addHole" data-i="${i}">Add hole</button><span class="arr-sum" id="hcount-${i}">${hs.length} hole${hs.length === 1 ? '' : 's'}</span></div>
+    <div class="ig full"><label for="hpaste-${i}">Paste from Excel <span class="lbl-note">two columns: along, across (tab or comma); a header row is optional</span></label><textarea id="hpaste-${i}" rows="3" placeholder="Along&#9;Across&#10;26&#9;-5.25&#10;26&#9;-1.75"></textarea></div>
+    <div class="proj-row" style="grid-template-columns:1fr 1fr"><button type="button" class="proj-btn" data-hact="pasteReplace" data-i="${i}">Replace the table</button><button type="button" class="proj-btn" data-hact="pasteAdd" data-i="${i}">Add to the table</button></div>
+    <div id="hval-${i}">${holeVal(m)}</div></div>`; }
+/* validation under the hole table: errors (ratings blocked; duplicates are errors) and warnings (outside the plate, spacing < 3d: warnings only) */
+function holeVal(m) { const E = GPR.holeErrors(m), W = [], th = num(m.ang) * Math.PI / 180, d = num(m.fast.d), poly = (P.plates.poly || []).map(q => [num(q[0]), num(q[1])]);
+  const hs = (m.holes || []).map((q, k) => ({ k, s: num((q || [])[0]), t: num((q || [])[1]) })).filter(q => isFinite(q.s) && isFinite(q.t));
+  if (isFinite(th) && poly.length >= 3 && poly.every(q => isFinite(q[0]) && isFinite(q[1]))) { const out = hs.filter(q => !GPR.geo.inside([Math.cos(th) * q.s - Math.sin(th) * q.t, Math.sin(th) * q.s + Math.cos(th) * q.t], poly)).map(q => q.k + 1);
+    if (out.length) W.push(`Hole${out.length > 1 ? 's' : ''} ${out.join(', ')} ${out.length > 1 ? 'are' : 'is'} outside the plate outline.`); }
+  if (d > 0) { const cl = []; for (let a = 0; a < hs.length; a++) for (let b = a + 1; b < hs.length; b++) { const x = Math.hypot(hs[a].s - hs[b].s, hs[a].t - hs[b].t); if (x < 3 * d - 1e-9 && x > GPR.TOLH) cl.push(`${hs[a].k + 1}–${hs[b].k + 1} (${f3(x)} in)`); }
+    if (cl.length) W.push(`Spacing less than 3d = ${f3(3 * d)} in (LRFD 10th Ed. 6.13.2.6.1; warning only, the checks are not changed): holes ${cl.slice(0, 8).join(', ')}${cl.length > 8 ? ` and ${cl.length - 8} more pairs` : ''}.`); }
+  return (E.length ? `<div class="alert fail" style="margin:0"><b>Fix before rating:</b> ${E.map(esc).join(' ')}</div>` : '') + (W.length ? `<div class="alert warn" style="margin:${E.length ? '6px' : '0'} 0 0">${W.map(esc).join(' ')}</div>` : '') + (!E.length && !W.length ? `<p class="hint static" style="margin:0">${hs.length} hole${hs.length === 1 ? '' : 's'}; no duplicates, all inside the plate, spacing at least 3d.</p>` : ''); }
+function holeRefresh(i) { const m = P.members[i]; if (!m || m.pattern !== 'custom') return; const v = $('#hval-' + i); if (v) v.innerHTML = holeVal(m); const c = $('#hcount-' + i); if (c) c.textContent = `${(m.holes || []).length} hole${(m.holes || []).length === 1 ? '' : 's'}`;
+  const gf = gridFit(m), b = $('#hgrid-' + i), w = $('#hgridwhy-' + i); if (b) { b.disabled = !gf.ok; b.title = gf.ok ? 'Convert to grid: the holes form an exact regular grid' : 'Convert to grid is not available. ' + gf.why; } if (w) w.textContent = gf.ok ? 'The holes form an exact grid: Grid converts back.' : 'Grid is not available: not a regular grid.'; }
+/* pasted text -> holes; a first row that is not two numbers is taken as a header */
+function parseHoles(text) { const t = GPR.parseTable(text), out = [], bad = [];
+  t.rows.forEach((r, n) => { const a = num(r[0]), c = num(r[1]); if (r.length >= 2 && isFinite(a) && isFinite(c)) out.push([a, c]); else if (!(n === 0 && !out.length)) bad.push(n + 1); });
+  return { holes: out, bad }; }
+const HACT = {
+  toCustom(i) { const m = P.members[i]; if (m.pattern === 'custom') return false; m.holes = gridHoles(m); m.pattern = 'custom'; },
+  toGrid(i) { const m = P.members[i]; if (m.pattern !== 'custom') return false; const r = gridFit(m); if (!r.ok) { alert(r.why); return false; } setGridFields(m, r.F); m.pattern = 'grid'; m.holes = []; },
+  addHole(i) { const m = P.members[i], hs = m.holes || (m.holes = []), q = hs.map(h => [num(h[0]), num(h[1])]).filter(h => isFinite(h[0]) && isFinite(h[1])); hs.push(q.length ? [r6u(Math.max(...q.map(h => h[0])) + 3), q[q.length - 1][1]] : [6, 0]); },
+  delHole(i, k) { P.members[i].holes.splice(k, 1); },
+  pasteReplace(i) { return HACT.paste(i, true); }, pasteAdd(i) { return HACT.paste(i, false); },
+  paste(i, replace) { const ta = $('#hpaste-' + i), r = parseHoles(ta ? ta.value : ''), m = P.members[i];
+    if (!r.holes.length) { alert('No holes found. Paste two columns of numbers (along, across), tab or comma separated.'); return false; }
+    if (r.bad.length && !confirm(`Row${r.bad.length > 1 ? 's' : ''} ${r.bad.join(', ')} ${r.bad.length > 1 ? 'are' : 'is'} not two numbers and will be skipped. Continue?`)) return false;
+    if (replace && (m.holes || []).length && !confirm(`Replace the ${m.holes.length} holes of ${m.id} with the ${r.holes.length} pasted holes?`)) return false;
+    m.holes = replace ? r.holes : [...(m.holes || []), ...r.holes]; }
+};
+document.addEventListener('click', e => { const b = e.target.closest('[data-hact]'); if (!b || !HACT[b.dataset.hact] || b.disabled) return; const i = +b.dataset.i, m = P.members[i]; if (!m) return;
+  const r = HACT[b.dataset.hact](i, b.dataset.h != null ? +b.dataset.h : undefined); if (r === false) return; syncFit(m); cadEdited(); P.ui.open['m' + i] = true; rebuild(['members']); recompute(); autosave(); });
+
@@ -2751,0 +2939 @@ function onInput(e) {
+  if (/^members\.\d+\.holes\./.test(k)) { const mi = +k.split('.')[1]; syncFit(P.members[mi]); holeRefresh(mi); }   // C10: custom hole table
@@ -2822,0 +3011 @@ const ERR_BADGE = '<span class="badge fail" title="Could not be computed">error<
+const CUST_BADGE = '<span class="badge warn" title="Uses a custom hole pattern: the limit-state rules generalized to arbitrary holes (fix log C10, Method tab). Verify.">custom holes: verify</span>';
@@ -2885 +3074 @@ function svgDrawing(opt = {}) {
-    if (V.whitmore && W.ok) { const c = colFor([`${m.id}-WY`, `${m.id}-WF`, `${m.id}-WB`]), o1 = g.P(g.sOut, g.tmin), o2 = g.P(g.sOut, g.tmax), e1 = add2(W.c, mul2(g.v, -W.hw)), e2 = add2(W.c, mul2(g.v, W.hw));
+    if (V.whitmore && W.ok) { const c = colFor([`${m.id}-WY`, `${m.id}-WF`, `${m.id}-WB`]), o1 = g.wo[0], o2 = g.wo[1], e1 = add2(W.c, mul2(g.v, -W.hw)), e2 = add2(W.c, mul2(g.v, W.hw));
@@ -2917 +3106 @@ function geoTables() {
-    <p class="note-p">Net widths deduct d<sub>h</sub> + ${f4(R.p.dNet)} in for every hole whose centre is within d<sub>h</sub>/2 of the line (any member). "ovr": the value was overridden on the input tab.</p>`;
+    <p class="note-p">Net widths deduct d<sub>h</sub> + ${f4(R.p.dNet)} in for every hole whose centre is within d<sub>h</sub>/2 of the line (any member)${R.G.some(g => g.custom) ? '; with custom hole patterns, a staggered path (s²/4g, LRFD 6.8.3) is used where it deducts more (Method tab, C10)' : ''}. "ovr": the value was overridden on the input tab.</p>`;
@@ -2966 +3155 @@ function renderChecks() {
-    R.checks.filter(c => c.who === w).forEach(c => { const m = minRF(c); h += card('chk-' + c.id, `<span class="cid">${esc(c.id)}</span>${esc(LSNAME[c.ls])}`, '', `<p class="rpt-jump"><a href="#" data-rptjump="cr-chk-${esc(c.id)}">Open in the report</a></p>` + checkBody(c), `${verifyBadge(c.unc)}${c.na ? '<span class="badge na">N/A</span>' : c.err || (m && m.r.err) ? ERR_BADGE : rfBadge(m ? m.r.RF : null, 'min')}`); }); });
+    R.checks.filter(c => c.who === w).forEach(c => { const m = minRF(c); h += card('chk-' + c.id, `<span class="cid">${esc(c.id)}</span>${esc(LSNAME[c.ls])}`, '', `<p class="rpt-jump"><a href="#" data-rptjump="cr-chk-${esc(c.id)}">Open in the report</a></p>` + checkBody(c), `${c.cust ? CUST_BADGE : ''}${verifyBadge(c.unc)}${c.na ? '<span class="badge na">N/A</span>' : c.err || (m && m.r.err) ? ERR_BADGE : rfBadge(m ? m.r.RF : null, 'min')}`); }); });
@@ -3051,0 +3241,9 @@ function methodHtml() { return `<div class="man-part active">
+  <h3>Custom (irregular) hole patterns <span class="badge warn" title="Generalized rules; verify">verify</span></h3>
+  <p>A member's fasteners are either a <b>grid</b> (rows × gage lines, as above) or <b>custom</b>: a list of holes, each given by its offset <b>along</b> the member from the WP (+ outward) and <b>across</b> it (+ to the left looking out along the member), all with the member's hole diameter. Holes within 1/16 in along (across) the member form one row (gage line). The limit states use the same definitions as for a grid, applied to the actual holes; for a rectangular grid each rule below gives exactly the grid result, and grid members are computed exactly as before (fix log C10).</p>
+  <ul><li><b>Fastener shear:</b> N = number of holes × shear planes; long-joint length L<sub>j</sub> = distance along the member between the extreme holes. Continuous chord: N and L<sub>j</sub> from the actual holes of both chord members.</li>
+  <li><b>Bearing:</b> for each hole, L<sub>c</sub> in the force direction to the nearest hole in line (centres offset less than half the sum of the radii) or to the plate edge, as for a grid, with the actual neighbours.</li>
+  <li><b>Whitmore section:</b> spread at θ<sub>W</sub> from the outer holes of the row farthest from the WP (g<sub>s</sub> = their spread across the member, centred on them) to the line through the row nearest the WP (L = distance between the two rows). A warning is given when a hole lies outside the spread lines.</li>
+  <li><b>Staggered holes (s²/4g, LRFD 10th Ed. 6.8.3):</b> on every net section of a custom pattern, the net length is the gross length minus Σ(d<sub>h</sub> + Δ) plus Σ s²/4g over consecutive holes of a path (s = offset of two consecutive holes perpendicular to the section line, g = their spacing along it). The tool searches the straight line and every zig-zag path, through holes ordered along the section, within the band s<sub>b</sub> = 2√(L d<sub>n</sub>) of the line (L = gross length of the section, d<sub>n</sub> = d<sub>h</sub> + Δ; a step of more than s<sub>b</sub> costs at least d<sub>n</sub>), and uses the path that deducts the most. A path may run through the holes of a nearby row without touching the line itself, so the net width is not taken larger than at a row within the band. Whitmore: the member's own holes within the Whitmore ends, plus every hole on the line. Partial shear planes: the holes on the line plus the holes of custom members within the band. Each net length is minimized on its own (conservative).</li>
+  <li><b>Block shear:</b> tension plane across the row nearest the WP between the outer holes of the whole pattern (across); shear planes along those two outer lines from that row to the plate edge. Net lengths deduct the member's holes on each plane (centre within d<sub>h</sub>/2; a hole at a corner, where the planes meet, counts half), or a staggered path within the band if it deducts more. If there is no hole at a corner, the rectangle is still used and a warning is given (other block shapes are not searched).</li>
+  <li><b>L<sub>mid</sub>:</b> a member's fastener field is the convex hull of its hole centres (for a grid, the rectangle through the outer hole centres, as before); a continuous chord's field is the rectangle along the chord that encloses all chord holes, as before.</li>
+  <li><b>Inputs and warnings:</b> holes need numbers, an along offset beyond the WP and distinct positions (two holes within 1/16 in: error). Holes outside the plate and spacing below 3d (LRFD 10th Ed. 6.13.2.6.1) are warnings only. “Convert to custom” copies the grid holes into the table; “Grid” converts back only when the holes form an exact regular grid (within 1/16 in).</li></ul>
@@ -3059 +3257 @@ function methodHtml() { return `<div class="man-part active">
-  <li><b>GP-M&lt;n&gt;-BOLT</b>: CIRCLEs, the holes of member n (diameter = hole diameter). They are grouped into gage lines (across the member) and rows (along it) with a 1/16 in tolerance, giving rows, gage lines, pitch, gages, WP to inner row and transverse offset. An irregular pattern is imported as the best-fit regular pattern and every difference is listed hole by hole; Apply stays disabled until the box confirming the best-fit grid is ticked. The fastener diameter is kept if the circles match it, otherwise taken from M&lt;n&gt;.D or inferred as hole − 1/16 in (warning).</li>
+  <li><b>GP-M&lt;n&gt;-BOLT</b>: CIRCLEs, the holes of member n (diameter = hole diameter). They are grouped into gage lines (across the member) and rows (along it) with a 1/16 in tolerance. A regular grid (every hole within 1/16 in of its grid point, none missing) gives rows, gage lines, pitch, gages, WP to inner row and transverse offset; any other pattern is imported as a custom pattern with the holes exactly as drawn (no best fit). A custom member whose holes did not change keeps its values. Export writes the actual holes. The fastener diameter is kept if the circles match it, otherwise taken from M&lt;n&gt;.D or inferred as hole − 1/16 in (warning).</li>
@@ -3064 +3262 @@ function methodHtml() { return `<div class="man-part active">
-  <li>Import shows the current model and the drawing side by side, every change (field, current, imported) and the warnings. Apply replaces only these geometry and data fields; member forces, live load columns, code parameters, shear-plane definitions and rating settings stay. A member added in the drawing gets default section and fastener data and zero forces; members missing from the drawing are removed only after their removal is ticked. Undo import restores the previous inputs until the next edit.</li></ul>
+  <li>Import shows the current model and the drawing side by side (holes as read), every change (field, current, imported; the hole pattern and count of each member) and the warnings. Apply replaces only these geometry and data fields; member forces, live load columns, code parameters, shear-plane definitions and rating settings stay. A member added in the drawing gets default section and fastener data and zero forces; members missing from the drawing are removed only after their removal is ticked. Undo import restores the previous inputs until the next edit.</li></ul>
@@ -3104 +3302 @@ function cadShow(res, file) {
-  const pv = GPDXF.previewPair(P, res), ch = res.changes, W = res.warnings, rm = res.removed, irr = res.irregular || [];
+  const pv = GPDXF.previewPair(P, res), ch = res.changes, W = res.warnings, rm = res.removed, cus = res.custom || [];
@@ -3109 +3307 @@ function cadShow(res, file) {
-    <p class="cap"><span class="lgd"><i style="border-color:#252d29;background:#f4f1e8"></i>plate</span><span class="lgd"><i style="border-color:#c3352b"></i>work line</span><span class="lgd"><i style="border-color:#2c7a4b"></i>member outline</span><span class="lgd"><i style="border-color:#1d56a3;border-radius:50%"></i>hole</span><span class="lgd"><i style="border-color:#c3352b;background:rgba(195,53,43,.25);border-radius:50%"></i>hole off the regular pattern</span><span class="lgd"><i style="border-color:#c3352b;border-style:dashed;border-radius:50%"></i>missing hole (added by the best fit)</span></p>
+    <p class="cap"><span class="lgd"><i style="border-color:#252d29;background:#f4f1e8"></i>plate</span><span class="lgd"><i style="border-color:#c3352b"></i>work line</span><span class="lgd"><i style="border-color:#2c7a4b"></i>member outline</span><span class="lgd"><i style="border-color:#1d56a3;border-radius:50%"></i>hole (as drawn)</span></p>
@@ -3112 +3310 @@ function cadShow(res, file) {
-    ${irr.length ? `<div class="alert fail"><label class="ck-row" style="padding:0"><input type="checkbox" id="cad-fit-ok"><label for="cad-fit-ok">I confirm the best-fit regular grid is acceptable for <b>${irr.map(r => esc(r.tag)).join(', ')}</b> (the model may count holes not in the drawing, which is unconservative for fastener shear and bearing). Required to apply.</label></label></div>` : ''}
+    ${cus.length ? `<div class="alert info"><b>Custom hole patterns:</b> ${cus.map(r => `${esc(r.tag)} (${r.nH} holes)`).join(', ')} ${cus.length > 1 ? 'are' : 'is'} read with the holes exactly as drawn (not a regular grid; see the Members tab, fastener pattern “Custom”).</div>` : ''}
@@ -3116,3 +3314,2 @@ function cadShow(res, file) {
-/* Apply is enabled only with changes and, for an irregular hole pattern, the best-fit confirmation ticked */
-const cadFitOk = res => !(res.irregular || []).length || !!($('#cad-fit-ok') || {}).checked;
-function cadApplyState() { const res = CAD_RES, b = $('#cad-apply'); if (!b || !res || res.error) return; b.disabled = !res.changes.length || !cadFitOk(res); }
+/* Apply is enabled only when something would change */
+function cadApplyState() { const res = CAD_RES, b = $('#cad-apply'); if (!b || !res || res.error) return; b.disabled = !res.changes.length; }
@@ -3121 +3317,0 @@ function cadApply() {
-  if (!cadFitOk(res)) { alert('Tick the box to confirm the best-fit regular hole pattern, or Cancel.'); cadApplyState(); return; }
@@ -3136 +3332 @@ document.addEventListener('click', e => { const id = e.target.id; if (!id || !/^
-document.addEventListener('change', e => { if (e.target.id === 'cad-tpl') { CAD_TPL = e.target.value; return; } if (e.target.id === 'cad-fit-ok') { cadApplyState(); return; } if (e.target.id !== 'cad-file') return; const f = e.target.files[0]; if (!f) return; const rd = new FileReader();
+document.addEventListener('change', e => { if (e.target.id === 'cad-tpl') { CAD_TPL = e.target.value; return; } if (e.target.id !== 'cad-file') return; const f = e.target.files[0]; if (!f) return; const rd = new FileReader();
@@ -3185 +3381 @@ function crInputs() {
-  const mem = `<table class="cr-tbl cr-wide"><thead><tr><th>Member</th><th>Role</th><th>θ (deg)</th><th>Section</th><th>Fastener</th><th>d (in)</th><th>Rows × lines</th><th>p (in)</th><th>g (in)</th><th>e (in)</th><th>Offset (in)</th><th>Planes</th><th>Filler (in)</th><th>Holes</th></tr></thead><tbody>${P.members.map(m => { const f = m.fast; return `<tr><td>${esc(m.id)}</td><td>${m.role}</td><td class="n">${f1(num(m.ang))}</td><td>${esc((SECT.find(s => s[0] === m.sec.type) || [0, ''])[1])}${m.sec.desc ? ', ' + esc(m.sec.desc) : ''}, ${frac(num(m.sec.w))} in wide</td><td>${esc(GPR.FAST[f.grade].lbl)}${GPR.FAST[f.grade].kind === 'bolt' ? `, threads ${f.thr === 'incl' ? 'included' : 'excluded'}` : ''}</td><td class="n">${frac(num(f.d))}</td><td class="n">${f.nR} × ${f.nL}</td><td class="n">${frac(num(f.p))}</td><td class="n">${esc(f.g)}</td><td class="n">${frac(num(f.e))}</td><td class="n">${frac(num(f.off) || 0)}</td><td class="n">${f.Ns}</td><td class="n">${frac(num(f.tf) || 0)}</td><td>${f.hole}, ${f.prep}</td></tr>`; }).join('')}</tbody></table>`;
+  const mem = `<table class="cr-tbl cr-wide"><thead><tr><th>Member</th><th>Role</th><th>θ (deg)</th><th>Section</th><th>Fastener</th><th>d (in)</th><th>Rows × lines</th><th>p (in)</th><th>g (in)</th><th>e (in)</th><th>Offset (in)</th><th>Planes</th><th>Filler (in)</th><th>Holes</th></tr></thead><tbody>${P.members.map(m => { const f = m.fast; return `<tr><td>${esc(m.id)}</td><td>${m.role}</td><td class="n">${f1(num(m.ang))}</td><td>${esc((SECT.find(s => s[0] === m.sec.type) || [0, ''])[1])}${m.sec.desc ? ', ' + esc(m.sec.desc) : ''}, ${frac(num(m.sec.w))} in wide</td><td>${esc(GPR.FAST[f.grade].lbl)}${GPR.FAST[f.grade].kind === 'bolt' ? `, threads ${f.thr === 'incl' ? 'included' : 'excluded'}` : ''}</td><td class="n">${frac(num(f.d))}</td>${m.pattern === 'custom' ? `<td class="n">custom, ${(m.holes || []).length} holes</td><td class="n">—</td><td class="n">—</td><td class="n">—</td><td class="n">—</td>` : `<td class="n">${f.nR} × ${f.nL}</td><td class="n">${frac(num(f.p))}</td><td class="n">${esc(f.g)}</td><td class="n">${frac(num(f.e))}</td><td class="n">${frac(num(f.off) || 0)}</td>`}<td class="n">${f.Ns}</td><td class="n">${frac(num(f.tf) || 0)}</td><td>${f.hole}, ${f.prep}</td></tr>`; }).join('')}</tbody></table>`;
@@ -3187 +3383,3 @@ function crInputs() {
-  return [{ t: 'Gusset plates and rating basis', h: plates }, { t: 'Plate outline', h: poly }, { t: 'Members and fasteners', h: mem }, { t: 'Member forces', h: frc }];
+  const cus = P.members.map((m, i) => [m, i]).filter(([m]) => m.pattern === 'custom');   // C10: custom hole patterns, every hole listed
+  const holes = cus.map(([m, i]) => { const g = R.G[i]; return `<p class="cr-note"><b>${esc(m.id)}</b>: ${g.holes.length} holes, ${g.nR} row${g.nR > 1 ? 's' : ''} and ${g.nL} gage line${g.nL > 1 ? 's' : ''} (holes within 1/16 in grouped); along = from the WP along the member, across = + to the left looking out along the member.</p><table class="cr-tbl"><thead><tr><th>Hole</th><th>Along (in)</th><th>Across (in)</th><th>x (in)</th><th>y (in)</th></tr></thead><tbody>${g.holes.map((h, k) => `<tr><td>${k + 1}</td><td class="n">${f3(h.s)}</td><td class="n">${f3(h.t)}</td><td class="n">${f3(h.x)}</td><td class="n">${f3(h.y)}</td></tr>`).join('')}</tbody></table>`; }).join('');
+  return [{ t: 'Gusset plates and rating basis', h: plates }, { t: 'Plate outline', h: poly }, { t: 'Members and fasteners', h: mem }, ...(cus.length ? [{ t: 'Custom hole patterns', h: holes }] : []), { t: 'Member forces', h: frc }];
@@ -3200 +3398 @@ function buildReport(o) {
-  if (o.checks) { const ws = [...new Set(R.checks.map(c => c.who))]; ws.forEach(w => { body += `<section class="cr-sec">${H1(w)}`; R.checks.filter(c => c.who === w).forEach(c => { const m = minRF(c); body += `<div class="cr-sub">${H2(`${LSNAME[c.ls]} (${c.id})`, c.unc.length ? 'contains parameters to verify' : '', 'cr-chk-' + c.id)}<div class="cr-body">${checkBody(c, { gov: o.detail === 'gov' }).replace(/<span class="badge[^"]*"[^>]*>[^<]*<\/span>/g, '')}</div>${c.na ? '' : m && m.r.err ? `<div class="cr-line cr-res"><div class="cr-d">Lowest rating factor:</div><div class="cr-m"><b>not determined</b> (could not be computed for ${esc(R.cases[m.j].label)})</div><div class="cr-r cr-st-fail"><b>ERROR</b></div></div>` : `<div class="cr-line cr-res"><div class="cr-d">Lowest rating factor:</div><div class="cr-m"><b>${m ? f2(m.r.RF) : '—'}</b>${m ? ` (${esc(R.cases[m.j].label)})` : ''}</div><div class="cr-r ${m && m.r.RF < 1 ? 'cr-st-fail' : ''}"><b>${m ? (m.r.RF < 1 ? 'RF < 1.00' : 'RF ≥ 1.00') : 'n/a'}</b></div></div>`}</div>`; }); body += `</section>`; }); }
+  if (o.checks) { const ws = [...new Set(R.checks.map(c => c.who))]; ws.forEach(w => { body += `<section class="cr-sec">${H1(w)}`; R.checks.filter(c => c.who === w).forEach(c => { const m = minRF(c); body += `<div class="cr-sub">${H2(`${LSNAME[c.ls]} (${c.id})`, [c.unc.length ? 'contains parameters to verify' : '', c.cust ? 'custom hole pattern: generalized rules, verify' : ''].filter(Boolean).join('; '), 'cr-chk-' + c.id)}<div class="cr-body">${checkBody(c, { gov: o.detail === 'gov' }).replace(/<span class="badge[^"]*"[^>]*>[^<]*<\/span>/g, '')}</div>${c.na ? '' : m && m.r.err ? `<div class="cr-line cr-res"><div class="cr-d">Lowest rating factor:</div><div class="cr-m"><b>not determined</b> (could not be computed for ${esc(R.cases[m.j].label)})</div><div class="cr-r cr-st-fail"><b>ERROR</b></div></div>` : `<div class="cr-line cr-res"><div class="cr-d">Lowest rating factor:</div><div class="cr-m"><b>${m ? f2(m.r.RF) : '—'}</b>${m ? ` (${esc(R.cases[m.j].label)})` : ''}</div><div class="cr-r ${m && m.r.RF < 1 ? 'cr-st-fail' : ''}"><b>${m ? (m.r.RF < 1 ? 'RF < 1.00' : 'RF ≥ 1.00') : 'n/a'}</b></div></div>`}</div>`; }); body += `</section>`; }); }
```

## 2026-10-06 — PR: claude/gusset-custom-holes-2 (PR #54: https://github.com/mlococo88/All-Structural/pull/54)

### C11. Engineer's answers to the C10 questions (2026-10-06, amended 2026-10-07): staggered far row for the Whitmore spread (per-hole origins, one-pitch limit); older copies stop with an input error for custom members in browser storage; confirmations recorded   [calculation change: Whitmore section of custom patterns whose far row is staggered; every grid member and every other custom pattern computes exactly as before]

Engineer's answers to the six C10 questions (PR #53), 2026-10-06:

1. **Whitmore far row for staggered patterns: YES.** The far row includes the holes within one stagger distance. Implemented as rule C11 (C11.1).
2. **A path through a nearby complete row inside the band may govern the Whitmore net width: YES, confirmed.** No calculation change. When such a path governs, the calc sheet W_n row now says "engineer-confirmed 2026-10-06 for the Whitmore net width"; the Method tab says the same.
3. **Stagger search band s_b = 2√(L d_n): not answered.** Unchanged; still marked "verify" (calc sheet and Method tab). Open item.
4. **Stepped block-shear shapes: NO.** The rectangle and the missing-corner warning stay. The warning and the Method tab now record "stepped block shapes are not searched (engineer's decision 2026-10-06)". No calculation change.
5. **Bearing "in line" test for staggered holes: YES, keep.** Recorded as confirmed in the Method tab. No calculation change.
6. **Older copies must stop with an input error** instead of rating a custom member as its best-fit grid from browser storage. Implemented (C11.3). No calculation change in this copy.

Engineer's answers to the open items of the first C11 draft, 2026-10-07:

- **(a) Spread origin:** each spread line starts at its own outer hole, at that hole's along offset (the more conservative option). The Whitmore line stays through the row nearest the WP.
- **(b) Stagger limit:** the staggered next row is grouped only when s_st ≤ one pitch. Pitch = the pattern's typical row spacing, defined in C11.1.
- **(c) Stagger search band:** left as is, still "verify".
- **(d) Partly staggered next row:** not answered. Kept as is (not grouped) and still listed as an open item.

The "custom holes: verify" badge stays on every check that uses a custom pattern.

#### C11.1 Rule C11: the far row of a staggered pattern (Whitmore spread)

Where:
- `customGeom()` (engine): anchors `const rowH = k => holes.filter(h => h.row === k), pitchR =` and `const sAt = t =>`.
- Whitmore block of `compute()`: anchor `const fsp = g.custom && g.far.stag ?`.

Grid members and custom members without a grouped far row run the C10 lines unchanged (`fsp` is null).

- **Rows.** Rows are the C10 rows: holes grouped by along offset with a 1/16 in tolerance, row centre = median. They are sorted from the WP outward; row n−1 is the farthest.
- **Pitch.** pitch = the median of the along distances between consecutive rows, ss[k+1] − ss[k] for k = 0 … n−2 (`medianOf`: with an even count, the mean of the middle two).
- **Grouping.** Row n−2 is grouped with the farthest row (the **far row**) when both of these hold:
  - (i) it is **staggered**: none of its holes is within 1/16 in across of a hole of the farthest row, so they share no gage line;
  - (ii) the stagger distance s_st = s(n−1) − s(n−2) ≤ pitch + 1/16 in.

  The far row then holds every hole within one stagger distance of the farthest hole. Otherwise the far row is the farthest row alone, as in C10. "Otherwise" covers: only one row; a next row sharing a gage line (including a partly staggered next row); s_st more than one pitch. No grid can change: every row shares every gage line.
- **g_s:** the across spread of the far-row holes, t1 … t2 (`g.gS`, `g.tc` = mid-point).
- **Spread lines (engineer's decision 2026-10-07):** each starts at the **outer far-row hole on its side, at that hole's own along offset**: (s1, t1) and (s2, t2), `g.wo`. If several far-row holes have the outer t, the farthest one is used; with a staggered pair this never happens, because the two rows share no gage line.
  - Half-widths at the line through the row nearest the WP: a1 = (tc − t1) + (s1 − sIn) tan θ_W and a2 = (t2 − tc) + (s2 − sIn) tan θ_W.
  - **W = a1 + a2 = g_s + (L1 + L2) tan θ_W**, with L1 = s1 − sIn and L2 = s2 − sIn.
  - The section is centred between its ends: hw = (a1 + a2)/2, centre at t = tc + (a2 − a1)/2. Plate clipping, W_n, L_mid (ends and middle of the section) and the drawings then work as before.
- **The Whitmore line** still passes through the row nearest the WP (s = sIn). The row nearest the WP is not grouped. A staggered companion row there is already covered by the s²/4g net width (C10): in case 2 the chain A1 → B1 governs W_n. g.Lc = sOut − sIn (the long-joint length L_j) is unchanged.
- **Text and drawing:**
  - The W_g "where" row reads "g_s + (L1 + L2) tan θ_W = …" and gives s_st, the pitch, the hole count and t1, t2.
  - The geometry table shows L as "L1 / L2".
  - The "holes outside the spread lines" warning uses the two spread lines.
  - The 2D and 3D spread lines start at the two holes. The dotted leader of the first draft was removed: it is no longer needed.

#### C11.2 §4 callout: Whitmore gross width of a custom pattern with a staggered far row

- **Before (main / C10):** g_s = across spread of the holes of the row farthest from the WP. A single far hole of a staggered pattern gives g_s = 0. W = g_s + 2L tan θ_W with L = sOut − sIn.
- **First C11 draft (a8036ce, not merged):** g_s from both rows; both lines start at the farthest row; no pitch limit.
- **After (C11):** g_s from the far row as defined in C11.1, with the pitch limit. Each line starts at its own outer hole: W = g_s + (L1 + L2) tan θ_W.
- **Governing provisions:** AASHTO LRFD 10th Ed. Art. 6.14.2.8 (Whitmore section, θ_W = 30°); MBE 3rd Ed. 6A.6.12.6.7 and 6A.6.12.6.8 (buckling, L_mid). Where the spread starts is the tool's convention (C4, now C11). No load factor, resistance factor, unit or edition changes.
- **Effect versus C10:** less conservative for these patterns. W_g grows, so the WY, WF and WB capacities rise. It is more conservative than the first draft.

**Check case 1: C10 case 2, validation model, diagonal D (45°), 2 lines at g = 3 in, staggered by s = 1.5 in.**
- Line A: (20, −1.5), (23, −1.5), (26, −1.5), (29, −1.5). Line B: (21.5, +1.5), (24.5, +1.5), (27.5, +1.5), (30.5, +1.5).
- Two 1/2 in A36 plates (Σt = 1.0 in, F_y 36, F_u 58 ksi). d_n = 1.000 in. tan 30° = 0.577350.
- Rows: 20, 21.5, …, 30.5. Spacings are all 1.5, so pitch = 1.5. Row 29 (t = −1.5) shares no gage line with row 30.5 (t = +1.5), and s_st = 1.5 ≤ 1.5 + 1/16, so the far row = (29, −1.5) + (30.5, +1.5). sIn = 20.

| Step | Main / C10 | First draft (a8036ce) | **C11** |
|---|---|---|---|
| g_s, origins | 0; both at (30.5, +1.5) | 3.000; both at s = 30.5 | 3.000; (29, −1.5) and (30.5, +1.5) |
| Spread | 0 + 2(10.5)(0.57735) | 3 + 2(10.5)(0.57735) | a1 = 1.5 + 9(0.57735) = 6.696; a2 = 1.5 + 10.5(0.57735) = 7.562 |
| W_g (in) | 12.124 | 15.124 | **14.258** = 3 + 19.5(0.57735) (not clipped; centre t = +0.433) |
| W_n = W_g − 1.8125 (chain A1→B1: 2(1.000) − 1.5²/(4·3)) | 10.312 | 13.312 | **12.446** |
| WY = 0.95(36)(W_g)(1.0) (kip) | 414.65 | 517.25 | **487.63** = 34.2 × 14.258 |
| WF = 0.80(58) min(W_n, 0.85 W_g) (kip) | 478.18 (10.306) | 596.50 (12.856) | **562.35** = 46.4 × min(12.446, 12.120) |
| L_mid: L1 / L2 / L3 (in) | 15.438 / 21.500 / 27.562 → 21.500 | 12.438 / 20.000 / 27.562 → 20.000 | 13.304 / 20.433 / 27.562 → **20.433** |
| WB LRFR (kip) | 293.35 | 380.61 | **354.87**: KL/r = 0.5(20.433)/0.1443 = 70.78; A = 7.129; P_e = π²(29000)(7.129)/70.78² = 407.3; P_o = 256.6; 0.658^0.6302 × 256.6 = 197.1 per plate; 0.90 × 394.3 |
| WB LFR (kip) | 92.32 | 133.09 | **120.20**: 1.2(20.433)/0.1443 = 169.88 > 126.10 → F_cr 9.92 ksi; 0.85(14.258)(1.0)(9.92) |
| RF WY (LRFR Inv / Op / LFR Inv / Op) | 3.39 / 4.39 / 3.27 / 5.46 | 4.36 / 5.66 / 4.22 / 7.04 | **4.08 / 5.29 / 3.94 / 6.58** |
| RF WF | 3.99 / 5.18 / 3.86 / 6.44 | 5.12 / 6.64 / 4.95 / 8.26 | **4.79 / 6.21 / 4.63 / 7.73** |
| RF WB (reversal, LRFR Inv / Op) | 4.76 / 6.17 | 6.01 / 7.79 | **5.64 / 7.31** |

- L_mid points: the ends are c ∓ 7.129 v, with the section centre c = P(20, 0.433) = (13.836, 14.448). L = y / sin 45° to the chord fastener line at y = 0. Example, end 1: (18.877, 9.407) → 9.407/0.70711 = 13.304.
- Block shear (466.79 kip), fastener shear, bearing and the governing results (D-FS 1.56 / 2.03 / 2.11 / 3.52) are unchanged.
- C10 warned that holes 3 and 4 lie outside the spread lines; that warning is now gone.

**Check case 2: regular alternating 3-2-3-2 pattern** (upper-chord template t5, L2-U3).
- Holes: rows 26 / 32 at t = −5.25, 0, 5.25 and rows 29 / 35 at t = ±2.6. Pitch 3. sIn = 26.
- Row 32 shares no gage line with row 35, and s_st = 3 ≤ 3, so it is grouped. g_s = 10.5. The outer holes (32, ±5.25) give L1 = L2 = 6.
- W = 10.5 + 12(0.57735) = **17.428 in**. Main/C10: 5.2 + 2(9)(0.57735) = 15.592. First draft: 10.5 + 2(9)(0.57735) = 20.892.
- WY 533.26 / 714.52 → **596.04**; WF 584.28 / 823.99 → **669.47**; WB LRFR 444.73 / 614.15 → **502.55**, LFR 267.90 / 425.30 → **319.45** kip (C10 / first draft → C11).
- RF WY (LRFR Inv): 2.01 / 2.91 → **2.32**. RF WF: 2.26 / 3.45 → **2.69**.
- The suite's irregular 3-2-3-2 model (C10 symmetry model c5) has rows at 26, 28, 30, 33. There pitch = 2 and s_st = 3 > 2, so it is **not grouped**. It is back to the C10 values (W_g 13.283; the first draft gave 18.583).

**Check case 3: vertical with filler** (C10 round-trip model; L2-U2 holes (13.3125, −2.4375), (16.8125, 2.5), (20.3, −2.4375), (23.8, 2.5), (27.3, −2.4375); 3/8 in filler).
- Pitch = median(3.5, 3.4875, 3.5, 3.5) = 3.5. s_st = 3.5, so the row is grouped.
- g_s = 2.5 + 2.4375 = 4.9375. L1 = 27.3 − 13.3125 = 13.9875 (hole at t = −2.4375) and L2 = 23.8 − 13.3125 = 10.4875.
- W = 4.9375 + 24.475(0.57735) = **19.068 in**. C10: 16.151; first draft: 21.089.
- W_n 14.767 / 19.705 → **17.684**. WY 552.38 / 721.24 → **652.13**; WF 637.01 / 831.75 → **752.05**; WB LRFR 505.92 / 660.58 → **597.29**, LFR 436.79 / 570.32 → **515.67** kip.
- RF WY: 5.13 / 6.88 → **6.16**; RF WF: 6.01 / 8.03 → **7.20** (LRFR Inv). L_mid 7.312 is unchanged. Governing is unchanged.

**Other custom models in the suite** (synthetic; from `c11/cmpc.js`, C10 → C11). The "every member custom" models (c3 spliced, c4 continuous, round-trip allcustom: one hole in five deleted, every other hole moved 0.75 in) group a single far hole with the row 0.75 in nearer.
- L2-U1: W_g 18.187 → 25.570.
- L2-U3: W_g 18.187 → 22.070.
- L1-L2 / L2-L3: W_g 18.980 → 22.547 and 22.980 → 26.547.
- Governing:
  - c3 and allcustom: LFR Inv / Op −0.443 / −0.740 (L1-L2-WY) → −0.403 / −0.673 (L1-L2-FS);
  - c4: 0.426 / 0.711 → 1.398 / 2.334 (L2-U1-WB).
- C10 case 1 (far row complete) and the DXF import cases: no result change. Only the confirmation texts changed.

#### C11.3 Saved data (§5): older copies stop with an input error

- **Before (C10):** the grid fields of a custom member held the best-fit grid (`syncFit` → `setGridFields`). An older copy of the tool (main before C10, 381e299 / cd402fa, which ignores `pattern` / `holes`) opening an autosave or named project rated that grid. Example: case 1 gave L2-U1-FS 531.09 kip instead of 486.83 kip.
- **After (C11):** a custom member is stored with **`fast.nR = 0` and `fast.nL = 0`** (rows and gage lines).
  - The older copy's `validate()` rejects this: "Member 3 (L2-U1): rows must be a whole number of at least 1." and "… gage lines must be a whole number of at least 1."
  - It shows "Input error" and computes nothing.
  - The other grid fields (p, g, e, offset) are left as they were and are not used.
- **Where `GPR.blankGrid(m)` is applied:**
  - `normalize()`: every load (autosave on start-up, named project, JSON import, DXF Apply);
  - `syncFit()`: every hole-table action and edit (was: the best-fit grid);
  - the DXF import of a custom pattern;
  - `autosave()` and `putStore()` before writing, as a safeguard.
- **This copy never uses those fields for a custom member** (`validate`, `customGeom` and `memGeo` skip them).
  - "Grid" (Convert to grid) rebuilds every grid field from the holes (`gridFit` → `setGridFields`). It was tested with stored rows = 0: the result is grid 6 × 4, p 3, g 3.5, e 26, offset 0, identical to the default.
  - The DXF change table no longer lists the grid fields of a member that is custom on either side. The "Holes (pattern, count)" row describes it.
- **Existing C10 autosaves and named projects** (custom member with best-fit grid fields) load unchanged with identical results. They need no migration beyond the normal load.
  - The best-fit counts are derived data this copy never used. They are replaced by 0 in memory and on the next save.
  - The holes and every other field are kept.
  - Grid-only projects are unchanged.
- **JSON export:** as in C10. A file is version 2 only when a member is custom (it now carries rows 0); otherwise version 1. The older copy refuses version 2: "The project is version 2; this tool reads version 1." The C10 copy (5add80b) and this copy import it with identical results.
- **The C10 copy opening data written by this copy:** it works, because it ignores the grid fields of custom members. It applies the C10 Whitmore rule (case 2: WY 414.65 kip instead of 487.63 kip).
- **Keys unchanged:** `gussetRating.autosave.v1`, `gussetRating.projects.v1`.

#### C11.4 How verified

- `node --check` on all 7 inline scripts: pass.
- **Grid models:** the 56-model full-precision dump and the rounded dump are **byte-identical** to main 381e299 and to C10 (5add80b). The full dump covers every capacity, RF, LaTeX and "where" text, the warnings, W_g, W_n, L_1–L_3, block-shear and plane lengths, and the L_mid stop polygons.
- **Prior suites:** identical output (`gl/sym.js` 25 pairs, `o19/symw.js`, `o18/unit.js`, `o19/hand.js`, `o19/c9chk.js`, `gp3/rt.js` DXF round trips). `gp3/cases.js` (DXF import cases) is identical to C10.
- **Custom patterns:**
  - mirror / rotation (`gch/symc.js`, 11 pairs, including the staggered case 2 and the asymmetric per-hole origins): identical;
  - DXF round trips (`gch/rtc.js`, 5 models): exact;
  - exact-grid custom = grid: 402 capacities and RFs, difference 0.
- **C10 / first draft → C11 comparison** of every custom model (`c11/cmpc.js`): only the changes in C11.2 and the confirmation texts.
- **jsdom:**
  - The C10 suite: 46 checks. The autosave expectation is now rows = gage lines = 0, and the older copy now gives an input error.
  - `c11/dom6.js`: 22 checks.
    - C10 saves load here with identical results and are stored with rows 0.
    - Convert to custom, paste and table edits keep rows at 0. Convert to grid rebuilds the grid from the holes.
    - The autosave, the named project and the version-2 JSON are written with rows 0.
    - **Main before C10 (381e299 = cd402fa for this file), opening this copy's autosave and named project, gives an input error with no checks computed.** Every tab and the Members pane render without runtime errors. It refuses the version-2 JSON.
    - The C10 copy reads this copy's data with identical results.
- **Chromium:** case-2 2D drawing (full and zoomed), 3D view and the D-WY calc card; reviewed. The spread lines start at holes (29, −1.5) and (30.5, +1.5). The 14.258 in section passes through A1 and is centred 0.433 in off the work line.

- **Other copies:** none. The DXF module and the engine are both in this file.
- **Open items:**
  1. Stagger search band s_b = 2√(L d_n) (C10 question 3): still to be confirmed; marked "verify".
  2. Partly staggered next row (some of its holes on a gage line of the farthest row): not grouped. Not answered yet.

Exact before/after: unified diff against main 5add80b, zero context lines. The anchors are the hunk headers' function names and the comments containing "C11".

```diff
@@ -1433,2 +1433,5 @@ const GPR = (function () {
-     member-local (along from the WP, + outward; across + to the left looking out along the member). The grid fields of a custom member hold the
-     best-fit grid for older copies of the tool only; this copy does not use them. */
+     member-local (along from the WP, + outward; across + to the left looking out along the member). This copy does not use the grid fields of a
+     custom member. C11 (engineer's decision 2026-10-06): their rows and gage-line counts are stored as 0 (blankGrid, applied on every load and edit),
+     so that an older copy of the tool, which ignores pattern / holes, stops with an input error ("rows must be a whole number of at least 1")
+     instead of rating a grid. */
+  function blankGrid(m) { if (m && m.pattern === 'custom' && m.fast) { m.fast.nR = 0; m.fast.nL = 0; } return m; }
@@ -1482 +1485 @@ const GPR = (function () {
-  function normalize(P) { const D = defaults(), Q = deepMerge(D, P || {}); Q.members = (Q.members || []).map(m => memberDef(m)); Q.ll = (Q.ll || []).map(c => ({ name: 'LL', kind: 'design', use: 'both', gL: 1.75, ...c }));
+  function normalize(P) { const D = defaults(), Q = deepMerge(D, P || {}); Q.members = (Q.members || []).map(m => blankGrid(memberDef(m))); Q.ll = (Q.ll || []).map(c => ({ name: 'LL', kind: 'design', use: 'both', gL: 1.75, ...c }));
@@ -1508 +1511,6 @@ const GPR = (function () {
-     Lc = sOut − sIn; tmin / tmax = outer holes of the whole pattern; field (L_mid stops) = convex hull of the hole centres; wo = Whitmore spread origins. */
+     Lc = sOut − sIn; tmin / tmax = outer holes of the whole pattern; field (L_mid stops) = convex hull of the hole centres; wo = Whitmore spread origins.
+     C11 (engineer's decisions 2026-10-06 / 2026-10-07): the far row of a staggered pattern = the farthest row plus the next row when that next row is
+     staggered (none of its holes within 1/16 in across of a hole of the farthest row) and s_st (along distance between the two rows) ≤ pitch + 1/16 in,
+     pitch = median of the along distances between consecutive rows of the pattern. gS / tc from the holes of both rows. Each spread line starts at the
+     outer far-row hole on its side, at that hole's own along offset (wo; s1, s2); the Whitmore line stays through the row nearest the WP (sIn);
+     Lc = sOut − sIn is unchanged (L_j). A next row that is not staggered or farther than one pitch (and every grid) changes nothing. */
@@ -1514 +1522,6 @@ const GPR = (function () {
-    const t1st = holes.filter(h => h.row === nR - 1).map(h => h.t), t1 = Math.min(...t1st), t2 = Math.max(...t1st), n = hs.length;
+    const rowH = k => holes.filter(h => h.row === k), pitchR = nR >= 2 ? medianOf(ss.slice(1).map((x, k) => x - ss[k])) : NaN, sSt = nR >= 2 ? sOut - ss[nR - 2] : NaN;   // C11
+    const offLine = nR >= 2 && !rowH(nR - 2).some(h => rowH(nR - 1).some(q => Math.abs(q.t - h.t) <= TOLH)), stag = offLine && sSt <= pitchR + TOLH;
+    const farH = stag ? [...rowH(nR - 2), ...rowH(nR - 1)] : rowH(nR - 1);
+    const t1st = farH.map(h => h.t), t1 = Math.min(...t1st), t2 = Math.max(...t1st), n = hs.length;
+    const sAt = t => Math.max(...farH.filter(h => h.t === t).map(h => h.s)), s1 = stag ? sAt(t1) : sOut, s2 = stag ? sAt(t2) : sOut;
+    const far = { stag, offLine, sSt, pitch: pitchR, holes: farH, s1, s2 };
@@ -1518 +1531 @@ const GPR = (function () {
-      custom: true, wo: [P_(sOut, t1), P_(sOut, t2)], t1, t2 };
+      custom: true, wo: [P_(s1, t1), P_(s2, t2)], t1, t2, far };
@@ -1585,2 +1598,3 @@ const GPR = (function () {
-      const tn = Math.tan(p.thW * PI / 180), out = hs.filter(h => Math.abs(h.t - g.tc) > g.gS / 2 + (g.sOut - h.s) * tn + 1e-6);
-      if (out.length) warn.push(`Member ${id} (custom holes): ${out.length} hole${out.length > 1 ? 's lie' : ' lies'} outside the ${f1(p.thW)}° Whitmore spread lines from the outer holes of the row farthest from the WP (hole${out.length > 1 ? 's' : ''} ${out.map(h => hs.indexOf(h) + 1).join(', ')}). The Whitmore section is still taken from that row (convention C4); verify it for this pattern.`); });
+      const tn = Math.tan(p.thW * PI / 180), out = g.far.stag ? hs.filter(h => h.t < g.t1 - (g.far.s1 - h.s) * tn - 1e-6 || h.t > g.t2 + (g.far.s2 - h.s) * tn + 1e-6)
+        : hs.filter(h => Math.abs(h.t - g.tc) > g.gS / 2 + (g.sOut - h.s) * tn + 1e-6);
+      if (out.length) warn.push(`Member ${id} (custom holes): ${out.length} hole${out.length > 1 ? 's lie' : ' lies'} outside the ${f1(p.thW)}° Whitmore spread lines from the outer holes of the ${g.far.stag ? 'far row (the row farthest from the WP and the staggered row next to it, each spread line from its own outer hole, rule C11)' : 'row farthest from the WP'} (hole${out.length > 1 ? 's' : ''} ${out.map(h => hs.indexOf(h) + 1).join(', ')}). The Whitmore section is still taken from that row (convention C4); verify it for this pattern.`); });
@@ -1617 +1631 @@ const GPR = (function () {
-      if (!c1 || !c2) warn.push(`Member ${id} (custom holes), block shear: no hole at ${!c1 && !c2 ? 'either end' : 'one end'} of the row nearest the WP (at the outer line${!c1 && !c2 ? 's' : ''} t = ${[!c1 ? f3(g.tmin) : null, !c2 ? f3(g.tmax) : null].filter(x => x != null).join(' and ')} in). The block is taken as the rectangle between the outer lines of the pattern from that row to the plate edge; other block shapes are not searched (verify).`); }
+      if (!c1 || !c2) warn.push(`Member ${id} (custom holes), block shear: no hole at ${!c1 && !c2 ? 'either end' : 'one end'} of the row nearest the WP (at the outer line${!c1 && !c2 ? 's' : ''} t = ${[!c1 ? f3(g.tmin) : null, !c2 ? f3(g.tmax) : null].filter(x => x != null).join(' and ')} in). The block is taken as the rectangle between the outer lines of the pattern from that row to the plate edge; stepped block shapes are not searched (engineer's decision 2026-10-06). Verify the block for this pattern.`); }
@@ -1621 +1635,4 @@ const GPR = (function () {
-      const hw = g.gS / 2 + g.Lc * Math.tan(p.thW * PI / 180), c = g.P(g.sIn, g.tc), iv = intervalAt(c, g.v, poly, 0);
+      // C11: staggered far row of a custom pattern: each spread line from its own outer hole (s1, t1) / (s2, t2) to the line through the row nearest the WP;
+      // the section is centred between its two ends (half-widths a1, a2)
+      const fsp = g.custom && g.far.stag ? (() => { const tn = Math.tan(p.thW * PI / 180), a1 = g.tc - g.t1 + (g.far.s1 - g.sIn) * tn, a2 = g.t2 - g.tc + (g.far.s2 - g.sIn) * tn; return { a1, a2, hw: (a1 + a2) / 2, tc: g.tc + (a2 - a1) / 2 }; })() : null;
+      const hw = fsp ? fsp.hw : g.gS / 2 + g.Lc * Math.tan(p.thW * PI / 180), c = g.P(g.sIn, fsp ? fsp.tc : g.tc), iv = intervalAt(c, g.v, poly, 0);
@@ -1681 +1698 @@ const GPR = (function () {
-    const stagTxt = st => { if (!st) return ''; if (!st.used) return `; custom holes: no staggered path (s²/4g) through holes within ${f3(st.band)} in of the line deducts more (rule C10, verify)`;
+    const stagTxt = (st, wh) => { if (!st) return ''; if (!st.used) return `; custom holes: no staggered path (s²/4g) through holes within ${f3(st.band)} in of the line deducts more (rule C10, verify)`;
@@ -1684 +1701 @@ const GPR = (function () {
-        : `; custom holes: the path through the ${nh} holes of a nearby row (within ${f3(st.band)} in, no stagger) governs: Σ(d<sub>h</sub> + Δ) = ${f3(st.v)} in, more than ${f3(st.straight)} in on the straight line (rule C10, verify)`; };
+        : `; custom holes: the path through the ${nh} holes of a nearby row (within ${f3(st.band)} in, no stagger) governs: Σ(d<sub>h</sub> + Δ) = ${f3(st.v)} in, more than ${f3(st.straight)} in on the straight line (rule C10${wh ? ', engineer-confirmed 2026-10-06 for the Whitmore net width' : ', verify'})`; };
@@ -1725 +1742 @@ const GPR = (function () {
-        where: [whitWhere(g), wr('W<sub>n</sub>', `Net Whitmore width: W<sub>g</sub> − Σ(d<sub>h</sub> + ${f4(p.dNet)}) for the ${W.cross.length} hole${W.cross.length === 1 ? '' : 's'} on the section${stagTxt(W.stag)}${W.ovN != null ? ' (overridden)' : ''}`, f3(W.Wn), 'in', W.ovN != null ? 'Override' : 'LRFD 6.8.3'), wr('A<sub>n</sub>', capOn ? `Net area, A<sub>n</sub> ≤ ${f2(p.capAn)} A<sub>g</sub> limit applied: ${An < An0 - 1e-9 ? `${f2(p.capAn)} W<sub>g</sub>Σt governs (W<sub>n</sub>Σt = ${f3(An0)} in²)` : `W<sub>n</sub>Σt governs (${f2(p.capAn)} W<sub>g</sub>Σt = ${f3(p.capAn * Ag)} in²)`}` : `Net area W<sub>n</sub>Σt; the A<sub>n</sub> ≤ ${f2(p.capAn)} A<sub>g</sub> limit is not applied (code parameter switched off)`, f3(An), 'in²', 'LRFD 6.13.5.2'), wr('U', 'Shear-lag factor', f2(p.U), '', 'LRFD 6.13.5.2'), wr('φ<sub>u</sub>', 'Resistance factor, fracture', f2(phi), '', lrfr ? 'LRFD 6.5.4.2' : 'FHWA-IF-09-014'), ...plateWhere()],
+        where: [whitWhere(g), wr('W<sub>n</sub>', `Net Whitmore width: W<sub>g</sub> − Σ(d<sub>h</sub> + ${f4(p.dNet)}) for the ${W.cross.length} hole${W.cross.length === 1 ? '' : 's'} on the section${stagTxt(W.stag, true)}${W.ovN != null ? ' (overridden)' : ''}`, f3(W.Wn), 'in', W.ovN != null ? 'Override' : 'LRFD 6.8.3'), wr('A<sub>n</sub>', capOn ? `Net area, A<sub>n</sub> ≤ ${f2(p.capAn)} A<sub>g</sub> limit applied: ${An < An0 - 1e-9 ? `${f2(p.capAn)} W<sub>g</sub>Σt governs (W<sub>n</sub>Σt = ${f3(An0)} in²)` : `W<sub>n</sub>Σt governs (${f2(p.capAn)} W<sub>g</sub>Σt = ${f3(p.capAn * Ag)} in²)`}` : `Net area W<sub>n</sub>Σt; the A<sub>n</sub> ≤ ${f2(p.capAn)} A<sub>g</sub> limit is not applied (code parameter switched off)`, f3(An), 'in²', 'LRFD 6.13.5.2'), wr('U', 'Shear-lag factor', f2(p.U), '', 'LRFD 6.13.5.2'), wr('φ<sub>u</sub>', 'Resistance factor, fracture', f2(phi), '', lrfr ? 'LRFD 6.5.4.2' : 'FHWA-IF-09-014'), ...plateWhere()],
@@ -1727 +1744 @@ const GPR = (function () {
-    function whitWhere(g) { const W = g.W; return wr('W<sub>g</sub>', `Gross Whitmore width: g<sub>s</sub> + 2L tan θ<sub>W</sub> = ${f3(g.gS)} + 2(${f3(g.Lc)})tan ${f1(p.thW)}° = ${f3(W.Wfull)}${W.clipA || W.clipB ? `, clipped at the plate edge to ${f3(W.WgAuto)}` : ''}${W.ovG != null ? ' (overridden)' : ''}${g.custom ? '. Custom holes: g<sub>s</sub> = spread of the holes of the row farthest from the WP, L = distance from that row to the row nearest the WP (rule C10, verify)' : ''}`, f3(W.Wg), 'in', W.ovG != null ? 'Override' : 'LRFD 6.14.2.8'); }
+    function whitWhere(g) { const W = g.W; return wr('W<sub>g</sub>', `${g.custom && g.far.stag ? `Gross Whitmore width: g<sub>s</sub> + (L<sub>1</sub> + L<sub>2</sub>) tan θ<sub>W</sub> = ${f3(g.gS)} + (${f3(g.far.s1 - g.sIn)} + ${f3(g.far.s2 - g.sIn)})tan ${f1(p.thW)}° = ${f3(W.Wfull)}` : `Gross Whitmore width: g<sub>s</sub> + 2L tan θ<sub>W</sub> = ${f3(g.gS)} + 2(${f3(g.Lc)})tan ${f1(p.thW)}° = ${f3(W.Wfull)}`}${W.clipA || W.clipB ? `, clipped at the plate edge to ${f3(W.WgAuto)}` : ''}${W.ovG != null ? ' (overridden)' : ''}${g.custom ? (g.far.stag ? `. Custom holes, staggered far row (rule C11, engineer's decisions 2026-10-06 / 2026-10-07): the row farthest from the WP and the staggered row ${f3(g.far.sSt)} in nearer the WP (≤ pitch ${f3(g.far.pitch)} in; ${g.far.holes.length} holes); g<sub>s</sub> = ${f3(g.t2)} − (${f3(g.t1)}) = spread of their holes; each spread line starts at its own outer hole; L<sub>1</sub>, L<sub>2</sub> = along distance from the outer hole at t = ${f3(g.t1)} / ${f3(g.t2)} in to the row nearest the WP (verify)` : '. Custom holes: g<sub>s</sub> = spread of the holes of the row farthest from the WP, L = distance from that row to the row nearest the WP (rule C10, verify)') : ''}`, f3(W.Wg), 'in', W.ovG != null ? 'Override' : 'LRFD 6.14.2.8'); }
@@ -1904 +1921 @@ const GPR = (function () {
-    parseTable, guessWide, applyWide, parseMidas, applyMidas, autoLoadTarget, exportProject, importProject, SCHEMA, SCHEMA_VERSION, geo: { pip, lineIntervals, rayExit, distSeg, polyArea, hull, inside }, holeErrors, chainDed, TOLH };
+    parseTable, guessWide, applyWide, parseMidas, applyMidas, autoLoadTarget, exportProject, importProject, SCHEMA, SCHEMA_VERSION, geo: { pip, lineIntervals, rayExit, distSeg, polyArea, hull, inside }, holeErrors, chainDed, TOLH, blankGrid };
@@ -2613 +2630 @@ const GPDXF = (function () {
-          if (base && base.pattern === 'custom' && sameHoles(base.holes, loc)) { m.pattern = 'custom'; m.holes = base.holes; custom.push({ n, tag, nH: loc.length }); }
+          if (base && base.pattern === 'custom' && sameHoles(base.holes, loc)) { m.pattern = 'custom'; m.holes = base.holes; GPR.blankGrid(m); custom.push({ n, tag, nH: loc.length }); }
@@ -2617 +2634 @@ const GPDXF = (function () {
-            else { m.pattern = 'custom'; m.holes = loc; custom.push({ n, tag, nH: loc.length });   // the grid fields keep the best-fit grid for older copies of the tool only
+            else { m.pattern = 'custom'; m.holes = loc; GPR.blankGrid(m); custom.push({ n, tag, nH: loc.length });   // C11: rows / gage lines stored as 0 (older copies stop with an input error)
@@ -2683 +2700 @@ const GPDXF = (function () {
-      const a = P.members[i], b = Q.members[qi++]; if (!b) break; MEM_F.forEach(([path, kind, lbl]) => { if (b.pattern === 'custom' && GRID_F.includes(path)) return; const x = getPath(a, path), y = getPath(b, path); if (!same(x, y, kind, a, b)) C.push({ grp: `Member ${i + 1}: ${a.id}`, field: lbl, cur: show(x, kind), imp: show(y, kind) }); });
+      const a = P.members[i], b = Q.members[qi++]; if (!b) break; MEM_F.forEach(([path, kind, lbl]) => { if ((a.pattern === 'custom' || b.pattern === 'custom') && GRID_F.includes(path)) return; const x = getPath(a, path), y = getPath(b, path); if (!same(x, y, kind, a, b)) C.push({ grp: `Member ${i + 1}: ${a.id}`, field: lbl, cur: show(x, kind), imp: show(y, kind) }); });
@@ -2848 +2865 @@ function gridFit(m) { const hs = (m.holes || []).map(q => [num((q || [])[0]), nu
-/* grid fields from a fit (the exact grid on Convert to grid; the best fit kept in a custom member's grid fields for older copies of the tool only) */
+/* grid fields from a fit (the exact grid on Convert to grid; C11: from the holes only, not from the stored grid fields of the custom member) */
@@ -2851 +2868 @@ function setGridFields(m, F) { const f = m.fast; f.nR = F.nR; f.nL = F.nL; f.e =
-function syncFit(m) { if (m.pattern !== 'custom') return; const r = gridFit(m); if (r.F && r.F.nR >= 1 && r.F.nL >= 1 && isFinite(r.F.e) && (r.F.nR === 1 || r.F.p > 0)) setGridFields(m, r.F); }
+function syncFit(m) { GPR.blankGrid(m); }   // C11: a custom member's rows / gage lines are stored as 0 (was C10: the best-fit grid)
@@ -3100 +3117 @@ function geoTables() {
-  const rowsW = P.members.map((m, i) => { const g = R.G[i], W = g.W; if (R.P.chord === 'continuous' && m.role === 'chord') return ''; return `<tr><td class="lbl">${esc(m.id)}</td><td class="val">${f3(g.gS)}</td><td class="val">${f3(g.Lc)}</td><td class="val">${f3(W.Wfull)}</td><td class="val">${W.ok ? f3(W.WgAuto) + (W.clipA || W.clipB ? ' (clipped)' : '') : '—'}</td><td class="val">${W.ok ? f3(W.Wg) : '—'}${W.ovG != null ? ' ovr' : ''}</td><td class="val">${W.ok ? f3(W.Wn) : '—'}${W.ovN != null ? ' ovr' : ''}</td><td class="val">${W.ok ? W.L3.map(z => f2(z.L)).join(' / ') : '—'}</td><td class="val">${W.ok ? f3(W.Lmid) : '—'}${W.ovL != null ? ' ovr' : ''}</td></tr>`; }).join('');
+  const rowsW = P.members.map((m, i) => { const g = R.G[i], W = g.W; if (R.P.chord === 'continuous' && m.role === 'chord') return ''; return `<tr><td class="lbl">${esc(m.id)}</td><td class="val">${f3(g.gS)}</td><td class="val">${g.custom && g.far.stag ? `${f3(g.far.s1 - g.sIn)} / ${f3(g.far.s2 - g.sIn)}` : f3(g.Lc)}</td><td class="val">${f3(W.Wfull)}</td><td class="val">${W.ok ? f3(W.WgAuto) + (W.clipA || W.clipB ? ' (clipped)' : '') : '—'}</td><td class="val">${W.ok ? f3(W.Wg) : '—'}${W.ovG != null ? ' ovr' : ''}</td><td class="val">${W.ok ? f3(W.Wn) : '—'}${W.ovN != null ? ' ovr' : ''}</td><td class="val">${W.ok ? W.L3.map(z => f2(z.L)).join(' / ') : '—'}</td><td class="val">${W.ok ? f3(W.Lmid) : '—'}${W.ovL != null ? ' ovr' : ''}</td></tr>`; }).join('');
@@ -3244,4 +3261,5 @@ function methodHtml() { return `<div class="man-part active">
-  <li><b>Bearing:</b> for each hole, L<sub>c</sub> in the force direction to the nearest hole in line (centres offset less than half the sum of the radii) or to the plate edge, as for a grid, with the actual neighbours.</li>
-  <li><b>Whitmore section:</b> spread at θ<sub>W</sub> from the outer holes of the row farthest from the WP (g<sub>s</sub> = their spread across the member, centred on them) to the line through the row nearest the WP (L = distance between the two rows). A warning is given when a hole lies outside the spread lines.</li>
-  <li><b>Staggered holes (s²/4g, LRFD 10th Ed. 6.8.3):</b> on every net section of a custom pattern, the net length is the gross length minus Σ(d<sub>h</sub> + Δ) plus Σ s²/4g over consecutive holes of a path (s = offset of two consecutive holes perpendicular to the section line, g = their spacing along it). The tool searches the straight line and every zig-zag path, through holes ordered along the section, within the band s<sub>b</sub> = 2√(L d<sub>n</sub>) of the line (L = gross length of the section, d<sub>n</sub> = d<sub>h</sub> + Δ; a step of more than s<sub>b</sub> costs at least d<sub>n</sub>), and uses the path that deducts the most. A path may run through the holes of a nearby row without touching the line itself, so the net width is not taken larger than at a row within the band. Whitmore: the member's own holes within the Whitmore ends, plus every hole on the line. Partial shear planes: the holes on the line plus the holes of custom members within the band. Each net length is minimized on its own (conservative).</li>
-  <li><b>Block shear:</b> tension plane across the row nearest the WP between the outer holes of the whole pattern (across); shear planes along those two outer lines from that row to the plate edge. Net lengths deduct the member's holes on each plane (centre within d<sub>h</sub>/2; a hole at a corner, where the planes meet, counts half), or a staggered path within the band if it deducts more. If there is no hole at a corner, the rectangle is still used and a warning is given (other block shapes are not searched).</li>
+  <li><b>Bearing:</b> for each hole, L<sub>c</sub> in the force direction to the nearest hole in line (centres offset less than half the sum of the radii) or to the plate edge, as for a grid, with the actual neighbours. Staggered holes offset by more than that are not in line (the edge or the next hole in line governs): engineer-confirmed 2026-10-06.</li>
+  <li><b>Whitmore section:</b> spread at θ<sub>W</sub> from the outer holes of the far row (g<sub>s</sub> = their spread across the member, centred on them) to the line through the row nearest the WP (L = distance between the farthest row and the row nearest the WP). A warning is given when a hole lies outside the spread lines.
+    <br><b>Far row of a staggered pattern</b> (rule C11, engineer's decisions 2026-10-06 and 2026-10-07): the far row is the row farthest from the WP plus the next row toward the WP when (a) that next row is staggered, i.e. none of its holes is on the same gage line (within 1/16 in across) as a hole of the farthest row, and (b) the stagger distance s<sub>st</sub> (along distance between the two rows) is at most one pitch (+ 1/16 in), the pitch being the median of the along distances between consecutive rows of the pattern. g<sub>s</sub> is the across spread of the holes of both rows. <b>Each spread line starts at the outer far-row hole on its side, at that hole's own along offset</b>, so W = g<sub>s</sub> + (L<sub>1</sub> + L<sub>2</sub>) tan θ<sub>W</sub> with L<sub>1</sub>, L<sub>2</sub> = along distance from each of the two outer holes to the row nearest the WP; the section is centred between its two ends. Otherwise (next row not staggered, only partly staggered, or farther than one pitch) the far row is the farthest row alone, as before; a grid is never changed. The row nearest the WP is not grouped: the Whitmore line stays through the hole(s) nearest the WP, and a staggered companion row near the WP is taken into account by the s²/4g net width below. The long-joint length L<sub>j</sub> is not affected.</li>
+  <li><b>Staggered holes (s²/4g, LRFD 10th Ed. 6.8.3):</b> on every net section of a custom pattern, the net length is the gross length minus Σ(d<sub>h</sub> + Δ) plus Σ s²/4g over consecutive holes of a path (s = offset of two consecutive holes perpendicular to the section line, g = their spacing along it). The tool searches the straight line and every zig-zag path, through holes ordered along the section, within the band s<sub>b</sub> = 2√(L d<sub>n</sub>) of the line (L = gross length of the section, d<sub>n</sub> = d<sub>h</sub> + Δ; a step of more than s<sub>b</sub> costs at least d<sub>n</sub>), and uses the path that deducts the most. A path may run through the holes of a nearby row without touching the line itself, so the net width is not taken larger than at a row within the band (for the Whitmore net width: engineer-confirmed 2026-10-06). The band s<sub>b</sub> itself is still to be confirmed (verify). Whitmore: the member's own holes within the Whitmore ends, plus every hole on the line. Partial shear planes: the holes on the line plus the holes of custom members within the band. Each net length is minimized on its own (conservative).</li>
+  <li><b>Block shear:</b> tension plane across the row nearest the WP between the outer holes of the whole pattern (across); shear planes along those two outer lines from that row to the plate edge. Net lengths deduct the member's holes on each plane (centre within d<sub>h</sub>/2; a hole at a corner, where the planes meet, counts half), or a staggered path within the band if it deducts more. If there is no hole at a corner, the rectangle is still used and a warning is given; stepped block shapes are not searched (engineer's decision 2026-10-06).</li>
@@ -3249 +3267,2 @@ function methodHtml() { return `<div class="man-part active">
-  <li><b>Inputs and warnings:</b> holes need numbers, an along offset beyond the WP and distinct positions (two holes within 1/16 in: error). Holes outside the plate and spacing below 3d (LRFD 10th Ed. 6.13.2.6.1) are warnings only. “Convert to custom” copies the grid holes into the table; “Grid” converts back only when the holes form an exact regular grid (within 1/16 in).</li></ul>
+  <li><b>Inputs and warnings:</b> holes need numbers, an along offset beyond the WP and distinct positions (two holes within 1/16 in: error). Holes outside the plate and spacing below 3d (LRFD 10th Ed. 6.13.2.6.1) are warnings only. “Convert to custom” copies the grid holes into the table; “Grid” converts back only when the holes form an exact regular grid (within 1/16 in), with the grid taken from the holes.</li>
+  <li><b>Saved data and older copies</b> (C11, engineer's decision 2026-10-06): a custom member is saved with its holes; its rows and gage lines (grid fields) are saved as 0, so that a copy of this tool older than custom patterns stops with an input error (“rows must be a whole number of at least 1”) instead of rating a grid in place of the holes. Project files with a custom member are version 2, which older copies refuse.</li></ul>
@@ -3270 +3289 @@ let asT = null;
-function autosave() { if (!LS) return; clearTimeout(asT); asT = setTimeout(() => { try { localStorage.setItem(KEY_AS, JSON.stringify({ data: P, name: CUR })); const d = $('#proj_autosave_dot'); if (d) { d.style.opacity = 1; setTimeout(() => d.style.opacity = .25, 500); } } catch (e) {} }, 300); }
+function autosave() { if (!LS) return; clearTimeout(asT); asT = setTimeout(() => { try { (P.members || []).forEach(GPR.blankGrid); localStorage.setItem(KEY_AS, JSON.stringify({ data: P, name: CUR })); /* C11: custom members saved with rows / gage lines = 0 */ const d = $('#proj_autosave_dot'); if (d) { d.style.opacity = 1; setTimeout(() => d.style.opacity = .25, 500); } } catch (e) {} }, 300); }
@@ -3272 +3291 @@ const store = () => { try { return JSON.parse(localStorage.getItem(KEY_PR) || '{
-const putStore = s => { try { localStorage.setItem(KEY_PR, JSON.stringify(s)); return true; } catch (e) { flash('Could not save (browser storage full or blocked). Use Export JSON.', 'fail'); return false; } };
+const putStore = s => { try { Object.values(s).forEach(d => ((d && d.members) || []).forEach(GPR.blankGrid)); localStorage.setItem(KEY_PR, JSON.stringify(s)); /* C11: as autosave */ return true; } catch (e) { flash('Could not save (browser storage full or blocked). Use Export JSON.', 'fail'); return false; } };
```

## 2026-10-10 — PR: claude/gusset-open-items (PR #90: https://github.com/mlococo88/All-Structural/pull/90)

### C12. Review of every open item (engineer's instruction 2026-10-10: "fix all pending items with your recommended fix"); decisions recorded; heel-joint wording finished (O15)   [no calculation change]

Every open item in this log was reviewed. For each one the recommended resolution is one of these:
- **keep the current behaviour:** the decision is recorded here and the item is closed. Before an item was closed this way, the current behaviour was checked to be conservative for typical cases;
- **engineer's action:** the item stays open, reworded;
- **small code fix that changes no computed result:** made here (O15 only);
- **not closed:** keeping the current behaviour could be unconservative, or the fix would change a calculation (CLAUDE.md §4). These items stay open for the engineer's decision. No code was changed for them.

#### C12.1 Item list and decisions

| Item | Status before | Decision (2026-10-10) |
|---|---|---|
| O1 Chord splice check; combined shear + axial + moment on a plane (NCHRP W-197) | open | **Not closed (engineer to decide).** This check is missing. A spliced chord is checked only through the gusset plates. Leaving it out can be unconservative wherever the splice or the combined check would govern. Adding it would be a calculation change. |
| O2 Whitmore section not clipped at adjacent members (warning only) | open | **Not closed (engineer to decide).** An unclipped section is never narrower than a clipped one, so the current rule can be unconservative where the section crosses another member. The tool warns in that case. Clipping would be a calculation change. |
| O3 Free-edge slenderness / edge buckling; section loss uniform per plate | open | **Not closed (engineer to decide).** No free-edge check is made (it can be unconservative). Uniform loss is conservative only when the engineer enters the worst measured thickness or loss for each plate. That is an input practice; the tool does not enforce it. |
| O4 Eccentric fastener groups; unequal force sharing between plates of different thickness | open | **Not closed (engineer to decide).** Both effects are ignored, which can be unconservative. Including either would be a calculation change. |
| O5 3D view | closed (C2) | — |
| O6 Live-load concurrency | closed (C4.2) | — |
| O7 MIDAS: long table only, no .mct / result-file import | open | **Closed: keep.** This is an input convenience and does not affect results. MIDAS tables export to the supported long format (Elem, Load, Part, Axial). |
| O8 All items under "Needs verification" (C1) | open | **Stays open: engineer's action.** Check each "verify" / "least certain" default against the printed MBE 3rd Ed., LRFD 10th Ed., Std. Spec. 17th Ed. and FHWA-IF-09-014. Then record the confirmations, which moves them to "Confirmed". No value was changed. |
| O9 3D member stubs use nominal element thickness / flange width | open | **Closed: keep.** This is display only and no check uses it. True section dimensions would need new project fields (a saved-data format change, §5); that is not worth it for the drawing. |
| O10 Fit-up not checked; narrow members drawn with the gap | open | **Closed: keep.** Fit-up is not a rating limit state, and the 3D note already states the gap. |
| O11 Irregular DXF patterns forced to a best-fit grid | open (guarded by C4.3) | **Closed: resolved by C10.** Custom hole patterns import exactly as drawn (hole table). The best fit is used only for "Convert to grid". |
| O12 Non-ASCII DXF text written as `\U+XXXX` | open | **Closed: keep.** AutoCAD reads this escape as the character. How MicroStation shows it is checked as part of O13. |
| O13 Exported R12 DXF not opened in AutoCAD / MicroStation | open | **Stays open: engineer's action.** Open an exported model (for example the 5-member default) and the heel template in AutoCAD and in MicroStation. Confirm that the layers, line types, text (including any `\U+XXXX` characters) and units are as listed in C3. Then re-import the file saved by each program. |
| O14 L_mid at clipped Whitmore ends | closed (C6.1 / C7) | — |
| O15 Heel joint: the texts speak of a splice | partly done (C6.3) | **Closed: fixed here (C12.2).** With one chord member, the 3D note now says "chord ends at the joint", and the DXF writer no longer draws the GP-SPLICE line. Nothing is computed differently. |
| O16 Heel joint SP1: shear plane without the normal force | open (note, C6.3) | **Not closed (engineer to decide).** The combined check is part of O1 and is missing. Leaving it out can be unconservative at a heel. Adding it would be a calculation change. |
| O17 Heel joint: equilibrium residual; chord drawn from the WP | open (note, C6.3) | **Closed: keep.** The residual is the bearing reaction, and the note explains it. The chord body is drawing-only: it is used in the 3D/2D views and in the "crosses another member" warning, not in any capacity. |
| O18 L_mid along a plate edge | closed (C7, C8) | — |
| C11 open item 1: stagger search band s_b = 2√(L d_n) | open | **Not closed (engineer to decide).** Keeping the band can be unconservative compared with a search without a band. See C12.3. |
| C11 open item 2: partly staggered next row not grouped | open | **Closed: keep (conservative).** See C12.4. |

#### C12.2 O15: heel-joint wording (code change; no computed result changes)

**Problem.** A heel joint uses the "spliced at the joint" chord mode with a single chord member (template `t2h`). The checks use the correct load path. But the 3D note said "chord spliced at the joint … (splice plates are not drawn)", and the DXF export drew a dashed GP-SPLICE line at x = 0 even though there is no splice. The warning was already reworded in C6.3.

**Fix.** With exactly one chord member:
- the 3D note says "chord ends at the joint (single chord member)";
- the DXF writer leaves out the GP-SPLICE line, and with it the GP-SPLICE layer entry.

With two or more chord members in "spliced" mode, the note and the line are unchanged. The importer still reads a GP-SPLICE line in older heel DXFs. GP-SPLICE is information only: it gives a warning with a continuous chord and is otherwise ignored.

**Governing provision:** none (text and drawing only). **§4 statement:** no formula, factor, unit or reference changed. Results are identical (see How verified).

Where:
- `GP3D` build (3D view), member loop. Anchor: `if (spliced) notes.push(`.
- `GPDXF` `write()`, after the member loop. Anchor: `line(layer('GP-SPLICE', COLORS.SPLICE, 'DASHED'), [0, -hw], [0, hw]);`.

```diff
@@ -2132 +2132,2 @@ const GP3D = (function () {
-      if (spliced) notes.push(`${esc(m.id)}: chord spliced at the joint; drawn with a small gap at the work point (splice plates are not drawn).`);
+      if (spliced) notes.push(Pm.members.filter(q => q.role === 'chord').length === 1 ? `${esc(m.id)}: chord ends at the joint (single chord member); drawn with a small gap at the work point.`   // O15: heel joint, no splice
+        : `${esc(m.id)}: chord spliced at the joint; drawn with a small gap at the work point (splice plates are not drawn).`);
@@ -2383 +2384 @@ const GPDXF = (function () {
-    if (P.chord === 'spliced') { const ch = P.members.filter(m => m.role === 'chord'), hw = Math.max(6, ...ch.map(m => (num(m.sec.w) || 0) / 2 + 2)); line(layer('GP-SPLICE', COLORS.SPLICE, 'DASHED'), [0, -hw], [0, hw]); }
+    if (P.chord === 'spliced' && P.members.filter(m => m.role === 'chord').length >= 2) { const ch = P.members.filter(m => m.role === 'chord'), hw = Math.max(6, ...ch.map(m => (num(m.sec.w) || 0) / 2 + 2)); line(layer('GP-SPLICE', COLORS.SPLICE, 'DASHED'), [0, -hw], [0, hw]); }
```

**Check case.** Heel template (`t2h`, members L0-L1 chord and L0-U1):
- 3D note, before: "L0-L1: chord spliced at the joint; drawn with a small gap at the work point (splice plates are not drawn)."
- 3D note, after: "L0-L1: chord ends at the joint (single chord member); drawn with a small gap at the work point."
- Template DXF, before: 1835 lines, with the GP-SPLICE layer and a LINE (0, −11) to (0, 11).
- Template DXF, after: 1809 lines. The layer and the line are gone; the layer count in the table header is 10 instead of 11; the drawing extents and the note position move 2 units because the line no longer sets the bottom of the extents.
- Default model with chord = spliced (two chord members): note and DXF unchanged.

#### C12.3 C11 item 1, stagger band s_b = 2√(L d_n): evaluation (not closed)

The band limits which holes the s²/4g search (C10) may use. The justification in C10 is that a single step of more than s_b from the line costs at least one hole's deduction. That argument does not cover paths that **run along a farther row** (no stagger terms). Such a path is allowed by the engineer's confirmation of 2026-10-06 ("a path through a nearby complete row may govern"). It also does not cover a staircase of small steps.

Evaluation: the band was removed (every hole of the member searched), and every custom model of the C10/C11 suite plus 8 representative patterns was computed with and without the band. Script: `gopen/band.js`, with a patched copy in which every `band` / `bt` is set to 1e9.

- **No difference** in 9 of the 17 models: case 1, case 2, the t5 3-2-3-2 patterns, the vertical with filler, the varying-pitch import, the tapered-end patterns A and B (C12.4), a 4-3-4 stagger, an outer/inner line stagger, and patterns with a narrow first row.
- **Differences** (W_n is smaller without the band):

| Model | s_b (in) | W_n with band | W_n without band | Governing path without the band | WF capacity |
|---|---|---|---|---|---|
| symc_c3 (spliced; every member custom, one hole in five removed) L1-L2 | 9.497 | 19.600 | 18.652 | 4 holes zig-zag at s = 17.5 / 18.25 (16 in beyond the line) | 889.25 → 865.47 kip (−2.7 %) |
| symc_c3 L2-L3 | 10.305 | 23.277 | 22.652 | 4 holes at s = 13.5 / 14.25 | not governing |
| rtc_allcustom L1-L2 | 9.497 | 19.599 | 18.651 | as c3 | 889.25 → 865.43 kip |
| gp3 06_irregular L2-U2 | 9.201 | 19.778 | 19.166 | farther row | not governing |
| Pattern D: validation D; rows of 2 holes at s = 20, 23, 26, 29; a 4-hole row at s = 27.5 (t = ±1.5, ±2.75) | 7.319 | 11.392 | 9.392 | the 4-hole row at 7.5 in from the line | 528.19 → 435.80 kip (−17.5 %) |

No governing RF changed in these models.

The band therefore **can be unconservative compared with an unlimited search**. This happens when a row with more holes than the first row lies just beyond s_b. A fixed band of one pitch (the alternative named in C10 question 3) would be narrower than s_b in every case above (pitch 3 to 4 in, s_b 7.3 to 10.3 in), so it would be less conservative still.

Whether a row far from the Whitmore line should count toward the Whitmore net width at all is an engineering decision. Not counting it is the usual Whitmore practice, which deducts only holes on the line, and every result above is at least as conservative as that. **No code changed; the item stays open for the engineer.**

#### C12.4 C11 item 2, partly staggered next row: evaluation (closed, keep)

The current rule groups the far row with the next row only when no hole of the next row lies on a gage line of the far row. The alternative is to group the next row whenever any of its holes is off those gage lines. This was computed with the C11 per-hole spread origins: script `gopen/partly.js`, with a patched copy of the `offLine` test.

| Pattern | W_g current / grouped (in) | W_n current / grouped (in) | L_mid current / grouped (in) | WY / WF / WB LRFR (kip), current → grouped | Governing RF that changes |
|---|---|---|---|---|---|
| A: validation D; inner lines ±1.5 at s = 20 … 29; outer lines ±4.5 at s = 20 … 26 (tapered end) | 13.392 / 15.928 | 9.392 / 11.928 | 20.000 / 20.000 | 458.0 → 544.7 / 435.8 → 553.5 / 337.0 → 400.8 | LFR Inv 3.465 (D-WF) → 4.104 (D-FS) |
| B: default L2-U1; 4 lines (±1.75, ±5.25) at s = 26 … 38; far row s = 41 with the inner 2 holes only | 20.821 / 23.838 | 16.821 / 19.838 | 12.435 / 11.455 | 712.1 → 815.3 / 780.5 → 920.5 / 611.8 → 710.9 | LFR Inv 0.789 → 1.183 (L2-U1-WB) |
| C: as B, plus a full row at s = 39.5 (far row 1.5 in beyond it) | 20.821 / 24.704 | 16.821 / 20.704 | 12.435 / 11.232 | 712.1 → 844.9 / 780.5 → 960.7 / 611.8 → 739.1 | LFR Inv 0.789 → 1.292 |
| D (atypical, as in C12.3) | 13.392 / 14.160 | 11.392 / 10.160 | 20.000 / 20.000 | 458.0 → 484.3 / 528.2 → 471.4 / 337.0 → 356.4 | none |

**Hand check, pattern A.**
- Current: g_s = 3 (far row ±1.5 at s = 29), L = 9. W_g = 3 + 2(9)(0.57735) = 13.392 in. W_n = 13.392 − 4(1.000) = 9.392 in (4 holes on the line at s = 20).
- Grouped: the outer holes are ±4.5 at s = 26 (L = 6). W_g = 9 + 2(6)(0.57735) = 15.928 in. W_n = 15.928 − 4 = 11.928 in.
- The current W_g is smaller. It is also smaller than the envelope of all holes (15.928 in), and the tool warns that 2 holes lie outside the spread lines.

**Result.** For the representative patterns A, B and C, the current rule (not grouped) gives the smaller W_g and W_n, a longer or equal L_mid, and the lower capacities and RFs. It is the conservative choice. The current W_g is never larger than the width that envelopes every hole with 30° lines.

In the atypical pattern D, grouping gives a smaller W_n (10.160 in against 11.392 in). That comes from the band (C12.3): the wider W_g widens s_b from 7.319 to 7.526 in, which takes in the 4-hole row 7.5 in away. It does not come from the grouping rule; with grouping, W_g is still larger. This case is left with the band question.

**Decision:** keep (partly staggered next row not grouped). Closed. The warning "holes lie outside the 30° Whitmore spread lines" continues to flag these patterns.

#### C12.5 How verified

- `node --check` on all 7 inline scripts: pass.
- Engine and DXF in node, main (ab3e7be) against the branch (`gopen/par.js`, `gopen/rt2.js`). Models: the default, the validation model, all 7 DXF templates with forces, and the default with chord = spliced.
  - Every check's capacities, RFs, governing RFs, warnings and errors: identical.
  - DXF exports: identical except the heel template (C12.2).
  - The main and branch DXF of every model, imported by main and by the branch onto the same model: identical results, equal to the source; import messages identical.
- Chromium (Playwright, three.js r128 served locally), main against the branch:
  - The 3D note is as in the check case for the heel template and unchanged for the spliced default.
  - No page errors.
  - Screenshot of the heel 3D view reviewed.
- C12.3 and C12.4 are evaluations only. The patched copies are scratch files and are not part of this PR.
- **Other copies:** none.
- **Open items after C12:** O1, O2, O3, O4, O16 and C11 item 1 (stagger band) are for the engineer to decide. O8 (check the "verify" values against the printed specifications) and O13 (open the DXF in AutoCAD / MicroStation) need the engineer's own action.

## 2026-10-11 — PR: claude/gusset-no-band (PR #123: https://github.com/mlococo88/All-Structural/pull/123)

### C13. Stagger search band s_b = 2√(L d_n) removed: the s²/4g search uses every hole of the custom pattern (engineer's decision 2026-10-11; closes C11 open item 1, see C12.3)   [calculation change for custom patterns only, more conservative; every grid member computes exactly as before]

**Decision.** Engineer, 2026-10-11: "Fix whatever you recommend and merge." The recommendation (C12.3) was to remove the band.

**Problem.** The staggered-chain search (`chainDed`, C10) only used holes within the band s_b = 2√(L d_n) of the section line. The C10 reasoning covered one long step only: a step longer than s_b costs at least one hole's deduction. It did not cover a path that runs along a farther row with no stagger terms, or a staircase of small steps. In the 17-model study (C12.3), 5 members got a smaller net width without the band. The worst was Pattern D: W_n 11.392 → 9.392 in, WF 528.19 → 435.80 kip (−17.5 %). The band was therefore unconservative compared with a full search.

**Fix.** The band is removed from all three searches. They now consider every hole of the custom fastener group:
- **Whitmore net width (custom member):** the member's own holes between the Whitmore ends (any distance from the line), plus every hole on the line.
- **Block shear (custom member):** the two shear planes and the tension plane each search every hole of the member (before: only holes within s_b of the plane).
- **Partial shear planes (joint with any custom member):** the holes on the line, plus every hole of the custom members between the ends of each part of the line inside the plate.

Everything else in the search is unchanged:
- the Whitmore ends;
- monotone paths, with holes ordered along the section and consecutive holes more than 1/16 in apart;
- the fixed end points at the block-shear corners;
- the rule that a path is used only when it deducts more than the straight line.

**More or less conservative:** more conservative (or equal). The set of candidate holes can only grow, and the search keeps the path with the largest deduction, so the deduction can only grow and the net length can only shrink.

**Governing provision:** AASHTO LRFD 10th Ed. (2024) Art. 6.8.3: net width = gross width − Σ(d_h + Δ) + Σ s²/4g over each chain of holes; the chain that gives the least net width governs. Rule C10 (custom patterns) applies it to the Whitmore section (MBE 3rd Ed. 6A.6.12.6.7), the block-shear planes (6A.6.12.6.5) and the partial shear planes (6A.6.12.6.6).

**Grid members:** unchanged. A grid member never runs the search: the Whitmore search runs only when `g.custom`, block shear uses `bsCustom` only for custom members, and a partial plane runs the search only when the joint has a custom member, with only holes on the line from grid members. Checked bit-identical (see How verified).

#### C13.1 §4 callout: before / after

| Section | Before | After |
|---|---|---|
| Whitmore W_n (custom member) | candidates: holes on the line, plus the member's holes with along-position within the Whitmore ends **and** \|offset\| ≤ s_b = 2√(W_g d_n) | candidates: holes on the line, plus the member's holes with along-position within the Whitmore ends |
| Block shear, shear planes t = t_min, t_max | the member's holes with \|t − t_k\| ≤ s_b = 2√(L_k d_n), L_k = gross length of the plane | every hole of the member (except the corner hole, which is the fixed start point) |
| Block shear, tension plane s = s_in | the member's holes with s − s_in ≤ s_b = 2√(L_tg d_n) | every hole of the member (except the two corner holes, which are the fixed end points) |
| Partial shear plane, each part [t_0, t_1] of the line in the plate | holes on the line, plus custom holes with t_0 ≤ a ≤ t_1 **and** \|offset\| ≤ s_b = 2√((t_1 − t_0) max d_n) | holes on the line, plus custom holes with t_0 ≤ a ≤ t_1 |
| Calc sheet text, no path used | "no staggered path (s²/4g) through holes within X in of the line deducts more" | "no staggered path (s²/4g) through the custom holes (searched at any distance from the line) deducts more" |
| Calc sheet text, row path | "the path through the n holes of a nearby row (within X in, no stagger) governs" | "the path through the n holes of another row (no stagger) governs" |

The formula itself (net = gross − Σ w + Σ s²/4g; d_n = d_h + 1/16 in) is not changed. Also unchanged: units, factors, φ_u, U, and the 0.85 A_g cap.

#### C13.2 Check case 1: Pattern D (changes)

**Model:** the validation model (Validation tab; two 1/2 in A36 plates, F_u = 58 ksi; 7/8 in fasteners, d_h = 15/16 in, d_n = d_h + 1/16 = 1.000 in). Member D is given a custom pattern:
- rows of 2 holes at t = ±1.5 in, at s = 20, 23, 26 and 29 in;
- a 4-hole row at s = 27.5 in (t = −2.75, −1.5, +1.5, +2.75).

Whitmore section:
- The far row is s = 29 (2 holes, ±1.5). The row at 27.5 has holes on the far row's gage lines, so it is not grouped (C11). g_s = 3.000, L = 29 − 20 = 9.000.
- **W_g = 3.000 + 2(9.000) tan 30° = 13.392 in.** Section at s = 20; ends at t = ±6.696. Straight line: 2 holes, deduction 2.000 in.

**Before (band):**
- s_b = 2√(13.392 × 1.000) = **7.319 in**.
- The 4-hole row is at offset 27.5 − 20 = **7.500 in > s_b**, so it is not searched.
- The rows within the band (offsets 3 and 6) have 2 holes each, so the best deduction is 2.000 = straight. No path is used.
- **W_n = 13.392 − 2.000 = 11.392 in.**
- A_n = min(11.392 × 1.0, 0.85 × 13.392 × 1.0) = min(11.392, 11.383) = 11.383 in² (Σt = 2 × 0.5; the 0.85 A_g cap governs).
- φ_u P_nu = 0.80 × 58.0 × 11.383 × 1.00 = **528.19 kip.**

**After (no band):**
- The 4-hole row at offset 7.500 is searched: all 4 holes are between the Whitmore ends (|t| ≤ 2.75 < 6.696).
- Chain (s, t) = (27.5, −2.75) → (27.5, −1.5) → (27.5, +1.5) → (27.5, +2.75). There are no stagger terms (the holes are on one row), so deduction = 4 × 1.000 = **4.000 in > 2.000 in**, and the path is used.
- **W_n = 13.392 − 4.000 = 9.392 in.**
- A_n = min(9.392, 11.383) = 9.392 in².
- φ_u P_nu = 0.80 × 58.0 × 9.392 × 1.00 = **435.80 kip** (−17.5 %).

The calc sheet W_n row now reads: "custom holes: the path through the 4 holes of another row (no stagger) governs: Σ(d_h + Δ) = 4.000 in, more than 2.000 in on the straight line (rule C10, engineer-confirmed 2026-10-06 for the Whitmore net width)".

D-WF RF, LRFR Inv / Op / LFR Inv / Op:
- before: 4.469 / 5.793 / 4.317 / 7.206;
- after: **3.589 / 4.652 / 3.465 / 5.785**.

The governing RFs are unchanged, because D-FS governs: 2.627 / 3.405 / 3.439 / 5.741; reversal 5.353 / 6.939.

Block shear of D is unchanged (L_vn = 13.261, L_tn = 3.500 in): no path through the added holes deducts more than the paths already found.

#### C13.3 Check case 2 (C10 case 2, unchanged)

**Model:** the validation model. Member D has a custom 2-line stagger:
- line t = −1.5: holes at s = 20, 23, 26, 29;
- line t = +1.5: holes at s = 21.5, 24.5, 27.5, 30.5.

Before and after:
- W_g = 14.258 in (C11 staggered far row).
- Straight line: 1 hole, 1.000 in.
- Governing chain: (20, −1.5) → (21.5, +1.5): 2.000 − 1.500²/(4 × 3.000) = 2.000 − 0.188 = 1.813 in.
- **W_n = 12.446 in.**
- A_n = min(12.446, 0.85 × 14.258 = 12.120) = 12.120 in².
- WF = 0.80 × 58.0 × 12.120 = **562.35 kip.**
- Block shear: L_vn = 13.500, L_tn = 2.500 in.
- Governing RFs: 1.564 / 2.027 / 2.109 / 3.521 (D-FS). Reversal: 3.759 / 4.872.

All identical before and after. Every farther hole is on one of the two lines, so no path through it deducts more than 1.813 in.

#### C13.4 Every custom model whose computed result changes (17-model suite of C12.3)

Script: `nb/suite.js`, `nb/num.js` and `nb/rf.js` (scratch; engine of main 2c36d6d against the branch). Every number of the compute result was compared: W, block shear, planes, checks, RFs, governing and warnings.

| Model | Member | W_n before → after (in) | Capacity that changes | Governing RF before → after (LRFR Inv / Op; LFR Inv / Op) |
|---|---|---|---|---|
| Pattern D (validation model, D custom, as C13.2) | D | 11.392 → 9.392 | D-WF 528.19 → 435.80 kip | 2.627 / 3.405; 3.439 / 5.741 (D-FS) → **unchanged** |
| symc_c3 (default, spliced chord, every member custom, one hole in five removed, every second hole +0.75 in along) | L1-L2 | 19.600 → 18.652 | L1-L2-WF 889.25 → 865.47 kip (RF −0.154 → −0.178 LRFR Inv) | −0.632 / −0.820; −0.403 / −0.673 (L1-L2-FS) → **unchanged** |
| | L2-L3 | 23.277 → 22.652 | none: the A_n = 0.85 A_g cap (22.565 in²) still governs (L2-L3-WF 1047.01 kip) | |
| symc_c4 (as c3, continuous chord) | L1-L2, L2-L3 | 19.600 → 18.652; 23.277 → 22.652 | none (no Whitmore checks on a continuous chord) | 0.750 / 0.973 (L2-U1-FS); 1.398 / 2.334 (L2-U1-WB) → **unchanged** |
| rtc_allcustom (as c3, with +0.125 in across offsets) | L1-L2 | 19.599 → 18.651 | L1-L2-WF 889.25 → 865.43 kip | −0.632 / −0.820; −0.403 / −0.673 (L1-L2-FS) → **unchanged** |
| | L2-L3 | 23.258 → 22.654 | none: the 0.85 A_g cap still governs | |
| gp3 06_irregular (DXF import test) | L2-U2 | 19.778 → 19.166 | none: A_n = 0.85 A_g cap still governs (L2-U2-WF 834.78 kip) | 0.766 / 0.994 (L2-U2-FS); 1.403 / 2.342 (L2-U1-WB) → **unchanged** |

**No governing RF changes in any model.** No block-shear length or partial-shear-plane length changes in any model of the suite. With the band, the block-shear and partial-plane searches already reached every row that could govern in these patterns.

The other 12 custom models give identical numbers. The only change is the calc-sheet text that described the band: case 1, case 2, symc_c5, c5_uniform_32323, rtc_vert_fill, gp3 13_varying_pitch, patterns A, B, E, F, G and H.

In pattern G (narrow first rows) the deduction is the same, 4.000 in, but the reported path is now a 4-hole row 12 in from the line instead of the one 6 in away. Both rows give the same deduction; `chainDed` keeps the first chain found on a tie, and that rule is unchanged. **No grid model changes** (default, validation, default with spliced chord, and all 7 DXF templates with forces).

#### C13.5 Search time

`chainDed` is a dynamic program over the candidate holes, O(n²) per section. Times are for one full `GPR.compute` in node (mean of 5 runs, main → branch):
- largest suite model, symc_c3 (84 custom holes, at most 19 per member): 9.3 → 7.1 ms;
- stress model, all 5 members custom, 12 staggered rows × 5 lines (300 holes, 60 per member): 15.7 → 17.2 ms;
- stress model, 20 rows × 8 lines (800 holes, 160 per member): 44.3 → 38.9 ms.

The difference is within run-to-run noise. No limit on the pattern size is needed.

#### Where (anchors) and exact code

- `GPR.compute`, block shear of a custom pattern, `bsCustom`. Anchors: `const shear = (tk, ck, Lk) =>` and `const cht = chainDed(`.
- `GPR.compute`, Whitmore loop. Anchor: `// C10, custom pattern: staggered chains`.
- `GPR.compute`, text helper. Anchor: `const stagTxt = (st, wh) =>`.
- `GPR.compute`, partial shear planes. Anchor: `if (G.some(g => g.custom)) { const ded0 = LgAuto - LnAuto`.
- `methodHtml()`, Method tab. Anchors: `<li><b>Staggered holes (s²/4g` and `<li><b>Block shear:</b>`.

The objects `W.stag`, `B.cust.s1/s2/t` and `plane.stag` no longer have a `band` field. Nothing else read it except `stagTxt`. These objects are computed results and are not saved: no saved-data change (§5).

```diff
@@ -1617 +1617 @@ const GPR = (function () {
-       staggered chain (s²/4g) through the member's holes within s_b = 2√(L d_n) of the plane that deducts more; each plane on its own (conservative).
+       staggered chain (s²/4g) through any of the member's holes that deducts more (no search band, engineer 2026-10-11); each plane on its own (conservative).
@@ -1621,5 +1621,5 @@ const GPR = (function () {
-      const shear = (tk, ck, Lk) => { const on = hs.filter(h => Math.abs(h.t - tk) < h.dh / 2 - 1e-9 && h.s >= g.sIn - TOLH), K = on.length - (ck ? 0.5 : 0), band = 2 * Math.sqrt(Lk * dn);
-        const ch = chainDed(hs.filter(h => h !== ck && Math.abs(h.t - tk) <= band + 1e-9).map(h => ({ a: h.s - g.sIn, c: h.t - tk, w: dn, h })), { a: ck ? ck.s - g.sIn : 0, c: ck ? ck.t - tk : 0, w: ck ? dn / 2 : 0 }, null);
-        return { n: on.length, K, straight: K * dn, band, ...ch, used: ch.v > K * dn + 1e-9 }; };
-      const Ltg = g.tmax - g.tmin, on = hs.filter(h => Math.abs(h.s - g.sIn) < h.dh / 2 - 1e-9 && h.t >= g.tmin - TOLH && h.t <= g.tmax + TOLH), Kt = on.reduce((s, h) => s + (h === c1 || h === c2 ? 0.5 : 1), 0), bt = 2 * Math.sqrt(Ltg * dn);
-      const cht = chainDed(hs.filter(h => h !== c1 && h !== c2 && h.s - g.sIn <= bt + 1e-9).map(h => ({ a: h.t, c: h.s - g.sIn, w: dn, h })),
+      const shear = (tk, ck, Lk) => { const on = hs.filter(h => Math.abs(h.t - tk) < h.dh / 2 - 1e-9 && h.s >= g.sIn - TOLH), K = on.length - (ck ? 0.5 : 0);
+        const ch = chainDed(hs.filter(h => h !== ck).map(h => ({ a: h.s - g.sIn, c: h.t - tk, w: dn, h })), { a: ck ? ck.s - g.sIn : 0, c: ck ? ck.t - tk : 0, w: ck ? dn / 2 : 0 }, null);
+        return { n: on.length, K, straight: K * dn, ...ch, used: ch.v > K * dn + 1e-9 }; };
+      const Ltg = g.tmax - g.tmin, on = hs.filter(h => Math.abs(h.s - g.sIn) < h.dh / 2 - 1e-9 && h.t >= g.tmin - TOLH && h.t <= g.tmax + TOLH), Kt = on.reduce((s, h) => s + (h === c1 || h === c2 ? 0.5 : 1), 0);
+      const cht = chainDed(hs.filter(h => h !== c1 && h !== c2).map(h => ({ a: h.t, c: h.s - g.sIn, w: dn, h })),
@@ -1627 +1627 @@ const GPR = (function () {
-      const s1 = shear(g.tmin, c1, L1), s2 = shear(g.tmax, c2, L2), t = { n: on.length, K: Kt, straight: Kt * dn, band: bt, ...cht, used: cht.v > Kt * dn + 1e-9 };
+      const s1 = shear(g.tmin, c1, L1), s2 = shear(g.tmax, c2, L2), t = { n: on.length, K: Kt, straight: Kt * dn, ...cht, used: cht.v > Kt * dn + 1e-9 };
@@ -1643,5 +1643,5 @@ const GPR = (function () {
-        // C10, custom pattern: staggered chains (s²/4g) through the member's own holes within the band s_b = 2√(W_g d_n) beyond the Whitmore line and
-        // within its ends, and the holes on the line; the larger deduction governs (a grid's own holes cannot give a larger one: no change for grids)
-        if (g.custom) { const ded0 = W.WgAuto - W.WnAuto, band = 2 * Math.sqrt(Math.max(0, W.WgAuto) * g.dn), loc = h => ({ a: dot(sub([h.x, h.y], c), g.v), c: dot(sub([h.x, h.y], c), g.u), w: h.dn, h });
-          const cand = [...new Set([...W.cross, ...g.holes.filter(h => { const q = loc(h); return q.a >= tA - 1e-9 && q.a <= tB + 1e-9 && Math.abs(q.c) <= band + 1e-9; })])];
-          const ch = chainDed(cand.map(loc), null, null); W.stag = { band, straight: ded0, ...ch, used: ch.v > ded0 + 1e-9 }; if (W.stag.used) W.WnAuto = W.WgAuto - ch.v; }
+        // C10, custom pattern: staggered chains (s²/4g) through the member's own holes within the Whitmore ends (any distance from the line, no search
+        // band: engineer 2026-10-11), and the holes on the line; the larger deduction governs (a grid's own holes cannot give a larger one: no change for grids)
+        if (g.custom) { const ded0 = W.WgAuto - W.WnAuto, loc = h => ({ a: dot(sub([h.x, h.y], c), g.v), c: dot(sub([h.x, h.y], c), g.u), w: h.dn, h });
+          const cand = [...new Set([...W.cross, ...g.holes.filter(h => { const q = loc(h); return q.a >= tA - 1e-9 && q.a <= tB + 1e-9; })])];
+          const ch = chainDed(cand.map(loc), null, null); W.stag = { straight: ded0, ...ch, used: ch.v > ded0 + 1e-9 }; if (W.stag.used) W.WnAuto = W.WgAuto - ch.v; }
@@ -1697,2 +1697,2 @@ const GPR = (function () {
-    /* C10: text for a staggered (s²/4g) net-section deduction of a custom pattern; st = { v, straight, chain, terms, band, used } */
-    const stagTxt = (st, wh) => { if (!st) return ''; if (!st.used) return `; custom holes: no staggered path (s²/4g) through holes within ${f3(st.band)} in of the line deducts more (rule C10, verify)`;
+    /* C10: text for a staggered (s²/4g) net-section deduction of a custom pattern; st = { v, straight, chain, terms, used } */
+    const stagTxt = (st, wh) => { if (!st) return ''; if (!st.used) return `; custom holes: no staggered path (s²/4g) through the custom holes (searched at any distance from the line) deducts more (rule C10, verify)`;
@@ -1701 +1701 @@ const GPR = (function () {
-        : `; custom holes: the path through the ${nh} holes of a nearby row (within ${f3(st.band)} in, no stagger) governs: Σ(d<sub>h</sub> + Δ) = ${f3(st.v)} in, more than ${f3(st.straight)} in on the straight line (rule C10${wh ? ', engineer-confirmed 2026-10-06 for the Whitmore net width' : ', verify'})`; };
+        : `; custom holes: the path through the ${nh} holes of another row (no stagger) governs: Σ(d<sub>h</sub> + Δ) = ${f3(st.v)} in, more than ${f3(st.straight)} in on the straight line (rule C10${wh ? ', engineer-confirmed 2026-10-06 for the Whitmore net width' : ', verify'})`; };
@@ -1784,4 +1784,4 @@ const GPR = (function () {
-      // holes of custom patterns within s_b = 2√(L d_n) of it; the larger deduction governs (no change when every member is a grid)
-      if (G.some(g => g.custom)) { const ded0 = LgAuto - LnAuto, dnx = Math.max(...holes.map(h => h.dn)), loc = h => ({ a: dot(sub([h.x, h.y], a), e), c: crs(e, sub([h.x, h.y], a)), w: h.dn, h }); let v = 0, bmax = 0; const terms = [], chain = [];
-        segs.forEach(([A, B], k) => { const band = 2 * Math.sqrt((iv[k][1] - iv[k][0]) * dnx); bmax = Math.max(bmax, band);
-          const ch = chainDed(holes.filter(h => { const q = loc(h); return distSeg([h.x, h.y], A, B) < h.dh / 2 - 1e-9 || (G[h.m].custom && q.a >= iv[k][0] - 1e-9 && q.a <= iv[k][1] + 1e-9 && Math.abs(q.c) <= band + 1e-9); }).map(loc), null, null);
+      // holes of custom patterns at any distance from it (no search band, engineer 2026-10-11); the larger deduction governs (no change when every member is a grid)
+      if (G.some(g => g.custom)) { const ded0 = LgAuto - LnAuto, loc = h => ({ a: dot(sub([h.x, h.y], a), e), c: crs(e, sub([h.x, h.y], a)), w: h.dn, h }); let v = 0; const terms = [], chain = [];
+        segs.forEach(([A, B], k) => {
+          const ch = chainDed(holes.filter(h => { const q = loc(h); return distSeg([h.x, h.y], A, B) < h.dh / 2 - 1e-9 || (G[h.m].custom && q.a >= iv[k][0] - 1e-9 && q.a <= iv[k][1] + 1e-9); }).map(loc), null, null);
@@ -1789 +1789 @@ const GPR = (function () {
-        stag = { band: bmax, straight: ded0, v, terms, chain, used: v > ded0 + 1e-9 }; if (stag.used) LnAuto = LgAuto - v; }
+        stag = { straight: ded0, v, terms, chain, used: v > ded0 + 1e-9 }; if (stag.used) LnAuto = LgAuto - v; }
@@ -3265,2 +3265,2 @@ function methodHtml() { return `<div class="man-part active">
-  <li><b>Staggered holes (s²/4g, LRFD 10th Ed. 6.8.3):</b> on every net section of a custom pattern, the net length is the gross length minus Σ(d<sub>h</sub> + Δ) plus Σ s²/4g over consecutive holes of a path (s = offset of two consecutive holes perpendicular to the section line, g = their spacing along it). The tool searches the straight line and every zig-zag path, through holes ordered along the section, within the band s<sub>b</sub> = 2√(L d<sub>n</sub>) of the line (L = gross length of the section, d<sub>n</sub> = d<sub>h</sub> + Δ; a step of more than s<sub>b</sub> costs at least d<sub>n</sub>), and uses the path that deducts the most. A path may run through the holes of a nearby row without touching the line itself, so the net width is not taken larger than at a row within the band (for the Whitmore net width: engineer-confirmed 2026-10-06). The band s<sub>b</sub> itself is still to be confirmed (verify). Whitmore: the member's own holes within the Whitmore ends, plus every hole on the line. Partial shear planes: the holes on the line plus the holes of custom members within the band. Each net length is minimized on its own (conservative).</li>
-  <li><b>Block shear:</b> tension plane across the row nearest the WP between the outer holes of the whole pattern (across); shear planes along those two outer lines from that row to the plate edge. Net lengths deduct the member's holes on each plane (centre within d<sub>h</sub>/2; a hole at a corner, where the planes meet, counts half), or a staggered path within the band if it deducts more. If there is no hole at a corner, the rectangle is still used and a warning is given; stepped block shapes are not searched (engineer's decision 2026-10-06).</li>
+  <li><b>Staggered holes (s²/4g, LRFD 10th Ed. 6.8.3):</b> on every net section of a custom pattern, the net length is the gross length minus Σ(d<sub>h</sub> + Δ) plus Σ s²/4g over consecutive holes of a path (s = offset of two consecutive holes perpendicular to the section line, g = their spacing along it). The tool searches the straight line and every zig-zag path, through holes ordered along the section, at any distance from the line (no search band; engineer's decision 2026-10-11), and uses the path that deducts the most. A path may run through the holes of another row without touching the line itself, so the net width is never taken larger than at any row of the pattern (for the Whitmore net width: engineer-confirmed 2026-10-06). Whitmore: the member's own holes within the Whitmore ends, plus every hole on the line. Partial shear planes: the holes on the line plus every hole of the custom members within the ends of the plane. Each net length is minimized on its own (conservative).</li>
+  <li><b>Block shear:</b> tension plane across the row nearest the WP between the outer holes of the whole pattern (across); shear planes along those two outer lines from that row to the plate edge. Net lengths deduct the member's holes on each plane (centre within d<sub>h</sub>/2; a hole at a corner, where the planes meet, counts half), or a staggered path through any of the member's holes if it deducts more. If there is no hole at a corner, the rectangle is still used and a warning is given; stepped block shapes are not searched (engineer's decision 2026-10-06).</li>
```

#### How verified (C13)

- `node --check` on all 7 inline scripts: pass.
- **Engine in node, main (2c36d6d) against the branch.** Models: the 17 custom models of C12.3, and the grid models (default, validation, default with spliced chord, all 7 DXF templates with forces).
  - Grid models: the full compute result is identical (every number and string, including checks, RFs, governing RFs, warnings and errors).
  - Custom models: the numbers change only as listed in C13.4. Text changes only in the band wording.
- Search time: C13.5.
- **Chromium (Playwright, three.js r128 served locally), main against the branch.** Every model above was loaded into the page. The text of the Summary, Checks, Rating, Report, Method and Validation tabs, and the autosave, were compared.
  - Grid models: identical except the Method tab (the new wording).
  - Custom models: the Checks and Report text and the Rating rows changed only as in C13.4.
  - Saved project data: identical. The only autosave difference was `ui.otab`, the last report/method tab clicked, which depends on when the debounced autosave ran.
  - No page or console errors.
- **Other copies:** none.
- **Open items:** C11 item 1 (stagger band) is closed by this entry. Text only: when two rows tie, the calc sheet may name the farther row (pattern G). The deduction is the same.

## 2026-10-12 — PR: claude/gusset-missing-checks (PR #130: https://github.com/mlococo88/All-Structural/pull/130)

Engineer's instruction 2026-10-12: "continue making updates and fixes ... use your best judgment ... note anything that absolutely needs my input". Items O1, O2, O3, O4 and O16 of C12.1 are done here, one entry per item (C14 to C18).

**The reference documents were again not available.** The printed MBE 3rd Ed., LRFD 10th Ed., Std. Spec. 17th Ed., FHWA-IF-09-014 and NCHRP W-197 could not be opened from this session; the publishers' sites were blocked. Article and equation numbers marked "verify" are as recalled or as quoted in secondary sources (an AASHTOWare BrDR gusset tutorial, an FHWA tech brief and the NCHRP W-197 Appendix J summary). Every new coefficient is an editable code parameter with a "verify" and "least certain" flag.

Two kinds of new checks:
- **Rating checks** (they get an RF and can govern): the chord splice checks SPL-C, SPL-TY, SPL-TF (C14), LRFR only.
- **Advisory checks** (amber, with a ratio, never in the governing RF): combined actions on a plane (C14.4 and C18), free-edge slenderness (C16) and eccentric fastener groups (C17). They are listed under "Advisory checks" on the Checks tab, in the Summary and in the report.

**Every grid and custom model keeps identical results for every existing check**, and no model's governing RF changes (C14.6). The new SPL checks do not govern in any model of the suite.

New code parameters (Code parameters tab):

| Key | Method | Parameter | Default | Unit | Reference | Flag |
|---|---|---|---|---|---|---|
| `phiCS` | LRFR | Chord splice in compression (gusset and splice plates at the splice line) | 0.85 |  | MBE 3rd Ed. Table 6A.6.12.6.2-1, 6A.6.12.6.9 (verify); NCHRP W-197 | verify — **least certain** |
| `Ksp` | LRFR | Effective length factor, chord splice in compression | 0.65 |  | MBE 3rd Ed. 6A.6.12.6.9 (verify); judgment (LRFD C4.6.2.5) | verify — **least certain** |
| `spKLr` | LRFR | Chord splice: K l/r at or below which F_cr = F_y | 25 |  | MBE 3rd Ed. Eq. 6A.6.12.6.9-2 (verify) | verify — **least certain** |
| `edgeC` | Both | Free-edge slenderness coefficient on √(E/F_y) (advisory) | 2.06 |  | AASHTO Std. Spec. 17th Ed. 10.16.11 (verify); FHWA-IF-09-014; former LRFD 6.14.2.8 | verify — **least certain** |
| `eccTol` | Both | Eccentric fastener group tolerance (advisory) | 0.25 | in | Judgment | verify — **least certain** |
| `eccPct` | Both | Eccentric fastener group tolerance, % of the across spread of the outer holes (advisory) | 5 | % | Judgment | verify — **least certain** |

Saved data (CLAUDE.md §5): one new optional field, `splice` in the project data (`{ plates: [{ n, orient, w, t, Fy, Fu, y, nh }] }`). It sits inside the existing `gussetRating.autosave.v1` / `gussetRating.projects.v1` / exported project data, so no new storage key is used. It is written only when the user adds a splice plate and is deleted with the last one. A project without it computes as before (no splice plates: gusset plates only). Older copies of the tool ignore the field. No key, field or format changed; the project file version is unchanged.

### C14. Chord splice at the joint (closes O1)   [calculation change: new LRFR rating checks SPL-C, SPL-TY, SPL-TF where the chord is "spliced at the joint" with two or more chord members; advisory combined check on the splice line; no existing check changes]

#### C14.1 What the provision requires (as implemented; MBE 3rd Ed. 6A.6.12.6.9, verify)

Secondary sources on MBE 6A.6.12.6.9 (the AASHTOWare BrDR truss gusset tutorial, the FHWA tech brief on FHWA-HRT-14-063 and the NCHRP W-197 Appendix J summary) agree on these points:
- the splice is checked on a section of **every plate crossing the splice plane**: gusset plates and splice plates, gross area A_g and gross section modulus S_g;
- the gusset and splice plates act as **one section under axial force plus the bending from the eccentric chord force**, and the modulus is taken at the edge with the larger combined stress;
- the slenderness uses **l = centre-to-centre distance between the first lines of fasteners in the adjoining chords**, and **F_cr = F_y when the slenderness ratio is less than 25** (Eq. 6A.6.12.6.9-2);
- the chord-splice resistance factor is reported as **0.85**;
- the commentary says the Whitmore buckling check is not applied to the members of a compression chord splice.

Not confirmed (marked verify, engineer to check against the printed MBE): the form of Eq. 6A.6.12.6.9-1, the K for the slenderness ratio, the column curve above 25, and the tension provisions.

#### C14.2 Rule (as implemented)

- **Where:** chord mode "spliced at the joint" with two or more chord members (a heel joint, one chord member, is not a splice and gets no SPL check). The splice line runs through the WP perpendicular to the right-hand chord (the chord member whose angle is nearest 0°). With more than two chord members, or chords not collinear, a warning says which members and line are used.
- **Section** = strips along the splice line:
  - gusset plates: each part of the line inside the plate outline, width Σt (after section loss);
  - optional splice plates (new inputs, Plates tab, "Chord splice plates"): number n, width b, thickness t, F_y, F_u, offset y of the centroid from the chord work line (perpendicular to the chord), holes across one plate at the first fastener line n_h, and how it lies:
    - flange plate (across the gusset plane): strip of length t centred at y, width n b;
    - web plate (in the gusset plane): strip of length b centred at y, width n t.
  - **Default: no splice plates, so only the gusset plates are counted. This is conservative wherever splice plates exist** (they only add area). The warning for a spliced chord says so.
- **Demand:** free body of the members whose fastener centroid lies on the right-hand side of the splice line: N = Σ F_i (u_i · u_chord), tension +. Every member force acts along its work line through the WP, so N acts on the chord work line, at e = |ȳ| from the centroid ȳ of the section. A member whose holes straddle the line is assigned by its centroid (warning).
- **SPL-C, compression (LRFR), rated when the live load N is compression:**
  φ_cs P_n = φ_cs F_cr (1/A_g + e/S_g)⁻¹. That is, P/A_g + P e/S_g = F_cr at the extreme fibre on the side of the eccentricity, S_g = I/c to that fibre.
  - K_sp l/r ≤ 25: F_cr = F_y, the lowest F_y of the plates.
  - K_sp l/r > 25: F_cr from LRFD 10th Ed. 6.9.4.1.1 (0.658^(F_y/F_e) F_y, or 0.877 F_e when F_e/F_y < 0.44), F_e = π²E/(K_sp l/r)².
  - l = s_in(left chord) + s_in(right chord); r = t_min/√12, with t_min the thinnest plate crossing the line (conservative). φ_cs = 0.85, K_sp = 0.65.
- **SPL-TY, tension yielding (LRFR):** φ_y Σ F_y A_g over the plates crossing the splice line (φ_y = `phiY`).
- **SPL-TF, tension fracture (LRFR):** φ_u U Σ F_u A_n on the line through the first fastener row of each chord, perpendicular to the chord; the lower of the two lines governs.
  - Gusset: (L_g − Σ(d_h + Δ)) Σt, for the holes of any member on that line (straight line; for a custom chord pattern no s²/4g search here, flagged "custom holes: verify").
  - Splice plate: n (b − n_h (d_h + Δ)) t, with the larger d_h + Δ of the two chords.
  - Each element is limited to A_n ≤ 0.85 A_g when the `capAnOn` switch is on (LRFD 6.13.5.2 applies to splice plates and gussets).
  - Eccentricity is not included in tension. The brief asked for gross and net sections only, and the advisory combined check C14.4 shows the bending.
- **LFR:** no new check. FHWA-IF-09-014 rates a chord splice through the Whitmore checks of the chord members, which the tool already makes in spliced mode. The SPL checks are marked "not applicable" in LFR rating cases.
- **Whitmore checks of the chord members are kept** in spliced mode, LRFR included. The MBE commentary (as quoted) says the Whitmore buckling check is not applied to a compression chord splice. Keeping it is conservative and changes no current result. **Needs engineer:** remove it for LRFR?

#### C14.3 §4 callout: before / after

- **Before:** with the chord spliced at the joint, each chord member was checked only like a web member through the gusset plates (FS, BR, WY, WF, WB, BS). Splice plates were ignored, and the warning said "The chord splice check is not in Phase 1."
- **After:** the same checks, plus SPL-C, SPL-TY and SPL-TF (LRFR) with the equations above. Code parameters `phiCS`, `Ksp`, `spKLr` are new. Optional splice plates are new.
- **Governing provision:** AASHTO MBE 3rd Ed. (with interims) 6A.6.12.6.9 and Eq. 6A.6.12.6.9-1, -2 (verify); MBE Table 6A.6.12.6.2-1 (φ_cs, verify); NCHRP Web-Only Document 197; AASHTO LRFD 10th Ed. 6.8.2.1, 6.8.3, 6.9.4.1.1, 6.13.5.2.
- **Direction:** new limit states, so ratings can only go down or stay the same. No existing check changed.

#### C14.4 Advisory: combined shear, normal force and moment on a plane (O1, second part)

- **Planes:** every partial shear plane and the chord splice line.
- **Forces:** N (normal, tension + = the loaded side pulled away), V (along the plane) and M about the centroid of the gross plane. They come from the same members as the plane's shear demand (the splice line: the free body above). Every force acts through the WP.
- **Interaction:** M/M_r + (N/N_r)² + (V/V_r)⁴ ≤ 1. Source: the plate interaction of Astaneh-Asl (1998, Steel TIPS, "Seismic behavior and design of gusset plates"), the combined check discussed in NCHRP W-197. It is not an MBE rating limit, so it is advisory (verify).
  - M_r = φ_y F_y Z, with Z the plastic modulus of the gross plane (neutral axis at equal yield force each side);
  - N_r = φ_y F_y A_g (Σ over the plates);
  - V_r = the plane's shear resistance: the lower of φ_vy 0.58 F_y A_g Ω and φ_vu 0.58 F_u A_vn (MBE 6A.6.12.6.6). On the splice line, V_r comes from the gusset and web plates and has no holes.
- **Demand:** factored at RF = 1 for each rating case, as in the rating (dead load against the live load takes the minimum factors). LRFR resistances are multiplied by φ_c φ_s. The ratio shown is the largest over the active rating cases.

#### C14.5 Check cases (hand)

**Case 1, compression splice, gusset plates only.** Validation model with chord = spliced; forces CL (180°) and CR (0°): DC −200, DW −20, HL-93 −100 kip each; D: zero.
- Splice line x = 0: the plate runs from y = −8 to y = 12 (the top edge from (−4, 8) to (15.567, 27.567) has slope 1). L = 20 in.
- A_g = 20(2 × 0.5) = 20.000 in²; ȳ = 2.000 in; I = 1.0(20)³/12 = 666.667 in⁴.
- e = 2.000 in; c = 2 − (−8) = 10.000 in; S_g = 66.667 in³.
- 1/A_g + e/S_g = 0.05 + 0.03 = 0.0800 in⁻².
- l = 1.5 + 1.5 = 3 in; r = 0.5/√12 = 0.14434 in; K_sp l/r = 0.65(3)/0.14434 = 13.51 ≤ 25, so F_cr = 36 ksi.
- φ_cs P_n = 0.85(36)/0.0800 = **382.50 kip** (tool 382.50).
- N (free body: CR) = −200 / −20 / −100.
- RF LRFR Inventory = (382.50 − 1.25(200) − 1.50(20))/(1.75(100)) = 102.50/175 = **0.586** (tool 0.586). This RF does not govern: CL-FS 0.313 does. Before: no SPL check; governing 0.313 CL-FS, unchanged.

**Case 2, as case 1 with splice plates: two web plates 8 × 3/8 in, F_y 36, at y = −2.5 in, 2 holes across.**
- Strip [−6.5, 1.5], width 0.75; A_sp = 6.000 in²; A_g = 26.000 in².
- ȳ = (20(2) + 6(−2.5))/26 = 0.96154 in.
- I = 666.667 + 20(1.03846)² + 0.75(8)³/12 + 6(3.46154)² = 666.667 + 21.568 + 32.000 + 71.893 = 792.128 in⁴.
- c = 0.96154 + 8 = 8.96154 in; S_g = 88.392 in³; e = 0.96154 in.
- 1/A_g + e/S_g = 0.038462 + 0.010878 = 0.049340.
- t_min = 0.375 in, r = 0.10825 in; K_sp l/r = 18.01 ≤ 25, so F_cr = 36 ksi.
- φ_cs P_n = 0.85(36)/0.049340 = **620.19 kip** (tool 620.19).
- RF = (620.19 − 250 − 30)/175 = **1.944** (tool 1.944).
- SPL-TY: 0.95(36)(26.000) = **889.20 kip** (tool 889.20).
- SPL-TF, line at x = +1.5 (first row of CR): plate from y = −8 to 13.5, L_g = 21.5; 2 CR holes; d_h + Δ = 1.0.
  - Gusset: A_n0 = 19.5(1.0) = 19.500, capped at 0.85(21.5) = 18.275 in².
  - Splice: A_n = 2(8 − 2 × 1.0)(0.375) = 4.500 ≤ 0.85(6) = 5.1.
  - U Σ F_u A_n = 58(18.275 + 4.500) = 1320.95 kip.
- SPL-TF, line at x = −1.5 (CL): L_g = 18.5 (top edge at y = 10.5); gusset A_n = min(16.5, 15.725) = 15.725 in².
  - U Σ F_u A_n = 58(15.725 + 4.5) = **1173.05 kip, governs**; φ_u = 0.80 gives **938.44 kip** (tool 938.44).

**Case 3, advisory combined check, default model SP1 (horizontal plane y = 6, x = −24 to 24, L_g = 48 in), LFR Inventory HS20.**
- V_DC = 150 cos 50° × 2 = 192.836, V_DW = 30.854, V_HS20 = 147.841 kip.
- N_DC = 40 (vertical; the two diagonals' normal components cancel), N_DW = 6, N_HS20 = 40 kip.
- M = 6V about (0, 6): 1157.0 / 185.1 / 887.0 kip-in.
- Factored: V = 1.3(223.690) + 2.17(147.841) = 611.61 kip; N = 1.3(46) + 2.17(40) = 146.60 kip; M = 3669.7 kip-in.
- V_r = min(1.0(0.58)(36)(48)(1.0)(0.74) = 741.66, 0.8(0.58)(58)(36)(1.0) = 968.83) = 741.66 kip.
- N_r = 0.95(36)(48) = 1641.6 kip.
- M_r = 0.95(36)(48²/4) = 19699.2 kip-in.
- O16: (611.61/741.66)² + (146.60/1641.6)² = 0.680 + 0.008 = **0.688** (tool 0.688).
- O1: 3669.7/19699.2 + 0.0893² + 0.8247⁴ = 0.186 + 0.008 + 0.463 = **0.657** (tool 0.657).

#### C14.6 Every model whose results change

Suite: the 17-model custom suite of C12.3/C13; the grid models (default, validation, default with chord = spliced, all 7 DXF templates with forces); the t5, t4d, t4v, t3 templates and the validation model with chord = spliced. 37 models in all.
- **Existing checks:** identical capacities and RFs in all 37 models.
- **Governing RF:** no change in any model.
- **New SPL checks** appear only in the spliced models:

| Model | SPL-C C (kip) | SPL-TY C | SPL-TF C | Lowest SPL RF (LRFR) | Governing RF (unchanged) |
|---|---|---|---|---|---|
| default, chord = spliced (also symc_c3, rtc_allcustom) | 502.0 | 1594.6 | 1838.9 | SPL-TY 0.861 Inv. | −0.519 L1-L2-FS |
| t5 / t4d / t4v templates, spliced | 502.0 | 1594.6 | 1838.9 | 5.916 | unchanged |
| t3 template, spliced | 467.6 | 1402.2 | 1617.0 | 9.101 | unchanged |
| validation, spliced | 382.5 | 684.0 | 729.6 | 4.154 (SPL-C reversal 6.457) | unchanged |

The spliced default is not a realistic splice: the chord carries 700 kip through 24 rivets with no splice plates, so FS already governs at −0.519.

#### C14.7 Needs the engineer

1. Confirm MBE 3rd Ed. 6A.6.12.6.9: Eq. 6A.6.12.6.9-1 (the form φ_cs F_cr (1/A_g + e/S_g)⁻¹), the slenderness ratio and its K, the limit 25, the column curve above it, φ_cs = 0.85, and the tension requirements (eccentricity in tension or not).
2. Whether to drop the Whitmore buckling check of the chord members for a compression chord splice (LRFR), as the MBE commentary is reported to say.
3. Whether the splice demand should be the free-body force (as implemented) or the larger chord member force. With a web member delivering force across the line, the two differ.

### C15. Whitmore section crossing an adjacent member (closes O2)   [no calculation change; warning text]

**Guidance found.** The NCHRP 12-84 research behind MBE 3rd Ed. 6A.6.12.6 truncates the Whitmore section only at the plate's free edges and at planes of symmetry. Otherwise the full Whitmore section is used, "regardless of the intersections with adjacent fastener lines or adjacent members' Whitmore sections". Source: the SSRC 2013 paper "Analytical assessment of the strength of steel truss bridge gusset plates" (NCHRP 12-84); NCHRP W-197; MBE 6A.6.12.6.7 / 6A.6.12.6.8 and Fig. 6A.6.12.6.8-1, verify.

The tool already does exactly this: it clips at the plate outline and uses the full section across adjacent members. It counts only the gusset plate, never the adjacent member's area.

**Decision:** keep today's behaviour and close O2. The warning stays as an information note and now explains the rule.

- **Before:** "Member X: the Whitmore section crosses the outline of Y. It is clipped at the plate edges only, not at adjacent members (verify; MBE 6A.6.12.6.8)."
- **After:** "Member X: the Whitmore section crosses the outline of Y. It is clipped at the plate edges only. Where it crosses an adjacent member or that member's fastener lines, the full section is used, as in the NCHRP 12-84 research behind MBE 3rd Ed. 6A.6.12.6 (NCHRP W-197; MBE 6A.6.12.6.7 and 6A.6.12.6.8, verify; fix log C15). Only the gusset plate area is counted, never the adjacent member's own area. Information only."
- **§4 statement:** no formula, factor or result changed. The Method tab and the "Not included" list are reworded.
- **Check case:** default with chord = spliced, members L1-L2 and L2-L3: the warning text changes as above; W_g, W_n and every RF are identical.
- **Needs the engineer:** confirm against the printed MBE text. If the MBE requires clipping at an adjacent member that is not connected to that part of the plate, this becomes a calculation change (more conservative).

### C16. Free-edge slenderness, advisory (closes O3)   [advisory only; no rating change]

- **Check:** L_g/t ≤ 2.06 √(E/F_y) for every free edge.
  - t = the thinnest plate after section loss (conservative).
  - Code parameter `edgeC` = 2.06.
  - Source: AASHTO Std. Spec. 17th Ed. 10.16.11, written there as 11,000/√F_y (psi), the same value; FHWA-IF-09-014; former LRFD 6.14.2.8. Verify.
- **Not a rating limit:** MBE 3rd Ed. 6A.6.12.6 and NCHRP W-197 (NCHRP 12-84) did not adopt it. Plate stability in rating is covered by the Whitmore buckling check with L_mid. It is therefore an ADVISORY line.
- **Free edges from the plate outline:** the outline is split where it is beside a member.
  - Beside a member = inside the member outline (width in the plate plane, from the member end outward; the drawing input) or inside the strip of its fastener field (outer holes across, from the row nearest the WP outward).
  - Every other run of the outline is a free edge, with L_g measured along the outline, corners included (conservative).
  - The table gives both ends and the neighbouring members. Free edges over the limit are drawn wide amber on the drawing.
- **Check case (default model, free edge E1 from L2-L3 to L2-U3):**
  - It starts at (24, 9) and runs along the edge to (33.25, 28.25), length √(9.25² + 19.25²) = 21.357 in.
  - It then turns the corner along the end edge to the L2-U3 member outline (t = −7 in). The corner is at t = −7.312, so that part is 0.312 in long.
  - L_g = 21.669 in.
  - Limit: 2.06 √(29000/36)(0.5) = 2.06(28.382)(0.5) = 29.234 in.
  - Ratio = 21.669/29.234 = **0.741** (tool 0.741).
- **Models over the limit (ratio > 1):** validation (D to CL, 30.16 in, 1.032), t4d template (top edge, 44.72 in, 1.530), t4v/t4u (35.79 in, 1.224), t3 (two edges of 31.93 in, 1.092), heel t2h (64.37 in, 2.202), and the custom models based on the validation model (pA, pD; 1.032).

### C17. Eccentric fastener groups, advisory; unequal plates (closes O4)   [advisory only; no rating change]

**Part 1, eccentric groups (ADVISORY):**
- e = offset of the centroid of a member's holes from its work line.
- A note is given when |e| > max(`eccTol` 0.25 in, `eccPct` 5 % × the across spread of the outer holes). The larger of the two is used to avoid notes on tolerance-level offsets.
- The note reports M = F e for each load and the largest factored M over the rating cases.
- The checks keep equal sharing of the fasteners. LRFD 10th Ed. 6.13.1 calls for eccentricity to be considered in connection design (verify), but MBE 6A.6.12.6 rates fastener groups without it.
- **Check case:** validation model, chord CL: holes at t = 0 and 5 in (offset 2.5, gage 5), so e = 2.500 in.
  - Tolerance = max(0.25, 0.05 × 5) = 0.250 in.
  - M_DC = 70(2.5) = 175 kip-in.
  - LRFR Inventory: 1.25(70) + 1.50(10) + 1.75(80) = 242.5 kip, M = **606.25 kip-in** (tool 606.25).
- **Flagged models:** validation and the custom models based on it (CL e = +2.5, CR e = −2.5); rtc_vert_fill (L2-U2, e = −0.463 in).

**Part 2, plates of different thickness: closed, no change.** Every plate resistance (bearing, Whitmore yield, fracture and buckling, block shear, shear planes) is computed for each plate with its own thickness after loss and summed. Fastener shear counts planes per plate. A summed resistance is the same as sharing the force in proportion to each plate's resistance: each plate's demand/capacity ratio equals the total ratio. That is the rational and usual assumption, so nothing was changed. The Method tab now says this.
- **Check case:** validation model with plate 2 reduced by 0.125 in: WY = 0.95(36)(15.392)(0.5 + 0.375) = 460.61 kip (tool 460.61) = 263.20 + 197.40 kip per plate. Under proportional sharing each plate carries 57.1 % and 42.9 % of the force, so the ratio is the same for both.

### C18. Heel joint SP1 and any plane with a normal force: shear plus normal, advisory (closes O16)   [advisory only; no rating change]

- **Check:** (V/V_r)² + (N/N_r)² ≤ 1 on every partial shear plane that carries a normal force, heel joints included. The splice line also gets it (C14.4).
  - V_r = the plane's shear resistance (MBE 3rd Ed. 6A.6.12.6.6: the lower of shear yielding with Ω and shear fracture).
  - N_r = φ_y F_y A_g of the plane.
  - Source: the circular shear-plus-normal plate interaction used by Thornton and in AISC practice for gusset sections (verify). Not an MBE rating limit, so ADVISORY. It is shown beside the O1 interaction of C14.4.
- **Check case (heel template t2h with the suite forces: L0-U1 at 50°, DC 57, DW 6, HL-93 83 kip; SP1 at y = 6, x = −6 to 24, L_g = 30 in, L_n = 24 in), LRFR Inventory:**
  - N = 1.25(43.665) + 1.50(4.596) + 1.75(63.582) = 172.74 kip, with N_DC = 57 sin 50° = 43.665.
  - V = 1.25(36.639) + 1.50(3.857) + 1.75(53.351) = 144.95 kip.
  - V_r = min(1.0(0.58)(36)(30)(0.88) = 551.23, 0.8(0.58)(58)(24) = 645.89) = 551.23 kip.
  - N_r = 0.95(36)(30) = 1026.0 kip.
  - (144.95/551.23)² + (172.74/1026.0)² = 0.0691 + 0.0283 = **0.097** (tool 0.097).
  - LFR Inventory: **0.143** (governs the advisory).
  - The shear-only check SP1-Y is unchanged.
- **Shown at:** every model's automatic plane(s) (the members above carry a normal component), largest ratio 0.688 (default model). None exceeds 1.

#### Where (anchors) and exact code (C14 to C18)

All changes are in `Gusset Plate Rating.html`. The anchors:
- `GPR` `PARAMS`: anchors `['phiVU', 'lrfr'` and `['A1min', 'lfr'`.
- `spliceList` before `function plateTs`.
- `validate()`: anchor `// C14 (O1): optional chord splice plates`.
- O2 warning: anchor `It is clipped at the plate edges only.`.
- `compute()`:
  - `secProps`, `zeroD`, `accD`, the splice section `spl`, and `capSPC` / `capSPY` / `capSPF`, before `/* ----- checks ----- */`;
  - the `ref` entries `spc` / `spy` / `spf`;
  - the spliced branch, anchor `checks SPL-C, SPL-TY, SPL-TF`;
  - `c.cust`;
  - the advisory block after `const incomplete =` (`facVal`, `plateInt`, `pint`, `edges`, `ecc`, `adv`), returned as `R.adv`.
- UI:
  - `panePlates()`: chord splice plates;
  - `ACT.addSplice` / `ACT.delSplice`;
  - `spliceList`;
  - `LSNAME`, `dirLabel`, `demandHtml`, `SCOPE_OUT`;
  - `ADV_NOTE`, `advItems`, `advLine` (before `gotoCheck`);
  - `renderChecks` and `renderSummary` (advisory section and card), with a `data-goadv` click handler;
  - `svgDrawing` (splice line and free edges);
  - `crInputs` (splice plates table), `buildReport` (objectives text, advisory section), `methodHtml`.

Exact diff against main 0c5a03e (`git diff -U0`):

```diff
diff --git a/Gusset Plate Rating.html b/Gusset Plate Rating.html
index ed83d49..df13d08 100644
--- a/Gusset Plate Rating.html	
+++ b/Gusset Plate Rating.html	
@@ -1250,0 +1251,4 @@ const GPR = (function () {
+    // C14 (O1): chord splice at the joint, compression (LRFR rating check)
+    ['phiCS', 'lrfr', 'LRFR resistance factors', '\\phi_{cs}', 'Chord splice in compression (gusset and splice plates at the splice line)', 0.85, '', 'MBE 3rd Ed. Table 6A.6.12.6.2-1, 6A.6.12.6.9 (verify); NCHRP W-197', 1, 'Value as reported for the chord-splice resistance factor of NCHRP W-197 / MBE; the printed table was not available.'],
+    ['Ksp', 'lrfr', 'LRFR plate resistances', 'K_{sp}', 'Effective length factor, chord splice in compression (length = centre-to-centre distance between the first fastener lines of the two chords)', 0.65, '', 'MBE 3rd Ed. 6A.6.12.6.9 (verify)', 1, 'Judgment until confirmed: 0.65 (fixed-fixed, LRFD 10th Ed. C4.6.2.5). It only matters when K l/r exceeds the limit below.'],
+    ['spKLr', 'lrfr', 'LRFR plate resistances', '(Kl/r)_{lim}', 'Chord splice: slenderness K l/r at or below which F_cr = F_y', 25, '', 'MBE 3rd Ed. Eq. 6A.6.12.6.9-2 (verify)', 1, 'Above it, F_cr from the LRFD 10th Ed. 6.9.4.1.1 column curve.'],
@@ -1297 +1301,5 @@ const GPR = (function () {
-    ['A1min', 'lfr', 'LFR load factors', 'A_{1,min}', 'Dead load factor when dead load counteracts the live load effect', 1.0, '', 'Judgment (not given in MBE 6B)', 1, '']
+    ['A1min', 'lfr', 'LFR load factors', 'A_{1,min}', 'Dead load factor when dead load counteracts the live load effect', 1.0, '', 'Judgment (not given in MBE 6B)', 1, ''],
+    // C15-C18: advisory checks (shown with a ratio; never in the governing rating factor)
+    ['edgeC', 'both', 'Advisory checks (not rated)', '-', 'Free-edge slenderness: limit on L_g/t is this coefficient × √(E/F_y)', 2.06, '', 'AASHTO Std. Spec. 17th Ed. 10.16.11 (verify); FHWA-IF-09-014; former LRFD 6.14.2.8', 1, 'A design rule (edge to be stiffened when exceeded). MBE 3rd Ed. 6A.6.12.6 / NCHRP W-197 did not adopt it as a rating limit: advisory only.'],
+    ['eccTol', 'both', 'Advisory checks (not rated)', 'e_{tol}', 'Eccentric fastener group: offset of the fastener-group centroid from the work line above which a note is given', 0.25, 'in', 'Judgment', 1, 'The tolerance used is the larger of this value and the percentage below × the across spread of the outer holes.'],
+    ['eccPct', 'both', 'Advisory checks (not rated)', '-', 'Eccentric fastener group: tolerance as a percentage of the across spread of the outer holes', 5, '%', 'Judgment', 1, '']
@@ -1488,0 +1497,2 @@ const GPR = (function () {
+  /* C14 (O1): optional chord splice plates, P.splice.plates = [{ n, w, t, Fy, Fu, nh, orient: 'flange' | 'web', y }] (absent in older files: none) */
+  const spliceList = P => (P && P.splice && Array.isArray(P.splice.plates)) ? P.splice.plates : [];
@@ -1576,0 +1587,9 @@ const GPR = (function () {
+    // C14 (O1): optional chord splice plates (used only with a chord spliced at the joint and two or more chord members)
+    const spP = spliceList(P);
+    if (spP.length && !(P.chord === 'spliced' && chords.length >= 2)) W.push(`${spP.length} chord splice plate row${spP.length > 1 ? 's are' : ' is'} entered but not used: the chord splice check applies only with the chord spliced at the joint and two or more chord members.`);
+    else spP.forEach((s, i) => { const nm = `Chord splice plate ${i + 1}`;
+      if (!(Number.isInteger(num(s.n)) && num(s.n) >= 1)) E.push(`${nm}: the number of plates must be a whole number of at least 1.`);
+      ['w', 't', 'Fy', 'Fu'].forEach(k => { if (!(num(s[k]) > 0)) E.push(`${nm}: ${{ w: 'width', t: 'thickness', Fy: 'F_y', Fu: 'F_u' }[k]} must be a positive number.`); });
+      if (!(Number.isInteger(num(s.nh)) && num(s.nh) >= 0)) E.push(`${nm}: enter the number of holes across the plate at the first fastener line (a whole number, 0 or more).`);
+      if (!isFinite(num(s.y))) E.push(`${nm}: enter the offset of its centroid from the chord work line.`);
+      if (!['flange', 'web'].includes(s.orient)) E.push(`${nm}: choose how the plate lies (flange plate or web plate).`); });
@@ -1650 +1669 @@ const GPR = (function () {
-        if (W.adj.length && !isChordCont(i)) warn.push(`Member ${m.id}: the Whitmore section crosses the outline of ${W.adj.join(', ')}. It is clipped at the plate edges only, not at adjacent members (verify; MBE 6A.6.12.6.8).`);
+        if (W.adj.length && !isChordCont(i)) warn.push(`Member ${m.id}: the Whitmore section crosses the outline of ${W.adj.join(', ')}. It is clipped at the plate edges only. Where it crosses an adjacent member or that member's fastener lines, the full section is used, as in the NCHRP 12-84 research behind MBE 3rd Ed. 6A.6.12.6 (NCHRP W-197; MBE 6A.6.12.6.7 and 6A.6.12.6.8, verify; fix log C15). Only the gusset plate area is counted, never the adjacent member's own area. Information only.`);
@@ -1706 +1725,2 @@ const GPR = (function () {
-      pvy: { lrfr: 'MBE 6A.6.12.6.6; LRFD 6.14.2.8 (Ω); NCHRP W-197', lfr: 'FHWA-IF-09-014 (Ω = 0.74)' }, pvu: { lrfr: 'MBE 6A.6.12.6.6; LRFD 6.13.5.3', lfr: 'FHWA-IF-09-014' } };
+      pvy: { lrfr: 'MBE 6A.6.12.6.6; LRFD 6.14.2.8 (Ω); NCHRP W-197', lfr: 'FHWA-IF-09-014 (Ω = 0.74)' }, pvu: { lrfr: 'MBE 6A.6.12.6.6; LRFD 6.13.5.3', lfr: 'FHWA-IF-09-014' },
+      spc: { lrfr: 'MBE 3rd Ed. 6A.6.12.6.9, Eq. 6A.6.12.6.9-1, -2 (verify); NCHRP W-197', lfr: '' }, spy: { lrfr: 'MBE 3rd Ed. 6A.6.12.6.9 (verify); LRFD 6.8.2.1-1', lfr: '' }, spf: { lrfr: 'MBE 3rd Ed. 6A.6.12.6.9 (verify); LRFD 6.8.2.1-2, 6.13.5.2', lfr: '' } };
@@ -1802,0 +1823,70 @@ const GPR = (function () {
+    /* ----- C14-C17 helpers. A section along a line (coordinate y along the line) is a set of strips { y0, y1, w (width across the line), Fy, Fu }:
+       area, centroid, moment of inertia, extreme fibres, yield force, plastic neutral axis (equal yield force each side) and plastic moment. ----- */
+    function secProps(els) { const A = els.reduce((s, q) => s + q.w * (q.y1 - q.y0), 0), yb = els.reduce((s, q) => s + q.w * (q.y1 - q.y0) * (q.y0 + q.y1) / 2, 0) / A;
+      const I = els.reduce((s, q) => { const h = q.y1 - q.y0, d = (q.y0 + q.y1) / 2 - yb; return s + q.w * h * h * h / 12 + q.w * h * d * d; }, 0), ymin = Math.min(...els.map(q => q.y0)), ymax = Math.max(...els.map(q => q.y1));
+      const Py = els.reduce((s, q) => s + q.Fy * q.w * (q.y1 - q.y0), 0), above = y => els.reduce((s, q) => s + q.Fy * q.w * Math.max(0, q.y1 - Math.max(q.y0, y)), 0);
+      let lo = ymin, hi = ymax; for (let k = 0; k < 100; k++) { const m = (lo + hi) / 2; if (above(m) > Py / 2) lo = m; else hi = m; } const yp = (lo + hi) / 2;
+      const absI = (a, b, q) => q <= a ? (b - a) * ((a + b) / 2 - q) : q >= b ? (b - a) * (q - (a + b) / 2) : ((q - a) * (q - a) + (b - q) * (b - q)) / 2;
+      return { A, yb, I, ymin, ymax, Py, yp, Mp: els.reduce((s, q) => s + q.Fy * q.w * absI(q.y0, q.y1, yp), 0) }; }
+    const zeroD = () => ({ DC: 0, DW: 0, LL: P.ll.map(() => 0) });
+    const accD = (D, m, c) => { D.DC += num(m.F.DC) * c; D.DW += num(m.F.DW) * c; m.F.LL.forEach((x, k) => D.LL[k] += num(x) * c); };
+
+    /* ----- C14 (O1): chord splice at the joint (chord "spliced" with two or more chord members). MBE 3rd Ed. 6A.6.12.6.9 (verify), NCHRP W-197.
+       Splice line: through the WP, perpendicular to the right-hand chord (i0). Section = every plate crossing the splice line: the gusset plates (the parts
+       of the line inside the plate outline, Σt) and the optional splice plates (flange plates: area n b t at their centroid offset; web plates: n plates
+       of width b in the gusset plane). Demand = free body of the members whose fastener centroid lies on the +axis side: N (tension +), V, M about the
+       centroid of the section (every member force acts along its work line through the WP). Compression (LRFR): φ_cs F_cr / (1/A_g + e/S_g), e = distance
+       from the chord work line to the centroid, S_g = I/c to the extreme fibre on the side of the eccentricity, F_cr = F_y for K l/r ≤ 25 (l = centre-to-
+       centre distance between the first fastener lines of the two chords, r = t_min/√12), otherwise LRFD 6.9.4.1.1. Tension (LRFR): φ_y Σ F_y A_g and
+       φ_u U Σ F_u A_n at the first fastener line of each chord (straight line; A_n ≤ 0.85 A_g per element when the switch is on). LFR: no new check
+       (FHWA-IF-09-014 checks the splice through the Whitmore checks of the chord members, as before). ----- */
+    let spl = null;
+    if (P.chord === 'spliced' && chordIdx.length >= 2) {
+      const srt = chordIdx.slice().sort((a, b) => Math.cos(num(P.members[b].ang) * PI / 180) - Math.cos(num(P.members[a].ang) * PI / 180)), i0 = srt[0], i1 = srt[srt.length - 1];
+      const axis = G[i0].u, nrm = [-axis[1], axis[0]], iv = lineIntervals([0, 0], nrm, poly), sp = spliceList(P);
+      spl = { i0, i1, axis, nrm, iv, nSp: sp.length, lbl: `Chord splice ${P.members[i1].id} / ${P.members[i0].id}` };
+      if (chordIdx.length > 2) warn.push(`${spl.lbl}: ${chordIdx.length} chord members; the splice is checked between ${P.members[i1].id} and ${P.members[i0].id} (the chord members nearest to the −x and +x directions).`);
+      if (Math.abs(dot(G[i0].u, G[i1].u) + 1) > 0.02) warn.push(`${spl.lbl}: the two chord members are not collinear; the splice line is taken through the work point perpendicular to ${P.members[i0].id}.`);
+      if (!iv.length) spl.err = 'The splice line (through the work point, perpendicular to the chord) does not cross the plate.';
+      else {
+        const els = iv.map(([a, b], k) => ({ nm: `Gusset plates${iv.length > 1 ? `, part ${k + 1}` : ''} (${Np} × ${f4(tminP)}${ts.some(t => Math.abs(t - ts[0]) > 1e-9) ? ' min.' : ''} in)`, kind: 'gusset', y0: a, y1: b, w: sumT, Fy, Fu, t: tminP }));
+        sp.forEach((s, k) => { const n = Math.round(num(s.n)), b = num(s.w), t = num(s.t), y = num(s.y), fl = s.orient === 'flange';
+          els.push({ nm: `Splice plate ${k + 1}: ${n} × ${f3(b)} × ${f4(t)} in, ${fl ? 'flange plate' : 'web plate (in the gusset plane)'} at ${f3(y)} in`, kind: fl ? 'flange' : 'web', y0: fl ? y - t / 2 : y - b / 2, y1: fl ? y + t / 2 : y + b / 2, w: fl ? n * b : n * t, Fy: num(s.Fy), Fu: num(s.Fu), n, b, t, nh: Math.round(num(s.nh)), yc: y }); });
+        const S = secProps(els), e = Math.abs(S.yb), ce = S.yb > 0 ? S.yb - S.ymin : S.ymax - S.yb, Se = ce > 1e-9 ? S.I / ce : Infinity;
+        const l = G[i0].sIn + G[i1].sIn, tmn = Math.min(...els.map(q => q.t)), r = tmn / Math.sqrt(12), KLr = p.Ksp * l / r, FyMin = Math.min(...els.map(q => q.Fy)), Fe = PI * PI * p.E / (KLr * KLr);
+        const eqF = KLr <= p.spKLr + 1e-9 ? 'le' : Fe / FyMin >= 0.44 ? '1' : '2', Fcr = eqF === 'le' ? FyMin : eqF === '1' ? Math.pow(0.658, FyMin / Fe) * FyMin : 0.877 * Fe;
+        const dnS = Math.max(G[i0].dn, G[i1].dn), capOn = p.capAnOn >= 0.5;
+        const net = [i0, i1].map(i => { const Q = G[i].P(G[i].sIn, 0), ivn = lineIntervals(Q, nrm, poly), segs = ivn.map(([a, b]) => [add(Q, mul(nrm, a)), add(Q, mul(nrm, b))]), Lg = ivn.reduce((s, [a, b]) => s + b - a, 0);
+          const cross = holes.filter(h => segs.some(([A, B]) => distSeg([h.x, h.y], A, B) < h.dh / 2 - 1e-9)), Ln = Lg - cross.reduce((s, h) => s + h.dn, 0);
+          const parts = [{ nm: 'Gusset plates', Ag: Lg * sumT, An0: Ln * sumT, Fu, txt: `(${f3(Lg)} − ${cross.length} × ${f4(G[i].dn)})(${f4(sumT)})` }, ...els.filter(q => q.kind !== 'gusset').map(q => ({ nm: q.nm.split(':')[0], Ag: q.n * q.b * q.t, An0: q.n * (q.b - q.nh * dnS) * q.t, Fu: q.Fu, txt: `${q.n}(${f3(q.b)} − ${q.nh} × ${f4(dnS)})(${f4(q.t)})` }))];
+          parts.forEach(z => { z.An = capOn ? Math.min(z.An0, p.capAn * z.Ag) : z.An0; });
+          return { i, Q, segs, Lg, Ln, cross, parts, Rn: parts.reduce((s, z) => s + z.Fu * z.An, 0) * p.U }; });
+        const N = zeroD(), V = zeroD(), M = zeroD(), Cpt = mul(nrm, S.yb), right = [], strad = [];
+        P.members.forEach((m, j) => { if (dot(G[j].centroid, axis) > 1e-6) { right.push(j); accD(N, m, dot(G[j].u, axis)); accD(V, m, dot(G[j].u, nrm)); accD(M, m, crs(mul(Cpt, -1), G[j].u)); }
+          const hs = G[j].holes.map(h => dot([h.x, h.y], axis)); if (hs.some(x => x > 1e-6) && hs.some(x => x < -1e-6)) strad.push(m.id); });
+        if (strad.length) warn.push(`${spl.lbl}: the fastener group of ${strad.join(', ')} straddles the splice line; each member is assigned to the side of its fastener centroid.`);
+        Object.assign(spl, { els, S, e, ce, Se, l, tmn, r, KLr, FyMin, Fe, Fcr, eqF, net, dnS, capOn, N, V, M, Cpt, right, A: add(mul(nrm, S.ymin), [0, 0]), B: mul(nrm, S.ymax), segs: iv.map(([a, b]) => [mul(nrm, a), mul(nrm, b)]) });
+      }
+    }
+    function capSPC() { const z = spl, phi = p.phiCS, den = 1 / z.S.A + (isFinite(z.Se) ? z.e / z.Se : 0), C = phi * z.Fcr / den;
+      const fcrTex = z.eqF === 'le' ? T`\frac{K_{sp}\,l}{r} = \frac{${f2(p.Ksp)}(${f3(z.l)})}{${f4(z.r)}} = ${f2(z.KLr)} \le ${f1(p.spKLr)} \Rightarrow F_{cr} = F_y = ${f1(z.Fcr)}\ \text{ksi}`
+        : T`\frac{K_{sp}\,l}{r} = ${f2(z.KLr)} > ${f1(p.spKLr)},\ F_e = \frac{\pi^2E}{(K_{sp}l/r)^2} = ${f1(z.Fe)} \Rightarrow F_{cr} = ${z.eqF === '1' ? T`0.658^{F_y/F_e}F_y` : T`0.877F_e`} = ${f2(z.Fcr)}\ \text{ksi}`;
+      return { C, phi, sym: T`\phi_{cs}P_n = \phi_{cs}F_{cr}\left(\frac{1}{A_g} + \frac{e}{S_g}\right)^{-1}`,
+        subst: fcrTex + T`, \quad \phi_{cs}P_n = ${f2(phi)}(${f2(z.Fcr)})\left(\frac{1}{${f3(z.S.A)}} + \frac{${f3(z.e)}}{${isFinite(z.Se) ? f2(z.Se) : T`\infty`}}\right)^{-1} = ${f1(C)}\ \text{kip}`,
+        where: [wr('A<sub>g</sub>', `Gross area of every plate crossing the splice line: ${z.els.map(q => `${escH(q.nm)} ${f3(q.w * (q.y1 - q.y0))}`).join('; ')}`, f3(z.S.A), 'in²', 'Geometry'),
+          wr('ȳ', `Centroid of A<sub>g</sub> from the chord work line (along the splice line, + toward ${dot(z.nrm, [0, 1]) >= 0 ? '+y' : '−y'})`, f3(z.S.yb), 'in', 'Geometry'), wr('e', 'Eccentricity of the chord force (on the work line) from the centroid, |ȳ|', f3(z.e), 'in', 'Geometry'),
+          wr('I, c', `Moment of inertia about the centroid; distance to the extreme fibre on the side of the eccentricity (plates from ${f3(z.S.ymin)} to ${f3(z.S.ymax)} in)`, `${f1(z.S.I)}, ${f3(z.ce)}`, 'in⁴, in', 'Geometry'),
+          wr('S<sub>g</sub>', 'Gross section modulus, I/c', isFinite(z.Se) ? f2(z.Se) : '∞', 'in³', 'Geometry'),
+          wr('l', `Centre-to-centre distance between the first fastener lines of the two chords (${escH(P.members[z.i1].id)} ${f3(G[z.i1].sIn)} + ${escH(P.members[z.i0].id)} ${f3(G[z.i0].sIn)} in from the WP)`, f3(z.l), 'in', 'MBE 6A.6.12.6.9 (verify)'),
+          wr('r', `t<sub>min</sub>/√12, t<sub>min</sub> = thinnest plate crossing the splice line`, `${f4(z.tmn)}/√12 = ${f4(z.r)}`, 'in', 'Geometry'), wr('K<sub>sp</sub>', 'Effective length factor (judgment, verify)', f2(p.Ksp), '', 'MBE 6A.6.12.6.9 (verify)'),
+          wr('F<sub>y</sub>', z.els.some(q => q.Fy !== z.FyMin) ? 'Lowest F<sub>y</sub> of the plates crossing the splice line (conservative)' : 'Yield strength', f1(z.FyMin), 'ksi', 'Input'),
+          wr('φ<sub>cs</sub>', 'Resistance factor, chord splice', f2(phi), '', 'MBE Table 6A.6.12.6.2-1 (verify)')], keys: ['phiCS', 'Ksp', 'spKLr', 'E'] }; }
+    function capSPY() { const z = spl, phi = p.phiY, Rn = z.S.Py, C = phi * Rn;
+      return { C, phi, sym: T`\phi_yP_{ny} = \phi_y\sum F_yA_g`, subst: T`\phi_yP_{ny} = ${f2(phi)}\left(${z.els.map(q => T`${f1(q.Fy)}(${f3(q.w * (q.y1 - q.y0))})`).join(' + ')}\right) = ${f2(phi)}(${f1(Rn)}) = ${f1(C)}\ \text{kip}`,
+        where: [wr('A<sub>g</sub>', `Gross area of each plate crossing the splice line: ${z.els.map(q => escH(q.nm)).join('; ')}`, z.els.map(q => f3(q.w * (q.y1 - q.y0))).join(', '), 'in²', 'Geometry'), wr('φ<sub>y</sub>', 'Resistance factor, yielding', f2(phi), '', 'LRFD 6.5.4.2')], keys: ['phiY'] }; }
+    function capSPF() { const z = spl, phi = p.phiU, gov = z.net.reduce((a, q) => q.Rn < a.Rn ? q : a), C = phi * gov.Rn;
+      return { C, phi, sym: z.capOn ? T`\phi_uP_{nu} = \phi_u\,U\sum F_uA_n, \quad A_n = \min(A_{n0},\ ${f2(p.capAn)}A_g)\ \text{per plate}` : T`\phi_uP_{nu} = \phi_u\,U\sum F_uA_n`,
+        subst: z.net.map((q, k) => T`\text{line ${k + 1}: } U\sum F_uA_n = ${f2(p.U)}\left(${q.parts.map(w => T`${f1(w.Fu)}(${f3(w.An)})`).join(' + ')}\right) = ${f1(q.Rn)}`).join(T`; \quad `) + T`; \quad \phi_uP_{nu} = ${f2(phi)}(${f1(gov.Rn)}) = ${f1(C)}\ \text{kip}`,
+        where: z.net.map((q, k) => wr(`A<sub>n</sub>, line ${k + 1}`, `Net section at the first fastener line of ${escH(P.members[q.i].id)} (perpendicular to the chord, ${f3(G[q.i].sIn)} in from the WP; ${q.cross.length} hole${q.cross.length === 1 ? '' : 's'} on the gusset line, straight line${G[q.i].custom ? '; custom holes: no s²/4g search here, verify' : ''}): ${q.parts.map(w => `${escH(w.nm)} A<sub>n0</sub> = ${w.txt} = ${f3(w.An0)}${w.An < w.An0 - 1e-9 ? `, ${f2(p.capAn)}A<sub>g</sub> = ${f3(w.An)} governs` : ''}`).join('; ')}`, q.parts.map(w => f3(w.An)).join(', '), 'in²', 'LRFD 6.8.3, 6.13.5.2'))
+          .concat([wr('U', 'Shear-lag factor', f2(p.U), '', 'LRFD 6.13.5.2'), wr('φ<sub>u</sub>', 'Resistance factor, fracture', f2(phi), '', 'LRFD 6.5.4.2')]), keys: ['dNet', 'U', 'capAnOn', ...(z.capOn ? ['capAn'] : []), 'phiU'] }; }
+
@@ -1835 +1925,6 @@ const GPR = (function () {
-    else if (P.chord === 'spliced' && chordIdx.length) warn.push('Chord spliced at the joint: each chord member is checked like a web member for its full force through the gusset plates only; any splice plates are ignored (conservative). The chord splice check is not in Phase 1.');
+    else if (P.chord === 'spliced' && chordIdx.length) { warn.push(`Chord spliced at the joint: each chord member is checked like a web member for its full force through the gusset plates; the splice section itself is checked at the splice line (checks SPL-C, SPL-TY, SPL-TF; LRFR, MBE 3rd Ed. 6A.6.12.6.9, verify; fix log C14)${spl && !spl.nSp ? '. No splice plates are entered, so only the gusset plates are counted at the splice line (conservative where splice plates exist)' : ''}.`);
+      const sdem = spl.N, base = { grp: 'Chord splice', mem: null, splice: true, who: spl.lbl, dem: sdem };
+      if (spl.err) [['SPL-C', 'spc', '-'], ['SPL-TY', 'spy', '+'], ['SPL-TF', 'spf', '+']].forEach(([id, ls, d]) => mk({ ...base, id, ls, dirs: d, title: `${spl.lbl}: ${{ spc: 'compression', spy: 'tension yielding', spf: 'tension fracture' }[ls]}`, err: spl.err, cap: {}, dem: zeroD() }));
+      else { mk({ ...base, id: 'SPL-C', ls: 'spc', dirs: '-', title: `${spl.lbl}: splice in compression (gusset${spl.nSp ? ' and splice' : ''} plates, eccentric)`, cap: { lrfr: { '-': capSPC() } } });
+        mk({ ...base, id: 'SPL-TY', ls: 'spy', dirs: '+', title: `${spl.lbl}: splice in tension, gross section yielding`, cap: { lrfr: { '+': capSPY() } } });
+        mk({ ...base, id: 'SPL-TF', ls: 'spf', dirs: '+', title: `${spl.lbl}: splice in tension, net section fracture`, cap: { lrfr: { '+': capSPF() } } }); } }
@@ -1843 +1938 @@ const GPR = (function () {
-      c.cust = c.mem != null ? G[c.mem].custom : c.chord ? G[c.chord.i0].custom || G[c.chord.i1].custom : c.plane != null ? !!planes[c.plane].stag : false; });   // C10: uses a custom hole pattern (generalized rules, verify)
+      c.cust = c.mem != null ? G[c.mem].custom : c.splice ? c.ls === 'spf' && (G[spl.i0].custom || G[spl.i1].custom) : c.chord ? G[c.chord.i0].custom || G[c.chord.i1].custom : c.plane != null ? !!planes[c.plane].stag : false; });   // C10: uses a custom hole pattern (generalized rules, verify)
@@ -1853 +1948,55 @@ const GPR = (function () {
-    return { errors: [], warnings: warn, P, p, poly, ts, Np, Fy, Fu, G, holes, planes, checks, cases: CASES, gov, incomplete, eqm, span, stops };
+
+    /* ===== advisory checks (C14.4, C16, C17, C18): shown with a ratio, never part of the governing rating factor ===== */
+    /* factored value of a demand D = { DC, DW, LL[] } for rating case cs at RF = 1: LRFR γ_DC DC + γ_DW DW + γ_LL LL (dead load against the live
+       load: minimum factors, as in the rating), LFR A_1 D + A_2 L; capacities are multiplied by φ_cφ_s (LRFR) as in the rating */
+    const phcs = Math.max(fac.phiC * fac.phiS, p.phiCSmin);
+    function facVal(D, cs) { const L = D.LL[cs.k] || 0, sg = x => (L === 0 || x * L >= 0);
+      return cs.meth === 'lrfr' ? (sg(D.DC) ? p.gDC : p.gDCmin) * D.DC + (sg(D.DW) ? p.gDW : p.gDWmin) * D.DW + cs.g * L : (sg(D.DC + D.DW) ? p.A1 : p.A1min) * (D.DC + D.DW) + cs.g * L; }
+    const capF = meth => meth === 'lrfr' ? phcs : 1;
+
+    /* C14.4 (O1, advisory) and C18 (O16, advisory): combined actions on a plane. For each partial shear plane and the chord splice line: N (normal,
+       tension + = loaded side pulled away), V (along the plane), M (about the centroid of the gross plane; member forces act through the WP).
+       O16: (V/V_r)² + (N/N_r)² ≤ 1 with V_r = the plane's shear resistance (MBE 6A.6.12.6.6: lower of shear yielding with Ω and shear fracture) and
+       N_r = φ_y F_y A_g of the plane (plate interaction, Thornton / AISC; verify). Shown where the plane carries a normal force.
+       O1: M/M_r + (N/N_r)² + (V/V_r)⁴ ≤ 1 with M_r = φ_y F_y Z (Z plastic modulus of the gross plane) (Astaneh-Asl 1998 plate interaction; the
+       combined shear + axial + moment check discussed in NCHRP W-197; not an MBE rating limit; verify). */
+    const pint = [];
+    function plateInt(key, nm, els, N, V, M, Vr, note) { const S = secProps(els), hasN = [N.DC, N.DW, ...N.LL].some(x => Math.abs(x) > 1e-6);
+      const res = { lrfr: { Vr: Vr.lrfr, Nr: p.phiY * S.Py, Mr: p.phiY * S.Mp, phi: p.phiY }, lfr: { Vr: Vr.lfr, Nr: p.phiYL * S.Py, Mr: p.phiYL * S.Mp, phi: p.phiYL } };
+      const rows = CASES.map((cs, j) => { const c = capF(cs.meth), R0 = res[cs.meth], n = facVal(N, cs), v = facVal(V, cs), m = facVal(M, cs), qn = Math.abs(n) / (c * R0.Nr), qv = Math.abs(v) / (c * R0.Vr), qm = Math.abs(m) / (c * R0.Mr);
+        return { j, n, v, m, qn, qv, qm, r16: qv * qv + qn * qn, r1: qm + qn * qn + qv * qv * qv * qv }; });
+      const mx = k => rows.reduce((a, r) => !a || r[k] > a[k] ? r : a, null);
+      pint.push({ key, nm, S, N, V, M, res, rows, hasN, g16: hasN ? mx('r16') : null, g1: mx('r1'), note }); }
+    planes.forEach((pl, k) => { if (!pl.mem.length) return; const nOut = mul([-pl.e[1], pl.e[0]], pl.sign), N = zeroD(), V = zeroD(), M = zeroD();
+      const els = pl.iv.map(([a, b]) => ({ y0: a, y1: b, w: sumT, Fy, Fu })), S0 = secProps(els), Cpt = add(pl.a, mul(pl.e, S0.yb));
+      pl.mem.forEach(i => { const m = P.members[i]; accD(N, m, dot(G[i].u, nOut)); accD(V, m, dot(G[i].u, pl.e)); accD(M, m, crs(mul(Cpt, -1), G[i].u)); });
+      const vr = meth => Math.min(capPV(pl, meth, 'pvy').C, capPV(pl, meth, 'pvu').C);
+      plateInt(`SP${k + 1}`, pl.nm, els, N, V, M, { lrfr: vr('lrfr'), lfr: vr('lfr') }, P.chord === 'spliced' && chordIdx.length === 1 && ['above', 'below'].includes(pl.kind) ? 'heel' : ''); });
+    if (spl && !spl.err) { const g = spl.els.filter(q => q.kind !== 'flange'), Ag = g.reduce((s, q) => s + q.w * (q.y1 - q.y0), 0), Vy = g.reduce((s, q) => s + 0.58 * q.Fy * q.w * (q.y1 - q.y0), 0), Vu = g.reduce((s, q) => s + 0.58 * q.Fu * q.w * (q.y1 - q.y0), 0);
+      plateInt('SPL', `${spl.lbl}: splice line`, spl.els, spl.N, spl.V, spl.M, { lrfr: Math.min(p.phiVY * Vy * p.Om, p.phiVU * Vu), lfr: Math.min(p.phiVYL * Vy * p.OmL, p.phiVUL * Vu) }, 'splice'); pint[pint.length - 1].Ag = Ag; }
+
+    /* C16 (O3, advisory): free-edge slenderness. The plate outline is split where it is beside a member: inside the member outline (width in the plate
+       plane, from the member end outward) or inside the strip of its fastener field (outer holes across, from the row nearest the WP outward). Each
+       remaining run of the outline between two such parts is a free edge; L_g = its length along the outline. Limit L_g/t ≤ 2.06 √(E/F_y), t = thinnest
+       plate after section loss (Std. Spec. 17th Ed. 10.16.11 / FHWA-IF-09-014, verify; MBE / NCHRP W-197 did not adopt it as a rating limit). */
+    const edges = (() => { const cov = []; G.forEach((g, i) => { cov.push({ i, poly: g.body(span * 2) }); if (g.tmax - g.tmin > 1e-6) cov.push({ i, poly: [g.P(g.sIn, g.tmin), g.P(span * 2, g.tmin), g.P(span * 2, g.tmax), g.P(g.sIn, g.tmax)] }); });
+      const covAt = q => cov.filter(c => inside(q, c.poly) || onBoundary(q, c.poly, 1e-5)).map(c => c.i);
+      const n = poly.length, pcs = [];
+      for (let k = 0; k < n; k++) { const A = poly[k], B = poly[(k + 1) % n], len = vlen(sub(B, A)); if (len < 1e-9) continue; const d = mul(sub(B, A), 1 / len), u = [0, len];
+        cov.forEach(c => lineHits(A, d, c.poly).forEach(t => { if (t > 1e-9 && t < len - 1e-9) u.push(t); })); u.sort((a, b) => a - b);
+        for (let j = 0; j + 1 < u.length; j++) { if (u[j + 1] - u[j] < 1e-9) continue; const mid = add(A, mul(d, (u[j] + u[j + 1]) / 2)), c = covAt(mid); pcs.push({ a: add(A, mul(d, u[j])), b: add(A, mul(d, u[j + 1])), L: u[j + 1] - u[j], free: !c.length, by: c }); } }
+      if (!pcs.length) return { runs: [] };
+      const s0 = pcs.findIndex(q => !q.free), runs = []; if (s0 < 0) runs.push({ pts: [pcs[0].a, ...pcs.map(q => q.b)], L: pcs.reduce((s, q) => s + q.L, 0), from: [], to: [], all: true });
+      else { let cur = null; for (let k = 1; k <= pcs.length; k++) { const q = pcs[(s0 + k) % pcs.length], prev = pcs[(s0 + k - 1) % pcs.length];
+        if (q.free) { if (!cur) cur = { pts: [q.a], L: 0, from: prev.by }; cur.pts.push(q.b); cur.L += q.L; } else if (cur) { cur.to = q.by; runs.push(cur); cur = null; } } }
+      const lim = p.edgeC * Math.sqrt(p.E / Fy) * tminP;
+      runs.forEach(r => { r.ratio = r.L / tminP / (p.edgeC * Math.sqrt(p.E / Fy)); r.Lt = r.L / tminP; r.a = r.pts[0]; r.b = r.pts[r.pts.length - 1]; r.fromN = [...new Set(r.from.map(i => P.members[i].id))]; r.toN = [...new Set((r.to || []).map(i => P.members[i].id))]; });
+      return { runs: runs.filter(r => r.L > 0.01), lim, limR: p.edgeC * Math.sqrt(p.E / Fy), t: tminP }; })();
+
+    /* C17 (O4, advisory): eccentric fastener groups. e = offset of the centroid of a member's holes from its work line (perpendicular). Flagged when
+       |e| > max(e_tol, pct × across spread of the outer holes). Eccentric moment M = F e (per load, and the largest factored value over the rating cases). */
+    const ecc = P.members.map((m, i) => { const g = G[i], e = dot(g.centroid, g.v), tol = Math.max(p.eccTol, p.eccPct / 100 * (g.tmax - g.tmin)); if (!(Math.abs(e) > tol + 1e-9)) return null;
+      const F = memDem(m), Mf = CASES.map((cs, j) => ({ j, M: Math.abs(facVal(F, cs)) * Math.abs(e) })).reduce((a, r) => !a || r.M > a.M ? r : a, null);
+      return { i, id: m.id, e, tol, spread: g.tmax - g.tmin, M: { DC: F.DC * e, DW: F.DW * e, LL: F.LL.map(x => x * e) }, Mf }; }).filter(Boolean);
+    const adv = { pint, edges, ecc, spl };
+    return { errors: [], warnings: warn, P, p, poly, ts, Np, Fy, Fu, G, holes, planes, checks, cases: CASES, gov, incomplete, eqm, span, stops, adv };
@@ -2823 +2972,8 @@ function panePlates() {
-    <p class="note">Continuous: the two chord members' fasteners together transfer the chord force difference ΔF to the gusset; Whitmore and block shear are not checked for the chord. Spliced: each chord member is checked like a web member through the gusset only (splice plates ignored; chord splice check is Phase 2).</p></div>
+    <p class="note">Continuous: the two chord members' fasteners together transfer the chord force difference ΔF to the gusset; Whitmore and block shear are not checked for the chord. Spliced: each chord member is checked like a web member through the gusset plates, and (with two chord members) the splice section at the splice line is checked: compression, tension yielding and fracture (LRFR, MBE 6A.6.12.6.9, verify).</p>
+    <div class="subhd">Chord splice plates (optional; used only with the chord spliced at the joint)</div>
+    <p class="note">Plates other than the gusset plates that cross the splice line. None entered: only the gusset plates are counted, which is conservative when splice plates exist. Flange plate: lies across the gusset plane (its area is taken at its centroid). Web plate: lies in the gusset plane (width along the splice line). Offset: from the chord work line to the plate centroid, perpendicular to the chord (+ toward +y for a horizontal chord). Holes: across one plate at the first fastener line (net section).</p>
+    ${spliceList().map((s, i) => `<div class="row-blk"><div class="row-hd"><span>Splice plate ${i + 1}</span><button type="button" class="x-btn" data-act="delSplice" data-i="${i}" title="Delete splice plate ${i + 1}">×</button></div>
+      <div class="sec-body" style="padding:0 0 6px">${fld('Number of plates', `splice.plates.${i}.n`, '')}${fld('Lies', `splice.plates.${i}.orient`, '', 'sel', { options: [['flange', 'Flange plate (across the gusset plane)'], ['web', 'Web plate (in the gusset plane)']] })}
+      ${fld('Width b', `splice.plates.${i}.w`, 'in', 'dim')}${fld('Thickness t', `splice.plates.${i}.t`, 'in', 'dim')}${fld('F<sub>y</sub>', `splice.plates.${i}.Fy`, 'ksi')}${fld('F<sub>u</sub>', `splice.plates.${i}.Fu`, 'ksi')}
+      ${fld('Offset of centroid from chord work line', `splice.plates.${i}.y`, 'in', 'dim')}${fld('Holes across one plate', `splice.plates.${i}.nh`, '', 'num', { note: 'first fastener line' })}</div></div>`).join('')}
+    <div class="arr-foot"><button type="button" class="proj-btn" data-act="addSplice">Add a splice plate</button></div></div>
@@ -2977,0 +3134,2 @@ const ACT = {
+  addSplice() { if (!P.splice || !Array.isArray(P.splice.plates)) P.splice = { plates: [] }; P.splice.plates.push({ n: 1, orient: 'flange', w: '', t: '', Fy: num(P.plates.Fy), Fu: num(P.plates.Fu), y: '', nh: '' }); },   // C14: optional chord splice plates
+  delSplice(i) { P.splice.plates.splice(i, 1); if (!P.splice.plates.length) delete P.splice; },
@@ -3008 +3166,2 @@ function updateAuto() { $$('[data-auto]').forEach(el => { const [a, i, k] = el.d
-const oneChord = () => P.members.filter(m => m.role === 'chord').length === 1;   // chord ends at the joint (heel joint)
+const spliceList = () => (P.splice && Array.isArray(P.splice.plates)) ? P.splice.plates : [];   // C14: optional chord splice plates
+const oneChord = () =>P.members.filter(m => m.role === 'chord').length === 1;   // chord ends at the joint (heel joint)
@@ -3061,0 +3221 @@ function renderSummary() {
+  const advC = card('sum-adv', 'Advisory checks (not in the rating factor)', '', `<p class="note-p">${esc(ADV_NOTE)}</p><ul class="dlist">${advItems().map(a => `<li><a href="#" data-goadv="${a.id}">${esc(a.title)}</a>: <span class="${(a.ratio > 1 + 1e-9 || a.flag) ? 'n-warn' : ''}">${advLine(a)}</span></li>`).join('')}</ul>`);   // C14.4, C16-C18
@@ -3063 +3223 @@ function renderSummary() {
-  $('#tab-summary').innerHTML = vfy + head + errC + tbl + warns + eqmC + scope;
+  $('#tab-summary').innerHTML = vfy + head + errC + tbl + warns + advC + eqmC + scope;
@@ -3065 +3225 @@ function renderSummary() {
-const SCOPE_OUT = ['Chord splice and combined shear, axial and moment on a plane (NCHRP W-197 combined check); a spliced chord is checked through the gusset plates only', 'Clipping of the Whitmore section at adjacent members (a warning is given when it crosses one)', 'Edge-buckling (free edge slenderness) and plate yielding near the work point under combined actions', 'Localized section loss (loss is applied uniformly to each plate)', 'Fastener groups loaded eccentrically; fasteners are assumed to share the member force equally', 'Fatigue and serviceability (slip) of bolted connections'];
+const SCOPE_OUT = ['LFR chord splice check (the LFR rating checks a spliced chord through the Whitmore checks of the chord members, FHWA-IF-09-014)', 'Combined shear, axial force and moment on a plane, shear with a normal force on a partial shear plane, free-edge slenderness and eccentric fastener groups: advisory only, with a ratio, never in the rating factor (see Advisory checks)', 'Fastener groups loaded eccentrically: the fasteners share the member force equally (the advisory note gives the eccentric moment)', 'Localized section loss (loss is applied uniformly to each plate)', 'Fatigue and serviceability (slip) of bolted connections'];
@@ -3089,0 +3250,4 @@ function svgDrawing(opt = {}) {
+  // C14: chord splice line; C16: free edges longer than the advisory slenderness limit (amber)
+  if (V.planes && R.adv.spl && !R.adv.spl.err) { const z = R.adv.spl, c = colFor(['SPL-C', 'SPL-TY', 'SPL-TF']); z.segs.forEach(([A, B]) => { h += `<line x1="${X(A[0])}" y1="${Y(A[1])}" x2="${X(B[0])}" y2="${Y(B[1])}" stroke="${c}" stroke-width="${sw * 2.2}" stroke-dasharray="${sc * 0.5} ${sc * 0.7}"><title>Chord splice line: A_g = ${f2(z.S.A)} in², e = ${f2(z.e)} in</title></line>`; });
+    if (V.labels) { const B = z.segs[z.segs.length - 1][1]; h += `<text x="${X(B[0]) + sc}" y="${Y(B[1]) + sc * 2.4}" class="dw-t" font-size="${fs * 0.85}" fill="${c}">SPL</text>`; } }
+  if (V.planes) R.adv.edges.runs.forEach((r, k) => { if (r.ratio > 1 + 1e-9) h += `<polyline points="${r.pts.map(pt).join(' ')}" fill="none" stroke="#c98a1b" stroke-width="${sw * 4}" stroke-opacity="0.75" stroke-linejoin="round"><title>Free edge E${k + 1} (advisory): L_g = ${f2(r.L)} in, L_g/t = ${f1(r.Lt)}, ratio ${f2(r.ratio)}</title></polyline>`; });
@@ -3114 +3278 @@ function renderDrawing() {
-    <p class="cap">${V.dc ? `Colours: D/C for <b>${cs ? esc(cs.label) : '—'}</b> (choose the case on the Rating input tab): <span style="color:${DCOL.pass}">■</span> ≤ 0.85, <span style="color:${DCOL.warn}">■</span> 0.85 to 1.00, <span style="color:${DCOL.fail}">■</span> &gt; 1.00 or could not be computed, <span style="color:${DCOL.na}">■</span> not applicable for this case. ` : ''}Thick line: Whitmore section (clipped at the plate edge); thin dashed lines: 30° spread from the outer fasteners of the row farthest from the work point. Violet arrows: L<sub>1</sub>, L<sub>2</sub>, L<sub>3</sub> for L<sub>mid</sub>. Dotted: block-shear path. Dashed: partial shear planes. Scroll to zoom, drag to pan, hover for values.</p>`)
+    <p class="cap">${V.dc ? `Colours: D/C for <b>${cs ? esc(cs.label) : '—'}</b> (choose the case on the Rating input tab): <span style="color:${DCOL.pass}">■</span> ≤ 0.85, <span style="color:${DCOL.warn}">■</span> 0.85 to 1.00, <span style="color:${DCOL.fail}">■</span> &gt; 1.00 or could not be computed, <span style="color:${DCOL.na}">■</span> not applicable for this case. ` : ''}Thick line: Whitmore section (clipped at the plate edge); thin dashed lines: 30° spread from the outer fasteners of the row farthest from the work point. Violet arrows: L<sub>1</sub>, L<sub>2</sub>, L<sub>3</sub> for L<sub>mid</sub>. Dotted: block-shear path. Dashed: partial shear planes${R.adv.spl && !R.adv.spl.err ? ' and the chord splice line (SPL)' : ''}.${R.adv.edges.runs.some(r => r.ratio > 1 + 1e-9) ? ' Wide amber outline: free edge longer than the advisory slenderness limit (Checks tab, advisory checks).' : ''} Scroll to zoom, drag to pan, hover for values.</p>`)
@@ -3140,2 +3304,2 @@ function drawPreview() { const host = $('#poly-prev'); if (!host) return; let po
-const LSNAME = { fs: 'Fastener shear', brg: 'Bearing at fastener holes', wy: 'Whitmore tension yielding', wf: 'Whitmore tension fracture', bs: 'Block shear rupture', wb: 'Whitmore compression buckling', pvy: 'Partial shear plane, yielding', pvu: 'Partial shear plane, fracture' };
-function dirLabel(c, dk) { if (c.mem != null) return dk === '+' ? 'member in tension' : 'member in compression'; if (c.chord) return dk === '+' ? `ΔF toward ${P.members[c.chord.i0].id}` : `ΔF toward ${P.members[c.chord.i1].id}`; return 'either direction'; }
+const LSNAME = { fs: 'Fastener shear', brg: 'Bearing at fastener holes', wy: 'Whitmore tension yielding', wf: 'Whitmore tension fracture', bs: 'Block shear rupture', wb: 'Whitmore compression buckling', pvy: 'Partial shear plane, yielding', pvu: 'Partial shear plane, fracture', spc: 'Chord splice, compression', spy: 'Chord splice, tension yielding', spf: 'Chord splice, tension fracture' };
+function dirLabel(c, dk) { if (c.splice) return dk === '+' ? 'splice in tension' : 'splice in compression'; if (c.mem != null) return dk === '+' ? 'member in tension' : 'member in compression'; if (c.chord) return dk === '+' ? `ΔF toward ${P.members[c.chord.i0].id}` : `ΔF toward ${P.members[c.chord.i1].id}`; return 'either direction'; }
@@ -3143 +3307,2 @@ function demandHtml(c) {
-  const what = c.mem != null ? `Member force F (tension +), as entered` : c.chord ? `Chord force difference ΔF = Σ F<sub>i</sub>(u<sub>i</sub> · u<sub>${esc(P.members[c.chord.i0].id)}</sub>) (+ toward ${esc(P.members[c.chord.i0].id)})` : `Shear along the plane, V = Σ F<sub>i</sub>(u<sub>i</sub> · e) over the loaded-side members (${R.planes[c.plane].mem.map(i => esc(P.members[i].id)).join(', ')})`;
+  const sp = c.splice && R.adv.spl && !R.adv.spl.err ? R.adv.spl : null;
+  const what = c.splice ? `Chord force across the splice line, N = Σ F<sub>i</sub>(u<sub>i</sub> · u<sub>${esc(P.members[R.adv.spl.i0].id)}</sub>) over the members whose fastener centroid lies on the ${esc(P.members[R.adv.spl.i0].id)} side of the splice line (${sp ? sp.right.map(i => esc(P.members[i].id)).join(', ') : '—'}; free body; tension +). LRFR only: the LFR rating (MBE 6B, FHWA-IF-09-014) checks the splice through the Whitmore checks of the chord members, as before` : c.mem != null ? `Member force F (tension +), as entered` : c.chord ? `Chord force difference ΔF = Σ F<sub>i</sub>(u<sub>i</sub> · u<sub>${esc(P.members[c.chord.i0].id)}</sub>) (+ toward ${esc(P.members[c.chord.i0].id)})` : `Shear along the plane, V = Σ F<sub>i</sub>(u<sub>i</sub> · e) over the loaded-side members (${R.planes[c.plane].mem.map(i => esc(P.members[i].id)).join(', ')})`;
@@ -3173,0 +3339 @@ function renderChecks() {
+  h += `<h3 class="grp-hd">Advisory checks (not in the governing rating factor)</h3>` + advItems().map(a => card(a.id, `<span class="cid">ADV</span>${esc(a.title)}`, a.ref, a.body, advBadge(a.ratio))).join('');   // C14.4, C16-C18
@@ -3176,0 +3343,28 @@ function renderChecks() {
+/* ---------- advisory checks (C14.4, C16, C17, C18): a ratio, amber, never in the governing rating factor ---------- */
+const ADV_NOTE = 'Advisory: shown with a ratio for the engineer\'s judgment; not a rating limit state, so it never enters the governing rating factor.';
+const advBadge = q => `<span class="badge warn" title="${esc(ADV_NOTE)}">advisory${q != null && isFinite(q) ? ` ${f2(q)}` : ''}</span>`;
+const advR = q => `<span class="${q > 1 + 1e-9 ? 'n-warn' : ''}">${f2(q)}</span>`;
+const ldT = (D, f = f1) => `${f(D.DC)} / ${f(D.DW)} / ${D.LL.map(x => f(x)).join(' / ')}`;
+function advItems() { const A = R.adv, out = [], lds = `DC / DW / ${P.ll.map(c => esc(c.name)).join(' / ')}`;
+  // C16 (O3): free-edge slenderness
+  { const E = A.edges, mx = E.runs.reduce((a, r) => Math.max(a, r.ratio), 0);
+    out.push({ id: 'adv-edge', title: 'Free-edge slenderness of the gusset plate (O3)', ref: 'Std. Spec. 17th Ed. 10.16.11 (verify); FHWA-IF-09-014; not in MBE 6A.6.12.6', ratio: E.runs.length ? mx : null,
+      body: `<p class="note-p">${ADV_NOTE} Limit L<sub>g</sub>/t ≤ ${f2(R.p.edgeC)}√(E/F<sub>y</sub>) = ${f2(R.p.edgeC)}√(${f0(R.p.E)}/${f1(R.Fy)}) = ${f2(E.limR || 0)}, t = ${f4(E.t || 0)} in (thinnest plate after section loss), so L<sub>g</sub> ≤ ${f2(E.lim || 0)} in. This is the former design rule for stiffening a free edge (AASHTO Std. Spec. 17th Ed. 10.16.11, former LRFD 6.14.2.8; FHWA-IF-09-014; verify). MBE 3rd Ed. 6A.6.12.6 and NCHRP W-197 (NCHRP 12-84) did not adopt it as a rating limit: the Whitmore buckling check with L<sub>mid</sub> covers plate stability in rating.</p>
+        <p class="note-p">Free edge: a run of the plate outline that is not beside a member, i.e. outside every member outline (width in the plate plane, from the member end outward) and outside the strip of every fastener field (outer holes across, from the row nearest the WP outward). L<sub>g</sub> is measured along the outline, corners included (conservative). The member widths are the drawing inputs.</p>
+        ${E.runs.length ? `<div class="tscroll"><table class="tbl narrow"><thead><tr><th>Free edge</th><th>From (x, y)</th><th>To (x, y)</th><th class="right">L<sub>g</sub> (in)</th><th class="right">L<sub>g</sub>/t</th><th class="right">Ratio</th></tr></thead><tbody>${E.runs.map((r, k) => `<tr><td class="lbl">E${k + 1}: ${esc(r.fromN.join(', ') || 'plate')} to ${esc(r.toN.join(', ') || 'plate')}</td><td>${f2(r.a[0])}, ${f2(r.a[1])}</td><td>${f2(r.b[0])}, ${f2(r.b[1])}</td><td class="val">${f2(r.L)}</td><td class="val">${f1(r.Lt)}</td><td class="val">${advR(r.ratio)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="note-p">No free edge: the whole outline is beside members.</p>'}` }); }
+  // C17 (O4): eccentric fastener groups
+  { const ec = A.ecc;
+    out.push({ id: 'adv-ecc', title: 'Eccentric fastener groups (O4)', ref: 'Judgment; LRFD 10th Ed. 6.13.1 (verify)', ratio: null, flag: ec.length,
+      body: `<p class="note-p">${ADV_NOTE} e = offset of the centroid of a member's holes from its work line. A note is given when |e| exceeds the larger of ${f3(R.p.eccTol)} in and ${f1(R.p.eccPct)} % of the across spread of the outer holes. The checks assume the fasteners share the member force equally; the eccentric moment M = F e is not included in fastener shear or bearing. Where it matters, check the group for eccentric shear (for example by the elastic or instantaneous-centre method). Plates of different thickness: every plate resistance is computed with its own thickness and added, which shares the force in proportion to each plate's resistance (closed, fix log C17).</p>
+        ${ec.length ? `<div class="tscroll"><table class="tbl narrow"><thead><tr><th>Member</th><th class="right">e (in)</th><th class="right">Tolerance (in)</th><th class="right">M = F e, ${lds} (kip-in)</th><th class="right">Largest factored M (kip-in)</th></tr></thead><tbody>${ec.map(q => `<tr><td class="lbl">${esc(q.id)}</td><td class="val n-warn">${f3(q.e)}</td><td class="val">${f3(q.tol)}</td><td class="val">${ldT(q.M)}</td><td class="val">${q.Mf ? `${f1(q.Mf.M)} <small class="n-dim">${esc(R.cases[q.Mf.j].label)}</small>` : '—'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="note-p">No fastener group is offset from its work line by more than the tolerance.</p>'}` }); }
+  // C14.4 (O1) and C18 (O16): combined actions on a plane
+  A.pint.forEach(q => { const mx = Math.max(q.g1 ? q.g1.r1 : 0, q.g16 ? q.g16.r16 : 0), meths = activeMeth();
+    const rows = q.rows.filter(r => meths.includes(R.cases[r.j].meth));
+    out.push({ id: 'adv-' + q.key, title: `${q.key === 'SPL' ? 'Chord splice line' : q.key}: combined shear, normal force and moment${q.hasN ? ' (O1, O16)' : ' (O1)'}`, ref: 'NCHRP W-197; Astaneh-Asl (1998); Thornton / AISC plate interaction (verify)', ratio: mx,
+      body: `<p class="note-p">${ADV_NOTE} ${esc(q.nm)}. Forces on the ${q.key === 'SPL' ? 'splice line from the members on one side' : 'plane from the loaded-side members'} (every member force acts along its work line through the WP): N normal to the plane (tension +), V along it, M about the centroid of the gross ${q.key === 'SPL' ? 'section (all plates crossing the line)' : 'plane'}.${q.note === 'heel' ? ' Heel joint: the end-post component normal to this plane is the force the shear-only check leaves out (O16).' : ''}</p>
+        <p class="note-p"><b>Shear with normal force (O16)</b>: (V/V<sub>r</sub>)² + (N/N<sub>r</sub>)² ≤ 1, V<sub>r</sub> = shear resistance of the plane (lower of shear yielding with Ω and shear fracture, MBE 3rd Ed. 6A.6.12.6.6), N<sub>r</sub> = φ<sub>y</sub>F<sub>y</sub>A<sub>g</sub> of the plane (plate interaction as used by Thornton and in AISC practice; verify). ${q.hasN ? '' : 'Not shown: no normal force on this plane.'}<br><b>Shear, normal force and moment (O1)</b>: M/M<sub>r</sub> + (N/N<sub>r</sub>)² + (V/V<sub>r</sub>)⁴ ≤ 1, M<sub>r</sub> = φ<sub>y</sub>F<sub>y</sub>Z (Z = plastic section modulus of the gross plane) (Astaneh-Asl 1998 plate interaction; the combined check discussed in NCHRP W-197, not adopted in MBE 6A.6.12.6; verify). Factored demand at RF = 1 for each rating case (dead load against the live load: minimum factors, as in the rating); LRFR resistances × φ<sub>c</sub>φ<sub>s</sub>.</p>
+        <div class="tscroll"><table class="tbl narrow"><thead><tr><th>Unfactored</th><th class="right">${lds}</th></tr></thead><tbody><tr><td class="lbl">N (kip)</td><td class="val">${ldT(q.N)}</td></tr><tr><td class="lbl">V (kip)</td><td class="val">${ldT(q.V)}</td></tr><tr><td class="lbl">M (kip-in)</td><td class="val">${ldT(q.M)}</td></tr></tbody></table></div>
+        <p class="note-p">Gross section: A<sub>g</sub> = ${f3(q.S.A)} in², centroid at ${f3(q.S.yb)} in along the line, ΣF<sub>y</sub>A<sub>g</sub> = ${f1(q.S.Py)} kip, F<sub>y</sub>Z = ${f1(q.S.Mp)} kip-in. ${meths.map(m => `${METH[m]}: V<sub>r</sub> = ${f1(q.res[m].Vr)} kip, N<sub>r</sub> = ${f2(q.res[m].phi)}(${f1(q.S.Py)}) = ${f1(q.res[m].Nr)} kip, M<sub>r</sub> = ${f2(q.res[m].phi)}(${f1(q.S.Mp)}) = ${f1(q.res[m].Mr)} kip-in`).join('; ')}.</p>
+        <div class="tscroll"><table class="tbl narrow"><thead><tr><th>Rating case</th><th class="right">N (kip)</th><th class="right">V (kip)</th><th class="right">M (kip-in)</th>${q.hasN ? '<th class="right">(V/V<sub>r</sub>)² + (N/N<sub>r</sub>)²</th>' : ''}<th class="right">M/M<sub>r</sub> + (N/N<sub>r</sub>)² + (V/V<sub>r</sub>)⁴</th></tr></thead><tbody>${rows.map(r => `<tr><td class="lbl">${esc(R.cases[r.j].label)}</td><td class="val">${f1(r.n)}</td><td class="val">${f1(r.v)}</td><td class="val">${f1(r.m)}</td>${q.hasN ? `<td class="val">${advR(r.r16)}</td>` : ''}<td class="val">${advR(r.r1)}</td></tr>`).join('')}</tbody></table></div>` }); });
+  return out; }
+const advLine = a => a.ratio != null ? `ratio ${f2(a.ratio)}${a.ratio > 1 + 1e-9 ? ' (exceeds 1.00)' : ''}` : a.flag ? `${a.flag} member${a.flag > 1 ? 's' : ''} flagged` : 'nothing flagged';
@@ -3178,0 +3373 @@ document.addEventListener('click', e => { const g = e.target.closest('[data-goto
+document.addEventListener('click', e => { const g = e.target.closest('[data-goadv]'); if (g) { e.preventDefault(); const id = g.dataset.goadv; setOTab('checks'); delete P.ui.col[id]; applyCollapse(); setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80); } });   // advisory checks
@@ -3255 +3450 @@ function methodHtml() { return `<div class="man-part active">
-  <li><b>Whitmore section:</b> lines at θ<sub>W</sub> (default 30°) spread from the outer fasteners of the row farthest from the WP to the row nearest it; W = g<sub>s</sub> + 2L tan θ<sub>W</sub>, clipped at the plate edges (not at adjacent members; a warning is given). Net width deducts d<sub>h</sub> + Δ for every hole on the section.</li>
+  <li><b>Whitmore section:</b> lines at θ<sub>W</sub> (default 30°) spread from the outer fasteners of the row farthest from the WP to the row nearest it; W = g<sub>s</sub> + 2L tan θ<sub>W</sub>, clipped at the plate edges. Where it crosses an adjacent member or that member's fastener lines it is not clipped: the full section is used, as in the NCHRP 12-84 research behind MBE 3rd Ed. 6A.6.12.6 (NCHRP W-197; MBE 6A.6.12.6.7, 6A.6.12.6.8, verify; fix log C15). Only the gusset plate area is counted. An information warning names the member crossed. Net width deducts d<sub>h</sub> + Δ for every hole on the section.</li>
@@ -3270 +3465 @@ function methodHtml() { return `<div class="man-part active">
-  <h3>Summing the two plates</h3><p>Member forces are entered for the whole joint (both gusset plates). Plate resistances (bearing, Whitmore, block shear, buckling, shear planes) are computed for each plate with its own thickness after section loss and added. Fastener shear counts one shear plane per plate for fasteners in single shear on each face (N = fasteners per plate × number of plates), or two shear planes per fastener when the fasteners pass through both plates (N = fasteners per plate × 2). This assumes the member force divides between the plates in proportion to their resistances (equal plates share equally).</p>
+  <h3>Summing the two plates</h3><p>Member forces are entered for the whole joint (both gusset plates). Plate resistances (bearing, Whitmore, block shear, buckling, shear planes) are computed for each plate with its own thickness after section loss and added. Fastener shear counts one shear plane per plate for fasteners in single shear on each face (N = fasteners per plate × number of plates), or two shear planes per fastener when the fasteners pass through both plates (N = fasteners per plate × 2). This assumes the member force divides between the plates in proportion to their resistances (equal plates share equally); for plates of different thickness this is the rational assumption, and it is what summing the per-plate resistances gives (fix log C17).</p>
@@ -3271,0 +3467,9 @@ function methodHtml() { return `<div class="man-part active">
+  <h3>Chord spliced at the joint <span class="badge warn" title="Article and equation numbers as recalled; verify">verify</span></h3><p>Each chord member is checked like a web member for its full force through the gusset plates (as before). With two or more chord members the splice section is also checked (LRFR, MBE 3rd Ed. 6A.6.12.6.9, NCHRP W-197; fix log C14). The splice line runs through the WP perpendicular to the right-hand chord. Its section is every plate crossing it: the gusset plates (the parts of the line inside the outline, Σt) and the optional splice plates (flange plates across the gusset plane, area taken at their centroid; web plates in the gusset plane, width along the line). With no splice plates entered only the gusset plates are counted, which is conservative where splice plates exist.</p>
+  <ul><li><b>Demand:</b> free body of the members whose fastener centroid lies on the right-hand side of the line: N = Σ F<sub>i</sub>(u<sub>i</sub> · u<sub>chord</sub>) (tension +). Every member force acts along its work line through the WP, so the force on the splice section acts at the chord work line, at e = |ȳ| from the centroid of the section.</li>
+  <li><b>Compression (SPL-C):</b> φ<sub>cs</sub>P<sub>n</sub> = φ<sub>cs</sub>F<sub>cr</sub>(1/A<sub>g</sub> + e/S<sub>g</sub>)<sup>−1</sup>, i.e. the eccentric chord force produces F<sub>cr</sub> at the extreme fibre on the side of the eccentricity (S<sub>g</sub> = I/c to that fibre). F<sub>cr</sub> = F<sub>y</sub> (lowest of the plates) when K<sub>sp</sub>l/r ≤ 25, otherwise from LRFD 6.9.4.1.1; l = centre-to-centre distance between the first fastener lines of the two chords; r = t<sub>min</sub>/√12. φ<sub>cs</sub> = 0.85 and K<sub>sp</sub> = 0.65 are least-certain parameters. The Whitmore buckling check of the chord members is kept (MBE commentary may exclude it for a compression chord splice; keeping it is conservative).</li>
+  <li><b>Tension (SPL-TY, SPL-TF):</b> φ<sub>y</sub>ΣF<sub>y</sub>A<sub>g</sub> on the splice line, and φ<sub>u</sub>UΣF<sub>u</sub>A<sub>n</sub> on the line through the first fastener row of each chord (the lower governs): gusset plates with the holes on that line (straight line), splice plates with their holes across, each A<sub>n</sub> ≤ 0.85A<sub>g</sub> when that switch is on. Eccentricity is not included in tension (it is in the advisory combined check).</li>
+  <li><b>LFR:</b> no additional check: FHWA-IF-09-014 rates a chord splice through the Whitmore checks of the chord members, which the tool makes.</li></ul>
+  <h3>Advisory checks (not in the rating factor)</h3><p>Shown with a ratio for the engineer's judgment; they never enter the governing rating factor. Factored demand at RF = 1 for each rating case (as in the rating), resistances × φ<sub>c</sub>φ<sub>s</sub> for LRFR.</p>
+  <ul><li><b>Combined actions on a plane (O1, O16):</b> each partial shear plane and the chord splice line: N, V and M about the centroid of the gross plane. (V/V<sub>r</sub>)² + (N/N<sub>r</sub>)² ≤ 1 where the plane carries a normal force (heel joints in particular), and M/M<sub>r</sub> + (N/N<sub>r</sub>)² + (V/V<sub>r</sub>)⁴ ≤ 1 (Astaneh-Asl 1998, as discussed in NCHRP W-197); V<sub>r</sub> = the plane's shear resistance (MBE 6A.6.12.6.6), N<sub>r</sub> = φ<sub>y</sub>F<sub>y</sub>A<sub>g</sub>, M<sub>r</sub> = φ<sub>y</sub>F<sub>y</sub>Z. Verify.</li>
+  <li><b>Free-edge slenderness (O3):</b> L<sub>g</sub>/t ≤ 2.06√(E/F<sub>y</sub>) for each free edge (AASHTO Std. Spec. 17th Ed. 10.16.11, former LRFD 6.14.2.8; FHWA-IF-09-014; verify), t = thinnest plate after loss. Not an MBE rating limit. A free edge is a run of the outline outside every member outline and every fastener-field strip; L<sub>g</sub> is measured along the outline.</li>
+  <li><b>Eccentric fastener groups (O4):</b> offset e of the hole centroid from the work line larger than max(1/4 in, 5 % of the across spread of the outer holes): the eccentric moment F e is reported; the checks keep equal sharing.</li></ul>
@@ -3405 +3609,2 @@ function crInputs() {
-  return [{ t: 'Gusset plates and rating basis', h: plates }, { t: 'Plate outline', h: poly }, { t: 'Members and fasteners', h: mem }, ...(cus.length ? [{ t: 'Custom hole patterns', h: holes }] : []), { t: 'Member forces', h: frc }];
+  const spt = spliceList().length ? `<table class="cr-tbl cr-wide"><thead><tr><th>Splice plate</th><th>Number</th><th>Lies</th><th>b (in)</th><th>t (in)</th><th>F<sub>y</sub> / F<sub>u</sub> (ksi)</th><th>Offset (in)</th><th>Holes across</th></tr></thead><tbody>${spliceList().map((q, i) => `<tr><td>${i + 1}</td><td class="n">${esc(q.n)}</td><td>${q.orient === 'web' ? 'web (in the gusset plane)' : 'flange (across the gusset plane)'}</td><td class="n">${f3(num(q.w))}</td><td class="n">${f4(num(q.t))}</td><td class="n">${f1(num(q.Fy))} / ${f1(num(q.Fu))}</td><td class="n">${f3(num(q.y))}</td><td class="n">${esc(q.nh)}</td></tr>`).join('')}</tbody></table>${P.chord === 'spliced' ? '' : '<p class="cr-note">Not used: the chord is continuous.</p>'}` : '';   // C14
+  return [{ t: 'Gusset plates and rating basis', h: plates }, { t: 'Plate outline', h: poly }, ...(spt ? [{ t: 'Chord splice plates', h: spt }] : []), { t: 'Members and fasteners', h: mem }, ...(cus.length ? [{ t: 'Custom hole patterns', h: holes }] : []), { t: 'Member forces', h: frc }];
@@ -3412 +3617 @@ function buildReport(o) {
-  body += `<section class="cr-sec">${H1('Objectives')}<p class="cr-p">Rate the gusset-plate connection at ${esc(mt.joint || 'the panel point')} for ${activeMeth().map(m => m === 'lrfr' ? 'LRFR (AASHTO MBE 6A.6.12.6)' : 'LFR (AASHTO MBE 6B, FHWA-IF-09-014)').join(' and ')}: fastener shear, bearing, Whitmore tension yielding and fracture, block shear, Whitmore compression buckling with L<sub>mid</sub>, and partial shear planes.</p>
+  body += `<section class="cr-sec">${H1('Objectives')}<p class="cr-p">Rate the gusset-plate connection at ${esc(mt.joint || 'the panel point')} for ${activeMeth().map(m => m === 'lrfr' ? 'LRFR (AASHTO MBE 6A.6.12.6)' : 'LFR (AASHTO MBE 6B, FHWA-IF-09-014)').join(' and ')}: fastener shear, bearing, Whitmore tension yielding and fracture, block shear, Whitmore compression buckling with L<sub>mid</sub>, partial shear planes${R.checks.some(c => c.splice) ? ', and the chord splice (LRFR)' : ''}. Advisory checks (combined actions on planes, free-edge slenderness, eccentric fastener groups) are reported with a ratio and do not enter the rating factor.</p>
@@ -3418,0 +3624 @@ function buildReport(o) {
+  if (o.checks) { body += `<section class="cr-sec">${H1('Advisory checks (not in the rating factor)')}<p class="cr-p">${esc(ADV_NOTE)}</p>`; advItems().forEach(a => { body += `<div class="cr-sub">${H2(a.title, a.ref, 'cr-' + a.id)}<div class="cr-body">${a.body}</div><div class="cr-line cr-res"><div class="cr-d">Advisory result:</div><div class="cr-m"><b>${advLine(a)}</b></div><div class="cr-r"><b>ADVISORY</b></div></div></div>`; }); body += `</section>`; }   // C14.4, C16-C18
```

#### How verified (C14 to C18)

- `node --check` on all 7 inline scripts: pass.
- **Engine in node, main (0c5a03e) against the branch** (`gb2/cmp.js`).
  - Models (37): the 17-model custom suite of C12.3/C13; the default, the validation model and the default with chord = spliced; all 7 DXF templates with forces; the t5, t4d, t4v and t3 templates and the validation model with chord = spliced.
  - Every existing check: identical capacities and RFs.
  - Governing RF: no change in any model.
  - New SPL checks only in the spliced models (C14.6). Warning text changes only for O2 and the spliced-chord note, plus the new splice warnings (straddling member).
- **Hand checks:**
  - C14.5 cases 1 to 3, C16, C17 and C18 were computed by hand (above) and match the engine (`gb2/case.js`, `gb2/hand.js`).
  - C17 plate-loss case: WY 460.61 kip.
- **Chromium (Playwright; MathJax 3.2.2 and three.js r128 served locally), main against the branch** (`gb2/ui.mjs`).
  - 18 models: 15 representative suite models plus the t5 and t3 templates spliced and check case 1. Tabs compared: Summary, Checks, Rating, Report, Method, Validation and Code parameters, plus the autosave (`gb2/an.js`).
    - Rating tab: identical except the three new SPL rows in the spliced models.
    - Summary / Checks / Report: the new advisory section, the new SPL cards, renumbered card numbers and the reworded warnings; nothing removed otherwise.
    - Autosave: identical project data; the only difference is `ui.otab` (timing of the debounced save).
    - No MathJax errors. No page or console errors.
  - Splice plate entered through the UI (2 web plates 8 × 3/8 at −2.5, 2 holes):
    - SPL-C RF 1.944 / 2.520;
    - saved as `splice: { plates: [{ n: 2, orient: "web", w: 8, t: 0.375, Fy: 36, Fu: 58, y: -2.5, nh: 2 }] }`;
    - deleting the plate removes the `splice` field from the saved data.
  - Screenshots reviewed: sidebar splice inputs, SPL-C card, advisory cards (splice line, free edge), summary advisory card, drawing (splice line, amber free edge), report advisory section, heel SP1 advisory and heel drawing.
- **Other copies:** none.
- **Open items after C18:**
  - C14.7 items 1 to 3 (chord splice provision text, Whitmore buckling at a compression splice, splice demand definition).
  - C15: confirm the MBE text on adjacent members.
  - Confirm the advisory formulas and tolerances (C14.4, C16, C17, C18) and whether any should become rating checks.
  - O8 and O13 (engineer's own action) stay open.

## 2026-10-19 — PR: claude/aashto10-gusset (PR #327: https://github.com/mlococo88/All-Structural/pull/327)

### C19. Resistance-factor citations: φ<sub>c</sub>, φ<sub>vy</sub> and φ<sub>cs</sub> attributed to MBE 3rd Ed. (rating values) instead of LRFD 10th Ed. 6.5.4.2; filler article renumbered 6.13.6.1.5 → 6.13.6.1.4   [citations and labels only; no φ value and no computed result changes]

**Engineer decision 2026-10-19:** the LRFR rating keeps the MBE 3rd Ed. resistance factors: Whitmore compression φ<sub>c</sub> = 0.90, shear yielding φ<sub>vy</sub> = 1.00, chord splice φ<sub>cs</sub> = 0.85. No φ value changes.

**Problem (citation only):**
- φ<sub>c</sub> = 0.90 and φ<sub>vy</sub> = 1.00 were cited to "LRFD 10th Ed. 6.5.4.2". That article (10th Ed., checked against the 10th Ed. text) lists *design* factors for truss gusset plates that differ: φ<sub>cg</sub> = 0.75 (compression), φ<sub>vy</sub> = 0.80 (shear yielding), φ<sub>cs</sub> = 0.65 (chord splice). The tool's values are the MBE rating values, so the citation now names the MBE article the tool already used for each check (φ<sub>c</sub>: MBE 6A.6.12.6.8, the Whitmore compression article already cited by `K` and the WB check; φ<sub>vy</sub>: MBE 6A.6.12.6.6, already cited). φ<sub>cs</sub> already cited MBE (Table 6A.6.12.6.2-1, 6A.6.12.6.9, verify); that reference and its "verify" flag are kept, and only the note on the LRFD design value is added.
- The filler reduction was cited to LRFD 6.13.6.1.5; in the 10th Ed. fillers are Art. 6.13.6.1.4 (Eq. 6.13.6.1.4-1; checked against the 10th Ed. text; there is no 6.13.6.1.5). Same factor (1 + γ)/(1 + 2γ), same 0.25 in. threshold.
- Kept unchanged: "AASHTO LRFD 10th Ed. (2024)" for the resistance equations verified in the 2026-10-19 inventory (6.13.2.7, 6.13.2.9, 6.13.4, 6.13.5.2, 6.13.5.3, 6.14.2.8, 6.8.3, 6.9.4.1.x) and the other 6.5.4.2 citations whose values agree with the 10th Ed. (φ<sub>s</sub> bolts 0.80, φ<sub>bb</sub> 0.80, φ<sub>y</sub> 0.95, φ<sub>u</sub> 0.80, φ<sub>bs</sub> 0.80, φ<sub>vu</sub> 0.80).

**Governing provisions:** AASHTO MBE 3rd Ed. 6A.6.12.6.6 (shear), 6A.6.12.6.8 (Whitmore compression), Table 6A.6.12.6.2-1 / 6A.6.12.6.9 (chord splice, verify); AASHTO LRFD BDS 10th Ed. (2024) Art. 6.5.4.2 (design factors, not used for rating) and Art. 6.13.6.1.4 / Eq. 6.13.6.1.4-1 (fillers).

#### Where (anchors) and exact code

1. `PARAMS` (approx. line 1233), anchor `['fillT', 'both'`: reference `'LRFD 10th Ed. 6.13.6.1.5'` → `'LRFD 10th Ed. 6.13.6.1.4'`.
2. `PARAMS` (approx. line 1234), anchor `['fillRv', 'both'`: reference `'LRFD 10th Ed. 6.13.6.1.5 (written for bolts)'` → `'LRFD 10th Ed. 6.13.6.1.4 (written for bolts)'`.
3. `PARAMS` (approx. line 1248), anchor `['phiC', 'lrfr'`:
   - Before: `['phiC', 'lrfr', 'LRFR resistance factors', '\\phi_c', 'Compression, Whitmore section', 0.90, '', 'LRFD 10th Ed. 6.5.4.2', 0, ''],`
   - After: `['phiC', 'lrfr', 'LRFR resistance factors', '\\phi_c', 'Compression, Whitmore section', 0.90, '', 'MBE 3rd Ed. 6A.6.12.6.8 (rating value; LRFD 10th Ed. 6.5.4.2 design value 0.75 not used)', 0, 'Engineer decision 2026-10-19: the rating keeps the MBE 3rd Ed. value. For design of truss gusset plates in compression, LRFD 10th Ed. 6.5.4.2 gives a lower factor (0.75); it is not used for rating.'],`
4. `PARAMS` (approx. line 1249), anchor `['phiVY', 'lrfr'`:
   - Before: `['phiVY', 'lrfr', 'LRFR resistance factors', '\\phi_{vy}', 'Shear yielding, gross plane', 1.00, '', 'LRFD 10th Ed. 6.5.4.2; MBE 6A.6.12.6.6', 1, ''],`
   - After: `['phiVY', 'lrfr', 'LRFR resistance factors', '\\phi_{vy}', 'Shear yielding, gross plane', 1.00, '', 'MBE 3rd Ed. 6A.6.12.6.6 (rating value; LRFD 10th Ed. 6.5.4.2 design value 0.80 not used)', 1, 'Engineer decision 2026-10-19: the rating keeps the MBE 3rd Ed. value. For design of truss gusset plates in shear yielding, LRFD 10th Ed. 6.5.4.2 gives a lower factor (0.80); it is not used for rating.'],`
5. `PARAMS` (approx. line 1252), anchor `['phiCS', 'lrfr'`:
   - Before (reference and note): `'MBE 3rd Ed. Table 6A.6.12.6.2-1, 6A.6.12.6.9 (verify); NCHRP W-197', 1, 'Value as reported for the chord-splice resistance factor of NCHRP W-197 / MBE; the printed table was not available.'`
   - After: `'MBE 3rd Ed. Table 6A.6.12.6.2-1, 6A.6.12.6.9 (verify); NCHRP W-197 (rating value; LRFD 10th Ed. 6.5.4.2 design value 0.65 not used)', 1, 'Value as reported for the chord-splice resistance factor of NCHRP W-197 / MBE; the printed table was not available. Engineer decision 2026-10-19: the rating keeps the MBE 3rd Ed. value. For design of truss gusset plate chord splices, LRFD 10th Ed. 6.5.4.2 gives a lower factor (0.65); it is not used for rating.'`
6. Fastener-shear capacity builder, `R<sub>F</sub>` where-row (approx. line 1737), anchor `'Filler factor (no filler)'`: `'', 'LRFD 6.13.6.1.5')];` → `'', 'LRFD 6.13.6.1.4')];`.
7. `capWB` where-row (approx. line 1784):
   - Before: `wr('φ<sub>c</sub>', 'Resistance factor, compression', f2(phi), '', lrfr ? 'LRFD 6.5.4.2' : 'Std. Spec. 10.54.1.1')`
   - After: `wr('φ<sub>c</sub>', lrfr ? 'Resistance factor, compression (MBE rating value; the LRFD 10th Ed. 6.5.4.2 design value for truss gusset plates, 0.75, is not used)' : 'Resistance factor, compression', f2(phi), '', lrfr ? 'MBE 6A.6.12.6.8' : 'Std. Spec. 10.54.1.1')`
8. Shear-plane builder, `kind === 'pvy'` where-row (approx. line 1789):
   - Before: `wr('φ<sub>vy</sub>', 'Resistance factor, shear yielding', f2(phi), '', lrfr ? 'LRFD 6.5.4.2' : 'FHWA-IF-09-014')`
   - After: `wr('φ<sub>vy</sub>', lrfr ? 'Resistance factor, shear yielding (MBE rating value; the LRFD 10th Ed. 6.5.4.2 design value for truss gusset plates, 0.80, is not used)' : 'Resistance factor, shear yielding', f2(phi), '', lrfr ? 'MBE 6A.6.12.6.6' : 'FHWA-IF-09-014')`
9. `capSPC` where-row (approx. line 1883):
   - Before: `wr('φ<sub>cs</sub>', 'Resistance factor, chord splice', f2(phi), '', 'MBE Table 6A.6.12.6.2-1 (verify)')`
   - After: `wr('φ<sub>cs</sub>', 'Resistance factor, chord splice (MBE rating value; the LRFD 10th Ed. 6.5.4.2 design value for truss gusset plate chord splices, 0.65, is not used)', f2(phi), '', 'MBE Table 6A.6.12.6.2-1 (verify)')`
10. `methodHtml()`, Rating paragraph (approx. line 3476), anchor `<h3>Rating</h3><p>LRFR: RF = `: after the LRFR RF sentence ending `/(γ<sub>LL</sub>(LL+IM)).` insert: ` LRFR resistance factors for the gusset plate: the MBE 3rd Ed. rating values are used (φ<sub>c</sub> = 0.90 Whitmore compression, MBE 6A.6.12.6.8; φ<sub>vy</sub> = 1.00 shear yielding, MBE 6A.6.12.6.6; φ<sub>cs</sub> = 0.85 chord splice, MBE 6A.6.12.6.9, verify), by engineer decision 2026-10-19. The LRFD 10th Ed. 6.5.4.2 factors for designing truss gusset plates are lower (0.75, 0.80 and 0.65) and are not used here.`

#### Check case (unchanged before and after)

Built-in validation model (Validation tab):
- Whitmore buckling, LRFR: φ<sub>c</sub>P<sub>n</sub> = 0.90 × 2 × 0.6580<sup>0.6037</sup> × 36 × 7.696. By hand: 0.658<sup>0.6037</sup> = e<sup>0.6037 × ln 0.658</sup> = e<sup>−0.2527</sup> = 0.7767; 36 × 7.696 = 277.06; × 0.7767 = 215.19; × 2 = 430.38; × 0.90 = 387.3 kip. Tool: 387.35 kip before and after (Validation tab hand value 387.36, match).
- Shear-plane yield SP1-Y, LRFR: φ<sub>vy</sub>V<sub>ny</sub> = 1.00 × 0.58 × 36 × 40 × 1.0 × 0.88 = 734.98 kip. Tool: 734.98 kip before and after.

#### How verified (C19)

- `node tests/check-syntax.mjs "Gusset Plate Rating.html"`: all scripts pass.
- Chromium (Playwright, tests/lib.mjs `openPage`), origin/main (12b90f7) against the branch:
  - `GPR.compute` on the default model, the validation model and the default with chord = spliced: every numeric leaf of the result identical (15 799, 8 277 and 16 894 values).
  - Text of every tab (Summary, Checks, Rating, Code parameters, Validation, Method, Report), chord continuous and spliced: Summary, Rating and Validation identical; Checks, Code parameters, Method and Report differ only in the reference / label lines listed above. No console or page errors.
- Saved data: no key, field or format changed (PARAMS keys and defaults unchanged).
- **Other copies:** none.
- **Open items:** the MBE article numbers keep their existing flags (φ<sub>cs</sub>: Table 6A.6.12.6.2-1 / 6A.6.12.6.9 "verify"); the printed MBE 3rd Ed. was not available to confirm them.

## 2026-10-22 — PR: claude/sbd-1-embed (SBD1: GirderDetail renamed to Steel Bridge Design.html and ST-Girder embedded in it; engineer-approved cross-tool rename; PR #410: https://github.com/mlococo88/All-Structural/pull/410)

### SBD1-a. Comment: GirderDetail's file name   [comment only]
- Anchor `Gusset Plate Rating: user interface (layout and calc-sheet style follow GirderDetail,`: before `Steel Bridge Beam Modules.html)`, after `Steel Bridge Design.html)`. No code changed.

## 2026-11-01 — PR: claude/rpt-gusset — "Report (shared viewer)" tab: the calculation report in the shared viewer, next to the existing Report tab (GPRP; display only, no calculation change) (PR #571: https://github.com/mlococo88/All-Structural/pull/571)

Line numbers are approximate; search for the anchor text. Every code site is tagged `GPRP`.

### GPRP. "Report (shared viewer)" output tab (shared/report.js, shared/steps.js; KaTeX 0.16.9)   [display only]
- **Task (report rollout, 2026-11-01):** migrate this tool's report (the in-app viewer `shared/report.js` was modelled on) to the shared viewer, keeping its look and every feature; compare the two side by side; replace the old viewer only if equivalent.
- **Engineer decisions (2026-11-01):** KaTeX 0.16.9 is added for the shared-viewer report (the other tabs keep MathJax 3.2.2); old reports stay for now and are retired tool by tool after the engineer accepts the new ones. So the existing **Report** tab is **not** replaced: the shared-viewer report is a second tab, "Report (shared viewer)", for the side-by-side review. The old tab, its Print and the header "Print report" button are unchanged.
- **Loads:** after the Google Fonts links: KaTeX 0.16.9 css and js (cdnjs, `defer`; the same files as `apps/steel-bridge/index.html`), `shared/steps.js`, `shared/report.js` (classic scripts, relative path).
- **Tab:** button `data-tab="report2"` after Report; panel `#tab-report2`; `renderTab` maps `report2` to `renderReport2Tab` (always rebuilt, no MathJax pass); `crMarkStale` rebuilds it 600 ms after an input change while it is shown.
- **Content (nothing recomputed):** `gprModel()` takes the existing report, `buildReport(crOpts())` (the same HTML as the Report tab, before MathJax), and walks it:
  - `section.cr-sec` → section; `.cr-sub` with its `.cr-h2row` → subsection (title, the right-hand reference such as "contains parameters to verify", and its id as key); text before the first subsection → "Overview";
  - each `.eq-block` → one worked step per `\[…\]` line (label: the block title, "(k of n)" when it has several lines; reference on the first; the TeX is the tool's own, set by KaTeX); its "where" list → a table (Symbol, Description, Value, Source);
  - the "Lowest rating factor" / "Advisory result" line → a result step; for a limit state its value is the tool's `minRF(c).r.RF` with OK / NG as the old line's "RF ≥ 1.00" / "RF < 1.00" (ERROR and ADVISORY lines keep their text);
  - tables → tables (governing rows bold, RF colour classes kept, longer than 14 rows lazy), alerts / paragraphs / lists → notes, the drawing SVG and the 3D snapshot → figures with their captions;
  - inline TeX `\(…\)` and `<sub>` / `<sup>` in text and cells → the shared notation (built-in renderer).
- **Features kept (side by side):**
  - section chooser chips (Inputs, Code parameters, Derived geometry, Limit states worked, Rating summary, Drawing, Validation, Appendix: method) and the 3D snapshot chip, through the viewer's `controls` slot: they write `P.ui.rpt` / the 3D setting exactly as the Report tab does (the two tabs share the choice);
  - the Detail selector (every rating case worked / lowest rating case only), same field;
  - navigation tree, numbering n / n.m, collapse per heading, Expand all / Collapse all, collapsed headings kept between rebuilds (in memory);
  - title block (Project No / Computed by / Date / Description / Checked by / Date, 3 per row), cover (joint, project, bridge), References table and contents in the front matter;
  - print: the report alone, @page running header in three boxes of two lines (Project No / Description; Computed By / Checked By; Date / Date), footer "<project>, <joint> (Gusset Plate Rating)" and "Page X of Y"; Ctrl+P on this tab prints it.
  - New in the shared viewer: search, "see §" links (keys), the topic look of worked steps.
  - Not carried over: the Checks tab's "Open in the report" links still open the old Report tab (they will point here when the old tab is retired; the subsections already carry the same keys, `cr-chk-<id>`).
- **Shared file:** `shared/report.js` gains optional `subs[].ref`, `sections[].key` / `subs[].key`, `refs` (front-matter references) and `head.center` / `head.lines` (see `fixlog/shared-report.md`).
- **Saved data:** nothing new. `P.ui.otab` may be `"report2"` (existing field, new value: an older copy of the tool shows no output tab until one is clicked). The chips and Detail write the existing `P.ui.rpt`.
- **How verified (headless Chromium; KaTeX 0.16.9 and MathJax 3.2.2 served locally):** 3 projects (default 5-member example, LRFR + LFR; LRFR only, spliced chord, 12 % / 8 % section loss, Detail = lowest case, title block filled; LFR only with live load × 2.2 and the method appendix):
  - side by side with the old report: the same sections in the same order; every old subsection in the same section; every equation line and result line is a worked step (172/172 + 25/25; 107/107 + 39/39; 86/86 + 25/25); the same number of tables (155, 144, 95); every number in the old report's text is in the new one as often (multiset; drawing labels excluded, the figure is the same SVG);
  - 17 / 27 / 17 lowest-RF result steps = the tool's `minRF`;
  - offline (every CDN blocked): the same structure with the built-in renderer (0 KaTeX spans), MathJax tabs unaffected;
  - 0 unresolved or duplicate references, 0 KaTeX errors, no NaN / undefined, 0 console errors;
  - main vs branch: the text of every other tab, the old Report tab included, is identical;
  - Ctrl+P on the new tab: the report alone, the three-box two-line header with the title-block values (PDF checked; old and new PDFs saved side by side).
  - `node tests/check-syntax.mjs "Gusset Plate Rating.html"` passes; `node tests/engine/run.mjs report steps steps-groups report-wiring` passes.
- **Other copies:** none. `shared/README.md` lists the tool as a user of `steps.js` and `report.js`.
- **Open items:** retiring the old Report tab (and pointing "Open in the report" and the header Print button at the new tab) waits for the engineer's acceptance. At 390 px the tool's layout is unchanged (separate PR).

Diff (`Gusset Plate Rating.html`, `git diff -U0` against origin/main):

```diff
diff --git a/Gusset Plate Rating.html b/Gusset Plate Rating.html
index 916bda6..024cf69 100644
--- a/Gusset Plate Rating.html	
+++ b/Gusset Plate Rating.html	
@@ -6,0 +7,6 @@
+<!-- GPRP: KaTeX 0.16.9 for the "Report (shared viewer)" tab only (engineer-approved 2026-11-01; same pinned files as apps/steel-bridge/index.html; the other tabs keep MathJax),
+     and the shared worked steps and report viewer (classic scripts, relative path: keep the shared folder next to this file) -->
+<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.css">
+<script defer src="https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.js"></script>
+<script src="shared/steps.js"></script>
+<script src="shared/report.js"></script>
@@ -1198 +1204 @@ window.MathJax = { tex: { inlineMath: [['\\(','\\)']], displayMath: [['\\[','\\]
-    <button type="button" class="tab-btn active" data-tab="summary">Summary</button><button type="button" class="tab-btn" data-tab="drawing">Drawing</button><button type="button" class="tab-btn" data-tab="3d">3D</button><button type="button" class="tab-btn" data-tab="checks">Checks</button><button type="button" class="tab-btn" data-tab="rating">Rating</button><button type="button" class="tab-btn" data-tab="params">Code parameters</button><button type="button" class="tab-btn" data-tab="validation">Validation</button><button type="button" class="tab-btn" data-tab="report">Report</button><button type="button" class="tab-btn" data-tab="method">Method</button>
+    <button type="button" class="tab-btn active" data-tab="summary">Summary</button><button type="button" class="tab-btn" data-tab="drawing">Drawing</button><button type="button" class="tab-btn" data-tab="3d">3D</button><button type="button" class="tab-btn" data-tab="checks">Checks</button><button type="button" class="tab-btn" data-tab="rating">Rating</button><button type="button" class="tab-btn" data-tab="params">Code parameters</button><button type="button" class="tab-btn" data-tab="validation">Validation</button><button type="button" class="tab-btn" data-tab="report">Report</button><button type="button" class="tab-btn" data-tab="report2">Report (shared viewer)</button><button type="button" class="tab-btn" data-tab="method">Method</button>
@@ -1201 +1207 @@ window.MathJax = { tex: { inlineMath: [['\\(','\\)']], displayMath: [['\\[','\\]
-    <div class="tab-panel active" id="tab-summary"></div><div class="tab-panel" id="tab-drawing"></div><div class="tab-panel" id="tab-3d"></div><div class="tab-panel" id="tab-checks"></div><div class="tab-panel" id="tab-rating"></div><div class="tab-panel" id="tab-params"></div><div class="tab-panel" id="tab-validation"></div><div class="tab-panel" id="tab-report"></div><div class="tab-panel" id="tab-method"></div>
+    <div class="tab-panel active" id="tab-summary"></div><div class="tab-panel" id="tab-drawing"></div><div class="tab-panel" id="tab-3d"></div><div class="tab-panel" id="tab-checks"></div><div class="tab-panel" id="tab-rating"></div><div class="tab-panel" id="tab-params"></div><div class="tab-panel" id="tab-validation"></div><div class="tab-panel" id="tab-report"></div><div class="tab-panel" id="tab-report2"></div><div class="tab-panel" id="tab-method"></div>
@@ -3153,2 +3159,2 @@ function recompute() {
-function renderTab(t) { if (!R) return; if (R.errors.length) return; const f = { summary: renderSummary, drawing: renderDrawing, checks: renderChecks, rating: renderRating, params: renderParams, validation: renderValidation, method: renderMethod, report: renderReportTab, '3d': GP3D.render }[t]; if (!f) return;
-  if (t === 'report' || t === '3d') { f(); return; } if (DIRTY.has(t) || !$('#tab-' + t).innerHTML) { f(); DIRTY.delete(t); applyCollapse(); typeset($('#tab-' + t)); } }
+function renderTab(t) { if (!R) return; if (R.errors.length) return; const f = { summary: renderSummary, drawing: renderDrawing, checks: renderChecks, rating: renderRating, params: renderParams, validation: renderValidation, method: renderMethod, report: renderReportTab, report2: renderReport2Tab, '3d': GP3D.render }[t]; if (!f) return;   /* report2: GPRP */
+  if (t === 'report' || t === 'report2' || t === '3d') { f(); return; } if (DIRTY.has(t) || !$('#tab-' + t).innerHTML) { f(); DIRTY.delete(t); applyCollapse(); typeset($('#tab-' + t)); } }
@@ -3599 +3605 @@ function crOpts() { const r = P.ui.rpt || {}; const o = {}; CR_OPTS.forEach(([k]
-function crMarkStale() { CR_STALE = true; if (P && P.ui.otab === 'report') { clearTimeout(CR_T); CR_T = setTimeout(() => renderReportTab(), 600); } }
+function crMarkStale() { CR_STALE = true; if (P && P.ui.otab === 'report') { clearTimeout(CR_T); CR_T = setTimeout(() => renderReportTab(), 600); } if (P && P.ui.otab === 'report2') { clearTimeout(CR_T); CR_T = setTimeout(() => renderReport2Tab(), 600); } }   /* report2: GPRP */
@@ -3687,0 +3694,139 @@ window.addEventListener('resize', () => crSizeBar());
+/* ---------- Report tab in the shared viewer (GPRP, 2026-11-01) ----------
+   The calculation report in shared/report.js (the viewer modelled on this tool's own report): navigation tree, numbered
+   sections §n.m, collapse / expand, search, the same section chooser and Detail selector (P.ui.rpt, as the Report tab),
+   Print with the title block, the three-box two-line running header and page numbers. Shown on its own tab ("Report
+   (shared)") next to the existing Report tab, which is unchanged, until the engineer accepts it (2026-11-01 decision).
+   Nothing is computed here: the content is the existing report, buildReport(crOpts()), walked in order:
+     section (h2.cr-h1) -> section, subsection (cr-h2row: title and reference) -> subsection,
+     equation block (eq-block: title, reference, each \[…\] line) -> worked steps (KaTeX via SharedSteps; the TeX is the
+     tool's own), "where" table and every other table -> table, the "Lowest rating factor" line -> a result step (value:
+     the tool's minRF), paragraph / alert / list -> note, drawing and 3D snapshot -> figure.
+   KaTeX 0.16.9 (engineer-approved for this tab) sets the steps; the other tabs keep MathJax. Offline, the steps are set
+   by the shared built-in renderer. Nothing new is saved: the chooser writes P.ui.rpt as the Report tab does, and
+   collapsed sections are kept in memory (GPRP.closed). */
+const GPRP = { closed: new Set(), api: null, doc: null };
+/* TeX for running text (notes, cells): the shared built-in renderer's subset */
+function gprTex(t) {
+  let s = String(t == null ? '' : t);
+  for (let k = 0; k < 3; k++) s = s.replace(/\\(?:mathbf|boldsymbol|mathit|bm)\{([^{}]*)\}/g, '$1').replace(/\\(?:mathrm|mathsf|textrm|textbf|textit|operatorname)\{([^{}]*)\}/g, '\\text{$1}');
+  return s.replace(/\\[dt]frac/g, '\\frac').replace(/\\(?:q?quad|enspace|;|:|!)/g, '\\,').replace(/\\(?:big|Big|bigg|Bigg)[lr]?/g, '')
+    .replace(/\\neq\b/g, '\\ne').replace(/\\leq\b/g, '\\le').replace(/\\geq\b/g, '\\ge').replace(/\\(?:Rightarrow|rightarrow)\b/g, '\\to').replace(/\\displaystyle/g, '')
+    .replace(/\\(Phi|nu|kappa|xi|zeta|Gamma|Lambda|Omega|Pi|Theta|varphi|epsilon|varepsilon)\b/g, (m, x) => ({ Phi: 'Φ', nu: 'ν', kappa: 'κ', xi: 'ξ', zeta: 'ζ', Gamma: 'Γ', Lambda: 'Λ', Omega: 'Ω', Pi: 'Π', Theta: 'Θ', varphi: 'φ', epsilon: 'ε', varepsilon: 'ε' }[x]))
+    .replace(/\\%/g, '%').replace(/\$/g, '');
+}
+/* the text of an inline run: \( … \) as $…$, <sub>/<sup> as _{…}/^{…} */
+function gprInline(n) {
+  if (n.nodeType === 3) return n.textContent.replace(/\$/g, '').replace(/\[\[/g, '[ [').replace(/\\\(([\s\S]*?)\\\)/g, (m, x) => '$' + gprTex(x) + '$');
+  if (n.nodeType !== 1) return '';
+  const e = n, tag = e.tagName;
+  if (/^(SELECT|INPUT|BUTTON|TEXTAREA|SCRIPT|STYLE|svg|SVG|IMG)$/.test(tag) || e.classList.contains('badge')) return '';
+  if (tag === 'BR') return ' ';
+  if (tag === 'SUB' || tag === 'SUP') { const t = e.textContent.replace(/[$\\{}]/g, '').trim(); return t ? '$' + (tag === 'SUB' ? '_' : '^') + '{\\text{' + t + '}}$' : ''; }
+  return (e.classList.contains('wunit') && e.textContent.trim() ? ' ' : '') + [...e.childNodes].map(gprInline).join('');   // value and unit of a "where" row
+}
+const gprClean = s => String(s || '').replace(/\s+/g, ' ').replace(/\$\s*\$/g, '').trim();
+const GPR_INLINE = /^(B|I|EM|STRONG|SPAN|A|SUB|SUP|CODE|SMALL|U|BR|LABEL)$/;
+function gprTable(t) {
+  const cell = c => { const o = { t: gprClean(gprInline(c)) }; if (c.classList.contains('val') || c.classList.contains('n') || c.classList.contains('right') || c.classList.contains('wval')) o.n = true;
+    if (c.classList.contains('n-fail') || c.querySelector('.n-fail')) o.cls = 'ng'; else if (c.classList.contains('n-warn') || c.querySelector('.n-warn')) o.cls = 'hi'; else if (c.classList.contains('n-ok') || c.querySelector('.n-ok')) o.cls = 'ok';
+    if (c.colSpan > 1) o.span = c.colSpan; return o; };
+  const hr = t.tHead ? [...t.tHead.rows] : [], body = [...t.querySelectorAll(':scope>tbody>tr,:scope>tfoot>tr,:scope>tr')];
+  let head = hr.length ? [...hr[hr.length - 1].cells].map(cell) : [], rows = [];
+  hr.slice(0, -1).forEach(r => rows.push({ cells: [...r.cells].map(cell), cls: 'gov' }));
+  body.forEach(r => { const cs = [...r.cells].map(cell); if (cs.length) rows.push(r.classList.contains('gov') ? { cells: cs, cls: 'gov' } : cs); });
+  if (!head.length && !rows.length) return null;
+  return { type: 'table', head, rows, wide: (head.length || (rows[0] && (rows[0].cells || rows[0]).length) || 0) > 4 };
+}
+/* one section or subsection body -> items */
+function gprItems(root, scope, st) {
+  const items = []; let buf = '', run = null;
+  const push = it => { if (it.type !== 'steps') run = null; items.push(it); return it; };
+  const flush = () => { const t = gprClean(buf); buf = ''; if (t) push({ type: 'note', text: t }); };
+  const addStep = s => { flush(); if (!run) { run = { type: 'steps', scope, steps: [] }; items.push(run); } run.steps.push(s); };
+  const sid = lab => { const b = String(lab || 'eq').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 36) || 'eq', n = (st.ids.get(scope + '|' + b) || 0) + 1; st.ids.set(scope + '|' + b, n); return b + (n > 1 ? '-' + n : ''); };
+  const walk = el => {
+    for (const n of [...el.childNodes]) {
+      if (n.nodeType !== 1) { buf += gprInline(n); continue; }
+      const e = n, cl = e.classList, tag = e.tagName;
+      if (/^(SELECT|INPUT|BUTTON|TEXTAREA|SCRIPT|STYLE)$/.test(tag) || cl.contains('rpt-jump')) continue;
+      if (cl.contains('eq-block')) {
+        flush(); const tt = e.querySelector('.eq-title'), lab = gprClean(tt && tt.firstElementChild ? gprInline(tt.firstElementChild) : ''), ref = gprClean((e.querySelector('.eq-ref') || {}).textContent || '');
+        const lines = [...e.querySelectorAll(':scope>.eq-math')].map(m => m.textContent.trim().replace(/^\\\[/, '').replace(/\\\]$/, '').trim());
+        lines.forEach((tx, k) => addStep(SharedSteps.step({ id: sid(lab), label: (lab.replace(/\$[^$]*\$/g, m => SharedSteps.toText(m.slice(1, -1))) || 'Equation') + (lines.length > 1 ? ` (${k + 1} of ${lines.length})` : ''), sym: tx, eq: '', sub: '', value: null, unit: '', ref: k ? '' : ref })));
+        const wt = e.querySelector(':scope>.eq-where table'); if (wt) { const t = gprTable(wt); if (t) { t.caption = 'where'; t.head = ['Symbol', 'Description', 'Value', 'Source']; t.rows = t.rows.map(r => { const c = Array.isArray(r) ? r : r.cells; return [c[0], c[1], c[2], c[3] || '']; }); push(t); } }
+        continue; }
+      if (cl.contains('cr-res')) { flush();
+        const d = gprClean((e.querySelector('.cr-d') || {}).textContent || '').replace(/:$/, ''), m = gprClean(gprInline(e.querySelector('.cr-m') || e)), r = gprClean((e.querySelector('.cr-r') || {}).textContent || '');
+        const v = st.res ? st.res() : null;
+        addStep(SharedSteps.step({ id: sid(d), label: d || 'Result', sym: '', eq: '', sub: '', value: v != null ? v : (m || r), unit: '', d: 2, note: (v != null ? m.replace(/^[\d.]+\s*/, '') + ' ' : '') + r, ok: /fail|ERROR/i.test(e.querySelector('.cr-r') ? e.querySelector('.cr-r').className + ' ' + r : '') ? false : /≥|ADVISORY/.test(r) || v != null ? (r === 'ADVISORY' ? undefined : true) : undefined }));
+        continue; }
+      if (tag === 'TABLE') { flush(); const t = gprTable(e); if (t) { if (t.rows.length > 14) { t.lazy = true; t.title = 'Table (' + (st.title || '') + ')'; } push(t); } continue; }
+      if (tag === 'IMG' && e.src) { flush(); push({ type: 'figure', svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${e.naturalWidth || 1000} ${e.naturalHeight || 600}"><image href="${e.src}" width="${e.naturalWidth || 1000}" height="${e.naturalHeight || 600}"/></svg>`, caption: '' }); continue; }
+      if (tag === 'svg' || tag === 'SVG') { flush(); const c = e.cloneNode(true); c.removeAttribute('id'); c.setAttribute('style', 'width:100%;height:auto'); push({ type: 'figure', svg: c.outerHTML, caption: '' }); continue; }
+      if (cl.contains('cap')) { const t = gprClean(gprInline(e)); const f = items[items.length - 1]; if (f && f.type === 'figure' && !f.caption) f.caption = t; else push({ type: 'note', text: t }); continue; }
+      if (cl.contains('alert')) { flush(); const t = gprClean(gprInline(e)); if (t) push({ type: 'note', text: t, warn: cl.contains('fail') || cl.contains('warn') }); continue; }
+      if (tag === 'UL' || tag === 'OL') { flush(); [...e.children].forEach((li, i) => { const t = gprClean(gprInline(li)); if (t) push({ type: 'note', text: (tag === 'OL' ? (i + 1) + '. ' : '• ') + t }); }); continue; }
+      if (/^H[3-6]$/.test(tag)) { flush(); const t = gprClean(gprInline(e)); if (t) push({ type: 'note', text: t.toUpperCase() === t ? t : t }); const last = items[items.length - 1]; if (last) last.head = true; continue; }
+      if (GPR_INLINE.test(tag)) { buf += gprInline(e); continue; }
+      if (tag === 'P' || cl.contains('note-p') || cl.contains('cr-asm') || tag === 'PRE') { flush(); const t = gprClean(gprInline(e)); if (t) push({ type: 'note', text: t }); continue; }
+      flush(); walk(e); flush();
+    }
+  };
+  walk(root); flush();
+  return items;
+}
+/* the report model: the existing report (buildReport) walked into sections */
+function gprModel() {
+  const o = crOpts(), html = buildReport(o), mt = P.meta, box = document.createElement('div');
+  box.innerHTML = html;
+  const st = { ids: new Map() }, secs = [];
+  // the "Lowest rating factor" result line of a limit-state subsection is the tool's minRF of that check
+  const chk = id => R.checks.find(c => 'cr-chk-' + c.id === id);
+  box.querySelectorAll(':scope>section.cr-sec').forEach(sec => {
+    const h1 = sec.querySelector(':scope>h2.cr-h1'); if (!h1) return;
+    const title = gprClean(h1.textContent).replace(/^\d+\.\s*/, '').replace(/:$/, ''), subs = [], k1 = h1.id || '';
+    const lead = document.createElement('div');
+    [...sec.childNodes].forEach(n => { if (n === h1) return; if (n.nodeType === 1 && n.classList.contains('cr-sub')) { if (lead.childNodes.length) { const it = gprItems(lead, 'g.' + k1 + '.0', st); if (it.length) subs.push({ title: subs.length ? 'Notes' : 'Overview', items: it }); lead.innerHTML = ''; }
+        const hr = n.querySelector(':scope>.cr-h2row'), stitle = hr ? gprClean((hr.querySelector('.cr-h2') || hr).textContent).replace(/^\d+\.\d+\.\s*/, '').replace(/:$/, '') : title, ref = hr ? gprClean((hr.querySelector('.cr-r') || {}).textContent || '') : '';
+        const c = hr ? chk(hr.id) : null, m = c ? minRF(c) : null;
+        st.res = () => (m && m.r && !m.r.err && typeof m.r.RF === 'number' ? m.r.RF : null); st.title = stitle;
+        const kids = document.createElement('div'); [...n.childNodes].forEach(k => { if (k !== hr) kids.appendChild(k.cloneNode(true)); });
+        const items = gprItems(kids, 'g.' + (hr && hr.id ? hr.id : k1 + '.' + subs.length), st); st.res = null;
+        subs.push({ title: stitle, ref, key: hr && hr.id ? hr.id : undefined, items });
+      } else lead.appendChild(n.cloneNode(true)); });
+    if (lead.childNodes.length) { const it = gprItems(lead, 'g.' + k1 + '.z', st); if (it.length) subs.push({ title: subs.length ? 'Notes' : title, items: it }); }
+    if (subs.length) secs.push({ title, subs });
+  });
+  return { title: 'Gusset Plate Rating', subtitle: [mt.joint, mt.projectName ? mt.projectName + (mt.bridgeId ? ', Bridge ' + mt.bridgeId : '') : ''].filter(Boolean).join(' · '),
+    code: activeMeth().map(m => m === 'lrfr' ? 'LRFR (AASHTO MBE 3rd Ed. 6A.6.12.6)' : 'LFR (AASHTO MBE 3rd Ed. 6B, FHWA-IF-09-014)').join(' · ') + '. Equations are shown symbolically, then with values substituted, then with the result. Units: kip, in, ksi unless noted.',
+    refs: CR_REFS.map(([a, b]) => [a, b]),
+    info: [['Project No', mt.jobNo], ['Computed by', mt.preparedBy], ['Date', mt.prepDate], ['Description', mt.subject || mt.joint], ['Checked by', mt.checkedBy], ['Date', mt.chkDate]],
+    head: { lines: true, left: `Project No: ${mt.jobNo || '—'}\nDescription: ${mt.subject || mt.joint || '—'}`, center: `Computed By: ${mt.preparedBy || '—'}\nChecked By: ${mt.checkedBy || '—'}`, right: `Date: ${mt.prepDate || '—'}\nDate: ${mt.chkDate || '—'}`,
+      foot: `${mt.projectName || ''}, ${mt.joint || ''} (Gusset Plate Rating)` },
+    sections: secs };
+}
+async function renderReport2Tab() {
+  const host = $('#tab-report2'); if (!host) return;
+  if (!window.SharedReport || !window.SharedSteps) { host.innerHTML = `<div class="alert fail"><b>shared/report.js or shared/steps.js is not loaded:</b> keep the shared folder next to this file.</div>`; return; }
+  if (!R || R.errors.length) { host.innerHTML = `<div class="alert fail"><b>The report is unavailable until the input errors are fixed.</b></div>`; GPRP.api = null; GPRP.doc = null; return; }
+  let M; try { M = gprModel(); } catch (e) { console.error(e); host.innerHTML = `<div class="alert fail"><b>Report error:</b> ${esc(e && e.message)}</div>`; GPRP.api = null; GPRP.doc = null; return; }
+  const o = crOpts(), chip = ([k, l]) => `<label class="crv-chip"><input type="checkbox" data-gprtog="${k}" ${o[k] ? 'checked' : ''}>${l}</label>`;
+  const controls = `<div class="crv-tog" role="group" aria-label="Report sections">${CR_OPTS.map(chip).join('')}${GP3D.reportChip()}</div><label class="crv-det">Detail <select data-gprdet="1"><option value="full"${o.detail === 'full' ? ' selected' : ''}>Every rating case worked</option><option value="gov"${o.detail === 'gov' ? ' selected' : ''}>Lowest rating case only</option></select></label>`;
+  const sc = $('.tab-panels'), keep = sc ? sc.scrollTop : 0;
+  GPRP.api = SharedReport.mount(host, M, { closed: GPRP.closed, controls, onGoto: name => setOTab(name) });
+  GPRP.doc = GPRP.api.doc; if (sc) sc.scrollTop = keep;
+}
+document.addEventListener('change', e => {
+  const t = e.target.closest && e.target.closest('[data-gprtog]'); if (t) { P.ui.rpt[t.dataset.gprtog] = t.checked; autosave(); CR_STALE = true; renderReport2Tab(); return; }
+  if (e.target.dataset && e.target.dataset.gprdet) { P.ui.rpt.detail = e.target.value; autosave(); CR_STALE = true; renderReport2Tab(); return; }
+  if (e.target.matches && e.target.matches('#tab-report2 [data-v3rpt]')) setTimeout(renderReport2Tab, 0);   // the 3D snapshot chip (GP3D keeps its state)
+});
+/* Ctrl+P while this tab is shown prints the shared report alone (its running header); the Report tab's own print is unchanged */
+window.addEventListener('beforeprint', () => {
+  if (!P || P.ui.otab !== 'report2' || !GPRP.doc || document.body.classList.contains('rp-printing') || document.body.classList.contains('printing-calc')) return;
+  let box = document.getElementById('rp-print'); if (!box) { box = document.createElement('div'); box.id = 'rp-print'; document.body.appendChild(box); }
+  box.innerHTML = '<div class="rp"><article class="rp-doc">' + SharedReport.html(GPRP.doc, { lazy: false }) + '</article></div>';
+  document.body.classList.add('rp-printing');
+});
+window.__gprForTest = () => ({ doc: GPRP.doc, R, minRF, P });   /* tests only */
+
```

## 2026-11-02 — PR: claude/phone-print-gusset — Phone layout fixes; calc-sheet Report: a block's second equation no longer shrunk into the title column (PHN; display only, no calculation change)

Engineer-approved overnight job (2026-11-02): phone layout at 390 / 768 px and report print polish, one PR per tool. Every code site is tagged `PHN`.

### PHN-1. Phone / tablet: nothing widens the page   [display only]
- **Problem:** at 390 px the page scrolled sideways on three views. Other views and 768 px were already fine.
  - **Forces input pane, 12 px.** The one-column section grid (`.sec-body.one-col{grid-template-columns:1fr}`) grew to the min-content width of the two "Paste …" buttons in a `.proj-row`.
  - **Checks tab, 271 px.** Card headers (`.card-hd`) keep the badge and reference in `.card-right{flex-shrink:0}`, which was 310–529 px wide with a long reference (cards 24, 25, …).
  - **Report tab (calc-sheet viewer), 401 px at 390 and 23 px at 768.** `.crv-body{grid-template-columns:1fr}` grew to the 8.5 in document, and its wide tables (`cr-tbl cr-wide`, `tbl`) widened it further.
- **Where:** a new block at the end of the first `<style>`, just before `</style>`, anchor `@media (max-width: 700px) { .cad-pair { grid-template-columns: 1fr; } }`.
- **Added:**
```css
@media (max-width: 1100px) { .crv-body { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 900px) {
  .sec-body.one-col { grid-template-columns: minmax(0, 1fr); }
  .proj-row > * { min-width: 0; white-space: normal; }
  .card-hd { flex-wrap: wrap; }
  .card-right { flex-shrink: 1; min-width: 0; flex-wrap: wrap; }
}
@media screen and (max-width: 600px) { .crv-doc { padding: 16px 14px 24px; overflow-x: auto; } }
```
- The panels already stack below 900 px (Inputs toggle). Wide tables keep scrolling in their `.tscroll` boxes, and the calc-sheet document scrolls inside its own box on a phone. At 900 px and up, screenshots are unchanged; see the proof below.

### PHN-2. Calc-sheet Report (print and screen): a second equation stays in the equation column   [display only]
- **Problem:** in the calc sheet (Report tab → Print), an equation block (`.crdoc .cr-body .eq-block`) is a 2-column grid: title 2.15 in | equation. When a block has two equations (e.g. 5.1 "LRFR rating factors": Inventory, then Operating), the second one was auto-placed in row 2, column 1, the 2.15 in title column. MathJax's `svg{max-width:100%}` then shrank it to an unreadable size (about 5 pt type) on page 11 of the default project, and likewise on every block with two equations.
- **Where:** after the rule `.crdoc .cr-body .eq-math { border: 0; background: none; padding: 0; overflow: visible; }`.
- **Added:**
```css
.crdoc .cr-body .eq-block > .eq-math { grid-column: 2; }
```
- **Check case:** default project ("Example through truss"), Report → Print report. Before: page 11, "Operating, HL-93 (γLL = 1.35): RF = … = 307.6/202.5 = 1.52" printed at a fraction of the size of the Inventory line above it. After: printed under the Inventory line at the same scale. Still 56 pages; the PDF text is identical.

### Checked, no change
- "Report (shared viewer)" print: 46 pages. Long KaTeX substitutions wrap within the page width. Its text is identical before and after.

### Smoke test
- `tests/smoke/phone-layout.mjs` gains the key `gusset` (5 input panes + 11 output tabs). It fails on origin/main at 390 px and passes on this branch.

### How verified (no computed result, saved key or hand-off changed)
- origin/main vs this branch, headless Chromium, file://, at 1280 px: the page text on load and on all 15 tabs, the whole-document `textContent` (725,761 chars) and localStorage after load are identical.
- Screenshots at 900 and 1280 px are identical on load and on every tab, except 1–3 px of the tab-bar underline (a CSS transition caught mid-way).

## 2026-11-02 — PR: [#667](https://github.com/mlococo88/All-Structural/pull/667) — PLIB: saved-project list (Open / Rename / Duplicate / Delete) and Undo / Redo   [display and storage only]
- **Before:** Project tab → Saved projects: drop-down with Open / Save / Save as… / Delete (`gussetRating.projects.v1`), Export / Import
  JSON, New from example. No rename, no duplicate. Only the CAD import had an Undo.
- **Where:**
  - after `<script src="shared/report.js"></script>`: `<script src="shared/projects.js"></script>` and `<script src="shared/projects-ui.js"></script>`.
  - `autosave()`, anchor `function autosave() {`: first statement `if (window.GPPL) GPPL.soon();   /* PLIB: one undo step per change (debounced) */`.
  - a new `<script>` after the boot script (anchor `/* PLIB (2026-11-02): saved-project list and Undo / Redo`): history over `P` without
    `P.ui`; `set` = `loadData(step with the current P.ui, CUR)` (the tool's own open path, `GPR.normalize` included); `mapStore(localStorage,
    KEY_PR)`; dialog `open` = `loadData(store.get(n), n)`; rename / delete of the open project update `CUR` and the autosave; the drop-down
    is redrawn after every change. Buttons Undo, Redo, Saved projects… in a new `header .hdr-group` before the Inputs / Print report group.
- **Saved data:** keys `gussetRating.autosave.v1`, `gussetRating.projects.v1` and their formats unchanged; no new key. Rename / duplicate
  move / copy the stored item unchanged (the `blankGrid` form the tool stored).
- **How verified:** `node tests/smoke/project-library.mjs --tool gusset`: ALL PASS (R and minRF from `__gprForTest()` identical to
  origin/main on load, after an input change, reopened on main's storage and opened from the dialog; Undo / Redo / Ctrl+Z / Ctrl+Y exact;
  dialog byte-identical; quota; 390 px; no new console errors). `node tests/check-syntax.mjs`: pass.
- **Formulas, factors, units, code references:** none changed (§4 does not apply).

## 2026-11-02 — PR: claude/list-input-gusset, PR #692: https://github.com/mlococo88/All-Structural/pull/692 — Members: "Gage(s) g" is a table with one box per gage (LIST)   [display only]
- **Why:** engineer decision 2026-11-02: no comma-separated inputs (`shared/list-input.js`, `fixlog/shared-list-input.md`, #681).
- **Where (1):** script tags, anchor `<script src="shared/projects-ui.js"></script>`. **Added after it:** `<script src="shared/list-input.js"></script>`
- **Where (2):** `memberBlock()`, anchor `fld('Gage(s) g'`. **Before:** `{ note: 'list' }` **After:** `{ note: 'one per space between lines; the last repeats' }`
- **Where (3):** end of `fillInputs()`: `gageTables();`, and the new function after it:
```js
function gageTables() {
  if (!window.SharedListInput) return;
  $$('input[data-k$=".fast.g"]').forEach(el => { if (el._sli) return;
    el._sli = SharedListInput.bindInput(el, { label: 'Gages g, ' + (((P.members || [])[+el.dataset.k.split('.')[1]] || {}).id || 'member'), rowSplit: /[,;\s]+/,
      columns: [{ label: 'g', unit: 'in', type: 'text', width: '6em', placeholder: '3' }] }); });
}
```
  CSS after `input[type=text], textarea { … }`: `.ig .sli input.sli-in { height: 30px; padding: 0 8px; }`.
- **Behaviour:** the `<input data-k="members.i.fast.g">` stays, hidden, as the saved text; a table edit writes the rows back
  joined by ", " and fires its `input`, which `onInput()` handles as before (`setPath`, recompute). `fillInputs()` (load, undo,
  Convert to grid) sets the input's value as before and the table redraws. The cells are text, not number-checked, because the
  tool's `num()` also reads 5-1/2, 3/4 and 3" ; `gageList()` and the input check "gages must be positive numbers" decide what
  is used, as before. Separators are `gageList()`'s own (`/[,;\s]+/`), so a mixed number typed as "5 1/2" is two gages, as before;
  "5-1/2" is one.
- **Hole paste box (custom pattern):** unchanged. The hole table above it already shows the pasted holes and can be edited,
  which is what the decision asks for.
- **Saved data:** `members[i].fast.g` stays a string. The forms the tool writes ("4", "3.5, 4, 3.5") are unchanged by the table;
  older spellings ("3 3 5.5", "3;3;5.5") become "3, 3, 5.5" only when edited, and `gageList()` reads the same gages for any
  number of gage lines. `tests/engine/list-input.test.mjs`.
- **Check case:** default project, member L1-L2 (4 gage lines, g "4"): rows 3.5 ↵ 4 ↵ 3.5 → `fast.g` = "3.5, 4, 3.5", gages
  [3.5, 4, 3.5]; every result identical to typing "3.5, 4, 3.5" in the old box on origin/main.
- **How verified:** `node tests/smoke/list-input.mjs --part gusset`: origin/main vs this branch, default project and the case
  above: `P`, `R`, the stored autosave, the text of every output tab and of the Members pane (notes removed) identical;
  0 console errors; 390 px no sideways scroll; screenshots at 1400 and 390 px looked at. `node tests/check-syntax.mjs` passes.
- **Formulas, factors, units, code references:** none (§4 does not apply).

## 2026-11-02 — PR: claude/report-retire-gusset, PR #702: https://github.com/mlococo88/All-Structural/pull/702 (GPRX: the old Report tab and its calculation-sheet print retired; the shared Report tab is now "Report" and prints from every tab; display only, no result change)
- **Engineer request (2026-11-02):** retire the old print reports where the Report tab is complete. This uses the same method as lldf #623, Light Pole #625, Shear and Moment #672, elastomeric #676, ACI Rebar #685, Retaining Wall #689 and Timber #696.
- **Compared:** the calculation sheet (`printCalcReport(crOpts())` → `#calc-rpt`, with every section ticked) against the shared Report tab (`gprModel()` → `#rp-print`), default project, LRFR + LFR.
  - Missing numbers: **0 of 561**.
  - Missing text: none, apart from the cover's contents heading and the "Prepared with Gusset Plate Rating (Phase 3)" line, which the Report words as its own header.
  - The reason: the Report tab is built by walking the same `buildReport(o)` HTML, with the same section chooser and Detail selector (`P.ui.rpt`). Nothing had to be ported.
- **Removed:**
  - The old "Report" tab: its button `<button … data-tab="report">Report</button>` and `<div class="tab-panel" id="tab-report"></div>`.
  - Its renderer and helpers: `renderReportTab`, `crTitleBlock`, `crSizeBar`, `crJump`, and the click / change / resize handlers for `data-crjump`, `.crv-doc` headings, `crv-exp` / `crv-col` / `crv-print`, `data-crtog` and `crv-detail`.
  - The calculation-sheet print: `printCalcReport`, `crPageCSS`, its `afterprint` handler, `<div id="calc-rpt">`, the `#calc-rpt` rule and the `body.printing-calc` print rules.
  - **Kept:** `buildReport(o)`, `crOpts`, `CR_OPTS` and the `.crdoc` / `.crv-*` styles. They are the Report tab's content and controls.
- **Changed:**
  - **Tab label:** "Report (shared viewer)" → "Report".
  - **Older saves:** `setOTab(t)` and `renderTab(t)` map `'report'` to `'report2'`, so a save or link that opened the retired tab now opens the Report. `P.ui.otab` becomes `'report2'` the next time a tab is chosen; the format is unchanged.
  - **"Open in the report" (Checks tab, `data-rptjump`):** it opens the Report tab and calls `GPRP.api.jump('cr-chk-<id>')`, the subsection key `gprModel` already gives each check. If the Limit states section is unticked, the link ticks it first, as before.
  - **3D snapshot chip (GP3D):** the reloads after three.js loads now target `renderReport2Tab`.
  - **`crMarkStale`:** the old tab's branch was dropped.
  - **`#btn-print`:** before, `setOTab('report'); printCalcReport(crOpts())`. After, `gprPrintAny()`. From another tab it remembers the tab (`GPRP_BACK`) and opens the Report, then calls `GPRP.api.print()`. With input errors it shows the same alert as before.
  - **Browser Print / Ctrl+P:** a new inline `<script>` before `shared/steps.js` calls `gprPrintPrep()` on `beforeprint`. It is registered before shared/report.js's own listener, so the running header is set.
  - **Back to the tab:** a new `afterprint` handler returns to the remembered tab. The Report's `beforeprint` handler no longer tests `printing-calc`.
- **Governing provision:** none changed. No formula, factor, unit, code reference or computed value changed (CLAUDE.md §4).
- **How verified:**
  - `node tests/check-syntax.mjs "Gusset Plate Rating.html"`: pass.
  - `node tests/smoke/phone-layout.mjs --tool gusset`: pass.
  - origin/main vs branch (LRFR + LFR default and LFR only):
    - `R` (JSON, 412 k / 292 k characters), the text of the seven result tabs and localStorage (`gussetRating.autosave.v1`): identical.
    - Page text: identical apart from the removed tab label "Report (shared viewer)".
    - Console errors: 0.
  - `node tests/smoke/list-input.mjs --part gusset`:
    - it reports the removed `tabs.report` as the only difference: intended, since that tab was retired;
    - saved text and console checks pass.
  - Print routing, headless, from each of the nine tabs, by `beforeprint` and by the Print button: `#rp-print` holds the Report (140,529 characters), the running header is set, and the tab of before comes back.
  - "Open in the report" from the Checks tab: opens the Report, and the check's subsection is found and scrolled to.
  - A save with `ui.otab = 'report'`: opens on the Report tab.
- **Other copies:** none.

## 2026-11-05 — PR: claude/github-sync-rollout (PR #811: https://github.com/mlococo88/All-Structural/pull/811) (GHS: saved projects copied to a private GitHub repository; storage only, no result change)
- **Engineer:** the same saved projects on every device (`docs/github-sync-setup.md`; shared code `shared/github-sync.js`, fix log `shared-github-sync.md`; pilot Spread Footing, PR #808).
- **Where:** after `<script src="shared/projects-ui.js"></script>`, new `<script src="shared/github-sync.js"></script>`; in the PLIB block, `SharedProjectsUI.libraryDialog({` gets a first property `cloud:{tool:'gusset-plate-rating', …}` (anchor `GHS (2026-11-05): GitHub sync of this list`).
- **File on GitHub:** `projects/gusset-plate-rating/<name>.json`: `toFile` = `GPR.exportProject(item)` without `savedAt` (a time would make every read a change; the file still imports), indent 2. **Download (fromFile):** `GPR.importProject` (schema, version, members; normalized), its `data` stored; Open then goes through the dialog's existing `open`.
- **Saved data:** `gussetRating.projects.v1` and the autosave unchanged (key and format). With sync off nothing is written and no request is made.
- **How verified:** `node tests/smoke/project-library.mjs` for this tool (origin/main vs branch, sync off): ALL PASS. `node tests/smoke/github-sync-tools.mjs`: Save → file on GitHub; update with sha; a GitHub-only copy opened gives the same results as the saved project; 0 console errors.
- **Formulas, factors, units, code references:** none.

## 2026-11-06 — PR: claude/standard-save-gusset (PR #842: https://github.com/mlococo88/All-Structural/pull/842) (STDS) — the standard save: header chip + Save + Saved projects…, "Save and open" card first in the Project tab, Save as, Ctrl+S   [display / save controls only; no result change]
- **Why:** engineer decision 2026-11-05 (standard save roll-out after the Spread Footing pilot #837). Uses `SharedProjectsUI.projectBar` (shared/projects-ui.js).
- **Header:** before: Undo · Redo · Saved projects… | Inputs · Print report. After: chip `Project: <open saved project> ● saved / unsaved changes / not saved` (+ GitHub badge with sync on) · Undo · Redo · **Save (Ctrl+S)** · Saved projects… | Inputs · Print report.
- **Project tab:** the "Saved projects" card (`paneProject`, `#sec-pm`, first in the tab) → **"Save and open"** (same id and collapse key): status line; Save · Save as… · Saved projects… · New; "File on this computer": Export JSON · Import JSON (`#pb_export` / `#pb_import`, same document-level handlers and file; the buttons are made once in the PLIB block because `buildSidebar` redraws the pane; the card is mounted again after every `buildSidebar`); the two hint lines; `#proj_msg` kept. Removed: drop-down `#proj_list`, Open, Save, Save as… (`prompt()`), Delete, the autosave dot line and "New from example" (now **New**: the same built-in 5-member example, asked first only on unsaved changes). The `pb_save` / `pb_saveas` / `pb_open` / `pb_delete` / `pb_new` handlers stay (no button calls them); `refreshList()` is a no-op without the drop-down.
- **Click handler (anchor `else if (id === 'pb_import')`):** before `$('#pb_file').click();` after `{ if (window.GPPL && GPPL.pb) GPPL.pb.importJSON(); else $('#pb_file').click(); }` (asks first on unsaved changes). Import already clears the open name (`loadData(r.data, '')`).
- **Code (PLIB block, anchor `/* STDS (2026-11-05): the standard save`):** `projectBar({ store: mapStore(localStorage,'gussetRating.projects.v1'), snapshot: canon(P without ui), snapOf: canon(GPR.normalize(copy) with GPR.blankGrid, without ui) (as loadData / putStore leave it), current / setCurrent: CUR (kept in the autosave as before), save(n): s[n] = clone(P); putStore(s) (the old Save path, custom grids blanked), open: loadData (as before), newProject: loadData(GPR.defaults(), ''), exportFile (Save as → File: the Export JSON text), importFile: #pb_file, cloud: <unchanged GHS ctx.cloud> })`. `window.GPPL = { h, store, dlg, soon, pb }`.
- **Behaviour changes (asked for):** no `prompt()` / "Overwrite it?" on save; plain Save with no open name opens Save as (was: saved silently under the Subject); Save to the open name never asks; a new duplicate name at Save as is blocked ("Replace it"); Delete only in Saved projects… (asks about the GitHub copy); Open / New / Import ask first on unsaved changes; Ctrl+S / Ctrl+Shift+S.
- **Saved data (§5):** `gussetRating.projects.v1` ({ name: P }), `gussetRating.autosave.v1` ({ data, name }) unchanged; Export JSON / GitHub file format unchanged; no new key.
- **Formulas, factors, units, code references:** none (§4 does not apply).
- **How verified:** main vs branch after the same input change: results (`R`, `minRF`) identical, localStorage keys identical (`gussetRating.autosave.v1` byte-identical), Export JSON text identical apart from its `savedAt` time stamp (7,417 chars), Report tab text identical (132,098 chars), no console errors beyond main. Probe: save → saved; change → unsaved; Ctrl+S saves without a dialog; every input tab, output tab and section toggle leaves "saved" (the Rating method tabs are an input, `P.method`, and do count); Open, reload: saved; New → the example, not saved. `project-library --tool gusset` ALL PASS; `github-sync-tools --tool gusset`, `standard-save` (8 / 8), `github-sync` (13 / 13), `home-projects`, `home-sync`: pass; `phone-layout --tool gusset` (390, 768) pass; engine `project-registry`, `github-sync`, `projects` 32 / 32; `check-syntax` pass. 390 px: page 390 / 390, dialog 355 / 355; screenshots looked at.
## 2026-11-06 — PR: claude/hdrs-gusset (PR #897: https://github.com/mlococo88/All-Structural/pull/897) (HDRS) — header: Save and Saved projects… removed (in the "Save and open" card only); the chip opens the Project tab   [display only; no result change]
- **Why:** engineer 2026-11-06: every app's header as in Spread Footing (#884): no Save (Ctrl+S) and Saved projects… buttons in the header; they stay in the "Save and open" card. The header keeps the project chip (click = the Project tab), Undo, Redo, the app's other global actions and Print. Ctrl+S and Ctrl+Shift+S work from anywhere. No "Recent projects" start strip (Spread Footing only).
- **Where:** the `SharedProjectsUI.projectBar({...})` call, right after the line `header: g, chipBefore: bu, card: true,` (a comment `/* HDRS (2026-11-06, …) */` and one line).
  Before: nothing. After:
  `headerSave: false, chipClick: () => { const t = document.querySelector('.itab[data-pane="project"]'); if (t) t.click(); const h = document.querySelector('.sec-hd[data-target="sec-pm"]'); if (h && h.getAttribute('aria-expanded') === 'false') h.click(); const c = pb.el.card; if (c && c.isConnected) c.scrollIntoView({ block: 'nearest' }); }, chipHint: 'the Project tab (Save and open)',`
  Uses the projectBar options of `shared/projects-ui.js` (HDRS, #884; `fixlog/shared-projects.md`): `headerSave:false` (the chip only in the header), `chipClick`, `chipHint` (the chip tooltip's "Click: …").
- **Header before:** chip · Undo · Redo · Save · Saved projects…; chip click = Saved projects… dialog. **After:** chip · Undo · Redo; chip click = the Project input tab (its tab button `.itab[data-pane="project"]` clicked; the "Save and open" section `#sec-pm` opened if collapsed; the card brought into view). The card's buttons are unchanged.
- **Problem:** none (layout request). **Governing provision:** none (§4 does not apply).
- **Check case:** default project, another tab open: click the chip → the Project tab, the "Save and open" card on screen, no dialog; Ctrl+S on another tab (nothing saved yet) → Save as dialog; Ctrl+Shift+S → Save as dialog.
- **How verified:** main vs branch on the default project: every localStorage key (1), page text (14485 chars), Export JSON (7391 chars identical) and the printed report text (print media, 128381 chars) identical (clock times normalised); 0 console errors; chip click → card on screen, no dialog; Ctrl+S / Ctrl+Shift+S → Save as; header at 1280 / 1400 / 1920 / 390 px (390: no sideways scroll), screenshots looked at. `node tests/check-syntax.mjs "Gusset Plate Rating.html"`; `node tests/smoke/project-library.mjs --tool gusset`; `node tests/smoke/github-sync-tools.mjs --tool gusset`; `node tests/smoke/home-projects.mjs --tool gusset`; `node tests/smoke/phone-layout.mjs --tool gusset`: pass.
- **Saved data:** no key or format changed (§5).
- **Other copies:** none. **Open items:** none.

## 2026-11-07 — PR: claude/gusset-h1-tension-splice (PR #1026: https://github.com/mlococo88/All-Structural/pull/1026) — Tension chord splice rated with LRFD 10th Ed. Eqs. 6.14.2.8.6-3 and -4 (H1; §4 calculation change, results go down)

From the code-compliance review of 2026-11-07 (finding H1). Engineer asleep, merge-as-you-go approved; no questions asked.

### H1. SPL-TY / SPL-TF: eccentric form with φ<sub>cs</sub>   [§4: formula and resistance factor]
- **Where:** `compute()`, the chord-splice block (`if (P.chord === 'spliced' && chordIdx.length >= 2)`), the `net` map (anchor `parts.forEach(z => { z.An = capOn ? Math.min(z.An0, p.capAn * z.Ag) : z.An0; });`), and the functions `capSPY()` / `capSPF()` just before `/* ----- checks ----- */`. Also `ref.spy`, `ref.spf`, the block comment above `let spl = null;` and the Method tab item "Tension (SPL-TY, SPL-TF)".
- **Problem:** the tension chord splice was rated concentric with the member factors: SPL-TY = φ<sub>y</sub>ΣF<sub>y</sub>A<sub>g</sub> (φ<sub>y</sub> = 0.95) and SPL-TF = φ<sub>u</sub>UΣF<sub>u</sub>A<sub>n</sub> (φ<sub>u</sub> = 0.80). LRFD 10th Ed. 6.14.2.8.6 rates the tension splice in the same eccentric form as the compression splice, with the chord-splice factor φ<sub>cs</sub>: Eq. 6.14.2.8.6-3 on the gross section (F<sub>y</sub>, S<sub>g</sub>, A<sub>g</sub>, e<sub>p</sub>) and Eq. 6.14.2.8.6-4 on the net section (F<sub>u</sub>, S<sub>n</sub>, A<sub>n</sub>, e<sub>p</sub>). The old form was unconservative (validation model: 44 % lower capacity now). Fix log C14.1 had marked the tension form "not confirmed"; LRFD 10th Ed. now settles it.
- **Before (code):**
```js
          return { i, Q, segs, Lg, Ln, cross, parts, Rn: parts.reduce((s, z) => s + z.Fu * z.An, 0) * p.U }; });
    function capSPY() { const z = spl, phi = p.phiY, Rn = z.S.Py, C = phi * Rn;
    function capSPF() { const z = spl, phi = p.phiU, gov = z.net.reduce((a, q) => q.Rn < a.Rn ? q : a), C = phi * gov.Rn;
```
- **After (code, calculation lines; the display rows are new text around them):**
```js
        const dnS = Math.max(G[i0].dn, G[i1].dn), capOn = p.capAnOn >= 0.5, FuMin = Math.min(...els.map(q => q.Fu));
          const kG = parts[0].An0 > 1e-12 ? parts[0].An / parts[0].An0 : 1, nst = [...ivn.map(([a, b]) => ({ w: sumT * kG, y0: a, y1: b })),
            ...cross.map(h => { const sh = dot(sub([h.x, h.y], Q), nrm); return { w: -sumT * kG, y0: sh - h.dn / 2, y1: sh + h.dn / 2, hole: 1 }; }),
            ...els.filter(q => q.kind !== 'gusset').map((q, k) => ({ w: q.w * (parts[k + 1].Ag > 1e-12 ? parts[k + 1].An / parts[k + 1].Ag : 0), y0: q.y0, y1: q.y1 }))];
          (nA, nyb, nI = area, centroid, inertia of nst; nc = distance from nyb to the extreme fibre on the side of the chord force; nS = nI / nc)
          const den = 1 / nA + (isFinite(nS) ? ne / nS : 0);
          return { i, Q, segs, Lg, Ln, cross, parts, An: nA, yb: nyb, In: nI, cn: nc, en: ne, Sn: nS, den, Rn: p.U * FuMin / den }; });
    function capSPY() { const z = spl, phi = p.phiCS, den = 1 / z.S.A + (isFinite(z.Se) ? z.e / z.Se : 0), Rn = z.FyMin / den, C = phi * Rn;
    function capSPF() { const z = spl, phi = p.phiCS, gov = z.net.reduce((a, q) => q.Rn < a.Rn ? q : a), C = phi * gov.Rn;
```
- **Governing provision:** AASHTO LRFD BDS 10th Ed. (2024) Art. 6.14.2.8.6, Eqs. 6.14.2.8.6-3 and 6.14.2.8.6-4 (φ<sub>cs</sub> per Art. 6.5.4.2). The tool keeps φ<sub>cs</sub> = 0.85, the MBE rating value (engineer decision 2026-10-19; LRFD design value 0.65 not used). MBE 3rd Ed. 6A.6.12.6.9 equation numbers: verify (MBE not in references).
- **Decisions (pending engineer review):**
  1. **Net section location:** S<sub>n</sub> and A<sub>n</sub> are taken on the line through the first fastener row of each chord, perpendicular to the chord (the lines the tool already used for SPL-TF), the lower of the two governing. The holes on the gusset line are removed at their positions, so the net centroid and S<sub>n</sub> follow the holes. Splice plates enter at their own position with A<sub>n</sub>/A<sub>g</sub> (their hole positions are not entered). Where the A<sub>n</sub> ≤ 0.85 A<sub>g</sub> cap governs an element, that element is scaled uniformly (centroid kept).
  2. **F<sub>y</sub>, F<sub>u</sub>:** the lowest of all plates crossing the line (the article names the gusset plate; lowest is conservative and matches SPL-C, which already used the lowest F<sub>y</sub>). Before, each element entered with its own F<sub>y</sub>, F<sub>u</sub>.
  3. **U:** Eq. 6.14.2.8.6-4 has no shear-lag factor. The code parameter U (default 1.0) is kept as a further reduction if a user lowers it (conservative); with the default, the result is exactly Eq. -4.
  4. LFR: unchanged (no splice check; FHWA-IF-09-014 not in references).
- **Check case 1** (validation model, `chord = 'spliced'`, both chord members DC +200, DW +20, LL +100, diagonal force 0; LRFR Inventory, γ 1.25/1.50/1.75):
  - Gross section at the splice line: gusset 20.0 in long (y −8 to +12 from the chord work line) × Σt 1.0 in: A<sub>g</sub> = 20.0 in², ȳ = e<sub>p</sub> = 2.000 in, I = 20³/12 = 666.67 in⁴, c = 2 + 8 = 10.0 in, S<sub>g</sub> = 66.667 in³. Demand N = DC 200, DW 20, LL 100 (tension).
  - **SPL-TY before:** 0.95 × 36 × 20.0 = 684.0 kip; RF = (684.0 − 250 − 30)/175 = **2.309**.
  - **SPL-TY after:** 0.85 × 36 / (1/20 + 2/66.667) = 30.6/0.0800 = **382.5 kip**; RF = (382.5 − 280)/175 = **0.586**.
  - **SPL-TF line 1** (first fastener line of CR, 1.5 in from the WP): gusset line 21.5 in (y −8 to +13.5), two holes d<sub>h</sub> + 1/16 = 1.000 in at y = −5 and 0. A<sub>n0</sub> = 19.5, cap 0.85 × 21.5 = 18.275 governs (scale 0.93718). ȳ<sub>n</sub> = (21.5 × 2.75 + 5 − 0)/19.5 = 3.288 in; I<sub>n</sub> = 0.93718 × (828.17 + 6.23 − 68.78 − 10.90) = 707.3 in⁴; c = 3.288 + 8 = 11.288 in; S<sub>n</sub> = 62.66 in³. R<sub>n</sub> = 58/(1/18.275 + 3.288/62.66) = 58/0.10720 = 541.0 kip. Line 2 (CL): 582.9 kip. **After:** 0.85 × 541.0 = **459.9 kip**, RF = (459.9 − 280)/175 = **1.028**. **Before:** 0.80 × 1.0 × 58 × 15.725 (line 2) = 729.6 kip, RF **2.569**.
- **Check case 2** (default project, `chord = 'spliced'`): A<sub>g</sub> = 46.625 in², e = 14.31 in, S<sub>g</sub> = 362.3 in³. SPL-TY 1594.6 → **502.0 kip**, RF LRFR Inv 0.861 → **−0.486** (Operating 1.116 → −0.630). SPL-TF 1838.9 → 610.1 kip, RF Inv 1.162 → −0.353. That model is already governed by L2-U1-FS at −0.519 (unchanged).
- **How verified:** headless Chromium, file://, `GPR.compute` on 16 review cases, main vs branch: only SPL-TY / SPL-TF capacities and RFs moved, in the four spliced cases (default spliced, default spliced RIDOT, validation spliced in tension / compression / non-concurrent); every other value of every case identical (default, validation, punched holes, bolts, LRFR only, LFR only, variant of the review §2.3, …). Validation tab: 17 of 17 hand values unchanged (the validation model has a continuous chord). `node tests/check-syntax.mjs`, `tests/smoke/project-library.mjs --tool gusset`, `tests/smoke/phone-layout.mjs --tool gusset`: pass. No console errors on any tab, report included.
- **Saved data:** no key or format change.
- **Other copies:** none.
- **Open items:** C14.7-1 (MBE wording of the splice equations, φ<sub>cs</sub>) stays with the engineer: verify (MBE not in references).

## 2026-11-07 — PR: claude/gusset-h2-lmid (PR #1031: https://github.com/mlococo88/All-Structural/pull/1031) — LRFR Whitmore buckling: L<sub>mid</sub> from the middle of the Whitmore section (LRFD 10th Ed. 6.14.2.8.4) by default; the average of three kept as an option (H2; §4, reverses C4.4, decision pending engineer review)

From the code-compliance review of 2026-11-07 (finding H2). Engineer asleep, merge-as-you-go approved; no questions asked.

### H2. L<sub>mid</sub> for LRFR = the length from the middle of the Whitmore section   [§4: definition of L<sub>mid</sub>; new code parameter `lmidAvg`]
- **Where:** `compute()`, Whitmore block, anchor `W.LmidAuto = (W.L3[0].L + W.L3[1].L + W.L3[2].L) / 3` (old) / `W.LmidMid = W.L3[1].L` (new); `capWB()` (first line and the L<sub>mid</sub> row); `PARAMS` (rows `K` and the new `lmidAvg`); the C8 warning (`W.LmidAlt`); Summary "Whitmore sections and L<sub>mid</sub>" table; Method tab item "L<sub>mid</sub>"; `HAND` label of the L<sub>mid</sub> row.
- **Problem:** LRFR Whitmore buckling used L<sub>mid</sub> = the average of the three lengths from the two ends and the middle of the Whitmore section, with K = 0.5. LRFD 10th Ed. 6.14.2.8.4 defines L<sub>mid</sub> as the distance from the **middle** of the Whitmore section to the nearest member fastener line in the member direction, and its Eq. 6.14.2.8.4-2 (factor 3.29 = π²/(0.5² × 12)) builds in K = 0.5 (C6.14.2.8.4). The three-length average is the FHWA-IF-09-014 method, which pairs it with K = 1.2 (FHWA not in references: verify). The engineer confirmed the average on 2026-10-05 (C4.4) without the specification at hand; this change reverses that confirmation.
- **Decision (pending engineer review):**
  1. LRFR default: the middle length L<sub>2</sub> (LRFD 10th Ed. 6.14.2.8.4) with K = 0.5.
  2. The previous rule stays selectable: code parameter `lmidAvg` = 1 ("average of the lengths from the two ends and the middle", labelled FHWA-IF-09-014, pairs with K = 1.2, verify). Choosing it does not change K; the note tells the user to set K to the value it pairs with.
  3. LFR unchanged: the average with K<sub>LFR</sub> = 1.2.
  4. An L<sub>mid</sub> override still replaces the value for both methods, as before.
  5. **Saved data:** no migration. Projects saved before this change have no `lmidAvg` in `code` and open with the LRFD middle length. Reason: the old LRFR rule is not the LRFD 10th Ed. definition, and keeping it silently would hide the change; a project can return to it with `lmidAvg` = 1. No key or format change.
- **Before:**
```js
        W.LmidAuto = (W.L3[0].L + W.L3[1].L + W.L3[2].L) / 3; W.ovL = ovr(m.ovr.lmid); W.Lmid = W.ovL ?? W.LmidAuto;
    function capWB(g, meth) { const lrfr = meth === 'lrfr', W = g.W, K = lrfr ? p.K : p.KL, phi = lrfr ? p.phiC : p.phiCL, E = p.E, L = W.Lmid; let Pn = 0; const per = [];
```
- **After:**
```js
        W.LmidAvg = (W.L3[0].L + W.L3[1].L + W.L3[2].L) / 3; W.LmidMid = W.L3[1].L; W.avgL = p.lmidAvg >= 0.5;
        W.LmidAuto = W.avgL ? W.LmidAvg : W.LmidMid; W.ovL = ovr(m.ovr.lmid); W.Lmid = W.ovL ?? W.LmidAuto; W.LmidF = W.ovL ?? W.LmidAvg;
    function capWB(g, meth) { const lrfr = meth === 'lrfr', W = g.W, K = lrfr ? p.K : p.KL, phi = lrfr ? p.phiC : p.phiCL, E = p.E, L = lrfr ? W.Lmid : W.LmidF, avg = !lrfr || W.avgL; let Pn = 0; const per = [];
```
  New `PARAMS` row after `K`: `['lmidAvg', 'lrfr', 'LRFR plate resistances', 'L_{mid}', 'L_mid for LRFR Whitmore buckling: 0 = from the middle … ; 1 = average …', 0, '', 'LRFD 10th Ed. 6.14.2.8.4; FHWA-IF-09-014 (verify)', 1, …]`.
- **Governing provision:** AASHTO LRFD BDS 10th Ed. (2024) Art. 6.14.2.8.4, Eq. 6.14.2.8.4-2 and C6.14.2.8.4 (K = 0.5). MBE 3rd Ed. 6A.6.12.6.8: verify (MBE not in references).
- **Check case** (default project, L2-U1, LRFR Inventory HL-93): L<sub>1</sub> / L<sub>2</sub> / L<sub>3</sub> = 5.533 / 19.112 / 8.384 in; per plate A<sub>g</sub> = 25.570 × 0.5 = 12.785 in², r = 0.5/√12 = 0.14434 in.
  - **Before:** L<sub>mid</sub> = (5.533 + 19.112 + 8.384)/3 = 11.010 in; KL/r = 38.14; P<sub>e</sub> = 2515.5, P<sub>o</sub> = 460.26, P<sub>n</sub> = 426.3 kip per plate; φP<sub>n</sub> = 0.90 × 2 × 426.3 = **767.4 kip**; RF = (767.4 − 187.5 − 36.0)/262.5 = **2.072**.
  - **After:** L<sub>mid</sub> = **19.112 in**; KL/r = 0.5 × 19.112/0.14434 = 66.21; P<sub>e</sub> = π² × 29000 × 12.785/66.21² = 834.8 kip; P<sub>e</sub>/P<sub>o</sub> = 1.814 ≥ 0.44; P<sub>n</sub> = 0.658<sup>1/1.814</sup> × 460.26 = 365.4 kip per plate; φP<sub>n</sub> = 0.90 × 2 × 365.4 = **657.8 kip**; RF = (657.8 − 187.5 − 36.0)/262.5 = **1.654**. Governing LRFR stays L2-U1-FS 1.172. LFR WB 576.3 kip, RF 1.403: unchanged.
- **RFs that moved (main vs branch, 18 review cases):** only LRFR WB capacities and RFs. Governing value changed in: review §2.3 variant (Inventory SP1-Y 1.231 → L2-U1-WB 1.082; Legal 1.857 → 1.632), 1 in A325 bolts (SP1-Y 1.762 → L2-U1-WB 1.654), A502 Gr. 1 rivets (L2-U1-FS 1.700 → L2-U1-WB 1.654), 3/8 in plates (SP1-Y 1.109 → L2-U1-WB 0.719). Spliced validation models: CL/CR-WB 463.3 / 508.1 → 403.1 kip. With `lmidAvg` = 1 every value equals main. Every LFR value is unchanged in every case.
- **Validation tab:** 17 of 17 match. The L<sub>mid</sub> row keeps its hand value 20.000 in (in that model the middle length and the average are equal); only its label now names the middle length (intentional, follows the definition).
- **How verified:** headless Chromium, file://, `GPR.compute` main vs branch on the review cases; every tab rendered (calc sheet included), 0 console errors; `node tests/check-syntax.mjs`, `tests/smoke/project-library.mjs --tool gusset`, `tests/smoke/phone-layout.mjs --tool gusset`: pass.
- **Other copies:** none.
- **Open items:** the engineer to confirm the reversal of C4.4 and the K to pair with the average if `lmidAvg` = 1 (FHWA-IF-09-014 / MBE not in references).

## 2026-11-07 — PR: claude/gusset-m1-rp-rupture (PR #1036: https://github.com/mlococo88/All-Structural/pull/1036) — Shear rupture on the shear planes includes R<sub>p</sub> (LRFD 10th Ed. Eq. 6.13.5.3-2) (M1; §4, results go down for punched holes)

From the code-compliance review of 2026-11-07 (finding M1). Engineer asleep, merge-as-you-go approved.

### M1. SPn-U: φ<sub>vu</sub> 0.58 R<sub>p</sub> F<sub>u</sub> A<sub>vn</sub>   [§4: formula]
- **Where:** `capPV(pl, meth, kind)`, the shear-rupture branch after `if (kind === 'pvy') { … }`; `ref.pvu`.
- **Problem:** LRFD 10th Ed. 6.14.2.8.3 rates shear rupture of a gusset plane by Eq. 6.13.5.3-2, which includes the hole reduction factor R<sub>p</sub> (6.13.4: 1.0 drilled / subpunched and reamed, 0.90 punched full size). The tool left R<sub>p</sub> out (it already used it in block shear, `capBS`). 10 % unconservative for punched holes; drilled holes (the default) unchanged.
- **Before:**
```js
      const phi = lrfr ? p.phiVU : p.phiVUL, An = pl.Ln * sumT, C = phi * 0.58 * Fu * An;
```
- **After:**
```js
      const hsP = [...pl.cross, ...(pl.stag && pl.stag.used ? (pl.stag.chain || []).map(z => z && z.h).filter(Boolean) : [])], pun = hsP.some(h => P.members[h.m] && P.members[h.m].fast.prep === 'punched'),
        Rp = hsP.length ? Math.min(...hsP.map(h => P.members[h.m] && P.members[h.m].fast.prep === 'punched' ? p.RpP : p.RpD)) : p.RpD, RpK = pun && p.RpP <= p.RpD ? 'RpP' : 'RpD';
      const phi = lrfr ? p.phiVU : p.phiVUL, An = pl.Ln * sumT, C = phi * 0.58 * Rp * Fu * An;
```
  plus an R<sub>p</sub> row in the calculation, `R_p` in the equation, and the R<sub>p</sub> key (`RpP` / `RpD`) in `keys`.
- **Decisions (pending engineer review):**
  1. A plane through holes of members with different hole preparation takes the **lowest** R<sub>p</sub> of the holes on it (the straight-line holes, plus the holes of a staggered chain when that chain governs). A plane with no holes takes R<sub>p</sub> for drilled holes (1.0).
  2. R<sub>p</sub> is applied to LFR shear rupture too, as the tool already does for LFR block shear (FHWA-IF-09-014 not in references: verify).
- **Governing provision:** AASHTO LRFD BDS 10th Ed. (2024) Art. 6.14.2.8.3 → Eq. 6.13.5.3-2; R<sub>p</sub> per Art. 6.13.4. MBE 3rd Ed. 6A.6.12.6.6: verify (MBE not in references).
- **Check case** (review §2.3 variant: plate 1 loses 1/16 in, Σt = 0.9375 in; A325 7/8 in bolts, threads included, punched holes; SP1 net length 36.000 in):
  - **Before:** SP1-U = 0.80 × 0.58 × 58 × 36.000 × 0.9375 = **908.3 kip**; RF LRFR Inventory **1.436**.
  - **After:** 0.80 × 0.58 × **0.90** × 58 × 36.000 × 0.9375 = **817.5 kip**; RF LRFR Inventory = (0.85 × 817.45 − 287.33)/337.46 = **1.208** (Operating 1.862 → 1.565; Legal 2.167 → 1.822; LFR Inventory 1.925 → 1.642).
  - Default project with punched holes: SP1-U 968.8 → 871.9 kip, RF LRFR Inv 2.020 → 1.732.
- **How verified:** main vs branch on 20 review cases: only SPn-U moved, and only in the cases with punched holes (all punched; only L2-L3 punched, whose chord holes lie on SP1; the §2.3 variant; the validation model with punched holes). Drilled cases identical. Validation tab 17 of 17 (drilled holes; unchanged). `check-syntax`, `phone-layout --tool gusset` pass; `project-library --tool gusset` passes except its four "identical to main" checks, which differ only in the SPn-U equation text (now shows R<sub>p</sub>) on the default (drilled) project. 0 console errors.
- **Saved data:** no change. **Other copies:** none.

## 2026-11-07 — PR: claude/gusset-m2-splice-demand (PR #1040: https://github.com/mlococo88/All-Structural/pull/1040) — Chord-splice demand: the larger of the resolved forces on the two sides (LRFD 10th Ed. C6.14.2.8.6) (M2; §4)

From the code-compliance review of 2026-11-07 (finding M2; answers open item C14.7-3).

### M2. Splice demand N = larger magnitude of the right- and left-hand free bodies, per load column   [§4: demand definition]
- **Where:** `compute()`, chord-splice block, anchor `const N = zeroD(), V = zeroD(), M = zeroD(), Cpt = mul(nrm, S.yb), right = [], strad = [];` and the lines after the straddle warning; `demandHtml()` (splice text); Method tab "Demand" item.
- **Problem:** the splice demand was the right-hand free body only. C6.14.2.8.6 says the splice is investigated for the larger of the two resolved forces on either side; they differ with envelope (non-concurrent) forces. With envelope inputs the right-hand side could be the smaller one (unconservative).
- **Before:**
```js
        const N = zeroD(), V = zeroD(), M = zeroD(), Cpt = mul(nrm, S.yb), right = [], strad = [];
        P.members.forEach((m, j) => { if (dot(G[j].centroid, axis) > 1e-6) { right.push(j); accD(N, m, dot(G[j].u, axis)); accD(V, m, dot(G[j].u, nrm)); accD(M, m, crs(mul(Cpt, -1), G[j].u)); }
```
- **After:**
```js
        const N = zeroD(), NL = zeroD(), V = zeroD(), M = zeroD(), Cpt = mul(nrm, S.yb), right = [], strad = [];
        P.members.forEach((m, j) => { if (dot(G[j].centroid, axis) > 1e-6) { right.push(j); accD(N, m, dot(G[j].u, axis)); accD(V, m, dot(G[j].u, nrm)); accD(M, m, crs(mul(Cpt, -1), G[j].u)); }
          else accD(NL, m, -dot(G[j].u, axis));
        …
        const NR = { DC: N.DC, DW: N.DW, LL: N.LL.slice() }, pick = (a, b) => Math.abs(b) > Math.abs(a) + 1e-9 ? b : a, difL = [];
        N.DC = pick(NR.DC, NL.DC); N.DW = pick(NR.DW, NL.DW); N.LL = NR.LL.map((x, k) => pick(x, NL.LL[k]));
```
  plus a warning when the two sides differ by more than max(0.5 kip, 0.5 %).
- **Decisions (pending engineer review):** the larger magnitude is chosen per load column (DC, DW, each LL column), keeping that side's sign. V and M (used only by the advisory combined check on the splice line) stay from the right-hand side; the advisory N uses the governing N.
- **Governing provision:** AASHTO LRFD BDS 10th Ed. (2024) Art. 6.14.2.8.6 and C6.14.2.8.6.
- **Check case** (validation model spliced, CL DC −200 / DW −20 / LL −130, CR −200 / −20 / −100, diagonal 0; SPL-C φP<sub>n</sub> = 382.5 kip):
  - **Before:** N<sub>LL</sub> = −100 (right side); RF LRFR Inv = (382.5 − 250 − 30)/(1.75 × 100) = **0.586**.
  - **After:** N<sub>LL</sub> = −130 (left side); RF = (382.5 − 280)/(1.75 × 130) = **0.451** (Operating 0.759 → 0.584). New warning names the HL-93 column, −100.0 (right) / −130.0 (left).
- **RFs that moved (main vs branch, 20 review cases):** the non-concurrent case above; the default project spliced moves in the 4th decimal only (its entered forces are rounded: DW right 94.527, left 94.573 kip; SPL-TY Operating −0.6299 → −0.6300). All other cases identical. Validation 17 of 17 (continuous chord).
- **How verified:** as above; `check-syntax`, `project-library --tool gusset` (all pass), `phone-layout --tool gusset`; 0 console errors.
- **Saved data:** no change. **Open items:** C14.7-3 answered by LRFD 10th Ed.; engineer to confirm.

## 2026-11-07 — PR: claude/gusset-m4-dead-load (PR #1044: https://github.com/mlococo88/All-Structural/pull/1044) — Warning when the factored dead load alone exceeds a resistance in a direction the live load does not act (M4; pass/fail display, no RF changes)

From the code-compliance review of 2026-11-07 (finding M4).

### M4. Dead-load-only overstress is reported   [§4: pass/fail logic of the verdicts; no rating factor changes]
- **Where:** `compute()`, after `const incomplete = …` (new `deadOver` list and warnings; `deadOver` added to the returned object); new functions `dlL()`, `dlN()`, `dlNote()` before `renderSummary()`; the verdict in `renderStatus()` (anchor `t: 'All rating factors ≥ 1.00'`) and the Summary heading (anchor `'All rating factors are at least 1.00'`).
- **Problem:** a rating factor is formed only in the live-load direction. A check overstressed by the factored dead load in the other direction (or with zero live load in that column) showed "—", and the joint could still read "All rating factors are at least 1.00". Review run: vertical L2-U2 with DC −700, DW −50, LL +55: factored compression 1.25 × 700 + 1.5 × 50 = 950 kip against L2-U2-WB 658.6 kip, but the summary said all RF ≥ 1.
- **Before:** verdict `nFail ? … : { cls: 'pass', ico: '✓', t: 'All rating factors ≥ 1.00' }`; Summary heading `nFail ? … : low.length ? 'All rating factors are at least 1.00' : 'No rating cases'`.
- **After:** for every check, rating case and direction with a resistance: LRFR D = γ<sub>DC</sub>DC + γ<sub>DW</sub>DW (minimum factors where that load acts against the direction), compared with φ<sub>c</sub>φ<sub>s</sub>C; LFR A<sub>1</sub>D (A<sub>1,min</sub> where D < 0) compared with C. Where D > 0 and D > resistance, and that case has no rating factor in that direction (live load opposite or zero), a warning per check lists the cases with D, the resistance and D/C. The verdict and the Summary heading then read "Dead load alone exceeds the resistance in n checks (ids)" (fail), or append it to "n rating cases below 1.00". Where the RF is already formed in that direction it is negative and already shows the failure, so no extra warning is given.
- **Decision (pending engineer review):** reported as a warning and a failed verdict; no rating factor value (e.g. −∞) is invented. The dead load factors are those the rating uses (MBE 3rd Ed. Table 6A.4.2.2-1 / 6B.4.3; verify, MBE not in references).
- **Check case** (default project, L2-U2 forces DC −700, DW −50, LL +55 / +40): L2-U2-WB φP<sub>n</sub> = 658.6 kip; LRFR D = 1.25 × 700 + 1.50 × 50 = 950.0 kip > 658.6 kip (D/C 1.44); LFR D = 1.3 × 750 = 975.0 kip > 557.6 kip (D/C 1.75). Also L2-U2-FS (950.0 > 221.3 kip) and L2-U2-BR (LFR 975.0 > 913.5 kip). **Before:** "All rating factors are at least 1.00", governing 1.172. **After:** "Dead load alone exceeds the resistance in 3 checks (L2-U2-FS, L2-U2-BR, L2-U2-WB)", 3 warnings; every RF unchanged.
- **How verified:** main vs branch on 20 review cases: every capacity and RF identical; only the warning count moved, in the dead-load case above and in two spliced validation models whose LFR live load columns are zero (CL-WB LFR D 286.0 > 242.4 kip). Validation 17 of 17. `check-syntax`, `project-library --tool gusset`, `phone-layout --tool gusset` pass; 0 console errors.
- **Saved data:** no change.

## 2026-11-07 — PR: claude/gusset-m5-ridot (PR #1049: https://github.com/mlococo88/All-Structural/pull/1049) — Owner selection; RIDOT: LRFD 10th Ed. 6.5.4.2 resistance factors for gusset plates and the condition-factor requirement (M5; §4 for RIDOT only, AASHTO unchanged)

From the code-compliance review of 2026-11-07 (finding M5). Engineer asleep; no question asked; decision pending engineer review.

### M5. `P.owner` and the RIDOT rules   [§4: resistance factors, owner RIDOT only]
- **Where:** new `OWNERS`, `ownOf`, `ownCode`, `ownDef`, `ownPhi` just before `function prm(code)` (exported `OWNERS`, `ownDef`); `compute()` first line, anchor `const p = prm({ ...ownCode(P), ...P.code })` (was `const p = prm(P.code)`); the φ<sub>c</sub>, φ<sub>vy</sub>, φ<sub>cs</sub> rows in `capWB`, `capPV`, `capSPC`, `capSPY`, `capSPF` (text and reference follow the owner); a RIDOT warning after `const CASES = ratingCases(P, p), fac = …`; Rating input pane, new "Owner" section (`paneRating`); `onInput` (owner change rebuilds the Rating pane and the Code parameters tab; a code value equal to the *owner* default is no longer stored as a change); `fillInputs` and `renderParams` (Value and Default show the owner default); `defaults()` gets `owner: ''`.
- **Problem:** RIDOT LRFR Guidelines (Sept 2022) 4.2.1 take the resistance factor φ as specified in the LRFD Specifications for new construction; 4.2.2 makes the condition factor φ<sub>c</sub> mandatory (Table 4); 4.2.3 applies the MBE system factors; 6.5.4 rates gussets per MBE 6A.6.12.6. The tool had no owner choice and always used the MBE rating values φ = 0.90 (compression), 1.00 (shear yielding), 0.85 (chord splice).
- **After:** owner `RIDOT`: default p.phiC = 0.75, p.phiVY = 0.80, p.phiCS = 0.65 (LRFD 10th Ed. 6.5.4.2 φ<sub>cg</sub>, φ<sub>vy</sub>, φ<sub>cs</sub>); a value the user entered on the Code parameters tab still wins. A warning states the factors used, the Table 4 condition-factor values (1.00 CS 1–2; 0.95 / 1.00 CS 3; 0.85 / 0.90 CS 4, estimated / field-measured loss) and the entered φ<sub>c</sub> and φ<sub>s</sub> (the user enters φ<sub>c</sub>; it is not chosen automatically). Owners `''` (AASHTO), `MassDOT`, `CTDOT`: no change (notes only: MassDOT Bridge Manual 7.2.2.3B LFR requirement for ASD/LFD trusses; CTDOT BDM has no gusset rules). LFR unchanged for every owner.
- **Decisions (pending engineer review):** (1) RIDOT 4.2.1 is read as overriding the MBE rating values kept by the engineer's 2026-10-19 decision, for RIDOT projects only. (2) The other LRFD-identical factors (φ<sub>y</sub>, φ<sub>u</sub>, φ<sub>bs</sub>, φ<sub>bb</sub>, bolts, φ<sub>vu</sub>) and the rivet values (MBE only) are unchanged. (3) No automatic condition factor: the rater enters φ<sub>c</sub> (Table 4 is guidance with rater discretion). (4) Whether MBE Table 6A.4.2.4-1's 0.90 for riveted truss members applies to gusset plates: verify (MBE not in references).
- **Governing provisions:** RIDOT LRFR Guidelines (Sept 2022) 4.2.1, 4.2.2 (Table 4), 4.2.3, 6.5.4; AASHTO LRFD BDS 10th Ed. (2024) 6.5.4.2.
- **Check case** (default project, owner RIDOT, φ<sub>c</sub> = φ<sub>s</sub> = 1.0, LRFR Inventory HL-93):
  - L2-U1-WB: 0.90 × 730.84 = 657.8 kip → **0.75** × 730.84 = **548.1 kip**; RF (657.8 − 223.5)/262.5 = 1.654 → (548.1 − 223.5)/262.5 = **1.237**.
  - SP1-Y: 1.00 × 0.58 × 36 × 48 × 1.0 × 0.88 = 882.0 kip → **0.80** × 882.0 = **705.6 kip**; RF (882.0 − 241.05 − 46.28)/337.46 = 1.762 → (705.6 − 287.33)/337.46 = **1.239**.
  - Governing stays L2-U1-FS 1.172 (LRFR) and L2-U1-WB 1.403 (LFR).
  - Default spliced, RIDOT: SPL-TY 502.0 → 383.9 kip (×0.65/0.85), governing LRFR Inv L1-L2-FS −0.519 → SPL-TY −0.632.
- **How verified:** main vs branch on 20 review cases: every AASHTO case identical; only the two RIDOT cases moved (values above). UI: choosing RIDOT in the Owner select changes the note, the Code parameters show 0.75 (Default "0.75 (RIDOT; AASHTO 0.9)"), typing 0.90 there is kept as a change and restores 657.8 kip. Validation 17 of 17 (owner AASHTO). `check-syntax`, `phone-layout --tool gusset` pass; `project-library --tool gusset` passes except its four "identical to main" checks, whose only difference is the new field `P.owner = ''`. 0 console errors.
- **Saved data:** new field `owner` (default `''`, AASHTO): older saves open as AASHTO, unchanged; no key change. An older copy of the tool ignores the field.

## 2026-11-07 — PR: claude/gusset-m6-lfr-rivet (PR #1051: https://github.com/mlococo88/All-Structural/pull/1051) — LFR rivets of unknown origin: φF<sub>v</sub> 30 → 23.8 ksi, consistent with LRFR (M6; §4, conservative, verify)

From the code-compliance review of 2026-11-07 (finding M6).

### M6. Default `FvR0L`   [§4: fastener strength default]
- **Where:** `PARAMS`, row `['FvR0L', 'lfr', 'LFR fastener strengths', …]`.
- **Problem:** LFR rated rivets "built before 1936 or of unknown origin" with the A502 Grade 1 value (30 ksi), while LRFR distinguishes them (MBE Table 6A.6.12.5.1-1: 23 vs 29 ksi, −21 %). Likely unconservative for old rivets, and it matters for MassDOT (Bridge Manual 7.2.2.3B requires LFR gusset ratings of ASD/LFD trusses). The FHWA-IF-09-014 / MBE 6B value could not be checked (not in references).
- **Before:** `…, 'Rivet design shear strength: built before 1936 or of unknown origin', 30, 'ksi', 'FHWA-IF-09-014; AASHTO Std. Spec. 17th Ed. Table 10.56A', 1, 'Taken equal to A502 Grade 1. Some owners require a lower value for old rivets.'],`
- **After:** `…, 'Rivet design shear strength: built before 1936 or of unknown origin', 23.8, 'ksi', 'Judgment, consistent with MBE 3rd Ed. Table 6A.6.12.5.1-1 (verify FHWA-IF-09-014 / MBE 6B; not in references)', 1, '<note: 30 × 23/29 = 23.8; 30 restores the former value>'],`
- **Decision (pending engineer review):** 23.8 ksi = 30 × 23/29 (the LRFR ratio of unknown-origin to Grade 1 rivet strength), flagged "least certain" / verify. **Saved data:** no migration: projects that never changed `FvR0L` take the new, lower default (conservative); a project that entered a value keeps it. No key or format change.
- **Check case** (default project, L2-U1, 48 shear planes, A = 0.6013 in², LFR Inventory HS20, A<sub>1</sub>D = 1.3 × 174 = 226.2, A<sub>2</sub>L = 2.17 × 115 = 249.55):
  - **Before:** C = 48 × 30 × 0.6013 = **865.9 kip**, RF = (865.9 − 226.2)/249.55 = **2.563**.
  - **After:** C = 48 × 23.8 × 0.6013 = **686.9 kip**, RF = (686.9 − 226.2)/249.55 = **1.846**.
  - Governing LFR Inventory stays L2-U1-WB 1.403. Default spliced: governing LFR Inv L1-L2-FS −0.205 → −0.402.
- **How verified:** main vs branch on 20 review cases: only LFR fastener-shear values of unknown-origin rivets (r0) moved; Grade 1 rivet and bolt cases (validation model, r1, bolts, variant) identical. Validation 17 of 17 (Grade 1). `check-syntax`, `phone-layout --tool gusset` pass; `project-library --tool gusset`: its four "identical to main" checks show exactly this change; all other checks pass. 0 console errors.

## 2026-11-07 — PR: claude/gusset-m3-partial-planes (PR #1057: https://github.com/mlococo88/All-Structural/pull/1057) — Partial shear planes around compression members (LRFD 10th Ed. 6.14.2.8.3): automatic planes, and user planes as segments with a loaded member (M3; §4, new check)

From the code-compliance review of 2026-11-07 (finding M3). Engineer asleep; decisions pending engineer review.

### M3. New partial-plane checks   [§4: new limit-state check; existing checks unchanged]
- **Where:** `compute()`, the shear-planes block: user-plane segment clipping (anchor `const segL = q.kind === 'user' && q.seg ?`), loaded member (anchor `const ldI = q.kind === 'user' && q.loaded ?`), and the new automatic block after the `(P.planes || []).forEach` loop (anchor `if (P.autoPartial !== false) P.members.forEach((mi, i) =>`); the check builder `planes.forEach((pl, k) => { const id = \`SP${k + 1}\`;` (new `if (pl.part)` branch); the advisory combined-action loop skips partial planes (`if (!pl.mem.length || pl.part) return;`); `defaults()` gets `autoPartial: true`; Plates input pane: the "Automatic partial planes…" switch, and per user plane "Segment only" and "Loaded member".
- **Problem:** LRFD 10th Ed. 6.14.2.8.3 requires partial shear planes around compression members, along the adjoining member fastener lines between the plate edge and other fastener lines, shear yielding only (Eq. 6.14.2.8.3-1). The tool had only full-width planes; a user plane was a whole line and its demand was every member on one side, so a code partial plane could not be entered.
- **After:**
  - **Automatic partial planes** (on by default): for every non-chord member that can be in compression (DC + DW < 0 or any LL column < 0), and for each of its two **adjoining** members (next in angle on either side): the line along that member's outermost fastener line on the compression member's side (a continuous chord: the outermost chord line), from the plate edge to the first fastener line of another member (fastener-field strips extended toward the WP but not past it), taking the part of the line that contains the projection of the compression member's fastener centroid. Demand = the compression member's force × |u<sub>i</sub> · e|; rated only with that member in compression (`dirs: '-'`); capacity φ<sub>vy</sub> 0.58 F<sub>y</sub> A<sub>vg</sub> Ω (LRFR) and the existing LFR form; SPn-U is "not applicable" (rupture not required on partial planes).
  - **User planes:** "Segment only" clips the plane to point 1 → point 2; "Loaded member" makes it a partial plane with that member's force component as demand (same rules as above). Both default off / none, so existing user planes are unchanged.
- **Decisions (pending engineer review):**
  1. Every candidate plane (one per adjoining member) is checked and the lowest governs, instead of choosing one by the three bullets of 6.14.2.8.3 (chamfer, smaller framing angle, least area): conservative.
  2. Verticals are not excluded (C6.14.2.8.3 says they are generally not subject): conservative.
  3. "Can be in compression" = DC + DW < 0 or any LL column < 0.
  4. LFR also rates the partial planes, with its own Ω and φ (FHWA-IF-09-014 not in references: verify): conservative.
  5. Old saves have no `autoPartial` and open with it on (new check, conservative); it can be switched off.
- **Governing provision:** AASHTO LRFD BDS 10th Ed. (2024) Art. 6.14.2.8.3, Eq. 6.14.2.8.3-1, C6.14.2.8.3.
- **Check case** (default project; L2-U1 at 130°, DC −150, DW −24, LL −150 HL-93 / −115 HS20):
  - Plane SP3 along the chord top fastener line y = 6 in, from the plate edge x = −24 to the vertical's fastener line x = −2.5: L<sub>g</sub> = 21.5 in. Demand = 150 cos 50° = 96.42 DC, 15.43 DW, 96.42 LL (73.92 HS20).
  - LRFR: V<sub>r</sub> = 1.00 × 0.58 × 36 × 21.5 × 1.0 × 0.88 = **395.0 kip**; RF Inv = (395.0 − 1.25 × 96.42 − 1.50 × 15.43)/(1.75 × 96.42) = 251.39/168.73 = **1.490**; Operating 1.931.
  - LFR: 1.00 × 0.58 × 36 × 21.5 × 0.74 = **332.2 kip**; RF Inv = (332.2 − 1.3 × 111.85)/(2.17 × 73.92) = **1.165**; Operating 1.944.
  - Plane SP4 along the vertical's left fastener line x = −2.5 from the chord line up to the plate edge: L<sub>g</sub> 31.63 in, demand 150 cos 40° = 114.9 kip DC; LRFR 581.1 kip, RF 2.038; LFR RF 1.650.
  - **Governing:** LRFR Inventory stays L2-U1-FS 1.172; **LFR Inventory L2-U1-WB 1.403 → SP3-Y 1.165**, Operating 2.342 → 1.944.
- **RFs that moved (main vs branch, 22 review cases):** every existing check value is unchanged; checks are added. Governing changes: default (LFR → SP3-Y 1.165); §2.3 variant (LRFR Inv L2-U1-WB 1.082 → SP3-Y 1.014, Legal 1.632 → 1.530, LFR 1.148 → 1.035); 1 in A325 bolts and A502 Gr. 1 rivets (LRFR Inv WB 1.654 → SP3-Y 1.490); RIDOT (LRFR Inv FS 1.172 → SP3-Y 1.022). With `autoPartial` off, every value equals main. A user plane (−24, 6) → (−2.5, 6), segment, loaded L2-U1 gives exactly SP3 above (L<sub>g</sub> 21.5, RF 1.490).
- **Validation tab:** 17 of 17; its SP1 rows are unchanged (the automatic plane of the validation model is appended as SP2).
- **How verified:** headless runs as above; drawing screenshot checked (SP3 on the chord top line left of the vertical, SP4 on the vertical's left line); `check-syntax`, `phone-layout --tool gusset` pass; `project-library --tool gusset` passes except its four "identical to main" checks (only differences: the new field `autoPartial` and the two added planes). 0 console errors.
- **Saved data:** new fields `autoPartial` (project) and `seg`, `loaded` (user planes); defaults keep existing user planes as they were. No key change.

## 2026-11-07 — PR: claude/gusset-m7-slip (PR #1058: https://github.com/mlococo88/All-Structural/pull/1058) — Optional bolt-slip check, Service II (advisory, off by default) (M7; no rating factor change)

From the code-compliance review of 2026-11-07 (finding M7).

### M7. Advisory "Bolt slip, Service II"   [advisory only; never enters the governing rating factor; default off]
- **Where:** `compute()`, before `const adv = { pint, edges, ecc, spl };` (now `{ …, slip }`), anchor `const PT = { 0.625: [19, 24]`; `advItems()` (new item `adv-slip` before "C17 (O4)"); `paneRating()` (new section "Bolt slip (advisory)"); `defaults()` gets `slip: { on: false, cls: 'A' }`; `SCOPE_OUT` text for slip.
- **Problem:** LRFD 10th Ed. 6.13.2.8 (Service II slip resistance) was listed as "not included". Whether the MBE requires slip in a gusset rating could not be confirmed (MBE not in references); RIDOT LRFR Guidelines 6.5.4 asks for splices to be rated where slip is observed.
- **After (only when switched on):** for every fastener-shear check whose fasteners are all bolts (members and the continuous-chord ΔF group): R<sub>n</sub> = K<sub>c</sub>K<sub>h</sub>K<sub>s</sub>N<sub>s</sub>P<sub>t</sub> per bolt and slip plane (LRFD 10th Ed. Eq. 6.13.2.8-1; P<sub>t</sub> Table 6.13.2.8-1, 120 ksi column for A325 and 150 ksi for A490; K<sub>h</sub> Table 6.13.2.8-2, 1.00 standard / 0.85 oversize; K<sub>s</sub> Table 6.13.2.8-3 by surface class A/B/C/D; K<sub>c</sub> 0.80 for Class C), times the shear-plane count of the fastener-shear check. RF = (R<sub>n</sub> − DC − DW)/(γ<sub>LL</sub>LL) in the live-load direction, γ<sub>LL</sub> 1.30 Inventory / 1.00 other levels; shown with ratio 1/RF among the advisory checks.
- **Decisions (pending engineer review):** advisory and off by default (verify flag); Service II load factors per MBE Table 6A.4.2.2-1 as recalled (verify, MBE not in references); φ = 1.0.
- **Check case** (default project with A325 7/8 in bolts, threads excluded, Class B, slip on; L2-U1: 6 × 4 = 24 bolts per plate, 2 plates, single shear: N = 48): R<sub>n</sub> = 1.0 × 1.0 × 0.50 × 48 × 39 = **936 kip**; D = 150 + 24 = 174 kip (compression, with the live load); RF Inventory = (936 − 174)/(1.30 × 150) = **3.908**; Operating (936 − 174)/(1.00 × 150) = 5.080.
- **How verified:** main vs branch on 23 review cases: every value identical (the check is off by default; with it on, only the advisory list grows). `check-syntax`, `phone-layout --tool gusset` pass; `project-library --tool gusset` passes except its four "identical to main" checks (only differences: the new field `P.slip` and `R.adv.slip = null`). 0 console errors; the item renders in Summary, Checks and the Report.
- **Saved data:** new field `slip` (default off). No key change.

## 2026-11-07 — PR: claude/gusset-low-calc (PR #1063: https://github.com/mlococo88/All-Structural/pull/1063) — Chord splice K = 0.50 and t<sub>g</sub> (L1), standard holes d + 1/8 for bolts d ≥ 1 in (L2), per-fastener bearing / shear (L8) (§4)

From the code-compliance review of 2026-11-07 (LOW findings L1, L2, L8). Engineer asleep; decisions pending engineer review.

### L1. Chord-splice slenderness per LRFD 10th Ed. Eq. 6.14.2.8.6-2   [§4: K and r; less conservative only when K l/r was above 25]
- **Where:** `PARAMS` rows `Ksp` (0.65 → **0.50**, reference LRFD 10th Ed. 6.14.2.8.6, no longer "least certain") and `spKLr` (reference adds Eq. 6.14.2.8.6-2, no longer "least certain"); chord-splice block anchor `const l = G[i0].sIn + G[i1].sIn, tmn = ` (before: `Math.min(...els.map(q => q.t))`, thinnest plate crossing; after: `tminP`, the thinnest gusset plate after loss = t<sub>g</sub>); the r and K rows of `capSPC`.
- **Labels:** in spliced mode, the WY / WF / WB checks of the chord members carry "(chord splice: kept, conservative; LRFD 10th Ed. 6.14.2.8.4, 6.14.2.8.5 and C6.14.2.8.6 do not apply it to chord splices)". They stay in the rating (conservative; engineer's call on C14.7-2).
- **Check case** (validation model spliced in compression, chord fastener offsets e = 3.5 in, so l = 7.0 in; t<sub>g</sub> = 0.5 in, r = 0.14434 in; A<sub>g</sub> 20, e 2.0, S<sub>g</sub> 66.667): **before** K l/r = 0.65 × 7/0.14434 = 31.52 > 25 → F<sub>e</sub> = 288.0 ksi, F<sub>cr</sub> = 0.658<sup>36/288.0</sup> × 36 = 34.17 ksi, SPL-C = 0.85 × 34.17/0.08 = **363.0 kip**, RF Inv **0.474**; **after** 0.50 × 7/0.14434 = 24.25 ≤ 25 → F<sub>cr</sub> = 36, SPL-C = **382.5 kip**, RF **0.586**. With l = 3 in (all review cases) nothing changes.

### L2. Standard bolt holes d + 1/8 in for d ≥ 1 in (LRFD 10th Ed. Table 6.13.2.4.2-1)   [§4: hole size; conservative]
- **Where:** new `PARAMS` row `hStdL` = 0.125 in after `hStd`; both copies of `holeDia(f, p)` (engine and drawing/DXF module): before `return d + p.hStd;`, after `return d + (d >= 1 - 1e-9 && (f.grade === 'A325' || f.grade === 'A490') ? p.hStdL : p.hStd);`; the DXF hole-to-diameter inverse (anchor `if (d == null) d = dh - p.hStd;`) uses `hStdL` for bolts of 1 in and more.
- **Decision:** rivets keep d + 1/16 for every diameter (the table is for bolts). Net-width deductions keep the extra `dNet` 1/16 (now d + 3/16 for these bolts; conservative, see L3).
- **Effect:** for bolts d ≥ 1 in: hole 1/16 in larger: L<sub>c</sub> shorter by 1/16 in (interior) / 1/32 in (edge), net areas lower. Default project with A325 1 in bolts (review case): L2-U1-BR (−) 2603.0 → 2533.4 kip; L2-U3-WF 977.7 → 966.1 kip (RF Inv 2.873 → 2.829); L2-U3-BS 899.5 → 886.9 kip (RF 2.575 → 2.527); SP1-U 928.5 → 908.3 kip; CH-BR 5324.4 → 5303.5 kip. Governing unchanged (SP3-Y 1.490).

### L8. Per-fastener comparison of bearing and fastener shear   [§4: bearing check resistance; conservative]
- **Where:** `capBRG(hs, w, meth, dirTxt, fsC)` (new argument: the factored fastener-shear resistance of the same group), after `let C = phi * Rn;`; the member and chord `BR` checks pass `fsL.C` / `fsF.C`.
- **Problem:** fastener shear and bearing were separate totals, min(ΣFS, ΣBR). Where some holes are bearing-governed and others shear-governed, Σ min(FS<sub>i</sub>, BR<sub>i</sub>) is lower (LRFD 10th Ed. 6.13.2.7 / 6.13.2.9 per fastener).
- **After:** where the holes are mixed, the bearing check's resistance is Σ over holes and plates of min(factored bearing, C<sub>FS</sub>/(holes × plates)); otherwise unchanged (then min(ΣFS, ΣBR) already equals Σ min). Equal sharing of the fastener-shear resistance among the fasteners is assumed (as in the fastener-shear check).
- **Check case** (default project, A325 1 in bolts, threads excluded, L2-U3 in tension, LRFR): C<sub>FS</sub> = 2026.7 kip, share = 2026.7/(24 × 2) = 42.22 kip; 20 interior holes L<sub>c</sub> = 3 − 1.125 = 1.875 in: 0.80 × 1.2 × 1.875 × 0.5 × 58 = 52.2 kip > 42.22 → 42.22; 4 end holes L<sub>c</sub> = 1.455 to 1.477 in: 0.80 × 1.2 × 0.5 × 58 × (1.455 + 1.463 + 1.470 + 1.477) = 163.3 kip (each < 42.22). Per plate 20 × 42.22 + 163.3 = 1007.7; × 2 = **2015.5 kip** (bearing alone 2414.6 kip; before L2 and L8 2491.1 kip). RF Inv L2-U3-BR 8.639 → **6.827** (FS 6.866).
- **How verified (L1, L2, L8):** main vs branch on 26 review cases: identical except the three cases that exercise these rules (A325 1 in bolts; A490 1 in bolts on 5/16 in plates; spliced validation model with l = 7 in). Riveted and 7/8 in cases (default, validation, variant …) identical. Validation 17 of 17. `check-syntax`, `phone-layout --tool gusset` pass; `project-library --tool gusset` passes except its four "identical to main" checks (only differences: `R.p.Ksp` 0.65 → 0.5 and the new `R.p.hStdL`). 0 console errors.
- **Saved data:** no change (a project with an entered `Ksp` keeps it).

## 2026-11-07 — PR: claude/gusset-low-display (PR #1067: https://github.com/mlococo88/All-Structural/pull/1067) — Citations and flags LRFD 10th Ed. confirms (L3, L4, L5), "Shear plane" label for full-width planes (L6), "§" links in the report's Rating summary (L7)   [citations, labels and links only; no computed value changes]

From the code-compliance review of 2026-11-07 (LOW findings L3 to L7).

- **L3 (`PARAMS` row `dNet`):** reference "LRFD 10th Ed. 6.8.3" → "Judgment (former practice; LRFD 10th Ed. 6.8.3 and 6.13.4 deduct the nominal hole only)", with a note that the extra 1/16 in is conservative and 0 gives the 10th Ed. rule. Value unchanged (0.0625 in).
- **L4 (flags LRFD 10th Ed. confirms):** `capAn` and `capAnOn` no longer "least certain" (6.13.5.2 names gusset plates; 6.14.2.8.5); `Om` reference Eq. 6.14.2.8.3-1, note "confirmed"; the C15 Whitmore warning (anchor `It is clipped at the plate edges only.`) now cites LRFD 10th Ed. 6.14.2.8.4 / 6.14.2.8.5 (section not reduced at adjoining bolt lines); `ref.spc` cites Eqs. 6.14.2.8.6-1, -2 first; `ref.pvy` cites Eq. 6.14.2.8.3-1. MBE article numbers keep "verify". (K<sub>sp</sub> and the limit of 25: done in L1, PR #1063.)
- **L5 (edge slenderness):** `PARAMS` row `edgeC`, the advisory item `adv-edge` (ref and text), the code comment and the Method tab now cite LRFD 10th Ed. 6.14.2.8.7 (a detailing "should be stiffened" rule; C6.14.2.8.7: no correlation with the buckling resistance), formerly Std. Spec. 17th Ed. 10.16.11; no longer "least certain". Still advisory.
- **L6 (labels):** `LSNAME.pvy/pvu` "Partial shear plane, …" → "Shear plane, …"; the full-width plane checks' group "Partial shear plane" → "Shear plane" (the M3 partial planes keep "Partial shear plane"); input section, derived-geometry table heading and Method item renamed "Shear planes"; `Om`/`OmL` description "partial shear planes" → "shear planes".
- **L7 (§6 links):** `ratingMatrix(forReport)` puts `data-key="cr-chk-<id>"` on each check-id cell and on each governing cell; `gprTable` passes it as the cell `key`; `gprModel` drops a key whose check is not worked in that report (e.g. sections switched off). The shared report's Rating summary now reads e.g. "L2-U1-FS §5.1"; default project: 28 links, none unresolved (`§?`: 0); before: 0.
- **How verified:** main vs branch on 27 review cases: every capacity, RF and governing value identical (numbers untouched). `check-syntax`, `phone-layout --tool gusset` pass; `project-library --tool gusset` passes except its "identical to main" checks, which see only the changed labels and the shorter "least certain" lists of the checks (L4). 0 console errors. Report text checked with `SharedReport.text`.
- **Saved data:** no change.

## 2026-11-07 — PR: claude/gusset-engineer-checks-docs (PR #1071: https://github.com/mlococo88/All-Structural/pull/1071) — The 2026-11-07 review decisions listed as pending engineer review in `ENGINEER_CHECKS.md` and `tools.html` (GPR-DOC; docs bookkeeping only, no tool change)

- **Where:** `ENGINEER_CHECKS.md` section C: the **Gusset** line (anchor `**Gusset** — C14.7-1 (open)`; was `**Gusset** — MBE 6A.6.12.6.9 chord splice (equation, K 0.65, KL/r 25, φ_cs 0.85, tension eccentricity); drop chord Whitmore buckling for a compression splice?; splice demand basis; O2 …`) now states C14.7-1 and C14.7-2 open and C14.7-3 answered by M2 (to confirm); new block "Gusset Plate Rating, 2026-11-07 code-compliance review, PRs #1026–#1067" with items GPR-H1, H2, M1, M2, M4, M5, M6, M3, M7, L1/L2/L8, L3–L7 and GPR-V (the "verify (MBE not in references)" items, part of check A8). `tools.html`, "Results changed … review first" list: one new `<li><b>Gusset:</b> 2026-11-07 review decisions to confirm: …</li>` before the Pile line.
- **Content:** the "Decision (pending engineer review)" items of the entries for PRs #1026, #1031, #1036, #1040, #1044, #1049, #1051, #1057, #1058, #1063 and #1067 above, with the numbers from their check cases (H2 reverses C4.4, old saves not migrated, `lmidAvg` restores the average; M5 RIDOT φ over the 2026-10-19 decision; M6 23.8 ksi; M7 bolt slip; M3 default LFR 1.403 → 1.165).
- **Governing provision / check case:** none (no formula, factor, value or citation in the tool changed).
- **How verified:** `node tests/check-syntax.mjs` passes; no tool HTML file changed (`git diff --stat`: `ENGINEER_CHECKS.md`, `tools.html`, this log).
- **Saved data:** no change.

## 2026-11-07 — PR: fix/report-plaintext-tex (PR #1138: https://github.com/mlococo88/All-Structural/pull/1138) — the plain text this tool compares keeps its pre-TXP form (shared/steps.js TXP; no change on screen or in print)
### Where
- the worked-equation step labels of the shared Report (`$…$` in a label as text). Anchor text: `legacy` next to the call below.
- Before: `id(lab), label: (lab.replace(/\$[^$]*\$/g, m => SharedSteps.toText(m.slice(1, -1))) || 'Equation') + (lines.length > 1 ? ` (${k + 1} of ${lines.length})` : ''), sym: tx, eq: '', sub: '', value: null, unit: '', ref: k ? '' : ref })`
- After: `id(lab), label: (lab.replace(/\$[^$]*\$/g, m => SharedSteps.toText(m.slice(1, -1), { legacy: true })) || 'Equation') + (lines.length > 1 ? ` (${k + 1} of ${lines.length})` : ''), sym: tx, eq: '', sub: '', value: null, unit: '', re`
### Problem
- shared/steps.js `toText` (and so `SharedReport.text`) now writes TeX outside the notation subset as readable text (TXP, `fixlog/shared-steps.md`).
  This tool uses that plain text internally (to decide what to copy into its Report, or as a label / note / sheet text); `{ legacy: true }`
  keeps that text exactly as before, so the Report, the labels and the sheets stay as they were.
### Governing provision
- None (display only; no computed value changes).
### Check case
- Default project, origin/main vs this branch, headless: the Report's rendered text (`.rp-doc` textContent) and the page text are identical.
### How verified
- `node tests/check-syntax.mjs`; `node tests/engine/run.mjs`; the headless comparison listed in the PR.

## 2026-11-08 — PR: nl-gusset-a (PR #1187: https://github.com/mlococo88/All-Structural/pull/1187) — GPNL-1: long Method notes as a bold lead and a list (Method tab and Report appendix; display only, no result change)

### GPNL-1. Method tab: long paragraphs and items split into a lead and a list   [display only] [no result change]
- **Request (engineer, 2026-11-07/08):** "there are some sections that just have this block of text. Can we split this up into a numbered list or bullets or some other way so it's not just a text that will likely get overlooked because it's too long." Part 1 of 2 for this tool (the Method tab, which is also the Report appendix "Appendix: method"). The other tabs, the warnings and the Report front matter follow in GPNL-2.
- **Rule used:** a note is long if it is over ~300 characters, has 3 or more sentences, or carries several facts in one paragraph. It becomes a one-line lead (the first sentence, as before), then a sub-list (`<ul class="gpNLu">`) with bold lead words. Every sentence, number, citation, badge and link is kept, in the same order; only the lead words, list-start capitals and end punctuation are new. New lead words carry no digits, so the digit sequence of the page and the Report is unchanged.
- **CSS** (after `.man-part li { margin: 3px 0; }`), tool-scoped, no new colours:
  ```css
  .gpNLl { font-weight: 600; margin: 6px 0 2px; }
  .gpNLu { margin: 2px 0 6px 20px !important; padding-left: 0; }
  .gpNLu > li { margin: 2px 0; }
  .gpNLa { margin: 4px 0 4px; }
  @media print { .gpNLu > li { break-inside: avoid; } }
  ```
- **Report walker** (`gprItems`, anchor `if (tag === 'UL' || tag === 'OL') { flush();`). Before: each `<li>` became one note `'• ' + gprInline(li)` (a nested list would have been run into the item's text). After: an item with a nested `UL`/`OL` or an action line `.gpNLa` gives the item's own text (`'• …'`, as before), the action line as a warning note, then one note `'◦ ' + text` per sub-item. An item with neither is unchanged (same object, same text).
  ```js
  const subs = [...li.children].filter(k => /^(UL|OL)$/.test(k.tagName)), acts = [...li.children].filter(k => k.classList.contains('gpNLa')), own = subs.length || acts.length ? li.cloneNode(true) : li;
  if (own !== li) [...own.children].forEach(k => { if (/^(UL|OL)$/.test(k.tagName) || k.classList.contains('gpNLa')) k.remove(); });
  const t = gprClean(gprInline(own)); if (t) push({ type: 'note', text: (tag === 'OL' ? (i + 1) + '. ' : '• ') + t });
  acts.forEach(a => { const x = gprClean(gprInline(a)); if (x) push({ type: 'note', text: x, warn: true }); });
  subs.forEach(u => [...u.children].forEach(q => { const x = gprClean(gprInline(q)); if (x) push({ type: 'note', text: '◦ ' + x }); }));
  ```
- **Notes changed** (`methodHtml`; anchor = the old opening text → lead → item lead words). Exact before / after: the PR diff.
  1. Geometry, "Whitmore section: lines at θW" → Adjacent members / Net width.
  2. Geometry, "Lmid: three lengths are measured" (2,260 characters) → action line "Decision pending engineer review: the LRFR length is taken from the middle of the Whitmore section by default." (new wording, no digits; the original "decision pending engineer review" stays in the LRFR item) → LRFR / LFR / Continuous chord / Whitmore end clipped at the plate edge / Plate not continuing toward the WP / Along a plate edge / Warning / Orientation. Both engineer badges kept at the end of their items.
  3. Geometry, "Shear planes (full-width planes" → Lengths / Demand.
  4. Custom patterns intro "A member's fasteners are either a grid" → lead "… a grid (…) or custom." → Custom / Rows and gage lines / Limit states.
  5. Custom, "Bearing: for each hole" → Staggered holes.
  6. Custom, "Whitmore section: spread at θW" (1,502 characters; the `<br>` paragraph is now an item) → Warning / Far row of a staggered pattern (rule C11 …) / Spread of a staggered far row / Otherwise / Row nearest the WP / Long-joint length.
  7. Custom, "Staggered holes (s²/4g" → Path search / Other rows / Whitmore / Partial shear planes / Each net length.
  8. Custom, "Block shear: tension plane across the row nearest the WP between the outer holes" → Net lengths / No hole at a corner.
  9. Custom, "Inputs and warnings:" → Errors / Warnings only / Conversion.
  10. Custom, "Saved data and older copies" → Custom member / Project files.
  11. "Summing the two plates" → lead "Member forces are entered for the whole joint (both gusset plates)." → Plate resistances / Fastener shear / Assumption.
  12. "Continuous chord" → Checked / Not applicable.
  13. "Chord spliced at the joint" paragraph → Splice section / Splice line / No splice plates entered.
  14. Splice "Demand:" → Each load column / V and M / Eccentricity.
  15. Splice "Compression (SPL-C):" → Fcr / Least-certain parameters / Whitmore buckling.
  16. Splice "Tension (SPL-TY, SPL-TF" → Splice line / Net section / Fy, Fu / Shear lag / Earlier form.
  17. Advisory "Combined actions on a plane" → Shear with normal force / With moment / Resistances.
  18. Advisory "Free-edge slenderness (O3)" → Status / Free edge.
  19. "Rating" paragraph → new lead "The rating factor of each limit state, by method:" → LRFR / LRFR resistance factors for the gusset plate / LFR / Live load direction / Dead load opposite to the live load effect / Concurrency.
  20. "CAD (DXF) exchange" paragraph → lead "Members tab, “CAD (DXF)”: download a template, export the current model, or import a DXF." → Templates / Files / Not read.
  21. "GP-M<n>-WL" → Angle / Without it.
  22. "GP-M<n>-BOLT" → Grouping / Regular grid / Custom member / Fastener diameter.
  23. "GP-DATA" → Keys / Per member / Unknown keys and invalid values.
  24. "Import shows the current model" → new lead "Import:" → Shows / Apply / Members / Undo import.
- **Not changed here:** the `VERIFY_NOTE` paragraph at the top of the Method tab (a constant also used on the Project, Code parameters and Report pages: GPNL-2); "Not included in Phase 1" (already a list); items under ~300 characters with one or two facts.
- **Formulas, factors, units, code references:** none changed (§4 does not apply). **Saved data:** none.
- **Check case:** default project, Method tab, the Lmid item: before one 2,260-character paragraph; after the lead "Lmid: three lengths are measured … or the plate edge.", the action line and eight bullets; "K = 0.5", "K = 1.2", "2026-11-07, H2" and both badges unchanged. Report appendix: the same lead as a "• " line, the action line as a warning note, then eight "◦ " lines.
- **How verified:** headless Chromium, origin/main vs the branch, 11 cases (default; validation model; templates t2h heel joint, t5u upper chord and t4v with forces; a custom hole pattern; bolt slip on; LFR only; LRFR only; section loss; Lmid average): `R` (errors, warnings, checks, governing, advisory, equilibrium) identical; the digit sequence of every output tab, every input pane, the status bar and the Report model identical; only the Method tab text changed. Validation 17 of 17. 0 console errors. `check-syntax`, `phone-layout --tool gusset`, `project-library --tool gusset` pass. Screenshots at 1440 and 390 px.
- **Other copies:** none.

## 2026-11-08 — PR: nl-gusset-b (PR #1195: https://github.com/mlococo88/All-Structural/pull/1195) — GPNL-2: long notes on the input and output tabs, the warnings and the Report front matter as a bold lead and a list (display only, no result change)

### GPNL-2. Input panes, Summary, Drawing, 3D, Checks (advisory), Rating, Code parameters, Validation, warnings, Report   [display only] [no result change]
- **Request:** as GPNL-1 (#1187, the Method tab). Same rule: a note over ~300 characters, with 3 or more sentences, or with several facts in one paragraph becomes a lead and a list with bold lead words. Every sentence, number, citation and link is kept, in the same order. New lead words carry no digits.
- **New helper** (after `const T = String.raw;`), anchor `/* GPNL-2 (2026-11-08, engineer`:
  ```js
  function gpNL(lead, items, o = {}) { const li = (items || []).filter(Boolean).map(x => '<li>' + (Array.isArray(x) ? `<b>${x[0]}</b> ${x[1]}` : x) + '</li>').join('');
    return (o.act || []).filter(Boolean).map(a => `<div class="alert warn gpNLa">${a}</div>`).join('') + (lead ? `<div class="gpNLl">${lead}</div>` : '') + (li ? `<ul class="gpNLu">${li}</ul>` : ''); }
  function warnHtml(w) { const n = R && R.warnNL && R.warnNL[w]; return n ? `<b>${esc(n[0])}</b><ul class="gpNLu">${n[1].map(x => `<li>${Array.isArray(x) ? `<b>${esc(x[0])}</b> ${esc(x[1])}` : esc(x)}</li>`).join('')}</ul>` : esc(w); }
  ```
  A note becomes `<div class="note gpNL">${gpNL(lead, [[leadWords, text], …])}</div>` (or `hint`, `note-p`, `cap`, `alert warn`); `null` items are skipped (conditional facts).
- **CSS** (after the GPNL-1 block): `.gpNL > .gpNLl { margin: 0 0 1px; }`, `.gpNL > .gpNLu { margin: 3px 0 2px 18px !important; }`, `.gpNL > .gpNLa { margin: 2px 0 5px; }`, `.dlist .gpNLu { margin: 1px 0 2px 16px !important; }`. No new colours; inherits the note / hint / alert colours.
- **Report walker** (`gprItems`, before `if (cl.contains('alert')) { flush();`): a `.gpNL` block is printed as one note per part, the lead then "• " per item; inside an `alert warn`/`fail` (or an action line `.gpNLa`) each part keeps `warn: true`. Before, a `div` was run into one note.
- **Warnings** (`compute`): each long warning keeps its text byte-identical, now built from the same pieces (`a`, `b`, …) and joined as before, and gains a display-only lead and list through `nlw(msg, lead, items)`, stored in `warnNL` (keyed by the text). The result object carries it as a **non-enumerable** property (`Object.defineProperty(…, 'warnNL', { value: warnNL })`), so `R` compares, saves and hashes exactly as before. The Summary "Warnings" card and the Report "Warnings:" list draw `warnHtml(w)`; the status-bar count and everything else still read `R.warnings`. Warnings changed (anchor = the text opening):
  1. "Member … (custom holes): … outside the …° Whitmore spread lines" → Verify.
  2. "Member … (custom holes), block shear: no hole at" → Block used / Verify.
  3. "Member …: the Whitmore section crosses the outline of" → Clipping / Area / Status.
  4. "Member …, L_mid: L… stops along the plate edge" → one "Stop:" item per stopped length / Lengths / Judge.
  5. "Owner RIDOT (LRFR Guidelines, Sept 2022):" → Resistance factors / Condition factor / System factor.
  6. "…: the factored dead load alone, in the … direction, exceeds the factored resistance:" → one item per rating case / Why no rating factor shows it.
- **`VERIFY_NOTE`** → `VERIFY_L` (its two sentences; `VERIFY_NOTE` was only displayed and is removed) and `verifyItems()` = Defaults / Action. Used by the Project "Verify the code parameters." alert (+ Where: the Code parameters tab / fix log sentence), the Code parameters "Defaults must be verified." alert, the Method tab, Report §1 "Verification of code parameters:" and Report "Code parameters".
- **Other notes changed** (anchor = the old opening → lead → item lead words):
  1. Summary, "Lowest RF over the limit states of each member or plane" → Limit states / Highlighted / Click a value.
  2. Plates, "Continuous: the two chord members' fasteners" → lead "Chord at the joint:" → Continuous / Spliced.
  3. Plates, "Plates other than the gusset plates that cross the splice line." → None entered / Flange plate / Web plate / Offset / Holes.
  4. Plates, "The demand on a plane is the component" → Automatic planes / Partial plane.
  5. Members, "Each member: work line from the work point" → Work line / Fastener rows / Gage lines / Irregular hole pattern.
  6. Forces, "A design column is rated at Inventory and Operating." → lead "Live load columns:" → Design / Legal and permit / Stress reversal.
  7. Forces, `eqmNote()` with a residual: lead "Joint equilibrium of the member forces (ΣF): …" → Residual (HEEL_EQM, or the panel-point-load sentence) / Shear planes. Without a residual: one line, as before.
  8. Rating input, "MBE Eq. 6A.4.2.1-1: C = φcφsφRn" → Defaults / Confirm.
  9. Drawing caption "Colours: D/C for" → lead "Legend:" → Colours / Thick line / Violet arrows / Dotted / Dashed / Wide amber outline (when shown) / Scroll.
  10. 3D caption (`#v3-cap`, now a `div`) "Colours: governing D/C for" → lead "Legend:" → Colours / Lines / View.
  11. Rating tab, "Each check is rated for each live load column" → Tension-only / Compression-only / Both / Dead load acting against the live load effect.
  12. Validation, "The validation model is one diagonal at 45°" → Code parameters / Hand values.
  13. Advisory free edge (`adv-edge`): ADV_NOTE as the lead → Limit / Basis / Not a rating limit; "Free edge: a run of the plate outline" → Outside / Lg / Member widths.
  14. Advisory bolt slip (`adv-slip`) → Requirement / Resistance / Rating factor / Ratio shown.
  15. Advisory eccentric groups (`adv-ecc`) → e / Note given / Equal sharing / Plates of different thickness.
  16. Advisory combined actions (`adv-<plane>`): ADV_NOTE as the lead → Plane / Forces / Heel joint (when shown); "Shear with normal force (O16)" paragraph → lead "Interaction checks:" → Shear with normal force (O16) / Shear, normal force and moment (O1) / Demand.
  17. Report §1 Objectives "Rate the gusset-plate connection at … for …:" → Limit states / Advisory checks.
- **Not changed:** the Code parameters table notes and the "where" table descriptions (table cells; the Report reads them as table cells); notes under ~300 characters with one or two facts (the bolt-slip input note, `CONC_NOTE`, `HEEL_SP`); the "Not included in this calculation" list (already a list).
- **Formulas, factors, units, code references:** none changed (§4 does not apply). **Saved data:** none.
- **Check case:** default project with Owner = RIDOT, Summary "Warnings (1)": before one 640-character line; after the bold lead "Owner RIDOT (LRFR Guidelines, Sept 2022):" and three bullets (φ 0.75, 0.80, 0.65; φ_c 1.00; φ_s 1.00 (M5)). `R.warnings[0]` is the same string, byte for byte.
- **How verified:** headless Chromium, origin/main vs the branch, the 11 cases of GPNL-1: `R` identical; the digit sequence of every output tab, input pane, the status bar and the Report model identical. Warning text: 13 more models that raise all six changed warnings (RIDOT; Whitmore crossing; spliced chord with L2-L3 at 30° (L_mid stop warnings); dead load alone over capacity (19 warnings); custom hole outside the spread lines; custom pattern without a corner hole): `R.warnings` identical to main in every model. Validation 17 of 17. 0 console errors. `check-syntax`, `phone-layout --tool gusset`, `project-library --tool gusset` pass (the first run, with `warnNL` enumerable, failed its "results identical" checks; hence the non-enumerable property).
- **Other copies:** none.

## 2026-11-08 — PR: nl-gusset-panel (PR #1202: https://github.com/mlococo88/All-Structural/pull/1202) — GPLS: left rating summary panel at 1200 px and wider (display only, no result change)

### GPLS. Rating summary column on the left at 1200 px and wider   [display only]
- **Request (engineer, 2026-11-07/08):** add the left summary panel, as in Retaining Wall (RWDL #959, RWLB #984), Spread Footing (SFLB #988), Light Pole (LPLB #991, #994/#997) and Shear and Moment Diagrams (SMLS #1130).
- **What changed (screen only):**
  - At **1200 px and wider** a new left column `#gpDashCol`, left of the inputs sidebar (**240 px** from 1200 to 1499 px, **280 px** from 1500 px), titled "Rating summary". It holds one chip per line (expand button, name, value, status), in three groups:
    - **Rating cases:** one chip per rating case, showing the governing RF (`R.gov`, as the status-bar chips). Status OK, or NG below 1.00; "incomplete" / ERROR when a check could not be computed. Expanded: the governing check.
    - **Members and planes:** one chip per member or plane, showing the lowest RF over the rating cases. Each case's value comes from the same loop as the Summary table "Governing rating factor by member or plane". Expanded: the value and check for each case.
    - **Advisory (not in the RF):** one chip per advisory check, showing its ratio or flag count (`advItems`, as the Summary "Advisory checks" card). Status ADV, amber when the ratio is over 1.00 or something is flagged.
  - Chip colours follow the tool's RF classes (`rfCls`): green for 1.20 and up, amber for 1.00 to 1.20, red below 1.00 or on error. NG / error chips start expanded.
  - **Click a chip (or Enter / Space):** opens the Checks tab card that works the value (`gotoCheck(id)`, the same as the status-bar chips) or the advisory card (as `[data-goadv]`), and scrolls it to the top (CLAUDE.md §6).
  - « shrinks the column to a 42 px strip (vertical title and the "n NG" / "no NG" badge); » opens it again. The state is kept under the per-browser UI key **`gussetRating.dashCollapsed.v1`** ('1' = collapsed). It is not in the project, the autosave or the export.
  - **Below 1200 px nothing changes**, including the tablet and phone layouts. The Summary tab and the status bar are unchanged; the column only repeats their values. Print prints the Report, which is unchanged (the column is `noprint` and hidden in print).
  - An input error shows "No results: input error(s). See the Summary tab." in the column.
- **Where (`Gusset Plate Rating.html`):**
  - **CSS:** after `@media print { .gpNLu > li { break-inside: avoid; } }`, the block starting `/* GPLS (2026-11-08, engineer: the left summary panel` (`#gpDashCol`, `#gpDashHead`, `.gpCh…`, `@media screen and (min-width: 1200px)` and `(max-width: 1499.98px)`). It uses only the tool's colour variables.
  - **HTML:** `<div class="app" id="app">` → after it, `<aside id="gpDashCol" class="noprint" aria-label="Rating summary">…</aside>` (toggle `#gpDashTgl`, title, count `#gpDashCnt`, list `#gpDash`).
  - **JS:** before `/* ---------- rating matrix ---------- */`, the block `/* GPLS … */` with `GPDD`, `gpDashItems()`, `gpDashRender()`, `gpDashPlace()`, `gpDashColl()` and a start-up IIFE. Before / after in `recompute()`:
    - Before: `  if (R.errors.length) { renderErrors(); return; }` / `  renderStatus(); updateAuto();`
    - After: `  if (R.errors.length) { renderErrors(); gpDashRender(); return; }` / `  renderStatus(); gpDashRender(); updateAuto();`
- **Formulas, factors, units, code references:** none changed (§4 does not apply). The member/plane value is the minimum over the rating cases of the Summary table's values; nothing new is computed. **Saved data:** none changed; one new UI key, prefixed for this tool (§5).
- **Check case:** default project at 1440 px, the column shows:
  - Rating cases: LRFR Inventory HL-93 RF 1.17 OK, LRFR Operating 1.52, LFR Inventory HS20 1.16, LFR Operating 1.94.
  - Members and planes: L2-U1 1.17, L2-U3 1.17, L2-U2 1.69, Chord 2.30, horizontal plane 1.41, partial planes 1.16 and 1.65.
  - Advisory: free edge 0.74, eccentric groups —, SP1 0.69.
  - Clicks land as follows: "LRFR Inventory, HL-93" → `chk-L2-U1-FS` at the top of the Checks tab; "L2-U2" → `chk-L2-U2-FS`; free-edge → `adv-edge`; SP1 → `adv-SP1`.
- **How verified:**
  - Headless Chromium, origin/main vs the branch, the 11 cases of GPNL-1: `R`, the digit sequence of every input pane, the status bar and the Report model identical.
  - The rendered Report tab text differs in 3 cases only because the column narrows the page (the viewer lays out a different part in the time allowed). main at 1200 px shows the same three differences against main at 1440 px.
  - Column width 240 px at 1280 and 1440 px, 280 px at 1600 px, 42 px collapsed (key saved '1'); `display: none` at 390 px, page width 390 (no side scroll).
  - 0 console errors. `check-syntax`, `phone-layout --tool gusset`, `project-library --tool gusset` pass. Validation 17 of 17.
- **Other copies:** none.

## 2026-11-10 — PR: gpr-asm-notes (PR #1294: https://github.com/mlococo88/All-Structural/pull/1294) (GPASM) — assumptions and decisions stated as notes on the tabs and in the Report (CLAUDE.md §6, engineer's rule 2026-11-10)   [display / text only; no result, saved key or format change]

### GPASM. Notes for the recorded assumptions and decisions; "pending engineer review" removed from the tool's text   [display only]
- **Source:** every "Decision (pending engineer review)" (H1, H2, M1–M7, L1/L2/L8, L3–L7) and every engineer decision in this file; template #1285 (SBASM). The PR body has the full item table.
- **Where and before / after (`Gusset Plate Rating.html`):**
  1. `PARAMS` row `lmidAvg`, note: `… (FHWA-IF-09-014: 1.2, verify). Decision pending engineer review. LFR always …` → `… (FHWA-IF-09-014: 1.2, verify). Projects saved before 2026-11-07 open with the middle length. LFR always …`
  2. `PARAMS` row `FvR0L`, note: `'M6, 2026-11-07 (decision pending engineer review): the A502 …` → `'M6, 2026-11-07: the A502 …`
  3. `PARAMS` row `phiCS`, description: `'Chord splice in compression (gusset and splice plates at the splice line)'` → `'Chord splice in compression and tension (gusset and splice plates at the splice line)'` (wording corrected: `capSPY` / `capSPF` use `p.phiCS` since H1).
  4. `paneRating()`, Owner note: RIDOT text `… gusset plates per MBE 6A.6.12.6. Decision pending engineer review (M5).'` → `… gusset plates per MBE 6A.6.12.6. The rater enters φ<sub>c</sub> below; the tool does not choose it from Table 4. The other resistance factors and the rivet strengths stay the AASHTO values.'`; AASHTO text `'AASHTO MBE / LRFD values, as in the code parameters.'` → the same plus `The LRFR gusset-plate resistance factors default to the MBE 3rd Ed. rating values (compression 0.90, shear yielding 1.00, chord splice 0.85); the lower LRFD 10th Ed. 6.5.4.2 design values are not used.`
  5. `methodHtml()`, L_mid: alert `Decision pending engineer review: the LRFR length is taken from the middle of the Whitmore section by default.` → `LRFR takes the length from the middle of the Whitmore section by default (LRFD 10th Ed. 6.14.2.8.4).`; LRFR item `default since 2026-11-07, H2, decision pending engineer review)` → `default since 2026-11-07, H2; projects saved before then also open with it)`.
  6. `methodHtml()`, chord splice: `r = t<sub>min</sub>/√12.` → `r = t<sub>g</sub>/√12, t<sub>g</sub> = thinnest gusset plate after section loss (LRFD 10th Ed. Eq. 6.14.2.8.6-2).`; `Least-certain parameters: φ<sub>cs</sub> = 0.85 and K<sub>sp</sub> = 0.65.` → `Parameters: K<sub>sp</sub> = 0.50 (LRFD 10th Ed. 6.14.2.8.6). φ<sub>cs</sub> = 0.85, the MBE rating value (least certain; RIDOT: 0.65).` (wording corrected to the L1 code); `Whitmore buckling: the check of the chord members is kept (MBE commentary may exclude it …)` → `Whitmore checks of the chord members: yielding, fracture and buckling are kept in the rating (conservative); LRFD 10th Ed. 6.14.2.8.4, 6.14.2.8.5 and C6.14.2.8.6 do not apply them to a chord splice.`
  7. `methodHtml()`, shear planes, after the `Demand:` item: new items `Fracture:` (φ<sub>vu</sub>0.58R<sub>p</sub>F<sub>u</sub>A<sub>vn</sub>, Eq. 6.13.5.3-2; lowest R<sub>p</sub> of the holes on the plane; no holes → drilled value; LFR the same, verify; M1) and `Partial planes` (6.14.2.8.3; switch on by default, also for older saves; web members with DC + DW < 0 or an LL column < 0; one plane per adjoining member, all checked, lowest governs; verticals not excluded; shear yielding only; LFR too, verify; M3).
  8. `methodHtml()`, Rating: the LRFR resistance-factor item ends `… and are not used here, except for owner RIDOT (RIDOT LRFR Guidelines, Sept 2022, 4.2.1), where they are the defaults; the rater enters the condition factor φ<sub>c</sub> (4.2.2, Table 4).` (M5); new item after `Live load direction:`: `Dead load alone:` (M4).
  9. `panePlates()`, Shear planes note: new item `['Automatic partial planes:', …]` (M3).
  10. `renderRating()`, note: new item `['Dead load alone:', …]` (M4).
  11. `advItems()`, bolt slip: `RF = (R<sub>n</sub> − DC − DW)/(γ<sub>LL</sub>LL), with γ<sub>LL</sub>` → `…/(γ<sub>LL</sub>LL), φ = 1.0, with γ<sub>LL</sub>` (M7).
  12. `capBRG()`, "Per fastener" row: `its share of the fastener-shear resistance (` → `its equal share of the fastener-shear resistance, as in the fastener-shear check (` (L8).
  13. `verifyBadge`: tooltip `Needs the engineer's confirmation: ` → `Default taken without the printed source at hand: `.
  14. New `crBasis(o)` just before `function buildReport(o) {`; Report §1 Objectives list gets `...crBasis(o)` after the `Advisory checks:` item: LRFR resistance factors (values used, owner basis, "see §n, Code parameters"), Partial shear planes (rule, or "switched off"), Dead load alone.
- **Governing provisions cited (paraphrased):** AASHTO LRFD BDS 10th Ed. 6.5.4.2, Eq. 6.13.5.3-2, 6.14.2.8.3 (Eq. 6.14.2.8.3-1), 6.14.2.8.4, 6.14.2.8.5, 6.14.2.8.6 (Eq. 6.14.2.8.6-2), C6.14.2.8.6; RIDOT LRFR Guidelines (Sept 2022) 4.2.1, 4.2.2 (Table 4); AASHTO MBE 3rd Ed. rating values.
- **§4:** no formula, factor, unit or calculation reference changed. Items 3 and 6 correct text that disagreed with the code.
- **Check case:** default project, owner RIDOT: Report §1 reads "LRFR resistance factors for the gusset plate: φ<sub>c</sub> 0.75 (Whitmore compression), φ<sub>vy</sub> 0.80 (shear yielding), φ<sub>cs</sub> 0.65 (chord splice). Owner RIDOT: … (see §3, Code parameters.)"; owner AASHTO: 0.90, 1.00, 0.85. Governing RFs unchanged (LRFR Inventory L2-U1-FS 1.17).
- **How verified:** headless Chromium, origin/main 78a8609 vs the branch, 8 projects (default, RIDOT, spliced, spliced RIDOT, slip on, partial planes off, LFR only, LRFR only): every capacity, RF and warning identical; main's digit sequence of every pane, tab and Report is an ordered subsequence of the branch's (only exception: the removed "(M5)" label). `check-syntax`, `project-library --tool gusset`, `phone-layout --tool gusset` pass; 390 px no sideways scroll; 0 console errors.
- **Open item (not changed, §4):** the LFR fastener-shear row cites Std. Spec. Table 10.56A for φF<sub>v</sub> also for unknown-origin rivets (23.8 ksi is a judgment value, M6).
- **Saved data:** none changed. **Other copies:** none.

## 2026-11-10 — PR: gusset-m6-cite (PR #1318: https://github.com/mlococo88/All-Structural/pull/1318) — LFR fastener shear of unknown-origin rivets cites the engineer's judgment value (M6), not Std. Spec. Table 10.56A   [§4 code-reference text only; no result, saved key or format change]

Engineer's decision 2026-11-10. This closes the open item of the GPASM entry (#1294).
- **Where:** `capFS()` (anchor `wr('φF<sub>v</sub>', 'Design shear strength per plane (φ included)'`), the end of `capFS()` (anchor `return { C, phi: q.phi, sym, subst, where,`), and `checkBody()` (anchor `[q.sym, q.subst], q.where);`).
- **Before / After:**
  1. Where row source: `f2(z.rn.phF), 'ksi', 'Std. Spec. Table 10.56A')))` → `f2(z.rn.phF), 'ksi', z.keys.includes('FvR0L') ? 'Engineer\'s judgment for rivets of unknown origin (decision M6); no table basis' : 'Std. Spec. Table 10.56A')))`.
  2. `return { C, phi: q.phi, sym, subst, where, keys: [...new Set(parts.flatMap(z => z.keys))], parts }; }` → a new line `const r0 = meth === 'lfr' && parts.some(z => z.keys.includes('FvR0L')), ref = r0 ? (parts.every(z => z.keys.includes('FvR0L')) ? 'FHWA-IF-09-014; φFv: engineer\'s judgment for rivets of unknown origin (M6), no table basis' : 'FHWA-IF-09-014; Std. Spec. Table 10.56A; φFv of rivets of unknown origin: engineer\'s judgment (M6), no table basis') : undefined;`, then the same return statement with `, ...(ref ? { ref } : {})` added after `parts`.
  3. `checkBody()`: `'verify')}`, c.ref[meth], [q.sym, q.subst], q.where);` → `'verify')}`, q.ref || c.ref[meth], [q.sym, q.subst], q.where);`. This affects the Checks tab cards and the Report, which both use `checkBody`.
- **Governing provision:** AASHTO Std. Spec. 17th Ed. (2002) Table 10.56A covers A502 Grade 1/2 rivets and A325/A490 bolts and has no value for unknown-origin rivets. 23.8 ksi = 30 × 23/29 is the judgment value of decision M6 (#1051), the ratio from MBE 3rd Ed. Table 6A.6.12.5.1-1. Grades r1, r2, A325 and A490 keep the Table 10.56A citation.
- **Check case:** default project, L2-U1 fastener shear, LFR: C = 48 × 23.8 × 0.6013 = 686.9 kip, before and after. Mixed grades: C = (48)(23.8)(0.6013) + (48)(30.0)(0.6013) = 1552.8 kip, before and after. The 23.8 row cites the judgment value and the 30.0 row cites Table 10.56A.
- **How verified:**
  - Headless main vs branch on the default project and a mixed-grade project. `R` differs only in the source strings of the r0 φF<sub>v</sub> rows, plus the new `ref` field. The numbers in every check card and in the Report are identical.
  - 0 console errors.
  - `check-syntax` and `phone-layout --tool gusset` pass.
  - `project-library --tool gusset`: the 4 "identical to main" checks show exactly these text differences. All other checks pass.
- **Saved data:** none changed. **Other copies:** none.

## 2026-11-10 — PR: claude/mbe4-gusset (PR #1344: https://github.com/mlococo88/All-Structural/pull/1344) — AASHTO MBE cited as the 4th Edition (2026) where the tool's value matches it; article numbers corrected   [text only; no result, saved key or format change]
- **Engineer (2026-11-10):** the tools follow the AASHTO Manual for Bridge Evaluation, 4th Edition (2026) (reference copy: `structural_references/MBE 4th Edition - 2026 - part 1.pdf`). Every MBE article, table and equation the tool cites was checked against it.
- **Rule used:** where the tool's value equals the 4th Ed., the citation names the 4th Ed. with its article number, and "verify" is removed. Where the value differs (listed under Open items), the citation and its "3rd Ed." / "verify" wording are left exactly as they were.
- **Where (to re-apply by hand), `PARAMS` (reference column, "uncertain" flag):** `thW` `MBE 3rd Ed. 6A.6.12.6.7, 6A.6.12.6.8` → `MBE 4th Ed. 6A.6.12.6.7a, 6A.6.12.6.8`; `U` `MBE 6A.6.12.6.7` → `MBE 4th Ed. 6A.6.12.6.8`; `phiSr` `MBE 3rd Ed. 6A.6.12.6.2`, 1 → `MBE 4th Ed. 6A.6.3, 6A.6.12.5.1`, 0; `phiVY` `MBE 3rd Ed. 6A.6.12.6.6 (rating value; …)`, 1 → `MBE 4th Ed. 6A.6.3, 6A.6.12.6.6 (rating value; …)`, 0, note + `The MBE 4th Ed. (6A.6.3) gives the same value.`; `phiCS` `MBE 3rd Ed. Table 6A.6.12.6.2-1, 6A.6.12.6.9 (verify); NCHRP W-197 (…)`, 1, note `Value as reported for the chord-splice resistance factor of NCHRP W-197 / MBE; the printed table was not available. …` → `MBE 4th Ed. 6A.6.3, 6A.6.12.6.9; NCHRP W-197 (…)`, 0, note `The MBE 4th Ed. (6A.6.3) gives 0.85 for gusset plate chord splices. …`; `Ksp` `MBE 3rd Ed. 6A.6.12.6.9 (verify)` → `MBE 4th Ed. 6A.6.12.6.9`; `spKLr` `MBE 3rd Ed. Eq. 6A.6.12.6.9-2 (verify)` → `MBE 4th Ed. Eq. 6A.6.12.6.9-2`; `K` `MBE 3rd Ed. 6A.6.12.6.8` → `MBE 4th Ed. Eq. 6A.6.12.6.7a-4`; `Om` `MBE 3rd Ed. 6A.6.12.6.6` → `MBE 4th Ed. 6A.6.12.6.6`; `gDC`, `gDW`, `gInv`, `gOp` `MBE 3rd Ed. Table 6A.4.2.2-1` → `MBE 4th Ed. Table 6A.4.2.2-1`; `phiCSmin` `MBE 3rd Ed. Eq. 6A.4.2.1-3` → `MBE 4th Ed. Eq. 6A.4.2.1-3`; `A1`, `A2i`, `A2o` `MBE 3rd Ed. 6B.4.3` → `MBE 4th Ed. 6B.4.3`; `edgeC` note `MBE 3rd Ed. 6A.6.12.6 / NCHRP W-197 did not adopt it as a rating limit: advisory only.` → `MBE 4th Ed. 6A.6.12.6.10: gusset plates are not load rated on edge slenderness (NCHRP W-197): advisory only.`
- **Where, check references (`const ref = { fs: …`):** `fs` `MBE 6A.6.12.6.3` → `MBE 6A.6.12.6.2` (6A.6.12.6.3 is bolt slip); `wy`, `wf` `MBE 6A.6.12.6.7` → `MBE 6A.6.12.6.8` (tension); `bs` `MBE 6A.6.12.6.5` → `MBE 6A.6.12.6.8` (block shear; 6A.6.12.6.5 is multilayered plates); `wb` `MBE 6A.6.12.6.8` → `MBE 6A.6.12.6.7a` (Whitmore compression); `spc`, `spy`, `spf` `MBE 3rd Ed. 6A.6.12.6.9 (verify)` → `MBE 4th Ed. 6A.6.12.6.9`.
- **Where, other text:** steel presets comment and Steel note (`Table 6A.6.2.1-1 … (verify)` → `MBE 4th Ed. Table 6A.6.2.1-1`); Whitmore "not clipped" warning (`MBE 6A.6.12.6.7 and 6A.6.12.6.8, verify` → `MBE 4th Ed. 6A.6.12.6.7a and 6A.6.12.6.8`) and Basis note (`as in the NCHRP 12-84 research behind MBE 3rd Ed. 6A.6.12.6 (NCHRP W-197; MBE 6A.6.12.6.7, 6A.6.12.6.8, verify; fix log C15)` → `as MBE 4th Ed. 6A.6.12.6.7a and 6A.6.12.6.8 require (NCHRP 12-84, NCHRP W-197; fix log C15)`); chord-splice texts (`MBE 6A.6.12.6.9 (verify)`, `MBE Table 6A.6.12.6.2-1 (verify)` ×3 → `MBE 6A.6.12.6.9`, `MBE 6A.6.3`; `MBE 3rd Ed. 6A.6.12.6.9 (verify), NCHRP W-197.`, `SPL-TF; LRFR, MBE 3rd Ed. 6A.6.12.6.9, verify;`, `(LRFR, MBE 6A.6.12.6.9, verify)`, `(LRFR, MBE 3rd Ed. 6A.6.12.6.9, NCHRP W-197;` → 4th Ed., no "verify"); legal/permit γ_LL field note `MBE tables (verify)` → `MBE Tables 6A.4.4.2.3a-1 (legal), 6A.4.5.4.2a-1 (permit)`; rating-equation cards and Rating tab (`MBE 3rd Ed. Eq. 6A.4.2.1-1`, `MBE 3rd Ed. Eq. 6B.4.1-1` → 4th Ed.); edge-slenderness advisory (`MBE 3rd Ed. 6A.6.12.6 and NCHRP W-197 (NCHRP 12-84) did not adopt it as a rating limit:` → `MBE 4th Ed. 6A.6.12.6.10 does not load rate gusset plates on edge slenderness (NCHRP W-197, NCHRP 12-84):`); O16 note `MBE 3rd Ed. 6A.6.12.6.6` → 4th Ed.; Scope (`AASHTO MBE 3rd Ed. 6A.6.12.6` → `AASHTO MBE 4th Edition (2026) 6A.6.12.6`); `CR_REFS` MBE row (`3rd Ed., with interims: …` → `4th Edition (2026): … Code parameters whose reference names the 3rd Ed. keep the 3rd Ed. value.`); report `code:` line (`AASHTO MBE 3rd Ed.` → `AASHTO MBE 4th Ed. (2026)`).
- **Verified against the 4th Ed., values as in the tool:** 6A.6.3 resistance factors φ_s rivets/bolts 0.80, φ_bb 0.80, φ_y 0.95, φ_u 0.80, φ_vy 1.00, φ_vu 0.80, φ_cs 0.85 (p. 6-65); rivet φ_s 0.80 (6A.6.12.5.1, p. 6-81); Ω 0.88 and R_p 0.90 / 1.0 (6A.6.12.6.6, p. 6-88); 30° Whitmore spread, section not reduced at adjoining bolt lines, K = 0.5 with L_mid (constant 3.29 in Eq. 6A.6.12.6.7a-4, C6A.6.12.6.7) (pp. 6-89 to 6-91); U = 1.0 (6A.6.12.6.8, p. 6-99); chord splice Eqs. 6A.6.12.6.9-1 to -4, Eq. -2 limit 25, K = 0.50, L_splice (pp. 6-100 to 6-102); edge slenderness not rated (6A.6.12.6.10, p. 6-102); Table 6A.6.2.1-1 (p. 6-63); Table 6A.4.2.2-1 1.25 / 1.50 / 1.75 / 1.35 (p. 6-23); Eqs. 6A.4.2.1-1, -3 (p. 6-21); 6B.4.1-1, 6B.4.3 (pp. 6-149, 6-150).
- **Formulas, factors, units:** none changed; code-reference change only. The "uncertain" flag of φ_s (rivets), φ_vy and φ_cs is cleared (they are now verified), which removes their "verify" badge only. **Saved data:** none (§5).
- **Check case:** default project, LRFR Inventory HL-93, governing L2-U1-FS (rivet shear, unknown origin, 7/8 in, 48 shear planes, L_j = 15 in): φ_sR_n = 0.80(48)(23.0)(0.6013) = 531.1 kip; RF = (531.1 − 1.25(150) − 1.50(24))/(1.75(150)) = 307.6/262.5 = 1.17, before and after. Owner RIDOT: Inventory RF 1.02 (SP3-Y) before and after.
- **How verified:** headless probe origin/main (122e4f5) vs branch (`tests/lib.mjs openPage`), owner AASHTO and owner RIDOT, `__gprForTest()` plus the text of all 14 tabs: every number and every non-string value of `R` identical; the only non-text differences are the `unc` key lists of 7 checks (the three cleared flags); every text difference is a citation edit above; 0 console errors. `check-syntax` pass; `phone-layout --tool gusset --w 390` pass (15 views); `project-library --tool gusset`: the 4 "results identical to main" checks show exactly these reference strings and `unc` lists (35 differences), all other checks pass (main: ALL PASS).
- **Open items (4th-Edition value differences for the engineer; citations left as they were):**
  1. φ_c, Whitmore compression: tool 0.90 (`phiC`, "MBE 3rd Ed."); 4th Ed. 6A.6.3 φ_cg = 0.95 (p. 6-65). Affects every Whitmore compression check (W-B).
  2. φ_bs, block shear: tool 0.80 (LRFD 6.5.4.2); 4th Ed. 6A.6.3 φ_bs = 1.00 (p. 6-65). Affects block shear checks.
  3. System factor: tool default φ_s = 1.0 (rater entry); 4th Ed. 6A.4.2.4 (p. 6-25) and 6A.6.12.6 (p. 6-82): φ_s = 0.90 for riveted and bolted gusset plates and their connections, all force effects. Affects every LRFR rating factor.
  4. Rivet shear: tool F_v = 23 / 29 / 35 ksi nominal (unknown, A502 Gr 1, Gr 2) × φ_s 0.80, × 0.80 above L = 50 in; 4th Ed. Eq. 6A.6.12.5.1-1 φ_sF_uR_1R_2R_3mA_r with F_u = 50 / 60 / 80 ksi, R_1 = 0.67, R_2 = 1 − 0.25L/50 (L ≤ 50 in), 0.75 (L > 50 in), filler factor R_3; Table 6A.6.12.5.1-1 φ_sF_uR_1 = 27 / 32 / 43 ksi, 20 / 24 / 32 ksi for L > 50 in (pp. 6-81, 6-82). Default project L2-U1-FS: 0.80 × 50 × 0.67 × 0.925 = 24.8 ksi per plane vs 18.4 ksi; C = 715.5 vs 531.1 kip. The LFR unknown-rivet judgment (23.8 ksi) is scaled from the 3rd Ed. ratio 23/29.
  5. Bolt shear: tool LRFD 10th Ed. 0.56 / 0.45 F_ubA_bN_s, × 0.83 above 38 in; 4th Ed. Eqs. 6A.6.12.6.2-1, -2: φ_s 0.48 / 0.38 F_ubA_bN_s, × 0.80 above 50 in (p. 6-84).
  6. A325 F_ub: tool 120 ksi for all diameters; 4th Ed. Table 6A.6.12.6.2-1: 105 ksi above 1.0 in (p. 6-84).
  7. DL/LL resistance reduction: 4th Ed. 6A.6.12.6.1 (p. 6-83) reduces strength resistances linearly from 1.00 to 0.90 as unfactored DL/LL goes from 1.0 to 6.0; not in the tool.
  8. Slip (advisory): 4th Ed. 6A.6.12.3 (p. 6-80) requires slip-critical connections to be checked for slip under Service II (K_s = 0.33 when unknown), 6A.6.12.6.3 and Tables 6A.6.12.6.3-1, -2 (pp. 6-85, 6-86); the tool's slip check is advisory and off by default, with γ_LL 1.30 Inventory / 1.00 other levels, while Table 6A.4.2.2-1 gives Service II legal 1.30 (p. 6-23).
  9. Net section: 4th Ed. C6A.6.12.6.8 (p. 6-98) takes the nominal hole diameter (tool adds Δ_net = 1/16 in, L3) and Eq. 6A.6.12.6.8-3 has no A_n ≤ 0.85A_g limit (tool applies it, LRFD 6.13.5.2). Both conservative.
  10. Printed Eq. 6A.6.12.6.6-2 (shear rupture, p. 6-88) reads φ_vy 0.58R_pF_yA_vgΩ while its symbol list defines φ_vu, F_u and A_vn; the tool uses φ_vu 0.58R_pF_uA_vn. Possible erratum.
  11. Compression alternatives new in the 4th Ed.: basic corner check (6A.6.12.6.7b, φ_bcc = 1.00) and truncated Whitmore (C6A.6.12.6.7); optional, not in the tool.
- **Other copies:** none.

## 2026-11-10 — PR: claude/gpr-mbe4-phi (PR #1353: https://github.com/mlococo88/All-Structural/pull/1353) (G4A) — MBE 4th Edition (2026) resistance factors φ_c (Whitmore compression) 0.95 and φ_bs (block shear) 1.00; system factor φ_s = 0.90 for new projects   [§4 calculation change; engineer decisions 2026-11-10, items 1–3]

Part (a) of three (b: rivet and bolt shear, A325 F_ub; c: DL/LL resistance reduction and the slip check). Open items 1–3 of the citation pass #1344.
- **Governing provisions (AASHTO MBE 4th Ed., 2026):**
  - 6A.6.3 (p. 6-65): resistance factors for load rating of main truss member gusset plates: gusset plate compression φ_cg = 0.95; block shear rupture φ_bs = 1.00 (also φ_vy 1.00, φ_cs 0.85, φ_vu 0.80, φ_u 0.80, φ_y 0.95, φ_bb 0.80, unchanged in the tool).
  - 6A.4.2.4 (p. 6-25) and 6A.6.12.6 (p. 6-82): the system factor for riveted and bolted gusset plates and their connections is 0.90 for all force effects, and is applied to the gusset plate rating.
- **Where and before / after (`Gusset Plate Rating.html`):**
  1. `PARAMS`, row `phiC` (anchor `['phiC', 'lrfr', 'LRFR resistance factors'`): default `0.90` → `0.95`; reference `MBE 3rd Ed. 6A.6.12.6.8 (rating value; …)` → `MBE 4th Ed. 6A.6.3 (gusset plate compression, p. 6-65), 6A.6.12.6.7a (rating value; LRFD 10th Ed. 6.5.4.2 design value 0.75 not used)`; note `Engineer decision 2026-10-19: the rating keeps the MBE 3rd Ed. value. For design …` → `MBE 4th Ed. 6A.6.3 gives 0.95 for gusset plate compression (engineer decision 2026-11-10; the tool took 0.90, the MBE 3rd Ed. value, until then). For design …`.
  2. `PARAMS`, row `phiBS` (anchor `['phiBS', 'lrfr'`): default `0.80` → `1.00`; reference `LRFD 10th Ed. 6.5.4.2` → `MBE 4th Ed. 6A.6.3 (gusset plate block shear rupture, p. 6-65), 6A.6.12.6.8 (rating value; LRFD 10th Ed. 6.5.4.2 design value 0.80 not used)`; note `''` → `MBE 4th Ed. 6A.6.3 gives 1.00 for gusset plate block shear rupture (engineer decision 2026-11-10; the tool took 0.80, the LRFD 10th Ed. 6.5.4.2 value, until then).`
  3. `OWNERS.RIDOT.code`: `{ phiC: 0.75, phiVY: 0.80, phiCS: 0.65 }` → `{ phiC: 0.75, phiVY: 0.80, phiCS: 0.65, phiBS: 0.80 }`; the comment above it names block shear. RIDOT LRFR Guidelines (Sept 2022) 4.2.1 takes the LRFD resistance factors for new construction (LRFD 10th Ed. 6.5.4.2: φ_bs = 0.80), so RIDOT results do not change. **Decision (pending engineer review):** RIDOT keeps φ_bs = 0.80 under its 4.2.1 rule.
  4. `defaults()`: `fac: { phiC: 1.0, phiS: 1.0 },` → `fac: { phiC: 1.0, phiS: 0.90 },` (+ comment). Saved projects (autosave, project list, JSON) store `fac.phiS`, and `normalize()` keeps the stored value (CLAUDE.md §5): only new projects (no autosave, New, templates, the validation model) take 0.90. No key or format change.
  5. `compute()`, after the RIDOT warning (anchor `[['Resistance factors:', b], ['Condition factor:', c], ['System factor:', d]])); }`): new notice `if (CASES.some(cs => cs.meth === 'lrfr') && !(Math.abs(fac.phiS - 0.90) < 1e-9)) { … warn.push(nlw(…)) }`: "System factor φ_s = 1.00 (LRFR): MBE 4th Ed. 6A.4.2.4 and 6A.6.12.6 (pp. 6-25, 6-82) take φ_s = 0.90 … A project saved before then keeps the value saved with it; enter 0.90 on the Rating tab …".
  6. RIDOT warning (`compute()`, anchor `resistance factors per the LRFD Specifications for new construction (4.2.1)`): lists block shear (`${f2(p.phiBS)}`, key list `['phiC', 'phiVY', 'phiBS', 'phiCS']`); `System factor φ_s per MBE Table 6A.4.2.4-1 (4.2.3); entered … (verify, MBE not in references). (M5)` → `System factor φ_s per MBE 6A.4.2.4 (4.2.3), which takes 0.90 for riveted and bolted gusset plates (MBE 4th Ed., p. 6-25); entered …. (M5)`.
  7. `capBS()` φ row: `wr('φ<sub>bs</sub>', 'Resistance factor, block shear', f2(phi), '', lrfr ? 'LRFD 6.5.4.2' : 'FHWA-IF-09-014')` → owner-aware text as for φ_c / φ_vy; source `MBE 4th Ed. 6A.6.3` (RIDOT: `LRFD 10th Ed. 6.5.4.2; RIDOT 4.2.1`). `capWB()` φ_c row: source `MBE 6A.6.12.6.8` → `MBE 4th Ed. 6A.6.3`, text "compression" → "gusset plate compression".
  8. Text (§6, paraphrased and cited): engine header comment (3rd → 4th Ed.); `VERIFY_L[0]`; `paneRating()` AASHTO and RIDOT owner notes and the condition / system factor note; `methodHtml()` Rating list (resistance factors 4th Ed. 6A.6.3 values; new item "System factor"); `crBasis()` (Report §1: φ_bs listed; "MBE 3rd Ed." → "MBE 4th Ed. 6A.6.3 (p. 6-65)"; new item "System factor:" with the entered value and, when it is not 0.90, "this project keeps the value saved with it (see Warnings)").
  9. `HAND` (Validation tab; the validation model is built from `defaults()`, so it takes φ_s 0.90): `Block shear, LRFR: 0.80 × 2 × min(351.48, 335.24)` 536.38 → `1.00 × …` 670.48 kip; `Buckling, LRFR: 0.90 × 2 × 0.6580^0.6037 × 36 × 7.696` 387.36 → `0.95 × …` 408.87 kip; `RF LRFR Inventory (D-FS): (223.21 − 1.25 × 40 − 1.50 × 6) / (1.75 × 60)` 1.5639 → `(0.90 × 223.21 − …)` 1.3513.
- **Check case, default project (new), LRFR, governing checks before → after:**
  - L2-U1-FS (rivet shear, unknown origin, 7/8 in, N = 48, L_j = 15 in): φ_sR_n = 0.80(48)(23.0)(0.6013) = 531.1 kip, unchanged. Inventory: RF = (φ_cφ_sC − γ_DC DC − γ_DW DW)/(γ_LL LL) = (1.00 × 1.00 × 531.1 − 1.25 × 150 − 1.50 × 24)/(1.75 × 150) = 307.6/262.5 = **1.17** → (1.00 × 0.90 × 531.1 − 187.5 − 36.0)/262.5 = (478.0 − 223.5)/262.5 = 254.5/262.5 = **0.97**. Operating (γ_LL 1.35, 202.5): 307.6/202.5 = **1.52** → 254.5/202.5 = **1.26**. φ_cφ_s = 0.90 ≥ 0.85 (Eq. 6A.4.2.1-3).
  - L2-U1-WB / L2-U3-WB (Whitmore buckling): φ_cP_n = 657.76 → 694.30 kip (× 0.95/0.90); L2-U2-WB 658.60 → 695.19 kip. Not governing.
  - L2-U1-BS / L2-U3-BS (block shear): 916.90 → 1146.13 kip (× 1.00/0.80); L2-U2-BS 974.86 → 1218.58 kip. Not governing.
  - LFR unchanged: Inventory SP3-Y 1.16, Operating 1.94.
- **Validation model:** D-WB 387.35 → 408.87 kip (0.95 × 2 × 0.6580^0.6037 × 36 × 7.696: 0.658^0.6037 = 0.7767; 36 × 7.696 = 277.06; × 0.7767 × 2 × 0.95 = 408.87); D-BS 536.39 → 670.48 kip (1.00 × 2 × 335.24); LRFR Inventory D-FS RF = (0.90 × 223.21 − 50 − 9)/105 = 141.89/105 = 1.351 (was 1.564); Operating 2.027 → 1.752; reversal 3.759 / 4.872 → 3.440 / 4.459. Validation tab 17 of 17 match.
- **Saved projects (§5):** a project saved before this change keeps its stored φ_s (1.0 in every project saved with the old default) and shows the notice; its φ_c (Whitmore) and φ_bs follow the new defaults unless the user entered them on the Code parameters tab (a value entered there is stored in `P.code` and still wins). So a saved project's Whitmore-buckling and block-shear capacities rise (× 0.95/0.90 and × 1.25) and its rating factor changes only where one of those checks governs; the default project saved before keeps LRFR Inventory 1.17 (L2-U1-FS). Owner RIDOT: no change.
- **How verified:**
  - Headless probe (`tests/lib.mjs openPage`), origin/main vs the branch, 21 projects (default; saved with φ_s 1.0; RIDOT; spliced; spliced RIDOT; A325 bolts with slip on; slip on with a legal-load column; A325 1 1/8 in threads included; A490; long joints (riveted, bolted); A502 Gr 1; Gr 2; 3/8 in fillers; partial planes off; LFR only; LRFR only; F_v override; 4 × dead load; validation model).
  - Equivalence: main with φ_c 0.95 and φ_bs 1.00 entered as code parameters and φ_s 0.90 entered (RIDOT and the saved project: as stored) gives every capacity, rating factor, governing check and slip value of the branch exactly (0 differences in 21 projects). The only other differences are the new φ_s notice and the RIDOT warning text.
  - Governing LRFR rating factors that change (Inventory / Operating, before → after): default, partial planes off, LRFR only, F_v override 1.17 / 1.52 → 0.97 / 1.26 (L2-U1-FS); RIDOT 1.02 / 1.32 → 0.83 / 1.08 (SP3-Y); spliced −0.52 / −0.67 → −0.57 / −0.74 (L1-L2-FS); spliced RIDOT −0.63 / −0.82 → −0.68 / −0.88 (SPL-TY); A325, A490, Gr 1, Gr 2, slip on 1.49 / 1.93 → 1.26 / 1.63 (SP3-Y), legal column 2.25 → 1.89; long riveted joint 2.30 / 2.98 → 1.98 / 2.57 (CH-FS); long bolted joint 4.63 / 6.00 → 4.08 / 5.29 (SP3-Y); fillers 0.56 / 0.73 → 0.42 / 0.55 (L2-U1-FS); 4 × dead load −1.38 / −1.79 → −1.58 / −2.05. Saved with φ_s 1.0: no governing change. Every change comes from φ_s; no WB or BS check governs in these projects. LFR: no change anywhere.
  - New `tests/smoke/gusset-mbe4.mjs` (hand-check values above, saved-project φ_s and notice, RIDOT, Validation tab, 0 console errors): ALL PASS. `check-syntax` pass; `phone-layout --tool gusset --w 390` pass (15 views); every tab and the Report render with 0 console errors.
  - `project-library --tool gusset`: the 4 "results identical to main" checks differ, as intended: on load and after the input change (a new project) by φ_s 0.90, φ_c 0.95 and φ_bs 1.00 (every LRFR rating factor and its equation text, the WB and BS capacities, `R.p.phiC`, `R.p.phiBS`, `R.P.fac.phiS`); B opened on A's autosave and A's saved project by φ_c and φ_bs only (WB and BS capacities and rating factors, `R.p`) plus the φ_s notice (φ_s 1.0 kept). All other checks pass.
- **Other copies:** none.

## 2026-11-10 — PR: claude/gpr-mbe4-shear (PR #1355: https://github.com/mlococo88/All-Structural/pull/1355) (G4B) — MBE 4th Edition (2026) rivet shear (φ_sF_uR_1R_2R_3), bolt shear (0.48 / 0.38 F_ub, × 0.80 above 50 in) and A325 F_ub 105 ksi above 1 in   [§4 calculation change; engineer decisions 2026-11-10, items 4–6]

Part (b) of three (a: #1353, G4A; c: DL/LL resistance reduction and the slip check). Open items 4–6 of #1344.
- **Governing provisions (AASHTO MBE 4th Ed., 2026):**
  - 6A.6.12.5.1, Eq. 6A.6.12.5.1-1 (p. 6-81): rivets in shear R_n = φ_sF_uv = φ_sF_uR_1R_2R_3mA_r; φ_s = 0.80; R_1 = 0.67; R_2 = 1 − 0.25L/50 for 0 ≤ L ≤ 50 in, 0.75 for L > 50 in (L between the extreme fasteners, parallel to the force); R_3 = (1 + λ)/(1 + 2λ) for undeveloped fillers 0.25 in or thicker (Eq. 6A.6.12.5.1-2), else 1.0.
  - Table 6A.6.12.5.1-1 (p. 6-82): F_u = 50 ksi (unknown rivet type and origin), 60 ksi (carbon steel, ASTM A141 or A502 Grade I), 80 ksi (A502 Grade II); φ_sF_uR_1 = 27 / 32 / 43 ksi (L ≤ 50 in, R_2 = 1), 20 / 24 / 32 ksi (L > 50 in).
  - 6A.6.12.6.2, Eqs. 6A.6.12.6.2-1, -2 (p. 6-84): high-strength bolts φR_n = φ_s0.48A_bF_ubN_s (threads excluded), φ_s0.38A_bF_ubN_s (threads included), joints up to 50 in; × 0.80 above 50 in. Table 6A.6.12.6.2-1: A325 F_ub = 120 ksi for 0.5 to 1.0 in, 105 ksi above 1.0 in; A490 150 ksi. Eq. 6A.6.12.6.2-3 (p. 6-85): filler factor, same form as before.
- **Where and before / after (`Gusset Plate Rating.html`):**
  1. `PARAMS`, LRFR fastener strengths (anchor `['FvR0', 'lrfr', 'LRFR fastener strengths'`). Before: `FvR0` 23, `FvR1` 29, `FvR2` 35 ksi (MBE 3rd Ed., "least certain"); `cBx` 0.56, `cBi` 0.45 (LRFD 10th Ed. Eqs. 6.13.2.7-1, -2); `Fu325` 120 (every diameter); `LjB` 38 in, `RjB` 0.83 (LRFD 6.13.2.7); `LjR` 50 in, `RjR` 0.80 (MBE 3rd Ed., "least certain"). After: new `FuR0` 50, `FuR1` 60, `FuR2` 80 ksi, `R1r` 0.67, `R2c` 0.25 (R_2 = 1 − R2c·min(L, LjR)/LjR); `LjR` 50 in (now the 50 in of R_2); `cBx` 0.48, `cBi` 0.38 (Eqs. 6A.6.12.6.2-1, -2); `Fu325` 120 ksi, d ≤ 1.0 in; new `Fu325L` 105 ksi, d > 1.0 in; `Fu490` 150 (Table 6A.6.12.6.2-1); `LjB` 50 in, `RjB` 0.80 (6A.6.12.6.2). `phiSb` reference `LRFD 10th Ed. 6.5.4.2` → `MBE 4th Ed. 6A.6.3` (0.80, unchanged). `fillT` reference + `MBE 4th Ed. 6A.6.12.5.1, 6A.6.12.6.2`; `fillRv` reference `MBE 4th Ed. Eq. 6A.6.12.5.1-2 (R_3, rivets)`, "least certain" flag cleared, note: the 4th Ed. applies R_3 to rivets.
  2. **Saved data (§5), the 3rd Ed. rivet keys:** `FvR0`, `FvR1`, `FvR2`, `RjR` stay in `PARAMS` with default `null` (description "MBE 3rd Ed. form (used only where a value is entered)"). A value a user entered is stored in `P.code` and keeps its meaning: new `RIV3 = { FvR0: 23, FvR1: 29, FvR2: 35, RjR: 0.80 }`, `rivLegacy(p)` (any of them entered) and `riv3(p, k)` after `prm()`. A project with one of them entered rates **all its rivets** by the 3rd Ed. form φ_sF_vA_b × R_L (entered values, 3rd Ed. values for the others) and gets the warning "Rivet shear (LRFR), MBE 3rd Ed. form: …". No key renamed, nothing removed, no format change; `Fu325L`, `FuR0-2`, `R1r`, `R2c` are new code-parameter keys, stored only if the user enters them (inside `P.code`, the tool's own data).
  3. `FAST`: labels `Rivet, before 1936 or unknown origin` → `Rivet, unknown type and origin`; `Rivet, ASTM A502 Grade 1` → `Rivet, carbon steel, ASTM A141 or A502 Grade 1` (Table 6A.6.12.5.1-1 rows); new `keyU` (`FuR0-2`). Grade keys `r0`, `r1`, `r2` unchanged.
  4. `fsGroup()`: bolts `Fub = p[fd.keyL]` → `kU = (A325 and d > 1 + 1e-9) ? 'Fu325L' : fd.keyL`; rivets (4th Ed., `r4`): `Rn1 = R1 × F_u × A_b`, `RL = 1 − R2c × min(L_j, LjR)/LjR` (R_2), `phi = phiSr`; rivets (3rd Ed., `r3`): as before. `RF` (filler) unchanged.
  5. `capFS()` rows and `ref.fs`: bolt rows F_ub (Table 6A.6.12.6.2-1) and R_n1 (Eqs. 6A.6.12.6.2-1/-2); rivet rows F_u and R_1 (Table / Eq. 6A.6.12.5.1-1), or F_v "MBE 3rd Ed. form (entered)"; R_L row for rivets "joint length factor R_2 = 1 − 0.25L_j/50 …" (Eq. 6A.6.12.5.1-1); φ_s source `MBE 4th Ed. 6A.6.3`; R_F source Eq. 6A.6.12.6.2-3 (bolts) / 6A.6.12.5.1-2 (rivets). `ref.fs.lrfr` → `MBE 4th Ed. 6A.6.12.6.2, Eqs. 6A.6.12.6.2-1 to -3 (bolts); MBE 4th Ed. 6A.6.12.5.1, Eqs. 6A.6.12.5.1-1, -2 (rivets)`.
  6. Text (§6): `methodHtml()` new section "Fastener shear (LRFR)" (before "Summing the two plates"); `crBasis()` (Report §1) new item "Fastener shear (LRFR):"; `CR_REFS` MBE row: "Code parameters whose reference names the 3rd Ed. keep the 3rd Ed. value." removed, 6A.6.12.5 added; Code parameters tab and Report §3 show "—" for a null default.
  7. `HAND` (Validation): `Fastener shear, LRFR: 0.80 × 16 × 29 × 0.6013` 223.21 → `0.80 × 16 × (0.67 × 60 × 0.6013) × (1 − 0.25 × 9/50)` 295.49 kip; `RF LRFR Inventory (D-FS)` 1.3513 → `(0.90 × 295.49 − 1.25 × 40 − 1.50 × 6) / (1.75 × 60)` 1.9709.
- **Check case, default project (new; φ_s 0.90 from G4A), L2-U1-FS:** unknown-origin rivets, 7/8 in (A_b = 0.6013 in²), N = 24 holes × 2 plates = 48 planes, L_j = 15 in.
  - Before: φ_sR_n = 0.80 × 48 × 23.0 × 0.6013 × 1.00 = 531.1 kip; RF Inventory = (0.90 × 531.1 − 1.25 × 150 − 1.50 × 24)/(1.75 × 150) = (478.0 − 223.5)/262.5 = **0.97** (governing); Operating 254.5/202.5 = **1.26**.
  - After: R_2 = 1 − 0.25 × 15/50 = 0.925; φ_sF_uR_1R_2 = 0.80 × 50 × 0.67 × 0.925 = 24.79 ksi per plane (Table: 27 ksi × 0.925); φ_sR_n = 24.79 × 48 × 0.6013 = **715.5 kip** (engineer's figure 716); RF Inventory = (0.90 × 715.5 − 223.5)/262.5 = 420.5/262.5 = 1.60, no longer governing.
  - New governing check, SP3-Y (partial shear plane around L2-U1 along the chord fastener line, shear yielding, LRFD 10th Ed. Eq. 6.14.2.8.3-1, MBE 6A.6.12.6.6): φ_vy0.58F_yA_vgΩ = 1.00 × 0.58 × 36 × 21.5 × 0.88 = 395.05 kip; demand DC −96.42, DW −15.43, HL-93 −96.42 kip. Inventory RF = (0.90 × 395.05 − 1.25 × 96.42 − 1.50 × 15.43)/(1.75 × 96.42) = (355.54 − 143.66)/168.73 = **1.26**; Operating (1.35 × 96.42 = 130.16) = 211.88/130.16 = **1.63**. Unchanged by this PR.
  - So LRFR Inventory / Operating: **0.97 / 1.26 (L2-U1-FS) → 1.26 / 1.63 (SP3-Y)**. With the old default φ_s 1.0 (a project saved before G4A): 1.17 / 1.52 (L2-U1-FS) → 1.49 / 1.93 (SP3-Y). LFR unchanged (1.16 / 1.94).
  - L2-U2-FS (10 holes × 2 = 20 planes, L = 14 in): 221.3 → 0.80 × 20 × 0.67 × 50 × 0.6013 × 0.93 = 299.7 kip. CH-FS (continuous chord ΔF): 1062.2 → 1214.5 kip.
- **Bolt check cases** (default geometry, all members bolted):
  - A325 1 1/8 in, threads included (A_b = 0.9940): L2-U1-FS = 0.80 × 48 × 0.45 × 120 × 0.9940 = 2061.2 → 0.80 × 48 × 0.38 × 105 × 0.9940 = **1523.0 kip**.
  - A325 7/8 in, threads excluded, L = 51 in (18 rows): 0.80 × 144 × 0.56 × 120 × 0.6013 × 0.83 = 3863.7 → 0.80 × 144 × 0.48 × 120 × 0.6013 × 0.80 = **3192.1 kip**. Same group at L = 15 in: 0.80 × 48 × 0.56 × 120 × 0.6013 = 1551.7 → 0.80 × 48 × 0.48 × 120 × 0.6013 = 1330.0 kip (more conservative); the chord group (L_j over 38 but under 50 in) rises: 2575.8 → 2660.0 kip.
  - Rivets, L = 51 in: 0.80 × 144 × 23 × 0.6013 × 0.80 = 1274.6 → 0.80 × 144 × 0.67 × 50 × 0.6013 × 0.75 = **1740.5 kip** (Table 20 ksi × 144 × 0.6013 = 1731.7 with the rounded table value).
- **Validation model** (D: 8 A502 Gr 1 rivets × 2 plates = 16 planes, L_j = 9 in): D-FS 223.21 → 0.80 × 16 × 0.67 × 60 × 0.6013 × 0.955 = 295.49 kip; LRFR Inventory RF 1.351 → 1.971, Operating 1.752 → 2.555, reversal 3.440 / 4.459 → 4.369 / 5.664. Validation 17 of 17.
- **Saved projects (§5):** results change for every saved project with LRFR fastener-shear checks that has not entered a value for the changed keys: rivets (new form), bolts (0.48 / 0.38, 50 in / 0.80), A325 above 1 in (105 ksi). A value entered on the Code parameters tab stays: `cBx`, `cBi`, `LjB`, `RjB`, `Fu325`, `LjR` keep the entered number (same meaning); an entered `FvR0-2` or `RjR` keeps the whole project's rivets on the 3rd Ed. form, with a warning. Bearing: where the per-fastener rule L8 mixes bearing and fastener-shear shares, the bearing capacity follows the new fastener-shear share (A325 1 1/8 in: L2-U1-BR 2030.3 → 2261.5 kip, as the share no longer governs any hole).
- **How verified:**
  - Headless probe origin/main (with G4A) vs the branch, the 21 projects of G4A. Governing LRFR Inventory / Operating that change: default, LRFR only 0.97 / 1.26 → 1.26 / 1.63 (L2-U1-FS → SP3-Y); saved with φ_s 1.0 1.17 / 1.52 → 1.49 / 1.93; partial planes off 0.97 / 1.26 → 1.50 / 1.95 (→ SP1-Y); spliced −0.57 / −0.74 → −0.55 / −0.71 (→ SPL-TY); long riveted joint 1.98 / 2.57 → 2.39 / 3.10 (CH-FS); 3/8 in fillers 0.42 / 0.55 → 0.87 / 1.12 (L2-U1-FS); 4 × dead load −1.58 / −2.05 → −1.30 / −1.68 (→ SP3-Y); validation 1.351 / 1.752 → 1.971 / 2.555. No governing change (fastener-shear capacities change only): RIDOT, spliced RIDOT, A325, A490, A325 1 1/8 in, long bolted joint, slip on, legal column, A502 Gr 1, Gr 2. F_v override: no change at all (3rd Ed. form kept) plus the warning. LFR: no change anywhere.
  - Bolt equivalence: main with c = 0.48 / 0.38, L_lim 50 in, factor 0.80 entered (and F_ub 105 ksi for the 1 1/8 in project) gives every capacity, RF and slip value of the branch for the 5 bolted projects (0 differences).
  - `tests/smoke/gusset-mbe4.mjs` extended with the hand checks above: ALL PASS. `check-syntax` pass; `phone-layout --tool gusset --w 390` pass; every tab and the Report render with 0 console errors.
  - `project-library --tool gusset`: the 4 "results identical to main" checks differ, as intended (fastener-shear capacities, every LRFR RF that depends on them, equation text, the new and null keys of `R.p`); all other checks pass.
- **Open item (not changed, engineer decision M6 kept):** the LFR unknown-origin rivet value φF_v = 23.8 ksi (30 × 23/29, the 3rd Ed. LRFR ratio). The MBE 4th Ed. gives no LFR rivet value for unknown rivets: Table 6B.5.2.1-3 (p. 6-170, allowable stresses) lists only A502 Grade 1 / A141 (13,500 / 18,000 psi) and Grade 2 (20,000 / 27,000 psi); the LRFR table gives unknown 50 ksi vs Grade 1 60 ksi (ratio 0.833, which would give 30 × 0.833 = 25.0 ksi). Decision needed.
- **Other copies:** none.

## 2026-11-10 — PR: claude/gpr-mbe4-dlll-slip (PR #1357: https://github.com/mlococo88/All-Structural/pull/1357) (G4C) — MBE 4th Edition (2026) resistance reduction for DL/LL; bolt slip of slip-critical connections rated at Service II (legal γ_LL 1.30)   [§4 calculation change; engineer decisions 2026-11-10, items 7–8]

Part (c) of three (a: #1353, G4A; b: #1355, G4B). Open items 7 and 8 of #1344.
- **Governing provisions (AASHTO MBE 4th Ed., 2026):**
  - 6A.6.12.6.1 (p. 6-83): when the unfactored DL/LL of the member forces on the gusset connection exceeds 1.0, the strength resistances of 6A.6.12.6.2 through 6A.6.12.6.11 are reduced linearly from 1.00 to 0.90 as DL/LL goes from 1.0 to 6.0, not below 0.90; not at the service limit state. C6A.6.12.6 (p. 6-82): calibrated at DL/LL = 1.0.
  - 6A.6.12.3 (p. 6-80): slip-critical connections are checked for slip under Service II (at the operating level when the design load HL-93 is rated) and at the strength limit state; K_s = 0.33 where the faying surface is unknown. 6A.6.12.6.3, Eq. 6A.6.12.6.3-1 (p. 6-85): R_n = K_hK_sN_sP_t; Table 6A.6.12.6.3-1 (P_t, p. 6-86): A325 19 / 28 / 39 / 51 / 56 / 71 / 85 / 103 kip, A490 24 / 35 / 49 / 64 / 80 / 102 / 121 / 148 kip for 5/8 … 1 1/2 in; Table 6A.6.12.6.3-2: K_s 0.33 Class A, 0.50 Class B, 0.33 Class C.
  - Table 6A.4.2.2-1 (p. 6-23), steel Service II: γ_DC = γ_DW = 1.00; γ_LL inventory 1.30, operating 1.00, legal 1.30, permit 1.00 (verified).
- **Where and before / after (`Gusset Plate Rating.html`):**
  1. `PARAMS`, before `phiCSmin`: new `dlMin` 0.90, `dlLo` 1.0, `dlHi` 6.0 (6A.6.12.6.1); `gS2Op` 1.00, `gS2Leg` 1.30, `gS2Per` 1.00 (Table 6A.4.2.2-1, 6A.6.12.3). New code-parameter keys, stored in `P.code` only if entered.
  2. After `prm()`: new `dlRed(p, x)` = 1 for x ≤ dlLo, else max(dlMin, 1 − (1 − dlMin)·min(1, (x − dlLo)/(dlHi − dlLo))).
  3. `rfCalc()`, LRFR: before `C = phcs * cap.C`, `RF = (C − Dt)/den`, tex `\phi_c\phi_s\,C`; after `dl = |DC + DW|/LL`, `Rdl = dlRed(p, dl)`, `C = phcs * Rdl * cap.C`, returns `dl`, `Rdl`, tex `\phi_c\phi_s\,R_{DL}\,C … (phcs)(Rdl)(C) …`. DC, DW, LL are the check's own demand for the live load column of the rating case. New first branch for `c.svc` (slip): `g` = gS2Op (Operating) / gS2Leg (Legal) / gS2Per (Permit), `RF = (R_s − (DC + DW))/(g LL)`, `DCr = (D + g LL)/R_s`.
  4. `rfOne()`: `if (c.svc && cs.lvl === 'Inventory') return null;` (6A.6.12.3: design load at the operating level).
  5. M4 dead-load-alone warning: `Cf` × `dlRed(p, |DC + DW|/|LL of the case column|)`; service checks skipped.
  6. Slip: the advisory M7 block (`/* M7 (advisory, off by default): bolt slip, Service II …`, `const PT = …, KS = { A: 0.30, B: 0.50, C: 0.30, D: 0.45 }`, `Kc = cls === 'C' ? 0.80 : 1.0`, γ_LL 1.30 Inventory / 1.00 other levels) is replaced by rating checks created just before `checks.forEach(c => { c.ref = ref[c.ls]; …`: for each LRFR fastener-shear check whose groups are all bolted, when `P.slip.on`, a check `<member>-SL` (`CH-SL` for the chord) with `ls: 'slip'`, `svc: true`, `cap.lrfr = { C: R_s = Σ K_h K_s P_t × slip planes }`; `PT` 1 1/8 to 1 1/2 in A325 64 / 81 / 97 / 118 → 56 / 71 / 85 / 103 kip (A490 unchanged); `KS` A 0.30 → 0.33, C 0.30 × K_c 0.80 → 0.33 (no K_c in Eq. 6A.6.12.6.3-1), B 0.50, D 0.45 (LRFD 10th Ed. Table 6.13.2.8-3; no Class D in the MBE; **Decision (pending engineer review)**: kept for saved projects). `adv.slip` is `null`; the `advItems()` "Bolt slip, Service II (M7)" card is removed. `ref.slip`, `LSNAME.slip` added.
  7. `checkBody()`: γ_LL label from the slip result; for slip the rows γ_DC, γ_DW 1.00 and γ_LL (Service II); for strength a new row R_DL (DL/LL, interpolation, value, 6A.6.12.6.1); skipped-case note for slip.
  8. Rating tab, slip section: title `Bolt slip (advisory)` → `Bolt slip (slip-critical connections)`; field `Check bolt slip, Service II (advisory)` → `Bolts are slip-critical: rate bolt slip, Service II` (same key `slip.on`, default off); class labels K_s 0.33 / 0.50 / 0.33 / 0.45 (LRFD); note rewritten (6A.6.12.3, Eq. 6A.6.12.6.3-1, γ_LL). Method tab, Rating list: new items "Resistance reduction for DL/LL" and "Bolt slip". Report §1: new items "Resistance reduction for DL/LL:" and "Bolt slip:".
  9. `HAND` RF row label states R_DL = 1.000 (validation D: DL/LL = 46/60 < 1); value 1.9709 unchanged.
- **Decisions (pending engineer review):**
  - DL/LL per check and per live load column as |DC + DW| / |LL| of the check's own demand (magnitudes; dead load opposite to the live load is not given a smaller ratio), LRFR only; R_DL is applied to every rated gusset check (fastener shear, bearing, Whitmore, block shear, shear planes, chord splice), not to the advisory plate-interaction checks or to LFR.
  - Slip under the design load is checked at the operating level only (γ_LL 1.00), as 6A.6.12.3 states; the inventory value 1.30 of Table 6A.4.2.2-1 is not used for slip. Legal 1.30, permit 1.00.
  - "Slip-critical" stays a project input (default off); when on, slip is in the governing rating factor.
- **Check case, default project (new), LRFR, governing SP3-Y** (partial plane around L2-U1, shear yielding): C = 395.05 kip; DC −96.42, DW −15.43, HL-93 −96.42 kip.
  - DL/LL = (96.42 + 15.43)/96.42 = 111.85/96.42 = 1.160; R_DL = 1 − 0.10 × (1.160 − 1.0)/(6.0 − 1.0) = 0.9968.
  - Inventory: before (0.90 × 395.05 − 143.66)/168.73 = (355.54 − 143.66)/168.73 = **1.256**; after (0.90 × 0.9968 × 395.05 − 143.66)/168.73 = (354.41 − 143.66)/168.73 = 210.74/168.73 = **1.249**.
  - Operating (γ_LL 1.35, 130.16): **1.628 → 1.619**. LFR unchanged (1.16 / 1.94).
  - L2-U1-FS: DL/LL = 174/150 = 1.16, R_DL 0.9968; RF Inventory (0.90 × 715.52 − 223.5)/262.5 = 1.602 → (0.90 × 0.9968 × 715.52 − 223.5)/262.5 = 1.594.
  - Saved with φ_s 1.0: 1.490 / 1.931 → 1.482 / 1.922.
  - 4 × dead load: DL/LL = 4.64, R_DL = 1 − 0.10 × 3.64/5 = 0.9272: SP3-Y Inventory −1.299 → −1.452.
- **Check case, slip** (default geometry, all A325 7/8 in, Class A, slip-critical): L2-U1-SL R_s = 1.00 × 0.33 × 48 × 39 = 617.76 kip (advisory before: 0.30 × 48 × 39 = 561.6 kip). DL = 150 + 24 = 174 kip. Operating: (617.76 − 174)/(1.00 × 150) = **2.96** (advisory 2.58); Inventory: not checked (advisory 1.99 at γ 1.30); legal column 0.8 × 150 = 120 kip: (617.76 − 174)/(1.30 × 120) = **2.84** (advisory 3.23 at γ 1.00). Slip does not govern here (SP3-Y 1.25 / 1.62). With 5/8 in A325 bolts: R_s = 0.33 × 48 × 19 = 300.96 kip, Operating (300.96 − 174)/150 = **0.85**, which governs the Operating rating.
- **Saved projects (§5):** no key or format change. In every saved project, LRFR strength resistances of checks with DL/LL > 1 fall by up to 10 % (R_DL), and their RFs with them; a project saved with slip on now has its slip checks in the rating (Operating γ 1.00, legal 1.30, no Inventory slip check), with the 4th Ed. P_t and K_s; a stored Class D stays 0.45; values entered on the Code parameters tab win.
- **How verified:**
  - Headless probe origin/main (with G4A, G4B) vs the branch, the 21 projects of G4A. Governing LRFR Inventory / Operating, before → after: default, LRFR only, A325, A490, A325 1 1/8 in, Gr 1, Gr 2, slip on 1.256 / 1.628 → 1.249 / 1.619 (SP3-Y); legal column 1.894 → 1.866; saved with φ_s 1.0 1.490 / 1.931 → 1.482 / 1.922; RIDOT 0.834 / 1.082 → 0.829 / 1.075; spliced −0.548 / −0.710 → −0.554 / −0.718; spliced RIDOT −0.679 / −0.880 → −0.683 / −0.886; long riveted joint 2.388 / 3.095 → 2.378 / 3.082 (CH-FS); long bolted joint 4.078 / 5.287 → 4.063 / 5.266; fillers 0.866 / 1.122 → 0.860 / 1.115; partial planes off 1.501 / 1.945 → 1.493 / 1.936 (SP1-Y); F_v override 0.969 / 1.257 → 0.964 / 1.249 (L2-U1-FS); 4 × dead load −1.299 / −1.683 → −1.452 / −1.882; validation: unchanged except reversal 4.369 / 5.664 → 4.358 / 5.649 (DL/LL 46/40 = 1.15). LFR: no change anywhere.
  - Equivalence: the branch with R_DL switched off (dlMin = 1.0 entered) gives every capacity, RF and governing check of main in all 21 projects; the only differences are the new slip checks of the 2 slip projects.
  - `tests/smoke/gusset-mbe4.mjs` extended (R_DL, slip at Operating and legal, slip governing, no Inventory slip): ALL PASS. `check-syntax` pass; `phone-layout --tool gusset --w 390` pass; every tab and the Report render with 0 console errors.
  - `project-library --tool gusset`: the 4 "results identical to main" checks differ, as intended (the new `R.p` keys, every LRFR strength C, RF and equation text with R_DL); all other checks pass.
- **Other copies:** none.

## 2026-11-10 — PR: claude/gpr-mbe4-brg-fill (PR #1358: https://github.com/mlococo88/All-Structural/pull/1358) (G4D) — MBE 4th Edition (2026): fastener checks of the design load at the operating level (6A.6.12.2); filler factor λ = A_f/A_p (Eqs. 6A.6.12.5.1-3, 6A.6.12.6.2-3)   [§4 calculation change; engineer's standing rule 2026-11-10: adopt the MBE 4th Ed.]

Follows G4A–G4C (#1353, #1355, #1357); open items 2 (part) and 3 of #1357.
- **Governing provisions (AASHTO MBE 4th Ed., 2026), text verified:**
  - 6A.6.12.2 (p. 6-80): bearing-type connections are evaluated for the strength limit state, at the operating level when checking for HL-93. 6A.6.12.5 (p. 6-80): riveted connections are evaluated as bearing-type connections. (6A.6.12.3, slip, already at the operating level since G4C.)
  - Eq. 6A.6.12.5.1-2, -3 (p. 6-81): R_3 = (1 + λ)/(1 + 2λ), λ = A_f/A_p; A_f = sum of the filler areas on the top and bottom of the connected plate; A_p = smaller of the connected plate area or the sum of the splice plate areas on top and bottom. Eq. 6A.6.12.6.2-3 (p. 6-85), bolts: the same, γ = A_f/A_p.
- **Where and before / after (`Gusset Plate Rating.html`):**
  1. `rfOne()`: `if (c.svc && cs.lvl === 'Inventory') return null;` → `if ((c.svc || c.ls === 'fs' || c.ls === 'brg') && cs.meth === 'lrfr' && cs.lvl === 'Inventory') return null;`. LRFR Inventory (which only the design load has) no longer rates fastener shear (…-FS, CH-FS) and bearing (…-BR, CH-BR); Operating, legal and permit unchanged; LFR unchanged.
  2. M4 dead-load-alone loop: the same cases skipped (anchor `CASES.forEach((cs, j) => { const cm = c.cap[cs.meth]; if (!cm) return;`).
  3. `checkBody()`: note for those cases "Inventory, HL-93: not rated: MBE 4th Ed. 6A.6.12.2 (p. 6-80) evaluates bearing-type connections, and 6A.6.12.5 riveted connections as bearing-type, at the operating level when the design load is rated."
  4. `fsGroup()`: before `gam = fillOn ? tf / tminP : 0`; after `gam = fillOn ? (ovA ? A_f/A_p entered : Np × tf / sumT) : 0` (automatic: one filler of the entered thickness against each gusset plate, A_p = the gusset plates after section loss, common width; the connected plate is taken as not smaller). Applies to rivets and bolts, LRFR and LFR (LRFD 10th Ed. 6.13.6.1.4 has the same γ = A_f/A_p).
  5. `memberDef()`: `fast` gets `Af: '', Ap: ''` (optional areas, in²; blank = automatic); `validate()`: A_f ≥ 0 and A_p > 0 when entered; Members tab: two fields after "Filler thickness". Older saved projects open with both blank (automatic); the autosave then holds the two empty fields; no key or format change.
  6. `capFS()` R_F row: λ = A_f/A_p with the values (entered or automatic).
  7. Method tab: "Fillers" item rewritten, new item "Design load (HL-93)"; Report §1: new item "Fastener checks under the design load:".
  8. `HAND` (Validation): `RF LRFR Inventory (D-FS) … 1.9709` → `RF LRFR Operating (D-FS …): (0.90 × 1.000 × 295.49 − 1.25 × 40 − 1.50 × 6) / (1.35 × 60)` 2.5548 (D-FS is no longer rated at Inventory).
- **Hand check, filler project** (default project, 3/8 in fillers on the three web members; plates 2 × 1/2 in; L2-U1: unknown rivets, 7/8 in, N = 48, L_j = 15 in):
  - λ before = t_f/t_min = 0.375/0.500 = 0.750; after = N_p t_f/Σt = 2(0.375)/1.000 = 0.750 (same for equal plates). R_3 = 1.75/2.50 = 0.700; L2-U1-FS = 715.52 × 0.700 = 500.87 kip, before and after.
  - LRFR Inventory: before L2-U1-FS (0.90 × 0.9968 × 500.87 − 223.5)/262.5 = (449.33 − 223.5)/262.5 = **0.860**; after L2-U1-FS is not rated at Inventory, governing SP3-Y (0.90 × 0.9968 × 395.05 − 143.66)/168.73 = **1.249**.
  - LRFR Operating: L2-U1-FS (449.33 − 223.5)/202.5 = **1.115**, before and after. LFR unchanged (1.02 / 1.70).
  - Plates 1/2 + 3/8 in (section loss on one plate): λ 0.375/0.375 = 1.000 → 0.750/0.875 = 0.857; R_3 0.6667 → 0.6842; L2-U1-FS 477.02 → 489.57 kip; LRFR Inventory 0.779 (L2-U1-FS) → 0.986 (SP3-Y); Operating 1.010 → 1.065 (L2-U1-FS); LFR L2-U1-FS 457.97 → 470.02 kip.
  - Areas entered, A_f 9 in², A_p 6 in² (connected plate smaller than the gussets): λ = 1.5, R_3 = 2.5/4.0 = 0.625, L2-U1-FS 447.20 kip; Operating 1.115 → 0.878; LFR 1.02 / 1.70 → 0.81 / 1.36 (main ignores the new fields).
- **RF changes, the 21 projects of G4A (governing, before → after):** default, saved with φ_s 1.0, RIDOT, spliced, spliced RIDOT, slip on, legal column, A325 1 1/8 in, A490, long bolted joint, A502 Gr 1, Gr 2, partial planes off, LFR only, LRFR only, 4 × dead load: **no change**. Long riveted joint LRFR Inventory 2.378 (CH-FS) → 4.063 (SP3-Y); fillers LRFR Inventory 0.860 (L2-U1-FS) → 1.249 (SP3-Y); F_v override LRFR Inventory 0.964 (L2-U1-FS) → 1.249 (SP3-Y); validation LRFR Inventory 1.971 (D-FS) → 3.950 (D-WY), reversal 4.358 (D-FS) → 5.811 (D-WB). Every Operating, legal and LFR governing value is unchanged in these 21 projects.
- **Saved projects (§5):** fastener-shear and bearing checks of the design load are no longer in the LRFR Inventory rating; where one of them governed Inventory, the Inventory RF rises. The filler factor changes only where the gusset plates differ in thickness after section loss (less conservative than t_f/t_min) or where areas are entered.
- **How verified:** headless probe origin/main (with G4A–G4C) vs the branch, the 21 projects plus the two filler variants; `tests/smoke/gusset-mbe4.mjs` extended with the hand checks above: ALL PASS; `check-syntax` pass; `phone-layout --tool gusset --w 390` pass; every tab and the Report render with 0 console errors; `project-library --tool gusset`: the 4 "identical to main" checks differ by the two new empty fields per member and the LRFR Inventory rating of the FS / BR checks (now not rated), as intended; all other checks pass.
- **Other copies:** none.

## 2026-11-10 — PR: claude/gpr-m6-25 (PR #1361: https://github.com/mlococo88/All-Structural/pull/1361) (G4E) — LFR rivets of unknown origin: φF_v 23.8 → 25.0 ksi (engineer decision M6, 2026-11-10)   [§4 calculation change]

- **Engineer decision (2026-11-10):** φF_v = 30 ksi (A502 Grade 1, AASHTO Std. Spec. 17th Ed. Table 10.56A) × 50/60 = 25.0 ksi, where 50/60 is the ratio of the MBE 4th Ed. LRFR tensile strengths of unknown-origin and Grade 1 rivets (Table 6A.6.12.5.1-1, p. 6-82). This is a judgment value with no table basis in the MBE 4th Ed.: Table 6B.5.2.1-3 (p. 6-170) lists only A502 Grade 1 / A141 and Grade 2. It replaces 23.8 ksi = 30 × 23/29 (the MBE 3rd Ed. ratio, M6 of 2026-11-07, #1051, cited in #1318). Closes the open item of G4B (#1355).
- **LRFR rivets of unknown origin (unchanged):** F_u = 50 ksi, MBE 4th Ed. Table 6A.6.12.5.1-1 (φ_sF_uR_1 = 27 ksi at R_2 = 1), with no separate assumption in the tool (G4B).
- **Where and before / after (`Gusset Plate Rating.html`):**
  1. `PARAMS` row `FvR0L` (anchor `['FvR0L', 'lfr', 'LFR fastener strengths'`):
     - Description: `… built before 1936 or of unknown origin` → `… unknown type and origin`.
     - Default: `23.8` → `25.0`.
     - Reference: `Judgment, consistent with MBE 3rd Ed. Table 6A.6.12.5.1-1 (verify FHWA-IF-09-014 / MBE 6B; not in references)` → `Engineer's judgment (decision M6, 2026-11-10): 30 ksi × MBE 4th Ed. Table 6A.6.12.5.1-1 ratio 50/60; no table basis in the MBE 4th Ed.`
     - "Least certain" flag: 1 → 0.
     - Note: rewritten with the basis, Table 6B.5.2.1-3 and the history (30 → 23.8 → 25.0 ksi).
     - New confirmation `engineer decision 2026-11-10`.
  2. `capFS()` φF_v row source (unknown-origin rivets) and the `ref` of the LFR card: they name the basis, 30 ksi × 50/60 (MBE 4th Ed. LRFR ratio), with no table basis (Table 6B.5.2.1-3: Grade 1 / Grade 2 only).
  3. `methodHtml()` Fastener shear, LFR item: rewritten with the value and basis. `crBasis()` (Report §1): new item "Rivets of unknown origin (LFR):" (value used; the default is the engineer's judgment value 30 × 50/60, with no table basis), shown when LFR is active and a member has unknown rivets.
- **Saved projects (§5):** a value entered for `FvR0L` on the Code parameters tab is stored in `P.code` and kept, for example 23.8 entered stays 23.8. Projects without one take 25.0 ksi. No key or format change.
- **Hand check, default project, L2-U1-FS (LFR):** unknown-origin rivets, 7/8 in (A_b = 0.6013 in²), N = 48; L_j = 15 in ≤ 50 in, so R_L = 1.0; no filler, so R_F = 1.0.
  - Capacity: C = 48 × 23.8 × 0.6013 = 686.95 kip → 48 × 25.0 × 0.6013 = **721.58 kip**.
  - Demand: D = 150 + 24 = 174 kip; HS20 LL = 115 kip.
  - Inventory RF = (C − 1.3 × 174)/(2.17 × 115): (686.95 − 226.2)/249.55 = **1.846** → (721.58 − 226.2)/249.55 = **1.985**.
  - Operating RF (A_2 1.3, 149.5): **3.082 → 3.314**.
  - LFR governing check: SP3-Y 1.16 / 1.94, unchanged. LRFR: no change.
  - Filler project (3/8 in fillers, R_F 0.700): L2-U1-FS 480.86 → 505.11 kip. LFR Inventory (governing) **1.021 → 1.118**; Operating **1.703 → 1.866**.
- **RF changes, the 21 projects of G4A (governing):**
  - Spliced and spliced RIDOT: LFR Inventory / Operating −0.402 / −0.670 → −0.364 / −0.607 (L1-L2-FS).
  - Fillers: LFR 1.021 / 1.703 → 1.118 / 1.866 (L2-U1-FS).
  - Every other project: no governing change. The LFR fastener-shear capacities of unknown rivets rise by 25/23.8, and with them their check RFs. LRFR: no change anywhere.
  - Two extra filler variants:
    - Areas entered: LFR 0.814 / 1.359 → 0.901 / 1.504.
    - Unequal plates: the check RFs change, the governing RF does not.
- **How verified:**
  - Headless probe origin/main vs branch over the 21 projects plus the 2 filler variants: only LFR unknown-rivet fastener-shear capacities and their RFs differ.
  - `tests/smoke/gusset-mbe4.mjs` extended with the hand checks above, including an entered 23.8 being kept: ALL PASS.
  - `check-syntax` pass; `phone-layout --tool gusset --w 390` pass; 0 console errors on every tab and the Report.
  - `project-library --tool gusset`: the 4 "identical to main" checks differ only by `R.p.FvR0L`, the LFR fastener-shear capacities and RFs, and their text, as intended; all other checks pass.
- **Other copies:** none.

## 2026-11-10 — PR: claude/hoc-gusset (PR #1388: https://github.com/mlococo88/All-Structural/pull/1388) — Project tab "Hand-offs" section; Use / Share project info moved there from the Calculation header (HOC; engineer decision 2026-11-10: the hand-off card on the Project tab in every tool)   [display only; no computed value, payload, storage key or saved-data format change]
- **Where:** `paneProject()`: the row `<div class="proj-row" style="grid-template-columns: 1fr 1fr"><button … id="bx-pm-use" …>…<button … id="bx-pm-share" …>…</div>` at the end of `#sec-meta` is replaced by the close of `#sec-meta` and a new section `${secHd('sec-ho', 'Hand-offs')}` / `<div class="sec-body one-col gpHo" id="sec-ho">`: a note (nothing changes until you confirm); "Receive from other tools": Shared project info (`#bx-pm-use`); "Send to other tools": Shared project info (`#bx-pm-share`). Same ids; the delegated click handler (`closest('#bx-pm-use,#bx-pm-share')`) is unchanged. The new section collapses like the others.
- CSS after `.proj-row {…}`: `.gpHo .gpHoGrp`, `.gpHoRow`, `.gpHoRow .proj-row`, `.gpHoFrom`.
- **Provisions:** none. **Check case:** main vs branch probe (seeded `projectMeta`; Use shared project info → Share project info): the dialogs, the Calculation header values and all localStorage keys byte-identical (times normalised): `projectMeta(.updatedAt)`, the autosave.
- **Saved data (§5):** none. **Decisions (pending engineer review):** the section sits right under the Calculation header, so no link is left there. **Other copies:** none.

## 2026-12-08 — GPPDF: Report tab "Save PDF" — the calculation report as a bookmarked PDF (shared/report-pdf.js, as Steel and PS Bridge PDFX; note from the steel-bridge chat, 2026-12-08, overnight run)   [display only; no computed result changes]
- **Where (`Gusset Plate Rating.html`):**
  1. Script tags: after `<script src="shared/report.js"></script>` added `<script src="shared/report-pdf.js"></script>` (jsPDF 2.5.1, svg2pdf.js 2.2.3, MathJax 3.2.2 and the fonts are loaded by that file on the first click only, pinned there; libraries approved for the report PDF 2026-11-30).
  2. `renderReport2Tab()`, before: `GPRP.doc = GPRP.api.doc; if (sc) sc.scrollTop = keep;` after: `GPRP.doc = GPRP.api.doc;` + `if (window.SharedReportPdf) SharedReportPdf.attach(host, gprPdfModel(M), { file: String(P.meta.projectName || P.meta.joint || 'gusset').replace(/[^\w.-]+/g, '_') + '-report' });` + `if (sc) sc.scrollTop = keep;`. A "Save PDF" button after Print report (Print report and the header's Print report are kept: judgment call, nothing removed).
  3. New `gprPdfModel(M)` (before `async function renderReport2Tab()`): a copy of the report model in which each step's `sym` / `eq` / `sub` has its TeX control space `\ ` written `~` (regex `/(^|[^\\])((?:\\\\)*)\\ /g` → `'$1$2~'`; the same space in KaTeX and MathJax). Why: shared/report-pdf.js `splitTex` breaks a long equation before an operator and trims each part, so `…plate}; \ \times 2…` left a part ending in a lone `\`; `SharedSteps.toText` then threw ("Cannot read properties of null") and no PDF was written. The screen report keeps its model as it was.
  4. New capture-phase click listener on `[data-rpdf="go"]` (next to `gprPdfModel`): sets `MathJax.startup.output.options.fontCache = 'none'`. Why: this page's own MathJax (the other tabs, `svg: { fontCache: "global" }`) is the one report-pdf.js uses; with the global cache its equation SVGs point (`<use href>`) at glyphs outside the SVG, and svg2pdf failed ("Cannot read properties of undefined (reading 'element')"). With "none" each glyph is a path; equations on screen look the same.
- **What it writes:** the Report tab's model (the same § numbering): cover, Contents with page numbers, bookmarks of the § sections and their subsections, "see §" links, the worked steps set by MathJax.
- **Known (shared file, not changed):** ⇒ (`\Rightarrow`) is not in the embedded fonts, so the invisible search text has "?" there (the drawn equation is right). The two shared-file causes worked around in 3 and 4 are noted in pending/Gusset Plate Rating.md for a shared-file PR.
- **Governing provision:** none (output format).
- **Check case (default project, "Example through truss"):** Save PDF → `Example_through_truss-report.pdf`, 65 pages, 281 equations (all set by MathJax), outline 16 sections / 41 subsections, PageMode UseOutlines; the only warning: ⇒ not in the fonts.
- **How verified:** `node tests/smoke/gusset-report-pdf.mjs` (new: the button after Print report, no library loaded before use, the download, every equation set, the outline = the § sections in order with every subsection, each bookmark's page holds its title, the Checks tab still sets its equations after Save PDF, no console errors): all passed. `check-syntax`, `list-input --part gusset` (hashes equal), `gusset-mbe4`, `phone-layout --tool gusset --w 390`, `project-library --tool gusset`, `decimal-entry --tool gusset`: pass.
- **Drawing upgrades of the same note (LDRA, DIM16, LDRO, SFIL, SBTB, SBSEL): not applied, judgment call.** The Drawing tab is one plan view with no dimension lines, no leaders from text, no section cut, no title block and no sheet set (the L_mid arrows already have SVG arrowheads); its DXF (`GPDXF`, the tool's own R12 writer, not shared/dxf.js) is a CAD exchange file read back by Import DXF (layers GP-*, GP-DATA text), so arrowheads, dimensions or fills there would change what the importer reads. Nothing changed; DXF output unchanged.
- **Saved data (§5):** none (no key; report-pdf.js writes none). **Other copies:** none.

## 2026-12-08 — VERIFY: checked against the MBE 4th Ed. (2026) gusset plate rating example A11 (LRFR); MBE article numbers re-checked; one stale "verify" badge removed   [test and display text only; no computed result changes]
- **Source:** AASHTO Manual for Bridge Evaluation, 4th Ed. (2026), Appendix A, Example A11 (through truss, joint L2), Part A (LRFR), Art. A11A.1 to A11A.9, pp. A-281 to A-298 (local licensed copy; numbers only, nothing copied). No gusset example was found in the "LRFD for Highway Bridge Superstructures" Reference Manual.
- **New test `tests/engine/gusset-published.test.mjs`:** the tool's GPR engine (read from the page, unchanged) runs one project with the example's members and forces; the example's derived dimensions (Whitmore widths, L_mid, block shear lengths, plane lengths) are entered as the tool's overrides, the section loss as a uniform loss on plate 2 equal to 1.125 − t_eq of each check.
  - **Match** (example → tool, kips): M1 bolt shear with filler factor 18.3 → 18.28 per bolt, 3330 → 3326.2 (182 bolts); bearing 122.8 → 122.85 per bolt; slip 3549 → 3549.0; M2 Whitmore yield 6314 → 6314.2; M2 block shear 5564.6 → 5564.6; M3 Whitmore buckling 7231.9 → 7232.3; M4 Whitmore buckling 4207.1 → 4207.0; M4 partial plane 3978.5 → 3445.5 / cos 30° = 3978.5; horizontal plane yield 5277 → 5276.9 and fracture 4998 → 4997.9; chord splice A_g 265.1 → 265.05, centroid 22.7 → 22.66 in. above the work point, I_g 178,592.7 → 178,593 in⁴.
  - **Rating factors:** every difference is the example's rounding of R_DL (6A.6.12.6.1) to two decimals: M2 block shear 8.21 / 10.64 → 8.263 / 10.711; M4 partial plane 5.17 / 6.70 → 5.138 / 6.661; horizontal shear 7.21 / 9.35 → 7.164 / 9.286; M1 bolt shear Operating 7.30 → 7.364. With the rounded R_DL the tool's capacities give the example's values (asserted in the test).
  - **Explained differences:** (1) M2 Whitmore net fracture 6210 → 5875.5: the tool's A_n ≤ 0.85A_g (LRFD 10th Ed. 6.13.5.2; switch `capAnOn`; MBE Eq. 6A.6.12.6.8-3 has no such limit; conservative; open item 9 of #1344); 6210.4 with the switch off. (2) Chord splice gross resistance 5076 → 5026.4: the example takes S_g to the bottom of the gusset (c = 36.2 in.), the tool to the extreme fibre of all plates (the bottom flange splice plate, c = 36.91 in.); conservative, −1.0 %. (3) M1 bolt shear Inventory 5.63: not rated by the tool (MBE 4th Ed. 6A.6.12.2: design load at the operating level; decision G4D). (4) M1 slip Operating 14.44 → 16.68: the example applies φ_sφ_c to the Service II slip check; MBE Eq. 6A.4.2.1-4 (service) has none (note for the engineer in the pending log).
  - **Not compared:** chord splice net section (the example's A_n = 229.0 comes from a drawing; the tool uses its own net line), M1 block shear (local loss over part of the planes), the LFR part A11B, Examples A12 to A14.
- **MBE article numbers (pending item "flagged verify"):** every MBE article, equation and table number the tool cites (6A.4.2.1-1, -3; 6A.4.2.2-1, 6A.4.2.3-1, 6A.4.2.4(-1); 6A.4.4.2.3a-1; 6A.4.5.4.2a-1; 6A.6.2.1-1; 6A.6.3; 6A.6.12.2, .3, .5, .5.1 (Eqs. -1, -2, -3, Table -1); 6A.6.12.6, .6.1, .6.2 (Eqs. -1 to -3, Table -1), .6.3 (Eq. -1, Tables -1, -2), .6.4, .6.6, .6.7a (Eq. -4), .6.8, .6.9 (Eq. -2), .6.10; 6B.4.1-1, 6B.4.3, Table 6B.5.2.1-3) and the page numbers given with them were found in the 4th Ed. with the meaning the tool gives them. **No article number was wrong**, so none is changed. The LRFD 10th Ed. numbers of the chord splice text (6.14.2.8.4 to .7, Eqs. 6.14.2.8.6-2 to -4, 6.9.4.1.1) were also checked.
- **Display text (Method tab and Report, `methodHtml()`, chord splice section):**
  1. Anchor `<h3>Chord spliced at the joint`: before `<h3>Chord spliced at the joint <span class="badge warn" title="Article and equation numbers as recalled; verify">verify</span></h3>`, after `<h3>Chord spliced at the joint</h3>` (its numbers are now checked).
  2. Anchor `the MBE rating value (`: before `φ<sub>cs</sub> = 0.85, the MBE rating value (least certain; RIDOT: 0.65).`, after `φ<sub>cs</sub> = 0.85, the MBE rating value (MBE 4th Ed. 6A.6.3; RIDOT: 0.65).` (the "least certain" flag of φ_cs was cleared in #1344; the text had kept it).
- **Governing provision:** none changed. **Check case:** default project: every computed value, R and the rating factors unchanged (only the two strings differ). **How verified:** `node tests/engine/run.mjs gusset-published` (9 tests pass), `node tests/check-syntax.mjs`.
- **Saved data (§5):** none. **Other copies:** none.
- **Smoke `tests/smoke/list-input.mjs` (gusset part, CI on #1929):** it compares the page with base 7c45638c9c and failed only on `.tabs.method` at the two strings above. `TOOLS.gusset.read()` now reads both sides in the new wording (two exact regexes on the Method tab text, the same pattern as the other parts' display normalisations). Results, inputs and saved data are not normalised. After the change: default and custom both identical (hashes 146f22205113 / 5bdcb9b34874 = the branch side of the failing run), all passed.

## 2026-12-13 — PR: claude/a1213-popout-b3 (OPOP, pending-log item X-1) — output pop-out windows (shared/popout.js)   [DISPLAY ONLY; no computed value, key or saved-data format changed]
- **Request:** pending/Gusset Plate Rating.md, note of 2026-12-10 from the steel-bridge chat (engineer: "make that standard across all my apps"; approved for every tool 2026-12-10), closed.
- **Where / before / after:**
  1. After the line (anchor) `<title>Gusset Plate Rating</title>` added:
     ```
     <script src="shared/popout.js"></script>   <!-- OPOP (2026-12-13): output pop-out windows (?popout=<tab>: results only, read only); first script: it guards storage in a pop-out window -->
     ```
  2. After the line (anchor) `setITab(P.ui.itab || 'project'); applyCollapse(); recompute(); setOTab(P.ui.otab || 'summary');` added:
     ```
       /* OPOP (2026-12-13; the Steel Bridge app's, engineer: "make that standard across all my apps"; shared/popout.js): the arrow beside each output tab opens it in a results-only window (?popout=<tab>) that hides the inputs, writes nothing to storage and reloads when the main window's autosave changes. Display only. */
       if (window.SharedPopout) { SharedPopout.tabs({ bar: '#tab-bar', tab: '.tab-btn[data-tab]' });
         SharedPopout.init({ tool: 'Gusset Plate Rating', keys: [KEY_AS], hide: '#side,#modbar,header .hdr-group', banner: { before: $('#app') }, scroll: '.tab-panels' }); }
     ```
- **Behaviour:** an arrow (↗) after each output tab name opens that tab in a new results-only window (`?popout=<tab>`, any number of them): the input side panel, the rating-method bar and the header buttons (#side, #modbar, header .hdr-group) hidden, a "Results window (read only)" banner, the title "<tab> — <tool> (results window)". The window runs the tool's own start-up on what the main window saved, writes nothing to storage (shared/popout.js keeps its writes in memory) and reloads, scroll kept, when the autosave gussetRating.autosave.v1 changes in the main window. The main window is unchanged except the arrows.
- **Governing provision:** none (display only).
- **Check case:** `node tests/smoke/gusset-popout.mjs`: an arrow after every output tab; the Checks window hides the inputs, shows that tab, makes 0 real localStorage writes, reloads and reads the main window's new value after a change there; 0 console errors.
- **How verified:** the smoke above; `node tests/check-syntax.mjs`.
- **Other copies:** none (the shared file: fixlog/shared-popout.md).

## 2026-12-13 — GPR-2: Save PDF workarounds removed (gprPdfModel and the fontCache click handler), now done by shared/report-pdf.js   [display only (PDF); no computed result changes]
- **Request:** pending item: RPFIX (2026-12-08, fixlog/shared-report-pdf.md) made `splitTex` write a control space `\ ` left at a piece's end as `~`, convert each equation with the page's MathJax set to `fontCache: "none"` for that call only, and write ⇒ as → in the PDF text.
- **Where:** `Gusset Plate Rating.html`, before `async function renderReport2Tab() {` (anchor `/* GPPDF: the model given to "Save PDF" is a copy`), and in `renderReport2Tab()` the `SharedReportPdf.attach(…)` call.
- **Before:** `function gprPdfModel(M) { const sp = t => … t.replace(/(^|[^\\])((?:\\\\)*)\\ /g, '$1$2~') … }` and `document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-rpdf="go"]') && window.MathJax && …) MathJax.startup.output.options.fontCache = 'none'; }, true);` with their comments; `SharedReportPdf.attach(host, gprPdfModel(M), {`.
- **After:** both removed (a two-line GPR-2 comment in their place); `SharedReportPdf.attach(host, M, {`. The page's MathJax now keeps `fontCache: "global"` after Save PDF.
- **Check case (default project "Example through truss", Save PDF, text read with pdf.js), before → after:** 65 → 65 pages, 281 → 281 equations (all set by MathJax), 0 → 0 warnings, 0 "?" in the text, PDF text identical, file size identical (614,877 bytes). Checks tab after Save PDF: 180 equations set, none in error.
- **Smoke:** `tests/smoke/gusset-report-pdf.mjs`: the known ⇒ warning filter replaced by "no warnings"; the fontCache check after Save PDF now expects the page's own `'global'` (was `'none'`).
- **Governing provision / formulas / units / saved data:** none changed. **Other copies:** none.

## 2026-12-13 — VERIFY2 (GPR-4): checked against MBE 4th Ed. Examples A11 Part B (LFR) and A12 (LRFR)   [test and pending log only; no computed result changes]
- **Source:** AASHTO Manual for Bridge Evaluation, 4th Ed. (2026), Appendix A: Example A11 Part B (LFR, joint L2), A11B.1 to A11B.9, pp. A-299 to A-305; Example A12 (through truss, lower chord joint L16, LRFR), A12.1 to A12.8.1, pp. A-307 to A-319; LFR provisions Appendix L6B.2.6, pp. 6-230 to 6-237 (local licensed copy; numbers only, nothing copied).
- **Where:** `tests/engine/gusset-published.test.mjs`, new tests after anchor `MBE 4th Ed. Example A11, Part B (LFR)` (A11B: `modelLFR()`, overrides `L6B`) and `MBE 4th Ed. Example A12` (`modelA12()`). The tool code is not changed; the engine is read from the page as before.
- **A11B (LFR):** the example follows MBE 4th Ed. L6B.2.6; the tool's LFR defaults are FHWA-IF-09-014. With the six L6B values entered as code-parameter overrides (Fv325L 43, phiBSL 0.85, KL 0.5, OmL 0.88, phiVUL 0.85, phiYL 1.00) the tool matches (example → tool, kips): M1 bolt shear 3112 → 3103.9 (the example rounds 17.1 kip/bolt), RF 5.62 / 9.38 → 5.597 / 9.342; bearing 115.2 → 115.17 per bolt; M2 Whitmore yield 6646 → 6646.5; block shear 4729.9 → 4729.9, RF 6.66 / 11.12 → 6.665 / 11.125; M3 Whitmore buckling 6475.7 → 6491.1 (the example rounds t_eq to 0.88 in the area); M4 Whitmore buckling 4072.2 → 4072.2; M4 partial plane 3978.5 → 3445.5 / cos 30° = 3978.5, RF 5.27 / 8.79 → 5.268 / 8.794; horizontal plane yield 5277 → 5276.9, fracture 5310 → 5310.3, RF 7.77 / 12.97 → 7.768 / 12.967. With the tool's defaults: bolt shear 3320.5 (RF 6.227, **unconservative** against L6B), block shear 4451.7, Whitmore yield 6314.2, M4 buckling 1631.9, horizontal yield 4437.4 and fracture 4997.9 (conservative). → [CALC] item in `pending/Gusset Plate Rating.md` (no value changed). Not compared: the LFR slip check and the LFR chord splice (not in the tool), M1 block shear.
- **A12 (LRFR):** all compared values match (differences are rounding only): horizontal plane 4711 / 6194 → 4711.3 / 6194.4, RF 0.73 / 0.95 → 0.726 / 0.942; vertical plane 3161 / 3866 → 3161.0 / 3866.3, RF 1.54 / 2.00 → 1.545 / 2.003; M2 Whitmore yield 5892 → 5891.8, block shear 7348 → 7347.2, RF 2.69 / 3.49 → 2.685 / 3.481; M3 Whitmore yield 4206 → 4206.0, block shear 4914 → 4914.3, RF 53.54 / 69.40 → 53.541 / 69.405; M4 Whitmore buckling 4062 → 4061.5; partial planes along M3 2568 → 1998.2 / cos 38.9° = 2568.7 and along M5 3058 → 1920.7 / cos 51.1° = 3058.6; RF −0.09 / −0.11 → −0.087 / −0.113. Explained: Whitmore net fracture (tool A_n ≤ 0.85A_g, as in A11A; not governing). Not compared: floor-beam angles added to the horizontal plane (no tool input), the basic corner check (6A.6.12.6.7b, not in the tool; conservative), the FE evaluation; A13 / A14 (corner checks, truncated Whitmore, FE, rivet-development reduction of splice plates).
- **Governing provision:** none changed. **Check case:** see the [CALC] item (A11B.2 bolt shear 3320.5 → 3103.9 kips with 43 ksi). **How verified:** `node tests/engine/run.mjs gusset-published` (16 tests pass), `node tests/check-syntax.mjs`.
- **Saved data (§5):** none. **Other copies:** none.

## 2026-12-13 — PR: claude/gpr-lfr-l6b (PR #2070: https://github.com/mlococo88/All-Structural/pull/2070) (GLFR) — LFR defaults from MBE 4th Ed. (2026) Appendix L6B.2.6 instead of FHWA-IF-09-014; LFR chord splice and LFR slip checks added   [§4 calculation change; engineer decision 2026-12-13 (recommended option of the GPR-4 [CALC] item)]

- **Decision:** MBE 4th Ed. Appendix L6B.2.6 (pp. 6-230 to 6-237) governs LFR gusset plates and states that it supersedes the 2009 FHWA guidance (FHWA-IF-09-014), which the tool used. Every value below was read from the MBE 4th Ed. (2026) itself (Section 6, Appendix L6B.2.6 and 6B.5.3.1; Appendix A, Example A11 Part B).
- **Governing provisions:** MBE 4th Ed. L6B.2.6.1 (Eq. L6B.2.6.1-1, -2, Table L6B.2.6.1-1 and its note a; bearing Std. Spec. Eq. 10-166b), L6B.2.6.3 (Eqs. L6B.2.6.3-1, -2), L6B.2.6.4 (Eq. L6B.2.6.4-1), L6B.2.6.5 (Eqs. L6B.2.6.5-1 to -3), L6B.2.6.6 (Eqs. L6B.2.6.6-1, -2 and the tension equations), 6B.5.3.1 (slip, 21 ksi, A_1 = A_2 = 1.0).
- **Where and before / after (`Gusset Plate Rating.html`):**
  1. `PARAMS`, LFR rows (anchor `/* GLFR (2026-12-13`):
     - `Fv325L` 46 → **43** ksi, `Fv490L` 57 → **53** ksi (Table L6B.2.6.1-1, threads excluded).
     - New `Fv325iL` **35**, `Fv490iL` **43** ksi (threads included). Before: threads included = `thrL` 0.80 × the threads-excluded value (36.8 / 45.6 ksi).
     - `thrL`: default 0.80 → **null** (legacy, used only where a value is entered, as `FvR0`–`FvR2` / `RjR` in G4B).
     - `phiYL` 0.95 → **1.00**, now on the effective Whitmore area A_e; new `betaL` **0.15** (Eq. L6B.2.6.5-2).
     - `phiBSL` 0.80 → **0.85**; `KL` 1.2 → **0.5**; new `lmidAvgL` (null); `OmL` 0.74 → **0.88**; `phiVUL` 0.80 → **0.85**.
     - New `phiCSL` **1.00**, `KspL` **0.50**, `spKLrL` **25** (L6B.2.6.6); new `FsL` **21** ksi, `AsL` **1.0** (6B.5.3.1).
     - Unchanged values, reference text only: `LjL` 50 in, `RjL` 0.80 (Table L6B.2.6.1-1, note a), `brAL` 1.8, `brBL` 0.9 (L6B.2.6.1, Eq. 10-166b), `phiVYL` 1.00 (L6B.2.6.3), `phiCL` 0.85 (see open items), `phiUL` 0.80 (kept, see open items). The rivet values `FvR0L`–`FvR2L` are not changed.
  2. `FAST` (anchor `keyFi: 'Fv325iL'`): each bolt grade names its threads-included key.
  3. `fsGroup()` LFR branch (anchor `// GLFR: threads included from Table L6B.2.6.1-1`):
     - Before: `const base = p[fd.keyF], tf = bolt && f.thr === 'incl' ? p.thrL : 1, phF = base * tf;`
     - After: `const inc = bolt && f.thr === 'incl', thr = inc && p.thrL != null && isFinite(p.thrL); const kF = inc && !thr ? fd.keyFi : fd.keyF, base = p[kF], tf = thr ? p.thrL : 1, phF = base * tf;`
     - `capFS()` shows the φF row for bolts as "shear capacity per fastener area", source Table L6B.2.6.1-1, or names the factor form where `thrL` is entered.
  4. `capWY()` LFR (anchor `GLFR: MBE 4th Ed. L6B.2.6.5, Eqs. L6B.2.6.5-1, -2`):
     - Before: `C = φ_y F_y W_g Σt`.
     - After: `C = φ_y F_y A_e`, `A_e = min(A_n + βA_g, A_g)`, `A_n = W_n Σt` (no 0.85A_g limit), β = `betaL`, or 0 when a hole of the member is larger than 1 1/4 in or F_y ≥ 90 ksi (M 270 Grade 100/100W). LRFR is unchanged.
  5. L_mid for LFR (anchor `W.avgLF = lfrAvg`):
     - Before: `W.LmidF = W.ovL ?? W.LmidAvg` (the average of three, FHWA-IF-09-014).
     - After: `W.LmidF = W.ovL ?? (W.avgLF ? W.LmidAvg : W.LmidMid)`: the length from the middle of the Whitmore section (L6B.2.6.4, L_c). `lfrAvg` is `lmidAvgL ≥ 0.5` where entered; with it blank, true for a project with `KL` entered (`codeSet(P, 'KL')`), so such a project keeps the length its K was paired with.
     - `capWB()` shows the basis and the reason in its L_mid row, and the φ_c row explains φ_cg = 1.00 × 0.85.
  6. Chord splice (anchor `LFR (GLFR, 2026-12-13; none until then): MBE 4th Ed. L6B.2.6.6`):
     - New `capSPCL()` (LFR compression): C = φ_cs F_y (1/A_g + e/S_g)⁻¹ where K L_splice √12 / t_g < 25; otherwise C is not a number and the check reports why (L6B leaves a reduced F_cr to the engineer).
     - `capSPY(meth)` and `capSPF(meth)` take φ_cs = `phiCSL` for LFR (same section, demand, net section, U and 0.85A_g switch as LRFR).
     - `SPL-C`, `SPL-TY`, `SPL-TF` now carry `cap.lfr`. Before: LRFR only.
  7. Slip (anchor `GLFR: LFR slip (MBE 4th Ed. 6B.5.3.1`):
     - New `cap.lfr` on each `…-SL` check of A325 groups: R_s = φF_s Σ A_b N_s, φF_s = 21 ksi.
     - A490 groups get no LFR slip check and a warning.
     - `rfOne()`: no LFR slip rating at Inventory. `rfCalc()`: LFR slip RF = (R_s − A_1D)/(A_2 L), A_1 = A_2 = `AsL` = 1.0.
  8. Text:
     - `ref` table: the LFR references of every check.
     - The LFR basis is shown in the tool and the report (§6): header comment, `VERIFY_L`, `SCOPE_OUT` (the LFR chord splice item is replaced by the LFR rivet / A307 item), the slip note on the Rating tab, `methodHtml()` (scope, L_mid, fracture R_p, partial planes, fastener shear LFR, chord splice LFR, rating: LFR resistances and LFR slip), and the partial-plane notes.
     - The validation hand value `D-WB` LFR: 135.44 → 399.91 kip (Validation table above).
     - `crBasis()` (Report §1 Objectives): new item "LFR basis (MBE 4th Ed. Appendix L6B.2.6)". It gives the values used, says that projects that used the defaults get them, names the values this project has entered (kept), and lists what is kept from the earlier basis.
- **Saved data (§5):** no key or format change.
  - Values entered on the Code parameters tab are stored in `P.code` and kept.
  - A project that relied on the defaults gets the L6B values.
  - A project with `thrL` entered keeps the factor form (factor × its threads-excluded value).
  - A project with `KL` entered keeps the average L_mid unless `lmidAvgL` is entered.
  - A value typed equal to the old default was never stored (the Code parameters tab deletes a value equal to the default), so such a project takes the new default.
- **Check case 1 (MBE 4th Ed. Example A11B.2, joint L2, M1 bolt shear; no overrides):**
  - Inputs: 182 A325 7/8 in bolts, threads excluded, single shear, A_b = 0.6013 in². Filler factor: λ = (24 × 0.875)/(26.25 × 0.75) = 1.0667, R = (1 + λ)/(1 + 2λ) = 0.6596. L_j < 50 in.
  - Loads: DL 908.8, LL+IM 158.3 kips; A_1 1.30, A_2 2.17 / 1.30.
  - Before: C = 182 × 46 × 0.6013 × 0.6596 = **3320.5 kips**, RF Inventory (3320.5 − 1.3 × 908.8)/(2.17 × 158.3) = **6.227**, Operating **10.394**.
  - After: C = 182 × 43 × 0.6013 × 0.6596 = **3103.9 kips**, RF **5.597** / **9.342**.
  - The example gives 3112 kips (182 × 17.1 rounded), RF 5.62 / 9.38.
- **Check case 2 (A11B, other checks, no overrides; before → after → example):**
  - M2 Whitmore yield: A_e = 119.43 + 0.15 × 132.93 = 139.37 > A_g, so A_e = 132.93 in². 0.95 × 50 × 132.93 = 6314.2 → 1.00 × 50 × 132.93 = **6646.5** (example 6646).
  - M2 block shear: 4451.7 → **4729.9** (4729.9). RF 6.122 → **6.665** (6.66).
  - M4 Whitmore buckling (L_mid 31.5 in entered as in the example): 1631.9 → **4072.2** (4072.2).
  - Horizontal plane: yield (t_eq 0.95) 4437.5 → **5276.9** (5277); fracture 4997.9 → **5310.3** (5310). RF → **7.768** (7.77).
  - M1 slip (new): 21 × 0.6013 × 182 = **2298.2 kips**, Operating RF (2298.2 − 908.8)/158.3 = **8.777** (2298, 8.78).
  - Chord splice gross (new LFR check): **5913.4 kips** = the LRFR 5026.4 / 0.85 (example 5971; −1 %, S_g to the extreme plate as in A11A.3).
- **Check case 3 (the tool's default project, LFR governing, SP3-Y partial plane):**
  - C = 1.00 × 0.58 × F_y A_g Ω: Ω 0.74 → 0.88, so C = 332.20 → **395.05 kip**.
  - Inventory RF (C − 1.3 × 111.85)/(2.17 × 73.92): **1.165 → 1.556**. Operating: 1.944 → 2.598.
  - LRFR: unchanged.
- **RF changes (headless probe, origin/main vs branch; governing LFR Inventory / Operating):**
  - Default, RIDOT, bolted, threads included, A490 and slip-critical variants: 1.165 / 1.944 → 1.556 / 2.598 (SP3-Y).
  - Plate with section loss: L2-U1-WB 0.873 / 1.458 → SP3-Y 1.249 / 2.084.
  - Spliced chord: L1-L2-FS −0.364 / −0.607 → the new LFR splice check SPL-TY −0.422 / −0.705 (lower).
  - Fillers and the validation model: no governing change.
  - LRFR: no change in any variant.
- **How verified:**
  - `node tests/engine/run.mjs gusset-published`: 21 pass. The A11B tests now run with no overrides and match the example; the earlier FHWA values are entered as overrides and give the earlier numbers. New tests: threads included, `thrL` kept, A490, LFR slip (and the A490 warning), LFR chord splice, A_e with β and β = 0, L_mid rules.
  - `tests/smoke/gusset-mbe4.mjs`: LFR SP3-Y pins updated to 1.556; validation tab all match. `tests/smoke/gusset-report-pdf.mjs`: pass.
  - `node tests/check-syntax.mjs`: pass.
  - Browser check (spliced chord, slip on, an A490 group, `KL` entered): 0 console errors on every output tab; the LFR splice and slip cards and the Report "LFR basis" item are shown.
- **Other copies:** none.
- **Open items (pending log):**
  - LFR rivets: L6B refers to Table 6A.6.12.5.1-1; MBE 6B.5.3.1 Table 6B.5.3.1-1 gives 27 / 32 / 43 ksi with 1 − 0.25L/50. The tool keeps Std. Spec. 25 / 30 / 38 ksi.
  - A307 bolts (18 ksi): no grade in the tool.
  - Eq. L6B.2.6.4-1 prints 0.58 where Example A11B.5 / A11B.6 use 0.85. The tool keeps 0.85.
  - The Whitmore net fracture check (φ_u 0.80, FHWA) is kept; L6B.2.6.5 has none.
  - R_p is applied in LFR shear fracture; Eq. L6B.2.6.3-2 has none.
  - L6B.2.6.6 uses one e for the net section; the tool takes e_n of the net section, as for LRFR.
## 2026-12-13 — GPR-1: MBE 4th Ed. basic corner check (6A.6.12.6.7b, φ_bcc 1.00), an optional LRFR compressive resistance (engineer decision 2026-12-13)   [§4: new limit state; results change only where a member chooses it]
- **What:** a member can choose the basic corner check as its LRFR compressive resistance (MBE 4th Ed. 6A.6.12.6.7: the smaller of Whitmore and the controlling partial shear plane, "alternatively" a corner check). Where chosen, a new check `<member>-BCC` (limit state `bcc`, compression only, LRFR only) is rated, and the member's Whitmore buckling `<member>-WB` and its automatic partial shear planes (M3) are not rated in LRFR (`replLrfr`; still shown, marked replaced; LFR unchanged). Off by default: no existing result changes. A307 bolts were **not** added (engineer: no A307). The Service II slip φ is unchanged.
- **Where:**
  - `memberDef`: new member field `bcc: { on: '0', Lp, Lo, ep, eo, th, sbs: 'p', L1, L2, a, b }`.
  - `PARAMS`: new `phiBCC` (1.00, MBE 4th Ed. 6A.6.3).
  - `compute`: new `bccOf(m)` and `capBCC(m, z)` (before `function capPV`); check creation after the member's block shear (anchor `GPR-1: basic corner check (LRFR`); replacement pass (anchor `GPR-1: where a member uses the basic corner check`); `rfOne` and the dead-load overstress pass skip a replaced check in LRFR; `ref.bcc`.
  - The RIDOT φ note (anchor `Owner RIDOT, basic corner check:`).
  - Display: the member card box "Basic corner check (compression, LRFR)" (inputs and a note stating the rule); `LSNAME.bcc`; the summary legend "BCC"; the plate D/C colour and plate governing value include `bcc`; `checkBody` takes a multi-line worked step (`[q.sym, ...[].concat(q.subst)]`).
- **Equations (MBE 4th Ed. 6A.6.12.6.7b), per gusset plate (thickness after section loss), summed over the plates:** A = t L; d_∥ = e_⊥ + L_∥/2, d_⊥ = e_∥ + L_⊥/2 (the surfaces meet at the corner, as App. A A12.8.2); the comparison ratio selects the surface at yield (Eqs. -2 to -5 if ≥ 1.0, else -6 to -9); σ_1 by Eq. -11 on the short / long buckling span surfaces; F_e,sbs Eq. -14 (r = t/√12), F_e,lbs Eq. -15 (a/b < 0.75) or Eqs. -16/-17 (ν 0.3); F_cr Eqs. -12/-13; R_b = min(F_cr,sbs/σ_1,sbs, F_cr,lbs/σ_1,lbs, 1.0) (Eq. -10); P_r = φ_bcc R_b √[(τ_∥A_∥ + σ_⊥A_⊥)² + (τ_⊥A_⊥ + σ_∥A_∥)²] (Eq. -1). Eq. -17 read as K = 4.6 − 6.4 ln(a/b) + 4.3 [ln(a/b)]² − [ln(a/b)]³ (the powers on the logarithm: the natural-log best-fit curve the commentary describes, which grows large below a/b = 0.75; ln[(a/b)ⁿ] would reduce it to a straight line in ln(a/b)). Neither App. A example uses this branch.
- **Governing provision:** MBE 4th Ed. (2026) 6A.6.12.6.7, 6A.6.12.6.7b (Eqs. 6A.6.12.6.7b-1 to -17, Figs. 6A.6.12.6.7b-1, -2), 6A.6.3 (φ_bcc = 1.00); rating Eq. 6A.4.2.1-1 with R_DL (6A.6.12.6.1) as for every strength check.
- **Check case (MBE App. A, A12.8.2, member M4 at L16, pinned in `tests/engine/gusset-published.test.mjs`):** two plates t 0.75 in, F_y 45 ksi, L_∥ 47.49, L_⊥ 49.81, e_∥ 23.69, e_⊥ 12.26 in, θ 51.1°, short span at the parallel surface L_1 11.91, L_2 12.91, long span a 8.26, b 49.81 in.
  - Corner: d_∥ = 12.26 + 47.49/2 = 36.00, d_⊥ = 23.69 + 49.81/2 = 48.59; ratio 1.31 ≥ 1 → τ_∥ = 45/√(0.658² + 3) = 24.29, σ_∥ = 15.98, τ_⊥ = 19.59, σ_⊥ = 4.94 ksi.
  - Buckling: r = 0.2165; F_e,sbs = 87.12, F_cr,sbs = 36.25, σ_1,sbs = 33.56; a/b = 0.17, F_e,lbs = 465, F_cr,lbs = 43.22, σ_1,lbs = 22.21; R_b = 1.0.
  - Resistance: P_r = 1.00(1.0)√[(865 + 185)² + (732 + 569)²] = 1,671.5 kip per plate (MBE 1,672); C = 3,343 kip.
  - Rating (DC 1,790, LL 442 kip): RF Inventory 0.760 (MBE 0.76), Operating 0.985 (MBE 0.98 with R_DL rounded to 0.94).
  - Before: no corner check; the member rates on Whitmore buckling / partial shear planes. After: `M4-BCC` as above, and `M4-WB` and its automatic partial planes are not rated in LRFR.
- **Second check case (A13.7.2, member M2 at U10):** t 0.50, F_y 51, L_∥ 37.43, L_⊥ 40.00, e_∥ 18.91, e_⊥ 10.82, θ 53.5°, short span at the orthogonal surface, L_1 10.35, L_2 11.06, a 7.41, b 37.43.
  - Ratio 0.99 < 1 → τ_⊥ 29.07, σ_⊥ 8.08, τ_∥ 27.27, σ_∥ 17.46 ksi; F_cr,sbs 33.84, F_cr,lbs 46.94, R_b 1.0.
  - P_r = 1,129.8 kip per plate (MBE 1,130); C 2,260; RF −0.130 / −0.168 (MBE −0.13 / −0.17).
- **How verified:**
  - `node tests/engine/run.mjs gusset` (12 tests, three new).
  - A Node before/after comparison against main: 656 capacities, rating factors, governing checks and warning counts of the default, validation, RIDOT and LRFR+LFR projects are identical.
  - Smokes gusset-mbe4, gusset-report-pdf and list-input (gusset part; its reader drops the GPR-1 additions on both sides, everything else is still compared).
  - Browser: the check card and the report render with no MathJax errors.
  - `node tests/check-syntax.mjs`.
- **Saved data (§5):** additive. Members gain an optional `bcc` object; a file without it opens with the check off, and an older copy of the tool ignores it. The code parameters gain `phiBCC`. No key is changed. **Other copies:** none.
## 2026-12-22 — PR #2124: https://github.com/mlococo88/All-Structural/pull/2124 (claude/gpr-lfr-rivet-1222, LRIV) — LFR rivet shear: a choice of source, Std. Spec. Table 10.56A or the MBE 4th Ed. table, both shown with their rating factors; GLFR Q2, Q4 to Q6 closed; the φ note moved here   [§4: new option; projects saved before: no result change; new projects start on the lower of the two]
- **Problem:** MBE 4th Ed. Table L6B.2.6.1-1 (p. 6-231), the tool's LFR basis since GLFR, gives values for bolts and refers rivets to the LRFR Table 6A.6.12.5.1-1 (p. 6-82: 27 unknown / 32 Grade 1, A141 / 43 ksi Grade 2, φ included, × (1 − 0.25L/50) up to 50 in, × 0.75 above). The general LFR connector table, Table 6B.5.3.1-1 (p. 6-181, note f), gives the same values and factor. The tool used Std. Spec. 17th Ed. Table 10.56A only (30 / 38 ksi; 25 ksi for unknown rivets, the engineer's M6 value; no reduction up to 50 in, × 0.80 above). The MBE value is higher for short joints and **lower** for joints longer than 50(1 − 30/32)/0.25 = 12.5 in (Grade 1), 50(1 − 25/27)/0.25 = 14.8 in (unknown) and 50(1 − 38/43)/0.25 = 23.3 in (Grade 2), up to 50 in (Grade 1 at 50 in: 32 × 0.75 = 24 against 30 ksi).
- **Where and before / after (`Gusset Plate Rating.html`, anchors `LRIV`):**
  - New project field `rivL`: `'std'` | `'mbe'` | `'min'` (constant `RIVL`). `defaults()`: `'min'`. `normalize()`: `if (!P || !(P.rivL in RIVL)) Q.rivL = 'std';`, so a project saved without it keeps the Std. Spec. values.
  - `PARAMS`: new `FvM0L` 27, `FvM1L` 32, `FvM2L` 43 ksi, `R2cL` 0.25. `FAST` r0 to r2: new `keyM`.
  - `fsGroup()` LFR rivet branch. Before: `Rn1 = p[fd.keyF] * Ab`, `RL = Lj > p.LjL ? p.RjL : 1`. After: `S = { phF: p[fd.keyF], RL: Lj > p.LjL + 1e-9 ? p.RjL : 1 }`, `M = { phF: p[fd.keyM], RL: 1 - p.R2cL * Math.min(Math.max(Lj, 0), p.LjL) / p.LjL }`; `'mbe'` takes M, `'min'` the lower φF × R_L, `'std'` S. Returned as `riv`. LRFR and bolts unchanged.
  - `capFS()`: the strength, R_L and reference rows name the source used; `rivC` carries both capacities. `rivCmpHtml()` (after the LFR rating table, Checks tab and Report): both sources with φF, R_L, C and the RF of every LFR rating case, and why there are two.
  - New warning "LFR rivet shear, the MBE table gives less" wherever the MBE capacity is below the one used, with both capacities and RFs.
  - Rating tab: section "LFR rivet shear source" (`sec-rivl`); Method tab, Report basis (`crBasis`) and report inputs state it. The parameter notes that said the MBE 4th Ed. has no LFR value for unknown rivets are corrected (Table 6B.5.3.1-1 gives 27 ksi).
- **Governing provision:** MBE 4th Ed. (2026) L6B.2.6.1, Table L6B.2.6.1-1; 6A.6.12.5.1, Eq. 6A.6.12.5.1-1, Table 6A.6.12.5.1-1; 6B.5.3.1, Table 6B.5.3.1-1 note f. AASHTO Std. Spec. 17th Ed. Table 10.56A.
- **Check case (default project, chord group CH-FS, unknown rivets, 7/8 in):** 48 rivets per plate × 2 plates = 96 planes, A_b = 0.60132 in², L_j = 43 in; ΔF: D = 192.8 + 30.9 = 223.7, HS20 L = 147.8 kip.
  - Std. Spec. (before; saved projects): C = 96(25)(0.60132) = **1443.2 kip**, RF Inventory (1443.2 − 1.3(223.7))/(2.17(147.8)) = **3.59**, Operating 6.00.
  - MBE: R = 1 − 0.25(43)/50 = 0.785, C = 96(27)(0.785)(0.60132) = **1223.5 kip**, RF **2.91** / 4.85. New projects ("lower"): 1223.5 kip.
  - L2-U1, L_j = 15 in: 48(25)(0.60132) = 721.6 kip; 48(27)(0.925)(0.60132) = 720.9 kip.
  - The governing LFR rating of the default project is unchanged (SP3-Y 1.556 / 2.598); of the filler variant, new project: L2-U1-FS 1.118 → 1.116.
- **How verified:** Node comparison main vs branch, 15 projects saved without the field (default, RIDOT, Grade 1, Grade 2, A325, A490 threads included, mixed grades, spliced chord, punched, section loss, fillers, entered values, slip, long joints, validation model): 2,136 capacities, rating factors and governing checks, 0 different. `node tests/engine/run.mjs gusset-published` (two new tests: nine grade / length cases by hand for each source; saved and new projects, warning, RF). `tests/smoke/gusset-mbe4.mjs` (its M6 pins now set `rivL: 'std'`, as a saved project; one new check), `gusset-report-pdf.mjs`. `tests/smoke/list-input.mjs` (gusset part, against the recorded base): run as a saved project (`rivL: 'std'`); the new fields and the changed wording are taken out on both sides, every result, capacity and rating factor is compared and identical.
- **Saved data (§5):** additive field `rivL`; no key or format change; an older copy ignores it.
- **Decisions closed (pending log, GLFR questions):**
  - Q2, A307 bolts: no grade added (engineer, 2026-12-13); "Not included" list says so.
  - Q4, Whitmore net fracture in LFR (φ_u 0.80; not in L6B.2.6.5): kept, conservative; stated in the check's reference, the parameter note and the report.
  - Q5, R_p in LFR shear fracture (Eq. L6B.2.6.3-2 has none): kept, conservative (0.90 for punched holes, 1.00 otherwise); now stated in the check.
  - Q6, LFR chord splice net section with its own e_p, the 0.85A_g limit and U: kept; now stated in the check. Looked at on the default joint spliced (no splice plates, web plates, flange plates; limit on and off): the net-section e_p is the larger each time and gives a resistance 4 to 8 % below the one with the gross e.
  - Still open: Q3 (0.58 / 0.85) and the Eq. 6A.6.12.6.7b-17 reading, held by the engineer.
- **φ note (information, moved from the pending log; claims re-checked 2026-12-22 against the MBE 4th Ed. pp. 6-25, 6-65, 6-81 and LRFD 10th Ed. 6.5.4.2):** MBE 6A.6.3 gives for gusset plates φ_cg 0.95, φ_bcc 1.00, φ_cs 0.85, φ_vy 1.00, φ_bs 1.00, φ_vu 0.80, φ_u 0.80, φ_y 0.95, A325 / A490 bolts in shear 0.80, A307 0.75, bearing 0.80; rivets in shear 0.80 (6A.6.12.5.1); system factor 0.90 (6A.4.2.4). The tool's defaults equal every one it uses. From the 3rd to the 4th Ed.: φ_c 0.90 → 0.95 (adopted in #1353), φ_bs → 1.00 (the 3rd Ed. value was never confirmed; the tool used LRFD's 0.80), φ_vy and φ_cs unchanged (3rd Ed. values as recorded in this log; no 3rd Ed. copy to re-check). The basic corner check the note called "not in the tool" was added by GPR-1. RIDOT keeps LRFD 10th Ed. 6.5.4.2: 0.75 / 0.80 / 0.65 / 0.80 (all four confirmed on pp. 6-41, 6-42).
- **Pending log also cleared of two finished items:** the Save PDF workarounds (done by GPR-2, 2026-12-13) and the pop-out note (done by OPOP, 2026-12-13).
- **Display fix in the "Not included" list:** it still called bolt slip an advisory check; it has been a rating check since G4C.
- **Other copies:** none.


## 2026-12-22 — PCLN: pending-log clean-up   [docs only; no tool code, result or saved data changes]
- **Why:** notes closed on 2026-12-13 had come back into `pending/Gusset Plate Rating.md` when a merge script kept both sides of the pending-log conflicts. Each was checked against the code and this log, and the ones that are done were deleted. Details that were only in the deleted notes are kept here.
- **Closed:** Save PDF workarounds (GPR-2, #2054), Service II slip question (GPR-3, engineer 2026-12-13: keep the article reading), output pop-out windows (OPOP, #2062), the MBE 3rd / 4th Ed. resistance-factor note, and question 2 of the LFR item (A307 bolts; engineer 2026-12-13: not added). The verification note is reworded to what is left.
- **MBE resistance factors for main truss member gusset plates (from the deleted note):** MBE 4th Ed. (2026) 6A.6.3 (p. 6-65): compression φ_cg 0.95, basic corner check φ_bcc 1.00, chord splices φ_cs 0.85, shear yielding φ_vy 1.00, block shear rupture φ_bs 1.00, shear fracture φ_vu 0.80, net section fracture φ_u 0.80, gross yielding φ_y 0.95, A325 / A490 bolts in shear φ_s 0.80, A307 bolts in shear 0.75, bearing φ_bb 0.80; rivets in shear φ_s 0.80 (6A.6.12.5.1, p. 6-81); system factor 0.90 for riveted and bolted gusset plates (6A.4.2.4, p. 6-25). The tool's AASHTO defaults equal every one it uses (φ_c 0.95 and φ_bs 1.00 since #1353). From the 3rd to the 4th Ed.: φ_c 0.90 → 0.95; block shear: the tool had 0.80 (LRFD 10th Ed. 6.5.4.2) until #1353, the 3rd Ed. value is not confirmed; new in the 4th Ed.: the basic corner check (built, GPR-1) and A307 bolts (not added). RIDOT keeps the LRFD 10th Ed. 6.5.4.2 design values by its 4.2.1 rule (φ_c 0.75, φ_vy 0.80, φ_cs 0.65, φ_bs 0.80).

## 2026-12-23 — OPOP3: pop-out window shows its own tab only   [DISPLAY ONLY; no computed value, key or saved-data format changed]
- **Request:** engineer 2026-12-23, first for the abutment calculator ("I just want to see that tab"), then "Yes, fix both gaps and the other pop-out windows".
- **Where:** `Gusset Plate Rating.html`, the start-up lines with the anchor `SharedPopout.init(`.
- **Before:**
     ```
     SharedPopout.init({ tool: 'Gusset Plate Rating', keys: [KEY_AS], hide: '#side,#modbar,header .hdr-group', banner: { before: $('#app') }, scroll: '.tab-panels' }); }
     ```
- **After:**
     ```
     SharedPopout.init({ tool: 'Gusset Plate Rating', keys: [KEY_AS], hide: 'body>header,#gpDashCol,#status-bar,#side,#modbar', banner: { before: $('#app') }, scroll: '.tab-panels' }); }
     ```
- **Behaviour:** the window of an output tab shows that tab alone, over the full width, under the "Results window (read only)" line. Hidden besides the inputs: the page header, the rating summary column (#gpDashCol), the status bar (#status-bar). The tab bar is hidden by `shared/popout.js`; a link that shows another tab opens it in the same window with "← Back to <its tab>" in that line (fixlog/shared-popout.md, OPOP3). The main window is unchanged.
- **Governing provision:** none (display only).
- **Check case:** `node tests/smoke/gusset-popout.mjs`: nothing visible beside the tab, no tab bar, the tab at least 90 % of the window's width; another tab opens with the Back button in view, Back returns to the tab at the scroll it had; 0 storage writes, follows the main window; 0 console errors. On the code before, it fails ("hidden in the window").
- **How verified:** the smoke above; every output tab opened in its window and its content compared with the same tab of the main window; `node tests/check-syntax.mjs`.
- **Other copies:** none (the shared file: fixlog/shared-popout.md).

## 2026-12-24 — PR: claude/charming-planck-jj3itd (GPFEA PR 2) — finite element analysis of the gusset plates as an option (MBE 4th Ed. 6A.6.12.6.11, L6B.2.6.8)   [CALC with the option on; off by default: nothing changes until it is turned on]
- **Why (engineer, 2026-12-24):** "I want to make a fea analysis option for the gusset plate. We already did this for the base plate so you can see that as an example."
- **Where:** `Gusset Plate Rating.html`, every place marked `GPFEA`. Engine: block "GPFEA" before `compute` (`feaOn`, `feaMember`, `feaJobs`, `feaRate`), in `compute` before `checks.forEach(c => { c.rf = …` (the check `FEA`), `rfOne`, parameters φ_FE (LRFR, LFR) and ε_lim. Page: block "GPFEA" before "advisory checks" (`feaLook`, `feaTick`, `feaStart`, `feaTable`, `feaWorked`, `feaSvg`, `feaCurve`, `feaShot`, `feaAssume`, `renderFea`, `feaReport`), `paneFea()`. Solver: `shared/gusset-fea.js` with `shared/plate-fea.js` (`fixlog/shared-gusset-fea.md`).
- **Input:** Rating input → Finite element analysis: on / off; use (additional check, or in place of the hand checks of the plates); mesh; clear distance between the plates; first bow; A, I in and out of plane and length of every member (blank = estimated).
- **Output:** tab FEA (rating table with the hand rating factor beside it, worked equations, contour plots, load against movement, 3D picture, members, model, assumptions), check `FEA` on the Checks tab, report section "Finite element analysis: model and plots", Method section.
- **Saved data (§5):** two new optional objects, `P.fea = { on, use, mesh, gap, imp }` and `members[i].fea = { A, Ii, Io, L }`, written only when the engineer uses them, and `P.ui.fea` for the plot choices. Absent = off. Results are never saved. An older copy of the tool ignores them and rates by the hand checks.

### Method
- One analysis for each rating method and live load column: factored dead load / φ_t, then factored live load / φ_t in proportion until the plates fail, with φ_t = φ_FE · max(φ_c φ_s, 0.85) · R_DL (LFR: φ_FE only). The live load factor reached, λ, is the rating factor for the largest γ_LL (A_2) of the column; the others follow by γ.
- **Same as the rating equation** (derivation): at failure P_n = (D + λ L)/φ_t for the reference member, D and L factored. C = φ_FE φ_c φ_s R_DL P_n = D + λL, so RF = (C − D)/L = λ. The check is worked in this form.
- **Failure under the dead load** at the share f < 1: P_n = f D/φ_t, RF = (f D − D)/L < 0. No failure up to 10 times the live load: RF is given as "≥".
- **Reference member** (its force at failure is the P_n shown): the web member with the largest factored compression among those whose live load is compression too; without one, the largest tension; then any web member with live load; then a chord. Where its force at failure would act against its live load, the web member with the largest force in the sense of its live load is shown. RF does not depend on the choice.
- **R_DL** (6A.6.12.6.1): one factor for the analysis, the lowest of all members whose force goes through the plates (web members, and the chords of a chord cut at the joint), in tension or compression, with at least 10 % of the largest of these forces. A member without live load counts with 0.90 (DL/LL is infinite). MBE Examples A12 to A14 use the factor of the compression diagonal.
- **First bow** (C6A.6.12.6.11): the least of the longest free edge / 150, 0.1 L_mid and t, at least 1/16 in. Every web member that is in compression anywhere between the factored dead load and 10 times the live load gets it (and the small elements), all to one side; also to the other side where the plates of the two faces differ; also the member with the largest compression against the others where another one has more than 25 % of it (at the factored or at 10 times the live load). The lowest result counts. A chord gets no first bow: it is held where the bow would start.
- **Estimated members:** A = largest unfactored force / 20 ksi, at least 0.5 in × depth; radii of gyration by section type; length 40 ft; I not less than 2 P_m (KL)²/(π²E), so that an estimated member does not buckle by itself: P_m = strength of the fasteners of a web member in the model, K = 0.7; for a chord its largest compression up to 10 times the live load (one that ends at the joint: not more than its fasteners and the splice plates carry), K = 1.0. Default joint: I three times / half as large changes P_n by +0.1 / −1.2 %. Warning where a member with an entered I is above 0.75 (chord 0.95) of its own elastic buckling load at the end.
  - By hand, L2-U2 of the default joint: A = 101/20 = 5.05 in²; 10 fasteners in each of two plates, 20.14 kip each: P_m = 402.9 kip; I ≥ 2(402.9)(0.7 × 480)²/(π² × 29,000) = 317.8 in⁴ (from size and force alone 32 in⁴ in the plane, whose buckling load of 81 kip ended the analysis of the joint with all forces reversed at RF 0.12; now 1.04).
- **In place of the hand checks ("lieu"):** shear yielding, Whitmore yielding and buckling, basic corner check and chord splice yielding are shown, not rated. **Always rated by hand:** fasteners, bearing, block shear, every net section fracture (the analysis has no holes), slip, and the compression checks of a chord cut at the joint (Whitmore buckling and basic corner of the chord, splice compression), because the plates between the chord ends have no first bow in the model (without one the analysis gave up to 1.8 times the hand value); a warning says so where such a chord is in compression. Without live load there is no analysis and nothing is set aside.
- **Mesh check:** the governing analysis again with elements 1.4 times as large; warning above 3 % change of P_n or 5 % of RF (of 0.5 at least), and where the mesh check has no result. The coarse mesh always gives a warning (preview).
- **Lower limits:** where the fasteners fail before the plates (deformation of 0.34 in), where the analysis did not finish or where nothing fails up to 10 times the live load, RF is shown with "≥"; the first two also give a warning. It stays in the choice of the governing check.
- **Never silent:** without a result for the current inputs every rating case is "incomplete", the Summary, tab and report say so, and there is no rating factor from the check.
### Governing provisions
- AASHTO MBE 4th Ed. (2026) 6A.6.12.6.11 and C6A.6.12.6.11 (0.90, model, first bow), 6A.6.12.6.1 (R_DL), 6A.4.2.1 (rating equation), 6A.4.2.4 (φ_c φ_s ≥ 0.85), L6B.2.6.8 (LFR; no factor given: 0.90 kept, conservative), Appendix A, Examples A12 to A14. Read in the references folder.
- 4 % plastic strain at mid-thickness: NCHRP 12-84 practice, not in the MBE; labelled so in the tool and editable.
### Check case (default joint, two 1/2 in A36 plates, LRFR, HL-93; reference member L2-U1: DC −150, DW −24, LL −150 kip)
| | before / option off | on, normal mesh |
|---|---|---|
| Governing plate check, RF Inventory / Operating | 1.25 / 1.62 (by hand) | **1.14 / 1.47** (FEA) |
| LFR, HS20, Inventory / Operating | 1.56 / 2.60 | **1.44 / 2.40** |
- **By hand:** (|DC| + |DW|)/|LL| = 174/150 = 1.16: R_DL = 1 − 0.1(1.16 − 1)/5 = 0.9968; φ_t = 0.90 × 0.90 × 0.9968 = 0.8074. D = 1.25(150) + 1.50(24) = 223.5 kip; L = 1.75(150) = 262.5 kip. Failure at λ = 1.138: P_n = (223.5 + 1.138 × 262.5)/0.8074 = 646.8 kip. C = 0.8074 × 646.8 = 522.2 kip; RF = (522.2 − 223.5)/262.5 = 1.138; Operating 1.138 × 1.75/1.35 = 1.475.
- **Option off:** the engine gives the same results as origin/main for 71 joints by both methods; page, report and saved data the same (smoke tests `list-input`, `project-library`, `gusset-fea`).
### How verified
- `tests/engine/gusset-fea-rating.test.mjs` (28 tests: job, rating equation, reference member, R_DL, first bows, estimated members, dead load failure, cap, replaced checks, warnings, wrong entries, one run with the solver), `tests/smoke/gusset-fea.mjs` (page, plots, report, results window, 14 live load columns, no workers). Solver: see its fix log.
- MBE Appendix A through the page's own input (coarse mesh, estimated members): A12 3,777 kip (published 3,773), RF 0.81 (0.82); A13 2,289 kip (2,390), RF −0.29 (−0.22).
- Review before the merge (rating math, page, 75 other joints), confirmed findings fixed in this PR: R_DL from tension members too; chord compression checks kept; members that come into compression later get a bow; estimated members made stiff enough; wrong entries stop the rating; results kept for any number of load columns; labels do not start a new run; missing mesh check and coarse mesh give a warning.
- `tests/smoke/list-input.mjs` and `project-library.mjs` leave out the new parameters, tab and Method section when they compare with origin/main.
### Open items
- Pending log: local loss zones in the input (the solver has them), edge stiffeners, export to OpenSees.

## 2026-12-24 — PR: claude/charming-planck-jj3itd (GPFEA-CMP) — FEA tab and report: strength of the analysis beside the hand checks   [display only; no rating value changes]
- **Why (engineer, 2026-12-24):** "Shouldn't the fea results typically result in higher rating than the hand calcutions", then "yes, add the table to the FEA tab and report". The analysis can rate lower than a hand check although its nominal strength is higher, because MBE 4th Ed. 6A.6.12.6.11 puts 0.90 on it and 6A.6.3 gives 1.00 for shear yielding and 0.95 for Whitmore buckling. The tool showed only the two rating factors.
- **Where:** `Gusset Plate Rating.html`, places marked `GPFEA-CMP`. Engine: new `feaCompare(R, q)` after `feaRate`, exported as `GPR.feaCompare`. Page: new `feaCmp(q, rep)` after `feaWorked`; card `fea-cmp` in `renderFea` (before "Deformed plates at failure"); subsection "… strength compared with the hand checks" for every load case in `feaReport` (after "Mesh check"); one line in the Method section; CSS `.fea-cmp`, `.fea-id`; the change handler of `[data-fea]` sets the equations of the card (`typeset($('#fea-cmp'))`).
- **Before / after:** nothing there before. Every value of the rating, the other tabs and the saved data are the same.

### Method
- One row for the analysis and one for every hand check it can stand in for (shear yielding, Whitmore yielding and buckling, basic corner check, chord splice yielding: `feaRepl`), lowest rating factor first, a check that could not be computed before them with its reason.
- **Common measure:** the force of the reference member of the analysis, as MBE 4th Ed. Tables A12.10-1, A13.11-1 and A14.10-1 report them. With D and L = factored dead and live load of that member, k = φ_cφ_s R_DL of the check (LFR: 1) and φ its resistance factor:
  - φ_tP_n = D + RF·L (all member forces grow together, as in the analysis); a check that fails under the dead load (RF < 0): φ_tP_n = (C/D_c)·D, C its factored resistance, D_c its factored dead load, because the analysis puts the dead load on first (Table A13.11-1 keeps D + RF·L there; for a check on the reference member itself the two are the same). Positive in the sense of the live load of the reference member;
  - P_n = φ_tP_n/(φ k). Demands are linear in the loads, so the check is then at its nominal resistance R_n. Approximate for a check on several members (horizontal or user plane, splice) where dead and live load oppose each other in some of them only: the check takes the load factors of its summed dead load, the analysis those of each member (noted in the tool in that case).
  - LFR Whitmore buckling: φ_cg = 1.00 (L6B.2.6.4), so the 0.85 (`phiCL`) of the strength equation is in R_n (0.85 × 793.7 = 674.6 kip on the default joint), not in φ. For the analysis the two formulas give back its own P_n.
- Shown: R_n (own section), P_n, φ, φ_t = φ k, φ_tP_n, the ratios analysis / check of P_n and φ_tP_n, and the rating factors. One hand check (the lowest) is worked as an equation; the others follow the same way.
### Governing provisions
- AASHTO MBE 4th Ed. (2026) 6A.6.3 (φ of the hand checks), 6A.6.12.6.11 and C6A.6.12.6.11 (0.90 and what it covers), C6A.6.12.6.6 and C6A.6.12.6.7 (the hand checks are fits with scatter), L6B.2.6, L6B.2.6.4 and L6B.2.6.8 (LFR), 6A.4.2.1 and 6B.4.1 (rating equation).
### Check case (default joint, two 1/2 in A36 plates, LRFR, HL-93; reference member L2-U1: D = 223.5, L = 262.5 kip; k = 0.90 × 0.9968 = 0.8971)
- SP3-Y, shear yielding along the chord: R_n = 0.58(36)(0.88)(21.5 × 1.0) = 395.0 kip, φ 1.00. L2-U1 is at 50° to the plane: P_n = 395.0/cos 50° = **614.6 kip**; φ_tP_n = 1.00(0.8971)(614.6) = **551.4 kip**. From its rating factor: 223.5 + 1.249(262.5) = 551.4 kip. Same.
- L2-U1-WB, Whitmore buckling: acts on L2-U1 itself, so P_n = R_n = **730.8 kip**; φ_tP_n = 0.95(0.8971)(730.8) = 622.9 kip.
- LFR, HS20: L2-U1-WB: R_n = 674.6 kip, φ 1.00, P_n = φP_n = 674.6 kip = 1.3(174) + 1.797(249.5).
- Analysis, normal mesh: P_n = 646.7 kip, φ_tP_n = 0.90(0.8971)(646.7) = 522.1 kip. Against SP3-Y: 646.7/614.6 = 1.05 nominal, 522.1/551.4 = 0.95 factored; RF 1.14 against 1.25.
### How verified
- `tests/engine/gusset-fea-rating.test.mjs` (30 tests, 2 new: the hand values above, LRFR and LFR; dead load failure with and without a member to rate, dead load of the other sense, in place of the hand checks, a check that cannot be computed, no result), `tests/smoke/gusset-fea.mjs` (card, table inside the card at 1500 and 1280 px, the other load case, report section with its links to the checks, dead load failure without a rating factor).
### Before / after of the lines that existed
- `GPR` export list: `feaOn, feaRepl, feaMesh:` → `feaOn, feaRepl, feaCompare, feaMesh:`.
- Change handler of `[data-fea]`: `renderFea(); applyCollapse(); autosave();` → `renderFea(); applyCollapse(); typeset($('#fea-cmp')); autosave();`.
- `feaWorked`, LFR row φ_FE: "(L6B.2.6.8 gives none; the LRFR value is used, conservative)" is now written only while `phiFEL` is 0.90, otherwise "(L6B.2.6.8 gives none; entered on the Code parameters tab)"; the same in `feaAssume` ("What it stands for").
- `feaReport`: the headings of the sections of a load case take the plain name (`sec(`${q.name}: …`)`, was `esc(q.name)`): `H2` escapes it already, so a load name with & or < was shown as `&amp;`, `&lt;`.
- **FEA tab and report stopped with an error** (found in the review of this entry; there since GPFEA PR 2): plates that fail under the factored dead load, with no member that has dead and live load of the same sense. `feaRate` returned before it set `q.d`, `q.P`, `q.bound` and `q.sway`, which the plots need ("Cannot read properties of undefined (reading 'w')"). Before: `q.err = `the plates fail at … to give a rating factor`; return; } }`, then `q.d = q.LL[i] > 0 ? 1 : -1;`. After: no `return`, and `q.d = (q.err ? q.Dt[i] : q.LL[i]) > 0 ? 1 : -1;`. The check still cannot be computed and says why, as before; the plots now show the failure. Example: default joint, 1/4 in plates, all live loads with the sign reversed.
- New code, to be copied from the commit of this entry: `feaCompare`, `feaCmp`, the card in `renderFea`, the subsections in `feaReport`, the bullet "Strength compared with the hand checks" of the Method section, CSS `.fea-cmp`.
- No rating value changes: `compute` of this version against main, 83 joints × LRFR, LRFR + LFR × AASHTO, RIDOT × option off, on, in place of the hand checks (made-up results of the analysis): 972 results with 26,770 rating factors, all the same.
### Open items
- None new. If the engineer settles the 0.58 / 0.85 question of L6B.2.6.4 (pending log), R_n here follows `phiCL`.

## 2026-12-29 — PR: claude/fraction-input — number fields take fractions (FRAC)   [data entry]
- **Before:** Chrome and Edge drop "/" and a space typed in a number field, without a message: 3/4 was read as 34, 1/8 as 18, 1 3/4 as 134.
- **After:** 3/4, 1 3/4, 1-3/4 and -1/2 are read as 0.75, 1.75, 1.75 and -0.5; the field shows the decimal once it is left. Decimals are entered as before.
- **To re-apply:** `<script src="shared/fraction-input.js"></script>` in the head, before the tool's own scripts (right after `shared/popout.js` where the page loads it).
- The dimension and override boxes (`data-t="dim"`, `"ovr"`) read a fraction themselves (`GPR.num`) and keep it as typed; they are left as they are: `<script>SharedFraction.fields({ not: '[data-t="dim"], [data-t="ovr"]' });</script>` on the next line.
- No formula, factor, unit or saved format changed (governing provision: none, data entry). **Check:** type `1 3/4` in a dimension field and press Tab: it shows 1.75. Tests: `tests/smoke/fraction-entry.mjs`, `tests/engine/shared-fraction-input.test.mjs`. The script itself: `fixlog/shared-fraction-input.md`.
