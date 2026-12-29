# Fix log — Section Property Calculator.html

Governing basis: mechanics of materials (section properties by exact area integrals), AISC Shapes Database v16.0 (rolled-shape dimensions and tabulated properties), thin-walled beam theory for torsion: AISC Design Guide 9, *Torsional Analysis of Structural Steel Members* (Seaburg & Carter, 1997) and Vlasov sectorial coordinates; Roark's *Formulas for Stress and Strain* (Young & Budynas, 7th Ed.) Table 10.7 for the solid rectangle; AISC 360-16 Eq. E4-9 form for r̄o. No design code checks (no resistance or load factors) are made by this tool.

**Thin-wall torsion results (J, Cw, shear centre) are approximations and carry a "thin-wall — verify" flag in the tool.**

## 2026-10-10 — PR: claude/section-props-p1 (PR #84: https://github.com/mlococo88/All-Structural/pull/84)

### C1. New tool: Section Property Calculator (Phase 1: properties only)   [new tool]

- **Type:** new file `Section Property Calculator.html` (single file, opens from `file://`, no build step). CDN: KaTeX 0.16.11 (pinned, `cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js` and `.css`; already used by Steel Beam Design and Timber Beam Check). Drawing is plain inline SVG. No other libraries. Without KaTeX the equations fall back to plain text.
- **Look and feel:** the CSS, header, input/result tab bars, calc-sheet blocks (`calc`, `mkSec`, `tblEl`), focus-preserving inputs and print-report pattern are copied from `Timber Beam Check.html` (which follows Steel Beam Design). The KaTeX helper block is copied unchanged from `Steel Beam Design - AISC 15th.html` (as in Timber Beam Check).
- **Storage (new keys only, prefix `spc_`):** `spc_autosave_v1` (the model), `spc_projects_v1` (map name → `{t, d}`), `spc_inputTab_v1` (selected input tab). File: JSON with `_schema: "section-property-calculator"`, `version: 1`, `app`, `savedAt`, `project`, `parts[]`, `contacts.off[]`, `settings`, `q`, `ui`. All lengths are stored in inches whatever the display units. Open file refuses another `_schema` or a newer version.
- **Hand-off:** "← All tools" link, the BridgeXfer v1 helper (verbatim, HANDOFF.md §5) and the project-info glue (`ProjMetaUI`, verbatim from Timber Beam Check) on channel `bridgeSuite.v1.projectMeta` only (receiver id `sectionProps`; field map in HANDOFF.md §4.1). No other channel in Phase 1.
- **Other copies (CLAUDE.md §3):**
  - AISC Shapes Database v16.0 block `DBVER`, `DBKEYS`, `DBKIND`, `DB` (W, M, S, HP, C, MC, HSS rectangular, HSS round, Pipe): copied unchanged from `Steel Beam Design - AISC 15th.html` (anchor `const DBVER="AISC Shapes Database v16.0";`).
  - BridgeXfer v1 helper: same as every tool that uses it (HANDOFF.md §5).
  - `ProjMetaUI` glue: same as BasePlateAnchorDesigner, Concrete Anchor, Pile Designer, Spread Footing, Timber Beam Check; only the field map `SPC_PROJ_MAP` is this tool's.
  - KaTeX helpers (`TEX_CMD` … `tex()`): same as Steel Beam Design and Timber Beam Check.

#### Data not copied from another tool — needs the engineer's acceptance

L (137 shapes), WT (289), MT (14), ST (28) and double angles 2L (639 rows: A, y, Ix, Iy for gaps 0, 3/8, 3/4 in, LLBB/SLBB) are **not in any tool in the repo**, and aisc.org could not be reached from the build environment. They were taken from the AISC Shapes Database v16.0 as transcribed in the open-source Python package **steelpy 1.1.1** (PyPI, Apache-2.0). Cross-checks made before using it:

- steelpy's W, M, S, HP, C and MC rows are **identical to Steel Beam Design's v16.0 data on every row (395 shapes) and every common field** (Wt, A, d, bf, tf, tw, kdes, Ix, Zx, Sx, rx, Iy, Zy, Sy, ry, J, Cw, rts, ho, Wno, Sw1, Qf, Qw; channels also x̄, eo).
- Its L, WT, MT and ST rows are identical to the independent **v15.0** transcription in **efficalc 1.2.7** (MIT) for every shape present in both (A, d, b/bf, t/tw/tf, Ix, Iy, Iz, J, Cw, x, y, kdes), except shapes added in v16.0 and one rounding (ST2X4.75 Cw 0.00995 vs 0.01).
- Leg dimensions and thickness are taken from the designation (e.g. L4X4X1/2 → 4, 4, 0.5); the tabulated decimal t is within 0.006 in of it.
- Stored in the tool as `DBX` / `DBX_KEYS` (comment in the file states the source). **Verify** any tabulated value used for design against the printed Manual.

#### Method as implemented (units in, in², in³, in⁴, in⁶; kip for V)

- **Geometry.** Each part = exact polygons and circles in its own frame, centred on its gross centroid; holes are separate parts with negative area. Global = (x, y) + R(rot)·M·local, M = diag(−1, 1) when mirrored. Rolled shapes are their plates: I (W, M, S, HP) a 12-vertex outline from d, bf, tf, tw; C/MC an 8-vertex outline (average tf, flange slope neglected); L two legs (heel at the corner, leg1 vertical); WT/MT/ST flange + stem; HSS rectangular a rounded tube (tdes, outside radius 2tdes, inside tdes, arcs as 24 chords — the AISC table basis as understood, **verify**); HSS round / Pipe an annulus (OD, tdes). Root fillets and toe radii are neglected.
- **Elastic.** Polygon integrals by Green's theorem: A = ½Σ(xᵢyᵢ₊₁ − xᵢ₊₁yᵢ), ∫x dA = ⅙Σ(xᵢ + xᵢ₊₁)cᵢ, ∫x² dA = ¹⁄₁₂Σ(xᵢ² + xᵢxᵢ₊₁ + xᵢ₊₁²)cᵢ, ∫xy dA = ¹⁄₂₄Σ(xᵢyᵢ₊₁ + 2xᵢyᵢ + 2xᵢ₊₁yᵢ₊₁ + xᵢ₊₁yᵢ)cᵢ, cᵢ = xᵢyᵢ₊₁ − xᵢ₊₁yᵢ; circles exact (πr⁴/4). Each part about its own centroid, then parallel axis with modulus ratio n: A = Σ nA, Ix = Σ n(Ixo + A dy²), Iy = Σ n(Iyo + A dx²), Ixy = Σ n(Ixyo + A dx dy) (Ixy = ∫xy dA). S = I/c to the extreme material fibre (top, bottom, left, right); r = √(I/A).
- **Principal axes.** I₁,₂ = (Ix + Iy)/2 ± √(((Ix − Iy)/2)² + Ixy²); θp = ½·atan2(−2Ixy, Ix − Iy) from +x to axis 1, CCW. S₁, S₂, Z₁, Z₂ about the principal axes; r_min = √(I₂/A).
- **AISC tabulated option (per rolled part).** Uses the tabulated A, Ix, Iy at the tabulated centroid (C: x̄ from the back of web; L: x, y from the heel; tee: y from the flange face), rotated with the part (I′ = T·I·Tᵀ); for angles |Ixy| = √(((Iw − Iz)/2)² − ((Ix − Iy)/2)²) with Iw = Ix + Iy − Iz, sign from the geometry. Plastic, Q and torsion keep the plate model. Default off (setting "New rolled shapes use AISC tabulated").
- **Plastic.** PNA by bisection (to 1e-13 relative) on the exact n-weighted area on one side of the line (polygons clipped by the half-plane; circles by the circular-segment formulas A = r²acos(d/r) − d√(r² − d²), first moment ⅔(r² − d²)^{3/2}); Z = A₁d₁ + A₂d₂ about the PNA. For x, y and the principal axes. Shape factors Z/S_min.
- **Q and shear flow.** Q = first moment, about the centroidal axis, of the area on one side of a full-width cut (above a horizontal / right of a vertical cut). q = V·Q/I when Ixy ≈ 0; otherwise q = Vy(Iy·Qx − Ixy·Qy)/(Ix·Iy − Ixy²) (and the x counterpart). τavg = q/b, b = material length on the cut.
- **Torsion J (thin-wall).** Centre-line elements: plates along their long side (t = short side); rolled shapes' standard centre-line model (W web hₒ = d − tf; C flanges bf − tw/2); tubes on the mid-thickness line (rect. tube corner radius r − t/2 as 6 chords, round tube 48 chords when connected). Touching parts (within the contact tolerance, default 0.001 in) are connected unless the contact is switched off on the Torsion tab: elements at an angle join at the intersection of their centre lines (extended where needed); plates in face contact are combined over the overlap into one element of thickness t₁ + t₂ on their combined mid-plane (continuous connection along both edges assumed); other contacts get a rigid link. Closed cells = interior faces of the planar centre-line graph. One cell: J = 4A_m²/∮ds/t (Bredt); several: ∮ᵢ q ds/t = 2A_m,i (Gθ = 1), J = 2ΣA_m,i qᵢ. Open branches add Σ b t³/3 (DG9); b t³/3 of cell walls not added. Separate pieces: J = Σ. Single rectangle alone: J = b t³[⅓ − 0.21(t/b)(1 − t⁴/12b⁴)] (Roark Table 10.7 case 4); solid round πd⁴/32; round tube π(D⁴ − d⁴)/32 (exact). Custom polygons, round bars connected to other parts: n/a. Holes ignored in torsion (stated on the tab). Elements with b/t < 10 are flagged.
- **Shear centre and Cw (open, one connected piece).** Sectorial coordinate ω_B over the centre-line tree, pole B = centroid of the centre-line model; xₒ = (Iy·Iωx − Ixy·Iωy)/(Ix·Iy − Ixy²), yₒ = (Ixy·Iωx − Ix·Iωy)/(Ix·Iy − Ixy²) (offsets from B; Iωx = ∫ω y t ds, Iωy = ∫ω x t ds); Cw = ∫ωₙ² t ds with ωₙ = ω_S − (1/A)∫ω_S t ds. Linear-segment integrals exact. Closed cells, separate pieces: "n/a — not computed". r̄ₒ = √(xₒ² + yₒ² + (Ix + Iy)/A).

#### Worked check cases (all reproduced live on the Validation tab, 60 checks)

1. **Rectangle 6 × 10 in:** A = 60, Ix = 6·10³/12 = 500, Iy = 180, Sx = 100, Zx = 6·10²/4 = 150, Zy = 90 in³; J (b = 10, t = 6) = 10·216·[⅓ − 0.21·0.6·(1 − 0.6⁴/12)] = 450.78 in⁴; Q at the centroid = 6·5·2.5 = 75 in³. Tool: identical (relative difference < 1e-15).
2. **W14X90 from three plates** (bf 14.5, tf 0.71, tw 0.44, d 14.0, h = 12.58): A = 2(14.5)(0.71) + 12.58(0.44) = 26.125 in²; Ix = [14.5(14)³ − 14.06(12.58)³]/12 = 983.04 in⁴; Iy = 360.84; Zx = 14.5(0.71)(13.29) + 0.44(12.58)²/4 = 154.23 in³; J = [2(14.5)(0.71)³ + 13.29(0.44)³]/3 = 3.837 in⁴; Cw = 0.71(14.5)³(13.29)²/24 = 15,929 in⁶. Tool = hand exactly; the rolled W14X90 part gives the same. vs AISC 26.5 / 999 / 362 / 157 / 4.06 / 16,000: −1.4 %, −1.6 %, −0.3 %, −1.8 %, −5.5 % (fillets), −0.4 %.
3. **2L4X4X1/2, long legs back-to-back, 3/8 gap:** single angle (plate model) A = 3.75, ȳ = x̄ = 1.1833; A = 7.50, Ix = 11.123, Iy = 2[Iy,L + 3.75(1.1833 + 0.1875)²] = 25.217 in⁴. AISC 2L table: 7.50, 11.0, 25.1 (+1.1 %, +0.5 %).
4. **Box 10 × 6 out-to-out, flanges 1/2, webs 3/8:** a = 9.625, b = 5.5, J = 2(0.5)(0.375)(9.625)²(5.5)²/(9.625·0.375 + 5.5·0.5) = 165.25 in⁴ by automatic cell detection (exact). HSS10X6X1/2: Bredt with the 1.5t centre-line corner radius 176.14 vs closed form 176.18 (arcs as chords) vs AISC 176; A 13.46 vs 13.5, Ix 171.3 vs 171.
5. **C15X50 shear centre:** b = 3.72 − 0.358 = 3.362, h = 14.35: e = 3b²tf/(6b·tf + h·tw) = 0.9425 from the web centre line, eₒ = 0.5845 in from the back of the web (AISC 0.583, +0.25 %); Cw = tf b³h²/12·(3b·tf + 2h·tw)/(6b·tf + h·tw) = 491.27 in⁶ (AISC 492).
6. **Tee, flange 8 × 1 on stem 1/2 × 8:** A = 12, A/2 = 6 lies in the flange 0.75 in below the top → PNA y = 8.25 in; Zx = 6(0.375) + 2(0.125) + 4(4.25) = 19.5 in³; Zy = 1(8)²/4 + 8(0.5)²/4 = 16.5 in³. Tool exact.
7. Rotation/mirror invariants (L8X4X1/2), 8. circles, tubes, a round hole in a plate (closed forms), 9. cover-plated W14X90 with 14.5 × 1 plates: J = [2(14.5)(1.71)³ + 14.29(0.44)³]/3 = 48.741 in⁴, Cw = 1.71(14.5)³(14.29)²/24 = 44,356 in⁶ (tool exact).

**Default example (opens on first use):** W21X62 with a C15X33.9 cap channel (web on the top flange, flanges down). W1 A = 2(8.24)(0.615) + 19.77(0.4) = 18.043; C1 A = 9.90 at y = 10.5 + 0.4 − 0.8697 = 10.030; A = 27.943 in², ȳ = 9.90 × 10.030 / 27.943 = 3.5536 in, Ix = 1310.81 + 9.84 + 227.86 + 415.28 = 1963.8 in⁴, Iy = 370.86 in⁴, Zx = 187.70 in³ (PNA y = 8.647 in), J = 4.666 in⁴, Cw = 12,658 in⁶, yₒ = +6.115 in above the centroid; Q at the centroid 105.78 in³, with V = 50 kip q = 50 × 105.78 / 1963.8 = 2.693 kip/in.

#### How verified

- `node --check` of every inline script; headless Chromium (Playwright, KaTeX 0.16.11 served locally): no console errors; Validation tab 60/60 pass.
- Independent Node script (no engine formulas reused): 60 random star-shaped polygons (1–3 parts, random rotation, mirror and n) vs a triangle-fan implementation — A, x̄, ȳ, Ix, Iy, Ixy within 1e-9; Zx and PNA vs numerical slicing (40,000 strips) within 2e-4; polygon + triangle hole + round hole exact; monosymmetric plate girder shear centre h·I₂/(I₁ + I₂) and Cw = h²I₁I₂/(I₁ + I₂) exact; Z-section Cw by direct integration exact (and the literature formula t b³h²(b + 2h)/(12(2b + h)) reproduced); symmetric two-cell box J = single outer cell; unsymmetric two-cell box vs a 2 × 2 hand solution exact; rotated + mirrored channel shear centre transforms with the part; star angle, 4-angle laced column, double channels; all 1,660 shapes run (tabulated option reproduces A, Ix, Iy exactly; plate-model differences listed below). 410 checks, 0 failures.
- Browser interaction tests (49): flip H of an angle = reflection about its own centroid; flip V; rotate 90° keeps A and swaps Ix/Iy; rotate by angle keeps I₁, I₂; mirror copy about an edge doubles A; undo/redo restore exactly; drag snaps a corner exactly onto another part's corner; arrow nudge; align / place touching; contact switch-off; box select; copy/paste/delete; polygon by clicking; all eight templates; Q-cut drag; save → open file round trip with identical results; autosave after reload; wrong `_schema` refused; named projects; Share/Use shared project info; mm units; print report.
- Screenshots at 1500 px and 400 px (no horizontal page scroll at 400 px).

#### Plate model vs AISC tables (largest differences over all shapes; informational)

A / Ix / J: W 2.7 % / 4.1 % / 18.7 % (W40X149); M 9.0 % / 9.4 % / 50 % (M3X2.9); S 1.9 / 1.1 / 27 %; HP 4.5 / 5.1 / 30 %; C 1.7 / 0.8 / 20 %; MC 1.7 / 1.6 / 16 %; L 1.6 / 2.2 / 14 %; WT 2.7 / 1.7 / 18 %; MT 4.7 / 0.9 / 29 %; ST 1.9 / 3.9 / 27 %; HSS rect 0.4 / 1.0 / 0.5 %; HSS round 0.7 / 1.9 / 1.7 %; Pipe 3.4 / 3.2 / 3.2 % (Pipe20XS). J differences come from the fillets, which add to J; the thin-wall J is lower (conservative for torsional stiffness, unconservative for warping/torsion stress estimates that use J in a denominator — verify).

#### Open items (decisions for the engineer)

- O1. Accept steelpy 1.1.1 as the source of the L, WT, MT, ST and 2L data (cross-checks above), or supply the AISC v16.0 spreadsheet.
- O2. HSS corner radius basis 2tdes (outside) / tdes (inside) — confirm against the Manual.
- O3. Face-contact plates are combined into one thicker element for J and Cw (continuous edge welds assumed). For stitch-bolted or intermittently welded plates the user must switch the contact off. Confirm this default.
- O4. J of cell walls' own b t³/3 is not added to the Bredt term (conventional); stocky open elements (b/t < 10) use b t³/3 without end correction (flagged).
- O5. Holes are ignored in torsion (gross section), with a note.
- O6. Flip/rotate of several selected parts acts about the selection's bounding-box centre (one part: about its centroid).

## 2026-10-10 — PR: claude/spc-no-overlap (PR #86: https://github.com/mlococo88/All-Structural/pull/86)

### N1. Parts may not overlap; magnetic snap to each other   [drawing behaviour — no change to any formula or computed property]

- **Engineer's request (2026-10-10):** "Don't allow overlap of elements; instead, if they get too close they should snap to each other."
- **Problem:** solid parts could be dragged, pasted, rotated or typed on top of each other. The overlap was only a warning, and the common area was counted twice in every property.
- **Change (drawing only):** with **Prevent overlap** on (default), solid parts may touch but their materials may not intersect. A hole must stay inside one solid part.
  - **Drag:** the part stops at contact and slides along the contact edge ("collide and slide"). It cannot pass through thin parts, even on a fast drag.
  - **Arrow-key nudge:** stops at contact. Pushing again into the contact shows "Not moved: … would overlap …".
  - **Paste, duplicate, mirror copy, add part / rolled shape / polygon, template "Add to drawing":** the new parts go to the nearest free position, touching the part they would have overlapped. The toast gives the shift.
  - **Rotate / flip:** if the result overlaps, it is moved to the nearest free position, touching (chosen over refusing, because it keeps the requested orientation; the toast gives the shift). If no free position exists, the action is undone with a message.
  - **Align / "place touching" (context menu) and the multi-selection "Move by":** not applied if the result would overlap. For "Move by", OK = place touching instead.
  - **Part panel (position, edges, rotation, mirror, dimensions, family/shape, hole flag, polygon vertices):** a value that would overlap is not applied. The field turns red and a box shows "Not applied: PL2 would overlap PL1" with **Place touching** (apply the value, then move to the nearest free position) and **Turn off Prevent overlap**.
  - **Holes:** a dragged hole stops at the edge of its part. Holes lying inside a moved, rotated or flipped part move with it.
  - **Magnetic snap (drag):** within the snap radius (Settings → Snap radius, default 10 px on screen), parallel edges with opposite outward normals become coincident (to round-off). Then the ends or centres of the two edges, or of the two parts' overall extents, line up along the contact if they are within the same radius (e.g. flange tip flush with the plate edge, or centred on the plate). Round bars snap tangent to edges and to other round bars. While snapping, the contact edge is drawn in magenta and the alignment as a dashed magenta guide. Corner/midpoint snapping (Phase 1) and then the grid remain as lower priorities. Alt suspends snapping.
- **Setting:** Settings → "Prevent overlap", and a "No overlap" toolbar toggle. Per browser, **not project data**: new localStorage key `spc_preventOverlap_v1` = `'1'` / `'0'` (absent = on). No existing key or file format changed. The status line shows "no overlap" or "overlap allowed".
- **Geometry (new block `NOV`, engine anchor `/* ---------------- no-overlap geometry`, after `function ptSegDistPoly`):** each part is its outer boundary minus its own void (tube interior), in the same global geometry the properties use (`partGlobal`). Overlap area is exact: polygons by convex pieces (Sutherland–Hodgman); circle ∩ polygon by circular segments; circle ∩ circle by the lens formula; inclusion–exclusion for voids. "Overlap" = common area > 1e-9 × max(0.01, smaller part area) in², so touching parts and round-off are not flagged. Collision uses exact contact times (vertex–edge, circle–edge, circle–vertex, circle–circle) and tests the overlap between consecutive contact times. The nearest free position is the exact escape distance along 24 directions plus the edge normals of the conflicting parts, taking the shortest.
- **Projects that already have overlapping parts** (saved before this change, or with the setting off): they load **unchanged** (CLAUDE.md §5). The toast says "N overlapping pair(s) (not moved)". The "Check the model" warning lists each pair with a **Fix: move apart** button, which moves the smaller part of the pair to the nearest position where it touches but overlaps nothing. Until fixed, the properties are computed as before, with the overlap counted twice.

#### Engine change: overlap warning (`overlapChecks`, anchor `function overlapChecks(R) {`)

Before:
```js
    const P = R.parts;
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j]; if (a.pt.hole || b.pt.hole) continue;
      const ba = a.G.bbox, bb = b.G.bbox; if (ba[0] >= bb[2] || bb[0] >= ba[2] || ba[1] >= bb[3] || bb[1] >= ba[3]) continue;
      let ov = 0;
      a.G.prims.forEach(pa => { if (pa.s < 0) return; b.G.prims.forEach(pb => { if (pb.s < 0) return; ov += overlapArea(primPoly(pa), primPoly(pb)); }); });
      // material removed by a part's own void (tube interior) does not count
      if (ov > 1e-6 * Math.min(Math.abs(a.geo.A), Math.abs(b.geo.A))) {
        let inVoid = 0; [a, b].forEach(x => x.G.prims.forEach(pv => { if (pv.s > 0) return; const other = x === a ? b : a; other.G.prims.forEach(po => { if (po.s > 0) inVoid += overlapArea(primPoly(pv), primPoly(po)); }); }));
        if (ov - inVoid > 1e-6 * Math.min(Math.abs(a.geo.A), Math.abs(b.geo.A))) R.warnings.push(`${a.pt.lbl} and ${b.pt.lbl} overlap (about ${(+(ov - inVoid).toPrecision(3))} in² counted twice). Move them apart or use a hole.`);
      }
    }
```
After:
```js
    const P = R.parts;
    // material overlap of solid parts: exact area common to the two materials (each part's own void excluded; circles exact)
    R.overlaps = [];
    const S = P.map(q => q.pt.hole ? null : novShape(q.pt));
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = S[i], b = S[j]; if (!a || !b || !bbHit(a.bbox, b.bbox)) continue;
      const ov = novInter(a, b);
      if (ov > novTol(a, b)) { R.overlaps.push({ a: a.id, b: b.id, la: P[i].pt.lbl, lb: P[j].pt.lbl, area: ov }); R.warnings.push(`${P[i].pt.lbl} and ${P[j].pt.lbl} overlap (about ${(+ov.toPrecision(3))} in² counted twice). Move them apart or use a hole.`); }
    }
```
Only the warning's area figure is affected: it was computed with circles as inscribed 64-gons and an approximate void correction, and is now exact. No property uses it. The hole-inside check below it is unchanged. `SPC` also exports `NOV`.

Check case (warning area): round bar Ø4 at (0, 0) and plate 6 × 1 centred at (1, 1.5). The common area is the circular segment above y = 1: r² acos(d/r) − d√(r² − d²) = 4 acos(0.5) − 1·√3 = 4.18879 − 1.73205 = **2.45674 in²**. Before: 2.44997 (64-gon), shown as "about 2.45 in²". After: 2.456739, shown as "about 2.46 in²". A = 12.566 + 6 = 18.566 in² (overlap counted twice) both before and after.

#### UI changes (anchors)

| Where (anchor) | Change |
|---|---|
| after `function setProjects(p)` | `LS_NOOV = 'spc_preventOverlap_v1'`, `NOOV`, `setNoOverlap()` |
| before `/* ---------- actions ---------- */` | new block `/* ---------- no overlap ---------- */`: `novShapes`, `novCarried` (holes that move with their part), `novWorld`, `novOK`, `novWhy`, `shiftParts`, `novResolve` (nearest free position), `movedTxt`, `novRefuse`, `dragTarget` (collide-and-slide, then magnetic snap, then point/grid snap), `guardEdit` / `ovEditPlace` / `renderOvEdit` / `ovEditBox` (part-panel guard), `fixOverlap` |
| `wireCanvas` pointerdown `DRAG = { mode: 'move'` | moving set = selection + carried holes; `W: novWorld(ids), cur: [0, 0]` |
| `wireCanvas` pointermove | `d = snapDelta(DRAG.movePts, d, …)` → `d = dragTarget(DRAG, d, e.altKey); DRAG.cur = d;` |
| `svgMarkup` `if (!opts.print && SNAPMARK)` | also draws `SNAPMARK.seg` (contact edge) and `SNAPMARK.guide` (alignment) |
| `nudge`, `actFlip`, `actRotate`, `actDuplicate`, `actMirrorCopy`, `paste`, `actAlign`, `addParts` / `addSimple` / `addShape`, `finishPoly`, template `run`, multi-selection "Move" | rules above |
| `numIn` / `chkIn` / `selIn` | optional `guard` (part ids) → `guardEdit`; used by the part panel |
| `buildSetPane` → Snapping and moving | "Prevent overlap" checkbox (per browser); snap-radius hint |
| `TOOLS`, `updateToolState`, `updateStatus` | "No overlap" toggle; status text |
| `warnPanel` | "Fix: move apart" button per overlapping pair (hidden in print via `.ovFix`) |
| `loadModel` | toast names the overlapping pairs; nothing is moved |

#### How verified

- `node --check` of every inline script.
- **Main vs branch** (headless Chromium, KaTeX served locally): default example and all 8 templates. Identical numeric results and identical text of the Properties, Calc detail, Plastic, Torsion, Q and Section tabs. The only differences are the new "No overlap" toolbar button and status text. Autosaved model identical, no warnings, Validation tab 60/60 on both, no console errors.
- **Phase 1 checks:** node cross-check 410 checks, 0 failures; Phase 1 browser interaction tests 49/49 (unchanged, including the corner-to-corner drag snap).
- **Node, new geometry** (18 checks). Overlap areas vs a 0.004 in grid for round bar/plate, two round bars, tube/plate, W/rotated L, HSS/round bar, pipe/round HSS: all within the grid error. Touching plates, and round bars tangent at 30° or 37°, give no overlap. Collide stops at contact exactly. Slide reaches (3, 1) for a target of (3, −10). Slide into an inner corner stops at both walls. A Ø2 bar drops onto a W14X90 flange to y = d/2 + r. A fast move does not tunnel through a 1/4 in plate. A hole stops at the plate edge. Nearest free position of a plate 0.2 in into another: up 0.8. Snap gives coincident edges and aligned ends. **2,303 template variants** produce no overlapping parts: every C/MC/L/W/M/S/HP shape in every template and arrangement, gaps 0, 3/8 and 3/4 in.
- **Browser interaction tests** (47 checks, 0 failures, no console errors):
  - **Drag:** drag into a plate stops at contact (y = 1 exactly). A diagonal drag slides along the contact. Undo restores the position.
  - **Snap:** within 0.5 × the snap radius the edges become coincident (0 error) and the right ends align (0 error), with the cue shown (screenshot `snap_cue.png`). A centred snap also works; beyond the radius there is no snap. A round bar snaps tangent.
  - **Nudge:** stops at contact; blocked with a message; free along the contact.
  - **Paste, duplicate, mirror copy:** paste over a part and duplicate end free and touching. Mirror copy about the part centroid is moved clear, touching.
  - **Rotate / flip:** rotate 90° on a plate moves the part up to touching. Flip V of an angle standing on a plate puts it back on the plate.
  - **Add:** a plate or angle added on the W ends free. A hole added in empty space is moved inside a solid part. Template "Add to drawing" ends free.
  - **Part panel:** typed y that would overlap is not applied (red field + message, screenshot `edit_refused.png`); "Place touching" works. Thickness 1 → 2 is refused, then placed touching.
  - **Holes:** a dragged hole stays inside; dragging the plate carries its hole; a typed hole position outside the plate is refused.
  - **Toggle off:** overlap allowed, warning shown, A counted twice. Stored only under `spc_preventOverlap_v1` (not in the autosave), and survives a reload.
  - **Legacy file** (W14X90 with a cover plate 0.3 in into the flange): loads with geometry unchanged and the warning plus Fix button (screenshot `legacy_warning.png`). A = 46.1252 in², overlap counted twice as before. Fix moves PL1 to y = 7.5, touching.

#### Open items

- N-O1. Holes inside a moved, rotated or flipped part move with it (otherwise the part could not move without leaving its hole behind). This happens only when Prevent overlap is on. Confirm. **Closed 2026-10-10: confirmed (see R1).**
- N-O2. Rotate/flip that would overlap moves the part to the nearest free position, touching, rather than refusing. Confirm. **Closed 2026-10-10: changed. A rotate or flip is applied in place with a warning (see R1).**
- N-O3. A hole must lie inside **one** solid part (same rule as the existing warning). A hole straddling two touching plates is refused. Say if that case is needed. **Closed 2026-10-10: confirmed (see R1).**

### N2. Make dimension editing obvious   [UI only — no change to any formula or computed property]

- **Engineer's feedback (2026-10-10):** "It's not clear how to update a plate dimension. Once I add a plate it drops in at the default size, and I don't see where to change the thickness or length."
- **Changes:**
  1. **After adding a part** (Plate, Flat bar, Round bar, tubes, holes, rolled shape, polygon), the part is selected and the side panel switches to **Part properties**, with the first size field focused and its value selected (plate: width b; rolled shape: the size dropdown), so typing replaces it. The toast says "— type its size". (Chosen over a popover next to the part: it shows every field of the part, and Tab moves on to the next dimension.)
  2. **Parts in the section** list: each part's key sizes are editable in its row (plate/bar b × t, round Ø, tube Ø × t, rect. tube B × H × t, rolled shape: size dropdown of its family). Same no-overlap guard as the panel. Clicking into one of these fields selects the part without rebuilding the list, so the field keeps focus and selection; the other panes are rebuilt when next shown (`PANE_STALE`).
  3. **On the drawing**, a single selected part shows its dimensions as clickable labels: plate/bar b and t with dimension lines; rect. tube B, H and t; round Ø; tube Ø and t; rolled shape its designation ▾.
     - Clicking a label opens an in-place editor: Enter or leaving the field applies, Esc cancels; a size list for rolled shapes.
     - Plates, bars and rectangular tubes get four **edge handles**. Dragging one changes that dimension while the opposite edge stays put. It snaps to other parts' edge and corner lines within the snap radius, otherwise to 1/16 in (1 mm in mm units); Alt suspends snapping. With Prevent overlap on, it stops exactly at contact (bisection; growth is monotonic).
     - Labels are kept inside the view.
  4. **Discoverability:**
     - Double-click on a part now really opens its dimensions. The browser's `dblclick` never reached the part, because the drawing is redrawn between the two clicks; it is now detected in `pointerup` (two clicks on the same part within 450 ms).
     - Right-click → **Edit dimensions…** (was "Edit…").
     - Hint under the Add buttons: "Click a part to change its size — or double-click it. …"
  5. **Plate wording:** "Width b (horizontal)" / "Thickness t (vertical)" (after a 90° turn: "vertical — part turned 90°" / "horizontal — part turned 90°"; other angles: "along / across the part"). Same for rect. tube B / H. A **⟲ Rotate 90°** button sits right under the size fields ("swaps horizontal and vertical").
- **Saved data:** none changed (no new keys; the dimension fields write the same `p.b`, `p.t`, … as before).

#### Where (anchors)

| Anchor | Change |
|---|---|
| before `/* ---- Parts tab ---- */` | new `DIM_FIRST`, `focusDims(pid)`, `orientWords(pt)`, `inlineDims(p)` |
| `buildPartsPane` → `mkSec(P, 'inAdd'` | new hint line (before "New parts go to the centre of the view.") |
| `buildPartsPane` → `mkSec(P, 'inList'` | `ovEditBox(body)`; row description cell + `inlineDims(p)`; row click ignores clicks in `.inlDims` (selects without rebuild); row dblclick → `focusDims` |
| `function inTabSelect(k, remember)` | rebuilds the panes first when `PANE_STALE` |
| `function rebuildInputs()` | `PANE_STALE = false;` |
| `buildPartPane` → `mkSec(P, 'ppDim'` | plate/bar labels `'Width b (' + o[0] + ')'`, `'Thickness t (' + o[1] + ')'` (before: `'Width b (along x)'`, `'Thickness t (along y)'`); rect. tube `'Width B (…)'`, `'Height H (…)'` (before: `(along x)`, `(along y)`); `rotRow()` button |
| `addSimple`, `addShape`, `finishPoly` | `focusDims(pt.id)` after a successful add |
| `openPartMenu` | `{ t: 'Edit…', … }` → `{ t: 'Edit dimensions…', k: 'dbl-click', f: () => focusDims(pid) }` |
| `svg.addEventListener('dblclick'` | `if (pid) { SEL = …; showInTab('part'); rebuildInputs(); drawCanvas(); }` → `if (pid) focusDims(pid);` |
| `wireCanvas` pointerup, `if (D.mode === 'move')` | double-click detection (`LASTCLICK`) → `focusDims` |
| before `let _drawQ = false;` | new `dimInfo`, `dimLabel`, `dimMarkup`, `closeDimEditor`, `openDimEditor`, `applyDim`, `resizeTo` |
| `svgMarkup` before `// hover dimensions` | `selDim` overlay; hover dimensions are skipped for the selected part |
| `wireCanvas` pointerdown after the `qcut` check | `[data-dim]` label → `openDimEditor`; `data-h="rs|…"` handle → `DRAG = { mode: 'resize', … }` |
| `wireCanvas` pointermove / pointerup | `resize` mode (`resizeTo`; toast `PL1: t = … in`, "stopped at contact") |
| CSS after `table.plist button{…}` | `.inlDims …`, `#dimEd …` |

#### How verified

- `node --check` of every inline script.
- **Main vs branch** comparison repeated after this change: still identical (default + 8 templates, all output tabs, saved model, Validation 60/60). Phase 1 node cross-check 410/0; Phase 1 browser tests 49/49; N1 tests 47/47.
- **Browser interaction tests** (35 checks, 0 failures, no console errors):
  - **Add:** adding a plate → Part properties, b focused; typing "12" → b = 12; Tab → t; typing 0.75 → A = 9 in². Labels read "horizontal / vertical" and the Rotate 90° button is there. Adding a rolled shape focuses the size dropdown; adding a round bar focuses Ø.
  - **Parts list:** b × t fields and the angle size dropdown are shown. Inline t = 1.5 → A + 5 in², and focus stays in the field. Inline angle size → L6X6X1/2. Undo restores both. An inline edit that would overlap is refused with the message.
  - **Drawing labels:** a selected plate shows "b = 10 in", "t = 1 in" and 4 handles. Clicking t opens the editor with "1" selected. Typing 0.75 + Enter → t = 0.75 and A = 11.5. Undo works. t = 8 into the plate above is refused.
  - **Handles:**
    - Top handle dragged up 0.6 in → t = 1.625 (1/16 steps) with the bottom edge fixed at y = −0.5; A updated; undo works.
    - Top handle dragged 10 in into the plate above → stops with the top edge at y = 3.5 (to 1e-9), no overlap.
    - Right handle dragged near another part's end → edge at x = 2 exactly.
  - **Discoverability:** right-click → "Edit dimensions…" focuses b. A double-click on the part focuses b. The hint text is present. After a 90° turn, b is labelled "vertical".
- Screenshots (looked at): `dim_added_panel.png` (panel after adding, labels and handles on the drawing), `dim_parts_list.png` (inline fields), `dim_drawing_selected.png`, `dim_inplace_editor.png`.

#### Follow-up (coordinator review, commit 3)

1. **Fields update live.**
   - Before (Phase 1 behaviour): the Left / Right / Bottom / Top edge fields, and the centroid fields, kept their old values until the panel was rebuilt. Example: b = 12 still showed edges −4 / 4.
   - Now every number field in the side panel follows the model whenever it changes from any source: panel field, inline list field, on-drawing label editor, resize handle (also during the drag), Rotate 90°, nudge, or drag of a part. The field being typed in is never overwritten.
   - The inline list fields and the panel fields follow each other.
   - Code:
     - `numIn`: `i._get = get; i._k = k;` after `tagField(i, key);`.
     - `refreshInputs`: re-reads every `#inputPanel input[type="number"]` that has `_get`, except `document.activeElement`.
     - Edge getter: `numIn(() => bb[i], …)` with `const bb = SPC.partGlobal(pt).bbox;` computed once → `numIn(() => SPC.partGlobal(pt).bbox[i], …)`.
     - Pointer-move of `move` and `resize` drags calls `refreshInputs()`.
2. **Dimension labels clear of the edge handles.**
   - Before: a label pulled back into the view could sit on the midpoint handle (`dim_drawing_selected.png`: "t = 1 in" on the right handle).
   - Now each label is placed at the first position that is inside the view and keeps a 4 px gap from every handle and from the other labels. The order tried is: beyond its dimension line; shifted along the line past the handle, either way; then the same on the opposite side of the part, with the dimension line drawn on that side. Only if none fit is it clamped into the view.
   - The rect. tube / tube wall-thickness tag is also shifted clear of the top handle.
   - Code: `dimInfo` gives each dimension two `sides`; `dimMarkup` places the labels (`choose`); `dimLabel` no longer clamps.

How verified (follow-up):
- New browser test (47 checks, 0 failures).
  - Typing b = 12 updates the edges to −6 / 6 live while b keeps focus; the inline list field shows 12.
  - t = 0.75 → edges ±0.375.
  - Inline t = 2 → panel t and edges ±1.
  - Typed left edge = 0 → centroid x 6, right edge 12.
  - Label editor t = 1.5 → panel, edges and inline field.
  - Resize handle → fields live during the drag and after (bottom stays at −0.75).
  - Rotate 90° → edges swap and b is labelled vertical.
  - Nudge → centroid and edges.
  - Labels vs handles at zoom ×0.25, 0.6, 1, 2.5 and 6 for: plate 10 × 1 at 0°, 30° and 90°; bar 4 × 1/4; rect. tube 6 × 8 × 3/8 at 0° and 45°. No label touches a handle (3 px gap) or another label, and labels stay inside the view when zoomed out.
- Re-run:
  - main-vs-branch parity: identical, Validation 60/60;
  - N1 no-overlap tests 47/0, N2 dimension tests 35/0;
  - Phase 1 browser tests 49/0, node cross-check 410/0, geometry 18/0;
  - 400 px: no horizontal scroll.
- Screenshots: `live_panel.png`, `dim_drawing_selected.png` (t label now above the handle), `labels_0..2.png` (plate, rotated plate, rotated rect. tube).

#### Open items

- N-O4. Resize handles are offered for plates, bars and rectangular tubes only (not holes, round parts or rolled shapes, whose sizes come from a list or a single diameter). **Closed 2026-10-10: confirmed (see R1).**


## 2026-10-10 — PR: claude/spc-dxf (PR #87: https://github.com/mlococo88/All-Structural/pull/87)

### X1. Export DXF, to check the section properties with AutoCAD MASSPROP   [new output only — no change to any formula, computed property, storage key or saved format]

- **Engineer's request (2026-10-10):** "Add a DXF output feature, this will allow me to check the section properties quickly using MASSPROP."
- **What it does:** a new header button **Export DXF** (next to Save file) opens a dialog: units shown, coordinate basis (section centroid at 0,0 — default — or the tool's own origin), warnings where MASSPROP will differ, short MASSPROP help. **Download DXF** writes an ASCII DXF R12 (AC1009, CRLF) file named after the project (`section_properties.dxf` when the project name is blank).
- **Geometry = exactly what the properties are computed from:** for every part (hole parts included) the primitives of `SPC.partGlobal(pt).prims` that `analyze` integrates: polygons as closed `POLYLINE`/`VERTEX` (flag 70 = 1), circles as `CIRCLE`. Rectangular tubes and rectangular HSS: the same 24 chords per corner that the tool integrates (`rrectPts(…, 24)`). Round bars, round tubes, round HSS and pipes: the tool integrates exact circles (`circM`), so true CIRCLEs are written. Consecutive coincident vertices (a zero-length straight between two corner arcs) are dropped; this does not change the area integrals. Coordinates are written at full precision (shortest round-trip decimal form, never rounded to the display precision, no exponent notation).
- **Units:** the display units from Settings. in: coordinates in inches, `$INSUNITS = 1`. mm: coordinates × 25.4, `$INSUNITS = 4`. The dialog and the notes state the unit.
- **Coordinate basis.** Stored per browser in the new key `spc_dxfOpts_v1` = `{"basis":"centroid"|"origin"}`. It is written only when the radio is changed, every read and write is in try/catch, and an invalid value falls back to centroid. It is not project data.
  - *centroid* (default): the tool's centroid (x̄, ȳ, as displayed) is moved to 0,0, so MASSPROP "Moments of inertia" X, Y and "Product of inertia" XY are the centroidal I<sub>x</sub>, I<sub>y</sub>, I<sub>xy</sub> directly.
  - *origin*: the tool's own origin, so MASSPROP "Centroid" = x̄, ȳ and its moments are about 0,0 (I + A·d²). The notes give both.
- **Sign convention:** axes as in the tool (+x right, +y up). Product of inertia = ∫xy dA, the sign the tool uses (`polyM`, `circM`). AutoCAD's MASSPROP product of inertia is understood to be the same ∫xy dA (positive with the area mostly in quadrants 1 and 3). **This was not checked in AutoCAD.** A one-time check is given in the Method tab (1 × 1 square, corner at 0,0 → XY = +0.25).
- **Layers:**
  - `SPC-PARTS`: material (colour 7).
  - `SPC-PARTS-N`: material of parts with n ≠ 1 (colour 3; only written when used).
  - `SPC-HOLES`: hole parts and the voids inside tubes (colour 1).
  - `SPC-CENTROID`: cross and small circle at the centroid, principal axes 1 and 2 with tags.
  - `SPC-NOTES` (TEXT):
    - project, date, units, basis, axes and sign, layers;
    - the tool's A, x̄, ȳ, I<sub>x</sub>, I<sub>y</sub>, I<sub>xy</sub>, I<sub>1</sub>, I<sub>2</sub>, θ<sub>p</sub>;
    - the **expected MASSPROP readout** of the exported geometry: Area, Centroid, Moments of inertia, Product of inertia, Radii of gyration, Principal moments with directions;
    - the REGION → UNION → SUBTRACT → MASSPROP steps, what MASSPROP does not report, the warnings and the part list.
  - `SPC-LABELS`: part labels. Written **off** (negative colour) so that REGION does not pick it up.
- **Warnings (dialog and notes):**
  - overlapping parts: UNION merges the overlap once, the tool counts it twice;
  - n ≠ 1: MASSPROP is unweighted, so the expected readout is the unweighted geometry;
  - AISC tabulated option: the DXF holds the plate model;
  - holes not inside material: SUBTRACT removes only the part inside;
  - self-intersecting polygons: REGION fails.
- **Text is ASCII only:**
  - No `^`, which is AutoCAD's caret escape: ezdxf showed "in^2" as "inp", so units are written in2 / in4.
  - × → x, Ø → `%%c`, ² → 2, dashes → `-`. Any other non-ASCII character goes through the copied `enc` (`\U+XXXX`).
  - Long note lines are wrapped at about 120 characters.
- **Not in this change:** DXF import; any change to the calculation, to existing keys or to the saved JSON.

#### Other copies (CLAUDE.md §3)

The writer helpers (`g`, `layer`, `line`, `pline`, `circle`, `text`, `enc`) and the file assembly (HEADER / TABLES / BLOCKS / ENTITIES) are copied from `GPDXF.write` in `Gusset Plate Rating.html` (anchor `/* ---------- writer: ASCII DXF R12 (AC1009), CRLF ---------- */`). Gusset Plate Rating is not changed. Differences in this copy:
- `fmt` writes full precision instead of 8 decimals;
- `$INSUNITS` is 1 or 4;
- `layer()` takes an `off` flag (negative colour);
- `text()` takes `noGrow`, so labels do not move the notes;
- the LTYPE table has CONTINUOUS only (no dashed layers here).

#### Where (anchors): before / after

1. Header button. Anchor `<button type="button" id="btnSaveHdr"`.
   - Before:
     ```html
             <button type="button" id="btnSaveHdr" title="Save the project to a file (.json)">Save file</button>
             <button type="button" id="btnPrint" class="primary" title="Build a printable calculation report">Print report</button>
     ```
   - After:
     ```html
             <button type="button" id="btnSaveHdr" title="Save the project to a file (.json)">Save file</button>
             <button type="button" id="btnDxf" title="Export the section geometry to DXF, to check the properties with AutoCAD MASSPROP">Export DXF</button>
             <button type="button" id="btnPrint" class="primary" title="Build a printable calculation report">Print report</button>
     ```
2. `wireFile()`, anchor `$('btnPrint').addEventListener('click', openPrintDialog);`. One line added before it:
   ```js
     $('btnDxf').addEventListener('click', openDxfDialog);
   ```
3. `buildManual()`: a new section before `  H('Saved data');`:
   ```js
  H('Checking with AutoCAD MASSPROP (Export DXF)');
  UL(['<b>Export DXF</b> (header) writes an ASCII DXF R12 file with exactly the geometry the properties are computed from: each part\'s polygons as closed polylines (rectangular-tube and HSS corners as the same 24 chords per corner), round bars, tubes and pipes as true circles, at full numeric precision, in the display units (in: $INSUNITS = 1; mm: $INSUNITS = 4).',
    '<b>Layers:</b> SPC-PARTS (material), SPC-PARTS-N (material of parts with n ≠ 1), SPC-HOLES (hole parts and the voids inside tubes), SPC-CENTROID (cross at the centroid, principal axes 1 and 2), SPC-NOTES (project, units, basis, the tool\'s A, x̄, ȳ, I<sub>x</sub>, I<sub>y</sub>, I<sub>xy</sub>, I<sub>1</sub>, I<sub>2</sub>, θ<sub>p</sub>, the expected MASSPROP readout and the steps), SPC-LABELS (part labels; off).',
    '<b>Coordinate basis</b> (remembered in this browser): section centroid at 0,0 (default) — MASSPROP "Moments of inertia" X, Y and "Product of inertia" XY are then the centroidal I<sub>x</sub>, I<sub>y</sub>, I<sub>xy</sub>; or the tool\'s own origin — MASSPROP "Centroid" = x̄, ȳ and its moments are about 0,0. Axes: +x right, +y up; product of inertia = ∫xy dA, the sign the tool uses and, as understood, the sign MASSPROP uses (check once: a 1 × 1 square with a corner at 0,0 in the first quadrant gives XY = +0.25).',
    '<b>Steps:</b> UCS World → REGION (select the objects on SPC-PARTS, SPC-PARTS-N, SPC-HOLES) → UNION the material regions (touching parts union cleanly; separate pieces become one composite region) → SUBTRACT the hole regions → MASSPROP. Compare Area, Centroid, Moments of inertia, Product of inertia and Principal moments.',
    '<b>Differences to expect:</b> MASSPROP is unweighted (compare with every n = 1, or use the unweighted values in the notes); rolled shapes are exported as their plate model (the AISC tabulated option is not in the geometry); overlapping parts (possible only with "Prevent overlap" off or in an older file) are merged once by UNION but counted twice by the tool — the export dialog warns. MASSPROP does not report J, C<sub>w</sub>, Z, S, the shear centre or Q.']);
   ```
   and in the Saved data list (before, then after):
   ```
   selected input tab <code>${LS_INTAB}</code>. All keys
   selected input tab <code>${LS_INTAB}</code>, DXF export options <code>${LS_DXF}</code>. All keys
   ```
4. New block, inserted immediately before the `PRINT REPORT` banner (`/* ====…` followed by `   PRINT REPORT`):
   ```js
/* =====================================================================
   DXF EXPORT — for checking the section with AutoCAD REGION / MASSPROP.
   Writes exactly the geometry the properties are computed from (each part's
   polygons and circles after mirror, rotation and placement; rectangular-tube
   corners as the same 24 chords per corner; circles as true CIRCLEs), at full
   numeric precision, in the display units. No import.
   ===================================================================== */
const LS_DXF = 'spc_dxfOpts_v1';   // per-browser export options { basis: 'centroid' | 'origin' }; not project data
function dxfOpts() { let o = null; try { o = JSON.parse(lsGet(LS_DXF) || 'null'); } catch (e) { o = null; } return { basis: (o && o.basis === 'origin') ? 'origin' : 'centroid' }; }
function dxfOptsSave(o) { try { lsSet(LS_DXF, JSON.stringify({ basis: o.basis === 'origin' ? 'origin' : 'centroid' })); } catch (e) { } }
const SPCDXF = (function () {
  /* ASCII DXF R12 (AC1009), CRLF. Writer helpers and file assembly copied from GPDXF.write in
     Gusset Plate Rating.html (CLAUDE.md §3: duplicated code stays duplicated). Changes from that copy:
     fmt writes full precision (shortest round-trip form, no rounding); $INSUNITS is 1 (in) or 4 (mm);
     a layer may be written "off" (negative colour). */
  const fmt = x => { if (!isFinite(x) || x === 0) return '0'; let s = String(x); if (/e/i.test(s)) { s = x.toFixed(20); if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, ''); } return /^-0(\.0*)?$/.test(s) ? '0' : s; };
  function enc(s) { return String(s ?? '').replace(/[\r\n\t]+/g, ' ').replace(/[^\x20-\x7e]/g, c => { const cp = c.codePointAt(0); return '\\U+' + cp.toString(16).toUpperCase().padStart(4, '0'); }).slice(0, 250); }
  // TEXT is plain ASCII: '^' is AutoCAD's caret escape (never written); x for the multiplication sign, %%c for the diameter sign
  const asc = s => String(s ?? '').replace(/\^/g, '').replace(/\u00d7/g, 'x').replace(/[\u00d8\u2300]/g, '%%c').replace(/\u00b2/g, '2').replace(/\u2074/g, '4').replace(/[\u2013\u2014]/g, '-');
  const g6 = (v, p) => isNum(v) ? (Math.abs(v) < 1e-12 ? '0' : String(+v.toPrecision(p || 8))) : 'n/a';
  // geometry-only (unweighted, every part n = 1, plate model) properties of the exported primitives, in model units, about the given origin
  function geomProps(R, o) {
    const pr = []; R.parts.forEach(q => q.G.prims.forEach(p => pr.push(p.k === 'poly' ? { k: 'poly', s: p.s, pts: p.pts.map(v => [v[0] - o[0], v[1] - o[1]]) } : { k: 'circ', s: p.s, c: [p.c[0] - o[0], p.c[1] - o[1]], r: p.r })));
    const m = SPC.primsMoments(pr), A = m.A, cx = m.Sy / A, cy = m.Sx / A;
    const Ixc = m.Ixx - A * cy * cy, Iyc = m.Iyy - A * cx * cx, Ixyc = m.Ixy - A * cx * cy, P = SPC.principal(Ixc, Iyc, Ixyc);
    return { A, cx, cy, Ixo: m.Ixx, Iyo: m.Iyy, Ixyo: m.Ixy, Ixc, Iyc, Ixyc, I1: P.I1, I2: P.I2, th: P.th };
  }
  // warnings for the export (things that make MASSPROP differ from the tool)
  function issues(R) {
    const W = [];
    (R.overlaps || []).forEach(o => W.push(`${o.la} and ${o.lb} overlap: UNION merges the common area once, the tool counts it twice, so MASSPROP will differ. Move them apart (or switch "Prevent overlap" on).`));
    if (R.anyN) W.push('Some parts have modulus ratio n other than 1 (layer SPC-PARTS-N). MASSPROP is unweighted: it matches the tool only with every n = 1; the notes give the unweighted values it should show.');
    if (R.anyTab) W.push('Some rolled shapes use the AISC tabulated properties. The DXF holds their plate model (no fillets), so MASSPROP matches the plate model, not the tabulated values; the notes give the values it should show.');
    (R.warnings || []).forEach(w => { if (/^Hole .* not entirely inside/.test(w)) W.push(w + ' SUBTRACT removes only the part inside the material.'); else if (/self-intersecting/.test(w)) W.push(w + ' REGION cannot make a region from it.'); });
    return W;
  }
  function write(R, M, opt) {
    opt = opt || {};
    const mm = opt.units === 'mm', f = mm ? 25.4 : 1, uL = mm ? 'mm' : 'in';
    const o = opt.basis === 'origin' ? [0, 0] : [R.cx, R.cy];
    const tp = v => [(v[0] - o[0]) * f, (v[1] - o[1]) * f];
    const L = [], ent = [], bb = [Infinity, Infinity, -Infinity, -Infinity];
    const grow = (x, y) => { if (!isFinite(x) || !isFinite(y)) return; bb[0] = Math.min(bb[0], x); bb[1] = Math.min(bb[1], y); bb[2] = Math.max(bb[2], x); bb[3] = Math.max(bb[3], y); };
    const g = (c, v) => ent.push(String(c).padStart(3), String(v));
    const layer = (name, col, lt = 'CONTINUOUS', off = false) => { if (!L.some(l => l[0] === name)) L.push([name, off ? -col : col, lt]); return name; };
    const line = (ly, a, b) => { g(0, 'LINE'); g(8, ly); g(10, fmt(a[0])); g(20, fmt(a[1])); g(30, 0); g(11, fmt(b[0])); g(21, fmt(b[1])); g(31, 0); grow(a[0], a[1]); grow(b[0], b[1]); };
    const pline = (ly, pts, closed = true) => { g(0, 'POLYLINE'); g(8, ly); g(66, 1); g(10, 0); g(20, 0); g(30, 0); g(70, closed ? 1 : 0);
      pts.forEach(q => { g(0, 'VERTEX'); g(8, ly); g(10, fmt(q[0])); g(20, fmt(q[1])); g(30, 0); grow(q[0], q[1]); }); g(0, 'SEQEND'); g(8, ly); };
    const circle = (ly, c, r) => { g(0, 'CIRCLE'); g(8, ly); g(10, fmt(c[0])); g(20, fmt(c[1])); g(30, 0); g(40, fmt(r)); grow(c[0] - r, c[1] - r); grow(c[0] + r, c[1] + r); };
    const text = (ly, at, h, s, noGrow) => { g(0, 'TEXT'); g(8, ly); g(10, fmt(at[0])); g(20, fmt(at[1])); g(30, 0); g(40, fmt(h)); g(1, enc(s)); if (!noGrow) { grow(at[0], at[1]); grow(at[0] + 0.62 * h * String(s).length, at[1] + h); } };
    layer('0', 7);
    const LP = layer('SPC-PARTS', 7), LH = layer('SPC-HOLES', 1);
    // 1. the geometry, exactly as computed (holes and the voids inside tubes on SPC-HOLES)
    let nPoly = 0, nCirc = 0;
    R.parts.forEach(q => {
      const LS = Math.abs(q.n - 1) > 1e-12 ? layer('SPC-PARTS-N', 3) : LP;
      q.G.prims.forEach(pr => {
        const ly = pr.s < 0 ? LH : LS;
        if (pr.k === 'circ') { circle(ly, tp(pr.c), pr.r * f); nCirc++; return; }
        const P = []; pr.pts.forEach(v => { const w = tp(v), z = P[P.length - 1]; if (!z || Math.hypot(w[0] - z[0], w[1] - z[1]) > 1e-12 * f) P.push(w); });
        if (P.length > 2 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) <= 1e-12 * f) P.pop();
        pline(ly, P); nPoly++;
      });
    });
    const gb = bb.slice(), ext = Math.max(gb[2] - gb[0], gb[3] - gb[1], 1e-9);
    // 2. centroid cross and principal axes
    const LC = layer('SPC-CENTROID', 6), c0 = tp([R.cx, R.cy]), cs = 0.06 * ext, ax = 0.45 * ext;
    line(LC, [c0[0] - cs, c0[1]], [c0[0] + cs, c0[1]]); line(LC, [c0[0], c0[1] - cs], [c0[0], c0[1] + cs]); circle(LC, c0, cs / 3);
    const u1 = R.u1, u2 = R.u2, hC = 0.025 * ext;
    line(LC, [c0[0] - ax * u1[0], c0[1] - ax * u1[1]], [c0[0] + ax * u1[0], c0[1] + ax * u1[1]]);
    line(LC, [c0[0] - ax * u2[0], c0[1] - ax * u2[1]], [c0[0] + ax * u2[0], c0[1] + ax * u2[1]]);
    text(LC, [c0[0] + ax * u1[0], c0[1] + ax * u1[1]], hC, 'axis 1 (I1)'); text(LC, [c0[0] + ax * u2[0], c0[1] + ax * u2[1]], hC, 'axis 2 (I2)');
    // 3. part labels (own layer, written "off" so it is never picked up by REGION)
    const LL = layer('SPC-LABELS', 8, 'CONTINUOUS', true);
    R.parts.forEach(q => text(LL, tp(q.geo.c), 0.03 * ext, asc((q.pt.lbl || q.pt.id) + (Math.abs(q.n - 1) > 1e-12 ? ' (n = ' + q.n + ')' : '')), true));
    // 4. notes: tool results, expected MASSPROP readout, steps
    const LN = layer('SPC-NOTES', 4), hN = Math.max(0.016 * ext, 1e-6), x0 = bb[2] + 0.08 * ext;   // right of the parts, the axes and their tags
    const GP = geomProps(R, o), fA = f * f, fI = fA * fA, p = M.project || {}, d = new Date();
    const today = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const u2s = uL + '2', u4s = uL + '4', deg = r => (+(r * 180 / Math.PI).toFixed(4)) + ' deg';
    const pa = SPC.principal(GP.Ixc, GP.Iyc, GP.Ixyc), d1 = [Math.cos(pa.th), Math.sin(pa.th)], d2 = [-Math.sin(pa.th), Math.cos(pa.th)];
    // round-off zeros (e.g. Ixy = 1e-14 for a symmetric section) are written as 0
    const sI = Math.max(Math.abs(GP.Ixo), Math.abs(GP.Iyo), Math.abs(R.Ix), Math.abs(R.Iy)) * fI, z = (v, sc) => Math.abs(v) < 1e-12 * sc ? 0 : v;
    const N = [];
    N.push(['SECTION PROPERTY CALCULATOR - DXF FOR CHECKING WITH AUTOCAD MASSPROP', 1.3]);
    N.push(`Project: ${p.name || '-'}   Member: ${p.member || '-'}   Job: ${p.job || '-'}   Date: ${p.date || today}   Exported: ${today}`);
    N.push(`Units: ${mm ? 'millimetres (drawing unit = 1 mm, $INSUNITS = 4)' : 'inches (drawing unit = 1 in, $INSUNITS = 1)'}. Coordinates at full precision.`);
    N.push(opt.basis === 'origin' ? 'Coordinate basis: the tool\'s own origin at (0,0). MASSPROP Centroid = the tool\'s xbar, ybar; its Moments/Product of inertia are about (0,0), not the centroid.'
      : `Coordinate basis: section centroid at (0,0) (the tool's xbar = ${g6(z(R.cx * f, ext), 10)}, ybar = ${g6(z(R.cy * f, ext), 10)} ${uL} moved to 0,0). MASSPROP Moments/Product of inertia are then centroidal.`);
    N.push('Axes as in the tool: +x right, +y up. Product of inertia Ixy = integral of x*y dA (positive with the area mostly in quadrants 1 and 3; AutoCAD MASSPROP uses the same sign, as understood).');
    N.push('Layers: SPC-PARTS = material (closed polylines, circles); SPC-PARTS-N = material of parts with n other than 1; SPC-HOLES = holes and the voids inside tubes; SPC-CENTROID; SPC-NOTES; SPC-LABELS (off).');
    N.push(`Geometry exactly as the tool computes it: ${nPoly} closed polyline${nPoly === 1 ? '' : 's'}, ${nCirc} circle${nCirc === 1 ? '' : 's'}. Rectangular tube / HSS corners are 24 straight chords per corner (as in the tool); round parts are true circles.`);
    N.push(['TOOL RESULTS (as displayed in the tool' + (R.anyN ? ', transformed with n' : '') + (R.anyTab ? ', AISC tabulated values where selected' : '') + '):', 1.1]);
    N.push(`A = ${g6(R.A * fA)} ${u2s}   xbar = ${g6(z(R.cx * f, ext))} ${uL}   ybar = ${g6(z(R.cy * f, ext))} ${uL}  (tool axes)`);
    N.push(`Ix = ${g6(R.Ix * fI)} ${u4s}   Iy = ${g6(R.Iy * fI)} ${u4s}   Ixy = ${g6(z(R.Ixy * fI, sI))} ${u4s}  (about the centroid)`);
    N.push(`I1 = ${g6(R.I1 * fI)} ${u4s}   I2 = ${g6(R.I2 * fI)} ${u4s}   theta_p = ${deg(R.thp)} (from +x to axis 1, CCW)`);
    N.push([`EXPECTED MASSPROP READOUT (this geometry, unweighted, UCS = World)${(R.anyN || R.anyTab) ? ' - differs from the tool results, see the warnings' : ''}:`, 1.1]);
    N.push(`Area: ${g6(GP.A * fA)}`);
    N.push(`Centroid: X: ${g6(z(GP.cx * f, ext))}  Y: ${g6(z(GP.cy * f, ext))}`);
    N.push(`Moments of inertia: X: ${g6(GP.Ixo * fI)}  Y: ${g6(GP.Iyo * fI)}`);
    N.push(`Product of inertia: XY: ${g6(z(GP.Ixyo * fI, sI))}`);
    N.push(`Radii of gyration: X: ${g6(Math.sqrt(GP.Ixo / GP.A) * f)}  Y: ${g6(Math.sqrt(GP.Iyo / GP.A) * f)}`);
    N.push(`Principal moments about centroid: ${g6(pa.I1 * fI)} along [${g6(d1[0], 6)} ${g6(d1[1], 6)}],  ${g6(pa.I2 * fI)} along [${g6(d2[0], 6)} ${g6(d2[1], 6)}]  (MASSPROP may list them in the other order)`);
    if (opt.basis === 'origin') N.push(`(About the centroid: Ix = ${g6(GP.Ixc * fI)}, Iy = ${g6(GP.Iyc * fI)}, Ixy = ${g6(z(GP.Ixyc * fI, sI))}; MASSPROP moments = these + A*ybar*ybar, + A*xbar*xbar, + A*xbar*ybar.)`);
    N.push(['STEPS IN AUTOCAD:', 1.1]);
    N.push('1. UCS -> World. Thaw/turn on SPC-PARTS, SPC-PARTS-N and SPC-HOLES; leave SPC-LABELS off.');
    N.push('2. REGION -> select every object on SPC-PARTS, SPC-PARTS-N and SPC-HOLES (e.g. QSELECT by layer).');
    N.push('3. UNION -> select the regions of SPC-PARTS (and SPC-PARTS-N). Parts that only touch union cleanly; separate pieces become one composite region.');
    N.push('4. SUBTRACT -> select the union, Enter, then the hole regions (SPC-HOLES), Enter.');
    N.push('5. MASSPROP -> select the region. Compare Area, Centroid, Moments of inertia, Product of inertia and Principal moments with the values above.');
    N.push('MASSPROP does not report J, Cw, Z (plastic), S (elastic moduli), the shear centre or Q: check those another way.');
    const W = issues(R);
    if (W.length) { N.push(['WARNINGS:', 1.1]); W.forEach(w => N.push('- ' + w)); }
    N.push([mm ? 'PARTS (descriptions as in the tool, sizes in inches):' : 'PARTS:', 1.1]);
    R.parts.forEach(q => N.push(`${q.pt.lbl || q.pt.id}: ${q.G.g.desc || q.pt.type}${q.pt.hole ? ' (hole)' : ''}${Math.abs(q.n - 1) > 1e-12 ? ', n = ' + q.n : ''}${q.use ? ', AISC tabulated' : ''}`));
    let y = gb[3];
    const wrap = s => { const o = []; let l = ''; String(s).split(' ').forEach(w => { if (l && (l + ' ' + w).length > 120) { o.push(l); l = '   ' + w; } else l = l ? l + ' ' + w : w; }); if (l) o.push(l); return o; };
    N.forEach(s => { const big = Array.isArray(s), hh = hN * (big ? s[1] : 1); if (big) y -= 0.6 * hN; wrap(asc(big ? s[0] : s)).forEach(t => { text(LN, [x0, y - hh], hh, t); y -= 1.6 * hh; }); });
    // assemble (as GPDXF.write)
    const out = [], h = (c, v) => out.push(String(c).padStart(3), String(v));
    h(0, 'SECTION'); h(2, 'HEADER');
    h(9, '$ACADVER'); h(1, 'AC1009'); h(9, '$INSBASE'); h(10, 0); h(20, 0); h(30, 0);
    h(9, '$EXTMIN'); h(10, fmt(bb[0])); h(20, fmt(bb[1])); h(30, 0); h(9, '$EXTMAX'); h(10, fmt(bb[2])); h(20, fmt(bb[3])); h(30, 0);
    h(9, '$LTSCALE'); h(40, 1); h(9, '$INSUNITS'); h(70, mm ? 4 : 1); h(0, 'ENDSEC');
    h(0, 'SECTION'); h(2, 'TABLES');
    h(0, 'TABLE'); h(2, 'LTYPE'); h(70, 1);
    h(0, 'LTYPE'); h(2, 'CONTINUOUS'); h(70, 0); h(3, 'Solid line'); h(72, 65); h(73, 0); h(40, 0);
    h(0, 'ENDTAB');
    h(0, 'TABLE'); h(2, 'LAYER'); h(70, L.length); L.forEach(([n, c, lt]) => { h(0, 'LAYER'); h(2, n); h(70, 0); h(62, c); h(6, lt); }); h(0, 'ENDTAB');
    h(0, 'TABLE'); h(2, 'STYLE'); h(70, 1); h(0, 'STYLE'); h(2, 'STANDARD'); h(70, 0); h(40, 0); h(41, 1); h(50, 0); h(71, 0); h(42, 0.2); h(3, 'txt'); h(4, ''); h(0, 'ENDTAB');
    h(0, 'ENDSEC');
    h(0, 'SECTION'); h(2, 'BLOCKS'); h(0, 'ENDSEC');
    h(0, 'SECTION'); h(2, 'ENTITIES'); out.push(...ent); h(0, 'ENDSEC'); h(0, 'EOF');
    return { text: out.join('\r\n') + '\r\n', warnings: W, layers: L.map(l => l[0]), expected: GP, units: uL, f };
  }
  return { write, issues, geomProps, fmt };
})();
function dxfFileName() { return ((M.project.name || '').trim() ? M.project.name.trim().replace(/[^\w\-]+/g, '_') : 'section_properties') + '.dxf'; }
function openDxfDialog() {
  const old = $('dxfOverlay'); if (old) old.remove();
  const O = dxfOpts(), mm = unitSys() === 'mm';
  const ov = el('div'); ov.id = 'dxfOverlay'; ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,25,40,.45);z-index:60;display:flex;align-items:center;justify-content:center';
  const box = el('div'); box.style.cssText = 'background:#fff;border-radius:8px;padding:16px 20px;width:min(520px,92vw);max-height:86vh;overflow:auto;font-family:var(--font-ui);box-shadow:0 12px 40px rgba(0,0,0,.3)';
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Export DXF');
  box.appendChild(el('div', null, '<b style="font-size:11pt">Export DXF — check with AutoCAD MASSPROP</b>'));
  box.appendChild(el('div', 'hint', 'The DXF holds exactly the geometry the properties are computed from: each part as a closed polyline (rectangular-tube corners as the same 24 chords per corner), round parts as true circles, holes and tube voids on their own layer. ASCII DXF R12.'));
  box.appendChild(el('div', 'note', `<b>Units:</b> ${mm ? 'millimetres (1 drawing unit = 1 mm)' : 'inches (1 drawing unit = 1 in)'} — the display units from Settings.`));
  if (!R || !R.ok) { box.appendChild(el('div', 'errBox', 'There are no results (input errors): nothing to export.')); }
  const bas = el('div'); bas.style.cssText = 'margin:6px 0;font-size:9.5pt';
  bas.appendChild(el('div', null, '<b>Coordinate basis</b>'));
  const radio = (v, lbl) => { const r = el('label'); r.style.cssText = 'display:flex;gap:8px;align-items:flex-start;padding:2px 0;cursor:pointer'; const c = document.createElement('input'); c.type = 'radio'; c.name = 'dxfBasis'; c.value = v; c.checked = O.basis === v; c.addEventListener('change', () => { if (c.checked) { O.basis = v; dxfOptsSave(O); } }); r.appendChild(c); r.appendChild(el('span', null, lbl)); return r; };
  bas.appendChild(radio('centroid', 'Section centroid at 0,0 — MASSPROP "Moments of inertia" X, Y and "Product of inertia" XY are then the centroidal I<sub>x</sub>, I<sub>y</sub>, I<sub>xy</sub> directly.'));
  bas.appendChild(radio('origin', 'The tool\'s own origin at 0,0 — MASSPROP "Centroid" = x̄, ȳ; its moments are about 0,0 (= I + A·d²).'));
  box.appendChild(bas);
  if (R && R.ok) { const W = SPCDXF.issues(R); if (W.length) box.appendChild(el('div', 'warnBox', '<b>MASSPROP will differ from the tool:</b><ul style="margin:3px 0 0 16px;padding:0">' + W.map(w => '<li>' + esc(w) + '</li>').join('') + '</ul>')); }
  box.appendChild(el('div', 'hint', '<b>Checking with MASSPROP:</b> UCS World. REGION (select the objects on SPC-PARTS, SPC-PARTS-N and SPC-HOLES) → UNION the material regions → SUBTRACT the hole regions → MASSPROP. Compare Area, Centroid, Moments and Product of inertia, Principal moments with the values in the drawing notes (layer SPC-NOTES). Sign of the product of inertia: ∫xy dA, as in the tool. MASSPROP is unweighted (n = 1) and does not give J, C<sub>w</sub>, Z, S, the shear centre or Q.'));
  const row = el('div', 'btnRow'); row.style.marginTop = '10px';
  const go = el('button', 'btn primary', 'Download DXF'); go.type = 'button'; go.id = 'dxfGo'; go.disabled = !(R && R.ok); if (go.disabled) { go.style.opacity = '.45'; go.style.cursor = 'default'; }
  go.addEventListener('click', () => { ov.remove(); exportDxf(O); });
  const ca = el('button', 'btn', 'Cancel'); ca.type = 'button'; ca.addEventListener('click', () => ov.remove());
  row.appendChild(go); row.appendChild(ca); box.appendChild(row); ov.appendChild(box);
  ov.addEventListener('click', e => { if (e.target === ov) ov.remove(); });
  document.body.appendChild(ov); go.focus();
}
function exportDxf(O) {
  if (!R || !R.ok) { toast('No results: nothing to export'); return; }
  let w; try { w = SPCDXF.write(R, M, { units: unitSys(), basis: (O || dxfOpts()).basis }); } catch (e) { console.error(e); alert('Could not write the DXF: ' + e.message); return; }
  const blob = new Blob([w.text], { type: 'application/dxf' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = dxfFileName();
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  toast('DXF exported' + (w.warnings.length ? ' — see the warnings in its notes' : ''));
}
   ```

#### Check case (expected MASSPROP readout, can be checked by hand)

PL 12 × 1 (b = 12, t = 1), centroid at (3, 2), units in, basis = tool origin:
- Tool: A = 12 in², x̄ = 3, ȳ = 2, I<sub>x</sub> = 12·1³/12 = 1, I<sub>y</sub> = 1·12³/12 = 144, I<sub>xy</sub> = 0 (in⁴).
- DXF: one closed polyline (−3, 1.5), (9, 1.5), (9, 2.5), (−3, 2.5).
- Expected MASSPROP:
  - Area 12; Centroid X 3, Y 2.
  - Moments of inertia X = 1 + 12·2² = **49**, Y = 144 + 12·3² = **252**.
  - Product of inertia XY = 0 + 12·3·2 = **72**.
  - Radii of gyration X = √(49/12) = 2.0207259, Y = √(252/12) = 4.5825757.
  - Principal moments about the centroid: 144 and 1.
- The DXF notes and the ezdxf rebuild give the same values.
- With basis = centroid the same model gives Centroid 0, 0 and Moments X = 1, Y = 144, XY = 0.

#### How verified

- `node --check` of every inline script.
- Headless Chromium (Playwright): 12 models × 2 bases exported through the real button, the dialog radio and **Download DXF** (24 files). No console errors. Models:
  - single plate;
  - W14X90 (plate model);
  - HSS10X6X1/2 (chords);
  - round tube D 6 × 1/2 + Pipe6STD (circles);
  - 2L4X4X1/2 back to back, 3/8 gap;
  - built-up box (4 plates);
  - plate girder with a rectangular and a round hole;
  - rotated parts: plate at 30°, mirrored L6X4X1/2 at 17°, rect. tube at 41.3°;
  - W14X90 + slab with n = 1/8;
  - plate girder + rotated angle + hole, in **mm**;
  - C15X33.9 with the AISC tabulated option, at 25°;
  - two overlapping plates.
- ezdxf 1.4.4:
  - `recover.readfile` + `doc.audit()` → **0 errors** on all 24 files; `$INSUNITS` is 1 or 4 as expected.
  - Independent rebuild: shoelace / Green's theorem on the polylines, exact circles, `SPC-HOLES` subtracted. A, centroid, I<sub>x</sub>, I<sub>y</sub>, I<sub>xy</sub> (about the centroid and about 0,0), I<sub>1</sub> and I<sub>2</sub> agree with the tool's plate-model values to **≤ 2.7e-15 relative** (worst over all files). These are the tool's own displayed values whenever every n = 1 and no tabulated option is used.
  - The expected-readout numbers written in the notes agree with the rebuild to 8 significant figures.
- Storage:
  - the export leaves `spc_autosave_v1` unchanged;
  - no new key is written until the basis radio is changed, and then only `spc_dxfOpts_v1`;
  - a corrupt stored value falls back to centroid;
  - with no results, the Download button is disabled.
- main vs branch: default example and all 8 templates. The results text of every output tab, the warnings and the saved model are identical; Validation 60/60 on both.
- 400 px wide: no horizontal scroll; the header buttons wrap.
- Screenshots looked at: `dxf_dialog.png`, `dxf_dialog_warn.png`, `method_tab.png`, `narrow_dialog.png`, and ezdxf renders of three exported files.

#### Open items

- X-O1. Not checked in AutoCAD: the sign of the MASSPROP product of inertia, and the order in which MASSPROP lists the principal moments. Both are taken from its documentation as understood. Please confirm on first use (1 × 1 square check in the Method tab).
- X-O2. MASSPROP is unweighted. With n ≠ 1, compare against the "expected MASSPROP readout" (unweighted) in the notes, or set every n = 1 before exporting.
- X-O3. Rolled shapes are exported as their plate model. With the AISC tabulated option, the tool's tabulated A and I will differ from MASSPROP by the fillet area. This is expected.
- X-O4. Units of the export (asked in the PR: display units, or always inches?). **Closed 2026-10-10: keep the display units, no change (see R2).** X-O1 (AutoCAD sign / order check) and X-O3 (AISC tabulated option) stay open.


## 2026-10-10 — PR: claude/spc-rotate-warn (PR #88: https://github.com/mlococo88/All-Structural/pull/88)

### R1. Rotate / flip under Prevent overlap: applied in place with a warning; open items N-O1 to N-O4 closed   [drawing behaviour — no change to any formula, computed property, storage key or saved format]

**Engineer's decisions (2026-10-10) on the open items of N1 / N2:**

| Item | Decision | Result |
|---|---|---|
| N-O1 | Confirmed: holes move with their part. | No code change. |
| N-O2 | **Changed.** A rotate or flip that would make the part overlap another is neither moved to the nearest free position nor refused. It is applied in place, about the same point as with Prevent overlap off, and a warning is shown: a toast naming the part(s) it now overlaps, plus the existing overlap warning in "Check the model" with its per-pair "Fix: move apart" button. Properties are computed as for any overlap (common area counted twice). Drag, nudge, paste and typed-position rules are unchanged. | Changed in this entry. |
| N-O3 | Confirmed: a hole must lie within one part. | No code change. |
| N-O4 | Confirmed: resize handles only on plates, bars and rectangular tubes. | No code change. |

- **Rotate/flip actions covered:**
  - toolbar: Flip H, Flip V, ⟲ 90°, ⟳ 90°, ∠… (angle);
  - right-click menu: Flip horizontal / vertical, Rotate 90° CCW / CW, Rotate by angle…;
  - keys H, V, R, Shift+R;
  - Part properties: Flip ↔ / Flip ↕ / ⟲ 90° / ⟳ 90° buttons, the **⟲ Rotate 90°** button under the size fields, the **Rotation (CCW)** field and the **Mirrored** box.
  - Single parts and groups.
- **Same point as with Prevent overlap off:** unchanged. A single part turns about its centroid; several parts turn about the centre of their bounding box. Holes inside the part still turn with it (N-O1), about the part centroid, so each hole keeps its place relative to its part.
- **Mirror copy (decided here):** it makes a **new** part and is not a rotate/flip of an existing part. It therefore keeps the N1 rule: the copy goes to the nearest free position, touching. The same applies to Duplicate and Paste.
- **Warning:**
  - The toast is amber (`--warn`) and stays 7 s instead of 2.2 s. Example: "Rotated 90° — now overlaps PL1 (common area counted twice). Check the model → Fix: move apart."
  - For the Rotation field / Mirrored box the toast reads "Applied to PL2 — now overlaps PL1 (…)". These two fields no longer show the "Not applied" box or turn red.
  - With Prevent overlap off, nothing changes (ordinary toast, no extra text). A rotate/flip that does not overlap gives the same toast as before.
- **Undo** restores the previous orientation and position in one step (one undo snapshot per action, as before).

#### Where (anchors) — exact before / after

1. CSS, after `#toast.show{opacity:.94}` — added:
```css
#toast.warn{background:var(--warn)}
```
2. `function toast(t)`:
```js
// before
function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => e.classList.remove('show'), 2200); }
// after
function toast(t, warn) { const e = $('toast'); e.textContent = t; e.classList.toggle('warn', !!warn); e.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => e.classList.remove('show'), warn ? 7000 : 2200); }
```
3. New function, before `function novRefuse(what, why) {`:
```js
// rotate / flip of existing parts: applied in place even if the result overlaps (engineer's decision N-O2, 2026-10-10); the warning names the parts now overlapped
function novRotWarn(ids) {
  if (!NOOV) return '';
  const ov = SPC.NOV.overlapping(novWorld(ids), [0, 0]).map(id => (partById(id) || {}).lbl || id);
  return ov.length ? ' — now overlaps ' + ov.join(', ') + ' (common area counted twice). Check the model → Fix: move apart.' : '';
}
```
4. `function guardEdit(ids, fn, inp) {` — new second line. Ids flagged `rotWarn` are applied first, then warned:
```js
  if (ids.rotWarn) { ids = ids.filter(id => partById(id)); fn(); if (OVEDIT) { OVEDIT = null; renderOvEdit(); } const w = novRotWarn(ids); if (w) toast('Applied to ' + ids.map(id => partById(id).lbl).join(', ') + w, true); return true; }
```
5. `function actFlip(ax, ids) {`:
```js
// before
  const all = sp0.map(p => p.id).concat(novCarried(new Set(sp0.map(p => p.id)))), sp = all.map(partById), was = NOOV && novOK(all);
  …
  const res = was ? novResolve(all) : null; if (res && !res.ok) { novRefuse('Not flipped', res.why); return; }
  afterGeo(true); toast((ax === 'h' ? 'Flipped horizontally' : 'Flipped vertically') + (c0 ? ' (as a group)' : '') + movedTxt(res));
// after
  const all = sp0.map(p => p.id).concat(novCarried(new Set(sp0.map(p => p.id)))), sp = all.map(partById);
  …
  const w = novRotWarn(all);
  afterGeo(true); toast((ax === 'h' ? 'Flipped horizontally' : 'Flipped vertically') + (c0 ? ' (as a group)' : '') + w, !!w);
```
6. `function actRotate(a, about) {`: the same first-line change (`, was = NOOV && novOK(all)` removed), and
```js
// before
  const res = was ? novResolve(all) : null; if (res && !res.ok) { novRefuse('Not rotated', res.why); return; }
  afterGeo(true); toast('Rotated ' + a + '°' + (c0 ? (about ? '' : ' (as a group)') : '') + movedTxt(res));
// after
  const w = novRotWarn(all);
  afterGeo(true); toast('Rotated ' + a + '°' + (c0 ? (about ? '' : ' (as a group)') : '') + w, !!w);
```
7. `buildPartPane`:
   - `const pt = sp[0], g = SPC.partGeom(pt), GD = [pt.id];` → `const pt = sp[0], g = SPC.partGeom(pt), GD = [pt.id], GR = Object.assign([pt.id], { rotWarn: true });`
   - Rotation (CCW) field: `'pp_rot', { k: 'deg', geo: true, guard: GD }` → `guard: GR`.
   - Mirrored box: `chkIn(() => pt.mir, v => { pt.mir = v; }, 'pp_mir', true, true, GD)` → `…, GR)`.
   - All other part-panel fields keep `GD`, so typed positions and sizes are still refused with "Place touching".
8. Text:
   - Settings → Prevent overlap hint:
     - "new, pasted, copied, rotated and flipped parts go to the nearest free position;" → "new, pasted and copied parts go to the nearest free position;".
     - Added after "…are not applied.": " A rotate or flip is always applied in place; if the part then overlaps another, a warning names it (Check the model → Fix: move apart)."
   - `warnPanel` hint: "(e.g. in a project saved before overlap prevention)" → "(e.g. in a project saved before overlap prevention, or after a rotate or flip)".
   - Method → Drawing, "Flip and rotate" bullet, appended: "With "Prevent overlap" on, a rotate or flip (toolbar, right-click, keys, Rotate 90° button, Rotation field, Mirrored box) is still applied in place, about the same point; if the part then overlaps another, the message names it and Check the model lists the pair with "Fix: move apart". Until fixed, the overlap is counted twice, as for any overlap."
   - Method → Export DXF, "Differences to expect": "(possible only with "Prevent overlap" off or in an older file)" → "(possible with "Prevent overlap" off, after a rotate or flip, or in an older file)".
- `movedTxt`, `novRefuse` and `novResolve` are unchanged. Paste, duplicate, mirror copy, add, "Move by" and "Place touching" still use them.

#### Check case

Setup: PL1 plate 10 × 1 at (0, 0); PL2 plate 4 × 1 at (0, 1.5), above PL1. The bottom of PL2 is at y = 1.0 and the top of PL1 at 0.5, so the gap is 0.5. Select PL2 and press R (rotate 90° CCW). PL2 becomes 1 wide × 4 tall about its centroid, spanning y = −0.5 … 3.5.

- **Before (N1):** PL2 is moved up to touching, centroid (0, 2.5). No warning.
  - A = 10 + 4 = 14 in².
  - ȳ = 4 × 2.5 / 14 = 0.714286 in.
  - I<sub>x</sub> = 10/12 + 10 × 0.714286² + 64/12 + 4 × 1.785714² = 0.8333 + 5.1020 + 5.3333 + 12.7551 = **24.0238 in⁴**.
  - I<sub>y</sub> = 1000/12 + 4/12 = 83.667 in⁴.
- **After (R1):** PL2 stays at (0, 1.5) with rotation 90°. It overlaps PL1 over 1 × 1 = 1 in² (y −0.5 … 0.5, x −0.5 … 0.5).
  - A = 14 in² (overlap counted twice).
  - ȳ = 4 × 1.5 / 14 = 0.428571 in.
  - I<sub>x</sub> = 0.8333 + 10 × 0.428571² + 5.3333 + 4 × 1.071429² = 0.8333 + 1.8367 + 5.3333 + 4.5918 = **12.5952 in⁴**.
  - I<sub>y</sub> = 83.667 in⁴.
  - Toast: "Rotated 90° — now overlaps PL1 (common area counted twice). Check the model → Fix: move apart."
  - Warning: "PL1 and PL2 overlap (about 1 in² counted twice)", with **Fix: move apart**. Fix moves PL2 (the smaller part) to (0, 2.5), which gives the "before" values.
- Both sets of numbers were confirmed with the engine in Node (`SPC.analyze`): 24.023810 / 12.595238 in⁴.
- The "after" values are identical to what the tool gives for the same rotation with Prevent overlap off, both before and after this change.

#### How verified

- `node --check` of every inline script (4 scripts, 0 errors). The engine block (`const DBVER=` … `/* SPC-ENGINE-END */`) is byte-identical to main.
- **No-overlap browser tests** (section 6 rewritten; 70 checks, 0 failures, no console errors):
  - **Rotate 90° of PL2 above PL1:**
    - In place (0, 1.5, 90°). Geometry, A and I<sub>x</sub> are identical to the same action with Prevent overlap off.
    - Amber toast names PL1. Check the model lists PL1/PL2 with one Fix button. A = 14.
    - Undo → rotation 0 at (0, 1.5), warning gone. Redo works. Fix → PL2 to (0, 2.5). Undo of Fix works.
  - **Other rotate controls:** key R, toolbar ⟲ 90°, right-click → Rotate 90° CCW, and the Part properties ⟲ Rotate 90° button each rotate in place, with the warning and the Fix button.
  - **Rotation field = 90:** applied in place. No "Not applied" box, field not red. Toast "Applied to PL2 — now overlaps PL1 …". Undo → 0.
  - **Mirrored box** on an angle next to a plate: applied in place (same as with Prevent overlap off); the warning names PL3.
  - **Flip V (key V)** of an L4X4X1/2 standing on a plate: flipped in place about its centroid. Geometry, A, I<sub>x</sub> and I<sub>y</sub> are the same as with Prevent overlap off. The warning names PL1. Undo restores exactly. Right-click → Flip vertical gives the same result.
  - **Rotate with no overlap:** ordinary toast "Rotated 90°", no warning.
  - **Plate containing a hole, rotated:** the part stays in place; the hole is carried to its rotated position (still inside); the overlap is warned.
  - **Group rotate of two parts:** same as with Prevent overlap off; the warning names PL1.
  - **All other N1 checks** are unchanged and pass: drag, snap, nudge, paste, duplicate, mirror copy (placed free and touching), add, part-panel refusals and Place touching, holes, toggle, legacy file.
- **Main vs branch, models without overlap:**
  - Default example and all 8 templates: results of every output tab, warnings and saved model identical. Validation 60/60 on both. No console errors.
  - Default example plus six free parts (plate with a hole, L6X4X1/2, rect. tube, round tube, C10X15.3). On each part: rotate 90°, −90° and 45°, flip H, flip V, key R, Rotation field 30°, Mirrored box. Then group rotate, group flip and undo. Across these 45 states, geometry, results, warnings, toasts and autosave are **identical**.
- **Re-run:**
  - N2 dimension tests 35/0; live-field tests 47/0; Phase 1 browser tests 49/0; node geometry 18/0.
  - DXF export: 24 files and 13 UI checks; ezdxf audit 0 errors; worst relative error 2.6e-15.
  - 400 px: no horizontal scroll.
- Screenshots looked at: `rotate_warning.png` (amber toast + Check the model with Fix button), `flip_warning.png`, `rotfield_warning.png`.

#### Open items

- R-O1. The Part properties **Rotation** field and **Mirrored** box do **not** carry the holes inside the part; they change only the part's own orientation. The toolbar, menu and key actions do carry them. This was already so before this change, with Prevent overlap on or off. As a result, a hole can be left partly outside its part, and the existing "Hole … is not entirely inside one material part" warning appears. Making these two fields carry holes, as N-O1 implies, would be a further behaviour change. Say if it is wanted. **Closed 2026-10-10: yes, they carry the holes exactly as the toolbar does (see R2).**


## 2026-10-10 — PR: claude/spc-hole-carry (PR #89: https://github.com/mlococo88/All-Structural/pull/89)

### R2. Rotation field and Mirrored box carry the holes inside the part (R-O1 closed); DXF units decided (X-O4 closed)   [drawing behaviour — no change to any formula, computed property, storage key or saved format]

**Engineer's decisions (2026-10-10):**

| Item | Decision | Result |
|---|---|---|
| R-O1 | **Yes.** The Part properties **Rotation (CCW)** field and **Mirrored** box carry the holes inside the part exactly as the toolbar / menu / key rotate and flip do: same pivot, same rule for which holes are "inside the part", same behaviour with Prevent overlap on and off. | Changed in this entry. |
| X1 units | Keep the display units for the DXF export (in → in, `$INSUNITS = 1`; mm → mm, `$INSUNITS = 4`). | No code change. Recorded as X-O4, closed. X-O1 and X-O3 stay open. |

- **What the toolbar path does (the two fields now do the same):**
  - **Which holes:** `novCarried(new Set([part id]))`, i.e. holes wholly inside the part and not wholly inside any other solid part.
  - **Prevent overlap off:** `novCarried` returns nothing, so neither the toolbar nor the fields carry holes in that mode. This is unchanged and matches the toolbar, as decided.
  - **Pivot:** the part centroid (part x, y), as for a single-part toolbar rotate or flip.
  - **Rotation field, old value r₀ → new value r:** each carried hole turns by a = r − r₀ about the centroid. Its position is rotated by a and its rotation becomes norm(rot + a). This is the same arithmetic as `actRotate(a)`, so field 90 and ⟲ 90° give bit-identical geometry.
  - **Mirrored box:** toggling the mirror in the part's own frame is a reflection about the line through the centroid at angle r₀ + 90°. Each carried hole is reflected about that line:
    - position (dx, dy) → (−cos 2r₀·dx − sin 2r₀·dy, −sin 2r₀·dx + cos 2r₀·dy);
    - hole rotation → norm(2r₀ − rot);
    - hole mirror toggled.
    - With r₀ = 0 this is exactly the toolbar Flip H (x → 2c − x, rot → norm(−rot), mirror toggled).
  - **The part itself** is set exactly as before (`pt.rot = v` / `pt.mir = v`). The overlap warning (R1, `guard: GR`) is unchanged.
- **Other paths that change a part's rotation / mirror (checked):**
  - **Toolbar, menu and keys:** ⇋ Flip H, ⇵ Flip V, ⟲ 90°, ⟳ 90°, ∠…; right-click Flip / Rotate / Rotate by angle…; keys H / V / R / Shift+R. The Part properties Flip ↔ / Flip ↕ / ⟲ 90° / ⟳ 90° buttons and the ⟲ Rotate 90° button under the size fields also belong here. All of these call `actFlip` / `actRotate`, which already carry holes. Unchanged.
  - **Multi-part (group) pane:** it has only Flip / ⟲ / ⟳ buttons, which call `actFlip` / `actRotate` (group about the bounding-box centre). Unchanged; they carry holes.
  - **Parts list inline fields:** sizes only (b × t, angle size), with no rotation or mirror field. Nothing to change.
  - **Undo / redo:** whole-model snapshots. One field edit (focus to blur) or one box click is one undo step, and it restores the part and its holes together.
  - **Polygon vertex edit** (`setPolyGlobal`): resets rot / mir to 0 but keeps the world shape, so holes need not move. Unchanged.
  - **Mirror copy, Duplicate, Paste, templates:** these make new parts, and holes are not copied with them. Unchanged.
  - **Not rotation, noted only:** the Part properties **Centroid x / y** and **edge** fields move the part without its holes. Drag, nudge, "Move by" and align do carry them with Prevent overlap on. Not changed here (see R2-O1).
- **Typing digit by digit** (e.g. "4" then "45") applies each value in turn, so the holes are carried step by step (0 → 4 → 45). The end position equals the toolbar's 45° to within float rounding (1e-15).

#### Where (anchors) — exact before / after

1. `buildPartPane`, anchors `'Rotation (CCW)'` and `'pp_mir'`:
```js
// before
    fRow(body, 'Rotation (CCW)', numIn(() => pt.rot, v => { pt.rot = v; }, 'pp_rot', { k: 'deg', geo: true, guard: GR }), '°', 'About the part centroid. Mirrored = reflected left-right in the part\'s own frame before the rotation.');
    chkRow(body, 'Mirrored', chkIn(() => pt.mir, v => { pt.mir = v; }, 'pp_mir', true, true, GR));
// after
    fRow(body, 'Rotation (CCW)', numIn(() => pt.rot, v => { setOrient(pt, v, pt.mir); }, 'pp_rot', { k: 'deg', geo: true, guard: GR }), '°', 'About the part centroid. Mirrored = reflected left-right in the part\'s own frame before the rotation.');
    chkRow(body, 'Mirrored', chkIn(() => pt.mir, v => { setOrient(pt, pt.rot, v); }, 'pp_mir', true, true, GR));
```
2. New function, inserted before `function novCarriedFix(id) {`:
```js
// Rotation field / Mirrored box of the Part properties: the holes inside the part turn / reflect with it about the part centroid,
// exactly as with the toolbar rotate / flip (same rule for which holes are carried: novCarried, i.e. only with Prevent overlap on).
// Engineer's decision R-O1, 2026-10-10. Mirrored toggles the part's own frame: a reflection about the line through the centroid at rot + 90°.
function setOrient(pt, rot, mir) {
  const r0 = pt.rot || 0, c = [pt.x, pt.y], hs = novCarried(new Set([pt.id])).map(partById);
  if (!!mir !== !!pt.mir) {
    const a = 2 * r0 * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a);
    hs.forEach(h => { const dx = h.x - c[0], dy = h.y - c[1]; h.x = c[0] - cs * dx - sn * dy; h.y = c[1] - sn * dx + cs * dy; h.rot = norm(2 * r0 - (h.rot || 0)); h.mir = !h.mir; });
  }
  if ((rot || 0) !== r0) {
    const a = (rot || 0) - r0, r = a * Math.PI / 180, cs = Math.cos(r), sn = Math.sin(r);
    hs.forEach(h => { h.rot = norm((h.rot || 0) + a); const dx = h.x - c[0], dy = h.y - c[1]; h.x = c[0] + cs * dx - sn * dy; h.y = c[1] + sn * dx + cs * dy; });
  }
  pt.rot = rot; pt.mir = mir;
}
```
3. Method → Drawing, "Flip and rotate" bullet. Appended after "…as for any overlap.": " With "Prevent overlap" on, holes that lie inside the part turn or flip with it, about the same point, with every one of these controls (Rotation field and Mirrored box included)."

#### Check case

Setup: PL1 plate b = 8, t = 4 at (0, 0). H1 is a rectangular hole 2 wide × 1 high at (2, 1), i.e. x 1…3, y 0.5…1.5, inside PL1. Prevent overlap is on. Select PL1 and type 90 in **Rotation (CCW)**. PL1 becomes 4 wide × 8 tall (x −2…2, y −4…4).

- Plate alone, rotated: A = 32 in²; about (0, 0), I<sub>x</sub> = 4·8³/12 = 170.667 in⁴ and I<sub>y</sub> = 8·4³/12 = 42.667 in⁴.
- **Before (main):** H1 stays at (2, 1), 2 wide × 1 high, half outside PL1 (x 2…3). Warning: "Hole H1 is not entirely inside one material part: the area it removes may not exist."
  - A = 32 − 2 = **30 in²**.
  - x̄ = −2·2/30 = **−0.133333 in**; ȳ = −2·1/30 = **−0.066667 in**.
  - I<sub>x</sub> = 170.667 − (2·1³/12 + 2·1²) − 30·0.066667² = 168.5 − 0.133333 = **168.366667 in⁴**.
  - I<sub>y</sub> = 42.667 − (1·2³/12 + 2·2²) − 30·0.133333² = 34.0 − 0.533333 = **33.466667 in⁴**.
  - I<sub>xy</sub> = −2·2·1 − 30·(−0.133333)(−0.066667) = **−4.266667 in⁴**.
- **After (this change):** H1 turns with PL1 about (0, 0): (2, 1) → (−1, 2), rotation 90°. It is now 1 wide × 2 high (x −1.5…−0.5, y 1…3), inside PL1. No warning.
  - A = **30 in²**.
  - x̄ = −2·(−1)/30 = **+0.066667 in**; ȳ = −2·2/30 = **−0.133333 in**.
  - I<sub>x</sub> = 170.667 − (1·2³/12 + 2·2²) − 30·0.133333² = 162.0 − 0.533333 = **161.466667 in⁴**.
  - I<sub>y</sub> = 42.667 − (2·1³/12 + 2·1²) − 30·0.066667² = 40.5 − 0.133333 = **40.366667 in⁴**.
  - I<sub>xy</sub> = −2·(−1)·2 − 30·(0.066667)(−0.133333) = **+4.266667 in⁴**.
- **Cross-check:** the unrotated model has I<sub>x</sub> = 40.366667, I<sub>y</sub> = 161.466667 and I<sub>xy</sub> = −4.266667. A 90° turn swaps I<sub>x</sub> and I<sub>y</sub> and changes the sign of I<sub>xy</sub>, which gives the "after" values. Pressing R (toolbar ⟲ 90°) gives the same result, bit for bit.
- Both sets of numbers were read from the tool in the browser (main and branch) and match the hand values to 1e-9.

#### How verified

- `node --check` of every inline script (4 scripts, 0 errors). The engine block (`const DBVER=` … `/* SPC-ENGINE-END */`) is byte-identical to main.
- **New browser tests** (28 checks, 0 failures, no console errors):
  - **Check case:** on main, the hole stays, the warning appears and the "before" values result. On the branch, the hole goes to (−1, 2) at rot 90, no warning, "after" values. Field 90 and toolbar ⟲ 90° are bit-identical.
  - **Undo / redo:** undo after the field restores the part and hole exactly, in one step; redo gives the carried state. Typing "45" key by key equals toolbar 45° within 1e-12 and is one undo step.
  - **Prevent overlap off:** field 90 = toolbar ⟲ 90°, and Mirrored box = toolbar Flip H, identical. In both cases the hole is not carried, as before.
  - **Mirrored box:**
    - Unrotated part: same as toolbar Flip H, identical (hole to (−2, 1), mirrored).
    - Part at 30°: the part and the hole are both the reflection about the line through the centroid at 120° (every vertex, to 1e-9). No warning; undo exact.
    - Mirrored part, field 30 → 75: same as toolbar +45° within 1e-12.
  - **Which holes are carried:**
    - Rectangular and round holes in PL1 are carried; a hole in another plate is untouched.
    - A hole in PL1 next to a neighbouring plate: same as the toolbar.
    - Angle L6X6X1/2 with a hole in its leg: field −120 and Mirrored box give the same hole as toolbar −120° / Flip H. (The field stores −120 for the part and the toolbar 240, as before.)
  - **Field that makes the part overlap a neighbour (R1):** applied in place, the warning toast names PL1, and the hole is carried. Same geometry as toolbar ⟲ 90°.
  - **Group:** ⟲ 90° from the multi-part pane carries holes, as before.
- **Main vs branch, models without holes in a field-rotated part:**
  - Model: default example + six free parts (plate, L6X4X1/2, rectangular tube, round tube, C10X15.3, and a plate with a hole that is not rotated).
  - On each of five parts: rotate 90°, −90°, 45°, flip H, flip V, key R, Rotation field 30°, Mirrored box. Then group rotate / flip and undo.
  - 45 states: geometry, results, warnings, toasts and autosave are **identical**.
  - Same run with a hole in a toolbar-rotated plate (toolbar actions only): 35 states identical.
- Default example and all 8 templates (every output tab, warnings, saved model): identical. Validation 60/60 on both. No console errors.
- **Re-run:** no-overlap tests 70/0; N2 dimension tests 35/0; live-field tests 47/0; Phase 1 browser tests 49/0; node geometry 18/0; DXF UI checks 13/13; smoke (KaTeX, Validation 60); 400 px: no horizontal scroll.
- Screenshots looked at: `field90_carried.png`, `field_overlap_hole.png`.

#### Open items

- R2-O1. The Part properties **Centroid x / y** and **edge** fields move a part without the holes inside it, while drag, nudge, "Move by" and align carry them (with Prevent overlap on). Not changed here, because it is not a rotate / flip path. Say if these fields should carry holes too.

## 2026-10-10 — PR: claude/spc-p2a (PR #92: https://github.com/mlococo88/All-Structural/pull/92)

### P2a. Weight and coating area, AISC E4/F2 parameters and Wagner β, stresses, kern, Mohr's circle and inertia ellipse   [new outputs — no existing formula, result, storage key or file version changed]

- **Engineer's request (2026-10-10):** "let's start tackling the easy ones" — items 1–5 of the commercial-tools list: weight and paint area; AISC torsion/buckling parameters; stress plot; kern; Mohr's circle and inertia ellipse.
- **Existing results unchanged.** `SPC.analyze` is not modified. The new values are computed on demand from its result (`ext()` cache on `R`). The default example and the 8 templates give identical results, identical text on every existing tab (Properties and Calc detail: the new sections are appended after the existing ones, so the old text is an exact prefix), identical drawing and an identical saved model (in and mm units). Validation: the 60 Phase 1 checks unchanged, 36 new checks; 96/96 pass.
- **Where the new outputs are:**
  - Properties tab (appended): 7. Mohr's circle of inertia; 8. Flexural-torsional and lateral-torsional buckling parameters (r̄o, H, r_ts, h_o, β_x); 9. Kern; 10. Weight and coating (paint) area per length.
  - Calc detail tab (appended): formulas with values and references for each (weight and coating, r̄o/H/r_ts, Wagner β, kern, ellipse).
  - New output tab **Stresses** (between Q & shear flow and Validation): inputs P, M_x, M_y with a sign-convention sketch, colour plot, neutral axis, extreme values, formula block, table per part. Also in the print report (option "Stresses", off by default).
  - Drawing overlays (Settings → Drawing): **Kern (core)** and **Inertia ellipse (Culmann)**, off by default.
  - Part properties → Material: **Density ρ** and a preset list (multi-selection: "Set density ρ for all").

#### Formulas, references and conventions

| Item | Formula as implemented | Reference | Flag |
|---|---|---|---|
| Weight | w = Σ A_i·ρ_i / 144 (A in², ρ lb/ft³ → lb/ft); A_i = the area the properties use (tabulated A when "AISC tabulated" is ticked); **n not applied**; a hole removes A·ρ of the solid part it lies in (largest overlap) | mass = area × density; typical ρ: steel 490, aluminum 169, concrete (normal weight) 150, timber 35 lb/ft³ | typical values, editable |
| Coating perimeter | exposed = Σ boundary pieces with material on exactly one side (midpoint test, offset ±tol, tol = contact tolerance 0.001 in); outside = pieces of boundary loops with positive enclosed area (material on the left) | geometry | — |
| r̄o² | x_o² + y_o² + (I_x + I_y)/A_g, x_o, y_o = thin-wall shear centre from the centroid | AISC 360-16 Eq. E4-9 | **verify** equation number |
| H | 1 − (x_o² + y_o²)/r̄o² | AISC 360-16 Eq. E4-8 | **verify** equation number |
| r_ts | √(√(I_y C_w)/S_x), x = major principal axis; only for a section doubly symmetric about its principal axes (geometric test); C_w thin-wall | AISC 360-16 Eq. F2-7 | thin-wall — verify |
| h_o | single rolled I-shape: d − t_f; three plates forming a doubly symmetric I: distance between flange centroids; otherwise n/a | — | — |
| β_x | (1/I_1)∫v(u² + v²)dA − 2v_o about the principal axes of the n-weighted plate-model geometry; v toward the **tension** side, so β_x > 0 when the larger flange is in compression; reported for "top (+v side) in compression" (= −value computed with v up) and the opposite | Trahair & Bradford; Kitipornchai & Trahair (1980); SSRC Guide; not used by AISC 360 (F4 uses I_yc/I_y) | **verify** sign convention / use |
| σ | P/A − [(M_x I_y − M_y I_xy)y + (M_y I_x − M_x I_xy)x]/(I_x I_y − I_xy²), x, y from the centroid; P > 0 tension; M_x > 0 compresses +y, M_y > 0 compresses +x (M_x = −∫σy dA, M_y = −∫σx dA); part i: n_i·σ | general flexure formula, unsymmetric bending (e.g. Boresi & Schmidt) | — |
| Kern vertex | e = −J·n/(A·d), J = [[I_y, I_xy], [I_xy, I_x]], n = outward unit normal of a convex-hull edge, d its distance from the centroid; circles as circumscribed 720-gons (kern vertices on the exact curve) | no-tension condition | — |
| Mohr's circle | centre (I_x + I_y)/2, radius √(((I_x − I_y)/2)² + I_xy²); X = (I_x, I_xy) plotted with I_xy **upward**; CCW rotation θ of the axes moves X by 2θ CCW | mechanics | — |
| Inertia ellipse | semi-axes r_1 = √(I_1/A) measured along axis 2, r_2 = √(I_2/A) along axis 1 | central (Culmann) ellipse | — |

Exact integrals: ∫x³, ∫x²y, ∫xy², ∫y³ dA over polygons by Green's theorem with 3-point Gauss–Legendre per edge (exact for these degrees); circles in closed form (∫y³ = A c_y³ + 3c_y·πr⁴/4, ∫x²y = c_y(A c_x² + πr⁴/4), …).

Units: moments are entered in kip-ft (kN·m) and stored in **kip-in**; stress ksi (MPa); density lb/ft³ (kg/m³ = × 16.018463); weight lb/ft (kg/m = × 1.4881639); coating area ft²/ft (m²/m).

#### Check cases (hand-verifiable; all reproduced on the Validation tab, groups 10–16)

1. **Weight**, plate 6 × 10 in, steel: w = 60 × 490/144 = **204.17 lb/ft** (aluminum 169: 70.42). Concrete 10 × 10 (n = 1/8) with a Ø2 hole: (100 − π) × 150/144 = 100.89 lb/ft (n not applied). W14X90 with the tabulated A = 26.5: 26.5 × 490/144 = 90.17 vs nominal 90 (+0.19 %). Default example (plate model, steel): W21X62 18.043 in² + C15X33.9 9.900 in² → 27.943 × 490/144 = **95.085 lb/ft** (tabulated weights 62 + 33.9 = 95.9; plate model has no fillets).
2. **Coating**, box of 4 plates, 10 × 6 out-to-out, flanges 1/2, webs 3/8: outside = 2(10 + 6) = **32 in**; inside = 2[(10 − 0.75) + (6 − 1)] = 28.5; exposed = **60.5 in** (the web ends against the flanges are faying, not counted). W14X90 plate model: 4b_f + 2d − 2t_w = 58 + 28 − 0.88 = **85.12 in** (= 7.093 ft²/ft). Default example: W 74.16 + C 42.80 − 2 × 8.24 (W flange on the channel web) = **100.48 in = 8.373 ft²/ft**, outside = exposed (the pocket under the channel is open).
3. **C15X50, r̄o and H** (plate model): A = 14.645 in², I_x = 402.56, I_y = 13.303 in⁴, x_o = −1.4384 in (shear centre from the centroid), r̄o² = 1.4384² + (402.56 + 13.303)/14.645 = 2.0691 + 28.396 = **30.465 in²**, r̄o = **5.519 in** (AISC 5.49, +0.5 %), H = 1 − 2.0691/30.465 = **0.9321** (AISC 0.937, −0.5 %).
4. **W14X90, r_ts** (plate model): √(√(360.84 × 15,929)/140.43) = √(2397.5/140.43) = **4.132 in** (AISC 4.10, +0.8 %); h_o = 14.0 − 0.71 = 13.29 (AISC 13.3); H = 1.
5. **β_x, monosymmetric I** (plates: top flange 12 × 1, web 20 × 1/2, bottom flange 6 × 1): A = 28, ȳ = 2.25 in above mid-web, I_x = 2177.58, I_y = 162.21 in⁴; ∫y(x² + y²)dA = Σ[ȳ_i·h b³/12 + b h(ȳ_i³ + ȳ_i h²/4)] = −7098.1 in⁵ (y up, from the centroid); shear centre h·I_2/(I_1 + I_2) = 21 × 18/(144 + 18) = 2.3333 in below the top-flange centroid (y = 10.5), so y_o = 10.5 − 2.3333 − 2.25 = 5.9167 in; β_x = −[−7098.1/2177.58 − 2 × 5.9167] = **+15.093 in** with the larger (top) flange in compression. Kitipornchai–Trahair: ρ = I_yc/(I_yc + I_yt) = 144/162 = 0.8889 (web neglected), 0.9 × 21 × (2ρ − 1)(1 − (162.21/2177.58)²) = **14.62 in** (−3.1 %). W14X90 at 30°: β_x = 0 (−1.8e-15). Default example: **+17.435 in** (cap-channel side in compression).
6. **Stress, rectangle** 6 × 10 at (3, 5), P = +30 kip, M_x = 50 kip-ft, M_y = 20 kip-ft: corner (6, 10): 30/60 − 600 × 5/500 − 240 × 3/180 = 0.5 − 6 − 4 = **−9.5 ksi**; corner (0, 0): **+10.5 ksi**. **W14X90**, P = −100 kip, M_x = 100 kip-ft, M_y = 20 kip-ft (plate model A = 26.125, I_x = 983.04, I_y = 360.84): corner (7.25, 7): −3.828 − 1200 × 7/983.04 − 240 × 7.25/360.84 = −3.828 − 8.545 − 4.822 = **−17.195 ksi**; corner (−7.25, −7): −3.828 + 8.545 + 4.822 = **+9.539 ksi**.
7. **Stress, angle L6X4X1/2** (plate model, I_xy ≠ 0), M_x = 10 kip-ft only: A = 4.75, I_x = 17.395, I_y = 6.2700, I_xy = −6.0789 in⁴, D = I_xI_y − I_xy² = 72.113 in⁸. σ = −(M_x I_y·y − M_x I_xy·x)/D = −10.434y − 10.116x (ksi, in from the centroid). Tip of the long leg (−0.4868, 4.0132): **−36.95 ksi**; heel (−0.9868, −1.9868): **+30.71 ksi**. Neutral axis: y/x = I_xy/I_y = −0.9695 → **−44.1°** from +x (not horizontal). Ignoring I_xy would give −27.68 ksi at the tip.
8. **Kern**: rectangle 6 × 10 → rhombus with vertices (0, ±10/6), (±1, 0) (b/6 = 1, h/6 = 1.667); solid Ø8 → circle of radius r/4 = 1.000 (all 720 vertices). Default example: 6 vertices, x −1.964 … 1.964, y −9.566 … 5.001 in from the centroid.
9. **Mohr**, L6X4X1/2 at 20°: I_1 + I_2 = I_x + I_y, I_1·I_2 = I_x I_y − I_xy², and the point X turned by 2θ_p lands on I_1 with zero product of inertia (exact).

#### Saved data (CLAUDE.md §5)

- **No key, schema or version changed** (`_schema` and `version: 1` as before). New **optional** fields, written only once used:
  - part `rho` (number, lb/ft³; absent = 490);
  - top-level `stress: {P, Mx, My}` (kip, kip-in, kip-in; absent = all 0);
  - `settings.showKern`, `settings.showEllipse` (absent = off);
  - `ui.outTab: 'stress'`, `ui.print.stress`.
- With the new inputs left at their defaults, the saved JSON is **identical** to main's (checked for the default and the 8 templates).
- `migrate` copies `rho` (finite, > 0) and `stress` (each value a finite number, else 0); everything else as before. Old files load unchanged.
- **The current main version opens a file saved by this version without error** (tested): unknown keys are ignored, the Stresses tab falls back to Section, results are identical. Main **drops** `rho` and `stress` if that file is then re-saved from main (it keeps the two settings), so density and loads would be lost in that round trip.

#### Where (anchors) — exact code

New engine block, inserted before `  /* ---------------- templates ----------------` (engine export list extended accordingly):

```js
  /* ---------------- Phase 2a: weight, coating perimeter, buckling / LTB parameters, Wagner β, kern, stresses ----------------
     Computed on demand from an analyze() result (they do not change any Phase 1 result). Units: in, in², kip, kip-in, ksi;
     density lb/ft³, weight lb/ft. */
  const RHO_STEEL = 490;                                   // lb/ft³, typical structural steel (default when a part has no density)
  const partRho = pt => pos(pt.rho) ? pt.rho : RHO_STEEL;
  // weight per foot = Σ A_i·ρ_i / 144 (A in in², ρ in lb/ft³). A_i is the area the properties use (AISC tabulated A when that
  // option is ticked), NOT multiplied by n. A hole removes weight at the density of the solid part it lies in.
  function weight(R) {
    const sol = R.parts.filter(q => !q.pt.hole).map(q => ({ q, S: novShape(q.pt) }));
    const rows = []; let w = 0;
    R.parts.forEach(q => {
      let rho = partRho(q.pt), host = null;
      if (q.pt.hole) {
        const h = novShape(q.pt); let best = 0;
        sol.forEach(s => { const a = bbHit(h.bbox, s.S.bbox) ? novInter(h, s.S) : 0; if (a > best) { best = a; host = s.q; } });
        if (host) rho = partRho(host.pt);
      }
      const wi = q.P.A * rho / 144; w += wi;
      rows.push({ lbl: q.pt.lbl, id: q.pt.id, A: q.P.A, rho, w: wi, hole: !!q.pt.hole, host: host ? host.pt.lbl : null, own: pos(q.pt.rho), tab: q.use });
    });
    return { w, rows, mixed: new Set(rows.filter(r => !r.hole).map(r => r.rho)).size > 1 };
  }

  /* Boundary of the material = union of the solid parts (minus their own voids) minus the holes.
     Every polygon edge and circle of every part is split where other boundaries cross or touch it; each piece is kept when
     material lies on exactly one side of it (tested at its midpoint, offset ±tol to each side). Faces where two parts touch
     (material on both sides, within the contact tolerance) drop out. Pieces are oriented with the material on the left and
     chained into closed loops: loops enclosing material (positive area) are the outside boundary; negative loops are the
     boundaries of closed cells and holes. Arcs exactly (r·Δθ); rectangular-tube corners as the tool models them (chords). */
  function coating(R, tol) {
    const eps = Math.max(pos(tol) ? tol : 0.001, 1e-9);
    const parts = R.parts.map(q => ({ hole: !!q.pt.hole, lbl: q.pt.lbl, prims: q.G.prims, bb: q.G.bbox }));
    const bbIn = (b, p, m) => p[0] >= b[0] - m && p[0] <= b[2] + m && p[1] >= b[1] - m && p[1] <= b[3] + m;
    const inPrim = (pr, p) => pr.k === 'circ' ? len(sub(p, pr.c)) < pr.r : ptInPoly(p, pr.pts);
    const solids = parts.filter(P => !P.hole), holes = parts.filter(P => P.hole);
    const inMat = p => {
      if (!solids.some(P => bbIn(P.bb, p, 0) && P.prims.reduce((s, pr) => s + (inPrim(pr, p) ? pr.s : 0), 0) > 0)) return false;
      return !holes.some(P => P.prims.some(pr => inPrim(pr, p)));
    };
    // all boundary primitives with a bounding box
    const B = [];
    parts.forEach((P, ip) => P.prims.forEach(pr => {
      if (pr.k === 'circ') B.push({ ip, pr, bb: [pr.c[0] - pr.r, pr.c[1] - pr.r, pr.c[0] + pr.r, pr.c[1] + pr.r] });
      else { let b = [Infinity, Infinity, -Infinity, -Infinity]; pr.pts.forEach(q => { b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])]; }); B.push({ ip, pr, bb: b }); }
    }));
    const hit = (a, b) => !(a[0] > b[2] + eps || b[0] > a[2] + eps || a[1] > b[3] + eps || b[1] > a[3] + eps);
    const pieces = [];
    const keepLine = (a, b, ip) => {
      const d = sub(b, a), L = len(d); if (L < 1e-12) return;
      const m = mul(add(a, b), 0.5), nl = [-d[1] / L, d[0] / L];
      const lf = inMat(add(m, mul(nl, eps))), rt = inMat(sub(m, mul(nl, eps)));
      if (lf === rt) return;
      const pc = lf ? { k: 'L', a, b, L, ip } : { k: 'L', a: b, b: a, L, ip };
      // the same piece from a coincident edge of another part (overlapping parts) is counted once
      if (pieces.some(q => q.k === 'L' && q.ip !== ip && ptSegDist(m, q.a, q.b) < eps / 10 && Math.abs(crs(sub(q.b, q.a), d)) < 1e-9 * q.L * L)) return;
      pieces.push(pc);
    };
    const keepArc = (c, r, a0, a1, ip) => {   // CCW from a0 to a1 (a1 > a0)
      if (a1 - a0 < 1e-12) return;
      const am = (a0 + a1) / 2, u = [Math.cos(am), Math.sin(am)];
      const ins = inMat(add(c, mul(u, Math.max(r - eps, r / 2)))), out = inMat(add(c, mul(u, r + eps)));
      if (ins === out) return;
      if (pieces.some(q => q.k === 'A' && q.ip !== ip && len(sub(q.c, c)) < eps / 10 && Math.abs(q.r - r) < eps / 10 && angIn(am, q.a0, q.a1))) return;
      pieces.push({ k: 'A', c, r, a0, a1, ccw: ins, L: r * (a1 - a0), ip });   // ccw: material inside → traverse CCW
    };
    const angIn = (a, lo, hi) => { let x = a; while (x < lo) x += 2 * PI; while (x > lo + 2 * PI) x -= 2 * PI; return x <= hi; };
    const segCirc = (a, b, c, r) => { // parameters t ∈ (0,1) where segment ab meets the circle
      const d = sub(b, a), f = sub(a, c), A2 = dot(d, d), Bq = 2 * dot(f, d), C = dot(f, f) - r * r, D = Bq * Bq - 4 * A2 * C, o = [];
      if (A2 === 0 || D < 0) return o; const s = Math.sqrt(D); [(-Bq - s) / (2 * A2), (-Bq + s) / (2 * A2)].forEach(t => { if (t > 1e-12 && t < 1 - 1e-12) o.push(t); }); return o;
    };
    B.forEach((X, ix) => {
      const near = B.filter((Y, iy) => iy !== ix && hit(X.bb, Y.bb));
      if (X.pr.k === 'poly') {
        const P = X.pr.pts, n = P.length;
        for (let i = 0; i < n; i++) {
          const a = P[i], b = P[(i + 1) % n], d = sub(b, a), L2 = dot(d, d); if (L2 < 1e-24) continue;
          const ts = [0, 1], proj = q => dot(sub(q, a), d) / L2;
          near.forEach(Y => {
            if (Y.pr.k === 'poly') {
              const Q = Y.pr.pts, m = Q.length;
              for (let j = 0; j < m; j++) {
                const c = Q[j], e = Q[(j + 1) % m];
                if (ptSegDist(c, a, b) <= eps) ts.push(proj(c));
                const den = crs(d, sub(e, c)); if (Math.abs(den) > 1e-14 * Math.sqrt(L2) * len(sub(e, c))) { const t = crs(sub(c, a), sub(e, c)) / den, u = crs(sub(c, a), d) / den; if (t > 0 && t < 1 && u >= 0 && u <= 1) ts.push(t); }
              }
            } else { segCirc(a, b, Y.pr.c, Y.pr.r).forEach(t => ts.push(t)); }
          });
          const T = [...new Set(ts.map(t => Math.min(1, Math.max(0, t))))].sort((x, y) => x - y);
          for (let k = 0; k + 1 < T.length; k++) if (T[k + 1] - T[k] > 1e-12) keepLine(add(a, mul(d, T[k])), add(a, mul(d, T[k + 1])), X.ip);
        }
      } else {
        const c = X.pr.c, r = X.pr.r, ang = [], at = q => Math.atan2(q[1] - c[1], q[0] - c[0]);
        near.forEach(Y => {
          if (Y.pr.k === 'poly') {
            const Q = Y.pr.pts, m = Q.length;
            for (let j = 0; j < m; j++) { const p = Q[j], q2 = Q[(j + 1) % m]; if (Math.abs(len(sub(p, c)) - r) <= eps) ang.push(at(p)); segCirc(p, q2, c, r).forEach(t => ang.push(at(add(p, mul(sub(q2, p), t))))); }
          } else {
            const c2 = Y.pr.c, r2 = Y.pr.r, dd = len(sub(c2, c));
            if (dd > 1e-12 && dd <= r + r2 + eps && dd >= Math.abs(r - r2) - eps) {
              const x = Math.max(-1, Math.min(1, (dd * dd + r * r - r2 * r2) / (2 * dd * r))), base = at(c2), h = Math.acos(x);
              ang.push(base - h, base + h);
            }
          }
        });
        if (!ang.length) { keepArc(c, r, 0, 2 * PI, X.ip); return; }
        const A = [...new Set(ang.map(a => { let x = a % (2 * PI); if (x < 0) x += 2 * PI; return x; }))].sort((x, y) => x - y);
        for (let k = 0; k < A.length; k++) keepArc(c, r, A[k], k + 1 < A.length ? A[k + 1] : A[0] + 2 * PI, X.ip);
      }
    });
    // chain the pieces (material on the left) into loops
    const ends = pc => pc.k === 'L' ? [pc.a, pc.b] : (pc.ccw ? [[pc.c[0] + pc.r * Math.cos(pc.a0), pc.c[1] + pc.r * Math.sin(pc.a0)], [pc.c[0] + pc.r * Math.cos(pc.a1), pc.c[1] + pc.r * Math.sin(pc.a1)]] : [[pc.c[0] + pc.r * Math.cos(pc.a1), pc.c[1] + pc.r * Math.sin(pc.a1)], [pc.c[0] + pc.r * Math.cos(pc.a0), pc.c[1] + pc.r * Math.sin(pc.a0)]]);
    const dirAt = (pc, atEnd) => { if (pc.k === 'L') return mul(sub(pc.b, pc.a), 1 / pc.L); const a = pc.ccw ? (atEnd ? pc.a1 : pc.a0) : (atEnd ? pc.a0 : pc.a1), s = pc.ccw ? 1 : -1; return [-s * Math.sin(a), s * Math.cos(a)]; };
    const area2 = pc => { // ∫(x dy − y dx) along the piece in its direction
      if (pc.k === 'L') return crs(pc.a, pc.b);
      const { c, r, a0, a1 } = pc, v = r * c[0] * (Math.sin(a1) - Math.sin(a0)) - r * c[1] * (Math.cos(a1) - Math.cos(a0)) + r * r * (a1 - a0);
      return pc.ccw ? v : -v;
    };
    const exposed = pieces.reduce((s, pc) => s + pc.L, 0);
    const full = pieces.filter(pc => pc.k === 'A' && pc.a1 - pc.a0 >= 2 * PI - 1e-12), rest = pieces.filter(pc => !(pc.k === 'A' && pc.a1 - pc.a0 >= 2 * PI - 1e-12));
    let outside = 0, inner = 0, nOut = 0, nIn = 0, ok = true;
    full.forEach(pc => { if (pc.ccw) { outside += pc.L; nOut++; } else { inner += pc.L; nIn++; } });
    // nodes: endpoints merged within eps (grid hashing)
    const E = rest.map(pc => ends(pc)), keys = new Map(), node = [], g = 4 * eps;
    const nodeOf = p => {
      const gx = Math.floor(p[0] / g), gy = Math.floor(p[1] / g);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const L = keys.get((gx + i) + ',' + (gy + j)); if (L) for (const k of L) if (len(sub(node[k], p)) <= eps) return k; }
      node.push(p); const k = node.length - 1, key = gx + ',' + gy; if (!keys.has(key)) keys.set(key, []); keys.get(key).push(k); return k;
    };
    const S = E.map(e => nodeOf(e[0])), F = E.map(e => nodeOf(e[1]));
    const outOf = node.map(() => []); rest.forEach((pc, i) => outOf[S[i]].push(i));
    const used = new Array(rest.length).fill(false);
    for (let i0 = 0; i0 < rest.length; i0++) {
      if (used[i0]) continue;
      let i = i0, A2 = 0, Ls = 0, guard = 0; const start = S[i0];
      while (guard++ <= rest.length) {
        used[i] = true; A2 += area2(rest[i]); Ls += rest[i].L;
        const nd = F[i]; if (nd === start) break;
        const cand = outOf[nd].filter(j => !used[j]); if (!cand.length) { ok = false; break; }
        const din = dirAt(rest[i], true); let best = -1, bv = -Infinity;
        cand.forEach(j => { const dj = dirAt(rest[j], false), v = Math.atan2(crs(din, dj), dot(din, dj)); if (v > bv) { bv = v; best = j; } });   // leftmost turn
        i = best;
      }
      if (A2 > 0) { outside += Ls; nOut++; } else { inner += Ls; nIn++; }
    }
    return { exposed, outside: ok ? outside : null, inner: ok ? inner : null, nOut, nIn, ok, pieces: pieces.length, eps };
  }

  /* doubly symmetric: the weighted primitives map onto themselves under reflection about each centroidal principal axis */
  function symAbout(R, u) {   // reflection about the line through the centroid along u
    const c = [R.cx, R.cy], ext = Math.max(R.bbox[2] - R.bbox[0], R.bbox[3] - R.bbox[1]), e = 1e-7 * Math.max(ext, 1e-9);
    const rf = p => { const d = sub(p, c), a = dot(d, u); return add(c, sub(mul(u, 2 * a), d)); };
    const items = R.W.filter(x => x.w !== 0), used = new Array(items.length).fill(false);
    return items.every(x => {
      const j = items.findIndex((y, k) => !used[k] && Math.abs(y.w - x.w) <= 1e-12 * Math.abs(x.w) && y.pr.k === x.pr.k && (x.pr.k === 'circ'
        ? (Math.abs(y.pr.r - x.pr.r) <= e && len(sub(rf(x.pr.c), y.pr.c)) <= e)
        : (y.pr.pts.length === x.pr.pts.length && x.pr.pts.every(p => { const q = rf(p); return y.pr.pts.some(v => len(sub(v, q)) <= e); }))));
      if (j < 0) return false; used[j] = true; return true;
    });
  }
  /* AISC 360-16 Ch. E4 / F2 parameters and the Wagner coefficient */
  function buckling(R) {
    const T = R.tors || {}, o = { sc: !!T.sc, why: T.sc ? '' : (T.cwWhy || 'shear centre not computed') };
    if (T.sc) { o.xo = T.xo; o.yo = T.yo; o.ro2 = T.xo * T.xo + T.yo * T.yo + (R.Ix + R.Iy) / R.A; o.ro = Math.sqrt(o.ro2); o.H = 1 - (T.xo * T.xo + T.yo * T.yo) / o.ro2; }
    o.dsym = symAbout(R, R.u1) && symAbout(R, R.u2);
    if (o.dsym && fin(T.Cw)) { o.Imin = R.I2; o.Smaj = R.S1; o.rts = Math.sqrt(Math.sqrt(R.I2 * T.Cw) / R.S1); }
    // h0: single rolled I-shape, or three plates/bars forming an I (two equal flanges, web between), doubly symmetric
    if (o.dsym) {
      const P = R.parts.filter(q => !q.pt.hole);
      if (P.length === 1 && P[0].pt.type === 'shape' && P[0].G.g.kind === 'I') { const d = P[0].G.g.dims; o.h0 = d.d - d.tf; o.h0how = 'd − t_f of ' + P[0].G.g.desc; }
      else if (P.length === 3 && R.parts.length === 3 && P.every(q => q.pt.type === 'plate' || q.pt.type === 'bar')) {
        const s2 = q => dot(sub(q.geo.c, [R.cx, R.cy]), R.u2), wid = q => { const b = q.G.bbox, c = [[b[0], b[1]], [b[2], b[3]]]; let lo = Infinity, hi = -Infinity; q.G.prims[0].pts.forEach(p => { const v = dot(p, R.u1); lo = Math.min(lo, v); hi = Math.max(hi, v); }); return hi - lo; };
        const S2 = P.map(q => ({ q, s: s2(q), w: wid(q) })).sort((a, b) => a.s - b.s), ext = Math.max(R.bbox[2] - R.bbox[0], R.bbox[3] - R.bbox[1]);
        if (Math.abs(S2[1].s) < 1e-9 * ext && S2[0].w > S2[1].w && S2[2].w > S2[1].w) { o.h0 = S2[2].s - S2[0].s; o.h0how = 'distance between the centroids of ' + S2[2].q.pt.lbl + ' and ' + S2[0].q.pt.lbl; }
      }
    }
    o.wag = wagner(R);
    return o;
  }
  // ∫x³, ∫x²y, ∫xy², ∫y³ dA over a polygon (signed by orientation): Green's theorem, edges by 3-point Gauss–Legendre (exact for these degrees)
  const GL3 = [[0.5 - Math.sqrt(0.15), 5 / 18], [0.5, 8 / 18], [0.5 + Math.sqrt(0.15), 5 / 18]];
  function polyCubic(P) {
    let a30 = 0, a21 = 0, a12 = 0, a03 = 0; const n = P.length;
    for (let i = 0; i < n; i++) {
      const p = P[i], q = P[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1];
      GL3.forEach(([t, w]) => { const x = p[0] + t * dx, y = p[1] + t * dy; a30 += w * x ** 4 / 4 * dy; a21 += w * x ** 3 * y / 3 * dy; a12 += w * x * x * y * y / 2 * dy; a03 += w * x * y ** 3 * dy; });
    }
    return { a30, a21, a12, a03 };
  }
  function circCubic(c, r) { const A = PI * r * r, I0 = PI * r ** 4 / 4, x = c[0], y = c[1]; return { a30: A * x ** 3 + 3 * x * I0, a21: y * (A * x * x + I0), a12: x * (A * y * y + I0), a03: A * y ** 3 + 3 * y * I0 }; }
  /* Wagner coefficient (monosymmetry constant), about the centroidal principal axes of the (n-weighted) plate-model geometry:
       β_1 = (1/I_1)∫ v(u² + v²) dA − 2v_o   (u along axis 1, v along axis 2 = u1 turned 90° CCW; v_o = shear-centre ordinate)
       β_2 = (1/I_2)∫ u(u² + v²) dA − 2u_o
     Sign: as computed, for the +v side in TENSION (v measured toward the tension side, as Trahair & Bradford measure y);
     the value for the +v side in compression is −β. */
  function wagner(R) {
    const T = R.tors || {}; if (!T.sc) return { ok: false, why: T.cwWhy || 'shear centre not computed' };
    const m = { A: 0, Sx: 0, Sy: 0, Ixx: 0, Iyy: 0, Ixy: 0 };
    R.W.forEach(({ pr, w }) => { const q = primM(pr); Object.keys(m).forEach(k => { m[k] += w * q[k]; }); });
    const cx = m.Sy / m.A, cy = m.Sx / m.A, Ixc = m.Ixx - m.A * cy * cy, Iyc = m.Iyy - m.A * cx * cx, Ixyc = m.Ixy - m.A * cx * cy;
    const pr0 = principal(Ixc, Iyc, Ixyc), u1 = [Math.cos(pr0.th), Math.sin(pr0.th)], u2 = [-Math.sin(pr0.th), Math.cos(pr0.th)];
    const loc = p => { const d = [p[0] - cx, p[1] - cy]; return [dot(d, u1), dot(d, u2)]; };
    let a30 = 0, a21 = 0, a12 = 0, a03 = 0;
    R.W.forEach(({ pr, w }) => { const k = pr.k === 'poly' ? polyCubic(pr.pts.map(loc)) : circCubic(loc(pr.c), pr.r); a30 += w * k.a30; a21 += w * k.a21; a12 += w * k.a12; a03 += w * k.a03; });
    const sc = loc(T.sc), b1 = (a21 + a03) / pr0.I1 - 2 * sc[1], b2 = pr0.I2 > 0 ? (a30 + a12) / pr0.I2 - 2 * sc[0] : null;
    return { ok: true, A: m.A, c: [cx, cy], I1: pr0.I1, I2: pr0.I2, th: pr0.th, u1, u2, int1: a21 + a03, int2: a30 + a12, vo: sc[1], uo: sc[0], b1, b2 };
  }

  /* kern (core): load points (axial force) that cause no stress reversal. Each edge of the convex hull of the material
     (outward unit normal n, distance d from the centroid) gives one kern vertex e = −J·n/(A·d), J = [[I_y, I_xy], [I_xy, I_x]].
     Circles enter the hull as circumscribed 720-gons (every hull edge from a circle is a true tangent: kern vertices on the
     exact kern curve; the hull is up to 0.001 % larger near a circle, i.e. conservative). Transformed A, I when n ≠ 1. */
  function kern(R) {
    const pts = [], N = 720, rc = 1 / Math.cos(PI / N);
    R.parts.forEach(q => { if (q.pt.hole) return; q.G.prims.forEach(pr => { if (pr.s < 0) return; if (pr.k === 'poly') pr.pts.forEach(p => pts.push(p)); else for (let i = 0; i < N; i++) { const a = 2 * PI * (i + 0.5) / N; pts.push([pr.c[0] + pr.r * rc * Math.cos(a), pr.c[1] + pr.r * rc * Math.sin(a)]); } }); });
    const H = hull(pts), c = [R.cx, R.cy], V = [];
    for (let i = 0; i < H.length; i++) {
      const a = H[i], b = H[(i + 1) % H.length], e = sub(b, a), L = len(e); if (L < 1e-12) continue;
      const n = [e[1] / L, -e[0] / L], d = dot(n, sub(a, c)); if (!(d > 0)) return { ok: false, why: 'the centroid is not inside the convex hull' };
      const k = [-(R.Iy * n[0] + R.Ixy * n[1]) / (R.A * d), -(R.Ixy * n[0] + R.Ix * n[1]) / (R.A * d)];
      V.push({ e: k, p: add(c, k), n, d, a, b });
    }
    let bb = [Infinity, Infinity, -Infinity, -Infinity]; V.forEach(v => { bb = [Math.min(bb[0], v.e[0]), Math.min(bb[1], v.e[1]), Math.max(bb[2], v.e[0]), Math.max(bb[3], v.e[1])]; });
    return { ok: true, V, hull: H, ext: bb, circ: R.parts.some(q => !q.pt.hole && q.G.prims.some(pr => pr.k === 'circ' && pr.s > 0)) };
  }
  function hull(P) {   // Andrew's monotone chain, CCW, collinear points dropped
    const S = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (S.length < 3) return S;
    const sc = Math.max(1e-300, ...S.map(p => Math.abs(p[0]) + Math.abs(p[1]))), z = 1e-14 * sc * sc;
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    S.forEach(p => { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= z) lo.pop(); lo.push(p); });
    for (let i = S.length - 1; i >= 0; i--) { const p = S[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= z) up.pop(); up.push(p); }
    lo.pop(); up.pop(); return lo.concat(up);
  }

  /* normal stress, unsymmetric bending (x, y from the centroid; I_x, I_y, I_xy of the (transformed) section):
       σ = P/A − [(M_x I_y − M_y I_xy)·y + (M_y I_x − M_x I_xy)·x] / (I_x I_y − I_xy²)
     P > 0 tension; M_x > 0 compresses the +y side, M_y > 0 compresses the +x side (moments about the centroidal axes,
     i.e. M_x = −∫σ y dA, M_y = −∫σ x dA). Part i (modulus ratio n_i): σ_i = n_i·σ. */
  function stress(R, P, Mx, My) {
    P = fin(P) ? P : 0; Mx = fin(Mx) ? Mx : 0; My = fin(My) ? My : 0;
    const D = R.Ix * R.Iy - R.Ixy * R.Ixy, s0 = P / R.A, ky = -(Mx * R.Iy - My * R.Ixy) / D, kx = -(My * R.Ix - Mx * R.Ixy) / D;
    const sig = p => s0 + kx * (p[0] - R.cx) + ky * (p[1] - R.cy), gn = Math.hypot(kx, ky);
    const parts = []; let mx = null, mn = null;
    R.parts.forEach(q => {
      if (q.pt.hole) return;
      const pts = [];
      q.G.prims.forEach(pr => { if (pr.s < 0) return; if (pr.k === 'poly') pr.pts.forEach(p => pts.push(p)); else { const u = gn > 0 ? [kx / gn, ky / gn] : [1, 0]; pts.push(add(pr.c, mul(u, pr.r)), sub(pr.c, mul(u, pr.r))); } });
      let hi = null, lo = null;
      pts.forEach(p => { const s = q.n * sig(p); if (!hi || s > hi.s + 1e-12 * Math.abs(s)) hi = { s, p }; if (!lo || s < lo.s - 1e-12 * Math.abs(s)) lo = { s, p }; });
      const row = { lbl: q.pt.lbl, id: q.pt.id, n: q.n, hi, lo }; parts.push(row);
      if (hi && (!mx || hi.s > mx.s)) mx = Object.assign({ lbl: q.pt.lbl }, hi);
      if (lo && (!mn || lo.s < mn.s)) mn = Object.assign({ lbl: q.pt.lbl }, lo);
    });
    const na = gn > 1e-300 ? { p: [R.cx - s0 * kx / (gn * gn), R.cy - s0 * ky / (gn * gn)], t: [-ky / gn, kx / gn], ang: Math.atan2(kx, -ky) } : null;
    return { P, Mx, My, D, s0, kx, ky, sig, parts, max: mx, min: mn, na };
  }

```

New UI block, inserted before `/* ---- Validation ---- */`:

```js
/* =====================================================================
   PHASE 2a: weight and coating area, buckling / LTB parameters, Wagner β,
   kern, Mohr's circle, inertia ellipse, stresses
   ===================================================================== */
const VFY2 = (t) => `<span class="badge vfy" title="${esc(t || 'Interpretation or reference to be verified by the engineer')}">verify</span>`;
// results computed on demand from R (cached on R; recomputed whenever R is)
function ext(k) {
  if (!R || !R.ok) return null;
  const X = R._x || (R._x = {});
  if (!(k in X)) {
    try { X[k] = k === 'w' ? SPC.weight(R) : k === 'coat' ? SPC.coating(R, M.settings.tol) : k === 'bk' ? SPC.buckling(R) : k === 'kern' ? SPC.kern(R) : null; }
    catch (e) { console.error(e); X[k] = null; }
  }
  return X[k];
}
const stressIn = () => M.stress || { P: 0, Mx: 0, My: 0 };
function setStress(k, v) { M.stress = Object.assign({ P: 0, Mx: 0, My: 0 }, M.stress || {}); M.stress[k] = isNum(v) ? v : 0; }
const stressOn = () => { const s = stressIn(); return !!(s.P || s.Mx || s.My); };

/* ---- Mohr's circle (SVG) ---- */
function mohrSVG(Ix, Iy, Ixy) {
  const W = 420, H = 300, avg = (Ix + Iy) / 2, Rr = Math.hypot((Ix - Iy) / 2, Ixy), I1 = avg + Rr, I2 = avg - Rr;
  const span = Math.max(I1, 1e-300), rad = Math.max(Rr, 0.02 * span);
  // equal scales on both axes; I axis from 0 (or I2 if negative) to I1
  const lo = Math.min(0, I2), hi = I1, sc = Math.min((W - 70) / Math.max(hi - lo, 1e-300), (H - 70) / (2 * rad));
  const X = v => 40 + (v - lo) * sc, Y = v => H / 2 - v * sc;
  const o = [`<svg class="mohr" viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px;display:block" role="img" aria-label="Mohr's circle of inertia">`];
  o.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="#FCFDFE"/>`);
  o.push(`<path d="M${fx(X(lo) - 10)} ${H / 2}H${W - 12}M${fx(X(0))} 12V${H - 12}" stroke="#94A3B8" stroke-width="1" fill="none"/>`);
  o.push(`<path d="M${W - 18} ${H / 2 - 4}l6 4l-6 4M${fx(X(0)) - 4} 18l4 -6l4 6" stroke="#94A3B8" fill="none"/>`);
  o.push(`<text x="${W - 14}" y="${H / 2 + 16}" font-size="11" text-anchor="end" fill="#334155">I</text><text x="${fx(X(0) + 6)}" y="20" font-size="11" fill="#334155">I<tspan font-size="8" dy="2">xy</tspan></text>`);
  const cx = X(avg), cy = Y(0), r = Rr * sc;
  if (Rr > 1e-12 * span) o.push(`<circle cx="${fx(cx)}" cy="${fx(cy)}" r="${fx(r)}" fill="none" stroke="#1E3A5F" stroke-width="2"/>`);
  const px = [X(Ix), Y(Ixy)], py = [X(Iy), Y(-Ixy)];
  o.push(`<path d="M${fx(px[0])} ${fx(px[1])}L${fx(py[0])} ${fx(py[1])}" stroke="#64748B" stroke-width="1" stroke-dasharray="4 3"/>`);
  // 2θp arc from X to I1
  const th = SPC.principal(Ix, Iy, Ixy).th, a0 = Math.atan2(Ixy, (Ix - Iy) / 2);
  if (Rr > 1e-12 * span && Math.abs(th) > 1e-9) {
    const ra = Math.min(r * 0.45, 40), N = 24, P = []; for (let i = 0; i <= N; i++) { const a = a0 + 2 * th * i / N; P.push(fx(cx + ra * Math.cos(a)) + ' ' + fx(cy - ra * Math.sin(a))); }
    o.push(`<path d="M${P.join('L')}" stroke="#B45309" stroke-width="1.4" fill="none"/>`);
    const am = a0 + th; o.push(`<text x="${fx(cx + (ra + 12) * Math.cos(am))}" y="${fx(cy - (ra + 12) * Math.sin(am) + 4)}" font-size="10" fill="#B45309" text-anchor="middle">2θp</text>`);
  }
  const dot = (p, col, lab, dx, dy, anc) => `<circle cx="${fx(p[0])}" cy="${fx(p[1])}" r="4.5" fill="${col}" stroke="#fff" stroke-width="1.5"/><text x="${fx(p[0] + dx)}" y="${fx(p[1] + dy)}" font-size="10" fill="#0F172A" text-anchor="${anc || 'start'}">${lab}</text>`;
  o.push(dot(px, '#C0392B', 'X (I<tspan font-size="8" dy="2">x</tspan><tspan dy="-2">, I</tspan><tspan font-size="8" dy="2">xy</tspan><tspan dy="-2">)</tspan>', 7, Ixy >= 0 ? -8 : 16));
  o.push(dot(py, '#1E8449', 'Y (I<tspan font-size="8" dy="2">y</tspan><tspan dy="-2">, −I</tspan><tspan font-size="8" dy="2">xy</tspan><tspan dy="-2">)</tspan>', 7, Ixy <= 0 ? -8 : 16));
  o.push(dot([X(I1), cy], '#1E3A5F', 'I<tspan font-size="8" dy="2">1</tspan>', 0, 18, 'middle'));
  o.push(dot([X(I2), cy], '#1E3A5F', 'I<tspan font-size="8" dy="2">2</tspan>', 0, 18, 'middle'));
  o.push(`<circle cx="${fx(cx)}" cy="${fx(cy)}" r="2.5" fill="#1E3A5F"/>`);
  o.push('</svg>');
  return o.join('');
}

/* ---- Properties tab additions ---- */
function buildPropsP2a(pg) {
  const T = R.tors || {}, bk = ext('bk') || {}, wg = bk.wag || {};
  mkSec(pg, 'pMohr', 'Mohr\'s circle of inertia (centroidal axes)', body => {
    const d = el('div'); d.innerHTML = mohrSVG(R.Ix, R.Iy, R.Ixy); body.appendChild(d);
    body.appendChild(tblEl(['Point', 'I', 'I<sub>xy</sub>', 'Unit'], [
      ['X (axis x)', nf(R.Ix, 'I'), nf(R.Ixy, 'I'), un('I')], ['Y (axis y)', nf(R.Iy, 'I'), nf(-R.Ixy, 'I'), un('I')],
      ['Centre (I<sub>x</sub> + I<sub>y</sub>)/2', nf((R.Ix + R.Iy) / 2, 'I'), '0', un('I')], ['Radius √(((I<sub>x</sub> − I<sub>y</sub>)/2)² + I<sub>xy</sub>²)', nf(Math.hypot((R.Ix - R.Iy) / 2, R.Ixy), 'I'), '', un('I')],
      ['I<sub>1</sub> (major), I<sub>2</sub> (minor)', nf(R.I1, 'I') + ', ' + nf(R.I2, 'I'), '0', un('I')], ['2θ<sub>p</sub> (from X to I<sub>1</sub>, CCW on the circle)', ang(2 * R.thp), '', '']
    ].map(r => r.map((c, i) => i === 0 ? { h: c } : c)), { left: [0] }));
    body.appendChild(el('div', 'hint', 'Sign convention: I horizontal, I<sub>xy</sub> = ∫xy dA plotted <b>upward</b>. Point X = (I<sub>x</sub>, I<sub>xy</sub>), point Y = (I<sub>y</sub>, −I<sub>xy</sub>). Turning the axes counter-clockwise by θ moves X counter-clockwise by 2θ on the circle (I<sub>x′</sub> = c + R cos(2θ + 2α), I<sub>x′y′</sub> = R sin(2θ + 2α)); X reaches I<sub>1</sub> after 2θ<sub>p</sub>. Some texts plot −I<sub>xy</sub> upward, which mirrors the figure.'));
  });
  mkSec(pg, 'pBk', 'Flexural-torsional and lateral-torsional buckling parameters', body => {
    const na = (v, k, w) => isNum(v) ? nf(v, k) : 'n/a';
    const rows = [
      ['r̄<sub>o</sub>² = x<sub>o</sub>² + y<sub>o</sub>² + (I<sub>x</sub> + I<sub>y</sub>)/A<sub>g</sub>', bk.sc ? nf(bk.ro2, 'A') : 'n/a', un('A'), { h: 'AISC 360-16 Eq. E4-9 ' + VFY2('Equation number as understood for AISC 360-16; check against the printed Specification') + (bk.sc ? '' : ' — ' + esc(bk.why)) }],
      ['r̄<sub>o</sub>', bk.sc ? nf(bk.ro, 'L') : 'n/a', un('L'), ''],
      ['H = 1 − (x<sub>o</sub>² + y<sub>o</sub>²)/r̄<sub>o</sub>²', bk.sc ? nf(bk.H, 'n', 4) : 'n/a', '', { h: 'AISC 360-16 Eq. E4-8 ' + VFY2('Equation number as understood for AISC 360-16; check against the printed Specification') }],
      ['r<sub>ts</sub> = √(√(I<sub>y</sub>C<sub>w</sub>)/S<sub>x</sub>)', isNum(bk.rts) ? nf(bk.rts, 'L') : 'n/a', un('L'), { h: 'AISC 360-16 Eq. F2-7; doubly symmetric I-shapes only. ' + (bk.dsym ? (isNum(bk.rts) ? 'x = major principal axis. Uses the thin-wall C<sub>w</sub> ' + VFY : 'C<sub>w</sub> n/a') : 'Not shown: the section is not doubly symmetric about its principal axes (or not detected as such).') }],
      ['h<sub>o</sub> (distance between flange centroids)', isNum(bk.h0) ? nf(bk.h0, 'L') : 'n/a', un('L'), { h: isNum(bk.h0) ? esc(bk.h0how) : 'Given only for a single rolled I-shape or three plates forming a doubly symmetric I (not identified for other sections).' }],
      ['β<sub>x</sub>, top (+v side) in compression', wg.ok ? nf(-wg.b1, 'L') : 'n/a', un('L'), { h: (wg.ok ? 'Wagner monosymmetry constant about the major principal axis 1; positive when the larger flange is in compression. Bottom (−v side) in compression: β<sub>x</sub> = ' + esc(nf(wg.b1, 'L')) + '. ' : esc(wg.why || '') + '. ') + 'Not used by AISC 360 (F4 uses I<sub>yc</sub>/I<sub>y</sub>); for AS 4100 / EN 1993 / SSRC methods ' + VFY2('Sign convention and use in the design standard to be confirmed') }]
    ];
    body.appendChild(tblEl(['Parameter', 'Value', 'Unit', 'Note'], rows.map(r => r.map((c, i) => i === 0 ? { h: c } : c)), { left: [0, 3] }));
    body.appendChild(el('div', 'hint', 'x<sub>o</sub>, y<sub>o</sub>: shear centre from the centroid (thin-wall model, Torsion tab). r̄<sub>o</sub> and H do not depend on the axis directions (AISC uses the principal axes). n/a when the shear centre is n/a (closed cells, separate pieces, custom polygons). v = axis 2 direction (for an unrotated section with x as the major axis, v = y, upward).'));
  });
  mkSec(pg, 'pKern', 'Kern (core) of the section', body => {
    const K = ext('kern');
    if (!K || !K.ok) { body.appendChild(el('div', 'note', 'Kern n/a' + (K && K.why ? ': ' + esc(K.why) : ''))); return; }
    const e = K.ext;
    body.appendChild(tblEl(['Kern extent from the centroid', 'Value', 'Unit'], [
      ['x: left … right', nf(e[0], 'L') + ' … ' + nf(e[2], 'L'), un('L')], ['y: bottom … top', nf(e[1], 'L') + ' … ' + nf(e[3], 'L'), un('L')]
    ], { left: [0] }));
    const many = K.V.length > 48;
    const rows = (many ? K.V.filter((v, i) => i % Math.ceil(K.V.length / 24) === 0) : K.V).map((v, i) => [String(i + 1), nf(v.e[0], 'L'), nf(v.e[1], 'L'), nf(v.p[0], 'L'), nf(v.p[1], 'L')]);
    body.appendChild(tblEl(['Vertex', 'e<sub>x</sub> (from centroid)', 'e<sub>y</sub> (from centroid)', 'x (from origin)', 'y (from origin)'], rows));
    body.appendChild(el('div', 'hint', (many ? `${K.V.length} vertices (curved boundary from round parts); every ${Math.ceil(K.V.length / 24)}th listed. ` : `${K.V.length} vertices, one per edge of the convex hull. `) + 'An axial force applied inside the kern causes no stress reversal over the section (compression only for a compressive force). Toggle "Kern" in Settings → Drawing to draw it.' + (R.anyN ? ' Transformed section (n): the kern of the transformed section.' : '')));
  });
  mkSec(pg, 'pWt', 'Weight and coating (paint) area per length', body => {
    const Wt = ext('w'), C = ext('coat');
    if (Wt) {
      const rows = Wt.rows.map(r => [r.lbl + (r.hole ? ' (hole' + (r.host ? ' in ' + r.host : '') + ')' : ''), nf(r.A, 'A'), nf(r.rho, 'rho', 4) + (r.hole ? '' : (r.own ? '' : ' (default steel)')), nf(r.w, 'wt')]);
      rows.push({ cls: 'gov', cells: [{ h: '<b>Total</b>' }, '', '', { h: '<b>' + nf(Wt.w, 'wt') + '</b>' }] });
      body.appendChild(tblEl(['Part', 'A', 'ρ (' + un('rho') + ')', 'Weight (' + un('wt') + ')'], rows, { left: [0] }));
      body.appendChild(el('div', 'hint', 'Weight = Σ A<sub>i</sub>·ρ<sub>i</sub> (net of holes; tube voids excluded). The modulus ratio n does <b>not</b> change the weight. ' + (R.anyTab ? 'Parts set to "AISC tabulated" use the tabulated A (fillets included). ' : 'Rolled shapes: plate-model A (fillets neglected; tick "Use AISC tabulated" for the tabulated A). ') + 'Densities are typical values unless entered (Part properties → Material).'));
    }
    if (C) {
      const pr = v => isNum(v) ? nf(v, 'L') : 'n/a', pa = v => isNum(v) ? nf(v, 'pa') : 'n/a';
      body.appendChild(tblEl(['Perimeter', 'Length (' + un('L') + ')', 'Area per length (' + un('pa') + ')', 'Note'], [
        ['Exposed (all boundary of the material)', pr(C.exposed), pa(C.exposed), { h: 'includes closed cells and holes; faces where parts touch excluded' }],
        ['Outside only', pr(C.outside), pa(C.outside), { h: C.ok ? 'outer boundary; closed cells and holes excluded' : 'n/a: the boundary could not be closed into loops' }],
        ['Inside (closed cells and holes)', pr(C.inner), pa(C.inner), { h: C.ok ? C.nIn + ' loop' + (C.nIn === 1 ? '' : 's') : '' }]
      ].map(r => r.map((c, i) => i === 0 ? { h: c } : c)), { left: [0, 3] }));
      body.appendChild(el('div', 'hint', 'Paint area per length = perimeter × 1 ft (' + (unitSys() === 'mm' ? 'perimeter in m × 1 m' : 'perimeter in in ÷ 12') + '). Faces closer than the contact tolerance (' + esc(nu(C.eps, 'L')) + ') to another part are treated as faying (not painted). Round parts exact (2πr); rectangular-tube and HSS corners as the 24 chords per corner the tool uses (perimeter 0.04 % short of the true arc). Rolled shapes: plate model (no fillets).'));
    }
  });
}

/* ---- Calc detail additions ---- */
function buildCalcP2a(pg) {
  const L = un('L'), bk = ext('bk') || {}, wg = bk.wag || {}, T = R.tors || {};
  mkSec(pg, 'cWt', 'Weight and coating area per length', body => {
    const Wt = ext('w'), C = ext('coat');
    if (Wt) calc(body, { title: 'Weight per length', ref: 'mass = area × density (typical densities: steel 490, aluminum 169, concrete 150, timber 35 lb/ft³)', lines: [
      TX`w=\Sigma A_i\,\rho_i\quad(\text{in}^2\times\text{lb/ft}^3\div 144=\text{lb/ft})`,
      TX`w=${Wt.rows.map(r => `${nt(r.A, 'A')}\\times ${nt(r.rho, 'rho', 4)}`).slice(0, 6).join('+')}${Wt.rows.length > 6 ? '+\\ldots' : ''}\ \text{(${un('A')}·${un('rho')})}=${nt(Wt.w, 'wt')}\ \text{${un('wt')}}`],
      result: 'w = ' + nu(Wt.w, 'wt') + ' (n not applied; holes at the density of the part they lie in)' });
    if (C) calc(body, { title: 'Coating (paint) perimeter', ref: 'geometry of the union of the parts', lines: [
      TX`p_{exposed}=\Sigma\,\text{lengths of boundary pieces with material on one side only}=${nt(C.exposed, 'L')}\ \text{${L}}`,
      C.ok ? TX`p_{outside}=\Sigma\,\text{pieces of loops enclosing material (positive area)}=${nt(C.outside, 'L')}\ \text{${L}}` : TX`p_{outside}=\text{n/a}`,
      TX`a=p\times 1\ \text{ft}=${C.ok ? nt(C.outside, 'pa') : '\\text{n/a}'}\ (\text{outside}),\quad ${nt(C.exposed, 'pa')}\ (\text{exposed})\ \text{${un('pa')}}`],
      result: `Exposed ${nu(C.exposed, 'L')}, outside ${isNum(C.outside) ? nu(C.outside, 'L') : 'n/a'}` });
  });
  mkSec(pg, 'cBk', 'Flexural-torsional buckling parameters r̄<sub>o</sub>, H and r<sub>ts</sub>', body => {
    if (!bk.sc) { body.appendChild(el('div', 'note', 'r̄<sub>o</sub>, H: n/a — the shear centre is n/a (' + esc(bk.why) + ').')); }
    else calc(body, { title: 'Polar radius of gyration about the shear centre, and flexural constant', ref: 'AISC 360-16 Eq. E4-9 and E4-8', badge: VFY2('Equation numbers as understood for AISC 360-16; shear centre from the thin-wall model'), lines: [
      TX`\bar{r}_o^2=x_o^2+y_o^2+\frac{I_x+I_y}{A_g}=\left(${nt(bk.xo, 'L')}\right)^2+\left(${nt(bk.yo, 'L')}\right)^2+\frac{${nt(R.Ix, 'I')}+${nt(R.Iy, 'I')}}{${nt(R.A, 'A')}}=${nt(bk.ro2, 'A')}\ \text{${un('A')}}`,
      TX`\bar{r}_o=${nt(bk.ro, 'L')}\ \text{${L}}`,
      TX`H=1-\frac{x_o^2+y_o^2}{\bar{r}_o^2}=1-\frac{${nt(bk.xo * bk.xo + bk.yo * bk.yo, 'A')}}{${nt(bk.ro2, 'A')}}=${nf(bk.H, 'n', 5)}`],
      result: `r̄o = ${nu(bk.ro, 'L')}, H = ${nf(bk.H, 'n', 4)} (x_o, y_o = shear centre from the centroid; invariant under rotation of the axes)` });
    if (isNum(bk.rts)) calc(body, { title: 'Effective radius of gyration for LTB (doubly symmetric I-shapes)', ref: 'AISC 360-16 Eq. F2-7', badge: VFY, lines: [
      TX`r_{ts}=\sqrt{\frac{\sqrt{I_yC_w}}{S_x}}=\sqrt{\frac{\sqrt{${nt(bk.Imin, 'I')}\times${nt(T.Cw, 'W')}}}{${nt(bk.Smaj, 'S')}}}=${nt(bk.rts, 'L')}\ \text{${L}}`],
      result: `r_ts = ${nu(bk.rts, 'L')} (x = major principal axis, y = minor; C_w thin-wall)` + (isNum(bk.h0) ? `; h_o = ${nu(bk.h0, 'L')} (${bk.h0how})` : '') });
    else body.appendChild(el('div', 'note', 'r<sub>ts</sub>: shown only for a doubly symmetric section with C<sub>w</sub> (AISC 360-16 F2 applies to doubly symmetric compact I-shapes and channels; the channel case is not covered here).'));
  });
  mkSec(pg, 'cWag', 'Wagner monosymmetry constant β<sub>x</sub>', body => {
    if (!wg.ok) { body.appendChild(el('div', 'note', 'β<sub>x</sub>: n/a — ' + esc(wg.why || 'shear centre n/a'))); return; }
    calc(body, { title: 'Monosymmetry constant about the major principal axis 1', ref: 'Trahair & Bradford; Kitipornchai & Trahair (1980); SSRC Guide', badge: VFY2('Sign convention and the standard\'s use of β to be confirmed by the engineer'), lines: [
      TX`\beta_x=\frac{1}{I_1}\int_A v\,(u^2+v^2)\,dA-2v_o\quad(u\ \text{along axis 1},\ v\ \text{along axis 2},\ \text{from the centroid})`,
      TX`\int_A v\,(u^2+v^2)\,dA=${nt(wg.int1 * uf('I') * uf('L'), 'n')}\ \text{${un('L')}}^5,\quad I_1=${nt(wg.I1, 'I')}\ \text{${un('I')}},\quad v_o=${nt(wg.vo, 'L')}\ \text{${L}}`,
      TX`\beta_{x,(+v\ \text{in tension})}=\frac{${nt(wg.int1 * uf('I') * uf('L'), 'n')}}{${nt(wg.I1, 'I')}}-2\times${nt(wg.vo, 'L')}=${nt(wg.b1, 'L')}\ \text{${L}}`,
      TX`\beta_{x,(+v\ \text{in compression})}=${nt(-wg.b1, 'L')}\ \text{${L}}`],
      result: `β_x = ${nf(-wg.b1, 'L')} ${L} with the +v (top) side in compression; ${nf(wg.b1, 'L')} ${L} with the −v (bottom) side in compression` });
    if (isNum(wg.b2)) calc(body, { title: 'About the minor principal axis 2 (for reference)', ref: 'same definition', lines: [TX`\beta_y=\frac{1}{I_2}\int_A u\,(u^2+v^2)\,dA-2u_o=\frac{${nt(wg.int2 * uf('I') * uf('L'), 'n')}}{${nt(wg.I2, 'I')}}-2\times${nt(wg.uo, 'L')}=${nt(wg.b2, 'L')}\ \text{${L}}\ (+u\ \text{in tension})`], result: '' });
    body.appendChild(el('div', 'hint', 'Sign convention: v is measured positive toward the <b>tension</b> side (as y in Trahair &amp; Bradford, where y points down for a top flange in compression), so β<sub>x</sub> &gt; 0 when the larger flange is in compression and β<sub>x</sub> = 0 for doubly symmetric sections. The area integral is exact (polygons and circles, n-weighted, plate model, about the centroid and principal axes of that geometry); v<sub>o</sub> is the thin-wall shear centre. Approximation for monosymmetric I-sections: β<sub>x</sub> ≈ 0.9h(2ρ − 1)(1 − (I<sub>y</sub>/I<sub>x</sub>)²), ρ = I<sub>yc</sub>/I<sub>y</sub> (Kitipornchai &amp; Trahair). AISC 360 does not use β<sub>x</sub> (F4 uses I<sub>yc</sub>/I<sub>y</sub>). EN 1993 (z<sub>j</sub>) and AS 4100 use related quantities with their own sign conventions — verify before use.'));
  });
  mkSec(pg, 'cKern', 'Kern (core)', body => {
    const K = ext('kern'); if (!K || !K.ok) { body.appendChild(el('div', 'note', 'n/a')); return; }
    const v = K.V[0];
    calc(body, { title: 'Kern vertex for each edge of the convex hull', ref: 'no-tension condition: σ = 0 along the hull edge', lines: [
      TX`\sigma(\mathbf{p})=N\left(\frac{1}{A}+\mathbf{p}^{T}\mathbf{J}^{-1}\mathbf{e}\right),\quad \mathbf{J}=\begin{bmatrix}I_y&I_{xy}\\I_{xy}&I_x\end{bmatrix}`,
      TX`\sigma=0\ \text{on}\ \mathbf{n}\cdot\mathbf{p}=d\ \Rightarrow\ \mathbf{e}=-\frac{\mathbf{J}\,\mathbf{n}}{A\,d}`,
      TX`\text{vertex 1: }\mathbf{n}=(${nf(v.n[0], 'n', 4)},\ ${nf(v.n[1], 'n', 4)}),\ d=${nt(v.d, 'L')}\ \Rightarrow\ \mathbf{e}=(${nt(v.e[0], 'L')},\ ${nt(v.e[1], 'L')})\ \text{${L}}`],
      result: `${K.V.length} kern vertices (Properties tab); p, e measured from the centroid; n = outward unit normal of the hull edge, d its distance from the centroid` });
    body.appendChild(el('div', 'hint', 'Check: rectangle b × h → kern rhombus with half-diagonals b/6 and h/6; solid circle radius r → circle of radius r/4 (Validation tab). Round parts enter the hull as circumscribed 720-gons (kern vertices on the exact curve).'));
  });
  mkSec(pg, 'cEll', 'Central ellipse of inertia (Culmann)', body => {
    calc(body, { title: 'Semi-axes', ref: 'central ellipse of inertia', lines: [
      TX`r_1=\sqrt{I_1/A}=${nt(R.r1, 'L')}\ \text{${L}}\ (\text{measured along axis 2}),\qquad r_2=\sqrt{I_2/A}=${nt(R.r2, 'L')}\ \text{${L}}\ (\text{along axis 1})`],
      result: 'The radius of gyration about any centroidal axis equals the distance from the centroid to the tangent of the ellipse parallel to that axis. Toggle "Inertia ellipse" in Settings → Drawing.' });
  });
}

/* ---- Stresses tab ---- */
const DIV = [[-1, [33, 102, 172]], [-0.5, [103, 169, 207]], [0, [242, 242, 242]], [0.5, [239, 138, 98]], [1, [178, 24, 43]]];
function divCol(t) { t = Math.max(-1, Math.min(1, isNum(t) ? t : 0)); let i = 0; while (i < DIV.length - 2 && t > DIV[i + 1][0]) i++; const [a, ca] = DIV[i], [b, cb] = DIV[i + 1], f = (t - a) / (b - a); return 'rgb(' + ca.map((c, k) => Math.round(c + f * (cb[k] - c))).join(',') + ')'; }
function signSketch() {
  return `<svg viewBox="0 0 230 150" width="230" height="150" role="img" aria-label="Sign convention" style="flex:0 0 auto;background:#FCFDFE;border:1px solid var(--line);border-radius:4px">
  <rect x="85" y="30" width="60" height="84" fill="#9FB3C8" fill-opacity=".55" stroke="#33475E"/>
  <path d="M115 72h24m-6 -4l6 4l-6 4" stroke="#C0392B" stroke-width="1.6" fill="none"/><text x="129" y="86" font-size="11" fill="#C0392B">x</text>
  <path d="M115 72v-30m-4 6l4 -6l4 6" stroke="#1E8449" stroke-width="1.6" fill="none"/><text x="119" y="47" font-size="11" fill="#1E8449">y</text>
  <text x="115" y="23" font-size="9" text-anchor="middle" fill="#2166AC">C (M<tspan font-size="7" dy="2">x</tspan><tspan dy="-2">&gt;0)</tspan></text><text x="115" y="126" font-size="9" text-anchor="middle" fill="#B2182B">T (M<tspan font-size="7" dy="2">x</tspan><tspan dy="-2">&gt;0)</tspan></text>
  <text x="150" y="75" font-size="9" fill="#2166AC">C (M<tspan font-size="7" dy="2">y</tspan><tspan dy="-2">&gt;0)</tspan></text><text x="80" y="75" font-size="9" text-anchor="end" fill="#B2182B">T (M<tspan font-size="7" dy="2">y</tspan><tspan dy="-2">&gt;0)</tspan></text>
  <circle cx="115" cy="72" r="3" fill="#0F172A"/><text x="4" y="145" font-size="9" fill="#334155">P &gt; 0 tension · C = compression, T = tension</text></svg>`;
}
function stressSVG(S, W, H) {
  const b = R.bbox, pad = 34, leg = 46, s = Math.min((W - 2 * pad) / Math.max(b[2] - b[0], 1e-9), (H - 2 * pad - leg) / Math.max(b[3] - b[1], 1e-9));
  const V = { s, ox: W / 2 - s * (b[0] + b[2]) / 2, oy: (H - leg) / 2 + s * (b[1] + b[3]) / 2 }, tr = p => [V.ox + V.s * p[0], V.oy - V.s * p[1]];
  VIEW_T = V;
  const mA = Math.max(Math.abs(S.max ? S.max.s : 0), Math.abs(S.min ? S.min.s : 0), 1e-300);
  const o = [`<svg class="stressSvg" viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px;display:block;background:#FCFDFE;border:1px solid var(--line);border-radius:4px" role="img" aria-label="Normal stress over the section">`, '<defs>'];
  const gn = Math.hypot(S.kx, S.ky), u = gn > 0 ? [S.kx / gn, S.ky / gn] : [1, 0];
  // projection range of the whole section along the stress gradient
  const cs = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map(p => p[0] * u[0] + p[1] * u[1]), t0 = Math.min(...cs), t1 = Math.max(...cs);
  const pA = [u[0] * t0, u[1] * t0], pB = [u[0] * t1, u[1] * t1];
  const fill = {};
  R.parts.forEach((q, i) => {
    if (q.pt.hole) return;
    if (gn === 0) { fill[q.pt.id] = divCol(q.n * S.s0 / mA); return; }
    const a = tr(pA), c = tr(pB), stops = [];
    for (let k = 0; k <= 20; k++) { const f = k / 20, p = [pA[0] + f * (pB[0] - pA[0]), pA[1] + f * (pB[1] - pA[1])]; stops.push(`<stop offset="${f}" stop-color="${divCol(q.n * S.sig(p) / mA)}"/>`); }
    o.push(`<linearGradient id="sg${i}" gradientUnits="userSpaceOnUse" x1="${fx(a[0])}" y1="${fx(a[1])}" x2="${fx(c[0])}" y2="${fx(c[1])}">${stops.join('')}</linearGradient>`);
    fill[q.pt.id] = `url(#sg${i})`;
  });
  o.push('</defs>');
  const order = R.parts.filter(q => !q.pt.hole).concat(R.parts.filter(q => q.pt.hole));
  order.forEach(q => {
    const d = q.G.prims.map(pr => primPath(pr, tr)).join('');
    const sr = S.parts.find(r => r.id === q.pt.id);
    const tip = sr ? `${q.pt.lbl}: max ${nf(sr.hi.s, 'sig')} ${un('sig')}, min ${nf(sr.lo.s, 'sig')} ${un('sig')}${q.n !== 1 ? ' (n = ' + (+q.n.toPrecision(4)) + ')' : ''}` : q.pt.lbl + ' (hole)';
    if (q.pt.hole) o.push(`<path d="${d}" fill="#FFFFFF" fill-rule="evenodd" stroke="#C0392B" stroke-width="1.2" stroke-dasharray="5 3"><title>${esc(tip)}</title></path>`);
    else o.push(`<path d="${d}" fill="${fill[q.pt.id]}" fill-rule="evenodd" stroke="#33475E" stroke-width="1"><title>${esc(tip)}</title></path>`);
  });
  // neutral axis, clipped to the drawing box
  if (S.na) {
    const big = 4 * Math.max(b[2] - b[0], b[3] - b[1], 1e-9), p = S.na.p, t = S.na.t;
    const a = tr([p[0] - big * t[0], p[1] - big * t[1]]), c = tr([p[0] + big * t[0], p[1] + big * t[1]]);
    o.push(`<clipPath id="naClip"><rect x="4" y="4" width="${W - 8}" height="${H - leg - 4}"/></clipPath>`);
    o.push(`<path d="M${fx(a[0])} ${fx(a[1])}L${fx(c[0])} ${fx(c[1])}" stroke="#0F172A" stroke-width="1.4" stroke-dasharray="8 4" clip-path="url(#naClip)"/>`);
    // label where the NA crosses the section box
    const m = tr(p), lx = Math.max(30, Math.min(W - 60, m[0])), ly = Math.max(16, Math.min(H - leg - 10, m[1]));
    o.push(`<text x="${fx(lx + 6)}" y="${fx(ly - 6)}" font-size="10" fill="#0F172A" stroke="#fff" stroke-width="3" paint-order="stroke">N.A.</text>`);
  }
  // centroid
  const C = tr([R.cx, R.cy]); o.push(`<circle cx="${fx(C[0])}" cy="${fx(C[1])}" r="4" fill="#fff" stroke="#0F172A" stroke-width="1.3"/>`);
  const mark = (e, lab, col) => { if (!e) return; const p = tr(e.p); o.push(`<circle cx="${fx(p[0])}" cy="${fx(p[1])}" r="6" fill="none" stroke="${col}" stroke-width="2.2"/><circle cx="${fx(p[0])}" cy="${fx(p[1])}" r="2" fill="${col}"/>`); const right = p[0] < W / 2; o.push(`<text x="${fx(p[0] + (right ? 10 : -10))}" y="${fx(Math.max(12, p[1] - 8))}" font-size="10.5" font-weight="600" text-anchor="${right ? 'start' : 'end'}" fill="#0F172A" stroke="#fff" stroke-width="3.5" paint-order="stroke">${lab} ${esc(nf(e.s, 'sig', 4))} ${esc(un('sig'))}</text>`); };
  if (S.max && S.max.s > 0) mark(S.max, 'max tension', '#B2182B');
  if (S.min && S.min.s < 0) mark(S.min, 'max compression', '#2166AC');
  // legend
  const lx0 = 40, lx1 = W - 40, ly = H - 30, st = [];
  for (let k = 0; k <= 20; k++) st.push(`<stop offset="${k / 20}" stop-color="${divCol(-1 + 2 * k / 20)}"/>`);
  o.push(`<defs><linearGradient id="sgLeg" x1="0" x2="1" y1="0" y2="0">${st.join('')}</linearGradient></defs><rect x="${lx0}" y="${ly}" width="${lx1 - lx0}" height="10" fill="url(#sgLeg)" stroke="#94A3B8" stroke-width=".6"/>`);
  [[-1, lx0, 'start'], [0, (lx0 + lx1) / 2, 'middle'], [1, lx1, 'end']].forEach(([v, x, an]) => o.push(`<text x="${fx(x)}" y="${ly + 22}" font-size="10" text-anchor="${an}" fill="#334155">${esc((v > 0 ? '+' : '') + nf(v * mA, 'sig', 4))} ${esc(un('sig'))}</text>`));
  o.push(`<text x="${lx0}" y="${ly - 4}" font-size="9.5" fill="#2166AC">compression</text><text x="${lx1}" y="${ly - 4}" font-size="9.5" text-anchor="end" fill="#B2182B">tension</text>`);
  o.push('</svg>');
  VIEW_T = VIEW;
  return o.join('');
}
function buildStress(pg) {
  const s = stressIn();
  mkSec(pg, 'sIn', 'Loads (at the centroid; moments about the centroidal x and y axes)', body => {
    const wrap = el('div'); wrap.style.cssText = 'display:flex;gap:14px;flex-wrap:wrap;align-items:flex-start';
    const f = el('div'); f.style.cssText = 'flex:1 1 260px;min-width:0';
    fRow(f, 'Axial force P (tension +)', numIn(() => stressIn().P, v => setStress('P', v), 'st_P', { k: 'F' }), un('F'));
    fRow(f, 'Moment M<sub>x</sub> (+ compresses the +y side)', numIn(() => stressIn().Mx, v => setStress('Mx', v), 'st_Mx', { k: 'Mo' }), un('Mo'));
    fRow(f, 'Moment M<sub>y</sub> (+ compresses the +x side)', numIn(() => stressIn().My, v => setStress('My', v), 'st_My', { k: 'Mo' }), un('Mo'));
    f.appendChild(el('div', 'hint', 'Service or factored loads as you choose — no design check is made. Saved with the project.'));
    wrap.appendChild(f); const sk = el('div'); sk.innerHTML = signSketch(); wrap.appendChild(sk); body.appendChild(wrap);
  });
  if (!stressOn()) { pg.appendChild(el('div', 'note', 'Enter P, M<sub>x</sub> or M<sub>y</sub> to plot the normal stress over the section.')); return; }
  const S = SPC.stress(R, s.P, s.Mx, s.My);
  mkSec(pg, 'sPlot', 'Normal stress σ over the section', body => {
    const d = el('div'); const nar = window.innerWidth < 600 && !$('printReport'); d.innerHTML = stressSVG(S, nar ? 380 : 720, nar ? 400 : 440); body.appendChild(d);   // narrow screens: smaller drawing box, so the text stays legible
    body.appendChild(el('div', 'hint', 'Colour: σ from blue (compression) through grey (0) to red (tension), symmetric scale. Dashed: neutral axis (σ = 0). Hover a part for its extreme stresses.' + (R.anyN ? ' Transformed section: part i shows n<sub>i</sub> × the transformed-section stress, so the colour can jump at a material boundary; the neutral axis is common.' : '')));
  });
  mkSec(pg, 'sCalc', 'Stress formula (unsymmetric bending)', body => {
    const nax = S.na ? (S.na.ang * 180 / Math.PI) : null, na2 = isNum(nax) ? ((nax % 180) + 180) % 180 : null;
    calc(body, { title: 'Normal stress at a point (x, y measured from the centroid)', ref: 'general flexure formula, unsymmetric bending (e.g. Boresi & Schmidt, Advanced Mechanics of Materials)', lines: [
      TX`\sigma=\frac{P}{A}-\frac{\left(M_xI_y-M_yI_{xy}\right)y+\left(M_yI_x-M_xI_{xy}\right)x}{I_xI_y-I_{xy}^2}`,
      TX`\frac{P}{A}=\frac{${nt(S.P, 'F')}}{${nt(R.A, 'A')}}=${nt(S.s0, 'sig')}\ \text{${un('sig')}},\qquad I_xI_y-I_{xy}^2=${nt(S.D * uf('I'), 'I')}\ \text{${unitSys() === 'mm' ? 'mm⁸' : 'in⁸'}}`,
      TX`\sigma=${nt(S.s0, 'sig')}${S.kx >= 0 ? '+' : '-'}${nt(Math.abs(S.kx) * uf('sig') / uf('L'), 'n')}\,x${S.ky >= 0 ? '+' : '-'}${nt(Math.abs(S.ky) * uf('sig') / uf('L'), 'n')}\,y\quad(\sigma\ \text{in ${un('sig')}},\ x,y\ \text{in ${un('L')} from the centroid})`],
      result: `Max tension ${S.max && S.max.s > 0 ? nu(S.max.s, 'sig') + ' (' + S.max.lbl + ')' : 'none'}; max compression ${S.min && S.min.s < 0 ? nu(S.min.s, 'sig') + ' (' + S.min.lbl + ')' : 'none'}` + (isNum(na2) ? `; neutral axis at ${na2.toFixed(3)}° from +x` : '') });
    body.appendChild(el('div', 'hint', 'Sign convention: P &gt; 0 tension; M<sub>x</sub> &gt; 0 compresses the +y side and M<sub>y</sub> &gt; 0 compresses the +x side (M<sub>x</sub> = −∫σy dA, M<sub>y</sub> = −∫σx dA). σ &gt; 0 tension. With I<sub>xy</sub> ≠ 0 (e.g. an angle) the neutral axis is not parallel to the moment axis. ' + (R.anyN ? '<b>Transformed section:</b> σ in part i = n<sub>i</sub> × the transformed-section stress above. ' : '') + (R.anyTab ? 'A, I include the AISC tabulated values where selected; the extreme points are on the plate model. ' : '') + 'Elastic, plane sections; no local effects, shear lag or residual stresses.'));
  });
  mkSec(pg, 'sTab', 'Stress at each part\'s extreme points', body => {
    const pt = e => e ? `(${nf(e.p[0], 'L', 4)}, ${nf(e.p[1], 'L', 4)})` : '';
    const rows = S.parts.map(r => [r.lbl, String(+r.n.toPrecision(4)), nf(r.hi.s, 'sig'), pt(r.hi), nf(r.lo.s, 'sig'), pt(r.lo)]);
    if (S.max) rows.push({ cls: 'gov', cells: [{ h: '<b>Section</b>' }, '', { h: '<b>' + nf(S.max.s, 'sig') + '</b>' }, S.max.lbl + ' ' + pt(S.max), { h: '<b>' + nf(S.min.s, 'sig') + '</b>' }, S.min.lbl + ' ' + pt(S.min)] });
    body.appendChild(tblEl(['Part', 'n', 'σ max (' + un('sig') + ')', 'at (x, y) ' + un('L'), 'σ min (' + un('sig') + ')', 'at (x, y) ' + un('L')], rows, { left: [0, 3, 5] }));
    body.appendChild(el('div', 'hint', 'Extreme points: polygon vertices; round parts: the two points where the stress gradient is normal to the circle. Coordinates from the origin.'));
  });
}
```

New Validation checks, inserted after the last Phase 1 check (anchor `add(g, 'Cw = (tf + tp)·bf³·h_o′²/24'`):

```js
    // ---- Phase 2a ----
    const addAbs = (grp, what, tool, tolAbs, src, unit) => out.push({ grp, what, tool, ref: 0, tol: tolAbs, d: Math.abs(tool), ok: isNum(tool) && Math.abs(tool) <= tolAbs, src, unit: unit || '', abs: true });
    // 10 weight
    { const g = '10. Weight per length (P2a)', Rr = SPC.analyze(vModel([{ type: 'plate', p: { b: 6, t: 10 }, x: 3, y: 5 }])), Ra = SPC.analyze(vModel([{ type: 'plate', p: { b: 6, t: 10 }, x: 3, y: 5, rho: 169 }]));
      add(g, 'rectangle 6 × 10 in, steel 490 lb/ft³: w = 60 × 490/144 = 204.17 lb/ft', SPC.weight(Rr).w, 60 * 490 / 144, tight, 'hand calc', 'lb/ft');
      add(g, 'same, aluminum 169 lb/ft³: w = 60 × 169/144', SPC.weight(Ra).w, 60 * 169 / 144, tight, 'hand calc', 'lb/ft');
      const Rh = SPC.analyze(vModel([{ type: 'plate', p: { b: 10, t: 10 }, x: 0, y: 0, rho: 150, n: 0.125 }, { type: 'round', p: { d: 2 }, x: 2, y: 0, hole: true, n: 0.125 }]));
      add(g, '10 × 10 concrete (150 lb/ft³, n = 1/8) with a 2 in hole: w = (100 − π)·150/144 (n not applied; hole at the host density)', SPC.weight(Rh).w, (100 - Math.PI) * 150 / 144, tight, 'hand calc', 'lb/ft');
      const w = SPC.shapeRec('W', 'W14X90'), Rt = SPC.analyze(vModel([{ type: 'shape', p: { fam: 'W', name: 'W14X90' }, x: 0, y: 0, useTab: true }]));
      add(g, 'W14X90 with the AISC tabulated A = 26.5 in²: 26.5 × 490/144 = 90.17 vs nominal 90 lb/ft', SPC.weight(Rt).w, w.Wt, 0.005, 'AISC v16.0 (nominal weight)', 'lb/ft'); }
    // 11 coating perimeters
    { const g = '11. Coating (paint) perimeter (P2a)', B = 10, H = 6, tf = 0.5, tw = 0.375, R4 = SPC.analyze(vModel(SPC.TEMPLATES.box.f({ bf: B, tf, h: H - 2 * tf, tw, bw: B }))), C4 = SPC.coating(R4, 0.001);
      add(g, 'box from 4 plates 10 × 6 (tf 1/2, tw 3/8): outside = 2(10 + 6) = 32 in', C4.outside, 32, tight, 'hand calc', 'in');
      add(g, 'same: exposed = 32 + inside 2[(10 − 0.75) + (6 − 1)] = 60.5 in (faying faces excluded)', C4.exposed, 60.5, tight, 'hand calc', 'in');
      const w = SPC.shapeRec('W', 'W14X90'), Rw = SPC.analyze(vModel([{ type: 'shape', p: { fam: 'W', name: 'W14X90' }, x: 0, y: 0, rot: 30 }]));
      add(g, 'W14X90 plate model (rotated 30°): 4bf + 2d − 2tw = 85.12 in', SPC.coating(Rw, 0.001).exposed, 4 * w.bf + 2 * w.d - 2 * w.tw, tight, 'hand calc', 'in');
      const Rt = SPC.analyze(vModel([{ type: 'tube', p: { D: 10, t: 0.5 }, x: 0, y: 0 }])), Ct = SPC.coating(Rt, 0.001);
      add(g, 'round tube 10 × 1/2: exposed = π(10 + 9) (arcs exact)', Ct.exposed, Math.PI * 19, tight, 'closed form', 'in'); add(g, 'round tube: outside = 10π', Ct.outside, 10 * Math.PI, tight, 'closed form', 'in');
      const Rp = SPC.analyze(vModel([{ type: 'plate', p: { b: 10, t: 10 }, x: 0, y: 0 }, { type: 'round', p: { d: 2 }, x: 2, y: 0, hole: true }, { type: 'round', p: { d: 4 }, x: 0, y: 7 }]));
      add(g, '10 × 10 plate with a 2 in hole and a Ø4 bar standing on it (tangent): exposed = 40 + 2π + 4π', SPC.coating(Rp, 0.001).exposed, 40 + 6 * Math.PI, tight, 'closed form', 'in'); }
    // 12 r̄o, H, rts
    { const g = '12. AISC 360-16 E4 / F2 parameters (P2a)', c = SPC.shapeRec('C', 'C15X50'), Rc = SPC.analyze(vModel([{ type: 'shape', p: { fam: 'C', name: 'C15X50' }, x: 0, y: 0 }])), bc = SPC.buckling(Rc);
      add(g, 'C15X50 r̄o vs AISC 5.49 (plate model, thin-wall shear centre)', bc.ro, c.ro, 0.01, 'AISC v16.0', 'in'); add(g, 'C15X50 H vs AISC 0.937', bc.H, c.Hc, 0.01, 'AISC v16.0', '');
      const xo = Rc.tors.xo, ro2 = xo * xo + (Rc.Ix + Rc.Iy) / Rc.A; add(g, 'C15X50 H = 1 − x_o²/r̄o² (y_o = 0), from the tool\'s x_o, I, A', bc.H, 1 - xo * xo / ro2, tight, 'Eq. E4-8 form', '');
      const w = SPC.shapeRec('W', 'W14X90'), Rw = SPC.analyze(vModel([{ type: 'shape', p: { fam: 'W', name: 'W14X90' }, x: 0, y: 0 }])), bw = SPC.buckling(Rw);
      add(g, 'W14X90: H = 1 (shear centre at the centroid)', bw.H, 1, tight, 'doubly symmetric', '');
      add(g, 'W14X90 r_ts vs hand √(√(Iy·Cw)/Sx), plate model', bw.rts, Math.sqrt(Math.sqrt(Rw.Iy * Rw.tors.Cw) / (Rw.Ix / (w.d / 2))), tight, 'Eq. F2-7', 'in');
      add(g, 'W14X90 r_ts vs AISC 4.10', bw.rts, w.rts, 0.02, 'AISC v16.0', 'in'); add(g, 'W14X90 h_o = d − tf vs AISC 13.3', bw.h0, w.ho, 0.002, 'AISC v16.0', 'in'); }
    // 13 Wagner
    { const g = '13. Wagner monosymmetry constant β_x (P2a)';
      const Rw = SPC.analyze(vModel([{ type: 'shape', p: { fam: 'W', name: 'W14X90' }, x: 0, y: 0, rot: 30 }]));
      addAbs(g, 'W14X90 (rotated 30°): β_x = 0 (doubly symmetric)', SPC.buckling(Rw).wag.b1, 1e-9, 'symmetry', 'in');
      const bt = 12, tt = 1, bb = 6, tb = 1, hw = 20, tw = 0.5, rect = [[bt, tt, hw / 2 + tt / 2], [tw, hw, 0], [bb, tb, -hw / 2 - tb / 2]];
      const Rm = SPC.analyze(vModel(rect.map(([b, h, y]) => ({ type: 'plate', p: { b, t: h }, x: 0, y }))));
      let A = 0, Sy = 0; rect.forEach(([b, h, y]) => { A += b * h; Sy += b * h * y; }); const yc = Sy / A; let Ix = 0, Iy = 0, I3 = 0;
      rect.forEach(([b, h, y]) => { const v = y - yc; Ix += b * h ** 3 / 12 + b * h * v * v; Iy += h * b ** 3 / 12; I3 += v * h * b ** 3 / 12 + b * h * (v ** 3 + v * h * h / 4); });
      const I1f = tt * bt ** 3 / 12, I2f = tb * bb ** 3 / 12, hh = hw + tt / 2 + tb / 2, yo = (hw / 2 + tt / 2) - hh * I2f / (I1f + I2f) - yc, bx = -(I3 / Ix - 2 * yo);
      add(g, 'I: top flange 12 × 1, web 20 × 1/2, bottom flange 6 × 1, top in compression: β_x = −[∫y(x² + y²)dA/Ix − 2y_o] (rectangles by hand, y_o from y_sc = h·I_2/(I_1 + I_2) below the top flange)', -SPC.buckling(Rm).wag.b1, bx, tight, 'hand calc', 'in');
      const rho = I1f / (I1f + I2f); add(g, 'same vs Kitipornchai–Trahair approximation 0.9h(2ρ − 1)(1 − (Iy/Ix)²) (an approximation: 5 %)', -SPC.buckling(Rm).wag.b1, 0.9 * hh * (2 * rho - 1) * (1 - (Iy / Ix) ** 2), 0.05, 'Kitipornchai & Trahair (1980)', 'in');
      const tr2 = [[8, 1, 8.5], [0.5, 8, 4]], Rt = SPC.analyze(vModel(tr2.map(([b, h, y]) => ({ type: 'plate', p: { b, t: h }, x: 0, y }))));
      let A2 = 0, S2 = 0; tr2.forEach(([b, h, y]) => { A2 += b * h; S2 += b * h * y; }); const y2 = S2 / A2; let Ix2 = 0, J3 = 0; tr2.forEach(([b, h, y]) => { const v = y - y2; Ix2 += b * h ** 3 / 12 + b * h * v * v; J3 += v * h * b ** 3 / 12 + b * h * (v ** 3 + v * h * h / 4); });
      add(g, 'T: flange 8 × 1 on stem 1/2 × 8, flange in compression (shear centre at the centre-line junction, y = 8.5)', -SPC.buckling(Rt).wag.b1, -(J3 / Ix2 - 2 * (8.5 - y2)), tight, 'hand calc', 'in'); }
    // 14 stress
    { const g = '14. Normal stress (P2a)', Rr = SPC.analyze(vModel([{ type: 'plate', p: { b: 6, t: 10 }, x: 3, y: 5 }])), S = SPC.stress(Rr, 30, 600, 240);
      add(g, 'rectangle 6 × 10, P = 30 kip, Mx = 50 kip-ft, My = 20 kip-ft: corner (6, 10): 0.5 − 600·5/500 − 240·3/180 = −9.5 ksi', S.sig([6, 10]), -9.5, tight, 'hand calc', 'ksi');
      add(g, 'same: max tension at (0, 0) = 0.5 + 6 + 4 = 10.5 ksi', S.max.s, 10.5, tight, 'hand calc', 'ksi'); add(g, 'same: max compression = −9.5 ksi', S.min.s, -9.5, tight, 'hand calc', 'ksi');
      const Ra = SPC.analyze(vModel([{ type: 'shape', p: { fam: 'L', name: 'L6X4X1/2' }, x: 0, y: 0 }])), Sa = SPC.stress(Ra, 0, 120, 0);
      add(g, 'L6X4X1/2, Mx only: neutral axis slope tan α = Ixy/Iy (rotated, not horizontal)', Math.tan(Sa.na.ang), Ra.Ixy / Ra.Iy, 1e-9, 'unsymmetric bending', '');
      add(g, 'same: −∫σ·y dA = Mx (resultant check)', -(Sa.kx * Ra.Ixy + Sa.ky * Ra.Ix), 120, tight, 'equilibrium', 'kip-in');
      addAbs(g, 'same: −∫σ·x dA = My = 0 (resultant check)', -(Sa.kx * Ra.Iy + Sa.ky * Ra.Ixy), 1e-9, 'equilibrium', 'kip-in'); }
    // 15 kern
    { const g = '15. Kern (P2a)', Rr = SPC.analyze(vModel([{ type: 'plate', p: { b: 6, t: 10 }, x: 3, y: 5 }])), K = SPC.kern(Rr);
      add(g, 'rectangle 6 × 10: kern half-width b/6 = 1', K.ext[2], 1, tight, 'closed form', 'in'); add(g, 'rectangle: kern half-height h/6 = 1.667', K.ext[3], 10 / 6, tight, 'closed form', 'in'); add(g, 'rectangle: 4 kern vertices (rhombus)', K.V.length, 4, 0, 'closed form', '');
      const Rc = SPC.analyze(vModel([{ type: 'round', p: { d: 8 }, x: 1, y: 2 }])), Kc = SPC.kern(Rc), dm = Kc.V.map(v => Math.hypot(v.e[0], v.e[1]));
      add(g, 'solid circle r = 4: kern radius r/4 = 1 (largest vertex distance)', Math.max(...dm), 1, tight, 'closed form', 'in'); add(g, 'solid circle: kern radius r/4 = 1 (smallest vertex distance)', Math.min(...dm), 1, tight, 'closed form', 'in'); }
    // 16 Mohr
    { const g = '16. Mohr\'s circle (P2a)', Ra = SPC.analyze(vModel([{ type: 'shape', p: { fam: 'L', name: 'L6X4X1/2' }, x: 0, y: 0, rot: 20 }])), c = (Ra.Ix + Ra.Iy) / 2, Rm = Math.hypot((Ra.Ix - Ra.Iy) / 2, Ra.Ixy), a2 = Math.atan2(Ra.Ixy, (Ra.Ix - Ra.Iy) / 2);
      add(g, 'L6X4X1/2 at 20°: I1 + I2 = Ix + Iy', Ra.I1 + Ra.I2, Ra.Ix + Ra.Iy, tight, 'invariant', 'in⁴'); add(g, 'I1·I2 = Ix·Iy − Ixy²', Ra.I1 * Ra.I2, Ra.Ix * Ra.Iy - Ra.Ixy * Ra.Ixy, tight, 'invariant', 'in⁸');
      add(g, 'point X turned by 2θp on the circle reaches I1: c + R cos(2α + 2θp)', c + Rm * Math.cos(a2 + 2 * Ra.thp), Ra.I1, tight, 'Mohr\'s circle', 'in⁴');
      addAbs(g, 'and its product of inertia is 0: sin(2α + 2θp)', Math.sin(a2 + 2 * Ra.thp), 1e-12, 'Mohr\'s circle', ''); }
```

Other edits (unified diff, 1 line of context):

```diff
@@ -2933,3 +3190,3 @@ const SPC = (function () {
 
-  return { FAMS, FAM_ORDER, TYPES, shapeRec, shapeNames, dblAngle, partGeom, partGlobal, xfMat, apply, polyM, circM, primM, primsMoments, analyze, qcut, principal, Jrect, labelPrefix, fmtDim, TEMPLATES, rotTensor, plastic, sideSum, chordLen, pairKey, sectorial, partProps, triangulate, overlapArea, polyDist, primPoly, selfIntersects, ptInPoly, NOV };
+  return { FAMS, FAM_ORDER, TYPES, shapeRec, shapeNames, dblAngle, partGeom, partGlobal, xfMat, apply, polyM, circM, primM, primsMoments, analyze, qcut, principal, Jrect, labelPrefix, fmtDim, TEMPLATES, rotTensor, plastic, sideSum, chordLen, pairKey, sectorial, partProps, triangulate, overlapArea, polyDist, primPoly, selfIntersects, ptInPoly, NOV, RHO_STEEL, partRho, weight, coating, buckling, wagner, kern, hull, stress, symAbout, polyCubic };
 })();
@@ -3010,3 +3267,7 @@ const UQ = {
   F: { in: [1, 'kip'], mm: [4.4482216152605, 'kN'] }, q: { in: [1, 'kip/in'], mm: [4448.2216152605 / 25.4, 'N/mm'] }, tau: { in: [1, 'ksi'], mm: [6.894757293168, 'MPa'] },
-  deg: { in: [1, '°'], mm: [1, '°'] }, n: { in: [1, ''], mm: [1, ''] }
+  deg: { in: [1, '°'], mm: [1, '°'] }, n: { in: [1, ''], mm: [1, ''] },
+  // Phase 2a: moment (internal kip-in), normal stress, density, weight per length, coating area per length (internal: perimeter in in)
+  Mo: { in: [1 / 12, 'kip-ft'], mm: [0.11298482902761671, 'kN·m'] }, sig: { in: [1, 'ksi'], mm: [6.894757293168, 'MPa'] },
+  rho: { in: [1, 'lb/ft³'], mm: [16.018463373960138, 'kg/m³'] }, wt: { in: [1, 'lb/ft'], mm: [1.4881639435695537, 'kg/m'] },
+  pa: { in: [1 / 12, 'ft²/ft'], mm: [0.0254, 'm²/m'] }
 };
@@ -3182,3 +3443,6 @@ function migrate(d) {
     m.parts.push({ id: typeof p.id === 'string' && p.id ? p.id : newId(), lbl: String(p.lbl || ''), type: p.type, p: (p.p && typeof p.p === 'object') ? JSON.parse(JSON.stringify(p.p)) : {}, x: +p.x || 0, y: +p.y || 0, rot: +p.rot || 0, mir: !!p.mir, n: isNum(p.n) ? p.n : 1, hole: !!p.hole, useTab: !!p.useTab });
+    if (isNum(p.rho) && p.rho > 0) m.parts[m.parts.length - 1].rho = p.rho;   // optional density, lb/ft³ (Phase 2a; absent = steel 490)
   });
+  // optional stress loads (Phase 2a): P kip (tension +), Mx, My kip-in; absent = all 0
+  if (d.stress && typeof d.stress === 'object') m.stress = { P: isNum(d.stress.P) ? d.stress.P : 0, Mx: isNum(d.stress.Mx) ? d.stress.Mx : 0, My: isNum(d.stress.My) ? d.stress.My : 0 };
   // unique ids
@@ -3537,2 +3801,6 @@ function buildPartPane(P) {
     fRow(body, 'Modulus ratio n', numIn(() => pt.n, v => { pt.n = v; }, 'pp_n', { k: 'n', min: 0, geo: true }), '', 'n = E_part / E_ref (transformed section). Use 1 for one material; e.g. a different steel grade does not change n, a concrete slab on steel does.');
+    if (!pt.hole) {
+      fRow(body, 'Density ρ', numIn(() => SPC.partRho(pt), v => { pt.rho = v; }, 'pp_rho', { k: 'rho', min: 0, geo: true }), un('rho'), 'For the weight per length only (Properties → Weight). n does not change the weight.');
+      fRow(body, 'Density preset', selIn(RHO_PRESETS(), () => '', v => { if (v) { pushUndo(); pt.rho = +v; } }, 'pp_rhoP', false), '', 'Typical values — use the actual material density where it matters.');
+    } else body.appendChild(el('div', 'hint', 'A hole removes weight at the density of the solid part it lies in.'));
     if (SPC.TYPES[pt.type].hole) chkRow(body, 'Hole / cut-out (negative area)', chkIn(() => pt.hole, v => { pt.hole = v; }, 'pp_hole', true, true, GD), 'A hole removes area from whatever it covers. Give it the same n as the part it is in.');
@@ -3553,2 +3821,4 @@ function buildPartPane(P) {
 }
+// density presets (typical values, lb/ft³; shown in the display units)
+const RHO_PRESETS = () => [['', 'preset…'], ['490', 'Steel'], ['169', 'Aluminum'], ['150', 'Concrete, normal weight'], ['35', 'Timber (typical softwood)']].map(([v, l]) => [v, v ? l + ' — typical ' + nf(+v, 'rho', 4) + ' ' + un('rho') : l]);
 function polyTable(body, pt) {
@@ -3603,2 +3873,3 @@ function buildMultiPane(P, sp) {
     fRow(body, 'Set n for all', numIn(() => null, v => { if (!(v > 0)) return; sp.forEach(p => { p.n = v; }); }, 'mv_n', { k: 'n', min: 0, blank: true, geo: true, ph: 'n' }), '');
+    fRow(body, 'Set density ρ for all', selIn(RHO_PRESETS(), () => '', v => { if (v) { pushUndo(); sp.forEach(p => { if (!p.hole) p.rho = +v; }); } }, 'mv_rhoP', false), '', 'Weight only (holes take the density of the part they lie in).');
   });
@@ -3664,2 +3935,4 @@ function buildSetPane(P) {
     chkRow(body, 'Shear centre', chkIn(() => S.showSC, v => { S.showSC = v; }, 'set_sc', false));
+    chkRow(body, 'Kern (core)', chkIn(() => S.showKern, v => { S.showKern = v; }, 'set_kern', false));
+    chkRow(body, 'Inertia ellipse (Culmann)', chkIn(() => S.showEllipse, v => { S.showEllipse = v; }, 'set_ell', false), 'Semi-axes r<sub>1</sub> = √(I<sub>1</sub>/A) measured along axis 2 and r<sub>2</sub> = √(I<sub>2</sub>/A) along axis 1.');
     chkRow(body, 'Dimensions on hover', chkIn(() => S.showDims, v => { S.showDims = v; }, 'set_dim', false));
@@ -3841,2 +4114,5 @@ function svgMarkup(W, H, V, opts) {
     o.push(`<g pointer-events="none"><circle cx="${fx(C[0])}" cy="${fx(C[1])}" r="7" fill="#fff" stroke="#0F172A" stroke-width="1.3"/><path d="M${fx(C[0])} ${fx(C[1] - 7)}A7 7 0 0 1 ${fx(C[0] + 7)} ${fx(C[1])}L${fx(C[0])} ${fx(C[1])}Z M${fx(C[0])} ${fx(C[1] + 7)}A7 7 0 0 1 ${fx(C[0] - 7)} ${fx(C[1])}L${fx(C[0])} ${fx(C[1])}Z" fill="#0F172A"/></g>`);
+    // Phase 2a overlays (Settings → Drawing): central ellipse of inertia, kern
+    if (S.showEllipse && R.I2 > 0) { const a = R.r2 * V.s, b2 = R.r1 * V.s, dg = -R.thp * 180 / Math.PI; o.push(`<g pointer-events="none"><ellipse cx="${fx(C[0])}" cy="${fx(C[1])}" rx="${fx(a)}" ry="${fx(b2)}" transform="rotate(${fx(dg)} ${fx(C[0])} ${fx(C[1])})" fill="none" stroke="#0E7490" stroke-width="1.5"/><text x="${fx(C[0] + a * Math.cos(R.thp) + 4)}" y="${fx(C[1] - a * Math.sin(R.thp) - 4)}" font-size="10" fill="#0E7490" stroke="#fff" stroke-width="3" paint-order="stroke">ellipse of inertia</text></g>`); }
+    if (S.showKern) { const K = ext('kern'); if (K && K.ok && K.V.length > 2) { const d = 'M' + K.V.map(v => { const q = tr(v.p); return fx(q[0]) + ' ' + fx(q[1]); }).join('L') + 'Z'; const top = K.V.reduce((m, v) => v.p[1] > m.p[1] ? v : m, K.V[0]), tq = tr(top.p); o.push(`<g pointer-events="none"><path d="${d}" fill="#BE185D" fill-opacity=".14" stroke="#BE185D" stroke-width="1.5"/><text x="${fx(tq[0] + 6)}" y="${fx(tq[1] - 5)}" font-size="10" fill="#BE185D" stroke="#fff" stroke-width="3" paint-order="stroke">kern</text></g>`); } }
     if (S.showSC && R.tors && R.tors.sc) { const P = tr(R.tors.sc); o.push(`<g pointer-events="none"><path d="M${fx(P[0] - 6)} ${fx(P[1] - 6)}l12 12m0 -12l-12 12" stroke="#7C3AED" stroke-width="2"/><text x="${fx(P[0] + 8)}" y="${fx(P[1] - 6)}" font-size="10" fill="#7C3AED" stroke="#fff" stroke-width="3" paint-order="stroke">SC</text></g>`); }
@@ -4489,3 +4765,3 @@ function wireKeys() {
    ===================================================================== */
-const OUT_TABS = [['sec', 'Section'], ['props', 'Properties'], ['calc', 'Calc detail'], ['plas', 'Plastic'], ['tors', 'Torsion'], ['q', 'Q & shear flow'], ['val', 'Validation'], ['man', 'Method']];
+const OUT_TABS = [['sec', 'Section'], ['props', 'Properties'], ['calc', 'Calc detail'], ['plas', 'Plastic'], ['tors', 'Torsion'], ['q', 'Q & shear flow'], ['stress', 'Stresses'], ['val', 'Validation'], ['man', 'Method']];
 function curTab() { const t = M.ui.outTab; return OUT_TABS.some(x => x[0] === t) ? t : 'sec'; }
@@ -4504,3 +4780,3 @@ function buildTabBar() {
 }
-const BUILDERS = () => ({ sec: buildSec, props: buildProps, calc: buildCalc, plas: buildPlas, tors: buildTors, q: buildQ, val: buildValid, man: buildManual });
+const BUILDERS = () => ({ sec: buildSec, props: buildProps, calc: buildCalc, plas: buildPlas, tors: buildTors, q: buildQ, stress: buildStress, val: buildValid, man: buildManual });
 function renderTab(light) {
@@ -4643,2 +4919,3 @@ function buildProps(pg) {
   mkSec(pg, 'pParts', 'Parts', body => body.appendChild(partsTable()));
+  buildPropsP2a(pg);
 }
@@ -4687,2 +4964,3 @@ function buildCalc(pg) {
   });
+  buildCalcP2a(pg);
 }
@@ -4882,3 +5484,3 @@ function buildValid(pg) {
     if (v.grp !== grp) { grp = v.grp; rows.push({ cls: 'gov', cells: [{ h: '<b>' + esc(grp) + '</b>', span: 7 }] }); }
-    rows.push([v.what, g6(v.tool), g6(v.ref), v.unit, isNum(v.d) ? (v.d * 100).toPrecision(3) + ' %' : '—', v.tol >= 1e-6 ? (v.tol * 100) + ' %' : (v.tol === 0 ? 'exact' : '1e-9'), { cls: v.ok ? 'ok' : 'ng', h: v.ok ? 'pass' : 'FAIL' }]);
+    rows.push([v.what, g6(v.tool), g6(v.ref), v.unit, v.abs ? '|Δ| = ' + g6(v.d) : isNum(v.d) ? (v.d * 100).toPrecision(3) + ' %' : '—', v.abs ? '|Δ| ≤ ' + v.tol : v.tol >= 1e-6 ? (v.tol * 100) + ' %' : (v.tol === 0 ? 'exact' : '1e-9'), { cls: v.ok ? 'ok' : 'ng', h: v.ok ? 'pass' : 'FAIL' }]);
   });
@@ -4922,2 +5524,10 @@ function buildManual(pg) {
   UL(['Q = first moment, about the centroidal axis, of the area on one side of a straight cut right across the section (above a horizontal cut, right of a vertical cut). q = V·Q/I for symmetric sections; with I<sub>xy</sub> ≠ 0 the general formula q = V<sub>y</sub>(I<sub>y</sub>Q<sub>x</sub> − I<sub>xy</sub>Q<sub>y</sub>)/(I<sub>x</sub>I<sub>y</sub> − I<sub>xy</sub>²). τ<sub>avg</sub> = q/b with b = material length on the cut.']);
+  H('Weight, coating area, buckling parameters, kern (Phase 2a)');
+  UL(['<b>Weight</b> per length = Σ A<sub>i</sub>·ρ<sub>i</sub> (Properties tab). Density per part (Part properties → Material; default steel 490 lb/ft³; presets aluminum 169, concrete 150, timber 35 lb/ft³ — typical values, editable). The modulus ratio n does not change the weight. Holes remove weight at the density of the solid part they lie in. Parts with "AISC tabulated" use the tabulated A.',
+    '<b>Coating (paint) area</b>: exposed perimeter = all boundary of the union of the material (closed cells and holes included; faces where parts touch within the contact tolerance excluded); outside perimeter = the outer boundary only. Area per length = perimeter × length. Round parts exact; rectangular-tube and HSS corners as the 24 chords the tool uses; rolled shapes as the plate model (no fillets).',
+    '<b>r̄<sub>o</sub>, H</b> (AISC 360-16 Eq. E4-9, E4-8 — equation numbers to be verified against the printed Specification) from the thin-wall shear centre; n/a when the shear centre is n/a. <b>r<sub>ts</sub></b> = √(√(I<sub>y</sub>C<sub>w</sub>)/S<sub>x</sub>) (Eq. F2-7) only when the section is doubly symmetric about its principal axes (detected geometrically: every polygon and circle maps onto one of the same weight under reflection about each principal axis); h<sub>o</sub> for a single rolled I-shape or three plates forming an I.',
+    '<b>Wagner coefficient β<sub>x</sub></b> = (1/I<sub>1</sub>)∫v(u² + v²)dA − 2v<sub>o</sub> about the principal axes (exact polygon and circle integrals; thin-wall shear centre), reported as positive when the larger flange is in compression (v toward the tension side, as Trahair &amp; Bradford). Not used by AISC 360; for AS 4100 / EN 1993 / SSRC methods — verify the sign convention of the method used.',
+    '<b>Kern</b>: one vertex per convex-hull edge, e = −J·n/(A·d) (no stress reversal for an axial force inside it). <b>Mohr\'s circle</b> (Properties tab) with I<sub>xy</sub> plotted upward; <b>central ellipse of inertia</b> with semi-axes r<sub>1</sub> (along axis 2) and r<sub>2</sub> (along axis 1). Kern and ellipse are drawing overlays (Settings → Drawing).']);
+  H('Stresses (Phase 2a)');
+  UL(['Stresses tab: P (tension +) at the centroid, M<sub>x</sub> (+ compresses the +y side) and M<sub>y</sub> (+ compresses the +x side) about the centroidal axes. σ = P/A − [(M<sub>x</sub>I<sub>y</sub> − M<sub>y</sub>I<sub>xy</sub>)y + (M<sub>y</sub>I<sub>x</sub> − M<sub>x</sub>I<sub>xy</sub>)x]/(I<sub>x</sub>I<sub>y</sub> − I<sub>xy</sub>²), x, y from the centroid. Transformed sections: σ in part i = n<sub>i</sub> × the transformed-section stress. Colour plot, neutral axis, maximum tension and compression (polygon vertices; circles at the tangent points of the stress gradient) and a table per part. No design check.']);
   H('Checking with AutoCAD MASSPROP (Export DXF)');
@@ -4929,3 +5539,3 @@ function buildManual(pg) {
   H('Saved data');
-  UL([`<b>Files:</b> Save file writes JSON with <code>_schema: "${SCHEMA}"</code>, <code>version: ${SCHEMA_VER}</code>; dimensions are always stored in inches. Open file refuses another schema or a newer version.`,
+  UL([`<b>Files:</b> Save file writes JSON with <code>_schema: "${SCHEMA}"</code>, <code>version: ${SCHEMA_VER}</code>; dimensions are always stored in inches. Open file refuses another schema or a newer version. Optional fields (Phase 2a, written only once used): a part's density <code>rho</code> (lb/ft³; absent = steel 490), the stress loads <code>stress: {P, Mx, My}</code> (kip, kip-in; absent = 0), and the overlay switches <code>settings.showKern</code>, <code>settings.showEllipse</code>.`,
     `<b>This browser:</b> autosave <code>${LS_AUTO}</code>, named projects <code>${LS_PROJ}</code>, selected input tab <code>${LS_INTAB}</code>, DXF export options <code>${LS_DXF}</code>. All keys start with <code>spc_</code>.`,
@@ -5143,4 +5753,4 @@ const PRINT_CSS = `
 }`;
-const PR_LABELS = { sum: 'Drawing and key properties', parts: 'Parts table', props: 'Properties', calc: 'Calc detail (parallel-axis table)', plas: 'Plastic', tors: 'Torsion', q: 'Q & shear flow', val: 'Validation', man: 'Method and assumptions' };
-const PR_DEFAULT = { sum: true, parts: true, props: true, calc: true, plas: true, tors: true, q: false, val: false, man: true };
+const PR_LABELS = { sum: 'Drawing and key properties', parts: 'Parts table', props: 'Properties', calc: 'Calc detail (parallel-axis table)', plas: 'Plastic', tors: 'Torsion', q: 'Q & shear flow', stress: 'Stresses', val: 'Validation', man: 'Method and assumptions' };
+const PR_DEFAULT = { sum: true, parts: true, props: true, calc: true, plas: true, tors: true, q: false, stress: false, val: false, man: true };
 function openPrintDialog() {
@@ -5202,2 +5812,3 @@ async function buildPrintReport(opts) {
     section('q', 'Q and shear flow', h => buildQ(h));
+    section('stress', 'Stresses', h => buildStress(h));
   }
@@ -5230,3 +5841,3 @@ function spcInit() {
 // test / automation hook (read-only use; not part of the saved data)
-window.SPCUI = { get model() { return M; }, get res() { return R; }, get sel() { return [...SEL]; }, set sel(a) { SEL = new Set(a); SELORD = a.slice(); rebuildInputs(); drawCanvas(); updateToolState(); }, flush, fullRebuild, load: d => loadModel(d), buildPrintReport, runValidation, actFlip, actRotate, actMirrorCopy, actDuplicate, actDelete, actAlign, undo, redo, paste, copySel, partById, fitView, nudge, addSimple, addShape, setNoOverlap, get noOverlap() { return NOOV; }, fixOverlap, get snapMark() { return SNAPMARK; }, focusDims, openDimEditor, get view() { return VIEW; }, w2s, s2w, get undoN() { return UNDO.length; } };
+window.SPCUI = { get model() { return M; }, get res() { return R; }, get sel() { return [...SEL]; }, set sel(a) { SEL = new Set(a); SELORD = a.slice(); rebuildInputs(); drawCanvas(); updateToolState(); }, flush, fullRebuild, load: d => loadModel(d), buildPrintReport, runValidation, actFlip, actRotate, actMirrorCopy, actDuplicate, actDelete, actAlign, undo, redo, paste, copySel, partById, fitView, nudge, addSimple, addShape, setNoOverlap, get noOverlap() { return NOOV; }, fixOverlap, get snapMark() { return SNAPMARK; }, focusDims, openDimEditor, get view() { return VIEW; }, w2s, s2w, get undoN() { return UNDO.length; }, ext, stressRes: () => (R && R.ok ? SPC.stress(R, stressIn().P, stressIn().Mx, stressIn().My) : null) };
 if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', spcInit); else spcInit();
```

#### How verified

- `node --check` of every inline script (4 scripts, 0 errors).
- **Main vs branch** (headless Chromium, KaTeX served locally), default example and all 8 templates, in **and** mm units: identical results (A … Z_2, J, C_w, shear centre, r̄o, warnings), identical text of the Section, Plastic, Torsion and Q tabs, the main text of Properties and Calc detail an exact prefix of the branch text, identical drawing, identical autosaved model. Validation main 60/60, branch 96/96 with the first 60 identical. No console errors.
- **Independent Node cross-checks** (858 checks, 0 failures; no engine formula reused): Wagner integrals ∫v(u² + v²), ∫u(u² + v²), I_1 and β on 60 random sections (1–3 random star polygons, rotation, mirror, n, some with a round bar) vs a Dunavant 7-point triangle quadrature on fan triangulations (polygons 1e-9; with circles drawn as 4000-gons 2e-5); coating perimeters of 120 random sets of 2–8 plates on a 1/4 in grid (touching, overlapping, enclosing cells) vs an exact cell-grid union with flood fill (exposed and outside, 1e-9), and the same sets rotated by a random angle (1e-7); plate with round and rectangular holes plus a separate bar, tangent bars, box cell, HSS (chords); kern of 40 random two-part sections (compression at each kern vertex gives σ ≤ 0 at every hull vertex and σ = 0 on the associated edge, 1e-9); stress resultants ∫σ dA = P, −∫σy dA = M_x, −∫σx dA = M_y on 30 random sections with n = 2 parts (1e-8 of the largest load).
- **Browser tests** (21 checks, 0 failures): density field shows 490 when absent; preset Aluminum → ρ = 169 and the field follows; weight changes by A·Δρ/144; undo removes the density; typed ρ stored; Stresses note with no load; M_x = 50 kip-ft stored as 600 kip-in with focus kept; σ = ∓M_x c/I_x on the default section; autosave holds `stress` and `rho`; print report contains Stresses and Mohr with no KaTeX error; branch round trip keeps the new fields; **main opens the branch file** without alert or console error; no KaTeX errors on Properties / Calc detail / Stresses for the default and 8 templates in in and mm with loads; mm units show kg/m, m²/m, kg/m³, kN·m, MPa.
- Earlier browser suites re-run on this branch: Phase 1 49/49, no-overlap 70/70, dimensions 35/35, live fields 47/47, DXF/extra 13/13; after merging origin/main (incl. R2 hole carry): R2 hole-carry tests 28/28 and all of the above re-run, 0 failures.
- Screenshots looked at (desktop 1500 px and 400 px): Mohr's circle (default, angle), buckling parameters, kern, weight/coating, calc blocks, section with kern and ellipse overlays (default, angle), Stresses tab (inputs and sketch, angle with the rotated neutral axis, formula, table), part density panel. 400 px: no horizontal scroll.
- Performance: the coating perimeter is computed only when Properties / Calc detail are shown; 8 touching HSS10X6X1/2: about 1.2 s (analyze itself 1.6 s); default example a few ms.

#### Open items

- P2a-O1. AISC 360-16 equation numbers E4-8 (H) and E4-9 (r̄o²) and F2-7 (r_ts) as understood — check against the printed Specification (shown with "verify").
- P2a-O2. β_x sign convention (positive with the larger flange in compression; v toward the tension side as Trahair & Bradford) and which value the engineer's design method needs (AS 4100, EN 1993 z_j, SSRC) — confirm.
- P2a-O3. Stress sign convention chosen: M_x > 0 compresses the +y side, M_y > 0 compresses the +x side, P > 0 tension. The brief's formula had M_x positive with tension at +y; confirm the preferred convention.
- P2a-O4. "Paint area in in/ft": reported as the perimeter in in (= in² of surface per in of length) and as ft²/ft. Say if another unit is wanted.
- P2a-O5. Holes are charged at the density of the part they lie in; faces within the contact tolerance (0.001 in) are treated as faying (not painted) — confirm.
- P2a-O6. Weight of rolled shapes uses the plate model (no fillets) unless "AISC tabulated" is ticked (then within about 0.2 % of the nominal weight). Should the nominal tabulated weight be used instead for rolled shapes?
- P2a-O7. r_ts is shown only for doubly symmetric sections (F2); h_o only for a single rolled I or a three-plate I. AISC F2 also covers channels (r_ts with c ≠ 1) — not included.
- P2a-O8. Opening a P2a file in the older main version and re-saving there drops `rho` and `stress` (no error). Acceptable?

## 2026-10-10 — PR: claude/spc-open-items (PR #94: https://github.com/mlococo88/All-Structural/pull/94)

Engineer's instruction (2026-10-10): "fix all pending items with your recommended fix". This entry covers the false closed cells at face-contact junctions (a **calculation change**, O1 below), R2-O1, X-O3, P2a-O6 and the decisions on every other open item.

### O1. Torsion: no false closed cells at face-contact junctions; order-independent face-contact merge   [CALCULATION CHANGE — torsion model (J, C<sub>w</sub>, shear centre and everything that uses them); no other result, key or file format changed]

**Problem (engineer's report, model `built-up I`: web PL 18 × 1/2 turned 90°, 4 × L6X6X1/2 with the heels against the web and the flange plates, 2 × PL 12-1/2 × 1/2).**
- The Torsion tab showed 3 "closed cells" of A<sub>m</sub> = 0.0625 in² (0.25 × 0.25) at the heel / web / flange-plate junctions; cell 3 had only 2 walls with thickness (the other 2 were rigid links). The section is open: these loops lie entirely inside solid material (heel + web + plate) and enclose no void.
- Because cells were "found", C<sub>w</sub>, the shear centre, x<sub>o</sub>, y<sub>o</sub>, r̄<sub>o</sub>, H, r<sub>ts</sub> and β<sub>x</sub> were all "n/a"; J had a spurious Bredt term of 0.0784 in⁴.
- Cause 1: face contacts were merged **pairwise, one after the other**. Each merge put the overlap on the combined mid-plane and left the rest of each plate on its own line, joined by rigid links. The order of the parts decided the result: the symmetric section gave an unsymmetric centre-line model (L1+PL2 b = 6.0 vs L2+PL2 b = 6.25; a 0.25 in "Web PL+L1" element on one side only; "L4+L3+Web PL" vs "L2+Web PL+L1").
- Cause 2: the two legs of an angle end up on two different combined lines (vertical leg in the web stack, horizontal leg in the flange stack). Their junction plus the plate-only piece between the heels and the web extension form small closed loops.
- Effect on results: J slightly high (+0.078 in⁴ here); C<sub>w</sub>, shear centre and the AISC E4/F2 parameters not available for an open section. Not conservative or unconservative in itself; the missing C<sub>w</sub> forced a hand calculation.

**Governing basis:** thin-walled open-section theory (St. Venant J = Σbt³/3; Vlasov sectorial coordinates for C<sub>w</sub> and the shear centre), AISC Design Guide 9, *Torsional Analysis of Structural Steel Members* (Seaburg & Carter, 1997), §3 and App. C; closed cells (Bredt–Batho) only where the centre line encloses a void. No AISC 360-16 provision, load or resistance factor is involved. The thin-wall results keep their "thin-wall — verify" flag.

**Fix (as recommended):**
1. **Stacks and thickness zones (order-independent).** All face-contact pairs are found first among the original elements (same test as before: parallel within 0.0087 rad, offset ≤ (t<sub>1</sub> + t<sub>2</sub>)/2 + tol, overlap > tol, rectangles touching). Connected pairs form a *stack*. Along each stack the element ends are breakpoints (merged within the contact tolerance). In each zone between breakpoints, the plates present are grouped into runs that touch each other; each run becomes one element with t = Σt on the combined mid-plane Σt·w/Σt. A plate that continues into the next zone on a different line is joined by a rigid link (as before). Ends of other elements lying on a stacked plate's centre line are re-attached as before (extended along their own direction, or linked if parallel).
2. **Re-joining a split part.** Two elements in different stacks that share a part (e.g. the two legs of one angle) may now connect at the intersection of their centre lines, by the existing junction rule (before, elements of the same part were never joined there).
3. **Junction loops are not cells.** After the graph is built (only for a piece that has face contacts): elements running along each other are split at the shared nodes (thicker kept); then every face of the centre-line graph that does **not** contain a void of the material is a junction loop. A void = an inner boundary loop of the union of the piece's parts (holes ignored, as in torsion), found by the existing coating-perimeter routine; a point just inside each void is tested against the face polygon. The nodes of a junction loop are merged into one node at the (least-squares) intersection of the centre lines of the elements that leave the junction; the elements inside the loop are dropped (they lie inside the junction material; their bt³/3 was not counted before either, as cell walls). Guard: a loop larger than 2 × the thickest element meeting there (+2·tol) is left as it is.
4. Real cells (4-plate box, HSS, boxed channels, built-up boxes, a box with angles in its corners) enclose a void and are detected exactly as before.
5. **Pieces without face contact: the code path is unchanged** (steps 1 and 3 do nothing; the step-2 test is unchanged because `stk` is undefined), so their results are bit-identical.

**Displayed text:** Torsion tab note on face contacts ("…combined, over each length where the same plates overlap, into one element of thickness Σt…") and a new note listing the junctions; Method → Torsion "Connections" and "J, closed cells" bullets.

#### Before / after — engineer's model (file `engineer_model.json`, in)

A = 44.5 in², I<sub>x</sub> = 2,623.21 in⁴, I<sub>y</sub> = 328.677 in⁴, S<sub>x</sub> = 276.127 in³ (unchanged).

| Output | Before (main) | After |
|---|---|---|
| Closed cells | 3 × A<sub>m</sub> 0.0625 in² | none (2 junctions at (0, ±9)) |
| J | 22.0784 in⁴ (Bredt 0.0784 + open 22.0000) | **22.0833 in⁴** (open only) |
| C<sub>w</sub> | n/a | **26,367.19 in⁶** |
| Shear centre (x<sub>o</sub>, y<sub>o</sub>) from the centroid | n/a | **(0, 0)** |
| r̄<sub>o</sub> (E4-9) | n/a | 8.1446 in (r̄<sub>o</sub>² = 66.3345 in²) |
| H (E4-8) | n/a | 1.000 |
| r<sub>ts</sub> (F2-7) | n/a | 3.2652 in |
| β<sub>x</sub> | n/a | 0 (3.6e-16) |
| h<sub>o</sub> | n/a (not a single rolled I / 3-plate I) | n/a (unchanged rule) |

**Centre-line model after the fix** (symmetric): web on x = 0 from y = −9 to +9: t = 1.5 (web + 2 angle legs) over 6.0 in at each end (5.75 + 0.25 extension to the junction), t = 0.5 over the middle 6.0 in; flanges on y = ±9 (mid-plane of plate t = 0.5 at ±9.25 and angle leg t = 0.5 at ±8.75), t = 1.0, from the junction at x = 0 to x = ±6.25. Junction nodes (0, ±9).

**Hand check (thin-wall theory, DG9):**
- J = Σbt³/3 = [2 × 6 × 1.5³ + 6 × 0.5³ + 4 × 6.25 × 1.0³]/3 = [40.5 + 0.75 + 25.0]/3 = 66.25/3 = **22.0833 in⁴**.
- C<sub>w</sub>: pole at the centroid (on the web line), so ω = 0 along the web; on a flange ω = (h<sub>o</sub>/2)·x with h<sub>o</sub> = 18 (between flange centre lines y = ±9); ∫ω t ds = 0 by symmetry. C<sub>w</sub> = 4 ∫₀^6.25 (9x)² (1.0) dx = 4 × 81 × 6.25³/3 = 108 × 244.1406 = **26,367.19 in⁶** = (h<sub>o</sub>²/2)·I<sub>f</sub> with I<sub>f</sub> = 2 × 1.0 × 6.25³/3 = 162.76 in⁴. (The coordinator's estimate I<sub>y</sub>h<sub>o</sub>²/4 = 328.68 × 324/4 = 26,623 includes the web and the plates' own t³ terms; if the plate-only 0.5 in strip under the web, |x| < 0.25, were kept at t = 0.5 instead of 1.0, C<sub>w</sub> = 26,367 − 4 × 81 × 0.5 × 0.25³/3 = 26,366.5: negligible.)
- Shear centre: doubly symmetric → at the centroid, x<sub>o</sub> = y<sub>o</sub> = 0.
- r̄<sub>o</sub>² = 0 + (2,623.208 + 328.677)/44.5 = 66.3345 in², r̄<sub>o</sub> = 8.1446 in; H = 1 − 0/66.33 = 1.
- r<sub>ts</sub> = √(√(I<sub>y</sub>C<sub>w</sub>)/S<sub>x</sub>) = √(√(328.677 × 26,367.19)/276.127) = √(2,943.86/276.127) = √10.6612 = **3.2652 in**.
- The tool gives exactly these values (J 22.083333, C<sub>w</sub> 26,367.1875). Same result for the model rotated 30°/45°/90°/180°, mirrored, translated or with the part order reversed (J, C<sub>w</sub> to 1e-15, shear centre at the centroid to 1e-14).

**Other check cases (new Validation group 17, all pass):**
- Engineer's model: no closed cell; x<sub>o</sub> = y<sub>o</sub> = 0; C<sub>w</sub> = (h<sub>o</sub>²/2)·2·t·b³/3 = 26,367.19; J = 22.0833.
- 4-plate box of case 4 + a 10 × 1/2 cover plate on the top flange (face contact): still one closed cell.
- 4-plate box (12 × 3/4 flanges, 16 × 1/2 webs, 10 out-to-out) with L3X3X3/8 in all four inside corners: exactly one closed cell (the void); the four corner loops are junctions (main found 5 cells: J 1,269.48 → 1,299.16 in⁴).
- W14X90 from three plates (case 2, no face contact): C<sub>w</sub> = 15,929 in⁶, bit-identical to main. Same three plates + 14.5 × 1 cover plates (face contact): J 48.7411 in⁴, C<sub>w</sub> 44,356.1 in⁶ = hand values (case 9 formula), as before; with 10 × 1 cover plates (narrower than the flange): J 34.8142, C<sub>w</sub> 28,014.39, unchanged from main (round-off only).

#### Every template / validation case whose torsion results change

- Engine-level comparison main vs branch, 5,247 models: every single rolled shape (1,660), every template with every applicable shape and arrangement (2L gaps 0/3/8/3/4 both orientations, star, double channel gaps 0/0.5 back-to-back/toe-to-toe, boxed channels toes in/out, laced 2C/4L, cover-plated W/M/S/HP with equal, wider and narrower plates, 4-plate boxes, plate girders), the engineer's model and 400 random plate assemblies (+ rotated copies).
  - **Every model without face contact is bit-identical** (J, C<sub>w</sub>, shear centre, r̄<sub>o</sub>², cells, every other number): 3,621 of the 5,247 models are bit-identical, and none of the 1,626 that differ is free of face contact.
  - **Templates with face contact** (2L gap 0, star gap 0, double channels gap 0, boxed channels, laced 4L, cover-plated shapes; 1,161 models): round-off only — largest relative change in J 6.5e-16, C<sub>w</sub> 6.7e-15, shear-centre shift 1.1e-14 in (element order changed). No change in cell count.
  - **Validation tab**: the 96 existing checks give the same results (case 4 box, case 9 cover plates: identical to 1e-15); 7 new checks (group 17); 103/103 pass.
  - **Changed beyond round-off**: the engineer's model (above) and 9 random assemblies (5 shapes, some rotated), each of which had 1 false cell on main (no enclosed void): the cell disappears, J rises by 1.6–5.9 % (the 4A<sub>m</sub>²/∮ds/t term of a tiny loop replaced by the open terms) and C<sub>w</sub> / shear centre become available. 66 more random assemblies with **overlapping** parts (invalid input, flagged in "Check the model") change too; 55 of them lose a false cell (no void), the rest change J by up to 43 % because overlapping plates were merged differently. On main, 3 of the 9 valid ones gave different J for the same section rotated (rotation dependence); now identical.
- Robustness run (branch only): 435 random built-ups (web + 4 angles with flange plates of any width and optional cover plate, boxes with angles in some corners, rolled shapes with cover plates of any width), each also rotated 90°/33°/−120°, mirrored and with the part order reversed: number of cells = number of enclosed voids in every case, J and C<sub>w</sub> invariant to 1e-9, shear centre transforms with the section, C<sub>w</sub> available for every open one (673 junctions merged). On main the same run gives 261 failures (112 open sections with C<sub>w</sub> n/a).

#### Known limitation (unchanged, noted)

- HSS10X6X1/2 with a plate on top (face contact on a closed tube with rounded corners): J n/a "elements … cross without a connection" on main and on the branch — the plate's line meets the tube's corner chords. Not changed here (pre-existing; see open item O1-O1).

#### Where (anchors) — exact code

1. `thinWall`, anchor `    // 1) parallel face contacts`. **Before** (whole block up to `    // 2) other contacts`):
```js
    // 1) parallel face contacts → one combined element (t1 + t2) over the overlap
    let merged = true, guard = 0; C.merges = [];
    while (merged && guard++ < 500) {
      merged = false;
      outer: for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) {
        const a = E[i], b = E[j]; if (a.link || b.link || !allowed(a, b)) continue;
        const da = sub(a.q, a.p), La = len(da), db = sub(b.q, b.p), Lb = len(db); if (La === 0 || Lb === 0) continue;
        const u = [da[0] / La, da[1] / La], v = [db[0] / Lb, db[1] / Lb];
        if (Math.abs(crs(u, v)) > 0.0087) continue;
        const nrm = [-u[1], u[0]], off2 = dot(sub(b.p, a.p), nrm);
        if (Math.abs(off2) > (a.t + b.t) / 2 + ltol) continue;
        const s1 = dot(sub(b.p, a.p), u), s2 = dot(sub(b.q, a.p), u), s0 = Math.max(0, Math.min(s1, s2)), se = Math.min(La, Math.max(s1, s2));
        if (se - s0 <= ltol) continue;
        const ra = rectOf(a), rb = rectOf(b); if (polyDist(ra, rb) > ltol) continue;
        // combined element
        const offc = (b.t * off2) / (a.t + b.t), t = a.t + b.t;
        const P0 = add(add(a.p, mul(u, s0)), mul(nrm, offc)), P1 = add(add(a.p, mul(u, se)), mul(nrm, offc));
        const comb = { p: P0, q: P1, t, parts: [...new Set([...a.parts, ...b.parts])], link: false, src: a.src + '+' + b.src, merged: true };
        C.merges.push({ a: a.src, b: b.src, L: se - s0, t1: a.t, t2: b.t });
        const pieces = [];
        const pieceOf = (e, uu, base) => { // parts of e outside [s0, se] (measured along u from a.p)
          const sp = dot(sub(e.p, a.p), u), sq = dot(sub(e.q, a.p), u), lo = Math.min(sp, sq), hi = Math.max(sp, sq), lp = sp <= sq ? e.p : e.q, hp = sp <= sq ? e.q : e.p;
          const ptAt = s => add(lp, mul(sub(hp, lp), (s - lo) / (hi - lo)));
          if (s0 - lo > ltol) pieces.push({ p: lp, q: ptAt(s0), t: e.t, parts: e.parts, link: false, src: e.src });
          if (hi - se > ltol) pieces.push({ p: ptAt(se), q: hp, t: e.t, parts: e.parts, link: false, src: e.src });
        };
        pieceOf(a); pieceOf(b);
        const rest = E.filter((_, k) => k !== i && k !== j).concat(pieces);
        // re-attach every element end that lies on line a or line b inside the overlap to the combined line:
        // a non-parallel element (e.g. a web) is extended or shortened along its own direction (centre-line model);
        // a collinear piece gets a rigid link (t = 0) across to the combined line
        const links = [], endsSeen = [], rest2 = [];
        const onOld = w => Math.abs(w) < ltol || Math.abs(w - off2) < ltol;
        rest.forEach(e0 => {
          const e = Object.assign({}, e0);
          ['p', 'q'].forEach(k => {
            const P = e[k], s = dot(sub(P, a.p), u), w = dot(sub(P, a.p), nrm);
            if (s < s0 - ltol || s > se + ltol || !onOld(w) || Math.abs(w - offc) < 1e-12) return;
            const Q = add(add(a.p, mul(u, Math.max(s0, Math.min(se, s)))), mul(nrm, offc));
            const other = e[k === 'p' ? 'q' : 'p'], de = sub(other, P), Le = len(de);
            const par = Le === 0 || Math.abs(dot(de, nrm)) < 0.0087 * Le;
            if (par) { if (!endsSeen.some(x => len(sub(x, P)) < 1e-9)) { endsSeen.push(P); links.push({ p: P, q: Q, t: 0, parts: e.parts, link: true, src: 'link' }); } }
            else { const lam = (offc - w) / dot(de, nrm); e[k] = add(P, mul(de, lam)); }
          });
          if (len(sub(e.q, e.p)) > 1e-12) rest2.push(e);
        });
        E = rest2.concat([comb], links); merged = true; break outer;
      }
    }
```
   **After:**
```js
    // 1) parallel face contacts → stacks of plates in face contact. Each stack becomes one combined element per thickness
    //    zone (t = Σt of the plates present in that zone, on their combined mid-plane Σt·w/Σt); zones at different offsets are
    //    joined by rigid links. All stacks are built at once from the original elements, so the model does not depend on
    //    the order of the parts (a symmetric section gives a symmetric model). Engineer's decision 2026-10-10.
    C.merges = [];
    {
      const N0 = E.length, fu = E.map((_, i) => i), ff = i => fu[i] === i ? i : (fu[i] = ff(fu[i]));
      let anyFC = false;
      for (let i = 0; i < N0; i++) for (let j = i + 1; j < N0; j++) {
        const a = E[i], b = E[j]; if (!allowed(a, b)) continue;
        const da = sub(a.q, a.p), La = len(da), db = sub(b.q, b.p), Lb = len(db); if (La === 0 || Lb === 0) continue;
        const u = [da[0] / La, da[1] / La], v = [db[0] / Lb, db[1] / Lb];
        if (Math.abs(crs(u, v)) > 0.0087) continue;
        const nrm = [-u[1], u[0]], off2 = dot(sub(b.p, a.p), nrm);
        if (Math.abs(off2) > (a.t + b.t) / 2 + ltol) continue;
        const s1 = dot(sub(b.p, a.p), u), s2 = dot(sub(b.q, a.p), u), s0 = Math.max(0, Math.min(s1, s2)), se = Math.min(La, Math.max(s1, s2));
        if (se - s0 <= ltol) continue;
        if (polyDist(rectOf(a), rectOf(b)) > ltol) continue;
        fu[ff(i)] = ff(j); anyFC = true;
      }
      if (anyFC) {
        const grp = new Map(); E.forEach((e, i) => { const r = ff(i); if (!grp.has(r)) grp.set(r, []); grp.get(r).push(i); });
        const stacks = [...grp.values()].filter(g => g.length > 1), inStack = new Array(N0).fill(false);
        stacks.forEach(g => g.forEach(i => { inStack[i] = true; }));
        const pOrd = {}; gp.forEach((q, i) => { pOrd[q.pt.id] = i; });
        const lbls = ids => [...new Set(ids)].sort((x, y) => pOrd[x] - pOrd[y]).map(id => gp[pOrd[id]].pt.lbl);
        const ST = stacks.map(g => {
          let r = g[0]; g.forEach(i => { if (len(sub(E[i].q, E[i].p)) > len(sub(E[r].q, E[r].p)) + 1e-12) r = i; });
          const d = sub(E[r].q, E[r].p), L = len(d); let u = [d[0] / L, d[1] / L]; if (u[0] < -1e-12 || (Math.abs(u[0]) <= 1e-12 && u[1] < 0)) u = [-u[0], -u[1]];
          const o = E[r].p, nrm = [-u[1], u[0]], S = P => dot(sub(P, o), u), Wn = P => dot(sub(P, o), nrm), at = (s, w) => add(add(o, mul(u, s)), mul(nrm, w));
          const mem = g.map(i => { const e = E[i], a = S(e.p), b = S(e.q); return { i, e, lo: Math.min(a, b), hi: Math.max(a, b), w: (Wn(e.p) + Wn(e.q)) / 2, t: e.t }; });
          // zone breakpoints = element ends along the stack, merged within the contact tolerance
          const raw = []; mem.forEach(m => raw.push(m.lo, m.hi)); raw.sort((x, y) => x - y);
          const bp = []; let cl = [];
          raw.forEach(v => { if (cl.length && v - cl[0] > ltol) { bp.push(cl.reduce((s, x) => s + x, 0) / cl.length); cl = []; } cl.push(v); });
          bp.push(cl.reduce((s, x) => s + x, 0) / cl.length);
          const nearK = v => { let k = 0; bp.forEach((x, j) => { if (Math.abs(x - v) < Math.abs(bp[k] - v)) k = j; }); return k; };
          mem.forEach(m => { m.k0 = nearK(m.lo); m.k1 = nearK(m.hi); });
          // zone k: the plates present between breakpoints k and k + 1, grouped into runs that are in face contact
          // (plates present in a zone but not touching each other there stay separate elements)
          const zones = [];
          for (let k = 0; k + 1 < bp.length; k++) {
            const cov = mem.filter(m => m.k0 <= k && m.k1 >= k + 1).sort((x, y) => x.w - y.w), gs = [];
            cov.forEach(m => { const g = gs[gs.length - 1], l = g && g[g.length - 1]; if (l && m.w - l.w <= (m.t + l.t) / 2 + ltol) g.push(m); else gs.push([m]); });
            zones.push(gs.map(g => {
              const t = g.reduce((s, m) => s + m.t, 0), w = g.reduce((s, m) => s + m.t * m.w, 0) / t, parts = [...new Set(g.reduce((s, m) => s.concat(m.e.parts), []))];
              return { s0: bp[k], s1: bp[k + 1], t, w, cov: g, parts, src: lbls(parts).join('+') };
            }));
          }
          return { u, o, nrm, S, Wn, at, mem, zones };
        });
        const newE = [];
        ST.forEach((st, si) => st.zones.forEach((zk, k) => zk.forEach(z => {
          newE.push({ p: st.at(z.s0, z.w), q: st.at(z.s1, z.w), t: z.t, parts: z.parts, link: false, src: z.src, merged: z.cov.length > 1, stk: si });
          if (z.cov.length > 1) { const nm = lbls(z.parts); C.merges.push({ a: nm[0], b: nm.slice(1).join(' + '), L: z.s1 - z.s0, t: z.t }); }
          // continuity into the next zone: a rigid link where a plate continues on a different combined line
          (st.zones[k + 1] || []).forEach(nx => { if (nx.cov.some(m => z.cov.includes(m)) && Math.abs(nx.w - z.w) > 1e-12) newE.push({ p: st.at(z.s1, z.w), q: st.at(z.s1, nx.w), t: 0, parts: [...new Set(z.parts.concat(nx.parts))], link: true, src: 'link', stk: si }); });
        })));
        // re-attach every end of an element outside the stacks that lies on the centre line of a stacked plate: a
        // non-parallel element (e.g. a web) is extended or shortened along its own direction to the zone's combined line;
        // a parallel one gets a rigid link (t = 0) across to it
        const links = [], endsSeen = [], rest = [];
        E.forEach((e0, i) => {
          if (inStack[i]) return;
          const e = Object.assign({}, e0);
          ['p', 'q'].forEach(k => {
            const P = e[k];
            for (const st of ST) {
              const s = st.S(P), w = st.Wn(P), m = st.mem.find(m => Math.abs(w - m.w) < ltol && s >= m.lo - ltol && s <= m.hi + ltol); if (!m) continue;
              const zs = [].concat(...st.zones).filter(z => z.cov.includes(m)); if (!zs.length) break;
              const dz = z => Math.max(0, z.s0 - s, s - z.s1); let z = zs[0]; zs.forEach(y => { if (dz(y) < dz(z)) z = y; });
              if (Math.abs(w - z.w) < 1e-12) break;
              const Q = st.at(Math.max(z.s0, Math.min(z.s1, s)), z.w), other = e[k === 'p' ? 'q' : 'p'], de = sub(other, P), Le = len(de);
              const par = Le === 0 || Math.abs(dot(de, st.nrm)) < 0.0087 * Le;
              if (par) { if (!endsSeen.some(x => len(sub(x, P)) < 1e-9)) { endsSeen.push(P); links.push({ p: P, q: Q, t: 0, parts: e.parts, link: true, src: 'link' }); } }
              else { const lam = (z.w - w) / dot(de, st.nrm); e[k] = add(P, mul(de, lam)); }
              break;
            }
          });
          if (len(sub(e.q, e.p)) > 1e-12) rest.push(e);
        });
        E = rest.concat(newE, links);
      }
    }
```
2. `thinWall`, anchor `    // 2) other contacts`. Before:
```js
    // 2) other contacts: junction at the intersection of the centre lines (extend or split), else a rigid link
    const splits = E.map(() => []), extra = [];
    for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) {
      const a = E[i], b = E[j]; if (a.link || b.link || !allowed(a, b)) continue;
```
   After:
```js
    // 2) other contacts: junction at the intersection of the centre lines (extend or split), else a rigid link.
    //    A part whose elements went into different stacks (e.g. the two legs of an angle, one against a web, one against a
    //    flange plate) is re-joined here: elements of different stacks that share a part may connect.
    const joinable = (a, b) => (a.stk !== undefined || b.stk !== undefined) && a.stk !== b.stk && a.parts.some(x => b.parts.includes(x));
    const splits = E.map(() => []), extra = [];
    for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) {
      const a = E[i], b = E[j]; if (a.link || b.link || !(allowed(a, b) || joinable(a, b))) continue;
```
3. `thinWall`, new block inserted immediately before `    // components` (after the crossing check):
```js
    // 3b) face-contact junctions: a centre-line loop that encloses no void lies inside the combined material of a junction
    //     (e.g. angle heels against a web and a flange plate) and is not a closed cell. Its nodes are merged into one junction
    //     node at the least-squares intersection of the centre lines of the elements that leave the junction; the elements
    //     inside the junction are dropped. A real cell (box, tube, boxed channels) encloses a void and is kept. Only for
    //     pieces with plates in face contact (the model of every other piece is unchanged). Engineer's decision 2026-10-10.
    C.junctions = [];
    if (C.merges.length) {
      // an extension that runs along another element (collinear overlap): split every element at the nodes lying on it,
      // then keep one element per pair of nodes (the thicker), as above
      for (let pass = 0; pass < 20; pass++) {
        let any = false;
        for (let k = 0; k < edges.length && !any; k++) {
          const e = edges[k], P = nodes[e.a], Q = nodes[e.b];
          for (let v = 0; v < nodes.length; v++) {
            if (v === e.a || v === e.b || ptSegDist(nodes[v], P, Q) > ntol || len(sub(nodes[v], P)) <= ntol || len(sub(nodes[v], Q)) <= ntol) continue;
            edges[k] = Object.assign({}, e, { b: v, L: len(sub(nodes[v], P)) }); edges.push(Object.assign({}, e, { a: v, L: len(sub(Q, nodes[v])) })); any = true; break;
          }
        }
        if (!any) break;
      }
      { const keep = [], at = new Map(); edges.forEach(e => { const key = Math.min(e.a, e.b) + '-' + Math.max(e.a, e.b); if (!at.has(key)) { at.set(key, keep.length); keep.push(e); } else { const o = keep[at.get(key)]; if (o.link && !e.link) keep[at.get(key)] = e; else if (!o.link && !e.link && e.t > o.t) keep[at.get(key)] = e; } }); edges.length = 0; keep.forEach(e => edges.push(e)); }
      // voids enclosed by the material of this piece (inner boundary loops of the union of its parts; holes ignored)
      const CO = coating({ parts: gp }, ltol), VP = CO.voidPts || [];
      const faceList = () => {
        const ho = nodes.map(() => []);
        edges.forEach((e, k) => { ho[e.a].push({ k, to: e.b }); ho[e.b].push({ k, to: e.a }); });
        ho.forEach((L, v) => { L.forEach(h => { h.ang = Math.atan2(nodes[h.to][1] - nodes[v][1], nodes[h.to][0] - nodes[v][0]); }); L.sort((x, y) => x.ang - y.ang); });
        const seen = new Set(), F = [];
        nodes.forEach((_, v0) => ho[v0].forEach(h0 => {
          if (seen.has(v0 + ':' + h0.k + ':' + h0.to)) return;
          const f = { vs: [], ks: [], A: 0 }; let v = v0, h = h0, g = 0;
          while (!seen.has(v + ':' + h.k + ':' + h.to) && g++ < 100000) {
            seen.add(v + ':' + h.k + ':' + h.to); f.vs.push(v); f.ks.push(h.k);
            f.A += (nodes[v][0] * nodes[h.to][1] - nodes[h.to][0] * nodes[v][1]) / 2;
            const L = ho[h.to], idx = L.findIndex(x => x.k === h.k && x.to === v); const nx = L[(idx - 1 + L.length) % L.length]; v = h.to; h = nx;
          }
          F.push(f);
        }));
        return F;
      };
      // the face boundary walked once (spikes along dangling elements removed)
      const loopOf = f => {
        let P = f.vs.slice(), ch = true;
        while (ch && P.length > 3) { ch = false; for (let i = 0; i < P.length; i++) { const a = P[(i - 1 + P.length) % P.length], c = P[(i + 1) % P.length]; if (a === c) { P.splice(i, 1); P.splice(i < P.length ? i : 0, 1); ch = true; break; } } }
        return P.length >= 3 ? P : null;
      };
      for (let it = 0; it < 20; it++) {
        let b = [Infinity, Infinity, -Infinity, -Infinity]; nodes.forEach(p => { b = [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])]; });
        const bA = Math.max((b[2] - b[0]) * (b[3] - b[1]), 1e-12);
        const solid = [];
        if (CO.ok) faceList().forEach(f => { if (!(f.A > 1e-7 * bA)) return; const L = loopOf(f); if (!L) return; const P = L.map(v => nodes[v]); if (!VP.some(p => ptInPoly(p, P))) solid.push({ vs: L }); });
        if (!solid.length) break;
        // clusters of nodes of solid faces (faces sharing a node form one junction)
        const ju = nodes.map((_, i) => i), jf = i => ju[i] === i ? i : (ju[i] = jf(ju[i]));
        solid.forEach(f => f.vs.forEach(v => { ju[jf(v)] = jf(f.vs[0]); }));
        const inJ = new Set(); solid.forEach(f => f.vs.forEach(v => inJ.add(v)));
        const cl = new Map(); [...inJ].forEach(v => { const r = jf(v); if (!cl.has(r)) cl.set(r, []); cl.get(r).push(v); });
        const map = nodes.map((_, i) => i);
        let done = 0;
        cl.forEach(vs => {
          const set = new Set(vs), outE = edges.filter(e => set.has(e.a) !== set.has(e.b));
          if (!outE.length) return;
          const c = [vs.reduce((s, v) => s + nodes[v][0], 0) / vs.length, vs.reduce((s, v) => s + nodes[v][1], 0) / vs.length];
          let a11 = 0, a12 = 0, a22 = 0, b1 = 0, b2 = 0, n0 = null, o0 = 0, nl = 0;
          outE.forEach(e => { if (e.link) return; const P = nodes[e.a], Q = nodes[e.b], d = sub(Q, P), L = len(d); if (!(L > 0)) return; const n = [-d[1] / L, d[0] / L], na = dot(n, P); a11 += n[0] * n[0]; a12 += n[0] * n[1]; a22 += n[1] * n[1]; b1 += n[0] * na; b2 += n[1] * na; if (!n0) n0 = n; o0 += Math.sign(dot(n, n0)) * na; nl++; });
          const det = a11 * a22 - a12 * a12;
          // intersection of the lines (least squares); all lines parallel: the centroid of the loop nodes moved onto their mean line
          let p = det > 1e-6 * (a11 + a22) * (a11 + a22) ? [(b1 * a22 - b2 * a12) / det, (a11 * b2 - a12 * b1) / det] : (n0 ? sub(c, mul(n0, dot(n0, c) - o0 / nl)) : c);
          let diam = 0; vs.forEach(v => vs.forEach(w => { diam = Math.max(diam, len(sub(nodes[v], nodes[w]))); }));
          // a junction is no larger than the plates meeting there: a larger solid loop is left as it is
          const tMax = edges.filter(e => !e.link && (set.has(e.a) || set.has(e.b))).reduce((s, e) => Math.max(s, e.t), 0);
          if (!(diam <= 2 * tMax + 2 * ltol)) return;
          if (!nl || !(len(sub(p, c)) <= diam + 1e-9)) p = c;
          const r = vs[0]; nodes[r] = p; vs.forEach(v => { map[v] = r; });
          C.junctions.push({ at: p.slice(), size: diam, loops: solid.filter(f => set.has(f.vs[0])).length, srcs: [...new Set(edges.filter(e => set.has(e.a) || set.has(e.b)).filter(e => !e.link).map(e => e.src))] });
          done++;
        });
        if (!done) break;
        edges.forEach(e => { e.a = map[e.a]; e.b = map[e.b]; });
        for (let k = edges.length - 1; k >= 0; k--) if (edges[k].a === edges[k].b) edges.splice(k, 1);
        edges.forEach(e => { e.L = len(sub(nodes[e.b], nodes[e.a])); });
        // as above: duplicate edges, link chains that lead nowhere, unused nodes
        { const keep = [], at = new Map(); edges.forEach(e => { const key = Math.min(e.a, e.b) + '-' + Math.max(e.a, e.b); if (!at.has(key)) { at.set(key, keep.length); keep.push(e); } else { const o = keep[at.get(key)]; if (o.link && !e.link) keep[at.get(key)] = e; else if (!o.link && !e.link && e.t > o.t) keep[at.get(key)] = e; } }); edges.length = 0; keep.forEach(e => edges.push(e)); }
        for (let pass = 0; pass < 50; pass++) {
          const deg = nodes.map(() => 0); edges.forEach(e => { deg[e.a]++; deg[e.b]++; });
          const before = edges.length;
          for (let k = edges.length - 1; k >= 0; k--) { const e = edges[k]; if (e.link && (deg[e.a] === 1 || deg[e.b] === 1)) edges.splice(k, 1); }
          if (edges.length === before) break;
        }
        { const usedN = new Set(); edges.forEach(e => { usedN.add(e.a); usedN.add(e.b); }); const mp = {}, nn = []; nodes.forEach((p, i) => { if (usedN.has(i)) { mp[i] = nn.length; nn.push(p); } }); edges.forEach(e => { e.a = mp[e.a]; e.b = mp[e.b]; }); nodes.length = 0; nn.forEach(p => nodes.push(p)); }
      }
    }
```
4. `coating` (P2a), two lines changed so that it also returns a point inside each void (`voidPts`; no existing output changes):
```js
// before
    let outside = 0, inner = 0, nOut = 0, nIn = 0, ok = true;
    full.forEach(pc => { if (pc.ccw) { outside += pc.L; nOut++; } else { inner += pc.L; nIn++; } });
…
      if (A2 > 0) { outside += Ls; nOut++; } else { inner += Ls; nIn++; }
    }
    return { exposed, outside: ok ? outside : null, inner: ok ? inner : null, nOut, nIn, ok, pieces: pieces.length, eps };
// after
    let outside = 0, inner = 0, nOut = 0, nIn = 0, ok = true;
    // a point just inside the void next to a piece (material is on its left), one per inner loop: used by the torsion model
    // to tell a real closed cell (it encloses a void) from a centre-line loop inside solid material
    const voidPts = [], voidPt = pc => { if (pc.k === 'L') { const nl = [-(pc.b[1] - pc.a[1]) / pc.L, (pc.b[0] - pc.a[0]) / pc.L]; return sub(mul(add(pc.a, pc.b), 0.5), mul(nl, eps)); } const am = (pc.a0 + pc.a1) / 2; return add(pc.c, mul([Math.cos(am), Math.sin(am)], pc.ccw ? pc.r + eps : Math.max(pc.r - eps, pc.r / 2))); };
…
      if (A2 > 0) { outside += Ls; nOut++; } else { inner += Ls; nIn++; voidPts.push(voidPt(rest[i0])); }
    }
    return { exposed, outside: ok ? outside : null, inner: ok ? inner : null, nOut, nIn, ok, pieces: pieces.length, eps, voidPts };
```
5. `buildTors`, anchor `if (C.merges && C.merges.length)`. Before:
```js
        if (C.merges && C.merges.length) body.appendChild(el('div', 'note', 'Plates in face contact are combined over their overlap into one element of thickness t₁ + t₂ (continuous connection along both edges assumed): ' + esc([...new Set(C.merges.map(m => m.a + ' + ' + m.b))].join('; ')) + '.'));
```
   After:
```js
        if (C.merges && C.merges.length) body.appendChild(el('div', 'note', 'Plates in face contact are combined, over each length where the same plates overlap, into one element of thickness Σt on their combined mid-plane (continuous connection along both edges assumed): ' + esc([...new Set(C.merges.map(m => m.a + ' + ' + m.b))].join('; ')) + '.'));
        if (C.junctions && C.junctions.length) body.appendChild(el('div', 'note', 'Face-contact junction' + (C.junctions.length > 1 ? 's' : '') + ' at ' + esc(C.junctions.map(j => '(' + nf(j.at[0], 'L') + ', ' + nf(j.at[1], 'L') + ')').join(', ')) + ' ' + esc(un('L')) + ': the centre lines of the combined plates form small loop(s) that enclose no void, only the solid material of the junction. These are not closed cells: the loop is merged into one junction node at the intersection of the centre lines of the elements that meet there.'));
```
6. `buildManual` → Torsion: "Connections" — "…are combined over the overlap into one element of thickness t<sub>1</sub> + t<sub>2</sub> on their combined mid-plane — this assumes a continuous connection along both edges. Other contacts get a rigid link." → "…(e.g. a cover plate on a flange, angle legs against a web or a flange plate) are combined, over each length where the same plates overlap, into one element of thickness Σt on their combined mid-plane (t<sub>1</sub> + t<sub>2</sub> for two plates) — this assumes a continuous connection along both edges; where the combination changes, the lines are joined by a rigid link. Other contacts get a rigid link." "J, closed cells": "…found automatically as the faces of the planar centre-line graph." → "…as the faces of the planar centre-line graph that enclose a void (a hole in the material). At a junction of plates in face contact the centre lines can form a small loop lying inside solid material (e.g. angle heels against a web and a flange plate): it is not a cell, and its nodes are merged into one junction node at the intersection of the centre lines of the elements that meet there."
7. `runValidation`, new group inserted after group 16 (anchor `addAbs(g, 'and its product of inertia is 0`):
```js
    // 17 face-contact junctions (engineer's decision 2026-10-10): loops inside solid material are not closed cells
    { const g = '17. Face-contact junctions: built-up I (web PL 18 × 1/2, 4 L6X6X1/2 heels against the web and the flange plates, 2 PL 12-1/2 × 1/2)';
      const angAt = (h, rot, mir) => { const pt = { type: 'shape', p: { fam: 'L', name: 'L6X6X1/2' }, x: 0, y: 0, rot, mir }, hl = SPC.partGlobal(pt).refPts.heel; pt.x = h[0] - hl[0]; pt.y = h[1] - hl[1]; return pt; };
      const Re = SPC.analyze(vModel([{ type: 'plate', p: { b: 18, t: 0.5 }, x: 0, y: 0, rot: 90 }, angAt([0.25, -9], 0, false), angAt([-0.25, -9], 0, true), angAt([0.25, 9], 180, true), angAt([-0.25, 9], 180, false), { type: 'plate', p: { b: 12.5, t: 0.5 }, x: 0, y: 9.25 }, { type: 'plate', p: { b: 12.5, t: 0.5 }, x: 0, y: -9.25 }])), Te = Re.tors;
      add(g, 'no closed cell (the section is open; the junction loops enclose no void)', Te.comps[0].cells.length, 0, 0, 'topology', '');
      addAbs(g, 'shear centre x_o = 0 (doubly symmetric: at the centroid)', Te.xo, 1e-9, 'symmetry', 'in'); addAbs(g, 'shear centre y_o = 0', Te.yo, 1e-9, 'symmetry', 'in');
      const tc = 0.5 + 0.5, b = 6.25, h0 = 18, Iwf = 2 * tc * b ** 3 / 3;
      add(g, 'Cw vs hand (h_o²/2)·I_f, I_f = 2·t·b³/3: flange = plate + angle leg, t = 1.0 on y = ±9, b = 6.25 each side of the web; h_o = 18', Te.Cw, h0 * h0 / 2 * Iwf, tight, 'hand calc (thin-wall)', 'in⁶');
      add(g, 'J vs hand Σbt³/3: web 2 × 6 × 1.5³ + 6 × 0.5³, flanges 4 × 6.25 × 1.0³ (all /3)', Te.J, (2 * 6 * 1.5 ** 3 + 6 * 0.5 ** 3 + 4 * 6.25 * tc ** 3) / 3, tight, 'hand calc (thin-wall)', 'in⁴');
      const B4 = SPC.TEMPLATES.box.f({ bf: 10, tf: 0.5, h: 5, tw: 0.375, bw: 10 }), Rb = SPC.analyze(vModel(B4.concat([{ type: 'plate', p: { b: 10, t: 0.5 }, x: 0, y: 3.25 }])));
      add(g, 'box of 4 plates (case 4) + cover plate 10 × 1/2 on the top flange: still one closed cell', Rb.tors.comps[0].cells.length, 1, 0, 'topology', '');
      const ang2 = (hx, hy, rot, mir) => { const pt = { type: 'shape', p: { fam: 'L', name: 'L3X3X3/8' }, x: 0, y: 0, rot, mir }, hl = SPC.partGlobal(pt).refPts.heel; pt.x = hx - hl[0]; pt.y = hy - hl[1]; return pt; };
      const Rc = SPC.analyze(vModel(SPC.TEMPLATES.box.f({ bf: 12, tf: 0.75, h: 16, tw: 0.5, bw: 10 }).concat([ang2(4.5, 8, 180, false), ang2(-4.5, 8, 180, true), ang2(4.5, -8, 0, true), ang2(-4.5, -8, 0, false)])));
      add(g, 'box of 4 plates with L3X3X3/8 in the 4 inside corners: one closed cell (the void); the 4 corner loops are junctions', Rc.tors.comps[0].cells.length, 1, 0, 'topology', ''); }
```

#### How verified

- `node --check` of every inline script (4 scripts, 0 errors).
- Engine comparison and robustness runs above (Node, the engine block of main and branch loaded side by side).
- Node suites re-run on the branch: Phase 1 independent cross-check 410/0, P2a cross-check 858/0, no-overlap geometry 18/0 (2,303 template variants).
- Browser (headless Chromium, KaTeX served locally): Validation 103/103; engineer's model loaded from the file: J 22.0833, C<sub>w</sub> 26,367.19, shear centre (0, 0), 2 junctions, no "Closed cell" on the Torsion tab, Properties §8 r̄<sub>o</sub> 8.1446, H 1, r<sub>ts</sub> 3.2652; screenshots `eng_tors_branch.png` / `eng_tors_main.png`, `eng_section_branch.png` (SC marker at the centroid) looked at.

#### Open item

- O1-O1. A plate in face contact with a rectangular HSS / rectangular tube (rounded corners as chords) gives "J n/a — elements cross without a connection" (main and branch). Not part of this fix; say if it should be handled (e.g. treat the flat of the tube wall as a plate for the contact).

### R2. Part properties Centroid x / y and edge fields carry the holes inside the part (R2-O1 closed)   [drawing behaviour — no change to any formula, computed property, storage key or saved format]

- **Decision (2026-10-10):** the **Centroid x**, **Centroid y** and the four **edge** fields (Left / Right / Bottom / Top) move the holes inside the part with it, exactly as drag, arrow-key nudge, "Move by" and align do: same rule for which holes are carried (`novCarried`: holes wholly inside the part and in no other solid part), only with **Prevent overlap** on (off: the part moves alone, as before and as drag / nudge do).
- The part itself is set exactly as before (x = the typed value; for an edge, x + d). Each carried hole moves by the same (dx, dy).
- With Prevent overlap on, a typed position that would overlap is refused as before; the carried holes are included in the check and in the restore, and **Place touching** moves the part and its holes together. The message names the part ("Not applied: PL1 would overlap PL2"), not "the parts".
- Undo: one step restores the part and its holes.

#### Where (anchors) — exact before / after

1. `buildPartPane`, section `'ppPos'`:
```js
// before
    fRow(body, 'Centroid x', numIn(() => pt.x, v => { pt.x = v; }, 'pp_x', { k: 'L', geo: true, guard: GD }), L);
    fRow(body, 'Centroid y', numIn(() => pt.y, v => { pt.y = v; }, 'pp_y', { k: 'L', geo: true, guard: GD }), L);
    const edge = (lab, i, key) => fRow(body, lab, numIn(() => SPC.partGlobal(pt).bbox[i], v => { const d = v - SPC.partGlobal(pt).bbox[i]; if (i === 0 || i === 2) pt.x += d; else pt.y += d; }, key, { k: 'L', geo: true, structural: true, guard: GD }), L);
// after
    const GM = Object.assign([pt.id], { carry: true });   // position fields: the holes inside the part move with it (R2-O1)
    fRow(body, 'Centroid x', numIn(() => pt.x, v => { movePart(pt, v, pt.y); }, 'pp_x', { k: 'L', geo: true, guard: GM }), L);
    fRow(body, 'Centroid y', numIn(() => pt.y, v => { movePart(pt, pt.x, v); }, 'pp_y', { k: 'L', geo: true, guard: GM }), L);
    const edge = (lab, i, key) => fRow(body, lab, numIn(() => SPC.partGlobal(pt).bbox[i], v => { const d = v - SPC.partGlobal(pt).bbox[i]; if (i === 0 || i === 2) movePart(pt, pt.x + d, pt.y); else movePart(pt, pt.x, pt.y + d); }, key, { k: 'L', geo: true, structural: true, guard: GM }), L);
```
2. `guardEdit`: before `  if (ids.rotWarn) {` two lines added, and the `why` line changed:
```js
// added
  const carried = ids.carry ? novCarried(new Set(ids)) : [];
  if (carried.length) ids = ids.concat(carried);   // position fields: the carried holes are part of the move
// before
  const why = novWhy(ids), after = ids.map(id => JSON.stringify(partById(id)));
// after
  const why = novWhy(ids.filter(id => !carried.includes(id))), after = ids.map(id => JSON.stringify(partById(id)));
```
3. New function before `function novCarriedFix(id) {`:
```js
// Centroid x / y and edge fields of the Part properties: the holes inside the part move with it, exactly as with drag, nudge
// and "Move by" (same rule for which holes are carried: novCarried, i.e. only with Prevent overlap on). Engineer's decision
// R2-O1, 2026-10-10. The part itself is set exactly as before (x = typed value, or x + d for an edge).
function movePart(pt, x, y) {
  const d = [x - pt.x, y - pt.y], hs = novCarried(new Set([pt.id])).map(partById);
  hs.forEach(h => { h.x += d[0]; h.y += d[1]; });
  pt.x = x; pt.y = y;
}
```
4. Method → Drawing, "Move" bullet: appended after "Exact positions: Part properties tab (centroid or an edge)." — " With "Prevent overlap" on, holes that lie inside the part move with it (drag, arrow keys, "Move by", align, and the centroid and edge fields)."

#### Check case

PL1 8 × 4 at (0, 0); H1 rectangular hole 2 × 1 at (2, 1) (inside PL1); PL2 4 × 1 at (30, 0). Prevent overlap on. Select PL1, type **Centroid x = 10**.
- Own properties: PL1 A 32, I<sub>x</sub> 42.667, I<sub>y</sub> 170.667; H1 A −2, I<sub>x</sub> −0.16667, I<sub>y</sub> −0.66667; PL2 A 4, I<sub>x</sub> 0.33333, I<sub>y</sub> 5.33333. A = 34 in² in both cases.
- **Before (main):** H1 stays at (2, 1), outside PL1 (x 6…14). Warning "Hole H1 is not entirely inside one material part". x̄ = (320 − 4 + 120)/34 = **12.823529**, ȳ = −2/34 = −0.058824; I<sub>y</sub> = 170.667 − 0.667 + 5.333 + 3,200 − 8 + 3,600 − 34 × 12.823529² = **1,376.2745**; I<sub>xy</sub> = −2·2·1 − 34(12.823529)(−0.058824) = **21.647059** in⁴.
- **After:** H1 moves to (12, 1), inside PL1; no warning. x̄ = (320 − 24 + 120)/34 = **12.235294**, ȳ = −0.058824; I<sub>y</sub> = 170.667 − 0.667 + 5.333 + 3,200 − 288 + 3,600 − 34 × 12.235294² = **1,597.4510**; I<sub>xy</sub> = −2·12·1 − 34(12.235294)(−0.058824) = **0.470588** in⁴. I<sub>x</sub> = 40.715686 in⁴ both.
- Same result as nudging PL1 by +10 (bit-identical).

#### How verified

Browser tests (`open_ui.mjs`, headless Chromium): main gives the "before" values and warning; branch the "after" values (hand values to 1e-8). Centroid y and the four edge fields carry the hole (e.g. Left edge = 0 → PL1 (4, 0), H1 (6, 1)). x = 28 (overlaps PL2) is refused with "Not applied: PL1 would overlap PL2", PL1 and H1 unchanged; Place touching moves both, offset kept. Undo restores both in one step. Prevent overlap off: the hole stays (as nudge). A hole inside another part is not moved. No console errors.

### X3. DXF export: the warning names the parts that use the AISC tabulated option (X-O3 closed)   [output text only]

- **Decision (2026-10-10):** keep the warning; name the affected parts in the export dialog and in the DXF notes.
- `SPCDXF.issues`, before:
```js
    if (R.anyTab) W.push('Some rolled shapes use the AISC tabulated properties. The DXF holds their plate model (no fillets), so MASSPROP matches the plate model, not the tabulated values; the notes give the values it should show.');
```
  after:
```js
    if (R.anyTab) { const tl = R.parts.filter(q => q.use).map(q => q.pt.lbl + ' (' + q.G.g.desc + ')'); W.push(`AISC tabulated properties are used for ${tl.join(', ')}. The DXF holds ${tl.length > 1 ? 'their' : 'its'} plate model (no fillets), so MASSPROP matches the plate model, not the tabulated values; the notes give the values it should show.`); }
```
- Example: "AISC tabulated properties are used for W1 (W14X90), C1 (C15X33.9). The DXF holds their plate model (no fillets), …" (dialog and the WARNINGS block of layer SPC-NOTES; one part: "… used for W1 (W14X90). The DXF holds its plate model …"). The PARTS list in the notes already marked them ", AISC tabulated". Geometry, expected readout and every other line of the DXF unchanged.
- Verified in the browser: dialog text and the downloaded DXF notes (2 tabulated parts and 1); no console errors.

### P2a-O6. Single rolled shape: nominal weight shown for reference   [display only — the computed weight is unchanged]

- **Decision (2026-10-10):** keep the plate-model weight (tabulated A when "AISC tabulated" is ticked); for a single rolled shape, also show the nominal weight from the AISC table next to it, for reference.
- `buildPropsP2a` → section `'pWt'`, after the hint that ends `'Densities are typical values unless entered (Part properties → Material).'));`, added:
```js
      // a single rolled shape: its nominal weight from the AISC table, beside the computed one, for reference only (P2a-O6)
      const one = R.parts.length === 1 && R.parts[0].pt.type === 'shape' ? R.parts[0] : null, rec = one && SPC.shapeRec(one.pt.p.fam, one.pt.p.name);
      if (rec && isNum(rec.Wt)) body.appendChild(el('div', 'note', `For reference: nominal weight of ${esc(rec.lbl)} = <b>${esc(nu(rec.Wt, 'wt'))}</b> (AISC Shapes Database v16.0, steel; fillets included). Not used: the weight above is from ${one.use ? 'the tabulated A' : 'the plate-model A (fillets neglected)'} and ρ = ${esc(nu(Wt.rows[0].rho, 'rho', 4))}.`));
```
- Check: W14X90 alone → "For reference: nominal weight of W14X90 = 90 lb/ft (AISC Shapes Database v16.0, steel; fillets included). Not used: the weight above is from the plate-model A (fillets neglected) and ρ = 490 lb/ft³." The computed weight stays 26.125 × 490/144 = 88.898 lb/ft. mm units: 133.93 kg/m. With the tabulated option the note says "the tabulated A". Two or more parts: no note. Verified in the browser.

### Decisions recorded on the remaining open items (no code change)

| Item | Decision (engineer, 2026-10-10) | Status |
|---|---|---|
| O1 (C1) | Accept the steelpy 1.1.1 transcription of AISC v16.0 for L, WT, MT, ST and 2L, with the documented cross-checks (identical to Steel Beam Design on 395 W/M/S/HP/C/MC rows; L/WT/MT/ST identical to efficalc v15.0 except shapes new in v16.0). | Closed |
| O2 (C1) | HSS corner radii: 2t<sub>des</sub> outside, t<sub>des</sub> inside (AISC Manual basis for HSS section properties). The "verify" note in the Method tab stays. | Closed |
| O3 (C1) | Face-contact parts are connected continuously by default; the user can switch a contact off on the Torsion tab. | Closed |
| O4 (C1) | Cell walls' own bt³/3 not added to the Bredt term (conventional); stocky elements (b/t < 10) flagged. | Closed |
| O5 (C1) | Holes ignored in torsion (gross section), with the note on the Torsion tab. | Closed |
| O6 (C1) | Group flip / rotate about the centre of the selection's bounding box. | Closed |
| R2-O1 | Position fields carry holes (R2 above). | Closed |
| X-O1 | AutoCAD MASSPROP product-of-inertia sign and principal-moment order: the engineer will check on first use (1 × 1 square, Method tab). | **Open — engineer's action** |
| X-O2 | MASSPROP unweighted: compare with the unweighted "expected readout" in the notes (as implemented). | Closed |
| X-O3 | Tabulated option: warning kept, parts named (X3 above). | Closed |
| P2a-O1 | AISC 360-16 equation numbers E4-8, E4-9, F2-7 keep "verify"; the engineer checks them against the printed Specification. | **Open — engineer's action** |
| P2a-O2 | β<sub>x</sub> sign kept: positive with the larger flange in compression (Trahair & Bradford). Informational; no specific design method. | Closed |
| P2a-O3 | Stress sign kept: M<sub>x</sub> > 0 compresses +y (positive bending compresses the top), M<sub>y</sub> > 0 compresses +x, P > 0 tension. | Closed |
| P2a-O4 | Paint: perimeter in in and area in ft²/ft, kept. | Closed |
| P2a-O5 | Holes at the density of the host part; 0.001 in faying tolerance: accepted. | Closed |
| P2a-O6 | Plate-model weight kept; nominal weight shown for a single rolled shape (above). | Closed |
| P2a-O7 | r<sub>ts</sub> for doubly symmetric sections only; h<sub>o</sub> for a single rolled I / three-plate I: accepted. | Closed |
| P2a-O8 | Re-saving a P2a file in the older version drops `rho` / `stress`: accepted (the hosted site always serves the current version). | Closed |

#### How verified (whole entry)

- `node --check`: 4 scripts, 0 errors. No library, storage key or file format changed; the saved JSON of the default example and the 8 templates is identical to main.
- Main vs branch in the browser (default example and the 8 templates, in and mm units): saved model identical; every number identical except round-off in C<sub>w</sub> / x<sub>o</sub> of the default example and the cover-plated W (≤ 5e-15 relative, not visible at display precision); text of the Section, Properties, Calc detail, Plastic, Q and Stresses tabs identical; Validation main 96/96, branch 103/103 with the first 96 identical; no console errors. Torsion tab: the face-contact note wording (default example, cover-plated W, boxed channels) and, for boxed channels, the two overhangs of each cover plate beyond the channels are now one row "PL 2.282" (n = 2) instead of two rows of 1.141 (same Σ; J 499.742 unchanged). Method tab: the three edited bullets.
- Existing browser suites re-run on the branch: Phase 1 browser tests 49/0; no-overlap 70/0; dimension editing 35/0; live fields 47/0; hole carry (R2) 26/0 for the branch checks (its 2 "main" checks describe main before R2 and no longer apply); rotate/flip parity 45 states identical; DXF export 24 files + 13 UI checks, ezdxf audit 0 errors, worst relative error 2.6e-15; 400 px no horizontal scroll; new tests `open_ui.mjs` 26/0.
- No console errors.

## 2026-10-10 — PR: claude/spc-print (PR #95: https://github.com/mlococo88/All-Structural/pull/95)

Engineer's report review (2026-10-10): the PDF printed from Chrome (Letter) of the built-up I (web PL 18 × 1/2 turned 90°, 4 × L6X6X1/2, 2 × PL 12-1/2 × 1/2) showed nine layout problems. All fixes are **display / print layout only**: no formula, computed value, unit, storage key or saved format changed. The report now also contains the P2a sections (Mohr's circle, buckling parameters, Wagner β, kern, weight and paint, Stresses tab) and the open-items torsion fix; all of them are covered.

### PR1. Print report layout: sections flow, headings kept with their content, tables fit the page, Parts once, static text for inputs, no exponent / negative-zero junk, labels clear of the markers   [display only — no change to any formula, computed property, storage key or saved format]

| # | Engineer's problem | Fix |
|---|---|---|
| 1 | Key-property cards split: last card + "thin-wall — verify" note alone on an otherwise blank page 2 | Card grid `.kp` is `break-inside: avoid` + `break-after: avoid`; print drawing reduced to 4.1 in high (was 4.57 in at 7 in wide), so title, drawing, all cards and the note fit on page 1 (Letter and A4) |
| 2 | Heading + table header at the foot of a page, rows on the next | Headings (`.prSec>h1`, `.secHead`, `.subh`, `.manH`) `break-after: avoid`; every report table gets a `<thead>` (repeated on each page) and its first 3 rows, last 2 rows and every group row (Validation) + 2 rows in `tbody.prKeep` (`break-inside: avoid`) |
| 3 | Tables cut at the right edge (parallel-axis table lost columns at "n·"; Parts table touching the edge) | `.sec` had `overflow: hidden` (clipped) → `visible` in the report; print table font 8.5 pt, headers wrap; the 16-column parallel-axis table is printed as two tables (a) areas/centroids/distances and (b) inertias/transfer terms, **all columns kept**, Part column repeated; `fitPrintWidths` measures the report off-screen at 7.1 in (fits Letter 7.4 in and A4 7.17 in) and shrinks any table still too wide (7.5 → 6 pt) and any too-wide equation |
| 4 | Parts table printed twice | When the "Parts table" section is printed, Properties §6 "Parts" keeps its number and says "Listed in the Parts section of this report." (with "Parts table" unticked, Properties §6 prints the table as before) |
| 5 | Every short section on a new page → blank areas | Sections flow (no page break per section). Only the appendices **Validation** and **Method and assumptions** start a new page (with the running header), so they can be separated from the calculation; the running header is printed on the first section and the appendices |
| 6 | Q page printed form controls (checkbox, truncated select "shear V para…", input) | `printStatic`: every input/select in the report becomes text: numbers via `nf` in display units (same format as the tables), select → its full option text, checkbox → "yes"/"no" (in a check row: "label: yes"); buttons removed; a block of input rows is kept on one page. Applies to every tab: Q cut line, Stresses loads, Torsion contacts table |
| 7 | "Cut at y" printed as 6.3869009956e-16 | Fixed by 6: the value is printed with `nf`, which shows |x| < 1e-10 (display units) as 0 → "0 in" |
| 8 | θ<sub>p</sub> printed as "−0.0000°" (Calc detail) | `fix0` drops the sign of a value that rounds to zero: "0.0000°" (screen and print) |
| 9 | Drawing: "Web PL" split around the centroid marker ("W ⊕ PL") | Part labels that would overlap the centroid ⊕, the shear-centre × with its "SC" text (and on screen the "origin" text) are moved along the part's longer side until clear (screen and print) |

#### Where / before / after

1. Helpers, after `const ang = r => …` (anchor `const pctd = (a, b)`) — added:
```js
const fix0 = s => /^-0(\.0*)?$/.test(s) ? s.slice(1) : s;   // display only: no "−0.0000" (negative zero after rounding)
```
2. `buildCalc` → section `'cP'`, before:
```js
      TX`\theta_p=\tfrac{1}{2}\,\mathrm{atan2}\!\left(-2I_{xy},\ I_x-I_y\right)=${(R.thp * 180 / Math.PI).toFixed(4)}^{\circ}`,
```
after:
```js
      TX`\theta_p=\tfrac{1}{2}\,\mathrm{atan2}\!\left(-2I_{xy},\ I_x-I_y\right)=${fix0((R.thp * 180 / Math.PI).toFixed(4))}^{\circ}`,
```
3. `buildCalc` → section `'cTab'`, before:
```js
    body.appendChild(tblEl(['Part', 'n', 'A<sub>i</sub>', 'n·A<sub>i</sub>', 'x̄<sub>i</sub>', 'ȳ<sub>i</sub>', 'n·A·x̄', 'n·A·ȳ', 'n·I<sub>xo</sub>', 'n·I<sub>yo</sub>', 'n·I<sub>xyo</sub>', 'd<sub>x</sub>', 'd<sub>y</sub>', 'n·A·d<sub>y</sub>²', 'n·A·d<sub>x</sub>²', 'n·A·d<sub>x</sub>d<sub>y</sub>'], rows, { left: [0] }));
```
after:
```js
    const heads = ['Part', 'n', 'A<sub>i</sub>', 'n·A<sub>i</sub>', 'x̄<sub>i</sub>', 'ȳ<sub>i</sub>', 'n·A·x̄', 'n·A·ȳ', 'n·I<sub>xo</sub>', 'n·I<sub>yo</sub>', 'n·I<sub>xyo</sub>', 'd<sub>x</sub>', 'd<sub>y</sub>', 'n·A·d<sub>y</sub>²', 'n·A·d<sub>x</sub>²', 'n·A·d<sub>x</sub>d<sub>y</sub>'];
    if (!PRMODE) body.appendChild(tblEl(heads, rows, { left: [0] }));
    else { // print: the 16 columns do not fit the page width — the same table in two parts (all columns kept, Part repeated)
      const cut = (cols) => rows.map(r => r.cells ? { cls: r.cls, cells: cols.map(i => r.cells[i]) } : cols.map(i => r[i]));
      const c1 = [0, 1, 2, 3, 4, 5, 6, 7, 11, 12], c2 = [0, 8, 9, 10, 13, 14, 15];
      body.appendChild(el('div', 'subh prKeepNext', '(a) Areas, centroids and distances to the section centroid'));
      body.appendChild(tblEl(c1.map(i => heads[i]), cut(c1), { left: [0] }));
      body.appendChild(el('div', 'subh prKeepNext', '(b) Moments of inertia: own axes and transfer terms'));
      body.appendChild(tblEl(c2.map(i => heads[i]), cut(c2), { left: [0] }));
    }
```
4. `buildProps`, before:
```js
  mkSec(pg, 'pParts', 'Parts', body => body.appendChild(partsTable()));
```
after:
```js
  mkSec(pg, 'pParts', 'Parts', body => body.appendChild(PRMODE && PRMODE.parts ? el('div', 'hint', 'Listed in the Parts section of this report.') : partsTable()));   // print: the table once
```
5. `svgMarkup`, anchor `// labels`, before:
```js
  if (S.labels) M.parts.forEach(pt => { let G; try { G = SPC.partGlobal(pt); } catch (e) { return; } if (!G.prims.length) return; const p = tr([pt.x, pt.y]); o.push(`<text x="${fx(p[0])}" y="${fx(p[1] + 4)}" text-anchor="middle" font-size="11" font-weight="600" fill="#0F172A" stroke="#fff" stroke-width="3" paint-order="stroke">${esc(pt.lbl)}</text>`); });
```
after:
```js
  if (S.labels) {
    // keep-out boxes [x0, y0, x1, y1] (screen px) of the centroid ⊕ and the shear-centre × with its "SC" text: a label that
    // would cover one is moved along the part's longer side until it is clear (display only)
    const keep = opts.print ? [] : [[O[0] + 2, O[1] + 3, O[0] + 38, O[1] + 16]];   // screen: the "origin" text
    if (R && R.ok) { const C = tr([R.cx, R.cy]); keep.push([C[0] - 10, C[1] - 10, C[0] + 10, C[1] + 10]); if (S.showSC && R.tors && R.tors.sc) { const P = tr(R.tors.sc); keep.push([P[0] - 9, P[1] - 18, P[0] + 26, P[1] + 9]); } }
    M.parts.forEach(pt => {
      let G; try { G = SPC.partGlobal(pt); } catch (e) { return; } if (!G.prims.length) return;
      const p = tr([pt.x, pt.y]), hw = 3.4 * String(pt.lbl).length + 3, hit = (x, y) => keep.some(k => x + hw > k[0] && x - hw < k[2] && y + 4 > k[1] && y - 9 < k[3]);
      let x = p[0], y = p[1] + 4;
      if (hit(x, y)) {
        const bb = G.bbox, vert = (bb[3] - bb[1]) >= (bb[2] - bb[0]), dirs = vert ? [[0, 1], [0, -1], [1, 0], [-1, 0]] : [[1, 0], [-1, 0], [0, 1], [0, -1]];
        let found = null;
        for (let d = 4; d <= 200 && !found; d += 2) for (const u of dirs) { const xx = p[0] + u[0] * d, yy = p[1] + 4 + u[1] * d; if (!hit(xx, yy)) { found = [xx, yy]; break; } }
        if (found) { x = found[0]; y = found[1]; }
      }
      o.push(`<text x="${fx(x)}" y="${fx(y)}" text-anchor="middle" font-size="11" font-weight="600" fill="#0F172A" stroke="#fff" stroke-width="3" paint-order="stroke">${esc(pt.lbl)}</text>`);
    });
  }
```
6. `PRINT_CSS` (anchor `const PRINT_CSS = \``): the whole string replaced. Before:
```css
@media screen{#printReport{display:none!important}}
@media print{
  html,body{background:#fff!important;overflow:visible!important;height:auto!important}
  body>#app{display:none!important}
  #ctxMenu{display:none!important}
  .ovFix{display:none!important}
  #printReport{display:block!important;font-family:var(--font-doc);color:#111;font-size:10pt}
  @page{margin:0.6in 0.55in}
  .prTitle{border:1.6px solid #16304F;padding:8px 12px;margin-bottom:12px}
  .prTitle h1{font-size:15pt;margin:0 0 4px;color:#16304F}
  .prTitle table{width:100%;border-collapse:collapse;font-size:9pt}
  .prTitle td{padding:1.5px 8px 1.5px 0;vertical-align:top}
  .prSec{page-break-before:always}
  .prSec.first{page-break-before:auto}
  .prSec>h1{font-size:13pt;color:#16304F;border-bottom:1.4px solid #16304F;padding-bottom:2px;margin:0 0 8px}
  .prRunHdr{font-size:7.5pt;color:#5A6B80;border-bottom:.5px solid #B8C2CE;padding-bottom:2px;margin:0 0 6px;display:flex;justify-content:space-between}
  .sec{border:none;margin:6px 0 10px}
  .secHead{background:none!important;border-bottom:1px solid #999;padding:2px 0!important}
  .secHead .caret{display:none}
  .secBody{display:block!important;padding:4px 0!important}
  .tbl th{background:#EFEFEF!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .tbl tr.gov td{background:#F3EEE3!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .eqb,.tbl tr,.okBox,.errBox,.warnBox,.note,.kp .t{page-break-inside:avoid}
  .badge,.okBox,.errBox,.warnBox{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .prDraw{width:100%;max-width:7in;display:block;margin:4px auto 8px;border:1px solid #999;page-break-inside:avoid}
  .prDraw path{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .prFoot{margin-top:10px;padding-top:4px;border-top:1px solid #999;font-size:8pt;color:#444;display:flex;justify-content:space-between}
  .tscroll{overflow:visible}
  .kp{grid-template-columns:repeat(4,1fr)}
}
```
After (report rules scoped to `#printReport` outside the print media query, so the off-screen measurement uses the same layout; only visibility, `@page` and colour-adjust stay in `@media print`):
```css
@media screen{#printReport:not(.prMeasure){display:none!important}
  #printReport.prMeasure{display:block!important;position:absolute!important;left:-30000px;top:0;width:7.1in;visibility:hidden}}
@media print{
  html,body{background:#fff!important;overflow:visible!important;height:auto!important}
  body>#app{display:none!important}
  #ctxMenu{display:none!important}
  .ovFix{display:none!important}
  #printReport{display:block!important}
  @page{margin:0.6in 0.55in}
  #printReport .tbl th,#printReport .tbl tr.gov td,#printReport .badge,#printReport .okBox,#printReport .errBox,#printReport .warnBox,#printReport .prDraw path,#printReport .kp .t{-webkit-print-color-adjust:exact;print-color-adjust:exact}
}
/* report layout (scoped to the report; also applied while it is measured off-screen, see fitPrintWidths) */
#printReport{font-family:var(--font-doc);color:#111;font-size:10pt;background:#fff}
#printReport .prTitle{border:1.6px solid #16304F;padding:8px 12px;margin-bottom:12px;break-inside:avoid}
#printReport .prTitle h1{font-size:15pt;margin:0 0 4px;color:#16304F}
#printReport .prTitle table{width:100%;border-collapse:collapse;font-size:9pt}
#printReport .prTitle td{padding:1.5px 8px 1.5px 0;vertical-align:top}
#printReport .prSec{margin:0 0 16px}
#printReport .prSec.brk{break-before:page}
#printReport .prSec>h1{font-size:13pt;color:#16304F;border-bottom:1.4px solid #16304F;padding-bottom:2px;margin:0 0 8px;break-after:avoid}
#printReport .prRunHdr{font-size:7.5pt;color:#5A6B80;border-bottom:.5px solid #B8C2CE;padding-bottom:2px;margin:0 0 6px;display:flex;justify-content:space-between;break-after:avoid}
#printReport .sec{border:none;border-radius:0;background:none;margin:6px 0 10px;overflow:visible}
#printReport .secHead{background:none;border-bottom:1px solid #999;padding:2px 0;cursor:default;break-after:avoid}
#printReport .secHead .caret{display:none}
#printReport .secBody{display:block;padding:4px 0}
#printReport .subh,#printReport .manH,#printReport .manH3,#printReport .prKeepNext{break-after:avoid}
#printReport .tscroll{overflow:visible}
#printReport table.tbl{font-size:8.5pt}
#printReport table.tbl th{background:#EFEFEF;font-size:8pt;padding:2px 4px;white-space:normal}
#printReport table.tbl td{padding:2px 4px}
#printReport table.tbl tr.gov td{background:#F3EEE3}
#printReport table.tbl thead{display:table-header-group}
#printReport table.tbl tr,#printReport table.tbl tbody.prKeep{break-inside:avoid}
#printReport .eqb,#printReport .okBox,#printReport .errBox,#printReport .warnBox,#printReport .note,#printReport .fRow,#printReport .chkRow,#printReport svg,#printReport .kp,#printReport .kp .t,#printReport li{break-inside:avoid}
#printReport .eqbM{overflow:visible}
#printReport .kp{grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;break-after:avoid}
#printReport .kp .t{padding:3px 7px}
#printReport .prDraw{width:auto;height:4.1in;max-width:100%;display:block;margin:4px auto 6px;border:1px solid #999}
#printReport .prVal{font-family:var(--mono);font-size:9.5pt}
#printReport .prVal.txt{font-family:var(--font-doc);font-size:10pt}
#printReport .fRow{display:flex;gap:10px;align-items:baseline;margin:1px 0}
#printReport .fRow>label{flex:0 0 2.6in}
#printReport .fRow>.unit{flex:0 0 auto;text-align:left}
#printReport .prKeepBlk{break-inside:avoid}
#printReport .prFoot{margin-top:10px;padding-top:4px;border-top:1px solid #999;font-size:8pt;color:#444;display:flex;justify-content:space-between}
```
7. New functions before `async function buildPrintReport(opts) {` — `let PRMODE = false;`, `printStatic(pr)`, `printTables(pr)`, `fitPrintWidths(pr)` (full code in the tool, anchor `// form controls → static report text`).
8. `buildPrintReport`: the `section` helper takes a 4th argument `brk` (class `brk` = new page; running header only on the first section and on `brk` sections); `PRMODE = { parts: !!sel.parts }` before the sections and `PRMODE = false` after; Validation and Method called with `brk = true`. Before:
```js
  pr.querySelectorAll('input,select,button').forEach(i => { if (i.type === 'checkbox') i.disabled = true; else if (i.tagName === 'BUTTON') i.remove(); else i.disabled = true; });
```
after:
```js
  printStatic(pr); printTables(pr);
```
and after `try { await document.fonts.ready; } catch (e) { }` added `fitPrintWidths(pr);`.

#### Governing provision

None (report layout and display formatting). No engineering value is computed differently.

#### Check case (engineer's model, all report sections ticked, Chrome / Chromium print to PDF)

| | main | branch |
|---|---|---|
| Pages, Letter / A4 | 24 / 22 | 18 / 17 |
| Page 1 | title, drawing, cards to "Shear centre x<sub>o</sub>"; page 2 = last card + note only | title, drawing, all 21 cards, "thin-wall — verify" note; Parts starts on page 2 (Letter) / at the foot of page 1 (A4) |
| "4. Plastic moduli and shape factors" | heading + header row at the foot of a page | heading, header and its 4 rows together |
| Parallel-axis table | 16 columns, cut after "n·" | (a) 10 columns + (b) 7 columns, all values present |
| Q tab "Cut at y" | input box "6.3869009956e-16" | "Cut at y  0  in" (text) |
| Q tab "Direction" | select "horizontal cut (Q about the x axis; shear V para…" | "horizontal cut (Q about the x axis; shear V parallel to y)" |
| θ<sub>p</sub> in Calc detail §4 | = −0.0000° | = 0.0000° |
| Drawing | "W ⊕ PL" | "Web PL" just below the ⊕ |

Every number in the report is the same as on main: compared token by token over every text node of the report and the source of every KaTeX equation (default example, engineer's model, engineer's model with stresses/kern/ellipse/Q in in and mm, the 8 templates, one template with stresses). The only differences are the intended ones: θ<sub>p</sub> "−0.0000" → "0.0000"; input values now at display precision (e.g. ȳ cut 3.55363737868 → 3.5536; 6.3869009956e-16 → 0; P −222.411080763 kN → −222.41); the Parts table not repeated in Properties; the date on the running headers of the flowed sections (no longer printed).

#### How verified

- `node --check` on the 4 inline scripts: 0 errors.
- Headless Chromium (Playwright) `page.pdf`, Letter and A4, all 10 report sections ticked: default example, engineer's model, engineer's model with stresses + kern + ellipse + Q cut (in and mm), the 8 templates and one with stresses — 26 PDFs, rendered to PNG and looked at page by page; automated checks on every page: no content within 0.5 in of the right page edge (nothing cut), no page that ends with a heading (main: 1–4 per report, branch: 0), every page under 60 % full is the page before Validation or Method (the deliberate breaks) except one (template with stresses, Letter: the 4.3 in stress plot moves whole to the next page). Off-screen measurement at 7.1 in: no element wider than the printable width (one weight equation scaled to 83 %).
- Report section options: subsets print only the ticked sections; with "Parts table" unticked, Properties §6 prints the parts table; the print dialog still has its 10 options.
- Screen: text of every output tab identical to main for the default example, the engineer's model (also with stresses/Q) and the 8 templates, except θ<sub>p</sub> "0.0000°" in Calc detail; saved model identical; the screen Calc detail still has the single 16-column table and Properties §6 the Parts table. Screenshot: "Web PL" clear of ⊕ and of the "origin" text.
- Existing browser suites re-run on the branch: Phase 1 browser tests 49/0; no-overlap 70/0; dimension editing 35/0; live fields 47/0; hole carry 26/2 and open-items UI 24/2 — the 4 failures are the suites' "main:" checks, which describe main before the hole-carry changes (already merged) and no longer apply, same as in the previous PR; rotate/flip parity 45 states identical; DXF export 24 files; 400 px no horizontal scroll; extra 13/13.
- No console errors.

#### Open items

- PR1-O1. Validation tab: tool values and |Δ| of the checks whose reference is 0 are printed in exponent form (e.g. W14X90 β<sub>x</sub> = −2.201853e-15, |Δ| = 2.2e-15) and the relative differences as e.g. "9.52e-14 %". Left unchanged: they are the evidence that the tool reproduces the closed form to machine precision. Engineer to decide whether to show them as 0 / "< 1e-12".
- PR1-O2. **Resolved in P2b; re-checked 2026-10-12 (claude/sweep-spc).** On screen, the Q tab "Cut at y" input still shows the raw value (e.g. 6.3869009956e-16) when the cut is at the centroid; only the report shows 0. Changing the input formatting affects every number field; not done without a decision.

## 2026-10-10 — PR: claude/spc-shearflow (PR #96: https://github.com/mlococo88/All-Structural/pull/96)

### P2b. Shear flow at every connection, connector check; Q-tab "Cut at" display and τ<sub>avg</sub> with b = 0   [new outputs — no existing formula, result, storage key or file version changed]

- **Engineer's request (2026-10-10):** "shear flow at each connection". Folded in (they touch the Q tab): the "Cut at y/x" field showed raw floats (PR1-O2), and a cut through a gap showed "τavg = q/b = 3.0579/0 = —".
- **Existing results unchanged.** `SPC.analyze` and every existing formula are unchanged. The new values are computed on demand (`ext('sf')` → `SPC.shearFlow(R, tol)`). The thin-wall model (`thinWall`) only carries two extra fields on its elements/edges (`parts`, `tp` = thickness of each part in a combined element); engine comparison main vs branch on 5,247 models (every rolled shape, every template variant, engineer's model, 400 random assemblies + rotated copies): **every analyze() number bit-identical** (J, C<sub>w</sub>, shear centre, cells, A … Z).
- **Where:** Q & shear flow tab, after the existing cut-line sections (the existing Q text is an exact prefix): "Shear flow at the connections: shear force" (V<sub>y</sub>, V<sub>x</sub>, load basis LRFD/ASD), "Shear flow q at each connection" (drawing + table), "Connection #k" (calculation and connector check; on screen the selected row, in the print report every connection), "Connector checks: what is and is not checked". Method tab: new section "Shear flow at the connections (Phase 2b)"; Saved data bullet. Validation: new group 18 (14 checks).

#### Method and formulas

| Item | As implemented | Reference | Flag |
|---|---|---|---|
| Connections | the contacts of the Torsion tab (`contactPairs`, contact tolerance); a contact switched off there = "not connected" (no q) | — | — |
| Contact geometry | length = Σ boundary pieces where the parts touch (parallel edges within tol, overlap > tol; collinear pieces merged; several lines added); location = middle of the longest piece; no piece → point contact (closest points), length 0 | geometry | — |
| Sign | V<sub>x</sub>, V<sub>y</sub> = force components along +x, +y; dM<sub>x</sub>/dz = V<sub>y</sub>, dM<sub>y</sub>/dz = −V<sub>x</sub> (moment vectors, z out of the page); group G: dF<sub>G</sub>/dz = −Φ(G), Φ = [(V<sub>y</sub>I<sub>y</sub> − V<sub>x</sub>I<sub>xy</sub>)Q<sub>x</sub> + (V<sub>x</sub>I<sub>x</sub> − V<sub>y</sub>I<sub>xy</sub>)Q<sub>y</sub>]/(I<sub>x</sub>I<sub>y</sub> − I<sub>xy</sub>²) | equilibrium of a beam slice; general flexure formula (Boresi & Schmidt) | **see open item P2b-O1** |
| Q of a group | Q<sub>x</sub> = Σ n·A(ȳ<sub>i</sub> − ȳ), Q<sub>y</sub> = Σ n·A(x̄<sub>i</sub> − x̄) with the part properties the section uses (`q.P`: tabulated A, centroid where "AISC tabulated" is ticked); holes charged to the part they lie in (largest common area, as for the weight) | — | — |
| Open contact (cut splits the connection graph) | q = \|Φ\| of the smaller group (by \|Σn·A\|); the other group gives the same \|q\| for one connected piece | VQ/I | exact |
| Closed loop, symmetric | section (parts, n, tabulated option), on-contacts and the load component symmetric about the vertical (V<sub>y</sub>) / horizontal (V<sub>x</sub>) centroidal axis, the contact and its mirror image together cut off a group mapped onto itself → q = ½\|Φ(group)\| | equilibrium + symmetry | exact |
| Closed cell, thin-wall | centre-line model of the Torsion tab; q(s) = q<sub>0</sub> − ∫t·∂σ/∂z ds, ∂σ/∂z = [(V<sub>y</sub>I<sub>xy</sub> − V<sub>x</sub>I<sub>x</sub>)x + (V<sub>x</sub>I<sub>xy</sub> − V<sub>y</sub>I<sub>y</sub>)y]/D (exact I, x, y from the exact centroid); each part's load + a constant per unit area so its total = the exact n·A term (open contacts then exact); unknowns q<sub>0</sub> per element: node balance at all nodes but one + ∮q/t ds = 0 on each fundamental cycle (zero twist, shear through the shear centre); rigid links carry flow, add 0 to ∮; result = flow entering the part at the junction(s) where only the two parts meet | thin-walled closed sections (e.g. Megson, Ch. 17) | **thin-wall — verify** |
| n/a | anything else (e.g. face-contact stacks in a loop, three or more parts at a junction, n ≠ 1 in a cell, separate pieces): "n/a — closed loop, not computed", with the reason and, for reference, the total through all connections of the smaller part | — | never a number |
| Fasteners | s<sub>req</sub> = n<sub>l</sub>·φR<sub>n</sub>/q (ASD: R<sub>n</sub>/Ω), φR<sub>n</sub> per fastener entered by the user; D/C = s/s<sub>req</sub> | AISC 360-16 J3 / AASHTO LRFD 6.13.2 (user's value) | verify |
| Fillet welds | r = φ·0.60F<sub>EXX</sub>·0.707 (φ = 0.75) or 0.60F<sub>EXX</sub>·0.707/Ω (Ω = 2.00) per unit length per unit leg; w<sub>req</sub> = q/(n<sub>w</sub>·r) × p/L<sub>w</sub> (intermittent); D/C = w<sub>req</sub>/w; n<sub>w</sub> 1 or 2; F<sub>EXX</sub> default 70 ksi | AISC 360-16 J2.4, Table J2.5 | verify |
| Not checked (listed on the tab) | min. weld size (Table J2.4), max. size along edges and min. intermittent length (J2.2b), base metal (J2.4, J4.2), fastener spacing / edge limits (J3.3–J3.5), built-up member connector spacing (E6, AASHTO 6.13.2.6), fatigue (App. 3, AASHTO 6.6.1) | — | decided: not checked (no simple, unambiguous rule without member data) |

**Service vs factored (decided):** a "Load basis" select: LRFD (factored V, φ = 0.75 for welds, fastener field reads "φR<sub>n</sub>") or ASD (service V, Ω = 2.00, field reads "R<sub>n</sub>/Ω").

Units: V kip (kN), q kip/in (N/mm), lengths in (mm), φR<sub>n</sub> kip (kN), F<sub>EXX</sub> ksi (MPa); stored in kip, in, ksi.

#### Check cases (all on the Validation tab, group 18, 14/14 pass)

1. **Cover-plated W14X90 (plate model) + PL 14.5 × 1 on the top flange, V<sub>y</sub> = 100 kip.** W: A = 2(14.5)(0.71) + 12.58(0.44) = 26.1252 in², I = [14.5(14)³ − 14.06(12.58)³]/12 = 983.036 in⁴. Section: A = 40.6252, ȳ = 14.5 × 7.5/40.6252 = 2.67691 in, I<sub>x</sub> = 983.036 + 26.1252(2.67691)² + 14.5/12 + 14.5(7.5 − 2.67691)² = 1,508.76 in⁴. Q<sub>plate</sub> = 14.5(4.82309) = 69.9348 in³. **q = 100 × 69.9348/1,508.76 = 4.6353 kip/in** (tool identical to 1e-15). Contact length 14.5 in, one line. With n = 2 for the plate: q = 5.8616 kip/in (n·A·d / I<sub>tr</sub>, hand = tool).
2. **Plate girder 16 × 1 / web 40 × 1/2 / 16 × 1-1/4, V<sub>y</sub> = 150 kip, two E70 fillet welds (LRFD).** A = 56, ȳ = (16 × 20.5 − 20 × 20.625)/56 = −1.50893 in, I<sub>x</sub> = 17,774.9 in⁴, Q<sub>top</sub> = 16(20.5 + 1.50893) = 352.143 in³, **q = 150 × 352.143/17,774.9 = 2.9717 kip/in**; r<sub>n</sub> = 0.75 × 0.60 × 70 × 0.707 = 22.2705 ksi; **w<sub>req</sub> = 2.9717/(2 × 22.2705) = 0.0667 in** (1/16 in rounded up; minimum size not checked). ASD: 0.1001 in. With w = 1/4 in: D/C = 0.267. Bottom flange: Q = 382.321, q = 3.2264 kip/in; bolts n<sub>l</sub> = 2, φR<sub>n</sub> = 24.3 kip → s<sub>req</sub> = 15.06 in. With two Ø1 holes in the top flange (net): q = 2.8843 kip/in (hand = tool).
3. **Unsymmetric angle pair, I<sub>xy</sub> ≠ 0: L6X4X1/2 (heel at 0,0, long leg up) + L4X4X1/2 mirrored, backs touching on x = 0 (contact 4 in at (0, 2)); V<sub>x</sub> = 20, V<sub>y</sub> = 50 kip.** Rectangles by hand: A = 8.5 in², x̄ = 0.029412, ȳ = 1.63235 in, I<sub>x</sub> = 24.3094, I<sub>y</sub> = 21.7010, I<sub>xy</sub> = 0.841912 in⁴, D = 526.83 in⁸. Group L4X4X1/2: A = 3.75, centroid (−1.18333, 1.18333), Q<sub>x</sub> = −1.68382, Q<sub>y</sub> = −4.54779 in³. (V<sub>y</sub>I<sub>y</sub> − V<sub>x</sub>I<sub>xy</sub>)Q<sub>x</sub> = −1,798.68, (V<sub>x</sub>I<sub>x</sub> − V<sub>y</sub>I<sub>xy</sub>)Q<sub>y</sub> = −2,019.64; Φ = −3,818.32/526.83 = −7.2477 → **q = 7.2477 kip/in**. Ignoring I<sub>xy</sub>: 7.6546. Sign check: the signed transfer into L4X4 equals ∫σ dA over it with the Stresses-tab σ for M<sub>x</sub> = V<sub>y</sub>·z, M<sub>y</sub> = V<sub>x</sub>·z (7.2477, to 1e-15).
4. **4-plate box 10 × 6 (flanges 10 × 1/2, webs 3/8 × 5 between), V<sub>y</sub> = 100 kip.** I = 10(6)³/12 − 9.25(5)³/12 = 83.6458 in⁴, Q<sub>f</sub> = 10 × 0.5 × 2.75 = 13.75 in³. Symmetric pair: **q = ½ × 100 × 13.75/83.6458 = 8.2192 kip/in** per web–flange contact; the closed-cell thin-wall solution gives the same value (to 1e-16).
5. **Box with unequal webs (left 3/8, right 3/4; flanges 10 × 1/2; 6 out-to-out), V<sub>y</sub> = 100 kip — thin-wall single cell, hand solution.** I<sub>x</sub> = 2(10 × 0.5³/12 + 5 × 2.75²) + 1.125 × 5³/12 = 87.5521 in⁴, k = V/I = 1.14218 in⁻⁴·kip. Centre lines: webs at x<sub>L</sub> = −4.8125, x<sub>R</sub> = 4.625 (a = 9.4375), flanges at y = ±2.75 (h = 5.5), overhangs a<sub>L</sub> = 0.1875, a<sub>R</sub> = 0.375; c = t<sub>f</sub>k(2.75) = 1.57049 kip/in². Cut at the top flange next to the right web, flows positive counter-clockwise: top q<sub>T0</sub> + cs; left web q<sub>T0</sub> + c(a + a<sub>L</sub>) + t<sub>1</sub>k(2.75s − s²/2); bottom q<sub>T0</sub> + c(a − s); right web q<sub>T0</sub> − c a<sub>R</sub> + t<sub>2</sub>k(s²/2 − 2.75s). ∮q/t ds = 0: q<sub>T0</sub>(2a/t<sub>f</sub> + h/t<sub>1</sub> + h/t<sub>2</sub>) = −[c a²/t<sub>f</sub> + c(a + a<sub>L</sub>)h/t<sub>1</sub> − c a<sub>R</sub>h/t<sub>2</sub>] → q<sub>T0</sub> = −497.139/59.75 = −8.32032. **Top flange → left web q = |q<sub>T0</sub> + c(a + a<sub>L</sub>)| = 6.7957 kip/in; → right web q = |q<sub>T0</sub> − c a<sub>R</sub>| = 8.9093 kip/in**; sum 15.7049 = 100 × 13.75/87.5521 (flange equilibrium). Tool = hand to 1e-15.
6. **Default example** (W21X62 + C15X33.9 cap), V<sub>y</sub> = 50 kip: one open contact, length 8.24 in at (0, 10.5); group C1: A = 9.9, ȳ<sub>G</sub> = 10.03, Q<sub>x</sub> = 9.9(10.03 − 3.5536) = 64.119 in³; q = 50 × 64.119/1,963.8 = **1.6325 kip/in**.
7. **Engineer's built-up I** (web PL 18 × 1/2, 4 × L6X6X1/2, 2 × PL 12-1/2 × 1/2), V<sub>y</sub> = 100 kip. All contacts on (as saved): all 10 n/a — the web plate also touches both flange plates, so each flange plate has three parallel paths (statically indeterminate); the tab says so and gives the total, e.g. into L1 through Web PL and PL2: 1.6035 kip/in. With the two web–flange-plate contacts switched off (web plate bearing, not connected): angle–flange plate **q = ½ × 100 × 6.25 × 9.25/2,623.21 = 1.1019 kip/in** each; angle–web q = ½ × 100 × 141.94/2,623.21 = **2.7054 kip/in** each (group = flange plate + two angles, Q = 141.94 in³).

#### Small items (Q tab)

- **"Cut at y/x" field** (PR1-O2): displayed at the display precision (significant figures of the settings), |x| < 1e-9 × section size → 0 (6.3869009956e-16 → 0; 3.55363737868 → 3.5536). `q.pos` keeps its value unless the user types; while the field has the focus (it is rebuilt after each keystroke) the full typed value is shown. Only this field: `numIn` got an optional `disp` formatter used only here.
- **Vertical/horizontal cut through a gap (b = 0):** the τ line is dropped and the result reads "τ_avg not defined — the cut line crosses no material (b = 0)" (both the symmetric and the I<sub>xy</sub> ≠ 0 block). q itself unchanged.

#### Where (anchors) — exact before / after of existing lines

1. `thinWall`, stack zones, anchor `return { s0: bp[k], s1: bp[k + 1]`:
```js
// before
              return { s0: bp[k], s1: bp[k + 1], t, w, cov: g, parts, src: lbls(parts).join('+') };
// after
              const tp = {}; g.forEach(m => m.e.parts.forEach(id => { tp[id] = (tp[id] || 0) + m.t; }));   // thickness of each part (shear flow, P2b)
              return { s0: bp[k], s1: bp[k + 1], t, w, cov: g, parts, tp, src: lbls(parts).join('+') };
```
2. `thinWall`: `newE.push({ … parts: z.parts, link: false, …` → `parts: z.parts, tp: z.tp, link: false`; extension `extra.push({ p: end, q: X, t: e.t, parts: e.parts, link: false, …` → `parts: e.parts, tp: e.tp, link: false`; graph `edges.push({ a: na, b: nb, t: e.t, L: …, link: e.link, src: e.src, ext: !!e.ext });` → `…, ext: !!e.ext, parts: e.parts, tp: e.tp });`. No numeric effect (fields not read by the torsion code).
3. Engine: new block after `function stress(` (anchor `/* ---------------- Phase 2b: shear flow at the connections`): `contactGeom`, `mirrorMap`, `shearFlow`, `twSolve`; export list `… buckling, shearFlow, contactGeom, mirrorMap, wag…`.
4. `numIn`:
```js
// before
  const v = get(); i.value = (v === null || v === undefined || !isNum(v)) ? '' : +toD(v, k).toPrecision(12);
// after
  const v = get(); i.value = (v === null || v === undefined || !isNum(v)) ? '' : (opts.disp ? opts.disp(toD(v, k)) : +toD(v, k).toPrecision(12));
```
5. `renderTab`: `let NUMIN_FOCUS = null;` before it; `NUMIN_FOCUS = stUI ? stUI.key : null;` after `stUI = captureUI();`; `NUMIN_FOCUS = null;` after the `BUILDERS()[id](pg)` try/catch. New `qPosDisp(x)` before `function buildQ(pg) {`.
6. `buildQ`: `'q_pos', { k: 'L' }` → `'q_pos', { k: 'L', disp: qPosDisp }`; `… to compute Q.')); return; }` → `… to compute Q.')); buildSF(pg); return; }`; `if (!Qr) return;` → `if (!Qr) { buildSF(pg); return; }`; `buildSF(pg);` added as the last line; the two τ calc blocks: τ line only when `Qr.b > 1e-12`, else the "not defined" text (code in the tool, anchor `const noB = !(Qr.b > 1e-12)`).
7. `ext(k)`: `… : k === 'kern' ? SPC.kern(R) : null;` → `… : k === 'kern' ? SPC.kern(R) : k === 'sf' ? SPC.shearFlow(R, M.settings.tol) : null;`.
8. `migrate`: block before `// unique ids` copying `sf` (numbers checked; basis LRFD/ASD; per-contact connector fields sanitised).
9. New UI block before `/* ---- Validation ---- */` (anchor `PHASE 2b: shear flow at every connection`): `sfIn`, `setSF`, `connIn`, `setConn`, `sfVal`, `connCheck`, `connSummary`, `sfSVG`, `buildSF`, `sfDetail`. CSS `tr.sfSel`, `.sfConn`. Validation group 18 before the `catch` of `runValidation`. Method section and Saved-data text. `SPCUI` gains `sfIn, setSF, setConn, connIn, sfSel`.

#### Saved data (CLAUDE.md §5)

- No key, schema or version changed (`_schema`, `version: 1`). New **optional** top-level field written only once used: `sf: { Vx, Vy, basis: 'LRFD'|'ASD', conn: { <contact key a|b>: { type: 'none'|'bolt'|'weld', nl, Rn, s, nw, Fexx, w, int, Lw, p } } }` (kip, in, ksi; contact keys as in `contacts.off`). Absent = no loads, no connectors. With it unused the saved JSON is identical to main's (default example and the 8 templates, in and mm). The selected contact is not saved.
- **Main opens a file saved by this version** without alert or console error (tested; `sf` is ignored by main and dropped if re-saved there).

#### How verified

- `node --check` of the 4 inline scripts: 0 errors.
- Engine parity main vs branch, 5,247 models: all analyze()/torsion numbers bit-identical.
- Shear-flow robustness (branch, same 5,247 models): no exception; 3,384 open contacts, 1,252 symmetric-pair and 186 thin-wall component results, 2,332 n/a (random face-contact loops, engineer's model, laced 4L junctions); for every part whose contacts all have values, Σ transfers into the part = −Φ(part) (12,100 checks, worst 2.3e-15 relative); open contacts: both sides give the same \|q\| (5.4e-15); thin-wall solution at 691 open contacts = exact (5.3e-15).
- Browser (headless Chromium, KaTeX local): Validation 117/117 (first 103 identical to main); P2b UI tests 29/29 (no sf in the autosave until used; cut-field display and stored value; typed value kept while focused; b = 0 text; weld LRFD/ASD/intermittent and bolt s<sub>req</sub>/D/C values; sf saved and round-tripped; mm units N/mm; print report has every connection, no form controls, no KaTeX error; main opens the branch file); main vs branch for the default and 8 templates in in and mm: results, saved model, drawing, every tab identical except the Q tab (main text an exact prefix) and the Method tab (new section); existing suites re-run (see PR). No console errors. 400 px: no horizontal page scroll. Print (Letter): tables and equations within 7.1 in.
- Screenshots looked at: `sf_default.png`, `sf_eng.png`, `sf_eng_off.png`, `sf_girder_weld.png`, `sf_mm.png`, `sf_400_table.png`, `sf_400_detail.png`, print pages `eng_pages.png`, `gir_pages.png`.

#### Open items

- P2b-O1. **Sign of the V<sub>x</sub> term.** The brief wrote q = [(V<sub>y</sub>I<sub>y</sub> − V<sub>x</sub>I<sub>xy</sub>)Q<sub>x</sub> **−** (V<sub>x</sub>I<sub>x</sub> − V<sub>y</sub>I<sub>xy</sub>)Q<sub>y</sub>]/D. With V<sub>x</sub>, V<sub>y</sub> as force components along +x, +y (one right-handed frame), equilibrium gives **+** (derivation above; same expression as the existing Q tab; checked against the Stresses-tab σ). The minus form corresponds to V<sub>x</sub> taken with the opposite sign. Results with one load component are unaffected; with both, case 3 gives 7.2477 (implemented) vs 0.4194 kip/in (minus form). Confirm the convention (V<sub>x</sub> positive along +x).
- P2b-O2. Closed loops that are not cells (e.g. angles bolted to a web and to a flange plate that also touches the web) are n/a unless symmetric with the extra contact switched off. Confirm switching off non-structural bearing contacts is the intended workflow, or say if a stiffness-based split is wanted.
- P2b-O3. **Closed 2026-10-12 (claude/sweep-spc): left as flagged.** Thin-wall closed-cell values (centre-line model, extensions into junctions, load corrected per part) are approximate ("thin-wall — verify"); cells with n ≠ 1 and face-contact stacks in a cell are n/a.
- P2b-O4. Weld check: φ = 0.75 / Ω = 2.00, 0.60F<sub>EXX</sub>, throat 0.707w, no directional increase — verify against AISC 360-16 J2.4; detailing limits not checked (listed on the tab).

## 2026-10-10 — PR: claude/spc-library (PR #97: https://github.com/mlococo88/All-Structural/pull/97)

### L1. My sections library (save, insert, place, rename, duplicate, delete, search; JSON import / export of the library, of single or selected entries, and of a project file as an entry)   [new feature — no change to any formula, computed property, project storage key or project file format]

- **Engineer's request (2026-10-10):** "My sections library", plus JSON import / export of the whole library, of a single entry or the selected entries, and import of a project file as one entry; the project Save file / Open file easy to find next to these.
- **Where in the tool:** at the end of the **Templates** input tab, under the heading "My sections library" (three sections: "Save to the library", "My sections (N)", "Project file (JSON)"). The tab bar is unchanged: a sixth "Library" tab made the input tab bar wrap to two rows at 1280–1920 px (5 px too wide at the 430 px panel), so the library sits with the templates (the brief allows either). The background right-click menu of the drawing gets "Insert here from My sections" (up to 12 entries by name; "More…" opens the Templates tab).
- **No calculation change.** Nothing in the engine (`SPC`) changed. A library insert creates ordinary parts (as Paste does); results are those of the parts. Main vs branch: every output tab, results, warnings, drawing, saved model (autosave) and the Validation list identical for the default example and the 8 templates (in and mm); print report HTML identical (default and the engineer's model, default and all sections).

#### Decisions

| Item | Decision |
|---|---|
| Coordinates stored | Section coordinates as drawn (section origin) — lossless; on Insert the group's **bounding-box centre** goes to the view centre (Insert) or the clicked point (Place…, background menu), the same rule as "Paste here"; with Prevent overlap on, the group then goes to the nearest free position (`novResolve`, as Paste) |
| Stored per part | The part object exactly as the project file stores it: `id, lbl, type, p, x, y, rot, mir, n, hole, useTab`, and `rho` when set (passed through the project `migrate`, so the same checks apply) |
| Contacts | **Carried:** `off` = the "not connected" contact keys (Torsion tab, `contacts.off`) whose two parts are both in the entry, and `conn` = the shear-flow connector inputs (`sf.conn`) of contacts between the saved parts. On insert both are re-keyed to the new part ids (`SPC.pairKey`). The loads V<sub>x</sub>, V<sub>y</sub>, basis are project data, not carried |
| Labels | Kept on insert unless the label is already used in the drawing (then the next free label, as Paste) |
| Units | `units` = display units when saved (information only); dimensions always inches, as in the project file |
| Name clash | Save: "Replace it?" (OK replaces in place, keeps the id and created date). Import: per clash "OK = replace / Cancel = keep both" (kept one renamed "Name (2)"). Rename to an existing name is refused. Names compared case-insensitively |
| Unreadable stored library | (invalid JSON, other `_schema`, newer version, or an unreadable entry) shown in an error box with "Download the stored text"; **every write is refused** so nothing stored is lost |
| Quota | `QuotaExceededError` (or not available) on write: alert "the browser storage is full (quota exceeded)… Nothing was changed."; the stored library is unchanged |
| Undo | Insert is one undo step (parts and "not connected" flags; connector inputs, which are outside the undo snapshot as before, stay in `sf.conn` keyed to the removed contact — no effect on any result) |

#### Storage and file format (CLAUDE.md §5)

- **New key** `spc_library_v1` (tool-prefixed, localStorage, try/catch on every access). Nothing is written until the first save/import. No existing key, the project file, `spc_autosave_v1`, `spc_projects_v1` or any `bridgeSuite.v1.*` key is changed; the project model `M` gets no new field (`sf` is created only when an inserted entry carries connector inputs, in the existing P2b format).
- Stored text = library file:
```json
{ "_schema": "section-property-calculator-library", "version": 1, "app": "Section Property Calculator", "savedAt": "<export only>",
  "entries": [ { "id": "lib…", "name": "…", "desc": "…", "tags": ["…"], "created": "<ISO>", "modified": "<ISO>", "units": "in" | "mm",
                 "parts": [ <project-file part objects> ], "off": [ "idA|idB" ], "conn": { "idA|idB": { <P2b connector inputs> } } } ] }
```
  `conn` only when present. Export all / Export selected / Export (one entry) write this format; Import accepts it (merged) or a project file (`_schema: "section-property-calculator"`, version ≤ 1, through `migrate`) as one entry named after the project (or the file name when the project has no name; description = Member / description).
- Main (before this change) ignores `spc_library_v1` and opens a project file saved by this version (format unchanged) — tested.

#### Where (anchors) — exact before / after of existing lines

1. CSS, after `.spcInPane[hidden]{display:none!important}` — added the `.libHead`, `.libSearch`, `.libRow`, `.libThumb`, `.libMeta`, `.libName`, `.libDesc`, `.libTag` rules (anchor `/* My sections library (end of the Templates tab) */`).
2. `rebuildInputs`, before:
```js
  buildPartsPane(panes.parts); buildPartPane(panes.part); buildTplPane(panes.tpl); buildSetPane(panes.set); buildProjPane(panes.proj);
```
after (built last; its sections are unnumbered, so the numbering of every other section is unchanged):
```js
  buildPartsPane(panes.parts); buildPartPane(panes.part); buildTplPane(panes.tpl); buildSetPane(panes.set); buildProjPane(panes.proj); buildLibPane(panes.tpl);
```
3. New block after `buildProjPane` and before the `CANVAS: to-scale SVG drawing` banner (anchor `/* ---- My sections library (end of the Templates tab) ----`): constants `LIB_SCHEMA`, `LIB_VER`, `LS_LIB = 'spc_library_v1'`, form state `LIBF`, and `libClean`, `libRead`, `libWrite`, `libMake`, `libUnique`, `libSaveCurrent`, `libInsert`, `libPlaceStart`, `libPlaceEnd`, `libHint`, `libDownload`, `libFileName`, `libExport`, `libImportText`, `libPickFile`, `libThumb`, `buildLibPane` (full code in the tool).
4. `wireCanvas` → `pointerdown`, inserted before the line starting `    if (POLY) { const p = snapPoint(wp, e.altKey);`:
```js
    if (LIBPLACE) { const id = LIBPLACE, at = snapPoint(wp, e.altKey); SNAPMARK = null; libPlaceEnd(); try { svg.releasePointerCapture(e.pointerId); } catch (err) { } const en = libRead().entries.find(x => x.id === id); if (en) libInsert(en, at); else drawCanvas(); return; }
```
5. `polyHint`, before:
```js
  if (!POLY) { CV.hint.style.display = 'none'; return; }
```
after:
```js
  if (!POLY) { if (LIBPLACE) { libHint(); return; } CV.hint.style.display = 'none'; return; }
```
6. `wireKeys`, before:
```js
    if (k === 'Escape') { closeMenu(); if (POLY) { cancelPoly(); return; } if (SEL.size) { …
```
after:
```js
    if (k === 'Escape') { closeMenu(); if (LIBPLACE) { libPlaceEnd(); drawCanvas(); toast('Placing cancelled'); return; } if (POLY) { cancelPoly(); return; } if (SEL.size) { …
```
7. `openBgMenu`, inserted between `items.push({ t: 'Polygon (click vertices)…', f: () => startPoly(false) });` and `items.push({ h: 'Edit and view' });`:
```js
  const lib = libRead().entries.slice().sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
  if (lib.length) { items.push({ h: 'Insert here from My sections' }); lib.slice(0, 12).forEach(en => items.push({ t: en.name, title: en.desc || '', f: () => libInsert(en, at) })); if (lib.length > 12) items.push({ t: 'More… (Templates tab)', f: () => showInTab('tpl') }); }
```
8. `window.SPCUI`: after `set sfSel(k) { SFSEL = k; },` added `lib: { read: libRead, insert: libInsert, importText: libImportText, saveCurrent: libSaveCurrent, form: LIBF, placeStart: libPlaceStart, get placing() { return LIBPLACE; } },` (test hook).

#### Governing provision

None (data management and UI). No engineering value, unit or reference changed.

#### Check case (engineer's built-up I: web PL 18 × 1/2 turned 90°, 4 × L6X6X1/2, 2 × PL 12-1/2 × 1/2; with ρ = 450 lb/ft³ on L1, n = 2 on L2, AISC tabulated on L3, a Ø1/4 hole in PL1, the two web – flange-plate contacts switched off, V<sub>y</sub> = 100 kip, E70 1/4 in fillet welds on L3 – PL1)

1. Save to the library (all parts): the entry's `parts` equal the project's parts exactly (JSON-identical, incl. `rho`, `n`, `useTab`, `hole`, labels, ids); `off` = the 2 switched-off keys; `conn` = the weld inputs of L3 – PL1; autosave of the project unchanged.
2. New empty project → Insert: A, I<sub>x</sub>, I<sub>y</sub>, I<sub>xy</sub>, J, C<sub>w</sub> equal the original (translation only; ≤ 1e-9 relative); the 10 contacts have the same on/off state and the same shear-flow coefficient per unit V<sub>y</sub> (`ky`, ≤ 1e-9 relative; the loads are not carried, V<sub>y</sub> is 0 after the insert); new part ids; flags and connector re-keyed; Undo removes the 8 parts and the 2 flags.
3. Insert a second time (Prevent overlap on): 16 parts, 0 overlaps, labels renumbered (L5…L8, PL3…, H2), 4 "not connected" flags.

#### How verified

- `node --check` of the 4 inline scripts: 0 errors.
- Browser (headless Chromium, KaTeX local): library suite **78/78** — save all / selected parts (only the flags between them), name clash on save (cancel / replace in place), Insert (properties, contacts, q, ids, labels, flags, connector, undo/redo), second insert (nearest free position, no overlap), Place… by click (group centre at the clicked point within snap; hint; Esc cancels), background-menu insert, Export single / selected / all (downloaded files checked), Rename (+ description, tags; clash refused), Duplicate, Delete (cancel / confirm), search, Import library (keep both → "(2)", unique ids; replace), Import project file (named after the project; unnamed → file name), invalid JSON / other schema / newer library or project version refused with the library unchanged, corrupt stored library (message, save refused, stored text untouched), one unreadable entry (message), newer stored version (message), quota exceeded (message, unchanged), project autosave and Save file format unchanged, main opens the branch-saved project and runs with `spc_library_v1` present, print report HTML identical main vs branch, 400 px no horizontal scroll, no console errors.
- Main vs branch (default example + 8 templates, in and mm): results, every output tab text (Section, Properties, Calc detail, Plastic, Torsion, Q & shear flow, Stresses, Method), saved model, drawing, full Validation list (117/117): **identical** in all 18 cases (strict text equality of every tab), no console errors.
- Existing browser suites re-run on the branch: Phase 1 UI 49/0, no-overlap 70/0, dimension editing 35/0, live fields 47/0, DXF export 24 files, 400 px, extra 13/13, rotate/flip parity 45 states identical; hole carry 26/2 and open-items UI 24/2 (the suites' stale "main:" checks, as in the previous PRs).
- Screenshots looked at: `lib_empty.png`, `lib_saved.png`, `lib_list.png`, `lib_insert_twice.png`, `lib_place_hint.png`, `lib_placed.png`, `lib_ctxmenu.png`, `lib_corrupt.png`, `lib_desktop.png`, `lib_400.png`.

#### Open items

- L-O1. Location: the library is at the end of the Templates tab (keeps the tab bar on one row). If the engineer prefers a separate "Library" tab, the input tab bar wraps to two rows at the 430 px panel unless the tab padding is reduced — decide.
- L-O2. **Closed 2026-10-12 (claude/sweep-spc): the export reminder exists.** The library lives in this browser's localStorage (shared `file://` origin in Chrome/Edge, like the other keys); clearing site data deletes it. Export all regularly to keep a copy.
- L-O3. **Resolved 2026-10-12 (L2, claude/sweep-spc).** Connector inputs left in `sf.conn` after undoing an insert (or deleting parts) stay in the project file keyed to contacts that no longer exist (pre-existing P2b behaviour for deleted parts; no effect on results).

---

## 2026-10-11 — PR: claude/spc-hss-contact (PR #124: https://github.com/mlococo88/All-Structural/pull/124)

### H1. Torsion: a plate in face contact with the flat of a rectangular HSS / tube is joined like the other face contacts (open item O1-O1 closed)   [CALCULATION CHANGE — torsion model: J of these sections (C<sub>w</sub> and the shear centre stay n/a for closed cells); no other result, key or file format changed]

Engineer's decision 2026-10-11: "Fix whatever you recommend and merge"; recommendation: treat it like the other face contacts.

#### Problem

HSS10X6X1/2 with a PL 10 × 1/2 on top gave "J n/a — elements of V1+V2 and link cross without a connection (contact switched off?)" although the contact was on. The face-contact step already combined the tube's top flat with the plate (t = 0.465 + 0.5 = 0.965 on the combined mid-plane, t<sub>p</sub>/2 = 0.25 in above the tube's centre line). The corner chord that continues from the end of the flat was then "re-attached" by **extending it along its own direction** up to the combined line — the rule used for a web or an angle leg meeting a stacked plate at 90°. The first corner chord leaves the flat at 7.5°, so the extension ran 0.25/tan 7.5° = 1.90 in **back along the combined element** and crossed the rigid link that carries the plate's overhang (false crossing → n/a). With no overhang (plate exactly as wide as the flat, end within the contact tolerance) nothing crossed, but the model was wrong: the two extended chords (t = 0.465) replaced the middle of the combined top wall and the combined element became two open branches (HSS10X6X1/2 + PL 4.14 × 1/2: J = 181.97 instead of 197.84 in⁴).

Affected: rectangular tubes / HSS with rounded corners (r > 0) whose flat is in face contact with a plate (or another flat part) that reaches the end of the flat — on top, on a side, wider than the tube, one side only, plates on two faces. A plate narrower than the flat (ends inside the flat) was already right and is unchanged; square-cornered tubes (90° corners) are unchanged.

#### Fix

`thinWall`, step 1 (face-contact stacks), re-attachment of element ends lying on a stacked plate's centre line. Anchor: `const par = Le === 0 || Math.abs(dot(de, st.nrm)) < 0.0087 * Le;`

An end of an element that (a) belongs to the **same part** as the stacked element, (b) lies at that element's **end** (within the contact tolerance) and (c) would be moved **along the stack by more than half its thickness** by the extension (a shallow-angle continuation such as a corner chord) now gets a **rigid link** (t = 0) across to the combined line at the zone end — the same treatment as a plate that continues from a combined zone on its own line. Every other end is handled exactly as before (perpendicular continuations such as angle heels and square tube corners move by 0 along the stack, so they are still extended; parallel ones are still linked). Contacts switched off on the Torsion tab are not stacked (unchanged `allowed()` test), so the switch is respected.

**Before:**
```js
              const par = Le === 0 || Math.abs(dot(de, st.nrm)) < 0.0087 * Le;
              if (par) { if (!endsSeen.some(x => len(sub(x, P)) < 1e-9)) { endsSeen.push(P); links.push({ p: P, q: Q, t: 0, parts: e.parts, link: true, src: 'link' }); } }
              else { const lam = (z.w - w) / dot(de, st.nrm); e[k] = add(P, mul(de, lam)); }
```
**After:**
```js
              const par = Le === 0 || Math.abs(dot(de, st.nrm)) < 0.0087 * Le;
              // the same part continuing from the end of its stacked element at a shallow angle (the corner chords of a
              // rectangular tube / HSS whose flat is in face contact): extending it along its own direction would run it back
              // along the combined element; it gets a rigid link across to the combined line at the zone end instead, as a
              // plate that continues on a different line does. Engineer's decision 2026-10-11 (O1-O1).
              const lam = par ? 0 : (z.w - w) / dot(de, st.nrm);
              const own = !par && e.parts.some(x => m.e.parts.includes(x)) && Math.min(Math.abs(s - m.lo), Math.abs(s - m.hi)) <= ltol && Math.abs(lam * dot(de, st.u)) > e.t / 2 + ltol;
              if (par || own) { if (!endsSeen.some(x => len(sub(x, P)) < 1e-9)) { endsSeen.push(P); links.push({ p: P, q: Q, t: 0, parts: e.parts, link: true, src: 'link' }); } }
              else { e[k] = add(P, mul(de, lam)); }
```
(The extension `add(P, mul(de, lam))` with `lam = (z.w - w) / dot(de, st.nrm)` is the same expression as before, so every extended end is bit-identical.)

Other edits:
1. `runValidation`: new group **19** after group 18 (anchor `// 19 plate in face contact with the flat of an HSS`), 4 checks (one closed cell; J plate on top; J plate on a long side; contact switched off = sum of the pieces). Groups 1–18 (117 checks) unchanged and in the same order.
2. `buildManual` → Torsion → "Connections": after "…where the combination changes, the lines are joined by a rigid link." added "A plate on the flat of a rectangular tube / HSS wall is combined with the flat the same way (the cell stays one cell); at the end of the flat the tube's rounded corner is joined to the combined line by a rigid link."

#### Governing provision

Thin-walled torsion as already used by the tool: Bredt single cell J = 4A<sub>m</sub>²/∮ds/t; open parts Σbt³/3 (AISC Design Guide 9, Seaburg & Carter 1997, as the tool already cites); plates in face contact combined into one element of Σt (engineer's decision 2026-10-10, entry O1). HSS geometry as the tool models it: t<sub>des</sub>, outside corner radius 2t<sub>des</sub>, centre-line corner radius 1.5t<sub>des</sub> drawn as 6 chords per corner (AISC Shapes Database v16.0). No formula, factor, unit or reference changed — only which centre-line elements the formula is applied to.

#### Check cases (hand calculation = Validation group 19)

HSS10X6X1/2: t = 0.465, B = 6, H = 10. Centre line a = B − t = 5.535, b = H − t = 9.535, r<sub>m</sub> = 1.5t = 0.6975, chord c = 2r<sub>m</sub> sin 7.5° = 0.182084 (24 chords, Σ = 4.370017), flats f<sub>B</sub> = a − 2r<sub>m</sub> = 4.14, f<sub>H</sub> = b − 2r<sub>m</sub> = 8.14.
A<sub>m,tube</sub> = ab − 4r<sub>m</sub>² + 24·½r<sub>m</sub>² sin 15° = 52.776225 − 1.946025 + 1.511005 = 52.341205 in². Tube alone: ∮ds/t = (2·4.14 + 2·8.14 + 4.370017)/0.465 = 62.21509, J = 4·52.341205²/62.21509 = **176.137** in⁴ (AISC 176; unchanged).
The combined wall (t + t<sub>p</sub> = 0.965) lies at Σt·w/Σt = t<sub>p</sub>/2 = 0.25 in outside the tube's centre line, so A<sub>m</sub> grows by f·0.25.

1. **PL 10 × 1/2 on top** (wider than the tube): A<sub>m</sub> = 52.341205 + 4.14·0.25 = 53.376205; ∮ds/t = 4.14/0.965 + (4.14 + 2·8.14 + 4.370017)/0.465 = 4.290155 + 53.311865 = 57.602020; J<sub>cell</sub> = 4·53.376205²/57.602020 = 197.8416; overhangs 2 × (5 − 4.14/2) = 2 × 2.93 in: J<sub>open</sub> = 5.86·0.5³/3 = 0.2442. **J = 198.086 in⁴. Before: n/a.** (Contact switched off: 176.137 + Roark 10 × 1/2 0.4035 = 176.541, unchanged.)
2. **PL 10 × 1/2 on a long (10 in) side**: A<sub>m</sub> = 52.341205 + 8.14·0.25 = 54.376205; ∮ds/t = 8.14/0.965 + (2·4.14 + 8.14 + 4.370017)/0.465 = 8.435233 + 44.709714 = 53.144947; J<sub>cell</sub> = 4·54.376205²/53.144947 = 222.5440; overhangs 2 × (5 − 4.07) = 2 × 0.93: J<sub>open</sub> = 1.86·0.125/3 = 0.0775. **J = 222.621 in⁴. Before: n/a.** (The 0.93 in overhangs are flagged b/t < 10, as any stocky open element.)
3. PL 4.14 × 1/2 on top (exactly the flat width): before 181.969 in⁴ (wrong model, see Problem), after 197.842 in⁴ = J<sub>cell</sub> of case 1 (no overhang).
4. PL 4 × 1/2 on top (narrower than the flat): 197.049 in⁴ before and after (bit-identical).

The tool reproduces cases 1 and 2 to 3e-17 and 7e-17 relative.

#### How verified

- `node --check` of the 4 inline scripts: 0 errors.
- Engine, main vs branch (Node, the engine block run in a VM): the 5,247 models of the O1 parity set (every single rolled shape, 2L, star, double channel, boxed channels, laced 2C/4L, cover-plated W/M/S/HP, boxes, girders, the engineer's model, 400 random plate assemblies and rotated copies): **5,247 bit-identical** (A, I, Z, S, J, C<sub>w</sub>, shear centre, r̄<sub>o</sub>², cells (A<sub>m</sub>, ∮ds/t, q), open rows, merges, junctions, elements).
- HSS sweep, every HSSR in the database (525 shapes × 7): plate narrower than the flat on top and on a side (1,050): 1,046 identical, 4 n/a → value (plate 0.5 in, wider than the flat of the tiny tubes); plate = flat width (525): 296 value → value (all larger, 1.019–1.248 ×, the wrong model of case 3), 225 n/a → value, 4 identical; plate = B on top, B + 4 on top, = H on a side (1,575): n/a → value; contact switched off (525): identical. No value → n/a anywhere.
- Browser (headless Chromium, KaTeX served locally), main vs branch, default example + 8 templates in in and mm: results, saved model, drawing and the text of every output tab identical except the Method tab (branch text = main text + the one added sentence, checked by string removal); Validation main 117/117, branch 121/121 with the first 117 identical; no console errors.
- Browser, new case: HSS10X6X1/2 + PL 10 × 1/2 on top / on the long side loaded as a project: J 198.086 / 222.621 in⁴, one closed cell (A<sub>m</sub> 53.376 / 54.376 in²), face-contact note "HSS1 + PL1", Q & shear flow: the contact is open (V·Q/I of the plate), A and I unchanged; contact unticked → 2 pieces, J 176.541 (same as main). Screenshots looked at: `branch_top_torsion.png`, `branch_side_torsion.png`, `branch_validation19.png`.

#### Other copies

None (the torsion engine exists only in this tool).

#### Open items

None new. O1-O1 closed.

---

## 2026-10-12 — PR: claude/sweep-spc (open-item sweep; PR #156: https://github.com/mlococo88/All-Structural/pull/156)

Engineer's instruction (2026-10-12): work through every open item using best judgment, and record anything that needs the engineer. Inventory section 26 lists 11 items. One code change (L2 below). Every other item is closed with evidence or left for the engineer, with a recommendation.

### L2 (L-O3). Stale connector inputs are left out of saved data   [saved data / code health — no change to any formula, computed property, storage key or file version]
- **Where:** new `persistModel(m)` just before `function autosave()`; `autosave()`; `saveFile()`; the project "Save" button in `buildProjPane`. Anchor: `function persistModel(m) {`.
- **Problem:** connector inputs in `sf.conn` are keyed by contact (`partId|partId`). When a part is deleted, or an insert is undone, its entries stayed in the autosave, the named project and the saved file, keyed to parts that no longer exist. There was no effect on results.
- **Change:**
  - When the model is written (autosave, named project, Save file), entries whose key does not name two existing parts are left out.
  - The model in memory is not changed. The undo snapshot holds only parts and contacts, so undoing a delete brings the part back and finds its connector inputs again.
  - Part ids are unique (`newId()` is time-based), so a stale key cannot attach to a new contact. The library already filtered keys this way (`libClean`, `inside`).
  - The file format is unchanged: fewer entries, same schema and version. Old files load unchanged.
- **Governing provision:** none (no engineering change); CLAUDE.md §5 (saved data: format unchanged, nothing a user can still reach is discarded).
- **Before / After:**
  1.
     - Before:
  ```js
function autosave() { lsSet(LS_AUTO, JSON.stringify(M)); }
  ```
     - After:
  ```js
/* Model as written to storage or a file: connector inputs (sf.conn) whose contact key names a part that no longer exists
   are left out (fix log L-O3). The model in memory keeps them, so undoing a delete still finds them. Results unaffected. */
function persistModel(m) {
  if (!m.sf || !m.sf.conn) return m;
  const ids = new Set(m.parts.map(p => p.id)), ks = Object.keys(m.sf.conn);
  const keep = ks.filter(k => { const s = String(k).split('|'); return s.length === 2 && ids.has(s[0]) && ids.has(s[1]); });
  if (keep.length === ks.length) return m;
  const conn = {}; keep.forEach(k => { conn[k] = m.sf.conn[k]; });
  return Object.assign({}, m, { sf: Object.assign({}, m.sf, { conn }) });
}
function autosave() { lsSet(LS_AUTO, JSON.stringify(persistModel(M))); }
  ```
  2.
     - Before:
  ```js
  const out = Object.assign({}, M, { _schema: SCHEMA, version: SCHEMA_VER, app: 'Section Property Calculator', savedAt: new Date().toISOString() });
  ```
     - After:
  ```js
  const out = Object.assign({}, persistModel(M), { _schema: SCHEMA, version: SCHEMA_VER, app: 'Section Property Calculator', savedAt: new Date().toISOString() });
  ```
  3.
     - Before:
  ```js
      p[n] = { t: Date.now(), d: JSON.parse(JSON.stringify(M)) };
  ```
     - After:
  ```js
      p[n] = { t: Date.now(), d: JSON.parse(JSON.stringify(persistModel(M))) };
  ```
- **Check case:** two plates in contact (keys `a|c` and `c|a` set). Autosave holds 2 entries. Delete plate c: autosave holds 0, memory still holds 2, `persistModel(M)` (what Save file writes) holds 0. Undo: autosave holds 2 again.
- **How verified:**
  - `node --check`: 4 scripts, 0 errors.
  - Headless Chromium (KaTeX 0.16.11 served locally from the npm package of the same version), main vs branch:
    - Validation tab: 121/121 pass on both, every row identical.
    - Default example and the 8 templates (box, box2c, coverW, dblL, dblC, girder, star, laced): A, I, J, C<sub>w</sub>, centroid and Z, the autosave JSON (part ids normalised) and the output text length are identical.
    - No console or page errors.
  - Branch-only scripted test: the check case above.
- **Other copies:** none.

### Items closed with evidence (no code change)
- **PR1-O2 (Q-tab "Cut at y" shows 6.4e-16):** already fixed in P2b (`qPosDisp`, see the 2026-10-10 claude/spc-shearflow entry). Re-checked on main: `qPosDisp(6.3869009956e-16)` → 0 and `qPosDisp(3.55363737868)` → 3.5536. Closed.
- **L-O2 (library only in browser storage):** the library pane already says "The library is kept in this browser; export it to a file to keep or move it.", and the quota message names "Export all". The inventory's default ("a reminder to export (exists)") is met. Closed.
- **P2b-O3 (thin-wall closed-cell shear flow approximate; n ≠ 1 cells and face-contact stacks n/a):** left as flagged ("thin-wall — verify" on the tab), per the inventory default. Closed as decided; reopen only if a refined cell model is wanted.

### Needs engineer (unchanged; each with a recommendation)
- **P2b-O4 (printed-spec check):** weld strength in the shear-flow check uses φ = 0.75 / Ω = 2.00, 0.60F<sub>EXX</sub>, throat 0.707w and no directional increase. Does this match AISC 360-16 Sec. J2.4 / Table J2.5 in your printed copy? Recommendation: keep (no directional increase is conservative for longitudinal welds).
- **P2a-O1 (printed-spec check):** confirm the equation numbers AISC 360-16 E4-8 (H), E4-9 (r̄<sub>o</sub>²) and F2-7 (r<sub>ts</sub>). They stay marked "verify" until then.
- **X-O1 (engineer's own CAD check):** AutoCAD MASSPROP product-of-inertia sign and principal-moment order, on first use with the 1 × 1 square (Method tab).
- **P2b-O1:** shear-flow sign with both V<sub>x</sub> and V<sub>y</sub>: confirm that V<sub>x</sub> is positive along +x (the "+" form, implemented). Recommendation: keep.
- **P2b-O2:** closed loops that are not cells are n/a unless the extra bearing contact is switched off. Is switching off non-structural bearing contacts the intended workflow? Recommendation: yes, keep.
- **PR1-O1:** the Validation tab prints machine-precision differences in exponent form (e.g. 2.2e-15). Recommendation: keep; they are the evidence of exact agreement.
- **L-O1:** the library stays at the end of the Templates tab rather than in its own tab. Recommendation: keep (the tab bar stays on one row at 430 px).

### Remaining open items
None besides the "Needs engineer" list above.

## 2026-10-18 — PR: claude/spc-d11-report — D11: slim calculation-sheet report and §6 links (Tier 1, display only; PR #290: https://github.com/mlococo88/All-Structural/pull/290)

- **Engineer request:** AUDIT.md D11 (2026-10-14); scope decided 2026-10-18: **slim report** for this tool (inputs → worked results, no D/C section). CLAUDE.md §6 "show the work and link to it". Format copied from Timber Beam Check (`/* D11 (2026-10-18): calculation-sheet report`) and Gusset Plate Rating.
- **Provision:** none. No formula, factor, unit, code reference or computed result changed. No storage key or saved format changed (`spc_autosave_v1`, `spc_projects_v1`, `spc_inputTab_v1`, `spc_preventOverlap_v1`, the project file, `M.ui.print` keys unchanged); no input field added.

### D11-1. Print report rebuilt in the calculation-sheet format
- **What changes for the user:** the output of **Print report** (button and dialog unchanged except two tick labels and the hint text). **Ctrl+P without the button is unchanged** (a blank page on main and on this branch: `PRINT_CSS` hides `#app` in print; see Open items).
- **Where:** `buildPrintReport()` replaced by the block from `/* D11 (2026-10-18): slim calculation-sheet report` to the end of `buildPrintReport()` (just above `START-UP`): new `SPC_TOOL`, `spcPageCSS()`, `spcApplyPageCSS(on)`, `spcRefs(sel)`, `spcResultsTable(cardMap)`. CSS: lines after `#printReport .prFoot{…}` in `PRINT_CSS` (anchor `/* D11 calculation sheet (2026-10-18)`). To re-apply by hand, copy that block and those CSS lines.
- **Before:** title box (Project, Job #, Member / description, Client, Prepared by, Checked by, Date, Units), sections "Section drawing and key properties" (drawing + key-property tiles), "Parts", Properties, Calc detail, Plastic, Torsion, Q, Stresses (cards numbered 1, 2, … per tab), appendices Validation and Method on new pages, a running header line `.prRunHdr`, `@page{margin:0.6in 0.55in}`, no references, contents or page numbers.
- **After:**
  - **Cover:** title, project, member / description, "Section properties — inputs and worked results"; title block Project / Project No. (`job`) / Calculated by (`designer`) / Date (`date`, else today, as before) / Checked by (`checker`) / Checked date ("—": no such field, **none added**) / Member / description / Client / Parts / Units; input errors; notes.
  - **References** (`spcRefs`, only what the printed sections and the Method tab cite; "edition: verify" where the tool states none): AISC Shapes Database v16.0 (rolled shapes or Method printed), AISC Design Guide 9 (Seaburg & Carter, 1997), Vlasov, Roark 7th Ed. Table 10.7 (Torsion or Method), AISC 360-16 Eq. E4-8, E4-9, F2-7 (Properties / Calc detail), J2.4 / Table J2.5 / J3 and AASHTO LRFD 6.13.2 (Q tab or Method), Trahair & Bradford / Kitipornchai & Trahair / SSRC Guide (Calc detail), Megson and Boresi & Schmidt (Q / Stresses).
  - **Numbered contents** with links. **Sections n** in order: Inputs (n.1 Units and calculation settings, n.2 Parts table, n.3 Part dimensions) → Section drawing → Properties → Calc detail → Plastic → Torsion → Q → Stresses → **Results summary** → appendices Validation, Method (new page). Subsections n.k = the tab's cards (`mkSec`) and, on the Plastic tab, its four worked blocks (Z<sub>x</sub>, Z<sub>y</sub>, Z<sub>1</sub>, Z<sub>2</sub>). Sections flow (no page break per section, engineer's PR1 decision kept). The tick "Drawing and key properties" is now "Section drawing", "Parts table" is "Inputs (units, parts, dimensions)" (same keys `sum`, `parts`).
  - **Inputs** shows the Part geometry table once (Calc detail "Part geometry" then reads "Listed in the Inputs section … see §1.3", as Properties "Parts" already did, now "see §1.2"). `partGeomTable()` is the former inline table of `buildCalc` → `'cG'`, moved into a function unchanged.
  - **Results summary:** the Section tab's key-property tiles (same values, same `nf` format: A, x̄, ȳ, I<sub>x</sub>, I<sub>y</sub>, I<sub>xy</sub>, I<sub>1</sub>, I<sub>2</sub>, θ<sub>p</sub>, S, Z<sub>x</sub>, Z<sub>y</sub>, r, J, C<sub>w</sub>, x<sub>o</sub>, y<sub>o</sub>) as a table with a "Worked in: see §n.k" column. The tiles themselves are no longer printed. No D/C line anywhere (the Q tab's own optional connector D/C table prints only when that tab is ticked, as before).
  - **Print header / footer** (`spcPageCSS`, `<style id="spc-page">` filled while the report exists, emptied in `cleanup`): letter, margins 0.95/0.6/0.7/0.6 in; top "Project No / Description" (member, else project), "Computed By / Checked By", "Date / Date" (checked date "—"); bottom "<project> (Section Property Calculator)" and "Page X of Y". The off-screen width check (`fitPrintWidths`, 7.1 in) still fits (7.3 in printable).
  - The Results summary is kept on one page (`prKeepBlk`).

### D11-2. §6 links ("Worked in"; "see §n.k" in the report)
- **Helpers** after `errPanel()` (anchor `/* ---- D11 links (CLAUDE.md §6, 2026-10-18)`): `SPC_CARDS`, `spcTabName`, `spcCardTxt`, `spcLink`, `spcWorkedIn`, `spcGoto` and one document click handler for `a.wkA` (ignored inside `#printReport`). CSS after `#printReport{display:none}` (`.wkLink`, `a.wkA`, `.wkFlash`).
- **New lines** (one small "Worked in:" line each): Section tab under the key-property tiles (A → Calc detail · Parallel-axis table; x̄, ȳ → Centroid; I, S, r → Moments of inertia; I<sub>1</sub>, I<sub>2</sub>, θ<sub>p</sub>, r<sub>min</sub> → Principal axes; Z<sub>x</sub>, Z<sub>y</sub> → Plastic; J → Torsion · J; C<sub>w</sub>, x<sub>o</sub>, y<sub>o</sub> → Torsion · Shear centre; Q cut → Q tab when the cut is on); Properties cards pGeo, pEl, pPr, pPl, pTo, pMohr, pBk, pKern, pWt → the Calc detail / Plastic / Torsion card or block that works them.
- **Link targets on the Plastic tab:** `buildPlas`, the four `blk(…)` calls now end in `.setAttribute('data-secid', 'plZx')` (`plZy`, `plZ1`, `plZ2`). Before: `blk('Z<sub>x</sub> — bending about the x axis (PNA horizontal)', R.plX, 'y');` After: `blk(…, R.plX, 'y').setAttribute('data-secid', 'plZx');`.
- **Click:** opens the tab, expands the card if collapsed, scrolls it under the tab bar, flashes it (`M.ui.outTab` saved as a tab click does).
- **Report:** each link reads "see §n.k"; a target left out of the printout reads "see the <Tab> tab (<card>; not in this printout)". Not linked: the strip under the header (A, I<sub>x</sub>, I<sub>y</sub>, J), a status line.

### Check case (default project: W21X62 + C15X33.9 cap, no project data)
- Report: 19 letter pages (main: 13; the cover, references and contents add 3, the larger header/footer margins and the Results summary the rest): cover; references + contents (2 pp.); §1 Inputs (1.1–1.3); §2 Section drawing; §3 Properties (3.1–3.10); §4 Calc detail (4.1–4.10); §5 Plastic (5.1–5.4); §6 Torsion (6.1–6.3); §7 Results summary; §8 Method.
- Hand check from the per-part table (§4.1): ΣnA = 18.043 + 9.9 = 27.943 in²; ΣnAȳ = 0 + 9.9 × 10.03 = 99.3 in³ → ȳ = 99.3 / 27.943 = 3.5536 in (§4.2); d<sub>y</sub> = −3.5536 (W1), 6.4767 (C1); I<sub>x</sub> = ΣnI<sub>xo</sub> + ΣnAd<sub>y</sub>² = (1,310.8 + 9.8359) + (18.043 × 3.5536² = 227.86, + 9.9 × 6.4767² = 415.28) = 1,320.6 + 643.13 = **1,963.8 in⁴** (§4.3; Results summary "I<sub>x</sub> 1,963.8 in⁴ see §4.3"). Same as origin/main and as the C1 check case above.

### How verified (Tier 1)
- `node tests/check-syntax.mjs "Section Property Calculator.html"`: 4 scripts pass. No other tests exist for this tool.
- `node tests/compare.mjs --tool page --file "Section Property Calculator.html"`: page.text differs only by the new "Worked in" line (identical with it removed); page.storage differs only in the random part ids (identical with ids normalised). KaTeX is not in the kit (blocked on both sides, same 2 messages).
- Main vs branch, headless Chromium (Playwright, KaTeX 0.16.11 from its npm package): default; templates girder, double angle, box of 2 channels + 2 plates (project data, Q cut V = 50, stresses, every section ticked), cover-plated W14X90 in mm; 6 × 10 plate; no parts. Every computed value (A, centroid, I, I<sub>xy</sub>, I<sub>1,2</sub>, θ<sub>p</sub>, S, Z incl. PNA and halves, r, shape factors, J, C<sub>w</sub>, x<sub>o</sub>, y<sub>o</sub>, per-part rows, stress maxima), the text of all 9 tabs (less the "Worked in" lines) and the saved model identical; building the report leaves `R` unchanged; 0 console errors or warnings.
- Report PDFs (print media, `preferCSSPageSize`): 19 / 19 / 18 / 26 / 19 / 18 / 8 pages; every internal link resolves (77 in the default case); 0 KaTeX errors; pages looked at (cover, references and contents, Inputs and drawing, Properties, Calc detail, Torsion and Results summary, Q). With Calc detail and Inputs unticked the links read "not in this printout" and Properties prints the parts table itself. `window.print` stubbed: the header/footer style is present while printing and emptied after `afterprint`.
- In the app: all 24 "Worked in" links of the Section and Properties tabs open the right tab with the target visible, expanded (also from collapsed) and flashed.
- **Other copies:** none (tool-specific).

### Open items (noticed, not changed)
- **Checked date:** no such field; title block and header print "—". Add an optional `project` field (absent until typed)? Recommendation: only if wanted.
- **Ctrl+P without Print report prints a blank page** (unchanged, as in Timber Beam Check). Leave, or print the screen when no report exists?
- **Values shown with their formula but not worked with numbers anywhere:** I<sub>p</sub> = I<sub>x</sub> + I<sub>y</sub>, r<sub>1</sub>, S<sub>1</sub> = I<sub>1</sub>/c<sub>2,max</sub>, S<sub>2</sub> (c<sub>1,max</sub>, c<sub>2,max</sub> are not shown), the extents and c values (Properties tab). Showing their substitution would add calculation content; not done. Decide whether S<sub>1</sub>, S<sub>2</sub> should be worked on Calc detail.
- **Report length:** default 19 pages (was 13). The section ticks are unchanged; the Method appendix (ticked by default) is the last 5 pages.

## 2026-10-19 — PR: claude/aashto-ed-secprop — References: AASHTO LRFD stated as 10th Ed. (2024) (wording only, no result change; PR #325: https://github.com/mlococo88/All-Structural/pull/325)

Engineer decision 2026-10-19 ("follow the owner"): tools without an owner setting state AASHTO LRFD **10th Ed. (2024)**. This tool has no owner setting; its AASHTO row in the printed references said "edition: verify".

### ED1. References row "AASHTO LRFD"   [wording] [no result change]
- **Where:** `spcRefs(sel)`. Anchor: `rows.push(['AASHTO LRFD',`.
- **Before:**
  ```js
  if (ok && sel.q || man) rows.push(['AASHTO LRFD', 'Art. 6.13.2 (fasteners, optional connector check; strength per fastener supplied by the user); edition: verify.']);
  ```
- **After:**
  ```js
  if (ok && sel.q || man) rows.push(['AASHTO LRFD', 'Bridge Design Specifications, 10th Ed. (2024): Art. 6.13.2 (fasteners, optional connector check; strength per fastener supplied by the user).']);
  ```
- **Articles checked against AASHTO LRFD 10th Ed. (2024)** (every AASHTO LRFD item the tool cites; same number and same subject): Art. 6.13.2 (bolted connections; the tool computes no AASHTO resistance, the user enters the strength per fastener); Art. 6.13.2.6 (spacing of bolts, incl. 6.13.2.6.2 sealing and 6.13.2.6.3 stitch bolts; listed as "not checked" in the method text); Art. 6.6.1 (fatigue; listed as "not checked"). None is in the 10th Ed. list of changed articles at the level the tool cites. "edition: verify" stays on the non-AASHTO rows (Vlasov, Wagner β, Megson, Boresi & Schmidt).
- **Governing provision:** as above. No formula, factor or unit changed.
- **Saved data:** none (`spc_autosave_v1` and project format unchanged).
- **Check case:** `spcRefs({man:true})` main vs branch: the AASHTO row is the only difference (text above).
- **How verified (Tier 0):** `node tests/check-syntax.mjs "Section Property Calculator.html"`: all scripts pass. `node tests/compare.mjs --tool page --file "Section Property Calculator.html"`: page text identical; storage differs only in the random part ids of the autosave (`parts[i].id`, generated on every load, the same between two runs of main). The result object `R` main vs branch, with the part ids normalised: identical (0 differences). The 2 console errors are the KaTeX CDN files the test kit does not serve (same on main).
- **Other copies:** none.
- **Open items:** none.


## 2026-11-01 — PR: claude/rpt-secprop — Report output tab in the shared report viewer (SPRP; slim report by topic; display only, no calculation change) (PR #552: https://github.com/mlococo88/All-Structural/pull/552)

Line numbers are approximate; search for the anchor text. Every code site is tagged `SPRP`.

### SPRP. "Report" output tab (shared/report.js, shared/steps.js)   [display only]
- **Engineer request (2026-11-01, report rollout plan):** a slim report grouped by topic, with the long parts tables collapsed. It uses the shared viewer of Spread Footing, Timber Beam Check and the Steel Bridge app: navigation tree, §n.m, search, collapse / expand, see-links, links to the tool's tabs, and print with a title block (no client / owner cell), running header and page numbers.
- **Coordinator decisions recorded:**
  - The D11 "Print report" (header button, `openPrintDialog` / `buildPrintReport`) is unchanged.
  - Step values are values of `R` (and of `ext('bk')` / `ext('w')`, as the Properties tab shows them), converted to the display units with `toD()`. They are shown with the significant figures of the settings, as `nf`.
  - Only the substitution strings are formatted (`nt`, as the Calc detail tab). The rows of sums in the parallel-axis substitutions are summed from `R.rows`, as the Calc detail tab does.
  - The tool has no checked-date field, so "Checked date" shows "—". No new saved field.
- **Loads:** `<script src="shared/steps.js">` and `<script src="shared/report.js">` after KaTeX. The `shared` folder must be next to the file.
- **Code:**
  - `OUT_TABS`: `['rpt', 'Report']` appended. `BUILDERS`: `rpt: buildReport`.
  - A new block before START-UP (anchor `REPORT tab (SPRP, 2026-11-01)`):
    - `sprModel()` returns `{ model }`.
    - `sprS()` makes one step in display units; `sprTopics()` groups them.
    - `buildReport(pg)` mounts the viewer.
    - `sprGoto()` handles the tab links; a `beforeprint` listener handles Ctrl+P.
- **Sections and topics:**
  1. Summary: key properties table, each value linked to its step; model warnings.
  2. Inputs:
     - project and settings;
     - **Parts** table (a closed lazy table when there are more than 3 parts);
     - **Part geometry** (a closed lazy table when there are more than 3 parts).
  3. Area, centroid and moments of inertia:
     - topics: [area and centroid A, x̄, ȳ] [moments of inertia I_x, I_y, I_xy, I_p, parallel-axis sums];
     - **Parallel-axis table** (always a closed lazy table: 13 columns).
  4. Section moduli and principal axes, with the Mohr's circle figure:
     - [extreme fibres c, S_x,top/bot, S_y,left/right, r_x, r_y];
     - [principal axes I_1, I_2, θ_p, S_1, S_2, r_1, r_min].
  5. Plastic moduli:
     - [Z_x, Z_y, Z_1, Z_2 with PNA and A_1 d_1 + A_2 d_2];
     - [shape factors].
  6. Torsion, buckling parameters and weight (thin-wall approximation; verify):
     - [J, C_w, x_o, y_o, r̄_o, H, r_ts];
     - [weight per length].
  7. Notes and references: project notes, warnings, `spcRefs`.
- **Collapsed tables:** they use the lazy tables of `shared/report.js` (`{ type: 'table', lazy: true, title }`, added on main 2026-11-01 for Concrete Beam Capacity). The table is shown closed with its row count, built when opened, and filled in print.
- **Print:** the closed tables print in full. Ctrl+P on the Report tab prints the report. `PRINT_CSS` hides `#app` in print, so the report goes into `#rp-print`. Other tabs are unchanged.
- **Saved data:** no key or format change. `M.ui.outTab` may now be `'rpt'`; an older copy of the tool falls back to Section through `curTab()`. Collapsed state is in memory only.
- **How verified (headless Chromium, KaTeX 0.16.11 served locally):**
  - 7 projects: default, girder, double angle, box with 2 channels plus project fields, cover-plated W in mm, rectangle, empty.
  - 32 to 38 steps in 8 topics; 0 unresolved or duplicate references; 0 KaTeX errors (after the θ_p unit was changed from `^{\circ}` to `deg` during development); no raw TeX; no NaN / undefined.
  - 28 to 30 step values per project equal `toD(R…)` exactly: A, x̄, ȳ, I_x, I_y, I_xy, I_p, c, S, r, I_1, I_2, S_1, S_2, r_min, Z_x, Z_y, Z_1, Z_2, shape factors, J, C_w, r̄_o, H. The Properties tab shows the same numbers (`nf`).
  - `R` is unchanged by building the report. 0 console errors. The empty project shows the input-error panel.
  - Ctrl+P prints the report alone, with the collapsed parallel-axis table in full. Ctrl+P on another tab does not print the report.
  - origin/main vs the branch: the text of the 9 other tabs, the governing strip and the saved model are identical (11 texts each).
  - `node tests/check-syntax.mjs` passes.
- **Check case (template "box2c", 4 parts):** A = 24.095 in², I_x = 726.41 in⁴ = 257.66 + 468.75 (Σ n I_xo + Σ n A d_y²), I_y = 368.15 in⁴, J = 499.74 in⁴. These are the same as the governing strip and the Properties tab.
- **Other copies:** none. `shared/README.md` lists the tool.

Diff (`Section Property Calculator.html`, `git diff -U0` against origin/main):

```diff
diff --git a/Section Property Calculator.html b/Section Property Calculator.html
index 56a8a3f..13f8372 100644
--- a/Section Property Calculator.html	
+++ b/Section Property Calculator.html	
@@ -8,0 +9,3 @@
+<!-- SPRP: shared worked steps and the shared report viewer (classic scripts, relative path: keep the shared folder next to this file) -->
+<script src="shared/steps.js"></script>
+<script src="shared/report.js"></script>
@@ -5453 +5456 @@ function wireKeys() {
-const OUT_TABS = [['sec', 'Section'], ['props', 'Properties'], ['calc', 'Calc detail'], ['plas', 'Plastic'], ['tors', 'Torsion'], ['q', 'Q & shear flow'], ['stress', 'Stresses'], ['val', 'Validation'], ['man', 'Method']];
+const OUT_TABS = [['sec', 'Section'], ['props', 'Properties'], ['calc', 'Calc detail'], ['plas', 'Plastic'], ['tors', 'Torsion'], ['q', 'Q & shear flow'], ['stress', 'Stresses'], ['val', 'Validation'], ['man', 'Method'], ['rpt', 'Report']];   // rpt: SPRP
@@ -5468 +5471 @@ function buildTabBar() {
-const BUILDERS = () => ({ sec: buildSec, props: buildProps, calc: buildCalc, plas: buildPlas, tors: buildTors, q: buildQ, stress: buildStress, val: buildValid, man: buildManual });
+const BUILDERS = () => ({ sec: buildSec, props: buildProps, calc: buildCalc, plas: buildPlas, tors: buildTors, q: buildQ, stress: buildStress, val: buildValid, man: buildManual, rpt: buildReport });   /* rpt: SPRP */
@@ -7129,0 +7133,143 @@ async function buildPrintReport(opts) {
+/* =====================================================================
+   REPORT tab (SPRP, 2026-11-01): a slim calculation report in the shared viewer (shared/report.js: navigation tree,
+   numbered sections §n.m, collapse / expand, search, Print with a title block, running header and page numbers),
+   grouped by topic (SharedSteps.group). Every value is a value of R (or of ext('bk') / ext('w'), as the Properties tab
+   shows them), converted to the display units with toD() and shown with the significant figures of the settings;
+   only the substitution strings are formatted (nt, as the Calc detail tab). The long parts, part-geometry and
+   parallel-axis tables start closed (lazy tables of shared/report.js: opened on a click, printed in full). Nothing is saved:
+   the report is rebuilt from R whenever the tab is shown. The D11 "Print report" (header) is unchanged.
+   ===================================================================== */
+const SPRP = { closed: new Set(), api: null, doc: null };
+const sprU = k => String(un(k) || '').replace(/²/g, '^{2}').replace(/³/g, '^{3}').replace(/⁴/g, '^{4}').replace(/⁶/g, '^{6}').replace(/·/g, '-');   // display unit as step notation
+const sprD = (v, k) => { const x = toD(v, k), p = (M.settings && M.settings.prec) || 5; if (!isNum(x) || x === 0) return 3; return Math.min(10, Math.max(0, p - 1 - Math.floor(Math.log10(Math.abs(+x.toPrecision(p)))))); };
+/* one step: value = the tool's value in display units (toD), decimals = the settings' significant figures (as nf) */
+const sprS = (id, label, sym, eq, sub, v, k, ref, note) => SharedSteps.step({ id, label, sym, eq, sub, value: toD(v, k), unit: sprU(k), d: sprD(v, k), ref: ref || '', note: note || '' });
+const sprC = (v, k) => ({ t: nf(v, k), n: true });
+const sprNot = s => String(s == null ? '' : s).replace(/<sub>(.*?)<\/sub>/g, (m, a) => '$_{' + a + '}$').replace(/<sup>(.*?)<\/sup>/g, (m, a) => '$^{' + a + '}$').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s*verify\s*$/, '');
+function sprTopics(list, opt) {
+  const L = list.filter(t => t.steps && t.steps.length), steps = [].concat(...L.map(t => t.steps));
+  const topics = L.map(t => { const q = SharedSteps.group(t.steps, [{ key: 'k', title: t.title, ref: t.ref, ids: () => true, res: t.res }], { strip: false })[0]; return { title: t.title, ref: t.ref || '', n: t.steps.length, cls: q.cls, chip: q.chip, res: q.res }; });
+  return Object.assign({ type: 'steps', scope: 'sp', steps, topics }, opt || {});
+}
+function sprModel() {
+  const p = M.project || {}, today = new Date().toISOString().slice(0, 10), T = R.tors || {}, bk = ext('bk') || {}, Wt = ext('w'), secs = [];
+  const sm = k => R.rows.reduce((s, r) => s + r[k], 0), sA = R.A, sAx = sm('Ax'), sAy = sm('Ay');
+  const tn = R.anyN ? ' (transformed, n-weighted)' : '';
+  /* ---------- 3. Area, centroid, moments of inertia (steps first: section 1 links to them) ---------- */
+  const T3 = [{ title: 'Area and centroid', ref: 'statics', res: /\.cy$/, steps: [
+    sprS('ac.A', 'Area' + tn + (R.anyHole ? ', net of holes' : ''), 'A', '\\sum n_{i} A_{i}', '', R.A, 'A'),
+    sprS('ac.cx', 'Centroid from the origin, x', '\\bar{x}', '\\frac{\\sum n_{i} A_{i} \\bar{x}_{i}}{\\sum n_{i} A_{i}}', '\\frac{' + nt(sAx, 'S') + '}{' + nt(sA, 'A') + '}', R.cx, 'L'),
+    sprS('ac.cy', 'Centroid from the origin, y', '\\bar{y}', '\\frac{\\sum n_{i} A_{i} \\bar{y}_{i}}{\\sum n_{i} A_{i}}', '\\frac{' + nt(sAy, 'S') + '}{' + nt(sA, 'A') + '}', R.cy, 'L')] },
+  { title: 'Moments of inertia about the centroid', ref: 'parallel-axis theorem', res: /\.Ix$/, steps: [
+    sprS('in.Ix', 'Moment of inertia about the centroidal x axis', 'I_{x}', '\\sum n_{i} (I_{xo,i} + A_{i} d_{y,i}^{2})', nt(sm('Ixo'), 'I') + ' + ' + nt(sm('Ady2'), 'I'), R.Ix, 'I'),
+    sprS('in.Iy', 'Moment of inertia about the centroidal y axis', 'I_{y}', '\\sum n_{i} (I_{yo,i} + A_{i} d_{x,i}^{2})', nt(sm('Iyo'), 'I') + ' + ' + nt(sm('Adx2'), 'I'), R.Iy, 'I'),
+    sprS('in.Ixy', 'Product of inertia (positive when the material is mainly in quadrants 1 and 3)', 'I_{xy}', '\\sum n_{i} (I_{xyo,i} + A_{i} d_{x,i} d_{y,i})', nt(sm('Ixyo'), 'I') + ' + ' + nt(sm('Adxdy'), 'I'), R.Ixy, 'I'),
+    sprS('in.Ip', 'Polar moment of inertia', 'I_{p}', 'I_{x} + I_{y}', nt(R.Ix, 'I') + ' + ' + nt(R.Iy, 'I'), R.Ip, 'I')] }];
+  /* ---------- 4. Section moduli, radii, principal axes ---------- */
+  const T4 = [{ title: 'Extreme fibres, elastic section moduli and radii of gyration', ref: 'S = I/c, r = √(I/A)', res: /\.rx$/, steps: [
+    sprS('sm.ct', 'Centroid to the top fibre', 'c_{top}', 'y_{max} - \\bar{y}', nt(R.bbox[3], 'L') + ' - ' + nt(R.cy, 'L'), R.ct, 'L'),
+    sprS('sm.cb', 'Centroid to the bottom fibre', 'c_{bot}', '\\bar{y} - y_{min}', nt(R.cy, 'L') + ' - ' + nt(R.bbox[1], 'L'), R.cb, 'L'),
+    sprS('sm.cl', 'Centroid to the left fibre', 'c_{left}', '\\bar{x} - x_{min}', nt(R.cx, 'L') + ' - ' + nt(R.bbox[0], 'L'), R.cl, 'L'),
+    sprS('sm.cr', 'Centroid to the right fibre', 'c_{right}', 'x_{max} - \\bar{x}', nt(R.bbox[2], 'L') + ' - ' + nt(R.cx, 'L'), R.cr, 'L'),
+    sprS('sm.Sxt', 'Elastic section modulus, top', 'S_{x,top}', '\\frac{I_{x}}{c_{top}}', '\\frac{' + nt(R.Ix, 'I') + '}{' + nt(R.ct, 'L') + '}', R.Sxt, 'S'),
+    sprS('sm.Sxb', 'Elastic section modulus, bottom', 'S_{x,bot}', '\\frac{I_{x}}{c_{bot}}', '\\frac{' + nt(R.Ix, 'I') + '}{' + nt(R.cb, 'L') + '}', R.Sxb, 'S'),
+    sprS('sm.Syl', 'Elastic section modulus, left', 'S_{y,left}', '\\frac{I_{y}}{c_{left}}', '\\frac{' + nt(R.Iy, 'I') + '}{' + nt(R.cl, 'L') + '}', R.Syl, 'S'),
+    sprS('sm.Syr', 'Elastic section modulus, right', 'S_{y,right}', '\\frac{I_{y}}{c_{right}}', '\\frac{' + nt(R.Iy, 'I') + '}{' + nt(R.cr, 'L') + '}', R.Syr, 'S'),
+    sprS('sm.rx', 'Radius of gyration about x', 'r_{x}', '\\sqrt{\\frac{I_{x}}{A}}', '\\sqrt{\\frac{' + nt(R.Ix, 'I') + '}{' + nt(R.A, 'A') + '}}', R.rx, 'L'),
+    sprS('sm.ry', 'Radius of gyration about y', 'r_{y}', '\\sqrt{\\frac{I_{y}}{A}}', '\\sqrt{\\frac{' + nt(R.Iy, 'I') + '}{' + nt(R.A, 'A') + '}}', R.ry, 'L')] },
+  { title: 'Principal axes', ref: 'Mohr’s circle', res: /\.I2$/, steps: [
+    sprS('pa.I1', 'Major principal moment of inertia', 'I_{1}', '\\frac{I_{x} + I_{y}}{2} + \\sqrt{\\left(\\frac{I_{x} - I_{y}}{2}\\right)^{2} + I_{xy}^{2}}', nt((R.Ix + R.Iy) / 2, 'I') + ' + ' + nt(Math.hypot((R.Ix - R.Iy) / 2, R.Ixy), 'I'), R.I1, 'I'),
+    sprS('pa.I2', 'Minor principal moment of inertia', 'I_{2}', '\\frac{I_{x} + I_{y}}{2} - \\sqrt{\\left(\\frac{I_{x} - I_{y}}{2}\\right)^{2} + I_{xy}^{2}}', nt((R.Ix + R.Iy) / 2, 'I') + ' - ' + nt(Math.hypot((R.Ix - R.Iy) / 2, R.Ixy), 'I'), R.I2, 'I'),
+    SharedSteps.step({ id: 'pa.th', label: 'Angle from +x to the major axis 1, counter-clockwise', sym: '\\theta_{p}', eq: '\\frac{1}{2} \\text{atan2}(-2 I_{xy}, I_{x} - I_{y})', sub: '', value: R.thp * 180 / Math.PI, unit: 'deg', d: 3 }),
+    sprS('pa.S1', 'Section modulus about axis 1 (c perpendicular to axis 1)', 'S_{1}', '\\frac{I_{1}}{c_{2,max}}', '', R.S1, 'S'),
+    sprS('pa.S2', 'Section modulus about axis 2', 'S_{2}', '\\frac{I_{2}}{c_{1,max}}', '', R.S2, 'S'),
+    sprS('pa.r1', 'Radius of gyration about axis 1', 'r_{1}', '\\sqrt{\\frac{I_{1}}{A}}', '\\sqrt{\\frac{' + nt(R.I1, 'I') + '}{' + nt(R.A, 'A') + '}}', R.r1, 'L'),
+    sprS('pa.r2', 'Least radius of gyration', 'r_{min}', '\\sqrt{\\frac{I_{2}}{A}}', '\\sqrt{\\frac{' + nt(R.I2, 'I') + '}{' + nt(R.A, 'A') + '}}', R.r2, 'L')] }];
+  /* ---------- 5. Plastic ---------- */
+  const zs = (id, lab, sym, pl, axis) => sprS(id, lab + ' (PNA at ' + axis + ' = ' + nf(pl.c, 'L') + ' ' + un('L') + (pl.flat ? '; in a gap with no material' : '') + ')', sym, 'A_{1} d_{1} + A_{2} d_{2}', nt(pl.Aup, 'A') + ' \\times ' + nt(pl.dUp, 'L') + ' + ' + nt(pl.Adn, 'A') + ' \\times ' + nt(pl.dDn, 'L'), pl.Z, 'S', '', 'A₁ = A₂ = A/2 = ' + nf(R.Ageo / 2, 'A') + ' ' + un('A') + '.');
+  const T5 = [{ title: 'Plastic section moduli', ref: 'equal-area plastic neutral axis', res: /\.Zx$/, steps: [zs('pl.Zx', 'Plastic modulus about x', 'Z_{x}', R.plX, 'y'), zs('pl.Zy', 'Plastic modulus about y', 'Z_{y}', R.plY, 'x'), zs('pl.Z1', 'Plastic modulus about the major principal axis', 'Z_{1}', R.pl1, 's₂'), zs('pl.Z2', 'Plastic modulus about the minor principal axis', 'Z_{2}', R.pl2, 's₁')] },
+    { title: 'Shape factors', ref: '', res: /\.SFx$/, steps: [
+      SharedSteps.step({ id: 'pl.SFx', label: 'Shape factor about x', sym: '\\frac{Z_{x}}{S_{x,min}}', eq: '', sub: '\\frac{' + nt(R.Zx, 'S') + '}{' + nt(Math.min(R.Sxt, R.Sxb), 'S') + '}', value: R.SFx, unit: '', d: 4 }),
+      SharedSteps.step({ id: 'pl.SFy', label: 'Shape factor about y', sym: '\\frac{Z_{y}}{S_{y,min}}', eq: '', sub: '\\frac{' + nt(R.Zy, 'S') + '}{' + nt(Math.min(R.Syl, R.Syr), 'S') + '}', value: R.SFy, unit: '', d: 4 })] }];
+  /* ---------- 6. Torsion, buckling parameters, weight ---------- */
+  const tor = [];
+  if (isNum(T.J)) tor.push(sprS('to.J', 'St. Venant torsion constant (thin-wall approximation' + (T.comps && T.comps.length > 1 ? ', Σ of ' + T.comps.length + ' separate pieces' : '') + ')', 'J', T.comps && T.comps.length === 1 && T.comps[0].Jc != null && T.comps[0].Jo != null ? 'J_{closed} + J_{open}' : '', T.comps && T.comps.length === 1 && T.comps[0].Jc != null && T.comps[0].Jo != null ? nt(T.comps[0].Jc || 0, 'I') + ' + ' + nt(T.comps[0].Jo || 0, 'I') : '', T.J, 'I', 'AISC Design Guide 9', (T.comps || []).map(C => C.method).filter(Boolean).join('; ')));
+  if (isNum(T.Cw)) tor.push(sprS('to.Cw', 'Warping constant (thin-wall approximation)', 'C_{w}', '\\int \\omega_{n}^{2}\\,t\\,ds', '', T.Cw, 'W', 'AISC Design Guide 9 App. C; Vlasov', T.cwMethod || ''));
+  if (T.sc) tor.push(sprS('to.xo', 'Shear centre from the centroid, x (shear centre at x = ' + nf(T.sc[0], 'L') + ' ' + un('L') + ' from the origin)', 'x_{o}', '', '', T.xo, 'L'), sprS('to.yo', 'Shear centre from the centroid, y (at y = ' + nf(T.sc[1], 'L') + ' ' + un('L') + ' from the origin)', 'y_{o}', '', '', T.yo, 'L'));
+  if (bk.sc) tor.push(sprS('bk.ro', 'Polar radius of gyration about the shear centre', '\\bar{r}_{o}', '\\sqrt{x_{o}^{2} + y_{o}^{2} + \\frac{I_{x} + I_{y}}{A}}', '\\sqrt{' + nt(T.xo, 'L') + '^{2} + ' + nt(T.yo, 'L') + '^{2} + \\frac{' + nt(R.Ix + R.Iy, 'I') + '}{' + nt(R.A, 'A') + '}}', bk.ro, 'L', 'AISC 360-16 Eq. E4-9 (equation number: verify)'),
+    SharedSteps.step({ id: 'bk.H', label: 'Flexural constant', sym: 'H', eq: '1 - \\frac{x_{o}^{2} + y_{o}^{2}}{\\bar{r}_{o}^{2}}', sub: '', value: bk.H, unit: '', d: 4, ref: 'AISC 360-16 Eq. E4-8 (equation number: verify)' }));
+  if (isNum(bk.rts)) tor.push(sprS('bk.rts', 'Effective radius of gyration (doubly symmetric I-shape)', 'r_{ts}', '\\sqrt{\\frac{\\sqrt{I_{y} C_{w}}}{S_{x}}}', '', bk.rts, 'L', 'AISC 360-16 Eq. F2-7 (equation number: verify)'));
+  const T6 = [{ title: 'Torsion and buckling parameters (thin-wall approximation)', ref: 'AISC Design Guide 9; AISC 360-16 Ch. E4, F2', res: /\.J$/, steps: tor }];
+  if (Wt && isNum(Wt.w)) T6.push({ title: 'Weight per length', ref: 'Σ A ρ', steps: [sprS('wt.w', 'Weight per length (net of holes; n does not change the weight)', 'w', '\\sum A_{i}\\,\\rho_{i}', '', Wt.w, 'wt')] });
+  /* ---------- 1. Summary ---------- */
+  const krow = (lab, v, k, key) => [lab, { t: isNum(v) ? nf(v, k) : 'n/a', n: true, key: isNum(v) ? key : undefined }, un(k)];
+  secs.push({ title: 'Summary', subs: [{ title: 'Key section properties', items: [{ type: 'kv', rows: [['Section', M.parts.length + ' part' + (M.parts.length === 1 ? '' : 's') + (p.member ? ' — ' + p.member : '')], ['Units', unitSys() === 'mm' ? 'mm, kN' : 'in, kip'], ['Significant figures', String((M.settings && M.settings.prec) || 5)]] },
+    { type: 'table', head: ['Property', 'Value', 'Unit'], rows: [krow('A' + tn, R.A, 'A', 'sp/ac.A'), krow('x̄, centroid from the origin', R.cx, 'L', 'sp/ac.cx'), krow('ȳ, centroid from the origin', R.cy, 'L', 'sp/ac.cy'),
+      krow('I_x', R.Ix, 'I', 'sp/in.Ix'), krow('I_y', R.Iy, 'I', 'sp/in.Iy'), krow('I_xy', R.Ixy, 'I', 'sp/in.Ixy'), krow('I_1 (major)', R.I1, 'I', 'sp/pa.I1'), krow('I_2 (minor)', R.I2, 'I', 'sp/pa.I2'),
+      ['θ_p (x → axis 1, CCW)', { t: ang(R.thp), n: true, key: 'sp/pa.th' }, '°'],
+      krow('S_x,top', R.Sxt, 'S', 'sp/sm.Sxt'), krow('S_x,bottom', R.Sxb, 'S', 'sp/sm.Sxb'), krow('S_y,left', R.Syl, 'S', 'sp/sm.Syl'), krow('S_y,right', R.Syr, 'S', 'sp/sm.Syr'),
+      krow('Z_x', R.Zx, 'S', 'sp/pl.Zx'), krow('Z_y', R.Zy, 'S', 'sp/pl.Zy'), krow('r_x', R.rx, 'L', 'sp/sm.rx'), krow('r_y', R.ry, 'L', 'sp/sm.ry'), krow('r_min', R.r2, 'L', 'sp/pa.r2'),
+      krow('J (thin-wall)', T.J, 'I', 'sp/to.J'), krow('C_w (thin-wall)', T.Cw, 'W', 'sp/to.Cw'), ...(Wt && isNum(Wt.w) ? [krow('Weight per length', Wt.w, 'wt', 'sp/wt.w')] : [])] },
+    { type: 'note', text: 'Each value links to the step where it is worked; the same values are on the [[tab:props|Properties]] tab.' + (R.anyN ? ' Transformed section: A, I, S, Z are in units of the reference material (n = 1).' : '') }].concat(R.warnings.length ? [{ type: 'note', warn: true, text: 'Check the model: ' + R.warnings.join(' ') }] : []) }] });
+  /* ---------- 2. Inputs ---------- */
+  const partsRows = R.rows.map(r => { const q = partById(r.id); return [r.lbl, partDesc(q), sprC(r.x, 'L'), sprC(r.y, 'L'), (+(+q.rot || 0).toFixed(3)) + '°', q.mir ? 'yes' : '', String(+(r.n).toPrecision(4)), sprC(r.A, 'A'), r.tab ? 'AISC tab.' : (q.type === 'shape' ? 'plate model' : 'geometry')]; });
+  const geoRows = M.parts.map(q => { const G = SPC.partGeom(q); return [q.lbl, (q.hole ? 'hole: ' : '') + (q.type === 'shape' ? G.desc + ' as plates' : SPC.TYPES[q.type].name), Object.keys(G.dims).map(k => k + ' = ' + nf(G.dims[k], 'L', 4)).join(', ') + (q.type === 'poly' ? (G.prims[0] ? G.prims[0].pts.length + ' vertices' : '') : '')]; });
+  secs.push({ title: 'Inputs', subs: [
+    { title: 'Project and settings', items: [{ type: 'kv', rows: [['Project', p.name || '—'], ['Member / description', p.member || '—'], ['Job #', p.job || '—'], ['Prepared by', (p.designer || '—') + (p.date ? ', ' + p.date : '')], ['Checked by', p.checker || '—'], ['Units', unitSys() === 'mm' ? 'mm, kN' : 'in, kip'], ['Parts', String(M.parts.length)]] },
+      { type: 'note', text: 'The parts are drawn on the [[tab:sec|Section]] tab. Units: ' + [un('L'), un('A'), un('S'), un('I')].join(', ') + '.' }] },
+    { title: 'Parts (' + R.rows.length + ')', items: [{ type: 'table', wide: true, lazy: R.rows.length > 3, title: 'Parts table', head: ['Label', 'Description', 'x (centroid)', 'y (centroid)', 'Rotation', 'Mirr.', 'n', 'A', 'Basis'], rows: partsRows }] },
+    { title: 'Part geometry (plate model)', items: [{ type: 'table', wide: true, lazy: M.parts.length > 3, title: 'Part dimensions', head: ['Part', 'Model', 'Dimensions'], rows: geoRows }] }] });
+  /* ---------- 3. ---------- */
+  const paRows = R.rows.map(r => [r.lbl, String(+r.n.toPrecision(4)), sprC(r.nA, 'A'), sprC(r.x, 'L'), sprC(r.y, 'L'), sprC(r.Ixo, 'I'), sprC(r.Iyo, 'I'), sprC(r.Ixyo, 'I'), sprC(r.dx, 'L'), sprC(r.dy, 'L'), sprC(r.Ady2, 'I'), sprC(r.Adx2, 'I'), sprC(r.Adxdy, 'I')]);
+  paRows.push({ cls: 'gov', cells: ['Σ', '', sprC(sm('nA'), 'A'), '', '', sprC(sm('Ixo'), 'I'), sprC(sm('Iyo'), 'I'), sprC(sm('Ixyo'), 'I'), '', '', sprC(sm('Ady2'), 'I'), sprC(sm('Adx2'), 'I'), sprC(sm('Adxdy'), 'I')] });
+  secs.push({ title: 'Area, centroid and moments of inertia', subs: [
+    { title: 'Area, centroid and moments of inertia', items: [sprTopics(T3), { type: 'note', text: 'Each part about its own centroid (in the section x–y directions), then transferred: d_x = $\\bar{x}_{i}$ − x̄, d_y = $\\bar{y}_{i}$ − ȳ. Holes have negative A. The same steps are on the [[tab:calc|Calc detail]] tab.' }] },
+    { title: 'Parallel-axis table (' + R.rows.length + ' parts)', items: [{ type: 'table', wide: true, lazy: true, title: 'Parallel-axis table', head: ['Part', 'n', 'n·A_i', '$\\bar{x}_{i}$', '$\\bar{y}_{i}$', 'n·I_xo', 'n·I_yo', 'n·I_xyo', 'd_x', 'd_y', 'n·A·d_y²', 'n·A·d_x²', 'n·A·d_x d_y'], rows: paRows }] }] });
+  /* ---------- 4.–6. ---------- */
+  let mohr = ''; try { mohr = mohrSVG(R.Ix, R.Iy, R.Ixy); } catch (e) { mohr = ''; }
+  secs.push({ title: 'Section moduli and principal axes', subs: [{ title: 'Section moduli, radii of gyration and principal axes', items: [sprTopics(T4)].concat(mohr ? [{ type: 'figure', svg: mohr, caption: 'Mohr’s circle of inertia (I horizontal, I_xy upward)' }] : []) }] });
+  secs.push({ title: 'Plastic moduli', subs: [{ title: 'Plastic section moduli and shape factors', items: [sprTopics(T5), { type: 'note', text: 'PNA: the line that divides the ' + (R.anyN ? 'n-weighted ' : '') + 'area into two equal halves; Z = A_1 d_1 + A_2 d_2 (distances from the PNA to the centroids of the halves). Plate model geometry (fillets neglected). The same steps are on the [[tab:plas|Plastic]] tab.' }] }] });
+  const t6 = T6.filter(t => t.steps.length);
+  secs.push({ title: 'Torsion, buckling parameters and weight', subs: [{ title: 'Torsion, buckling parameters and weight', items: (t6.length ? [sprTopics(t6)] : []).concat([{ type: 'note', warn: true, text: 'Thin-wall approximation — verify: J and C_w are computed on the centre-line model of the plates (thin-walled beam theory, AISC Design Guide 9; Vlasov); fillets are neglected.' + (isNum(T.J) ? '' : ' J: n/a — ' + (T.why || '') + '.') + (isNum(T.Cw) ? '' : ' C_w: n/a — ' + (T.cwWhy || '') + '.') + ' Worked on the [[tab:tors|Torsion]] tab.' }]) }] });
+  /* ---------- 7. Notes and references ---------- */
+  const notes = [];
+  if ((p.notes || '').trim()) notes.push({ type: 'note', text: 'Project notes (input): ' + String(p.notes).trim().replace(/\s*\n\s*/g, ' / ') });
+  R.warnings.forEach(w => notes.push({ type: 'note', warn: true, text: w }));
+  (T.warn || []).forEach(w => notes.push({ type: 'note', warn: true, text: w }));
+  if (!notes.length) notes.push({ type: 'note', text: 'No notes or warnings.' });
+  secs.push({ title: 'Notes and references', subs: [{ title: 'Notes and warnings', items: notes }, { title: 'References cited', items: [{ type: 'table', head: ['Reference', 'Provisions used'], rows: spcRefs({ props: true, calc: true, tors: true }).map(r => r.map(sprNot)) }] }] });
+  /* rich notation in tables and notes: I_x, n·A_i, d_y² … → $…$ (subscripts) */
+  const not = s => String(s == null ? '' : s).replace(/([A-Za-zθ])_([A-Za-z0-9]+(?:,[A-Za-z]+)?)/g, (m, a, b) => '$' + a + '_{' + b + '}$');
+  const cell = c => (c && typeof c === 'object') ? Object.assign({}, c, { t: not(c.t) }) : not(c);
+  secs.forEach((s, i) => s.subs.forEach((q, j) => { q.items.forEach(it => {
+    if (it.type === 'note') it.text = not(it.text); else if (it.type === 'figure') it.caption = not(it.caption);
+    else if (it.type === 'kv') it.rows = it.rows.map(r => [not(r[0]), not(r[1])]);
+    else if (it.type === 'table') { it.head = it.head.map(cell); it.rows = it.rows.map(r => Array.isArray(r) ? r.map(cell) : Object.assign({}, r, { cells: r.cells.map(cell) })); }
+    else if (it.type === 'steps') it.steps.forEach(st => { st.label = st.label.replace(/_/g, ''); st.note = String(st.note || '').replace(/_/g, ''); }); }); }));
+  return { model: { title: 'Section Properties — Calculation Report', subtitle: (p.name || 'Untitled') + (p.member ? ' — ' + p.member : ''), code: 'Section properties by the parallel-axis theorem; plastic moduli; thin-wall torsion (AISC Design Guide 9)',
+    info: [['Project', p.name], ['Project No.', p.job], ['Calculated by', p.designer], ['Date', p.date || today], ['Checked by', p.checker], ['Checked date', '']],
+    head: { left: 'Project No. ' + (p.job || '—') + ' — ' + String(p.member || p.name || 'Section').slice(0, 40), right: 'Computed: ' + (p.designer || '—') + ' ' + (p.date || today) + ' · Checked: ' + (p.checker || '—'), foot: (p.name || 'Untitled') + ' (Section Property Calculator)' },
+    sections: secs } };
+}
+function buildReport(pg) {
+  if (!window.SharedReport || !window.SharedSteps) { pg.appendChild(el('div', 'errBox', 'shared/report.js or shared/steps.js is not loaded: keep the shared folder next to this file.')); SPRP.api = null; SPRP.doc = null; return; }
+  let o;
+  try { o = sprModel(); } catch (e) { pg.appendChild(el('div', 'errBox', 'Report error: ' + esc(e && e.message))); SPRP.api = null; SPRP.doc = null; console.error(e); return; }
+  const tb = $('tabBar'), stick = tb && getComputedStyle(tb).position === 'sticky' ? tb.offsetHeight : 0;
+  SPRP.api = SharedReport.mount(pg, o.model, { closed: SPRP.closed, onGoto: sprGoto, stick });
+  SPRP.doc = SPRP.api.doc;
+}
+/* [[tab:…]] links of the report: an output tab (as its tab button) */
+function sprGoto(name) {
+  if (!OUT_TABS.some(t => t[0] === name)) return;
+  M.ui.outTab = name; autosave(); buildTabBar(); renderTab(); const op = $('outputPanel'); op.scrollTop = 0;
+  if (op.scrollHeight <= op.clientHeight + 1) window.scrollTo(0, $('tabBar').getBoundingClientRect().top + window.scrollY - 6);
+}
+/* Ctrl+P while the Report tab is shown prints the report alone (PRINT_CSS hides #app in print, so it goes into #rp-print); other tabs unchanged */
+window.addEventListener('beforeprint', () => {
+  if (!SPRP.doc || curTab() !== 'rpt' || document.body.classList.contains('rp-printing') || $('printReport')) return;
+  let box = $('rp-print'); if (!box) { box = document.createElement('div'); box.id = 'rp-print'; document.body.appendChild(box); }
+  box.innerHTML = '<div class="rp"><article class="rp-doc">' + SharedReport.html(SPRP.doc, { lazy: false }) + '</article></div>';
+  document.body.classList.add('rp-printing');
+});
+
```


## 2026-11-01 — PR: claude/rpt-secprop-print — Report tab: tab names kept in print (SPRP follow-up; display only)

- **Problem:** in the printed report (and with the in-app links hidden) five notes of the Report tab (SPRP, #552) lost their tab name. For example, "The same values are on the [[tab:props|Properties]] tab." printed as "…on the  tab.". The viewer hides in-app tab links in print (`.rp-go`), and the link text was the tab name.
- **Fix (`sprModel()`, notes):** the tab name is now plain text, and the link is a small "↗" after it: `[[tab:x|Name]] tab` → `Name tab[[tab:x| ↗]]`. This is the same form as Timber Beam Check and the ASCE 7-16 Load Generator. The 5 notes changed are the Properties, Section, Calc detail, Plastic and Torsion links.
- **Before → after (one of five):** `'… the same values are on the [[tab:props|Properties]] tab.'` → `'… the same values are on the Properties tab[[tab:props| ↗]].'`
- **No other change:** no value, step or calculation changed. No saved data changed.
- **Verified:** headless Chromium, box2c project. The print text has "on the Properties tab." and "on the Calc detail tab."; all earlier report checks still pass (references, KaTeX, values, main vs branch).

## 2026-11-02 — PR: [#687](https://github.com/mlococo88/All-Structural/pull/687) — PLIB: "Saved projects…" dialog (Open / Rename / Duplicate / Delete)   [display and storage only]
- **Before:** Project tab → Saved projects (this browser): Save (under Project name), drop-down + Open / Delete (`spc_projects_v1`,
  `{ name: { t, d } }`); header Open file… / Save file; Undo / Redo (geometry). No rename, no duplicate.
- **Where:**
  - after `<script src="shared/report.js"></script>`: `<script src="shared/projects.js"></script>` and `<script src="shared/projects-ui.js"></script>`.
  - before `/* ---- Project tab ---- */`: `let SPCPL` and `function spcPlibButton()` (anchor `/* PLIB (2026-11-02): "Saved projects…" dialog`):
    `mapStore(localStorage, LS_PROJ, { unpack: d, time: t, sort: 'saved' })`; dialog `open` = `loadModel(d)` (the Open button's path); a
    rename of the open project (Project name = old name) sets Project name to the new name; the inputs are rebuilt after every change.
  - `buildProjPane()`, after the `if (names.length) { … }` block: `{ const lb = spcPlibButton(); if (lb) row.appendChild(lb); }   /* PLIB */`.
- The tool's own Undo / Redo is unchanged.
- **Saved data:** keys `spc_projects_v1`, `spc_autosave_v1` and their formats unchanged; no new key.
- **How verified:** `node tests/smoke/project-library.mjs --tool spc`: ALL PASS (`SPCUI.res`, every computed result, identical to origin/main
  on load, after an input change, reopened on main's storage and opened from the dialog; the part ids, made from the clock on each load,
  are normalised before comparing; dialog byte-identical; quota; 390 px; no new console errors). `node tests/check-syntax.mjs`: pass.
- **Formulas, factors, units, code references:** none changed (§4 does not apply).
- **Entered demands:** the stress (P, M_x, M_y) and shear-flow (V_x, V_y) loads are entered directly; nothing added.

## 2026-11-02 — PR: claude/list-input-secprop, PR #694: https://github.com/mlococo88/All-Structural/pull/694 — Templates tab, My sections library, "Save to the library": Tags is a table with one box per tag (LIST)   [display only]
- **Why:** engineer decision 2026-11-02: no comma-separated inputs (`shared/list-input.js`, `fixlog/shared-list-input.md`, #681).
- **Where (1):** script tags, anchor `<script src="shared/projects-ui.js"></script>`. **Added after it:** `<script src="shared/list-input.js"></script>`
- **Where (2):** `buildLibPane()`, section `mkSec(P, 'libSave', …`. **Before:**
```js
    fRow(body, 'Tags', ti('lib_tags', 'optional, comma-separated', 'tags', 'Tags'), '');
```
  **After:**
```js
    const tg = el('div', 'libTagsHost'); fRow(body, 'Tags', tg, '');
    SharedListInput.mount(tg, { label: 'Tags', rows: SharedListInput.fromText(LIBF.tags), columns: [{ label: 'Tag', type: 'text', width: '12em', placeholder: 'optional' }],
      rowNumbers: false, cellAttrs: (inp, r) => tagField(inp, 'lib_tags.' + r), onChange: rows => { LIBF.tags = SharedListInput.toText(rows); } });
```
- **Behaviour:** `LIBF.tags` (screen only, never stored) stays the text "a, b"; `libSaveCurrent()` splits it at commas into the
  entry's `tags` array as before. Spaces inside a tag are kept ("crane runway" is one tag). After a save the form clears as before.
- **Not changed:** the Rename button's third prompt "Tags (optional, comma-separated)" is a browser prompt, not a box on the
  page; it stays as it is (a table there needs a dialog: question for the engineer).
- **Saved data:** the library entry's `tags` stays an array of strings (`spc_library_v1`, format unchanged).
  `tests/engine/list-input.test.mjs`: rows → text → the old split → the same array.
- **Check case:** default project, tags crane ↵ runway ↵ W21, Save to library → entry tags ["crane", "runway", "W21"], the same as
  typing "crane, runway, W21" in the old box on origin/main.
- **How verified:** `node tests/smoke/list-input.mjs --part secprop`: origin/main vs this branch, default project and the case
  above: the model, the results, the stored library (ids and times removed) and the text of the input and output panels
  identical; 0 console errors; 390 px no sideways scroll; screenshots looked at. `node tests/check-syntax.mjs` passes.
- **Formulas, factors, units, code references:** none (§4 does not apply).
- **Open items:** the Rename prompt's tags (above).

## 2026-11-02 — PR: claude/spc-rename-dialog, PR #709: https://github.com/mlococo88/All-Structural/pull/709 — My sections library: Rename opens one dialog (name, description, tags as a table) in place of three prompts (LIST)   [display only]
- **Why:** engineer decision 2026-11-02 (answer to the open item of PR #694): the Rename button opens a small dialog with the name
  and the tags as a `SharedListInput` table, replacing the comma-separated prompt. There is no separate "Edit tags" prompt; the
  description prompt is folded into the same dialog.
- **Where (1):** `buildLibPane()`, the Rename button. **Before:**
```js
        br.appendChild(btn('Rename', 'sm', () => {
          const nm = prompt('New name for "' + en.name + '":', en.name); if (nm == null) return; const n2 = nm.trim(); if (!n2) return;
          const all = libRead().entries; if (all.some(x => x.id !== en.id && libKey(x.name) === libKey(n2))) { alert('The library already has an entry named "' + n2 + '".'); return; }
          const d2 = prompt('Description (optional):', en.desc); const t2 = prompt('Tags (optional, comma-separated):', en.tags.join(', '));
          const out = all.map(x => x.id === en.id ? Object.assign({}, x, { name: n2, desc: d2 == null ? x.desc : d2.trim(), tags: t2 == null ? x.tags : t2.split(',').map(t => t.trim()).filter(Boolean), modified: libNow() }) : x);
          if (libWrite(out)) { toast('Saved "' + n2 + '"'); rebuildInputs(); }
        }, 'Rename (and edit the description and tags)'));
```
  **After:**
```js
        br.appendChild(btn('Rename', 'sm', () => libRenameDialog(en), 'Rename (and edit the description and tags)'));
```
- **Where (2):** new `libRenameDialog(en)` before `// insert an entry as a group:` (the overlay style of the Export DXF dialog):
  Name (selected on open), Description, Tags (one text box per tag, "+ Add", "×"), Save / Cancel. Enter in Name or Description
  saves; Escape, Cancel or a click outside closes without a change; the focus returns to the Rename button. Save applies the old
  rules: a blank name or a name another entry already has is refused (the message now shows in the dialog instead of an alert),
  description trimmed, `tags = toText(rows).split(',').map(t => t.trim()).filter(Boolean)` (the same array the old prompt gave),
  `modified = libNow()`.
- **Behaviour change (small):** with the prompts, cancelling the description or tags prompt kept that field and still renamed;
  in the dialog, Cancel changes nothing and Save writes the three fields as shown (prefilled with the entry's values).
- **Saved data:** `spc_library_v1` entries unchanged in format: `name`, `desc` strings, `tags` an array of strings.
  `tests/engine/list-input.test.mjs`: an unedited dialog saves the same tags array.
- **Check case:** an entry with tags crane, runway: Rename → the dialog shows two tag rows; name "Runway girder", description
  " W21 + C15 ", first tag removed, "W21 + C15" added → saved { name: "Runway girder", desc: "W21 + C15", tags: ["runway",
  "W21 + C15"] }. Saving the dialog unchanged gives the same library as accepting the three old prompts unchanged on origin/main.
- **How verified:** `node tests/smoke/list-input.mjs --part secpropren` (origin/main with the prompts accepted vs this branch with the
  dialog saved: model, results, stored library and panel text identical; the check case above; Escape closes; a blank name is
  refused; 0 console errors) and `--part secprop` (still passes). Screenshots of the dialog at 1400 and 390 px looked at (no
  sideways scroll). `node tests/check-syntax.mjs` passes.
- **Formulas, factors, units, code references:** none (§4 does not apply).

## 2026-11-03 — PR: claude/report-retire-secprop, PR #731: https://github.com/mlococo88/All-Structural/pull/731 (SPRX: the D11 print report ("Print report" → "Print report — select contents" dialog → `buildPrintReport` → `#printReport`) retired after porting what the Report tab lacked; Print report, Ctrl+P and the browser's Print print the Report from every tab; display only, no result change)

### SPRX-1. What the print report printed and the Report lacked, ported   [display] [no result change]
- **Engineer request (2026-11-03):** retire each tool's old print report by porting it in full into the Report tab (method of #715, #718, #722, #724, #726, #728, #729).
- **Compared:** the print report on origin/main (`SPCUI.buildPrintReport({ noPrint: true })`, `#printReport` in print media, KaTeX annotations read as TeX) against the Report (`#rp-print`, print media) on the branch, with KaTeX and without it. A number counts as present when the Report shows it, or more digits that round to it. Cases (scratch scripts):
  - def: the default project (W21X62 with a C15X33.9 cap), the dialog's default choice;
  - c2: title block and notes filled, plate girder PL 16 × 1 / PL 1/2 × 40 / PL 20 × 1-1/4, Q cut at y = 30 in with V = 120 kip, stresses P = 50, M_x = 500, M_y = 20, connection V_y = 120 kip, every dialog box ticked;
  - c3: mm display, 4 significant figures, L6X4X1/2 with PL 8 × 3/4 (n = 0.5) and a 1 in round hole, vertical Q cut, every box ticked.
- **Missing before:** 89 / 356 / 379 of 194 / 481 / 576 distinct numbers (def / c2 / c3), besides the print report's section numbers:
  - the tabs' content the Report does not repeat: the Properties tab (area and centroid, extents, moments of inertia, principal axes, plastic moduli, torsion tables, Mohr's circle values, flexural-torsional and lateral-torsional buckling parameters r̄_o, H, r_ts, kern), the Calc detail tab (parallel-axis tables (a) and (b), centroid, I, section moduli and principal-axes lines, part geometry, weight and coating area, r̄_o / H / r_ts, Wagner β_x, kern), the Plastic tab's PNA lines, the Torsion tab (contacts, J per piece, shear centre and C_w), and, when ticked, the Q & shear flow tab (Q at the cut, Q at stations, shear flow at each connection, connector check), the Stresses tab and the Validation table;
  - the section drawing (`printSVG`), the Method and assumptions text, the Results summary with the shear-centre rows, the title-block lines Member / description, Client, Parts, Units, the cover line, the front note and the footer;
  - the references the dialog's choice adds (Roark Table 10.7, AISC 360-16 J2.4 / J3 / Table J2.5, AASHTO LRFD 10th Ed. Art. 6.13.2, Wagner β_x, Megson Eq. 17.14, Boresi & Schmidt).
- **Ported (anchor `SPRX (2026-11-03): the D11 print report retired`, where the PRINT REPORT block was):**
  - `spxHarvest(sel)`: each tab the choice includes, built by its own builder exactly as `buildPrintReport` built it (`PRMODE` set: the Parts table once, the parallel-axis table in two parts, every connection; every card open; inputs turned into static text by `printStatic`), in a detached holder.
  - `spxWalk(root, scope, T)`: reads a built tab in order. A KaTeX formula becomes its TeX (`spxLite`: the built-in renderer's subset, for $…$ in text). Each card title or heading becomes the topic of its first item. Every worked equation line (`.eqb`: title, reference, lines, "where" table, result) is added unless the Report already has the line; with KaTeX it is a step equation, without KaTeX its TeX source (as the tab shows it offline). A table is added when it has a number or a row of text the Report lacks; a note when it has a sentence or a number the Report lacks; a figure when the Report has none with that caption (Mohr's circle is not repeated). Key-value tiles become a two-column table.
  - `spxRest(model, sel)`: puts each tab's items in a subsection "As printed: <dialog label> — tables, equations, notes and figures" of its Report section (Inputs, Area, centroid and moments of inertia, Plastic moduli, Torsion…), or in a new section in the print report's order (Section drawing, Properties, Q and shear flow, Stresses, Validation, Method and assumptions; `SPX_ORDER`).
  - `spxResults(keys)`: the Results summary table (same rows, values and format as `spcResultsTable`), each row with a § link to the Report step that works it; the summary notes. In Summary, subsection "Results summary".
  - `spxAbout(model)`: title block Member / description, Client, Parts, Units; the cover line, the front note ("see §n.k" reads "A § link") and the footer line, in Notes and references → "About this report".
  - References cited: `spcRefs` for the Report's own topics plus the dialog's choice (Q, stresses, Method).
  - `spxApply(model)` (called at the end of `sprModel`): the above, then removes a § link into a section an Include box left out (the value stays).
- **Include boxes** on the report bar (`spxControls` / `spxWire`): the dialog's ten choices (`PR_LABELS`), same defaults (`PR_DEFAULT`: Q, Stresses, Validation off), written to the same saved field `M.ui.print[id]` with `autosave()`, as the dialog did; no new key or format, no migration. A box that is off leaves out that tab's ported content and, for Inputs, Calc detail, Plastic and Torsion, the Report's own sections of that topic (`SPX_OWN`). Summary and Notes and references always print.
- **After:** in all three cases, with and without KaTeX, every number of the print report is in the Report except the print report's section numbers ("4.2 Centroid" …). Report: 0 unresolved references, 0 duplicate keys, no "NaN" / "undefined". Text the Report does not repeat: "TABLE OF CONTENTS" (the Report has its own contents), the front note's "see §n.k" sentence (reworded), the "Worked in" link labels (the Report links each value), the "Notes and assumptions:" label (the Report says "Project notes (input):").

### SPRX-2. Print report and dialog removed; Print prints the Report from every tab   [display]
- **Removed:** `openPrintDialog()` (the dialog, `#prOverlay`), `buildPrintReport()`, `printTables()`, `fitPrintWidths()`, `spcPageCSS()`, `spcApplyPageCSS()`, `spcResultsTable()` (replaced by `spxResults`), `PRINT_CSS` and its injection in `spcInit`, the `#printReport{display:none}` rule.
- **Kept:** `PR_LABELS`, `PR_DEFAULT`, `printSVG`, `PRMODE`, `printStatic`, `SPC_TOOL`, `spcRefs`. The `#prOverlay` print rule and the keydown guard on `$('prOverlay')` stay (no effect now).
- **Changed:**
  - "Print report" (header; tooltip updated) → `spxPrintAny()`: shows the Report (`SPX.tab`, not saved: `curTab()` returns it while printing, `M.ui.outTab` is unchanged) and prints it (`SPRP.api.print()`).
  - An inline `beforeprint` script before `shared/report.js` calls `window.spcPrintPrep` (Ctrl+P / the browser's Print from another tab), so the shared viewer's own `beforeprint` sets the running header and fills the lazy tables.
  - `afterprint` brings the tab of before back.
  - The Report's `beforeprint` handler no longer checks `#printReport`.
  - `buildStress`: the narrow-screen test `!$('printReport')` reads `!PRMODE` (same on screen; the full-size drawing for the Report, as the print report had).
  - Test hook `SPCUI.buildPrintReport` → `SPCUI.reportModel()` (the Report model).
  - With input errors (no results) there is no Report; Print prints the page as shown.
- **Governing provision:** none changed. No formula, factor, unit, code reference or computed value changed (CLAUDE.md §4).
- **Saved data:** no key or format change (`spc_autosave_v1`, `spc_projects_v1`, `spc_inputTab_v1`, `spc_preventOverlap_v1`). `M.ui.print` keeps its keys and defaults and is written only by an Include box, as by the dialog.
- **How verified:**
  - `node tests/check-syntax.mjs "Section Property Calculator.html"`: pass.
  - origin/main vs branch, def / c2 / c3, with KaTeX: the model and the results `SPCUI.model` / `SPCUI.res` (JSON; part ids normalised in def, they are time-based) identical; the text of all nine output tabs identical; localStorage identical on load, after visiting every tab, and after showing and printing the Report; no console errors.
  - Print routing from each of the 10 tabs, by `beforeprint` and by the button (20 paths per case): `#rp-print` holds the Report, `body.rp-printing` and the running header are set, the tab of before comes back, localStorage unchanged.
  - Include boxes: each writes only `M.ui.print` and leaves out its part; 0 unresolved references in every state. One Report build: about 70–90 ms (def).
  - Screenshots at 1400 and 390 px (no sideways scroll) and the printed PDF (c2, 33 pages) looked at.
  - `node tests/smoke/list-input.mjs --part secprop,secpropren`: all passed.
- **Other copies:** none.

## 2026-11-03 — PR: claude/spc-sheets (PR #753: https://github.com/mlococo88/All-Structural/pull/753) — Drawings tab: section and properties on 11 × 17 sheets at plot scale, DXF of the sheets, Print sheet / Print all sheets (SPDW; display only, no result change)

### SPDW. Drawings tab   [display only]
- **Request (engineer, approved):** sheet layouts as in Light Pole and Spread Footing: a Drawings view with a sheet selector, the zoomable
  preview, Download DXF (sheets), Print sheet, Print all sheets and the print note; the existing Export DXF (MASSPROP check) stays as it was.
- **Sheets** (B-size, 17 × 11 in, border and two-row title block, side by side in one DXF R12 file, model space, full size in the display
  units: inches, or millimetres with metric scales):
  1. SECTION AND PROPERTIES: the computed geometry (`R.parts[].G.prims`, the same polylines and circles as the MASSPROP DXF; holes and tube
     voids on SPC-HOLES, parts with n ≠ 1 on SPC-PARTS-N), centroid, principal axes when they are not x / y, dimensions of the overall
     width and height and of the centroid from the left and bottom extreme fibres (c_left, c_bottom of the Properties tab), part labels
     (label: description, n, AISC tab.) with leaders; to the right, the section-properties table (the Section tab's key results: A, x̄, ȳ,
     I_x, I_y, I_xy, I_1, I_2, θ_p, S_x top / bottom, S_y left / right, Z_x, Z_y, r_x, r_y, r_min, J, C_w, shear centre x_o, y_o) with
     the card that works each one (Calc detail, Plastic, Torsion). Scale: the smallest of FULL SIZE, 6" = 1'-0", 3" = 1'-0", 1 1/2", 1",
     3/4", 1/2", 3/8", 1/4", 1/8" = 1'-0" (mm: 1:1, 1:2, 1:5, 1:10, 1:20, 1:25, 1:50, 1:100) at which the section and the table fit.
  2. PARTS (NTS, paginated): the Properties tab's parts table (label, description, centroid x, y, rotation, mirrored, n, A, basis).
  - Values are formatted as the tabs show them (`nf`, `un`; units as ^2, ^3, ^4, ^6 in the DXF text); dimension text uses `nf` too.
  - Title block: PROJECT, PROJECT NO. (Job #), CALCULATED BY (Prepared by), DATE, CHECKED BY, CHECKED DATE (blank), SCALE, SHEET TITLE,
    MEMBER, DRAWN BY, SHEET n OF N, from the Project fields (which "Use shared project info" fills from `bridgeSuite.v1.projectMeta`).
  - Index table under the preview with links to the Section and Properties tabs, and the "Worked in" links of the Section tab.
- **Where:**
  - `<head>`: anchor `<script src="shared/list-input.js"></script>`, after it `<script src="shared/dxf.js"></script>` (new).
  - CSS: anchor `.tabPage{padding:10px 2px}`, after it `.spdwBar`, `.spdwBox`, `.spdwHead`, `.spdwIdx` (new).
  - `OUT_TABS`: before `['val', 'Validation'], ['man', 'Method'], ['rpt', 'Report']];   // rpt: SPRP`; after
    `['val', 'Validation'], ['man', 'Method'], ['dwg', 'Drawings'], ['rpt', 'Report']];   // rpt: SPRP; dwg: SPDW`.
  - `BUILDERS`: before `… man: buildManual, rpt: buildReport });`; after `… man: buildManual, dwg: buildDwg, rpt: buildReport });`.
  - New code after `exportDxf()` (anchor `DRAWINGS tab (SPDW, 2026-11-03)`): `SPDW_IN`, `SPDW_MM`, `SPDW`, `spdwU()`, `spdwBuild()`, `buildDwg(pg)`.
  - `SPCDXF` and the Export DXF dialog are not changed.
- **Saved data:** one new per-browser key `spc_dwgSheet_v1` (the sheet id shown). `M.ui.outTab` (saved with the project, as for every
  output tab) can now hold `'dwg'`; an older copy of the tool opens such a project on the Section tab (`curTab()` falls back to 'sec').
  No existing key or format changed.
- **Printing:** Ctrl+P and Print report still print the Report from every tab (SPRX), also from the Drawings tab.
- **Governing provision:** none (drawing output; every value is an existing result).
- **Check case:** a welded plate girder (flanges PL 16 × 1 at y = ±18.5 in, web PL 1/2 × 36): SECTION AND PROPERTIES at 1 1/2" = 1'-0"
  (k = 8): the top flange 16 × 1 in → 2.000 × 0.125 in = 144.00 × 9.00 pt, measured on the printed PDF 144.00 × 9.00 pt; overall 16" × 38",
  c_left 8", c_bottom 19"; A = 50 in^2, I_x = 12,899 in^4. Default project (W21X62 + C15X33.9): 3" = 1'-0" (in), 1:5 (mm).
- **How verified:**
  - `node tests/smoke/dxf-print-sheets.mjs --tool spc` (new entry): Print sheet 1 page 1224 × 792 pt, border on the page edge, the flange to
    scale; Print all sheets 2 pages 17 × 11; print box removed; Ctrl+P prints the Report (22 letter pages, no sheet); 0 console errors. PDFs
    and the preview screenshots (in and mm) looked at.
  - `SharedDxf.validate` passes on the sheets DXF (in and mm).
  - The Export DXF text (in / centroid and mm / origin), origin/main vs this branch: identical (date removed).
  - `node tests/smoke/project-library.mjs --tool spc`: ALL PASS (results and storage as origin/main).
  - `node tests/smoke/list-input.mjs --part secprop,secpropren`: the only difference is the new tab button "Drawings" in the output panel's
    text; with that button left out of the page text, all passed (results, M, saved text identical).
  - Page width at 390 and 768 px, on load and on the Drawings tab: 390 / 768 px (no sideways scroll), as origin/main.
  - `node tests/check-syntax.mjs`: passes.
- **Other copies:** none.

### Open items
- Part sizes are given by the part descriptions (labels), not by per-part dimension lines (stacked parts would overlap them).
- The Report does not include the drawing sheets (they print separately at their scale).

## 2026-11-03 — PR: claude/dxf-sheet-inset (PR #754: https://github.com/mlococo88/All-Structural/pull/754) — Drawings: the sheet's outer border 0.25 in inside the paper edge (SPDW-2; display only, no result change)

### SPDW-2. Outer border inset (engineer's decision)
- **Problem (engineer):** on a physical printer the outer border, printed on the page edge, is clipped.
- **Where:** the sheet function of the drawing build (anchor `SharedDxf.sheetBorder(D, L.br`): before `D.rect(L.br, ox, 0, ox + W, H);`, after `SharedDxf.sheetBorder(D, L.br, ox, W, H, P);`
  (shared/dxf.js: a rect 0.25 paper in inside the sheet's edge). The inner border, title block, drawing area, every drawn object and the
  plot scales are unchanged; the sheet is still 17 × 11 in.
- **Governing provision:** none (drawing output).
- **Check case:** welded girder (PL 16 × 1 flanges, PL 36 × 1/2 web), SECTION AND PROPERTIES at 1 1/2" = 1'-0" (1:8): top flange 2.000 × 0.125 in = 144 × 9 pt, measured 144.00 × 9.00 pt; 273 entities, 2 sheets. Display list origin/main vs branch: same entity count, scales and offsets; exactly one entity per sheet differs (the
  outer border, 0.25 in × scale inward on every side). Printed: the outer border at (18, 18)-(1206, 774) pt on the 1224 × 792 pt page.
- **How verified:** `node tests/smoke/dxf-print-sheets.mjs` (all tools), the display-list comparison, `node tests/check-syntax.mjs`.
- **Other copies:** shared/dxf.js sheetBorder (fixlog/shared-dxf.md).

### Open items
- None.

## 2026-11-05 — PR: claude/github-sync-rollout (PR #811: https://github.com/mlococo88/All-Structural/pull/811) (GHS: saved projects copied to a private GitHub repository; storage only, no result change)
- **Engineer:** the same saved projects on every device (`docs/github-sync-setup.md`; shared code `shared/github-sync.js`, fix log `shared-github-sync.md`; pilot Spread Footing, PR #808).
- **Where:** after `<script src="shared/projects-ui.js"></script>`, new `<script src="shared/github-sync.js"></script>`; in the PLIB block, `SharedProjectsUI.libraryDialog({` gets a first property `cloud:{tool:'section-property-calculator', …}` (anchor `GHS (2026-11-05): GitHub sync of this list`).
- **File on GitHub:** `projects/section-property-calculator/<name>.json`: `toFile` = `item.d` (the model already carries `_schema`, `version`, `app`; the export adds only `savedAt`), indent 2. **Download (fromFile):** `_schema === SCHEMA`; stored as `{t: Date.now(), d: file}`; Open then goes through the dialog's existing `open`.
- **Saved data:** `spc_projects_v1` and the autosave unchanged (key and format). With sync off nothing is written and no request is made.
- **How verified:** `node tests/smoke/project-library.mjs` for this tool (origin/main vs branch, sync off): ALL PASS. `node tests/smoke/github-sync-tools.mjs`: Save → file on GitHub; update with sha; a GitHub-only copy opened gives the same results as the saved project; 0 console errors.
- **Formulas, factors, units, code references:** none.

## 2026-11-05 — PR: claude/header-secprop (PR #825: https://github.com/mlococo88/All-Structural/pull/825) (SPHD: compact header; title block, project-file / DXF and shared-info buttons moved to the Project input tab; display only, no result change)
- **Engineer:** clean up the top of the page: the title-block inputs and the file / hand-off buttons go into the Project input tab; the header keeps the title, a read-only project line and the global actions.
- **Where / before → after** (nodes moved, not copied: every id, `data-fkey`, listener and saved field is the same):
  - `#hdr`: before title row (title, by-line, All tools; `.hdrBtns` Open file…, Save file, Export DXF, Print report), `#projGrid` (7 fields), `#projShare` (Use / Share project info). After: title row with `.hdrBtns#hdrActs` (`#hdrProj` "Project: <project> · <job #>" link, Print report).
  - `#inputPanel` starts with `<div id="prjPane">`: "Title block" (`#projGrid`, 2 columns, hint) and "Project file, DXF and shared project info" (`#projShare`: Project file: `#btnOpenHdr`, `#btnSaveHdr`; DXF: `#btnDxf`; Project info: `#btnUseShared`, `#btnShare`; one-line hints). The moved buttons get `class="btn sm"` (the light in-panel style).
  - `rebuildInputs()`: `const PJ=$('prjPane')` before `P.innerHTML=''`; `panes.proj.appendChild(PJ)` before `buildProjPane(panes.proj)`, so it is the first card of the Project tab.
  - New `spHdrProj()` (anchor `function spHdrProj() {`): `M.project.name · M.project.job` or "(untitled: enter it in the Project tab)"; called at the end of `buildProjHeader()` and on any `input` in `#inputPanel` (so the Project tab's Save-as name, which also writes `M.project.name`, updates it). `#hdrProj` click: `inTabSelect('proj', true)`, focus Project (at 820 px and below the input tabs are scrolled into view first).
  - CSS (anchor `/* SPHD (2026-11-05)`): the dark `#projShare` header button rules replaced by `#hdrActs`, `#hdrProj`, `#prjPane` and `#inputPanel #projGrid` rules.
  - Wording: Project tab hint "Use Save file / Open file (header)" → "(above)"; Templates tab "Project file (JSON)" button titles "same as … in the header" → "in the Project tab"; Method §11 "Export DXF (header)" → "Export DXF (Project tab)".
- **Decisions (pending engineer review):** the project line shows Project · Job #. Open file / Save file and Export DXF move to the Project tab with the title block (they are project-file and export actions, not global ones); Print report stays in the header.
- **Governing provision:** none (layout only).
- **Check case / how verified** (headless Chromium, origin/main vs branch, title typed "Route 6 Bridge", "Floor beam FB-2", "MassDOT", "J-4471", "MJL", "ABC", "2026-11-05"):
  - `SPCUI.res`, every localStorage key (autosave timestamps normalised) and the Report tab text: identical once the part ids (time-based, new on every load) are normalised; the only Report difference is the Method §11 wording above. Every typed value in the Report.
  - Drawings tab DXF (`SPDW.B.D.toDXF`, title block): identical.
  - Share project info: `bridgeSuite.v1.projectMeta` identical; Use shared project info fills the shared fields; reload of the autosave identical;
  - header shows "Project: Route 6 Bridge · J-4471"; the link opens the Project tab with Project focused (1920 and 390 px);
  - `project-library --tool spc`, `github-sync-tools --tool spc`, `dxf-print-sheets --tool spc`, `check-syntax`: pass. `list-input --part secprop`: the only new difference is the input panel's text (the moved title block); its output-text difference against its old reference (ee4f542, before the Drawings tab) is the same on main; no sideways scroll on any input tab at 390 / 768 px; 0 console errors;
  - before / after screenshots at 1920 and 390 px looked at.
- **Saved data:** no change.

## 2026-11-06 — PR: claude/standard-save-section-property (PR #850: https://github.com/mlococo88/All-Structural/pull/850) (STDS) — the standard save: header chip + Save + Saved projects…, "Save and open" card first in the Project tab, Save as, Ctrl+S   [display / save controls only; no result change]
- **Why:** engineer decision 2026-11-05 (standard save roll-out after the Spread Footing pilot #837). Uses `SharedProjectsUI.projectBar` (shared/projects-ui.js).
- **Header (`#hdrActs`):** before: `Project: <Project> · <Job #>` (read-only link to the Project tab) · Print report. After: chip `Project: <open saved project> ● saved / unsaved changes / not saved` (+ GitHub badge with sync on) · **Save (Ctrl+S)** · Saved projects… · Print report. The read-only project line `#hdrProj` is hidden (`hidden` attribute; `spHdrProj()` still fills it). The tool's own Undo / Redo (canvas toolbar, Ctrl+Z / Ctrl+Y) is unchanged.
- **Project tab:** a new first section **"Save and open"** in the static `#prjPane` (`#spcSaveCard`, survives `rebuildInputs()`): status line; Save · Save as… · Saved projects… · New; "File on this computer": Export JSON · Import JSON (`#btnSaveHdr` / `#btnOpenHdr`, same handlers, were "Save file" / "Open file…" in the "Project file" group); extra row: **New (empty)**; the two hint lines. The section "Project file, DXF and shared project info" → "DXF and shared project info" (its Project file group emptied). Removed from `buildProjPane`: the section "Saved projects (this browser)" (Name field = Project, Save, drop-down, Open, Delete, Saved projects…, the storage hint, New (example section), New (empty)); the Notes section's number moves down by one (input-panel numbering only). Templates tab, "Project file (JSON)": Save file / Open file… → Export JSON / Import JSON (same functions; Import asks first on unsaved changes). Method tab / Report §12 "Saved data": "Save file writes … Open file refuses …" → "Export JSON writes … Import JSON refuses …" (wording only). Library quota message: "save the section with Save file" → "Export JSON".
- **Code (anchor `function spcStdSave()`, called at the end of `spcInit()` after `fullRebuild()`):** `projectBar({ store: mapStore(localStorage,'spc_projects_v1', unpack d), snapshot: canon(persistModel(M) without ui), snapOf: canon(persistModel(migrate(copy of saved d)) without ui) (as loadModel leaves it), save(n): p[n] = { t: Date.now(), d: persistModel(M) }; setProjects(p) (the old Save's write), open: loadModel (as before), newProject: loadModel(defaultModel()) (the example section; New (empty): the same with no parts), displayName: M.project.name, exportFile (Save as → File: saveFile() under that name), importFile: #spcFile, fileButtons, extras: [New (empty)], header: #hdrActs before Print report, card: #spcSaveCard, renamed: the Project field follows a rename of the open project (as before), cloud: <unchanged GHS ctx.cloud> })`. `SPCPL = { store, dlg, pb }`. `openFileText`: after a successful `loadModel(d)`, `SPCPL.pb.setCurrent(null)` (an imported file is not the open saved project). `#btnOpenHdr` → `SPCPL.pb.importJSON()` (asks first on unsaved changes). CSS `#spcSaveCard .spCard{font-family:var(--font-ui);font-size:9pt}`.
- **Behaviour changes (asked for):** Save no longer saves under the Project field: Save saves to the open saved project; with none open it is Save as (name and where). A new duplicate name at Save as is blocked ("Replace it"; was a confirm); Delete only in Saved projects…; Open / New / Import ask first only on unsaved changes (New always asked before); Ctrl+S / Ctrl+Shift+S (the tool had no Ctrl+S).
- **Decision (pending engineer review):** the open project's name is kept in the page (found again by content after a reload) instead of being the title block's Project field, so a save never changes a printed field and editing Project no longer redirects Save to another name. "New (empty)" is kept as an extra card button. The header's read-only Project / Job # line is hidden (the chip names the open project; Project and Job # stay in the Project tab and on the Report).
- **Saved data (§5):** `spc_projects_v1` ({ name: { t, d } }), `spc_autosave_v1`, `spc_inputTab_v1` unchanged; Export JSON / GitHub file format unchanged; no new key.
- **Formulas, factors, units, code references:** none (§4 does not apply).
- **How verified:** main vs branch after the same input change: `SPCUI.res` identical (0 differences), `spc_autosave_v1` identical and Export JSON text identical (1,390 chars) apart from time stamps and the time-based part ids (new on every load, on main too), Report tab text identical (59,769 chars) apart from the two renamed button names in §12, no console errors. Probe: save → saved; change → unsaved; Ctrl+S saves with no dialog; every input tab, output tab and section toggle leaves "saved"; Open, reload: saved; New → the example, not saved. `project-library --tool spc` ALL PASS; `github-sync-tools --tool spc`, `standard-save` (8 / 8), `github-sync` (13 / 13), `home-projects`, `home-sync`, `dxf-print-sheets`: pass; engine `project-registry`, `github-sync`, `projects`, `list-input` pass; `list-input` smoke: the same 8 failures on main and on this branch (page text against its fixed pre-table baseline commits, which later display PRs changed); `check-syntax` pass. 390 px: page 390 / 390, dialog 355 / 355; screenshots at 1400, 1100 and 390 px looked at.
## 2026-11-06 — PR: claude/hdrs-spc (PR #889: https://github.com/mlococo88/All-Structural/pull/889) (HDRS) — header: Save and Saved projects… removed (in the "Save and open" card only); the chip opens the Project tab   [display only; no result change]
- **Why:** engineer 2026-11-06: every app's header as in Spread Footing (#884): no Save (Ctrl+S) and Saved projects… buttons in the header; they stay in the "Save and open" card. The header keeps the project chip (click = the Project tab), Undo, Redo, the app's other global actions and Print. Ctrl+S and Ctrl+Shift+S work from anywhere. No "Recent projects" start strip (Spread Footing only).
- **Where:** the `SharedProjectsUI.projectBar({...})` call, right after the line `header: hdr, chipBefore: $('btnPrint'), headerBefore: $('btnPrint'), card,` (a comment `/* HDRS (2026-11-06, …) */` and one line).
  Before: nothing. After:
  `headerSave:false, chipClick:()=>{ const a=document.getElementById("hdrProj"); if(a) a.click(); }, chipHint:"the Project tab (Save and open)",`
  Uses the projectBar options of `shared/projects-ui.js` (HDRS, #884; `fixlog/shared-projects.md`): `headerSave:false` (the chip only in the header), `chipClick`, `chipHint` (the chip tooltip's "Click: …").
- **Header before:** chip · Save · Saved projects… · Print report; chip click = Saved projects… dialog. **After:** chip · Print report; chip click = the Project input tab (the "Save and open" card on screen), through the click handler of the hidden header link `#hdrProj` (reused). The card's buttons are unchanged.
- **Problem:** none (layout request). **Governing provision:** none (§4 does not apply).
- **Check case:** default project, another tab open: click the chip → the Project tab, the "Save and open" card on screen, no dialog; Ctrl+S on another tab (nothing saved yet) → Save as dialog; Ctrl+Shift+S → Save as dialog.
- **How verified:** main vs branch on the default project: every localStorage key (1), page text (17036 chars), Export JSON (1352 chars identical; part ids normalised) and the printed report text (print media, 51171 chars) identical (clock times normalised); 0 console errors; chip click → card on screen, no dialog; Ctrl+S / Ctrl+Shift+S → Save as; header at 1280 / 1400 / 1920 / 390 px (390: no sideways scroll), screenshots looked at. `node tests/check-syntax.mjs "Section Property Calculator.html"`; `node tests/smoke/project-library.mjs --tool spc`; `node tests/smoke/github-sync-tools.mjs --tool spc`; `node tests/smoke/home-projects.mjs --tool spc`: pass. Part ids (time-based, new on every load) normalised.
- **Saved data:** no key or format changed (§5).
- **Other copies:** none. **Open items:** none.

## 2026-11-07 — PR: claude/spc-h1-warn — SPH1: warning for sloped-flange shapes (S, C, MC, ST) in the plate model; plate-model table extended to I_y, S_y, Z_y, r_y (review H1, interim; display only, no result change); PR #1070: https://github.com/mlococo88/All-Structural/pull/1070

- **Problem (review H1):** the plate model of S, C, MC and ST shapes (average t_f over the full b_f, no flange slope, no root fillets) overstates the minor-axis properties for **every** shape of these families (I_y +5 to +34 %, S_y up to +34 %, Z_y up to +16 %, r_y up to +14 % over the AISC v16.0 tables). The plate model is the default, the C1 table listed only A, I_x and J, and the shape hint called the difference "a little different". Unconservative for, e.g., column buckling about y of built-up channels.
- **Fix (display only):**
  - New `slopedFlangeWarn(R)` (engine, before `analyze()`; anchor `const SLOPED_FAMS = { S: 1, C: 1, MC: 1, ST: 1 };`), called in `analyze()` right after the per-part loop (`if (R.errors.length) return R;` → `slopedFlangeWarn(R);`). For each S, C, MC or ST part it compares the part's own plate-model I_y, r_y and Z_y (its own frame, about its own centroid, so a rotated part gives the same values) with the tabulated I_y, r_y, Z_y, and adds a warning to `R.warnings` (shown in "Check the model", in the Report notes). Parts with "Use AISC tabulated" get a shorter warning: the plastic moduli, Q, the extreme fibres and torsion are still from the plate model (with the plate-model Z_y against the table). No warning when the plate model is not larger than the table.
  - `buildWarnBox` (anchor `const li = el('li', null, esc(m)`): after escaping, `I_x`, `I_y`, `Z_y`, `r_y`, … are shown with subscripts (`.replace(/\b([IZSr])_([xy])\b/g, '$1<sub>$2</sub>')`). The Report already does this for notes.
  - AISC comparison hint (Properties tab, single rolled shape): before "…(average t<sub>f</sub> used), so A and I are a little different (HSS: rounded corners are modelled)." → after "…so A and I<sub>x</sub> differ from the table by a few percent (HSS: rounded corners are modelled). **For S, C, MC and ST shapes the minor-axis I<sub>y</sub>, S<sub>y</sub>, Z<sub>y</sub> and r<sub>y</sub> of the plate model are overstated** (up to about +34 %, +34 %, +16 % and +14 % over the v16.0 tables; unconservative)."
- **Governing basis:** mechanics of materials; AISC Shapes Database v16.0 tabulated I_y, S_y, Z_y, r_y (comparison only). No formula, factor or unit changed.
- **Check case (default project, C1 = C15X33.9, plate model):** I_y = 9.836 in⁴ vs AISC 8.07 (+21.9 %); r_y = √(9.836 / 9.900) = 0.9968 in vs 0.901 (+10.6 %); Z_y = 6.976 in³ vs 6.19 (+12.7 %). Warning shown: "C1 (C15X33.9): … I_y 9.836 vs AISC 8.07 in⁴ (+21.9 %), r_y 0.9968 vs 0.901 in (+10.6 %), Z_y 6.976 vs 6.19 in³ (+12.7 %) …".
- **Verified:** `node tests/check-syntax.mjs` passes; headless probe main vs branch over 40 models and all 1,660 shapes: every computed value identical, the only differences are the new warnings (S 28, C 32, MC 40, ST 28 shapes, i.e. all of them; and the default project); Validation tab 121/121; 0 console errors. `project-library --tool spc`: the only differences reported are `warnings.length` 0 → 1 (the new warning on the default project); `dxf-print-sheets --tool spc` all ok.

#### Plate model vs AISC tables, all columns (worst over each family; extends the C1 table; max / min of plate ÷ table − 1)

| Family | A | I_x | I_y | S_y | Z_y | r_y | J |
|---|---|---|---|---|---|---|---|
| W | +0.5 / −2.7 % | +0.7 / −4.1 % | +1.4 / −1.3 % | +1.2 / −0.9 % | +0.9 / −1.3 % | +1.4 / −0.2 % | +9.1 (W14X730) / −18.7 % |
| M | −1.2 / −9.0 % | −1.6 / −9.3 % | +0.7 / −1.0 % | +0.2 / −0.7 % | +0.1 / −2.7 % | +4.6 / +0.5 % | −7.9 / −49.5 % |
| **S** | −0.0 / −1.9 % | −0.1 / −1.1 % | **+23.6 / +15.3 %** | **+23.5 / +15.4 %** | **+11.2 / +7.1 %** | **+11.9 / +7.5 %** | −14.3 / −26.9 % |
| HP | −0.8 / −4.5 % | −0.7 / −5.1 % | +0.7 / −1.3 % | +0.6 / −1.0 % | +0.0 / −1.1 % | +2.2 / +0.4 % | −6.3 / −29.8 % |
| **C** | −0.3 / −1.7 % | +0.2 / −0.8 % | **+26.0 / +18.7 %** | **+31.3 / +23.1 %** | **+16.0 / +9.5 %** | **+12.4 / +9.4 %** | −8.1 / −19.5 % |
| **MC** | +0.1 / −1.7 % | +0.1 / −1.6 % | **+30.3 / +5.0 %** | **+33.7 / +6.1 %** | **+16.1 / +2.3 %** | **+14.3 / +2.7 %** | −1.2 / −15.8 % |
| L | +0.4 / −1.6 % | +2.2 / −0.7 % | +2.2 / −0.4 % | — | — | +1.2 / −0.0 % | +0.4 / −13.9 % (I_z +5.7 / −1.1 %) |
| WT | +0.5 / −2.7 % | +1.2 / −1.7 % | +1.6 / −1.3 % | — | — | +1.5 / −0.3 % | +11.1 (WT7X436.5) / −18.3 % |
| MT | −1.3 / −4.7 % | −0.0 / −0.9 % | +0.5 / −0.6 % | — | — | +2.4 / +0.4 % | −7.6 / −29.0 % |
| **ST** | −0.3 / −1.9 % | +3.8 / −0.0 % | **+23.6 / +15.3 %** | — | — | **+12.0 / +7.6 %** | −14.1 / −26.5 % |
| HSS rect | +0.4 / −0.4 % | +0.4 / −1.0 % | +0.4 / −1.0 % | +0.5 / −0.8 % | +0.5 / −0.4 % | +0.5 / −0.5 % | +0.5 / −0.5 % |
| HSS round | +0.7 / −0.3 % | +1.9 / −0.3 % | (= I_x) | (= S_x: +1.2 / −0.4 %) | (= Z_x: +1.3 / −0.4 %) | — | +1.7 / −0.3 % |
| Pipe | +3.4 / −3.3 % | +3.2 / −2.9 % | (= I_x) | (= S_x: +3.4 / −2.5 %) | (= Z_x: +3.2 / −2.8 %) | — | +3.2 / −2.9 % |

Bold: positive (overstated, unconservative) for every shape of the family. ST, WT, MT and L: S_y, Z_y not in the stored data (—); r_y = √(I_y/A) of the table. Values from the production engine (`SPC.analyze`, one part, n = 1) against the stored v16.0 rows, all 1,660 shapes. Also corrects the C1 note "the thin-wall J is lower (conservative …)": J is higher than the table for the heaviest W and WT shapes (W14X730 +9.1 %, WT7X436.5 +11.1 %); see the M3 entry.

## 2026-11-07 — PR: claude/spc-h1-geom — SPH2: S, C, MC and ST shapes modelled with the flange slope, root fillets and toe radii (review H1; §4 result change; PR #1086: https://github.com/mlococo88/All-Structural/pull/1086)

- **Problem (review H1):** the plate model of S, C, MC and ST shapes (average t_f over the full b_f, no fillets) overstated the minor-axis properties of **every** shape in these families: I_y +5 to +34 %, S_y up to +34 %, Z_y up to +16 % and r_y up to +14 % over the AISC v16.0 tables (SPH1 table above). This is unconservative, e.g. Fe about y of built-up channels.
- **Fix (engine, `buildGeom`):** for these four families the material polygon is now the outline with the sloped inner flange faces, root fillets and toe radii. The thin-wall torsion elements, the tabulated-option data (`tab`), `refPts` and the snap points are unchanged.
  - New helpers before `buildGeom` (anchor `const SLOPED = { S: 'I', C: 'C', MC: 'C', ST: 'T' };`): `arcPts` (rounds a corner with an arc of 8 chords), `slopedPts` (the outline), `slopedIy`, `slopedFit` (finds the slope and radii, cached per shape).
  - In the I, C and T branches of `buildGeom`, after `tab = {…}`:
    - before: (nothing; `prims` = the 12- / 8-vertex outline with the average t_f)
    - after: `if (SLOPED[p.fam]) { outline = prims[0].pts; slope = slopedFit(p.fam, r); prims = [{ k: 'poly', s: 1, pts: slope.P }]; }`
  - Centring:
    - before: `const m = primsMoments(prims); if (m.A > 0) c = [m.Sy / m.A, m.Sx / m.A];`
    - after: `const m = outline ? polyM(outline) : primsMoments(prims); …`
    - So the part's own frame (its reference point for x, y, rotation and flips) stays at the centroid of the d, b_f, t_f, t_w outline, exactly as before.
  - Snaps:
    - before: `prims.forEach(pr => {`
    - after: `(outline ? [{ k: 'poly', s: 1, pts: outline }] : prims).forEach(pr => {`
    - The snap points are the same as before (outline corners and edge midpoints).
  - Return value: `slope: { s, r, r1, how }` is added to the geometry.
  - Removed: the SPH1 interim warning `slopedFlangeWarn` and its call. It is no longer true. The subscript display in the warning box is kept.
- **How the slope and radii are found (`slopedFit`).** AISC v16.0 gives d, b_f, t_f (average flange thickness), t_w, A and I_y, but not the slope or the radii.
  1. Slope s = 2 : 12 (16.67 %). t_f is taken at the middle of the flange outstand: (b_f − t_w)/2 from the toe for C and MC, (b_f − t_w)/4 for S and ST. So t_toe = t_f − s·e and t_root = t_toe + s·(outstand).
  2. Root fillet r (tangent to the web face and the sloped flange face): found by bisection so that the model A equals the tabulated A (0 ≤ r ≤ 0.75 × min(outstand, web clear length)).
  3. Toe radius r1 (inner corner of the flange tip): found by bisection so that the model I_y equals the tabulated I_y (0 ≤ r1 ≤ 0.9 t_toe; r is refitted to A at every step).
  4. If, with s = 2 : 12 and r1 = 0, the model I_y is already **below** the table (36 of the 40 MC shapes: their flanges slope less than 2 : 12), s is found instead from I_y (0 ≤ s ≤ 2 : 12, r1 = 0, r refitted to A). The fitted MC slopes are about 0.6–1.5 : 12 (MC13: 1.9 : 12). MC12X14.3, MC12X10.6, MC10X8.4 and MC8X8.5 take 2 : 12 with a toe radius.
  - Code (exact):
```js
  const SLOPED = { S: 'I', C: 'C', MC: 'C', ST: 'T' };
  const _slopeFit = new Map();
  function arcPts(Cn, u1, u2, r, N) { // round the corner Cn (edges along u1 and u2 from Cn) with radius r: points from the u1 edge to the u2 edge
    if (!(r > 1e-9)) return [Cn];
    const nz = v => mul(v, 1 / len(v)); u1 = nz(u1); u2 = nz(u2);
    const th = Math.acos(Math.max(-1, Math.min(1, dot(u1, u2)))), L = r / Math.tan(th / 2), h = r / Math.sin(th / 2);
    const O = add(Cn, mul(nz(add(u1, u2)), h)), T1 = add(Cn, mul(u1, L)), T2 = add(Cn, mul(u2, L));
    const a1 = Math.atan2(T1[1] - O[1], T1[0] - O[0]); let da = Math.atan2(T2[1] - O[1], T2[0] - O[0]) - a1;
    while (da > PI) da -= 2 * PI; while (da < -PI) da += 2 * PI;
    const o = []; for (let i = 0; i <= N; i++) { const a = a1 + da * i / N; o.push([O[0] + r * Math.cos(a), O[1] + r * Math.sin(a)]); }
    return o;
  }
  // outline of a sloped-flange shape in the plate-model frame (I: centred; C: back of web at x = 0; T: stem end at y = 0, flange on top)
  function slopedPts(k, d, bf, tf, tw, s, r, r1) {
    const N = 8, xw = k === 'C' ? tw : tw / 2, xt = k === 'C' ? bf : bf / 2, yo = k === 'T' ? d : d / 2;
    const e = k === 'C' ? (bf - tw) / 2 : (bf - tw) / 4, out = xt - xw, ttoe = tf - s * e, troot = ttoe + s * out;
    // top-right corner chain: from the web face, round the root fillet, along the sloped face, round the toe, to the outer corner
    const TR = arcPts([xw, yo - troot], [0, -1], [1, s], r, N).concat(arcPts([xt, yo - ttoe], [-1, -s], [0, 1], r1, N), [[xt, yo]]);
    const mx = q => [-q[0], q[1]], my = q => [q[0], -q[1]];
    if (k === 'I') return TR.concat(TR.map(mx).reverse(), TR.map(q => [-q[0], -q[1]]), TR.map(my).reverse());
    if (k === 'C') return TR.concat([[0, yo], [0, -yo]], TR.map(my).reverse());
    return TR.concat(TR.map(mx).reverse(), [[-tw / 2, 0], [tw / 2, 0]]);
  }
  function slopedIy(P) { const m = polyM(P); return m.Iyy - m.Sy * m.Sy / m.A; }
  function slopedFit(fam, rec) {
    const key = fam + ' ' + rec.lbl; if (_slopeFit.has(key)) return _slopeFit.get(key);
    const k = SLOPED[fam], { d, bf, tf, tw, A, Iy } = rec, e = k === 'C' ? (bf - tw) / 2 : (bf - tw) / 4;
    const out = k === 'C' ? bf - tw : (bf - tw) / 2, web = k === 'T' ? d - tf : d / 2 - tf;   // flange outstand; web clear length (I, C: half)
    const S0 = 1 / 6, pts = (s, r, r1) => slopedPts(k, d, bf, tf, tw, s, r, r1), Am = (s, r, r1) => polyM(pts(s, r, r1)).A;
    const rMax = () => 0.75 * Math.min(web, out), bis = (lo, hi, f) => { for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (f(m)) lo = m; else hi = m; } return (lo + hi) / 2; };
    const fitR = (s, r1) => { const hi = rMax(); if (Am(s, 0, r1) >= A) return 0; if (Am(s, hi, r1) < A) return hi; return bis(0, hi, x => Am(s, x, r1) < A); };
    const IyAt = (s, r1) => slopedIy(pts(s, fitR(s, r1), r1));
    let s = S0, r1 = 0, how;
    if (IyAt(S0, 0) >= Iy) {
      const r1max = 0.9 * (tf - S0 * e);
      r1 = IyAt(S0, r1max) > Iy ? r1max : bis(0, r1max, x => IyAt(S0, x) > Iy); how = 'slope 2 : 12; r from A, r1 from I_y';
    } else { s = IyAt(0, 0) < Iy ? 0 : bis(0, S0, x => IyAt(x, 0) > Iy); how = 'slope from I_y (less than 2 : 12), r from A, no toe radius'; }
    const r = fitR(s, r1), P = pts(s, r, r1), m = polyM(P);
    const o = { s, r, r1, how, P, A: m.A, Iy: slopedIy(P), ttoe: tf - s * e, troot: tf - s * e + s * out };
    _slopeFit.set(key, o); return o;
  }
```
- **UI (display, same PR):**
  - Part properties:
    - Hint: before "Plate model: d = …. Fillets / corner radii neglected." → after "Model: d = …; inner flange slope 2 : 12, root fillet r = …, toe radius r1 = … (…found so that A and I_y equal the AISC table; see the Method tab)."
    - **Centroid x / y** fields of these parts now show and set the true centroid: reference point + `cenOff(pt)`, a new UI helper. The rotation hint says that rotation is about the outline centroid (the reference point).
  - Canvas tooltip: shows the true centroid.
  - Single-shape AISC comparison hint and Validation hint: reworded.
  - Method tab: new paragraph describing the model.
  - Part geometry table (Calc detail and Report): the model reads "… with flange slope and fillets", followed by the fitted slope, r and r1.
- **§4 callout (section properties of S, C, MC, ST parts; all results that use them: A, I, S, Z, r, Q, stresses, kern, weight, coating, r̄o, H, r_ts, the principal values):**
  - Governing basis: mechanics of materials (exact polygon integrals); AISC Shapes Database v16.0 (tabulated A, I_y are the fit targets); ASTM A6 / AISC profile convention of a 2 : 12 inner flange slope for S and C shapes, with t_f as the average thickness. No load or resistance factor, unit or code provision changed.
  - **Unchanged:** J, C_w, the shear centre (e_o from the back of the web) and the Wagner coefficient (thin-wall centre-line model with the average t_f, as before). The shapes of all other families are unchanged.
- **Check cases (before → after; AISC v16.0 in brackets):**
  - **C15X33.9 alone.** Fitted s = 2 : 12, r = 0.654 in, r1 = 0.300 in.

    | | A | I_x | I_y | S_y (min) | Z_y | r_y | Z_x | x̄ |
    |---|---|---|---|---|---|---|---|---|
    | before | 9.900 | 313.41 | 9.836 | 3.887 | 6.977 | 0.9968 | 50.48 | 0.870 |
    | after | 10.000 | 316.54 | 8.070 | 3.084 | 6.170 | 0.8983 | 51.05 | 0.784 |
    | AISC | 10.0 | 315 | 8.07 | 3.09 | 6.19 | 0.901 | 50.8 | 0.788 |
    | after vs AISC | 0 | +0.5 % | 0 | −0.2 % | −0.3 % | −0.3 % | +0.5 % | −0.5 % |

    J 0.892 (unchanged; AISC 1.01).
  - **2C15X33.9 back to back, 3/8 in gap** (reference points at ±(0.1875 + 0.8697)): I_y 41.80 → **35.00 in⁴**, r_y 1.453 → 1.323 in. Hand check: 2[I_y + A(x̄ + 3/16)²] = 2[8.07 + 10.0 × (0.7837 + 0.1875)²] = 2[8.07 + 9.432] = **35.00**. With the AISC x̄ = 0.788: 35.17 (−0.5 %).
  - **S12X31.8:** A 9.259 → 9.310 (9.31); I_y 11.37 → 9.33 (9.33); S_y 4.549 → 3.732 (3.73); Z_y 7.134 → 6.383 (6.44, −0.9 %); r_y 1.108 → 1.001 (1.00); Z_x 41.58 → 41.77 (41.8).
  - **MC12X31** (fitted s = 0.65 : 12): A 9.06 → 9.12 (9.12); I_y 11.87 → 11.30 (11.3); S_y 4.655 → 4.365 (4.37); Z_y 8.439 → 8.120 (8.15); r_y 1.144 → 1.113 (1.11); x̄ 1.121 → 1.081 (1.08).
  - **ST6X15.9:** A 4.630 → 4.650 (4.65); I_x 14.90 → 14.84 (14.8); I_y 5.686 → 4.660 (4.66); r_y 1.108 → 1.001.
  - **Default project** (W21X62 + C15X33.9 cap): A 27.943 → 28.043 in²; I_x 1963.78 → 1977.34 in⁴; I_y 370.86 → 373.99 in⁴; Z_x 187.70 → 188.04 in³; Z_y 72.15 → 72.72 in³. The C15X33.9 cap sits exactly where it was, back of web on the W flange. J 4.6664 and C_w 12,658 are unchanged (torsion model unchanged; contacts unchanged).
- **All shapes, after (model ÷ table − 1, max / min over the family):**

  | Family | A | I_x | I_y | S_x | S_y | Z_x | Z_y | r_y | x̄ / y | J (thin-wall, unchanged) |
  |---|---|---|---|---|---|---|---|---|---|---|
  | S (28) | 0.0 / −0.0 % | +0.6 / −0.4 % | +0.1 / −0.0 % | +0.4 / −0.7 % | +0.3 / −0.3 % | +0.4 / −0.6 % | +0.1 / −1.7 % | +0.5 / −0.2 % | — | −14.3 / −26.9 % |
  | C (32) | 0.0 / −0.0 % | +0.7 / −0.5 % | +1.1 / −0.0 % | +0.5 / −0.7 % | +0.8 / −0.8 % | +0.5 / −0.7 % | +0.5 / −1.2 % | +0.8 / −0.3 % | +0.4 / −1.3 % | −8.1 / −19.5 % |
  | MC (40) | +0.1 / −0.0 % | +0.6 / −0.6 % | +0.1 / −0.0 % | +0.8 / −0.3 % | +0.3 / −1.0 % | +0.5 / −0.4 % | +0.0 / −2.2 % | +0.4 / −0.5 % | +0.1 / −2.2 % | −1.2 / −15.8 % |
  | ST (28) | 0.0 / −0.0 % | +3.4 (ST1.5X2.85) / −0.1 % | +0.1 / −0.0 % | — | — | — | — | +0.0 / −0.0 % | y +0.8 / −0.2 % | −14.1 / −26.5 % |

  C3X3.5, C3X4.1 and C3X5: r1 reaches its 0.9 t_toe limit, so I_y stays +1.0 to +1.1 %. A and I_y are exact (fitted) for all others, within the chord and bisection tolerance.
- **Saved data:** no key or format change. Parts keep their saved x, y, rotation and mirror, and these place the outline exactly as before. Results of saved projects with S, C, MC or ST parts change as above when they are opened (intended).
- **Verified:**
  - `node tests/check-syntax.mjs` passes.
  - Validation tab: 136/136. The new group 20 has 15 checks against AISC v16.0 and the 2C hand check; the 121 existing checks all still pass, including C15X50 r̄o 5.489 vs 5.49 (before 5.519) and H 0.9366 vs 0.937 (before 0.9321).
  - Headless probe, main vs branch: 40 models and all 1,660 shapes. Only S, C, MC and ST shapes (and the models containing them) changed: A, I, S, Z, r, Q, coating, r̄o, H, r_ts. J and C_w are unchanged everywhere. W, M, HP, L, WT, MT, HSS, pipe, plates and polygons are identical. 0 console errors on every tab.
  - `project-library --tool spc`: the only differences are the default project's C15X33.9 results (intended); B's own save / open round trips are ok. `dxf-print-sheets --tool spc`: all ok.
  - Screenshot of the canvas (default project) checked: the fillets and toes are drawn, and the cap channel is still on the W flange.
- **Decisions (pending engineer review):**
  - D-SPH2-1. The slope and radii are **fitted to the tabulated A and I_y** (the "AISC tabulated-property route"). AISC v16.0 publishes neither the fillet nor the toe radius. The independent checks are I_x, S, Z, r_y, x̄ and ST I_x, all within −2.2 to +0.8 % (ST1.5X2.85 I_x +3.4 %).
  - D-SPH2-2. **MC slope:** 2 : 12 where that gives at least the tabulated I_y. Otherwise the slope is found from I_y (no toe radius). The MC flange slopes vary by shape, so this was the conservative reading of "MC slopes per AISC tables".
  - D-SPH2-3. **Reference point kept** at the outline centroid. This keeps every saved project, library section and template in place without a migration. The Centroid x / y fields and the tooltip show the true centroid. Rotation and flips act about the reference point, which is 0.004–0.09 in from the true centroid.
  - D-SPH2-4. **Torsion unchanged** (J, C_w, shear centre from the centre-line model with the average t_f). A fillet-and-taper J was trialled: tapered ∫t³dx/3 plus El Darwish & Johnston (1965) junction terms αD⁴ minus the toe end corrections. It gave C −3.6 / +3.8 %, MC −5.1 / +1.0 % and S +1.3 / **+13.7 %** (unconservative) against the table. It was not adopted, because it would also change J of every built-up section with these shapes. J therefore stays below the table (−1 to −27 %): conservative for torsional stiffness and torsional shear stress. The tabulated J stays beside it for a single shape. **The ~2–3 % J target of the task is not met; this is open for the engineer.**

## 2026-11-07 — PR: claude/spc-hole-n — SPM1: a hole takes the modulus ratio n of the part it lies in (review M1; §4 result change; PR #1088: https://github.com/mlococo88/All-Structural/pull/1088)

- **Problem (review M1):** a hole's modulus ratio n was its own input, which defaults to 1, and was not tied to the part it cuts. A hole left at n = 1 in a concrete part (n = 1/8) removed 8 times too much transformed area, with no warning. The only guidance was the hint "Give it the same n as the part it is in". Example: concrete 10 × 10 at n = 1/8 with a Ø2 hole at n = 1 gave A = 9.358 instead of 12.107 (−23 %). The weight already charged a hole at its host's density (`weight()`).
- **Fix (engine):** new `holeHostN(R)` (anchor `function holeHostN(R) {`, just before `analyze`), called in `analyze()` right after the per-part loop (`if (R.errors.length) return R;` → `holeHostN(R);`).
  - It finds each hole's host the same way `weight()` does: the solid part with the largest exact overlap (`novShape` / `novInter`).
  - It sets the hole's `q.n = host.n` and `q.host`. Every later use (parallel-axis rows, the weighted primitives for plastic, Q and fibres, `anyN`) then uses the host's n.
  - When the hole's own n differs from the host's, it adds a warning: "Hole H1 has n = 1 but lies in PL1 (n = 0.125): it uses n = 0.125, the n of the material it removes."
  - A hole that overlaps no solid part keeps its own n. That case is reported by `overlapChecks` (see SPM2).
  - Before: `const n = pt.n …; R.parts.push({ pt, n, ...pp });` with nothing after it. After: the same, then `holeHostN(R);`.
- **UI:** the Hole checkbox hint changes from "A hole removes area from whatever it covers. Give it the same n as the part it is in." to "A hole removes area from the part it lies in and takes that part's modulus ratio n (its own n is not used)."
- **§4 callout:** transformed-section area with holes, A = Σ n_i A_i with n_hole = n_host. Governing basis: mechanics of materials (transformed section: a void in material i removes n_i·A_hole). No code provision.
- **Check case:** concrete PL 10 × 10, n = 1/8, Ø2 hole at y = +2, hole n left at 1.
  - Before: A = 9.358 in², I_x = 86.60 in⁴, Z_x = 22.99 in³ (and the Ø4 variant: "net area is not positive" error).
  - After: A = (100 − π)/8 = **12.107 in²**. ȳ = −(π × 2)/(100 − π) = −0.0649 in. I_x = [833.33 − (0.7854 + π × 2²)]/8 − 12.107 × 0.0649² = 102.50 − 0.051 = **102.45 in⁴**. Z_x = 30.43 in³. The new warning is shown.
- **Saved data:** no change. A hole's saved n is kept, and it is simply not used while the hole lies in a part.
- **Verified:**
  - `check-syntax` passes; Validation 136/136.
  - Headless probe, main vs branch: only the models whose hole n differed from the host's changed (concHole_n1, concHole_n1b). Holes with a matching n (concHole_n8, holeMulti with two hosts of n = 1 and 0.5, barHole, plHole) are identical, as are all 1,660 shapes and the default project.
  - `project-library --tool spc`: ALL PASS. 0 console errors.

## 2026-11-07 — PR: claude/spc-hole-outside — SPM2: a hole partly outside the material is an error that blocks the results (review M2; §4 check logic; PR #1091: https://github.com/mlococo88/All-Structural/pull/1091)

- **Problem (review M2):** a hole that was not inside material still gave results, with only a warning. Example: a 10 × 2 plate with a 2 × 2 hole straddling its top edge gave A = 16 (the true net area is 19), I_x = −5.92 in⁴ and S_x < 0. This can happen with Prevent overlap off, an imported file or a typed position.
- **Fix (engine, conservative):** new `holeCoverCheck(R)` (anchor `function holeCoverCheck(R) {`), called in `analyze()` before `holeHostN`.
  - Before: `if (R.errors.length) return R;` was followed directly by `holeHostN(R);`.
  - After: `if (R.errors.length) return R;` → `holeCoverCheck(R); if (R.errors.length) return R;` → `holeHostN(R);`.
  - For each hole, the covered area is Σ |`novInter`(hole, solid part)| over the solid parts. This is the exact overlap with the material; tube voids are not material.
  - When hole area − covered area > max(1e-6 × hole area, `novTol`), an **error** is added: "Hole H1 lies partly outside the material: about 3 in² of its 4 in² is not inside any solid part, so it would remove area that does not exist. Move or resize it so that it lies wholly inside the material (the tool does not clip holes)." No results are shown ("NO RESULT" strip).
  - A hole across the joint of two touching parts is covered, so it is allowed. It still gets the existing "not entirely inside one material part" warning and takes the n of the part it overlaps most (SPM1).
  - A hole inside the void of a tube is not covered, so it is an error.
- **§4 callout (check logic):**
  - Before: warning only, and the results were computed with the full hole area removed.
  - After: error, no results.
  - Basis: mechanics of materials (a void can only remove existing material).
  - The alternative, clipping the hole to the material, was not chosen. **Decision (pending engineer review):** blocking is the conservative choice, because it never shows a result built on an assumed geometry. Clipping, as AutoCAD SUBTRACT does in the DXF note, could be added on request.
- **Check case:** PL 10 × 2 centred at 0, hole 2 × 2 centred at y = +1.5.
  - Hole area 4 in²; area inside the plate = 2 × 0.5 = 1 in², so 3 in² is outside.
  - Before: A = 16, I_x = −5.92 in⁴, warning only.
  - After: the error above, no results.
  - Hole 1 × 1 across the joint of two touching PL 10 × 1 (one above y = 0, one below): A = 20 − 1 = 19 in², unchanged, no error.
- **Saved data:** no change. A saved project with such a hole opens and shows the error until the hole is moved.
- **Verified:**
  - `check-syntax` passes; Validation 136/136.
  - Headless probe, main vs branch: only holeEdge, holeEdgeTiny and holeInTube changed, all to the error. Every other model (holes inside one part, across a joint, round holes, concrete holes) is identical, as are all 1,660 shapes.
  - `project-library --tool spc`: ALL PASS. 0 console errors.

## 2026-11-07 — PR: claude/spc-j-thick — SPM3: J statement corrected; thin-wall J flagged for thick-flanged W, M, HP, WT, MT shapes (review M3; display only, no value change; PR #1094: https://github.com/mlococo88/All-Structural/pull/1094)

- **Problem (review M3):** the C1 entry ("Plate model vs AISC tables") said that the thin-wall J is lower than the AISC J and therefore conservative for torsional stiffness. That is true for light shapes and false for heavy ones. The thin-wall J of **155** W, WT, HP, M and MT shapes is above the table, for example W14X730 +9.1 % and WT7X436.5 +11.1 %. Σbt³/3 overestimates J of stocky flange elements, and for these shapes that outweighs the neglected fillets. All 155 have b_f/2t_f ≤ 5.33.
- **Correction of the C1 statement (old entry not rewritten):** the thin-wall J is **not** always lower than the AISC J. It is lower for light shapes and for all S, C, MC and ST shapes (−1 to −27 %). It is higher for heavy W, M, HP, WT and MT shapes, by up to +11 %. In that case it is unconservative wherever J resists torsion (torsional stiffness, LTB terms).
- **Fix (display only):**
  - In `torsion()` (anchor `const thick = parts.filter(`), a W, M, HP, WT or MT part with b_f/2t_f ≤ 5.5 sets `T.jHigh` and adds a torsion warning. The warning is shown on the Torsion tab and in the Report notes: "Thick flanges (b_f/2t_f ≤ 5.5: W1 W14X730 1.82): the thin-wall J (Σ b t³/3) can be higher than the true J for such stocky flanges (up to +11 % over the AISC tables for the heaviest W and WT shapes), which is unconservative where J resists torsion. Use the AISC tabulated J of the shape, or check J by another method."
  - Properties tile label: before `'J (thin-wall)'` → after `'J (thin-wall; may be high, see Torsion)'` when flagged.
  - Single-shape AISC comparison hint and Method list: they now say that the thin-wall J can be above the AISC J for heavy shapes, and that such values are flagged.
  - The single-shape comparison already shows the AISC J beside the computed J. No change there.
- **Threshold:** 5.5 is just above the largest b_f/2t_f of the shapes over the table (5.33). It flags all 155 of them (296 shapes flagged in total; the extra 141 have J within the table or below). S and ST shapes are excluded, because their thin-wall J is always 14–27 % below the table.
- **§4:** no computed value changes. This is a flag and wording only. Governing basis: AISC Design Guide 9 (thin-walled open sections, Σbt³/3) against the AISC Shapes Database v16.0 J.
- **Check case:** W14X730 (b_f 17.9, t_f 4.91, t_w 3.07, d 22.4).
  - b_f/2t_f = 17.9/9.82 = 1.82 ≤ 5.5, so J is flagged.
  - Thin-wall J = [2 × 17.9 × 4.91³ + (22.4 − 4.91) × 3.07³]/3 = (4237.4 + 506.1)/3 = 1581 in⁴. AISC 1450 (+9.1 %).
  - W21X62 (default project): b_f/2t_f = 6.70, not flagged.
- **Verified:**
  - `check-syntax` passes; Validation 136/136.
  - Headless probe, main vs branch: the only differences are the new torsion warnings on W14X730 and WT7X436.5. All values are identical, including all 1,660 shapes and the default project. 0 console errors.
  - Sweep of all shapes: 155 of 155 shapes with thin-wall J above the table are flagged. The other shapes with J slightly above the table are not W/M/HP/WT/MT: L ≤ +0.4 %, HSS ≤ +1.7 % and pipe ≤ +3.2 %, which come from data rounding and t_des and are documented in the SPH1 table.

## 2026-11-07 — PR: claude/spc-j-n — SPM4: J with modulus ratios is reported as the transformed Σ n·J and labelled (review M4; §4 result change; PR #1098: https://github.com/mlococo88/All-Structural/pull/1098)

- **Problem (review M4):** J of a section with modulus ratios n ≠ 1 was geometric. The headline showed it next to the transformed A and I, and only a Torsion-tab note said that n is not applied. Example: the FHWA girder with its slab (n = 1/8) showed J = 16,561 in⁴, of which 16,548 is the 102 × 8 slab. The transformed value is about 2,082.
- **Fix (engine, `torsion()`):** anchor `SPM4 (2026-11-07)`.
  - Each piece C (connected parts) gets `C.n` = the smallest n of its parts and `C.nMix` (true when its parts have different n). A piece with mixed n adds a warning: "PL1, PL2 are connected but have different modulus ratios n (1, 0.5): the J of this piece is taken with the smallest n = 0.5 (conservative; a mixed-material thin-wall piece is not modelled)."
  - Before: `T.J = allOk ? Jsum : null;` with Jsum = Σ J_c.
  - After: `T.Jgeo = allOk ? Jsum : null; T.Jn = !!R.anyN; T.J = allOk ? (R.anyN ? JnSum : Jsum) : null;` with JnSum = Σ n_c·J_c.
  - When every n = 1, the result is identical to before.
  - Torsion note, before: "Torsion properties are geometric: the modulus ratios n are not applied." After: "J is transformed to the reference material: J = Σ n_i·J_i over the pieces (n taken as the shear-modulus ratio G_i/G_ref, equal to E_i/E_ref for the same Poisson ratio). C_w, the shear centre and β_x are geometric (n not applied)."
- **Labels and show-work (§6):**
  - Torsion tab: new calc block "Transformed J (modulus ratios n)": J = Σ n_i J_i = n₁ × J₁ + … = value, with the geometric Σ J given in the result line.
  - J label, when any n ≠ 1:
    - Properties tile: "J (transformed Σ n·J, thin-wall)".
    - Properties table row: "J (transformed, Σ n·J)", with the geometric Σ J in the note.
    - Report step to.J: "St. Venant torsion constant, transformed (Σ n·J …)", with the substitution and the geometric Σ J in its note.
    - Summary and DXF sheet table: the same label.
  - Method tab: the item "Not modelled in torsion: … the modulus ratio n" is reworded.
- **§4 callout:**
  - J is transformed when n ≠ 1.
  - Before: J = Σ J_i (geometric). After: J = Σ n_i·J_i (n_c = smallest n of a connected piece).
  - Governing basis: mechanics of materials. A transformed section scales each material's stiffness by its modulus ratio, and G_iJ_i = (G_i/G_ref)·G_ref·J_i. G_i/G_ref = E_i/E_ref only when ν is the same. For concrete (ν = 0.2) on steel (ν = 0.3), G_c/G_s = 1.083 n, so using n underestimates the slab J by about 8 % (conservative).
  - C_w, the shear centre and β_x are not changed (geometric).
- **Check case:** FHWA Steel Design Example, Section 1, with the slab. Steel: PL 16 × 1¼, web 42 × 7/16, PL 14 × ¾ (one piece). Slab: 102 × 8, n = 1/8, a separate piece across the 1.25 in gap.
  - J_steel = 13.48 in⁴ (thin-wall, unchanged). J_slab = 102 × 8³[1/3 − 0.21(8/102)(1 − (8/102)⁴/12)] = 16,547.9 in⁴ (Roark).
  - Before: J = 13.48 + 16,547.9 = 16,561.4 in⁴.
  - After: J = 1 × 13.48 + 0.125 × 16,547.9 = **2,082.1 in⁴**. With 3n = 24: 13.48 + 16,547.9/24 = **703.1 in⁴**.
  - Concrete 10 × 10 at n = 1/8: 1408.33 → 176.04 in⁴.
  - Two face-contact PL 10 × 1 with n = 1 and 0.5 (one piece): 26.67 → 13.33 in⁴, with the mixed-n warning.
- **Decision (pending engineer review):** a connected piece made of parts with different n takes the **smallest** n (conservative) and is flagged. A mixed-material thin-wall model (e.g. Bredt with n·t walls) is not attempted.
- **Saved data:** no change.
- **Verified:**
  - `check-syntax` passes; Validation 136/136.
  - Headless probe, main vs branch: only J of the models with n ≠ 1 changed (FHWA_n/3n/mp, the concrete-hole models, holeMulti, mixN). All other values are identical, including every model with all n = 1, all 1,660 shapes and the default project.
  - Every output tab built with the FHWA model: new labels shown, 0 console errors.
  - `project-library --tool spc`: the only differences are the 4 new fields `tors.comps[i].n`, `.nMix`, `tors.Jgeo` and `tors.Jn`. They are new keys in the results object; every value that existed before is identical. Save and open are ok.

## 2026-11-07 — PR: claude/spc-l1-note — SPL1: plastic note with modulus ratios: concrete in tension is counted; composite Mp per AASHTO D6.1 / AISC I3.2a (review L1; wording only; PR #1102: https://github.com/mlococo88/All-Structural/pull/1102)

- **Problem (review L1):** with n ≠ 1 the Plastic tab already said that the n-weighted PNA balance is meaningful only for yield-strength ratios. It did not say that concrete below or beside the PNA still counts in tension. For a slab of the FHWA girder geometry:
  - with n = 0.85f′c/F_y = 0.068: Z·F_y = 6,469 k-ft against 6,462 k-ft by AASHTO D6.1 (+0.1 %);
  - with the elastic n = 1/8: 7,020 k-ft (+8.6 %, unconservative if used as Mp).
- **Fix (wording only):**
  - Plastic tab note, `buildPlas`, anchor `<b>Transformed (n-weighted) areas</b>:`. Before: "…the PNA balances n·A, which is meaningful only when n is the ratio of yield strengths." After, appended: "Concrete is not treated as a no-tension material: parts below (or beside) the PNA count in tension at n times the reference yield stress, so with a concrete slab Z is not the composite plastic modulus. For the plastic moment of a composite girder use AASHTO LRFD 10th Ed. (2024) Appendix D6.1 or AISC 360-16 Sections I3.2a and I1.2a (plastic stress distribution; concrete at 0.85f′c in compression only, concrete in tension neglected)."
  - The Report note of the Plastic section (`sprModel`, anchor `Plate model geometry (fillets neglected).`) gets the same sentence when n ≠ 1.
- **Governing provisions cited (checked in the printed specifications):**
  - AASHTO LRFD Bridge Design Specifications, 10th Ed. (2024), Appendix D6.1 "Plastic Moment".
  - AISC 360-16, Section I3.2a (positive flexural strength of composite beams) with Section I1.2a (plastic stress distribution method).
  - Cited, not quoted.
- **§4:** no computed value changes. This is a citation added to a note.
- **Verified:**
  - `check-syntax` passes.
  - Headless probe, main vs branch: 0 differences in any value (40 models, all 1,660 shapes, Validation 136/136).
  - The note shows on the Plastic tab and in the Report model with n ≠ 1, and is absent with n = 1. 0 console errors.

## 2026-11-07 — PR: claude/spc-l3-steps — SPL3: worked steps for S₁, S₂ (c₁,max, c₂,max shown and substituted); Q under "AISC tabulated" labelled (review L3; §6, display only; PR #1105: https://github.com/mlococo88/All-Structural/pull/1105)

- **Problem (review L3, two §6 gaps):**
  1. S₁ and S₂ were given as I/c, but c₁,max and c₂,max were not displayed (the open item from D11).
  2. With "AISC tabulated", Q comes from the model geometry about the centroid that uses the tabulated A and I, and nothing said so. The mismatch is small (an angle: Δȳ = 0.007 in).
- **Fix (display only):**
  - Calc detail → Principal axes (`mkSec(pg, 'cP'`): two lines added after r_min:
    - `c_{2,max} = …, c_{1,max} = …`
    - `S_1 = I_1/c_{2,max} = I₁/c = …, S_2 = I_2/c_{1,max} = …`
    - The result text explains which distance each c is.
  - Properties → Principal axes table: the Note column of S₁ and S₂ now gives the value of c₂,max and c₁,max. Before: 'c measured perpendicular to axis 1' / ''.
  - Report: new steps `pa.c2` and `pa.c1`. Steps `pa.S1` and `pa.S2` get their substitution. Before, `sub: ''`; after, `\frac{I₁}{c₂,max}` with the values.
  - Q tab (`buildQ`): with any part on "AISC tabulated", a note says that Q is the first moment of the model geometry about the section centroid, which uses the tabulated A and I. The model and tabulated areas and centroids differ slightly (fillets), and the difference is not corrected.
- **§4:** no computed value changes. The new lines show values that were already computed (`R.c1`, `R.c2`).
- **Check case (default project, principal axes = x, y):**
  - c₂,max = max(c_top, c_bottom) = max(7.2926, 14.1074) = 14.1074 in, so S₁ = 1977.34/14.1074 = **140.16 in³** (= S_x,bottom).
  - c₁,max = 7.500 in, so S₂ = 373.99/7.500 = **49.866 in³**.
- **Verified:**
  - `check-syntax` passes.
  - Headless probe, main vs branch: 0 value differences (40 models, all 1,660 shapes, Validation 136/136).
  - The new lines appear on the Properties and Calc detail tabs and in the Report model (rotated L6X4X1/2 with the tabulated option and a Q cut: c₂,max = 4.0739 in, and the Q note is shown).
  - 0 console errors.

## 2026-11-07 — PR: claude/spc-l4-pna — SPL4: PNA in a gap reported as the gap range and its middle (review L4; PNA display value, Z unchanged; PR #1107: https://github.com/mlococo88/All-Structural/pull/1107)

- **Problem (review L4):** when the plastic neutral axis lies in a gap with no material, any line in the gap halves the area. The bisection stopped at one end of the gap and reported it, with `flat` = false. Example: PL 12 × 1 over PL 6 × 2, 10 in apart: PNA y = 1.000. Z was correct (138 in³).
- **Fix (`plastic()`, anchor `SPL4 (2026-11-07)`):**
  - After the bisection, if the area above c equals A/2 within 1e-12·A, the two ends of the gap are found by bisection. `cHi` is the largest c with |A_above − A/2| ≤ tol; `cLo` is the smallest c with A_above − A/2 ≤ tol.
  - The result is `flat` = (cHi − cLo > 1e-7 × the depth). When flat, the PNA c is the **middle** of the gap, and `cLo`, `cHi` are returned.
  - Before: `const c = (lo + hi) / 2, …` followed by a ±1e-6 flat test (which always failed at the end of a gap).
  - After: as above. Z is computed at c as before; for a line in the gap it is the same anywhere in the gap.
- **Display:**
  - Plastic tab result: "(the PNA lies in a gap with no material, anywhere from y = 1 in to 11 in; the middle of the gap is shown, and any position in the gap gives the same Z)".
  - Report step label: "PNA at y = 6 in; middle of a gap with no material, which spans y = 1 to 11 in; any line in the gap gives the same Z". The same applies for x and the principal axes (s₁, s₂).
- **§4 callout:** the reported PNA location changes for sections whose PNA lies in a gap, from one end of the gap to its middle. Z does not change. Basis: mechanics of materials (equal-area axis; Z = A₁d₁ + A₂d₂ is the same for any line in a region with no material).
- **Check case:** PL 12 × 1 (centred at y = 11.5) and PL 6 × 2 (centred at y = 0).
  - A = 24, so A/2 = 12 = the top plate.
  - The gap spans y = 1 to 11. PNA before: 1.000; after: **6.000** (range 1–11).
  - Z = 12 × (11.5 − 6) + 12 × (6 − 0) = 66 + 72 = **138 in³**, unchanged.
  - 2C15X33.9 back to back with a 3/8 in gap: PNA for Z_y moves from −0.1875 to 0 (the middle of the gap); Z_y unchanged.
- **Verified:**
  - `check-syntax` passes; Validation 136/136.
  - Headless probe, main vs branch, tolerance 1e-13: the only differences are the PNA location of the two gap models (gap, dblC) and the `flat` flag. Every Z and all other values are identical, including all 1,660 shapes.
  - The new wording shows on the Plastic tab and in the Report. 0 console errors.

## 2026-11-07 — PR: claude/spc-l6-verify — SPL6: "verify" badges removed from AISC 360-16 Eq. E4-8, E4-9, F2-7 and the J2.4 / Table J2.5 weld strength; engineer checks A4 and A5 closed (review L6; wording only; PR #1110: https://github.com/mlococo88/All-Structural/pull/1110)

- **Outcome of the checks (against the printed AISC 360-16 Specification and the AISC v16.0 Design Examples, both in the engineer's reference folder; cited, not quoted):**
  - **A4 / P2a-O1 — closed.** The equation numbers and forms match the printed Specification:
    - Eq. E4-9: r̄o² = x_o² + y_o² + (I_x + I_y)/A_g. The Specification defines it with I_x, I_y about the principal axes. The tool uses I_x + I_y about the centroidal x and y axes, which is the same sum (invariant).
    - Eq. E4-8: H = 1 − (x_o² + y_o²)/r̄o².
    - Eq. F2-7: r_ts² = √(I_y C_w)/S_x.
  - **A5 / P2b, O2 — closed.**
    - Fillet weld in shear per Section J2.4 with Table J2.5: φ = 0.75, Ω = 2.00, F_nw = 0.60F_EXX on the effective throat 0.707w (equal-leg fillet, J2.2a). The tool takes no directional increase (1.0 + 0.50 sin^1.5 θ), which is conservative; for longitudinal welds θ = 0 anyway.
    - HSS corner radii: the AISC v16.0 Design Examples state that the Manual Table 1-11 properties use an outside corner radius of 2t_des (Examples I.3 and I.4). This confirms the tool's 2t_des outside / t_des inside basis (C1 O2).
  - Still open: A3 (AutoCAD MASSPROP sign and principal-moment order). Only the engineer can do it. The independent DXF re-parse of the review matches the tool exactly.
- **Changes (wording and badges only):**
  - Properties → buckling table: "AISC 360-16 Eq. E4-9 " + `VFY2('Equation number as understood …')` → "AISC 360-16 Eq. E4-9". The same for E4-8.
  - Calc block "Polar radius of gyration about the shear centre, and flexural constant": badge `VFY2('Equation numbers as understood …; shear centre from the thin-wall model')` → `VFY` ("thin-wall — verify"). The shear centre is still thin-wall.
  - Report steps bk.ro, bk.H, bk.rts: ref "AISC 360-16 Eq. E4-9 (equation number: verify)" → "AISC 360-16 Eq. E4-9". The same for E4-8 and F2-7.
  - References table: "Eq. E4-8 (H), E4-9 (r̄o), F2-7 (r_ts): equation numbers as understood by the tool, verify" → "Eq. E4-8 (H), E4-9 (r̄o), F2-7 (r_ts)".
  - Weld calc block:
    - ref "… throat 0.707w — verify" → "… throat 0.707w".
    - badge `VFY2('Weld strength as understood for AISC 360-16 J2.4; minimum size (Table J2.4) and base metal not checked')` → `VFY2('Weld metal strength per AISC 360-16 J2.4 / Table J2.5. Not checked: minimum and maximum weld size (Table J2.4, J2.2b) and base metal (J4.2)')`. The badge stays, for the items that are not checked (review L2).
  - Method text: "(AISC 360-16 J2.4, Table J2.5 — verify)" → "(AISC 360-16 J2.4, Table J2.5)".
  - HSS model: "the basis of the AISC tables as understood — verify" → "the basis of AISC Manual Table 1-11 as stated in the AISC v16.0 Design Examples".
  - Code comment of `WELD_PHI`: "— verify" → "checked against the printed Specification, SPL6".
- **ENGINEER_CHECKS.md:** rows A4 and A5 removed. **tools.html** ("Open engineer checks"): the Section Properties item for E4-8/E4-9/F2-7, J2.4/J2.5 and HSS radii is removed; the A3 MASSPROP item stays. AUDIT.md has no separate entry for A4 or A5.
- **§4:** no formula, factor or value changed. Code references are unchanged apart from removing "verify".
- **Verified:**
  - `check-syntax` passes.
  - Headless probe, main vs branch: 0 value differences (40 models, all 1,660 shapes, Validation 136/136).
  - Every output tab built; 0 console errors.

## 2026-11-07 — PR: claude/spc-l7-pipe — SPL7: note on the accuracy of the pipe and round-HSS annulus model (review L7; wording only; PR #1111: https://github.com/mlococo88/All-Structural/pull/1111)

- **Problem (review L7):** the annulus model of Pipe shapes (OD, t_des) differs from the v16.0 Pipe table by up to ±3.4 % in A, I, S, Z and J, in both directions (Pipe20XS +3.4 %, Pipe10STD −3.3 %, Pipe12XXS −2.9 %). Because the sign varies, it is not always conservative. The tool did not say so. The numbers are in the SPH1 table.
- **Fix (wording only):**
  - Single-shape AISC comparison hint (`aisCompare`): for a Pipe part, the sentence "**Pipe:** the annulus (OD, t_des) differs from the tabulated A, I, S, Z and J by up to about ±3.4 % over the v16.0 Pipe table (Pipe20XS +3.4 %, Pipe10STD −3.3 %), in both directions; for design, use the tabulated values (tick "Use AISC tabulated" for A, I) or check against the Manual." is added.
  - Method → Rolled shapes: "round HSS/pipe as an annulus (OD, t_des)." → "… (OD, t_des; over the v16.0 tables round HSS agree within about −0.4 to +1.9 % and Pipe within about ±3.4 % in A, I, S, Z and J, both signs, so for pipe use the tabulated values for design)."
- **§4:** no computed value changes. Basis: AISC Shapes Database v16.0 (comparison only).
- **Verified:**
  - `check-syntax` passes.
  - Headless probe, main vs branch: 0 value differences.
  - The note shows for Pipe20XS (Section and Properties tabs) and in the Method tab. 0 console errors.
## 2026-11-07 — PR: fix/report-plaintext-tex (PR #1138: https://github.com/mlococo88/All-Structural/pull/1138) — the plain text this tool compares keeps its pre-TXP form (shared/steps.js TXP; no change on screen or in print)
### Where
- the Report harvest (which tab content is added to the Report). Anchor text: `legacy` next to the call below.
- Before: `let txt = ''; try { txt = SharedReport.text(SharedReport.build(model)); } catch (e) { return; }`
- After: `let txt = ''; try { txt = SharedReport.text(SharedReport.build(model), { legacy: true }); } catch (e) { return; }`
### Problem
- shared/steps.js `toText` (and so `SharedReport.text`) now writes TeX outside the notation subset as readable text (TXP, `fixlog/shared-steps.md`).
  This tool uses that plain text internally (to decide what to copy into its Report, or as a label / note / sheet text); `{ legacy: true }`
  keeps that text exactly as before, so the Report, the labels and the sheets stay as they were.
### Governing provision
- None (display only; no computed value changes).
### Check case
- Default project, origin/main vs this branch, headless: the Report's rendered text (`.rp-doc` textContent) and the page text are identical.
### How verified
- `node tests/check-syntax.mjs`; `node tests/engine/run.mjs`; the headless comparison listed in the PR.

## 2026-11-08 — PR: nl-spc-a (PR #1174: https://github.com/mlococo88/All-Structural/pull/1174) — SPNL-1: long Method-tab notes as a bold lead and a list (display only, no result change)

### SPNL-1. Method tab: long items split into a lead line and a list   [display only] [no result change]
- **Request (engineer, 2026-11-07/08):** "There are some sections that just have this block of text. Can we split this up into a numbered list or bullets or some other way so it's not just a text that will likely get overlooked because it's too long." Approved for all tools. Part 1 of 2 for this tool: the Method tab (and so the Report's "As printed: Method and assumptions" section, which is built from it). The other tabs, the input panel and the Report's own notes follow in SPNL-2.
- **Rule used:** a note is long if it is over ~300 characters, has 3 or more sentences, or carries several facts in one paragraph. It becomes a one-line bold lead, then a list with bold lead words. Every sentence, number, citation and link is kept, in the same order; only lead words, list-start capitals and end punctuation are new. New lead words carry no digits, so the digit sequence of the page is unchanged.
- **New helper** (after `function el(`), anchor `/* SPNL (2026-11-08, engineer`:
  ```js
  function spNL(lead, items, o) {
    o = o || {}; const L = o.ol ? 'ol' : 'ul';
    const li = (items || []).filter(Boolean).map(x => '<li>' + (Array.isArray(x) ? '<b class="spNLk">' + x[0] + '</b>' + (x[1] ? ' ' + x[1] : '') + (x[2] ? spNL('', x[2]) : '') : x) + '</li>').join('');
    return (o.act || []).filter(Boolean).map(a => '<div class="warnBox spNLa">' + a + '</div>').join('') + (lead ? '<div class="spNLl">' + lead + '</div>' : '') + (li ? '<' + L + ' class="spNLu">' + li + '</' + L + '>' : '');
  }
  ```
  An item is `'text'`, `[lead words, text]` or `[lead words, text, sub-items]` (one nested list, used once: Closed loop (2)). The element that holds the note gets the class `spNL`.
- **CSS** (after `.manList{…}`), tool-scoped, no new colours, print keeps a list item on one page:
  ```css
  .spNL .spNLl{font-weight:600;margin:0 0 1px}
  .spNL .spNLu{margin:2px 0 3px;padding-left:18px}
  .spNL .spNLu>li{margin:1px 0}
  .spNL .spNLa{margin:2px 0 4px}
  @media print{.spNL .spNLu>li{break-inside:avoid}}
  ```
- **Report** (`spxWalk`, after `if (e.matches('.kp')) { kp(e); return; }`), anchor `if (e.matches('.spNL')) {`: an `.spNL` element is kept or skipped as one note (`T.fresh` on its text without the bold lead words, `T.newNum` on the whole text, as for any note), then printed as one Report line per part: the action line (warning style), the lead, then each item. Prefixes: a note that is a Method-tab bullet prints "• lead", "◦ item", "– sub-item"; any other note prints "lead", "• item", "◦ sub-item". A numbered list (MASSPROP steps) prints with bullets in the Report (no new digits). Without this branch the lead and the items would be lost (the walker only prints leaf text blocks).
- **buildManual:** `P(x)` and `UL([...])` take `NL(lead, items, o)` = `{ nl: spNL(lead, items, o) }` as well as a string (`<li class="spNL">` / `<div class="manP spNL">`). Items changed (anchor = the old opening text → new lead → item lead words):
  1. Scope "Section properties of built-up sections" → Phase 1 / Not included.
  2. "Move: drag a selected part." → Snapping / Arrow keys / Exact positions / With "Prevent overlap" on.
  3. "Right-click a part:" → lead "Right-click a part (or the background):" → Flip, rotate, mirror / Align / Edit / Right-click the background.
  4. "Flip and rotate act about the part centroid" → lead "Flip and rotate act about one point:" → One part / Several parts / Flip horizontal / With "Prevent overlap" on / If the part then overlaps another / Holes.
  5. "Rolled shapes (AISC Shapes Database v16.0)" → W/M/S/HP / C/MC / L / WT/MT/ST / Rectangular HSS / Round HSS/pipe / Fillets and toe radii.
  6. "S, C, MC and ST shapes (sloped inner flange faces)" → lead "… the outline is fitted to the tabulated values." → Database / Outline / Fit / MC shapes with flatter flanges / Independent checks / Reference point / Torsion.
  7. "AISC tabulated option (per part)" → Used / Recommended / Plate model always / One rolled shape alone.
  8. "Data sources:" → action line first ("verify against the printed Manual before relying on a tabulated value.") → W, M, S, HP, C, MC, HSS and Pipe / L, WT, MT, ST and 2L / Cross-checks.
  9. Plastic "The plastic neutral axis divides" → Found / Z / Computed / PNA in a gap.
  10. Torsion "Model:" → Rolled shapes / Tubes.
  11. Torsion "Connections:" → At an angle / Face contact / On a tube wall / Other contacts.
  12. "J, closed cells:" → Loops inside solid material / One cell / Several cells / Open branches.
  13. "Shear centre and Cw" → Shear centre / Warping constant / Not computed.
  14. "Not modelled in torsion:" → Modulus ratios n / Geometric.
  15. Q "Q = first moment" → Symmetric sections / With Ixy ≠ 0 / Shear stress.
  16. "Connections = the contacts of the Torsion tab" → For each / Loads.
  17. "Sign and formula." → Group of parts / Same as the Q cut / Reported.
  18. "Closed loop" → lead "… the first of these that applies." → (1) Symmetry / (2) Thin-wall closed-section shear flow (sub-items Flow / Load correction / Result) / (3) Otherwise n/a.
  19. "Connector check (optional, per contact):" → Fasteners / Fillet welds / Not checked.
  20. "Weight per length" → Density per part / Modulus ratio n / Holes / AISC tabulated.
  21. "Coating (paint) area" → lead "… area per length = perimeter × length." → Exposed perimeter / Outside perimeter / Geometry.
  22. "r̄o, H (AISC 360-16 Eq. E4-9, E4-8" → lead "Buckling parameters:" → r̄o, H / rts / ho.
  23. "Wagner coefficient βx" → Computed with / Sign / Use.
  24. "Kern:" → lead "Kern, Mohr's circle and the central ellipse of inertia:" → Kern / Mohr's circle / Central ellipse of inertia / Overlays.
  25. "Stresses tab:" → Stress / Transformed sections / Shown / No design check.
  26. MASSPROP "Export DXF (Project tab)" → Polygons / Circles / Precision and units.
  27. "Layers:" → one item per layer.
  28. "Coordinate basis" → Section centroid at 0,0 (default) / Or the tool's own origin / Axes.
  29. "Steps:" → a numbered list of the five AutoCAD steps.
  30. "Differences to expect:" → Unweighted / Rolled shapes / Overlapping parts / Not in MASSPROP.
  31. Saved data "Files:" → lead "Files: Export JSON and Import JSON." → Export JSON / Import JSON / Optional fields (Phase 2a …) / Phase 2b.
  32. Limitations "Thin-wall torsion is approximate" → Stocky elements / Thick flanges.
- **Not changed:** items under ~300 characters with one or two sentences (Select, View, Keys, Each part, Modulus ratio n, Elastic properties, J open parts, Pieces not connected, Open, This browser, Shared project info, the two short Limitations).
- **Formulas, factors, units, code references:** none changed (§4 does not apply). **Saved data:** none.
- **Check case:** Method tab, "Closed loop": before one 1,166-character paragraph; after the lead "Closed loop (the parts stay connected through other parts; statically indeterminate): the first of these that applies." and three items, (2) with three sub-items; "½|Φ|", "4-plate box", "q(s) = q0 − ∫t·∂σ/∂z ds", "∮q/t ds = 0" unchanged. Report §9 "As printed: Method and assumptions": "• Closed loop …", "◦ (1) Symmetry: …", "◦ (2) …", "– Flow: …", "– Load correction: …", "– Result: …", "◦ (3) …".
- **How verified:** headless Chromium, origin/main vs the branch, 9 cases (default; plate girder with weld and bolt connector checks, stresses and Vy; 4-plate box with ASD Vx, Vy; W14X90 with cover plates and n = 2; double angle; laced 2C; S12X35 tabulated + C10X20 with n = 3; W14X730; two overlapping plates), every Report Include box on: results (`SPCUI.res`) identical; every output tab, every input tab, the strip and the Report text (`SharedReport.text`) have identical digit sequences; only the Method tab and the Report text changed. Validation 136/136. 0 console errors. Screenshots at 1440 and 390 px. Tests: see the PR.
- **Observation (not changed, §4/§9):** item 22 still says "equation numbers to be verified against the printed Specification" for E4-9 / E4-8, although SPL6 (#1110) records them as checked against the printed Specification. Left as is; for the engineer to decide.
- **Other copies:** none.

## 2026-11-08 — PR: nl-spc-a2 (PR #1180: https://github.com/mlococo88/All-Structural/pull/1180) — SPNL-2: long notes on the other tabs, the input panel, the warnings and the Report as a bold lead and a list (display only, no result change)

### SPNL-2. Long notes outside the Method tab: lead line and list   [display only] [no result change]
- **Request:** as SPNL-1 (#1174), part 2 of 2. This part uses the `spNL` helper, the CSS and the `spxWalk` `.spNL` branch from SPNL-1. A note element `el('div', 'hint', '…')` becomes `el('div', 'hint spNL', spNL(lead, [[lead words, text], …]))`. An item that is `null` is skipped, so conditional sentences stay conditional.
- **New Report helper** (after `function spNL(`), anchor `/* SPNL (Report): the same note as Report note items`:
  ```js
  function sprNL(lead, items, o) {
    o = o || {}; const n = t => o.warn ? { type: 'note', warn: true, text: t } : { type: 'note', text: t };
    return [lead ? n(lead) : null, ...(items || []).filter(Boolean).map(x => n('• ' + (Array.isArray(x) ? x[0] + (x[1] ? ' ' + x[1] : '') : x)))].filter(Boolean);
  }
  ```
  A Report note `{ type: 'note', text: 'A. B. C.' }` becomes `...sprNL('A.', [['Lead:', 'b.'], ['Lead:', 'c.']])`.
- **Warning kept byte-identical** (engine, torsion, anchor `if (thick.length) {`): the "Thick flanges (b_f/2t_f ≤ 5.5: …)" message pushed to `T.warn` is built from the same pieces and is unchanged; the Report notes and the "Check the model" lists still read it. A display-only `T.warnNL[message] = [lead, items, action lines]` was added. The Torsion tab (`(T.warn || []).forEach(…)`, anchor `/* SPNL: T.warnNL = display only */`) draws it as the action line "Use the AISC tabulated J of the shape, or check J by another method." first, then the lead "Thick flanges (…):", then "Thin-wall J: …". Other `T.warn` messages print as before.
- **Notes changed (anchor = the old opening text → new lead → item lead words):**
  1. Parts tab: "Click a part to change its size" → On the drawing / In the list.
  2. Parts tab: "New parts go to the centre of the view." → Place them / Right-click a part.
  3. Parts tab, rolled shapes: "Shapes are drawn and computed as their plates" → For comparison / L, WT, MT, ST and 2L data / Add.
  4. Settings tab, "Prevent overlap" hint: `chkRow(…, hint)` → `chkRow(body, 'Prevent overlap', nov)` + `el('div', 'hint spNL', …)`. Lead "Solid parts may touch but not overlap:" → Dragging / New, pasted and copied parts / Typed positions and sizes / Rotate or flip / Holes / Turn off / This setting.
  5. Templates tab, library: "Stored for each part:" → lead "What is stored:" → Stored for each part / Plus / Positions.
  6. Templates tab, library: "Import accepts a library file" → Library file / Project file / Storage.
  7. Section tab, single rolled shape (`aisCompare`): "The plate model of W, M, HP, L, WT and MT shapes" (about 1,100 characters) → lead "Plate model and AISC tabulated values:" → Fillets / Sloped flanges / Torsion / AISC J and Cw / Thick flanges / Elastic results / Z and the torsion constants / L, WT, MT, ST data / Pipe (pipe only).
  8. Properties, Mohr's circle: "Sign convention: I horizontal" → Points / Rotation / Other texts.
  9. Properties, buckling parameters: "xo, yo: shear centre from the centroid" → r̄o and H / n/a / v.
  10. Properties, kern: "N vertices, one per edge of the convex hull." → No stress reversal / Drawing / Transformed section (n).
  11. Properties, weight: "Weight = Σ Ai·ρi" → Modulus ratio n / AISC tabulated or Rolled shapes / Densities.
  12. Properties, coating: "Paint area per length" → Faying faces / Round parts / Rolled shapes.
  13. Calc detail, parallel-axis table: "Units: …" → Holes / Columns with n / Distances.
  14. Calc detail, Wagner βx: "Sign convention: v is measured positive toward the tension side" → So / Area integral / Approximation for monosymmetric I-sections / AISC 360 / EN 1993 (zj) and AS 4100.
  15. Plastic: "Plastic neutral axis (PNA): the line" → Z / Geometry / Transformed (n-weighted) areas / Concrete / Composite girder (the last three only with modulus ratios).
  16. Torsion warnBox: "Thin-wall approximation — verify." → Model / Fillets / Results.
  17. Torsion, contacts: "Touching parts are assumed connected continuously" → Untick a contact / Area properties.
  18. Torsion, Cw: "Centre-line model: A = …" → Check / Elements meeting at one point.
  19. Q & shear flow: "Vx, Vy act through the shear centre" → Load basis / Saved.
  20. Q & shear flow: "q = longitudinal shear force per unit length" → Click a row or a tag / Contacts / Separate pieces / Holes outside the parts (the last two only when they apply).
  21. Q & shear flow, "Connector checks: what is and is not checked": the Fasteners item (Required spacing / D/C), the Fillet welds item (Intermittent welds) and the "Not checked (verify separately)" item (Welds / Fasteners / Built-up members / Fatigue / Other). The list maps `{ nl }` items to `<li class="spNL">`.
  22. Stresses: "Colour: σ from blue" → Dashed / Hover a part / Transformed section.
  23. Stresses: "Sign convention: P > 0 tension" → σ > 0 / With Ixy ≠ 0 / Transformed section / AISC tabulated / Model.
  24. Validation: "Tolerance 1e-9 (relative)" → "Comparisons with AISC tabulated values have engineering tolerances, because:", with the sub-items Plate model and Torsion.
  25. Drawings: "One DXF file (AutoCAD R12 …):" → Sheets / Layers / Export DXF / Title block. (`SharedDxf.PRINT_NOTE` is a shared file and is not changed.)
  26. Report, Inputs (harvest): "x, y: part centroid from the origin." → lead "Columns:" → x, y / A / Basis.
  27. Report §1.1: "Check the model: <all warnings in one line>" → lead "Check the model:" and one "• " line per warning, all in the warning style. The warning strings are unchanged.
  28. Report §1.2 notes (`spxResults`): when there are two or more, the lead "Notes on these values:" and one "• " line each.
  29. Report §5: "Each part about its own centroid" → Holes / Steps.
  30. Report §7: "PNA: the line that divides the … area into two equal halves" → Z / Geometry / Transformed (n-weighted) areas / Concrete / Composite girder / Steps.
  31. Report §8 warning: "Thin-wall approximation — verify: J and C_w are computed" → Fillets / J (n/a only) / C_w (n/a only) / Worked.
  32. Report, About this report: "Inputs first, then the section drawing and the results." → Worked values / § links / Scope / Units.
- **Not changed:**
  - Equations (KaTeX lines).
  - "Worked in" link lines.
  - The c₁,max / c₂,max result line (282 characters, two clauses of one definition).
  - `SharedDxf.PRINT_NOTE` (shared file).
  - List items under ~400 characters that hold a single fact.
  - The other warnings: one sentence each, already list items.
- **Formulas, factors, units, code references:** none changed (§4 does not apply). **Saved data:** none.
- **Check case:** W14X730 alone. Section tab, comparison note:
  - Before: one 1,089-character paragraph.
  - After: the lead "Plate model and AISC tabulated values:" and eight items. "W14X730 +9 %", "WT7X436.5 +11 %", "within about 1–3 %" and "b_f/2t_f ≤ 5.5" are unchanged.
  - Torsion tab, Thick flanges warning: the action line is first, then "Thick flanges (b_f/2t_f ≤ 5.5: W1 W14X730 1.82):" and "Thin-wall J: …".
  - Report §10.1 still prints the warning as one unchanged line.
- **How verified:** same harness as SPNL-1: headless Chromium, origin/main (with SPNL-1) vs the branch, 9 cases, every Report Include box on.
  - `SPCUI.res`: identical, except the new display-only `tors.warnNL`. That field was removed before comparing; `tors.warn` is identical.
  - Digit sequences identical: every output tab, every input tab, the strip and the full Report text (`SharedReport.text`).
  - Screen Report viewer: only its `innerText` changed. The viewer renders subsections lazily, so taller notes push a later subsection out of the rendered range. The Report content is identical, as `SharedReport.text` and the model show.
  - Validation 136/136. 0 console errors. Screenshots at 1440 and 390 px. Tests: see the PR.
- **Other copies:** none.

## 2026-11-08 — PR: spc-left-summary (PR #1184: https://github.com/mlococo88/All-Structural/pull/1184) — SPLS: key results in a left summary column from 1200 px (display only, no result change)

### SPLS. Results summary column on the left at 1200 px and wider   [display only]
- **Request (engineer, 2026-11-07/08):** add the left summary panel to the tools with summary or result cards, the way it was done in Retaining Wall (RWDL #959, RWLB #984), Spread Footing (SFLB #988), Light Pole (LPLB #991, #994/#997) and Shear and Moment Diagrams (SMLS #1130).
- **What changed (screen only):**
  - From **1200 px** a new left column `#spcDashCol` sits to the left of the input panel: **240 px** wide up to 1499 px, **280 px** from 1500 px.
  - It holds "Results summary": one chip per value, each with name, value and status.
    - **Check the model:** the warning count, in warning style. Expands to the warnings.
    - **Key properties:** the Section-tab key properties with the same labels, values and formatting as the `buildSecSummary` tiles (A, x̄, ȳ, Ix, Iy, Ixy, I1, I2, θp, Sx top / bottom, Sy, Zx, Zy, rx, ry, rmin, J, Cw). J is flagged "check" when `T.jHigh`.
    - **Shear centre:** xo, yo.
    - **Torsion warnings:** the count, when there are any.
    - **Connector D/C:** one chip per contact with a connector check. Same value (`nf(cs.dc, 'n', 3)`) and same OK / NG rule (`cs.dc <= 1`) as the D/C column of the Q & shear flow table.
    - **Validation:** "136 / 136 pass", or FAIL.
  - Status counts in the head: "N NG", "N warn", or "no NG".
  - **Click a chip (or Enter / Space):** opens the card that works the value and flashes it (CLAUDE.md §6). This uses the D11 "Worked in" targets (`spcGoto`: Calc detail Parallel-axis table / Centroid / Moments of inertia / Principal axes, Plastic Zx / Zy, Torsion J / Cw). A connector chip opens the Q & shear flow table with that contact selected. The Validation chip opens the Validation tab, and Check the model opens the Section tab.
  - The ▸ / ▾ button shows the chip's detail and "→ Tab · Card". NG and warning chips start open, as in the other tools.
  - « shrinks the column to a 42 px strip, which shows the vertical title and the counts; » opens it again. The state is stored in this browser under the per-tool UI key **`spc_dashCollapsed_v1`** ('1' = collapsed). It is not in the project, the autosave or the export (§5).
  - The canvas is redrawn when the column changes width.
  - **Below 1200 px nothing changes:** tablet and phone layouts are as before, and the column is `display:none`. It is hidden in print (Print prints the Report, which is unchanged).
- **Decision (pending engineer review):**
  - The Section-tab key-property tiles stay where they are while the column is open; the column is visible from every tab.
  - Shear and Moment Diagrams hid its cards while the column was open. Here the tiles sit beside the drawing and are part of the Section tab, so they are kept.
- **Where (`Section Property Calculator.html`):**
  - **CSS:** after `#outputPanel{…}`, the block that starts `/* SPLS (2026-11-08, engineer: the left summary panel`.
  - **HTML:** the first child of `<div id="main">` is `<aside id="spcDashCol" aria-label="Results summary">`, containing the head (`#spcDashTgl`, `#spcDashTtl`, `#spcDashCnt`), `#spcDashSub` and `#spcDash`.
  - **JS:** after `function spcGoto(card) {…}`, the block `/* SPLS … */`: `SPCD`, `spcDashItems()`, `spcDashGo(it)`, `spcDashRender()`, `spcDashPlace()`, `spcDashColl(v, save, redraw)` and a start-up IIFE.
  - `renderOutput(light)` now ends with `spcDashRender();`.
- **Formulas, factors, units, code references:** none changed. The chips read `R`, `R.tors`, the shear flow (`SPC.shearFlow`, only when a connector is entered, and not cached on `R` so the result object is unchanged), `sfVal`, `connSummary` and `VAL` as the tabs do. No new calculation.
- **Saved data:** none. New UI key `spc_dashCollapsed_v1` (prefixed per tool).
- **Check case:** welded girder PL 16 × 1 / PL 1/2 × 36 / PL 16 × 1, Vy = 100 kip LRFD.
  - Connectors: top contact fillet weld w = 1/8 in (two welds); bottom contact bolts φRn = 20 kip, 2 lines, s = 6 in.
  - Chips: A = 50 in², Ix = 12,899 in⁴, Zx = 754 in³, J = 12.208 in⁴.
  - Connector chips: "#1 … D/C 0.412 OK" and "#2 … D/C 0.344 OK", the same as the D/C column of the Q & shear flow table.
  - Validation chip: "136 / 136 pass".
  - The Zx chip opens Plastic · Zx. A connector chip opens Q & shear flow with that contact selected.
- **How verified:**
  - Headless Chromium, origin/main vs the branch, the 9 cases of SPNL-1: `SPCUI.res` identical; every tab, input tab, strip and Report text identical.
  - Column measured at 1440, 1250 and 390 px: 240 px wide at 1440 and 1250 px; hidden at 390 px, with no sideways scroll.
  - Collapse: 42 px, and the key is written.
  - 0 console errors.
  - Tests: see the PR.
- **Other copies:** none (the same pattern, not shared code, as SMLS / SFLB / RWLB / LPLB).

## 2026-11-08 — PR: spc-e4-cite (PR #1217: https://github.com/mlococo88/All-Structural/pull/1217) — Method tab: AISC 360-16 Eq. E4-9 / E4-8 cited plainly; "to be verified" removed (SPE4; wording only, no result change)

- **Problem:** the Method tab, "Buckling parameters:" item r̄o, H still said "(AISC 360-16 Eq. E4-9, E4-8 — equation numbers to be verified against the printed Specification)", although SPL6 (PR #1110) recorded both equation numbers and forms as checked against the printed AISC 360-16 Specification (A4 closed). The observation was recorded under SPNL-1 ("item 22").
- **Where:** `Section Property Calculator.html`, Method tab builder (anchor `NL('<b>Buckling parameters:</b>'`, ~line 7084).
  - Before: `['r̄<sub>o</sub>, H', '(AISC 360-16 Eq. E4-9, E4-8 — equation numbers to be verified against the printed Specification) from the thin-wall shear centre; n/a when the shear centre is n/a.'],`
  - After: `['r̄<sub>o</sub>, H', '(AISC 360-16 Eq. E4-9, E4-8) from the thin-wall shear centre; n/a when the shear centre is n/a.'],`
- **Governing provision:** AISC 360-16 Eq. E4-9 (r̄o² = x_o² + y_o² + (I_x + I_y)/A_g) and Eq. E4-8 (H = 1 − (x_o² + y_o²)/r̄o²), as checked in SPL6. The citation itself is unchanged; only the "to be verified" wording is removed.
- **Formulas, factors, units:** none changed. **Saved data:** none. The "thin-wall — verify" badge of the Calc detail block stays (it is about the thin-wall shear centre, SPL6).
- **Check case:** default section, Method tab and Report §9 "As printed: Method and assumptions": "◦ r̄o, H (AISC 360-16 Eq. E4-9, E4-8) from the thin-wall shear centre; n/a when the shear centre is n/a." Numbers unchanged.
- **How verified:** headless Chromium, origin/main vs the branch, default project: the digit sequence of every input and output tab and of the whole printed Report (`SharedReport.html(SPRP.doc, { lazy: false })`) is identical (the removed text had no digits); only the Method tab and the Report text changed. 0 console errors. Tests: `tests/check-syntax.mjs "Section Property Calculator.html"` (pass); `tests/smoke/project-library.mjs --tool spc` (ALL PASS). The tool has no entry in `tests/smoke/phone-layout.mjs`.
- **Other copies:** none.

## 2026-11-10 — PR: asm-notes-secprop (PR #1312: https://github.com/mlococo88/All-Structural/pull/1312) (SPASM) — assumptions and decisions stated as notes on the tabs and in the Report (CLAUDE.md §6, engineer's rule 2026-11-10)   [display / text only; no result, saved key or format change]
- **Engineer (2026-11-10, #1284):** every assumption or decision is stated in the tool where it applies (the tab card and the matching Report section), saying what the code does and citing the provision, without "pending engineer review".
- **Audit:** every "Decision (pending engineer review)" and every engineer's decision / definition in this fixlog (C1 O1–O6, N-O1–N-O4, R1/R2, P2a-O1–O8, X-O1–X-O4, P2b and P2b-O1–O4, the sweep #156, H1, SPRP, D-SPH2-1–4, SPM1–SPM4, SPL1–SPL7, SPE4 and the UI decisions) and the PR bodies of #94, #1086, #1091, #1098, checked against the tool's notes and the code. The item table is in the PR. Items already stated were left as they are; UI-only items need no note.
- **Where (`Section Property Calculator.html`; anchors are the text before the change):**
  1. `buildPartPane`, hole checkbox hint. Before: `'A hole removes area from the part it lies in and takes that part\'s modulus ratio n (its own n is not used).'` After: the same + ` It must lie wholly inside the material: a hole partly outside it (or in the void of a tube) is an error and no results are shown; holes are not clipped.` (SPM2 decision; `holeCoverCheck`.)
  2. `buildCalc`, card `cTab` hint list, and 3. `sprModel` §5.1 list. Before: `['Holes', 'have negative A.']`. After: `['Holes', 'have negative A; a hole takes the n of the part it lies in and must lie wholly inside the material (one partly outside it, or in the void of a tube, is an error and no results are shown; holes are not clipped).']` (SPM1, SPM2.)
  4. `buildManual`, Elastic properties. Before: `'Overlapping parts are counted twice (a warning names them). Use holes for cut-outs.'` After: `… Use holes for cut-outs: a hole takes the n of the part it lies in and must lie wholly inside the material (one partly outside it, or in the void of a tube, is an error and no results are shown; holes are not clipped).'` (Report §9 as printed.)
  5. New `spcSlopedTors()` before `function buildTors(pg) {` (true when a solid S, C, MC or ST part is present; display only). `buildTors` warn box. Before: `['Fillets', 'are neglected.'], ['Results', …]`. After: `['Fillets', 'are neglected.'], spcSlopedTors() ? ['S, C, MC and ST shapes:', 'J, C<sub>w</sub> and the shear centre use the centre-line model with the average flange thickness t<sub>f</sub>; the flange slope, root fillets and toe radii of the area model are not in it, so J is below the AISC tabulated J.'] : null, ['Results', …]` (D-SPH2-4.)
  6. `sprModel` §8.1 list. Before: `[['Fillets:', 'fillets are neglected.'],` After: `[['Fillets:', 'fillets are neglected.'], spcSlopedTors() ? ['S, C, MC and ST shapes:', '<same text, C_w, t_f>'] : null, R.anyHole ? ['Holes:', 'ignored in the torsion model (gross section).'] : null,` (D-SPH2-4; C1 O5.)
  7. `buildCalcP2a`, card `cWag`, badge tooltip. Before: `VFY2('Sign convention and the standard\'s use of β to be confirmed by the engineer')`. After: `VFY2('Sign convention: positive when the larger flange is in compression (Trahair & Bradford). Informational: no check in this tool uses β; check the sign convention of the method you use it in')` (P2a-O2, closed 2026-10-10.)
  8. `VFY2` default tooltip. Before: `'Interpretation or reference to be verified by the engineer'`. After: `'Check this item independently before relying on it'`. `buildSF` card `sfNot`: the two `VFY2()` calls now pass the texts of the calc blocks: fasteners `'Strength per fastener is your input; spacing limits not checked'`, welds `'Weld metal strength per AISC 360-16 J2.4 / Table J2.5. Not checked: minimum and maximum weld size (Table J2.4, J2.2b) and base metal (J4.2)'` (SPL6).
  9. `buildManual`, DXF "Coordinate basis", Axes. Before: `… the sign the tool uses and, as understood, the sign MASSPROP uses (check once: a 1 × 1 square … gives XY = +0.25).` After: `… the sign the tool uses; check once that MASSPROP uses the same sign: a 1 × 1 square … gives XY = +0.25.` (X-O1, engineer's own check, unchanged.)
- **Governing provision:** none changed. The notes restate the tool's model (mechanics of materials; thin-wall torsion per AISC Design Guide 9, already cited; AISC 360-16 J2.4 / Table J2.5 as already cited).
- **Formulas, factors, units, code references, saved data:** none changed (§4, §5).
- **Check case:** concrete PL 10 × 10 (n = 1/8) with a Ø2 hole at y = +2 and a C10X15.3 below. Torsion tab: the warn box lists "S, C, MC and ST shapes: …"; Report §8.1 lists that item and "Holes: ignored in the torsion model (gross section)."; Calc detail and Report §5.1: "Holes have negative A; a hole takes the n …"; select H1: the Part properties hint ends "… holes are not clipped." No number changes.
- **How verified:** headless Chromium, origin/main e4c8c05 vs the branch, 12 models (default, concrete with hole and mixed n, C15X33.9, W14X90 tabulated, HSS10X6X1/2 + plate, Pipe20XS, overlapping plates, templates girder / box / dblL / star / box2c): `SPCUI.res` identical (part ids normalised), every output tab, the input tabs and the Report text: digit sequences identical; 0 console errors. Over all 128 S, C, MC and ST shapes the thin-wall J is below the tabulated J (the statement of item 5). Tests: `check-syntax` pass; `project-library --tool spc` ALL PASS; `dxf-print-sheets --tool spc` all ok; 390 px: no sideways scroll.
- **Other copies:** none.
- **Open items:** none new.

## 2026-11-10 — PR: claude/hoc-secprop (PR #1389: https://github.com/mlococo88/All-Structural/pull/1389) — Project tab "Hand-offs" section; Use / Share project info moved there from "DXF and shared project info" (HOC; engineer decision 2026-11-10: the hand-off card on the Project tab in every tool)   [display only; no computed value, payload, storage key or saved-data format change]
- **Where:** `#prjPane`: section title `DXF and shared project info` → `DXF` (`#projShare`, its DXF group and the Import / Export JSON buttons the STDS card takes are unchanged); its group `<div class="prjGrp"><b>Project info</b>…#btnUseShared…#btnShare…</div>` is moved to a new section after it, `<div class="sec" id="spcHo">` "Hand-offs": a note (nothing changes until you confirm); "Receive from other tools": Shared project info (`#btnUseShared`); "Send to other tools": Shared project info (`#btnShare`). Same ids and handlers (`$('btnUseShared').addEventListener…`, `$('btnShare')…`).
- CSS after `#prjPane .prjGrp{margin:2px 0 8px}`: `#prjPane #spcHo .prjGrp`, `.prjGrp>b`, `.hoFrom`, `.hoGrp`.
- **Provisions:** none. **Check case:** main vs branch probe (seeded `projectMeta`; Use shared project info → Share project info): the dialogs, the title block and all localStorage keys byte-identical (times and the random part ids normalised): `projectMeta(.updatedAt)`, `projectMeta.adopted.sectionProps`, `spc_autosave_v1`.
- **Saved data (§5):** none. **Decisions (pending engineer review):** none beyond the layout. **Other copies:** none.

## 2026-12-08 — SPDW2: Drawings tab — dimension and leader arrowheads (LDRA), overall dimensions to 1/16 in (DIM16), no leader through a text (LDRO), section fills (SFIL), sheet selection for print and DXF (SBSEL); the Steel Bridge drawing upgrades carried over (notes from the steel-bridge chat, 2026-12-08)   [display and export only; no computed result changes]
- **Request:** the two 2026-12-08 notes from the steel-bridge chat in `pending/Section Property Calculator.md` (drawing upgrades (1)–(4); sheet selection). Done with the opt-in flags already in `shared/dxf.js` (not changed). Not applicable: SBTB (this tool's title block is already 1.0 in on its 17 × 11 sheets); (5) DXUN (nothing to do, as the note says); chained dimensions (`close`): this tool draws no chains. The bookmarked PDF (7) is the next entry (SPPDF).
- **Where (all in `Section Property Calculator.html`, Drawings tab code, anchor `DRAWINGS tab (SPDW, 2026-11-03)`):**
  1. After `const SPDW = {…}` (now with `sel: new Set()`, in memory only) new helpers: `spdwIn16(v)` = `SharedDxf.frac(Math.round(Math.abs(v) * 16) / 16, 16) + '"'`; `spdwArrow(D, l, tip, from)` (copy of Steel Bridge `SBDDrawings.arrow` as Base Plate `bpdwArrow`: opaque SOLID 0.75 h long, 0.3 h each side); `SPDW_FILL` (n = 1 `#2f6db3` ACI 152, n ≠ 1 `#8f9aa5` ACI 8), `spdwFillMode()` (localStorage `spc_dwgFill_v1`: `'off'`, else `'color'`), `spdwArea`, `spdwBands(rings)` (adapted copy of PS Bridge `PSBFills.bands`: horizontal bands at every vertex level, even-odd spans as 3- or 4-corner SOLIDs); `spdwRange`, `spdwRuns`, `spdwSubsetDXF(B, list)` (as Base Plate BPDW2 / Steel Bridge `subsetDXF`).
  2. `spdwBuild`: before `const D = SharedDxf.drawing({ prefix: 'SPC-', fmt: fmtL }), S = [], p = M.project || {};` → after `const D = SharedDxf.drawing({ prefix: 'SPC-', fmt: mm ? fmtL : spdwIn16, dimArrows: true }), …` plus `const fillOn = spdwFillMode() === 'color';`.
  3. Sheet 1 (`sheet('sec', …)`), before the outlines: the fills (each material prim with s > 0 of each part as a ring, round prims as 48-sided polygons; minus every hole or void ring (s < 0, any part) whose first point lies in it; first band SOLID carries the keyhole preview polygon, the others `noPreview`), on `SPC-PARTS-FILL` / `SPC-PARTS-N-FILL`.
  4. Centroid dimensions: before `D.dimH(L.dim, bb[0], c[0], bb[1] - 0.45 * P, bb[1], '<> (C LEFT)');` / `D.dimV(…, '<> (C BOTTOM)');` → after `fmtL(c[0] - bb[0]) + ' (C LEFT)'` / `fmtL(c[1] - bb[1]) + ' (C BOTTOM)'` (the same text as before: the measured value in the tool's own format; only the overall dimensions use `D.fmt`, now 1/16 in).
  5. Part labels: the `lab` / `xl` / `yTop` lines moved above the CENTROID text; `yTop` before `(bb[1] + bb[3]) / 2 + (lab.length - 1) * gap / 2` → after `Math.max(<that>, bb[1] + (lab.length - 1) * gap)` (column no lower than the section bottom); leader end before `D.circle(L.txt, o.c[0], o.c[1], 0.02 * P)` → after `spdwArrow(D, L.txt, o.c, [xl + 0.05 * P, y])`. CENTROID text: before `D.text(L.cen, c[0] + 0.18 * P, c[1] + 0.06 * P, 0.08 * P, 'CENTROID', 0);` → after the first of four places (up right as before, down right, up left, down left) whose text box no leader crosses.
  6. `buildDwg`: buttons `#spdwPrintSel` "Print selected (n)", `#spdwDxfSel` "Download DXF of selected (n)" (file `<project>_sheets_2.dxf`), select `#spdwFill` "Section fills" Colour / Off; a selection bar above the index (n of N selected · All · None · Sheets [range] Tick); a checkbox column in the index (header box all / none); a click on a box no longer previews the row's sheet. Print sheet / Print all sheets / Download DXF (full set) unchanged. The tab's note list gains "Dimensions:", "Leaders:", "Section fills:", "Selection:" (CLAUDE.md §6) and the fill layers.
  7. Method tab, Saved data, "This browser:" now also lists `spc_dwgSheet_v1` and `spc_dwgFill_v1`.
- **Judgment calls (stated on the tab):** overall dimensions in inches to 1/16 in (not feet-inches: sections are detailed in inches), so a 21.4 in depth reads 21 3/8"; the centroid dimensions (C LEFT, C BOTTOM) keep the tool's decimals because they quote a computed result (also in the properties table); mm: dimensions as the tool shows lengths (no change); the leader's small circle at the part centroid replaced by the arrowhead; fills Colour / Off only (no hatch), default Colour, per browser (key `spc_dwgFill_v1`, prefixed, written only for Off; not in the project file); overlapping parts are each filled (darker where they overlap); the sheet selection is not saved.
- **LDRO found:** with many parts on a shallow section (12 plates in a row) the part-label column, centred on the section, reached below it, and the CENTROID text was crossed by the leaders to the parts right of the centroid; both fixed as in 5. In the eight other layouts of the new smoke no leader crossed a text before or after.
- **DXF output changes (deliberate):** every DIMENSION has the arrow style `SDA<k>` and SOLID arrowheads in its block; overall dimension texts to 1/16 in (default project `21.4"` → `21 3/8"`); one leader-arrow SOLID per part on SPC-TEXT (the leader-end CIRCLE removed); with fills on, SOLIDs on the new layers SPC-PARTS-FILL / SPC-PARTS-N-FILL (sheet 1). No other entity changes: in eight layouts (default, girder, concrete + hole + channel, HSS + plate, angle, 2L, star, 14 plates) the entity lists before and after, less fills, arrowheads and the removed circles, are the same set (dimension texts compared separately). No DXF baseline exists for this tool. The Project tab's Export DXF (MASSPROP check) is unchanged.
- **Governing provision:** none (drawing only; no value computed or changed).
- **Check case (default project, W21X62 with a C15X33.9 cap):** sheet 1 at 3" = 1'-0" (k = 4, D.h = 0.4 in): leader arrowheads 0.3 in long (0.075 in plotted); overall depth 21.4 in → 21.4 × 16 = 342.4 → 342/16 = **21 3/8"**; C BOTTOM stays `14.107"`, C LEFT `7.5"`, width `15"`; 38 fill SOLIDs on SPC-PARTS-FILL.
- **How verified:** `node tests/smoke/spc-drawings.mjs` (new): nine layouts — arrowheads on every dimension and at the tip of every part leader, overall dimensions to 1/16 in, centroid dimensions equal to the tool's value, no leader in or through a text or dimension text, fills on sheet 1 only and none in a hole or void; mm dimensions; fills off = on minus the fill SOLIDs; selection (print exactly sheet 2, DXF of selected valid with only it, kept across a redraw, range with a missing sheet, None, full-set DXF unchanged); the fills select and its key; no console errors. `node tests/smoke/dxf-print-sheets.mjs --tool spc` all ok (print pages, scale measured on the PDF). `node tests/smoke/list-input.mjs --part secprop`, `project-library --tool spc`, `decimal-entry --tool secprop`: pass. Sheet screenshots (concrete with hole, HSS void) checked.
- **Saved data (§5):** project / autosave / export unchanged; one new per-browser key `spc_dwgFill_v1` (prefixed for this tool).
- **Other copies:** the band cut is an adapted copy of PS Bridge `apps/ps-bridge/ui/fills.js` (bands, keyhole), the arrow of Steel Bridge `SBDDrawings.arrow` (also in Base Plate `bpdwArrow`), the selection helpers of Base Plate `bpdwRange` / `bpdwRuns` / `bpdwSubsetDXF`; candidates for `shared/dxf.js` later (CLAUDE.md §3, not moved here).

## 2026-12-08 — SPPDF: Report tab "Save PDF" — the calculation report as a bookmarked PDF (shared/report-pdf.js, as Steel and PS Bridge PDFX and Base Plate BPPDF; note (7) from the steel-bridge chat, 2026-12-08)   [display only; no computed result changes]
- **Where (`Section Property Calculator.html`):**
  1. Script tags: after `<script src="shared/report.js"></script>` added `<script src="shared/report-pdf.js"></script>` (jsPDF 2.5.1, svg2pdf.js 2.2.3, MathJax 3.2.2 and the fonts are loaded by that file on the first click only, pinned there; the libraries approved for the report PDF 2026-11-30; no new library).
  2. `buildReport(pg)`, after `SPRP.doc = SPRP.api.doc; spxWire(pg);`: `if (window.SharedReportPdf) SharedReportPdf.attach(pg, o.model, { file: ((M.project && M.project.name || '').trim() || 'section_properties') + '-report' });` — a "Save PDF" button in the report bar after Print report. Print report (report bar and header) and Ctrl+P are kept (judgment call, as Base Plate: nothing removed).
  3. The SPRP header comment notes it.
- **What it writes:** the Report tab's model (same § numbering, the SPRX additions included): cover, Contents with page numbers, bookmarks of the 10 § sections and their 20 subsections (default project), "see §" links, the worked steps set by MathJax.
- **Known (shared file, not changed; open item in pending/Section Property Calculator.md):** the characters ↗ ⊕ ᵀ ∮ ⇒ of the report texts are not in the embedded fonts and are written as "?" (the PDF lists them in a warning).
- **Governing provision:** none (output format).
- **Check case (default project):** Save PDF → `section_properties-report.pdf`, 27 pages, 135 equations (all set by MathJax), outline 10 sections / 20 subsections, PageMode UseOutlines.
- **How verified:** `node tests/smoke/spc-report-pdf.mjs` (new: the button after Print report, no library loaded before use, the download, the outline = the § sections in order with every subsection, each bookmark's page holds its title, only the known font warning, no console errors). `node tests/smoke/dxf-print-sheets.mjs --tool spc` (Ctrl+P still prints the Report, 26 letter pages, no sheet).
- **Saved data (§5):** none (no key; report-pdf.js writes none). **Other copies:** none.

## 2026-12-08 — SPVER: verification against published tabulated properties (AISC Manual 16th Ed. Part 1 / Shapes Database v16.0)   [test only; no code change]
- **Request:** pending item "Verification against published worked examples" (steel-bridge chat, 2026-12-08). Bounded overnight effort.
- **New test:** `tests/engine/spc-aisc-verify.test.mjs` loads the tool's engine block (from `/* AISC Shapes Database v16.0` to `/* SPC-ENGINE-END */`) in a Node vm and runs `SPC.analyze` on single shapes (plate model, "Use AISC tabulated" off). Published values typed in the test from the Manual tables (not read from the tool's copy of the database).
- **Results (tool vs published; hand check of the tool's own model exact in every case):**
  - W36X135: A 39.372 vs 39.9 (−1.3 %; with the four root fillets 4(1 − π/4)(0.75)² = 0.483 in² → 39.855, −0.1 %); Ix 7713.3 vs 7800 (−1.1 %); Iy 228.1 vs 225 (+1.4 %, b_f 12.0 is the rounded detailing value); Zx 503.6 vs 509 (−1.1 %); J 6.451 vs 7.00 (−7.9 %, thin-wall Σbt³/3 without the fillet terms of AISC Design Guide 9); Cw 68,924 vs 68,100 (+1.2 %).
  - HSS10X6X1/2 (t_des 0.465, corner radius 2t): A 13.457 vs 13.5; Ix 171.29 vs 171; Iy 76.77 vs 76.8; Zx 42.99 vs 43.0; Zy 30.09 vs 30.1; J 176.14 vs 176 (all within 0.3 %).
  - Pipe6STD: A 5.218 vs 5.20; I 26.46 vs 26.5; Z 10.58 vs 10.6; J 52.92 vs 52.9.
  - L4X4X1/2: A 3.75 vs 3.75; x̄ 1.183 vs 1.18; Ix 5.562 vs 5.52 (+0.75 %, toe radii and fillet). 2L4X4X1/2 (3/8 in): A 7.50; Ix 11.12 vs 11.0 (+1.1 %); Iy 25.22 vs 25.1 (+0.5 %).
  - WT18X67.5: A 19.686 vs 19.9 (−1.1 %); ȳ 5.009 vs 4.96 (+1.0 %; with the two root fillets 4.960); Ix 635.9 vs 637; Iy 114.1 vs 113; J 3.225 vs 3.48 (−7.3 %); Cw 0 (thin-wall: flange and stem meet at one point) vs 37.3 (Design Guide 9 thick-wall value) — already stated on the Torsion tab ("Elements meeting at one point").
- **Finding:** no difference points to a wrong result; all are the plate model's stated simplifications (Section and Method tabs). No [CALC] item.
- **Not found / not reachable:** AISC Design Examples (e.g. E.12, built-up I-shape with unequal flanges) and textbook built-up / transformed-section worked examples: aisc.org and studylib.net could not be reached from the session (network settings). The item stays open in the pending log for those.
- **How verified:** `QUICK=1 node tests/engine/run.mjs spc-aisc-verify.test.mjs`: 5 passed.

## 2026-12-08 — verification against published built-up examples (SPVER2) — AISC Design Examples E.12 and F.14 pinned   [tests only; no tool change]
- **Request:** engineer 2026-12-08 (verify all apps against the local reference PDFs); follows SPVER (rolled shapes against Manual Part 1).
- **Source:** AISC, "Design Examples", V16.0 Companion to the Steel Construction Manual, Vol. 1 (local licensed copy): E.12 built-up I-shape with different flange sizes (pp. E-70 to E-74) and F.14 plate girder (pp. F-65 to F-67). Numbers and citations only.
- **Test:** new `tests/engine/spc-published.test.mjs` (`SPC.analyze`, `SPC.buckling`, three plate parts each).
  1. E.12 (flanges PL ¾ × 5 and PL ¾ × 8, web PL ⅜ × 10½): A 13.69 (published 13.7), ȳ 6.925 (6.91), Ix 333.4 (334), Iy 39.86 (39.9), rx 4.936 (4.94), ry 1.707 (1.71) — **match** within the example's rounding (it rounds the inside-flange centroid to 11.6 in). J 2.026 (2.01): the tool's thin-wall web runs between flange centre lines (11.25 in), the example uses the clear web (10.5 in), +0.7 %. Cw 794.7 (802) and shear-centre yo 2.493 (2.55), ro² 33.49 (33.8), H 0.8144 (0.808): the example rounds ho to 11.3 in (11.25) and ȳ to 6.91; with those rounded values the same formulas give the published numbers (checked in the test). **Rounding / model length only.**
  2. F.14 (flanges PL 2 × 14, web PL ½ × 62): Ix 67,293 (67,300), Sx 2,039.2 (2,040), Zx 2,272.5 (2,270), J 77.33 (77.3), ho 64.0 (64.0). **Match.**
- No difference that points to a wrong result: no [CALC] item.
- **Formulas, factors, units, code references, saved data:** none changed.

## 2026-12-13 — PR: claude/a1213-popout-b2 (OPOP, pending-log item X-1) — output pop-out windows (shared/popout.js)   [DISPLAY ONLY; no computed value, key or saved-data format changed]
- **Request:** pending/Section Property Calculator.md, note of 2026-12-10 from the steel-bridge chat (engineer: "make that standard across all my apps"; approved for every tool 2026-12-10), closed.
- **Where / before / after:**
  1. After the line (anchor) `<title>Section Property Calculator</title>` added:
     ```
     <script src="shared/popout.js"></script>   <!-- OPOP (2026-12-13): output pop-out windows (?popout=<tab>: results only, read only); first script: it guards storage in a pop-out window -->
     ```
  2. After the line (anchor) `spcStdSave();   /* STDS */` added:
     ```
       /* OPOP (2026-12-13; the Steel Bridge app's, engineer: "make that standard across all my apps"; shared/popout.js): the arrow beside each output tab opens it in a results-only window (?popout=<tab>) that hides the inputs, writes nothing to storage and reloads when the main window's autosave changes. Display only. */
       if (window.SharedPopout) { SharedPopout.tabs({ bar: '#tabBar', tab: 'button[id^="tab_"]', key: b => b.id.slice(4) });
         SharedPopout.init({ tool: 'Section Property Calculator', keys: [LS_AUTO], hide: '#inputPanel,#hdrActs', banner: { before: $('main') }, scroll: '#outputPanel' }); }
     ```
- **Behaviour:** an arrow (↗) after each output tab name opens that tab in a new results-only window (`?popout=<tab>`, any number of them): the input panel and the header actions (#inputPanel, #hdrActs) hidden, a "Results window (read only)" banner, the title "<tab> — <tool> (results window)". The window runs the tool's own start-up on what the main window saved, writes nothing to storage (shared/popout.js keeps its writes in memory) and reloads, scroll kept, when the autosave spc_autosave_v1 changes in the main window. The main window is unchanged except the arrows.
- **Governing provision:** none (display only).
- **Check case:** `node tests/smoke/spc-popout.mjs`: an arrow after every output tab; the Properties window hides the inputs, shows that tab, makes 0 real localStorage writes, reloads and reads the main window's new value after a change there; 0 console errors.
- **How verified:** the smoke above; `node tests/check-syntax.mjs`.
- **Other copies:** none (the shared file: fixlog/shared-popout.md).

## 2026-12-13 — SPC-1: Save PDF smoke tightened to no warnings   [tests only; no tool change]
- **Request:** pending item (overnight run 2026-12-08, SPPDF): ↗ ⊕ ᵀ ∮ ⇒ are written as ↑ (+) T ∫ → in the PDF text since RPFIX (2026-12-08, fixlog/shared-report-pdf.md), so the smoke no longer needs to allow the "written as ?" warning.
- **Where:** `tests/smoke/spc-report-pdf.mjs`, anchor `const warns = await p.evaluate(() => [...document.querySelectorAll('.rp-pdfx li')]`.
- **Before:** `const KNOWN = [/^characters not in the embedded fonts \(written as \?\): [↗⊕ᵀ∮⇒ ]+$/]; … const other = warns.filter(w => !KNOWN.some(k => k.test(w))); assert.deepEqual(other, [], 'only the known warnings');`
- **After:** `assert.deepEqual(warns, [], 'no warnings');` (the `r.eqErrors === 0` check kept).
- **Check case:** default project, Save PDF: 27 pages, 135 equations (all set by MathJax), 0.32 MB, outline 10 sections / 20 subsections, no warnings (the tool is unchanged, so the PDF is the same before and after).
- **Governing provision / formulas / units / saved data:** none changed (test only). **Other copies:** none.

## 2026-12-23 — OPOP3: pop-out window shows its own tab only   [DISPLAY ONLY; no computed value, key or saved-data format changed]
- **Request:** engineer 2026-12-23, first for the abutment calculator ("I just want to see that tab"), then "Yes, fix both gaps and the other pop-out windows".
- **Where:** `Section Property Calculator.html`, the start-up lines with the anchor `SharedPopout.init(`.
- **Before:**
     ```
     SharedPopout.init({ tool: 'Section Property Calculator', keys: [LS_AUTO], hide: '#inputPanel,#hdrActs', banner: { before: $('main') }, scroll: '#outputPanel' }); }
     ```
- **After:**
     ```
     SharedPopout.init({ tool: 'Section Property Calculator', keys: [LS_AUTO], hide: '#hdr,#govStrip,#spcDashCol,#inputPanel', banner: { before: $('main') }, scroll: '#outputPanel' }); }
     ```
- **Behaviour:** the window of an output tab shows that tab alone, over the full width, under the "Results window (read only)" line. Hidden besides the inputs: the page header (#hdr), the result strip (#govStrip), the results summary column (#spcDashCol). The tab bar is hidden by `shared/popout.js`; a link that shows another tab opens it in the same window with "← Back to <its tab>" in that line (fixlog/shared-popout.md, OPOP3). The main window is unchanged.
- **Governing provision:** none (display only).
- **Check case:** `node tests/smoke/spc-popout.mjs`: nothing visible beside the tab, no tab bar, the tab at least 90 % of the window's width; another tab opens with the Back button in view, Back returns to the tab at the scroll it had; 0 storage writes, follows the main window; 0 console errors. On the code before, it fails ("hidden in the window").
- **How verified:** the smoke above; every output tab opened in its window and its content compared with the same tab of the main window; `node tests/check-syntax.mjs`.
- **Other copies:** none (the shared file: fixlog/shared-popout.md).

## 2026-12-25 — PR: claude/drawing-sheet-arrows-1225 (SHNAV) — Drawings tab: previous / next sheet arrows on the preview   [display only; no result changes]
- **Why (engineer, 2026-12-25):** the Steel Bridge app's sheet arrows in every app with drawings.
- **Where:** `SharedDxf.viewer(T.querySelector('.spdwBox'), …)` in the Drawings tab.
- **After:** the options gain `nav: { list: B.S, cur, go: id => pick(id) }`.
- **Behaviour:** ▲ previous and ▼ next sheet after +, − and Fit; a click shows the sheet as the Sheet list does. Details: `fixlog/shared-dxf.md` (SHNAV). No key, saved format, DXF or print output changes.
- **How verified:** `tests/smoke/drawings-nav.mjs --tool spc`.

## 2026-12-29 — PR: claude/spc-review (SPRV) — review of the calculations, input and output   [§4: new checks on holes and polygons; no formula, factor, unit or code reference changed]
- **Why (engineer, 2026-12-29):** "do a deep review of that app and make sure that the calculations are all correct … Make sure the input and output all look correct. Make sure it's formatted correctly, and see if there's any areas for improvement".
- **What was checked:** the engine against an independent finite element program (sectionproperties, open source; about 2,500 six-node triangles over the parts' outlines) on 28 built-up and rolled sections; all 1,660 shapes against their tabulated values; shear flow at 13 connections of 4 sections; equilibrium of the stresses; the kern; scale and rotation; units.
  - **A, centroid, I_x, I_y, I_xy, I_1, I_2, S (28 sections); Z_x, Z_y, Z_1, Z_2, perimeter (the 26 in one piece):** 0.00 % difference.
  - **C_w and shear centre of open sections of plates and W shapes:** within 5 % and 0.1 in. **J (thin-wall):** −1 to −8 % (closed boxes and tubes), +2 to +11 % (open sections of plates and W shapes; the largest where a flange is stocky, which the Torsion tab flags), −12 to −17 % (S and C shapes, fillets neglected).
  - **C shapes, C_w:** the app follows the AISC table (C12X20.7: 111 and 112 in⁶), and both are above the finite element value of the outline with tapered flanges (87 in⁶). Left as it is: the table is the design value.
  - **Shapes:** no wrong table entry found. **Shear flow:** the split between the walls of a closed box agrees with the finite element split within about 2 %.
- **Errors found and fixed**
  - **SPFR, a typed fraction was misread.** `numIn`, `openDimEditor` / `applyDim`, `polyTable`, `actRotatePrompt`; new `numParse`. **Before:** `i.type = 'number'` with `parseFloat(i.value)`: Chrome and Edge drop the "/" in a number field, so `3/4` was read as **34** and n = `1/8` as **18**, without a message. **After:** text fields (`class="numF"`) read by `numParse`: `0.75`, `3/4`, `1 3/4`, `1-3/4`, `-1/2`, with or without an inch mark; anything else is marked and not applied; the field shows the decimal once it is left.
  - **SPRV-1, a polygon whose edges cross** (`analyze`, anchor `if (g.err)`). **Before:** a warning, with results. **After:** an error, no results. *Check case:* vertices (0,0) (4,4) (4,0) (0,6): before A = 4.0 in², I_y = −39.1 in⁴, r_y not a number; after, the message.
  - **SPRV-2, a hole through parts with different n** (`holeHostN`). **Before:** the whole hole took the n of the part it overlaps most, with the warning "may not exist". **After:** an error asking for one hole in each part. *Check case:* plate 10 × 2 (n = 1) under plate 10 × 2 (n = 0.125), hole 1 × 2 centred 1.2 in above the lower plate's centre (0.8 in² in the lower, 1.2 in² in the upper): correct removal 0.8 × 1 + 1.2 × 0.125 = 0.95 in², A = 22.5 − 0.95 = 21.55 in²; the tool gave 22.5 − 2 × 0.125 = 22.25 in² (3 % high, unconservative).
  - **SPRV-3, two holes that overlap** (`overlapChecks`). **Before:** no message. **After:** a warning, as for two solid parts. *Check case:* 10 × 10 plate with two 2 in holes at the same place: A = 100 − 2π = 93.72 in² (correct 100 − π = 96.86); now named "about 3.14 in² removed twice". The results are not changed.
  - **Wrong warning removed:** a hole through two touching parts of the same n was reported as "the area it removes may not exist", though such a hole is exact (a hole outside the material is an error since SPM2). It now says the properties are correct and that the shear flow takes the whole hole from one part.
  - **SPRV-4, C_w of S shapes** (`torsion`, `T.cwHigh`): the thin-wall C_w is 14 to 23 % above the AISC value over the 28 S shapes (S24X121 +13.9 %, S10X25.4 +23.2 %), unconservative for lateral-torsional buckling, and nothing said so. Now a warning on the Torsion tab and in the Report, and a mark on the C_w result. *Check case:* S12X35: flanges 5.08 × 0.544, h_o = 11.456: C_w = 2 × (0.544 × 5.08³/12) × (11.456/2)² = 390 in⁶; AISC 323 in⁶ (+20.8 %). The value is unchanged. C and MC: −2.8 to +0.2 %.
- **Display (SPRV-5)**
  - Report: a zero shown as `0.000` (was `0.0000000000`, a rounding remainder); negative numbers in brackets in a substitution (`3.6074 − (−10.5)`, was `3.6074 − −10.5`); spaces kept in the equations taken from the tabs (`σ = 0 on n·p`, was `0onn·p`); θ_p with one degree sign.
  - Report: with loads entered, Q & shear flow and Stresses are included unless their box was unticked (`spxSel`; before, they were left out until ticked).
  - S_y result: names the side it belongs to ("left (smaller side)") when the two differ. Calc detail: units on every line of S. x_o, V_y, I_xy, R_n … with real subscripts in the result lines. Mohr's circle: the I_1 and I_2 labels no longer lie on X and Y when I_xy = 0.
  - Wording: "Phase 1 / 2a / 2b" removed; the shape list no longer says that every shape is modelled without fillets (S, C, MC, ST and HSS have them since SPH2).
- **Saved data:** no key or format changed. A saved project with a crossing polygon, or a hole through parts of different n, now shows the message in place of results until it is corrected.
- **Governing provision:** none (section geometry; AISC Shapes Database v16.0 for the comparison).
- **Tests:** new `tests/engine/spc-review.test.mjs` (three sections pinned to the finite element values, the hole and polygon checks, all S, C and MC shapes, `numParse`) and `tests/smoke/spc-entry.mjs`; `decimal-entry.mjs --tool secprop`, `spc-drawings`, `spc-popout`, `spc-report-pdf`.
- **Other copies:** none in this tool. The same "/" problem is in the number fields of about 20 other tools (`PENDING.md`).

## 2026-12-29 — PR: claude/fraction-input — number fields take fractions (FRAC)   [data entry]
- **Before:** Chrome and Edge drop "/" and a space typed in a number field, without a message: 3/4 was read as 34, 1/8 as 18, 1 3/4 as 134.
- **After:** 3/4, 1 3/4, 1-3/4 and -1/2 are read as 0.75, 1.75, 1.75 and -0.5; the field shows the decimal once it is left. Decimals are entered as before.
- **To re-apply:** `<script src="shared/fraction-input.js"></script>` in the head, before the tool's own scripts (right after `shared/popout.js` where the page loads it).
- This tool already took fractions (SPFR, above). `numParse()` is now `SharedFraction.parse` (the same rules), and its fields are left out of the script, which they do not need: `SharedFraction.fields({ not: '.numF' });`. The list tables take a pasted fraction.
- No formula, factor, unit or saved format changed (governing provision: none, data entry). **Check:** type `1 3/4` in a dimension field and press Tab: it shows 1.75. Tests: `tests/smoke/fraction-entry.mjs`, `tests/engine/shared-fraction-input.test.mjs`. The script itself: `fixlog/shared-fraction-input.md`.

## 2026-12-29 — PR: claude/spc-fea — finite element torsion and shear, with a checkbox (SPFEA)   [CALC]
- **Why:** engineer, 2026-12-29: "let's go ahead and do everything you suggested, but let's be sure to add a checkbox for whether or not to go with the finite element analysis or just a simplified analysis."
- **Checkbox** (Section, Torsion and Stresses tabs; `M.settings.fea`): on = J, C_w, the shear centre and what follows from them (r̄_o, H, r_ts, β_x) from the finite element analysis; off = the simplified thin-wall method, unchanged. **A project saved before has no `fea` and opens with it off: no saved result moves.** A new project starts with it on. A, I, S, Z, the stress from P and M, and the shear flow at the connections do not depend on it.
- **Engine:** new `shared/section-fea.js` (`window.SharedSectionFea.analyze`; `fixlog/shared-section-fea.md`). In the page engine: `feaApply()` (called at the end of `analyze()` when `settings.fea`), `feaFillets()` (root fillets of W, M, HP, WT, MT and L: r = k_des − t_f, or the radius that gives the AISC A where the first would exceed it by over 1 %), `feaThroat()`. The thin-wall values stay in `R.tors.fe.tw` and are shown beside the new ones.
- **Joints between touching parts** (Torsion tab): joined along the whole contact (default) / welded along the edges / not joined. "Edges" joins a strip as wide as the weld throat a at each open edge: a entered, else 0.707 w of the weld entered on the Q & shear flow tab, else 0.707 × the minimum fillet weld of AISC 360-16 Table J2.4. Saved as `contacts.edge = { key: a or null }`, only when used; `contacts.off` keeps its meaning.
- **Stresses tab:** V_x, V_y (the same as on the Q & shear flow tab) and a torque T (`stress.T`, saved only when entered): shear, normal and von Mises stress over the section, largest values per part. Restrained-warping stresses are not included.
- **Also:** pictures (shear stress from torsion, warping, mesh and joints), worked steps with the numbers, a check on a coarser mesh and of the mesh's area and I; the Report section, the reference and the Method text; Validation group 21.

**Governing provision:** none for J, C_w and the shear centre (elasticity: St. Venant torsion; W. D. Pilkey, *Analysis and Design of Elastic Beams*, 2002, Ch. 5 and 6). AISC 360-16 Table J2.4 only for the default weld size of an "edges" joint.

**Before (off) → after (on), hand checks**
| Section | J off | J on | Check |
|---|---|---|---|
| Plate 12 × 1 | 3.790 (Roark) | 3.79 | bt³/3 (1 − 0.63 t/b) = 4 × 0.9475 = 3.790 |
| W14X90 | 3.837 | 4.07 | AISC v16.0: 4.06 |
| Two plates 12 × 1, face to face, joined | 32.0 less end effect | 28.6 | one plate 12 × 2: 12 × 8/3 × (1 − 0.63/6) = 28.64 |
| The same, not joined | 7.58 | 7.58 | 2 × 3.79 |
| W21X62 + PL 7 × 1/2 on the flange | 4.410 | 4.46 joined, 4.34 edges welded, 2.12 not joined | — |
| W14X90, warping at the flange tips | — | 48.1 in² | AISC W_no = 48.2 in² |

Against an independent finite element program (28 sections): J within 0.3 %, C_w within 0.7 %. All 1,660 AISC shapes mesh and solve; J of W and WT shapes within 2 % of the table.

**Tests:** `tests/engine/section-fea.test.mjs` (closed forms, the pinned reference values, equilibrium, joints, AISC, "off" identical to before), `tests/smoke/spc-fea.mjs`. `tests/smoke/list-input.mjs` compares this tool with the option off.

## 2026-12-29 — PR: claude/spc-fea — tabulated Z, J and C_w; plastic moment; n and 3n; AASHTO weld basis; results to Excel (SPTAB, SPMP, SPN3, SPAW, SPXL)   [CALC]
- **Why:** engineer, 2026-12-29: "let's go ahead and do everything you suggested" (the improvements listed in the pending log).

**SPTAB, a result changes.** One rolled shape on its own, set to "Use AISC tabulated": Z_x, Z_y, J and C_w are now the tabulated values too (before: only A and I). `tabSingle()`, called in `analyze()` after `R.single`. A saved project with such a shape shows the new values.
| W14X90, tabulated | Before | After | AISC Shapes Database v16.0 |
|---|---|---|---|
| Z_x (in³) | 154.23 | 157 | 157 |
| Z_y (in³) | 75.25 | 75.6 | 75.6 |
| J (in⁴) | 3.837 | 4.06 | 4.06 |
| C_w (in⁶) | 15,929 | 16,000 | 16,000 |

**SPAW, a choice added** (the AISC results are as before). Load basis "AASHTO LRFD": R_r = 0.6 φ_e2 F_exx, φ_e2 = 0.80 (AASHTO LRFD 10th Ed. Eq. 6.13.3.2.4-1 and Art. 6.5.4.2), throat 0.707 w. E70, per inch of weld and inch of leg: 0.6 × 0.80 × 70 × 0.707 = 23.76 ksi; AISC LRFD 0.75 × 0.6 × 70 × 0.707 = 22.27 ksi. q = 8 kip/in on two welds: w = 8/(2 × 23.76) = 0.168 in (AISC: 0.180 in). `connCheck()`. Saved as `sf.basis: 'AASHTO'`. (The pending note cited 6.13.3.2.4b, the number of the 9th Edition.)

**SPMP, new:** M_p with F_y for each steel part and 0.85f′_c in compression only for concrete (AASHTO LRFD 10th Ed. Art. D6.1; AISC 360-16 I1.2a): `plasticMoment()`, card "Plastic moment" on the Plastic tab. Hand check, W21X62 (plate model, A = 18.043 in²), F_y = 50, slab 84 × 7, f′_c = 4: T = 902.2 kip; a = 902.2/(0.85 × 4 × 84) = 3.159 in; M_p = 902.2 × (10.5 + 7 − 1.579) = 14,363 kip-in = 1,196.9 kip-ft. Saved only when entered: `parts[].Fy`, `parts[].fc`, `mp.Fy` (ksi).

**SPN3, new:** the steel alone, 3n and n side by side (AASHTO LRFD 10th Ed. Art. 6.10.1.1.1b): `compositeNs()`, card on the Properties tab when a part has n ≠ 1. Same section, n = 1/8: I_x = 1,310.8 / 3,447.4 / 4,450.4 in⁴. Saved only when not 3: `ltk`.

**SPXL, new:** "Copy table for Excel" and "Save CSV" on the Section tab (`xlRows()`), the values of the tab in the display units with 8 figures.

**Display fix:** the comparison of a single shape with the AISC table showed "—" for the tabulated I_x (`aisCompare()`: `t.Ix !== undefined ? rotT(q, 'Ixo') : null` → `rotT(q, 'Ixo')`).

**Tests:** `tests/engine/spc-more.test.mjs`, `tests/smoke/spc-more.mjs`.
