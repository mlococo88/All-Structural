# Fix log — shared/railings.js (window.SharedRailings)

## 2026-12-09 — SBRAIL: new shared file, MassDOT standard railings and barriers (outline, DC2 weight, Note 10 check)   [NEW CALCULATION; loaded by apps/steel-bridge/index.html; no existing result changes]
### Request (engineer, 2026-12-08 / 2026-12-09)
"Preload the standard bridge railings and barriers of the three owners so the user picks one instead of entering it." MassDOT first; all four systems: S3-MTL4, CP-MTL3, CF-MTL5, CT-MTL2.
Decisions (2026-12-09): the metal railing takes Note 10's weight now; the outline uses the project's HMA thickness (else the sheets' 3 in minimum); the DC2 weight is computed from the outline, with Note 10 as the check; the CP-MTL3 top rail weight is a required input; S3-MTL4's traffic face is the curb W.P., not mountable.
### Where
- New file `shared/railings.js` (classic script, one namespace, no DOM, no state). The header lists the API, the sheets and every decision.
- `LIST`: 7 presets (MassDOT): `MD-CF-MTL5`, `MD-CP-MTL3-SC`, `MD-CP-MTL3-SW`, `MD-S3-MTL4-SC`, `MD-S3-MTL4-SW`, `MD-CT-MTL2-SC`, `MD-CT-MTL2-SW`.
- `outline(P, hma)`: the outline (in), x from the deck (sidewalk) edge, y from the deck (sidewalk) top. Points below the HMA line grow with the HMA thickness X:
  - CF-MTL5 (Dwg. 12.5.1), H = 42 + X: (0,0) (21.25,0) (21.25,3+X) (16.25,10+X) (13,H) (4,H).
  - CP-MTL3 on safety curb (Dwg. 12.4.1, 12.7.6), H = 32 + X: (3,0) (17,0) (17,X) (16,8+X) (14,8+X) (14,H) (0,H) (−1,H−10) (3,H−14).
  - CP-MTL3 on sidewalk (Dwg. 12.4.6, 12.4.11): (3,0) (14,0) (14,32) (0,32) (−1,22) (3,18).
  - S3-MTL4 safety curb (Dwg. 12.3.1, 12.7.4), H = 8 + X: (0,0) (19.5,0) (19.5,X) (18.5,H) (2,H) (0,H−2). S3-MTL4 on sidewalk: no concrete (traffic face 16.5 in).
  - CT-MTL2 (Dwg. 12.2.1, 12.2.11, 12.2.12), H = 42 + X: (3,0) (17,0) (17,H−35) (16,H−34) (14,H−34) (14,H−5) (15,H−4) (15,H) (3,H) (3,H−4) (4,H−5) (4,H−34) (3,H−35); on a sidewalk X = 0.
  - With X = 0, a point repeating its neighbour is dropped.
- `compute(id, o)`: shoelace area and centroid (same formulas as shared/barrier.js); CT-MTL2 openings deducted (A_v = 6·22·10/18 at x = 9 in); w = A/144 × γ; metal railing (S3-MTL4 Note 10 85 / 90 lb/ft at x = 10 in; CP-MTL3 entered klf at x = 7 in); CT-MTL2 pilasters optional (892 / 818 lb each over the spacing, default 21 ft); the Note 10 check `chk.d` (%).
- `steps(C, o)`: the worked steps (shoelace, A_g, A_v, A, w_c, x̄, b_deck, w_m, w_p, the check).
### Governing provisions
- MassDOT LRFD Bridge Manual Part II, Ch. 12 Railings and Barriers (April 2024): the sheets above; Dwg. 12.1.1 Designer Notes, Note 10 (unit weights).
- AASHTO LRFD 10th Ed. (2024) Art. 3.5.1, Table 3.5.1-1 and C3.5.1: γ = 0.150 kcf default (as shared/barrier.js), editable.
### Check cases (hand, in tests/engine/railings.test.mjs), X = 3 in, γ = 0.150 kcf
| Preset | A (in²) | w (klf) | Note 10 (klf) | Δ |
|---|---|---|---|---|
| CF-MTL5 | 636.750 (strips 125.900 + 125.339 + 385.511) | 0.66328 | 0.644 | +3.0 % (X = 2: 617.50, 0.64323, −0.1 %) |
| CP-MTL3 safety curb | 457.00 (145 + 52 + 110 + 108 + 42) | 0.47604 | 0.459 | +3.7 % |
| CP-MTL3 sidewalk | 395.00 | 0.41146 | 0.400 | +2.9 % |
| S3-MTL4 safety curb | 208.50 | 0.21719 (+ railing 0.085) | — | — |
| CT-MTL2 safety curb | A_g 502.00 − A_v 73.333 = 428.667 | 0.44653 (+ pilasters 0.892/21 = 0.042476) | 0.444 | +0.6 % |
| CT-MTL2 sidewalk | 460.00 − 73.333 = 386.667 | 0.40278 | 0.435 | −7.4 % |
Every outline's area, centroid, height and base width equal shared/barrier.js's for the same points (shifted by 1 in where the CP-MTL3 cap is at x = −1).
### How verified
`QUICK=1 node tests/engine/run.mjs railings sb-railing barrier sb-barrier`; `node tests/check-syntax.mjs`; smoke `tests/smoke/steel-bridge-railing.mjs`.
### Tools that load it
`apps/steel-bridge/index.html` only (engine/loads.js, ui/loads.js, report, drawings).
### Open items
- RIDOT and CTDOT presets (sheets not located yet).
- The metal railing per-part breakdown (posts, base plates, anchorage per foot, plus rails) waits for MassDOT's Construction Standard sheets.
- CT-MTL2 on a sidewalk computes 7.4 % below Note 10 (435 lb/ft); shown as the check. Note 10 may include sidewalk concrete under the railing.

## 2026-12-10 — N10MAX — the concrete weight used is the larger of the outline and Note 10   [CALCULATION CHANGE (CLAUDE.md §4): DC2]
### Problem
- CT-MTL2 on a sidewalk computes 0.40278 klf from its outline, 7.4 % below MassDOT's Note 10 weight of 435 lb/ft (pending item). Engineer,
  2026-12-10: "if we're lower, then we should use whatever MassDOT provides … there could be other things in there that are not shown in the
  details … state it somewhere in the app, but let's use the number provided by MassDOT."
### Where / before / after
- `shared/railings.js` `compute`: before `const w = A / 144 * gam` (the DC2 concrete weight, Note 10 a check only, engineer 2026-12-09);
  after `wc = A / 144 * gam; w = max(wc, Note 10 / 1000)` where the preset has a Note 10 weight and an outline, `wBy` = 'note10' | 'outline';
  `chk` compares `wc` (unchanged values). The load point stays the outline centroid x̄. Presets without a Note 10 concrete weight
  (S3-MTL4) unchanged.
- `steps`: the outline step `w` keeps w_c; new step `wg` "concrete weight used (DC2): the larger of the outline and Note 10",
  w = max(w_c, w_N10), takes `o.wId` (the DC2 load id, `dl.load.barL` / `barR`) and `o.wLabel`; the check step substitutes w_c; its note
  no longer says "information only".
- Steel Bridge `ui/loads.js` (preset rows: outline weight, Note 10 check, new row "Concrete weight used (DC2)", the card note) and
  `report/builders.js` (the railing rows and note) state the rule.
### Governing provision
- MassDOT LRFD Bridge Manual Part II (April 2024), Dwg. 12.1.1 Designer Notes, Note 10 (unit weights of the unmodified railings/barriers);
  AASHTO LRFD 10th Ed. Art. 3.5.1 (DC). Load factors unchanged.
### Check case
- CT-MTL2 on a sidewalk: A = 460 − 6(22)(10)/18 = 386.67 in²; w_c = 386.67 / 144 × 0.150 = 0.40278 klf; Note 10 0.435 klf.
  Before: DC2 railing 0.40278 klf. After: max(0.40278, 0.435) = 0.435 klf (+8.0 %).
- CF-MTL5 at a project HMA of 2 in: A = 617.5 in², w_c = 617.5 / 144 × 0.150 = 0.64323 klf < 0.644: before 0.64323, after 0.644 klf.
- At the defaults (3 in HMA, 0.150 kcf) every other preset computes above Note 10 and is unchanged: CF-MTL5 0.66328 (+3.0 %),
  CP-MTL3 0.47604 / 0.41146 (+3.7 / +2.9 %), CT-MTL2 safety curb 0.44653 (+0.6 %).
### How verified
- `tests/engine/railings.test.mjs` (new N10MAX test; outline asserts on `wc`), `sb-railing` (HMA 2 in: 0.644), the affected engine tests,
  smoke `steel-bridge-railing`.
