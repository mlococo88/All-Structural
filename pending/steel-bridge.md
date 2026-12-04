# Pending: Steel Bridge Design

Open items, decisions for the engineer and notes from other chats for `apps/steel-bridge/`. Rules and format: [README.md](README.md).

## Open (2026-12-03)

- None beyond the known limit below.
- 2026-12-04 (GAU, measured; offer, not requested): the refresh time after an input change is the girder analysis (engine/analysis.js, 6–7.7 s per girder line in headless Chromium; 5 lines on a new project ≈ 33 s of a 35–43 s Run all). Every other check module together takes < 0.5 s per line, so the per-group Auto-update boxes (fixlog GAU) save little while Flexure is on. Faster refresh would need the analysis itself to be quicker (e.g. profile the moving-load passes, reuse the analysis of lines with identical inputs): a separate task, with a check that no result changes.
- 2026-12-04 (found while testing GAU): `tests/engine/sb-section-fills.test.mjs` "SFIL 2: off is byte-identical to the drawings before the setting" fails on main before GAU too (1b3c3e63): the paper-B sheets (`built-in|B|cover`, `plan`, `plan2`, `erect`, …) differ from its pinned reference, most likely the intended SBELB change (#1845, paper B sheets refitted). Check, then move the test's reference past #1845 (test only).

## Audit list (moved from PENDING.md §1a, 2026-12-03)

Checked against the code on 2026-12-02. Items found done or only about the archived single-file app were closed (the comparison table, docs/steel-bridge-comparison.md, marks them). Each question names where it is detailed. **Q** = a question that can change computed results; **S** = a sign-off of something already built and stated in the tool (no result change expected).

**Calculation questions (Q)**
- Known limit (engineer 2026-12-03: build when a project needs it): noncomposite girder in reverse curvature, LTB of both flanges (6.10.8.2.3 / A6.3.3) not built (C-26 / O13).

**Decided 2026-12-03 (engineer):** construction R_h keeps the computed value (6.10.1.10.1) at deck placement (fixlog SBDEC6); diaphragm fatigue (GD9) a note in the tool, not checked (SBDEC6); the rating options MBV-1, LPR 1, 2, 5, 6, 8 and MBV 1, 3, 5–8 stay options the user sets, with the current defaults (SBDEC6). The other audit questions were accepted as built or built (fixlog SBAPPR4, which lists them; the tensile portion #1368 kept as built at the engineer's request to use judgement). Also: MassDOT mountable sidewalk takes the two live-load cases (GD16, fixlog MCURB); MassDOT "two adjacent beams" negative share set to 0 (GD14, fixlog GD14); accepted as built (fixlog SBAPPR5): RCURB m on LL+IM only, GD15, GD17, GD20, the skew f_ℓ items #1642 (2), (3), (5)–(9), N3, N4 (2) and (4), BEFF (1), (2), (4), SBALLOW2, LGA mapping D1–D9 (#1643, also SBAPPR4).

**Decided 2026-12-02 (engineer):** every sign-off of the audit (no result change) approved as a group, listed in fixlog/steel-bridge.md SBAPPR3; LLDF section stays at mid-span (C-10 closed); CP2 at stiffener / connection-plate weld toes stays with the Fatigue tab's Cp-stiff detail, the Shear tab notes it (C-30 closed).

**Larger work (offered; engineer 2026-12-03: none requested now except "both LL deflection cases shown", built in #1830)**
- Auto design parity on the 15 pending projects (C-25, F-14).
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
- 2026-12-03, from the LL & DL Distribution chat: **[CALC]** MassDOT superimposed dead load (curbs, railings, sidewalks, median; MassDOT Bridge Manual Part I 3.5.3.4) is distributed by the pile-cap analogy to every beam here (engine/loads.js `dead`: `pile` for every 'pilecap' row), while lldf.html distributes it by beam class since 2026-12-01 (rule `md353`): the pile-cap share for the exterior beams, the 1st interior roadway beam and the sidewalk beams, P/N_b for the other interior beams (and for the exterior safety-curb beam under the pedestrian load, 3.5.3.5). **Engineer 2026-12-03: switch this app to the by-class rule, MassDOT bridges only** (owner / method MassDOT; AASHTO equal and RIDOT 60/40 unchanged; a row set to "MassDOT pile-cap" by hand keeps the plain pile cap, as lldf.html). Lowers DC2 on the inner interior beams: §4 callout. Check case (lldf fixlog I4): 7 girders at 9 ft, overhangs 3.5 ft, 0.5 klf railings 0.75 ft from each edge: B3 DC2 0.2019 → 0.1429 klf (2 × 0.5/7); B1 0.3199, B2 0.2609 unchanged.
- 2026-12-04, from the LL & DL Distribution chat (LLDF-SAVG): **[CALC]** lldf.html now evaluates every S-based LLDF equation at the average spacing S_avg = ΣS_i / (N_b − 1) (engineer 2026-12-03; AASHTO C4.6.2.2.1), with a warning when a bay differs from S_avg by more than 25 %. This app's own LLDF (engine/lldf.js) does not set the new shared option `p.spacingBasis = "avg"` and keeps each girder's own adjacent spacing, so the two tools differ for non-uniform spacing (the DF hand-off from lldf.html now carries the S_avg factors). Question for the engineer: use S_avg here too (set the option where engine/lldf.js builds its LLDF parameters, a §4 change), or keep per-girder spacing in this app?
- 2026-12-04, from the steel-bridge paper-B drawings chat (SBELB): Drawings tab, DESIGN SUMMARY sheet (papers D and B; `engine/sheets.js` `summTab`/`summary`): the GOVERNING LOCATION column of the field splice row shows TeX, e.g. `FS1 AT 100.00 FT, P${}_{FY}$, INNER (BOT…`: the location text comes through the report's `tt()` (`report/builders.js`, anchor `const tt = t => String(t == null ? '' : t).replace(/_\{?`) and the sheet does not pass it through `plain()` as it does the check title. Display only (no computed value). Suggested fix: `plain()` on the location cell too.
- 2026-12-04, from the steel-bridge paper-B drawings chat (SBELB): Drawings tab previews (and the printed sheets): non-ASCII characters in sheet texts (Δ, ≤, φ, ℓ in the check titles of the DESIGN SUMMARY, CF3 "ℓ/r ≤ 140") show as the DXF escape `\U+0394` etc.: `SharedDxf.str` (`shared/dxf.js`, anchor `.replace(/[^\x20-\x7e]/g, c => '\\U+'`) writes them for the DXF (correct there: CAD decodes them) and the SVG preview draws the escaped text as it is. Display only. The fix is in the shared file (decode `\U+XXXX` in the SVG/print text), so it needs its own shared-file PR (CLAUDE.md §3: run the tests of every tool that loads `shared/dxf.js`).
