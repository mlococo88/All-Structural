# shared/owner-geometry.js — fix log

## 2026-11-30 — PR: claude/owner-geometry-warn (OGW) — new shared file: the owner (DOT) geometry rules as WARNINGS
### Where
New file `shared/owner-geometry.js` (window.SharedOwnerGeometry; classic script, no DOM). Anchors: `const RULES = [`, `function check(owner, G)`,
`const MD_DECK = {`, `const SD = {`, `const lanes = w =>`. Loaded by `apps/steel-bridge/index.html` and `apps/ps-bridge/index.html`, each through
its own adapter `engine/ownergeo.js` (the app's geometry G; the file header lists every field).
### What (engineer's decisions 2026-11-30)
Every owner geometry rule is a live WARNING (or an advisory), never a check: no ratio, status, FAIL, chip count or verdict reads it and no
computed result changes. Each rule is written once (owner, id, article, value, the beam types it applies to, its text, its worked-step builder).
The limits (verified 2026-11-30 against the text copies of the manuals; articles cited, text paraphrased):
| Owner | id | Article | Limit | Applies to |
|---|---|---|---|---|
| RIDOT | deck.oh | BDM (April 2026) 9.4.1.4 | o ≤ min(d, S/2, 4 ft; 3 ft for a steel fascia I-girder with d < 5 ft) | every beam type |
| RIDOT | deck.oh06 | 9.4.1.4 | o/d ≤ 0.6 | steel fascia I-girders |
| RIDOT | br.width | 2.2.1.7 | sidewalk ≥ 5 ft clear of the curb; shoulder (W_cc − 12 N_L)/2 ≥ 4 ft (5 ft preferred, a note); lanes 12 ft preferred (a note: not an input) | all |
| CTDOT | deck.oh | BRSDM R1 (2024) V2 9.7.1.5 | o ≤ min(4 ft, member depth; a prestressed beam: the beam depth only, decided 2026-11-30); over 4 ft: special forming note | all |
| CTDOT | sw.min | V2 13.11.2 | sidewalk ≥ 5 ft clear of the curb (the curb width setting, 6 in; decided 2026-11-30) | all |
| CTDOT | deck.min | V2 9.7.1.1 | CIP deck ≥ 8.5 in (top 0.5 in dead load only) | with a CIP deck |
| CTDOT | deck.hmin | V2 9.7.1.1.1CT | haunch ≥ 1 in (2 in prestressed bulb tees); 4–6 in reinforced, > 6 in designer-detailed (advisories) | with a CIP deck |
| CTDOT | nb.min | V2 2.5.4.1 | ≥ 4 stringer lines | all |
| CTDOT | sp.min | V2 C2.5.4.1 (commentary) | plate girder spacing ≥ 9 ft (advisory) | steel plate girders |
| CTDOT | skew.butt | V2 5.12.2.3.1 | butted deck units skew ≤ 45° | adjacent boxes and deck units |
| CTDOT | sd.mand | V2 2.5.2.6.3 | AASHTO Table 2.5.2.6.3-1 depths mandatory | all (the rows below) |
| CTDOT | road.28 | V2 2.3.3.3 | clear roadway ≥ 28 ft, sidewalks not counted, behind the CTDOT setting "State-maintained highway, 2 or more lanes" (default on; decided 2026-11-30) | all |
| CTDOT | curb.h | V2 13.11.2 | bridge curb height = the approach curb reveal (CTDOT setting "Approach curb reveal", default 6 in; an advisory; decided 2026-11-30; the bridge curb height = the sidewalk thickness: pending) | all |
| MassDOT | skew.std | Part I 2.3.4.1 | > 40° advisory (standard details may need modification), > 50° warning | all |
| MassDOT | skew.ps45 | 2.3.6.2, 2.3.6.4 | > 45° not recommended | adjacent deck / box beams, spread box, NEBT, NEDBT |
| MassDOT | sd.ratio | 3.6.1.3 | L/(beam + design slab) ≤ 21 preferred (advisory), ≤ 25; L/d_steel ≤ 30 | steel |
| MassDOT | deck.tab | 3.5.2.1; Part II Dwg. 7.2.1, 7.2.2 | t_s ≥ the table (by the next 0.5 ft spacing row); spacing outside 5–15 ft: advisory (AASHTO 9.7.3) | steel; NEBT and 36 / 48 in box beams |
| MassDOT | sw.ubiu | 2.3.3.4 | sidewalk > 12 ft (advisory, inspection reach) | all |
| MassDOT | oh.tab | Part II Dwg. 7.3.6, 12.0.2 notes 4, 9 | steel 3'-0" from the ℄; box 2'-6" from the outside face; NEBT 2'-0" from the top flange edge; NEXT 3'-6" ("outside the MassDOT Part II deck tables (max … for <type>): design the overhang to AASHTO Section 13 (Part II Dwg 7.3.6)", box / NEBT from the beam face / top flange edge with the section width: decided 2026-11-30; NEXT from the ℄: pending) | those beams |
| MassDOT | sw.slab | Part II Dwg. 12.0.2 note 7 | overhanging sidewalk slab ≥ 11 in | all |
| MassDOT | sw.ext | Part I 3.5.3.11 | exterior beam under a sidewalk: the cases not implemented (a warning) | the Steel Bridge app |
MassDOT Part II deck tables (design deck thickness, in, for the maximum beam spacing 5.0, 5.5, … 15.0 ft): Dwg. 7.2.1 steel stringers
8.0 to 9.5 ft: 8.0; 10.0: 8.5; 10.5, 11.0: 9.0; 11.5: 9.5; 12.0: 10.0; 12.5: 10.5; 13.0: 11.0; 13.5: 11.5; 14.0: 12.0; 14.5: 12.5; 15.0: 13.0.
Dwg. 7.2.2 NEBT and 36 / 48 in box beams: 5.0 to 11.0 ft: 8.0; 11.5 to 12.5: 8.5; 13.0, 13.5: 9.0; 14.0: 9.5; 14.5: 10.0; 15.0: 10.5.
AASHTO LRFD 10th Ed. Table 2.5.2.6.3-1 rows used (k L, simple / continuous): steel overall 0.040 / 0.032, steel I-beam portion 0.033 / 0.027,
prestressed precast I-beams 0.045 / 0.040, adjacent box beams 0.030 / 0.025, slabs 0.030 / 0.027 (≥ 6.5 in). N_L: AASHTO 3.6.1.1.1 (`lanes`, the
rule of shared/lldf.js geometry: INT(w/12), a 20–24 ft roadway two lanes).
### One place for each number
The Steel Bridge app's `engine/owners.js` rows of the same rules (deck.oh, deck.oh06, CTDOT deck.oh, deck.min, deck.hmin, spacing, MassDOT
sd.ratio, xf.skew40, xf.skew50) keep their values: Auto design reads RIDOT deck.oh (ohLimit) and making the steel table depend on this file's load
order would touch 73 test harnesses and Auto design's input. `tests/engine/owner-geometry.test.mjs` pins each pair equal. Decision (pending
engineer review).
### Check cases (hand; tests/engine/owner-geometry.test.mjs)
- RIDOT 9.4.1.4, steel d = 60 + 0.75 + 1.125 = 61.875 in = 5.156 ft, S = 9.5 ft, o = 3.25 ft: o_lim = min(5.156, 4.75, 4) = 4.00 ft ≥ 3.25 (no
  warning); o/d = 3.25/5.156 = 0.630 > 0.6: warning. d = 49.875 in = 4.156 ft < 5 ft: L_4 = 3 ft, o_lim = 3.00. A concrete 54 in beam: L_4 = 4 ft.
- RIDOT 2.2.1.7: W = 44.5 ft, curb faces 1.5 ft: W_cc = 41.5, N_L = INT(41.5/12) = 3, s = (41.5 − 36)/2 = 2.75 ft < 4: warning. Sidewalk 5.25 ft,
  curb 6 in: 5.25 − 0.5 = 4.75 < 5: warning.
- CTDOT 9.7.1.5: o = 4.5 > min(4, 5.156) = 4.0: warning with the forming note. 9.7.1.1: 8.0 < 8.5: warning. MassDOT Dwg. 7.2.1 at S = 12.2 ft:
  the 12.5 ft row, 10.5 in.
### How verified
`node tests/engine/run.mjs owner-geometry sb-owner-geo psbridge-owner-geo`, the gated run of every test of both apps, the smokes
`tests/smoke/steel-bridge-owner-geo.mjs`, `tests/smoke/ps-bridge-owner-geo.mjs`.
### Tools that load it
Steel Bridge Design (`apps/steel-bridge/index.html`) and PS Bridge (`apps/ps-bridge/index.html`).
### Decided by the engineer 2026-11-30
CTDOT sidewalk ≥ 5 ft measured clear of the curb, with the same curb width setting (default 6 in) as RIDOT; CTDOT 28 ft clear roadway (V2 2.3.3.3)
a warning behind the CTDOT setting "State-maintained highway, 2 or more lanes", default on; CTDOT curb height (V2 13.11.2) an advisory with the
CTDOT setting "Approach curb reveal", default 6 in, a note when the bridge curb height differs; CTDOT overhang "member depth" of a prestressed beam
= the beam depth only; MassDOT overhang wording "outside the MassDOT Part II deck tables (max … for <type>): design the overhang to AASHTO
Section 13 (Part II Dwg 7.3.6)", box and NEBT measured from the beam face / top flange edge with the section width; MassDOT widths: none for now;
the steel table citations: the four-girder rule V2 2.5.4.1, the 9 ft spacing C2.5.4.1.
### Decisions (pending engineer review)
The steel fascia depth d = D + t_ft + t_fb (fixlog/steel-bridge.md); the bridge curb height taken as the sidewalk thickness; the NEXT overhang
from the fascia beam ℄; the MassDOT overhanging sidewalk slab = total deck + sidewalk thickness; the MassDOT 3.6.1.3 L of a continuous span = the
span length (conservative); the AASHTO table row of a spread box beam and a NEXT = precast I-beams; PS beam kinds (a CTDOT box butted when
12 S − w ≤ 6 in); each number once (the steel owner-rules rows pinned equal by a test, above).

## 2026-12-10 — RHMIN — RIDOT minimum haunch 2 in as an owner geometry warning   [CALCULATION CHANGE, §4: a new check; no computed design value changes]
### Problem
- Engineer, 2026-12-10: "they require 2 in min haunch" (RIDOT). The RIDOT rules had no haunch minimum, so a haunch under 2 in was not
  flagged and did not appear in the Steel Bridge Summary's "Owner approvals / waivers needed".
### Where / before / after
- `RULES`, after the RIDOT `br.width` row. Before: no RIDOT haunch rule. After (new row):
  `{ owner: 'RIDOT', id: 'deck.hmin', sec: '6.5.1, 9.4.6', applies: ALL, value: { min: 2 }, text: 'Minimum haunch 2 in (top of the girder to the bottom of the slab); a smaller haunch is a deviation from the BDM', run: haunchRidot }`.
- New function `haunchRidot(r, G, C)` (before `nbCtdot`): cast-in-place decks only (`G.deck.cip`), h = `G.deck.haunch`; worked step
  `ridot.haunch` (h ≥ 2.0 OK, h < 2.0 WARNING) and, when h < 2 − 1e-9, `C.warn('ridot.haunch', 'Haunch h in is less than the RIDOT minimum 2 in (RIDOT BDM 6.5.1, 9.4.6).')`.
- Level: a warning (the apps list it as a "shall" row: Steel Bridge `engine/owners.js` RIDOT `deck.hmin` kind 'shall-check', value 2;
  PS Bridge `engine/ownergeo.js` `SHALL.RIDOT` gains 'deck.hmin').
### Governing provision
- RIDOT LRFD Bridge Design Manual (April 2026), 6.5.1 and 9.4.6: the haunch, 2 in minimum.
### Check case (tests/engine/owner-geometry.test.mjs, tests/engine/sb-owner-geo.test.mjs)
- RIDOT, CIP deck, h = 1.50 in: 1.50 < 2.0 → WARNING, "Haunch 1.50 in is less than the RIDOT minimum 2 in (RIDOT BDM 6.5.1, 9.4.6)." Before: no warning.
- h = 2.00 in: 2.00 ≥ 2.0 → OK, no warning (before and after). MassDOT with h = 1.50 in: no RIDOT warning.
### How verified
- `QUICK=1 node tests/engine/run.mjs owner-geometry sb-owner-geo sb-hps psbridge-owner-geo ownerdef-msg ped-owner sb-deck loads psbridge-model sheets sb-gsec`
  (all pass), smokes `steel-bridge-owner-geo`, `ps-bridge-owner-geo`. No other rule's result changes (the RIDOT step list gains one step).
### Tools that load it
Steel Bridge Design (`apps/steel-bridge/index.html`) and PS Bridge (`apps/ps-bridge/index.html`).

## 2026-12-10 — MDTAB — the reinforcement columns of the MassDOT Part II deck tables (Dwg 7.2.1, 7.2.2)   [data added; no existing result changes]
- **Decision:** engineer, 2026-12-10: "I think we should probably add the owner tables … MassDOT tells you what it should be, and I don't want to design it and have it come out less … I would leave that to you."
- **Source:** MassDOT Bridge Manual Part II, Chapter 7, April 2024. Dwg 7.2.1 "Steel stringers, deck slab reinforcement" and Dwg 7.2.2 "NEBT and box beams, deck slab reinforcement", with the design assumptions on Dwg 7.2.3. The January 2025 Part II carries the same sheets. Both thickness columns were compared with `MD_DECK` and are the same. The 7.2.2 bar columns were checked against the rendered drawing.
- **Where:** `shared/owner-geometry.js`, after `function mdDeck(…)`:
  - new constants `MD_BAR_A = { 4: 0.20, 5: 0.31 }` and `MD_DECK_BARS = { steel: { tr: 4, from: 7.0 }, nebt: { tr: 4, from: 7.5 } }`;
  - new function `mdDeckBars(tab, S)`, which returns mdDeck's row plus `{ s: 6, trB, trT, lgB: 4, lgT: 4, aTr, aLg, AsTr, AsLg }`;
  - `mdDeckBars` added to the export object.
  - `mdDeck` and every rule are unchanged.
- **The tables:** every bar is at 6.0 in.
  - Transverse bars, bottom and top:
    - 7.2.1: #4 from 5'-0" to 6'-6", #5 from 7'-0" to 15'-0".
    - 7.2.2: #4 from 5'-0" to 7'-0", #5 from 7'-6" to 15'-0".
  - Longitudinal bars: #4, bottom and top, on every row.
- **Check case:**
  - `mdDeckBars('nebt', 7.2)` → row 7.5 ft, 8 in, #5: A_s = 12 (0.31) / 6 = 0.62 in²/ft per layer; longitudinal 12 (0.20) / 6 = 0.40 in²/ft.
  - `mdDeckBars('steel', 6.6)` → row 7.0 ft, #5.
  - `mdDeckBars('nebt', 7.0)` → #4, 0.40 in²/ft.
  - Outside 5 ft to 15 ft → null.
- **Tests:** `tests/engine/owner-geometry.test.mjs` "MDTAB".
### Tools that load it
Steel Bridge Design (`apps/steel-bridge/index.html`; it does not call the new function) and PS Bridge (`apps/ps-bridge/index.html`, `engine/mddeck.js`).

## 2026-12-15 — MDSW2 — MassDOT 3.5.3.11 sidewalk beam cases: a note, no longer a warning   [text only; no computed result changes]
- **Decision:** engineer, 2026-12-15: Steel Bridge applies both cases of MassDOT 3.5.3.11 (Case I MDSW #2083; Case II MDSW2,
  fixlog/steel-bridge.md), so "not implemented in this tool" is no longer true.
- **Where:** `shared/owner-geometry.js`:
  - rule `sw.ext` text. Before: `'Exterior beam under a sidewalk: the two live-load cases of 3.5.3.11 (not implemented in this tool: a warning)'`.
    After: `'… (Steel Bridge applies both: Case I in the distribution factors, Case II as a Strength II flexure and shear check; a note)'`.
  - `swExt(r, G, C)`. Before: `C.warn('md.swext', 'Exterior beam under a sidewalk (…): the two MassDOT live-load cases of 3.5.3.11 are not
    implemented in this tool; check the exterior beam for them (…).', null)`. After: `C.note('Sidewalk beams (… sidewalk): the two MassDOT
    live-load cases of 3.5.3.11 are applied (…): Case I …, Case II …. The transverse and bearing stiffeners and the bearings are designed
    for Strength I only.')`.
  - The rule still runs for the steel app only (`G.app !== 'steel'`: return), so PS Bridge is unchanged.
- **Check:** MassDOT steel project with a 13 ft left sidewalk: before, item `md.swext` (warning); after, no `md.swext` item and a note
  "… 3.5.3.11 are applied …". Tests: `tests/engine/owner-geometry.test.mjs` (MassDOT by hand) and `tests/engine/sb-owner-geo.test.mjs`.
### Tools that load it
Steel Bridge Design (`apps/steel-bridge/index.html`) and PS Bridge (`apps/ps-bridge/index.html`; the rule does not run there).
