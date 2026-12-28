# Engineer checks and decisions

Since 2026-12-28 every open check, changed result to review and decision is in the pending log of its tool, under `pending/` (section "Engineer checks and decisions"); what belongs to no single tool is in `PENDING.md`. The home page (`tools.html`) opens each log with the button beside the tool. The item numbers (A1, B4, GPR-H1, …) are unchanged. **Add new items to the tool's pending log, not here.** This file keeps the background and the record of what was settled.

Background:
- **Reports:** every tool except Bridge Geometry and the archived single-file Steel Bridge Design (2026-11-19; `Steel Bridge Design.html` is now a redirect to apps/steel-bridge) now has a Report tab in the shared report viewer (`shared/report.js`, first used by the new Steel Bridge app, #488; the other tools #518–#599). The old calculation sheets / report tabs were retired after their content was ported: Base Plate (RPT-4, [#580](https://github.com/mlococo88/All-Structural/pull/580)), Prestressed Bridge Design (PSRP2, [#599](https://github.com/mlococo88/All-Structural/pull/599)), LL & DL Distribution (LXM, [#623](https://github.com/mlococo88/All-Structural/pull/623)), Light Pole and Sign Post (LPRX, [#625](https://github.com/mlococo88/All-Structural/pull/625)). Checks below that mention a "calc sheet" now refer to the Report tab.
- **Concrete Beam ASD** retired ([#562](https://github.com/mlococo88/All-Structural/pull/562)): `Concrete Beam ASD.html` is a redirect to the ASD tab of Concrete Beam Capacity (`Concrete Beam Capacity.html#asd`).
- **ACI Rebar Development Length** retired (2026-11-05, RBRT): `ACI Rebar Development Length.html` is a redirect to the Development & Splice tab of Concrete Beam Capacity (`Concrete Beam Capacity.html#dev`), the same calculator. Its saved projects are listed there; its last session is taken over once; old .json files open with Import JSON.
- **Anchors of light poles and signs:** Light Pole and Sign Post sends its anchor groups to the Base Plate & Anchor Designer (`anchorGroup`, [#610](https://github.com/mlococo88/All-Structural/pull/610)) and shows the returned D/C (`anchorGroupResult`, [#612](https://github.com/mlococo88/All-Structural/pull/612)); its own anchor checks are retired ([#616](https://github.com/mlococo88/All-Structural/pull/616)). The Base Plate tool gained bolt circles and circular plates ([#600](https://github.com/mlococo88/All-Structural/pull/600)), circular piers ([#603](https://github.com/mlococo88/All-Structural/pull/603)), torsion and anchor groups ([#606](https://github.com/mlococo88/All-Structural/pull/606)), the anchor parity suite ([#608](https://github.com/mlococo88/All-Structural/pull/608)), the pier cage as anchor reinforcement ([#611](https://github.com/mlococo88/All-Structural/pull/611)) and its drawings ([#613](https://github.com/mlococo88/All-Structural/pull/613)). Engineer decisions taken there are recorded in `fixlog/BasePlateAnchorDesigner.md` (BC-1 to BC-6).

## Settled and removed 2026-12-22

Removed from the lists above. The record is in the entry named.

| Tool | Item | Settled by |
|---|---|---|
| Steel Bridge (GirderDetail, ST-Girder, Preliminary sizing) | Results B10 and B18 to B46, questions GD1 onward, and the ST-Girder and Steel Bridge Beam Modules lines | They describe the archived single-file app (2026-11-19). Each was checked against the current app on 2026-12-02 ([#1817](https://github.com/mlococo88/All-Structural/pull/1817)); what is still open is in `pending/steel-bridge.md`. The old text is in this file's history (commit 62ca87a2) |
| PS-Beam | Question line; its part of result B10 | Engineer 2026-12-01: the old app is obsolete (`fixlog/ps-bridge.md`); open items of the current app: `pending/ps-bridge.md` |
| Concrete Beam ASD | A2, decimal entry check | App retired 2026-11-01 ([#562](https://github.com/mlococo88/All-Structural/pull/562)) |
| Concrete Beam Capacity, ASD tab | Operating f_c 1,900 psi; allowables for other grades | Automatic from the MBE 4th Ed. tables (MBE4A, [#1352](https://github.com/mlococo88/All-Structural/pull/1352)) |
| Concrete Beam Capacity, Rebar | Printed AASHTO checks; "9th Ed." labels | 10th Ed. labels and article check of 2026-10-19 (K2); lap splice articles (CBCL [#1322](https://github.com/mlococo88/All-Structural/pull/1322), CBLC) |
| Gusset | C14.7-1, GPR-V, the "verify" on MBE article numbers in GPR-M4, M5 and L3 to L7 | Checked against the MBE 4th Ed. (VERIFY 2026-12-08, VERIFY2 2026-12-13); LFR now follows its Appendix L6B.2.6 (GLFR, [#2070](https://github.com/mlococo88/All-Structural/pull/2070)) |
| Gusset | C14.7-3 | Same question as GPR-M2, which stays |
| Gusset | GPR-M5, system factor of gusset plates | φ_s 0.90, MBE 4th Ed. 6A.4.2.4 (G4A, [#1353](https://github.com/mlococo88/All-Structural/pull/1353)) |
| Gusset | GPR-M6, LFR rivets of unknown origin | Engineer 2026-11-10: 25.0 ksi (G4E, [#1361](https://github.com/mlococo88/All-Structural/pull/1361)) |
| Gusset | GPR-M7, is a slip check required? | Yes for slip-critical connections, MBE 4th Ed. 6A.6.12.3 (G4C, [#1357](https://github.com/mlococo88/All-Structural/pull/1357)); no φ on slip (engineer 2026-12-13, GPR-3) |
| Pile Designer | 10.7.3.13.4, 10.7.3.9, 10.7.5 "verify" | Read in the 10th Ed. (PDPHI, [#2134](https://github.com/mlococo88/All-Structural/pull/2134)); soft surface limits decided by the engineer 2026-12-08 (PDSS) |
| Light Pole | Anchor breakout for a bolt circle | Checked in Base Plate & Anchor ([#603](https://github.com/mlococo88/All-Structural/pull/603)); Light Pole's own anchor checks retired ([#616](https://github.com/mlococo88/All-Structural/pull/616)) |
| Light Pole | Ice basis | Engineer 2026-11-10: ASCE 7-16 ([#1324](https://github.com/mlococo88/All-Structural/pull/1324), [#1337](https://github.com/mlococo88/All-Structural/pull/1337)) |
| Abutment | Seismic connection force | 0.15 / 0.25 of AASHTO 3.10.9.2 (F32) |
| Abutment | IM on buried footings | Not applied below ground, AASHTO 3.6.2.1 (ABR3, 2026-10-20) |
| Abutment | FR vertical P from SubLoads | Engineer 2026-12-13: not wanted (PCLN) |
| Base Plate | Narrow-member c_a1 limit; seismic §17.10; Tailwind | Limit built (§17.7.2.1.2); seismic category input (BPM5, [#976](https://github.com/mlococo88/All-Structural/pull/976)); Concrete Anchor retired 2026-10-18 |
| Elastomeric | 0.005 rad about each axis; Method A S²/n; cover layers in δ | EL-1 ([#2059](https://github.com/mlococo88/All-Structural/pull/2059)); EDM-S2N ([#1794](https://github.com/mlococo88/All-Structural/pull/1794)); EDCOV (engineer 2026-12-08) |
| Retaining Wall | φ_τ 1.00, collision values | Closed 2026-11-07 (RWBK-3) |
| Shear & Moment | Overhang deflection length | Engineer 2026-11-10: l = 2 × the cantilever (SMCL, [#1319](https://github.com/mlococo88/All-Structural/pull/1319)) |
| Spread Footing | Whole line | Closed 2026-11-12 (SFDL, [#1432](https://github.com/mlococo88/All-Structural/pull/1432)) |
| Suite-wide | Edition labels | AASHTO LRFD 10th Ed. inventory of 2026-10-19 (#324 to #349) |
