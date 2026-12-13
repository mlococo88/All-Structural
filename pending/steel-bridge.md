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

**Decided 2026-12-05 (engineer):** LLDF spacing stays per girder (interior: average of the two adjacent bays; exterior: the adjacent bay), as built; lldf.html changed back to per-girder spacing in #1861 (LLDF-PG, fixlog/lldf.md).

**Decided 2026-12-03 (engineer):** construction R_h keeps the computed value (6.10.1.10.1) at deck placement (fixlog SBDEC6); diaphragm fatigue (GD9) a note in the tool, not checked (SBDEC6); the rating options MBV-1, LPR 1, 2, 5, 6, 8 and MBV 1, 3, 5–8 stay options the user sets, with the current defaults (SBDEC6). The other audit questions were accepted as built or built (fixlog SBAPPR4, which lists them; the tensile portion #1368 kept as built at the engineer's request to use judgement). Also: MassDOT mountable sidewalk takes the two live-load cases (GD16, fixlog MCURB); MassDOT "two adjacent beams" negative share set to 0 (GD14, fixlog GD14); accepted as built (fixlog SBAPPR5): RCURB m on LL+IM only, GD15, GD17, GD20, the skew f_ℓ items #1642 (2), (3), (5)–(9), N3, N4 (2) and (4), BEFF (1), (2), (4), SBALLOW2, LGA mapping D1–D9 (#1643, also SBAPPR4).

**Decided 2026-12-02 (engineer):** every sign-off of the audit (no result change) approved as a group, listed in fixlog/steel-bridge.md SBAPPR3; LLDF section stays at mid-span (C-10 closed); CP2 at stiffener / connection-plate weld toes stays with the Fatigue tab's Cp-stiff detail, the Shear tab notes it (C-30 closed).

**Larger work (offered; engineer 2026-12-03: none requested now except "both LL deflection cases shown", built in #1830)**
- **Engineer 2026-12-09: start all of these, the Revit export first** (below, from the Revit/Dynamo chat). F-12 paper-space DXF layouts: dropped.
- Ports from the old app: none open (F-2 flange-stress plots done 2026-12-09, F2P; F-3 jacking / seismic reaction columns dropped, engineer 2026-12-09).
- Auto design: diaphragm shapes (F-5) built 2026-12-09 (ADDIA; the end diaphragm not searched separately, engineer 2026-12-09); per-bay stiffener design (F-6) built 2026-12-09 (ADBAY; only when the tab is per-bay, per girder); steel grade as a design variable built 2026-12-09 (ADGR, GD66 (e): the price per grade a user input, no default prices; flanges + web, no mixing of weathering and painted grades).
- Revit sheets: built 2026-12-09 (REVX-4: framing plan, girder elevations, typical section, dimensions, first title block loaded). Open: the first run in Revit (send build_log.txt); later, the office title block by name, girder and cross-frame tags, notes.
- 2026-12-10 (engineer): the Revit export was run in Revit and worked (flat placement). Not yet tried: the export with the Bridge Geometry placement (alignment / profile / cross slope from Bridge Geometry, DKG); the next Revit test is that one.
- MassDOT exterior sidewalk beam Case I / II (3.5.3.11; DF6 warning today, GD63 (c)).
- Design-basis manual as a report appendix (F-11): built 2026-12-09 (DBAS, generated from the report's own sections; engineer: "build from the app", the old manual text not ported).
- Rating: fixed 30 ft headway and the NRL vehicle (shared/moving-load.js, shared/vehicles.js); deck Extreme Event II overhang (A13.4) and minimum reinforcement 5.6.3.3.
- Blocked on documents (§2): RIDOT / CTDOT / MassDOT standard details (GD38 (e)).

## From the archived ST-Girder / GirderDetail apps (moved from PENDING.md)

- **ST-Girder:** RIDOT 6d minimum pitch not in the ownerRules hand-off; GirderDetail's example 7/8 × 4 in. studs fail h/d ≥ 5.0.
- **GirderDetail:** the Bearing stiffeners module has no flange grade / continuity input for the hybrid rule (note only).

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-08, from the steel-bridge chat (engineer's request, all apps): **Verification against published worked examples** (SBPUB, 2026-12-08: compared from the local PDF; test `tests/engine/sb-published.test.mjs`).
  - Compared: FHWA-NHI-15-058, *LRFD for Highway Bridge Superstructures - Design Examples* (Aug. 2015, AASHTO LRFD 7th Ed. + 2015 interims), steel example, Design Step 3 (pp. 3-3 to 3-70): the 2015 update of NHI-04-041. Interior girder, positive section at 0.4L and the pier section.
  - Matched (to the example's rounding): every section property of Tables 3-4 and 3-5 (steel, 3n, n, steel + bars); positive M_p (7535.4 exact vs 7538 kip-ft from rounded arms), Y-bar, D_cp = 0, M_AD, M_y (4677 kip-ft), M_n = 1.3R_hM_y = 6080 kip-ft, ductility 0.42D_t; Strength I and Service II flange stresses at both sections; pier PNA, D_c = 30.39 in, R_b = 1.0, λ_f, λ_pf, r_t, F_nc = 50 ksi with the example's C_b = 1.294, f_bu = 48.67 ksi; V_n unstiffened 305.6 and stiffened (d_o = 120 in) 515.8 kip; K_g of the regions and the interior-girder distribution factors (0.472 / 0.696 / 0.750 / 0.935); Category C' fatigue: Fatigue I, (ΔF)_n = 12.0 ksi.
  - Differences explained (pinned with the reason): edition (L_p factor 1.0 → 1.1; C_b equation; fatigue γ 1.50/0.75 → 1.75/0.80, so the C' ADTT threshold 745 → 974 and the Fatigue I range 11.24 → 13.11 ksi); assumption (D_t of M_n counts the haunch, 66.375 vs 63.625 in, same M_n here); the example's L_r = 23.98 ft is close to π r_t √(E/F_yc), not √(E/F_yr).
  - Still open: the FHWA Steel Bridge Design Handbook Design Example 2A (FHWA-IF-12-052, 5th Ed.) is App. A6 / moment redistribution at the pier, which this app does not have; not compared. SBPUB-1 (the LTB F_yr) decided 2026-12-08 and built (SBLTB, Audit list above).
- 2026-12-08, from a Revit/Dynamo chat (engineer's request): **Export to Revit with true 3D girder geometry: built 2026-12-09 (REVX-2, DKG: placed on Bridge Geometry's alignment, profile and cross slope; this heading said "not started" until 2026-12-10). Open: the first run in Revit with the Bridge Geometry placement; the Revit sheet items (title block by name, tags, notes).** The original request, kept for reference: The engineer wants this app to export a fully detailed steel superstructure to Revit 2025, with each girder at its true elevations, which differ at the two ends, follow the grade and vertical curve, and step across the deck's cross slope. Today the app models every girder at one elevation. No computed design result changes; geometry and export only. One step per PR; confirm scope with the engineer before each step (larger work).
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
      - Browser half: `shared/revit-export.js` (`window.SharedRevitExport`: geometry helpers, mesh checks, model-file writer, download). **Built 2026-12-09 (REVX-1, fixlog/shared-revit-export.md) with the Revit half below; not yet run in Revit.** The app's export is built (REVX-2, 3D view tab, "Export to Revit"), and since 2026-12-09 it is placed on Bridge Geometry's top of deck (DKG: channel `deckGeometry`, HANDOFF.md §4.18; Project tab, Hand-offs, "Pull from Bridge Geometry"; flat without it). Next: the bearings from the bearing design (Bridge Geometry's seat elevations are already in the payload) and the railing parts; the first run in Revit of a placed file.
      - Revit half: the generic Dynamo builder (`.dyn` plus its Python) in a new `tools/revit/` folder with its README, LESSONS.md and the model-file format spec.
      - Exported model files of real projects are never committed here (public repo). They stay on the work PC, or go in the private `structural-projects` repo.
    - (5) The new **Bridge Geometry → Steel Bridge** channel is approved (one cross-tool PR, HANDOFF.md new section).
- 2026-12-08, from a Revit/Dynamo chat (engineer's request): **Owner railing / barrier presets: MassDOT built 2026-12-09 (SBRAIL, `shared/railings.js`); RIDOT and CTDOT remain.**
  - Built: CF-MTL5, CP-MTL3 (safety curb, sidewalk), S3-MTL4 (safety curb, sidewalk), CT-MTL2 (safety curb, sidewalk), from MassDOT Bridge Manual Part II Ch. 12 (April 2024); the weight from the outline with Dwg. 12.1.1 Note 10 as the check (fixlog/shared-railings.md).
  - Still open:
    - RIDOT and CTDOT presets: sheets not located yet (`Structural_References` has the CTDOT Bridge Design Manual and `ctdot_brsdm_r1`, no RIDOT standard details).
    - The metal railing per-part breakdown (posts, base plates and anchorage spread per foot at the user's spacing, plus the rails; engineer 2026-12-08) and the metal parts' geometry for the renderings and the Revit export: they are on MassDOT's Construction Standard sheets, not in Ch. 12. Today S3-MTL4 uses Note 10's 85 / 90 lb/ft and the CP-MTL3 top rail is entered.
    - The PS Bridge app and the other deck tools could load the same file (CLAUDE.md §3).
    - Same chapter: the top-of-U-wingwall railing details (12.x.16–17), for the Retaining Wall / abutment tools later.
  - PENDING.md §2 still lists MassDOT Bridge Manual Part II as not available. It is in `Structural_References` (three parts). That line is stale, a separate cleanup for whoever next edits PENDING.md.
- 2026-12-09, from the ps-bridge Revit chat (REVX-2 port): `shared/revit-export.js` `meshCheck` checks the sliver angle only on faces that are already triangles; a planar non-convex face (a loft or prism cap) is ear-clipped later, in `exportFaces` when the file is written, and those triangles are never checked. In PS Bridge the ear-clipped end caps of the MassDOT NEBT / NEDBT (0.03°), NEXT (0.19°) and voided slab (0.43°) sections were slivers that passed the check; PS Bridge now cuts its girder and barrier caps into convex trapezoids (`apps/ps-bridge/engine/revitexport.js` `trap`, fixlog/ps-bridge.md REVX-2). In this app the same can happen on a barrier by its geometry (`engine/revitexport.js`, the `R.loft([sec.map(...), sec.map(...)])` of `DW.barPts`: an F-shape outline gave 2.2°). Suggested: check `exportFaces` triangles in `meshCheck` (strict), or move `trap` into the shared file and use it for caps; a shared-file change (§3: both apps' Revit tests).
- 2026-12-10 (MDSTY, engineer: the drawings in the MassDOT drafting style; phases 1 to 4 in: title block, pen weights, ℄, RomanS, underlined view titles; paper D girder elevations up to 1/2" = 1'-0", the erection sheet's work point table in columns, diaphragm / cross-frame notes wrapped, the framing plan's tables beside the plan). Open:
  - Text 0.125 in minimum: done on paper D (CAD-4, 2026-12-13; every text at least 0.125 in, each sheet relaid out to fit). Open there:
    - Paper B (11 x 17): done (CAD-5, 2026-12-13, engineer: "Yes for the 11x17"; every text at least 0.125 in, the B sheets relaid out, more of them). Left on B (scratch measure, 6 projects, 68 text-on-text overlaps against 95 before at 0.10 in):
      - the field splice SECTION A-A dimensions ("3"" x "5"" etc.) drawn beside each other at 3/4" = 1'-0" on the splice detail sheet (8 a project);
      - the bearing stiffener "TYP." notes against dimensions (2 a project); the standard details sheet as on D;
      - the girder elevations' in-web labels cross more stiffener lines than at 0.10 in (as on D, more often on B).
      - framing plan on B: a G1 top-flange label with no clear place is left off (the plan note then says the size is on the girder elevation; 2 of the test projects, one label each); the typical section on B where a bay is narrower than a weld symbol: the symbol compact and its size in the note. Engineer to confirm both or ask for another arrangement.
    - Text-on-text overlaps left on paper D (scratch measure, 6 projects): a weld size against a dimension on the bearing stiffener end view; on the diaphragm connection detail two narrow dimensions' texts placed beside them ("3 1/2"" / "2""); "CLIP 1" x 1"" against "WEB" on the connection plate view; the standard details sheet (below).
    - The standard details sheet: the numbered detail titles are drawn across their own drawings (before CAD-4 too; 3 overlaps a project before, 4 after).
    - Girder elevations: with 0.125 in text the in-web labels (WEB, CONN. PL. (TYP.), TRANS. STIFF. AS SHOWN (TYP.)) cross more of the stiffener lines where the stiffeners are closer than the label is long (as before at 0.10 in, more often); a leader out of the web would clear them.
  - View titles and "SCALE: …" under each view: done (MDSTY phase 5, 2026-12-10; the numbered standard details keep theirs above). Section bubbles: done (CAD-2, 2026-12-12: the field splice and diaphragm sections numbered through the set with MassDOT cut and title bubbles). Still open there: a cut and number for the bearing stiffener SECTION THRU STIFFENERS (titled only today); lettered detail callouts (none drawn yet). Better sheet fill: done (CAD-3, 2026-12-12).
  - Long-span girder elevations on paper D: decided 2026-12-10 (engineer: exaggerate the web height and say so on the sheet), built as VEXEL (fixlog/steel-bridge.md): the vertical scale exaggerated where the deepest web would be drawn under 0.5 in tall, both scales under the title, the title block AS NOTED. Still crossing on those sheets: the pier bearing triangles through the bottom flange labels there (before VEXEL too).
- 2026-12-10, from the PS Bridge chat (engineer's request "add the owner tables"; built for PS as MDTAB): the reinforcement of MassDOT Part II Dwg 7.2.1 (steel stringers, April 2024) is now in `shared/owner-geometry.js` `mdDeckBars('steel', S)` (#4 / #5 at 6 in transverse by row, #4 at 6 in longitudinal top and bottom; thickness as `mdDeck`). The engineer's point: the owner's table is the minimum, and more deck steel changes the plastic moment (the longitudinal deck bars enter M_p and can move the PNA). Not used by this app yet: a check of the entered deck bars and thickness against the table, and the table's longitudinal bars in M_p / the negative-moment section, would be this app's change.
- 2026-12-13, from the pending-log fix chat (OPOP shared, X-1): the output pop-out windows are now `shared/popout.js` (`window.SharedPopout`: the arrow, `?popout=<key>`, a read-only localStorage layer for the window, the banner, the title and the follow by reload), adopted by the other tools one batch per PR (first: `Spread Footing.html`). This app keeps its own copy (`apps/steel-bridge/index.html` anchor `OPOP (2026-12-10`): it guards storage at its own store, follows in place (no reload) and is tested by `tests/smoke/steel-bridge-popout.mjs`, so the shared file does not replace it cleanly. Nothing to do unless this chat wants to move onto the shared file later (it would then load `shared/popout.js` first in `<head>` and keep its own in-place follow through `init({ onChange })`).
