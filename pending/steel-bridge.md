# Pending: Steel Bridge Design

Open items, decisions for the engineer and notes from other chats for `apps/steel-bridge/`. Rules and format: [README.md](README.md).

## Open (2026-12-03)

- RIDOT BDM 6.2.1: HPS needs State Bridge Engineer approval; not flagged in the app.
- Hybrid sections: R_h (6.10.1.10.1) is applied; confirm how constructibility (6.10.3) treats hybrid sections.
- Deck longitudinal bars (#1799): GS4 could check the No. 6 / 12 in bar limits.

## Audit list (moved from PENDING.md §1a, 2026-12-03)

Checked against the code on 2026-12-02. Items found done or only about the archived single-file app were closed (the comparison table, docs/steel-bridge-comparison.md, marks them). Each question names where it is detailed. **Q** = a question that can change computed results; **S** = a sign-off of something already built and stated in the tool (no result change expected).

**Calculation questions (Q)**
- Optional LL deflection criterion SA3 (2.5.2.6.2) counted in the verdict (fixlog #1645 (1)): keep it in the verdict?

- CTDOT dead load shared equally (OWN41, ENGINEER_CHECKS GD68(i)): keep, or the MassDOT method? Less conservative today.
- MassDOT utilities in the rating (GD65 a–d): only where they add; V_u per direction; web fatigue; M_D1 in the 1.3R_hM_y cap.
- LL deflection read at the 1/20 points (C-9 / SB2-A8): add a denser-station option in shared/moving-load.js (≤ 0.11 % today)?
- Rolled shapes (ROLL D1–D9, ROLL-CAP): accept three plates with D = d − 2t_f; add the 6.7.3 0.25 in web minimum for rolled shapes?
- Known limit (engineer 2026-12-03: build when a project needs it): noncomposite girder in reverse curvature, LTB of both flanges (6.10.8.2.3 / A6.3.3) not built (C-26 / O13).
- Rating: Service II f_ℓ/2 term for straight girders (#1354); remaining fatigue life defaults (#1362: ADTT_present, n_L = 2, g → 0, Eq. 7.2.5.1-8 exponent); tensile portion of the effective stress range (#1368, MBE 7.2.3); MBV-1 (no lane load at ADTT ≤ 500) and LPR 1, 2, 5, 6, 8; MBV open 1, 3, 5–8 (options).

- Noncomposite girder in reverse curvature (C-26 / O13): LTB of both flanges not built: build now or when a project needs it?
- Rating: remaining fatigue life defaults (#1362: ADTT_present, n_L = 2, g → 0, Eq. 7.2.5.1-8 exponent); tensile portion of the effective stress range (#1368, MBE 7.2.3); MBV-1 (no lane load at ADTT ≤ 500) and LPR 1, 2, 5, 6, 8; MBV open 1, 3, 5–8 (options).
- Diaphragms and cross-frames: default section (TR.ch) not limited by the fit d ≤ D₀ − c with two or more bay groups (#1490–#1524); X-frame vs diaphragm (`deep`) and CTDOT shallXF judged on the frame checked, not per bay (#1490 (4), #1504); SB-19 depth at the first support vs along the span (#1523); bolt net section and U for two bolt lines (#1654); AISC Part 9 cope method and h_br = h_e (#1655); end diaphragms without wind / seismic force or torsional-stiffness check (GD6); diaphragm fatigue (GD9); connection-plate pair β_sec with one plate width (GD10); e_min edge column (GD11); M_w = F_w·d, fillet allowance, K and U of #1306 (GD8).
- TS8 "exterior" decided from the row name (SBRF-O1): read the line's position instead?
- Auto design sizes stiffener Type A with an unstiffened web (UNSTF): skip it?
- Loads: mountable sidewalk carrying pedestrian and vehicle load together, MassDOT "two adjacent beams" negative share (GD16, GD14); utilities shared equally, railing x as the traffic face, bracket width from the narrowest flange (GD15, GD17, GD20).
- Skew f_ℓ items (#1642 (2), (3), (5)–(9)); N3 taper from both supports and entered g_V not tapered; N4 cracked zones of the analysed girder on every line, barriers and deck outside b_eff out of the stiffness; RCURB m on LL+IM only; BEFF (1), (2), (4); SBALLOW2; LGA mapping D1–D9 (#1643).

- Deck: φ for bar grades other than 60, coefficient dead-load moments, overhang moment at the girder centreline (shared-deck); DK4 with the governing bay's A_s,pos (DKL); DKTS readings (DK6 bottom h = t_s, DK5 h = t_L, Class 1 default, m on Service I, d_c limit, 5.10.3.2 spacing); deck bar size / spacing check of 6.10.1.7 (SBLB).
- Stud zone exactly at 0.1L taken as near the support (engine/fatigue.js `near`).
- Owner phase 3b readings (GD67 a–g, GD68 a–h); owner framing readings (GD38 a–d).
- Ported readings never signed off: ENGINEER_CHECKS B17, B19, B21, B24, B31, B33, B34, B22/GD12 (end panel d_o > 1.5D), B23/GD13, B30/GD26, B36/B40/GD28/GD29 (6.10.8.2.3c, D6.6.2), GD5/GD23 printed equation numbers, ST-Girder R_b = 1.0 / 1.3R_hM_y / printed articles, SBBM items (hole width, φ_c 0.95, web strip, MassDOT E_c).

**Decided 2026-12-03 (engineer):** MassDOT mountable sidewalk takes the two live-load cases (GD16, fixlog MCURB); MassDOT "two adjacent beams" negative share set to 0 (GD14, fixlog GD14); accepted as built (fixlog SBAPPR5): RCURB m on LL+IM only, GD15, GD17, GD20, the skew f_ℓ items #1642 (2), (3), (5)–(9), N3, N4 (2) and (4), BEFF (1), (2), (4), SBALLOW2, LGA mapping D1–D9 (#1643, also SBAPPR4).

**Decided 2026-12-02 (engineer):** every sign-off of the audit (no result change) approved as a group, listed in fixlog/steel-bridge.md SBAPPR3; LLDF section stays at mid-span (C-10 closed); CP2 at stiffener / connection-plate weld toes stays with the Fatigue tab's Cp-stiff detail, the Shear tab notes it (C-30 closed).

**Larger work (offered; engineer 2026-12-03: none requested now except "both LL deflection cases shown", being built)**
- Auto design parity on the 15 pending projects (C-25, F-14).
- Ports from the old app: framing checks X1–X4 and owner skew warnings (F-4); flange-stress plots (F-2); jacking / seismic reaction columns (F-3, needs a §4 callout and the load basis); both LL deflection cases shown (deflection tab decision 2).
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
