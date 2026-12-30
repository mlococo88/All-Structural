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

## 2026-12-30 — GRSD [CALC]: RIDOT's rules, what the bridge crosses, sliding of the bridge on its beds   [new checks; no earlier formula or value changed]
- **Engineer (2026-12-30):** "Yes build" is the go-ahead for this group: RIDOT rules, the crossing question, sliding of the strip under braking.
- **New check, `engine/external.js` `bridgeSlide(P, R1, X1, R2, X2)` (work `br`):** the bridge and its two strips slide as one body (the girders are cast into both end diaphragms).
  - BR of one lane = max(0.25(72), 0.25(50), 0.05(72 + 0.64L), 0.05(50 + 0.64L)), times mN, the largest for 1 to N_L lanes (or `loads.brLanes`): AASHTO LRFD 10th Ed. Arts. 3.6.4, 3.6.1.1.2.
  - H_u = 1.75BR + 1.50E_H + 1.75E_S − 0.90E_H,2, with E_H = ½γ_rb·K_ab·H_rb²·L_s and E_S = q_t·K_ab·H_rb·L_s at the pushing end, E_H,2 at the other: Arts. 3.11.5.3, 3.11.6.4, Tables 3.4.1-1 and 3.4.1-2. Both directions are worked, the worse is shown.
  - R_R = 0.80Σμ(0.90Q_DC + 0.65Q_DW): Art. 10.6.3.4, Table 10.5.5.2.2-1 (cast-in-place concrete on sand), required by Arts. 11.10.11 and 11.6.3.6. μ = (2/3)tan φ_r, the app's friction factor at the base of the GRS.
  - Before: only the earthquake sliding of the strip was worked (`eq`), nothing for braking.
- **Check case (starting project, both ends alike; 80 ft span, 2 lanes, 34 ft strip):** BR = 1.00(2)(18) = 36.0 kip. K_ab(34°) = 0.2827, H_rb = 5.75 ft: E_H = ½(0.140)(0.2827)(5.75²)(34) = 22.25 kip. q_t = 0.3348 ksf: E_S = 0.3348(0.2827)(5.75)(34) = 18.50 kip.
  H_u = 1.75(36.0) + 1.50(22.25) + 1.75(18.50) − 0.90(22.25) = 108.7 kip. V = 2[0.90(260.4) + 0.65(20.0)] = 494.8 kip. R_R = 0.80(0.6003)(494.8) = 237.6 kip. 108.7/237.6 = 0.46.
- **The crossing, `site.cross` ('' | road | rail | water | other):** before, a tick "Water crossing" with "no" assumed. Now it is asked; unanswered it is a check "to enter". Railroad or road: clearances provided and needed are entered and compared (Arts. 2.3.3.2 to 2.3.3.4; RIDOT BDM (2026) §2.2.1.4). No AREMA or railroad value is in the app. Rail nearer than 25 ft to the wall: for review (Art. C11.7.2.2, written for piers).
- **RIDOT limits (`engine/layout.js`, owner RIDOT only):**

| Limit | Before | After | RIDOT BDM (2026) |
|---|---|---|---|
| Rear face of the wall to the footing ≥ 2 ft | for review | must | §11.3.5, 16.8.1 |
| Strip footing thickness ≥ 2 ft | none | must | §10.4.1 |
| RSF base ≥ 4 ft below grade (frost) | none | must | §10.4.1 |
| Average height with the wing walls ≥ 10 ft | none | must | §11.3.5 |
| 3 ft from the grade in front to the girders | none | must | §2.2.1.3 |
| Level shelf ≥ 3 ft + (height − 8)/4 | none | must | §2.2.1.3 |
| Top of the wall to the girders, 3 ft | none | for review | §11.3.5, 2.2.1.3 |
| Road below: MASH barrier; 10 ft or a barrier; 30 ft preferred | none | must; must; for review | §3.4.5.1, 11.6; §2.2.1.1 |
| Settlement after construction ≤ 1 in, differential ≤ 0.5 in (`engine/settlement.js`, steps `sd.p1` to `sd.ps2`) | none | checks | §10.3.1 |

- **Check case, RIDOT:** starting project with a 24 in strip footing; 18 courses of 7.625 in: height 11.4375 ft, shelf 3 + 3.4375/4 = 3.86 ft. Average height, 42 ft of face and 40 ft of wing walls (11.4375 + 0.6667 + 6.25 = 18.354 ft): (480.4 + 734.2)/82 = 14.81 ft. 40 % of the settlement after construction: 0.40(1.53) = 0.61 in ≤ 1 in; 0.40(0.76) = 0.31 in ≤ 0.5 in.
- **"Not entered":** a limit with `ok: null` is shown as not entered (Summary, Layout, Report) and the check stays "to enter"; it is neither a pass nor a failure. The verdict says how many are still to enter (before: "Global stability is not entered.").
- **Saved data:** only new optional fields (`site.cross, vc, vcReq, hc, hcReq, barrier, shelf`, `loads.brLanes`, `crit.post`). `normalize`: a project saved with the water tick and without `cross` gets `cross = 'water'`. Nothing is dropped.
- **Notes:** `basis` said AASHTO's MSE abutment article "is for reinforcement farther apart". Art. 11.10.11 does not say so. Now: it is the nearest article, has the same 4 ksf limit, and its longer reinforcement, pullout and connection checks are not applied because FHWA-HRT-17-080 §1.2 treats closely spaced layers as a composite. How each RIDOT rule is read is stated on the Layout tab and in the Report.
- **Drawings:** the RIDOT note asks for a MASH barrier only when a road, or nothing yet, is entered as crossed; a railroad gets its own note.
- **How verified:** `tests/engine/grsibs.test.mjs` (test F; the crossing; RIDOT), `tests/engine/grsibs-app.test.mjs` (two RIDOT variants through Report, drawings and KaTeX), `tests/smoke/grs-ibs.mjs`, `tests/smoke/grs-ibs-send.mjs` steel and ps, `tests/check-syntax.mjs`.

## 2026-12-30 — GRSE: "Find sizes that pass"   [new button; no formula or check changed]
- **Engineer (2026-12-30):** "Yes build" to the plan that ended with this button.
- **Where:** Summary tab beside the verdict, and the check list at the left, while a check is not met and the bridge inputs agree. `ui/size.js` (dialog `#szDlg`), `engine/size.js` (`GRSSize.size(P)`, on a copy).
- **How it works:** each trial is the whole design (`GRSRun.run`) with the same checks. For each check not met, one part is made larger in steps until it passes. A check that its part cannot satisfy in the range leaves that part as it was and is listed as still not met. Order and parts (`LEVER`):
  - Owner's and guide's minimums: setback 24 in, strip thickness 24 in, RSF base 4 ft below grade (RIDOT); setback 8 in, RSF 1.5 ft, clear space, wrapped layers at 12 in.
  - Bearing and service pressure on the bed, strains: strip width, 3 in steps to 12 ft, the diaphragm at its middle.
  - Sliding, bearing and settlement of the base, B against b + 2a_b: base length, 6 in steps to 1.5H; then the RSF in front to B_total/4.
  - Bearing bed: the courses needed. Strength: T_f to the next 100 lb/ft (9,600 at most), T at 2 % to the next 10 (3,000 at most).
  - End diaphragm: footing thickness for its shear, 3 in steps to 48 in; number of bars (not closer than 5 in), then their size; stirrup, transverse and side face spacing down to 6 in, then their size.
- **Not changed by it:** soils, loads, limits, wall height, facing units, clearances. Nothing is made smaller. The dialog says all this. Apply is one Undo step.
- **Check case (starting project, owner RIDOT, a railroad):** footing 18 → 24 in, setback 8 → 24 in, RSF base 2.5 → 4 ft; still not met: the facing units (dry-cast). With DC = 420 kip instead: the strip widens with the diaphragm at its middle until the service pressure is 4 ksf or less, and 3 in narrower does not pass.
- **How verified:** `tests/engine/grsibs.test.mjs` ("sizes that pass"), `tests/smoke/grs-ibs.mjs` (shown, cancelled, applied, one Undo).

## 2026-12-30 — GRSF [CALC]: push of the approach, turning of a skewed bridge, the abutment before the beams, AASHTO's MSE rules beside it   [new checks; no earlier formula or value changed]
- **Engineer (2026-12-30):** "Go ahead and build those four remaining checks".
- **Before:** none of the four was worked. They were open items of `pending/grs-ibs.md`. **After:** the checks below, on the starting project unless said otherwise (80 ft span, 34 ft wide, 5 girders at 7.25 ft, no skew, no owner; H = 12.104 ft, H_rb = 5.75 ft, B = 8 ft).

### 1. Approach fill on the end diaphragm as the bridge expands: `engine/thermal.js` `push(P, A1, A2)`, steps `tp.*`, End diaphragm tab
- Movement of each end δ_T = 1.20Δ_T/2, the whole temperature range (AASHTO LRFD 10th Ed. Table 3.4.1-6, Art. 3.12.2.3). Pressure coefficient by the movement, K = 0.43 + 5.7[1 − e^(−190δ_T/H_rb)] (MassDOT LRFD Bridge Manual §3.10.8). RIDOT: the full passive pressure whatever the movement (BDM 2026 §11.3.3), taken as the limit of that curve, 6.13; or at rest, 1 − sin φ_b, with a limit that the factored expansion is under 0.5 in (§11.3.2). Choice: `therm.kMode` auto, move, full, rest; own coefficient `therm.Kp`.
- Pressure p = γ_rb·K·H_rb at the bottom of the strip (Art. 3.11.5.4), push E_p = ½pH_rb. Every foot of height of the diaphragm is a horizontal beam on the girders under p: M_u = γ·max(0.8ps²/8, pc_e²/2) (MassDOT §3.10.8), s and c_e along the strip. Resistance: the side face bars of one face (Arts. 5.6.3.2, 5.6.3.3); shear at d_v from a girder on the concrete alone, β of Eq. 5.7.3.4.2-2.
- Load factor γ (`therm.gEP`, or by owner): 1.50, the largest of Table 3.4.1-2 for horizontal earth pressure, because AASHTO lists none for passive pressure; 1.00 for RIDOT (BDM 2026 §3.2.1.3) and MassDOT (§3.10.8), as Table 3.4.1-6 for force effects of temperature.
- Compression in each girder N_g = E_p·S is shown for the girder design, not checked.
- **Check case:** Δ_T/2 = 6.5e-6(80)(12)(150)/2 = 0.468 in; δ_T = 0.5616 in; δ_T/H_rb = 0.5616/69 = 0.00814; K = 0.43 + 5.7(1 − e^−1.546) = 4.916; p = 0.140(4.916)(5.75) = 3.957 ksf; E_p = 11.38 kip/ft; M_u = 1.50(0.8)(3.957)(7.25²)/8 = 31.20 kip-ft/ft. #5 at 9 in: A_s = 0.4133 in²/ft, d = 33.06 in, a = 0.608 in, M_r = 0.9(0.4133)(60)(32.76)/12 = 60.93. 1.33(31.20)/60.93 = 0.68. Shear 5.31/37.25 = 0.14. N_g = 11.38(7.25) = 82.5 kip. RIDOT: K = 6.13, M_u = 1.00(0.8)(4.935)(7.25²)/8 = 25.94.

### 2. Turning of a skewed bridge in plan: `engine/thermal.js` `twist`, steps `tw.*`, External stability tab, only with a skew
- Statics; neither FHWA-HRT-17-080 nor AASHTO gives a check. The two pushes are square to the abutments, so on a skew θ they are L sin θ apart: M_tw = ΣE_u(L/2)sin θ. Held by the friction of the fill along the backs of the diaphragms, tan δ·ΣE_u(L/2)cos θ with tan δ = 0.31 (17°, formed concrete on silty gravel or a sand and gravel mixture, AASHTO LRFD 10th Ed. Table C3.11.5.3-1), and by the friction of the strips on their beds, R_R(L/2), with R_R of the braking check (`br.R`). When it does not pass, the force at each end that would hold it (`tw.H`).
- **Check case, skew 30°:** L_s = 34/cos 30° = 39.26 ft; ΣE_u = 1.50(2)(11.38)(39.26) = 1,340 kip; M_tw = 1,340(40)(0.5) = 26,800 kip-ft. Fill 0.31(1,340)(40)(0.866) = 14,390. Beds: V = 518.6 kip, R_R = 0.80(0.6003)(518.6) = 249.0, × 40 = 9,961. 26,800/24,351 = 1.10: not met; 35.4 kip at each end would hold it. At 25°: 0.89.

### 3. The abutment alone, before the beams are set: `engine/stage.js`, steps `cu.*` (surcharge) and `cc.*` (crane), new tab "Before the beams"
- FHWA-HRT-17-080 §4.1.1 requires no eccentricity check of the finished abutment and leaves the stage of construction to the engineer. The guide's own equations are used with no strip, bridge or approach: sliding at the base of the GRS and of the RSF (Eqs. 12, 13, 16, 20, 21, 24), bearing (Eqs. 25 to 31), reinforcement (Eqs. 40 to 49). Eccentricity against B_RSF/3 (AASHTO LRFD 10th Ed. Art. 11.6.3.3).
- Construction surcharge `stage.q`: as entered, or 600 psf for RIDOT (BDM 2026 §3.2.2), else the traffic surcharge. Load factor 1.50 (Art. 3.4.2.1).
- Crane, when ticked: outrigger load `Pc`, pad `pb` × `pl`, distance `xc` behind the facing. Pad pressure ≤ 4 ksf (FHWA §7.9.1), 1.50q_p ≤ Φ_cap·q_n; the part of the pad behind B pushes on the back of the GRS, spread 2 vertical to 1 horizontal (Art. 3.11.6.3); the part above it adds lateral pressure in the layers (Eqs. 5, 46, 47). It takes the place of the surcharge. Without its load the check is "to enter".
- **Check case, surcharge 0.335 ksf:** F = 1.50(2.485) + 1.50(0.335)(0.2827)(12.104) = 5.446 kip/ft; W = 10.65 + 0.90(1.134) = 11.67; 5.446/(11.67(0.6003)) = 0.78. RSF: 7.500/(14.73(0.6003)) = 0.85. M_D = 5.427(14.604)/3 + 2.073(14.604)/2 = 41.56; ΣM = 10.65(1.568) − 1.020(2.75) = 13.89; e = 27.66/14.73 = 1.88 ft ≤ 3.71 ft: 0.51.
- Where the resultant falls outside the base (e ≥ B_RSF/2) there is no bearing width: the bearing step then shows e/(B_RSF/2) and says that the abutment would overturn. With a surcharge of 3 ksf: e = 10.06 ft against 5.57 ft: 1.81, not met.
- **Check case, 80 kip on a 5 × 5 ft pad:** 3 ft behind the facing: 3.20 ksf ≤ 4: 0.80; layer 6 (z = 3.81 ft): I_p = 0.661, σ_h = 0.1982(1.50(0.110)(3.81) + 1.50(3.20)(0.661)) = 0.754 ksf, T = 877 lb/ft ≤ 1,920: 0.46. 9 ft behind the facing (1 ft behind B): ∫ from z = 2 to 12.104 of 80 dz/((6 + z/2)(5 + z)) = (160/7)[ln(17.104/24.104) − ln(7/14)] = 8.00, × 0.2827 = 2.26 kip/ft; F = 3.728 + 1.50(2.26) = 7.12: 1.02, not met.

### 4. AASHTO's MSE abutment rules beside the design: `engine/mse.js` `compare`, steps `mp.*`, Reinforced soil tab
- Information only: no check, no status. Bed pressures, reinforcement length (0.7H; 0.6(H + d) + 6.5 ft), one length, pullout of every layer, connection, strength, φ ≤ 40°, bearing 3.5 ft from the face, 6 in to the footing, wing walls, embedment, eccentricity, differential settlement (AASHTO LRFD 10th Ed. Arts. 11.10.2, 11.10.5.5, 11.10.6.2 to 11.10.6.4, 11.10.11 and its commentary).
- **Check case:** 0.7(12.104) = 8.47 ft and 0.6(12.104 + 5.75) + 6.5 = 17.21 ft, against B = 8 ft. Layer 6: L_a = (11.438 − 3.813)tan 25° = 3.56 ft, L_e = 3 ft (least), 6.56 ft ≤ 8 ft.

### With them
- **"Find sizes that pass" (`engine/size.js`):** the base length also answers the checks before the beams, the side face bars the push. So a RIDOT starting project now also gets B 8 → 8.5 ft (sliding of the RSF 1.03 with 600 psf).
- **Drawings, general notes:** the construction surcharge and crane that were checked; fill the two approaches evenly.
- **Saved data:** only new optional fields (`therm.kMode, Kp, gEP`; `stage`). An older project gets their defaults; nothing else changes.
- **Stated in the tool:** the assumptions of each on its tab and in the Report (`engine/notes.js` `dia`, `external`, `internal`, `stage`, `basis`).
- **How verified:** `tests/engine/grsibs.test.mjs` (G to K by hand, older projects, sizes), `tests/engine/grsibs-app.test.mjs` (crane, skew, each pressure rule through Report, drawings and KaTeX), `tests/engine/grsibs-guide.test.mjs` (the guide's examples unchanged), `tests/smoke/grs-ibs.mjs`, `tests/smoke/grs-ibs-send.mjs` steel and ps, `tests/check-syntax.mjs`.
