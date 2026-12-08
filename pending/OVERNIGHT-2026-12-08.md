# Overnight run, 2026-12-08: what was done and what needs the engineer

On 2026-12-07 the engineer asked for a run through every app's pending log: do the easy items, make the best call on judgment items, and leave a note for anything that needs the engineer. This file is that note. Each app's own pending log has the detail; this is the index.

## Merged

| PR | App | What |
|---|---|---|
| #1883 | Spread Footing | Drawing upgrades: arrowheads, 1/16 in dimensions with chain sums, leaders off text, section fills, sheet selection |
| #1884 | Base Plate & Anchor | Drawing upgrades, Save PDF (bookmarked report) |
| #1885 | Abutment Calculator | Drawing upgrades (34 leader/text crossings in 24 projects → 0), sheet selection, Save PDF |
| #1886 | Retaining Wall Designer | Drawing upgrades, sheet selection, Save PDF |
| #1887 | Bridge Substructure Loading | Arrowheads, 1/16 in dimensions, sheet selection, Save PDF (section fills not done) |
| #1888 | Section Property Calculator | Drawing upgrades, Save PDF, AISC 16th Ed. table check test |
| #1889 | Crane Pick | Arrowheads, smaller paper-B title block, sheet selection, Save PDF, one mat-bearing example test |
| #1890 | Concrete Beam Capacity | Drawing upgrades, sheet selection, Save PDF on all three reports, two drawing-note fixes |
| #1891 | Pile Designer | Save PDF |
| #1892 | Bridge Geometry | Drawing upgrades, deck fills, sheet selection, two published curve examples pinned |
| #1893 | LL & DL Distribution | Save PDF (the per-girder spacing decision was already merged as #1861) |
| #1894 | Bearing Assembly Design | Save PDF |
| #1895 | Gusset Plate Rating | Save PDF |
| #1896 | Light Pole and Sign Post | Drawing upgrades; two-post signs: second embedment dimension no longer drawn over the first shaft; Save PDF |
| #1897 | ASCE7-16 Load Generator | Published wind, snow and seismic examples pinned in a test (all match) |
| #1898 | Moving Load Generator | Caltrans HL-93 simple-span table pinned (all match) |
| #1899 | Shear and Moment Diagrams | AISC Table 3-23 continuous-beam cases pinned (all match) |
| #1900 | Concrete Beam ASD | Verification item moved to Concrete Beam Capacity (the file is a redirect page) |
| #1901 | MIDAS MCT generator (index) | Steel flexure and shear resistances worked step by step; rolled-shape hint; Save PDF |
| #1902 | Stone Masonry Arch | Node worked calculation now prints the solver's q_j (it differed at about 30 % of node positions; display only, the rating already used the solver value); Save PDF; closed-form arch check |
| #1903 | Steel Beam Design AISC | AISC Design Examples F.1-1A, F.1-2, F.1-3, G.1A pinned |
| #1904 | Timber Beam Check | Verification search recorded (no example reachable) |
| #1905 | Garage asset | NBI condition scale checked against the FHWA Coding Guide and 23 CFR 490.409 |
| #1906 | MIDAS continuous beam | AISC and Caltrans values pinned |
| #1907 | MIDAS model inspector | Verification item assessed (the tool computes nothing) |
| #1908 | Steel Bridge | HYB-1 proposal and verification search (logs only) |

No computed engineering result changed in any of these. The changes are display, export and tests only, and each PR says how that was checked. CI on main was green after #1901.

PS Bridge was skipped tonight because another chat is working on it.

## Answers (engineer, 2026-12-08, main chat and the overnight chat)

- Q1 HYB-1: built in #1919. Q2 Cb cap: built in #1917. Q3 Pile soft soil: built in #1911; the Pile feature list stays future updates. Q4 RW hooks: #1913 used λrc = 1.0; replaced by "closest to AASHTO" (λrc per Eq. 5.10.8.2.1c-2 at the hook, all three hooks; #1935). Q5 BCSQ: built in #1918.
- Q6 Abutment: shear key / keeper, cut-off, FR, wind built in #1916; keeper φ = 1.0 in Extreme Event I, a bigger default keeper and a check of the PTFE table are being built; the site class in the SubLoads hand-off is being built; Strength II permit, compaction / Boussinesq, computed p_WS and factored FR stay future updates; the cut-off is confirmed as built.
- Q7 SubLoads R_d: built in #1914. Q8 Crane paper B: continuation sheets #1915; the one-sheet limit becomes 1" = 30'-0" (1:360).
- Q9 Housekeeping: Bearing item closed (#1912); Garage: no SNBI citation; MIDAS model inspector: verification item closed.
- Q10 Steel Beam AISC pins: checked against the local AISC v16 Design Examples (#1921).
- Blocked worked examples: compared from the local reference PDFs instead (#1921–#1934).

## Questions that need the engineer (as asked overnight)

Each one is written under its item in the app's pending log, marked "Proposed (overnight run 2026-12-08, awaiting engineer)".

1. **Steel Bridge HYB-1.** Should F_yw be capped at 1.20 × F_y of the weaker flange where the web is stronger? Should the 6.10.1.3 web-minimum check feed the verdict and the Summary? (The proposal suggests yes to both, after the article text is confirmed.)
2. **Index, Cb cap.** Cap Cb at 3.0 in every case, not only with Rm? (Eq. 6.10.8.2.3b-1)
3. **Pile Designer, "soft" surface soil for group efficiency.** Count loose sand (N60 < 10) as soft? This would change results, so it needs a yes and an N60 threshold.
4. **Retaining Wall, stem hook λrc.** Keep λrc with c_b taken at the footing, or use λrc = 1.0?
5. **Base Plate BCSQ.** Limit each equivalent square side to 0.886 D for a circular pier in the chord method?
6. **Abutment.** Several proposals:
   - Strength II for permit reactions;
   - compaction and Boussinesq surcharges;
   - shear key and keeper blocks;
   - stem bar cut-offs;
   - bearing friction;
   - wind on the substructure;
   - the site class sent with the SubLoads hand-off.
7. **Bridge Substructure Loading.** Show the 4.7.4.5 R_d displacement amplification (display only)? Add the site class to the abutment hand-off?
8. **Crane Pick.** On paper B, 7 of 11 sheets don't fit (this was already so before tonight). Is paper B used for lift plans? If so, the proposal is continuation sheets.
9. **Housekeeping.** Close these, or keep them?
   - Bearing Assembly: the MassDOT 0.03 rad / n item looks closed.
   - Garage asset: also cite the SNBI (2022)?
   - MIDAS model inspector: close the item, or check a sample model in Civil NX?
10. **Steel Beam AISC.** The published answers pinned in #1903 (379, 43.2 ksi, 288, 306) were recalled, not read from the PDF. Please confirm them against the AISC Design Examples.

## Judgment calls to confirm (any one can be reverted)

- **Section fills:** Color by default, chosen per browser, not saved with the project. Each tool has its own key:
  - `sfd_dwgFill_v1`, `bpad_dwgFill_v1`, `abutcalc_dwgFill_v1`;
  - `retaincalcpro.dwgFill.v1`, `spc_dwgFill_v1`, `rcbeam_dwgFill_v1`;
  - `bridgeGeomEngine.dwgFill.v1`, `lpp_dwgFill_v1`.
- **Sheet selection** is kept in memory only. A selected-sheets DXF keeps each sheet's "n OF N" number from the full set.
- **Print report** is kept next to the new Save PDF button in every tool. Steel Bridge and PS Bridge replaced it instead.
- **Dimension format:**
  - Base Plate and Section Property: inches.
  - Crane Pick: decimal feet, to match its tables.
  - Concrete Beam Capacity: dimensions in feet-inches to 1/16 in, callouts still to 1/8 in.
  - Bridge Substructure Loading: always feet-inches, through a local formatter.
- **Characters in the PDFs:** characters the PDF fonts lack are swapped in the PDF copy only, never on screen. Examples: ☑ becomes [x], subscript letters become plain letters, ⇒ becomes →.

## Blocked: worked-example hosts

Most verification items stay open because this session's network blocks the hosts that serve the worked examples:

- fhwa.dot.gov, rosap.ntl.bts.gov, aisc.org;
- structurepoint.org, concrete.org, dot.ca.gov;
- azdot.gov, txdot.gov, in.gov, nj.gov, codot.gov, connect.ncdot.gov, wisconsindot.gov;
- maplesoft, umich, iti.com and others.

Allowing some of these in the environment's network settings, or attaching the PDFs, would let the next run pin them.

## Shared-file follow-up

`shared/report-pdf.js` and its fonts had several limits that tools worked around tonight:

- the `\ ` equation split;
- `cases` / `gathered` environments split apart;
- MathJax font cache;
- glyphs missing from the fonts;
- SVG images not drawn.

A shared-file PR for these was in progress at the end of the run; see its PR. Spread Footing's Save PDF waits on it.
