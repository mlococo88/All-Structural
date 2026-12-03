# Pending: Steel Bridge Design

Open items, decisions for the engineer and notes from other chats for `apps/steel-bridge/`. Rules and format: [README.md](README.md).

## Open (2026-12-03)

- **[CALC] Question for the engineer: check in the printed AASHTO LRFD 10th Ed. (Arts. 6.10.3.2.1, 6.10.3.2.2, 6.10.1.10.1)** whether R_h may be taken as 1.0 during construction (the noncomposite section at deck placement) where f_bu does not exceed the web's F_yw (wording recalled from earlier editions; the 10th Ed. text is not in the repository, 2026-12-03). The app keeps the computed R_h of the steel section (engine/constructibility.js `rhOf`, SBDSections.hybrid, 6.10.1.10.1; since RHYB 2026-12-03 with the article's f_n) in GS14 Eq. 6.10.3.2.1-1, in F_nc of Eq. 6.10.3.2.1-2, in the F_crw cap of Eq. 6.10.3.2.1-3 and in GS15 Eq. 6.10.3.2.2-1, and since OHRH (2026-12-03) in the Deck overhang checks OH1–OH5. If the article allows 1.0 there, R_h < 1 is conservative and those checks would change.

## Audit list (moved from PENDING.md §1a, 2026-12-03)

Checked against the code on 2026-12-02. Items found done or only about the archived single-file app were closed (the comparison table, docs/steel-bridge-comparison.md, marks them). Each question names where it is detailed. **Q** = a question that can change computed results; **S** = a sign-off of something already built and stated in the tool (no result change expected).

**Calculation questions (Q)**
- Known limit (engineer 2026-12-03: build when a project needs it): noncomposite girder in reverse curvature, LTB of both flanges (6.10.8.2.3 / A6.3.3) not built (C-26 / O13).
- Rating options: MBV-1 (no lane load at ADTT ≤ 500) and LPR 1, 2, 5, 6, 8; MBV open 1, 3, 5–8.
- Diaphragms and cross-frames: diaphragm fatigue (GD9).

**Decided 2026-12-03 (engineer):** the other audit questions were accepted as built or built (fixlog SBAPPR4, which lists them; the tensile portion #1368 kept as built at the engineer's request to use judgement). Also: MassDOT mountable sidewalk takes the two live-load cases (GD16, fixlog MCURB); MassDOT "two adjacent beams" negative share set to 0 (GD14, fixlog GD14); accepted as built (fixlog SBAPPR5): RCURB m on LL+IM only, GD15, GD17, GD20, the skew f_ℓ items #1642 (2), (3), (5)–(9), N3, N4 (2) and (4), BEFF (1), (2), (4), SBALLOW2, LGA mapping D1–D9 (#1643, also SBAPPR4).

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
