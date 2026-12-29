# Fix log: Suspension Bridge Deflection Theory

`Suspension Bridge Deflection Theory.html`. Entry format: [README.md](README.md).

## 2026-12-17 — PR #2096: https://github.com/mlococo88/All-Structural/pull/2096 (claude/suspension-deflection-theory, new tool)

New tool. One main cable and the stiffening truss it carries (2D), three spans (side spans suspended or not), backstays.

- **Engine** (inline script between `/* SUS-ENGINE-BEGIN */` and `/* SUS-ENGINE-END */`, no DOM):
  - `susGeom`: H_w = wL²/8f; side-span sag f₁ = f(L₁/L)² (same w and H); chord-area truss I = A_t·A_b/(A_t + A_b)·(12d)²; L_s = Σ∫sec³φ dx and L_t = Σ∫sec²φ dx (Simpson) over all spans and backstays.
  - `susSolve` (deflection theory): per span M″ − c²M = −(p − h·k), c² = H/EI, M = 0 at the span ends; closed-form Green's function in exponential form (`susG`, no overflow up to cL ≈ 700); v = (M₀ − h·y − M)/H; h from the cable-length condition h·L_s/(E_c·A_c) + ω·Δt·L_t = Σ k∫v dx, iterated with H = H_w + h.
  - `susElastic`: first-order (elastic) theory, M = M₀ − h·y, deflections from EI, same cable-length condition, for comparison.
  - `susILctx` / `susIL` / `susEnvAt` / `susEnvelope`: linearized influence lines (H fixed: H_w, or H_w + h with the lane on every suspended span), lane on the positive / negative areas, truck scanned both ways (HL-93 rear spacing 14 ft and the maximum), HS20-44 lane with 18 / 26 kip; every governing moment placement re-solved by the full theory. Temperature ±Δt added with the sign that increases each effect.
  - `susHangerIL` / `susHanger`: hanger reaction influence line of the truss as a continuous beam on rigid hangers (three-moment equation, 12 spans), truck + lane, dead load w_d·s.
  - `susCable`: T = H·sec φ at the towers, midspan, side bents, backstays; DL and DL + max h (+ temperature).
- **Basis:** classical deflection theory (Melan; Steinman, A Practical Treatise on Suspension Bridges, 1929; Timoshenko 1930 for the cable-length condition). Live load AASHTO LRFD 10th Ed. (2024) 3.6.1.2 (HL-93), 3.6.1.3.1 (lane on like-sign areas), 3.6.2.1 (IM on the truck); or AASHTO Standard Spec. 3.7.6 HS20-44 lane loading.
- **Check cases** (tests/engine/sus-deflection.test.mjs): H_w = 9.6 × 2000²/(8 × 200) = 24,000 kip; f₁ = 28.125 ft; I = 4.5×10⁶ in⁴; Green's function against a finite-difference solve and sinh(7)sinh(3)/(0.01 sinh 10); full-span uniform load on an inextensible cable gives h = pL²/8f = 1,600 kip and M ≈ 0; elastic theory, midspan point load: h = 25PL/128f = 195.3 kip, M = PL/4 − h·f = 10,937.5 kip-ft; deflection theory → elastic theory for a very stiff truss; influence lines equal the H-fixed solution; hanger reaction line = 1.0 at the hanger, area = s.
- **How verified:** `node tests/engine/run.mjs sus-deflection` (10 passed); every output tab opened headless (HL-93, HS20, side spans not suspended, temperature) with no page errors; screenshots checked.
- **Saved data:** new keys `susbridge.v1.model`, `susbridge.v1.ui`.
- **Open items:** see `pending/Suspension Bridge Deflection Theory.md`.

## 2026-12-17 — PR #2097: https://github.com/mlococo88/All-Structural/pull/2097 (claude/suspension-safety-factors, SFC: breaking strength and factors of safety)

- **Where:** engine `susStrength`, table `SUS_A586`, function `susA586` (anchor `/* Breaking strength and factors of safety (SFC, 2026-12-17).`); defaults `cable.str` and `hanger` in `susDefaultModel`; inputs "Main cable breaking strength" and "Hanger breaking strength" (Cable & dead load tab); output: Cable tab (FS column, card "Main cable breaking strength and factor of safety"), Hangers tab (tile, card), Summary, Report §1, §7, §8.
- **Before:** no strength check (tensions and stresses only). **After:** FS = F / T, unfactored, working-stress basis.
  - Main cable: F = n_w·(π d_w²/4)·f_u·(1 − loss), or F entered; checked at every point of the tension table with T for DL + max h (and + temperature).
  - Hanger: F_h = parts × F₁; F₁ from ASTM A586 Grade 1, Class A coating throughout (tons × 2 = kip, 1/2 to 2 in), or entered (e.g. A603 rope); T = DL + LL of the local method.
  - Required FS: inputs (defaults 2.5 cable, 3.0 hanger: owner's criteria). Strength loss: input (NCHRP Report 534 evaluation).
- **Governing provision:** working-stress factor of safety on breaking strength (NCHRP Report 534 for existing parallel-wire cables; FHWA primer FHWA-IF-11-045 notes LRFR does not apply to the cables). A586 values from a supplier catalog listing of the A586 table: **check against the ASTM A586 edition of the bridge** (pending log).
- **Check case** (tests/engine/sus-deflection.test.mjs, "factors of safety (SFC)"): a_w = π(0.196)²/4 = 0.030172 in²; A = 13,250 × 0.030172 = 399.78 in²; F = 399.78 × 220 = 87,951 kip; governing point (left side span at the tower) DL + LL T = 27,627 kip → FS = 3.18 ≥ 2.50 OK. Hanger: 2 in A586 = 245 tons = 490 kip; 4 parts = 1,960 kip; T = 527.3 kip → FS = 3.72 ≥ 3.00 OK. 10 % loss → F = 79,156 kip.
- **How verified:** engine tests (11 passed); headless page with both strength modes, no page errors; screenshots of the Cable and Hangers tabs checked.
- **Saved data:** new fields only; older saved projects get the defaults (merge with the default model). Keys unchanged.

## 2026-12-17 — PR #2098: https://github.com/mlococo88/All-Structural/pull/2098 (claude/suspension-primer, PRIM: Primer tab)

- **Where:** new output tab "Primer" (`OT` list, render map key `pri`), function `rPrimer` with helpers `kx` / `kd` (anchor `/* ---------- primer (PRIM, 2026-12-17)`).
- **What:** a narrative reference written from the engineer's design discussion: parts and load path; cable statics (H, sag ratio, T = H sec φ, tension over the saddle); saddles, towers and unbalanced pull; elastic vs deflection theory, characteristic length, cL charts, the S-shape and the iteration; truss chord / diagonal forces, stringer joints; hangers (local method, socket fatigue); expected agreement with FE; wind (lateral system and chords, Moisseiff–Lienhard, uplift, vortex / flutter, wind tunnels, fairings, ratings); safety factors and NCHRP Report 534; where the cable governs and the saddle (inferred strength, wire bending σ ≈ E r_w / R, lateral pressure, zinc); precedents for modifying towers; references. Rules of thumb are marked as such, with a note to confirm them.
- **Result change:** none (display only; no computed value or saved data touched). The page uses the project's sag ratio and cL where it quotes them.
- **How verified:** `node tests/check-syntax.mjs`; headless page, Primer tab opened, no page errors; screenshots checked.

## 2026-12-17 — PR #2099: https://github.com/mlococo88/All-Structural/pull/2099 (claude/suspension-reactions, RXN: tower, side bent and anchorage reactions)

- **Where:** engine `susReactions` (anchor `/* Reactions (RXN, 2026-12-17)`); UI `rxnTable`, `rxnSteps`, card "Reactions at the towers, side bents and anchorages" on the Cable tab (id `cabRxn`), Summary lines, Report §7.
- **Before:** no reactions. **After** (one cable, unfactored):
  - Cable force on a support V = (H_w + h)·k, k = slope of the cable arriving − slope leaving (rising toward the support). Tower: k = 4f/L + (tan α + 4f₁/L₁). Side bent: k = tan β − (tan α − 4f₁/L₁). Anchorage: horizontal pull H_w + h toward the span, uplift (H_w + h)·tan β, pull along the backstay (H_w + h)·sec β. Temperature h added when Δt ≠ 0. Dead-load cable slopes used (live-load slope change at the supports neglected).
  - No net horizontal on towers or bents (H equal in all spans, the existing assumption).
  - Truss end reactions: DL = w_d·s/2 per truss end (deck between the support and the first hanger); LL = envelope end shear per truss end, summed at a tower (conservative).
- **Check case** (tests/engine/sus-deflection.test.mjs, "reactions (RXN)"): tower k = 0.4 + 0.25333 + 0.15 = 0.80333, V_DL = 24,000 × 0.80333 = 19,280 kip; side bent k = 0.4 − 0.10333 = 0.29667, V_DL = 7,120 kip; anchorage H = 24,000 kip, uplift 9,600 kip; ΣV_DL = 33,600 kip = 9.6 × 3,500; truss DL at a tower 2 × 8.0 × 50/2 = 400 kip. With h = 1,621 kip: tower 20,582 kip, anchorage pull 25,621 kip horizontal, 27,595 kip along the backstay.
- **How verified:** engine tests (12 passed); headless page, no page errors; Cable tab screenshot checked.
- **Saved data:** unchanged.

## 2026-12-17 — PR #2100: https://github.com/mlococo88/All-Structural/pull/2100 (claude/suspension-hanger-geometry, HGEO: roadway profile and hanger lengths; TMEM: truss panel geometry and member forces)

- **HGEO — where:** engine `susDeckZ`, `susCableY` (the UI `cableElev` now calls it), `susHangerGeom` (anchor `/* Hanger geometry (HGEO, 2026-12-17)`); inputs Geometry tab "Roadway profile" (`geom.vc`) and "Hangers" (`geom.ec`, `geom.ed`, `geom.sock`, `geom.hmin`); Hangers tab card "Hanger geometry and lengths" (id `hngGeo`), Summary, Report §1 and §8; Elevation drawing puts the truss, hangers, lane and axles on the profile.
  - Roadway: one parabola from the left side-span end to the right one, z = 4eX(L_T − X)/L_T², datum = roadway at the side-span ends (h_T, h_A are now described as heights above that datum; values unchanged, level by default e = 0).
  - Hangers at s, symmetric about each suspended span's midpoint. Pin to pin = (Y_cable − e_c) − (z − e_d); rope = pin to pin − socket deduction; flagged when shorter than the input limit.
  - No change to the deflection-theory forces (truss built to the profile; stated in the tool).
  - Check case: e = 4 ft, main-span midspan hanger: cable 10 ft, roadway 4 ft, pin to pin 10 − 1.5 − 4 = 4.5 ft; at x = 500: cable 60 ft, roadway 4·4·1250·2250/3500² = 3.6735 ft, pin to pin 54.8265 ft.
- **TMEM — where:** engine `susTrussLayout`, `susMembers` (anchor `/* Stiffening truss members (TMEM, 2026-12-17)`); input `truss.type` (Pratt / Warren with verticals; panel input renamed "Panel length, p", same key); new output tab "Truss members" (`rMem`, `memSteps`, `wireMem`), Report §8a.
  - n = round(L/p) panels of L/n. Method of sections with the truss as a deep beam: chord = ∓ M/d at the opposite panel point, diagonal = ± V/sin θ (V at mid-panel), Pratt vertical from the shear of the panel whose diagonal ends at its bottom node; Warren verticals: panel-point load only (not computed). Live-load influence lines (linearized, H = the envelope's H), lane on like-signed parts, truck scanned (1/4-ft refine), × DF and IM; temperature ± added when given.
  - Check case: 2,000 ft / 25 ft = 80 panels, sin θ = 0.70711; L20–L21 = M_max(500)/25 = 20,339/25 = 814 kip; U20–U21 = −M_max(525)/25; U20–L21 = V_max(512.5)/0.70711.
- **How verified:** engine tests (14 passed); headless page with e = 6 ft and both webs, no page errors; screenshots of the Truss members, Hangers and Elevation tabs checked.
- **Saved data:** new fields only (defaults merged into older saves); keys unchanged.

## 2026-12-17 — PR #2101: https://github.com/mlococo88/All-Structural/pull/2101 (claude/suspension-animation, ANIM: truck animation and force contours)

- **Where:** Elevation & truck tab: Play / Pause button and speed (150 / 400 / 900 ft/s, wraps at the end), "colour by force" checkbox; helpers `ramp`, `tAt`, `MAt`, `cabSlope`, `contourScales`, `colorBar`, `contourLegend`, `ANIM` / `stopAnim` (anchor `/* force contours on the elevation (ANIM, 2026-12-17) */`); `elevSVG` draws the cable, hangers and truss chords in colour when the box is ticked.
- **What is coloured** (display of existing results, no new calculation): cable T = H·sec φ with H = H_w + h of the position and the dead-load slopes; hanger = w_d·s + (h·k + H·M/EI)·s (the existing smeared pull); chords top = −M/d, bottom = +M/d. Colour scales fixed for the run: dead load to dead load + the largest envelope effects (or the current case if larger).
- **Result change:** none. **Saved data:** UI preferences `contour`, `speed` added to `susbridge.v1.ui`.
- **How verified:** check-syntax; headless page: Play advanced the truck about 400 ft/s and wrapped, no page errors; frame screenshot checked.

## 2026-12-19 — PR #2103: https://github.com/mlococo88/All-Structural/pull/2103 (claude/sus-save-1219, SSAVE: the standard save)

- **Request:** engineer 2026-12-19, "save like i can with all the other apps". Display / storage only; no result change.
- **Where:**
  - `<head>`: `<script src="shared/projects.js">`, `shared/projects-ui.js`, `shared/github-sync.js` after `shared/steps.js`; CSS after `#hdrBtns button:hover` (`#hdrBtns button:disabled`, `body dialog.spLib,#hdrBtns button.spChip[data-sp]{font-family:var(--font-ui);}`).
  - Header: `<button … id="bNew" …>New (example)</button>` removed (its action is the card's New: `newProject`).
  - `save()`: after the write, `if (SSV) SSV.soon();` (one undo step per change, 400 ms debounce); `let SSV = null;` after it.
  - `IN`: new first entry `{ tab: 'proj', name: 'Project', save: true, cards: [{ t: 'Project', f: [['title', 'Title', '', 'txt']] }] }`; the same Title card removed from the end of the `an` (Analysis) tab.
  - `buildInputs()`: a `save` tab draws `<div class="sec"><div class="secHead">Save and open</div><div class="secBody" id="susSaveHost"></div></div>` first; after `showHide()`: `if (SSV) SSV.pb.mount($('susSaveHost'));`.
  - Input tab click: body moved to `showInTab(t)` (same behaviour; the chip uses it).
  - Header buttons: Export body moved to `exportJSON(name)` (same file text `{ app: 'susbridge', v: SUS_VERSION, model: M }`, indent 1; file name = name || title); `bImport` click = `SSV.pb.importJSON()` (asks on unsaved changes) else `fImport.click()`; `fImport` change: after the load `SSV.pb.setCurrent(null)` (an imported file is not the open saved project).
  - Block anchored `/* SSAVE (2026-12-19, engineer: "save like all the other apps")` before the final `buildInputs(); recalc(true);`: `SharedProjects.history` (get = `M` without `view`; set = merge over the defaults keeping the current `view`, `save(); buildInputs(); recalc(true)`), `mapStore(localStorage, 'susbridge.v1.projects', { time: i => i && i.savedAt || null, sort: 'saved' })`, Undo / Redo buttons before Print report, `projectBar` (snapshot / snapOf = `SharedProjects.canon(…, ['view'])`, save = `{ savedAt: ISO, model: copy of M }`, open = merge over the defaults then `save(); buildInputs(); recalc(true)`, New = `susDefaultModel()`, `fileButtons: [bExport, bImport]`, `headerSave: false`, chip → Project tab, `askUnsaved: 'always'`, `cloud:{tool:'suspension-bridge',label:'Suspension Bridge Deflection Theory',space:1,toFile:i=>({app:'susbridge',v:SUS_VERSION,model:i.model}),fromFile:…}`).
- **Saved data:** `susbridge.v1.model`, `susbridge.v1.ui` and the Export / Import JSON format unchanged. New key `susbridge.v1.projects` `{ name: { savedAt, model } }`; GitHub files `projects/suspension-bridge/<name>.json` = the Export JSON file.
- **Check case:** example bridge → Save as "A" → change f 200 → 210 → Undo: results equal the f = 200 ones; Redo: f = 210 again; Saved projects → Open "A": f = 200 results. Main vs branch: model, `CASE` and `ENV` JSON identical on load, after a change, on main's autosave and after an old-file import (tests/smoke/sus-save.mjs).
- **How verified:** tests/smoke/sus-save.mjs (with project-library.mjs --tool sus), home-projects / home-sync / github-sync-tools for `sus`, check-syntax; screenshots at 1280 and 390 px.
- **Other copies:** `shared/project-registry.js` entry `suspension-bridge` repeats key / time / sort / tool / label / space / toFile.

## 2026-12-19 — PR #2104: https://github.com/mlococo88/All-Structural/pull/2104 (claude/sus-profile-1219, VPRF: roadway profile by grades and a vertical curve; cable-below-roadway warning)   [§4: added option, default unchanged; engineer "Add both", 2026-12-19]

- **Model:** `susDefaultModel().geom` after `vc: 0`: `prof: 'para'`, `grade: 0, Lvc: 0` (old saves merge to these: the parabola). Engineer 2026-12-19, "Assume symmetry in the app": the grades profile is symmetric (g₁ = +g, g₂ = −g, PVI at the main-span center); no g₂ or PVI-station input.
- **Engine — before:** `function susDeckZ(m, G, X) { const T = G.Xend, e = +m.geom.vc || 0; return X <= 0 || X >= T ? 0 : 4 * e * X * (T - X) / (T * T); }`
  **after:** `if (m.geom.prof === 'gvc') return susGradeZ(m, G, Math.min(Math.max(X, 0), G.Xend)).z;` then the same parabola. New `susGradeZ` (anchor `/* Roadway profile by grades and a vertical curve (VPRF`): g1 = grade/100, g2 = −g1, X_PVI = L1 + L/2; z_PVI = g1·X_PVI; BVC/EVC = X_PVI ∓ L_vc/2; X ≤ BVC: g1·X; on the curve g1·X + (g2 − g1)(X − BVC)²/(2L_vc); X ≥ EVC: z_PVI + g2(X − X_PVI); grades in % / 100. New `susDeckRange` (parabola: min(0, e) / max(0, e) exactly; grades: 401 samples) and `susCableClear` (each span at 400 steps plus every hanger; lowest point where cable − roadway < 0).
- **UI:** Geometry "Roadway profile" card: select `geom.prof`, rows `geom.grade`, `geom.Lvc` shown for prof 'gvc', `geom.vc` for 'para'; the card note states the symmetry assumption and that h_A1 and h_A2 are from the same datum (the roadway at both side-span ends). `elevSVG` extent: `const zr = susDeckRange(M, G), top = Math.max(g.hT, g.hA1, g.hA2, zr.max) + 25, bot = zr.min - d - 70;` (was `Math.max(..., (+g.vc || 0))` / `Math.min(0, +g.vc || 0)`). `recalc`: `CLR = susCableClear(M, G, HG); $('errBox').innerHTML = clearHTML(true);` `clearHTML(short)`: one line in #errBox, full text first on the Summary (span, X, x, depth below, cable / roadway, datum hint, roadway at the towers); #errBox links work (its own click handler). Hangers tab: `profZ`, `profSteps`, `profCheck` ("Roadway profile" steps and the Check line) before the shortest-hanger steps; the shortest-hanger z step uses `profZ` for grades. Assumption line and Report input row follow the profile.
- **Rule (warning):** dead-load cable centreline not below the roadway profile (clearance 0; the truss top chord is at the roadway in this tool; engineer 2026-12-19: "Keep zero clearance for the cable warning"). Display only.
- **Check case:** L1 = L2 = 750, L = 2,150, g = 4 % (+4 % / −4 %), L_vc = 1,500 at midspan: z = 30.0 at both towers, 58.0 at midspan, 0 at the right end; h_T 282.1, f 219.5, e_c 1.5: pin to pin 3.10 ft (midspan), 57.252 ft (x = 575), 159.332 ft (x = 225). Warning: h_T 250, f 220, e 50 → main span, X = 1,750, 20.00 ft below; h_T 282.1, f 219.5, e 58 → none.
- **How verified:** tests/engine/sus-deflection.test.mjs (16 passed); tests/smoke/sus-profile.mjs (main vs branch identical on the example and three old saves; warning on / off; the option through the inputs) and sus-save.mjs; screenshots of the Summary warning and the Hangers tab steps.
- **Saved data:** new fields with defaults only; keys and file format otherwise unchanged.

## 2026-12-19 — PR #2105: https://github.com/mlococo88/All-Structural/pull/2105 (claude/sus-stages-1219, STG: cable stages: cable only, + dead load, + live load)   [§4: new calculation (stage 1); stages 2 and 3 report existing values]

- **Request:** engineer 2026-12-19, "cable geometry and load at different stages, cable only, cable plus DL, then final"; final = DL + live load; a table and an overlaid drawing per stage.
- **Engine (new, before `/* SUS-ENGINE-END */`, anchor `/* Cable stages (STG, 2026-12-19`):** `susSagBelowChord`, `susCableRowsAt(m, G, H, r)` (susCable's points, sags × r; r = 1 gives susCable's T dead / T DL + LL), `susStage1` (P = Σ k p L³/12 with p = −w_d, Q = Σ k² L³/12, a = L_s/(E_c A_c), h₁ = [−(aH_w + Q) + √((aH_w + Q)² + 4aP)]/(2a), H₁ = H_w + h₁, r = (w_c/w)(H_w/H₁); ok only with w_c > 0 and H₁ > 0), `susStages(m, G, env, HG)` (stage 3: H_w + h_max with h_max = env.h.maxX ?? env.h.max, deflection from susSolve(susEnvLoads(m, env.eh, 'max'), { N: 80 })). No existing function changed.
- **UI:** `stg()` (cached on ENV / HG / G; ENV only when not stale), `stagesSVG`, `stagesCard`, `stageSteps` (anchor `/* ---------- cable stages (STG`); Cable tab card `#cabStg` after "Cable tension"; Calculations section "6. Cable stages"; Report `§7a Cable stages`; CSS `.tbl .dlt`; `window.__sus.STG`.
- **Basis:** the tool's cable-length condition (Timoshenko 1930; Steinman 1929) with EI = 0; no new code reference.
- **Check case (example):** P = −2,358,333 kip·ft, Q = 117.917 ft, a = 4,203.8/11.2×10⁶ = 3.7534×10⁻⁴, h₁ = −19,732 kip, H₁ = 4,268 kip, r = 0.93719, f₁ = 187.44 ft (rise 12.56 ft to stage 1), side sag 26.36 ft, hanger X = 1,250 ft: 69.42 ft (stage 2: 60.00), T main at tower 4,558 / 25,849 / 27,595 kip.
- **How verified:** tests/engine/sus-deflection.test.mjs (17 passed); tests/smoke/sus-stages.mjs (main vs branch identical; card, drawing, links, Report); sus-profile.mjs, sus-save.mjs.
- **Saved data:** none.

## 2026-12-19 — PR #2106: https://github.com/mlococo88/All-Structural/pull/2106 (claude/sus-thermal-1219, THM: temperature case on its own, AASHTO Procedure A range, truss end movements)   [§4: added options; entered Δt (default) unchanged; engineer "Add all three"]

- **Model:** `temp: { dt: 0 }` → `temp: { dt: 0, src: 'entered', climate: 'moderate', Tset: 68, alpha: 6.5e-6, brg: 'one' }` (old saves merge to these: entered ±Δt as before).
- **Engine (new, before `/* SUS-ENGINE-END */`, anchor `/* Temperature (THM, 2026-12-19`):** `SUS_TEMP_A` (Table 3.12.2.1-1 steel: moderate 0 to 120 °F, cold −30 to 120 °F), `susTemp(m)` → { dp = +Δt, dn = −Δt magnitude } (entered: both = temp.dt; AASHTO: T_max − T_set, T_set − T_min), `susTrussMove` (α_s Δt L, brg 'one' all at the expansion end, 'mid' half at each end), `susTempCases` (susSolve with dt = +dp and −dn, no load).
- **Before / after (separate +Δt / −Δt):**
  - `susEnvelope`: `const dt = +m.temp.dt || 0; if (dt) { tp = susSolve(…{ dt }), tn = susSolve(…{ dt: -dt }) … tmp = { dt, hp, hn, rows }` → `const TT = susTemp(m), dt = TT.dp; if (TT.any) { tp = susSolve(…{ dt: TT.dp }), tn = susSolve(…{ dt: -TT.dn }) … tmp = { dt, dp, dn, hp, hn, rows }`.
  - member forces (`memNeeded`): the same change; `rMem` / Report §8a: `!!(+M.temp.dt)` → `susTemp(M).any`.
  - texts: `'±' + fx(tm.dt, 0) + ' °F'` → `tdTxt()` (the same text when +Δt = −Δt); Cable tab Temperature card: "−" + `tmp.dn`.
- **UI:** Cable & dead load › Temperature: `temp.src`, `temp.dt` (entered), `temp.climate`, `temp.Tset` (AASHTO), `cable.omega`, `temp.alpha`, `temp.brg`; a sel row may carry a show condition in fd[5] (`showHide`). New output tab "Temperature" (`rThm`: table for ±Δt: h, H, sags, midspan movement of cable and truss, |M| max; deflection and moment diagrams; end-movement table; worked steps `tm.*`). Cable stages card: "Stage 2 with temperature (DL ± temp)". Calculations 7, Report §7b.
- **Basis:** AASHTO LRFD 10th Ed. (2024) Art. 3.12.2.1 and Table 3.12.2.1-1 (Procedure A; moderate = fewer than 14 freezing days a year, C3.12.2.1); Art. 6.4.1 (α = 6.5×10⁻⁶ /°F for structural steel). Unfactored; γ_TU per Table 3.4.1-1 in the user's combinations.
- **Check case:** L = 2,150, L₁ = L₂ = 750 (other inputs the example's), moderate, T_set = 68 °F: +Δt = 52, −Δt = 68 °F; h₊ = −6.5×10⁻⁶ × 52 × L_t(4,201.9)/(L_s/EA + B) = −360.0 kip, h₋ = +482.6 kip; main midspan drops 29.76 in / rises 38.78 in; main-span truss end movement 8.72 in / 11.40 in, range 20.12 in.
- **How verified:** tests/engine/sus-deflection.test.mjs (18 passed); tests/smoke/sus-thermal.mjs (main vs branch identical on an old save with Δt = 30 °F and on the example, incl. envelopes, Cable tension, Truss envelope and Truss members; the AASHTO option through the inputs); sus-stages, sus-profile, sus-save.
- **Saved data:** new fields with defaults only.

## 2026-12-19 — PR #2107: https://github.com/mlococo88/All-Structural/pull/2107 (claude/sus-tower-1219, TWR: tower spring, saddles fixed to the tower tops)   [§4: added option; "none" (default) unchanged; engineer "add a tower spring"]

- **Model:** `tower: { kmode: 'none', k: 1000, E: 29000, I: 2000, hb: 300 }` (none = saddles free, as before; 'k' = entered k_T kip/ft per cable; 'cant' = 3EI/h³, E ksi, I ft⁴ per cable, h ft base to saddle).
- **Engine:** `susGeom` adds `segs` (L_s, L_t of the segments L = s1 + b1, M = main, R = s2 + b2), `kT`, `TW` (existing fields unchanged). New (anchor `/* Tower spring (TWR, 2026-12-19`): `susTowerK`, `susSolve3` (tridiagonal), `susInv3`, `SUS_SEG`, `susSolveT`.
  - `susSolve`: first line `if (G.kT > 0) return susSolveT(m, G, loads, opts);` (none: the function below, unchanged).
  - Per segment i: h_i L_s,i/EA + ωΔt L_t,i − (A_i − h_i B_i) = Δu_i, Δu_L = δ1, Δu_M = δ2 − δ1, Δu_R = −δ2; k_T δ1 = h_M − h_L, k_T δ2 = h_R − h_M → [D_L+λ, −λ, 0; −λ, D_M+2λ, −λ; 0, −λ, D_R+λ] h = R, λ = 1/k_T, D = L_s/EA + B, R = A − ωΔtL_t; A_i, B_i with each span's own H = H_w + h_i; iterated.
  - `susElastic`: the same system with the first-order terms (spring only). `susILctx`: `sp: { Ds, Cinv, kT }` (spring only); `susILh(ctx, X, seg)`; `susIL` q 'hL', 'hR', 'd1', 'd2' and M/V/v with the span's segment h (spring only). `susEnvAt`: these q's are global (no station node). `susEnvelope`: `tw` (side h and δ envelopes, each placement re-solved); `tmp` adds `hsp`, `hsn`, `dlp`, `dln`.
  - `susCable`, `susReactions`, `susStages` stage 3: each point with its own segment's h when the spring is on (rows unchanged otherwise); `susReactions.tw` (δ, F = k_T δ, base moment F·h; temperature) and tower `Hun`.
- **UI:** Geometry card "Towers: longitudinal stiffness (tower spring)"; Elevation: `caseTwr` (h per span, δ, F); Calculations 4: `twrCaseSteps` replace the single-h step (spring only); Cable tab reactions: `twrTable`, ± unbalanced pull in the horizontal column, `twrRxnSteps`; Calculations "Tower spring", Report §7c; assumptions and stage-1 / temperature notes.
- **Source:** the tool's cable-length condition per segment (Steinman 1929; Timoshenko 1930), towers with fixed saddles as elastic supports (Pugsley 1957).
- **Stage 1 / temperature:** stage 1 (cable only) keeps the saddles free (erection: saddles set back and released); temperature uses the spring (per-segment ω Δt L_t,i).
- **Check case:** example bridge, k_T = 1,000 kip/ft, lane 0.64 kip/ft on the main span only: h_L = h_R = 1,137.56, h_M = 1,395.31 kip, δ1 = −δ2 = 0.2578 ft (3.09 in), F = 257.8 kip; independent finite-difference script (PR body) gives the same to 0.01 kip. k_T → 0: 1,369.90 kip in every span (= none); k_T → ∞: side h → 0. Cantilever 3(29,000·144)(2,000)/300³ = 928.0 kip/ft.
- **How verified:** tests/engine/sus-deflection.test.mjs (19 passed); tests/smoke/sus-tower.mjs; sus-thermal, sus-stages, sus-profile, sus-save (none = main).
- **Saved data:** new field `tower` with defaults only.

## 2026-12-22 — PR #2130: https://github.com/mlococo88/All-Structural/pull/2130 (claude/sus-fullVv-1222, FVV) — shear, deflection and truss member forces re-solved by the full deflection theory at the governing placements, as the moments; shear at the end of a loaded length corrected   [§4 calculation change]

- **Request:** pending item of 2026-12-17 (only the moment placements were re-solved); overnight run 2026-12-22.
- **Engine — where:**
  - `susSolve`, `susSolveT`: new option `hOnly` (`const out = opts.hOnly ? [] : per.map(…)`): the cable pull only, without the grids.
  - New `susValX(m, G, loads, r, sk, x, q)`: M, V or v at one station in closed form, the expressions of `susSolve`'s grid, each span with its own h when the tower spring is on.
  - New `susFull(m, G, e, o)`: `max` / `min` (linearized), `maxX` / `minX` (the same placement by the full theory), `maxG` / `minG` (the value used: the larger of the two for `il.gov` 'max', the full value for 'full').
  - `susEnvelope`. Before: `r.V = { max: eV.max, min: eV.min }; r.v = { max: ev.max, min: ev.min };`. After: `r.V = susFull(m, G, eV, …); r.v = susFull(m, G, ev, …)`.
  - `susMembers`: `lin(a, e)` returns the linearized, full and used member forces from `e.f = susFull(…)` (before: linearized only). `susReactions`: the truss end shears are the values used.
  - `susGxseg` (shear of a uniform load). Before: `return piece(a1, a2, x >= a2);` After: `return piece(a1, a2, x <= a1);`. With the section exactly at the end of the loaded length, the end ordinate of the influence line was taken on the wrong side of its jump (0 instead of 1), so V there was off by w·(a₂ − a₁)/72. Inside the span and away from the ends of the load nothing changes; M, v and h do not use it.
- **Model:** `il.gov: 'max'` (old saves merge to it). Input: Analysis tab, "Shear, deflection and member forces: value used".
- **UI:** Truss envelope: V and v linearized and full side by side, the value used in bold; the charts plot the value used, with the linearized shear dashed. Truss members: linearized and full tension / compression, temperature, and the value used. The worked member steps say which M or V is used. Influence lines: full-theory row for V. Summary, Report §6, §8a, assumptions and notes follow. `SUS_CALC` (calculation revision, on `window.__sus.calc`) lets the smokes compare results with main only between equal revisions.
- **Basis:** classical deflection theory, as for the moments (Steinman 1929; Timoshenko 1930): M″ − (H/EI)M = −(p − h·k), H = H_w + h, h from the cable-length condition for the placement itself. Live load AASHTO LRFD 10th Ed. 3.6.1.2, 3.6.1.3.1 (unchanged).
- **Check case (example bridge, V at the left tower, main span):** axles 42.56, 42.56, 10.64 kip at 1.75, 15.75, 29.75 ft, lane 0.64 kip/ft from 0 to 463.34 ft; h = 184.61 kip.
  - H = 24,184.6 kip, λ = √(906.25×10⁶/24,184.6) = 193.58 ft (L/λ = 10.3, so the shear line is e^(−a/λ)).
  - Axles: 42.177 + 39.234 + 9.124 = 90.53 kip. Lane: 0.64(193.58)(1 − e^(−2.3936)) = 112.58 kip. Relief: h·k·λ·tanh(L/2λ) = 184.61(0.0004)(193.58)(0.9999) = 14.29 kip.
  - V = 90.53 + 112.58 − 14.29 = **188.82 kip** (linearized, before: 186.27).
- **Before → after on the example (linearized → value used):** V max 186.3 → 188.8 kip (tower), 104.5 → 105.3 (midspan), side-span peak 202.5 → 206.1; v down 27.23 → 27.59 in (L/4), 25.26 → 25.30 in (midspan), 17.19 → 17.80 in (side midspan), peak 28.13 → 28.43; v up 15.11 → 15.49 in. Governing members, main span: top chord 814.7 → 833.4 kip, diagonal 248.1 → 250.7 kip, vertical 175.4 → 177.3 kip; side spans: top chord 973.4 → 1,005.8, diagonal 270.3 → 274.4 kip. Full below linearized (by up to 0.5 %) at some stations: V min, and v up in the side spans; there the linearized value stays.
- **Elevation tab, load case of the example:** V at the left tower −11.61 → 6.17 kip (`susGxseg`, lane on the whole main span: 0.64 × 2,000/72 = 17.78 kip).
- **How verified:** an independent finite-difference solution (Node, 1/8 ft grid, no code shared with the tool; three spans, saddles free and k_T = 1,000 kip/ft): 18 values of V and v agree within 0.001 %, and h to 0.01 kip. Engine tests: 23 passed (four new). Linearized values, moments and h of `susEnvelope` and `susMembers` on the example, L = 2,150 ft and the tower spring: identical to main. Run time unchanged (envelope 3.0 s, members 2.2 s in Node, before and after). Smokes sus-stages, sus-tower, sus-thermal, sus-profile, sus-save.
- **Saved data (§5):** new field `il.gov` with a default only; keys and file format unchanged.
- **Other copies:** none.

## 2026-12-22 — PR #2141: https://github.com/mlococo88/All-Structural/pull/2141 (claude/sus-accuracy-1222, ACC) — envelope search keeps the best truck position; lane area next to the section; exact lane integrals   [§4 calculation change: envelopes up to about 1 % larger on the example]

- **Problem (found while building FVV):** three numerical shortcuts in the live-load envelopes.
  1. `susEnvAt`, refinement of the truck position to 0.25 ft: every trial was compared with the scan's value, not with the best trial so far, so the last improved position was kept instead of the best (up to 2 to 4 ft off). Understates M, V, v and h.
  2. `susEnvAt`, shear: the influence line jumps by 1 at the section, but the ordinate just right of it was not a node, so up to one 2 ft step of lane was lost there; for HS20 the concentrated load was taken at the next node. The axles were placed only on the 0.25 ft grid, not at the section itself.
  3. `susGseg` / `susGxseg`: the lane integrals of the truss Green's function used Simpson's rule with 24 intervals per part, too coarse for a long lane on a flexible truss.
- **Where, before → after:**
  - Refinement (anchor `// ACC (2026-12-22): against the best so far`): `if (k === 'max' ? s > b.v : s < b.v)` → `if (k === 'max' ? s > best[k].v : s < best[k].v)`.
  - New block after it (anchor `// ACC: each axle exactly at the section too`): each axle at the station (just left and right of it for V), both directions, both rear spacings.
  - Nodes: `if (q === 'V') nodes.add(+(st.x0 + x + 1e-6).toFixed(6));`.
  - `susGseg`, `susGxseg` and the new helper `susGpart`: closed forms. Load left of the section, s = (a₁ + a₂)/2, e = (a₂ − a₁)/2: ∫G da = 2 sinh c(L − x) sinh cs sinh ce/(c² sinh cL), ∫∂G/∂x da = −2 cosh c(L − x) sinh cs sinh ce/(c sinh cL); load right of it: the mirror image; section inside the load: the sum of the two parts.
  - `SUS_CALC` raised to `2026-12-22 ACC`. The Influence lines note states the search resolution.
- **Basis:** unchanged (deflection theory; AASHTO LRFD 10th Ed. 3.6.1.2, 3.6.1.3.1: the vehicle and lane placed for the extreme effect).
- **Check case (example, V at the left tower, main span):** the governing truck has its rear 32-kip axle at the support. H = 24,184.1 kip, λ = 193.58 ft.
  - Before: axles at 1.75, 15.75, 29.75 ft: 42.56(0.9910 + 0.9219) + 10.64(0.8575) = 90.53 kip. After: at 0, 14, 28 ft: 42.56(1 + 0.9302) + 10.64(0.8653) = 91.36 kip.
  - Lane 0.64(193.58)(1 − e^(−463.34/193.58)) = 112.58 kip; cable relief 184.13(0.0004)(193.58) = 14.26 kip.
  - V = 91.36 + 112.58 − 14.26 = **189.68 kip** (before 188.82).
- **Before → after (value used; per truss, unfactored).** "Large bridge" = L 2,150, L₁ = L₂ = 750, f 219.54, h_T 282.14 ft, the other inputs the example's.

| | Example | Large bridge |
|---|---|---|
| M max, main span (kip-ft) | 20,778 → 20,778 | 20,714 → 20,720 |
| M max, side span | 25,145 → 25,145 | 24,542 → 24,542 |
| M min, main / side span | −13,140 / −16,328, unchanged | −13,070 / −15,775, unchanged |
| V max, main span end (kip) | 188.82 → 189.68 | 189.30 → 189.37 |
| V max, side span end | 206.08 → 206.91 | 204.04 → 204.98 |
| v down, main / side (in) | 28.43 / 17.80, unchanged | 30.93 / 17.35, unchanged |
| v up, main / side (in) | 15.49 / 13.14, unchanged | 17.04 / 12.71, unchanged |
| Worst chord (kip) | 1,005.8, unchanged | 981.7, unchanged |
| Worst diagonal (kip) | 274.40 → 274.43 | 271.46 → 271.49 |
| Largest change at any station: M / V / v | +0.11 % / +1.13 % / 0 | +0.23 % / +1.00 % / 0 |

  - All of these come from the search (items 1 and 2). The integral (item 3) changes no governing value by more than 0.003 % on either bridge.
- **Worst understatement over truss stiffness** (truss I × 0.02 to × 5, L/λ about 80 to 5, both bridges, 21 stations per span, values above 20 % of the span peak): M 0.5 % for L/λ up to 50 and 1.1 % at 73 to 80; V 1.4 % at L/λ 15, 2.5 % at 25, 3.5 % at 36, 6.2 % at 80; v 0.01 %. Integral alone: up to 0.17 % on M and 0.75 % on V at L/λ 80 (there V was overstated). A lane over a whole 4,000 ft span at L/λ = 100 had its end shear 47 % too high (Elevation tab load cases; −0.02 kip on the example).
- **How verified:** brute force, every truck position at 0.05 ft, both directions, rear spacing 14 and 30 ft, on an influence line coded separately (direct hyperbolic form, cable-length constant by numerical integration), with the lane area on the same grid: M at 18, V at 22 and v at 8 stations, eight stiffnesses, two bridges: the tool is within 0.01 % (before: M up to 0.4 % low, V up to 4.1 % low and 0.3 % high). Part of it is in the engine test (54 cases within 0.02 %, and the HS20 shear). The closed-form integrals against a 200,000-strip sum. Engine tests: 25 passed.
- **Saved data:** none. **Other copies:** none.

## 2026-12-22 — PR #2142: https://github.com/mlococo88/All-Structural/pull/2142 (claude/sus-springil-1222, SPIL) — tower spring: the influence lines hold each span's own H   [§4; tower spring only; saddles free unchanged]

- **Problem:** pending item of 2026-12-19 (TWR). With the tower spring on, each cable segment has its own h, but the influence lines that choose the placements used the main span's H (H_w + the lane h) in every span.
- **Where:** `susILctx(m, G, H)` → `susILctx(m, G, H, Hs)`: `parts[i].H = Hs[segment]` with the spring (`H` otherwise), used in c = √(H/EI), in the cable-length terms and in the unit-load h. `susILh`: `/ ctx.H` → `/ p.H`; `susIL` deflection: `/ ctx.H` → `/ P.H`. `susEnvelope`: the lane-on-every-span solution gives `Hs` = `r.Hs` (option "H_w only": H_w in every span, as before). Notes on the Influence lines, Truss envelope and Truss members tabs and Report §6 list the H of each span (`hTxt`). `SUS_CALC` raised to `2026-12-22 SPIL`.
- **Basis:** the tool's per-segment cable-length condition (TWR; Steinman 1929, Timoshenko 1930), linearized with H fixed.
- **Check case (example, k_T = 1,000 kip/ft):** lane on every span: h = 1,379 / 1,475 / 1,379 kip, so H = 25,379 / 25,475 / 25,379 (before: 25,475 in every span). Unit load at X = 200 ft (left side span) with H = 25,100 / 25,500 / 24,800 held: h_L = 0.51177, h_M = 0.09842, h_R = 0.08017 (one H of 25,500: 0.50751, 0.09763, 0.07967).
- **Before → after:** the placements were already right. Values used (full theory; moments, shear, deflection, members, h, tower movement) change by at most 0.001 % on the example and the L = 2,150 ft bridge with k_T = 1,000 and 10,000 kip/ft, and with L₂ = 500 ft. Linearized values move toward the full ones by up to 0.25 % (k_T = 1,000) and 0.8 % (k_T = 10,000, L₂ = 500 ft), e.g. side-span M min at midspan −13,538 → −13,567 kip-ft.
- **How verified:** independent finite differences (1/8 ft grid, no tool code): 48 influence ordinates (h of the three segments, M, V, v; six load positions) within 1.3×10⁻⁷; saddles free: every envelope value identical to before on the example and L = 2,150 ft. Engine tests: 26 passed (one new).
- **Saved data:** none. **Other copies:** none.

## 2026-12-22 — PR #2145: https://github.com/mlococo88/All-Structural/pull/2145 (claude/sus-drawing-1222, TWD, WVT) — tower-top movement drawn on the elevation (display only); verticals that carry only a panel-point load computed   [§4: new values where the table had none; every other member unchanged]

- **TWD (display only):** `elevSVG`, anchor `// TWD (2026-12-22)`. With the tower spring on, each tower is drawn leaning by δ of the load case (`CASE.delta`), at the same px per ft as the exaggerated deflections, over its dashed plumb outline, with an arrow and δ in inches. The cable and the hanger tops follow, linearly between the supports (drawing only). Saddles free: the drawing is unchanged. The cable tension colours use each span's own H with the spring on (before: the main span's in every span).
- **WVT — problem:** the vertical at a joint without diagonals (every vertical of a Warren web with verticals; the midspan vertical of a Pratt web with an even number of panels) was listed without a force.
- **WVT — where:**
  - New `susPanelLoad(m, p)`: live floor-beam load at a panel point. Stringers simply supported between floor beams, so the influence line is a triangle, η = 1 − |x|/p. HL-93 and custom: R = DF[(1 + IM)ΣPη + w·p]; HS20: R = DF(1 + IM_lane)·max(ΣPη of the truck, P_v + w·p).
  - `susMembers`: Warren `local` verticals and Pratt `!src`. Before: `{ local: true, max: 0, min: 0 }`. After: `pp(free)`: `free` = the joint without diagonals (Warren: L_j where panel j − 1 rises to U_j, else U_j; Pratt midspan: U_j). Floor beams at the top chord: −R (compression) where U_j is free, 0 where L_j is free. At the bottom chord: +R (tension) where L_j is free, 0 where U_j is free. By vertical equilibrium of the free joint.
  - Model `truss.fb: 'top'` (old saves merge to it); Truss input tab, "Floor beams frame into". Truss members tab: values, "From" text, tile, drawing colour, worked steps `mem.ptr`, `mem.pp`, assumptions; Report §8a.
- **Assumptions (stated in the tool):** floor beams at every panel point, framing into the chosen chord; stringers simple between them; the relief from a hanger at the same joint neglected; live load only (the dead floor-beam load w_d·p is given in the note, not in the table).
- **Governing provision:** statics (vertical equilibrium of a joint without diagonals); live load AASHTO LRFD 10th Ed. 3.6.1.2, 3.6.2.1; HS20 AASHTO Standard Spec. 3.7 (larger of truck and lane loading).
- **Check case (example, p = 25 ft, HL-93, IM 33 %, DF 1.0):** one 32-kip axle at the panel point, the other axles 14 ft away, η = 1 − 14/25 = 0.44: ΣPη = 32 + 0.44(32 + 8) = 49.6 kip; R = 1.33(49.6) + 0.64(25) = **81.97 kip**. Warren, floor beams at the top chord: U2-L2 (U2 has no diagonal) −81.97 kip, U1-L1 (diagonals meet at U1; L1 unloaded) 0. Before: no value. Pratt, 80 panels: U40-L40 −81.97 kip; before: no value.
- **How verified:** engine tests: 27 passed (one new: the hand values, both chords, panels of 10, 25 and 40 ft, HS20 with and without impact, and which verticals are concerned). Browser: elevation with the spring off (unchanged) and on, Truss members with the Warren web, Report. Smokes sus-tower, sus-profile, sus-thermal, sus-save.
- **Saved data (§5):** new field `truss.fb` with a default only. **Other copies:** none.

## 2026-12-22 — PR #2148: https://github.com/mlococo88/All-Structural/pull/2148 (claude/sus-hs20-1222, HS20T) — HS20-44: the larger of the truck and the lane loading for every effect (was lane loading only)   [§4: HS20 option only; HL-93 and custom identical]

- **Problem:** with HS20 selected the tool used only the lane loading (0.64 kip/ft with 18 kip for moment, 26 kip for shear). Over a short loaded length the HS20 truck gives more: unconservative for the hangers.
- **Rule and source:** the HS20-44 truck or the lane loading, whichever gives the larger effect, one or the other, never together. MBE 4th Ed. 6B.6.2 (HS20-44 truck or lane loading for LFR and ASR rating), 6B.6.2.2 (the standard HS truck), 6B.6.2.3 (the lane load where it gives greater effects than the truck), pp. 6-185 to 6-187; Fig. 6B.6.2-1 (8, 32, 32 kip, 14 ft, rear spacing 14 to 30 ft, the one that gives the largest effect). AASHTO Standard Spec. 3.7 (not in the local references).
- **Where, before → after:**
  - `susTruck`: for HS20 the standard truck, whatever the axle inputs hold. `susEnvAt`: the truck scan runs for HS20 too (rear spacing 14 and 30 ft); `HT` (truck alone) against `HL` (lane loading, as before), each with DF and the same impact setting; new `hs` (both values and which governs), `cfg.truck`, no lane segments where the truck governs, and `alt` (the loading not chosen). `susEnvLoads`: three axles for `cfg.truck`.
  - `susAltFull` (new), called by `susFull` and for M in `susEnvelope`: the loading not chosen is re-solved by the full theory too, and the larger value kept.
  - `susHanger`. Before: `if (l.type === 'HS20') { tr = (+l.Pv) * 1.0; cfg = { P: +l.Pv }; }` and T_LL = P_v + w∫η⁺. After: T_LL = max(ΣPη of the truck, P_v + w∫η⁺).
  - `susCaseLoads`, Elevation tab: with HS20, a choice of lane loading (as before) or the truck alone (`view.hs`).
  - `susPanelLoad` already took the larger (WVT).
  - Labels: option "HS20-44: truck or lane loading, whichever is larger (Standard Spec. 3.7)"; the impact box applies to either. Influence lines tab: both values and which governs. Hangers tab and Calculations 5: both worked (`hg.tr`, `hg.hl`, `hg.LL`). Report §1 (it listed IM for HS20 even with the impact box unticked; now "no impact").
- **Check case (hanger, s = 50 ft, DF 1, no impact):** infinite continuous beam on the hangers (support moments decay by √3 − 2 per span): 14 ft away η = 0.8541. Middle axle at the hanger: 32 + 0.8541(32 + 8) = 66.2 kip; the best position, a few feet off, gives **67.2 kip**. Lane loading: 26 + 0.64(59.1) = **63.8 kip** (before). DL + LL 463.8 → 467.2 kip; factor of safety 4.23 → 4.19. At s = 25 ft: 44.9 → 56.2 kip (+25 %).
- **Every other effect, example and L = 2,150 ft bridge (L₁ = L₂ = 750, f 219.54, h_T 282.14):** the lane loading governs moment, shear, deflection, cable pull, chords, diagonals, verticals and truss end reactions at every station and member; no value changes. The truck reaches at most 0.59 of the lane loading for shear (side span, midspan), 0.45 for moment, 0.23 for deflection, 0.08 for h. So the largest change on both bridges is the hanger live load, +5.3 %.
- **When it matters elsewhere:** very flexible trusses or short spans. Example with I/10 (λ 61 ft): still nothing. I/20 (λ 43 ft): shear up to +12.3 % (main-span ends), moment +5.9 % near the supports, diagonals +12.4 %, end chords +13.4 %.
- **How verified:** engine tests: 29 passed (two new: the hanger against an independent infinite-beam influence line at 25, 50 and 100 ft; envelopes against the brute-force scan with truck and lane loading, example and a 400 ft bridge). HL-93: every envelope, member, reaction and hanger value identical to before on four bridges. Smokes listed in the PR.
- **Saved data (§5):** none (`view.hs`, a view setting, absent = lane loading). **Other copies:** none.

## 2026-12-29 — PR: claude/fraction-input — number fields take fractions (FRAC)   [data entry]
- **Before:** Chrome and Edge drop "/" and a space typed in a number field, without a message: 3/4 was read as 34, 1/8 as 18, 1 3/4 as 134.
- **After:** 3/4, 1 3/4, 1-3/4 and -1/2 are read as 0.75, 1.75, 1.75 and -0.5; the field shows the decimal once it is left. Decimals are entered as before.
- **To re-apply:** `<script src="shared/fraction-input.js"></script>` in the head, before the tool's own scripts (right after `shared/popout.js` where the page loads it).
- No formula, factor, unit or saved format changed (governing provision: none, data entry). **Check:** type `1 3/4` in a dimension field and press Tab: it shows 1.75. Tests: `tests/smoke/fraction-entry.mjs`, `tests/engine/shared-fraction-input.test.mjs`. The script itself: `fixlog/shared-fraction-input.md`.
