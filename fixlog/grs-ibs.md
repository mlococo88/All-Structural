# Fix log — apps/grs-ibs/ (GRS-IBS Abutment Design)

A folder app (engineer request 2026-12-30): design and layout of the two geosynthetic reinforced soil (GRS) abutments of a single-span
bridge, with the concrete end diaphragm and its footing as one strip. Built like the Steel Bridge app (`apps/steel-bridge/`): inputs on
the left, worked results on the right, check list, Report, drawings, 3D view. Classic scripts, opens from `file://`.
Tests: `node tests/engine/run.mjs grsibs`; `node tests/smoke/grs-ibs.mjs`.

Libraries (all already used by other tools here, exact versions): KaTeX 0.16.9 (cdnjs); three.js r128 (cdnjs) and OrbitControls 0.128.0
(jsDelivr), loaded when the 3D view is first opened. The DXF writer is `shared/dxf.js`.

## 2026-12-30 — PR #2303: https://github.com/mlococo88/All-Structural/pull/2303 — [CALC] the app (new files)
**Engineer decisions (2026-12-30):** single span; LRFD; one continuous strip for the end diaphragm; the concrete end diaphragm (size,
weight, reinforcement) is entirely in this app; loads and geometry are pulled from the girder apps as the bearing module does; the Steel
Bridge app is the model for layout and level of detail; a card on the home page.

### Where (all new)
- `engine/`: `model.js` (project, defaults, file, autosave), `loads.js` (live load, strip weight, bed pressures), `external.js` (sliding,
  bearing, earthquake force on the strip, eccentricity), `internal.js` (bearing resistance of the GRS, strains, reinforcement, bearing
  bed), `settlement.js`, `diaphragm.js` (the strip), `layout.js` (limits, reinforcement schedule, quantities), `run.js` (all checks),
  `drawings.js` (sheets and figures), `notes.js` (the assumptions, by tab), `handoff.js` (reads the girder apps' payloads).
- `report/builders.js`: the cards of every calculation tab and of the Report, one definition, so both show the same work.
- `ui/`: `app.js`, `project.js`, `handoffs.js`, `inputs.js`, `dash.js`, `outputs.js`, `view3d.js`, `report.js`, `drawings.js`.

### Governing provisions
| Item | Provision |
|---|---|
| Method, load combinations, sliding, bearing | FHWA-HRT-17-080 (June 2018) Ch. 4, Eqs. 1–33 |
| Bearing resistance of the GRS, Φ_cap = 0.45 | Eqs. 34–36, §4.3.7.1 |
| Vertical and lateral strain | Eqs. 37–39 |
| Required reinforcement strength, T_f,f = 0.90 T_f / 2.25, 2 % strain | Eqs. 40–49 |
| Load factors | AASHTO LRFD 10th Ed. (2024) Tables 3.4.1-1, 3.4.1-2 |
| Live load, lanes, multiple presence, IM | AASHTO 3.6.1.1.1, 3.6.1.1.2, 3.6.1.2, 3.6.2.1 |
| Traffic surcharge | AASHTO 3.11.6.4 |
| Settlement: Hough, consolidation | AASHTO 10.6.2.4 |
| Concrete strip: flexure, minimum steel, shear, joint, crack control, side face steel | AASHTO 5.6.3, 5.6.7, 5.7.3, 5.7.4, 5.10.6 |

### Check cases
1. **The guide's two worked examples** (`tests/engine/grsibs-guide.test.mjs`), each printed value within the tolerance beside it. The
   guide rounds as it goes. Example 1 (B = 11 ft, H = 26 ft, 5 ft strip, q_DL = 1.88 ksf, q_LL = 1.22 ksf):

   | | Guide | App |
   |---|---|---|
   | F_R at the base of the GRS | 26,645 lb/ft | within 1.1 % |
   | R_R = 0.794 (45,215) | 35,923 lb/ft | within 0.2 % |
   | q_n,an | 20,895 psf | within 0.6 % |
   | V_applied,f | 4,488 psf | within 0.2 % |
   | T_req,f at z = 8 in | 1,046 lb/ft | within 1.5 % |
   | T_f,f = 0.90(4,800)/2.25 | 1,920 lb/ft | 1,920 lb/ft |

2. **The starting project, by hand** (80 ft span, 34 ft wide, 4 ft strip, 18 courses of 7 5/8 in, B = 8 ft):
   - H = 18(7.625/12) + 8/12 = 12.104 ft. R_LL+IM = 63.60(1.33) + 25.60 = 110.19 kip a lane; two lanes 220.4 kip.
   - Strip 85.4 kip; q_s = (175.0 + 85.4 + 20.0 + 220.4)/(34 × 4) = 3.682 ksf (≤ 4 ksf: 0.92);
     V_applied,f = (1.25(260.4) + 1.50(20.0) + 1.75(220.4))/136 = 5.450 ksf.
   - Sliding: K_ab = 0.283; F_R = 1.50(2.485 + 2.755) + 1.75(1.146) = 9.865 kip/ft; R_R = 1.00(21.63)(0.600) = 12.98 kip/ft: 0.76.
   - GRS: K_pr = 5.045; q_n = 0.7^(7.625/4.5)(4.80/0.6354)(5.045) = 20.82 ksf; 5.450/(0.45 × 20.82) = 0.58.
   - Footing alone, bottom steel 7-#6: M_r = 0.90(3.08)(60)(14.00 − 1.13/2)/12 = 186.2 kip-ft.
3. `tests/engine/grsibs.test.mjs`: live load, equilibrium of the pressures, the strip against known continuous beam values, flexure and
   settlement by hand. `tests/engine/grsibs-app.test.mjs`: the pull with the Steel Bridge app's own payloads, the Report (every "see §"
   resolves), the DXF of five different projects, KaTeX of every step, a sweep of the inputs.

### Differences from the guide's text (stated in the app and tested)
- **Eq. 29, facing weight.** The guide adds the facing's moment as resisting. The facing is on the toe side of the middle of the RSF, so
  its moment is taken as overturning. Example 1: e = 2.83 ft instead of 2.5 ft; σ_v,base,R = 8.32 ksf instead of 7.77 ksf (larger, conservative; about 0.03 ksf of it is the road base factor below).
- **Eq. 14** prints γ_EH for the road base's vertical weight. The examples use γ_EV, and so does the app.
- **Example 1** uses 1.5 on the road base in ΣM_R and 1.35 in ΣV_R. The app uses 1.35 in both.
- **Eq. 43** as printed has a misplaced parenthesis. Eq. 5's form is used; the guide's Tables 22 and 28 follow it.
- **Example 2** prints one sliding force from an earlier unit weight, and accepts 0.96 (resistance over force) by judgment. The app reports NG below 1.0.

### Assumptions
Each is a note on its tab and in the matching section of the Report (`engine/notes.js`). The main ones: the live load is the lanes on the
bridge, not the sum of the girder reactions (each has its own distribution factor); the larger abutment load is used at both; the strip is
rigid enough for a uniform pressure; the longer layers above the base and the extra bearing bed layers are not counted as resistance;
global stability is not computed (its safety factor is entered, and the summary says "not entered" until it is).

### Saved data (§5)
New keys only, all prefixed `grsibs.`: `grsibs.project.current` (autosave), `grsibs.project.unreadable` (a stored project that could not be
read, kept), `grsibs.projects.v1` (saved projects, `shared/projects.js` mapStore), `grsibs.open`, `grsibs.ui`. File:
`{ format: 'grs-ibs.project', version: 1, project }`. Hand-offs: HANDOFF.md §4.19; it writes only `.adopted.grsibs`.

### Shared files
Loaded unchanged: `popout.js`, `fraction-input.js`, `steps.js`, `report.js`, `report-pdf.js`, `projects.js`, `projects-ui.js`,
`github-sync.js`, `dxf.js`, `bearing-loads.js`, `handoff-store.js`, `bridge-suite-boot.js`. Changed: `project-registry.js` (one entry).

### How verified
`node tests/engine/run.mjs grsibs tex project-registry`; `node tests/smoke/grs-ibs.mjs` (10 checks, no console error);
`node tests/smoke/home-page.mjs`; `node tests/smoke/home-projects.mjs --tool grsibs`; `node tests/smoke/home-sync.mjs --tool grsibs`;
`node tests/check-syntax.mjs`; every tab and drawing sheet looked at, at 1500 and 390 px.

### Open items
`pending/grs-ibs.md`.

## 2026-12-30 — PR #2303: https://github.com/mlococo88/All-Structural/pull/2303 — sign of the facing's moment: engineer decision, stated on the tabs and in the Report   [notes only; no computed result changed]
- **Engineer (2026-12-30):** "let's use the more conservative and note it somewhere that it differs from the guide a bit."
- **Provision:** FHWA-HRT-17-080 (June 2018) Eq. 29 (ΣM_R,R about the middle of the RSF) and Eq. 25 (σ_v,base,R).
- **Calculation:** unchanged. The facing's moment was already taken on the toe side (larger e, larger pressure).
- **Notes added:** `engine/notes.js` `external` ("Difference from the guide: …") and `settle`; `engine/external.js` step `ex.sig`: a note with e and the pressure that the guide's sign would give. Before: only the note of step `ex.MR` said so.
- **Check case, starting project:** ΣV_R = 47.31 kip/ft, ΣM_D,R = 80.5, ΣM_R,R = 45.5 kip-ft/ft with the facing at 1.42(−2.75) = −3.9.
  App: e = (80.5 − 45.5)/47.31 = 0.739 ft, σ = 47.31/(11.14 − 1.478) = 4.90 ksf. Guide's sign: ΣM_R,R = 45.5 + 2(3.9) = 53.3, e = 0.575 ft, σ = 47.31/(11.14 − 1.148) = 4.74 ksf.
- **Pending log:** question 1 closed.

## 2026-12-30 — PR #2303: https://github.com/mlococo88/All-Structural/pull/2303 — RIDOT: the AASHTO ABC guide specifications are not used, stated in the Report   [notes only; no computed result changed]
- **Why:** RIDOT's Bridge Design Manual (2026) §16.8 names Section 4.7 of the AASHTO Guide Specifications for Accelerated Bridge Construction (2018) beside the FHWA guide. The engineer does not have it (2026-12-30).
- **Where:** `engine/notes.js` `basis`, only with the owner RIDOT: a note that the document was not used. Before: only the message under the owner choice (`ui/inputs.js` `WARN.owner`), now with the same wording.
- **Check case:** Site & limits, Owner's rules = RIDOT: the note is in the Summary tab's Basis of design and in the Report §2.1; with "FHWA guide only" it is not.

## 2026-12-30 — GRSB: a pull without the geometry says what is missing   [hand-off; no formula changed]
- **Problem (engineer):** a pull filled only a few values: the number of girders, span, skew and the rest of the bridge were not picked up. The girder apps send the loads and the geometry with two buttons, and the second names only Substructure Loading; only the loads had been sent. The dialog said "Not sent for this project." in grey.
- **Engine, `engine/handoff.js`:** new `partOf(p)`: span, girder count and type from a `bearingLoads` payload. New `apart(a, b)`: sent more than a day apart. `geomOf`: a field `owner` from `ownerRules.owner` (RIDOT, MassDOT, CTDOT). `loadsOf`: a warning when PL > 0: the bridge has a sidewalk, and the sent roadway width includes it.
- **Screen, `ui/handoffs.js`:** `read(k, e)` takes the entry (before: the payload). `cur('geom')` falls back to `{ payload, via, partial: true }` of the loads. `missing(k, g)`: the red message with the app and the button to click. `has(k, g)`: geometry received before is kept. `apply`: `parts.geom.partial = true`, and the notice `hoPart`.
- **Lanes, stated (`engine/notes.js` `loads`):** the design lanes come from the clear roadway width (AASHTO LRFD 10th Ed. Art. 3.6.1.1.1); a width received by hand-off includes any sidewalk; the pedestrian load is added only when entered or received. No formula changed.
- **Check case (made-up bridge, one span of 96 ft, 5 girders at 9.5 ft, skew 20°):** only the loads sent. Before: Bridge tab unchanged (80 ft, 7.25 ft, 0°), no message after Apply. After: span 96 ft, 5 girders, steel, and the notice; with the new button of the girder app: all 15 bridge inputs (S = 9.5 ft, skew 20°, depth 61.875 in).
- **Check case, sidewalk:** width between barriers 39.75 ft: int(39.75/12) = 3 lanes, m = 0.85: 2.55 lanes, as RIDOT BDM 3.4.1.1.1 case 1 (vehicles on a mountable sidewalk, no pedestrian load).
- **How verified:** `tests/engine/grsibs-app.test.mjs`, `tests/smoke/grs-ibs-send.mjs` (both girder apps, their real buttons), `tests/smoke/grs-ibs.mjs`.

## 2026-12-30 — GRSC: a half-filled pull drew girders outside the abutments   [hand-off, input checks; no formula changed]
- **Problem (engineer):** after a pull without the geometry "the beams updated but the rest of the abutment didn't auto resize". GRSB filled the girder count (11) but not the spacing or the width, so 11 girders at the earlier 7.25 ft took 72.5 ft on a 34 ft bridge. Nothing above the results said so; only the Bridge tab had a note.
- **`engine/handoff.js`:** `partOf` fills the span and type only; it returns the count as `n`. `loadsOf` returns `n` and `span`, kept in `loads.src.parts.loads`.
- **`engine/run.js`:** new `issues(P)`: (N − 1)S > bridge width; clear roadway > bridge width; the received loads (while DC is as received) are for another girder count or span. With an issue the status is "fail" and the verdict is "The bridge inputs do not agree, so the results are not valid yet."
- **Screen:** `index.html` `#issues` above every output tab, drawn by `ui/dash.js` `issues()`, with the way to send the geometry (`GRSHandoffUI.how`). Report: a warning note per issue under Result.
- **`ui/inputs.js` `change`:** when the girder count, spacing or an overhang is changed by hand and the girders and overhangs added up to the bridge width before (within 0.05 ft), the bridge width follows and the roadway width changes by the same amount. Stated on the Bridge tab.
- **Governing provision:** none (consistency of inputs). **Check case:** 11 girders at 7.25 ft: (11 − 1)(7.25) = 72.5 ft > 34 ft: not valid. Starting project, 5 → 4 girders: width 3(7.25) + 2.5 + 2.5 = 26.75 ft (before: stayed 34), roadway 30.67 − 7.25 = 23.42 ft.
- **How verified:** `tests/engine/grsibs-app.test.mjs`, `tests/smoke/grs-ibs-send.mjs`; the 3D view looked at with and without the geometry.
