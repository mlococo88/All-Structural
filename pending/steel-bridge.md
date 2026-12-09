# Pending: Steel Bridge Design

Open items, decisions for the engineer and notes from other chats for `apps/steel-bridge/`. Rules and format: [README.md](README.md).

## Open (2026-12-03)

None. SBPUB-1 was decided and built 2026-12-08 (SBLTB, #1942; below).

## Audit list (moved from PENDING.md §1a, 2026-12-03)

Checked against the code on 2026-12-02. Items found done or only about the archived single-file app were closed (the comparison table, docs/steel-bridge-comparison.md, marks them). Each question names where it is detailed. **Q** = a question that can change computed results; **S** = a sign-off of something already built and stated in the tool (no result change expected).

**Calculation questions (Q)**
- Known limit (engineer 2026-12-03: build when a project needs it): noncomposite girder in reverse curvature, LTB of both flanges (6.10.8.2.3 / A6.3.3) not built (C-26 / O13).

**Decided 2026-12-08 (engineer):** SBLTB (SBPUB-1), F_yr of lateral-torsional buckling, AASHTO LRFD 10th Ed.: (1) 6.10.8 LTB uses F_yr = 0.5F_yc (Art. 6.10.8.2.3a, Eqs. 6.10.8.2.3a-2 and -5) in the inelastic equation and in L_r, for every caller (Flexure, deck placement, overhang, the rolled W diaphragm); 6.10.8 FLB keeps max(min(0.7F_yc, F_yw), 0.5F_yc) (Art. 6.10.8.2.2); (2) App. A6 LTB uses F_yr = 0.5F_yc for welded and 0.7F_yc for rolled sections (Art. A6.3.3.1, Eqs. A6.3.3.1-2 and -5) in M_nc,LTB and L_r; A6 FLB keeps its F_yr (Art. A6.3.2); (3) App. A6 FLB k_c = 0.76 for rolled shapes, Eq. A6.3.2-6 only for built-up sections (rolled = on a rolled-shape segment). Built: fixlog/steel-bridge.md 2026-12-08 SBLTB. Follow-up answers (engineer, 2026-12-08): the overhang OH2 LTB takes F_yr = 0.5F_yc too (kept as built); at a joint between a rolled-shape segment and a built-up segment, the built-up values (A6 k_c, LTB F_yr) govern (SBLTB2, fixlog).

**Decided 2026-12-08 (engineer):** HYB-1, hybrid girders: (a) the web yield strength used in every calculation is min(F_yw, 1.20 F_y of the lower-strength flange), with a warning where the cap applies (AASHTO LRFD 10th Ed. Art. 6.10.1.3); (b) the Art. 6.10.1.3 minimum web yield strength now enters the verdict, the Summary and the Executive summary (N.G. when it fails). Built: fixlog/steel-bridge.md 2026-12-08 HYB-1. The minimum-web requirement and the App. A6 condition F_yw ≤ 70 ksi use the web grade as specified (stated in the tool).

**Decided 2026-12-05 (engineer):** LLDF spacing stays per girder (interior: average of the two adjacent bays; exterior: the adjacent bay), as built; lldf.html is to change back to this (note in pending/lldf.md).

**Decided 2026-12-03 (engineer):** construction R_h keeps the computed value (6.10.1.10.1) at deck placement (fixlog SBDEC6); diaphragm fatigue (GD9) a note in the tool, not checked (SBDEC6); the rating options MBV-1, LPR 1, 2, 5, 6, 8 and MBV 1, 3, 5–8 stay options the user sets, with the current defaults (SBDEC6). The other audit questions were accepted as built or built (fixlog SBAPPR4, which lists them; the tensile portion #1368 kept as built at the engineer's request to use judgement). Also: MassDOT mountable sidewalk takes the two live-load cases (GD16, fixlog MCURB); MassDOT "two adjacent beams" negative share set to 0 (GD14, fixlog GD14); accepted as built (fixlog SBAPPR5): RCURB m on LL+IM only, GD15, GD17, GD20, the skew f_ℓ items #1642 (2), (3), (5)–(9), N3, N4 (2) and (4), BEFF (1), (2), (4), SBALLOW2, LGA mapping D1–D9 (#1643, also SBAPPR4).

**Decided 2026-12-02 (engineer):** every sign-off of the audit (no result change) approved as a group, listed in fixlog/steel-bridge.md SBAPPR3; LLDF section stays at mid-span (C-10 closed); CP2 at stiffener / connection-plate weld toes stays with the Fatigue tab's Cp-stiff detail, the Shear tab notes it (C-30 closed).

**Larger work (offered; engineer 2026-12-03: none requested now except "both LL deflection cases shown", built in #1830)**
- Ports from the old app: framing checks X1–X4 and owner skew warnings (F-4); flange-stress plots (F-2); jacking / seismic reaction columns (F-3, needs a §4 callout and the load basis).
- Auto design: diaphragm shapes (F-5); per-bay stiffener design (F-6); steel grade as a design variable (needs prices per grade, GD66 (e)).
- MassDOT exterior sidewalk beam Case I / II (3.5.3.11; DF6 warning today, GD63 (c)).
- Paper-space DXF layouts (F-12; needs an R2000+ writer in shared/dxf.js): still wanted?
- Design-basis manual as a report appendix (F-11).
- Rating: fixed 30 ft headway and the NRL vehicle (shared/moving-load.js, shared/vehicles.js); deck Extreme Event II overhang (A13.4) and minimum reinforcement 5.6.3.3.
- Blocked on documents (§2): RIDOT / CTDOT / MassDOT standard details (GD38 (e)).

## From the archived ST-Girder / GirderDetail apps (moved from PENDING.md)

- **ST-Girder:** RIDOT 6d minimum pitch not in the ownerRules hand-off; GirderDetail's example 7/8 × 4 in. studs fail h/d ≥ 5.0.
- **GirderDetail:** the Bearing stiffeners module has no flange grade / continuity input for the hybrid rule (note only).

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-03, from the ps-bridge chat (PSFIL): PS Bridge's section fills (`apps/ps-bridge/ui/fills.js`) adapt this app's SFIL stipple (`engine/drawings.js` `stipple`, `inPoly`, `hsh`) and add holes (girder voids) and band SOLIDs. Move both to one shared file later (CLAUDE.md §3); until then a change to the stipple here should be copied there.
- 2026-12-08, from the steel-bridge chat (engineer's request, all apps): **Verification against published worked examples** (SBPUB, 2026-12-08: compared from the local PDF; test `tests/engine/sb-published.test.mjs`).
  - Compared: FHWA-NHI-15-058, *LRFD for Highway Bridge Superstructures - Design Examples* (Aug. 2015, AASHTO LRFD 7th Ed. + 2015 interims), steel example, Design Step 3 (pp. 3-3 to 3-70): the 2015 update of NHI-04-041. Interior girder, positive section at 0.4L and the pier section.
  - Matched (to the example's rounding): every section property of Tables 3-4 and 3-5 (steel, 3n, n, steel + bars); positive M_p (7535.4 exact vs 7538 kip-ft from rounded arms), Y-bar, D_cp = 0, M_AD, M_y (4677 kip-ft), M_n = 1.3R_hM_y = 6080 kip-ft, ductility 0.42D_t; Strength I and Service II flange stresses at both sections; pier PNA, D_c = 30.39 in, R_b = 1.0, λ_f, λ_pf, r_t, F_nc = 50 ksi with the example's C_b = 1.294, f_bu = 48.67 ksi; V_n unstiffened 305.6 and stiffened (d_o = 120 in) 515.8 kip; K_g of the regions and the interior-girder distribution factors (0.472 / 0.696 / 0.750 / 0.935); Category C' fatigue: Fatigue I, (ΔF)_n = 12.0 ksi.
  - Differences explained (pinned with the reason): edition (L_p factor 1.0 → 1.1; C_b equation; fatigue γ 1.50/0.75 → 1.75/0.80, so the C' ADTT threshold 745 → 974 and the Fatigue I range 11.24 → 13.11 ksi); assumption (D_t of M_n counts the haunch, 66.375 vs 63.625 in, same M_n here); the example's L_r = 23.98 ft is close to π r_t √(E/F_yc), not √(E/F_yr).
  - Still open: the FHWA Steel Bridge Design Handbook Design Example 2A (FHWA-IF-12-052, 5th Ed.) is App. A6 / moment redistribution at the pier, which this app does not have; not compared. SBPUB-1 (the LTB F_yr) decided 2026-12-08 and built (SBLTB, Audit list above).
- 2026-12-08, from a Revit/Dynamo chat (engineer's request): **Export to Revit with true 3D girder geometry (planned feature, not started).** The engineer wants this app to export a fully detailed steel superstructure to Revit 2025, with each girder at its true elevations, which differ at the two ends, follow the grade and vertical curve, and step across the deck's cross slope. Today the app models every girder at one elevation. No computed design result changes; geometry and export only. One step per PR; confirm scope with the engineer before each step (larger work).
  - **How the Revit side works (proven end to end on a single-span, 30° skew DOT sample bridge, Dec 2026; 0 failures):** there is no plug-in and no live link; work PCs block both. The app downloads one JSON **model file** of exact closed solids, and one generic **builder** (a Dynamo graph with an embedded CPython3 script, Revit 2025) reads it and builds the elements.
    - Concrete becomes Structural Foundation families, from tessellated solids.
    - Steel becomes DirectShapes (Structural Framing / Structural Connections), or families later.
    - Rebar is hosted Rebar.
    - Every element is tagged by Comments `<tag> | <id> | <name>`, so a re-run replaces its own output.
    - Reference implementation and its LESSONS.md / HANDOFF.md: repo `mlococo88/Temp_App_ouputs`, folder `Stewartstown_16312_Dynamo/` (`src/geom.js` geometry helpers, `build_bridge.py` builder, `tools/check_mesh.py` pre-flight). **Read LESSONS.md first.**
    - Next step (engineer, 2026-12-08): make the builder generic (a project header: tag, level, datum elevation, units) and keep it as a **shared toolkit** for many apps. Its home (this repo vs. `structural-projects`) is not chosen yet. Per CLAUDE.md §3 the browser half would be one shared file (e.g. `shared/revit-export.js`, global `window.SharedRevitExport`) holding the geometry helpers, the mesh checks and the download. Ask before creating it.
  - **Geometry source: Bridge Geometry, not new inputs here.** `Bridge Geometry.html` already has the alignment, PVI profile with vertical curves, crown / superelevation (incl. the transition table, BGX6), the construction reference line, girder layout per-span chords, HMA, and deck and beam-seat elevations. Proposed: a new hand-off channel, e.g. `bridgeSuite.v1.deckGeometry` (schema `bridge-deck-geometry`), from Bridge Geometry to this app. It would carry, for each girder line, stations along the line (at least every support, splice, section change and every ~5 ft) with x, y (ft, a common local frame plus the State Plane origin and rotation), top of deck elevation, cross slope at the girder, deck thickness and haunch. That is a cross-tool connection: HANDOFF.md new section, both tools in one PR (CLAUDE.md §7), click-only Load with the usual source record and stale banner, saved-data rules §5 (new optional project field only). A note pointing here is in pending/Bridge Geometry.md.
  - **Top of steel (TOS) per girder.** At every station: TOS = top of deck − slab thickness (`deck.ts`, or the deck tab's actual value) − haunch at that point. The haunch comes from the design haunch over the bearings and the camber (below), so state which.
  - **Two states, user toggle on the export:**
    - (a) *Final*: steel under full dead load, TOS = the line above. This is for coordination and clash checks.
    - (b) *As fabricated / no load*: (a) plus the camber ordinates the app already computes (DC1, DC2, DW deflections reversed, plus the vertical-curve and grade ordinates). This is for detailing review.

    State in the tool and the report which state the export is in, and the camber basis (CLAUDE.md §6).
  - **Girder solid, exactly.**
    - **Webs plumb**, never rotated to the cross slope. The cross slope is taken by the haunch; flanges are level across their width (the usual practice; make it a stated assumption, with a question to the engineer whether a sloped-flange option is wanted).
    - Build each girder as a **loft of its I-section** placed at the stations along its 3D TOS line (the plan chord per span from Bridge Geometry). Use the real plate sizes of each field section, flange width and thickness changes at their transition points with the 2.5:1 taper (or the app's detail) as extra sections, and the web depth constant to the top of the web.
    - Girder ends: cut on the bearing line skew (end plate / end distance as detailed).
  - **Everything attached, placed in the girder's own 3D frame (station, offset, elevation):**
    - Bearing stiffeners, intermediate stiffeners and connection plates: the stiffener module's sizes and spacing, clipped corners, plumb.
    - Field splices: flange and web splice plates, fills and **every bolt** (bolt pattern from `engine/splices.js` / `splplace.js`).
    - Shear studs: rows and pitch from `engine/studs.js`.
    - Cross frames / diaphragms (`engine/crossframes.js`, `framing.js`): working points on the two adjacent girders at their own elevations, so the members come out sloped as built; gussets, angles / channels / W shapes as designed.
    - Bearings and sole plates: sole plate **bevelled to the girder's end slope**. Each bearing sits on its own seat elevation (Bridge Geometry's beam-seat elevations; flag a difference against TOS − girder depth − bearing height − sole plate beyond a tolerance).
    - Optional: deck slab, haunches (varying, as computed) and barriers, as concrete, so the export shows the whole superstructure.
  - **Parameters on each element** (so Revit can schedule): piece mark, plate size, grade, weight, girder / field section, and for bolts the size, grade and count. The Revit builder writes them from a `params` map per component (extend the model-file format; keep the version number).
  - **Performance:** thousands of bolts and studs. Export one solid per bolt / stud type plus its placements (insert points and direction). The builder makes one and copies it (`ElementTransformUtils.CopyElement`), the method that fixed Revit's random refusals of identical rebar. Don't export a separate mesh per bolt.
  - **Must-follow lessons from the trial (details in LESSONS.md):**
    - Every solid closed and outward-wound, with no sliver triangles (best-ear clipping; "ladder" caps on long strips) and no self-crossing outlines. At acute skew corners an inside offset overshoots its miter: trim the loop.
    - Coordinates exported to 1e-6 ft (1e-4 rounding warped flat faces). The JSON is ASCII-only.
    - Run a mesh check (closure, slivers, warp, 3D self-intersection) in the app before the download is allowed.
    - In the builder's Python: no `+`/`-` on XYZ (use `.Add` / `.Subtract`).
  - **Also worth offering with it:** an IFC export (Revit links IFC with no Dynamo), as a second button.
  - Questions for the engineer before building:
    - (1) Default state, final or no-load?
    - (2) Flanges level (webs plumb) as the only option?
    - (3) Is the deck in this app's export, or only steel?
    - (4) Where does the shared Revit toolkit live?
    - (5) Is the new Bridge Geometry → Steel Bridge channel approved?
  - **Decided 2026-12-08 (engineer):**
    - (1) The export is the **final** state: steel under full dead load, TOS = top of deck − slab − haunch. Drop the no-load toggle; camber stays a report item.
    - (2) **Webs plumb**, flanges level, the haunch takes the cross slope. This is the only option; state it in the tool.
    - (3) The export includes the **deck, the haunches, the barriers, the railings and the other deck items** as well as the steel. The haunch is the actual varying haunch between the deck soffit and the level top flange.
    - (4) Toolkit home, decided by the chat at the engineer's request: **this repo (All-Structural)**, because the apps that use it live here and CLAUDE.md §3 puts shared code in `shared/`.
      - Browser half: `shared/revit-export.js` (`window.SharedRevitExport`: geometry helpers, mesh checks, model-file writer, download).
      - Revit half: the generic Dynamo builder (`.dyn` plus its Python) in a new `tools/revit/` folder with its README, LESSONS.md and the model-file format spec.
      - Exported model files of real projects are never committed here (public repo). They stay on the work PC, or go in the private `structural-projects` repo.
    - (5) The new **Bridge Geometry → Steel Bridge** channel is approved (one cross-tool PR, HANDOFF.md new section).
- 2026-12-08, from a Revit/Dynamo chat (engineer's request): **Owner railing / barrier presets: MassDOT, RIDOT, CTDOT (new item, not started).** Preload the standard bridge railings and barriers of the three owners so the user picks one instead of entering it.
  - Each preset carries:
    - (a) the **weight** (klf), for the DC2 barrier load. The default stays editable and names its source;
    - (b) the **geometry** for the in-app renderings (`ui/view3d.js`, `ui/detail3d.js`, drawings) and for the Revit export.
  - The geometry is the concrete parapet or curb outline (the `poly` shape of `shared/barrier.js`), plus the metal rail parts:
    - posts (shape, size, spacing, base plate and anchor pattern);
    - rail tubes or beams (size, heights);
    - their offsets from the deck edge.
  - Suggested home: a shared data file (e.g. `shared/railings.js`, `window.SharedRailings`), not this app alone. The PS Bridge app and the other deck tools need the same list (CLAUDE.md §3).
  - `shared/barrier.js` states that it keeps no owner standard dimensions. Adding owner presets is a deliberate change of that rule, so say so in its header and fixlog.
  - The weight enters DC2, so a preset's weight is a **[CALC]** default: give each preset its §4 callout with its source sheet and edition, and a check case comparing the computed outline weight with the owner's tabulated weight.
  - **Sources (MassDOT located 2026-12-08, engineer: "already in there with the bridge details"):**
    - The file is `Structural_References`: `MassDOT Bridge Manual - Part II - Conventional Bridge Standard Details_3.pdf`, **Chapter 12, Railings and Barriers (April 2024)**, PDF pages 1–~75.
    - Contents: 12.0.1–12.0.2; 12.1.1 Designer Notes (p. 3); CT-MTL2 12.2.x (from p. 4); S3-MTL4 12.3.x; CP-MTL3 12.4.x (from p. 39); CF-MTL5 12.5.x (from p. 52); CF-MTL5 median 12.6.x (from p. 59); face-of-curb details 12.7.x (from p. 62); then 12.8 paraffin joints and 12.9 median.
    - Each system has sections at safety curb and at sidewalk, for stringers and for the precast beam types.
    - Use the **stringer (steel girder) sections** for this app, and the curb or sidewalk the user picks.
    - Weights: **Dwg. 12.1.1, Note 10, unit weights of the unmodified railings / barriers**. Give each as the preset's tabulated check value:

      | Railing / barrier | lb/ft |
      |---|---|
      | CT-MTL2 at sidewalk, between pilasters | 435 |
      | CT-MTL2 pilaster, 16 in., at sidewalk | 818 lb each |
      | CT-MTL2 at safety curb | 444 |
      | CT-MTL2 pilaster at safety curb | 892 lb each |
      | S3-MTL4 at sidewalk | 90 (6'-6" posts) |
      | S3-MTL4 at safety curb | 85 (6'-6" posts) |
      | CP-MTL3 at sidewalk | 400 |
      | CP-MTL3 at safety curb | 459 |
      | CF-MTL5 | 644 |
      | CF-MTL5 modified for snow fence | 706 |
      | CM-MTL3 | 30 (6'-6" posts) |
      | Type I protective screen | 34 |
      | Type II protective screen | 21 |
      | Type II electrification barrier | 47 |
      | Snow fence for CF-MTL5 | 11 |

    - Note for the build: MassDOT's metal-rail weights already spread the posts at a 6'-6" spacing. The app's own per-foot breakdown (engineer's decision: posts, base plates and anchorage spread per linear foot) should reproduce them at 6'-6" (the check case), and recompute at the user's spacing.
    - The weights appear to cover the railing or barrier itself. Confirm on the 12.2–12.7 sections whether the safety curb or sidewalk concrete is separate (it is drawn under 12.7 / the sidewalk sheets). Ask the engineer if unclear.
    - Same file, same chapter: the top-of-U-wingwall railing details (12.x.16–17), for the Retaining Wall / abutment tools later.
  - RIDOT and CTDOT: not located yet. `Structural_References` has the CTDOT Bridge Design Manual and `ctdot_brsdm_r1`, but no RIDOT standard details. Check them when those owners come up.
  - PENDING.md §2 still lists MassDOT Bridge Manual Part II as not available. It is in `Structural_References` (three parts). That line is stale, a separate cleanup for whoever next edits PENDING.md.
  - Don't take dimensions or weights from memory or secondary web pages: use these sheets.
  - **Decided 2026-12-08 (engineer):**
    - **MassDOT first.** RIDOT and CTDOT follow in later PRs.
    - The rail weight **includes the posts, base plates and anchorage, spread per linear foot**: the post and base-plate weight divided by the post spacing, plus the rail tubes or beams. Show this in the tool as a worked line: each part's weight per foot, then the total.
    - Still to choose when the MassDOT sheets are in: which MassDOT railings come first (e.g. the TL-4 concrete barrier, the combination parapet-and-rail types, the sidewalk / pedestrian railing).
