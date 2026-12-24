# Pending: Base Plate & Anchor Designer

Open items, decisions for the engineer and notes from other chats for `BasePlateAnchorDesigner.html`. Rules and format: [README.md](README.md).

## Questions for the engineer

Asked 2026-12-22. Engineer, 2026-12-22: "add the questions to the pending log for each and we will address later". The tool runs as described until answered.

1. **[CALC] A "PROFIS basis" choice for shear breakout?** PROFIS reports the anchor row next to the edge. This tool follows ACI 318-19 Fig. R17.7.2.1b, so where s ≥ c_a1,1 half of V goes on the front row and all of V on the rear row; the whole V on the front row would be stricter (struct2v1: 0.150 against 0.099; msa3a: 0.355 against 0.241). "Force Case 3" is ignored in that range. Not started: needs a decision. Recommended: yes, as an option, off by default.
2. **The PROFIS report of the built-in check "Struct 2 (v1)": can you add it to the private references?** In the built-in check, φN_cbg is 13,971 lb for the loads entered (P = 5 kip, M_y = 30 kip-in) against 12,680 lb, and φV_s^M is 967 lb (at most 1,105 lb with n = 0.5) against 1,119 lb. Both targets need other loads or settings than the ones entered (e′_N = 1.814 in instead of 1.184 in; n = 0). The source report would settle it.
3. **A real project name in the public repository:** the built-in validation cases and this tool's fix log name a real project, since before 2026-12-22. Replace it with a generic label? It would stay in the git history. Recommended: yes.

## To check in past work (engineer)

- 2026-12-22: Two inputs could read as a pass and are blocked or fail now: an anchor hole past the plate edge (Bolt Bearing / Tearout −1.00), and a negative grout f'c, grout thickness or air gap. Reopen projects with very tight plate edges.

## Open

- 2026-12-22 **[CALC] Column stiffeners in the plate FEA (BPFEA):** the tool has no stiffener inputs, so the plate finite element analysis (and the DG1 thickness check) model a bare column. Stiffeners would need inputs (position, size), a DG1 basis for the thickness check, and stiffener shells in `shared/plate-fea.js`. Not started; no decision needed until a design has them.
- 2026-12-22 **Engineer: one PROFIS CBFEM run of a flush plate (HSPR).** The FEA's Hilti-type anchor spring uses the PROFIS elongation length (4.725 in) plus the stand-off gap. That PROFIS adds the gap is inferred from one grouted run, where the rigid column is 2 % and the largest FEA force 3 % below PROFIS. A flush plate has no gap, so its "Rigid Anchor Plate" column gives the concrete stiffness alone and shows where the last few percent come from. An open stand-off has not been compared with PROFIS either.
- 2026-12-24 **Manual §0.5, sign of M_y (text):** the table says a positive M_y "produces tension on the +x anchors". The tool puts it on the −x anchors (default project, M_y = +240 kip-in: 8.625 kip on each anchor at x = −6 in, 0 at x = +6 in), as the note above the load table says (+M_y lifts the −x side, right-hand rule, as PROFIS). Suggested fix: "−x anchors".
- 2026-12-24 **Manual Part 6, worked example (text):** its numbers are from an older version. The same input gives with the default settings stand-off bending 0.76, interaction 0.76 and steel shear 0.13 (manual: 0.38, 0.21, 0.06), because the default puts the full shear on the rear row (Case 2). With "Hilti PROFIS: equal share V/n": 0.38, 0.38, 0.06. Shear breakout is 0.24 either way (manual: 0.36, the full shear on the front row, as PROFIS reports it) and plate bending 0.18 (manual: 0.14). Suggested fix: rework the example with today's results and name the option used.
- 2026-12-24 **PROFIS export (display):** the dialog's load table has no T / MomentZ column although a torsion is exported. The manual's "Not exported at all" list (§1.5) still names stand-off, edge and anchor reinforcement, exported since BP-X7 to BP-X9 (2026-10-16).
- 2026-12-24 **Graphics, 2D and 3D (display; mockups shown to the engineer, choice open).** Found: the Base Plate tab has no figure; shear breakout is drawn only when shear reinforcement is entered (2D and 3D, so the 3D "Breakout bodies" switch shows nothing without it); the Shear Distribution tab shows only the ACI figure, not the project's own Case 1 / 2 / 3 rows; torsion T is not drawn; the anchor key says "leading row" when the rear row (Case 2) is ringed; the 3D view has no pixel ratio, washed-out and overlapping labels, and no anchor forces, bearing pressure or standard view buttons; 2D labels print raw subscripts (c_a, h_ef) and overlap.

## Known limits (no action planned)

- Built-in PROFIS check tab (PFCK, 2026-12-22): msa3a and the front-row shear breakout of all three cases match their PROFIS 3.1.34 targets. What is left: struct2v1 φN_cbg (+10 %, ψ_ec,N only) and φV_s^M (−14 %), see question 2 above; and the struct2v2 anchor-force rows, which predate the 3.1.36 open stand-off behaviour (BP-C1).
- PROFIS export (Base Plate & Anchor, closed by the engineer 2026-10-16): W shapes other than W10X15, plate/column steel grades and the stand-off nut and washer height are not mapped — the export dialog and the file's report notes list them as "select/check in PROFIS"; W columns need a 90° rotation in PROFIS (noted in the dialog).

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-22, from the Base Plate chat (BPFEA): in the Save PDF, the Summary's "Worked in" column prints the tab id ("tabPlate", "tabConc") instead of "see §n.k" (display). `shared/report-pdf.js` splits `[[tab:wk|tabPlate|pbBend|0|see §4.2]]` at the first "|" and takes the second part; `shared/report.js` takes the last part. Suggested fix: take the last part in `report-pdf.js` too (shared file: test every tool that loads it).
- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/smoke/bpad-published.mjs` (AISC Design Examples V16.0 J.6, base plate bearing: A_2, φ_cP_p, m, n, n′, X, λ, ℓ, t_min match). Reopen when a source is added; not compared (no local copy): an ACI 318-19 Ch. 17 anchor example and an AISC DG1 moment base-plate example. The comparisons are recorded in the fix log and in each test's header.
