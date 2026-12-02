# PENDING.md — open items, decisions to verify, parked work

One list of everything that is not finished or not yet verified by the engineer. Details and check cases are in `ENGINEER_CHECKS.md` (item IDs below) and the fix logs. Update this file in the same PR whenever an item is added or closed.

Last updated: 2026-12-02 (Steel Bridge Design: every open item of PENDING.md, ENGINEER_CHECKS.md, docs/steel-bridge-comparison.md and fixlog/steel-bridge.md checked against the code; the open ones are in §1a).

## 1. Decisions for the engineer to verify (built with a default, results may depend on them)

| Priority | Item | Tool | What to confirm | Where |
|---|---|---|---|---|
| — | Steel Bridge Design | — | see §1a below (its own list since 2026-12-02) | — |
| 7 | Circular pier as an equivalent square — chord through the anchor row (BCSQ, 2026-11-18) | Base Plate & Anchor Designer | Interpretation of the sketch: s_d = 2√(R² − o_d²) for each edge, square concentric with the pier; shear toward an edge on that edge's square, tension / pryout / side-face blowout on the smallest; rectangular §17.6.2.1.2 for the squares (circHefReduce for the exact circle only); bearing, §17.9 and the pier cage on the true circle. **Finding:** the chord square can be larger than the pier (Ø36, anchors ±6: s² = 1152 > πR² = 1018 in²) and then gives a higher φN_cbg than the exact circle (50.29 vs 30.04 kip). Default stays "Exact circle". | fixlog/BasePlateAnchorDesigner.md BCSQ |

### AASHTO LRFD 10th Ed. gaps (inventory 2026-10-19; engineer decision "follow the owner, else 10th")
All inventory items were fixed and merged on 2026-10-19 (engineer approved; PRs #324–#349). Each tool now states AASHTO LRFD 10th Ed. (2024), with the owner manual's edition noted where the tool has an owner setting. Details and check cases are in each tool's fix log. Remaining open questions:
- **Pile Designer:** φc default kept at 0.80 (engineer, 2026-10-19). Still open: the S_u < 0.50 ksf "soft" limit for group efficiency; whether loose sand over clay counts as "soft".
- **Spread Footing:** ~~depth-factor option keeps Vesić (building-footing tool, engineer 2026-10-19); the 10th Ed. arctan form is noted only.~~ The depth-factor option now uses the 10th Ed. Eq. 10.6.3.1.2a-10 arctan form with d_q ≤ 1.4 (SFLW L6, #1062, 2026-11-07). Q-SF1–Q-SF4 decided 2026-11-12 (engineer; fix log SFDL): nothing open.
- **Gusset:** the rating keeps the MBE 3rd Ed. φ (engineer); MBE article numbers still flagged "verify" (no MBE copy available).
- **Elastomeric:** with the MassDOT 0.03 rad tolerance the default pad needs restraint per 14.7.5.4 (accepted as is); n not increased for cover layers (conservative).
- **Rebar (ACI Rebar, CBC):** compression development does not divide by λ for lightweight concrete (notice shown); #14/#18 hooks flagged only; CBC γ3 option "0.76 — A615 Gr 75" names the wrong grade (10th: Gr 75 0.75, Gr 80 0.76).
- **Retaining Wall:** stem hook uses λrc from the stem bar's cover (straight ℓd shorter with the 0.3 floor); confirm.
- **abutment:** k_h0 = 1.2·A_s for Site Class A, B, B/C (11.6.5.2.1) not applied (Substructure Loading does apply it).
- **Substructure Loading:** 4.7.4.5 displacement amplification not implemented.
- **index (MCT):** old saved zones from rolled shapes read as welded until "Rolled shape" is ticked; Cb ≤ 3.0 cap applied only with Rm; §6 worked Fnc/Mnc still shown as a label.
- **ST-Girder:** RIDOT 6d minimum pitch not in the ownerRules hand-off; GirderDetail's example 7/8 × 4 in. studs fail h/d ≥ 5.0.
- **GirderDetail:** stud zones touching the 0.1L limit take n = 1.5 (inclusive edge); the Bearing stiffeners module has no flange grade / continuity input for the hybrid rule (note only).
- **Stone Arch:** Live Load tab worked example and node text treat axles under 2 ft as concentrated even when a spread credit is selected (display only).
Full per-tool inventory: session scratchpad aashto-ed/inventory.md.

## 0. Tests failing on main (for the tool's maintainer)

- **Elastomeric / Bearing Assembly Design (`elastomeric_design_module.html`), since 2026-12-02 (commits e4f7764, 01de8bd):** `tests/smoke/edm-owner.mjs` fails at line 56, step "3. RIDOT, Method B": `assert.equal(r.w, 1)` gets 0. The warning text "RIDOT: Method A is required …" is still in the page (the owner-rule block near `if(S.method==="B"&&!isPlain())`), so either the smoke no longer drives the method input (`#inputPanel select[data-path="method"]`, moved with the Bearing Assembly layout?) or `isPlain()` / the owner state changed. Found by CI on PR #1818 (every smoke runs on a shared change); red on main too. Fix the page or the smoke in a bearing-tool PR and delete this line. (The companion registry-label failure, project-registry.test.mjs, was fixed in #1818.)

## 1a. Steel Bridge Design (apps/steel-bridge): open items (audit 2026-12-02)

Checked against the code on 2026-12-02. Items found done or only about the archived single-file app were closed (the comparison table, docs/steel-bridge-comparison.md, marks them). Each question names where it is detailed. **Q** = a question that can change computed results; **S** = a sign-off of something already built and stated in the tool (no result change expected).

**Calculation questions (Q)**
- CTDOT dead load shared equally (OWN41, ENGINEER_CHECKS GD68(i)): keep, or the MassDOT method? Less conservative today.
- MassDOT utilities in the rating (GD65 a–d): only where they add; V_u per direction; web fatigue; M_D1 in the 1.3R_hM_y cap.
- LL deflection read at the 1/20 points (C-9 / SB2-A8): add a denser-station option in shared/moving-load.js (≤ 0.11 % today)?
- Optional LL deflection criterion SA3 (2.5.2.6.2) counted in the verdict (fixlog #1645 (1)): keep it in the verdict?
- Rolled shapes (ROLL D1–D9, ROLL-CAP): accept three plates with D = d − 2t_f; add the 6.7.3 0.25 in web minimum for rolled shapes?
- Noncomposite girder in reverse curvature (C-26 / O13): LTB of both flanges not built: build now or when a project needs it?
- Rating: Service II f_ℓ/2 term for straight girders (#1354); remaining fatigue life defaults (#1362: ADTT_present, n_L = 2, g → 0, Eq. 7.2.5.1-8 exponent); tensile portion of the effective stress range (#1368, MBE 7.2.3); MBV-1 (no lane load at ADTT ≤ 500) and LPR 1, 2, 5, 6, 8; MBV open 1, 3, 5–8 (options).
- Diaphragms and cross-frames: default section (TR.ch) not limited by the fit d ≤ D₀ − c with two or more bay groups (#1490–#1524); X-frame vs diaphragm (`deep`) and CTDOT shallXF judged on the frame checked, not per bay (#1490 (4), #1504); SB-19 depth at the first support vs along the span (#1523); bolt net section and U for two bolt lines (#1654); AISC Part 9 cope method and h_br = h_e (#1655); end diaphragms without wind / seismic force or torsional-stiffness check (GD6); diaphragm fatigue (GD9); connection-plate pair β_sec with one plate width (GD10); e_min edge column (GD11); M_w = F_w·d, fillet allowance, K and U of #1306 (GD8).
- TS8 "exterior" decided from the row name (SBRF-O1): read the line's position instead?
- Auto design sizes stiffener Type A with an unstiffened web (UNSTF): skip it?
- Deck: φ for bar grades other than 60, coefficient dead-load moments, overhang moment at the girder centreline (shared-deck); DK4 with the governing bay's A_s,pos (DKL); DKTS readings (DK6 bottom h = t_s, DK5 h = t_L, Class 1 default, m on Service I, d_c limit, 5.10.3.2 spacing); deck bar size / spacing check of 6.10.1.7 (SBLB).
- Stud zone exactly at 0.1L taken as near the support (engine/fatigue.js `near`).
- Loads: mountable sidewalk carrying pedestrian and vehicle load together, MassDOT "two adjacent beams" negative share (GD16, GD14); utilities shared equally, railing x as the traffic face, bracket width from the narrowest flange (GD15, GD17, GD20).
- Skew f_ℓ items (#1642 (2), (3), (5)–(9)); N3 taper from both supports and entered g_V not tapered; N4 cracked zones of the analysed girder on every line, barriers and deck outside b_eff out of the stiffness; RCURB m on LL+IM only; BEFF (1), (2), (4); SBALLOW2; LGA mapping D1–D9 (#1643).
- Owner phase 3b readings (GD67 a–g, GD68 a–h); owner framing readings (GD38 a–d).
- Ported readings never signed off: ENGINEER_CHECKS B17, B19, B21, B24, B31, B33, B34, B22/GD12 (end panel d_o > 1.5D), B23/GD13, B30/GD26, B36/B40/GD28/GD29 (6.10.8.2.3c, D6.6.2), GD5/GD23 printed equation numbers, ST-Girder R_b = 1.0 / 1.3R_hM_y / printed articles, SBBM items (hole width, φ_c 0.95, web strip, MassDOT E_c).

**Decided 2026-12-02 (engineer):** every sign-off of the audit (no result change) approved as a group, listed in fixlog/steel-bridge.md SBAPPR3; LLDF section stays at mid-span (C-10 closed); CP2 at stiffener / connection-plate weld toes stays with the Fatigue tab's Cp-stiff detail, the Shear tab notes it (C-30 closed).

**Larger work (agreed or offered, not started)**
- Auto design parity on the 15 pending projects (C-25, F-14).
- Ports from the old app: framing checks X1–X4 and owner skew warnings (F-4); flange-stress plots (F-2); jacking / seismic reaction columns (F-3, needs a §4 callout and the load basis); both LL deflection cases shown (deflection tab decision 2).
- Auto design: diaphragm shapes (F-5); per-bay stiffener design (F-6); steel grade as a design variable (needs prices per grade, GD66 (e)).
- MassDOT exterior sidewalk beam Case I / II (3.5.3.11; DF6 warning today, GD63 (c)).
- Paper-space DXF layouts (F-12; needs an R2000+ writer in shared/dxf.js): still wanted?
- Design-basis manual as a report appendix (F-11).
- Rating: fixed 30 ft headway and the NRL vehicle (shared/moving-load.js, shared/vehicles.js); deck Extreme Event II overhang (A13.4) and minimum reinforcement 5.6.3.3.
- Blocked on documents (§2): RIDOT / CTDOT / MassDOT standard details (GD38 (e)).

## 2. Blocked — reference documents not available

Items marked "pending reference" in the owner rules panel. Add the documents to `Structural_References` to unblock.

- MassDOT Bridge Manual **Part II**: plate and weld minimums, deck/overhang tables, barrier weights, camber values, haunch and diaphragm details.
- **RIDOT Bridge Standard Details**: cross-frame stagger pattern and details.
- **CTDOT standard details/sheets**: cross-frame and diaphragm details.
- **MassDOT Bridge Manual Part II** (abutment): abutment/backwall/footing/seat/cover/frost minimums and the standard approach slab detail; **CTDOT standard sheets 6.4.1–6.4.3** (approach slab details). Needed to turn the abutment's approach-slab inputs and geometry minimums into owner defaults.

## 3. Parked features (agreed, not started)

- **D11** — calculation-sheet report (Gusset / ST-Girder format, with links to derivations per CLAUDE.md §6), one tool per PR, display only. Status 2026-10-18: done for Base Plate (#269/#270), Elastomeric (#273), Abutment (#274), Concrete Beam Capacity (#275, rebar tab synced #289), Shear & Moment (#276), Light Pole (#277), Stone Arch (#278), lldf (#279), psbeam (#280), Retaining Wall (#281), Pile (#282), index (#283), Spread Footing (#284), Timber (#285), Concrete Beam ASD (#286), Steel Beam (#287), ACI Rebar (#288), Section Property Calculator (#290), SubLoads (#291), Moving Load Generator (#292), ASCE7-16 Load Generator (#294). **D11 complete.** Engineer decisions raised in each PR's "Open items" section. Scope per tool decided 2026-10-18 (full / slim / refresh / none) — see AUDIT.md D11.
- **Low-priority owner items** from the manual reviews (mostly information-only notes; Steel Bridge: §1a).
- **Prestressed Bridge Design (PS-Beam grown into a bridge-level app, engineer decisions 2026-10-22):** **rebuild under way (no longer on hold; engineer 2026-11-12, PS-1…PS-14):** new folder app `apps/ps-bridge/` like the Steel Bridge app, PS engine moved in unchanged; plan `docs/ps-bridge-plan.md` (supersedes `docs/prestressed-rebuild-plan.md`); phases 1–3 being built; girder library and auto-design wait for the engineer's standard girder sheets (NEBT/NEDBT/NEXT/box); 5–10 real projects requested for the switch-over comparison. Old app: phase 1 done 2026-10-22: harness (#413), capacity label (#415), rename with `psbeam.html` redirect (#417), shell (#418), owner rules (#419), RIDOT connection M_cr on the composite section with the deck/diaphragm f_r (#420), continuous analysis 5.12.3.3 with C5.12.3.3.2 restraint (#421), PS-Beam overlay removed from the MCT (#424). Remaining:
  - Standard shapes (NEBT/NEDBT/NEXT D/F, PCEF, spread box, deck-box) + span/depth: **blocked on the engineer's section-property and strand-grid sheets** (not in the Part I manuals).
  - Engineer to note: the default BT-72 fails MassDOT/CTDOT hold-down (94.8 vs 74.3 kip, 2·n_h·f_pbt·A_b·sin α ≤ 0.75 W, reading confirmed) and, with continuity + restraint on (AASHTO/CTDOT default), the pier check (1.136) and bottom compression near the pier (1.047) from the negative differential-shrinkage restraint. Real results; default design not changed.
  - Not yet built: deck bar crack control at the pier (5.6.7; needs bar spacing/exposure inputs); restraint moments in the MBE ratings; temperature-gradient and axial restraint; continuous-span LL deflection and fatigue (simple-span estimates today).
  - Later phases (PLAN): prelim + Suggest, design all + every-girder superReactions + bearings, strain-compatibility flexure option, handling (PCI/Mast), deck A13.4 + owner tables, rating vehicle library, DXF + bridge 3D, combined report.
- **Steel Bridge Design switch-over: done 2026-11-19.** The old single-file app is archived as `archive/Steel Bridge Design (archived 2026-11-19).html` (not maintained); `Steel Bridge Design.html` redirects to `apps/steel-bridge/index.html`, the only Steel Bridge Design. The item below describes the archived app.
- **Steel Bridge Design merge (GirderDetail + ST-Girder): done 2026-10-22** (#410 embed, #411 live link and Update banner, #412 one title block and report, #414 one project file and refactor, cut-over SBD6: stgirder.html removed, tools.html one card). Nothing open: the merged app is archived since the 2026-11-19 switch-over (one engine in apps/steel-bridge; its open items: §1a). CLAUDE.md updated for the cut-over (#423).

- **Abutment calculator — open items (review 2026-10-20, see scratchpad abrev2/review.md):**
  - Approach slab module — done 2026-10-20 (#391, fixlog APS: LS removal per MassDOT 3.3.1.3 / CTDOT CT11.1 / AASHTO 3.11.6.5, slab DC+HL-93 reaction on a backwall shelf, shelf corbel 5.8.4.2, integral sliding friction, slab one-way design, EE inertia). DOT rules: CTDOT 11.14CT 16 ft × 1.25 ft, skew ≤ 35° follows skew, required on State highways; MassDOT 3.10.4 / RIDOT 11.3.2 required with integral abutments, sliding at the abutment.
  - Keeper blocks / anchor bolts / shear key (14.8.3); settlement (10.6.2.4) and global stability (11.6.3.7) beyond flags; scour cases (MassDOT EE II check flood, CTDOT Extreme Event III); CE, FR/PTFE, Strength II, WS on the substructure; pile group effects and batter piles; compaction pressure, water head, strip surcharge; stem bar cut-offs, pedestal design.
  - Hand-offs: SubLoads → abutment owner and site class (and CE/FR/BR couple); independent wingwall → Retaining Wall Designer.
- **Pile Designer — open items (review 2026-10-20, see scratchpad pdrev/review.md):** Nordlund/β/CPT/rock-socket static methods; neutral plane, downdrag settlement and group settlement (10.7.2.3); group uplift (10.7.3.11); battered piles; pipe, concrete-filled and prestressed piles; liquefaction/seismic; pier pile-cap design (no tool covers it); §6 work for H-pile modules 01/03–09; resistance-vs-depth and P-M figures; interactive figures like the abutment's.

## 4. Known limits (documented, no action planned)

- Base Plate & Anchor built-in PROFIS check tab: msa3a (φN_cbg −42%, φV_cbg +127%) and struct2v1 (φN_cbg +17%, φV_cbg +52%) differ from their PROFIS 3.1.34 targets on main; to be reviewed. The struct2 cases also predate the 3.1.36 open stand-off behaviour (BP-C1).
- PROFIS export (Base Plate & Anchor, closed by the engineer 2026-10-16): W shapes other than W10X15, plate/column steel grades and the stand-off nut and washer height are not mapped — the export dialog and the file's report notes list them as "select/check in PROFIS"; W columns need a 90° rotation in PROFIS (noted in the dialog).

## 5. How changes are run (to keep simple fixes fast)

- Verification tiers (docs/AGENT_BRIEF.md): Tier 0 wording/citations, Tier 1 display only, Tier 2 one owner or module, Tier 3 shared code only.
- Small fixes (a few lines, one place) are made directly, not through a sub-agent, and use Tier 0–1: typically 10–30 minutes.
- `tests/compare.mjs` answers "did anything else move?" in one command.
