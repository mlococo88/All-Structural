# Fix log — BasePlateAnchorDesigner.html

Governing basis used for fixes: ACI 318-19 (Ch. 17, Table 25.4.2.5, §22.8); AISC Design Guide 1, 2nd Ed.; AISC 360-16 J3.10; ASTM A449.

## 2026-10-04 — PR: claude/fix-baseplate (PR #21: https://github.com/mlococo88/All-Structural/pull/21)

All check cases below were computed by running the page's own script in node
(`vm` sandbox, DOM stubbed) on the original file and on the fixed file. Units: kip, in, ksi.
Default model = the tool's default state (18×18×1.5 A36 plate, W12X65, 2×2 1″ F1554-36,
h_ef 12″, 30×30×36 pedestal, f'c 4 ksi cracked, 1″ grout) unless stated.

### F1. Pryout φ is always 0.70   [calc change] [more conservative]
- **Where:** function `pryout` (≈ line 1740). Anchor text: `const phi = 0.70;` (search `pullout and PRYOUT always take`)
- **Problem:** φ = 0.75 was used whenever shear rebar was present. Pryout is always Condition B.
- **Governing provision:** ACI 318-19 Table 17.5.3 (pullout and pryout: Condition B, φ = 0.70 for cast-in).
- **Before:**
  ```js
  /* ACI 318-19 Table 17.5.3, concrete shear (pryout): Condition A 0.75, Condition B 0.70 */
  const phi = S.vRebar.present?0.75:0.70;
  ```
- **After:**
  ```js
  /* ACI 318-19 Table 17.5.3: pullout and PRYOUT always take the Condition B value
     (0.70 for cast-in anchors), whether or not supplementary reinforcement is
     present. (Previously 0.75 when shear rebar was present.) */
  const phi = 0.70;
  ```
  Label in the Step 5 `vars` changed to `"pryout: always Condition B (0.70) for cast-in anchors, ACI 318-19 Table 17.5.3"`.
- **Check case:** default model, shear rebar present, combo P = −50, Vx = 20. N_cbg = 44.617, V_cpg = 2.0 × 44.617 = 89.234 kip → before φV_cpg = 0.75 × 89.234 = 66.93 kip → after 0.70 × 89.234 = 62.46 kip.
- **How verified:** node run of `comboCapacities` before/after.
- **Other copies of this code:** none (Light Pole / Concrete Anchor have their own anchor code).

### F2. ψ_g = 1.3 for Grade 100 reinforcement   [calc change] [more conservative]
- **Where:** function `tensionDevLengths` (≈ line 2743). Anchor text: `const psi_g = (fy>=100)?1.3`
- **Problem:** Grade 100 used ψ_g = 1.15 (the Grade 80 value).
- **Governing provision:** ACI 318-19 Table 25.4.2.5 (Gr 40/60: 1.0; Gr 80: 1.15; Gr 100: 1.3).
- **Before:** `const psi_g = (fy>=80)?1.15:1.0;`
- **After:** `const psi_g = (fy>=100)?1.3:((fy>=80)?1.15:1.0);   /* ACI 318-19 Table 25.4.2.5: Gr 40/60 1.0, Gr 80 1.15, Gr 100 1.3 */`
- **Check case:** #6 Gr 100, f'c 4 ksi, cover 2, s 6 → (c_b+K_tr)/d_b = 2.5 (cap), ψ_s = 0.8, ψ_t = ψ_e = 1.0. ℓ_d = (3/40)(100000·0.8·ψ_g)/(√4000·2.5)·0.75 → before (ψ_g 1.15) 32.73 in → after (ψ_g 1.3) 37.00 in. Hand: 0.075·80000·1.3/(63.246·2.5)·0.75 = 37.00 ✓.
- **How verified:** node run.
- **Other copies of this code:** the rebar development snippets in other tools (see AUDIT §2.1) — not touched here.

### F3. Tension-breakout A_Nc from the anchors in tension only   [calc change] [more conservative]
- **Where:** function `tensionBreakoutGroup` (≈ line 1240), new helper `breakoutExtents` (after it), `comboCapacities` call (≈ line 2168), `pryout` (≈ line 1749), `drawBreakout` (≈ line 7269).
  Anchor text: `const tp=(tensPts&&tensPts.length)? tensPts : g.pts;`
- **Problem:** A_Nc used the extents of ALL anchors while the demand (ΣT) and ψ_ec,N used the tension anchors only. With moment, A_Nc was overstated.
- **Governing provision:** ACI 318-19 §17.6.2.1, Fig. R17.6.2.1(b) — projected area of the anchors in tension.
- **Before:**
  ```js
  function tensionBreakoutGroup(nT, ca_min, eccX, eccY){
  ...
    const x1=Math.max(g.xmin-1.5*hef, -C.Bx/2 - pxo), x2=Math.min(g.xmax+1.5*hef, C.Bx/2 - pxo);
    const y1=Math.max(g.ymin-1.5*hef, -C.By/2 - pyo), y2=Math.min(g.ymax+1.5*hef, C.By/2 - pyo);
    const ANc=Math.max(0,(x2-x1))*Math.max(0,(y2-y1));
    const ANcRatio=Math.min(ANc/ANco, nT);
  ```
  (pryout) `const Ncbg = tb.ANcRatio * tb.psi_ed * tb.psi_c * tb.psi_cp * tb.Nb;`
  (comboCapacities) `const tb = tensionBreakoutGroup(nT, ca_minT, combo.eccN_x, combo.eccN_y);`
- **After:**
  ```js
  function tensionBreakoutGroup(nT, ca_min, eccX, eccY, tensPts, condA){
  ...
    const tp=(tensPts&&tensPts.length)? tensPts : g.pts;
    const ext=breakoutExtents(tp, hef, C, pxo, pyo);
    const ANc=ext.ANc;
    const ANcRatio=Math.min(ANc/ANco, nT);
    const extAll=breakoutExtents(g.pts, hef, C, pxo, pyo);
    const ANcAll=extAll.ANc, ANcRatioAll=Math.min(ANcAll/ANco, nT);
  ...
  function breakoutExtents(pts, hef, C, pxo, pyo){
    const xs=pts.map(p=>p.x), ys=pts.map(p=>p.y);
    const xmin=Math.min(...xs), xmax=Math.max(...xs), ymin=Math.min(...ys), ymax=Math.max(...ys);
    const ux1=xmin-1.5*hef, ux2=xmax+1.5*hef, uy1=ymin-1.5*hef, uy2=ymax+1.5*hef;
    const x1=Math.max(ux1, -C.Bx/2 - pxo), x2=Math.min(ux2, C.Bx/2 - pxo);
    const y1=Math.max(uy1, -C.By/2 - pyo), y2=Math.min(uy2, C.By/2 - pyo);
    return {xmin,xmax,ymin,ymax,ux1,ux2,uy1,uy2,x1,x2,y1,y2,
            ANc:Math.max(0,(x2-x1))*Math.max(0,(y2-y1))};
  }
  ```
  (pryout — unchanged numerically, uses the all-anchor cone) `const Ncbg = tb.ANcRatioAll * tb.psi_ed * tb.psi_c * tb.psi_cp * tb.Nb;` and the pryout Step 1/Step 4 text uses `tb.ANcAll` / `tb.ANcRatioAll`.
  (comboCapacities) `const tensPts = (combo.perAnchor||[]).filter(p=>p.t>1e-9);` then `tensionBreakoutGroup(nT, ca_minT, combo.eccN_x, combo.eccN_y, tensPts, condAT)`.
  (drawBreakout) extents now from `breakoutExtents(tensB.length? tensB : g.pts, hef, C, pxo, pyo)` with `tensB=c.perAnchor.filter(p=>p.t>1e-9)`; the A_Nco square is centred on the tension cluster; the canvas fit uses `2*max(|ux1|,|ux2|)` so an off-centre cone is not cut off.
- **Check case:** 2×2, s = 12 in, h_ef = 12, pedestal 120×120×60, combo P = 0, My = 600 kip-in. Tension anchors (−6, ±6), T = 21.564 each, ΣT = 43.127. A_Nco = 9·144 = 1296. Before A_Nc = (12+36)² = 2304 → ratio 1.778 → N_cbg = 113.15, φN_cbg = 79.21, DCR 0.545. After A_Nc = 36 × 48 = 1728 → ratio 1.333 → N_cbg = 84.86, φN_cbg = 59.40, DCR 0.726. Pryout N_cbg stays 113.15 (unchanged). Default model, combo 0.9D+1.0W: breakout (T) DCR 0.220 → 0.264.
- **How verified:** node run; all tab builders (incl. `drawBreakout`) exercised with a stub DOM, no exceptions.
- **Other copies of this code:** none. Note: ψ_ed,N still uses the minimum edge distance of ALL anchors (conservative) — see O5.

### F4. Side-face blowout corner factor   [calc change] [more conservative]
- **Where:** function `sideFaceBlowout` (≈ line 1371). Anchor text: `const cornerApplies = (ca2 < 3*ca1) && !groupApplies0;`
- **Problem:** the (1 + c_a2/c_a1)/4 reduction for a single anchor near a corner was missing.
- **Governing provision:** ACI 318-19 §17.6.4.1.1; §17.6.4.2 (group: N_sb "without modification for a perpendicular edge distance").
- **Before:**
  ```js
  const Nsb=160*ca1*Math.sqrt(Abrg)*1.0*Math.sqrt(fc*1000)/1000; /* kip, single anchor */
  ```
- **After:**
  ```js
  const sEdge0 = nearIsX ? (g.sy||0) : (g.sx||0);
  const groupApplies0 = (nT>1 && sEdge0>1e-6 && sEdge0 < 6*ca1);
  const ca2 = nearIsX ? Math.min(g.ca_y_pos,g.ca_y_neg) : Math.min(g.ca_x_pos,g.ca_x_neg);
  const cornerApplies = (ca2 < 3*ca1) && !groupApplies0;
  const c21 = Math.min(Math.max(ca2/ca1, 1.0), 3.0);
  const alphaCorner = cornerApplies ? (1 + c21)/4 : 1.0;
  const Nsb0=160*ca1*Math.sqrt(Abrg)*1.0*Math.sqrt(fc*1000)/1000; /* kip, single anchor, Eq.(17.6.4.1) */
  const Nsb=alphaCorner*Nsb0;
  ```
  Return object adds `ca2,Nsb0,alphaCorner,cornerApplies`; the derivation shows the corner line.
- **Note:** my first version also applied the factor to the §17.6.4.2 group case. The PROFIS validation cases (CB Plaza Struct 2 v1/v2) then fell to −50% against PROFIS. Re-reading §17.6.4.2 ("N_sb … without modification for a perpendicular edge distance"), I restricted the factor to the single-anchor case. Both PROFIS cases match again (0.0%).
- **Check case:** single 1″ heavy-hex anchor (A_brg 1.163), plate 8×8 centred on a 10×10 pedestal, h_ef = 14, f'c 4; c_a1 = c_a2 = 5 < 0.4h_ef = 5.6. N_sb = 160·5·√1.163·√4000/1000 = 54.56 kip. Before φN_sb = 0.70 × 54.56 = 38.20 kip (DCR 1.05 at N = 40). After ×(1+1)/4 = 0.5 → 27.28 → φN_sb = 19.10 kip (DCR 2.09).
- **How verified:** node run; PROFIS validation harness (`runValidationCase`) before/after.
- **Other copies of this code:** none.

### F5. Plain-rod shear V_b = min(Eq. a, Eq. b)   [calc change] [more conservative]
- **Where:** `shearBreakout` → `evalEdge` (≈ line 1600). Anchor text: `const Vb = Math.min(VbA,VbB);`
- **Governing provision:** ACI 318-19 §17.7.2.2.1.
- **Before:**
  ```js
  const Vb = castInHeaded ? Math.min(VbA,VbB) : VbA;
  const VbGov = (!castInHeaded) ? "a" : (VbB<=VbA ? "b" : "a");
  ```
- **After:**
  ```js
  const Vb = Math.min(VbA,VbB);
  const VbGov = (VbB<=VbA ? "b" : "a");
  ```
  The label for a plain rod reads `"plain rod: V_b is also the LESSER of (a) and (b), §17.7.2.2.1"`.
- **Check case:** default model, head = plain rod, Vx = 10. c_a1 = 21, ℓ_e = 8, d_a = 1. (a) = 7·8^0.2·1·√4000·21^1.5/1000 = 64.58; (b) = 9·√4000·21^1.5/1000 = 54.78. Before V_b = 64.58 → φV_cbg = 16.91. After V_b = 54.78 → φV_cbg = 14.35 kip.
- **How verified:** node run.
- **Other copies of this code:** none.

### F6. Narrow/thin-member c_a1 limit for shear breakout   [calc change] [LESS CONSERVATIVE — see note]
- **Where:** `shearBreakout` → `evalEdge` (≈ line 1580). Anchor text: `§17.7.2.1.2 — narrow, thin member`
- **Problem:** §17.7.2.1.2 was not implemented.
- **Governing provision:** ACI 318-19 §17.7.2.1.2. When c_a2 < 1.5c_a1 on both sides and h_a < 1.5c_a1, c_a1 in A_Vc, A_Vco, V_b, ψ_ed,V and ψ_h,V is limited to max(c_a2,max/1.5, h_a/1.5, s/3).
- **Before:**
  ```js
  function evalEdge(e, parallel){
    const c1=Math.max(e.ca1,0.01);
  ...
    const Vcbg=AVcRatio*1.0*psi_edV*psi_cV*psi_hV*Vb*(parallel?2:1);
  ```
- **After:**
  ```js
  function evalEdge(e, parallel){
    const c1raw=Math.max(e.ca1,0.01);
    const isX = (e.name==="+x"||e.name==="-x");
    const pP = isX ? g.ca_y_pos : g.ca_x_pos, pN = isX ? g.ca_y_neg : g.ca_x_neg;
    let c1=c1raw, narrow=null;
    if(pP<1.5*c1raw && pN<1.5*c1raw && ha<1.5*c1raw){
      const along=[...new Set(g.pts.map(p=>+(isX?p.y:p.x).toFixed(6)))].sort((a,b)=>a-b);
      let sMax=0; for(let i=1;i<along.length;i++) sMax=Math.max(sMax, along[i]-along[i-1]);
      const lim=Math.max(Math.max(pP,pN)/1.5, ha/1.5, sMax/3);
      if(lim<c1raw){ c1=Math.max(lim,0.01); narrow={c1raw, lim, ca2max:Math.max(pP,pN), sMax}; }
    }
  ...
    const psi_hV_e = narrow ? Math.min(psi_hV, (ha<1.5*c1)? Math.sqrt(1.5*c1/ha) : 1.0) : psi_hV;
    const Vcbg=AVcRatio*1.0*psi_edV*psi_cV*psi_hV_e*Vb*(parallel?2:1);
  ```
  (the later `const isX = …` line inside `evalEdge` was removed). The returned and displayed ψ_h,V is now the governing edge's value (`psi_hVg`). Step 1 prints the limit when it applies.
- **IMPORTANT, less conservative:** The reviewer said this omission was unconservative. Running the numbers shows the opposite. Limiting c_a1 *raises* the computed capacity. A_Vc is already clipped by the edges and h_a, and A_Vco ∝ c_a1² falls faster than V_b ∝ c_a1^1.5. The commentary (R17.7.2.1.2) describes the unlimited calculation as overly conservative, which agrees. The provision is a "shall" in ACI 318-19, so I implemented it as instructed. **Please confirm you want it.** If not, revert this one hunk.
- **Check case:** single 1″ anchor, plate 8×8 offset y = −20 on a 10 × 60 pedestal, H = 20, h_ef = 8, Vy = +5. c_a1 = 50, c_a2 = 5 on both sides, h_a = 20 < 75. Limit = max(5/1.5, 20/1.5, 0) = 13.33.
  - Before: V_b = 201.25, A_Vc = 200, A_Vco = 11250, ψ_ed = 0.72 → φV_cbg = 1.80 kip.
  - After: V_b = 9·√4000·13.33^1.5/1000 = 27.71, A_Vco = 800, A_Vc/A_Vco = 0.25, ψ_ed = 0.7 + 0.3·5/20 = 0.775 → V_cbg = 5.37 → φV_cbg = 3.76 kip (+108%).
  - PROFIS case "msa3a": φV_cbg 17.56 → 18.06 kip (+2.9%).
- **How verified:** node run; validation harness.
- **Other copies of this code:** none.

### F7. Condition A φ only when the reinforcement intercept check passes   [calc change] [more conservative]
- **Where:** new function `conditionA` (≈ line 2118). φ in `tensionBreakoutGroup`, `sideFaceBlowout` and `shearBreakout` now takes a `condA` argument. `comboCapacities` passes it. `shearCases(cb, condA)` passes it through, and `buildVCaseTab` calls `shearCases(cb, conditionA("shear", CC))`.
- **Problem:** φ = 0.75 was granted whenever rebar was "present", even when the bars missed the failure surface.
- **Governing provision:** ACI 318-19 Table 17.5.3 and R17.5.3 (Condition A requires supplementary reinforcement that crosses the failure surface).
- **Decision taken:** "passes" means the tool's existing intercept check credits at least one bar/leg (`tensionRebarIntercept(cc).nEff > 0`, `shearRebarIntercept(cc).nEff > 0`).
- **Before (×3):** `const phi = S.tRebar.present?0.75:0.70;` (breakout T, side-face) and `const phi = S.vRebar.present?0.75:0.70;` (breakout V)
- **After:**
  ```js
  let __condAGuard=false;
  function conditionA(kind, cc){
    const R=(kind==="tension")? S.tRebar : S.vRebar;
    if(!R || !R.present || !cc || __condAGuard) return false;
    if(!cc.__condA) cc.__condA={};
    if(cc.__condA[kind]!==undefined) return cc.__condA[kind];
    __condAGuard=true;
    let ok=false;
    try{
      const ic=(kind==="tension")? tensionRebarIntercept(cc) : shearRebarIntercept(cc);
      ok=!!(ic && ic.nEff>0);
    }catch(e){ ok=false; }
    finally{ __condAGuard=false; }
    cc.__condA[kind]=ok;
    return ok;
  }
  ...
  const phi = (condA===true)?0.75:0.70;
  ```
- **Check case:**
  - Default model with tension and shear rebar present at their defaults. Intercept nEff = 0/16 bars and 0/8 legs. Combo 0.9D+W: before φ = 0.75 for breakout T and V → after 0.70. φN_cbg 25.92 → 20.16 kip; this also includes F3. φV_cbg 15.37 → 14.35 kip.
  - Positive case: pedestal 60×60×48, perRow #4 bars, gauge 2, extBelow 12 gives nEff = 8/16, so φ stays 0.75.
  - Shear breakout in the "Shear Distribution" tab's case table outside `buildVCaseTab` (i.e. the `computeAll` case ranking) uses 0.70. That ranking is unaffected because φ is common to all cases.
- **How verified:** node run, brute-force search for an nEff > 0 layout.
- **Other copies of this code:** none.

### F8. Round HSS: 0.80D for m and n   [calc change] [more conservative]
- **Where:** `plateBending` (≈ line 2365). Anchor text: `const isRound=(!S.col.custom && S.col.shapeType!=="W"`
- **Governing provision:** AISC DG1 2nd Ed. §3.1.3 / AISC Manual Part 14 (round HSS and pipe: 0.8D).
- **Before:**
  ```js
  const m=(P.N-0.95*col.d)/2;
  const n=(P.B-(isW?0.80:0.95)*col.b)/2;
  ...
  const faceY=0.95*dcol/2, faceX=(isW?0.80:0.95)*bcol/2;
  ```
- **After:**
  ```js
  const isRound=(!S.col.custom && S.col.shapeType!=="W" && hssOf(S.col.shape).kind==="HSSround");
  const fM=isRound?0.80:0.95, fN=isRound?0.80:(isW?0.80:0.95);
  const m=(P.N-fM*col.d)/2;
  const n=(P.B-fN*col.b)/2;
  ...
  const faceY=fM*dcol/2, faceX=fN*bcol/2;
  ```
  The arm note and the Step 1 text are updated for the round case.
- **Check case:** HSS8.625 round, 18×18×1.5 plate, combo 1.2D+1.6L (q = 0.617 ksi).
  - Before: m = n = (18 − 0.95·8.625)/2 = 4.903 → t_req = 0.957 in, DCR 0.638.
  - After: m = n = (18 − 0.8·8.625)/2 = 5.550 → t_req = 5.55·√(2·0.617/(0.9·36)) = 1.083 in, DCR 0.722.
- **How verified:** node run. **Other copies:** none.

### F9. DG1 large eccentricity: real bearing DCR, and a blocking "plate too small" error   [calc change + robustness]
- **Where:** `dg1Uniaxial` (≈ line 1103), `bearingCheck` (≈ line 3773), `buildConcTab` (bearing dcrBox), `validateInputs` (≈ line 8594), `buildOutput` blocker header.
- **Problem:**
  - In the large-e regime q = f_p,max by construction, so the bearing DCR was always 1.00.
  - When disc < 0 (no DG1 solution), Y was NaN, T_u was NaN, and nothing was flagged.
- **Governing provision:** AISC DG1 2nd Ed. §3.3/§3.4: a solution requires (f + N/2)² ≥ 2P(e+f)/q, otherwise the plate must be enlarged.
- **Before:**
  ```js
  let qmax=0, gov="—";
  cc.combos.forEach(c=>{ const q=Math.max(c.resX.q||0,c.resY.q||0); if(q>qmax){qmax=q;gov=c.name;} });
  const dcr=qmax/bc.phiFp;
  ```
- **After (dg1Uniaxial, large branch, just before `if(disc>=0){`):**
  ```js
  out.bearDCR = (Pc*f + M) / (0.5*fpmax*Wb*Math.pow(f + L/2, 2));
  out.bearBasis = "moment";
  out.noSolution = !(disc>=0);
  ```
  (bearingCheck)
  ```js
  let qmax=0, gov="—", dcr=0, basis="q/fp", govAxis="";
  cc.combos.forEach(c=>{
    const q=Math.max(c.resX.q||0,c.resY.q||0); if(q>qmax) qmax=q;
    [["about y (along B)",c.resX],["about x (along N)",c.resY]].forEach(([ax,r])=>{
      const d=(r && r.bearDCR!==undefined)? r.bearDCR : ((r&&r.q)||0)/bc.phiFp;
      if(isNaN(d) || d>dcr){ dcr=isNaN(d)?Infinity:d; gov=c.name; basis=(r&&r.bearBasis)||"q/fp"; govAxis=ax; }
    });
  });
  ```
  validateInputs re-runs `dg1Uniaxial` per combo and axis. If `noSolution` is set, it adds a blocking error `{block:true, code:"DG1", …}`; with an open (air-gap) stand-off this is a warning only. `buildOutput` shows "Output withheld — invalid input, or a configuration with no valid solution." when any blocker is not a §17 code limit.
- **Derivation:** with q′ = f_p,max·B, disc = q′²(f+N/2)² − 2q′(P·f + M). So disc ≥ 0 ⇔ (P·f + M)/[q′(f+N/2)²/2] ≤ 1. That is the required moment about the anchor line divided by the largest moment the bearing block can supply.
- **Check case:** default model (φf_p = 2.7625 ksi, f = 6, N = B = 18).
  - P = −100, My = 1200: before bearing DCR 1.000 (by construction) → after (100·6 + 1200)/(0.5·2.7625·18·15²) = 1800/5594 = 0.322. Y = 2.65, T = 31.6, both unchanged.
  - P = −100, My = 6000: before Y = NaN, T = NaN, bearing DCR 1.000, no error → after DCR 1.18 and output blocked: "Base plate too small …".
- **Result change:** the bearing DCR now reads lower (it was a fixed 1.00). This is a display/basis change, not a capacity change.
- **How verified:** node run. **Other copies:** none.

### F10. Small-eccentricity bearing: DG1 uniform block for e > N/6   [calc change] [LESS CONSERVATIVE for N/6 < e < N/3, more conservative for e > N/3]
- **Where:** `dg1Uniaxial` small branch (≈ line 1050). Anchor text: `out.smallBasis="DG1 uniform block, Y = N − 2e";`
- **Problem:** the linear trapezoid was used throughout the small-e range. For e > N/6 it needs tension in the concrete (q_min < 0). For e > N/3 it under-predicts the peak.
- **Governing provision:** AISC DG1 2nd Ed. §3.3 (small moment): Y = N − 2e, f_p = P/(B·Y).
- **Before:**
  ```js
  out.Y = L;               /* full length in compression (may be partial trapezoid) */
  out.Tu = 0;
  /* peak bearing q = Pc/(Wb*L) * (1 + 6e/L)  */
  out.q = (Pc/(Wb*L))*(1 + 6*e/L);
  out.qmin = (Pc/(Wb*L))*(1 - 6*e/L);
  return out;
  ```
- **After:**
  ```js
  out.Tu = 0;
  if(e <= L/6 + 1e-12){
    out.Y = L;
    out.q = (Pc/(Wb*L))*(1 + 6*e/L);
    out.qmin = (Pc/(Wb*L))*(1 - 6*e/L);
    out.smallBasis="trapezoid";
  } else {
    out.Y = L - 2*e;
    out.q = Pc/(Wb*out.Y);
    out.qmin = 0;
    out.smallBasis="DG1 uniform block, Y = N − 2e";
  }
  out.bearDCR = out.q/fpmax;          /* f_p / f_p,max */
  out.bearBasis = "q/fp";
  return out;
  ```
  The Plate tab note and the manual (§4A) are updated.
- **IMPORTANT, less conservative:** for N/6 < e < N/3 the trapezoid gave a higher peak than DG1. Example below: plate DCR 1.02 → 0.90, so a FAIL becomes a PASS.
- **Check case:** P = −300, My = 1200 → e = 4.0 in (N/6 = 3, N/3 = 6, e_crit = 5.98).
  - Before: q = 300/(18·18)·(1 + 24/18) = 2.160 ksi, bearing DCR 0.782, t_req 1.534 (plate DCR 1.02).
  - After: Y = 18 − 8 = 10, q = 300/(18·10) = 1.667 ksi, bearing DCR 0.603, t_req = 4.20·√(2·1.667/(0.9·36)) = 1.347 (plate DCR 0.90).
- **How verified:** node run. **Other copies:** none.

### F11. ASTM A449 strength by diameter   [calc change] [less conservative for d ≤ 1 in., more conservative for d > 1.5 in.]
- **Where:** `agrade` (≈ line 453). Anchor text: `if(g.id==="a449"){`
- **Governing provision:** ASTM A449 (Type 1): ≤ 1 in. Fy/Fu 92/120; > 1 to 1.5 in. 81/105; > 1.5 to 3 in. 58/90 ksi.
- **Before:** `function agrade(id){ return LIB.anchorGrades.find(g=>g.id===id)||LIB.anchorGrades[0]; }`
- **After:**
  ```js
  function agrade(id){ const g=LIB.anchorGrades.find(g=>g.id===id)||LIB.anchorGrades[0];
    if(g.id==="a449"){
      const d=(typeof S!=="undefined" && S && S.anchor)? S.anchor.dia : 1.0;
      const r = (d<=1.0+1e-9)? {Fy:92,Fu:120} : (d<=1.5+1e-9)? {Fy:81,Fu:105} : {Fy:58,Fu:90};
      return Object.assign({}, g, r);
    }
    return g; }
  ```
- **Check case:**
  - 3/4″ A449 (A_se 0.334): futa 105 → 120; φN_sa 26.30 → 30.06 kip (+14%, **less conservative**); φV_sa 10.94 → 12.51 kip.
  - 1-1/4″: unchanged (76.31).
  - 1-3/4″ (A_se 1.90): futa 105 → 90; φN_sa 149.63 → 128.25 kip (more conservative).
- **How verified:** node run. **Other copies:** none.

### F12. Tearout uses the oversized anchor-rod hole (DG1 Table 2.3), with an override input   [calc change] [more conservative]
- **Where:** new `DG1_HOLE` / `anchorHoleDG1` (≈ line 2451), `plateTearout` (≈ line 2472), new optional state field `plate.holeDia` (default 0 = table), new input row "Anchor hole dia. d_h" under Plate thickness.
- **Governing provision:** AISC DG1 2nd Ed. Table 2.3 / AISC Manual Table 14-2; AISC 360-16 J3.10.
- **Before:** `const dh=sp.d+0.0625;   /* std hole ~ d+1/16 for anchors (oversized common; use +1/16 min) */`
- **After:**
  ```js
  const hs=anchorHoleDG1(sp.d);
  const dh=(P.holeDia>0)? P.holeDia : hs.dh;
  ```
  The table used is 3/4→1-5/16, 7/8→1-9/16, 1→1-13/16, 1-1/4→2-1/16, 1-1/2→2-5/16, 1-3/4→2-3/4, 2→3-1/4, 2-1/2→3-3/4. Sizes between rows are interpolated on the oversize. Below 3/4 in. the 3/4 in. oversize is used, labelled "interpolated/extrapolated".
  **Please verify the table against your DG1 copy.**
- **Saved data:** `holeDia` is a new optional field. `mergeState` fills it with 0 for old projects, which gives table behaviour. No key changed.
- **Check case:** 3/4″ rod, edge 1.5, t 0.75, A36 (Fu 58), V per anchor 10 kip.
  - Before: d_h = 0.8125, l_c = 1.094, 1.2·l_c·t·Fu = 57.09 → φR_n = 42.82, DCR 0.234.
  - After: d_h = 1.3125, l_c = 0.844 → 44.04 → φR_n = 33.03, DCR 0.303.
- **How verified:** node run. **Other copies:** none.

### F13. A2 geometrically similar and concentric (plate offset included)   [calc change] [more conservative or equal]
- **Where:** `bearingCap` (≈ line 1135). Anchor text: `const kSim=Math.max(1, Math.min(`
- **Governing provision:** ACI 318-19 §22.8.3.2 (A2 geometrically similar to and concentric with A1); AISC 360-16 J8.
- **Before:** `const A2=Math.min(C.Bx,3*A1_w)*Math.min(C.By,3*A1_l); /* frustum limit ~ per §22.8.3.2 */`
- **After:**
  ```js
  const oX=Math.abs(C.plate_off_x||0), oY=Math.abs(C.plate_off_y||0);
  const kSim=Math.max(1, Math.min((C.Bx/2-oX)/(A1_w/2), (C.By/2-oY)/(A1_l/2)));
  const A2=A1*kSim*kSim;
  ```
- **Check case:**
  - Plate 18×18 with 1″ grout at 1:1 gives A1 = 20×20 = 400. With a 30×30 pedestal and plate_off_x = 4: before A2 = 900, √ = 1.50, φf_p = 2.7625 → after k = min(11/10, 15/10) = 1.1, A2 = 484, √ = 1.10, φf_p = 2.431 ksi.
  - 30×60 pedestal, no offset: before A2 = 1800, √ capped at 2.0 → after A2 = 900, √ = 1.5. φf_p = 2.7625 in both because the grout 0.85·5 governs.
- **Not done:** the 1:2 frustum depth check against pedestal height (O3).
- **How verified:** node run. **Other copies:** none.

### F14. Seismic banner   [display]
- **Where:**
  - `validateInputs`: non-blocking red error, code "§17.10".
  - `buildSummary`: red box after the overall verdict, so it prints.
- **Trigger:** `S.serviceLoads.useSeismic || S.serviceLoads.useOmega`.
- **Problem:** §17.10 is not implemented, but seismic/Ω₀ combinations could be generated and passed silently.
- **Before/After:** new code blocks only (search `SEISMIC — ACI 318-19 &sect;17.10 NOT IMPLEMENTED` and `code:"§17.10"`).
- **Check case:** n/a (no number changes). Verified that the Summary builder runs with `useSeismic=true`.

### F15. Critical inputs: blank/zero/negative is a blocking error; NaN never reads as PASS   [robustness]
- **Where:**
  - `validateInputs` (≈ line 8594).
  - `statusOf` (≈ line 4325).
  - The worst-DCR scans in `dcrMatrix`, `worstDCRNow`, `snapshotEvaluate`, `buildCompare` and `buildSummary`.
- **Problem:** a blank field was stored as 0, e.g. H = 0 gives ψ_h,V = ∞ and V_cbg = NaN. NaN failed `>1.0001`, so `statusOf` returned "pass", and the `isFinite` filters dropped it from "worst".
- **Before:**
  - `function statusOf(dcr,na){ return na?"na":(dcr>1.0001?"fail":"pass"); }`
  - The scans used `if(isFinite(d[k]) && d[k]>worst)…`
  - Summary: `const worst=checks.reduce((m,c)=>(!c.na&&c.dcr>m)?c.dcr:m,0);`
- **After:**
  - `function statusOf(dcr,na){ return na?"na":((dcr>1.0001||isNaN(dcr))?"fail":"pass"); }`
  - The scans use `const v=isNaN(x)?Infinity:x; if(v>worst)…`.
  - New blocking check for f'c, h_ef, t, B, N, H, Bx, By must be > 0 (code "input").
  - The `numInput` behaviour (blank → 0) is unchanged.
- **Check case:** H = 0.
  - Before: Concrete Breakout (V) DCR = NaN, status "pass", no blocker.
  - After: status "fail", and output is withheld with "Missing, zero or negative input: pedestal depth H = 0 in."
- **How verified:** node run.

### F16. Manual text   [display]
- Manual §4C φ table: pullout and pryout under Condition A now read "0.70 (always Condition B)". A note describes the Condition A gating.
- Manual §4A: a paragraph on the e > L/6 uniform block and the large-e bearing DCR.

## Verification summary
- `node --check` on the inline script: OK.
- Every tab builder (`buildSummary`, `buildPlateTab`, `buildAnchorTab`, `buildConcTab`, `buildVCaseTab`, `buildInputEcho`, `buildTRebarTab`, `buildVRebarTab`) and `buildInputPanel` were run against a stub DOM for four states. There were no exceptions.
- PROFIS validation harness (`VALIDATION_CASES`): every target is unchanged except msa3a "Shear edge breakout φVcbg" 17,555 → 18,057 lb (F6). PROFIS itself prints 7,962, so the pre-existing gap there is unrelated.
- Default model: breakout (T) 0.220 → 0.264; interaction 1.299 → 1.328; concrete bearing 0.224 → 0.268. Plate bending 0.547 → 0.574 (the governing combination moves to 0.9D+1.0W because of F10's Y).

## 2026-10-04 — "All tools" link and shared project info
### F17. "← All tools" link; "Use shared project info" / "Share project info" buttons   [feature (no result change)]
- **Date:** 2026-10-04. **Type:** feature (no result change). Approved by the engineer (step 1 of the cross-tool hand-off work, HANDOFF.md §4.1).
- **What:** a small "← All tools" link to `tools.html` (`target="_top"`, because tools can be shown inside index.html's iframe), placed in the `#hdr .titleRow`, above the `<h1>`. It is hidden in print.
- **Shared project info:** two buttons in the new `#projMetaBtns` row directly under `#projGrid`.
  - **Share** builds the full `fields` object (all 8 HANDOFF §4.1 fields, blank where this tool has no field) and calls `BridgeXfer.publish('projectMeta', {_schema:'bridge-project-meta', project:{name, bridgeId}, fields})`. Key: `bridgeSuite.v1.projectMeta` (+ `.updatedAt`).
  - **Use** calls `BridgeXfer.read('projectMeta','bridge-project-meta',1)`, shows a confirm listing the producer, time, project and every field that will change (old → new), and writes only this tool's mapped fields. A blank shared value never blanks a field. Apply path: sets each `#projGrid` input (found by its label text) and dispatches a bubbling `input` event, so the existing `buildProjHeader` listener updates `S.proj`, autosaves and refreshes the project dropdown. Records `bridgeSuite.v1.projectMeta.adopted.<id>`.
- **Field mapping (shared → this tool):**

  | Shared field | Tool field | Label |
  |---|---|---|
  | `projectName` | `S.proj.name` | Project name |
  | `jobNo` | `S.proj.num` | Project number |
  | `preparedBy` | `S.proj.by` | Calculated by |
  | `date` | `S.proj.date` | Date (only if YYYY-MM-DD; the field is `type="date"`) |
  | `checkedBy` | `S.proj.chk` | Checked by |

  Not mapped: bridgeId, client, location. Checked date (`S.proj.chkDate`) has no shared field.
- **Helpers added:** a plain `<script>` with BridgeXfer v1 verbatim from HANDOFF.md §5, then a plain `<script>` with `ProjMetaUI` (shown in full in the After code below) and this tool's field map. Both sit before the tool's own script.
- **Storage:** no existing key or saved-data format changed. New keys only: `bridgeSuite.v1.projectMeta`, `.updatedAt`, `.adopted.<id>` (HANDOFF.md §2).
- **Where / Before / After** (each change is an insertion; the Before text is the anchor and is kept):
  1. Anchor: `#hdrBtns button:hover{background:rgba(255,255,255,.18);border-color:rgba(255,255,255,.6);}`
     - Before:
       ```
         #hdrBtns button:hover{background:rgba(255,255,255,.18);border-color:rgba(255,255,255,.6);}
       ```
     - After:
       ```
         #hdrBtns button:hover{background:rgba(255,255,255,.18);border-color:rgba(255,255,255,.6);}
         #projMetaBtns{margin-top:5px;}
         #projMetaBtns button{font-size:8.5pt;padding:2px 8px;background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.35);color:#fff;}
         #projMetaBtns button:hover{background:rgba(255,255,255,.18);border-color:rgba(255,255,255,.6);}
         #hdr .allToolsLink{font-size:8.5pt;color:#C7D4E4;text-decoration:none;font-family:var(--font-ui);}
         #hdr .allToolsLink:hover{color:#fff;text-decoration:underline;}
         @media print{ #hdr .allToolsLink,#projMetaBtns{display:none!important;} }
       ```
  2. Anchor: `<div>`
     - Before:
       ```
             <div>
               <h1>Base Plate &amp; Anchor Bolt Designer</h1>
       ```
     - After:
       ```
             <div>
               <a class="allToolsLink" href="tools.html" target="_top" title="Open the list of all tools">&larr; All tools</a>
               <h1>Base Plate &amp; Anchor Bolt Designer</h1>
       ```
  3. Anchor: `<div id="projGrid"></div>`
     - Before:
       ```
           <div id="projGrid"></div>
       ```
     - After:
       ```
           <div id="projGrid"></div>
           <div id="projMetaBtns">
             <button id="btnUseProjMeta" title="Fill the project fields from project info shared by another tool">Use shared project info</button>
             <button id="btnShareProjMeta" title="Make these project fields available to the other tools">Share project info</button>
           </div>
       ```
  4. Anchor: `<div id="printReport"></div>`
     - Before:
       ```
       <div id="printReport"></div>
       <script>
       ```
     - After:
       ```
       <div id="printReport"></div>
       <script>
       /* BridgeXfer v1 verbatim from HANDOFF.md §5 (73 lines, starts "/* BridgeXfer v1 — cross-tool hand-off helper.", ends "})();") */
       </script>
       <script>
       /* Shared project info buttons (HANDOFF.md §4.1, channel bridgeSuite.v1.projectMeta). Uses window.BridgeXfer.
          map: [{shared:'<HANDOFF field>', key:'<this tool's field>', label:'<this tool's label>', accept:optional fn(v)->bool}]
          values: { <tool key>: <current value> } */
       (function(){
         if(window.ProjMetaUI) return;
         var FIELDS=['projectName','bridgeId','jobNo','client','location','preparedBy','checkedBy','date'];
         function s(v){ return (v===undefined||v===null)?'':String(v); }
         function share(map, values, producer, producerFile){
           var fields={}; FIELDS.forEach(function(k){ fields[k]=''; });
           map.forEach(function(m){ fields[m.shared]=s(values[m.key]); });
           var r=window.BridgeXfer.publish('projectMeta', {_schema:'bridge-project-meta', project:{ name:fields.projectName, bridgeId:fields.bridgeId }, fields:fields}, producer, producerFile);
           if(r.error){ alert('Could not share project info: '+r.error); return r; }
           var lines=map.map(function(m){ return '  '+m.label+': '+(fields[m.shared]||'(blank)'); });
           alert('Project info shared with the other tools:\n\n'+lines.join('\n'));
           return r;
         }
         function use(map, values, receiverId){
           var r=window.BridgeXfer.read('projectMeta','bridge-project-meta',1);
           if(r.error){ alert('Shared project info: '+r.error+(r.empty?'\n\nOpen a tool that has project info and click "Share project info" first.':'')); return null; }
           var p=r.payload, f=(p.fields&&typeof p.fields==='object')?p.fields:{}, patch={}, lines=[], skipped=[];
           map.forEach(function(m){
             var v=s(f[m.shared]);
             if(v.trim()==='') return;                                   /* never blank a field */
             if(m.accept && !m.accept(v)){ skipped.push('  '+m.label+': "'+v+'" (not a valid value here)'); return; }
             if(v===s(values[m.key])) return;
             patch[m.key]=v; lines.push('  '+m.label+': "'+s(values[m.key])+'" → "'+v+'"');
           });
           if(!lines.length){ alert('Shared project info ('+window.BridgeXfer.describe(p)+') has nothing new for this tool.'+(skipped.length?'\n\nNot used:\n'+skipped.join('\n'):'')); return null; }
           if(!confirm('Use shared project info from '+window.BridgeXfer.describe(p)+'?\n\nThis will overwrite:\n'+lines.join('\n')+(skipped.length?'\n\nNot used:\n'+skipped.join('\n'):''))) return null;
           window.BridgeXfer.markAdopted('projectMeta', receiverId, p.producedAt);
           return patch;
         }
         window.ProjMetaUI={ share:share, use:use };
       })();
       /* BasePlateAnchorDesigner: shared project info field map and buttons (title block #projGrid). */
       (function(){
         var MAP=[{shared:'projectName',key:'Project name',label:'Project name'},
                  {shared:'jobNo',key:'Project number',label:'Project number'},
                  {shared:'preparedBy',key:'Calculated by',label:'Calculated by'},
                  {shared:'date',key:'Date',label:'Date',accept:function(v){ return /^\d{4}-\d{2}-\d{2}$/.test(v); }},
                  {shared:'checkedBy',key:'Checked by',label:'Checked by'}];
         function inp(k){ var ls=document.querySelectorAll('#projGrid label'); for(var i=0;i<ls.length;i++){ var s=ls[i].querySelector('span'); if(s&&s.textContent===k) return ls[i].querySelector('input'); } return null; }
         function values(){ var v={}; MAP.forEach(function(m){ var i=inp(m.key); v[m.key]=i?i.value:''; }); return v; }
         document.getElementById('btnShareProjMeta').addEventListener('click',function(){ ProjMetaUI.share(MAP, values(), 'BasePlateAnchorDesigner', 'BasePlateAnchorDesigner.html'); });
         document.getElementById('btnUseProjMeta').addEventListener('click',function(){
           var patch=ProjMetaUI.use(MAP, values(), 'basePlateAnchor'); if(!patch) return;
           Object.keys(patch).forEach(function(k){ var i=inp(k); if(!i) return; i.value=patch[k]; i.dispatchEvent(new Event('input',{bubbles:true})); });
         });
       })();
       </script>
       <script>
       ```
- **Governing provision:** none. UI and cross-tool data hand-off only (HANDOFF.md §2, §4.1, §5). No formula, factor, unit, code reference or computed result changed.
- **Check case:** not applicable (no calculation touched). Functional check: Spread Footing shares {Project Name "Route 9 over Mill Brook", Project Number "J-2026-114", Calculated By "MRL", Date "2026-10-04", Checked By "JKD"}; Use in this tool fills the mapped fields; a blank shared value leaves the existing field unchanged.
- **How verified:** `node --check` on every plain inline script; text/babel blocks transpiled with @babel/standalone; page loaded in jsdom with CDN libraries stubbed (React UMD served locally); Share → Use exercised across Spread Footing, BasePlateAnchorDesigner, Pile Designer, Concrete Anchor and Timber Beam Check (Timber: plain scripts in jsdom, the same calls its onClick handlers make, since it imports React from esm.sh) with a localStorage carried between pages; `git diff --numstat` shows only insertions.
- **Other copies:** BridgeXfer v1 and `ProjMetaUI` are duplicated (CLAUDE.md §3) in Pile Designer.html, Spread Footing.html, BasePlateAnchorDesigner.html, Concrete Anchor.html and Timber Beam Check.html (this PR), plus any other tools that received BridgeXfer in their own step-1 PRs.
- **`ProjMetaUI`:** given in full in the After code of the helper insertion above; the copy is identical in every tool listed.

## 2026-10-05 — PR: claude/conn-steelbeam-reactions (PR #38: https://github.com/mlococo88/All-Structural/pull/38)
### C1. Member-reaction hand-off receiver: "Pull from Steel Beam" and "Import hand-off (JSON)"   [feature: hand-off (no result change)]
- **Date / type:** 2026-10-05, feature: hand-off (no result change).
- **Where:** header `#projMetaBtns` (anchor `<button id="btnShareProjMeta" title="Make these project fields available to the other tools">Share project info</button>`); `buildPrintReport()` after the title block (anchor `holder.appendChild(hg);`, first occurrence inside `buildPrintReport`); one new `<script>` block at the end of the file, just before `</body>` (anchor `Member-reaction hand-off receiver`).
- **Purpose:** reads channel `bridgeSuite.v1.memberReactions` (HANDOFF.md §4.8) and fills the ASCE 7-22 generator's SERVICE loads `S.serviceLoads.cases[slot].P` for one beam support.
- **Sign convention verified:** this tool stores **P + = tension (uplift)**, compression negative (`defaultState()` comment "P positive = tension/uplift, negative = compression (gravity)"; default D.P = −100; `axialSign()` only flips entry/display). The sender's V is + down, so **P = −V**.
- **Mapping:**

| Hand-off (support chosen by the user) | Base plate target |
|---|---|
| `byLoadType.D.V` | `S.serviceLoads.cases.D.P = −V` (kip) |
| `byLoadType.L.V` | `cases.L.P = −V` |
| `byLoadType.Lr.V` | `cases.Lr.P = −V` |
| `byLoadType.S.V` | `cases.S.P = −V` (warning: the generator does not use slot S; map to Lr if snow governs) |
| `byLoadType.W.V` | `cases.W.P = −V` |
| `byLoadType.E.V` | `cases.E.P = −V` (used only with seismic/Ω₀ combinations on) |
| `byCase` "other" cases | listed; default "do not import"; any slot may be chosen |
| `M` (fixed supports) | not imported (shown; the beam-support moment is not a column-base moment) |

- **User choices (logged in `S.bxSrc.memberReactions`):** support (default the first); slot per row (default same type; all-zero rows and "other" cases → not imported); replace P (default) or add to P; "also set Vx, Vy, Mx, My of the target slots to 0" (default off); "regenerate the load combinations now" (default off — combinations unchanged until the user regenerates).
- **Validation:** `_schema`, `schemaVersion ≤ 1`, corrupt JSON (BridgeXfer); `factored:true` refused; `units.force` kip or lb (÷1000), `units.moment` kip-ft/kip-in/lb-ft/lb-in, else refused; every V and M finite; at least one support with reactions.
- **Governing provision:** none changed. No formula, factor or default changed; `generateCombos()` is called unchanged only when the user ticks regenerate.
- **Before / After** (exact):
  1. Header buttons.
     - Before:
  ```html
      <button id="btnShareProjMeta" title="Make these project fields available to the other tools">Share project info</button>
    </div>
  ```
     - After:
  ```html
      <button id="btnShareProjMeta" title="Make these project fields available to the other tools">Share project info</button>
      <button id="btnPullMemberReactions" type="button" onclick="bxPullMemberReactions()" title="Import unfactored support reactions from Steel Beam Design into the ASCE 7-22 service loads (HANDOFF.md, channel memberReactions)">Pull from Steel Beam<span id="bxMrNew" style="display:none;color:#b45309;font-weight:bold"> &#9679; new data available</span></button>
      <button id="btnImportMemberReactions" type="button" onclick="document.getElementById('bxMrFile').click()">Import hand-off (JSON)</button><input type="file" id="bxMrFile" accept=".json,application/json" style="display:none" onchange="bxImportMemberReactions(event)">
      <span id="bxMrSrc" style="font-size:9pt;font-style:italic"></span>
    </div>
  ```
  2. `buildPrintReport()`.
     - Before:
  ```js
  holder.appendChild(hg);
  ```
     - After:
  ```js
  holder.appendChild(hg);
  if(typeof bxMrSourceLine==="function"&&bxMrSourceLine()) holder.appendChild(el("div","note",bxMrSourceLine()));   /* hand-off source (HANDOFF.md §3.4) */
  ```
  3. New script, inserted just before `</body>` (Before: nothing). After:
  ```html
<script>
/* Member-reaction hand-off receiver (HANDOFF.md §4.8, channel memberReactions, sender: Steel Beam Design - AISC 15th.html).
   "Pull from Steel Beam" / "Import hand-off (JSON)". Nothing is applied on page load. The user picks one support,
   maps each load type to a slot of the ASCE 7-22 generator's SERVICE loads (S.serviceLoads.cases), chooses replace
   or add, reviews exactly what will change, and confirms. Only the P of the chosen slots changes (and Vx/Vy/Mx/My are
   zeroed only if the user ticks that option); the combinations are regenerated only if the user ticks that option.
   Sign: the sender's V is + DOWN on the support; this tool stores P + = TENSION (uplift), so P = -V.
   The source is kept in the new optional field S.bxSrc.memberReactions. */
(function(){
  var CH='memberReactions', SCHEMA='bridge-member-reactions', MAXV=1, RID='basePlate';
  var SLOTS=['D','L','Lr','S','W','E'];
  var SLOT_LBL={D:'Dead',L:'Live',Lr:'Roof live',S:'Snow',W:'Wind',E:'Seismic'};
  var FORCE={kip:1,kips:1,k:1,lb:0.001,lbf:0.001,lbs:0.001};               /* -> kip */
  var MOMENT={'kip-ft':1,'kip·ft':1,'k-ft':1,'ft-kip':1,'kip-in':1/12,'lb-ft':0.001,'ft-lb':0.001,'lb-in':0.001/12};   /* -> kip-ft */
  function isNum(v){ return typeof v==='number' && isFinite(v); }
  function f2(v,d){ return isNum(v) ? (Math.abs(v)<1e-12?0:v).toFixed(d==null?2:d) : '—'; }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
  function h(tag,cls,html){ var e=document.createElement(tag); if(cls) e.className=cls; if(html!==undefined) e.innerHTML=html; return e; }
  function when(iso){ var d=new Date(iso); if(isNaN(d)) return String(iso||'?');
    function p(n){ return (n<10?'0':'')+n; }
    return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+' '+p(d.getHours())+':'+p(d.getMinutes()); }
  function projName(p){ return (p.project && typeof p.project==='object') ? (p.project.name||'') : String(p.project||''); }

  /* ---- validate and convert to kip / kip-ft; returns {err, warn, sups:[{id,x,support,rows:[{key,label,type,V,M}]}]} ---- */
  function check(p){
    var out={err:[],warn:[],sups:[]};
    var e=BridgeXfer.validate(p,SCHEMA,MAXV); if(e){ out.err.push(e); return out; }
    if(p.factored===true){ out.err.push('The payload says its reactions are factored. This tool imports unfactored (service) loads only.'); return out; }
    var u=p.units||{}, kf=FORCE[u.force], km=MOMENT[u.moment];
    if(!kf){ out.err.push('Unknown force unit "'+(u.force||'')+'". Accepted: kip, or lb (converted ÷ 1000).'); return out; }
    if(!km){ out.err.push('Unknown moment unit "'+(u.moment||'')+'". Accepted: kip-ft, kip-in, lb-ft, lb-in.'); return out; }
    if(kf!==1) out.warn.push('Forces converted from '+u.force+' to kip (× '+kf+').');
    if(!Array.isArray(p.supports) || !p.supports.length){ out.err.push('The payload has no supports.'); return out; }
    p.supports.forEach(function(s,i){
      if(!s || typeof s!=='object'){ out.err.push('Support '+(i+1)+' is not an object.'); return; }
      if(s.factored===true){ out.err.push('Support '+(s.id||i+1)+' is marked factored.'); return; }
      var sid=String(s.id==null?(i+1):s.id);
      if(s.x!==undefined && s.x!==null && !isNum(s.x)) out.err.push('Support '+sid+': x is not a finite number.');
      var rows=[];
      function rd(src,key,label,type){
        if(!src || typeof src!=='object'){ out.err.push('Support '+sid+', '+label+': not an object.'); return; }
        if(!isNum(src.V)){ out.err.push('Support '+sid+', '+label+': V is not a finite number ('+JSON.stringify(src.V)+').'); return; }
        if(src.M!==undefined && src.M!==null && !isNum(src.M)){ out.err.push('Support '+sid+', '+label+': M is not a finite number ('+JSON.stringify(src.M)+').'); return; }
        rows.push({key:key,label:label,type:type,V:src.V*kf,M:(isNum(src.M)?src.M:0)*km});
      }
      var bt=s.byLoadType;
      if(!bt || typeof bt!=='object'){ out.err.push('Support '+sid+' has no byLoadType.'); return; }
      Object.keys(bt).forEach(function(t){
        if(SLOTS.indexOf(t)<0){ out.warn.push('Support '+sid+': unknown load type "'+t+'" is listed as "other".'); rd(bt[t],'t:'+t,t+' (unknown type)',null); return; }
        rd(bt[t],'t:'+t,t+' — '+SLOT_LBL[t],t);
      });
      rows.sort(function(a,b){ return (a.type?SLOTS.indexOf(a.type):99)-(b.type?SLOTS.indexOf(b.type):99); });
      if(s.byCase && typeof s.byCase==='object') Object.keys(s.byCase).forEach(function(cid){
        var c=s.byCase[cid]; if(c && c.type) return;   /* already inside byLoadType */
        rd(c,'c:'+cid,'case '+cid+(c&&c.name&&c.name!==cid?' ('+c.name+')':'')+' — not assigned to a type',null);
      });
      out.sups.push({id:sid,x:s.x,support:s.support||'',rows:rows});
    });
    if(!out.err.length && !out.sups.some(function(s){ return s.rows.length; })) out.err.push('The payload contains no reactions.');
    return out;
  }
  /* default mapping for one support: same load type -> same slot; "other" cases and all-zero rows -> do not import */
  function defaultMap(s){
    var m={}; s.rows.forEach(function(r){ m[r.key]=(r.type && (Math.abs(r.V)>1e-9 || Math.abs(r.M)>1e-9)) ? r.type : ''; }); return m;
  }
  function defaults(chk){
    var o={sup:0,mode:'replace',zeroOther:false,regen:false,map:defaultMap(chk.sups[0])};
    return o;
  }
  /* ---- plan: exactly what will change. Pure apart from reading S. ---- */
  function plan(p,chk,o){
    var r={err:[],warn:[],changes:[],rows:[],slots:{}};
    var s=chk.sups[o.sup]; if(!s){ r.err.push('Pick a support.'); return r; }
    var SL=S.serviceLoads;
    if(!SL || !SL.cases){ r.err.push('This project has no service-load table.'); return r; }
    var add={}, from={};
    s.rows.forEach(function(row){
      var slot=o.map[row.key]||'';
      if(!slot) return;
      if(SLOTS.indexOf(slot)<0){ r.err.push('Unknown target slot '+slot+'.'); return; }
      var P=-row.V;   /* + down on support -> tension-positive P */
      add[slot]=(add[slot]||0)+P; (from[slot]=from[slot]||[]).push(row.label.split(' —')[0]);
      r.rows.push({from:row.label.split(' —')[0],slot:slot,V:row.V,P:P,M:row.M});
      if(Math.abs(row.M)>1e-9) r.warn.push(row.label.split(' —')[0]+': the fixed-support moment M = '+f2(row.M,3)+' kip·ft is NOT transferred. It is the moment at the beam’s support, not at the column base; enter any base moment yourself.');
    });
    var used=Object.keys(add);
    if(!used.length) r.err.push('Map at least one load type to a slot.');
    used.forEach(function(slot){
      if(from[slot].length>1) r.warn.push(from[slot].join(' + ')+' are added together into slot '+slot+'.');
      var c=SL.cases[slot]||{P:0,Vx:0,Vy:0,Mx:0,My:0};
      var oldP=c.P||0, newP=(o.mode==='add'?oldP:0)+add[slot];
      newP=Math.round(newP*1e6)/1e6;
      r.slots[slot]={P:newP};
      r.changes.push({slot:slot,field:'P',from:oldP,to:newP});
      if(o.zeroOther) ['Vx','Vy','Mx','My'].forEach(function(k){ if((c[k]||0)!==0){ r.changes.push({slot:slot,field:k,from:c[k],to:0}); r.slots[slot][k]=0; } });
      else if(['Vx','Vy','Mx','My'].some(function(k){ return (c[k]||0)!==0; }))
        r.warn.push('Slot '+slot+' keeps its existing shear/moment (Vx '+f2(c.Vx||0)+', Vy '+f2(c.Vy||0)+' kip; Mx '+f2((c.Mx||0)/12)+', My '+f2((c.My||0)/12)+' kip·ft). Tick the option below to set them to 0.');
    });
    if(add.S!==undefined) r.warn.push('The ASCE 7-22 generator in this tool does not use the S (snow) slot: Lr and S share the roof-live term (open item O1 in its fix log). Snow put in slot S has no effect on the combinations; map it to Lr if snow governs the roof load.');
    if(add.E!==undefined && !(SL.useSeismic||SL.useOmega)) r.warn.push('Slot E is used only when the seismic or overstrength combinations are switched on in the generator.');
    if(o.regen){
      var save=JSON.parse(JSON.stringify(SL.cases));
      used.forEach(function(slot){ var c=SL.cases[slot]=SL.cases[slot]||{P:0,Vx:0,Vy:0,Mx:0,My:0}; Object.keys(r.slots[slot]).forEach(function(k){ c[k]=r.slots[slot][k]; }); });
      try{ r.combos=generateCombos(); } finally { SL.cases=save; }
      if(!r.combos.length) r.err.push('Regenerating would produce no combinations (all service loads zero or no combination set selected).');
    }
    return r;
  }
  function apply(p,chk,o,via){
    var r=plan(p,chk,o); if(r.err.length) return r;
    var SL=S.serviceLoads;
    Object.keys(r.slots).forEach(function(slot){
      var c=SL.cases[slot]=SL.cases[slot]||{P:0,Vx:0,Vy:0,Mx:0,My:0};
      Object.keys(r.slots[slot]).forEach(function(k){ c[k]=r.slots[slot][k]; });
    });
    if(o.regen && r.combos){ S.combos=r.combos; S.detailCombo=0; }
    if(!S.bxSrc || typeof S.bxSrc!=='object') S.bxSrc={};
    var s=chk.sups[o.sup];
    S.bxSrc.memberReactions={producer:p.producer||'',producerFile:p.producerFile||'',producedAt:p.producedAt||'',
      project:p.project||'',via:via||'pull',adoptedAt:new Date().toISOString(),
      support:s.id,supportType:s.support,mode:o.mode,zeroOther:!!o.zeroOther,regen:!!o.regen,
      rows:r.rows.map(function(x){ return {from:x.from,slot:x.slot,V:x.V,P:x.P}; }),
      notes:(p.notes||[]).slice(0,20)};
    BridgeXfer.markAdopted(CH,RID,p.producedAt);
    r.ok=true;
    return r;
  }

  function openDialog(p,via){
    var chk=check(p);
    if(chk.err.length){ alert('Support-reaction hand-off refused:\n  '+chk.err.join('\n  ')); return null; }
    var o=defaults(chk);
    var old=document.getElementById('bxMrOverlay'); if(old) old.remove();
    var ov=h('div','modal'); ov.id='bxMrOverlay';
    var box=h('div','modalBox wide'); ov.appendChild(box);
    box.appendChild(h('h3',null,'Import support reactions from '+esc(p.producer||'?')));
    box.appendChild(h('div','note','<b>Source:</b> '+esc(p.producer||'?')+(p.producerFile?' ('+esc(p.producerFile)+')':'')+
      ' &middot; <b>sent</b> '+esc(when(p.producedAt))+' &middot; <b>project</b> '+esc(projName(p)||'—')+
      ' &middot; unfactored reactions'+(via==='file'?' &middot; from a JSON file':'')));
    box.appendChild(h('div','warnBox','<b>Beam reactions give column AXIAL load only.</b> Shear (Vx, Vy) and moment (Mx, My) at the base plate are zero unless you add them yourself. '+
      'Sign: the beam tool sends V + = downward on the support; this tool uses <b>P + = tension (uplift)</b>, so <b>P = −V</b> (a 2.0 kip downward reaction becomes P = −2.00 kip).'));
    if(chk.warn.length) box.appendChild(h('div','warnBox',chk.warn.map(esc).join('<br>')));
    if(p.notes && p.notes.length){
      var nb=h('details'); nb.appendChild(h('summary',null,'Sender notes ('+p.notes.length+')'));
      nb.appendChild(h('div','note',p.notes.map(function(n){ return '&bull; '+esc(n); }).join('<br>'))); nb.open=true; box.appendChild(nb);
    }
    var g=h('div'); g.style.cssText='display:flex;gap:16px;flex-wrap:wrap;align-items:center;margin:8px 0';
    var sl=h('label',null,'<b>Support (column)</b> '); var ss=document.createElement('select'); ss.id='bxMrSup';
    chk.sups.forEach(function(s,i){ var op=document.createElement('option'); op.value=i; op.textContent=s.id+(isNum(s.x)?' (x = '+f2(s.x)+' ft'+(s.support?', '+s.support:'')+')':''); ss.appendChild(op); });
    sl.appendChild(ss); g.appendChild(sl); box.appendChild(g);
    var tw=h('div'); box.appendChild(tw);
    var md=h('div'); md.style.margin='6px 0';
    md.innerHTML='<b>Existing service loads in the target slots:</b> '+
      '<label><input type="radio" name="bxMrMode" id="bxMrRep" checked> replace P</label> '+
      '<label><input type="radio" name="bxMrMode" id="bxMrAdd"> add to P</label><br>'+
      '<label><input type="checkbox" id="bxMrZero"> also set Vx, Vy, Mx, My of the target slots to 0</label><br>'+
      '<label><input type="checkbox" id="bxMrRegen"> regenerate the load combinations from the service loads now (replaces the '+S.combos.length+' current combination'+(S.combos.length===1?'':'s')+')</label>';
    box.appendChild(md);
    var sum=h('div'); box.appendChild(sum);
    var foot=h('div','modalFoot');
    var ca=h('button',null,'Cancel'); var go=h('button','primary','Import'); go.id='bxMrGo';
    foot.appendChild(ca); foot.appendChild(go); box.appendChild(foot);
    var sels={};
    function drawRows(){
      var s=chk.sups[o.sup]; tw.innerHTML=''; sels={};
      var t=h('table','tbl');
      t.innerHTML='<tr><th class="lft">From '+esc(p.producer||'sender')+'</th><th>V (kip, + down)</th><th>M (kip·ft)</th><th>Into service-load slot</th><th>P = −V (kip, + tension)</th></tr>';
      s.rows.forEach(function(row){
        var tr=h('tr');
        tr.appendChild(h('td','lft',esc(row.label)));
        tr.appendChild(h('td',null,f2(row.V,3)));
        tr.appendChild(h('td',null,Math.abs(row.M)>1e-9?f2(row.M,3)+' (not transferred)':'0'));
        var td=h('td'), se=document.createElement('select'); se.dataset.key=row.key;
        SLOTS.concat(['']).forEach(function(sl2){ var op=document.createElement('option'); op.value=sl2; op.textContent=sl2?sl2+' — '+SLOT_LBL[sl2]:'do not import'; se.appendChild(op); });
        se.value=o.map[row.key]||''; td.appendChild(se); tr.appendChild(td); sels[row.key]=se;
        tr.appendChild(h('td',null,f2(-row.V,3)));
        t.appendChild(tr);
      });
      tw.appendChild(t);
    }
    function read(){
      o.sup=+ss.value;
      Object.keys(sels).forEach(function(k){ o.map[k]=sels[k].value; });
      o.mode=document.getElementById('bxMrAdd').checked?'add':'replace';
      o.zeroOther=document.getElementById('bxMrZero').checked;
      o.regen=document.getElementById('bxMrRegen').checked;
      return o;
    }
    function refresh(){
      read();
      var r=plan(p,chk,o), x='';
      if(r.err.length) x+='<div class="warnBox" style="color:#8c1d1d;font-weight:bold">'+r.err.map(esc).join('<br>')+'</div>';
      x+='<div class="note" style="font-style:normal"><b>Will change</b> (service loads, internal units kip / P + tension): '+(r.changes.length? r.changes.map(function(c){
        var isM=(c.field==='Mx'||c.field==='My');
        return 'slot '+c.slot+' '+c.field+': '+(isM?f2(c.from/12,3)+' → '+f2(c.to/12,3)+' kip·ft':f2(c.from,3)+' → <b>'+f2(c.to,3)+'</b> kip'); }).join('; ') : 'nothing')+
        '<br><b>Load combinations:</b> '+(o.regen && r.combos ? 'replaced by '+r.combos.length+' generated combination'+(r.combos.length===1?'':'s')+'.' :
          'NOT changed. The design uses the current combinations until you click “Generate from service loads (ASCE 7-22)” or tick the option above.')+
        '<br><b>Also recorded:</b> the source (producer and time) in this project, shown in the header and the printed report.</div>';
      if(r.warn.length) x+='<div class="warnBox">'+r.warn.map(esc).join('<br>')+'</div>';
      sum.innerHTML=x; go.disabled=!!r.err.length;
      return r;
    }
    drawRows();
    ss.addEventListener('change',function(){ o.sup=+ss.value; o.map=defaultMap(chk.sups[o.sup]); drawRows(); refresh(); });
    box.addEventListener('change',function(e){ if(e.target!==ss) refresh(); });
    ca.addEventListener('click',function(){ ov.remove(); });
    go.addEventListener('click',function(){
      var r=apply(p,chk,read(),via);
      if(r.err.length){ refresh(); return; }
      ov.remove();
      autosave();
      try{ buildInputPanel(); buildTabs(); }catch(e){}
      refreshBar();
    });
    document.body.appendChild(ov);
    refresh();
    return {overlay:ov, opts:o, chk:chk, refresh:refresh, drawRows:drawRows};
  }

  function sourceLine(){
    var s=S.bxSrc && S.bxSrc.memberReactions; if(!s) return '';
    return 'Service loads '+(s.rows||[]).map(function(x){ return x.slot; }).filter(function(v,i,a){ return a.indexOf(v)===i; }).join(', ')+
      ' (P) from '+(s.producer||'?')+' support '+(s.support||'?')+', '+when(s.producedAt)+
      ((s.project&&(s.project.name||typeof s.project==='string'))?' ('+(s.project.name||s.project)+')':'')+(s.via==='file'?', via JSON file':'')+
      (s.mode==='add'?', added to existing':'');
  }
  function refreshBar(){
    var nd=document.getElementById('bxMrNew'); if(nd) nd.style.display=BridgeXfer.isNew(CH,RID)?'inline':'none';
    var sl=document.getElementById('bxMrSrc'); if(sl) sl.textContent=sourceLine();
  }
  window.bxPullMemberReactions=function(){
    var r=BridgeXfer.read(CH,SCHEMA,MAXV);
    if(!r.ok){ alert('Pull from Steel Beam: '+r.error+(r.empty?'\n\nIn Steel Beam Design, click "Send to other tools" first.':'')); return null; }
    return openDialog(r.payload,'pull');
  };
  window.bxImportMemberReactions=function(ev){
    var f=ev && ev.target && ev.target.files && ev.target.files[0]; if(!f) return;
    BridgeXfer.importFile(f,SCHEMA,MAXV,function(r){
      if(!r.ok){ alert('Import hand-off: '+r.error); return; }
      openDialog(r.payload,'file');
    });
    ev.target.value='';
  };
  window.bxMrSourceLine=sourceLine;
  window.bxMr={check:check,plan:plan,apply:apply,defaults:defaults,openDialog:openDialog,sourceLine:sourceLine,refreshBar:refreshBar};
  document.addEventListener('DOMContentLoaded',function(){ setTimeout(refreshBar,200); });
  window.addEventListener('focus',refreshBar);
  window.addEventListener('storage',refreshBar);
  setInterval(refreshBar,2000);
})();
</script>
  ```
- **Saved data:** no existing key or format changed (`bpad_autosave_v1`, `bpad_projects_v1`, `bpad_lastproject_v1`). New optional field `S.bxSrc.memberReactions` (kept by `mergeState`, which copies unknown top-level keys). New key: only `bridgeSuite.v1.memberReactions.adopted.basePlate`.
- **Check case:** default Steel Beam project, support A: D V = 2.000 kip (+ down) → `cases.D.P` −100.000 → **−2.000**; L V = 4.000 → `cases.L.P` −40.000 → **−4.000**; S and W reactions are 0, so their slots are left alone by default (W keeps P 20, Vx 12, My 200). Add mode again: D.P = −2 − 2 = −4.000; with regenerate ticked, 1.4D gives P = 1.4 × (−4.000) = **−5.600 kip**.
- **How verified:** every plain inline script of the three files passes `node --check` (no JSX in these files). jsdom end-to-end test with one shared localStorage stub (56 assertions, all pass): the default Steel Beam project is sent through the real dialog (`bxSendMemberReactions('send')` → Send), then pulled in BasePlateAnchorDesigner and Spread Footing through their real dialogs and Import buttons; inputs asserted equal to the mapped values; export (`Export hand-off (JSON)` blob) re-imported through `Import hand-off (JSON)` in both receivers; wrong `_schema`, `schemaVersion: 2` (pull and file), `factored: true`, unit `kN`, non-finite V, no supports, and corrupt JSON are all refused with no change. No-result-change check: with no hand-off present, original (origin/main) and modified files give byte-identical results on the default state (Steel Beam `computeAll()` for the default beam and a 2-span pin/pin/fixed beam with wind and snow, plus the rendered tab text; BasePlate `allChecks()`, `generateCombos()` and the print report; Spread Footing `computeAll()`, `computePhase2()` and the print header).
- **Other copies of this code:** the receiver logic (`check`, unit tables) is duplicated in Spread Footing.html (CLAUDE.md §3). BridgeXfer v1 unchanged.
- **Open items:** the generator does not use slot S (existing O1); a beam-support moment is never transferred.

## Open items (not changed)
- O1. ASCE 7-22 generator details (the 0.2S term in the 2.3.6 seismic combinations, a separate S slot, the 0.5L option). Not changed, per the brief (OPEN). Decide which combinations the generator should produce. **Resolved 2026-10-12 by S1 (claude/sweep-baseplate).**
- O2. Stand-off rod buckling uses gross d and A_g (`standoffCompressionCheck`). The threaded root arguably governs (r = d_root/4, A = A_se or A_root). Not changed (OPEN). Confirm the intended basis. **Resolved 2026-10-12 by S2 (claude/sweep-baseplate).**
- O3. The A2 1:2 frustum depth limit against pedestal height H is not checked (F13 covers similarity and concentricity only). **Resolved 2026-10-12 by S3 (claude/sweep-baseplate).**
- O4. **Pre-existing bug found:** shear hairpins can never be credited. `tensionDevLengths(S.vRebar)` reads `R.cover`, which `vRebar` does not have, so c_b = NaN, ℓ_d = NaN, and every leg fails the "behind the plane" development check (`reqBehind = NaN`). Hairpin substitution and (with F7) shear Condition A therefore never apply. This is conservative. Not fixed because it is outside the brief. Suggested fix: give `vRebar` a `cover` (2.0) or pass the cover used in `shearRebarIntercept`. **Resolved 2026-10-12 by S4 (claude/sweep-baseplate).**
- O5. ψ_ed,N in tension breakout still uses the minimum edge distance of ALL anchors, not the tension anchors (conservative). It is used consistently with the pryout cone. Should it follow the tension anchors like A_Nc? **Resolved 2026-10-12 by S5 (claude/sweep-baseplate).**
- O6. ψ_h,V outside the narrow-member case is computed from the `ca1` argument, which `comboCapacities` sets to the minimum edge distance of the whole group, not c_a1 of the governing edge. This is conservative and was left as is. **Resolved 2026-10-12 by S6 (claude/sweep-baseplate).**
- O7. Pryout keeps its old ratio cap `min(A_Nc,all/A_Nco, nT)` (nT = tension-anchor count) so its result is unchanged. Per §17.7.3 the cap would be the number of anchors in the group (less conservative when A_Nc,all/A_Nco > nT). Confirm. **Resolved 2026-10-12 by S7 (claude/sweep-baseplate).**
- O8. Condition A is decided by "the intercept check credits ≥ 1 bar/leg" (F7). If you want a stricter rule (all bars effective) or an explicit "Condition A" input, say so. **Still open: see "Needs engineer" in the 2026-10-12 entry.**
- O9. F6 (§17.7.2.1.2) and F10 (uniform block) reduce DCRs in some cases. Both follow the code text / the reviewer's instruction, but please confirm. **Still open: see "Needs engineer" in the 2026-10-12 entry.**

## 2026-10-09 — PR: claude/tabs-baseplate (PR #60: https://github.com/mlococo88/All-Structural/pull/60)
### T1. Input panel split into tabs   [UI only — no calculation change]
- **Date / type:** 2026-10-09, UI only (no result change). Requested by the engineer on 2026-10-09: "Go through all the apps and make sure they are all formatted with the input panel having tabs rather than one long scrolling input panel." Same approach as `Steel Beam Design - AISC 15th.html` T1: build every section as before, then move the built nodes into tab panes. Drawn in this tool's own style (the same button-tab look as the output `#tabBar`).
- **How it works:** `buildInputPanel()` still builds the 11 numbered input cards into `#inputPanel` exactly as before. At its end the new `bpadInputTabs(P)` **moves** the finished `.sec` nodes into one pane per tab. Nothing is rebuilt or re-templated, so every `data-fkey`, `data-secid`, handler, bound value and collapse state (`S.ui.collapse`) is unchanged. Every caller goes through `buildInputPanel()` (`refreshAll`, `init`, project Load, Import JSON, Restore All, PROFIS import, the member-reaction hand-off), so all of them get the tabs. A tab whose pane is empty is hidden. None is empty today, because all 11 cards are always built. A card not in the map stays in the tab of the card before it.
- **Tabs (in order) and the cards in each** (`data-secid` in brackets):

| Tab | Cards |
|---|---|
| Plate & Anchors | 1. Plate & Column Geometry (`inGeom`), 2. Anchors (cast-in headed) (`inAnchor`) |
| Stand-off | 3. Grout & Stand-off (`inGrout`), 4. Stand-off Bending Summary (`inLevNut`) |
| Pedestal | 5. Concrete Pedestal (`inConc`) |
| Distribution | 6. Shear Distribution (`inShear`), 7. Anchor Force Distribution (`inForceModel`) |
| Reinforcement | 8. Tension Reinforcement (`inTRebar`), 9. Shear Reinforcement (Hairpins) (`inVRebar`) |
| Loads | 10. Load Combinations (pre-factored, LRFD) (`inLoads`) |
| Assumptions | 11. Engineering Assumptions (`inAssume`) |

- **Error marker:** a red dot appears on a tab when one of its inputs needs attention. That means one of these:
  - an `.errBox` inside one of its cards (for example, plain threaded rod in card 2);
  - a number field the browser cannot parse (`validity.badInput`);
  - a `validateInputs()` error (the red lines above the output) that names one of its inputs:
    - blank, zero or negative critical input: plate t, B or N → `inGeom`; h_ef → `inAnchor`; f'c or pedestal H, Bx, By → `inConc`;
    - `DG1` plate too small → `inGeom`;
    - `geometry` (edge distance) and `§17.9.2` spacing → `inAnchor`;
    - `§17.10` seismic banner and the load-unit plausibility error → `inLoads`.

  Warnings (amber) do not set a dot. The dots are refreshed at the end of `validateInputs()` and on every `input` event in the panel.
- **Keyboard / accessibility:** `role="tablist"`, `role="tab"` with `aria-selected` and `aria-controls`, `role="tabpanel"` with `aria-labelledby`; roving `tabindex`; ←/→ (and ↑/↓), Home and End move between the visible tabs.
- **Focus restore:** after each rebuild, `restoreUI()` re-focuses the field being typed in. It now first switches to the tab holding that field (`bpadShowInTabOf`). This tool has no other "go to input" links.
- **New storage key:** `bpad_inputTab_v1` (localStorage, plain string: `plate`, `standoff`, `pedestal`, `dist`, `reinf`, `loads` or `assume`). It remembers the active input tab per browser. Every read and write is in try/catch, and an in-memory copy keeps the tab across rebuilds when storage is blocked. It is **not** stored in `S`. These are unchanged: the autosave (`bpad_autosave_v1`), saved projects (`bpad_projects_v1`), `bpad_lastproject_v1`, the project JSON export/import, Backup All / Restore All, and the `bridgeSuite.v1.*` hand-offs. No existing key or format changed.
- **Print:** unchanged. Print hides `#main`, and the report is built separately in `#printReport` from the output pages. So the input panel and its tab strip are not printed, as before.
- **Narrow screens:** the tab strip wraps (`flex-wrap`) and is sticky at the top of the scrolling input panel. At 400 px the page already scrolls horizontally on main: the document is 784 px wide because of the six-column project header (`#projGrid`). This change leaves that as it is (784 px before and after); see O11.
- **Governing provision:** none (no engineering change).
- **Before / After** (file uses LF):
  1. CSS. Anchor (unchanged): `  #inputPanel{flex:0 0 33%;max-width:33%;border-right:1px solid var(--color-border);overflow-y:auto;` … After: these lines inserted right after it, before `  #outputPanel{`:
     ```css
       /* input panel tabs (bpadInputTabs) — same button-tab look as the output #tabBar */
       #bpadInTabs{position:sticky;top:-10px;z-index:12;display:flex;flex-wrap:wrap;gap:2px;margin:-10px -12px 0;padding:8px 12px 0;background:var(--color-bg);border-bottom:2px solid var(--ink);}
       #bpadInTabs .bpadInTab{display:inline-flex;align-items:center;border:1px solid var(--color-border);border-bottom:none;border-radius:6px 6px 0 0;font-size:9pt;font-family:var(--font-ui);padding:5px 10px;background:var(--slate-100);color:#475569;}
       #bpadInTabs .bpadInTab:hover{background:#E8ECF1;color:var(--color-fg);}
       #bpadInTabs .bpadInTab[aria-selected="true"]{background:var(--paper);font-weight:600;color:var(--color-primary);box-shadow:inset 0 3px 0 var(--color-secondary);}
       #bpadInTabs .bpadInTab:focus-visible{outline:none;box-shadow:inset 0 3px 0 var(--color-secondary),0 0 0 2px rgba(37,99,235,.3);}
       .bpadInDot{display:none;width:7px;height:7px;border-radius:50%;background:var(--fail);margin-left:6px;box-shadow:0 0 0 1.5px #fff;}
       .bpadInTab.has-err .bpadInDot{display:inline-block;}
       .bpadInTab[hidden],.bpadInPane[hidden]{display:none!important;}
     ```
  2. `restoreUI()`. Before:
     ```js
         if(el){
           el.focus({preventScroll:true});
     ```
     After:
     ```js
         if(el){
           bpadShowInTabOf(el);   /* input tabs: make sure its pane is the visible one */
           el.focus({preventScroll:true});
     ```
  3. End of `buildInputPanel()`. Before:
     ```js
         body.appendChild(el("div","note","Echoed in the on-screen output and the PDF report."));
       },P);
     }
     ```
     After:
     ```js
         body.appendChild(el("div","note","Echoed in the on-screen output and the PDF report."));
       },P);
       bpadInputTabs(P);   /* move the sections just built into the input tabs */
     }
     ```
     A new block follows right after that closing brace, before the `OUTPUT — tabs, dashboard, worked calculations` banner. It starts at the comment `/* ---------- input panel tabs (UI only) ----------` and holds:
     - constants `BPAD_IN_TABS`, `BPAD_IN_SEC`, `BPAD_IN_KEY`;
     - functions `bpadInTabGet`, `bpadInTabSet`, `bpadInputTabs`, `bpadSetInTab`, `bpadInTabKey`, `bpadShowInTabOf`, `bpadValSecs`, `bpadInputTabMarks`.

     It is about 110 lines; copy the block from the file.
  4. End of `validateInputs()`. Before:
     ```js
       VALIDATION={errs:norm, warns, blockers};
       return norm.length===0;
     ```
     After:
     ```js
       VALIDATION={errs:norm, warns, blockers};
       bpadInputTabMarks();   /* refresh the input-tab error dots */
       return norm.length===0;
     ```
- **Check case:** the default project. Inputs: 18 × 18 × 1.5 in. A36 plate, W12X65 column, 2×2 anchors of 1.0 in. F1554 Gr. 36, h_ef 12 in., f'c 4 ksi, 30 × 30 × 36 in. pedestal, and the three default combinations. The `allChecks()` JSON, the text of every output tab and the print report text are identical before and after.
- **How verified:** Chromium headless via Playwright. KaTeX 0.16.11, three 0.160.0, Plotly 2.32.0 and pdf.js 3.11.174 were served from local copies of the same pinned versions.
  - `node --check` on all 4 inline scripts: pass.
  - 8 scenarios were run in origin/main and in the edited file:
    - default;
    - tension and shear rebar on;
    - open stand-off (no clamp, no grout);
    - clamped stand-off, HSS column, lb / lb-ft units and the elastic force model;
    - custom column, plain threaded rod, 3×3 anchors, front-row shear and uncracked concrete;
    - blocked (t = 0, f'c = 0);
    - §17.9.2 spacing violation;
    - implausible load with the seismic flag set.

    For each scenario these are **identical**: the input inventory (every input, select, textarea and button in the panel, with its id, `data-fkey`, card and value), the card list, `allChecks()`, the text of every output tab (including Validation and User Manual), the `bpad_autosave_v1` JSON and the print report text. Every input sits in exactly one tab pane (0 unplaced).
  - Save → Load round trip through the header buttons: the saved project and the loaded state are identical to main, and saved equals loaded.
  - Hand-offs:
    - all four buttons are present;
    - "Share project info" writes the same `bridgeSuite.v1.projectMeta` payload (minus the timestamp);
    - "Pull from Steel Beam" with a test `memberReactions` payload gives the same `S.serviceLoads` and source line.
  - PROFIS import through the real dialog. `extractPdfText` was stubbed with report text lines, because no PROFIS PDF is available here. The resulting `S` and the Loads card are identical to main, and so are the field values on these tabs:
    - Plate & Anchors: B 20, N 22, t 1.25; 3/4 in. F1554 Gr. 55, h_ef 15;
    - Stand-off: grout 1.5 in.;
    - Pedestal: f'c 5, H 40.
  - Interaction:
    - arrow, Home and End keys move between tabs;
    - the active tab and the focus are kept while typing, although the panel rebuilds on each keystroke;
    - the tab is remembered after a reload;
    - `restoreUI` switches to the tab of the field it focuses;
    - a blank plate thickness puts a dot on Plate & Anchors, and the dot clears when it is fixed;
    - with localStorage throwing, the tab still survives rebuilds;
    - no console errors from the new code.
  - Screenshots of every tab at 1400 px and 400 px were checked.
- **Other copies of this code:** none.
- **Open items (found, not changed):**
  - O10. Typing a decimal into a number field can lose the decimal point. Typing `5.5` into f'c with Playwright's keyboard gives 55, both on main and on this branch. The panel is rebuilt on every keystroke, and the number input does not keep the intermediate `5.`. Please check this by hand in a browser. Not changed, because it is outside this brief. **Resolved 2026-10-10 by D1** (claude/baseplate-decimal).
  - O11. At 400 px the page scrolls horizontally because of the six-column project header (`#projGrid`, at least 120 px per column). This was there before this change and was not changed. **Resolved 2026-10-12 by S8 (claude/sweep-baseplate).**

## 2026-10-10 — PR: claude/baseplate-decimal (PR #91: https://github.com/mlococo88/All-Structural/pull/91)
### D1. Number fields keep a typed decimal point (closes O10)   [UI only — no calculation change]
- **Date / type:** 2026-10-10, input handling only. No formula, factor, unit, code reference, storage key or saved-data change. Engineer's instruction (2026-10-10): fix O10 with the recommended fix.
- **Problem (reproduced on main in headless Chromium with real key events):** typing `5.5` into an input-panel number field gave `55`; `0.75` gave `75`, `.5` gave `5`, `-1.25` gave `125`, `1e3` gave `3`, and `1.25` into plate t gave `125`. So f'c could silently become 55 ksi. Typing with 120–150 ms between keys gave the same. All 24 number fields in the input-panel tabs failed (168 of 168 typed cases).
- **Root cause:** every keystroke runs `refreshAll()`, which rebuilds the whole input panel, so the field being typed in is replaced by a new `<input type="number">`. `numInput()` already tried to carry the typed text over (`window.__editingRaw`), but it reads it from `i.value`, and a number input hides unfinished text: `5.` reads as `"5"`, and `-`, `.` and `1e` read as `""`. The new field was filled with `5`, and the next `5` made it `55`.
- **Fix:** keep the live field across the rebuild. In `refreshAll()`, if the focused element is a `numInput` field in `#inputPanel` that is being typed in (`st.key===window.__editingKey`), the panel is rebuilt as before, then the rebuilt twin (same `data-fkey` and same row label) is replaced by the original node. The original node takes the twin's attributes and setter, so it acts exactly like the rebuilt field. Its text, caret and focus are the browser's own and are left alone. If no twin with the same key and label exists (the field layout changed), the old behaviour applies. Results still update live on every keystroke. The combination editor fields (`mcombo*`, not rebuilt while typing) and the ASCE 7 generator fields (update on `change`) already kept decimals and are unchanged.
- **Where:**
  - `numInput()`, anchor text `const v=parseFloat(i.value); set(isNaN(v)?0:v); refreshAll();` (approx. line 1049).
  - `refreshAll()`, anchor text `__fieldSeq=0;            /* deterministic keys: same field gets same key each rebuild */` (approx. line 9588).
- **Before (`numInput`):**
  ```js
    i.value = (window.__editingKey===k && window.__editingRaw!=null)? window.__editingRaw : get();
    i.addEventListener("input",()=>{
      window.__editingKey=k; window.__editingRaw=i.value;
      const v=parseFloat(i.value); set(isNaN(v)?0:v); refreshAll();
    });
  ```
- **After (`numInput`):**
  ```js
    i.value = (window.__editingKey===k && window.__editingRaw!=null)? window.__editingRaw : get();
    i.__bpadSet=set;   /* refreshAll() may keep this node and hand it the setter of its rebuilt twin */
    i.addEventListener("input",()=>{
      window.__editingKey=k; window.__editingRaw=i.value;
      const v=parseFloat(i.value); i.__bpadSet(isNaN(v)?0:v); refreshAll();
    });
  ```
- **Before (`refreshAll`):**
  ```js
    __fieldSeq=0;            /* deterministic keys: same field gets same key each rebuild */
    buildInputPanel();
    buildTabs();
    restoreUI(st);
  ```
- **After (`refreshAll`):**
  ```js
    __fieldSeq=0;            /* deterministic keys: same field gets same key each rebuild */
    /* A number input's .value hides unfinished text ("5." reads as "5", "-" as ""),
       so a rebuilt copy cannot show what is being typed. Keep the live node instead. */
    const ae=document.activeElement;
    const keep=(ae && ae.__bpadSet && st.key && st.key===window.__editingKey &&
                ae.closest && ae.closest("#inputPanel"))? ae : null;
    const rowLab=n=>{ const r=n.closest(".fRow"); const l=r&&r.querySelector("label"); return l?l.textContent:null; };
    const keepLab=keep? rowLab(keep) : null;
    buildInputPanel();
    if(keep){
      const twin=document.querySelector('#inputPanel [data-fkey="'+st.key+'"]');
      if(twin && twin!==keep && twin.__bpadSet && twin.type===keep.type && rowLab(twin)===keepLab){
        keep.__bpadSet=twin.__bpadSet;
        [...keep.attributes].forEach(a=>{ if(!twin.hasAttribute(a.name)) keep.removeAttribute(a.name); });
        [...twin.attributes].forEach(a=>keep.setAttribute(a.name,a.value));
        twin.replaceWith(keep);
      }
    }
    buildTabs();
    restoreUI(st);
  ```
- **Governing provision:** none (input handling only).
- **Check case:** default project, Pedestal tab, f'c field. Select all and type `5.5`. Before: the field shows `55`, `S.conc.fc` = 55, and the Input Summary shows `f'c=55 ksi`. After: the field shows `5.5`, `S.conc.fc` = 5.5, and every result is identical to setting 5.5 directly. Plate thickness `1.25` typed slowly: before `125`, after `1.25`.
- **How verified (headless Chromium, Playwright real keystrokes, main vs branch):**
  - All 24 input-panel number fields × `5.5`, `5.5` with 120 ms delay, `0.75`, `.5`, `-1.25`, `1e3`, `1.0`: branch 168/168 correct, with focus kept; main 0/168.
  - Parity: for each of the 24 fields in a fresh browser profile, main with the value set directly (`fill("5.5")`) vs the branch typed key by key. The `allChecks()` JSON, the full output-panel text and the saved `LS_AUTO` JSON are identical in all 24 cases and for the untouched default project (75 of 75 comparisons). Branch `fill` vs main `fill` is also identical. The default project is the tool's only example.
  - Live update after each keystroke (`5`, `5.`, `5.5`). Backspace over the decimal (`5.5` → `5.` → `5`, then type `.25` → `5.25`). Caret in the middle (`12`, ←, `.` → `1.2`, then `7` → `1.72`). ArrowUp steps (`4` → `4.5`). `-` alone, then `0.5` → `-0.5`. A field that changes the layout (Bolts along x → 3). Combination editor P (`12.75`, `-0.5`) and all 32 ASCE 7 generator fields (`5.5`) correct on both main and branch.
  - Every inline script parses (`vm.Script`). No console errors. Screenshot checked.
- **Other copies of this code:** none (`numInput` and `refreshAll` are local to this tool).
- **Open items:** none new.


## 2026-10-12 — PR: claude/sweep-baseplate (PR #132: https://github.com/mlococo88/All-Structural/pull/132)

Open-item sweep (engineer, 2026-10-12: "continue making updates and fixes until it's completed … use your best judgment"). Items from the open-item inventory, section 8 (BP-O1 to O9, BP-O11, BP-A1, BP-C5, BP-D6). Basis: ACI 318-19, AISC 360-16, ASCE 7-22 (as the tool states), AISC DG1 2nd Ed. Units: kip, in, ksi. "Default model" = the tool's default state (18×18×1.5 A36 plate, W12X65, 2×2 1″ F1554-36 heavy hex, h_ef 12″, 30×30×36 pedestal, f'c 4 ksi cracked, 1″ grout, three default combinations). All values below were read from the page itself in headless Chromium (main vs branch).

Order of work: unconservative calc items (S1, S2, S3), then the conservative calc items and the bug (S4 to S7), then UI / import / dependency (S8 to S10).

### S1. ASCE 7-22 generator: snow slot S, 0.2S with seismic, 0.5L option (closes O1)   [calc change: generator only] [MORE conservative where snow is entered]
- **Where:** `const ASCE722 = {` (approx. line 702), new `const SNOW_FACTORS`, `generateCombos()` (anchor text `const roofs=hasS?`), `openComboGenerator()` (anchor text `0.5L in combinations 3, 4 and 6`), member-reaction receiver `plan()` (anchor text `if(add.E!==undefined && !(SL.useSeismic`).
- **Problem:** the §2.3.1 roof term "(Lr or S or R)" used only slot Lr. A snow load typed into slot S had no effect (a warning in the member-reaction receiver said so). No 0.2S in the §2.3.6 seismic combinations and no 0.5L option. Unconservative wherever snow governs the roof.
- **Before:**
  ```js
  const ASCE722 = {
    /* [label, {D,L,Lr,S,W,E}] — Lr and S share the roof-live slot */
    basic:[
      ["1.4D",                 {D:1.4}],
      ["1.2D+1.6L+0.5Lr",      {D:1.2,L:1.6,Lr:0.5}],
      ["1.2D+1.6Lr+1.0L",      {D:1.2,Lr:1.6,L:1.0}],
      ["1.2D+1.6Lr+0.5W",      {D:1.2,Lr:1.6,W:0.5}],
      ["1.2D+1.0W+1.0L+0.5Lr", {D:1.2,W:1.0,L:1.0,Lr:0.5}],
      ["0.9D+1.0W",            {D:0.9,W:1.0}],
      ["0.9D-1.0W",            {D:0.9,W:-1.0}]
    ],
    seismic:(sds)=>{ const up=0.2*(sds||0); return [
        ["("+fmt(1.2+up,2)+")D+1.0E+1.0L", {D:1.2+up, E:1.0, L:1.0}],
        ["("+fmt(1.2+up,2)+")D-1.0E+1.0L", {D:1.2+up, E:-1.0, L:1.0}], … ]; },
    omega:(sds,om)=>{ … ["…E+1.0L", {D:1.2+up, E:±o, L:1.0}] … }
  };
  …
  const sets=[].concat(
    SL.useBasic!==false ? ASCE722.basic : [],
    SL.useSeismic ? ASCE722.seismic(SL.SDS) : [],
    SL.useOmega   ? ASCE722.omega(SL.SDS, SL.omega) : []
  );
  ```
  Receiver `plan()`: `if(add.S!==undefined) r.warn.push('The ASCE 7-22 generator in this tool does not use the S (snow) slot: …');`
- **After:**
  ```js
  basic:(roofs, fL, sf)=>{
    const L=(fL===undefined)?1.0:fL, F=sf||SNOW_FACTORS["1.6"];
    const pf=r=>(r==="S"? F.p : 1.6), cf=r=>(r==="S"? F.c : 0.5);
    const out=[["1.4D", {D:1.4}]];
    const each=fn=>roofs.forEach(r=>out.push(fn(r)));
    each(r=>["1.2D+1.6L+"+fmt(cf(r),1)+r,         {D:1.2, L:1.6, [r]:cf(r)}]);
    each(r=>["1.2D+"+fmt(pf(r),1)+r+"+"+fmt(L,1)+"L", {D:1.2, [r]:pf(r), L:L}]);
    each(r=>["1.2D+"+fmt(pf(r),1)+r+"+0.5W",      {D:1.2, [r]:pf(r), W:0.5}]);
    each(r=>["1.2D+1.0W+"+fmt(L,1)+"L+"+fmt(cf(r),1)+r, {D:1.2, W:1.0, L:L, [r]:cf(r)}]);
    out.push(["0.9D+1.0W", {D:0.9, W:1.0}], ["0.9D-1.0W", {D:0.9, W:-1.0}]);
    return out;
  },
  seismic:(sds, fL, fS)=>{ … ["…D+1.0E+"+fmt(L,1)+"L"+sT, {D:1.2+up, E:1.0, L:L, S:s}] … }   /* sT = "+0.20S" when s>0 */
  omega:(sds,om,fL,fS)=>{ … same L and S terms … }
  const SNOW_FACTORS = {
    "1.6":{p:1.6, c:0.5, e:0.2,  label:"1.6S / 0.5S / 0.2S — service-level snow (ASCE 7-16 form)"},
    "1.0":{p:1.0, c:0.3, e:0.15, label:"1.0S / 0.3S / 0.15S — ASCE 7-22 strength-level snow (verify)"}
  };
  /* generateCombos */
  const hasS=nz("S");
  const roofs=hasS? (nz("Lr")? ["Lr","S"] : ["S"]) : ["Lr"];
  const fL=SL.halfL? 0.5 : 1.0;
  const sf=SNOW_FACTORS[SL.snowFactors]||SNOW_FACTORS["1.6"];
  const fS=hasS? sf.e : 0;
  ```
  Generator dialog: new checkbox "0.5L in combinations 3, 4 and 6 (§2.3.1 Exception 1 …)" and a "Snow (S) factors" selector. The receiver's slot-S warning is removed, because slot S is now used.
- **Defaults chosen:** 0.5L **off** (full L, conservative; the exception needs an occupancy judgement). Snow factors **1.6 / 0.5 / 0.2** (the service-level form the tool's 1.6Lr / 0.5Lr terms already use, and the larger gravity factors). The 7-22 set (1.0S / 0.3S / 0.15S, for strength-level snow from the 7-22 reliability-targeted ground snow load) is offered as an option and marked "verify": see Needs engineer N1.
- **No change when S is empty:** with all S values zero the set, the labels and the order are exactly as before (checked: default service loads, with and without seismic and Ω₀, give identical lists on main and branch).
- **Saved data:** two new optional fields in `S.serviceLoads`: `halfL` (boolean) and `snowFactors` ("1.6" or "1.0"). They are written only when the user touches the new controls. Old files load unchanged (absent = off / "1.6").
- **Governing provision:** ASCE 7-22 §2.3.1 combinations 1 to 5 and Exception 1 (0.5L); §2.3.6 combination 6 (snow term). Combination numbering per ASCE 7-22 §2.3 (verify against the printed standard).
- **Check case:** default service loads (D P −100, L −40, Lr −15, W P 20 / Vx 12 / My 200, E P 15 / Vx 10 / My 150) plus S = P −30, My 20 (kip, kip-in):
  - Before: S is ignored. 7 combinations, the same as with S = 0 (for example 1.2D+1.6Lr+1.0L, P = −184).
  - After (default factors): 11 combinations. Four new: 1.2D+1.6L+0.5S P = 1.2(−100)+1.6(−40)+0.5(−30) = **−199**, My = 10; 1.2D+1.6S+1.0L P = −120−48−40 = **−208**, My = 32; 1.2D+1.6S+0.5W P = −120−48+10 = **−158**, My = 0.5(200)+1.6(20) = 132; 1.2D+1.0W+1.0L+0.5S P = −120+20−40−15 = **−155**, My = 210.
  - With seismic on (S_DS 1.0): (1.40)D+1.0E+1.0L+0.20S P = −140+15−40−6 = **−171** (before −165), My = 150+4 = 154.
  - With "0.5L" ticked: 1.2D+1.6Lr+0.5L P = −120−24−20 = **−164** (before −184).
  - With the 7-22 set: 1.2D+1.0S+1.0L P = −120−30−40 = −190; 1.2D+1.6L+0.3S P = −193; (1.40)D+1.0E+1.0L+0.15S P = −169.5.
- **Conservatism:** more conservative wherever S is non-zero (S now enters). The 0.5L option and the 7-22 snow set are less conservative and are off by default.

### S2. Stand-off rod compression on the threaded section (closes O2)   [calc change] [MORE conservative]
- **Where:** `standoffCompressionCheck` (approx. line 3920). Anchor text `const dRoot=Math.max(d-1.2990/sp.n, 0.01);`
- **Problem:** the open stand-off (no grout) rod buckling check used the gross area and r = d/4. The exposed length between the leveling nut and the concrete is threaded, so the threaded section governs.
- **Before:**
  ```js
  const Ag=sp.Ag;                       /* gross area for compression */
  const r=d/4;                          /* radius of gyration of solid round = d/4 */
  ```
  Report: `"\\phi P_n=\\phi F_{cr}A_g=…"`, vars `["r",…,"radius of gyration, d/4 (solid round)"]`, `["A_g",…,"gross rod area"]`.
- **After:**
  ```js
  const dRoot=Math.max(d-1.2990/sp.n, 0.01);
  const Ag=sp.Ase;                      /* threaded (stress) area for compression; name kept for the report fields */
  const r=dRoot/4;                      /* radius of gyration of the root section = d_root/4 */
  ```
  Report: `A_{se}` in the φP_n line; vars `["r",…,"radius of gyration of the threaded root, d_root/4, d_root = d − 1.299/n = …"]`, `["A_se",…,"tensile stress area of the threaded rod …"]`. `dRoot` added to the returned object.
- **Basis chosen:** A = A_se (the tool's own A_se table, the same area the tension check uses). r = d_root/4 with the basic minor diameter d_root = d − 1.2990/n, the root that the A_se formula 0.7854(d − 0.9743/n)² is built on. No new input: a leveling-nut stand-off is threaded at the nut by definition.
- **Governing provision:** AISC 360-16 §E3 (flexural buckling), Eq. E3-2 / E3-3 / E3-4. The threaded-section properties follow ASME B1.1 thread geometry (A_se per ACI 318-19 R17.6.1.2 / AISC Table 7-17, verify).
- **Check case:** 1″ F1554-36 (F_y 36), n = 8, open stand-off "no clamping" (K = 2.0), z = 2″, elastic force model (so the rods carry compression), default combinations. C_u = 40.0 kip (1.2D+1.6L).
  - Before: r = 0.250, KL/r = 2(2)/0.25 = 16.0, F_e = π²(29000)/16² = 1118.0 ksi, F_cr = 0.658^(36/1118.0)(36) = 35.52 ksi, φP_n = 0.9(35.52)(0.7854) = **25.11 kip**, DCR = 40.0/25.11 = **1.593**.
  - After: d_root = 1 − 1.299/8 = 0.8376, r = 0.2094, KL/r = 4/0.2094 = 19.10, F_e = 784.4 ksi, F_cr = 0.658^(36/784.4)(36) = 35.32 ksi, φP_n = 0.9(35.32)(0.606) = **19.26 kip**, DCR = 40.0/19.26 = **2.077**.
- **Conservatism:** more conservative (φP_n about 23% lower for a 1″ rod).
- **Found while checking (not changed, see N3):** with the default neutral-axis force model the anchors never carry compression, so for an open stand-off C_u = 0 and this check always reads 0.00. Only the elastic model loads the rods in compression.

### S3. A2: 1V:2H frustum depth limited by the pedestal height H (closes O3)   [calc change] [MORE conservative or equal]
- **Where:** `bearingCap` (approx. line 1320). Anchor text `const kDepth=Math.min(1+4*Hs/A1_w, 1+4*Hs/A1_l);`. Report label in `bearingCheck` (anchor text `1V:2H frustum within the pedestal height H`).
- **Problem:** F13 made A2 geometrically similar and concentric, but the frustum depth was not checked against the pedestal height, so on a thin pedestal A2 (and √(A2/A1)) could be overstated.
- **Before:**
  ```js
  const kSim=Math.max(1, Math.min((C.Bx/2-oX)/(A1_w/2), (C.By/2-oY)/(A1_l/2)));
  ```
- **After:**
  ```js
  const Hs=Math.max(+C.H||0, 0);
  const kDepth=Math.min(1+4*Hs/A1_w, 1+4*Hs/A1_l);
  const kSim=Math.max(1, Math.min((C.Bx/2-oX)/(A1_w/2), (C.By/2-oY)/(A1_l/2), kDepth));
  ```
  Returned object gains `kDepth` and `depthGoverns`. The A_2 row of the bearing step says "1V:2H frustum within the pedestal height H" and adds "LIMITED BY H" when the depth governs.
- **Derivation:** each side of the lower base may lie at most 2H outside the loaded area, so k·A1_w ≤ A1_w + 4H, giving k ≤ 1 + 4H/A1_w (and likewise for A1_l). The pedestal height is used as the support depth (conservative: a footing below is ignored).
- **Governing provision:** ACI 318-19 §22.8.3.2 and Fig. R22.8.3.2 (A2 is the lower base of the largest frustum, side slopes 1 vertical to 2 horizontal, contained wholly within the support); AISC 360-16 J8.
- **Check case:** 18×18 plate, 1″ grout at 1:1 so A1 = 20×20 = 400 in². Pedestal 60×60, H = 4 in.:
  - Before: k = 30/10 = 3.0, A2 = 3600, √(A2/A1) = 2.0 (cap).
  - After: k_depth = 1 + 16/20 = 1.8, A2 = 400(1.8²) = 1296, √ = 1.8.
  - With 5 ksi grout: φf_p = 0.65(0.85)(5) = **2.7625 ksi** in both (grout governs).
  - With 10 ksi grout: before φf_p = 0.65(0.85)(4)(2.0) = **4.420 ksi** (bearing DCR 0.1676). After 0.65(0.85)(4)(1.8) = **3.978 ksi** (DCR 0.1862).
  - Default model (H = 36): k_depth = 8.2, so there is no change.
- **Conservatism:** more conservative or equal.

### S4. Shear hairpins: ℓ_d no longer NaN, so effective legs can be credited (closes O4)   [bug fix → calc change] [LESS conservative]
- **Where:** `shearRebarIntercept` (anchor text `const dev=tensionDevLengths(Object.assign({}, R, {cover}));`), `shearRebarCheck` (anchor text `const dev=ic? ic.dev : tensionDevLengths(Object.assign({}, R, {cover:`).
- **Problem:** `tensionDevLengths(S.vRebar)` read `R.cover`, which `vRebar` does not have, so c_b = NaN and ℓ_d = NaN. Every leg failed the "developed behind the failure plane" test, no hairpin was ever credited, and shear Condition A (F7) and the shear substitution never applied. Main also logged NaN SVG attribute errors in the hairpin plan drawing.
- **Before:**
  ```js
  const dev=tensionDevLengths(R);
  const cover=Math.max(R.cover!==undefined?R.cover:2.0,0);
  …
  const dev=ic? ic.dev : tensionDevLengths(R);
  ```
- **After:**
  ```js
  const cover=Math.max(R.cover!==undefined?R.cover:2.0,0);
  const dev=tensionDevLengths(Object.assign({}, R, {cover}));
  …
  const dev=ic? ic.dev : tensionDevLengths(Object.assign({}, R, {cover:Math.max(R.cover!==undefined?R.cover:2.0,0)}));
  ```
  This is the cover the intercept check already used for the leg set-out (2.0 in. unless a `cover` is present). No new input or saved field.
- **Governing provision:** ACI 318-19 §17.5.2.1.2 (anchor reinforcement for shear, developed on both sides of the breakout surface); §25.4.2.4 Eq. 25.4.2.4a (ℓ_d); Table 17.5.3 (Condition A φ = 0.75 for concrete shear breakout when the reinforcement is effective).
- **Check case:** default model, shear hairpins on with defaults (#4 Gr 60, 2 hairpins per leading anchor, spacing 4, ext. behind 12, acknowledgements not ticked):
  - ℓ_d: c_b = min(2.0 + 0.25, 4/2) = 2.0, (c_b+K_tr)/d_b = 4.0 → 2.5 (cap), ψ_s = 0.8. ℓ_d = (3/40)(60000 · 0.8)/(√4000 · 2.5) · 0.5 = **11.38 in → 12 in (min)**. Before: NaN.
  - Effective legs: before **0 of 8**; after **4 of 8** (available behind = 12 ≥ 12 required; the other 4 legs are outside 0.5c_a1).
  - Hairpin shear φV_r = 0.75 × (4 × 0.20) × 60 = **36.0 kip**. V_ua = 16.16 kip (1.2D+1.0W). DCR before ∞ (FAIL); after **0.449**.
  - Shear breakout φ (Condition A, F7): 0.70 → 0.75, so φV_cbg 14.346 → **15.371 kip**. Concrete breakout (V) DCR 1.126 → **1.051**; interaction 1.328 → **1.195**. Substitution stays off because the §17.5.2.1 acknowledgements are not ticked.
- **Conservatism:** less conservative. This restores the intended F7 / §17.5.2.1.2 behaviour.

### S5. ψ_ed,N from the anchors in tension (closes O5)   [calc change] [LESS conservative]
- **Where:** `tensionBreakoutGroup` (anchor text `const caOf=p=>Math.min(g.ca_x_pos+(g.xmax-p.x)`), `pryout` (anchor text `tb.psi_edAll`).
- **Problem:** ψ_ed,N used c_a,min of all anchors, while A_Nc (F3) and e′_N already use the anchors in tension.
- **Before:**
  ```js
  /* psi_ed,N */
  const ca=ca_min;
  ```
  pryout: `const Ncbg = tb.ANcRatioAll * tb.psi_ed * tb.psi_c * tb.psi_cp * tb.Nb;`, `psi_ed:tb.psi_ed`, `ca:tb.ca`, and the Step 3 text used `tb.ca` / `tb.psi_ed`.
- **After:**
  ```js
  const caOf=p=>Math.min(g.ca_x_pos+(g.xmax-p.x), g.ca_x_neg+(p.x-g.xmin),
                         g.ca_y_pos+(g.ymax-p.y), g.ca_y_neg+(p.y-g.ymin));
  const caAll=ca_min;
  const ca=Math.min(...tp.map(caOf));            /* ≥ caAll by construction */
  const psi_edAll = (caAll>=1.5*hef)?1.0:(0.7+0.3*caAll/(1.5*hef));
  ```
  Each anchor's edge distance is the group edge distance (geometric, or the user override) plus the anchor's set-back from the outermost anchor line. Pryout keeps the all-anchor ψ_ed,N (`psi_edAll`, `caAll`) to match its all-anchor cone, so pryout is unchanged by S5. The c_a,min row now reads "smallest edge distance of the n anchors in tension (§17.6.2.4)".
- **Governing provision:** ACI 318-19 §17.6.2.4.1, Eq. 17.6.2.4.1a/b (c_a,min of the anchor group in tension, read with §17.6.2.1 and Fig. R17.6.2.1(b)).
- **Check case:** pedestal 60×60, plate offset x = −18, h_ef = 8 (only one edge within 1.5h_ef, so no §17.6.2.1.2 reduction). Anchors at pedestal x = −24 and −12. Combination P = −10, M_y = −400: the two anchors at x = −12 are in tension.
  - Before: c_a,min = 6 (the compression anchors at the −x edge). ψ_ed,N = 0.7 + 0.3(6/12) = 0.85.
  - After: c_a,min = 6 + 12 = 18 ≥ 12, so ψ_ed,N = 1.0.
  - N_b = 24√4000(8^1.5)/1000 = 34.35 kip. A_Nc/A_Nco = 864/576 = 1.5. φN_cbg = 0.70(1.5)(ψ_ed)(34.35): before **30.65 kip**, after **36.06 kip**.
  - The default model is unchanged (all c_a = 9 = 1.5h_ef,eff).
- **Conservatism:** less conservative (only when the tension anchors are farther from the edge than the compression anchors).

### S6. ψ_h,V from c_a1 of the edge being checked (closes O6)   [calc change] [LESS conservative]
- **Where:** `shearBreakout` → `evalEdge` (anchor text `const psi_hV_e = (ha<1.5*c1)? Math.sqrt(1.5*c1/ha) : 1.0;`). The function-level `const psi_hV = (ha<1.5*ca1)? …` line is removed (no longer used).
- **Problem:** outside the narrow-member case, ψ_h,V came from the `ca1` argument. In the main check that is the group's smallest edge distance to any edge, not the c_a1 of the edge whose breakout is computed. The c_a1 used in A_Vc, A_Vco and V_b was different from the one in ψ_h,V.
- **Before:**
  ```js
  const psi_hV = (ha<1.5*ca1)? Math.sqrt(1.5*ca1/ha) : 1.0;
  …
  /* ψ_h,V with the §17.7.2.1.2-limited c_a1 (never larger than the value used before) */
  const psi_hV_e = narrow ? Math.min(psi_hV, (ha<1.5*c1)? Math.sqrt(1.5*c1/ha) : 1.0) : psi_hV;
  ```
- **After:**
  ```js
  const psi_hV_e = (ha<1.5*c1)? Math.sqrt(1.5*c1/ha) : 1.0;
  ```
  Here `c1` is this edge's c_a1, limited per §17.7.2.1.2 where the narrow-member rule applies.
- **Governing provision:** ACI 318-19 §17.7.2.6.1, Eq. 17.7.2.6.1 (ψ_h,V = √(1.5c_a1/h_a) ≥ 1.0). c_a1 is as used in §17.7.2.1 for that breakout surface, limited by §17.7.2.1.2.
- **Check case:** default model with plate offset x = −6, pedestal B_y = 60, H = 14, one combination V_x = +10 (toward +x). c_a1(+x) = 15, c_a2 = 24, h_a = 14.
  - V_b = min(38.98, 33.07) = 33.07 kip. A_Vc = 57 × 14 = 798, A_Vco = 4.5(15²) = 1012.5, ratio 0.788. ψ_ed,V = 1.0, ψ_c,V = 1.0.
  - Before: ψ_h,V from c_a1 = 3 (the −x edge) = 1.0 → V_cbg = 26.06, φV_cbg = **18.24 kip**, DCR **0.548**.
  - After: ψ_h,V = √(1.5 × 15/14) = 1.268 → V_cbg = 33.04, φV_cbg = **23.13 kip**, DCR **0.432**.
  - The default model is unchanged (h_a = 36 ≥ 1.5c_a1).
- **Conservatism:** less conservative. It removes a mismatch that A_Vc already accounts for, since A_Vc is clipped at h_a.

### S7. Pryout A_Nc/A_Nco cap = number of anchors in the group (closes O7)   [calc change] [LESS conservative — changes the default model]
- **Where:** `tensionBreakoutGroup` (anchor text `const nAll=g.pts.length;`), and the `pryout` Step 1 text (shows "≤ n" and an `n` row).
- **Problem:** the pryout cone (all anchors) was capped at nT, the number of anchors in tension in that combination. The §17.6.2.1 cap is n·A_Nco, where n is the number of anchors in the group. For pryout the group is all the anchors resisting shear.
- **Before:** `const ANcAll=extAll.ANc, ANcRatioAll=Math.min(ANcAll/ANco, nT);`
- **After:**
  ```js
  const nAll=g.pts.length;
  const ANcAll=extAll.ANc, ANcRatioAll=Math.min(ANcAll/ANco, nAll);
  ```
- **Governing provision:** ACI 318-19 §17.7.3.1, Eq. 17.7.3.1b (V_cpg = k_cp N_cpg, with N_cpg = N_cbg from §17.6.2 for the group); §17.6.2.1 (A_Nc ≤ n A_Nco).
- **Check case (default model, 1.2D+1.0W, n_T = 1):** h_ef,eff = 6 (§17.6.2.1.2), A_Nco = 9(6²) = 324, A_Nc,all = 30 × 30 = 900, N_b = 22.31 kip, ψ_ed,N = 1.0, k_cp = 2, φ = 0.70.
  - Before: ratio = min(900/324, 1) = 1.0. N_cbg = 22.31, V_cpg = 44.62, φV_cpg = **31.23 kip**. Pryout DCR = 16.16/31.23 = **0.517**.
  - After: ratio = min(2.778, 4) = 2.778. N_cbg = 61.97, V_cpg = 123.94, φV_cpg = **86.75 kip**. DCR = **0.186**.
  - In the default model pryout does not govern. The governing checks (breakout V 1.126, interaction 1.328) are unchanged.
  - Second case: h_ef 4, plate 24×24, edges 2, pedestal 60×60, P = 0, V_x = 20, M_y = 300 (n_T = 2). Before: ratio capped at 2, φV_cpg = 34.00 kip. After: ratio 4, φV_cpg = **68.00 kip**, DCR 0.588 → **0.294**.
- **Conservatism:** less conservative (when A_Nc,all/A_Nco > n_T).

### S8. Project header wraps to two columns below 600 px (closes O11)   [UI only]
- **Where:** CSS after `#projGrid{display:grid;…}` (approx. line 41).
- **Before:** (no rule)
- **After:** `@media (max-width:600px){ #projGrid{grid-template-columns:repeat(2,minmax(0,1fr));} }`
- **Check:** at 400 px, document scrollWidth was 784 on main and is 400 on the branch (no horizontal scroll). At 1400 px the header screenshot is byte-identical to main.

### S9. JSON import checks the file format (closes BP-C5)   [import robustness; export gains an optional tag]
- **Where:** `wireHeader()`: `btnExport` (anchor text `Object.assign({_bpad:"project",_bpadVersion:1},S)`) and the `fileImport` change handler (anchor text `This is a whole-workspace backup`).
- **Problem:** Import JSON accepted any JSON. A workspace backup or another tool's file was merged over defaults and silently replaced the current model. On main, importing a workspace backup reset the plate thickness to the default 1.5.
- **Before:**
  ```js
  const blob=new Blob([JSON.stringify(S,null,2)],{type:"application/json"});
  …
  rd.onload=()=>{ try{ S=mergeState(JSON.parse(rd.result)); buildProjHeader(); refreshAll(); }catch(err){ alert("Invalid JSON."); } };
  ```
- **After:**
  - Export writes `{_bpad:"project", _bpadVersion:1, …S}`: two new optional fields, stripped again on import.
  - Import: a non-object is refused. A workspace backup (`_bpad:"workspace"`) is refused with a pointer to "Restore All".
  - A file with another `_bpad` tag, or an untagged file without the `plate` / `anchor` / `conc` groups (another tool's file, named by its `_schema` if it has one), asks "Load anyway?" before anything changes.
  - Old untagged exports that have those groups load silently, exactly as before.
- **Saved data:** existing exports, autosave and project keys are unchanged. Older copies of the tool still read new exports (the two tag fields are copied into the state and ignored).
- **Check:** branch export → import returns the identical state (JSON equal) with no tag fields left in `S`. An old untagged export loads (plate t 2.25). A workspace file is refused, with no change. A `bridge-member-reactions` file is refused on Cancel, with no change. `[1,2]` is refused.

### S10. pdf.js: `isEvalSupported:false` (closes BP-D6)   [dependency mitigation, no version change]
- **Where:** `extractPdfText` (anchor text `getDocument({data:buf, isEvalSupported:false})`).
- **Before:** `const pdf=await pdfjsLib.getDocument({data:buf}).promise;`
- **After:** `const pdf=await pdfjsLib.getDocument({data:buf, isEvalSupported:false}).promise;   /* CVE-2024-4367 mitigation (pdf.js 3.11.174) */`
- **Check:** a real two-line PDF (made by Chromium) is extracted identically on main and branch through `extractPdfText`. pdf.js stays at 3.11.174.

### Not changed
- **BP-A1** (type `5.5` into f'c in Edge/Chrome by hand): the engineer's own check. D1's headless test still passes. Left for the engineer.
- **BP-O8, BP-O9:** need the engineer (N4, N5).

### Needs engineer
- **N1 (S1 snow factors).** Which snow factors should the generator default to? I recall that ASCE 7-22 §2.3.1 / §2.3.6 use 1.0S (primary), 0.3S (companion) and 0.15S (with seismic) for strength-level snow, replacing 7-16's 1.6S / 0.5S / 0.2S, but I could not check the printed standard. Recommendation: keep the default at 1.6 / 0.5 / 0.2 (conservative for gravity with service-level S). Confirm the 7-22 values and wording of the option ("verify" on its label) against your copy, and say whether the default should follow 7-22.
- **N2 (S1 scope).** Should the generator also produce 1.2D − 1.0W style wind-reversal combinations, and should rain (R) get a slot? Neither is generated today. Recommendation: add "−W" versions of combinations 3 and 4 only if your base-plate practice needs them; the uplift case 0.9D − 1.0W is already generated.
- **N3 (new, found under S2).** With the default neutral-axis force model, an open (ungrouted) stand-off puts no compression in the rods, so the rod compression / buckling check always shows 0.00. Bearing is N/A for an open gap, so compression is not checked at all. This is unconservative. Recommendation: for an open stand-off, take rod compression from the elastic bolt group (P/n ± M·c/I, compression kept), or switch the force model to elastic automatically for that stand-off type. Not changed: it is a new calculation issue outside the inventory.
- **N4 (BP-O8).** Condition A (Table 17.5.3) is granted when the intercept check credits at least one bar or leg. Do you want a stricter rule (all claimed bars effective) or an explicit "Condition A" input? Recommendation: require all claimed legs effective, or show a warning when fewer than all are, and keep the automatic decision.
- **N5 (BP-O9).** Please confirm F6 (§17.7.2.1.2 narrow-member c_a1) and F10 (DG1 uniform bearing block for e > N/6). Both follow the code text and lower some DCRs. Recommendation: keep both.

### Remaining open items
- N1 to N5 above, and BP-A1.
- Seen, not changed (display only, outside the inventory): the generator dialog note shows a literal `<b>…</b>` because `el()` sets `textContent`. Recommendation: build that note with `innerHTML`, or drop the tags.

### How verified
- `node --check` on every inline script: 4 blocks, 0 failures.
- Headless Chromium (Playwright, `/opt/pw-browsers/chromium`, KaTeX / three / Plotly / pdf.js served locally), origin/main vs branch, 14 model scenarios: default, both rebar types, group hairpin, open and clamped stand-off, two thin pedestals, offset moment, pryout cap, narrow member, 3×3 plain rod, an O5 edge case, an O6 ψ_h,V case, and a large load with seismic. For each scenario, compared every output tab's text, `allChecks()`, the per-combination intermediates (tension breakout, pryout, shear breakout), `bearingCap()`, the stand-off check, the hairpin intercept and the autosaved JSON. Also compared 7 generator scenarios.
  - Every difference is explained by S1 to S7. The default model's only result change is pryout (S7).
  - Every `VALIDATION_CASES` (PROFIS) target is identical on main and branch.
  - The autosaved JSON is identical in every scenario: no new default fields; `halfL` / `snowFactors` are written only when the generator controls are used.
- UI: the generator was driven through its real controls (checkbox, selector, Replace) and the resulting combinations and saved `serviceLoads` checked. Export / import was run through the real buttons with five file types (see S9). The PDF import ran with a real PDF. Screenshots at 400 px (header) and of the generator dialog were looked at.
- Console: main logged NaN SVG errors in both hairpin scenarios. The branch logs none.
  - Both builds log a harness-only error, "Cannot read properties of undefined (reading 'show')". It comes from the 3-D tab's delayed `setTimeout` firing after the test script resets `S`, and does not occur in normal use.
- **Other copies of this code:** none. The generator, anchor checks and import code are local to this tool. The member-reaction receiver's `check()` and unit tables are duplicated in Spread Footing.html, but the removed warning line is in this tool's own `plan()` and is not duplicated.


## 2026-10-12 — PR: claude/baseplate-n3 (PR #137: https://github.com/mlococo88/All-Structural/pull/137)

Follow-up to the claude/sweep-baseplate entry (#132), on the coordinator's instruction of 2026-10-12: N3 fixed, N4 warning added, the §17.6.2.2.3 N_b basis aligned with Concrete Anchor.html (#134), and the generator note fixed. Units: kip, in, ksi. "Default model" is as defined in the earlier entries.

### S11. Open stand-off: rod compression from the elastic bolt group, whatever force model is selected (closes N3)   [calc change] [MORE conservative]
- **Where:** `standoffCompressionCheck` (anchor text `const gp=anchorGeom().pts, nG=Math.max(gp.length,1);`). The C_u row label also changes.
- **Problem:**
  - With the default neutral-axis force model (`forceModel.method "na"`), the per-anchor forces assume a concrete bearing block, so no anchor ever carries compression.
  - For an open (ungrouted) stand-off there is no bearing (the bearing check is N/A). So C_u was always 0, the rod compression / buckling DCR always read 0.00, and the compression was not checked anywhere. This was unconservative.
- **Before:**
  ```js
  /* governing per-anchor compression across combos: rigid plate, compression side */
  let Cmax=0, gov="—";
  cc.combos.forEach(c=>{
    if(!c.perAnchor) return;
    c.perAnchor.forEach(p=>{ const comp=-p.t; if(comp>Cmax){Cmax=comp;gov=c.name;} });
  });
  ```
- **After:**
  ```js
  const gp=anchorGeom().pts, nG=Math.max(gp.length,1);
  const sx2=gp.reduce((a,p)=>a+p.x*p.x,0)||1e-9, sy2=gp.reduce((a,p)=>a+p.y*p.y,0)||1e-9;
  let Cmax=0, gov="—";
  cc.combos.forEach(c=>{
    const cb=c.raw||c;
    gp.forEach(p=>{ const t=(+cb.P||0)/nG + (+cb.Mx||0)*p.y/sy2 - (+cb.My||0)*p.x/sx2;
      const comp=-t; if(comp>Cmax){Cmax=comp;gov=c.name;} });
  });
  ```
  - This is the same expression and sign convention as the "elastic" force model in `computeAll` (T_i = P/n + M_x·y_i/Σy² − M_y·x_i/Σx²). With the elastic model selected, the result is therefore unchanged (checked: 40.00 kip in both builds).
  - The C_u row now says "elastic bolt group P/n ± M·c/Σc² — open gap, no bearing block, whatever force model is selected".
  - The S2 variable label `A_se` is now written `A_{se}` so that KaTeX renders it as one subscript (it showed as "A_s e").
- **Governing provision:** AISC 360-16 §E3 (column check of the exposed rod; unchanged). AISC Design Guide 1, 2nd Ed. §3.5 / §2.10 on leveling-nut stand-offs: with no grout, the rods carry all of the compression (verify the section numbers).
- **Check case:** default model, open stand-off "no clamping" (K = 2), z = 2″, default neutral-axis model.
  - Combination 1.2D+1.6L: P = −120, M_y = 240. Anchors at x = ±6, y = ±6, Σx² = 4(36) = 144.
  - Anchor at x = +6: T = −120/4 − 240(6)/144 = −30 − 10 = **−40 kip**, so C_u = 40 kip.
  - φP_n = 19.26 kip (S2: A_se 0.606, r 0.2094, KL/r 19.10, F_cr 35.32 ksi).
  - Before: C_u = 0, DCR = **0.00 (PASS)**. After: C_u = 40.00 kip, DCR = 40.00/19.26 = **2.08 (FAIL)**.
  - The same result is obtained for the clamped type. Grouted and flush stand-offs are unaffected, because the check returns null for them, as before.
- **Conservatism:** more conservative.

### S12. Hairpins: warn when fewer legs are effective than claimed (N4 / BP-O8)   [display only — Condition A rule unchanged]
- **Where:** `buildSummary`, after the substitution-status loop (anchor text `/* hairpins: fewer legs effective than claimed (BP-O8 / N4).`).
- **Before:** (no Summary warning. The Shear Rebar tab already had the `ineffCauseBanner` detail.)
- **After:** when shear rebar is present and `shearRebarIntercept(CC).nEff < nLegsTotal`, the Summary shows a warning box (which also prints).
  - Text: "Shear hairpins: only n_eff of N claimed legs are effective (§17.5.2.1.2 …). φV_r counts the effective legs only."
  - It then adds either "Condition A (φ = 0.75 …) is still applied … because at least one leg is effective — confirm the detail is acceptable with the reduced number of legs", or, when n_eff = 0, "No leg is effective, so shear breakout uses Condition B (φ = 0.70)".
- **Check:**
  - Default model with hairpins on: "only 4 of 8" (Condition A).
  - The same with `extBehind` = 2: "only 0 of 8" (Condition B).
  - Group hairpin, 2 of 2 effective: no warning.
- **Governing provision:** ACI 318-19 §17.5.2.1.2; Table 17.5.3. No result changes.

### S13. N_b for headed anchors with 11 ≤ h_ef ≤ 25 in: the 16-form whenever it applies (consistency with Concrete Anchor.html #134)   [calc change] [MORE conservative]
- **Where:** `tensionBreakoutGroup` (anchor text `const headed=(A.head!=="plainrod");`) and the Step 1 text. The pryout Step 2 text now shows the 16-form when it is used (before, it printed the 24-form equation next to the 16-form value).
- **Before:**
  ```js
  /* Nb: kc=24 cast-in; alt 16 form for 11<=hef<=25 — use larger (§17.6.2.2.3) */
  let NbAlt=0, useAlt=false;
  if(hef>=11 && hef<=25){ NbAlt=16*lam*Math.sqrt(fc*1000)/1000*Math.pow(hef,5/3); if(NbAlt>Nb1)useAlt=true; }
  const Nb=Math.max(Nb1,NbAlt);
  ```
- **After:**
  ```js
  let NbAlt=0, useAlt=false;
  const headed=(A.head!=="plainrod");
  if(headed && hef>=11 && hef<=25){ NbAlt=16*lam*Math.sqrt(fc*1000)/1000*Math.pow(hef,5/3); useAlt=true; }
  const Nb=useAlt? NbAlt : Nb1;
  ```
  - "Headed" means every head type except the plain rod: hex / heavy hex / square heads, headed studs, and the plate washer. A plain rod has no head, so §17.6.2.2.3 does not apply and it keeps the 24-form.
  - h_ef is the value used in the breakout equations (reduced per §17.6.2.1.2 where that applies), as before.
- **Problem:** max(24-form, 16-form) reads §17.6.2.2.3 as an optional alternative. If ACI 318-19 makes the 16-form mandatory in that range, the max is unconservative for 11 ≤ h_ef < 11.39 in, where the 16-form is smaller. Using the 16-form throughout the range satisfies both readings. The max also wrongly applied the headed-anchor equation to plain rods.
- **Governing provision:** ACI 318-19 §17.6.2.2.1 (Eq. 17.6.2.2.1, k_c = 24) and §17.6.2.2.3 (cast-in headed studs and headed bolts, 11 ≤ h_ef ≤ 25 in: N_b = 16λ_a√f'c h_ef^(5/3)).
- **Check cases** (f'c = 4000 psi, √f'c = 63.246, pedestal 80×80×40 so h_ef is not reduced):
  - **Headed, h_ef = 11.2:**
    - 24-form = 24(63.246)(11.2^1.5 = 37.48)/1000 = 56.89 kip.
    - 16-form = 16(63.246)(11.2^(5/3) = 56.06)/1000 = 56.73 kip.
    - Before: N_b = 56.89 (max). After: N_b = **56.73** (−0.28%).
    - φN_cbg (0.9D+1.0W): 73.35 → **73.15 kip**. Breakout (T) DCR 0.1139 → **0.1143**. Pryout DCR 0.1101 → **0.1104**.
  - **Headed, h_ef = 18:** 16-form 125.10 > 24-form 115.92, so N_b = 125.10 in both builds (no change).
  - **Plain rod, h_ef = 18:**
    - Before: N_b = 125.10 (16-form). After: N_b = **115.92** (24-form, −7.3%).
    - φN_cbg 130.82 → **121.21 kip**. Pryout φV_cpg 261.64 → **242.43 kip**, DCR 0.0617 → **0.0666**.
  - Crossover: 24h^1.5 = 16h^(5/3) at h = 1.5^6 = 11.39 in. For headed anchors, results change only for 11 ≤ h_ef < 11.39 in (≤ 0.7%).
- **Conservatism:** more conservative or equal.
- **Other copies:** Concrete Anchor.html has its own N_b code, already changed the same way in #134 (its L-bolt keeps the 24-form, like the plain rod here). Not touched in this PR.

### S14. Generator dialog note: bold text instead of literal `<b>` tags   [display only]
- **Where:** `openComboGenerator`, anchor text `/* innerHTML: el() sets textContent`.
- **Before:** `box.appendChild(el("div","note", "Enter SERVICE … <b>P positive = tension/uplift</b> …"));`. `el()` sets `textContent`, so the tags showed literally.
- **After:** `{ const nt=el("div","note"); nt.innerHTML= "Enter SERVICE … <b>P positive = tension/uplift</b> …"; box.appendChild(nt); }`. The text is a static string with no user input.
- **Check:** the note renders with one `<b>` element, and the screenshot was checked. The other `el("div","note", …)` calls in the file contain no tags.

### Status of the earlier open items
- N3: resolved by S11.
- N4 (BP-O8): warning added (S12). The rule itself is unchanged, as instructed.
- Still open: N1, N2, N5 (BP-O9) and BP-A1.

### How verified
- `node --check` on all 4 inline scripts: 0 failures.
- Headless Chromium, origin/main (3da718f) vs branch, 18 model scenarios plus 7 generator scenarios, with the same harness as #132. Four scenarios were added: headed h_ef 11.2, headed h_ef 18, plain rod h_ef 18, and an open stand-off with the elastic model. A Summary-warning comparison was also added.
  - Every result difference is explained by S11 (open and clamped stand-off) or S13 (h_ef 11.2, plain rod 18).
  - Text-only differences come from S11 / S13 labels, the S12 warning, and S2's `A_{se}` label.
  - The default model and every `VALIDATION_CASES` target are identical. The autosaved JSON is identical in every scenario. The generator lists are identical.
- No console errors from the page in either build, apart from the harness-only 3-D `setTimeout` error noted in #132.
- Screenshots checked: the Summary hairpin warning, the open stand-off rod-compression section (C_u 40.00, DCR 2.08 FAILS), and the generator note in bold.

## 2026-10-16 — PR: claude/bpad-profis-export (Export to Hilti PROFIS Engineering (.pe); PR #249: https://github.com/mlococo88/All-Structural/pull/249)

Engineer request 2026-10-16. A new export only: **no input, result, report or saved-data change** (verified below).

### X1. "Export to Hilti PROFIS (.pe)"   [new feature] [no result change]
- **Where:**
  - Header button, after `<button id="btnImportProfis">Import PROFIS PDF</button>`:
    ```html
    <button id="btnExportProfis" title="Write this design as a Hilti PROFIS Engineering file (.pe), with a summary of what to check in PROFIS">Export to Hilti PROFIS (.pe)</button>
    ```
  - Wiring in `init`, after `{ const b=document.getElementById("btnImportProfis"); if(b) b.addEventListener("click",openProfisImport); }`:
    ```js
    { const b=document.getElementById("btnExportProfis"); if(b) b.addEventListener("click",openProfisExport); }
    ```
  - New section `EXPORT TO HILTI PROFIS ENGINEERING (.pe)` inserted just before the `USER MANUAL & TECHNICAL GUIDE` comment block (after `openProfisImport`). It contains: `PROFIS_PE_NS`, `PROFIS_PE_XSI`, `PROFIS_PE_U` (unit factors), `PROFIS_PE_IDS` (catalog ID table), `PROFIS_PE_TEMPLATE` (the engineer's PROFIS file, verbatim, in a `String.raw` template literal), `profisNewGuid`, `profisNum`, `profisFastenerFor`, `profisProfileCandidates`, `profisDiaLabel`, `profisBuildPe(opts)` (builder) and `openProfisExport()` (dialog). To re-apply by hand, copy the whole section from this PR's commit; the template is `tests/projects/bpad/profis-example.pe` unchanged.
  - Manual §1.5: new sub-heading `Export to PROFIS (.pe)` after the note `Nothing is applied until you confirm. Anchor edge distances are imported as explicit overrides`.
- **How it works:** the template is parsed with `DOMParser`, values are replaced in place (`kid()` walks direct children by local name; `setT()` removes `i:nil` and sets the text), lists (anchor points, plate points, profile points, load combinations) are rebuilt by cloning the template's own entity, and the document is serialised with `XMLSerializer` and downloaded with a Blob (works from `file://`). `profisBuildPe` reads `S`, `anchorCoords()`, `anchorGeom()`, `colDims()`, `standoffParams()` and `governingComboIndex()`; it refreshes the cache `CC=computeAll()` with the same state (identical values) and writes nothing to `S` or storage.
- **Mapping and units** (PROFIS stores SI whatever its display units; the example confirms this: 10 kip = 44482.216 N, 10 ft-kip = 13558179.48 N·mm, 12 in = 304.8 mm):

  | PROFIS field | from | factor |
  |---|---|---|
  | AnchorPlate LengthA / LengthB / Thickness | plate B (x) / N (y) / t | × 25.4 mm/in |
  | AnchorLayout AnchorLayoutPoints X, Y (+ CalculatedData copy) | `anchorCoords()` (plate centre) | × 25.4 |
  | CalculatedData AnchorPlatePoints | ±B/2, ±N/2 | × 25.4 |
  | Anchor CustomEmbedmentDepth, CalculatedData EmbedmentDepth | h_ef | × 25.4 |
  | BaseMaterial Thickness | pedestal H | × 25.4 |
  | BaseMaterial EdgeXPositive / XNegative / YPositive / YNegative | `anchorGeom()` ca_x_pos / ca_x_neg / ca_y_pos / ca_y_neg (from the nearest anchor centre, as the template's `MeasureBaseMaterialEdgeFrom NearestAnchorCenter`) | × 25.4 |
  | BaseMaterial ConcreteGradeType Custom + CustomCompressiveStrength | f'c | × 6.894757293168361 MPa/ksi |
  | BaseMaterial ConcreteCharacteristic | cracked | Cracked / Uncracked |
  | Loads LoadCombinationEntity ForceZ / ForceX / ForceY | P / Vx / Vy | × 4448.2216152605 N/kip |
  | Loads LoadCombinationEntity MomentX / MomentY | Mx / My (kip-in) | × 112984.829027617 N·mm per kip-in |
  | MomentZ | — (no torsion input) | 0 |
  | Comment | combination name | — |
  | ActiveLoadCombinationId, Options ReportLoadCombination, top-level Loads Force*/Moment* | the governing combination (`governingComboIndex()`) | — |
  | ProjectName / DesignName | title block name (and number) | DesignName ends "(from Base Plate & Anchor Designer - verify in PROFIS)" |
  | Options ReportNotes | the check list shown in the dialog | — |
  | BaseMaterial SupplementaryReinforcement Height | Thickness − 60 mm (the template's relation; the reinforcement is inactive) | — |

  PROFIS's own kip factor in the example is 4448.221617233 N (4e-10 relative to the exact 4448.2216152605); the exact value is used.
- **Sign convention (assumed, flagged in the dialog and the file):** ForceZ = P (+ tension), ForceX = Vx, ForceY = Vy, MomentX = Mx, MomentY = My. Reasoning: this tool stores P tension-positive and the PROFIS PDF importer maps PROFIS N straight to P (PROFIS N + = tension); the engine header records that this tool's Mx/My (right-hand rule about the named axis: +Mx lifts +y, +My lifts −x) reproduce PROFIS anchor forces (Ramp Canopy report); Vx/Vy and the axes x = plate B, y = plate N are the importer's mapping (lx → B, anchor x → x). The example's Combo 2 (ForceZ −10 kip with moments) is consistent with compression being negative. Not yet confirmed by a PROFIS test file.
- **Catalog IDs (`PROFIS_PE_IDS`)** — only IDs seen in real files:
  - FastenerId **1829** = ½ in Heavy Hex Head ASTM F1554 Gr. 36, cast-in, `ACI31819_CIP` (engineer's file). Matches this tool's head `hvyhexhead` ("Heavy hex head bolt"), grade `f1554_36`, d = 0.5 only.
  - FastenerId **9952** = HIT-HY 200 V3 + HAS-V-36 (ASTM F1554 Gr.36), ½ in, `CSA_A233_19_Chem`, from the base file of github.com/rpakishore/Hilti-Profis (MPL-2.0; Canada region, CSA A23.3-19, ProjectDesignVersion 8100). Post-installed adhesive: never matched (this tool is cast-in only); marked "seen in a CSA/Canada file — confirm it is valid under the US/ACI region before relying on it". Only the ID facts were used, no code.
  - Profile **28 / 2958** = HSS4X4X.25 (matched from this tool's `HSS4X4`; wall thickness assumed, flagged).
  - AnchorLayoutId **8** with point Ids 2, 3, 5, 6 = the 2 × 2 grid.
  - Not identified (always "select in PROFIS"): plate SteelTypeId 40, profile SteelTypeId 46, ConcreteGradeId 65 (all three also appear in the CSA base file, so they look like defaults).
  - **Adding an ID:** copy it from a PROFIS .pe into the matching list of `PROFIS_PE_IDS` (the comment above the table names the fields) with its source; nothing else changes.
- **Not exported** (template value kept, listed in the dialog when it applies): stand-off / grout type, edge reinforcement, anchor reinforcement (kept Condition B), seismic options, plate and column steel grades, user f_uta, forced reduced h_ef. Lightweight concrete is always false (this tool is normalweight only).
- **Check case (reproduction of the engineer's file, `tests/bpad-profis.mjs`):** plate 12 × 12 × ½ in, HSS4X4 (→ HSS4X4X.25), 2 × 2 ½ in heavy hex head F1554 Gr. 36, h_ef 10 in, edx 1 / edy 2 in (anchors ±5, ±4 in), pedestal 28 × 26 in (edges 9 in), H 420 in, f'c 4 ksi, cracked; combinations "Combination 1" (Vx 10 kip) and "Combo 2" (P −10, Vx 10, Vy 2 kip, Mx 60, My 120 kip-in).
  - Hand: 12 × 25.4 = 304.8 mm; ½ × 25.4 = 12.7; 10 × 25.4 = 254; 5 × 25.4 = 127, 4 × 25.4 = 101.6; 9 × 25.4 = 228.6; 420 × 25.4 = 10668; P −10 × 4448.2216 = −44482.216 N; Vy 2 → 8896.443 N; Mx 60 kip-in × 112984.829 = 6779089.7 N·mm (= 5 ft-kip); My 120 → 13558179.5 N·mm; f'c 4 × 6.894757 = 27.579 MPa.
  - Field-by-field against the example (542 leaf fields): all match within 1e-9 relative except the 8 expected ones: ProjectName, DesignName, ReportNotes (title block / notes); ConcreteGradeType Custom vs Predefined and CustomCompressiveStrength 27.579 vs 25 (f'c written as a custom strength; with the "Template grade" option these two match); MomentZ of Combo 2 and the top-level MomentZ 0 vs 10 ft-kip (no torsion in this tool); Description of Combination 1 nil vs empty. The governing combination is Combo 2, as the example's active one.
- **How verified:** `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` (all scripts pass); `node tests/bpad-profis.mjs` (headless Chromium, offline):
  1. origin/main vs branch: `computeAll()` (every field), `governingComboIndex()`, every combination's `comboCapacities`, `VALIDATION` and the full print-report text identical on the default project and on all `VALIDATION_CASES` (msa3a, struct2v1, struct2v2); no console errors.
  2. reproduction as above; output well-formed XML, root `ProjectDesignConcreteEntity`, namespace `http://schemas.agito.si/PROFIS3`; `S` unchanged by the export.
  3. a design with unknown items (¾ in hex head F1554 Gr. 55, 3 × 2 anchors, W12X65, A572 Gr. 50 plate offset 1 in, uncracked, edge stirrups, tension reinforcement, grouted stand-off, seismic on): every item listed as "select in PROFIS" or "check"; 6 anchor points and all combinations written.
  4. the dialog's Download button writes a well-formed `Untitled.pe`; screenshot of the dialog checked.
- **Saved data:** none changed. No new storage keys.
- **Other copies:** none.
- **Open items:**
  - BP-X1: load sign convention and the plate LengthA/LengthB orientation are unconfirmed. Confirm by opening an exported file in PROFIS (ENGINEER_CHECKS A10). A PROFIS file with a non-square plate and one combination per load component (+N, +Vx, +Vy, +Mx, +My, +Mz alone) saved from PROFIS would settle both.
  - BP-X2: enum values not seen in a file: ConcreteGradeType `Custom`, ConcreteCharacteristic `Uncracked`. If PROFIS refuses the file, use "Template grade". A PROFIS file with a custom f'c and one with uncracked concrete would confirm them.
  - BP-X3: catalog IDs still needed (one PROFIS file each fills them): other cast-in anchors (⅝–2½ in, hex / heavy hex / square heads, F1554 Gr. 55 and 105, A449, A354 …), HSS of other sizes and walls, W shapes, round HSS, plate steels (A36, A572 Gr. 50 …), column steel, predefined concrete grades (2500–8000 psi), anchor layouts other than 2 × 2 (e.g. 2 × 3, 3 × 3, 4 × 2), the stand-off types (without clamping / with clamping / grouted), edge and anchor reinforcement settings, and a column offset on the plate.
  - BP-X4 (found, not changed): the PROFIS **PDF import** maps "Heavy Hex Head …" (any text matching `hex\s*head`) to head `heavyhex`, which this tool calls "Hex head bolt" (A_brg for ½ in: 0.291 vs heavy hex 0.467 in²). An imported heavy-hex design is therefore checked with the smaller standard-hex bearing area (conservative for pullout and side-face blowout) and will not match FastenerId 1829 on export. Decision needed before changing the importer (§4).

## 2026-10-16 — BP-X4: PROFIS PDF import maps "Heavy Hex Head" to the heavy hex head bolt (§4, Tier 2)
- **Engineer decision:** 2026-10-16, "map to heavy hex".
- **Function / anchor:** PROFIS PDF import, anchor line parser, comment `/* head type */`.
- **Before:**
  ```js
  if(/hex\s*head/i.test(txtv)){ st.head="heavyhex"; add("head","Head type","Heavy hex head",txtv,"high"); }
  ```
  Every "… Hex Head …" anchor, including "Heavy Hex Head", became the tool's `heavyhex` key. That key is the **standard** hex head bolt (A_brg table "hex"), even though the label said "Heavy hex head".
- **After:**
  ```js
  if(/heavy\s*hex\s*head/i.test(txtv)){ st.head="hvyhexhead"; add("head","Head type","Heavy hex head",txtv,"high"); }
  else if(/hex\s*head/i.test(txtv)){ st.head="heavyhex"; add("head","Head type","Hex head",txtv,"high"); }
  ```
- **Provision:** ACI 318-19 §17.6.3.2.2(a), N_p = 8 A_brg f′c. A_brg comes from the tool's existing bolt-head table (PROFIS Design Guide values); no table value changed.
- **Check case:** ½ in anchor, f′c = 4 ksi.
  - Before: imported as hex head, A_brg = 0.291 in², N_p = 8(0.291)(4) = 9.31 kip.
  - After: imported as heavy hex head, A_brg = 0.467 in², N_p = 8(0.467)(4) = 14.94 kip.
  - Side-face blowout, which uses √A_brg, rises in the same way.
  - Only designs **imported from a PROFIS PDF that names "Heavy Hex Head"** change; designs entered by hand are unaffected. Such an import now also exports with FastenerId 1829.
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - The regex was checked on "Heavy Hex Head … 1/2" → heavy hex, "Hex Head … 3/4" → hex, and "HEAVY HEX HEAD 1" → heavy hex.
  - `node tests/bpad-profis.mjs` passes.

## 2026-10-16 — BP-X5: PROFIS export writes concrete edges from the plate centre (Tier 2, export only)
- **Reported by the engineer:** the exported design (18 × 18 in plate, 2 × 2 anchors at 12 in, c_a = 9 in, 30 × 30 in pedestal) opened in PROFIS with the concrete flush with the plate.
- **Cause:** PROFIS stores `BaseMaterial/EdgeXPositive … EdgeYNegative` as the distance from the plate (anchor-layout) origin to each concrete edge. `MeasureBaseMaterialEdgeFrom = NearestAnchorCenter` only changes how PROFIS displays the edges. The export wrote c_a (9 in from the anchors), which PROFIS took as 9 in from the plate centre, i.e. the plate edge. Two checks support this reading. The engineer's example file (12 × 12 plate, anchors at ±5/±4 in, 228.6 mm edges) is an 18 × 18 in block. The public sample file in rpakishore/Hilti-Profis writes 10000 mm for "far" edges.
- **Function / anchor:** `profisBuildPe`, comment `/* BP-X5 (2026-10-16)`.
- **Before:**
  ```js
  fill(bm,{EdgeXPositive:mm(g.ca_x_pos), EdgeXNegative:mm(g.ca_x_neg), EdgeYPositive:mm(g.ca_y_pos), EdgeYNegative:mm(g.ca_y_neg)});
  ```
- **After:**
  ```js
  const eg=[g.ca_x_pos+g.xmax, g.ca_x_neg-g.xmin, g.ca_y_pos+g.ymax, g.ca_y_neg-g.ymin];
  fill(bm,{EdgeXPositive:mm(eg[0]), EdgeXNegative:mm(eg[1]), EdgeYPositive:mm(eg[2]), EdgeYNegative:mm(eg[3])});
  ```
  The export-dialog row now lists the edges from the plate centre and also shows c_a.
- **Provision:** none. No calculation in the tool changed; this is only the export file mapping.
- **Check case:** the engineer's design. The anchors are at ±6 in, c_a = 9 in, and the pedestal is 30 in.
  - Before: Edge* = 9 in = 228.6 mm, so the concrete ends at the 18 in plate edge.
  - After: Edge* = 9 + 6 = 15 in = 381.0 mm, giving a 30 × 30 in pedestal with 9 in from each anchor.
  - With a pedestal offset or c_a overrides, the edge is still c_a + the outer anchor offset.
- **Test change:** the reproduction design in `tests/bpad-profis.mjs` is now an 18 × 18 in pedestal instead of 28 × 26, matching the corrected reading of the example.
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - `node tests/bpad-profis.mjs` passes: results are identical to main, and the example is reproduced with only the expected differences.
  - A headless export of the engineer's design writes 381 mm on all four edges.

## 2026-10-16 — BP-X6: PROFIS export, catalog items learned from the engineer's re-saved files (Tier 2, export only)
- **Source:** four PROFIS re-saves of an exported design, `Drafts_Untitled*.pe` in Structural_References, plus the engineer's answers on 2026-10-16.
- **Learned:**
  - ConcreteGradeId 67 = 4000 psi (confirmed by the engineer).
  - ConcreteGradeType "Custom" is accepted: PROFIS opened and re-saved such files.
  - Stand-off with grouting = `StandoffType WithGrouting` with `StandoffRestraintLevel 2`. The engineer set this in PROFIS; the meaning of the restraint level is not identified.
  - Concrete edges 381 mm were kept unchanged by PROFIS.
- **Not yet identified (engineer to look up in PROFIS):**
  - FastenerId 1901, the anchor picked in file (2), with "Untorqued" and nut and washer set.
  - Profile family 24 / size 920, the column picked in file (3), probably W12X65.
  - EdgeReinforcementId 6, which goes with Condition A and anchor reinforcement on.
- **Function / anchor:** `PROFIS_PE_IDS.concreteGrades`; `profisBuildPe` f′c verify text; stand-off block, comment `/* BP-X6 (2026-10-16)`.
- **Before:**
  ```js
  concreteGrades:[],
  ...
  if(so.hasStandoff){ row("Stand-off",…,"StandoffType None (template)","select"); verify.push("Select in PROFIS after opening: stand-off …"); }
  ```
- **After:**
  ```js
  concreteGrades:[ { id:67, fc:4, … confirmed:true } ],
  ...
  if(so.hasStandoff && so.type==="grout"){ StandoffType "WithGrouting", StandoffDistance = mm(gap), StandoffRestraintLevel 2, status "check" }
  else if(so.hasStandoff){ …unchanged… }
  ```
  - f′c of exactly 4 ksi is now written as Predefined grade 67; other strengths are still written as Custom.
  - A flush plate on a grout pad (stand-off type "none") is unchanged: it is still written as no stand-off, with a note.
- **Provision:** none. No calculation in the tool changed; this is only the export file mapping.
- **Check case:**
  - f′c 4 ksi. Before: Custom 27.579 MPa. After: Predefined grade 67.
  - Grouted stand-off with a 1.0 in gap. Before: None / 30 mm / 0. After: WithGrouting / 25.4 mm / 2.
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - `node tests/bpad-profis.mjs` passes. The expected diff for the example is now ConcreteGradeId 65 → 67.

## 2026-10-16 — BP-X7: PROFIS export, mappings confirmed by the engineer's PROFIS files and reports (Tier 2, export only)
- **Source:** the private repo `mlococo88/Hilti_Profis_References`, files `1–4.pe` with their PROFIS 3.1.36 reports `1–4.pdf`. The files stay in that private repo and are not copied here.
- **Confirmed:**
  - **Load signs.** This tool's anchor tensions (`naAnchorForces`) match the reports for the same inputs:
    - Report 3, combination 1 (N 10, Vx 10, Vy 10, Mx 1, My 1 ft-kip): PROFIS 2.501 / 1.004 / 3.998 / 2.501 kip; tool 2.501 / 1.004 / 3.998 / 2.501 kip.
    - Report 4, combination 2: PROFIS 2.336 / 0 / 4.928 / 2.336 kip; tool 2.335 / 0 / 4.931 / 2.335 kip.
    - Report 1, combination 2: PROFIS 2.352 / 0 / 5.735 / 2.352 kip; tool 2.351 / 0 / 5.740 / 2.351 kip.
    - So ForceZ = P (+ tension), MomentX = Mx and MomentY = My are confirmed. Anchor numbering is −x−y, +x−y, −x+y, +x+y.
  - **Concrete edges are measured from the plate centre (BP-X5).** Report 1 has edges of 355.6 mm with anchors at ±4 in and prints c_a,min = 10.000 in.
  - **FastenerId 1901** = ¾ in Heavy Hex Head ASTM F1554 Gr. 105 (Diameter 19.05 mm, HoleSize 20.6375 mm).
  - **Profile family 24** = W shape (AISC); size 911 = W10X15. W10X15 is not in this tool's library, so this entry is recorded but never matched yet.
  - **W orientation.** PROFIS draws a W at Angle 0 with its depth along X (W10X15 layout points ±126.873 mm in x). This tool has the depth along y.
  - **EdgeReinforcementId 6** = "> No. 4 bar with stirrups" (ψ_c,V 1.400 in the report).
  - **Grouted stand-off.** `StandoffRestraintLevel 2` is printed as "restraint level (anchor plate): 2.00", and `StandoffDistance` is e_b.
  - **ConcreteGradeId 67** = "4000", f′c 4,000 psi.
- **Function / anchors:** `PROFIS_PE_IDS.fasteners` and `.profiles`; `profisBuildPe`, at comments `BP-X7 (2026-10-16)` (W orientation, edge reinforcement, stand-off, load signs); and the export-dialog sign-mapping text.
- **Before:**
  - FastenerId 1901 and W10X15 were not in the table.
  - Edge reinforcement "bar with stirrups" was not exported (verify note).
  - The grouted stand-off row was "check", with a note that the restraint level was not identified.
  - The load-sign mapping was listed as an assumption in the verify list.
  - The dialog said "Sign mapping (assumed)".
- **After:**
  - The 1901 and W10X15 entries are added.
  - Stirrups → `EdgeReinforcementId 6` (ok).
  - The grouted stand-off row is "ok".
  - Load signs are a confirmed "ok" row.
  - The dialog says "confirmed against PROFIS reports".
  - A W-shape column adds a verify note to rotate the profile 90° in PROFIS. Angle stays 0, because its unit has not been seen.
- **Provision:** none. No calculation in the tool changed; this is only the export file mapping. ψ_c,V = 1.4 for No. 4 bar with stirrups is ACI 318-19 §17.7.2.5.1, unchanged.
- **Check case:** export a design matching report 1 and compare with `1.pe`:
  - 12 × 12 × 0.5 in plate; ¾ in heavy hex F1554 Gr. 105; h_ef 8 in; anchors ±4 in; 28 × 28 in concrete, h 420 in; f′c 4 ksi; stirrups; grouted stand-off.
  - Every input field matches except these, all expected:
    - StandoffDistance (e_b) comes from this tool's grout thickness.
    - ReinforcementConditionTension: A in PROFIS; this tool's Condition A is not mapped.
    - SupplementaryReinforcement EdgeOffsetLeft/Right: PROFIS recomputes them as edge − 130 / edge − 190 mm.
    - MomentZ: this tool has no torsion.
    - The active combination.
    - Rounding at 1e-9.
- **Still open:**
  - Plate LengthA/LengthB orientation: all four plates are square.
  - Profile size 920.
  - Edge reinforcement IDs for "none" (the template's 4) and "edge bar".
  - Condition A / anchor reinforcement mapping.
  - Plate and column steel IDs: the reports do not print the plate steel.
  - Stand-off types other than grouted.
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - `node tests/bpad-profis.mjs` passes. The unknown-items case now uses an edge bar, which is still unmapped, and expects the W orientation note.

## 2026-10-16 — BP-X8: PROFIS export, plate orientation, edge reinforcement and clamped stand-offs from examples 5–10 (Tier 2, export only)
- **Source:** `mlococo88/Hilti_Profis_References`, files `5–10.pe` with their reports. Each example changes one setting from the one before.
- **Confirmed:**
  - **Example 5, plate orientation:** LengthB 355.6 → 406.4 mm is printed as "lx x ly = 14.000 x 16.000 in". So LengthA = l_x = B and LengthB = l_y = N, as the export already writes.
  - **Examples 6/7, edge reinforcement IDs:**
    - 4 = "none or < No. 4 bar";
    - 5 = "> No. 4 bar";
    - 6 = "> No. 4 bar with stirrups" (BP-X7).
  - **Example 8:** `IsAnchorReinforcementTension/Shear` are separate flags; "anchor reinforcement: shear" means tension false, shear true.
  - **Example 9, stand-off without clamping:** `StandoffType WithoutClamping` is printed as "without clamping (anchor); restraint level (anchor plate): 1.00; eb = 1.181 in" (StandoffDistance 30 mm). PROFIS also set `StandoffNutAndWasherHeight` 23.8125 mm (15/16 in) for the ¾ in anchor.
  - **Example 10, stand-off with clamping:** `StandoffType WithClamping` with restraint level 2 is printed as "with clamping (anchor); restraint level 2.00; eb = 2.181 in" (StandoffDistance 55.3974 mm). So StandoffDistance = e_b.
- **Function / anchors:** `profisBuildPe`, at comments `BP-X8 (2026-10-16)` (plate, edge reinforcement, stand-off).
- **Before:**
  - Non-square plates added a verify note that the orientation was unconfirmed.
  - Edge reinforcement: only "stirrups" was mapped (ID 6); "edge bar" gave a verify note; "none" kept the template ID 4 implicitly.
  - Stand-off without / with clamping wrote StandoffType None, with a "select in PROFIS" note.
- **After:**
  - The plate orientation note is removed.
  - Edge reinforcement: none → 4, bar → 5, stirrups → 6 (all "ok").
  - Stand-off without clamping → `WithoutClamping`, StandoffDistance = clear gap, restraint level 1.
  - Stand-off with clamping → `WithClamping`, StandoffDistance = clear gap, restraint level 2.
  - Both clamping types add a verify note: the nut and washer height is written as 0.
  - These restraint levels equal this tool's α_M (1.0 and 2.0) for the same types.
- **Provision:** none. No calculation in the tool changed; this is only the export file mapping.
- **Check case:** designs matching examples 7, 9 and 10 were exported with a 14 × 16 × 1.25 in plate; anchors ±4 in by ±4 in; 28 × 28 × 30 in concrete; f′c 4 ksi.
  - LengthA/B, Edge*, EdgeReinforcementId, StandoffType, StandoffDistance and StandoffRestraintLevel all match the PROFIS files.
  - The exceptions are StandoffNutAndWasherHeight (0 vs 23.8125 mm, noted in the verify list) and the leftover restraint level when there is no stand-off.
- **Still open:**
  - W12X65 size ID (920?) and other shapes.
  - Plate and column steel IDs.
  - W rotation angle field.
  - Condition A (supplementary reinforcement) and anchor-reinforcement mapping: needs an engineer decision on how this tool's tension/shear rebar maps to PROFIS "supplementary" vs "anchor" reinforcement.
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - `node tests/bpad-profis.mjs` passes. The unknown-items case no longer expects edge reinforcement and plate orientation notes, since both are mapped.

## 2026-10-16 — BP-X9: PROFIS export writes tension/shear reinforcement as this tool uses it (Tier 2, export only)
- **Engineer decision:** 2026-10-16, option (d): write the reinforcement as this tool uses it.
- **Function / anchor:** `profisBuildPe`, comment `/* BP-X9 (2026-10-16, engineer decision (d))`. It replaces the "Anchor reinforcement … is not exported" verify note.
- **Mapping:** done separately for tension (`S.tRebar`) and shear (`S.vRebar`); PROFIS stores them as separate flags (example 8).

  | This tool | PROFIS file | Seen in |
  |---|---|---|
  | §17.5.2.1 substitution justified (`substitutionJustified(CC)`) | IsAnchorReinforcement[Tension/Shear] true, ReinforcementCondition A | example 4 |
  | Not justified, but `conditionA(kind, CC)` true (a leg crosses the surface) | Condition A, anchor reinforcement off | example 1 |
  | Present, but no leg crosses the surface | Condition B, anchor reinforcement off, plus a note | — |
  | None | Condition B, anchor reinforcement off | template |

  `IsAnchorReinforcement` = tension OR shear. A verify note says PROFIS does not design the bars.
- **Before:**
  ```js
  if((S.tRebar&&S.tRebar.present)||(S.vRebar&&S.vRebar.present))
    verify.push("Anchor reinforcement (…) is not exported: the file keeps \"no anchor reinforcement\", Condition B. Set it in PROFIS.");
  ```
- **After:** the mapping above, two "Reinforcement — tension/shear" rows, and the notes.
- **Provision:** ACI 318-19 §17.5.2.1 (anchor reinforcement in lieu of breakout) and Table 17.5.3 (Condition A/B). This tool's checks are unchanged; this is only the export file mapping.
- **Check cases (default design):**
  - Tension and shear rebar at their defaults: the tension legs do not cross the cone, and the shear hairpins cross it but are not justified. Written: tension B, shear A, no anchor reinforcement.
  - With `substitutionJustified` stubbed to tension justified, shear not: IsAnchorReinforcement true, Tension true, Shear false, conditions A / A.
  - No rebar: B / B, all flags false (unchanged).
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - `node tests/bpad-profis.mjs` passes. The unknown-items case expects the new reinforcement note.

## 2026-10-16 — BP-X10: PROFIS export, FastenerId 1841 (1 in Heavy Hex Head F1554 Gr. 36) and a standard-hex note (Tier 2, export only)
- **Source:** `Hilti_Profis_References`, files `11.pe` / `11.pdf` / the app report, and `12.pe` / `12.pdf`.
  - Example 11 is the engineer's export of the default design. PROFIS used the template ½ in anchor, because the design's 1 in "Hex head bolt" had no catalog ID.
  - Example 12 is the same file with 1 in Heavy Hex Head F1554 Gr. 36 selected: `FastenerId 1841` (Diameter 25.4 mm, HoleSize 26.9875 mm).
- **Example 11 explained:** PROFIS's anchor tensions (0.966 / 0 / 1.761 / 0.102 kip, combination 0.9D+1.0W) match this tool run with a ½ in heavy hex (0.970 / 0 / 1.769 / 0.102). The difference was only the anchor.
- **Example 12 vs this tool, default design:**
  - Anchor tensions: PROFIS 1.499 / 0 / 3.813 / 0 kip; tool 1.501 / 0 / 3.827 / 0 kip.
  - φN_sa: PROFIS 26.361 kip; tool 26.36.
  - φN_cbg: PROFIS 20.169 kip; tool 20.16.
  - φV_cbg (y+): PROFIS 14.346 kip; tool 14.35.
  - φV_cpg: PROFIS 86.755 kip; tool 86.75.
  - φN_pn: PROFIS 33.622 kip; tool 26.05 with the standard Hex head, or 33.622 with Heavy hex head.
  - These method differences remain:
    - steel shear: this tool puts the shear on 2 anchors (8.08 kip each), PROFIS on 4 (4.04 kip each);
    - grout: this tool applies the §17.7.1.2.1 0.80 factor for its 1 in grout pad, PROFIS has no stand-off. 13.708 × 0.80 = 10.97 kip, as this tool gives.
- **Function / anchor:** `PROFIS_PE_IDS.fasteners` (new 1841 entry); `profisBuildPe` anchor block, comment `BP-X10 (2026-10-16)`.
- **Before:** a 1 in heavy hex Gr. 36 design wrote the template ½ in anchor (1829), with "select in PROFIS".
- **After:**
  - It writes FastenerId 1841.
  - A design with the standard "Hex head bolt" still writes the template, and adds a note: PROFIS cast-in bolts are Heavy Hex Head, and this tool's hex head has a smaller A_brg.
- **Provision:** none. No calculation in the tool changed; this is only the export file mapping.
- **Check case:** default design, HSS4X4, head set to Heavy hex head bolt. The export is identical to `12.pe` in every input field; only the report-option and empty-vs-nil formatting fields differ.
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - `node tests/bpad-profis.mjs` passes.

## 2026-10-16 — BP-X11: PROFIS export, Heavy Hex Head F1554 Gr. 36 sizes 5/8–1-1/8 in (Tier 2, export only)
- **Source:** the engineer, read from PROFIS on 2026-10-16:
  - 5/8 in = 1832;
  - 3/4 in = 1835;
  - 7/8 in = 1838;
  - 1-1/8 in = 1844.
  - These complete the series with 1/2 in = 1829 and 1 in = 1841 (example 12).
- **Grade:** Gr. 36, confirmed by the engineer on 2026-10-16. Same series as 1829 and 1841, with a step of 3 per 1/8 in.
- **Function / anchor:** `PROFIS_PE_IDS.fasteners`. The four new entries follow the 1841 entry.
- **Before:** these sizes wrote the template 1/2 in anchor (1829), with "select in PROFIS".
- **After:** each size writes its own FastenerId.
  - The CalculatedData HoleSize is d + 1/16 in, as in 1829 (14.2875 mm) and 1841 (26.9875 mm). PROFIS recomputes this field on open.
  - Sizes above 1-1/8 in still write the template, with "select in PROFIS".
- **Provision:** none. No calculation in the tool changed; this is only the export file mapping.
- **Check case:** the default design with a heavy hex head, exported at each diameter:

  | Diameter (in) | 0.5 | 0.625 | 0.75 | 0.875 | 1.0 | 1.125 | 1.25 |
  |---|---|---|---|---|---|---|---|
  | FastenerId | 1829 | 1832 | 1835 | 1838 | 1841 | 1844 | 1829 (template) |

- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - `node tests/bpad-profis.mjs` passes.

## 2026-10-16 — BP-X12: PROFIS export, Heavy Hex Head F1554 Gr. 36 / 55 / 105, all PROFIS sizes (Tier 2, export only)
- **Source:** 18 PROFIS files `Drafts_Untitled (1) (1–18).pe` in `Hilti_Profis_References`. Each file stores FastenerId, FastenerFamilyName and Diameter, so every ID read is self-identifying.
  - Gr. 36: 1/2–1-1/8 in = 1829, 1832, 1835, 1838, (1841 from example 12), 1844.
  - Gr. 55: 1/2–1-1/8 in = 1862, 1865, 1868, 1871, 1874, 1877.
  - Gr. 105: 1/2–1-1/4 in = 1895, 1898, 1901, 1904, 1907, 1910, 1913.
- **Numbering:**
  - PROFIS offers 11 sizes: 1/2, 5/8, 3/4, 7/8, 1, 1-1/8, 1-1/4, 1-3/8, 1-1/2, 1-3/4, 2 in.
  - Each grade is one block, step 3: Gr. 36 = 1829 + 3k, Gr. 55 = 1862 + 3k, Gr. 105 = 1895 + 3k.
  - The block starts are exactly 33 = 11 × 3 apart (1862 − 1829, 1895 − 1862). That fixes the sizes not read: Gr. 36 and Gr. 55 1-1/4–2 in, and Gr. 105 1-3/8–2 in.
- **Function / anchor:** the IIFE after `PROFIS_PE_IDS`, comment `/* BP-X12 (2026-10-16)`, appends the missing entries. The `profisBuildPe` anchor row is "check" for an inferred ID, with a verify note.
- **Before:** only Gr. 36 1/2–1-1/8 in and Gr. 105 3/4 in were mapped.
- **After:**
  - Gr. 36, 55 and 105, 1/2–2 in are mapped (33 IDs).
  - IDs read from a file → "ok".
  - Inferred IDs → "check", plus a note to confirm the anchor name on page 1 of the PROFIS report.
  - 2-1/4 and 2-1/2 in (not offered by PROFIS) still write the template with "select in PROFIS".
- **Provision:** none. No calculation in the tool changed; this is only the export file mapping.
- **Check case:** the default design with a heavy hex head, exported for every diameter and grade:
  - Gr. 36: 1829 … 1844, then 1847i, 1850i, 1853i, 1856i, 1859i.
  - Gr. 55: 1862 … 1877, then 1880i … 1892i.
  - Gr. 105: 1895 … 1913, then 1916i … 1925i.
  - 2.25 and 2.5 in → template.
  - (i = inferred.)
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - `node tests/bpad-profis.mjs` passes.

## 2026-10-16 — BP-D1: default anchor head changed to heavy hex (§4, Tier 2)
- **Engineer request:** 2026-10-16, "Change the app's default head to heavy hex". PROFIS cast-in anchors are Heavy Hex Head (BP-X10–X12).
- **Function / anchor:** `defaultState()`, `anchor.head`; `mergeState()`, comment `BP-D1 migration`.
- **Before:**
  ```js
  head:"heavyhex",      /* heavyhex(hex) | hvyhexhead | ... */
  ```
- **After:**
  ```js
  head:"hvyhexhead",    /* default heavy hex head (engineer 2026-10-16, BP-D1; was "heavyhex" = standard hex) | ... */
  ```
- **Migration (CLAUDE.md §5):** a saved project, autosave or imported JSON whose `anchor` group has no `head` field keeps `"heavyhex"`, the old default. A stored head is always kept. Tested:
  - saved without head → heavyhex;
  - saved sqhead → sqhead;
  - new project → hvyhexhead.
- **Effect:** new projects only.
  - A_brg from the existing table (PROFIS Design Guide values; no table value changed).
  - Pullout: ACI 318-19 §17.6.3.2.2(a), N_p = 8 A_brg f′c.
  - Side-face blowout: §17.6.4.1, which uses √A_brg.
- **Check case:** the default design (1 in F1554 Gr. 36, f′c = 4 ksi, ψ_c,P = 1.0).
  - Before: A_brg = 1.163 in², N_p = 8 × 1.163 × 4 = 37.22 kip, φN_pn = 0.70 × 37.22 = 26.05 kip.
  - After: A_brg = 1.501 in², N_p = 8 × 1.501 × 4 = 48.03 kip, φN_pn = 0.70 × 48.03 = 33.62 kip.
  - The after value equals PROFIS example 12 (33.622 kip).
  - The default design's other results are unchanged.
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - `node tests/bpad-profis.mjs`: the default design differs from main only in the pullout values above, as intended. The three PROFIS validation cases (msa3a, struct2v1, struct2v2) are identical.

## 2026-10-16 — BP-C2: tension breakout A_Nc is the area covered by the tension anchors' 1.5h_ef squares (§4, Tier 2)
- **Engineer decision:** 2026-10-16, "go ahead". Found by comparing this tool with the engineer's PROFIS examples 1–12 (`Hilti_Profis_References`).
- **Function / anchor:** `breakoutExtents()`, comment `BP-C2 (2026-10-16)`; `tensionBreakoutGroup()`, step "Projected areas & modification factors", A_Nc line.
- **Before:** A_Nc = the bounding rectangle of the tension anchors ± 1.5h_ef, clipped by the member edges:
  ```js
  ANc:Math.max(0,(x2-x1))*Math.max(0,(y2-y1))
  ```
- **After:** A_Nc = the union of each tension anchor's 2(1.5h_ef) square, clipped by the edges (exact, by coordinate cells), and never more than the rectangle.
  - The rectangle is still returned as `ANcRect` for the drawing extents.
  - When the two differ, the step shows the rectangle minus the uncovered area.
- **Code:** ACI 318-19 §17.6.2.1 and Fig. R17.6.2.1(b). A_Nc is the projected area of the failure surface of the anchors in tension.
- **Effect:** a full rectangular tension group with s ≤ 3h_ef is unchanged. An L-shaped group (e.g. 3 of 4 anchors in tension) or widely spaced anchors (s > 3h_ef) now get the smaller, correct area. The old value was unconservative.
- **Check case 1 (PROFIS example 1):**
  - Inputs: 2 × 2 anchors at ±4 in; 28 × 28 in member; h_ef = 8 in reduced to h_ef′ = 6.667 in (§17.6.2.1.2), so 1.5h_ef′ = 10 in; anchors 1, 3, 4 in tension, anchor 2 (+4, −4) not.
  - Before: A_Nc = 28 × 28 = 784 in²; φN_cbg = 32.53 kip.
  - After: A_Nc = 784 − (14 − 6)(14 − 6) = 784 − 64 = 720 in².
    - φN_cbg = 0.75 × (720/400) × 0.920 × 0.920 × 1.0 × 1.0 × 1.0 × 26.128 = 29.88 kip.
    - PROFIS: A_Nc = 720 in², φN_cbg = 29.885 kip.
- **Check case 2 (PROFIS example 11):** ½ in anchors at ±6 in; 30 × 30 in member; h_ef′ = 6.0 in, so 1.5h_ef′ = 9 in.
  - Before: A_Nc = 900 in², φN_cbg = 30.72 kip.
  - After: A_Nc = 900 − 12 × 12 = 756 in², φN_cbg = 25.81 kip. PROFIS: 756 in², 25.808 kip.
- **Pryout:** unchanged. It uses all anchors, a full grid.
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - `node tests/bpad-profis.mjs`: the default design and the three built-in PROFIS cases (msa3a, struct2v1, struct2v2) are identical to main.
  - The examples 1–12 comparison (private scratch script) gives φN_cbg within 0.03% of PROFIS for examples 1, 2, 3, 8, 11 and 12.

## 2026-10-16 — BP-C3: stand-off bending (lever arm) uses the highest-shear anchor's own axial force (§4, Tier 2)
- **Engineer decision:** 2026-10-16, "go ahead". Found by comparing with the engineer's PROFIS examples 1, 9 and 10.
- **Function / anchor:** `standoffLeverArm()`, comment `BP-C3 (2026-10-16)`; `levelingNutCheck()`, Step 4 description of N_ua.
- **Before:** N_ua in M_s = M⁰_s(1 − N_ua/φN_sa) was the highest anchor tension in the combination (`combo.Tmax_anchor`), paired with the highest shear.
- **After:** N_ua = |T| of the anchor with the highest shear in that combination, tension or compression. With tied shears, the anchor with the largest |T| is taken, which is conservative. Step 4 names the anchor.
- **Code / method:** ACI 318-19 §17.7.1.2.1 and R17.7.1.2.1 (stand-off shear via bending); the PROFIS lever-arm method, V_s^M = α_M·M_s/L_b.
  - PROFIS report text for the anchor used: example 1, combo 2: N_ua = 0.000 on anchor 2 (shear 4.419 kip), while anchor 3 carried 5.735 kip tension. Example 9: N_ua = −7.000 kip (compression), reduction 0.776.
- **Check case (PROFIS example 1, combo 2):** ¾ in F1554 Gr. 105; M⁰_s = 0.32427 ft-kip = 3.891 kip-in; φN_sa = 31.312 kip; L_b = 1.806 in; α_M = 2.
  - Before (this tool, N_ua = highest tension 5.740 kip): reduction 1 − 5.740/31.312 = 0.817; φV_s^M = 0.65 × 2 × 3.891 × 0.817 / 1.806 = 2.29 kip.
  - After (anchor with the highest shear, N_ua = 0): reduction 1.000; φV_s^M = 0.65 × 2 × 3.891 / 1.806 = 2.80 kip. PROFIS: 2.801 kip.
  - In the headless run, this tool has no torsion input, so all four anchors carry equal shear. The tie rule then picks the largest |T|, and the run gives 2.58 kip for this example (it was 2.45). PROFIS's unique highest-shear anchor comes from its torsion, Mz = 5 ft-kip.
- **Not changed (pending engineer):** the clamped stand-off spalling factor n. PROFIS 3.1.36 (example 10) used n = 0; the built-in PROFIS 3.1.34 cases (CB Plaza Struct 2) match n = 0.5.
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - `node tests/bpad-profis.mjs`: the default design is identical. msa3a, struct2v1 and struct2v2 have identical values; the only difference is the two new reporting fields, `govAnchorN` and `govAnchorV`.

## 2026-10-16 — BP-X13: export note wording for standard hex heads (Tier 0)
- **Function / anchor:** `profisBuildPe` anchor block, the `A.head==="heavyhex"` verify note (BP-X10).
- **Before:** "PROFIS lists cast-in bolts as Heavy Hex Head. …"
- **After:** "This design uses a standard Hex head bolt; only the Heavy Hex Head catalog IDs are known, so pick the Hex Head anchor in PROFIS …"
- **Why:** the built-in PROFIS cases (msa3a, struct2) show that PROFIS offers standard hex heads too (A_brg 1.163 in² for 1 in). The old wording was wrong. Wording only; no result changes.

## 2026-10-16 — BP-C1: open stand-off — elastic bolt-group anchor forces; clamped n = 0 (§4, Tier 2)
- **Engineer decision:** 2026-10-16, "Treat 3.1.36 as current, go ahead with item 1". The decision follows PROFIS 3.1.36 (examples 9 and 10) over the built-in PROFIS 3.1.34 cases (CB Plaza Struct 2).
- **Function / anchor:**
  - `computeAll()`: `useNA`, comment `BP-C1 (2026-10-16, engineer-approved)`.
  - `standoffParams()`: case "clamp", comment `BP-C1`.
  - "Anchor Demands" section: new `c.openSO` branch.
  - `VALIDATION_CASES` struct2v1 / struct2v2: new `note`, shown on the PROFIS check tab.
- **Change 1, anchor forces under an open stand-off** (types noclamp and clamp; grouted and flush are unchanged):
  - Before: rigid-plate neutral-axis solve with a concrete bearing block, as for a flush plate.
  - After: elastic bolt group with no bearing block. The rods carry compression:
    T_i = P/n + M_x·y_i/Σy² − M_y·x_i/Σx².
    Tension anchors (T_i > 0) drive the tension checks. The step "Per-anchor force — open stand-off" shows the equation with the values substituted.
- **Change 2, clamped stand-off spalling factor n in L_b = z + n·d₀:**
  - Before: n = 0.5.
  - After: n = 0. A user override (`restraintOverride`) is still respected. Without clamping n stays 0.5, and grouted stays 0.5.
- **Basis:** the PROFIS 3.1.36 reports.
  - Example 9 (without clamping): "Max. concrete compressive strain: –", anchor forces 0.5 / −7.0 / 8.0 / 0.5 kip, n = 0.5.
  - Example 10 (with clamping): the same forces, n = 0.000, L_b = z = 2.806 in.
  - ACI 318-19 §17.7.1.2.1 / R17.7.1.2.1 (stand-off).
- **Check case 1 (example 9, combo 2):**
  - Inputs: P = +2 kip, M_x = M_y = 60 kip-in, anchors at ±4 in, Σx² = Σy² = 64 in².
  - Anchor 3 (−4, +4): T = 2/4 + 60(4)/64 − 60(−4)/64 = 0.5 + 3.75 + 3.75 = 8.00 kip.
  - Anchor 2 (+4, −4): T = 0.5 − 3.75 − 3.75 = −7.00 kip (compression).
  - Before: 2.572 / 0 / 4.619 / 2.036 kip. After: 0.500 / −7.000 / 8.000 / 0.500 kip. PROFIS: 0.500 / −7.000 / 8.000 / 0.500 kip.
  - φN_cbg: before 31.00 kip; after 23.612 kip. PROFIS: 23.612 kip.
- **Check case 2 (example 10, with clamping, combo 2):** ¾ in Gr. 105; M⁰_s = 3.891 kip-in; φN_sa = 31.312 kip; z = 2.181 + 1.25/2 = 2.806 in; α_M = 2.
  - Before: L_b = 2.806 + 0.5 × 0.75 = 3.181 in.
  - After: L_b = 2.806 in.
    - With the highest-shear anchor's |N| = 7.0 kip (PROFIS): reduction 0.776 (BP-C3).
    - φV_s^M = 0.65 × 2 × 3.891 × 0.776 / 2.806 = 1.40 kip. PROFIS: 1.400 kip. Example-run value: 1.401 kip.
- **Effect on saved projects:** no data change.
  - A saved open stand-off now gets higher anchor tensions (conservative) and the rod compression is explicit.
  - A saved clamped stand-off without an override gets L_b reduced by 0.5d₀ (higher bending capacity), as PROFIS 3.1.36 does.
- **Built-in PROFIS 3.1.34 cases:** struct2v2's anchor-force rows (1994 / 1110 / 225 lb) no longer match (now 2333 / 833 / −667 lb). Those cases carry a note explaining the 3.1.34 vs 3.1.36 difference.
  - Unrelated to this change and already present on main: msa3a φN_cbg −42% and φV_cbg +127%, and struct2v1 φN_cbg +17% and φV_cbg +52% against their targets. Reported to the engineer; not changed.
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - Examples 1–12 comparison (private scratch script): examples 9 and 10 match PROFIS in anchor forces, steel, pullout, breakout and stand-off bending.
  - `node tests/bpad-profis.mjs`: the default design differs only in the added reporting fields (`openSO`, `Ixx`, `Iyy`, `nAll`).

## 2026-10-16 — G1: graphics review — W column drawn as an I-shape; label clashes; stand-off gap; 3-D (Tier 1, display only)
- **Engineer request:** 2026-10-16, "review all the graphics … particularly when a wf column is used it just shows a square shape".
- **Data (display only):** `LIB.wshapes` entries gain `tf` and `tw` (AISC Manual 16th Ed. values) for the 47 W shapes in the list. No check uses them.
- **New helpers:** `colShape()`, `colPlanDraw()` and `colElevDraw()`, defined just before `colDims()`.
  - W: an I-shape, depth along y, flanges along x, as the tool already models it.
  - Round HSS: a circle.
  - Rectangular HSS / custom: a rectangle.
- **Changes by view:**
  - **Plan (Input & Schematics):** a W column is drawn as an I-shape (was a solid box).
  - **Elevations:**
    - Column: looking along x, the flanges show edge-on as strips at each side; looking along y, the hidden web is shown dashed. HSS gets dashed inner wall lines (indicative).
    - Shear arrow: starts at the column face, so it no longer runs through the column and its name.
    - Moment arc: drawn above the column top, with the same rotational sense, and labelled at its left end. It was drawn down over the plate and grout, with the label on the plate.
    - Plate-width dimension: lifted clear of the moment arc.
    - **Open stand-off:** the gap e_b is now drawn and dimensioned (clickable), with a leveling nut under the plate, plus a nut on top for a clamped stand-off. The plate used to sit on the concrete.
  - **Anchor Bolts key, Tension breakout, Tension rebar plan, Hairpin plan:** a faint column footprint is drawn for orientation.
  - **Shear label:** placed beyond the arrowhead in the Anchor Bolts key (it sat on the arrow), and on the tail side in the hairpin plan (it sat on the hairpin labels).
  - **Hairpin plan legend:** wrapped onto two lines; it ran off both edges.
  - **Tension breakout:** where A_Nc is smaller than the rectangle (BP-C2), the uncovered cells are drawn and labelled "not in A_Nc". `breakoutExtents()` now also returns those cells (`holes`); its A_Nc value is unchanged.
  - **3-D:**
    - W column built as two flanges + web; round HSS as a cylinder.
    - Open stand-off gap included: the plate is raised and the rods lengthened.
    - Labels 2× larger (sprite scale 0.03 → 0.06 of the model size).
    - New projects default to concrete opacity 0.45, so the anchors show. A saved 3-D setting is kept.
- **Provision:** none. No formula, factor, unit or result changed.
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - `node tests/bpad-profis.mjs`: computed results and the printed report text are identical to main for the default design and the three built-in PROFIS cases; there are no console errors.
  - Every graphic was screenshotted headless before and after, for: W12X65 (default), W10X33 with plate eccentricity, HSS8X8, a clamped stand-off, both rebar types, and a 3-anchor tension breakout (PROFIS example 1 geometry).

## 2026-10-18 — D11: calculation-sheet report in the Gusset Plate Rating / ST-Girder format (Tier 1, display only)
- **Engineer request:** 2026-10-18 (AUDIT.md D11, parked 2026-10-14).
- **Functions / anchors:**
  - `buildPrintReport()` is rewritten, preceded by the new `BPAD_REFS`, `bpadPageCSS()`, `bpadApplyPageCSS()`, `bpadResultRows()` and `bpadResultBlock()` (anchor `/* D11 (2026-10-18)`).
  - `buildOutputInto()` gains cases `tabVCase`, `tabValidation`, `tabManual`.
  - `openPrintSettings()`: the appendix check boxes and the size estimate.
  - Print triggers: `beforeprint` / `afterprint` and the Generate PDF button.
  - CSS anchor `/* D11 calculation-sheet report`.
- **Before:**
  - Title, sub-title and title block, then "n. Tab" headings with the tab content and the disclaimer.
  - Shear Distribution, Validation and User Manual printed as empty headings: there was no builder case for them.
  - The combination picker in every per-combination section showed the FIRST combination, because `cloneNode` drops a `<select>`'s live selection. The worked values were those of the correct combination.
- **After:**
  - **Cover:** title, project, codes and the title block (Project / No. / Calculated by / Date / Checked by / Checked date).
  - **References:** ACI 318-19 Ch. 17, §22.8, Ch. 25; AISC Design Guide 1, 2nd Ed.; AISC 360 §J3.10 / §E3 (edition: verify); ASCE 7-22 §2.3; the PROFIS lever-arm method.
  - **Numbered table of contents** with links.
  - **Numbered sections n and subsections n.k:** each tab card, with its own "k." number replaced.
  - **Results block** at the end of each section: one line per check, "<check>: D/C = x.xx (<ref>[; governing combination]) PASS / FAIL / N/A".
    - Per combination for Base Plate (plate bending, tearout), Anchor Bolts (steel tension, pullout, steel shear, stand-off bending, interaction) and Concrete Embedment (breakout T/V, side-face blowout, pryout).
    - The envelope for the tension and shear rebar sections.
  - The identical-combination cross-reference links to "§n".
  - Print uses `@page` margin boxes:
    - top: "Project No / Description", "Computed By / Checked By", "Date / Date";
    - bottom: "<project> (Base Plate & Anchor Bolt Design)" and "Page X of Y".
  - Shear Distribution is now printed.
  - Validation and User Manual are opt-in appendices, unticked by default in Report Contents.
  - The selected combination and check-box states are carried into the print copy.
  - Expand/collapse carets are hidden in print.
  - Base Plate tab, "Eq. 3.3.15" note: the raw TeX `t=\sqrt{4f_pY(\ell-Y/2)/(\phi F_y)}` became "t = √(4f_p·Y·(ℓ − Y/2)/(φF_y))". Wording only.
- **Provision:** none. No formula, factor, unit or result changed. The D/C values in the result lines are the existing `dcrMatrix()`, `plateBending()`, `plateTearout()` and `allChecks()` values.
- **Saved data:** `S.print.sections.tabValidation` / `tabManual` are now read as "print only if true". A project saved with them unticked is unaffected; one saved with them included (the old default, which printed empty headings) now omits them until ticked. No key or format change.
- **Check case (default design, all combinations):**
  - 12 sections: Input (5 subsections), Summary (5), Base Plate × 3 combinations (3 each), Anchor Bolts × 3 (9 each), Concrete Embedment × 3 (7 each), Shear Distribution (4).
  - 27 result lines; 67 letter pages.
  - Combination 1.2D+1.6L, Anchor Bolts: steel tension 0.00, pullout 0.00, steel shear 0.36, interaction 0.56, all PASS. These equal the "All combinations × limit states" matrix row.
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - `node tests/bpad-profis.mjs`: every computed field is identical to main for the default design and the 3 built-in PROFIS cases. Only `report` (the printed text) differs, as intended, so its results-identity step reports DIFFERENT for this PR only.
  - Headless Chromium PDF (print media, `preferCSSPageSize`, KaTeX 0.16.11 served locally): pages checked for the cover, references and TOC, a Base Plate section with its result block, Anchor Bolts, Concrete Embedment and the header/footer boxes. No console errors.

## 2026-10-18 — D11 links: quoted values link to the card where they are worked (CLAUDE.md §6) (Tier 1, display only)
- **Engineer request:** 2026-10-18, the embedded links of the CLAUDE.md §6 guideline (2026-10-14).
- **New helpers** (after `mkSection`, anchor `/* ---- D11 links`): `BPAD_TABNAME`, `BPAD_CARDS`, `bpadCardFor`, `bpadComboIndex`, `bpadLink`, `bpadWorkedIn`, `bpadGoto`, and a click handler on `a.wkA`. CSS `.wkLink`, `a.wkA`, `.sec.wkFlash`.
- **Links added:**
  1. **Summary, Governing Demand–Capacity table:** a new "Worked in" column, linking each check to its card at the governing combination.
  2. **Summary chips:** clicking now opens the worked card at the governing combination (was: the tab only).
  3. **Anchor Bolts, Governing Tension / Shear Capacity (envelope):** a "Worked in" column per mode.
  4. **Anchor Bolts, Tension / Shear Load results summaries:** a "Worked in" line under each.
  5. **Anchor Bolts, Combined interaction:** φN_n and φV_n link to the governing tension and shear modes.
- **Clicking a link** switches the tab and the detailed combination to the one the value belongs to, expands the card, scrolls to it and highlights it. Inputs, results and saved data are unchanged, apart from `S.ui.tab`, `S.detailCombo` and the card's collapse state, which tab clicks already set.
- **Calculation report:** `buildPrintReport` records each card's report number per tab and combination (`cardMap`) and rewrites every link to "see §n.k".
  - The target is the same combination's section, or the governing combination's for the Summary.
  - A cross-referenced identical combination maps to the section that holds the derivation.
  - A card in a section not printed reads "see the <tab> tab (…; not in this printout)".
- **Provision:** none. No result changed.
- **Check case (default design):**
  - Summary: Concrete Breakout (V), governed by 1.2D+1.0W, shows "see §10.5" in the report = Concrete Embedment — 1.2D+1.0W, 5. Concrete Breakout — Shear. In the app, the link opens Concrete Embedment at 1.2D+1.0W and highlights `coVB`.
  - Anchor Bolts 1.2D+1.6L interaction: "φN_n: see §6.5 · φV_n: see §9.5".
  - Link counts: 10 on Summary, 14 on Anchor Bolts.
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - `node tests/bpad-profis.mjs`: every computed field is identical to main. Its `report` field reads only the front matter: the body sections are hidden off-screen, so `innerText` skips them. The "see §" lines were therefore checked in the generated PDF (pdftotext) instead.
  - Headless click test: the tab, combination and highlighted card are as stated above, with no console errors.

## 2026-10-21 — BP-T1: anchor installation input (untorqued / torqued); ACI 318-19 §17.9 torqued limits as PASS/FAIL checks; PROFIS AnchorTorqueType (§4, Tier 2)
- **Engineer request:** 2026-10-21, "add a torqued vs untorqued anchor input, as in Hilti PROFIS, where torqued adds the minimum edge distance requirement".
- **Governing provision:** ACI 318-19 §17.9.2, Table 17.9.2a (cast-in anchors):
  - minimum spacing: 4d_a not torqued, 6d_a torqued;
  - minimum edge distance: specified cover per §20.5.1.3 not torqued, 6d_a torqued.
  - §17.9.3 (smaller d_a′ for untorqued anchors that do not produce splitting forces): not used; spacing below 4d_a still withholds the output.
  - §17.9.4 (h_ef ≤ greater of 2/3 h_a and h_a − 4 in.): applies to post-installed expansion and undercut anchors only. There is no h_ef / thickness limit for torqued cast-in anchors, so none is added.
  - Post-installed anchors (Table 17.9.2a third column, Table 17.9.2b product c_min / s_min) are out of scope: the tool designs cast-in headed anchors only (User Manual, Scope).
  - Citation corrected: the old untorqued warning cited "§17.9.3 requires ≥ 6·dₐ if torqued". In ACI 318-19 the 6d_a torqued edge distance is Table 17.9.2a under §17.9.2; §17.9.3 is the d_a′ provision.
- **Saved data (CLAUDE.md §5):** one new optional field `S.anchor.torqued` (boolean, default `false`). No key or format changed.
  - A save without the field reads as untorqued. `mergeState()` leaves it `undefined` (falsy), and every use is `!!A.torqued` or `A.torqued ? … : …`.
  - Tested: an old save gives undefined, shown as Untorqued; a JSON round trip of a torqued state gives `true`.
- **Input** (`buildInputPanel`, section "2. Anchors", anchor text `BP-T1 (2026-10-21): torqued / untorqued`): a new select, "Anchor installation", with options Untorqued / Torqued, placed after "Head / bearing type", plus a note that states the limits.
- **New function `installLimits()`** (before `/* ---------------- VALIDATION`):
  - s_min = least centre-to-centre distance between any two anchors;
  - c_a,min = least of the four edge distances c_a,+x, c_a,−x, c_a,+y, c_a,−y from `anchorGeom()`;
  - s_req = 4d_a (untorqued) or 6d_a (torqued); c_req = 6d_a (torqued only);
  - DCR_s = s_req / s_min; DCR_c = c_req / c_a,min.
- **New function `installRows()`** (before `allChecks()`): torqued only, two Summary rows, "Anchor Spacing ≥ 6dₐ (torqued)" and "Edge Distance ≥ 6dₐ (torqued)", ref "Table 17.9.2a", combination "—", tab Anchor Bolts. PASS if DCR ≤ 1.0001 (`statusOf`). They are added in `allChecks()` after the anchor modes, and in `bpadResultRows()` for the Anchor Bolts sections of the report ("Results — Anchor Bolts").
- **New card** "Installation Limits — Spacing & Edge Distance" (`anInstall`): the last card of the Anchor Bolts tab (`buildAnchorTab`). It works s_min, s_req, c_a,min, c_req and the ratios (symbolic → values → result), shows a DCR box for each torqued check, and notes §17.9.3 and §17.9.4. `BPAD_CARDS.anInstall` was added, and `bpadCardFor` maps labels containing "(torqued)" to it, so the Summary chips and the "Worked in" column link to it; in the report the link reads "see §n.k".
- **`validateInputs()`**, the §17.9 block. Before:
  ```js
  { const sMin=Math.min(g.sx||1e9, g.sy||1e9);
    if(isFinite(sMin) && sMin < 4*A.dia)
      errs.push({block:true, code:"§17.9.2", msg:"Anchor spacing … below the §17.9.2 minimum of 4·dₐ … for untorqued cast-in anchors (6·dₐ if torqued)."});
    else if(isFinite(sMin) && sMin < 6*A.dia)
      warns.push("Anchor spacing … below 6·dₐ … — §17.9.2 requires 6·dₐ if the anchors will be torqued.");
    const caMin=Math.min(g.ca_x_pos,g.ca_x_neg,g.ca_y_pos,g.ca_y_neg);
    if(caMin < 6*A.dia)
      warns.push("Minimum edge distance … — acceptable untorqued if cover per §20.5.1.3 is met, but §17.9.3 requires ≥6·dₐ if the anchors will be torqued.");
  ```
  After:
  ```js
  { const IL=installLimits(), sMin=IL.sMin, caMin=IL.caMin;
    if(sMin!=null && sMin < 4*A.dia)
      errs.push({block:true, code:"§17.9.2", msg:"Anchor spacing … below the ACI 318-19 Table 17.9.2a minimum of 4·dₐ … for cast-in anchors (…)."});
    else if(!IL.tq && sMin!=null && sMin < 6*A.dia)
      warns.push("Anchor spacing … below 6·dₐ … The anchors are set as untorqued; if they will be torqued, set Anchor installation = Torqued (Table 17.9.2a, §17.9.2, requires 6·dₐ).");
    if(!IL.tq && caMin < 6*A.dia)
      warns.push("Minimum edge distance … Acceptable for the untorqued anchors set here if the cover of §20.5.1.3 is met; if they will be torqued, set Anchor installation = Torqued (Table 17.9.2a, §17.9.2, requires ≥ 6·dₐ).");
  ```
  - Torqued: the two 6d_a warnings are replaced by the FAIL/PASS rows. Untorqued: they stay as warnings, reworded, so a design that will in fact be torqued is not missed.
  - **Spacing measure changed** [check change] [MORE conservative]: s_min was the extent of the group along x or y (`g.sx`, `g.sy` = x_max − x_min), which is the spacing only for 2 anchors per row. It is now the least centre-to-centre distance (adjacent anchors), as §17.9.2 means. Grids of 2 × n are unchanged.
- **PROFIS export** (`profisBuildPe`, after the anchor layout, anchor text `BP-T1 (2026-10-21): AnchorTorqueType`):
  - `<AnchorTorqueType>` = "Torqued" or "Untorqued" from the input (was always "Torqued" from the template).
  - The enum values are those in the engineer's re-saved files `Drafts_Untitled (1).pe` (Torqued) and `(2).pe` (Untorqued); `IsReducedInstallTorque` stays `false` in both.
  - A new dialog row, "Anchor installation".
  - A default design now exports "Untorqued".
- **PROFIS import (PDF):** the PDF reports do not print the torque type. All 13 reports in `hilti_profis_references` show only "Maximum installation torque: -". So it cannot be read: the "Not found (your current values will be kept)" list now always names it, and the input is left as it is.
  - The tool has no .pe import, so the export cannot be read back.
- **Other text:**
  - Input & Schematics echo, "Anchors" row: now ends with ", untorqued" or ", torqued".
  - User Manual, "Installation limits (§17.9)" paragraph: describes the input and the checks.
- **Built-in PROFIS cases (msa3a, struct2v1, struct2v2):** left untorqued (default). Their PROFIS source reports are not in the repository and the PDF reports do not state the torque type. Results are identical either way. Torqued, they would show:
  - msa3a: spacing 6/14 = 0.43; edge 6/6 = 1.00 (c_a,+y = 6 in);
  - struct2v1 and v2: spacing 4.5/5 = 0.90; edge 4.5/4.5 = 1.00.
  - Both sit exactly at 6d_a, which is consistent with PROFIS's own torqued default (every PROFIS file on hand is Torqued). That is not proof, so they were not changed.
- **Check case 1, torqued edge distance (FAIL):** the default design (1 in anchors, 2 × 2 at ±6 in, 18 × 18 in plate) with pedestal Bx = 22 in and Torqued.
  - c_a,+x = c_a,−x = 22/2 − 6 = 5.000 in; c_a,±y = 30/2 − 6 = 9.000 in; c_a,min = 5.000 in.
  - c_req = 6 × 1.000 = 6.000 in; DCR = 6.000 / 5.000 = 1.20, FAIL.
  - Spacing: s_min = 12.000 in, s_req = 6.000 in, DCR = 0.50, PASS.
  - Before: no check; only the warning "Minimum edge distance 5.00″ is below 6·dₐ …".
  - Untorqued, the same design gives no rows and the reworded warning.
- **Check case 2, torqued spacing (FAIL):** the default design with plate B = 14 in, 3 × 2 anchors, Torqued.
  - Anchor x = −4, 0, +4 in; s_min = 4.000 in.
  - s_req = 6.000 in; DCR = 1.50, FAIL. Edge: 6.000 / 9.000 = 0.67, PASS.
- **Check case 3, spacing measure (untorqued):** the default design with plate B = 12 in, 3 × 2 anchors.
  - Anchor x = −3, 0, +3 in.
  - Before: s = extent = 6.00 in ≥ 6d_a, no message; output shown.
  - After: s_min = 3.00 in < 4d_a = 4.00 in → blocking error "Anchor spacing 3.00″ is below the ACI 318-19 Table 17.9.2a minimum of 4·dₐ = 4.00″ …"; output withheld.
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - `node tests/bpad-profis.mjs`: on the default design and msa3a, struct2v1 and struct2v2, `computeAll()`, the governing combination, every capacity and the validation messages are identical to main. Only the report text differs (the new card).
  - Its reproduction of `profis-example.pe` lists one new difference, `AnchorTorqueType` (example Torqued, export Untorqued), because the reproduction uses the default (untorqued) input. With Torqued set, the field matches.
  - Scratch headless script, not committed:
    - the Summary rows of all four cases on main equal the branch's untorqued rows;
    - capacities and `computeAll()` are identical untorqued vs torqued for all four;
    - check cases 1–3 as above;
    - export writes Untorqued / Torqued, and the "Anchor installation" row is correct;
    - reading `AnchorTorqueType` back from the exported XML gives the input value.
  - Screenshots looked at: input row, Summary chips and table, and the Installation Limits card. No console errors.
- **Open items:**
  - **.pe import:** importing a PROFIS .pe file (which would carry AnchorTorqueType) does not exist; the import reads PDF reports only. Needs an engineer decision if wanted.
  - **§17.9.3:** for untorqued anchors that do not produce splitting forces, spacing or edge distance below Table 17.9.2a may be handled with a smaller d_a′. The tool blocks below 4d_a instead.
  - **`mergeState()`:** it does not deep-merge default sub-fields. `Object.assign(d, st)` replaces `d.anchor` before the merge loop, so a new field missing from an old save stays `undefined` rather than taking the default. This is harmless here (undefined = untorqued) but affects any future field whose default is not falsy. Not changed.

## 2026-10-21 — BP-M1: `mergeState()` fills missing default sub-fields into old saves; PROFIS test updated for BP-T1 (Tier 1, no result change)
- **Engineer decisions (2026-10-21, after BP-T1, PR #403):**
  - No .pe import for now.
  - §17.9.3 (smaller d_a′ for untorqued anchors that do not produce splitting forces) is **not applied**. Spacing below 4d_a keeps withholding the output. The Installation Limits card already says so ("Not applied: §17.9.3 …").
- **Function / anchor:** `mergeState()`, comment `BP-M1 (2026-10-21)`.
- **Before:**
  ```js
  const d=defaultState();
  const out=Object.assign(d,st||{});
  ```
- **After:**
  ```js
  const d=defaultState();
  const out=Object.assign(defaultState(),st||{});
  ```
- **Problem:**
  - `out` and `d` were the same object. `Object.assign(d, st)` replaced `d.anchor`, `d.conc`, … with the saved groups before the merge loop `out[k]=Object.assign({}, d[k], st[k])` ran. So a sub-field missing from an old save stayed `undefined` instead of taking its default (e.g. `anchor.torqued` of BP-T1).
  - The same aliasing made `out.print.sections=Object.assign(d.print.sections, …)` write into the saved `print.sections`. A save with `print` but without `print.sections` threw "Cannot convert undefined or null to object" on load.
  - With `d` untouched, every object group is the defaults overlaid by the saved values, one level deep, as the loop always intended.
  - The BP-D1 head migration still runs after the merge, so a save without `anchor.head` keeps `"heavyhex"`.
- **Provision:** none. Results are unchanged for any save that has its fields (see below).
- **Check case:**
  - An old save without `anchor.torqued`: `mergeState(old).anchor.torqued` was undefined; it is now `false`. Both mean untorqued.
  - A save without `print.sections`: the load threw before; it now loads with the default print sections.
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - `node tests/bpad-profis.mjs` (origin/main 47f0405 vs working tree): every section is identical for default, msa3a, struct2v1, struct2v2 and the new torqued case. PASS.
  - Scratch headless script, origin/main vs the branch. Every saved state below was run complete, then again with each default sub-field deleted in turn (793 states):
    - the default design; msa3a, struct2v1 and struct2v2;
    - a grouted stand-off with tension and shear rebar, torqued;
    - a stand-off without clamping, lb units, elastic force model.
  - Compared: `computeAll()`, every combination's capacities, `allChecks()`, the validation messages and the governing combination.
  - Results:
    - All 6 complete states are identical.
    - A deleted field differs only for core inputs (plate B/N/t, column shape, anchor d/h_ef/n/edges, grout, stand-off z, f′c, pedestal size, cracked, rebar sizes and spacing). There main gets undefined (NaN or a blocking error) and the branch the default.
    - `print.sections` also differs: main throws.
    - Every one of those fields is in the first version of the tool in this repository (c58cb6d), so no real save lacks them.
    - Only two default fields were added after c58cb6d, `plate.holeDia` and `anchor.torqued`. For both, undefined and the default give identical results.
  - `mergeState()` does not change its argument (checked on both versions).
- **tests/bpad-profis.mjs** (developer tooling only):
  - Results identity:
    - The readout now also compares `allChecks()`.
    - New case `torqued`: the default design, torqued, with pedestal Bx = 22 in. On B it asserts Edge Distance DCR 1.20 and Anchor Spacing DCR 0.50.
    - The report text drops the TOC line "n.k. Installation Limits — Spacing & Edge Distance" before comparing, so a ref older than BP-T1 can still be compared. All other lines are compared as before.
  - Reproduction of `profis-example.pe`: the input is set to torqued, as in the example (`AnchorTorqueType` Torqued). The field now matches, leaving 7 known differences.
  - Unknown-items export: checks that the default (untorqued) design writes `AnchorTorqueType` Untorqued.
  - Still catches regressions. With `--a 23778ea` (before BP-T1), the four original cases are `same`, but the `torqued` case is DIFFERENT and the exit code is 1:
    - checks go from 10 to 12 rows;
    - one warning becomes a FAIL row.

## 2026-10-21 — BP-H1: "Anchor shear share" option, Hilti PROFIS equal share V/n (Tier 2, opt-in; default results unchanged)
- **Engineer decision (2026-10-21):** the app should make the same assumptions as Hilti PROFIS where it can. Add the PROFIS shear share as an option, and keep the current behavior as the default so the validated results do not change.
- **Function / anchor:**
  - `defaultState()`, `shear:` group, comment `BP-H1 (2026-10-21)`. New field `shear.hiltiDist:false`. Old saves get `false` through `mergeState()` (BP-M1).
  - `computeAll()`, per-combination shear demand, anchor text `const hiltiDist=!!(S.shear&&S.shear.hiltiDist);`.
  - Input tab, "6. Shear Distribution": new row "Anchor shear share".
  - `buildVCaseTab()`, "1. Basis and Case Selection": a note states which share is used.
- **Before:**
  ```js
  const Vu_per=Vfront;
  …
  p.inFront = frontSet? !!frontSet[i] : true;
  ```
- **After:**
  ```js
  const hiltiDist=!!(S.shear&&S.shear.hiltiDist);
  const Vu_per=hiltiDist? Vres/nTot : Vfront;
  if(hiltiDist && Vres>1e-9) frontDesc="all "+nTot+" anchors, V/n (Hilti PROFIS option; concrete breakout: "+frontDesc+")";
  …
  p.inFront = (frontSet && !hiltiDist)? !!frontSet[i] : true;
  ```
- **What changes when the option is on:**
  - The per-anchor shear demand `Vu_per` changes. It is used by steel shear (§17.7.1) and by the stand-off lever-arm check, and through them by the T–V interaction (§17.8).
  - Before (and the default): the share of the governing ACI 318-19 Fig. R17.7.2.1b case. Case 1 gives V/n; Case 2 gives V / (anchors in the rear row); Case 3 gives V / (anchors in the front row).
  - After: V/n on every anchor. This is a rigid plate sharing the shear equally, which is how PROFIS assigns shear for these checks.
  - Concrete breakout and pryout are unchanged: the case still sets `nV`, the breakout row and the group demand.
- **Why:** comparing with PROFIS, the anchor shear did not match. On a 2 × 2 group where Case 2 governs, the tool checked each anchor's steel shear at V/2, where PROFIS uses V/4 (for anchors in standard holes the PROFIS template also has `HoleCondition One`).
  - Option on is less conservative than the default whenever Case 2 or 3 governs.
  - The default follows R17.7.2.1(b), which assigns the full shear to one row.
- **Governing provision:** ACI 318-19 §17.7.1 (steel strength in shear), §17.7.2.1 / Fig. R17.7.2.1b (shear assumed on a row for breakout), §17.8 (interaction). PROFIS assumes a rigid anchor plate.
- **Check case 1, default design** (1 in F1554-36, 2 × 2 at ±6 in, flush on a 1 in grout pad, default combinations):
  - Governing: 1.2D+1.0W, V = 16.155 kip, Case 2 (2 anchors in the row set back 12.00 in from the +x edge).
  - φV_sa per anchor = 0.65 × 0.6 × 0.606 × 58 × 0.80 = 10.966 kip.
  - Before / default: V_u,a = 16.155 / 2 = 8.078 kip; steel shear DCR = 8.078 / 10.966 = **0.737**.
  - Option on: V_u,a = 16.155 / 4 = 4.039 kip; DCR = 4.039 / 10.966 = **0.368**.
  - Breakout 1.126, pryout 0.186 and the interaction 1.328 (governed by 0.9D+1.0W) are the same both ways.
- **Check case 2, msa3a (grouted stand-off, PROFIS 3.1.34):** V = 2.828 kip, Case 2.
  - Default: V_u,a = 1.414 kip; steel 0.129; stand-off bending 1.414 / 1.860 = 0.761.
  - Option on: V_u,a = 0.707 kip; steel 0.064; stand-off bending 0.707 / 1.860 = **0.380**. The interaction follows: 0.761 → 0.380.
- **Check case 3, struct2v1:** V = 1.015 kip, 6 anchors, Case 2 (3 in the rear row).
  - V_u,a goes 0.338 → 0.169 kip. Stand-off bending goes 0.350 → 0.175, and the interaction 0.669 → 0.453.
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - `node tests/bpad-profis.mjs` (origin/main 061e92a vs working tree): default, msa3a, struct2v1, struct2v2 and torqued are all `same`. PASS.
  - Scratch headless script, not committed: check cases 1–3 above with the option off and on; no console errors.
- **Other copies:** the Canopy MCT Generator (mlococo88/canopy-mct-generator) embeds this file through its `tools/sync-bpad.py`. It is re-synced there.
- **Open items:**
  - PROFIS's exact shear rule (hole condition, `ShearLoadDistributionType UpToFirstThreeRows`) is not documented in the repository, and the Hilti design guide was not reachable. The option implements an equal V/n share on every anchor. Confirm it against a PROFIS anchor-force table for a design where Case 2 governs.
  - The PROFIS export still writes the template `HoleCondition One` / `UpToFirstThreeRows`, whatever this option is.

## 2026-10-21 — BP-E1: §17.6.2.1.2 reduced h_ef — s is the spacing across the member between opposite near edges, as Hilti PROFIS (Tier 2, calc change, MORE conservative where it changes)
- **Engineer report (2026-10-21):** the tension-breakout h_ef did not match PROFIS. Reference files in `mlococo88/Hilti_Profis_References`:
  - `Drafts_Wyoming Hill Stairs 3D - Top (h_eff check).pdf` (PROFIS 3.1.36);
  - `Canopy · MIDAS MCT Generator (h_eff check).pdf` (this tool, embedded in the canopy app).
- **Function / anchor:** `hefEffective()`, comment `BP-E1 (2026-10-21)`. The derivation row "s" in `tensionBreakoutGroup()` steps (anchor text `"anchor spacing "+he.sBasis`).
- **Before:**
  ```js
  const s=Math.max(g.sx||0, g.sy||0);
  ```
- **After:**
  ```js
  const lim=1.5*hef, pairX=(g.ca_x_pos<lim && g.ca_x_neg<lim), pairY=(g.ca_y_pos<lim && g.ca_y_neg<lim);
  const s=(pairX||pairY)? Math.max(pairX?(g.sx||0):0, pairY?(g.sy||0):0) : Math.max(g.sx||0, g.sy||0);
  ```
- **Problem:**
  - h_ef′ = max(c_a,max/1.5, s/3). The tool took s as the larger group dimension in either direction.
  - With anchors near three edges, PROFIS takes s across the member, between the two opposite edges that are both within 1.5h_ef. The spacing toward the single near edge is not used.
  - With no opposite pair (a corner, reached only through `hefReduce` = forced), s is unchanged.
- **Governing provision:** ACI 318-19 §17.6.2.1.2 (h_ef′ = max(c_a,max/1.5, s/3), s = maximum spacing between anchors within the group). The reading is PROFIS's, as derived from the reference files (see the evidence below).
- **Check case (the reference design):**
  - Inputs:
    - ½ in F1554-55 heavy hex, h_ef = 10 in, 2 × 2 anchors at x = ±2.25, y = ±4 in, 10 × 12 × 0.5 in plate;
    - grouted stand-off e_b = 0.5 in, f′c = 5 ksi, cracked, h = 16 in;
    - edges c_−x = c_+x = 3.75, c_−y = 2.0, c_+y = 20 in (pedestal 12 × 30 in, plate offset y = −9 in);
    - combination 75 F2-C1 · STR5 A-0: N = −0.793 kip, Mx = 4.828, My = −0.482 kip-ft.
  - 1.5h_ef = 15 in. Near edges: −x, +x, −y (3). Opposite pair: x only. c_a,max = 3.75 in.
  - Before: s = max(4.5, 8.0) = 8.0 in. h_ef′ = max(3.75/1.5, 8/3) = max(2.50, 2.67) = **2.667 in**. Then A_Nco = 64.0, A_Nc = 142.50, N_b = 7.390, ψ_ec,N = 0.860 × 0.615, ψ_ed,N = 0.850, N_cbg = 7.392, φN_cbg = 5.17 kip. DCR = 5.841 / 5.17 = **1.13**.
  - After: s = 4.5 in (across the ±x edges). h_ef′ = max(2.50, 1.50) = **2.500 in**. Then A_Nco = 9 × 2.5² = 56.25, A_Nc = 133.13, N_b = 24√5000 × 2.5^1.5 = 6.708, ψ_ec,N = 0.852 × 0.599, ψ_ed,N = 0.860, N_cbg = 6.970, φN_cbg = 4.879 kip. DCR = 5.841 / 4.879 = **1.197**.
  - PROFIS: h_ef = 2.500, A_Nc = 133.12, A_Nco = 56.25, ψ_ec1 0.852, ψ_ec2 0.599, ψ_ed 0.860, N_b 6.708, N_cbg 6.974, φN_cbg 4.881, **120 %**. The anchor tensions agree too: 0 / 0.115 / 2.792 / 2.934 vs PROFIS 0 / 0.117 / 2.791 / 2.933; N_ua = 5.841.
  - Pryout: A_Nc (all) 168 → 159.00 and V_cpg 32.98 → 32.614 kip. PROFIS: 159.00, 32.614.
- **Evidence for the rule:**
  - The reference design: PROFIS 2.500 = c_a,max/1.5, so PROFIS did not use the 8 in spacing toward the single −y edge.
  - struct2v1 (all four edges near): PROFIS 3.333 = s/3 with s = 10. Unchanged.
  - msa3a (corner): 4.667. Unchanged.
  - The 12 reference reports 1–12 (square 2 × 2 groups, equal edges): 6.667 and 6.000. Unchanged.
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - `node tests/bpad-profis.mjs`: every computed number for default, msa3a, struct2v1, struct2v2 and torqued is identical to main. The test reports DIFFERENT (exit 1) only because the derivation text changed: the new `hefEff.sBasis` field and the "s" row wording. Expected.
  - Scratch headless script, not committed: the check case above, main vs branch, reproduces the canopy app's report (φN_cbg 5.17, DCR 1.13) on main and PROFIS on the branch.
- **Other copies:** the Canopy MCT Generator embeds this file through `tools/sync-bpad.py`. It is re-synced there.
- **Open items:**
  - **Three or more anchors in a row:** s along a row is the outer-to-outer extent, as before, not the spacing between neighbouring anchors. No PROFIS file on hand separates the two readings.
  - **Clipping vs `ca_override`:** `breakoutExtents()` clips A_Nc by the pedestal size and plate offset, not by `conc.ca_override` edge distances. A design that overrides the edges without a matching pedestal gets an A_Nc inconsistent with its c_a values. Not changed; raise with the engineer.

## 2026-10-21 — BP-E2: A_Nc clipped by the overridden edge distances (Tier 2, calc change; only designs using "c_a override")
- **Engineer instruction (2026-10-21):** issues found while matching PROFIS are to be fixed in this tool too. Raised as an open item in BP-E1.
- **Function / anchor:** `breakoutExtents()`, comment `BP-E2, 2026-10-21`. It is used by tension breakout, pryout and the breakout drawing.
- **Before:**
  ```js
  const x1=Math.max(ux1, -C.Bx/2 - pxo), x2=Math.min(ux2, C.Bx/2 - pxo);
  const y1=Math.max(uy1, -C.By/2 - pyo), y2=Math.min(uy2, C.By/2 - pyo);
  ```
- **After:**
  ```js
  let ex1=-C.Bx/2 - pxo, ex2=C.Bx/2 - pxo, ey1=-C.By/2 - pyo, ey2=C.By/2 - pyo;
  if(C.ca_override){ const G=anchorGeom();
    ex1=G.xmin-G.ca_x_neg; ex2=G.xmax+G.ca_x_pos; ey1=G.ymin-G.ca_y_neg; ey2=G.ymax+G.ca_y_pos; }
  const x1=Math.max(ux1, ex1), x2=Math.min(ux2, ex2);
  const y1=Math.max(uy1, ey1), y2=Math.min(uy2, ey2);
  ```
- **Problem:**
  - With "c_a override" on, ψ_ed,N, c_a,min, the §17.6.2.1.2 edge count and the shear checks used the four entered edge distances. The breakout area A_Nc (and pryout) was still clipped by the pedestal size and plate offset.
  - A design whose pedestal did not match the entered edges got an A_Nc inconsistent with its own c_a values. It could be too large (unconservative) or too small.
  - The edges are now measured from the outer anchors, as the override defines them. Without the override, nothing changes.
- **Governing provision:** ACI 318-19 §17.6.2.1 and Fig. R17.6.2.1(b): A_Nc is limited by the member edges.
- **Check case 1 (the BP-E1 reference design, entered with the override):**
  - Inputs: edges 3.75 / 3.75 / 20 / 2.0 in, pedestal left at 30 × 40 in.
  - Before: A_Nc = 146.25, N_cbg = 7.657 kip, DCR 1.09; pryout A_Nc 180, V_cpg 36.92 kip.
  - After: A_Nc = 133.13, N_cbg = 6.970 kip, DCR 1.197; pryout A_Nc 159, V_cpg 32.614 kip.
  - PROFIS: 133.12 / 6.974 / 120 % / 159.00 / 32.614.
  - The same design with a matching 12 × 30 in pedestal and no override gives 133.13 both before and after.
- **Check case 2 (built-in validation msa3a, override 7 / 21 / 6 / 20, pedestal 28 × 26 offset 7, 7):**
  - A_Nc 420 → 756 = 28 × 27. φN_cbg 21.97 → 39.55 kip; PROFIS 38.08.
  - Pryout φV_cpg 43.94 → 79.09 kip; PROFIS 76.16.
  - The error goes from −42 % to +3.9 %.
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - `node tests/bpad-profis.mjs`: default, struct2v1, struct2v2 and torqued are `same`. msa3a is DIFFERENT only in A_Nc and the values derived from it (tension breakout, pryout, their DCRs and derivation text), as in check case 2.
- **Open item:** msa3a is still +3.9 % from PROFIS. 38.08 kip corresponds to A_Nc = 728 = 28 × 26, i.e. one edge 1 in closer in y than entered. That case's source report is not in the repository, so the entered edges cannot be checked.

## 2026-10-23 — TR-H1: tension anchor reinforcement uses the actual h_ef; the §17.6.2.1.2 reduced h_ef′ stays in the breakout equations only (Tier 2, calc change, LESS conservative where it changes)
- **Engineer decision (2026-10-23):** the reduced h_ef′ of §17.6.2.1.2 applies only to the breakout equations, not to the anchor-reinforcement check.
- **Function:** `tensionRebarIntercept(cc)`. Anchor text: `const hef=he.hefEff, coneZ=C.H-hef, rMax=1.5*hef;`
- **Before:**
  ```js
  const hef=he.hefEff, coneZ=C.H-hef, rMax=1.5*hef;
  ```
- **After:**
  ```js
  const hef=he.hef, coneZ=C.H-hef, rMax=1.5*hef;
  ```
  The return object also gets `hefBreakout:he.hefEff`, so the reduced value can still be stated.
- **What changes:**
  - Cone apex: was at the reduced depth H − h_ef′, now at the anchor head H − h_ef. The bar crossing is z_cross = coneZ + r/1.5.
  - Breakout prism radius: 1.5·h_ef instead of 1.5·h_ef′.
  - Effective-placement zone: 0.5·h_ef instead of 0.5·h_ef′.
  - Display changes:
    - the Tension Rebar notes and the User Manual state the actual h_ef, and state h_ef′ as breakout-only;
    - the elevation's separate "h_ef,eff / cone apex" tier is replaced by a one-line note;
    - the plan legend, the 3-D cone and the comments are updated.
  - Not changed: `hefEffective()` and every breakout, pryout and side-face calculation still use h_ef′.
- **Governing provision:**
  - ACI 318-19 §17.6.2.1.2 limits h_ef in the breakout equations (Eqs. 17.6.2.1.1 through 17.6.2.5.1).
  - §17.5.2.1(a) and R17.5.2.1 (Fig. R17.5.2.1a) govern anchor reinforcement. It is placed within 0.5·h_ef of the anchor and developed on both sides of the breakout surface, which starts at the anchor head.
- **Check case:**
  - Default project with h_ef = 18 in, H = 58 in, pedestal 24 × 24 in. The anchors are 2 × 2 at ±6 in, so c_a = 6 in on all 4 edges.
  - Tension rebar on: #5 U-stirrups, 4 pieces per row, top cover 2 in, 30 in below the head.
  - h_ef′ = max(c_a,max/1.5, s/3) = max(6/1.5, 12/3) = 4.0 in. It is unchanged and still used in the breakout check.
  - Before (h_ef′ = 4):
    - coneZ = 58 − 4 = 54 in; zone 0.5·4 = 2.0 in.
    - The nearest legs are at r = √(3² + 2²) = 3.61 in > 2.0 in, so none is credited: 0 of 16 legs, φN_r = 0.
  - After (h_ef = 18):
    - coneZ = 58 − 18 = 40 in; zone 0.5·18 = 9.0 in.
    - The legs at r = 3.61 in cross at z = 40 + 3.61/1.5 = 42.40 in.
    - Above: 56 − 42.40 = 13.60 in ≥ ℓ_dh = 11.82 in.
    - Below: 42.40 − 10 = 32.40 in ≥ ℓ_d = 14.23 in.
    - 8 of 16 legs are credited (the other 8 fall outside the pedestal).
    - A_s = 8 × 0.31 = 2.48 in²; φN_r = 0.75 × 2.48 × 60 = 111.6 kip; DCR = 5.33/111.6 = 0.05; development DCR 11.82/13.60 = 0.869.
- **Verification:**
  - `node tests/check-syntax.mjs` passes.
  - `node tests/bpad-profis.mjs`: default, msa3a, struct2v1, struct2v2 and torqued are all `same` (none has tension rebar with a reduced h_ef). The PROFIS export checks pass.
  - The check case was run headless against origin/main and the working tree, with the numbers above. Every tab and the print report render with 0 page errors.

## 2026-10-23 — GB-1: tension anchor reinforcement is checked against ONE group breakout surface (flat across the anchors, 35° from the outer anchors); graphics redrawn to match (Tier 2, calc change)
- **Engineer request (2026-10-23):** for a group the breakout body is flat across the bottom between the anchors and rises at 35° only beyond the outer anchors (ACI 318-19 Fig. R17.5.2.1a). The tool used to put a 35° cone on each anchor separately.
- **Function:** `tensionRebarIntercept(cc)`; new helpers `breakoutHulls(pts,hef)`, `breakoutDist(x,y,hulls)` and `breakoutRing(H,R,rect,nArc)`, placed above `hefEffective()`.
  - Anchor text: `const zCross=Math.min(coneZ+r/1.5, C.H);`
- **Before:**
  ```js
  const zCross=Math.min(coneZ+r/1.5, C.H);          // r = plan distance to the NEAREST tension anchor
  ```
- **After:**
  ```js
  const hulls=breakoutHulls(pts, hef);               // tension anchors, grouped where s < 3·h_ef; convex hull per group
  ...
  const dS=breakoutDist(b.x,b.y,hulls);              // plan distance to the flat bottom (0 inside the hull)
  const zCross=Math.min(coneZ+dS/1.5, C.H);
  ```
  - The 0.5·h_ef placement limit still uses r, the distance to the nearest tension anchor (R17.5.2.1).
- **Rule:**
  - Anchors in tension closer than 3·h_ef form one group, transitively. This is the same overlap criterion as the group breakout of §17.6.2.1 and Fig. R17.6.2.1(b).
  - The flat bottom is the convex hull of the group's anchor heads, at the head plane z_head = H − h_ef.
  - The surface depth at a plan point is z = z_head + d_s/1.5, where d_s is the distance to that hull: 0 inside it, and 1:1.5 ≈ 35° outside it.
  - A single anchor, or anchors 3·h_ef or more apart, still get their own cone.
- **Governing provision:** ACI 318-19 §17.5.2.1(a), R17.5.2.1, Fig. R17.5.2.1a (the breakout body of a group), and §17.6.2.1 / Fig. R17.6.2.1(b) (group breakout, s < 3·h_ef).
- **Display changes:**
  - Per-leg table: new column d_s.
  - The derivation line, the notes, the User Manual §4D.2 and the glossary entry z_cross now read z_cross = z_head + d_s/1.5.
  - Elevation: one shaded breakout body per group, flat between the outer anchors, 35° sides with a ≈35° mark, stopped at the pedestal face. This replaces the criss-crossing cone per anchor.
  - Plan: the flat bottom is shaded, and a dashed outline shows where the surface leaves the concrete. The 0.5·h_ef zones are lighter, and the caption is split into three lines.
  - 3-D: one translucent group body, clipped at the pedestal faces, replaces the cone per anchor.
- **Check case:**
  - Plate 24 × 18 in; anchors 4 × 2 at x = ±3, ±9 and y = ±6; h_ef = 18 in; H = 58 in; pedestal 30 × 30 in; one combination P = +60 kip, so all 8 anchors are in tension.
  - Tension rebar: #5 U-stirrups, 4 per row, s = 6 in, orient y, gauge 4 in, so the legs are at y = ±4 and ±8. Top cover 2 in, 30 in below the head.
  - The hull is the rectangle x ∈ [−9, 9], y ∈ [−6, 6]; z_head = 40 in.
  - Inner legs (y = ±4), between the anchor rows:

    | | Before | After |
    |---|---|---|
    | Distance used | r = 2 | d_s = 0 |
    | z_cross | 40 + 2/1.5 = 41.33 | 40.00 |
    | Available above / below | 14.67 / 31.33 | 16.00 / 30.00 |

  - Outer legs (y = ±8): d_s = r = 2, so they are unchanged at z_cross = 41.33.
  - Totals are unchanged in this case: 16 of 16 legs effective, φN_r = 223.2 kip, development DCR 0.806 (outer legs govern). A leg between two anchor rows now has more length above the crossing and less below.
  - Second case, a single row of 4 anchors (pedestal 40 × 20 in): the hull is the segment x ∈ [−9, 9], y = 0, and the legs at y = ±2 give d_s = 2, as before.
- **Verification:**
  - `node tests/check-syntax.mjs` passes.
  - `node tests/bpad-profis.mjs`: all 5 built-in cases are `same` (none has tension rebar), and the export checks pass.
  - The check cases were run headless on origin/main and the working tree, with the numbers above.
  - Tension Rebar elevation, plan and 3-D were inspected in screenshots (three.js served locally). The print report includes d_s, and there were 0 page errors.

## 2026-10-23 — SUB-1: the §17.5.2.1(a) substitution no longer requires EVERY leg to be creditable (Tier 2, calc change)
- **Engineer report (2026-10-23):** tension rebar was provided, yet the Summary still showed concrete breakout (T) failing.
- **Function:** `rebarJustified("tension", cc)`. Anchor text: `if(ic.nEff<ic.nBarsTotal){`
- **Before:** the substitution was justified only when all of these held:
  - **every** leg was creditable (`ic.nEff===ic.nBarsTotal`);
  - the worst *crossing* leg developed (`tr.devDCR<=1`);
  - no leg was under-developed;
  - the four detailing confirmations were ticked.

  So a single leg outside the pedestal, beyond 0.5·h_ef or under-developed kept the breakout check on, even though φN_r already ignores such legs.
- **After:**
  - The substitution is justified when **at least one** leg is creditable (φN_r > 0) and the four confirmations are ticked.
  - Legs that do not qualify are reported as advisory `notes`: they are not counted in φN_r and no longer block the substitution.
  - `tensionRebarIntercept`: devDCR/devWorst are taken over the legs counted in φN_r (`devPool`); if no leg is counted, over all crossing legs. The "Rebar Development" row therefore reports the governing **credited** leg.
  - Compliance panel:
    - new blocking row "At least one leg is creditable (φN_r > 0)";
    - "every leg creditable" and the above/below development rows are now advisory;
    - the error text now says the breakout check is "still being enforced" (it wrongly said "skipped").
  - Summary: when the substitution applies, a green note says that tension breakout and side-face blowout are not checked because the anchor reinforcement carries the force, and lists the uncounted legs.
- **Governing provision:** ACI 318-19 §17.5.2.1(a): the design strength of the anchor reinforcement may be used instead of the concrete breakout strength. φN_r = φ·n_eff·A_b·f_y counts only legs that satisfy §17.5.2.1.1 and R17.5.2.1.
- **Check case:** the TR-H1 case: h_ef = 18 in, H = 58 in, pedestal 24 × 24 in, 2 × 2 anchors at ±6 in, #5 U-stirrups, 16 legs, of which 8 are creditable.

  | | Confirmations | Substitution | Concrete Breakout (T) row | Side-Face Blowout row |
  |---|---|---|---|---|
  | Before | not ticked | not justified | 0.42 | 0.072 |
  | Before | all ticked | not justified ("8 bar(s) not creditable") | 0.42 | 0.072 |
  | After | not ticked | not justified (the 4 confirmations) | 0.42 | 0.072 |
  | After | all ticked | justified | removed | removed |

  In every row: Anchor Reinf. Tension 0.048 (φN_r = 0.75 × 8 × 0.31 × 60 = 111.6 kip), Rebar Development 0.869, steel 0.145, pullout 0.114.
- **Verification:**
  - `node tests/check-syntax.mjs` passes.
  - `node tests/bpad-profis.mjs`: all 5 built-in cases are `same` (none has tension rebar), and the export checks pass.
  - The check case above was run headless on origin/main and on the working tree, with 0 page errors.
- **Open question for the engineer:** with the substitution, the tool also stops checking side-face blowout (§17.6.4); that behaviour predates this change. §17.5.2.1(a) speaks of the concrete breakout strength. Whether side-face blowout should stay checked is raised in the PR and not changed here.

## 2026-10-23 — SFB-1: side-face blowout stays checked when anchor reinforcement replaces the tension breakout (Tier 2, calc change, MORE conservative where it changes)
- **Engineer decision (2026-10-23):** §17.5.2.1(a) substitutes the anchor reinforcement for the concrete **breakout** strength only. Side-face blowout (§17.6.4), a separate failure at the head near an edge, stays checked.
- **Functions and anchor text:**
  - `comboCapacities`: tension-mode envelope, `if(!tSubst){` … `Side-face blowout (φNsb)`.
  - `allChecks`: both the governing-mode envelope (`push("sfb",…)`) and the per-combination table (`put("sfb",…)`).
  - The Strength Summary report rows: `Concrete Side-Face Blowout`.
  - The Summary note.
- **Before:**
  ```js
  if(!tSubst){ /* breakout */ ...; if(!sfb.na) tensionModes.push({label:"Side-face blowout (φNsb)", ...}); }
  ```
  With a justified substitution, side-face blowout was dropped from the envelope, from the §17.8 interaction, the Summary and the report.
- **After:**
  ```js
  if(!tSubst){ /* breakout only */ }
  if(!sfb.na) tensionModes.push({label:"Side-face blowout (φNsb)", ...});   // always
  ```
  The same split is made in `allChecks` (both places) and in the report rows. The Summary note now reads "Concrete breakout (tension) is not checked … Steel, pullout and side-face blowout are still checked."
- **Governing provision:** ACI 318-19 §17.5.2.1(a) (anchor reinforcement instead of the concrete breakout strength) and §17.6.4 (side-face blowout).
- **Check case:** the SUB-1 case with all four confirmations ticked, so the substitution is justified.
  - Before: Side-Face Blowout row absent.
  - After: Side-Face Blowout 0.072, the same value as without rebar.
  - Unchanged: Breakout (T) absent, Anchor Reinf. Tension 0.048, steel 0.145, pullout 0.114, interaction 2.134.
- **Verification:**
  - `node tests/check-syntax.mjs` passes.
  - `node tests/bpad-profis.mjs`: all 5 built-in cases are `same` (none has tension rebar).
  - The check case was run headless on origin/main and the working tree, with 0 page errors.

## 2026-10-23 — VT-1: closed ties enclosing the anchor group as shear anchor reinforcement; eligibility decided per leg from the geometry (Tier 2, new capability + calc change for the shear substitution gate)
- **Engineer request (2026-10-23):** a column pedestal with ties around all the anchors should count as shear anchor reinforcement. The engineer enters the geometry, and the app decides which ties are eligible.
- **New piece type `closedtie`:** new fields in `S.vRebar`, all additive with defaults, so no migration is needed:
  - `tieSets` (default 3);
  - `tieTop` (2.5 in, the depth of the top set to the bar centreline);
  - `tieSpacing` (3 in);
  - existing fields reused: `cover`, `size`, `grade`, `epoxy`.
- **Function:** `shearRebarIntercept(cc)`, new early branch `if(R.pieceType==="closedtie")`, inserted before "room behind the failure plane".
- **Model:**
  - The tie follows the pedestal outline at the cover. The legs that resist V are the two legs parallel to the shear, at t = ±(half-width − cover − d_b/2).
  - The reference row is the anchor row the governing shear-breakout case uses, i.e. the row at c_a1 from the governing edge (the back row when Case 2 governs).
  - For each tie set k (depth z) and side, a leg is effective only if all of these hold:
    1. **Placement:** z ≤ 0.5·c_a1, applied to the depth of the tie set. This is the engineer's reading for enclosing ties.
    2. **Crossing:** in front of the reference row, the shear breakout body has half-width and depth 1.5·x at distance x. A leg with lateral offset d_T (0 inside the span of the reference anchors) crosses the failure surface at x_c = max(d_T, z)/1.5, and must do so before the front corner: c_a1 − x_c − cover > 0.
    3. **Edge-side anchorage:** the closed corner around a longitudinal bar anchors the front end. This is the same treatment as a hairpin bend around the rod, and it is confirmed in the attestations.
    4. **Behind:** x_c + (reference row → back face) − cover ≥ ℓ_dh, because the back corner is a bend.
  - φV_r = 0.75 · n_eff · A_b · f_y.
- **Substitution gate:** shear now follows the same rule as SUB-1 on the tension side.
  - `rebarJustified("shear")`: legs that do not qualify become advisory `notes`.
  - Remaining blockers: no effective leg, a §25.2.1 clear-spacing clash, and the four confirmations.
  - Removed as blockers (those legs are already not counted): "leg extension does not fit" and "bend engaging the rod not confirmed".
  - In the compliance panel, the depth, behind and engages rows are advisory, and a new blocking row requires at least one creditable leg.
- **Display:**
  - Piece type option "Closed ties enclosing the anchor group", with inputs for the number of sets, the top-set depth, the vertical spacing, cover and epoxy. The hairpin-only inputs are hidden for ties.
  - A per-leg table, with each criterion and its value.
  - A worked derivation step (§6).
  - A plan view (CLOSED-TIE PLAN) showing the tie outline, the side legs coloured by verdict, the legs across V in grey, and a × at each crossing.
  - A section view showing each tie set with its verdict and crossing, plus the 0.5·c_a1 line.
  - The Summary row "Anchor Reinf. Shear (ties)", and a green Summary note when it replaces the shear breakout. Steel shear and pryout are still checked.
  - Tie-specific wording for the existing attestation keys (ack_bend, ack_perp, ack_devBoth), with no new keys.
- **Governing provision:** ACI 318-19 §17.5.2.1(b), R17.5.2.1(b), Fig. R17.5.2.1b (stirrups/ties enclosing the edge reinforcement); §25.4.3 (ℓ_dh).
- **Check case:**
  - Pedestal 24 × 24 × 36 in; default plate 18 × 18 with 2 × 2 anchors at ±6 in; default combinations (governing V = 16.16 kip).
  - #4 closed ties: 3 sets, top at 2.5 in, spacing 3 in, cover 2 in; ℓ_dh = 8.46 in.
  - The shear-breakout solve gives the +x edge with c_a1 = 18 in (Case 2, back row at x = −6), so 0.5·c_a1 = 9 in; t_leg = 9.75 in; d_T = 9.75 − 6 = 3.75 in.

  | Set | z (in) | x_c = max(3.75, z)/1.5 (in) | Behind = x_c + 6 − 2 (in) | Result |
  |---|---|---|---|---|
  | 1 | 2.5 | 2.50 | 6.50 < 8.46 | not counted |
  | 2 | 5.5 | 3.67 | 7.67 < 8.46 | not counted |
  | 3 | 8.5 | 5.67 | 9.67 ≥ 8.46 | **effective**; front 18 − 5.67 − 2 = 10.33 > 0 |

  - n_eff = 2; φV_r = 0.75 × 2 × 0.20 × 60 = 18.0 kip; DCR = 16.16/18.0 = 0.898.
  - With the four confirmations ticked, the substitution is justified: Concrete Breakout (V) (1.454 with no reinforcement) is removed. Pryout 0.238 is unchanged.
- **Hairpin regression (same pedestal, default hairpins):**
  - φV_r 18.0, DCR 0.898 and n_eff 2 of 8 are unchanged.
  - The gate reasons change only as described: the "not creditable" reason is now a note, the "bend not confirmed" blocker is gone, and the spacing clash still blocks.
- **Verification:**
  - `node tests/check-syntax.mjs` passes.
  - `node tests/bpad-profis.mjs`: all 5 built-in cases are `same`, and the export checks pass.
  - The tie and hairpin cases were run headless (origin/main against the working tree for the hairpins), with 0 page errors.
  - The plan and section were inspected in screenshots, and the print report builds.

## 2026-10-23 — PR-1: Pedestal Reinforcement input; §10.7.6.1.6 ties-at-anchor-bolts check; pedestal vertical bars as tension anchor reinforcement; closed-tie shear uses the pedestal ties (Tier 2, new checks)
- **Engineer request (2026-10-23):** add the pedestal tie check and the pedestal vertical bars, with the geometry entered once and the app deciding eligibility.
- **New saved group `S.ped`.** It is additive: `mergeState` fills the defaults, so no migration is needed. Fields:
  - `present`;
  - `barSize`, `nX`, `nY` (bars per face, corners included);
  - `tieSize`, `cover` (clear cover to the ties);
  - `tieSets`, `tieTop`, `tieSpacing`;
  - `barTop` (top of the vertical bars below the surface);
  - `intoFooting`, `footExt`, `grade`.

  New input section "7a. Pedestal Reinforcement".
- **New functions:**
  - `pedGeom()` places the perimeter bars at cover + tie Ø + bar Ø/2 from the faces, and the tie sets at tieTop + k·tieSpacing.
  - `pedTieCheck()` runs the §10.7.6.1.6 check.
  - `tRebarEff()` gives the effective tension-rebar inputs.
- **§10.7.6.1.6 check:**
  - Count the tie sets within 5 in of the top. Two are required for No. 4 or larger, three for No. 3; smaller than No. 3 fails.
  - The ties must enclose every anchor: anchor centre + d_a/2 inside the tie's inside face.
  - The ties must surround at least 4 longitudinal bars.
  - DCR = n_req/n. It is ∞ if the ties do not enclose the anchors, are smaller than No. 3, or surround fewer than 4 bars.
  - Shown as the Summary row "Pedestal Ties at Anchors" and as section 8 of the Concrete Embedment tab, with worked lines (§6).
- **Tension piece type `pedbars`:**
  - The legs are the pedestal bars at their true positions, and the bar size and grade come from `S.ped`.
  - The bar top is H − barTop. The bar bottom is −footExt into the footing, or 0 if `intoFooting` is off.
  - Every existing criterion applies unchanged: 0.5·h_ef placement, the GB-1 group surface, and development above and below.
  - `tensionRebarIntercept` and `tensionRebarCheck` now read `tRebarEff()`. For any other piece type it returns `S.tRebar` unchanged.
- **Shear `closedtie`:** when `S.ped.present`, the tie size, sets, top, spacing and cover come from `S.ped`. `shearRebarCheck` takes A_b from the intercept's bar.
- **Display:**
  - Input-summary lines for the tension and shear rebar and for the pedestal.
  - The tie outline in the tension plan.
  - In the elevation: bars running into the footing, clipped to the view; "bars continue … into the footing" in place of the ext-below dimension; the caption gives the bar count.
- **Governing provision:**
  - ACI 318-19 §10.7.6.1.6 (ties at anchor bolts in a column or pedestal).
  - §17.5.2.1(a), R17.5.2.1 and Fig. R17.5.2.1a (vertical bars as anchor reinforcement).
  - §25.4.2, §25.4.3 (ℓ_d, ℓ_dh).
- **Check case:**
  - Pedestal 24 × 24 × 58 in, h_ef = 18 in, default plate and anchors (2 × 2 at ±6 in), default combinations.
  - S.ped: 8 #6 bars (nX = nY = 3) at ±9.125 in (2 + 0.5 + 0.375); #4 ties, cover 2 in, 3 sets with the top at 2 in (raised to cover + d_b/2 = 2.25) at 3 in; bars stop 3 in below the top, 24 in into the footing.
  - **§10.7.6.1.6:** sets at 2.25, 5.25 and 8.25 in, so 1 is within 5 in against 2 required. DCR = 2.0, FAILS. The ties enclose the anchors and surround 8 bars.
  - **Pedestal bars (hooked top), tension anchors at x = −6:**
    - Bar (−9.125, −9.125): r = 4.42 ≤ 9.0, z_cross = 40 + 4.42/1.5 = 42.95, above 55 − 42.95 = 12.05 < ℓ_dh 15.54, so not counted.
    - Bar (−9.125, 0): d_s = 3.13, above 12.92 < 15.54.
    - Result: 0 of 8 counted, φN_r = 0. The substitution is not justified and Concrete Breakout (T) 0.450 stays.
  - **Closed ties from the pedestal (#4, sets 2.25 / 5.25 / 8.25, c_a1 = 18):** 2 of 6 legs effective (set 3), φV_r = 18.0 kip, DCR 0.898.
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - `node tests/bpad-profis.mjs`: on all 5 built-in cases, cc, capacities, checks and validation are identical. Only `.report` differs, and a line diff shows the only new lines are the "8. Pedestal Ties at Anchor Bolts" heading in each concrete section (not checked when the pedestal reinforcement is not entered).
  - The check case was run headless, with 0 page errors. The VT-1 tie case without S.ped is unchanged (φV_r 18.0, DCR 0.898).

## 2026-10-23 — DX-1: Export DXF (plan + section, R12, inches) (display/export only, no calculation change)
- **Engineer request (2026-10-23):** a DXF export for drafting.
- **New:**
  - a header button "Export DXF" (`btnExportDxf`);
  - `bpDxfWriter()`, an ASCII DXF R12 (AC1009) writer with CRLF line ends, layers, LINE, POLYLINE, CIRCLE and TEXT. It is adapted from `Gusset Plate Rating.html` GPDXF.write, duplicated per CLAUDE.md §3;
  - `bpExportDxf()`, which builds the drawing.
- **Content of the drawing:**
  - **PLAN** at the pedestal centre:
    - pedestal, plate, column (W outline, round or rectangle) and centrelines;
    - anchors and DG1 oversized holes, numbered;
    - pedestal bars and the tie outline;
    - tension reinforcement legs, on separate layers for counted and not counted;
    - shear hairpin legs, or the closed-tie outline;
    - the group breakout surface: its flat bottom, and where it leaves the concrete.
  - **SECTION** along x, to the right of the plan:
    - pedestal, plate and a column stub;
    - anchors with heads;
    - pedestal bars, drawn into the footing when that option is on;
    - tie sets and tension legs;
    - the group breakout polyline, clipped at the pedestal faces.
  - Notes listing the layers. All layers are prefixed BP-.
  - Plate-referenced items (anchors, plate, column, stirrup and hairpin legs) are offset by the plate offset. Pedestal-referenced items (pedestal bars, ties) are not.
- **Governing provision:** none (export only).
- **Check case:** the default project, and the PR-1 pedestal case with U-stirrups and closed ties.
  - Both files read back in ezdxf 1.4.4 with 0 audit errors and 0 fixes.
  - Entity counts:
    - default: POLYLINE 8, LINE 7, CIRCLE 8, TEXT 12;
    - pedestal case: POLYLINE 9, LINE 15, CIRCLE 24, TEXT 12.
  - Rendered through the ezdxf SVG backend and inspected.
  - The button's download is named `Untitled.dxf`.
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - `node tests/bpad-profis.mjs`: all 5 built-in cases are `same`, and the export checks pass.
  - 0 page errors.

## 2026-10-23 — GFX-A: 3-D view with every reinforcement layer and both breakout bodies; shear plan clipped to the concrete, reference row and c_a1 (display only, no calculation change)
- **Engineer request (2026-10-23):** graphics items 1 (3-D) and 6 (shear plan), approved with the other graphics items; done as the first of four PRs (GFX-A … GFX-D).
- **Saved data (§5, additive):** `S.ui.layers3d = {tRebar, vRebar, ped, breakout}`, default all `true`, added to `defaultState()`.
  - `mergeState` fills missing keys: `out.ui.layers3d=Object.assign({},d.ui.layers3d,(st&&st.ui&&st.ui.layers3d)||{})`.
  - Migration: a save without `ui.layers3d` whose old single 3-D "Rebar" layer was off (`_vis3.show.rebar===false`) keeps the tension legs and the breakout body off (`tRebar = breakout = false`); that layer held exactly those two things.
  - The existing switches and opacities stay where they were, in `S._vis3` (concrete, grout, plate, anchors, loads, dimensions, axes). Nothing is renamed or removed; the old `rebar` key is left in old saves and ignored.
- **`build3D()` — anchor text `const groups={concrete:new THREE.Group()`:**
  - Before: `…anchors:new THREE.Group(),rebar:new THREE.Group(),loads:…`.
  - After: `…anchors:new THREE.Group(),tRebar:new THREE.Group(),vRebar:new THREE.Group(),ped:new THREE.Group(),breakout:new THREE.Group(),loads:…`.
  - Canvas height `H=520` → `H=640`.
- **`build3D()` — the block `(function drawRebar3D(){ … })();` (anchor text `/* ---- TENSION ANCHOR REINFORCEMENT`) is replaced by the block `/* ---- REINFORCEMENT AND BREAKOUT BODIES (GFX-A, 2026-10-23)`.** Helpers `rod`, `path3`, `knot` at build3D scope. It draws:
  - **Pedestal reinforcement (`ped`)** from `pedGeom()`: the bars from −footExt (or 0) to H − barTop, and each tie set as a closed loop at the tie centreline (±tieHx, ±tieHy) at depth z_k. Blue-grey (0x546e7a). Not drawn here when the bars ARE the tension reinforcement (`tRebarEff().isPed`) or the ties ARE the shear ties (`icV.isTie && icV.usePed`): those are drawn coloured in their own layer, not twice.
  - **Tension rebar (`tRebar`)** from `tensionRebarIntercept(CC)`, as before: green counted, red crosses but not counted, grey never reaches the surface; a sphere at z_cross; top bend for two-leg pieces, bottom bend only for a closed tie. Change: pedestal bars (`pedbars`) are no longer shifted by the plate offset (they are pedestal-referenced; the DXF export already did this).
  - **Shear rebar (`vRebar`)** from `shearRebarIntercept(CC)`:
    - hairpins and bars: each leg from the leading row back by `availBehind` at its depth z; colour as the hairpin plan (green `L.eff`, red `L.fits` but not counted, grey does not fit); a hairpin's bend as a half circle around the rod toward the edge (green if both legs count, else 0x8d6e00); the hook stub at the back end when `hookEnd`. Plate offset applied.
    - closed ties: per set k at z_k, the two legs parallel to V coloured by that set's verdict, the legs across V grey, a sphere at each crossing (`lead + xCross`). Pedestal frame (no offset).
  - **Breakout bodies (`breakout`):**
    - the GB-1 tension body (same geometry as before: `breakoutRing` from `ic.hulls`, flat bottom at `coneZ`), now opacity 0.24 (was 0.14), the flat bottom filled at 0.45, outlines solid dark red;
    - NEW: the shear breakout half-pyramid (orange, 0xd35400, opacity 0.22) from the reference row (below) to the governing edge: on the top face a trapezoid opening 1.5·c_a1 beyond the outer anchors of the row, on the edge face a band 1.5·c_a1 deep (limited to H), the failure surface between them; clipped to the pedestal by `clipSolid3()`.
- **`build3D()` — framing (anchor text `let ang=0,drag=false`):** new `target`, `place()` and `fit()`. `fit()` projects a sample of the drawn vertices of the visible layers, pans the target to centre them and scales the distance until they fill ~90 % of the view (iterated). Before: aim at the plate top, distance from a fixed reach estimate; the model filled about the middle third. `three3D.fit()` resets the orbit to the isometric default and fits.
- **`buildVisualTab()`:** the layer toggles are Concrete, Grout, Plate/column, Anchors, Tension rebar, Shear rebar, Pedestal reinforcement, Breakout bodies, Loads, Dimensions, Axes (before: … Anchors, Rebar, Loads …), plus a "Fit view" button. A second note gives the colour key. The toggles of the four new layers read and write `S.ui.layers3d`; the others `S._vis3.show` as before.
- **New helpers before `drawHairpinPlan`:**
  - `shearBodyGeom(ic)`: the reference row of the governing shear breakout case, in the pedestal frame — the anchor row at c_a1 from the governing face (c_a1 from `shearRebarIntercept` → `comboCapacities().sbk`); if no row matches (c_a1 limited by §17.7.2.1.2), the row at the combination's critical-row set-back `vCaseOffset`. Returns u (toward the edge) and t (along it) of the row, its outer anchors, the face, and whether it is the back row.
  - `clipSolid3(faces, planes)`: clips a convex solid (list of planar faces) by axis-aligned half-spaces and caps the cut.
- **`drawHairpinPlan()` — shear plan:**
  - Breakout trapezoid. Before (anchor text `const halfW=1.5*ic.ca1;`): rear corners at the LEADING row, front corners at `edgeN` moved in to `min(1.5·c_a1, c_a2)`, drawn in the plate frame (`XP`, `YP`). After: rear corners at the REFERENCE row (`shearBodyGeom`), front corners 1.5·c_a1 beyond the row's outer anchors at the face, the polygon clipped to the pedestal (the splayed side stops at the side face and runs along it), drawn in the pedestal frame (`X`, `Y`).
  - The failure-plane line is drawn through the reference row (was: the leading row), clipped to the concrete.
  - New: label "reference row: back row (Case 2)" / "front row" / "anchor row", and a c_a1 dimension from the reference row to the governing face, outside the side face. Where §17.7.2.1.2 limits c_a1 the label also gives the geometric row-to-edge distance.
  - Closed ties: the front and back legs (across V) solid dark grey 2.6 (were light grey 2.2), named "front leg" / "back leg" outside the pedestal on a dotted leader; the "n of m tie legs effective" count moved under the title (it sat on the front leg and the shear arrow).
  - Legend line: "shaded = breakout body, reference row → +x edge (1.5·c_a1 = … beyond its outer anchors), clipped to the concrete".
  - The 0.5·c_a1 bands, the hairpin legs and the ≥ ℓ_d note are unchanged (leading row, as the check places them).
- **Governing provision:** none changed. The drawn shear body follows ACI 318-19 §17.7.2.1 and Fig. R17.7.2.1b (half-pyramid 1.5·c_a1 from the critical row; Case 2 = back row); the tension body GB-1 (Fig. R17.5.2.1a).
- **Check case (display):**
  - Pedestal 24 × 24 × 58, h_ef 18, S.ped #6 3 × 3, #4 ties cover 2, 3 sets at 2 (2.25) / 3; tension `pedbars`, shear `closedtie`. Shear to +x, c_a1 = 18 from the back row x = −6 (Case 2) to the face x = 12: the plan shows the body from x = −6, 27 in beyond y = ±6, clipped at y = ±12, and "c_a1 = 18.00″". 3-D: tie set 3 legs green, sets 1–2 red (table: 2 of 6, set 3), legs across V grey; the 8 pedestal bars coloured as tension legs (0 of 8 counted; 5 cross, 3 grey), no blue-grey duplicates.
  - Default pedestal 30 × 30 × 36, 4 × 2 anchors (plate 24 × 18), U-stirrups qty 2, hairpins: c_a1 = 12 from the back row x = 3 (Case 2) to x = 15; the trapezoid reaches the ±15 side faces and runs along them; hairpin legs (0 of 8 counted) red with mixed bends.
  - Shear toward −y with a plate offset x = 3 (2 × 3 anchors, group hairpin): reference row y = 0, c_a1 = 15, body clipped at x = ±15 in the pedestal frame.
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - `node tests/bpad-profis.mjs`: all 5 built-in cases `same` (cc, capacities, checks, validation and the report text); export checks pass.
  - The three test projects above, origin/main vs this branch: `computeAll()`, every combination's capacities, `allChecks()`, `VALIDATION`, `tensionRebarIntercept` and `shearRebarIntercept` identical; report text identical.
  - Migration and toggles checked headless: an old save with `_vis3.show.rebar=false` loads with tension rebar and breakout off; a partial `layers3d` is filled; a toggle writes `S.ui.layers3d` and survives a rebuild.
  - Screenshots of every changed view, 0 page errors.

## 2026-10-23 — GFX-B: both orthogonal sections with a section-cut selector; plan dimensions; leg-to-anchor distances (display only, no calculation change)
- **Engineer request (2026-10-23):** graphics items 2 (sections) and 3 (dimensions), the second of four PRs.
- **Saved data (§5, additive):** `S.ui.secCut = {A:"all", B:"all"}` in `defaultState()`. `A` is the tension Section A-A, `B` is B-B. Each value is `"all"` (projected), or the coordinate of an anchor row. A missing or stale value reads as `"all"` (`bpCutOf`), so no migration is needed.
- **New helpers before `drawRebar`:**
  - `bpCutRows(ax)`: the distinct anchor coordinates along one axis, in the plate frame, as the rebar views draw them.
  - `bpNearestRow(v, rows)`.
  - `bpCutOf(key, rows)`.
- **`drawRebar(body, kind, opt)` (anchor text `function drawRebar(body,kind`), tension only.** `opt = {axis:"x"|"y", cut:null|row}`. A call without `opt` draws exactly the view as before: A-A, projected.
  - **Axis:** `hc()` / `oc()` read the in-page and out-of-page coordinate. `spanPed` is `C.By` for B-B. The anchors are the intercept's tension anchors, `anchorRestraint` (before: `rows[].xs`, which are x only). The legs, z_cross ticks and bends are drawn at `hc()`. Before, they were drawn at `.x`.
  - **Bends:** `bendIntoPage = isPair && (axY? orient==="x" : orient==="y")`. Before: `orient==="y"`.
  - **Cut:** an object is in the cut when its nearest anchor row is the chosen row. Objects outside the cut are drawn first, at opacity 0.2.
    - The breakout surface is the true profile along the cut line: `z = min(coneZ + breakoutDist(P, hulls)/1.5, H)`, sampled in 160 steps. This is the same function the check uses.
    - With no cut, the GB-1 silhouette is drawn as before.
  - **Overlap order:** where legs superimpose in a projection, counted legs are drawn on top, then crossing legs, then the rest.
  - **Pedestal reinforcement:** the pedestal ties, and the pedestal bars when they are not the tension legs, are drawn light grey (#8a9aa6).
  - **Title:** a section title, e.g. "SECTION A-A — along x, looking +y — cut at the anchor row y = −6.00″ (others dimmed)". The axis triad is `elevX` for B-B.
  - **Spacing dimension:** it now uses the distinct leg positions in the cut and is labelled with the distance drawn. Before, it took the middle two legs in list order, which could be the same position in two rows, and it was always labelled with the input spacing.
- **Piece pairing (display fix):** the two legs of a 2-leg piece are now its two consecutive entries in the intercept's leg list. Piece numbers restart in every row, so keying by the number joined the pieces of different rows. The effect was:
  - in the elevation, one wide U across the rows;
  - in the plan, no stirrup outline;
  - in the 3-D view, no bends.

  Changed in `drawRebar`, `drawRebarPlan` (anchor text `(ic.bars||[]).forEach((b,i)=>`) and `build3D` (anchor text `icT.bars.forEach((b,i)=>`).
- **`buildTRebarTab` → card "3. Rebar Layout":** two selectors are added, "Section A-A (along x) cut at" and "Section B-B (along y) cut at". Each offers "all anchors and legs, projected" or an anchor row. The card then draws A-A and B-B. The warning box still uses A-A's fit result, unchanged.
- **Shear:**
  - New `drawShearFace(body)`, Section B-B. It shows the governing edge face from outside, looking along V. It draws:
    - the projected area A_Vc, with width × depth = A_Vc labelled from `comboCapacities().sbk`;
    - the anchors, projected;
    - every leg in section at its t and depth, coloured by its verdict;
    - for ties, the front leg as a grey bar, the tie sets and the 0.5·c_a1 line;
    - for hairpins, the 0.5·c_a1 bands.

    It is added to the Shear Rebar tab under "Section B-B — the governing edge face".
  - The existing shear section gets the title "SECTION A-A — along V, toward the +x edge …".
  - The shear sections are projected and have no cut selector. B-B separates the legs that superimpose in A-A.
- **Plan dimensions, new `bpPlanDims(s, o)` before `drawRebarPlan`:**
  - A chain along x above the pedestal (face → anchor columns → face) and along y to its left. A label that would run into its neighbour is staggered one tier out.
  - The plate B and N on a second tier.
  - In the tension plan, the clear-cover envelope (dashed) and a "clear cover" dimension.
  - The edge-distance labels use the values from `anchorGeom()` (ca_x_neg …, with the plate offset and a c_a override included; "(override)" is added when it is set). Spacings are the distances drawn.
  - Tension plan labels: "c_a". Shear plan labels: "c_a2" to the faces along the governing edge, "c" to the others; c_a1 stays the GFX-A dimension from the reference row.
  - `drawRebarPlan`: H 460 → 500, with the pedestal lowered. The chosen section cuts are marked A–A / B–B.
  - `drawHairpinPlan`: H 470 → 520, with the pedestal lowered. Anchor circles are reserved in the label placer. The reference-row label for an edge along y now sits inside, clear of the anchors. The tie front/back-leg labels moved out beyond the dimension tiers.
  - `makeTagPlacer()` gains `.reserve(x1, y1, x2, y2)`.
- **Click panels:**
  - **Tension leg:** new row "Distance to that anchor: Δx, Δy, r = √(Δx² + Δy²), and d_s to the flat bottom". The anchor is now taken from the intercept's own list of tension anchors (`anchorRestraint[nearIdx]`) and numbered as in the anchor key. Before, `nearIdx` indexed the governing combination's anchor list, which could name another anchor when the maximum-tension combination is a different one.
  - **Shear leg:** new row "Distance to its anchor": the anchor number and coordinates, |t − t_a|, and for ties the crossing in front of the anchor and the depth.
- **Governing provision:** none changed. The sections follow Fig. R17.5.2.1a (GB-1 surface) and §17.7.2.1.3 / Fig. R17.7.2.1b (A_Vc).
- **Check case (display):**
  - 4 × 2 anchors (x = −9, −3, 3, 9; y = ±6), pedestal 30 × 30 × 36, U-stirrups, qty 2, orient y.
    - A-A cut at y = −6: the only tension anchor in that row, x = −9, is drawn full and x = −3, 3 are dimmed. The legs at x = −12 and −6 are full. The profile is a V from x = −9 at the head plane (z = 24), reaching the top at x = 9 (1.5 · 12 = 18 from the anchor) and the −x face at z = 26.
    - B-B projected: four separate U's (before: one U from y = −8 to 8). The spacing dimension reads 8.00″ (legs at ±4).
    - Plan chain: c_a 6.00, s 6.00 ×3, c_a 6.00 along x; c_a 9.00, s 12.00, c_a 9.00 along y; plate 24 × 18.
  - The leg 1A panel reads: anchor 1 (−9, −6), Δx = −3.00, Δy = −2.00, r = 3.61″ (table r = 3.61). Tie set 1 leg A: anchor 1 (−6, −6), |t − t_a| = 3.75″, crossing 2.50″ in front at depth 2.50″.
  - Pedestal case (24 × 24 × 58, closed ties): the B-B face shows A_Vc = 24.00 × 27.00 = 648.0 in² (sbk), set 3 green, sets 1–2 red.
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - `node tests/bpad-profis.mjs`: all 5 built-in cases `same`, report included.
  - On the three graphics test projects, origin/main vs this branch, every result is identical, including both intercepts and the report text.
  - The panels were clicked headless. Screenshots were checked. 0 page errors.

## 2026-10-23 — GFX-C: anchor force map; labels through collision checks; 9 px minimum text size (display only, no calculation change)
- **Engineer request (2026-10-23):** graphics items 4 (force map) and 5 (labels). This is the third of four PRs.
- **Saved data:** none.
- **New `drawForceMap(body, c)`**, placed before `anchorForceTable`. It is called in `buildAnchorTab`, card "Anchor Layout & Resulting Forces", between the anchor key and the force table. Anchor text: `drawForceMap(body,c);   /* GFX-C`. It draws a plan of the plate for the detailed (selected) combination:
  - **Anchors:** each anchor is shaded by its axial force from `c.perAnchor[i].t` (red = tension, green = compression, intensity ∝ |T_i|/max) and labelled T = … / C = …. A tension scale bar is shown.
  - **Neutral axis:** the line `w = a + b·x + c·y = 0` from `c.na.plane`.
  - **Bearing stress block:** the compression polygon, shaded by a gradient from 0 on the neutral axis to the most compressed corner. This follows `naAnchorForces`: σ = K_c·(−w), linear in w. Isostress lines are drawn at 25 / 50 / 75 % of the peak, and labelled only when they are at least 16 px apart.
  - **Peak and resultant:** the peak `c.na.smax` at that corner, and the resultant `c.na.C` at (`c.na.xc`, `c.na.yc`).
  - **Other cases:**
    - no moment: uniform bearing, `c.na.C`, with DG1 f_p = `c.resX.q`;
    - open stand-off: "no bearing under the plate";
    - elastic model: a note referring to DG1 on the Base Plate tab.
  - **Not recomputed:** no force or stress. The solver's own plane is evaluated only to place the shading and the lines.
- **`txt()`:** before, `const fsz=size||11;`. After, `const fsz=Math.max(size||11,9);`. No drawing text is below 9 px, on screen or in print.
- **New `svgFitText(s)`**, called first in `svgWithControls`. An upright label whose estimated box (0.5·font-size per character) crosses the left or right edge is slid back inside.
- **`drawRebar`:**
  - H 440 → 480.
  - Caption rows:
    - tension: legend at H−45 and H−32, caption at H−16, the cover-warning line at H−58 (it shared the legend row);
    - shear: the caption is split into the description at H−30 and the verdict at H−16 (one line ran past both edges).
  - The axis triad moved to the top left (34, 62). At the bottom, its origin note ran into the caption.
  - The "breakout uses h_ef' = …" note moved under the title. It was centred on the third dimension tier and ran off the right edge. It now also states the h_ef used by the check and the drawing.
  - **c_top** moved to a third tier outside the right face, on a leader, when it fits. Otherwise it stays where it was. It sat among the bars and the z-datum label.
  - **"flat at the head plane across the anchors"** moved below the bar bottoms, or below the pedestal when the bars run to the base, on a dotted leader. It sat across the bars.
  - **Closed-tie section:** the set labels and "0.5·c_a1 = … below the top" go through one `makeTagPlacer` outside the left face, with the z = H label reserved. The 0.5·c_a1 label sat on a tie line. "top set" moved to the outer right tier; it sat on the H dimension.
  - **Hairpin section:**
    - "behind = …" moved above the top face, on extension lines;
    - the depth and stack dimensions use horizontal labels on leaders (the rotated depth label ran off the top);
    - "failure plane" moved right of the plane;
    - the title was shortened (it ran under the zoom buttons).
- **`drawHairpinPlan`:**
  - The leg tags (6.5 → 9 px) go past the BACK end of each leg. At the plane end they sat on the bends and on each other.
  - The "≥ ℓ_d" label goes on the far side of its dimension line from the leg, through the placer.
- **Print report (`buildPrintReport`):** the PDF of the 4 × 2 U-stirrup / hairpin project was printed headless (Letter, print media; 50 pages) and the figure pages were rendered and inspected. No figure is clipped.
- **Governing provision:** none changed.
- **Check case (display):**
  - Combination "Vy" (P = +10, Vx = 2, Vy = −15, Mx = 200 kip-in), plate 18 × 24, 2 × 3 anchors.
  - The force map shows anchors 5 and 6 at T = 6.12 kip and 3 and 4 at T = 3.01 kip (the per-anchor table gives the same), and anchors 1 and 2 at 0.
  - The neutral axis runs just above the bottom row. σ_max = 0.269 ksi and C = 8.25 kip over 60.5 in².
  - Hand check: ΣT − C = 2(6.12 + 3.01) − 8.25 = 10.01 ≈ P = 10.
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - `node tests/bpad-profis.mjs`: all 5 built-in cases are `same`, and `.report` is identical.
  - On the three graphics test projects, every result and the report are identical.
  - Every drawing was screenshotted (input plan and elevations, anchor key, force map, breakout, tension plan and sections, shear plan and sections) for the default, pedestal, 4 × 2 and −y shear projects, with 0 page errors.

## 2026-10-23 — GFX-D: Detail Sheet tab — one printable page with plan, both sections, rebar schedule and check summary (display only, no calculation change)
- **Engineer request (2026-10-23):** graphics item 7. This is the last of four PRs.
- **Saved data:** no new key. `S.print.sections.tabDetail` is written only when the report option is ticked. It is opt-in like the appendices: a missing key means the sheet is not in the calculation report.
- **New tab "Detail Sheet" (`tabDetail`):**
  - **Where it is wired:** `TABS()` adds it after the rebar tabs; `buildOutput` and `buildOutputInto` call `buildDetailTab`.
  - **Print settings:** in `openPrintSettings` (the `optIn` test, and the `est()` count) and `BPAD_OPTIN` in `buildPrintReport`, it is an appendix that prints only when ticked. The default calculation report is unchanged.
- **New `buildDetailTab(pg)`.** The tab shows a header line (project, pedestal, f′c, plate, anchors, h_ef) and a 2 × 2 grid:
  - **Figures in three cells,** using the compact versions of the existing drawing functions:
    - with tension reinforcement: `drawRebarPlan`, then `drawRebar` A-A and B-B, with the cuts chosen on the Tension Rebar tab;
    - otherwise, with shear reinforcement: `drawHairpinPlan`, the shear `drawRebar` and `drawShearFace`;
    - otherwise: `drawPlan` and `drawElevation` x and y, at full drawing size (see the open item).
  - **The rebar schedule in the fourth cell.**
  - **Below the grid, a check summary** from `allChecks()`: label, reference, D/C and status, in two columns.
- **"Print this sheet (one page)" button.** It calls `bpPrintSheet()`, which:
  - copies the sheet into `#printReport`;
  - applies the report page CSS (`bpadApplyPageCSS`): letter portrait with the title-block header;
  - prints.
- **New `bpRebarSchedule()`.** It builds one row per mark, size, shape, length and verdict. The columns are mark, size, quantity, shape, approximate length and counted / not counted.
  - **Lengths:** the centreline lengths of the straight segments and bends as drawn, from the same geometry the checks use. Hooks and bend allowances are not added.
    - U-stirrup: 2·(bar top − bar bottom) + gauge (top bend when hooked at the top).
    - Closed stirrup: 2·leg + 2·gauge.
    - Straight bar or pedestal bar: the leg.
    - Hairpin: 2·available behind + π·gauge/2.
    - Closed tie: 2·(2u_F) + 2·(2t_L).
    - Pedestal bar: (H − barTop) + footExt.
    - Pedestal tie: 4·tieHx + 4·tieHy.
  - **Counted:** from the per-leg verdicts. A piece is counted when all its legs are counted. A tie set is counted when its legs parallel to V are counted.
  - **Pedestal rows:** pedestal bars and ties are listed as P1 / P2 unless they are themselves the tension bars or the shear ties.
- **Compact option** (`opt.compact`, detail sheet only):
  - **Canvas sizes:**
    - `drawRebarPlan(body,opt)`: 380 × 320;
    - `drawRebar(body,kind,opt)`: 380 × 320, pad 56;
    - `drawHairpinPlan(body,cGov,opt)`: 380 × 320;
    - `drawShearFace(body,opt)`: 380 × 320, pad 56.
  - **Left out:** the captions, legends and click panels (the sheet's notes replace them).
  - **Titles:** shortened.
  - **Axis triad:** dropped from the sections; their titles name the axis.
  - **`bpPlanDims`:** new `o.noPlate`, which leaves out the plate tier (the header gives the plate size).
  - **No compact option:** the full-size views are drawn exactly as before.
- **CSS:** `.bpSheet` (max-width 7.3 in), `.bpSheetHd`, `.bpSheetGrid`, `.bpSheetCell`, `.bpSheetH`, `.bpSheetNote`, and the sheet table sizes (8.5 pt).
- **Governing provision:** none changed.
- **Check case (display):**
  - **Pedestal 24 × 24 × 58, `pedbars`, closed ties:**
    - T1: #6 × 8, pedestal vertical bar 79.0 in (55 − (−24)), not counted. The table gives 0 of 8.
    - V1: #4 × 1, closed tie 19.50 × 19.50, 78.0 in (2·(2·9.75)·2), counted (set 3).
    - V2: #4 × 2, closed tie, not counted. The table gives 2 of 6 legs (set 3).
  - **4 × 2 anchors with U-stirrups and hairpins:**
    - T1: #5 × 4, U-stirrup 40.0 in (2·(34 − 16) + 4).
    - V1: #4 × 4, hairpin 30.3 in (2·12 + π·4/2).
    - Both not counted.
  - **One page:** the sheet printed alone to PDF (Letter, print media) is 1 page for all 5 test projects (default, pedestal, 4 × 2, −y shear, closed ties only).
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - `node tests/bpad-profis.mjs`: all 5 built-in cases `same`, report included. The sheet is opt-in, so the default report is unchanged.
  - On the three graphics test projects, every result and the report are identical.
  - With the report option ticked, the report ends with "Appendix: Detail Sheet".
  - 0 page errors.
- **Open item:** for a design without reinforcement the sheet shows the input plan and both elevations. Those views are 900 px wide and have no compact version, so on the page their text is about 4 px. Options: a compact plan and elevations, or a full-width plan on the sheet.

## 2026-10-24 — HP-1: hairpins / shear bars are measured from the reference anchor row of the governing breakout case (Tier 2, calc change, MORE conservative where it changes)
- **Engineer request (2026-10-24):** approved after GFX-A showed the mismatch.
- **Problem.** In `shearRebarIntercept`, the hairpin / bar branch (not the closed-tie branch) used the leading row (`lead`) for two things:
  - the failure plane that the development "behind" is measured from;
  - the 0.5·c_a1 placement test.

  But `ca1` comes from the governing shear-breakout case. When Case 2 governs (Fig. R17.7.2.1b, the back row), the failure surface starts at the back row, c_a1 from the edge. So the leg length behind the leading row was credited as development behind a plane it may not even reach.
- **Where:** `shearRebarIntercept`, non-tie branch.
  - Anchor text before: `/* room behind the failure plane, inside the pedestal, less cover */`.
  - Anchor text after: `/* HP-1 (2026-10-24, engineer)`.
- **Before:**
  ```js
  const roomBehind=Math.max(0,(halfSpanN + lead) - cover);
  const extBehind=Math.max(R.extBehind||0,0);
  const availBehind=Math.min(extBehind, roomBehind);
  …
  L.dT=Math.min(...leadPts.map(p=>Math.abs(projT(p)-L.t)));
  ```
- **After** (the same reference row as the VT-1 tie branch):
  ```js
  const tolRef=0.05+0.02*Math.max(g.sx||1,g.sy||1,1);
  const uRef0H=halfSpanN-ca1;
  let refPtsH=pts.filter(p=>Math.abs(projN(p)-uRef0H)<tolRef), uRefH=uRef0H;
  const refIsLead=(!refPtsH.length || Math.abs(uRef0H-lead)<tolRef);
  if(refIsLead){ refPtsH=leadPts; uRefH=lead; }
  const roomBehind=Math.max(0,(halfSpanN + lead) - cover);
  const extBehind=Math.max(R.extBehind||0,0);
  const legLen=Math.min(extBehind, roomBehind);
  const legEnd=lead-legLen;
  const availBehind=refIsLead? legLen : (uRefH-legEnd);
  …
  L.dT=Math.min(...refPtsH.map(p=>Math.abs(projT(p)-L.t)));
  ```
- **What changes and what doesn't:**
  - The legs stay where they are detailed: they start at the leading row and wrap its anchors.
  - Development behind the plane is now the length of leg behind the reference plane. A leg that ends at or in front of the plane does not cross the failure surface and is not counted. Its reason reads "the leg ends … the failure plane through the reference row".
  - The lateral 0.5·c_a1 offset is measured to the reference-row anchors.
  - Edge-side anchorage is unchanged: the bend engaging the rod, or ℓ_d within c_a1 − cover.
  - `devDCR = reqBehind/availBehind` is unchanged in form; it is ∞ when availBehind ≤ 0.
  - New return fields: `uRef`, `refIsLead`, `refTs`, `legLen`, `legEnd`.
- **Show the work:** `shearRebarCheck`, step "Failure surface, proximity and development", gains lines when the reference row is not the leading row:
  - u_ref = h/2 − c_a1;
  - u_end = u_lead − min(ℓ_ext, room);
  - available behind = u_ref − u_end;
  - the lateral limit is measured to the reference-row anchors.
- **Drawings:**
  - Legs are drawn with their length `legLen`, from their own row: DXF, the hairpin plan, the shear section, the 3-D view, and the Detail Sheet schedule length. Before, they were drawn with `availBehind`.
  - The section draws the failure plane and wedge at `uRef`, and the "behind" dimension from the leg end to that plane. When the legs end in front of it, the section says so.
  - The hairpin plan draws the 0.5·c_a1 bands around the reference-row anchors, and the ≥ ℓ_d dimension from the reference plane.
- **Governing provision:**
  - ACI 318-19 §17.5.2.1(b) and R17.5.2.1(b): anchor reinforcement for shear must be developed on both sides of the breakout surface and placed close to the anchor.
  - §17.7.2.1 and Fig. R17.7.2.1b, Case 2: the failure surface is projected from the critical anchor row, with c_a1 measured from it.
- **Check case:** pedestal 30 × 30 × 36, plate 24 × 18, 4 × 2 anchors (x = −9, −3, 3, 9; y = ±6), #4 hairpins, 2 per leading anchor, depth 3, ext_behind 12, default combinations.
  - The governing shear combination is 0.9D+1.0W, V = 16.155 kip toward +x. Case 2 governs: the reference row is x = 3, c_a1 = 15 − 3 = 12. The leading row is x = 9.
  - **(a) As entered (bend not marked as engaging the rod):**
    - Before: available behind = min(12, 15 + 9 − 2 = 22) = 12 ≥ ℓ_d = 12. Every leg still fails on the edge side (10 < 12). 0 of 8, φV_r = 0, DCR ∞.
    - After: u_end = 9 − 12 = −3, available behind = 3 − (−3) = 6 < 12. 0 of 8, φV_r = 0, DCR ∞.
    - The shear breakout is unchanged: Condition B, φ = 0.70, φV_cbg = 11.732 kip, DCR 1.377.
  - **(b) Same design with the bend engaging the rod:**
    - Before: 4 of 8 legs (the other 4 clash, §25.2.1). φV_r = 0.75 × 4 × 0.20 × 60 = 36.0 kip, DCR = 16.155/36.0 = 0.449. The intercept passes, so Condition A applies: φ = 0.75, φV_cbg = 12.570 kip, Concrete Breakout (V) DCR 1.285, interaction 1.563.
    - After: available behind 6 < 12, so 0 of 8, φV_r = 0, DCR ∞. Condition B: φ = 0.70, φV_cbg = 11.732 kip (= 12.570 × 0.70/0.75), Concrete Breakout (V) DCR 1.377, interaction 1.748.
  - **(c) As (b) with ext_behind = 18:** the legs end at 9 − 18 = −9, available behind = 3 + 9 = 12 ≥ 12. 4 of 8, φV_r = 36.0, DCR 0.449, unchanged from before.
  - **(d) Default project with hairpins and the bend engaging:** 2 × 2 at ±6, pedestal 30, Case 2, c_a1 = 21 from x = −6.
    - Before: 4 of 8, φV_r 36.0, DCR 0.449; Condition A, φV_cbg 15.371, Concrete Breakout (V) DCR 1.051.
    - After: the legs (6 → −6) end exactly at the reference plane: 0 of 8, DCR ∞. Condition B, φV_cbg 14.346, Concrete Breakout (V) DCR 1.126.
- **Regression:**
  - `node tests/bpad-profis.mjs`: all 5 built-in cases `same`, report included. None of them has shear reinforcement.
  - On the three graphics test projects, everything is identical except the shear intercept of the 4 × 2 project (case (a) above; nothing downstream changes).
  - A sweep of 112 hairpin / bar designs (7 anchor grids × 4 pedestals × 4 load sets; hairpin and bar; per anchor and group; bend engaging on and off; hooked end; ext 12/18/30; welded plate), origin/main vs this branch:
    - every one of the 54 designs whose reference row is the leading row (Cases 1 and 3, single row) gives identical intercept, check, capacities and `allChecks`;
    - all 58 Case 2 designs change in `availBehind`; some also in n_eff, DCR and Condition A, as above.
- **Open items:**
  - The reference-row search uses `halfSpanN − ca1` in the plate frame without the plate offset, exactly as the VT-1 tie branch does. With a plate offset it misses the row and falls back to the leading row, which is the old behaviour for hairpins. The same applies when c_a1 is limited by §17.7.2.1.2. Both branches would need the offset-aware row (as `shearBodyGeom` finds it for the drawings) to fix this; that needs a decision.
  - Edge-side anchorage (c) is still checked from the leading row with c_a1 − cover, as instructed.

## 2026-10-24 — GFX-F: Detail Sheet without reinforcement — full-width plan and compact elevations at print size (display only, no calculation change)
- **Engineer request (2026-10-24):** this is the GFX-D open item.
  - With no reinforcement, the sheet used the input-tab drawings (`drawPlan`, `drawElevation`). They are 900 px wide, so on the page their text printed at about 4 px.
  - The request: put the plan across the full width with the elevations below it, so the text prints at 9 px or more.
- **New functions,** placed before `bpRebarSchedule`:
  - `drawSheetPlan(body)`, 700 × 320. It draws:
    - pedestal, plate, column footprint and the numbered anchors;
    - the `bpPlanDims` chains: c_a to each face from `anchorGeom()` (plate offset and override included), anchor spacings, and plate B / N;
    - By and Bx;
    - the column name.
  - `drawSheetElev(body, view)`, 348 × 270. It draws:
    - pedestal, grout, plate (above an open stand-off gap when there is one), and a column stub with the column width in that view;
    - the anchors to the head at H − h_ef;
    - H, h_ef, t_p, the grout thickness, and Bx or By.
  - Both are drawn at the size they print: the full page width (7.3 in = 700 px) and half of it. No text is below 9 px.
- **`buildDetailTab`, branch with no reinforcement.**
  - Before:
    ```js
    drawPlan(cell()); drawElevation(cell(),"x"); drawElevation(cell(),"y");
    ```
  - After:
    ```js
    const cp=cell(); cp.style.gridColumn="1 / span 2"; drawSheetPlan(cp);
    drawSheetElev(cell(),"y"); drawSheetElev(cell(),"x");
    ```
  - The schedule cell spans both columns. When there is no reinforcement, the schedule is one line: "Rebar schedule: no reinforcement entered."
- **Unchanged:** the input-tab drawings and the sheets with reinforcement.
- **Governing provision:** none.
- **Check case:** the default project (no reinforcement).
  - The sheet prints on one page.
  - Plan: c_a = 9.00 to every face, s = 12.00 both ways, plate 18 × 18, Bx = By = 30.
  - Elevations: H = 36.00, h_ef = 12.00, t_p = 1.50, grout 1.00.
- **Verification:**
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
  - `node tests/bpad-profis.mjs`: all 5 built-in cases are `same`, report included.
  - On the three graphics test projects, every result and the report are identical.
  - The sheet printed alone to PDF (Letter, print media) is 1 page for all 5 test projects: default, pedestal, 4 × 2, −y shear, closed ties only.
  - 0 page errors.

## 2026-10-24 — UI-1: "7a. Pedestal Reinforcement" moved from the Distribution input tab to the Reinforcement tab (display only)
- **Problem:** PR-1 added the input section `inPed` but did not add it to `BPAD_IN_SEC`. Unmapped sections stay with the section before them, so it appeared under Distribution.
- **Anchor text:** `inTRebar:'reinf',inVRebar:'reinf',`
- **Before:**
  ```js
  inTRebar:'reinf',inVRebar:'reinf',
  ```
- **After:**
  ```js
  inPed:'reinf',inTRebar:'reinf',inVRebar:'reinf',
  ```
- **Governing provision:** none (layout).
- **Check:** in the headless page, the Distribution pane holds `inShear,inForceModel` and the Reinforcement pane holds `inPed,inTRebar,inVRebar`. No result changes.

## 2026-10-24 — T3D-1: 3-D view orbits and zooms on touch screens (display only)
- **Engineer report (2026-10-24):** on a tablet the 3-D view would not orbit.
- **Cause:** the view listened only to `mousedown`/`mousemove`/`mouseup` and `wheel`. Touch input does not produce those as drags, and the page scrolled instead.
- **Anchor text:** `renderer.domElement.addEventListener("mousedown",e=>{drag=true;lx=e.clientX;ly=e.clientY;});`
- **Before:** mouse-only listeners (mousedown / window mouseup / mousemove) plus wheel.
- **After:**
  - Pointer events (`pointerdown`/`pointermove`/`pointerup`/`pointercancel`/`pointerleave`) with pointer capture, covering mouse, touch and pen.
  - One pointer orbits, at the same rate (0.01 rad/px). Two pointers pinch-zoom: `dist = dist0 · pinch0 / pinch`.
  - `touch-action:none` on the canvas.
  - The wheel zoom is unchanged.
- **Governing provision:** none (UI).
- **Check:** headless Chromium with `hasTouch` and CDP touch events.
  - A one-finger drag moved the camera from (84.71, 134.08, −18.56) to (5.66, 160.82, −43.32).
  - A two-finger spread zoomed the camera distance from 166.6 to 81.0.
  - Mouse drag still orbits.
  - 0 page errors. `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.

## 2026-10-24 — CAM-1: the 3-D camera keeps its position when an input changes (display only)
- **Engineer report (2026-10-24):** every input change reset the 3-D camera.
- **Cause:** each input change rebuilds the 3-D view. `build3D` called `fit()`, and the Visuals tab then called `three3D.fit()` again 80 ms later. Both re-framed the default isometric view.
- **After:**
  - `place()` stores the camera in the session variable `bpad3dView` (orbit angles, distance, target). It is not saved data.
  - On a rebuild, `build3D` restores that camera instead of calling `fit()`, and the Visuals tab calls `three3D.fit()` only on the first build.
  - "Fit view" still resets the camera to the isometric view and re-frames it.
- **Anchor text:** `fit:()=>{ rot.x=Math.PI/6; rot.y=Math.PI/4; fit(); }};` and `if(three3D.fit) three3D.fit(); } },80);`
- **Governing provision:** none (UI).
- **Check:** headless, with a touch orbit and pinch.
  - Camera (1.10, 79.72, −14.33) before an input edit; (1.10, 79.72, −14.33) after it, unchanged.
  - Fit view → (78.03, 103.86, 79.38), the default framing.
  - 0 page errors. `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.

## 2026-10-24 — VR-1: every geometric property of the shear reinforcement enterable; automatic values stay the defaults (Tier 2, new inputs; default results unchanged)
- **Engineer request (2026-10-24):** "The shear rebar is not allowing some input. I thought I would be able to define all the geometry." The app still decides eligibility.
- **Saved data (§5, all additive; the defaults reproduce the automatic layout, so no migration is needed):**
  - `S.vRebar.edgeSel` = "auto": the face the legs are detailed toward ("+x" / "-x" / "+y" / "-y").
  - `S.vRebar.setOut` = 0: plan set-out of the bend (leg start) from the anchor row, + toward the edge.
  - `S.vRebar.lenMode` = "ext": "ext" = `extBehind` behind the leading anchor row (as before); "total" = `legTotal`.
  - `S.vRebar.legTotal` = 0: the total straight leg length from the bend. Choosing "total" prefills extBehind + setOut.
  - `S.vRebar.gaugeOverride` = false, `gaugeGrp` = 0: the group-hairpin gauge override.
  - `S.vRebar.tOffsetHp` = 0: the group-hairpin run offset along the edge. This is a new field; it is not `tOffset`, so saves with a group-bar offset are unaffected.
  - `S.vRebar.vDepths` = "": custom depths of stacked group hairpins (comma list, top down).
  - `S.ped.tieGrade` = null: the pedestal tie grade. null means the grade used before VR-1, i.e. the Shear Rebar grade, so every existing save keeps its f_y.
- **`shearRebarIntercept`, hairpin / bar branch.** Anchor text: `/* VR-1: hairpins / bars may be detailed toward a chosen face`.
  - **Leg edge.** `nx, ny` come from the chosen face (`legEdge`), else the governing edge. `bodyNx, bodyNy` stay the governing edge; `shearBodyGeom` now uses them.
  - **Chosen face ≠ the governing edge** (`wrongEdge`). The reference row is not searched, and every leg is "not counted". The reason reads: "detailed toward the +y face; the governing shear breakout is toward the +x edge, so the leg does not cross its failure surface (not counted)". Counter `nWrongEdge`. The input panel shows the same in a red box.
  - **Leg position and length.**
    ```js
    legStart = lead + setOut;
    extBehind = (lenMode==="total") ? max(legTotal − setOut, 0) : max(R.extBehind, 0);
    ```
    `legLen = min(extBehind, roomBehind)` and `legEnd = lead − legLen` are unchanged. HP-1's "available behind" (u_ref − u_end) is unchanged.
  - **Set-out behind the plane.** A negative set-out that puts the leg start behind the failure plane means the leg does not cross it. It is not counted (counter `nNoCross`); this test only runs for setOut < 0.
  - **Group hairpin:**
    - gauge = `max(gaugeGrp, d_b)` when overridden, else the automatic gauge as before;
    - legs at `cTgrp + tOffsetHp ± gauge/2`;
    - stacked depths from `vDepths` where given, else depth + k·vSpacing.
  - **New return fields:** `legStart`, `setOut`, `lenMode`, `legTotal` (start → end), `wrongEdge`, `legEdge`, `bodyNx`, `bodyNy`, `nWrongEdge`, `nNoCross`, `gaugeOverride`, `tOffsetHp`.
- **Closed tie with `S.ped`.**
  - The Rt object adds `grade: S.ped.tieGrade||R.grade` (used in ℓ_dh).
  - `shearRebarCheck`: `fy = rgrade(isTie && usePed && S.ped.tieGrade ? S.ped.tieGrade : R.grade).fy`.
- **Inputs (`buildInputPanel`, shear reinforcement):**
  - **Closed tie with `S.ped`.** Before: a note, plus Piece type and Grade. After: tie size, tie grade, sets, top depth, spacing and cover, inline. They write to `S.ped`, with a note that they are shared with 7a. The Shear Rebar "Grade" row is hidden.
  - **Group hairpin.**
    - The vertical spacing is always shown (before: only when the stack is > 1).
    - New: custom stacked depths (text), a gauge override (checkbox + value; the note gives both the entered and the automatic gauge), and a run offset.
  - **All hairpin and bar types.** New:
    - "Detail the legs toward" (auto / face);
    - "Set-out of the bend from the anchor row";
    - "Leg length given as" (extension / total), with the field for the chosen definition and a note giving the derived values: start, length behind the row, total, and the part behind the failure plane.

    The old label "Leg extension behind the failure plane" now reads "Leg extension behind the leading anchor row". That is what it always measured; since HP-1 the failure plane can be the back row.
- **Drawings use the new geometry.** Legs run from `legStart` to `legEnd` in:
  - DXF (`bpExportDxf`);
  - the hairpin plan (legs and bends);
  - the shear section A-A;
  - the 3-D view (legs and bends);
  - the Detail Sheet schedule length (start → end).

  The breakout body is drawn for the governing edge (`bodyNx`/`bodyNy`). When the legs are detailed toward another face, the hairpin plan and section A-A carry a red line, and section B-B (the governing face) says the legs do not cross it.
- **Superseded by VR-2 (2026-10-24):** the inline tie inputs in the shear section (and the VT-1 tie inputs in `S.vRebar`) duplicated 7a, so the ties could be defined in two places. VR-2 makes 7a the only place: the shear section shows a read-only summary and an "Edit in Pedestal Reinforcement" button, the Tie grade input moved to 7a, and the closed-tie check reads `S.ped` only. See the VR-2 entry below.
- **Not done:** the optional "per-anchor custom" mode (tick which anchors get hairpins). Done cleanly it needs a per-anchor list in the saved data, keyed to anchor numbers that change when the grid changes; left for a decision.
- **Governing provision:** none changed. Eligibility is still decided by §17.5.2.1(b), R17.5.2.1(b) and HP-1.
- **Check case (new inputs).** Pedestal 36 × 36 × 36, default 2 × 2 anchors (±6), V = 15 kip toward +x; Case 2, so the reference row is x = −6 and c_a1 = 24.
  - **Group hairpin**, gauge 10 entered, offset 2, 2 stacked, depths "3, 8": legs at t = 2 ± 5 = −3 / 7 and z = 3 / 8.
  - **Per-anchor**, total 20, set-out +1:
    - start 6 + 1 = 7;
    - behind the row 20 − 1 = 19 (room 18 + 6 − 2 = 22), so the end is 6 − 19 = −13;
    - behind the failure plane −6 − (−13) = 7 < ℓ_d 12, so not counted.
  - **Toward +y:** 0 of 8, with the wrong-edge reason.
  - **Closed ties (24 × 24 × 58 pedestal, #4 pedestal ties):**
    - tie grade null: f_y 60, 2 legs, φV_r 18.0;
    - tie grade 75: f_y 75; ℓ_dh grows, so 0 legs. Each change follows from the input.
- **Regression (defaults):**
  - `node tests/bpad-profis.mjs`: all 5 built-in cases `same`, report included.
  - Test projects, origin/main vs this branch: `computeAll`, capacities, `allChecks`, `VALIDATION`, both intercepts (new fields excluded) and the report are identical for:
    - the default project;
    - the pedestal + `pedbars` + closed-tie project;
    - the 4 × 2 U-stirrup / hairpin project;
    - a group-hairpin project (2 stacked, engaging, ext 30);
    - a closed-tie project without `S.ped`.
  - The HP-1 sweep of 112 hairpin / bar designs: 112 of 112 identical.
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes. 0 page errors.

## 2026-10-24 — VR-2: pedestal ties defined in one place only (7a); closed-tie shear reads S.ped only; migration of older closed-tie saves (Tier 2, input source change; saved results unchanged)
- **Engineer request (2026-10-24):** "Now it seems I can define the ties in the pedestal in two places … How can we avoid this duplication?" The ties are defined only in **7a. Pedestal Reinforcement**.
- **Saved data (§5).**
  - New field `S.ped.barsUnconfirmed` = false (additive).
  - **Migration in `mergeState`** (anchor text `/* VR-2 migration (2026-10-24)`). Applies only to saves made before VR-2, recognised by `st.ped` having no `barsUnconfirmed` key (every later save has it):
    ```js
    if(preVR2 && sv && sv.pieceType==="closedtie"){
      if(!(sp&&sp.present)){
        out.ped.tieSize=out.vRebar.size; out.ped.tieSets=out.vRebar.tieSets; out.ped.tieTop=out.vRebar.tieTop; out.ped.tieSpacing=out.vRebar.tieSpacing;
        out.ped.cover=(sv.cover!==undefined)? sv.cover : 2.0;   // the check used 2.0 when no cover was saved
        out.ped.present=true; out.ped.barsUnconfirmed=true;
      }
      if(out.ped.tieGrade==null) out.ped.tieGrade=out.vRebar.grade;   // VR-1: null meant the Shear Rebar grade
    }
    ```
    The old `S.vRebar` tie fields (`size`, `tieSets`, `tieTop`, `tieSpacing`, `cover`) stay in the save, unused by closed ties.
  - **While `barsUnconfirmed`:** red box in 7a and on the Summary: "Pedestal ties were moved here from Shear Reinforcement; the longitudinal bars are defaults — confirm them." Editing any bar field (size, bars per face x / y, grade, top, into footing, extension) or the button "The bars are as shown — confirm" clears it. Until then:
    - `pedTieCheck()` returns `{na:true, unconfirmed:true}` (the §10.7.6.1.6 check is not made, exactly as before migration when no pedestal reinforcement was entered);
    - `tRebarEff()` does not use the pedestal bars as tension anchor reinforcement (as before migration);
    - the rebar schedule marks the pedestal bars "defaults, to confirm in 7a".
- **`shearRebarIntercept`, closed-tie branch.** Anchor text `/* PR-1: the ties ARE the pedestal ties. VR-2`.
  - Before:
    ```js
    const usePed=!!(S.ped&&S.ped.present);
    const Rt=usePed? Object.assign({},R,{size:S.ped.tieSize, cover:S.ped.cover, tieSets:S.ped.tieSets, tieTop:S.ped.tieTop, tieSpacing:S.ped.tieSpacing,
      grade:S.ped.tieGrade||R.grade}) : R;
    const devT=usePed? tensionDevLengths(Object.assign({},Rt,{cover:coverT})) : dev, rbT=rebarOf(Rt.size);
    ```
  - After:
    ```js
    const P=S.ped||{}, usePed=!!P.present;
    const Rt=Object.assign({},R,{size:P.tieSize, cover:P.cover, tieSets:P.tieSets, tieTop:P.tieTop, tieSpacing:P.tieSpacing,
      grade:P.tieGrade||P.grade});
    const devT=tensionDevLengths(Object.assign({},Rt,{cover:coverT})), rbT=rebarOf(Rt.size);
    ...
    if(!usePed){ L.eff=false; L.why="pedestal ties not entered (7a. Pedestal Reinforcement): no leg is counted"; }
    ```
    and the development pool is empty when `!usePed` (`devDCR` = ∞). New return field `notEntered`.
  - Epoxy, K_tr and the hook factors of the ties still come from `S.vRebar` (they have no 7a input; the "Epoxy-coated" row stays in the shear section for ties).
- **`shearRebarCheck`.** Before: `fy = rgrade(isTie && usePed && S.ped.tieGrade ? S.ped.tieGrade : R.grade).fy`. After: `fy = rgrade(isTie ? (S.ped.tieGrade||S.ped.grade) : R.grade).fy`.
- **Behaviour change, called out (§4):** a closed-tie design with no pedestal reinforcement entered, built in the session (or saved after VR-2), now counts **no** tie leg (φV_r = 0, DCR ∞; the concrete breakout check stays) instead of using the `S.vRebar` tie fields. No existing save changes: those are migrated as above. Governing provision unchanged: ACI 318-19 §17.5.2.1(b), R17.5.2.1(b) (closed ties as shear anchor reinforcement), §10.7.6.1.6.
- **Inputs.**
  - Shear section (9), piece type closed ties: no tie inputs and no Bar size / Grade rows. A read-only line, e.g. "Pedestal ties (from 7a. Pedestal Reinforcement): #4 ties (Gr. 60), 3 sets from 2.25″ at 3.00″, cover 2.00″", and a button "Edit in Pedestal Reinforcement ↗" (`bpadGoInSec("inPed")`: switches the input tab, expands 7a, scrolls to it). With 7a not entered: red box "No pedestal ties entered. No tie leg is counted …" and the button "Enter pedestal ties in 7a ↗".
  - Tension section (8), piece type pedestal vertical bars: the same read-only summary of the bars + button (the hooked-top and epoxy rows stay; they are not 7a fields).
  - 7a: new "Tie grade" row (moved from section 9; null shows the bar grade).
  - Report input summary: closed ties without 7a read "pedestal ties not entered: none counted".
- **Check case (migration), a project saved on main at b270d90 (before VR-1):** pedestal 24 × 24 × 58, h_ef 18, default 2 × 2 anchors, shear rebar closed ties #4 Gr. 40, 3 sets from 2.25″ at 3″, cover 2″, U-stirrups for tension.
  - Before (old version): 6 legs counted, φV_r = 0.75 · 6 · 0.20 · 40 = 36.0 kip, DCR 0.449.
  - After loading in this version: S.ped = #4, 3 sets, 2.25, 3.0, cover 2.0, tie grade Gr. 40, present, bars unconfirmed; 6 legs, φV_r 36.0 kip, DCR 0.449. Identical.
- **Regression.**
  - Six projects saved on main at b270d90 (closed ties #4 Gr. 60 with no cover saved; #5 Gr. 40 4 sets cover 1.5 epoxy; 4 × 2 anchors #3 cover 3; #4 Gr. 40 with U-stirrups; S.ped entered + closed ties + Shear Rebar Gr. 40 and no tie grade; a hairpin project) were loaded in this version through the tool's start-up path (autosave). `computeAll`, capacities, `allChecks`, `VALIDATION`, both intercepts, `shearRebarCheck` and the printed report are identical for all six.
  - `node tests/bpad-profis.mjs`: 5 of 5 `same`.
  - Test projects vs origin/main: default, pedestal + pedbars + closed ties, 4 × 2 U-stirrup / hairpin, group hairpin identical. The closed-tie project built from fresh defaults without S.ped changes as called out above (DCR 0.90 → ∞).
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes; 0 page errors.

## 2026-10-24 — GFX-G: movable section cuts — A-A and B-B at any position, dragged on the plans (mouse and touch), sections show what the cut passes through; DXF uses the cuts (display / export only, no calculation change)
- **Engineer request (2026-10-24):** "The detail sheet has section cuts. These should be dynamic and let the user move the section cut. The cuts should be shown on the plan view as well."
- **Saved data (§5):** `S.ui.secCut = {A, B}` is kept (GFX-B). A = y of Section A-A (along x), B = x of Section B-B (along y), rebar-view frame, or "all" (projected). GFX-B stored "all" or an anchor-row coordinate; both read unchanged as positions, so no conversion is needed. New values are rounded to 0.01 in.
- **Helpers** (anchor text `/* ---- GFX-G (2026-10-24): movable section cuts`, before `drawRebar`):
  - `bpCutOf(key)`: the cut position or null ("all"). The old `rows` snap argument is ignored.
  - `bpCutState(v,cut,tol,sg)`: "cut" (|v − cut| ≤ tol), "beyond" (on the far side for a viewer looking toward sg) or "front" (removed).
  - `bpCutExtent`, `bpSetCut`, `bpCutSection(body,draw)` (a section container that redraws itself), `bpCutsLive()` (one requestAnimationFrame redraw of every section, cut line and cut input), `bpPlanCutLines(s,map)` (draggable lines), `bpCutControls(body)` (slider, number field, "all (projected)" and one snap button per anchor row; not drawn when printing).
- **Cut lines on the plans:** the Detail Sheet plan, the Tension Rebar plan (`drawRebarPlan`, the GFX-B static markers removed) and the Shear Rebar plan (`drawHairpinPlan`, plate offset included). Dash-dot purple line, circled A / B at both ends and view arrows (A-A looks +y, B-B looks −x). Dragging uses pointer events with pointer capture (mouse, pen and touch; `touch-action:none` on the 16 px hit line), snaps to an anchor row within 6 px, redraws the sections live, and saves and refreshes on release. Projected cuts are drawn faded at 0.
- **Sections (what the cut passes through; beyond at 0.25 opacity; in front removed):**
  - Tension A-A / B-B (`drawRebar` "tension"): anchors (tol d/2 + 0.05), tension legs (tol d_b/2 + 0.05), pedestal ties and bars by state; breakout surface as its true profile in the cut plane (z = z_head + d_s/1.5, GFX-B).
  - Shear along V (`drawRebar` "shear"): cut along the edge (A for a ±x edge, B for a ±y edge); anchors, tie legs and hairpin legs by state; the breakout body in the cut plane (`bodyAt`: side faces splay 1:1.5 from the reference row, so at lateral offset d_T it starts d_T/1.5 in front of the row). Title shows the cut.
  - Edge-face section (`drawShearFace`): cut along the shear normal (the other letter); breakout body at the cut, d = u_cut − u_ref, width tMax − tMin + 3d and depth 1.5d; anchors and legs by state. The section letter follows the cut (B-B for a ±x edge, A-A for a ±y edge).
- **Tabs:** Tension Rebar, Shear Rebar and the Detail Sheet all use the same two cuts, with the controls above the sections (Detail Sheet: above the sheet; not printed). The printed Detail Sheet and the printed report draw the current cuts.
- **DXF (`bpExportDxf`):** new layers `BP-SECTION` (colour 6, CENTER: cut lines with A / B and view arrows on the plan) and `BP-SECTION-BEYOND` (colour 8: anchors, bars and ties beyond the cut). The DXF section is A-A: at y = cut when set (items in front left out, breakout surface as the true profile), projected otherwise. The notes list both cuts.
- **Governing provision:** none; display and export only.
- **Check case:** 32 × 32 × 48 pedestal, 4 × 2 anchors at x = ±3, ±9 and y = ±9, cut A at y = 4.24″: the A-A section shows no anchor in the plane (rows at ±9 are 4.76″ away), the y = +9 row beyond (lighter), the y = −9 row removed; the breakout profile at y = 4.24 is the projected profile (inside the group hull). Dragging B to within 6 px of x = 9 snaps to 9.00.
- **Tests:**
  - Mouse drag (Playwright mouse) and touch drag (CDP touch events in a touch context → pointer events) of both lines on the Detail Sheet, Tension Rebar and Shear Rebar plans: `S.ui.secCut` follows during the drag, the section titles change before release (live), the value is saved on release. 6 of 6 tabs × modes OK, 0 page errors.
  - DXF: BP-SECTION and BP-SECTION-BEYOND present; section titled "SECTION A-A at y = 4.24 in".
  - Detail Sheet printed to PDF with cuts A = 3, B = −3 for five projects: 1 page each.
  - `node tests/bpad-profis.mjs`: 5 of 5 `same`. Test projects vs origin/main (default, pedestal + pedbars + closed ties, 4 × 2 U-stirrup / hairpin, group hairpin, closed ties without S.ped): computeAll, capacities, checks, validation, intercepts and report identical.
  - `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.

## 2026-10-24 — RPT-1: report and display corrections from a printed project (closed-tie wording and references, raw TeX, clipped labels, combination statements, links) (display / report only; no result changes)
- **Source:** the engineer printed a real project's report; the coordinator listed the defects. Test project (the engineer's, "W"): pedestal 32 × 32 × 48, f′c 5, plate 24 × 24 × 1.75, W12X65, 4 × 2 anchors 1.25″ F1554 Gr. 55 at 6 / 18, h_ef 14, 2″ grout; combos 1.2D+1.6L (P −120, Vx 8, My 240 kip-in), 1.2D+1.0W (P −70, Vx 15, Vy 6, Mx 180, My 300), 0.9D+1.0W (P −40, Vx 15, Vy 6, Mx 420, My 300); S.ped 20-#8 (6 × 6), #4 ties 3 sets from 2.0 at 3.0; 4-#6 U-stirrups enclosing; closed ties with the four acknowledgements ticked.
- **1. Summary.** The "Shear hairpins: only N of M claimed legs are effective … Condition A still applied" box is shown only when the §17.5.2.1 substitution is NOT justified (`if(S.vRebar.present && !rebarJustified("shear",CC).justified)`); the green "breakout (shear) not checked" note already lists the uncounted legs. For ties it reads "Shear closed ties" and cites §17.5.2.1(b), R17.5.2.1(b). The Concrete Embedment note "replaced by the hairpin steel check" reads "closed-tie steel check (§17.5.2.1(b))" for ties.
- **2. Shear Rebar section, closed ties:**
  - card titles "1. Closed-Tie Shear Reinforcement", "2. Closed-Tie Layout" (hairpins unchanged); `BPAD_CARDS.vrCap` is a getter returning the same title;
  - step title "Anchor reinforcement — shear (closed ties)"; reference before `ACI 318-19 §17.5.2.1.2`, after `ACI 318-19 §17.5.2.1(b), R17.5.2.1(b)` (ties only);
  - `allChecks` ref for "Anchor Reinf. Shear (ties)": before `§17.5.2.1.2`, after `§17.5.2.1(b)` — this is the Results line, the Summary chip and table;
  - "Why only N of M legs" (`ineffCauseBanner`) has a tie branch naming the failed criterion: "4 legs are in tie sets 2, 3, deeper than 0.5·c_a1 = 3.50″ below the top surface (R17.5.2.1(b)). Fix: move the top sets up / tighten the tie spacing …"; crossing beyond the front corner; ℓ_dh behind; ties not entered (VR-2);
  - 8.2 intro text is tie-specific; "Section through the anchor" → "Section along V"; the hairpin design-detail figure is not shown for ties (it illustrates hairpins); "Click any tie leg".
  - **Code-reference change (§4 callout):** governing provision for closed ties as shear anchor reinforcement, ACI 318-19 §17.5.2.1(b) with commentary R17.5.2.1(b) and Fig. R17.5.2.1b (unchanged edition). Check case W: D/C = V_ua / φV_r = 16.16 / 18.00 = 0.90 before and after; only the cited article changes.
- **3. Raw TeX in plain text.**
  - `shearRebarCheck` vars: "pieces = 3 closed tie sets × 2 legs parallel to V = 6 legs" (was `3\text{ closed tie sets} \times 2\text{ legs parallel to }V`); hairpin/bar pieces likewise; n_eff description "0.5·c_a1"; tension n_eff description "1.5·h_ef"; d_T now shows the governing counted leg's value ("4.75 in (governing counted leg)", was "d_T = in").
  - New `bpPlainTex()` applied in `eqBlock` to a step's reference and every variable's value and description (\text{}, \ge, \le, \Rightarrow, \times, \cdot, \phi, \psi, \ell, \infty, _{…}, ^{…}). Fixed by it: "\psi_{ec,N}", "\phi per Table 17.5.3", "h_{ef} \ge 2.5 in \Rightarrow k_{cp}", "K_{tr}".
  - Open stand-off elastic bolt-group equations (Anchor Bolts tab): the three lines had single backslashes ("\frac" became a form feed + "rac", "\times" a tab), so KaTeX printed them raw; backslashes doubled. Same expressions.
  - Scan: every output tab on screen for three projects (default, W, a group-hairpin project) and the printed report: no text outside KaTeX contains TeX.
- **4. Clipping.** The "governing counted leg" worked line is split in two (x_c; edge side and behind ≥ ℓ_dh). The closed-tie plan legend is two lines. `axisTriad(…, noteAbove)` puts "origin @ plate ¢" beside the x axis; the tension and shear plans place the triad top-left (it was cut off at the bottom / overlapped the caption).
- **5. Labels.** Tension section: "flat at the head plane across the anchors" sits at the head plane on a white ground (it was at the pedestal bottom). Shear section along V: triad bottom-left (it overlapped "0.5·c_a1 = 3.50″ below the top"). "top set 2.25″" and the caption "3 sets at 3.00″, top set 2.25″" use 2 decimals (were 2.3″ / 3.0″).
- **6. Combinations.**
  - The closed-tie / hairpin plan shows the combination that governs the shear check (`bpShearGovCombo()`: largest V_res, as `shearRebarIntercept`), was the overall governing one (0.9D+1.0W vs the check's 1.2D+1.0W).
  - Titles state the combination: tension plan and sections (tension intercept's combination), shear section along V and edge-face section (shear intercept's).
  - Printed report: the non-per-combination sections (Summary, rebar tabs, …) use the governing combination for table 2.2 unless the engineer picked a detail combination on screen (new `S.ui.detailComboSet`, set by the selector, cleared when combinations are regenerated; additive). Table 2.2 heading: "(governing overall)" or "(detail combination selected by the engineer; governing overall: …)".
- **7. Links.** `bpadCardFor`: "Pedestal Ties at Anchors" → card coPedTie ("see §5.8"); "Anchor Reinf. Shear (ties)" → vrCap (it linked to the tension card, "see §7.1"; now "see §8.1").
- **8. Small items.** Input summary: "#4 ties: 3 sets from 2.25″ (raised to cover + d_b/2; entered 2.00″)". Table 2.2 note when no anchor carries tension: "no anchor carries tension in this combination … computed on n = 4 anchors …". References: before "AISC 360 … edition: verify", after "AISC 360-16 … §J3.10 (Eq. J3-6a/J3-6c), §E3" (§4 callout: the tool's φR_n = φ·min(1.2 l_c t F_u, 2.4 d t F_u) is 360-16 J3-6c / J3-6a; no value changes — W: 0.75 · min(1.2·1.97·1.75·58, 2.4·1.25·1.75·58) = 179.85 kip both).
- Print CSS: `#printReport h3{break-after:avoid}` (a figure heading stays with its figure).
- **Regression.** `node tests/bpad-profis.mjs`: every computed result identical; only `.report` differs, by the AISC 360-16 reference row (5 cases, 2 lines each). Test projects vs origin/main (default, pedestal + pedbars + closed ties, 4 × 2 U-stirrup / hairpin, group hairpin, closed ties without S.ped): computeAll, capacities, checks (except the closed-tie `ref` text), validation, intercepts identical. W report printed to PDF (49 pages) and its text diffed against main: only the corrected text listed above. `node tests/check-syntax.mjs` passes; 0 page errors.

## 2026-10-24 — LAY-1: one scroll per column — the page no longer scrolls; input and output columns scroll on their own; narrow screens stack (display only)
- **Engineer request (2026-10-24):** "The input window should be able to scroll, and so should the output, but not the whole app. There are too many scroll options right now."
- **Audit before (headless, project W):**
  - Desktop 1500 × 1000 and tablet landscape 1180 × 820: `#inputPanel` and `#outputPanel` scroll vertically, as intended, **and the page itself scrolls** on the Shear Rebar tab (scroll height 1123 / 1000; 1169 / 820). The cause: absolutely positioned content inside the columns (KaTeX's hidden MathML spans, the SVG zoom-tool bars `.svgTools`) had no positioned ancestor, so its containing block was the page and it sized the document.
  - Tablet portrait 820 × 1180: the same, plus a 33 % input column 270 px wide, wide tables and `.eqLine` boxes scrolling horizontally.
  - No section, card or table had its own vertical scrolling (`max-height` is only on `.modalBox`, a dialog).
- **CSS (anchor `/* LAY-1 (2026-10-24)`):**
  - `#app{height:100vh;height:100dvh}`; `html,body{overflow:hidden}`.
  - `#inputPanel`, `#outputPanel`: `position:relative` (the containing block for that absolute content), `overscroll-behavior:contain`, `-webkit-overflow-scrolling:touch`; `#outputPanel{min-width:0}`.
  - `@media screen and (max-width:899.98px)`: the columns stack (`#main{flex-direction:column}`), neither scrolls on its own (`overflow:visible`), `html,body` scroll as one page, `#app{height:auto}`. Breakpoint 900 px: tablet landscape (1180) keeps two columns; portrait (820) and phones stack.
  - Print CSS unchanged; it already releases `html,body` and `#app` (`height:auto; overflow:visible !important`), and the screen-only media query does not apply to print.
- **Kept:** the output tab bar (`#tabBar`, sticky at the top of the output column), the input tab bar, remembered input sub-tab and the column scroll positions across refreshes (`ipTop` / `opTop`), the 3-D view, the draggable section cuts (GFX-G drag test re-run, mouse and touch 6 / 6 OK), the print report.
- **Verify (after):**
  - Every output tab at 1500 × 1000 and 1180 × 820: `document.scrollingElement.scrollHeight` = the viewport height (1000 / 1000, 820 / 820); the only vertical scrolling elements are `#inputPanel` and `#outputPanel`. One `.eqLine` (a long equation on the Anchor Bolts tab at 1180) scrolls horizontally in its own box.
  - 820 × 1180: no element scrolls; the page scrolls as one.
  - Programmatic scroll: desktop input 0 → 134 (its end), output 0 → 1200, page stays 0; the header and output tab bar do not move. Tablet landscape: input 300, output 1200, page 0.
  - Report printed to PDF (W project): 49 pages, as before the change.
  - `node tests/bpad-profis.mjs` 5 / 5 `same`; `node tests/check-syntax.mjs` passes; 0 page errors.

## 2026-10-24 — RPT-2: the calculation report reads like Gusset Plate Rating's; Report output tab (same builder as Print / PDF) (display / report only)
- **Engineer:** the report "doesn't look like the Gusset plate app's report" (the D11 standard) and "was also supposed to be part of the app's output", not PDF-only.
- **Template:** `Gusset Plate Rating.html`, default project, printed headless (56 pages): cover; references + table of contents; "n. TITLE:" underlined section heads; "n.k. Title:" sub-heads; each worked item as a title with its reference in italics on the left and the equations (symbolic, substituted, result) on the right, then a "where" table (symbol, description, value); a result line with D/C and PASS/FAIL; Times, black, plain ruled tables with grey heads; figure captions.
- **Builder (`buildPrintReport(target)`, anchor text `/* RPT-2 (2026-10-24): the calculation sheet as Gusset`):** one function fills `#printReport` (Print / PDF) or the Report tab's container. New helpers:
  - `bpRptPolishTab(id, clone)` (each tab before it is numbered): removes `.svgTools`, `.bpCutCtl`, `.noPrint`, the chip list `#dash`, the "Detailed combination" row, "Click any … leg" panels and SVG click hints; the Summary's "Why is this failing?" (`sumDiag`) is dropped and "Design Comparison" (`sumCompare`) is dropped unless saved designs exist (then only its D/C table); the governing D/C table moves first and the Summary banners follow it as "Notes — Note 1. …"; every remaining select / input / textarea becomes its value as static text (checkboxes ☒ / ☐), every button is removed.
  - `bpRptPolishDoc(body, addSection)`: each `dcrBox` (now classed `dcrBox`, with `data-st` / `data-dcr`) becomes a result line "Result: D/C = 0.57 (demand ÷ capacity …) PASS"; coloured boxes become "Note: …"; each drawing gets "Figure n — <its title>"; explanatory notes longer than 450 characters move to a new last section "Notes / basis" (B.1, B.2 …), with "Basis: see Note B.n — <first sentence>" left in place.
  - Headings: "n. Title:" and "n.k. Title:"; the TOC and every "see §n.k" link are numbered after the removals, so they resolve.
  - `eqBlock`: while the report is built (`S.ui.printing`) the variables are a "where" table (`.cr-where`), not "sym = value — description" lines (same symbols, values and descriptions).
  - CSS: the report rules are scoped to `.crdoc` (was `#printReport`), so the same document styles print and the tab; new rules strip the app chrome (cards, shaded heads, coloured boxes and status colours) and lay out the worked items.
- **Report tab (`tabReport`, `buildReportTab`):** after Detail Sheet. Tool bar: "Print / PDF" (builds `#printReport` with the same builder and prints), "Include Detail Sheet appendix" (`S.print.sections.tabDetail`, the existing opt-in), "Report contents…" (the existing print settings). The document is rebuilt each time the tab is drawn (opening it, and every input change while open), debounced 250 ms (about 1.1–1.7 s to build). Table-of-contents and Basis links scroll within the document; "see §n.k" links jump to the tab and card where the value is worked (the existing `a.wkA` handler). Never printed as a section of itself; excluded from the print-settings list and size estimate.
- **Saved data:** none added.
- **Results:** `node tests/bpad-profis.mjs` — every computed field identical; only `.report` differs (by design). Test projects vs origin/main: computeAll, capacities, checks, validation, intercepts identical.
- **Report text, main → RPT-2 (pdftotext of the printed PDFs):** removed — the chip list (its D/C values remain in the table), "Detailed combination" selector text, "Why is this failing?" (+ "Run diagnostic"), "Design Comparison" (input, buttons, "No saved designs yet"), "See red chips", on-screen click hints; added — heading colons, "Figure n — …" captions, "Note n." labels, "Result: D/C = …" lines, "Notes / basis" with B.n entries and "Basis: see Note B.n" pointers. Engineer's test project (governing combination): 49 → 35 pages; default project (every combination): 70 → 46 pages.
- **Checks:** Report tab text equals the printed report text (default, W, group-hairpin projects); no input / select / button in the document; 0 page errors; no raw TeX in plain text; `node tests/check-syntax.mjs` passes.

## 2026-10-24 — RPT-3: Report tab with the Gusset navigation tree — sticky tool bar, tree with scroll-spy, collapsible chapters and sections, "§ in report" jumps (display only)
- **Engineer:** "The report you added for the base plate and anchor bolts app doesn't have the navigation tree."
- **Pattern copied (CLAUDE.md §3, kept duplicated):** `Gusset Plate Rating.html`, CSS "/* ===== Report tab viewer ===== */" (`.crv-bar`, `.crv-body`, `.crv-toc`, `.crv-doc`, `.cr-closed`) and JS `renderReportTab` / `crSizeBar` / `crJump` (its `CR_CLOSED` set and `data-rptjump`). Here: CSS after `.crv-doc .cr-flash` (anchor `/* RPT-3 (2026-10-24): report viewer`), JS `bpCrScroller`, `bpCrKey`, `bpCrSizeBar`, `bpCrJump`, `bpCrSpyOn/Off`, `buildReportTab`, `bpadRptJ`, `BP_RPT_CLOSED`, `BP_RPT_PENDING`.
- **Tool bar (sticky under the output tab bar):** chapter chips (the "Report contents" sections; Validation / User Manual as appendices), "Include Detail Sheet appendix", every / governing combination, Expand all, Collapse all, Print this report.
- **Body:** a sticky tree (250 px) beside the sheet (8.5 in max). Level 1 = numbered chapters, level 2 = numbered sections, from the same table of contents as the report. A click scrolls the output column to the heading and flashes it; the current section is highlighted while scrolling (scroll-spy on the output column, or the page when the columns stack); the tree scrolls on its own. ≤ 1100 px: the tree stacks above the sheet, 240 px high.
- **Collapsible:** a chapter heading or a section heading toggles it (▾ / ▸); the state is kept for the session (also across rebuilds when an input changes); a jump opens any collapsed parent first.
- **LAY-1:** the page still does not scroll (1000 / 1000, 820 / 820); sticky positions are measured inside the output column (`--crv-bar-top` = the tab bar, `--crv-top` = tab bar + tool bar). The sheet column is clipped sideways (`overflow-x:clip`), wide equations scroll in their own box, so the column never scrolls horizontally.
- **"§ in report" links:** each "Worked in" line and the Summary table's "Worked in" column carry a "§ in report" link (`a.rptJ`, `data-rptjump="tab|ci|card"`) that opens the Report tab at the section where that card is worked (`window.BPAD_CARDMAP`, set by `buildPrintReport`). Inside the report, "see §n.k" still goes to the source tab. The report itself never carries the "§ in report" links.
- **Print:** unchanged — `buildPrintReport()` into `#printReport`, no bar, no tree, nothing collapsed. The printed PDF of the engineer's test project is identical to main's (35 pages, `pdftotext` equal).
- **Checks (1500 × 1000 mouse, 1180 × 820 touch):** tree entries equal the report headings 1:1 (9 chapters, 39 sections); a tree jump puts the heading just under the tool bar and the tree highlights it; scroll-spy follows; heading tap collapses / expands; Collapse all closes 9 chapters, a jump into one opens it, the rest stay closed after a rebuild, Expand all clears them; "§ in report" from the Summary opens the Report tab at §5.1; "see §3.2" in the report goes to Base Plate; output column never scrolls sideways; 0 page errors. `node tests/bpad-profis.mjs` 5 / 5 `same`; `node tests/check-syntax.mjs` passes.

## 2026-11-01 — RPT-4: the Report tab moves to the shared report viewer (shared/report.js); RPT-1/2/3 kept (display / report only; no result changes) (PR: claude/rpt-baseplate, PR #580: https://github.com/mlococo88/All-Structural/pull/580)
- **Engineer request (2026-11-01, report rollout, item 9):** migrate the tool's own in-app Report tab (RPT-2/3, Gusset pattern) to the shared viewer used by the other tools, keeping every feature; replace the old one only if equivalent.
- **What is unchanged:** the document. `buildPrintReport()` (RPT-2, with the RPT-1 corrections: closed-tie wording and references, plain-text TeX, clipping, combination statements, links) still builds the calculation sheet; Print / PDF (tool bar) still prints `#printReport` with `bpadPageCSS`; Ctrl+P from any other tab is unchanged.
- **New (anchor `/* RPT-4 (2026-11-01)`, before `/* BP-T1 (2026-10-21)`):**
  - `bprModel()` builds the RPT-2 sheet off screen (in the page, as RPT-3 built it in the tab, since some drawings measure their text) and reads it back into the viewer's model in order and with the same numbering: chapter (`section.cr-sec`) → section n, every card as `buildPrintReport` numbers them (`.sec`) → subsection n.k (a chapter's own content before its cards goes at the top of its first card, so the cards keep the numbers n.k of the old sheet and its "see §n.k" texts; its result lines → a last subsection "Results — <chapter>"), each worked equation (`eqBlock`) → a worked step (its TeX lines from KaTeX's source annotation; its "where" table → the step's note; the result read back from its last line "= value unit"), result lines → a table (D/C and PASS / FAIL / N/A), drawings with their "Figure n — …" captions, notes ("Note n."), "Notes / basis" B.n. Steps under one heading form a topic (`SharedSteps.group`). References → a last section.
  - `bprReportTab(pg)` (was `buildReportTab`): mounts the viewer, debounced 250 ms as before; the tool bar keeps the RPT-3 controls (`bprControls`, `bprWire`): chapter chips (`S.print.sections`), "Include Detail Sheet appendix", every / governing combination (`S.print.combos.all`) — the same saved fields as before, nothing new; the viewer adds Search, Expand all, Collapse all, Print report.
  - "§ in report" (RPT-3 `a.rptJ`, `BP_RPT_PENDING`): `BPRP_CARDMAP` maps each card to its viewer anchor; the viewer opens at it (`api.go`).
  - "see §n.k" links inside the report still open the tab and card where the value is worked (`bprGoto` → `bpadGoto`).
  - Ctrl+P while the Report tab is shown prints the viewer's report (title block without owner cell, running header, Page X of Y); `bprWillPrint()` makes the D11 `beforeprint` stand aside.
- **shared/report.js (additive):** `opt.spy` (the RPT-3 scroll-spy: the tree highlights the heading being read and keeps it in view) and `api.go(anchorId)`. See `fixlog/shared-report.md`.
- **Changed lines:** `buildOutput`: `case "tabReport": bprReportTab(pg)`; the D11 `beforeprint` listener returns first when the Report tab prints itself; two `<script src="shared/…">` tags. The RPT-3 helpers `bpCrScroller` (used) and `buildReportTab`, `bpCrSizeBar`, `bpCrJump`, `bpCrSpyOn/Off`, `BP_RPT_CLOSED` (no longer called) are left in place unchanged; the `.crv-*` CSS stays (Gusset pattern, CLAUDE.md §3).
- **Side-by-side comparison, old (main, RPT-3) vs new, headless Chromium, 4 projects (default; MSA3A; torqued with 22 in. pedestal; the last built-in validation case):** chapters 1:1 (13 / 7 / 13 / 7), sections 1:1 (75 / 34 / 75 / 35), worked equations = steps (96 / 41 / 96 / 43), drawings 12 / 6 / 12 / 6 equal, every result-line D/C (58 / 22 / 70 / 24) in the new report, every number of the old sheet's text (1,282–3,383) present in the new one, tool bar controls equal (9 chapter chips, Detail Sheet appendix, combination selector); 0 unresolved references, 0 KaTeX errors, no NaN / undefined. Features: scroll-spy, Collapse all / Expand all, chapter chip removes the chapter, "§ in report" from the Summary opens the Report tab at the card (`tabPlate|2|pbBend` → §5.3), Ctrl+P prints the viewer's report. `S` after building the report differs only by `S.ui.printing` and `S.print.collapseIdentical`, which `buildPrintReport` sets on main as well.
- Final run on the branch file: all of the above PASS for the 4 projects; every number of the old sheet's text present in the new one (0 missing of 1,282–3,383); "§ in report" `tabPlate|2|pbBend` → §5.2 as in the old sheet; Ctrl+P on the Report tab: viewer report alone, 53 letter pages (default, every combination). 0 page errors (the PDF.js CDN script is not served in the test kit, on main too).
- `node tests/bpad-profis.mjs`: PASS (results origin/main vs branch: default, msa3a, struct2v1, struct2v2, torqued all `same`; export checks pass). `node tests/check-syntax.mjs BasePlateAnchorDesigner.html`: all scripts pass. `node tests/engine/run.mjs report steps steps-groups report-wiring`: 14 passed (shared/report.js changed).
- **Decision:** equivalent (same chapters, sections, worked items, drawings, result lines and numbers; every RPT-3 feature kept) → the old viewer is replaced.
- **Provision:** none. No formula, factor, unit, code reference or result changed. **Saved data:** none added.
- **Open items:** the viewer's Print report prints the viewer's layout (shared title block and running header); the RPT-2 calculation sheet layout prints from Print / PDF in the tool bar, as before. The now-unused RPT-3 functions can be deleted in a later clean-up.

Diff (`BasePlateAnchorDesigner.html`, `git diff -U0` against origin/main):

```diff
diff --git a/BasePlateAnchorDesigner.html b/BasePlateAnchorDesigner.html
index 5a65298..c7c5f79 100644
--- a/BasePlateAnchorDesigner.html
+++ b/BasePlateAnchorDesigner.html
@@ -11,0 +12,3 @@
+<!-- RPT-4: shared worked steps and the shared report viewer (classic scripts, relative path: keep the shared folder next to this file) -->
+<script src="shared/steps.js"></script>
+<script src="shared/report.js"></script>
@@ -5739 +5742 @@ function buildOutput(){
-    case "tabReport":  buildReportTab(pg); break;   /* RPT-2 */
+    case "tabReport":  bprReportTab(pg); break;   /* RPT-4: the shared viewer (was RPT-2/3 buildReportTab) */
@@ -5846,0 +5850,147 @@ document.addEventListener("click",e=>{ const a=e.target.closest&&e.target.closes
+/* RPT-4 (2026-11-01): the Report tab in the shared report viewer (shared/report.js, shared/steps.js; engineer's report
+   rollout). The document is the same one as before: buildPrintReport() builds the RPT-2 calculation sheet (same builder
+   as Print / PDF), and bprModel() reads it back into the viewer's model, in order and with the same numbering: each
+   chapter (section.cr-sec) a section n, each card (.sec, as buildPrintReport numbers them) a subsection n.k, each
+   worked equation (eqBlock) a worked step (its TeX lines from KaTeX's source annotation, its "where" table as the
+   step's note, its result read back from the line: the number the tool formatted, never recomputed), the result lines
+   of a chapter a table, drawings with their "Figure n" captions, notes, "Notes / basis" B.n. Steps under one heading
+   form a topic (SharedSteps.group). Kept from RPT-3: chapter chips, "Include Detail Sheet appendix", every / governing
+   combination, Expand / Collapse all, Print, navigation tree with scroll-spy, collapsible chapters and sections (state
+   kept for the session), "§ in report" jumps from the other tabs, "see §n.k" to the tab where a value is worked. New
+   from the viewer: search, topics in the tree. Print / PDF (toolbar button) is unchanged (#printReport). */
+const BPRP={closed:new Set(),api:null,doc:null};
+function bprAnn(k){const a=k&&k.querySelector('annotation[encoding="application/x-tex"]');return a?a.textContent:'';}
+function bprLite(t){return String(t||'').replace(/\\[dt]frac/g,'\\frac').replace(/\\(mathbf|mathrm|boldsymbol|textbf|mathit|operatorname)\{/g,'{').replace(/\\color\{[^}]*\}/g,'')
+  .replace(/\\checkmark/g,'\u2713').replace(/\\q?quad/g,'\\;').replace(/\\(displaystyle|scriptstyle|limits|!)/g,'').replace(/\\Rightarrow/g,'\u21D2').replace(/\\rightarrow|\\to\b/g,'\u2192')
+  .replace(/\\approx/g,'\u2248').replace(/\\infty/g,'\u221E').replace(/\\varepsilon/g,'\\epsilon').replace(/\\big[lr]?|\\Big[lr]?/g,'').replace(/\\ /g,' ').replace(/\$/g,'');}
+function bprText(n){
+  const c=n.cloneNode(true);
+  c.querySelectorAll('.katex-display,.katex').forEach(k=>{if(!c.contains(k))return;const t=bprAnn(k);k.replaceWith(document.createTextNode(t?'$'+bprLite(t)+'$':''));});
+  c.querySelectorAll('button,select,input,textarea,.svgTools,.noPrint').forEach(x=>x.remove());
+  return c.textContent.replace(/\s+/g,' ').trim();
+}
+/* the result at the end of the last line: "= 12.3\ \text{kip}" or "=\mathbf{12.3}" -> {value, unit, d, line} */
+function bprResult(line){
+  const m=/=\s*(?:\\mathbf\{)?\s*(-?[\d.,{}]+?)\s*\}?\s*((?:\\\s*|\\,|\\;|~|\s)*\\(?:text|mathrm)\{\s*([^{}]*)\})?\s*$/.exec(line);
+  if(!m)return null;
+  const raw=m[1].replace(/\{,\}/g,'').replace(/,/g,'').replace(/[{}]/g,'');
+  if(!/^-?\d+(\.\d+)?$/.test(raw))return null;
+  return {value:parseFloat(raw),unit:(m[3]||'').trim(),d:(raw.split('.')[1]||'').length,line:line.slice(0,m.index)};
+}
+function bprStep(eb,id){
+  const t=eb.querySelector('.eqTitle'),r=t&&t.querySelector('.eqRef');
+  const title=t?Array.from(t.childNodes).filter(x=>x!==r).map(x=>x.textContent).join('').trim():'';
+  const lines=Array.from(eb.querySelectorAll(':scope > .eqLine')).map(l=>bprAnn(l)).filter(Boolean);
+  const vars=Array.from(eb.querySelectorAll(':scope table.cr-wtab tr')).map(tr=>{const c=tr.cells;return c.length>=3?bprText(c[0])+' = '+bprText(c[2])+(bprText(c[1])?' ('+bprText(c[1])+')':''):bprText(tr);})
+    .concat(Array.from(eb.querySelectorAll(':scope > .varList > div')).map(bprText)).filter(Boolean);
+  let value=null,unit='',d=2;
+  const res=lines.length?bprResult(lines[lines.length-1]):null;
+  if(res){value=res.value;unit=res.unit;d=res.d;lines[lines.length-1]=res.line;}
+  const eq=lines.length>1?'\\begin{gathered}'+lines.join(' \\\\ ')+'\\end{gathered}':(lines[0]||'');
+  return {id,label:title||'Worked equation',sym:'',eq,sub:'',value,unit:unit.replace(/\u00B2|\^2/g,'^{2}').replace(/\u00B3|\^3/g,'^{3}'),d,ref:r?r.textContent.replace(/^\[|\]$/g,'').trim():'',note:vars.length?('where '+vars.join('; ').replace(/\$([^$]+)\$/g,(m,t)=>SharedSteps.toText(t))).replace(/\u00A7(?=[A-Za-z])/g,'\u00A7\u2060'):''};
+}
+/* the RPT-2 document -> the viewer's model (same chapters, cards and numbering) */
+function bprModel(){
+  /* built in the page (off screen), as the RPT-3 tab built it: some drawings measure their text */
+  const tmp=document.createElement('div');tmp.style.cssText='position:absolute;left:-30000px;top:0;width:8.5in;visibility:hidden;';tmp.setAttribute('aria-hidden','true');
+  (document.getElementById('tabPages')||document.body).appendChild(tmp);
+  try{buildPrintReport(tmp);}finally{tmp.remove();}
+  const body=tmp.querySelector('.cr-bodyall'), secs=[], cardKey={};
+  const wk=a=>{ /* "see §n.k" (D11 link rewritten by buildPrintReport): keep the text, open the tab where it is worked */
+    const tab=a.dataset.tab,card=a.dataset.card,ci=a.dataset.ci||'';return '[[tab:wk|'+tab+'|'+card+'|'+ci+'|'+a.textContent.replace(/[\]|]/g,'')+']]';};
+  Array.from(body.querySelectorAll(':scope > section.cr-sec')).forEach((sec,si)=>{
+    const h=sec.querySelector(':scope > .cr-h1'), title=(h?h.textContent:'').replace(/^\s*\d+\.\s*/,'').replace(/:\s*$/,'');
+    const cards=Array.from(sec.querySelectorAll('.sec')), subs=[];
+    const mk=(t,scope)=>({title:t,items:[],run:null,head:'',scope,n:0});
+    const flush=c=>{if(c.run&&c.run.steps.length){const g=SharedSteps.group(c.run.steps,[{key:'k',title:c.run.title,ids:()=>true}],{strip:false})[0];
+      c.items.push({type:'steps',scope:c.scope,title:'Worked steps',steps:c.run.steps,topics:[{title:c.run.title,ref:'',n:c.run.steps.length,cls:g.cls,chip:g.chip,res:g.res}]});}c.run=null;};
+    const linkText=n=>{const c=n.cloneNode(true);c.querySelectorAll('a.wkA').forEach(a=>a.replaceWith(document.createTextNode('\u0001'+wk(a)+'\u0001')));
+      c.querySelectorAll('a[href^="#"]').forEach(a=>a.replaceWith(document.createTextNode(a.textContent)));return bprText(c).replace(/\u0001/g,'');};
+    const walk=(node,c)=>{
+      Array.from(node.childNodes).forEach(ch=>{
+        if(ch.nodeType===3){const t=ch.textContent.trim();if(t){flush(c);c.items.push({type:'note',text:t});}return;}
+        if(ch.nodeType!==1)return;
+        const cl=ch.classList,tag=ch.tagName;
+        if(cl.contains('sec'))return;   /* every card is its own subsection (buildPrintReport's numbering) */
+        if(cl.contains('eqBlock')){if(!c.run)c.run={title:c.head||c.title,steps:[]};c.run.steps.push(bprStep(ch,'s'+(++c.n)));return;}
+        if(cl.contains('secHead')||tag==='BUTTON'||tag==='SCRIPT'||tag==='STYLE')return;
+        if(cl.contains('cr-results')){flush(c);c.items.push({type:'table',head:['Check','D/C','Status'],rows:Array.from(ch.querySelectorAll('.cr-line')).map(l=>{const st=bprText(l.querySelector('.cr-r')||l);
+          return [linkText(l.querySelector('.cr-d')||l).replace(/:$/,''),linkText(l.querySelector('.cr-m')||l),{t:st,cls:/FAIL/.test(st)?'ng':/PASS/.test(st)?'ok':'na'}];})});return;}
+        if(tag==='TABLE'&&!cl.contains('cr-wtab')){flush(c);const rows=Array.from(ch.rows);if(!rows.length)return;const hr=rows[0].querySelector('th')?rows.shift():null;
+          c.items.push({type:'table',head:hr?Array.from(hr.cells).map(linkText):[],rows:rows.map(r=>Array.from(r.cells).map(td=>{const t=linkText(td);return {t,n:/^[-−]?[\d.,]+$/.test(t),span:td.colSpan>1?td.colSpan:undefined};}))});Array.from(ch.querySelectorAll('svg')).filter(v=>!v.closest('.katex')).forEach(v=>c.items.push({type:'figure',svg:v.outerHTML}));   /* drawings laid out in a table */
+          return;}
+        if(tag.toLowerCase()==='svg'){flush(c);let cap='';const nx=(ch.parentElement&&ch.parentElement.querySelector(':scope > p.cr-cap'))||null;
+          const sib=ch.nextElementSibling&&ch.nextElementSibling.classList.contains('cr-cap')?ch.nextElementSibling:(ch.parentElement&&ch.parentElement.nextElementSibling&&ch.parentElement.nextElementSibling.classList.contains('cr-cap')?ch.parentElement.nextElementSibling:nx);
+          if(sib){cap=sib.textContent.trim();sib.dataset.used='1';}c.items.push({type:'figure',svg:ch.outerHTML,caption:cap});return;}
+        if(tag==='P'&&cl.contains('cr-cap')){if(ch.dataset.used)return;}
+        if(/^H[1-6]$/.test(tag)||cl.contains('cr-notesHd')||cl.contains('cr-resh')){flush(c);const t=ch.textContent.trim();if(t){c.head=t;c.items.push({type:'note',text:'— '+t+' —'});}return;}
+        if(ch.querySelector('.eqBlock,table,svg,.cr-results')){walk(ch,c);return;}
+        if(cl.contains('cr-bn')){flush(c);c.items.push({type:'note',text:linkText(ch)});return;}
+        const t=linkText(ch);if(t){flush(c);c.items.push({type:'note',warn:cl.contains('cr-noteBox')&&/^Note:/.test(t)&&!!ch.querySelector('b'),text:t});}
+      });
+    };
+    const lead=mk('General',('c'+(si+1))+'.0');
+    /* the chapter's own content outside the cards */
+    const clone=sec.cloneNode(true);clone.querySelectorAll('.sec').forEach(x=>x.remove());const hh=clone.querySelector(':scope > .cr-h1');if(hh)hh.remove();
+    walk(clone,lead);flush(lead);
+    cards.forEach((sc,k)=>{const t=sc.querySelector(':scope > .secHead .secTitle');const c=mk((t?t.textContent:'').replace(/^\s*\d+(\.\d+)*\.\s*/,'').replace(/:\s*$/,''),'c'+(si+1)+'.'+(k+1));
+      walk(sc.querySelector(':scope > .secBody')||sc,c);flush(c);subs.push(c);});
+    /* the lead content (cross-reference line, chapter result lines): before the cards, or after them for result lines */
+    const res=lead.items.filter(it=>it.type==='table'&&it.head[0]==='Check'), other=lead.items.filter(it=>res.indexOf(it)<0);
+    /* the chapter's own content before its cards goes at the top of its first card, so the cards keep buildPrintReport's numbers n.k
+       (the "see §n.k" texts); the "Results — …" heading is the title of the results subsection */
+    const other2=other.filter(it=>!(it.type==='note'&&/^— Results — /.test(it.text)));
+    const S2=[]; if(other2.length&&!subs.length) S2.push({title:title,items:other2}); else if(other2.length) subs[0].items=other2.concat(subs[0].items);
+    subs.forEach(c=>S2.push({title:c.title,items:c.items.length?c.items:[{type:'note',text:'—'}]}));
+    if(res.length) S2.push({title:'Results — '+title,items:res});
+    secs.push({title,subs:S2.length?S2:[{title:title,items:[{type:'note',text:'—'}]}],_cards:subs.length,_lead:0});
+  });
+  /* "§ in report": card -> subsection anchor of the viewer (rp-s<n>-<k>; k shifted by a leading "General") */
+  const map={}; Object.entries(window.BPAD_CARDMAP||{}).forEach(([k,v])=>{const m=/^crp-(\d+)-(\d+)$/.exec(v.id);if(!m)return;const s=secs[+m[1]-1];if(!s)return;map[k]='rp-s'+m[1]+'-'+(+m[2]+s._lead);});
+  window.BPRP_CARDMAP=map;
+  const P=S.proj||{};
+  return {title:'Base Plate & Anchor Bolt Design',subtitle:P.name||'Untitled',code:'ACI 318-19 Chapter 17 · AISC Design Guide 1',
+    info:[['Project',P.name],['Project No.',P.num],['Calculated by',P.by],['Date',P.date],['Checked by',P.chk],['Checked date',P.chkDate]],
+    head:{left:'Project No. '+(P.num||'—')+' — '+String(P.name||'—').slice(0,40),right:'Computed: '+(P.by||'—')+' '+(P.date||'')+' · Checked: '+(P.chk||'—')+' '+(P.chkDate||''),foot:(P.name||'Untitled')+' (Base Plate & Anchor Bolt Designer)'},
+    sections:secs.map(s=>({title:s.title,subs:s.subs})).concat([{title:'References',subs:[{title:'References',items:[{type:'table',head:['Reference','Provisions used'],rows:BPAD_REFS.map(r=>[bprText(Object.assign(document.createElement('div'),{innerHTML:r[0]})),bprText(Object.assign(document.createElement('div'),{innerHTML:r[1]}))])}]}]}])};
+}
+/* RPT-4: the Report tab (replaces RPT-3's buildReportTab; same tool bar controls, same document) */
+function bprControls(){
+  const chips=TABS().filter(([id])=>!(id==="tabVisual"||id==="tabReport"||id==="tabDetail")).map(([id,label])=>{
+    const optIn=(id==="tabValidation"||id==="tabManual"), on=optIn? S.print.sections[id]===true : S.print.sections[id]!==false;
+    return '<label class="rp-chip"><input type="checkbox" data-bprsec="'+id+'"'+(on?' checked':'')+'>'+sbdEscB(label+(optIn?" (appendix)":""))+'</label>'; }).join("");
+  return '<div class="rp-chips" role="group" aria-label="Report chapters">'+chips+'</div>'
+    +'<label class="rp-chip"><input type="checkbox" data-bprsec="tabDetail"'+(S.print.sections.tabDetail===true?' checked':'')+'>Include Detail Sheet appendix</label>'
+    +'<select data-bprcombos><option value="all"'+(S.print.combos.all!==false?' selected':'')+'>Every combination worked</option><option value="gov"'+(S.print.combos.all===false?' selected':'')+'>Governing combination only</option></select>';
+}
+function sbdEscB(s){ return String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])); }
+function bprWire(host){
+  host.querySelectorAll("input[data-bprsec]").forEach(cb=>cb.addEventListener("change",()=>{ S.print.sections[cb.dataset.bprsec]=cb.checked; autosave(); buildOutput(); }));
+  const cs=host.querySelector("select[data-bprcombos]"); if(cs) cs.addEventListener("change",()=>{ S.print.combos.all=(cs.value==="all"); autosave(); buildOutput(); });
+}
+function bprReportTab(pg){
+  if(!window.SharedReport||!window.SharedSteps){ pg.appendChild(el("div","errBox","shared/report.js or shared/steps.js is not loaded: keep the shared folder next to this file.")); return; }
+  const host=el("div","bprHost"); pg.appendChild(host);
+  host.appendChild(el("div","note","Building the calculation sheet…"));
+  /* building the whole sheet takes about a second: debounced so typing stays responsive (as RPT-2/3) */
+  clearTimeout(bpRptTimer);
+  bpRptTimer=setTimeout(()=>{ if(!host.isConnected || S.ui.tab!=="tabReport") return;
+    const sc=bpCrScroller(), keep=sc? sc.scrollTop : 0, tb=document.getElementById("tabBar");
+    let M; try{ M=bprModel(); }catch(e){ host.innerHTML=""; host.appendChild(el("div","errBox","Report error: "+sbdEscB(e&&e.message))); return; }
+    BPRP.api=SharedReport.mount(host,M,{closed:BPRP.closed,onGoto:bprGoto,controls:bprControls(),spy:true,stick:(sc&&tb)? tb.offsetHeight : 0});
+    BPRP.doc=BPRP.api.doc; bprWire(host);
+    if(sc) sc.scrollTop=keep;
+    if(BP_RPT_PENDING){ const [t,ci,card]=BP_RPT_PENDING.split("|"); BP_RPT_PENDING=null;
+      const m=window.BPRP_CARDMAP||{}, id=m[t+"|"+ci+"|"+card]||m[t+"||"+card]||m[t+"|"+(window.BPAD_GI)+"|"+card]; if(id) BPRP.api.go(id); }
+    host.dataset.ready="1"; },250);
+}
+/* [[tab:wk|tab|card|ci|text]]: "see §n.k" — to the tab and card where the value is worked (as the a.wkA links) */
+function bprGoto(name){ const p=String(name).split("|"); if(p[0]==="wk") bpadGoto(p[1],p[2],p[3]===""? null : p[3]); }
+function bprWillPrint(){ return document.body.classList.contains("rp-printing")||!!(BPRP.doc&&S.ui.tab==="tabReport"); }
+window.addEventListener("beforeprint",()=>{
+  if(!BPRP.doc||S.ui.tab!=="tabReport"||document.body.classList.contains("rp-printing")) return;
+  let box=document.getElementById("rp-print"); if(!box){ box=document.createElement("div"); box.id="rp-print"; document.body.appendChild(box); }
+  box.innerHTML='<div class="rp"><article class="rp-doc">'+SharedReport.html(BPRP.doc,{lazy:false})+'</article></div>';
+  document.body.classList.add("rp-printing");
+});
+
@@ -12489 +12639,2 @@ function init(){
-  window.addEventListener("beforeprint",()=>{ if(!document.getElementById("printReport").innerHTML) buildPrintReport(); bpadApplyPageCSS(true); });
+  window.addEventListener("beforeprint",()=>{ if(typeof bprWillPrint==="function"&&bprWillPrint()) return;   /* RPT-4: the Report tab prints itself (shared/report.js) */
+    if(!document.getElementById("printReport").innerHTML) buildPrintReport(); bpadApplyPageCSS(true); });
```

## 2026-11-01 — RPT-4b: the unused RPT-3 report viewer code removed (pure removal; no behaviour change) (PR: claude/bpad-rpt3-cleanup, PR #587: https://github.com/mlococo88/All-Structural/pull/587)
- **Coordinator request (2026-11-01):** delete the RPT-3 functions that RPT-4 (#580) left in place but no longer calls.
- **Removed** (anchor before: `/* RPT-2 (2026-10-24): Report tab — the calculation sheet on screen.`, through the `resize` listener that called `bpCrSizeBar`): the RPT-2/RPT-3 comments, `bpCrSpy`, `BP_RPT_CLOSED`, `bpCrKey`, `bpCrSizeBar`, `bpCrJump`, `bpCrSpyOff`, `bpCrSpyOn`, `buildReportTab` and `window.addEventListener("resize", … bpCrSizeBar(pg) …)`. None of them is referenced by any remaining code (checked by search: each name now occurs only in comments).
- **Kept** (used by RPT-4 `bprReportTab` and the "§ in report" handler): `let bpRptTimer=0, BP_RPT_PENDING=null;` and `bpCrScroller()`, under a new comment `/* RPT-4 (2026-11-01): the Report tab is the shared viewer …`. The `.crv-*` CSS stays: `buildPrintReport(target)` still gives the off-screen sheet the class `crdoc crv-doc` (its drawings are laid out with it).
- **Re-apply by hand:** delete the block named above and put back the two kept lines.
- **How verified (no behaviour change):** headless Chromium, origin/main (RPT-4) vs branch, 4 projects (default, MSA3A, torqued, last built-in validation case): the text of every output tab, the Report tab's text (`SharedReport.text`) and navigation tree, the "§ in report" jump target, `S` and localStorage identical; a `resize` event raises no error; 0 page errors. `node tests/check-syntax.mjs BasePlateAnchorDesigner.html` passes.
- **Provision:** none. **Saved data:** none.

## 2026-11-01 — BC-1: bolt-circle anchor layout (any n ≥ 3, rotation θ₀, bolt-circle diameter BC) and circular base plate (AASHTO LRFDLTS bending line, double-nut base) (calculation change for NEW layouts only; rectangular projects unchanged) (PR #600: https://github.com/mlococo88/All-Structural/pull/600)

- **Engineer direction (2026-11-01):** retire the sign/pole app's anchor tab and design pole anchorage in this app. Step 1 of 4: bolt-circle pattern and circular plate. Plate checks: keep this tool's methods where they apply; a circular plate uses the LRFDLTS bending-line method (as the Light Pole and Sign Post tool, LP-5).
- **New saved fields (defaults reproduce every older save):** `anchor.pattern` ("grid" default | "circle"), `anchor.nCircle` (8), `anchor.BC` (16 in), `anchor.theta0` (22.5°); `plate.shape` ("rect" default | "circle"), `plate.D` (24 in). A save without them loads as a rectangular grid on a rectangular plate. No key or format changes; no migration needed.
- **Where (anchor texts):**
  - `bpCircPattern()`, `bpCircPlate()`, `bpCircN()`, `bpCircGeomStep()` (new, before `function anchorCoords(){`).
  - `anchorCoords()`: `if(bpCircPattern()){` — n points x_i = (BC/2)cos(θ₀ + 360°(i−1)/n), y_i = (BC/2)sin(…), snapped to 1e-10 in (so 12√2·cos 45°/2 is exactly 6).
  - `computeAll()`: `const fx = bpCircPattern()? Math.max(g.xmax,-g.xmin) : (P.B/2 - A.edx);` (same for `fy`) — the DG1 anchor-line distance of a bolt circle is the outermost bolt; `vRowMask:(bpCircPattern()? frontSet : undefined)`.
  - `bpPlateEdgeMin()` (new): smallest anchor-to-plate-edge distance (rectangle: min(B/2 − |x|, N/2 − |y|); circle: D/2 − r). Used by `plateTearout()` (`const lc=((bpCircPattern()||bpCircPlate())? bpPlateEdgeMin() : …)-dh/2;`) and as the tension-side fallback arm in `plateBending()`.
  - `plateBendingLTS()` (new) and `plateBending()`: `if(bpCircPlate()) return plateBendingLTS(combo, cc);`.
  - `bpSfbRowSpread()` (new) and `sideFaceBlowout()`: `const sEdge0 = bpCircPattern()? bpSfbRowSpread(g, nearIsX) : (nearIsX ? (g.sy||0) : (g.sx||0));` — the §17.6.4.2 spacing s of a bolt circle is the spread of the anchor row at the near edge (the anchors `sfbEdgeDemand` sums), not the whole pattern.
  - `shearBreakout(nV, ca1, ha, shearDir, caOffset, condA, rowPts)`: for a bolt circle the A_Vc width of the edge the shear pushes toward uses the critical row's spread (`rowPts`); `shearCases()` and `comboCapacities()` pass the row.
  - `validateInputs()`: bolt-circle / circular-plate checks (n ≥ 3, BC > 0, anchors inside the plate, circular plate needs the bolt circle and an open double-nut stand-off, pole inside the bolt circle, no anchor reinforcement with a bolt circle).
  - Display: input panel (Layout, n, BC, θ₀; Plate shape, D), Input Summary, plan / anchor plan / force map / detail sheet / 3-D / DXF outlines, Base Plate tab model note, Anchor Bolts tab "Bolt-circle layout" worked step, PROFIS export note (circular plate written as its D × D square).
- **Before / After:** the full diff is below (`git diff` of the merge base, 2 lines of context).
- **Calculation callouts (CLAUDE.md §4):**
  1. *Bolt circle, anchor coordinates.* Before: only an nx × ny grid. After: also n bolts on a circle. Plan geometry, no code provision. Check: 4 bolts, θ₀ = 45°, BC = 12√2 = 16.9706 in → (±6, ±6) in, identical to the 2×2 grid with e = 3 in on an 18 in plate (`tests/bpad-circle.mjs` §2a: every computed value of C1, C3, C4, C5 in 4 variants — elastic, double nut, neutral axis, Hilti V/n — agrees to ≤ 2e-14 relative).
  2. *Side-face blowout group spacing (ACI 318-19 §17.6.4.2, Eq. 17.6.4.2), bolt circle only.* Before (would have applied to a circle): s = the pattern's full extent along the edge. After: s = the spread of the edge row (the anchors at the near edge). Grid: unchanged (a grid row spans the whole extent). Check: 8 bolts on BC 20, θ₀ 22.5°, near edge +x: the +x row is the 2 bolts at y = ±3.827 → s = 7.654 in (the whole pattern would give 18.478 in, unconservative).
  3. *Shear breakout A_Vc width (ACI 318-19 §17.7.2.1.3, Fig. R17.7.2.1(b)), bolt circle only.* Before (would have applied): width = whole-pattern extent + 1.5c_a1 each side. After: width = the critical row's spread + 1.5c_a1 each side (clipped by the side edges as before), for the edge the shear pushes toward. Grid: unchanged.
  4. *Circular base plate (AASHTO LRFDLTS 2nd Ed., base plates of double-nut connections — bending-line method; article number and b_eff expression to be confirmed against the engineer's copy, as LP-5).* m = (BC − D_pole)/2, b_eff = πD_pole/n, P_rod = max|T_i| (tension or compression: no bearing block), M_u = P_rod·m, t_req = √(4M_u/(0.90F_y b_eff)), DCR = t_req/t. AISC DG1 is not used for a circular plate. Check case H2: D = 24, t = 1.5 in, A36, 6 × 1 in Gr 55 on BC 16 (θ₀ 0), HSS8.625 round pole, double nut (clamp, 1 in), M_y = −600 kip·in, P = 0: Σx² = 6·64/2 = 192 in², |T|max = 600·8/192 = 25.0 kip; m = (16 − 8.625)/2 = 3.6875 in; b_eff = π·8.625/6 = 4.5160 in; M_u = 92.19 kip·in; t_req = √(368.75/(0.90·36·4.5160)) = 1.5875 in; DCR = 1.058 (tool 1.05834).
  5. *Tearout l_c (AISC 360-16 §J3.10), bolt circle / circular plate only.* l_c = (smallest anchor-to-plate-edge distance) − d_h/2. Grid on a rectangle: unchanged (min(e_x, e_y)).
  6. *Elastic bolt group of a bolt circle* (unchanged formula, T_i = P/n + M_x y_i/Σy² − M_y x_i/Σx²). Check case H1: 8 × 1 in on BC 20, θ₀ 22.5°, M_x = 960 kip·in, P = −3 kip: Σy² = 8·10²/2 = 400 in²; T_max = 960·9.2388/400 − 0.375 = 21.798 kip (tool 21.79811); ΣT = 2·21.798 + 2·8.809 = 61.215 kip (tool 61.21502). Same as the comparison case C6 forces (61.2 kip).
- **Existing projects:** no result changes. `tests/bpad-circle.mjs` §1 compares origin/main and this branch on 31 rectangular projects (the default, the three PROFIS validation cases, C1/C3/C4/C5 × 4 variants, and 11 variants with tension/shear/pedestal reinforcement, offsets, c_a overrides, stand-offs, welded / forced Case 2, uncracked + lb units + plate washer, a narrow member): computeAll, comboCapacities, allChecks, validation, the printed report text and the Report-tab model are identical. `tests/bpad-profis.mjs` passes (results identity on its 5 projects, the .pe reproduction and the export checks).
- **Other copies:** none (the bending-line method is also in `Light Pole and Sign Post.html` `anchorBolts()`, LP-5, for the Light Pole's own plate check; not shared code).
- **Open items:** (a) LRFDLTS article and b_eff for the bending line to be confirmed (as LP-5). (b) Anchor reinforcement is not available with a bolt circle in this version (blocked with a message; breakout as plain concrete, Condition B). (c) A circular plate requires an open double-nut stand-off (no grout bearing model over a disc).

```diff
diff --git a/BasePlateAnchorDesigner.html b/BasePlateAnchorDesigner.html
index 4945cc3..a0efc62 100644
--- a/BasePlateAnchorDesigner.html
+++ b/BasePlateAnchorDesigner.html
@@ -979,5 +979,6 @@ function defaultState(){
     proj:{name:"Untitled",num:"",by:"",date:new Date().toISOString().slice(0,10),chk:"",chkDate:""},
     /* geometry: plate */
-    plate:{ B:18, N:18, t:1.5, exc_x:0, exc_y:0, grade:"a36", holeDia:0 },   /* B along x (width), N along y (length); holeDia 0 = AISC DG1 Table 2.3 oversized hole */
+    plate:{ B:18, N:18, t:1.5, exc_x:0, exc_y:0, grade:"a36", holeDia:0,
+            shape:"rect", D:24 },   /* BC-1 (2026-11-01): shape "rect" (B × N, every save before BC-1) | "circle" (diameter D; double-nut pole base) */   /* B along x (width), N along y (length); holeDia 0 = AISC DG1 Table 2.3 oversized hole */
     /* column footprint — for schematic + DG1 bearing interface */
     col:{ shapeType:"W", shape:"W12X65", custom:false, d:12.1, b:12.0 },   /* d along y, b along x */
@@ -990,5 +991,8 @@ function defaultState(){
              washer_id:0,          /* washer hole diameter (0 → use d+1/8) */
              futa_from_grade:true, futa:0,
-             torqued:false },      /* BP-T1 (2026-10-21): anchor installation, false = untorqued (default; saves without the field are untorqued), true = torqued (ACI 318-19 Table 17.9.2a) */
+             torqued:false,        /* BP-T1 (2026-10-21): anchor installation, false = untorqued (default; saves without the field are untorqued), true = torqued (ACI 318-19 Table 17.9.2a) */
+             /* BC-1 (2026-11-01): layout "grid" (nx × ny, every save before BC-1) | "circle" (n bolts on a bolt circle of
+                diameter BC, the first at theta0 degrees counter-clockwise from +x, about the plate centre) */
+             pattern:"grid", nCircle:8, BC:16, theta0:22.5 },
     /* grout / stand-off — unified PROFIS-style type selector */
     grout:{ present:true, tg:1.0, fc_grout:5, taper:"1to1" },
@@ -1437,6 +1441,31 @@ function selInput(optList,get,set,labelFn,valFn){
 
 /* ---- anchor coordinates (plate-center origin) ---- */
+/* BC-1 (2026-11-01): bolt-circle layout and circular base plate. Both default off ("grid", "rect"); every save made
+   before BC-1 has neither field and takes the defaults, so its anchor coordinates and results are unchanged. */
+function bpCircPattern(){ return !!(S.anchor && S.anchor.pattern==="circle"); }
+function bpCircPlate(){ return !!(S.plate && S.plate.shape==="circle"); }
+function bpCircN(){ return Math.max(3, Math.round(+S.anchor.nCircle||0)); }
+/* BC-1: worked step for the bolt-circle layout (coordinates and the polar sums the elastic group uses) */
+function bpCircGeomStep(){
+  const A=S.anchor, n=bpCircN(), R=(+A.BC||0)/2, pts=anchorCoords();
+  const sx2=pts.reduce((a,p)=>a+p.x*p.x,0), sy2=pts.reduce((a,p)=>a+p.y*p.y,0);
+  return {title:"Bolt-circle layout",ref:"plan geometry (anchor coordinates used by every check)",
+    lines:["x_i=\\frac{BC}{2}\\cos\\left(\\theta_0+\\frac{360^\\circ (i-1)}{n}\\right),\\quad y_i=\\frac{BC}{2}\\sin\\left(\\theta_0+\\frac{360^\\circ (i-1)}{n}\\right)",
+      "\\frac{BC}{2}="+fmt(R,3)+"\\ \\text{in},\\ \\theta_0="+fmt(A.theta0,2)+"^\\circ,\\ n="+n+":\\quad "+pts.map((p,i)=>"("+fmt(p.x,3)+",\\,"+fmt(p.y,3)+")").join(",\\ "),
+      "\\sum x_i^2=\\sum y_i^2=\\frac{n\\,(BC/2)^2}{2}=\\frac{"+n+"\\times"+fmt(R,3)+"^2}{2}="+fmt(n*R*R/2,3)+"\\ \\text{in}^2\\quad(\\text{computed: }"+fmt(sx2,3)+",\\ "+fmt(sy2,3)+")",
+      "s=BC\\,\\sin(180^\\circ/n)="+fmt(2*R,3)+"\\times\\sin("+fmt(180/n,2)+"^\\circ)="+fmt(2*R*Math.sin(Math.PI/n),3)+"\\ \\text{in (chord between adjacent bolts)}"],
+    vars:[["BC",fmt(2*R,3)+" in","bolt-circle diameter"],["\\theta_0",fmt(A.theta0,2)+"°","angle of bolt 1, counter-clockwise from +x"],["n",String(n),"bolts (any n ≥ 3)"]]};
+}
 function anchorCoords(){
   const P=S.plate, A=S.anchor;
+  if(bpCircPattern()){
+    /* n bolts on the bolt circle of diameter BC: x_i = (BC/2)·cos(θ0 + 360°·i/n), y_i = (BC/2)·sin(θ0 + 360°·i/n),
+       in plate coordinates (origin at the plate centre). Same arithmetic as SharedAnchorGeom.circlePoints. */
+    const n=bpCircN(), R=Math.max(+A.BC||0,0)/2, a0=(+A.theta0||0)*Math.PI/180, pts=[];
+    for(let k=0;k<n;k++){ const a=a0+2*Math.PI*k/n; let x=R*Math.cos(a), y=R*Math.sin(a);
+      x=Math.round(x*1e10)/1e10; y=Math.round(y*1e10)/1e10;   /* snap to 1e-10 in, so 12√2·cos45°/2 is exactly 6 (no engineering effect) */
+      pts.push({i:k, x, y}); }
+    return pts;
+  }
   const nx=Math.max(1,Math.round(A.nx)), ny=Math.max(1,Math.round(A.ny));
   const xExtent=P.B/2 - A.edx;   /* outer bolt line offset from center, x */
@@ -1533,4 +1562,5 @@ function bpExportDxf(){
   /* ---------------- PLAN ---------------- */
   W.rect(LY.ped,-hx,-hy,hx,hy);
+  if(bpCircPlate()) W.circle(LY.plate,[px,py],P.D/2); else   /* BC-1 */
   W.rect(LY.plate,px-P.B/2,py-P.N/2,px+P.B/2,py+P.N/2);
   W.line(LY.cl,[-hx-2,0],[hx+2,0]); W.line(LY.cl,[0,-hy-2],[0,hy+2]);
@@ -1564,5 +1594,5 @@ function bpExportDxf(){
     [-hy-3*th,hy+3*th].forEach(y=>{ W.pline(LY.sec,[[x-a*0.4,y-a/2],[x-a*0.4,y+a/2],[x-a*1.4,y]],true); W.text(LY.sec,[x+a*0.5,y-a*0.35],th,"B"); }); }
   W.text(LY.txt,[-hx,-hy-3*th],th*1.4,"PLAN");
-  W.text(LY.txt,[-hx,-hy-5*th],th*0.8,"Pedestal "+fmt(C.Bx,2)+" x "+fmt(C.By,2)+" in; plate "+fmt(P.B,2)+" x "+fmt(P.N,2)+" x "+fmt(P.t,3)+" in; "+g.pts.length+" anchors "+fmt(A.dia,3)+" in dia., h_ef = "+fmt(A.hef,2)+" in; holes "+fmt(dh,3)+" in");
+  W.text(LY.txt,[-hx,-hy-5*th],th*0.8,"Pedestal "+fmt(C.Bx,2)+" x "+fmt(C.By,2)+" in; plate "+(bpCircPlate()? "dia. "+fmt(P.D,2) : fmt(P.B,2)+" x "+fmt(P.N,2))+" x "+fmt(P.t,3)+" in; "+g.pts.length+" anchors "+(bpCircPattern()? "on BC "+fmt(S.anchor.BC,2)+" in, " : "")+fmt(A.dia,3)+" in dia., h_ef = "+fmt(A.hef,2)+" in; holes "+fmt(dh,3)+" in");
   /* ---------------- SECTION along x ---------------- */
   const ox=C.Bx+Math.max(24,C.Bx*0.6), X=x=>ox+x;
@@ -2194,4 +2224,13 @@ function sfbEdgeDemand(combo, g){
 }
 
+/* BC-1: spread along the near edge of the anchors in the row nearest it (same row and tolerance as sfbEdgeDemand) */
+function bpSfbRowSpread(g, nearIsX){
+  const pos = nearIsX? (g.ca_x_pos<=g.ca_x_neg) : (g.ca_y_pos<=g.ca_y_neg);
+  const cv=g.pts.map(p=>nearIsX? p.x : p.y), av=g.pts.map(p=>nearIsX? p.y : p.x);
+  const lead=pos? Math.max(...cv) : Math.min(...cv);
+  const tol=1e-6+0.02*Math.max(g.sx||1,g.sy||1,1);
+  const row=av.filter((v,i)=>Math.abs(cv[i]-lead)<=tol);
+  return row.length>1? Math.max(...row)-Math.min(...row) : 0;
+}
 function sideFaceBlowout(nT, ca1, condA){
   const C=S.conc, A=S.anchor, sp=anchorSpec(A.dia);
@@ -2213,5 +2252,7 @@ function sideFaceBlowout(nT, ca1, condA){
   /* spacing along the near edge: if the near edge is an x-edge, use y-spacing (along edge), else x-spacing */
   const nearIsX = Math.min(g.ca_x_pos,g.ca_x_neg) <= Math.min(g.ca_y_pos,g.ca_y_neg);
-  const sEdge0 = nearIsX ? (g.sy||0) : (g.sx||0);
+  /* BC-1 (2026-11-01): for a bolt circle s is the spread, along the edge, of the anchor row nearest that edge (the
+     anchors of sfbEdgeDemand), not the whole pattern's extent (a grid row spans the whole extent, so a grid is unchanged) */
+  const sEdge0 = bpCircPattern()? bpSfbRowSpread(g, nearIsX) : (nearIsX ? (g.sy||0) : (g.sx||0));
   const groupApplies0 = (nT>1 && sEdge0>1e-6 && sEdge0 < 6*ca1);
   /* §17.6.4.1.1 corner factor: if c_a2 < 3·c_a1, N_sb of a SINGLE headed anchor
@@ -2228,5 +2269,5 @@ function sideFaceBlowout(nT, ca1, condA){
   /* §17.6.4.2 group factor: for multiple headed anchors along the edge spaced s < 6·ca1,
      Nsbg = Nsb·(1 + s/(6·ca1)), where s is the spacing of the outer anchors along the edge. */
-  const sEdge = nearIsX ? (g.sy||0) : (g.sx||0);
+  const sEdge = sEdge0;
   const groupApplies = (nT>1 && sEdge>1e-6 && sEdge < 6*ca1);
   const alphaGroup = groupApplies ? (1 + sEdge/(6*ca1)) : 1.0;
@@ -2343,5 +2384,5 @@ function shearCases(cb, condA){
   /* ---- evaluate each case with the SAME breakout math the main check uses --- */
   list.forEach(c=>{
-    const sb=shearBreakout(c.nRes, c.row.ca1, C.H, dir, c.row.setback, condA);
+    const sb=shearBreakout(c.nRes, c.row.ca1, C.H, dir, c.row.setback, condA, g.pts.filter((p,i)=>c.mask[i]));
     c.sb=sb; c.ca1=sb.ca1; c.phiVcbg=sb.phiVcbg;
     c.dcr = sb.phiVcbg>1e-9? (c.V/sb.phiVcbg) : Infinity;
@@ -2363,5 +2404,5 @@ function shearCases(cb, condA){
 }
 
-function shearBreakout(nV, ca1, ha, shearDir, caOffset, condA){
+function shearBreakout(nV, ca1, ha, shearDir, caOffset, condA, rowPts){
   const C=S.conc, A=S.anchor, sp=anchorSpec(A.dia);
   const fc=Math.min(C.fc,10), da=sp.d;
@@ -2435,6 +2476,11 @@ function shearBreakout(nV, ca1, ha, shearDir, caOffset, condA){
        concrete edges, and by member thickness ha. §17.7.2.1, Fig. R17.7.2.1b Case 3. */
     /* extent of anchors ALONG the edge (perpendicular to shear direction) */
-    const alongMin = isX ? g.ymin : g.xmin;
-    const alongMax = isX ? g.ymax : g.xmax;
+    /* BC-1 (2026-11-01): for a bolt circle the width is that of the critical row (rowPts, the anchors the case puts
+       the shear on), not the whole pattern; a grid row spans the whole pattern, so a grid is unchanged */
+    const alT = !shearDir? 0 : (e.name==="+x"?shearDir.x : e.name==="-x"?-shearDir.x : e.name==="+y"?shearDir.y : -shearDir.y);
+    const domX = !!shearDir && Math.abs(shearDir.x)>=Math.abs(shearDir.y);   /* shearCases builds the rows along the dominant shear axis */
+    const rp = (bpCircPattern() && rowPts && rowPts.length && !parallel && alT>0.05 && isX===domX)? rowPts : null;   /* the row is defined for the edge the shear pushes toward */
+    const alongMin = rp? Math.min(...rp.map(p=>isX?p.y:p.x)) : (isX ? g.ymin : g.xmin);
+    const alongMax = rp? Math.max(...rp.map(p=>isX?p.y:p.x)) : (isX ? g.ymax : g.xmax);
     /* perpendicular concrete edges bounding the width */
     const perpPos = isX ? g.ca_y_pos : g.ca_x_pos;   /* distance from outer anchor to +edge */
@@ -2809,5 +2855,5 @@ function computeAll(){
     /* effective bearing width per direction = plate perp dimension (rigid) */
     /* --- bending about y (My): length L=B(x), width Wb=N(y) --- */
-    const fx = (P.B/2 - A.edx);   /* dist center->tension anchor line, x */
+    const fx = bpCircPattern()? Math.max(g.xmax,-g.xmin) : (P.B/2 - A.edx);   /* dist center->tension anchor line, x (BC-1: bolt circle → outermost bolt) */
     /* DG1 classifies eccentricity and solves the bearing length using the DESIGN
        bearing stress f_p,max = phi(0.85 f'c)sqrt(A2/A1) — phi included (DG1 2nd ed. §3.3).
@@ -2817,5 +2863,5 @@ function computeAll(){
     const resX = dg1Uniaxial(Math.max(Pc,0), Math.abs(cb.My), P.B, P.N, fpDesign, fx);
     /* --- bending about x (Mx): length L=N(y), width Wb=B(x) --- */
-    const fy = (P.N/2 - A.edy);
+    const fy = bpCircPattern()? Math.max(g.ymax,-g.ymin) : (P.N/2 - A.edy);
     const resY = dg1Uniaxial(Math.max(Pc,0), Math.abs(cb.Mx), P.N, P.B, fpDesign, fy);
 
@@ -2929,5 +2975,5 @@ function computeAll(){
 
     return {ci,name:cb.name,raw:cb,Pc,resX,resY,fx,fy,nTx,nTy,TuX,TuY,Tu_perX,Tu_perY,uplift,
-      vCase,vCaseOffset,
+      vCase,vCaseOffset,vRowMask:(bpCircPattern()? frontSet : undefined),   /* BC-1: only for a bolt circle (a grid result object is unchanged) */
       Tu_per,nT,nV,Tu_group,Vres,Vu_per,frontDesc,eccN,eccN_x,eccN_y,perAnchor,Tmax_anchor,nT_dist,
       na:naRes, naUsed, openSO, Ixx, Iyy, nAll,
@@ -3079,5 +3125,5 @@ function comboCapacities(cc, combo){
   /* the critical row is whichever the governing case selected, so the breakout
      must be projected from THAT row's axis (§17.7.2.1.1) */
-  const sbk = shearBreakout(nV, ca1v, C.H, shearDir, combo.vCaseOffset||0, condAV);
+  const sbk = shearBreakout(nV, ca1v, C.H, shearDir, combo.vCaseOffset||0, condAV, combo.vRowMask? g.pts.filter((p,i)=>combo.vRowMask[i]) : null);
   const pry = pryout(nV, tb);
   /* Shear bases mirror the tension ones: steel rupture and stand-off bending are
@@ -3202,5 +3248,53 @@ function interaction(Nua, phiNn, Vua, phiVn){
    examples assign each rod a tributary width; the half-plate strip is that
    assumption for a two-row layout. */
+/* BC-1 (2026-11-01): clear distance from each anchor centre to the plate edge, the smallest over the anchors.
+   Rectangular plate: min(B/2 − |x|, N/2 − |y|); circular plate: D/2 − r. Used for the tearout l_c and as the
+   tension-side fallback arm of a bolt-circle layout. The rectangular grid keeps min(e_x, e_y) (the same number). */
+function bpPlateEdgeMin(){
+  const P=S.plate, pts=anchorCoords();
+  if(!pts.length) return 0;
+  if(bpCircPlate()) return Math.min(...pts.map(p=>(+P.D||0)/2-Math.hypot(p.x,p.y)));
+  return Math.min(...pts.map(p=>Math.min(P.B/2-Math.abs(p.x), P.N/2-Math.abs(p.y))));
+}
+/* BC-1 (2026-11-01): circular base plate of a double-nut (leveling-nut) pole base — AASHTO LRFDLTS bending-line
+   method, as the Light Pole and Sign Post tool (LP-5, engineer decision 2026-11-01). AISC DG1 is written for a
+   rectangular plate bearing on concrete and is not used for a circular plate. The base has no bearing block (an open
+   stand-off is required for a circular plate, see validateInputs), so every rod force, tension or compression, loads
+   the plate through its nut: P_rod = max_i |T_i| from the elastic bolt group. The plate cantilevers from the bending
+   line at the pole face (tangent to the pole, normal to the radius through the rod) over m = (BC − D_pole)/2; the
+   effective width per rod at the pole face is b_eff = π·D_pole/n; plastic plate strip, φ_f = 0.90:
+     M_u = P_rod·m ≤ φ_f·F_y·b_eff·t²/4   ⇒   t_req = √(4·P_rod·m / (φ_f·F_y·b_eff)).
+   The LRFDLTS article and the exact b_eff expression are to be confirmed against the engineer's copy (as LP-5). */
+function plateBendingLTS(combo, cc){
+  const P=S.plate, pg=pgrade(P.grade), phi=0.90, Fy=pg.Fy, col=colDims();
+  const pts=(combo.perAnchor||[]), n=Math.max(pts.length,1);
+  const BC=bpCircPattern()? Math.max(+S.anchor.BC||0,0) : 2*Math.max(0,...pts.map(p=>Math.hypot(p.x,p.y)));
+  const round=(!S.col.custom && S.col.shapeType!=="W" && hssOf(S.col.shape).kind==="HSSround");
+  const Dp=round? col.b : Math.min(col.b,col.d);
+  let gov=null; pts.forEach(p=>{ if(!gov || Math.abs(p.t)>Math.abs(gov.t)) gov=p; });
+  const Prod=gov? Math.abs(gov.t) : 0;
+  const m=Math.max(0,(BC-Dp)/2), beff=Math.PI*Math.max(Dp,1e-6)/n;
+  const Mu=Prod*m;
+  const tReq=Math.sqrt(Math.max(0,4*Mu/(phi*Fy*beff)));
+  const dcr=P.t>0? tReq/P.t : Infinity;
+  return {lts:true,phi,Fy,BC,Dp,round,n,Prod,govN:gov?gov.n:null,govT:gov?gov.t:0,m,beff,Mu,tReq,tp:P.t,dcr,Tu_per:Prod,
+    steps:[
+      {title:"Circular base plate — bending line at the pole face (double-nut base)",ref:"AASHTO LRFDLTS 2nd Ed., base plates of double-nut connections (bending-line method; article to be confirmed)",
+       lines:[
+        "m=\\frac{BC-D_{pole}}{2}=\\frac{"+fmt(BC,3)+"-"+fmt(Dp,3)+"}{2}="+fmt(m,3)+"\\ \\text{in}",
+        "b_{eff}=\\frac{\\pi D_{pole}}{n}=\\frac{\\pi\\times"+fmt(Dp,3)+"}{"+n+"}="+fmt(beff,3)+"\\ \\text{in}",
+        "P_{rod}=\\max_i|T_i|="+fmt(Prod,3)+"\\ \\text{kip}\\quad(\\text{anchor "+(gov?gov.n:"—")+", "+(gov&&gov.t<0?"compression through the leveling nut":"tension")+"})",
+        "M_u=P_{rod}\\,m="+fmt(Prod,3)+"\\times"+fmt(m,3)+"="+fmt(Mu,3)+"\\ \\text{kip-in}",
+        "t_{req}=\\sqrt{\\frac{4M_u}{\\phi_f F_y b_{eff}}}=\\sqrt{\\frac{4\\times"+fmt(Mu,3)+"}{0.90\\times"+fmt(Fy,0)+"\\times"+fmt(beff,3)+"}}="+fmt(tReq,3)+"\\ \\text{in}",
+        "\\text{DCR}=\\frac{t_{req}}{t_p}=\\frac{"+fmt(tReq,3)+"}{"+fmt(P.t,3)+"}="+fmt(dcr,3)],
+       vars:[["BC",fmt(BC,3)+" in","bolt-circle diameter"],
+             ["D_{pole}",fmt(Dp,3)+" in",round?"pole (round HSS) outside diameter at the base":"pole width at the base: the smaller of b and d (the column is not round — check the bending line for a non-round pole)"],
+             ["n",String(n),"anchor rods"],
+             ["P_{rod}",fmt(Prod,3)+" kip","largest rod force, tension or compression (no bearing block: the rods carry the compression through the leveling nuts)"],
+             ["\\phi_f","0.90","flexure of the plate strip (plastic section b_eff·t²/4)"],
+             ["F_y",fmt(Fy,0)+" ksi","plate yield strength"]]}]};
+}
 function plateBending(combo, cc){
+  if(bpCircPlate()) return plateBendingLTS(combo, cc);
   const P=S.plate, pg=pgrade(P.grade);
   const phi=0.90, Fy=pg.Fy;
@@ -3255,5 +3349,5 @@ function plateBending(combo, cc){
   if(armCands.length){ armT=Math.min(...armCands);
     armNote="highest-tension anchor to the nearest DG1 critical section ("+(isRound?"0.80D / 0.80D":("0.95d / "+(isW?"0.80b_f":"0.95b")))+")"; }
-  else { armT=Math.min(S.anchor.edx,S.anchor.edy);
+  else { armT=bpCircPattern()? bpPlateEdgeMin() : Math.min(S.anchor.edx,S.anchor.edy);
     armNote="anchor lies INSIDE the column footprint — cantilever to a column face is undefined; falling back to the edge distance. Verify plate bending locally (web bending per DG1 Step 3)."; }
   const beff=Math.max(P.B,P.N)/2;
@@ -3319,5 +3413,5 @@ function plateTearout(combo){
   const hs=anchorHoleDG1(sp.d);
   const dh=(P.holeDia>0)? P.holeDia : hs.dh;
-  const lc=Math.min(S.anchor.edx,S.anchor.edy)-dh/2;  /* clear distance to edge */
+  const lc=((bpCircPattern()||bpCircPlate())? bpPlateEdgeMin() : Math.min(S.anchor.edx,S.anchor.edy))-dh/2;  /* clear distance to edge (BC-1: bolt circle / circular plate → smallest anchor-to-plate-edge distance) */
   const Rn_to=1.2*lc*t*Fu;   /* tearout */
   const Rn_br=2.4*sp.d*t*Fu; /* bearing */
@@ -4876,6 +4970,14 @@ function buildInputPanel(){
 
   mkSection("inGeom","1. Plate & Column Geometry",body=>{
+    /* BC-1 (2026-11-01): rectangular (default) or circular plate */
+    fRow(body,"Plate shape",selInput([["rect","Rectangular B × N"],["circle","Circular (pole base, double nut)"]],
+      ()=>S.plate.shape||"rect",v=>{ S.plate.shape=v; if(v==="circle"){ if(!(+S.plate.D>0)) S.plate.D=Math.max(S.plate.B,S.plate.N); S.plate.B=S.plate.D; S.plate.N=S.plate.D; } },o=>o[1],o=>o[0]),"");
+    if(bpCircPlate()){
+      fRow(body,"Plate diameter D",numInput(()=>S.plate.D,v=>{ S.plate.D=v; S.plate.B=v; S.plate.N=v; },0.5),"in");
+      body.appendChild(el("div","note","Circular plate: checked by the AASHTO LRFDLTS bending-line method at the pole face (Plate tab), with the bolt-circle layout and a double-nut (leveling-nut) stand-off. The drawings and the stand-off lever arm use D; B = N = D is kept for the bounding box."));
+    } else {
     fRow(body,"Plate width B (x)",numInput(()=>S.plate.B,v=>S.plate.B=v,0.5),"in");
     fRow(body,"Plate length N (y)",numInput(()=>S.plate.N,v=>S.plate.N=v,0.5),"in");
+    }
     fRow(body,"Plate thickness t",numInput(()=>S.plate.t,v=>S.plate.t=v,0.125),"in");
     fRow(body,"Anchor hole dia. d_h",numInput(()=>S.plate.holeDia||0,v=>S.plate.holeDia=v,0.0625),"in",
@@ -4906,8 +5008,22 @@ function buildInputPanel(){
     fRow(body,"Grade",selInput(LIB.anchorGrades,()=>S.anchor.grade,v=>S.anchor.grade=v,o=>o.name,o=>o.id),"");
     fRow(body,"Effective embedment hef",numInput(()=>S.anchor.hef,v=>S.anchor.hef=v,0.5),"in");
+    /* BC-1 (2026-11-01): rectangular grid (default) or bolt circle */
+    fRow(body,"Layout",selInput([["grid","Rectangular grid nx × ny"],["circle","Bolt circle (n bolts)"]],
+      ()=>S.anchor.pattern||"grid",v=>{ S.anchor.pattern=v; if(v==="circle"){ S.tRebar.present=false; S.vRebar.present=false; } },o=>o[1],o=>o[0]),"");
+    if(bpCircPattern()){
+      fRow(body,"Number of bolts n",numInput(()=>S.anchor.nCircle,v=>S.anchor.nCircle=Math.max(3,Math.round(v)),1),"",
+        "Any n ≥ 3 (4, 6, 8 and 12 are the usual pole patterns).");
+      fRow(body,"Bolt-circle diameter BC",numInput(()=>S.anchor.BC,v=>S.anchor.BC=v,0.25),"in");
+      fRow(body,"Rotation θ₀ of bolt 1",numInput(()=>S.anchor.theta0,v=>S.anchor.theta0=v,7.5),"deg",
+        "Angle of the first bolt, counter-clockwise from +x. Bolt i is at θ₀ + 360°·(i − 1)/n.");
+      { const n=el("div","note"); const g0=anchorCoords();
+        n.innerHTML="Bolt i: x<sub>i</sub> = (BC/2)·cos(θ<sub>0</sub> + 360°·(i − 1)/n), y<sub>i</sub> = (BC/2)·sin(θ<sub>0</sub> + 360°·(i − 1)/n): "+g0.map((p,i)=>(i+1)+": ("+fmt(p.x,2)+", "+fmt(p.y,2)+")").join("; ")+" in. Chord between adjacent bolts s = BC·sin(180°/n) = "+fmt((+S.anchor.BC||0)*Math.sin(Math.PI/bpCircN()),3)+"″. Anchor reinforcement (Sections 7 / 8) is not available with a bolt circle in this version.";
+        body.appendChild(n); }
+    } else {
     fRow(body,"Bolts along x",numInput(()=>S.anchor.nx,v=>S.anchor.nx=Math.max(1,Math.round(v)),1),"");
     fRow(body,"Bolts along y",numInput(()=>S.anchor.ny,v=>S.anchor.ny=Math.max(1,Math.round(v)),1),"");
     fRow(body,"Edge dist. to bolt line, x",numInput(()=>S.anchor.edx,v=>S.anchor.edx=v,0.25),"in");
     fRow(body,"Edge dist. to bolt line, y",numInput(()=>S.anchor.edy,v=>S.anchor.edy=v,0.25),"in");
+    }
     fRow(body,"Head / bearing type",selInput(
       [["heavyhex","Hex head bolt"],["hvyhexhead","Heavy hex head bolt"],["sqhead","Square head bolt"],["hvysqhead","Heavy square bolt"],["stud","Welded headed stud (AWS D1.1 B)"],["platewasher","Plate washer"],["plainrod","Plain threaded rod (no head)"]],
@@ -5920,5 +6036,5 @@ function allChecks(){
   let bpGov={dcr:-1};
   CC.combos.forEach(c=>{ const pb=plateBending(c,CC); if(pb.dcr>bpGov.dcr) bpGov=Object.assign({combo:c.name},pb); });
-  checks.push({label:"Base Plate Bending",ref:"AISC DG1",dcr:bpGov.dcr,combo:bpGov.combo,tab:"tabPlate"});
+  checks.push({label:"Base Plate Bending",ref:(bpCircPlate()?"LRFDLTS bending line":"AISC DG1"),dcr:bpGov.dcr,combo:bpGov.combo,tab:"tabPlate"});
   let toGov={dcr:-1};
   CC.combos.forEach(c=>{ const to=plateTearout(c); if(to.dcr>toGov.dcr) toGov=Object.assign({combo:c.name},to); });
@@ -6665,7 +6781,7 @@ function buildInputEcho(pg){
   mkSection("ieSummary","Input Summary",body=>{
     const rows=[
-      ["Plate", S.plate.B+"″ × "+S.plate.N+"″ × "+S.plate.t+"″, "+pgrade(S.plate.grade).name],
+      ["Plate", (bpCircPlate()? "Ø"+S.plate.D+"″ (circular) × "+S.plate.t+"″" : S.plate.B+"″ × "+S.plate.N+"″ × "+S.plate.t+"″")+", "+pgrade(S.plate.grade).name],
       ["Column", colDims().label+", ecc ("+S.plate.exc_x+", "+S.plate.exc_y+")″"],
-      ["Anchors", S.anchor.nx+"×"+S.anchor.ny+" of "+fmt(S.anchor.dia,3)+"″ "+agrade(S.anchor.grade).name+", hef="+S.anchor.hef+"″, "+(S.anchor.torqued?"torqued":"untorqued")],
+      ["Anchors", (bpCircPattern()? bpCircN()+" on a bolt circle BC = "+fmt(S.anchor.BC,3)+"″ (θ₀ = "+fmt(S.anchor.theta0,2)+"°)" : S.anchor.nx+"×"+S.anchor.ny)+" of "+fmt(S.anchor.dia,3)+"″ "+agrade(S.anchor.grade).name+", hef="+S.anchor.hef+"″, "+(S.anchor.torqued?"torqued":"untorqued")],
       ["Grout", S.grout.present?(S.grout.tg+"″, f'c="+S.grout.fc_grout+" ksi, "+S.grout.taper):"none"],
       ["Concrete", "f'c="+S.conc.fc+" ksi, "+S.conc.Bx+"×"+S.conc.By+"×"+S.conc.H+"″, "+(S.conc.cracked?"cracked":"uncracked")],
@@ -6709,4 +6825,9 @@ function buildPlateTab(pg){
   comboSelector(pg);
   const c=CC.combos[S.detailCombo];
+  if(bpCircPlate()){   /* BC-1: circular plate of a double-nut pole base — no DG1 bearing; bending line (LRFDLTS) */
+    mkSection("pbClass","1. Circular Base Plate — Model",body=>{
+      body.appendChild(el("div","note","Circular base plate Ø"+fmt(S.plate.D,2)+"″ × "+fmt(S.plate.t,3)+"″ on a double-nut (leveling-nut) base with an open stand-off. There is no bearing block: the anchor rods carry tension and compression (elastic bolt group, worked on the Anchor Bolts tab), and every rod force loads the plate through its nut. AISC DG1 (rectangular plate bearing on concrete) is not used. The plate is checked by the AASHTO LRFDLTS bending-line method (as the Light Pole and Sign Post tool, LP-5). The concrete bearing check does not apply."));
+    },pg);
+  } else
   mkSection("pbClass","1. Eccentricity Classification (DG1)",body=>{
     body.appendChild(el("div","note","Rigid base plate, iterative neutral-axis solution. Each moment axis is solved independently; the two are combined by SRSS on the resulting anchor tension demand. Bending about y uses plate length B in the bending direction; bending about x uses N."));
@@ -6728,5 +6849,5 @@ function buildPlateTab(pg){
   mkSection("pbBend","2. Base Plate Bending",body=>{
     const soB=standoffParams();
-    if(soB.hasStandoff && !soB.groutFilled){
+    if(soB.hasStandoff && !soB.groutFilled && !bpCircPlate()){
       body.appendChild(el("div","warnBox","Open stand-off (no grout): the DG1 cantilever model below assumes the plate bears on concrete, which does not occur here. With an air gap the plate spans between anchors and is governed by anchor reactions, not bearing pressure — treat this result as indicative only and check the plate as a beam/plate spanning the anchor pattern."));
     }
@@ -6758,4 +6879,5 @@ function buildAnchorTab(pg){
     drawForceMap(body,c);   /* GFX-C: forces, neutral axis and bearing block for this combination */
     anchorForceTable(body,c);
+    if(bpCircPattern()) body.appendChild(eqBlock(bpCircGeomStep()));   /* BC-1: the bolt-circle coordinates, worked */
   },pg);
 
@@ -7969,8 +8091,12 @@ function drawPlan(body){
   rect(s,X(-C.Bx/2),Y(C.By/2),C.Bx*sc,C.By*sc,"#f2efe8","#8a8577",1.2,"6 4");
   txt(s,X(C.Bx/2)-4,Y(C.By/2)+13,"concrete pedestal","lblTxt","end",9,"#8a8577");
-  /* plate (shifted) */
-  rect(s,XP(-P.B/2),YP(P.N/2),P.B*sc,P.N*sc,"#f6f4ee","#333",1.6);
+  /* plate (shifted); BC-1: circular plate as a circle */
+  if(bpCircPlate()) circ(s,XP(0),YP(0),(P.D/2)*sc,"#f6f4ee","#333",1.6);
+  else rect(s,XP(-P.B/2),YP(P.N/2),P.B*sc,P.N*sc,"#f6f4ee","#333",1.6);
   /* column footprint (plate ecc, then plate offset) */
   colPlanDraw(s,XP,YP,sc);   /* G1: I-shape for W columns */
+  /* BC-1: bolt circle (dashed) through the anchor centres, with its diameter and the rotation of bolt 1 */
+  if(bpCircPattern()){ const rb=(+A.BC||0)/2*sc; const bc=circ(s,XP(0),YP(0),rb,"none","#7a4b00",1); bc.setAttribute("stroke-dasharray","5 4");
+    g.pts.forEach((p,i)=>txt(s,XP(p.x*1.0)+(p.x>=0?1:-1)*(Math.max(4,A.dia/2*sc)+3),YP(p.y)-Math.max(4,A.dia/2*sc)-2,String(i+1),"lblTxt",p.x>=0?"start":"end",8,"#7a4b00")); }
   /* anchors (plate coords) */
   const ar=Math.max(4,A.dia/2*sc);
@@ -7996,8 +8122,13 @@ function drawPlan(body){
 
   /* plate (inner lanes) */
+  if(bpCircPlate()){
+    clickableDim(s,"h",XP(-P.D/2),XP(P.D/2),topLane(0),"D = "+fmt(P.D,2)+'"',
+      {onEdit:()=>editNum("Plate diameter D (in)",P.D,applyGeomEdit(v=>{S.plate.D=v;S.plate.B=v;S.plate.N=v;}),'"')});
+  } else {
   clickableDim(s,"h",XP(-P.B/2),XP(P.B/2),topLane(0),"B = "+fmt(P.B,2)+'"',
     {onEdit:()=>editNum("Plate width B (in)",P.B,applyGeomEdit(v=>S.plate.B=v),'"')});
   clickableDim(s,"v",YP(P.N/2),YP(-P.N/2),lftLane(0),"N = "+fmt(P.N,2)+'"',
     {onEdit:()=>editNum("Plate length N (in)",P.N,applyGeomEdit(v=>S.plate.N=v),'"')});
+  }
 
   /* anchor spacing (inside the plate, below/right of the cluster).
@@ -8027,4 +8158,8 @@ function drawPlan(body){
         ]);
   };
+  if(bpCircPattern()){   /* BC-1: the bolt circle is dimensioned by BC (and θ0), not by s_x / e_x */
+    clickableDim(s,"h",XP(-(+A.BC||0)/2),XP((+A.BC||0)/2),botLane(0),"BC = "+fmt(A.BC,2)+'" ('+bpCircN()+" bolts, θ₀ = "+fmt(A.theta0,1)+"°)",
+      {onEdit:()=>editNum("Bolt-circle diameter BC (in)",A.BC,applyGeomEdit(v=>S.anchor.BC=v),'"')});
+  } else {
   if(g.pts.length>1 && (g.xmax-g.xmin)>0.05){
     clickableDim(s,"h",XP(g.xmin),XP(g.xmax),botLane(0),"s_x = "+fmt(g.xmax-g.xmin,2)+'"',
@@ -8035,4 +8170,5 @@ function drawPlan(body){
       {onEdit:()=>spanEdit("y")});
   }
+  }
   /* ---- anchor edge distance to PLATE edge, all four sides ----
      NOTE the bolt grid is symmetric by construction (anchorCoords builds it from
@@ -8073,8 +8209,10 @@ function drawPlan(body){
   const edxEdit=()=>edgeEdit("x");
   const edyEdit=()=>edgeEdit("y");
+  if(!bpCircPattern() && !bpCircPlate()){
   clickableDim(s,"h",XP(-P.B/2),XP(g.xmin),botLane(1),"e_x="+fmt(A.edx,2)+'"',{onEdit:edxEdit});
   clickableDim(s,"h",XP(g.xmax),XP(P.B/2),botLane(1),"e_x="+fmt(P.B/2-g.xmax,2)+'"',{onEdit:edxEdit});
   clickableDim(s,"v",YP(-P.N/2),YP(g.ymin),lftLane(1),"e_y="+fmt(A.edy,2)+'"',{onEdit:edyEdit});
   clickableDim(s,"v",YP(g.ymax),YP(P.N/2),lftLane(1),"e_y="+fmt(P.N/2-g.ymax,2)+'"',{onEdit:edyEdit});
+  }
 
   /* ---- plate edge to PEDESTAL edge — the concrete ledge, per side ----
@@ -8679,4 +8817,5 @@ function drawAnchorPlan(body, c){
   /* pedestal + plate outlines */
   rect(s,X(-C.Bx/2),Y(C.By/2),C.Bx*sc,C.By*sc,"#f2efe8","#8a8577",1.1,"6 4");
+  if(bpCircPlate()) circ(s,XP(0),YP(0),(P.D/2)*sc,"#fbfaf6","#333",1.4); else   /* BC-1 */
   rect(s,XP(-P.B/2),YP(P.N/2),P.B*sc,P.N*sc,"#fbfaf6","#333",1.4);
   colPlanDraw(s,XP,YP,sc,{fill:"rgba(58,110,165,.07)",stroke:"#9db4cc",sw:1,label:false});   /* G1: column footprint for orientation */
@@ -8840,4 +8979,5 @@ function drawForceMap(body,c){
   const s=svg(W,H), tag=makeTagPlacer();
   const hx=P.B/2, hy=P.N/2;
+  if(bpCircPlate()) circ(s,X(0),Y(0),(P.D/2)*sc,"#fbfaf6","#333",1.4); else
   rect(s,X(-hx),Y(hy),P.B*sc,P.N*sc,"#fbfaf6","#333",1.4);
   /* bearing block */
@@ -8947,4 +9087,5 @@ function drawSheetPlan(body){
   const s=svg(W,H);
   rect(s,X(-C.Bx/2),Y(C.By/2),C.Bx*sc,C.By*sc,"#f2efe8","#8a8577",1.2,"6 4");
+  if(bpCircPlate()) circ(s,XP(0),YP(0),(P.D/2)*sc,"#f6f4ee","#333",1.6); else   /* BC-1 */
   rect(s,XP(-P.B/2),YP(P.N/2),P.B*sc,P.N*sc,"#f6f4ee","#333",1.6);
   colPlanDraw(s,XP,YP,sc,{fill:"rgba(58,110,165,.10)",stroke:"#9db4cc",sw:1,label:false});
@@ -9503,4 +9644,5 @@ function drawHairpinPlan(body, cGov, opt){
 
   rect(s,X(-C.Bx/2),Y(C.By/2),C.Bx*sc,C.By*sc,"#f2efe8","#8a8577",1.2,"6 4");
+  if(bpCircPlate()) circ(s,XP(0),YP(0),(P.D/2)*sc,"#fbfaf6","#333",1.3); else   /* BC-1 */
   rect(s,XP(-P.B/2),YP(P.N/2),P.B*sc,P.N*sc,"#fbfaf6","#333",1.3);
   colPlanDraw(s,XP,YP,sc,{fill:"rgba(58,110,165,.07)",stroke:"#9db4cc",sw:1,label:false});   /* G1: column footprint for orientation */
@@ -10849,4 +10991,7 @@ function build3D(container){
   function box(gr,mat,w,d,h,cx,cy,cz){ const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); setPos(m,cx,cy,cz); gr.add(m);
     const e=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w,h,d)),new THREE.LineBasicMaterial({color:0x333333})); e.position.copy(m.position); gr.add(e); return m; }
+  /* BC-1 (2026-11-01): vertical cylinder (circular plate / circular pier), axis along our z */
+  function cyl(gr,mat,D,h,cx,cy,cz){ const m=new THREE.Mesh(new THREE.CylinderGeometry(D/2,D/2,h,64),mat); setPos(m,cx,cy,cz); gr.add(m);
+    const e=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CylinderGeometry(D/2,D/2,h,64),30),new THREE.LineBasicMaterial({color:0x333333})); e.position.copy(m.position); gr.add(e); return m; }
   /* z stack. plate frame offset on pedestal by (pxo,pyo) in our x,y (=three x,z) */
   const pxo=C.plate_off_x||0, pyo=C.plate_off_y||0;
@@ -10854,7 +10999,8 @@ function build3D(container){
   box(groups.concrete,concMat,C.Bx,C.By,C.H,0,0,z+C.H/2); z+=C.H/2+C.H/2;
   let top=C.H;
-  if(G.present){ box(groups.grout,groutMat,P.B,P.N,G.tg,pxo,pyo,top+G.tg/2); top+=G.tg; }
+  if(G.present){ if(bpCircPlate()) cyl(groups.grout,groutMat,P.D,G.tg,pxo,pyo,top+G.tg/2); else box(groups.grout,groutMat,P.B,P.N,G.tg,pxo,pyo,top+G.tg/2); top+=G.tg; }
   const so3=standoffParams(), gap3=(so3.hasStandoff && !so3.groutFilled)? standoffClearGap() : 0;   /* G1: open stand-off gap */
   top+=gap3;
+  if(bpCircPlate()) cyl(groups.plate,plateMat,P.D,P.t,pxo,pyo,top+P.t/2); else
   box(groups.plate,plateMat,P.B,P.N,P.t,pxo,pyo,top+P.t/2); const plateTopZ=top+P.t;
   /* G1: column stub — W as an I-shape (two flanges + web), otherwise the outline box */
@@ -11503,6 +11649,7 @@ function validateInputs(){
       (S.combos||[]).forEach(cb=>{
         const Pc=-(cb.P||0);
-        const rX=dg1Uniaxial(Math.max(Pc,0), Math.abs(cb.My||0), P.B, P.N, bcV.phiFp, P.B/2-A.edx);
-        const rY=dg1Uniaxial(Math.max(Pc,0), Math.abs(cb.Mx||0), P.N, P.B, bcV.phiFp, P.N/2-A.edy);
+        const fxV=bpCircPattern()? Math.max(g.xmax,-g.xmin) : P.B/2-A.edx, fyV=bpCircPattern()? Math.max(g.ymax,-g.ymin) : P.N/2-A.edy;   /* BC-1: as computeAll */
+        const rX=dg1Uniaxial(Math.max(Pc,0), Math.abs(cb.My||0), P.B, P.N, bcV.phiFp, fxV);
+        const rY=dg1Uniaxial(Math.max(Pc,0), Math.abs(cb.Mx||0), P.N, P.B, bcV.phiFp, fyV);
         if(rX.noSolution) noSol.push((cb.name||"(unnamed)")+" (My, DCR "+fmt(rX.bearDCR,2)+")");
         if(rY.noSolution) noSol.push((cb.name||"(unnamed)")+" (Mx, DCR "+fmt(rY.bearDCR,2)+")");
@@ -11523,6 +11670,22 @@ function validateInputs(){
   if(A.hef < 6*A.dia) warns.push("hef = "+fmt(A.hef,1)+'" is less than 6·d = '+fmt(6*A.dia,1)+'" (typical minimum embedment guidance).');
   if(C.fc>10) warns.push("f'c = "+C.fc+" ksi exceeds the 10 ksi cast-in breakout cap (§17.3.1); calculations use 10 ksi for breakout.");
-  if(A.edx<=0||A.edy<=0) errs.push({block:true, code:"geometry",
+  if(!bpCircPattern() && !bpCircPlate() && (A.edx<=0||A.edy<=0)) errs.push({block:true, code:"geometry",
     msg:"Anchor edge distance places bolts outside the plate — check edge distances vs. plate size."});
+  /* BC-1 (2026-11-01): bolt circle and circular plate */
+  if(bpCircPattern()||bpCircPlate()){
+    if(bpCircPattern() && !(+A.BC>0)) errs.push({block:true, code:"geometry", msg:"Bolt-circle diameter BC must be positive."});
+    if(bpCircPattern() && Math.round(+A.nCircle||0)<3) errs.push({block:true, code:"geometry", msg:"A bolt circle needs at least 3 anchors (n = "+(A.nCircle)+")."});
+    if(bpPlateEdgeMin()<=0) errs.push({block:true, code:"geometry", msg:"An anchor lies on or outside the plate edge — check the bolt-circle diameter against the plate size."});
+    if(bpCircPlate() && !(+P.D>0)) errs.push({block:true, code:"input", msg:"Circular plate diameter D must be positive."});
+    if(bpCircPlate() && !bpCircPattern()) errs.push({block:true, code:"geometry", msg:"A circular base plate is checked by the bending-line method of a pole base and needs the bolt-circle anchor layout. Select Layout = Bolt circle."});
+    const soC=standoffParams();
+    if(bpCircPlate() && !(soC.hasStandoff && !soC.groutFilled)) errs.push({block:true, code:"model", msg:"A circular base plate is modelled as a double-nut (leveling-nut) pole base: the rods carry tension and compression, there is no bearing block. Select the stand-off type “with clamping” (double nut) or “without clamping”."});
+    if(bpCircPlate()){ const cd=colDims(); const Dp=(!S.col.custom && S.col.shapeType!=="W" && hssOf(S.col.shape).kind==="HSSround")? cd.b : Math.min(cd.b,cd.d);
+      if(bpCircPattern() && Dp>=(+A.BC||0)) errs.push({block:true, code:"geometry", msg:"The pole ("+fmt(Dp,2)+"″) is not inside the bolt circle (BC = "+fmt(A.BC,2)+"″): the bending line at the pole face needs BC > D_pole."});
+      if(Math.abs(P.exc_x||0)>1e-9 || Math.abs(P.exc_y||0)>1e-9) warns.push("Column eccentricity on a circular plate is not used by the bending-line check (the pole is taken concentric with the bolt circle).");
+      if(S.col.custom || S.col.shapeType==="W" || hssOf(S.col.shape).kind!=="HSSround") warns.push("Circular plate: the pole is not a round HSS; the bending line uses D_pole = the smaller of the column width and depth.");
+    }
+    if(S.tRebar.present || S.vRebar.present) errs.push({block:true, code:"model", msg:"Anchor reinforcement (tension or shear rebar) is not available with the bolt-circle layout in this version: the rebar layouts are built on anchor rows of a rectangular grid. Turn off Tension / Shear Reinforcement (concrete breakout is then checked as plain concrete, Condition B)."});
+  }
   if(g.ca_x_pos<1.5*A.dia||g.ca_y_pos<1.5*A.dia) warns.push("Anchor edge distance to concrete is small; splitting/blowout may govern (§17.9).");
   if(standoffParams().hasStandoff && standoffParams().z>8*S.anchor.dia) warns.push("Exposed stand-off length exceeds 8·d; bending may govern and lateral stability should be verified.");
@@ -11547,5 +11710,5 @@ function validateInputs(){
   }
   { const soV=standoffParams();
-    if(soV.hasStandoff && !soV.groutFilled) warns.push("Open stand-off (no grout): the plate does not bear on concrete. Concrete bearing is not checked; compression goes through the rods (rod compression/buckling check runs instead). Plate bending by the DG1 bearing model is indicative only.");
+    if(soV.hasStandoff && !soV.groutFilled) warns.push("Open stand-off (no grout): the plate does not bear on concrete. Concrete bearing is not checked; compression goes through the rods (rod compression/buckling check runs instead)."+(bpCircPlate()? " The circular plate is checked by the bending-line method from the rod forces (Base Plate tab)." : " Plate bending by the DG1 bearing model is indicative only."));
   }
   /* ---- Load magnitude plausibility (catches lb entered as kip) ----
@@ -14584,4 +14747,6 @@ function profisBuildPe(opts){
   const ap=at("AnchorPlate");
   fill(ap,{LengthA:mm(P.B), LengthB:mm(P.N), Thickness:mm(P.t)});
+  /* BC-1 (2026-11-01): a circular plate is written as its D × D bounding square (no circular plate in the template) */
+  if(bpCircPlate()) verify.push("Circular base plate Ø"+fmt(P.D,2)+" in is written as a "+fmt(P.D,2)+" × "+fmt(P.D,2)+" in rectangular plate (the template has no circular plate). Set the plate shape to circular in PROFIS.");
   row("Plate B × N × t", fmt(P.B,3)+" × "+fmt(P.N,3)+" × "+fmt(P.t,3)+" in",
       "LengthA "+fmt(mm(P.B),2)+", LengthB "+fmt(mm(P.N),2)+", Thickness "+fmt(mm(P.t),2)+" mm","ok");
```

## 2026-11-01 — BC-2: circular pier (drilled shaft / round pier): A_Nc and A_Vc clipped by the circle, radial edge distances, §17.6.2.1.2 by analogy (user option, applied by default), side-face blowout and tangent-edge shear breakout at the circle (calculation change for NEW circular piers only; rectangular pedestals unchanged) (PR #603: https://github.com/mlococo88/All-Structural/pull/603)

- **Engineer decisions (2026-11-01):** (1) circular pier and §17.6.2.1.2: user-selectable, **applied by default**, with an on-screen explanation of what the user accepts and both values in the worked steps; (2) shear breakout toward a round edge: **tangent-edge model** (§17.7.2.1 / R17.7.2.1), stated on screen.
- **New saved fields (defaults reproduce every older save):** `conc.shape` ("rect" default | "circle"), `conc.D` (36 in), `conc.circHefReduce` (true). The pier is centred on the pedestal origin; the plate offset places the anchors on it. For a circle, Bx = By = D are kept (bounding box, elevations).
- **New shared file:** `shared/anchor-geom.js` (`window.SharedAnchorGeom`: `circlePoints`, `rectDiscArea`, `unionRectsDiscArea`, `rayToCircle`, `radialEdge`, `supportEdge`, `tangentEdge`), loaded by this tool only; tested in Node by `tests/engine/anchor-geom.test.mjs` (closed-form disc, half, quarter, inscribed square, circular segment, grid integration, union of squares, edge distances).
- **Where (anchor texts):** `bpCircPier()`, `bpAG()`, `bpPierR()`, `bpPierPts()`, `bpHefCirc()` (before `function hefEffective(){`); `hefEffective()` `if(bpCircPier()) return bpHefCirc(S.anchor.hef);`; `anchorGeom()` `if(bpCircPier()){ const AG=bpAG()` (c_a along ±x/±y as rays to the circle, `circ.caRad`); `breakoutExtents()` `if(bpCircPier()){`; `tensionBreakoutGroup()` `const cir=bpCircPier()` (radial c_a, `alt`, `circSteps`, `hefCircStep`); `sideFaceBlowoutCirc()` (new) and `sfbEdgeDemand()`; `bpPsiCV()`, `bpCircRowsFor()`, `bpCircShearRow()`, `shearBreakoutCirc()`, `shearCasesCirc()` (new) and `shearCases()` `if(bpCircPier()) return shearCasesCirc(cb, condA);`; `comboCapacities()` (`sfb`, SFB mode `dem`, `tDemand` `(mode.dem!==undefined)? mode.dem :`, `sbk`); `computeAll()` (`ca_minT`, `vRowMask`); `bearingCap()` (`kFit`); `installLimits()` (`edges`); `pedGeom()`; `validateInputs()` (`/* BC-2 (2026-11-01): circular pier */`); input panel (Pier shape, D, the §17.6.2.1.2 option with its explanation); Concrete tab SFB demand; pryout alternative value; plan view, breakout drawing, 3-D, DXF; PROFIS export note.
- **Calculation callouts (CLAUDE.md §4).** Rectangular pedestals: no change (proved below). New for a circular pier:
  1. *A_Nc (ACI 318-19 §17.6.2.1, Fig. R17.6.2.1(b)).* A_Nc = area((∪ of the 3h_ef × 3h_ef squares of the anchors in tension) ∩ pier disc), exact, capped at n·A_Nco as before. The same for the all-anchor area of pryout (§17.7.3).
  2. *ψ_ed,N (§17.6.2.4).* c_a,min = min over the tension anchors of R − r_i (radial, the shortest distance to the edge); pryout uses all anchors.
  3. *§17.6.2.1.2 by analogy (option, default on).* Applies when the circle is within 1.5h_ef of the group over ≥ 270° of directions (c(θ) = distance from the group to the tangent with normal θ, 1° steps); h′_ef = max(c_a,max/1.5, s/3) with c_a,max = the largest c(θ) among those directions and s = the largest extent of the group across the pier between two opposite directions both within 1.5h_ef. Both φN_cbg values are shown; the step states which one is the less conservative.
  4. *Side-face blowout (§17.6.4.1, §17.6.4.2).* c_a1 = min radial distance; edge row = anchors at that distance; per combination the tension anchors of the row are grouped into chains (split where the chord ≥ 6c_a1), N_sbg = (1 + s/6c_a1)N_sb with s = the chord length along the chain; demand = ΣT of the chain; worst chain governs. No §17.6.4.1.1 corner factor (no perpendicular edge).
  5. *Shear breakout (§17.7.2, Fig. R17.7.2.1b, tangent-edge model).* Rows by projection on û; the edge of a row is the tangent to the circle where û from the critical anchor meets it; c_a1 = distance to that tangent (≤ the ray); c_a2 to the circle along the tangent; A_Vc = (row spread + min(1.5c_a1, c_a2) each side) × min(1.5c_a1, h_a); ψ_ed,V, ψ_c,V, ψ_h,V and §17.7.2.1.2 as for a rectangle; parallel candidates toward ±t̂ with ψ_ed,V = 1, ×2 (§17.7.2.1(c) by analogy). V is taken perpendicular to the tangent (no credit for the inclination).
  6. *Bearing A_2 (§22.8.3.2).* The largest similar concentric rectangle inside the circle (corner on the circle), with the 1V:2H depth limit as before.
  7. *§17.9 edge distance (Table 17.9.2a).* c_a,min radial.
- **Check case H3 (comparison case C2):** 4 × 1 in F1554 Gr 55 heavy hex at (±6, ±6) (BC 12√2, θ₀ 45°), Ø36 in pier, h_ef 18 in, f′c 4 ksi cracked, M_x = 480 kip·in (tension +y), P = 5 kip compression, V_y = 3 kip, elastic. T = −1.25 + 480·6/144 = 18.75 kip on (±6, +6), ΣT = 37.5 kip, e′_N = 0.
  - With §17.6.2.1.2 (default): c(θ) ∈ [9.515, 12] < 27 in all round → applies; c_a,max = 12, s = 16.971 → h′_ef = max(8, 5.657) = 8 in. N_b = 24·√4000·8^1.5 = 34.346 kip. A_Nc = ([−18, 18] × [−6, 18]) ∩ disc = 508.938 + (6·16.971 + 324·asin(1/3)) = 720.868 in²; A_Nco = 576 in²; ψ_ed,N = 0.7 + 0.3·9.515/12 = 0.9379; φN_cbg = 0.70·1.2515·0.9379·34.346 = **28.22 kip**, D/C 37.5/28.22 = 1.33.
  - Without: h_ef 18, N_b = 16·√4000·18^(5/3) = 125.08 kip, A_Nc = the full disc 1017.876 in², A_Nco = 2916, ψ_ed,N = 0.8057 → φN_cbg = **24.63 kip** (the comparison's value for C2). The reduction raises φN_cbg by 15 %: applying it is the less conservative choice here.
  - Before this change the same case could only be entered as a 36 in square stand-in: 36.06 kip (unconservative by 28 % against 28.22 / 46 % against 24.63).
- **Existing projects:** no result changes; `tests/bpad-circle.mjs` §1 (31 rectangular projects, origin/main vs branch: computeAll, comboCapacities, allChecks, validation, report text and Report-tab model identical) and `tests/bpad-profis.mjs`.
- **Other copies:** none.
- **Open items:** (a) anchor and pedestal reinforcement for a circular pier (shaft cage) not available (blocked with a message; Condition B); (b) PROFIS export writes the circumscribing square (stated in the export's verify list).
- **Before / After:** the full diff of `BasePlateAnchorDesigner.html` (against main after BC-1, 2 lines of context):

```diff
diff --git a/BasePlateAnchorDesigner.html b/BasePlateAnchorDesigner.html
index a0efc62..c3cebaf 100644
--- a/BasePlateAnchorDesigner.html
+++ b/BasePlateAnchorDesigner.html
@@ -13,4 +13,5 @@
 <script src="shared/steps.js"></script>
 <script src="shared/report.js"></script>
+<script src="shared/anchor-geom.js"></script>
 <style>
   :root{
@@ -1016,5 +1017,9 @@ function defaultState(){
            edgeReinf:"none",                 /* none | bar | stirrups — drives psi_c,V §17.7.2.5 */
            psi_cV_override:false, psi_cV:1.0,
-           ca_override:false, ca_x_pos:0, ca_x_neg:0, ca_y_pos:0, ca_y_neg:0 },
+           ca_override:false, ca_x_pos:0, ca_x_neg:0, ca_y_pos:0, ca_y_neg:0,
+           /* BC-2 (2026-11-01): pier shape "rect" (Bx × By, every save before BC-2) | "circle" (drilled shaft / round pier,
+              diameter D, centred at the pedestal origin; the plate offset places the anchors on it). circHefReduce: apply
+              the §17.6.2.1.2 h_ef reduction to a circular pier by analogy (engineer decision 2026-11-01: applied by default). */
+           shape:"rect", D:36, circHefReduce:true },
     /* shear distribution model */
     shear:{ dist:"equal",     /* equal | frontrow — legacy demand split */
@@ -1494,5 +1499,5 @@ function anchorGeom(){
   let ca_y_neg = C.By/2 + (ymin + py);
   /* optional manual override of the four edge distances */
-  if(C.ca_override){
+  if(C.ca_override && !bpCircPier()){   /* BC-2: no c_a override on a circular pier */
     if(C.ca_x_pos>0) ca_x_pos=C.ca_x_pos;
     if(C.ca_x_neg>0) ca_x_neg=C.ca_x_neg;
@@ -1500,5 +1505,13 @@ function anchorGeom(){
     if(C.ca_y_neg>0) ca_y_neg=C.ca_y_neg;
   }
-  return {pts,xmax,xmin,ymax,ymin,px,py,ca_x_pos,ca_x_neg,ca_y_pos,ca_y_neg,
+  /* BC-2: circular pier — c_a along ±x / ±y are the distances from the anchors to the circle along those directions
+     (the smallest over the anchors); the edge-sensitive checks use the circle itself (radial and tangent-edge distances) */
+  let circ;
+  if(bpCircPier()){ const AG=bpAG(), R=bpPierR(), q=pts.map(p=>({x:p.x+px,y:p.y+py}));
+    const ray=(ux,uy)=>Math.min(...q.map(p=>AG.rayToCircle(p.x,p.y,ux,uy,0,0,R)));
+    ca_x_pos=ray(1,0); ca_x_neg=ray(-1,0); ca_y_pos=ray(0,1); ca_y_neg=ray(0,-1);
+    const caRad=q.map(p=>AG.radialEdge(p.x,p.y,0,0,R));
+    circ={R, caRad, caRadMin:Math.min(...caRad)}; }
+  return {pts,xmax,xmin,ymax,ymin,px,py,ca_x_pos,ca_x_neg,ca_y_pos,ca_y_neg,circ,
     sx:(pts.length>1? (xmax-xmin):0), sy:(pts.length>1?(ymax-ymin):0)};
 }
@@ -1561,4 +1574,5 @@ function bpExportDxf(){
   const hx=C.Bx/2, hy=C.By/2, th=Math.max(0.6, Math.min(C.Bx,C.By)/40);
   /* ---------------- PLAN ---------------- */
+  if(bpCircPier()) W.circle(LY.ped,[0,0],C.D/2); else   /* BC-2 */
   W.rect(LY.ped,-hx,-hy,hx,hy);
   if(bpCircPlate()) W.circle(LY.plate,[px,py],P.D/2); else   /* BC-1 */
@@ -1649,5 +1663,5 @@ function bpExportDxf(){
 function pedGeom(){
   const P=S.ped||{}, C=S.conc;
-  if(!P.present) return {present:false};
+  if(!P.present || bpCircPier()) return {present:false};   /* BC-2: pedestal bars / ties are rectangular; not available for a circular pier */
   const rbB=rebarOf(P.barSize), rbT=rebarOf(P.tieSize);
   const cover=Math.max(+P.cover||0,0);
@@ -1799,5 +1813,48 @@ function breakoutRing(H,R,rect,nArc){
    in a "tight" member (narrow pedestal). Returns the effective hef + narrative.
    --------------------------------------------------------------- */
+/* ---------------------------------------------------------------
+   BC-2 (2026-11-01): CIRCULAR PIER (drilled shaft / round pier). Engineer decisions 2026-11-01:
+   - A_Nc and A_Vc by the exact projected areas clipped by the pier circle (union of the 3h_ef squares of the
+     anchors, ∩ the disc: SharedAnchorGeom.unionRectsDiscArea), c_a to the circle (radial for ψ_ed,N and side-face
+     blowout), ψ_ed,N with c_a,min to the circle.
+   - §17.6.2.1.2 h_ef reduction: user-selectable, applied by default (conc.circHefReduce). The provision is written
+     for straight edges; applying it to a circle is an engineering analogy, stated on screen with both values.
+   - Shear breakout toward a round edge: tangent-edge model (the edge is the tangent to the circle at the point the
+     shear direction reaches from the critical anchor; §17.7.2.1, R17.7.2.1).
+   The geometry is in shared/anchor-geom.js (window.SharedAnchorGeom), tested in Node.
+   --------------------------------------------------------------- */
+function bpCircPier(){ return !!(S.conc && S.conc.shape==="circle"); }
+function bpAG(){ if(!window.SharedAnchorGeom) throw new Error("shared/anchor-geom.js is not loaded: keep the shared folder next to this file (needed for a circular pier)."); return window.SharedAnchorGeom; }
+function bpPierR(){ return Math.max(+S.conc.D||0,0)/2; }
+/* anchors in pier coordinates (origin at the pier centre) */
+function bpPierPts(pts){ const C=S.conc, ox=C.plate_off_x||0, oy=C.plate_off_y||0; return (pts||anchorCoords()).map(p=>Object.assign({},p,{x:p.x+ox,y:p.y+oy})); }
+/* §17.6.2.1.2 by analogy for a circle. c(θ) = distance from the anchor group to the tangent of the pier circle with
+   outward normal θ (SharedAnchorGeom.supportEdge), at 1° steps. "Within 1.5h_ef of three or more edges" is read as
+   c(θ) < 1.5h_ef over at least 270° of the circumference (three of the four sides of a rectangle). c_a,max = the
+   largest c(θ) over those directions; s = the largest extent of the group across the pier between two opposite
+   directions that are both within 1.5h_ef (BP-E1's "spacing across the member"), else the largest extent. */
+let __bpHefForce=null;   /* internal: forces the circle reduction on/off to work the alternative value */
+function bpHefCirc(hef){
+  const AG=bpAG(), R=bpPierR(), q=bpPierPts(anchorGeom().pts), lim=1.5*hef, N=360;
+  const c=[], h=[];
+  for(let k=0;k<N;k++){ const a=k*Math.PI/180, ux=Math.cos(a), uy=Math.sin(a);
+    c.push(AG.supportEdge(q,ux,uy,0,0,R)); h.push(Math.max(...q.map(p=>p.x*ux+p.y*uy))); }
+  const nearIdx=c.map((v,k)=>v<lim?k:-1).filter(k=>k>=0), nearDeg=nearIdx.length;
+  const geomApplies=nearDeg>=270;
+  const caMax=nearIdx.length? Math.max(...nearIdx.map(k=>c[k])) : Math.max(...c);
+  let sAcross=0, pair=false;
+  for(let k=0;k<N/2;k++){ const k2=k+N/2; if(c[k]<lim && c[k2]<lim){ pair=true; sAcross=Math.max(sAcross,h[k]+h[k2]); } }
+  let sAll=0; for(let k=0;k<N/2;k++) sAll=Math.max(sAll,h[k]+h[k+N/2]);
+  const s=pair? sAcross : sAll;
+  const opt=(S.conc.circHefReduce!==false);
+  const applies=geomApplies && (__bpHefForce===null? opt : __bpHefForce);
+  let hefEff=hef, gov="full";
+  if(applies){ const byEdge=caMax/1.5, byS=s/3; hefEff=Math.min(hef,Math.max(byEdge,byS)); gov=(byEdge>=byS)?"ca,max/1.5":"s/3"; }
+  return {hef, hefEff, applies, forced:false, near:(geomApplies?4:(nearDeg>=180?2:(nearDeg>0?1:0))), caMax, s,
+    sBasis:(pair? "the largest extent of the anchor group across the pier between two opposite directions both within 1.5·h_ef" : "the largest extent of the anchor group (no pair of opposite directions within 1.5·h_ef)"),
+    byEdge:caMax/1.5, byS:s/3, gov, circ:true, geomApplies, nearDeg, opt, R};
+}
 function hefEffective(){
+  if(bpCircPier()) return bpHefCirc(S.anchor.hef);
   const A=S.anchor, hef=A.hef, g=anchorGeom();
   const edges=[g.ca_x_pos,g.ca_x_neg,g.ca_y_pos,g.ca_y_neg];
@@ -1956,5 +2013,10 @@ function bearingCap(){
   const Hs=Math.max(+C.H||0, 0);
   const kDepth=Math.min(1+4*Hs/A1_w, 1+4*Hs/A1_l);
-  const kSim=Math.max(1, Math.min((C.Bx/2-oX)/(A1_w/2), (C.By/2-oY)/(A1_l/2), kDepth));
+  /* BC-2: circular pier — the largest similar, concentric rectangle that fits in the circle: the corner
+     (|o_x| + k·A1_w/2, |o_y| + k·A1_l/2) on the circle, (a² + b²)k² + 2(o_x·a + o_y·b)k + (o_x² + o_y² − R²) = 0 */
+  const kFit=bpCircPier()? (()=>{ const a=A1_w/2, b=A1_l/2, R=bpPierR(), qa=a*a+b*b, qb=2*(oX*a+oY*b), qc=oX*oX+oY*oY-R*R, dd=qb*qb-4*qa*qc;
+                                   return dd>0? (-qb+Math.sqrt(dd))/(2*qa) : 0; })()
+                         : Math.min((C.Bx/2-oX)/(A1_w/2), (C.By/2-oY)/(A1_l/2));
+  const kSim=Math.max(1, Math.min(kFit, kDepth));
   const A2=A1*kSim*kSim;
   let sqrtRatio=Math.sqrt(A2/A1); if(sqrtRatio>2) sqrtRatio=2;
@@ -1965,5 +2027,5 @@ function bearingCap(){
   const fp_gov = Math.min(fp, fpGrout);
   return {fc,A1,A2,A1_w,A1_l,sqrtRatio,fp,fpGrout,fp_gov,phi,phiFp:phi*fp_gov,kDepth,
-    depthGoverns:(kDepth<Math.min((C.Bx/2-oX)/(A1_w/2), (C.By/2-oY)/(A1_l/2)) && kDepth<2),
+    depthGoverns:(kDepth<kFit && kDepth<2),
     groutGoverns:(fpGrout<fp)};
 }
@@ -2096,12 +2158,15 @@ function tensionBreakoutGroup(nT, ca_min, eccX, eccY, tensPts, condA){
      (Previously c_a,min of ALL anchors.) Pryout keeps the all-anchor value
      (caAll / psi_edAll), matching its all-anchor cone. */
-  const caOf=p=>Math.min(g.ca_x_pos+(g.xmax-p.x), g.ca_x_neg+(p.x-g.xmin),
-                         g.ca_y_pos+(g.ymax-p.y), g.ca_y_neg+(p.y-g.ymin));
-  const caAll=ca_min;
+  const cir=bpCircPier(), Rp=cir? bpPierR() : 0;
+  /* BC-2: circular pier — c_a of an anchor is its radial distance to the circle, R − |p| (pier coordinates) */
+  const caOf=cir? (p=>Rp-Math.hypot(p.x+pxo,p.y+pyo))
+                : (p=>Math.min(g.ca_x_pos+(g.xmax-p.x), g.ca_x_neg+(p.x-g.xmin),
+                         g.ca_y_pos+(g.ymax-p.y), g.ca_y_neg+(p.y-g.ymin)));
+  const caAll=cir? Math.min(...g.pts.map(caOf)) : ca_min;
   const ca=Math.min(...tp.map(caOf));            /* ≥ caAll by construction */
   const psi_edAll = (caAll>=1.5*hef)?1.0:(0.7+0.3*caAll/(1.5*hef));
   const edges=[g.ca_x_pos,g.ca_x_neg,g.ca_y_pos,g.ca_y_neg];
   const nearEdges=edges.filter(e=>e<1.5*hef).length;
-  const isCorner = nearEdges>=2;
+  const isCorner = cir? false : nearEdges>=2;
   const psi_ed = (ca>=1.5*hef)?1.0:(0.7+0.3*ca/(1.5*hef));
   const psi_c = C.cracked?1.0:1.25;
@@ -2121,5 +2186,26 @@ function tensionBreakoutGroup(nT, ca_min, eccX, eccY, tensPts, condA){
   const phi = (condA===true)?0.75:0.70;
   const Ncbg=ANcRatio*psi_ec*psi_ed*psi_c*psi_cp*Nb;
-  return {phi,hef,hefNom,hefEff:he,fc,ANco,ANc,ANcRatio,ANcAll,ANcRatioAll,nAll,caAll,psi_edAll,nTensPts:tp.length,Nb1,NbAlt,useAlt,Nb,psi_ed,psi_c,psi_cp,psi_ec,psi_ec1,psi_ec2,eN1,eN2,eN,ca,isCorner,nearEdges,Ncbg,phiNcbg:phi*Ncbg,
+  /* BC-2: circular pier with the §17.6.2.1.2 analogy geometrically applicable — work the other choice too, so both
+     values are shown (engineer decision 2026-11-01) */
+  let alt=null;
+  if(cir && he.geomApplies && __bpHefForce===null){ __bpHefForce=!he.applies;
+    try{ alt=tensionBreakoutGroup(nT, ca_min, eccX, eccY, tensPts, condA); } finally{ __bpHefForce=null; } }
+  const circSteps=!cir? [] : [{title:"Circular pier — projected area A_Nc and edge distance",ref:"ACI 318-19 §17.6.2.1, Fig. R17.6.2.1(b); §17.6.2.4 (c_a to the circle)",
+       lines:[
+        "A_{Nc}=\\text{area}\\left(\\bigcup_{i\\in T}\\left[x_i\\pm1.5h_{ef}\\right]\\times\\left[y_i\\pm1.5h_{ef}\\right]\\ \\cap\\ \\text{pier disc }\\varnothing"+fmt(2*Rp,2)+"\\right)",
+        "1.5h_{ef}="+fmt(1.5*hef,3)+"\\ \\text{in};\\quad \\text{union of the squares}="+fmt(ext.circ.unionArea,2)+"\\ \\text{in}^2\\ \\to\\ \\cap\\ \\text{disc}="+fmt(ANc,2)+"\\ \\text{in}^2\\ \\text{(exact: "+ext.circ.cells+" cells, each rectangle}\\cap\\text{circle in closed form)}",
+        "c_{a,i}=R-\\sqrt{x_i^2+y_i^2}\\ (\\text{pier coordinates}):\\ "+tp.map(p=>fmt(caOf(p),3)).join(",\\ ")+"\\ \\Rightarrow\\ c_{a,min}="+fmt(ca,3)+"\\ \\text{in}"],
+       vars:[["R",fmt(Rp,3)+" in","pier radius"],["T","","the "+tp.length+" anchor"+(tp.length>1?"s":"")+" in tension (pier coordinates = plate coordinates + plate offset)"],
+             ["note","","ACI 318-19 draws rectangular members only; A_Nc is the projected area 'limited by edges' (§17.6.2.1) with the edge a circle, and c_a is the shortest distance from the anchor to that edge."]]}];
+  const hefCircStep=!(cir && he.geomApplies)? [] : [{title:"§17.6.2.1.2 applied to a circular pier — engineering analogy ("+(he.applies?"APPLIED":"NOT applied")+" by the user setting)",ref:"ACI 318-19 §17.6.2.1.2, R17.6.2.1.2",
+       lines:[
+        "\\text{the circle is within }1.5h_{ef}="+fmt(1.5*hefNom,2)+"\\text{ in of the anchor group over }"+he.nearDeg+"^\\circ\\ (\\ge270^\\circ\\text{: the analogue of three of four sides)}",
+        "h'_{ef}=\\max\\left(\\frac{c_{a,max}}{1.5},\\frac{s}{3}\\right)=\\max\\left(\\frac{"+fmt(he.caMax,3)+"}{1.5},\\frac{"+fmt(he.s,3)+"}{3}\\right)="+fmt(Math.min(hefNom,Math.max(he.byEdge,he.byS)),3)+"\\ \\text{in}\\quad(h_{ef}="+fmt(hefNom,3)+"\\ \\text{in})"]
+        .concat(alt? [
+        "\\text{with the reduction: }\\phi N_{cbg}="+fmt(he.applies? phi*Ncbg : alt.phiNcbg,2)+"\\ \\text{kip};\\quad\\text{without: }\\phi N_{cbg}="+fmt(he.applies? alt.phiNcbg : phi*Ncbg,2)+"\\ \\text{kip}"] : []),
+       vars:[["c_{a,max}",fmt(he.caMax,3)+" in","largest distance from the group to a tangent of the circle among the directions within 1.5h_ef"],
+             ["s",fmt(he.s,3)+" in",he.sBasis],
+             ["accepted","","The provision is written for members with straight edges (three or more edges within 1.5h_ef). Applying it to a circle treats the pier boundary as those edges: it caps h_ef at max(c_a,max/1.5, s/3), which lowers N_b and A_Nco but enlarges A_Nc/A_Nco. For this geometry the reduction "+(alt? ((he.applies? phi*Ncbg : alt.phiNcbg) >= (he.applies? alt.phiNcbg : phi*Ncbg) ? "RAISES" : "LOWERS")+" φN_cbg ("+fmt(he.applies? phi*Ncbg : alt.phiNcbg,2)+" vs "+fmt(he.applies? alt.phiNcbg : phi*Ncbg,2)+" kip): applying it is the "+(((he.applies? phi*Ncbg : alt.phiNcbg) >= (he.applies? alt.phiNcbg : phi*Ncbg))? "LESS":"MORE")+" conservative choice here" : "changes φN_cbg")+". R17.6.2.1.2 explains the unreduced concrete-capacity-design result is overly conservative in such members. Set on the Pedestal input (circular pier option); engineer decision 2026-11-01: applied by default."]]}];
+  return {phi,hef,hefNom,hefEff:he,alt:(alt? {phiNcbg:alt.phiNcbg,Ncbg:alt.Ncbg,hef:alt.hef,ANc:alt.ANc,ANco:alt.ANco,Nb:alt.Nb,psi_ed:alt.psi_ed,ANcAll:alt.ANcAll,ANcRatioAll:alt.ANcRatioAll,psi_edAll:alt.psi_edAll,applies:!he.applies} : undefined),fc,ANco,ANc,ANcRatio,ANcAll,ANcRatioAll,nAll,caAll,psi_edAll,nTensPts:tp.length,Nb1,NbAlt,useAlt,Nb,psi_ed,psi_c,psi_cp,psi_ec,psi_ec1,psi_ec2,eN1,eN2,eN,ca,isCorner,nearEdges,Ncbg,phiNcbg:phi*Ncbg,
     steps:[
       {title:"Basic breakout strength of single anchor (tension)",ref:"ACI 318-19 §17.6.2.2.1, Eq.(17.6.2.2.1)"+(useAlt?" & §17.6.2.2.3":""),
@@ -2130,5 +2216,5 @@ function tensionBreakoutGroup(nT, ca_min, eccX, eccY, tensPts, condA){
        vars:[["k_c","24","cast-in anchors §17.6.2.2.1"],["\\lambda_a","1.0","normalweight concrete"],
              ["f'_c",fmt(fc,2)+" ksi","capped 10 ksi"],["h_{ef}",fmt(hef,2)+" in",he.applies?("REDUCED per §17.6.2.1.2 (from nominal "+fmt(hefNom,2)+" in)"):"effective embedment (user input)"]]}
-        ].concat(he.applies?[{title:"Effective embedment reduction",ref:"ACI 318-19 §17.6.2.1.2",
+        ].concat(hefCircStep).concat((he.applies && !cir)?[{title:"Effective embedment reduction",ref:"ACI 318-19 §17.6.2.1.2",
        lines:[
         "h_{ef,eff}=\\max\\left(\\frac{c_{a,max}}{1.5},\\ \\frac{s}{3}\\right)=\\max\\left(\\frac{"+fmt(he.caMax,2)+"}{1.5},\\ \\frac{"+fmt(he.s,2)+"}{3}\\right)=\\max("+fmt(he.byEdge,2)+","+fmt(he.byS,2)+")="+fmt(he.hefEff,2)+"\\ \\text{in}"],
@@ -2137,8 +2223,9 @@ function tensionBreakoutGroup(nT, ca_min, eccX, eccY, tensPts, condA){
              ["s",fmt(he.s,2)+" in","anchor spacing "+he.sBasis],
              ["note","","Anchors are within 1.5·h_ef of "+he.near+" edges (≥3). ACI 318-19 §17.6.2.1.2 limits h_ef used in the breakout equations to prevent overestimating the failure cone in a tight member. This reduces N_b, A_Nco, and (through A_Nc) the group breakout — and carries into pryout, which is derived from N_cbg. Governs by "+he.gov+"."]]}]:[]).concat([
+      ].concat(circSteps).concat([
       {title:"Projected areas & modification factors",ref:"§17.6.2.1",
        lines:[
         "A_{Nco}=9h_{ef}^2 = 9\\times"+fmt(hef,2)+"^2 = "+fmt(ANco,1)+"\\ \\text{in}^2",
-        (ext.ANcRect-ANc>1e-6
+        (!cir && ext.ANcRect-ANc>1e-6
           ? "A_{Nc}=("+fmt(ext.x2-ext.x1,2)+")("+fmt(ext.y2-ext.y1,2)+") - "+fmt(ext.ANcRect-ANc,1)+" = "+fmt(ANc,1)+"\\ \\text{in}^2\\quad(\\text{bounding rectangle minus the area no anchor's }1.5h_{ef}\\text{ square covers; "+tp.length+" anchors in tension, clipped by edges})"
           : "A_{Nc}="+fmt(ANc,1)+"\\ \\text{in}^2\\quad(\\text{cone of the "+tp.length+" anchor"+(tp.length>1?"s":"")+" in tension, clipped by edges})"),
@@ -2155,5 +2242,5 @@ function tensionBreakoutGroup(nT, ca_min, eccX, eccY, tensPts, condA){
           "="+fmt(phi*Ncbg,2)+"\\ \\text{kip}"],
        vars:[["\\phi",fmt(phi,2),(condA===true)?"Condition A — supplementary reinforcement crosses the failure surface (intercept check passes), Table 17.5.3":(S.tRebar.present?"Condition B — reinforcement present but its intercept check does not pass, Table 17.5.3":"Condition B, no supplementary reinforcement, Table 17.5.3")]]}
-    ])};
+    ]))};
 }
 
@@ -2162,4 +2249,15 @@ function tensionBreakoutGroup(nT, ca_min, eccX, eccY, tensPts, condA){
    Shared by tensionBreakoutGroup() and drawBreakout() so they cannot drift. */
 function breakoutExtents(pts, hef, C, pxo, pyo){
+  if(bpCircPier()){   /* BC-2: (∪ of the 1.5h_ef squares) ∩ the pier disc, exact; plate coordinates, disc centre (−pxo, −pyo) */
+    const AG=bpAG(), R=bpPierR(), cx=-(pxo||0), cy=-(pyo||0);
+    const xs=pts.map(p=>p.x), ys=pts.map(p=>p.y);
+    const xmin=Math.min(...xs), xmax=Math.max(...xs), ymin=Math.min(...ys), ymax=Math.max(...ys);
+    const ux1=xmin-1.5*hef, ux2=xmax+1.5*hef, uy1=ymin-1.5*hef, uy2=ymax+1.5*hef;
+    const sq=pts.map(p=>[p.x-1.5*hef,p.x+1.5*hef,p.y-1.5*hef,p.y+1.5*hef]);
+    const u=AG.unionRectsDiscArea(sq,cx,cy,R);
+    const x1=Math.max(ux1,cx-R), x2=Math.min(ux2,cx+R), y1=Math.max(uy1,cy-R), y2=Math.min(uy2,cy+R);
+    return {xmin,xmax,ymin,ymax,ux1,ux2,uy1,uy2,x1,x2,y1,y2,ANcRect:u.area,holes:[],ANc:u.area,
+            circ:{R,cx,cy,unionArea:u.rectArea,cells:u.cells,squares:sq}};
+  }
   const xs=pts.map(p=>p.x), ys=pts.map(p=>p.y);
   const xmin=Math.min(...xs), xmax=Math.max(...xs), ymin=Math.min(...ys), ymax=Math.max(...ys);
@@ -2204,4 +2302,5 @@ function breakoutExtents(pts, hef, C, pxo, pyo){
    --------------------------------------------------------------------- */
 function sfbEdgeDemand(combo, g){
+  if(bpCircPier()){ const sf=sideFaceBlowoutCirc(combo,false); return sf.na? 0 : sf.demand; }   /* BC-2 */
   const per = combo.perAnchor||[];
   if(!per.length) return combo.Tu_group||0;
@@ -2224,4 +2323,61 @@ function sfbEdgeDemand(combo, g){
 }
 
+/* BC-2 (2026-11-01): SIDE-FACE BLOWOUT AT A CIRCULAR PIER (ACI 318-19 §17.6.4.1, §17.6.4.2).
+   c_a1 = the smallest radial distance from an anchor to the circle. The anchors at that edge distance (within the
+   row tolerance of sfbEdgeDemand) form the edge row. In this combination, the edge-row anchors in tension are taken
+   in angular order and split into chains wherever the chord to the next one is ≥ 6c_a1 (§17.6.4.2: anchors closer
+   than 6c_a1 act as a group). Each chain of k anchors: N_sbg = (1 + s/(6c_a1))·N_sb with s = the sum of the chords
+   between consecutive anchors (the "outer anchors along the edge" distance measured along the chain; k = 1: N_sb).
+   Demand = ΣT of the chain; the chain with the highest ratio governs. The corner factor of §17.6.4.1.1 is not used:
+   a circle has no perpendicular edge (c_a2 = c_a1 would give the 0.5 corner factor, which models a re-entrant
+   corner that does not exist). */
+function sideFaceBlowoutCirc(combo, condA){
+  const C=S.conc, A=S.anchor, hef=A.hef, fc=Math.min(C.fc,10), g=anchorGeom(), R=bpPierR();
+  const q=bpPierPts(g.pts), rad=q.map(p=>R-Math.hypot(p.x,p.y)), ca1=Math.min(...rad);
+  if(!(ca1 < 0.4*hef)){
+    return {na:true, ca1, circ:true, reason:"c_{a1} = "+fmt(ca1,2)+" in \\ge 0.4 h_{ef} = "+fmt(0.4*hef,2)+" in — side-face blowout need not be checked (§17.6.4.1).",
+      phiNsb:Infinity, steps:[{title:"Side-face blowout — applicability (circular pier)",ref:"§17.6.4.1",
+        lines:["c_{a1}=\\min_i\\left(R-\\sqrt{x_i^2+y_i^2}\\right)="+fmt(ca1,2)+"\\ge 0.4h_{ef}="+fmt(0.4*hef,2)+"\\Rightarrow\\text{ not applicable}"]}]};
+  }
+  const ab=abrgOf(), Abrg=ab.Abrg, phi=(condA===true)?0.75:0.70;
+  const Nsb=160*ca1*Math.sqrt(Abrg)*1.0*Math.sqrt(fc*1000)/1000;
+  const tol=1e-6+0.02*Math.max(g.sx||1,g.sy||1,1);
+  const per=(combo&&combo.perAnchor)||[];
+  const row=q.map((p,i)=>({i,n:i+1,x:p.x,y:p.y,a:Math.atan2(p.y,p.x),t:(per[i]&&per[i].t)||0})).filter(o=>rad[o.i]<=ca1+tol);
+  const ten=row.filter(o=>o.t>1e-9).sort((u,v)=>u.a-v.a);
+  const chord=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y);
+  let chains=[];
+  if(ten.length){
+    /* open the cyclic order at the largest gap, then split at gaps ≥ 6c_a1 */
+    let cut=0, big=-1; for(let k=0;k<ten.length;k++){ const gp=chord(ten[k],ten[(k+1)%ten.length]); if(ten.length>1 && gp>big){ big=gp; cut=(k+1)%ten.length; } }
+    const ord=ten.slice(cut).concat(ten.slice(0,cut));
+    let cur=[ord[0]];
+    for(let k=1;k<ord.length;k++){ if(chord(ord[k-1],ord[k])>=6*ca1){ chains.push(cur); cur=[ord[k]]; } else cur.push(ord[k]); }
+    chains.push(cur);
+  }
+  const evalChain=ch=>{ let L=0; for(let k=1;k<ch.length;k++) L+=chord(ch[k-1],ch[k]);
+    const grp=ch.length>1, aG=grp? 1+L/(6*ca1) : 1.0, Nsbg=aG*Nsb, dem=ch.reduce((a,o)=>a+o.t,0);
+    return {ch, L, grp, aG, Nsbg, phiNsbg:phi*Nsbg, dem, dcr:dem/(phi*Nsbg)}; };
+  const ev=chains.map(evalChain);
+  const gov=ev.length? ev.reduce((m,x)=>x.dcr>m.dcr?x:m, ev[0]) : {ch:[],L:0,grp:false,aG:1,Nsbg:Nsb,phiNsbg:phi*Nsb,dem:0,dcr:0};
+  return {na:false, circ:true, phi, ca1, ca2:ca1, Abrg, Nsb0:Nsb, alphaCorner:1, cornerApplies:false, Nsb, Nsbg:gov.Nsbg, alphaGroup:gov.aG,
+    sEdge:gov.L, groupApplies:gov.grp, phiNsb:gov.phiNsbg, demand:gov.dem, chain:gov.ch.map(o=>o.n), nEdgeRow:row.length, chains:ev.length,
+    steps:[
+      {title:"Side-face blowout — circular pier (single headed anchor)",ref:"§17.6.4.1, Eq.(17.6.4.1)",
+       lines:[
+        "c_{a1}=\\min_i\\left(R-\\sqrt{x_i^2+y_i^2}\\right)="+fmt(ca1,3)+"\\ \\text{in}<0.4h_{ef}="+fmt(0.4*hef,2)+"\\ \\text{in}",
+        "N_{sb}=160\\,c_{a1}\\sqrt{A_{brg}}\\,\\lambda_a\\sqrt{f'_c}=160\\times"+fmt(ca1,3)+"\\times\\sqrt{"+fmt(Abrg,3)+"}\\times\\sqrt{"+fmt(fc*1000,0)+"}="+fmt(Nsb,3)+"\\ \\text{kip}"],
+       vars:[["R",fmt(R,3)+" in","pier radius"],["A_{brg}",fmt(Abrg,3)+" in^2",ab.basis],
+             ["\\alpha_{corner}","1.000","§17.6.4.1.1 not used: a circle has no perpendicular edge"],
+             ["edge row",row.map(o=>o.n).join(", "),"anchors at c_a1 (within "+fmt(tol,3)+" in)"]]},
+      {title:"Group along the circular edge (this combination)",ref:"§17.6.4.2, Eq.(17.6.4.2)",
+       lines:[
+        gov.ch.length? ("\\text{governing chain: anchors }"+gov.ch.map(o=>o.n).join(",")+"\\ (T>0;\\ \\text{split where the chord}\\ge6c_{a1}="+fmt(6*ca1,2)+"\\text{ in})") : "\\text{no edge-row anchor in tension in this combination}",
+        gov.grp? ("N_{sbg}=\\left(1+\\frac{s}{6c_{a1}}\\right)N_{sb}=\\left(1+\\frac{"+fmt(gov.L,3)+"}{6\\times"+fmt(ca1,3)+"}\\right)"+fmt(Nsb,3)+"="+fmt(gov.Nsbg,3)+"\\ \\text{kip}") : ("N_{sbg}=N_{sb}="+fmt(Nsb,3)+"\\ \\text{kip}\\ (\\text{one anchor})"),
+        "\\phi N_{sbg}="+fmt(phi,2)+"\\times"+fmt(gov.Nsbg,3)+"="+fmt(gov.phiNsbg,3)+"\\ \\text{kip};\\quad N_{ua,edge}=\\sum T="+fmt(gov.dem,3)+"\\ \\text{kip}"],
+       vars:[["s",fmt(gov.L,3)+" in","sum of the chords between consecutive anchors of the chain (outer-anchor distance along the edge)"],
+             ["\\phi",fmt(phi,2),"Table 17.5.3, Condition B"],
+             ["chains",String(ev.length),"edge-row anchors in tension, grouped where closer than 6c_a1"]]}]};
+}
 /* BC-1: spread along the near edge of the anchors in the row nearest it (same row and tolerance as sfbEdgeDemand) */
 function bpSfbRowSpread(g, nearIsX){
@@ -2327,4 +2483,5 @@ function sideFaceBlowout(nT, ca1, condA){
    output and the manual.                                                    */
 function shearCases(cb, condA){
+  if(bpCircPier()) return shearCasesCirc(cb, condA);   /* BC-2 */
   const g=anchorGeom(), C=S.conc;
   /* accept either a RAW combination ({Vx,Vy}) or a COMPUTED one (which carries
@@ -2404,4 +2561,145 @@ function shearCases(cb, condA){
 }
 
+/* ---------------------------------------------------------------
+   BC-2 (2026-11-01): SHEAR BREAKOUT TOWARD A CIRCULAR PIER EDGE — tangent-edge model (engineer decision 2026-11-01;
+   ACI 318-19 §17.7.2.1, R17.7.2.1).
+   Rows: the anchors are grouped by their projection on the shear direction û (the same row tolerance and the same
+   Fig. R17.7.2.1b Case 1 / 2 / 3 logic as a rectangular member). For a row, each anchor's ray along û meets the
+   circle at E; the edge is the TANGENT to the circle at E, and c_a1 of the anchor is its distance to that tangent,
+   measured along the tangent's normal n̂ (c_a1 = R − p·n̂, never more than the ray length). The row's critical
+   anchor is the one with the smallest c_a1; its tangent defines the edge for the row. The whole V is taken as acting
+   perpendicular to that edge (no reduction for the inclination β between û and n̂: conservative).
+   c_a2 (each side) = the distance from the row's outer anchors to the circle along ±t̂ (the tangent direction);
+   A_Vc = (spread of the row along t̂ + min(1.5c_a1, c_a2⁻) + min(1.5c_a1, c_a2⁺)) × min(1.5c_a1, h_a);
+   ψ_ed,V from c_a2,min; §17.7.2.1.2 narrow-member limit with c_a2,max and h_a; ψ_c,V, ψ_h,V as for a rectangle.
+   Parallel check (§17.7.2.1(c) by analogy): the rows leading toward ±t̂ evaluated as if the shear acted toward
+   that side of the circle, ψ_ed,V = 1.0 and 2·V_cbg. The smallest φV_cbg governs.
+   --------------------------------------------------------------- */
+function bpPsiCV(){
+  const C=S.conc;
+  if(C.psi_cV_override && C.psi_cV>0) return [C.psi_cV,"user/imported override — edge reinforcement per §17.7.2.5"];
+  if(!C.cracked) return [1.4,"uncracked concrete (§17.7.2.5)"];
+  if(C.edgeReinf==="stirrups") return [1.4,"cracked, edge reinf. ≥ No.4 bar with stirrups ≤ 4 in. (§17.7.2.5)"];
+  if(C.edgeReinf==="bar") return [1.2,"cracked, edge reinf. ≥ No.4 bar (§17.7.2.5)"];
+  return [1.0,"cracked, no supplementary reinforcement (§17.7.2.5)"];
+}
+function bpCircRowsFor(u, q){
+  const g=anchorGeom(), tol=1e-6+0.02*Math.max(g.sx||1,g.sy||1,1);
+  const pr=q.map(p=>p.x*u.x+p.y*u.y), lead=Math.max(...pr), rows=[];
+  pr.forEach((v,i)=>{ const back=lead-v; let r=rows.find(o=>Math.abs(o.setback-back)<=tol); if(!r){ r={setback:back,n:0,idx:[]}; rows.push(r); } r.n++; r.idx.push(i); });
+  rows.sort((a,b)=>a.setback-b.setback); rows.forEach((r,i)=>r.index=i);
+  return rows;
+}
+/* one row toward û: geometry and V_cbg (parallel: ψ_ed,V = 1, ×2) */
+function bpCircShearRow(rowPtsPier, u, nV, ha, condA, parallel){
+  const AG=bpAG(), R=bpPierR(), A=S.anchor, sp=anchorSpec(A.dia), fc=Math.min(S.conc.fc,10), da=sp.d, le=Math.min(A.hef,8*da);
+  let crit=null;
+  rowPtsPier.forEach(p=>{ const te=AG.tangentEdge(p.x,p.y,u.x,u.y,0,0,R); if(!crit || te.c<crit.te.c) crit={p,te}; });
+  const te=crit.te, t={x:te.tx,y:te.ty};
+  const c1raw=Math.max(te.c,0.01);
+  const along=rowPtsPier.map(p=>p.x*t.x+p.y*t.y);
+  const spread=Math.max(...along)-Math.min(...along);
+  const c2p=Math.min(...rowPtsPier.map(p=>AG.rayToCircle(p.x,p.y,t.x,t.y,0,0,R)));
+  const c2n=Math.min(...rowPtsPier.map(p=>AG.rayToCircle(p.x,p.y,-t.x,-t.y,0,0,R)));
+  let c1=c1raw, narrow=null;
+  if(c2p<1.5*c1raw && c2n<1.5*c1raw && ha<1.5*c1raw){
+    const allAlong=[...new Set(bpPierPts(anchorGeom().pts).map(p=>+(p.x*t.x+p.y*t.y).toFixed(6)))].sort((a,b)=>a-b);
+    let sMax=0; for(let i=1;i<allAlong.length;i++) sMax=Math.max(sMax,allAlong[i]-allAlong[i-1]);
+    const lim=Math.max(Math.max(c2p,c2n)/1.5, ha/1.5, sMax/3);
+    if(lim<c1raw){ c1=Math.max(lim,0.01); narrow={c1raw,lim,ca2max:Math.max(c2p,c2n),sMax}; }
+  }
+  const VbA=7*Math.pow(le/da,0.2)*Math.sqrt(da)*1.0*Math.sqrt(fc*1000)/1000*Math.pow(c1,1.5);
+  const VbB=9*1.0*Math.sqrt(fc*1000)/1000*Math.pow(c1,1.5);
+  const Vb=Math.min(VbA,VbB), VbGov=(VbB<=VbA?"b":"a");
+  const AVco=4.5*c1*c1;
+  const width=spread+Math.min(1.5*c1,c2n)+Math.min(1.5*c1,c2p), depth=Math.min(1.5*c1,ha);
+  const AVc=Math.min(width*depth, AVco*nV), AVcRatio=Math.min(AVc/AVco,nV);
+  const ca2=Math.min(c2p,c2n);
+  const psi_edV=parallel? 1.0 : ((ca2>=1.5*c1)?1.0:(0.7+0.3*ca2/(1.5*c1)));
+  const [psi_cV,psi_cV_why]=bpPsiCV();
+  const psi_hV=(ha<1.5*c1)? Math.sqrt(1.5*c1/ha) : 1.0;
+  const phi=(condA===true)?0.75:0.70;
+  const Vcbg=AVcRatio*psi_edV*psi_cV*psi_hV*Vb*(parallel?2:1);
+  const ang=Math.atan2(te.ny,te.nx)*180/Math.PI;
+  return {name:"tangent at "+fmt((ang+360)%360,1)+"°"+(parallel?" (parallel)":""), parallel:!!parallel, ca1:c1, ca1Ray:te.ray, ca2, c2p, c2n, cosB:te.cosB,
+    crit:crit.p, tangentPt:{x:te.ex,y:te.ey}, nrm:{x:te.nx,y:te.ny}, tdir:t, spread, le, da, Vb, VbA, VbB, VbGov, castInHeaded:(A.head!=="plainrod"),
+    AVco, AVc, AVcRatio, psi_edV, psi_cV, psi_cV_why, psi_hV, narrow, width, depth, Vcbg, phiVcbg:phi*Vcbg, phi};
+}
+function shearBreakoutCirc(nV, rowPtsPlate, shearDir, ha, condA){
+  const q=bpPierPts(anchorGeom().pts);
+  let u=(shearDir && Math.hypot(shearDir.x,shearDir.y)>1e-9)? {x:shearDir.x,y:shearDir.y} : {x:1,y:0};
+  const L=Math.hypot(u.x,u.y); u={x:u.x/L,y:u.y/L};
+  const ox=S.conc.plate_off_x||0, oy=S.conc.plate_off_y||0;
+  const rowP=(rowPtsPlate&&rowPtsPlate.length)? rowPtsPlate.map(p=>({x:p.x+ox,y:p.y+oy})) : (()=>{ const r=bpCircRowsFor(u,q)[0]; return r.idx.map(i=>q[i]); })();
+  const cands=[bpCircShearRow(rowP,u,nV,ha,condA,false)];
+  [[-u.y,u.x],[u.y,-u.x]].forEach(([x,y])=>{ const v={x,y}; const r=bpCircRowsFor(v,q)[0];
+    cands.push(bpCircShearRow(r.idx.map(i=>q[i]),v,nV,ha,condA,true)); });
+  const gov=cands.reduce((m,x)=>x.phiVcbg<m.phiVcbg?x:m, cands[0]);
+  const p=cands[0], isCorner=(gov.ca2<1.5*gov.ca1);
+  return {phi:gov.phi,ca1:gov.ca1,ca2:gov.ca2,ha,le:gov.le,da:gov.da,Vb:gov.Vb,VbA:gov.VbA,VbB:gov.VbB,VbGov:gov.VbGov,castInHeaded:gov.castInHeaded,
+    AVco:gov.AVco,AVc:gov.AVc,AVcRatio:gov.AVcRatio,psi_edV:gov.psi_edV,psi_cV:gov.psi_cV,psi_cV_why:gov.psi_cV_why,psi_hV:gov.psi_hV,narrow:gov.narrow,
+    width:gov.width,depth:gov.depth,Vcbg:gov.Vcbg,phiVcbg:gov.phiVcbg,govEdge:gov.name,isCorner,evals:cands,circ:true,dir:u,
+    steps:[
+      {title:"Step 1 — Tangent edge and geometry (circular pier)",ref:"ACI 318-19 §17.7.2.1, R17.7.2.1 (tangent-edge model, engineer decision 2026-11-01)",
+       lines:[
+        "\\hat u=("+fmt(u.x,4)+",\\ "+fmt(u.y,4)+");\\ \\text{critical anchor }("+fmt(p.crit.x,3)+",\\ "+fmt(p.crit.y,3)+")\\ \\text{(pier coordinates)}",
+        "\\text{ray along }\\hat u\\text{ meets the circle at }E=("+fmt(p.tangentPt.x,3)+",\\ "+fmt(p.tangentPt.y,3)+"),\\ \\text{length }"+fmt(p.ca1Ray,3)+"\\ \\text{in};\\ \\hat n=E/R",
+        "c_{a1}=R-\\mathbf p\\cdot\\hat n="+fmt(p.narrow?p.narrow.c1raw:p.ca1,3)+"\\ \\text{in (distance to the tangent at }E\\text{)},\\quad \\cos\\beta=\\hat u\\cdot\\hat n="+fmt(p.cosB,4),
+        "c_{a2}^{-}="+fmt(p.c2n,3)+",\\ c_{a2}^{+}="+fmt(p.c2p,3)+"\\ \\text{in (to the circle along the tangent)},\\ \\text{row spread along the tangent }="+fmt(p.spread,3)+"\\ \\text{in}"]
+        .concat(gov.narrow? ["\\text{§17.7.2.1.2: } c_{a1}=\\max\\left(\\frac{c_{a2,max}}{1.5},\\frac{h_a}{1.5},\\frac{s}{3}\\right)=\\max\\left(\\frac{"+fmt(gov.narrow.ca2max,2)+"}{1.5},\\frac{"+fmt(ha,2)+"}{1.5},\\frac{"+fmt(gov.narrow.sMax,2)+"}{3}\\right)="+fmt(gov.ca1,3)+"\\ \\text{in}"] : []),
+       vars:[["model","tangent edge","the edge is the tangent to the pier at E; the whole V is taken perpendicular to it (no credit for the inclination β); the circle curves inside the tangent, which the c_a2 limits and ψ_ed,V account for"],
+             ["h_a",fmt(ha,3)+" in","member thickness (pier depth)"],["\\ell_e",fmt(gov.le,3)+" in","min(h_ef, 8d_a)"]]},
+      {title:"Step 2 — Basic single-anchor breakout strength V_b",ref:"ACI 318-19 §17.7.2.2.1",
+       lines:[
+        "\\text{(a) } V_b=7\\left(\\frac{\\ell_e}{d_a}\\right)^{0.2}\\sqrt{d_a}\\,\\lambda_a\\sqrt{f'_c}\\,c_{a1}^{1.5}="+fmt(gov.VbA,3)+"\\ \\text{kip}",
+        "\\text{(b) } V_b=9\\lambda_a\\sqrt{f'_c}\\,c_{a1}^{1.5}=9\\times\\sqrt{"+fmt(Math.min(S.conc.fc,10)*1000,0)+"}\\times"+fmt(gov.ca1,3)+"^{1.5}="+fmt(gov.VbB,3)+"\\ \\text{kip}",
+        "V_b=\\min="+fmt(gov.Vb,3)+"\\ \\text{kip}\\ [\\text{Eq.(17.7.2.2.1"+gov.VbGov+")}]"]},
+      {title:"Step 3 — Projected areas",ref:"ACI 318-19 §17.7.2.1.3",
+       lines:[
+        "A_{Vco}=4.5c_{a1}^2=4.5\\times"+fmt(gov.ca1,3)+"^2="+fmt(gov.AVco,2)+"\\ \\text{in}^2",
+        "A_{Vc}=\\left(s_t+\\min(1.5c_{a1},c_{a2}^-)+\\min(1.5c_{a1},c_{a2}^+)\\right)\\min(1.5c_{a1},h_a)="+fmt(gov.width,2)+"\\times"+fmt(gov.depth,2)+"="+fmt(gov.AVc,2)+"\\ \\text{in}^2\\ (\\le nA_{Vco})",
+        "A_{Vc}/A_{Vco}="+fmt(gov.AVcRatio,4)]},
+      {title:"Step 4 — Modification factors",ref:"ACI 318-19 §17.7.2.3 – §17.7.2.6",
+       lines:[
+        "\\psi_{ed,V}="+(gov.parallel? "1.0\\ (\\text{parallel case})" : (gov.ca2>=1.5*gov.ca1? "1.0" : "0.7+0.3\\frac{"+fmt(gov.ca2,3)+"}{1.5\\times"+fmt(gov.ca1,3)+"}="+fmt(gov.psi_edV,4))),
+        "\\psi_{c,V}="+fmt(gov.psi_cV,2)+",\\quad \\psi_{h,V}="+fmt(gov.psi_hV,4)+",\\quad \\psi_{ec,V}=1.0"],
+       vars:[["\\psi_{c,V}",fmt(gov.psi_cV,2),gov.psi_cV_why]]},
+      {title:"Step 5 — Concrete breakout strength in shear",ref:"ACI 318-19 Eq.(17.7.2.1b); \\phi per Table 17.5.3",
+       lines:[
+        "V_{cbg}="+fmt(gov.AVcRatio,4)+"\\times"+fmt(gov.psi_edV,4)+"\\times"+fmt(gov.psi_cV,2)+"\\times"+fmt(gov.psi_hV,4)+"\\times"+fmt(gov.Vb,3)+(gov.parallel?"\\times2":"")+"="+fmt(gov.Vcbg,3)+"\\ \\text{kip}",
+        "\\phi V_{cbg}="+fmt(gov.phi,2)+"\\times"+fmt(gov.Vcbg,3)+"="+fmt(gov.phiVcbg,3)+"\\ \\text{kip}"],
+       vars:[["candidates",cands.map(x=>x.name+": φV_cbg = "+fmt(x.phiVcbg,2)).join("; "),"toward the shear (perpendicular) and the two sides (parallel, §17.7.2.1(c) by analogy); the smallest governs ("+gov.name+")"]]}]};
+}
+/* Fig. R17.7.2.1b cases for a circular pier: rows by projection on û, c_a1 per row by the tangent-edge model */
+function shearCasesCirc(cb, condA){
+  const C=S.conc, g=anchorGeom();
+  const src=(cb && cb.Vx!==undefined)? cb : ((cb && cb.raw)? cb.raw : (cb||{}));
+  const Vx=+src.Vx||0, Vy=+src.Vy||0;
+  const Vres=(cb && cb.Vres!==undefined)? +cb.Vres : Math.hypot(Vx,Vy);
+  const nTot=g.pts.length;
+  if(Vres<=1e-9) return {applicable:false, why:"this combination has no shear", Vres:0};
+  const dir={x:Vx/Vres, y:Vy/Vres}, q=bpPierPts(g.pts), rows=bpCircRowsFor(dir,q);
+  rows.forEach(r=>{ const rr=bpCircShearRow(r.idx.map(i=>q[i]),dir,1,C.H,condA,false); r.ca1=rr.ca1; });
+  const ca11=rows[0].ca1, s=rows.length>1? (rows[1].setback-rows[0].setback) : 0;
+  const welded=!!S.shear.weldedPlate, multiRow=rows.length>1;
+  const ang=Math.atan2(dir.y,dir.x)*180/Math.PI, edgeName="pier (shear at "+fmt((ang+360)%360,1)+" deg)";
+  const list=[];
+  const maskFor=r=>g.pts.map((_,i)=>r.idx.includes(i));
+  const push=(id,label,row,V,note)=>list.push({id,label,row,V,nRes:row.n,note,mask:maskFor(row)});
+  if(!multiRow) push("single","Single anchor row — the full shear acts on it",rows[0],Vres,"Only one row of anchors perpendicular to the shear.");
+  else if(welded) rows.slice(1).forEach(r=>push("2","Case 2 — full V on the rear row (welded to a common plate)",r,Vres,"Welded to a common plate: per R17.7.2.1 only Case 2."));
+  else if(s<ca11) push("3","Case 3 — s < c_a1,1: the entire shear on the front row",rows[0],Vres,"With s < c_a1,1 the entire V on the front row (Fig. R17.7.2.1b Case 3).");
+  else {
+    push("1","Case 1 — tributary V on the front row",rows[0],Vres*rows[0].n/nTot,"The tributary share of V on the front row and its projected area.");
+    rows.slice(1).forEach(r=>push("2","Case 2 — full V on the row "+r.index+" set-back",r,Vres,"The entire V on the rear row and its projected area (c_a1 of that row by the tangent-edge model)."));
+  }
+  list.forEach(c=>{ const sb=shearBreakoutCirc(c.nRes, g.pts.filter((p,i)=>c.mask[i]), dir, C.H, condA);
+    c.sb=sb; c.ca1=sb.ca1; c.phiVcbg=sb.phiVcbg; c.dcr=sb.phiVcbg>1e-9? c.V/sb.phiVcbg : Infinity; });
+  const gov=list.reduce((m,x)=>x.dcr>m.dcr?x:m, list[0]);
+  const ov=S.shear.caseOverride||"auto", wanted=ov==="auto"? null : ({c1:"1",c2:"2",c3:"3"})[ov];
+  const forced=wanted? list.find(c=>c.id===wanted) : null, used=forced||gov;
+  return {applicable:true, rows, s, ca11, caLead:ca11, edgeName, dir, Vres, nTot, welded, multiRow, cases:list, gov, used, forced:!!forced,
+          overrideRequested:ov, overrideUnavailable:!!(wanted && !forced), lessConservative:!!(forced && forced.dcr<gov.dcr-1e-9), generalised:rows.length>2, circ:true};
+}
 function shearBreakout(nV, ca1, ha, shearDir, caOffset, condA, rowPts){
   const C=S.conc, A=S.anchor, sp=anchorSpec(A.dia);
@@ -2667,5 +2965,6 @@ function pryout(nV, tb){
         "N_{cbg} = "+fmt(tb.ANcRatioAll,4)+"\\times1.000\\times"+fmt(tb.psi_edAll,4)+"\\times"+fmt(tb.psi_c,3)+"\\times"+fmt(tb.psi_cp,3)+"\\times"+fmt(tb.Nb,3)+" = "+fmt(Ncbg,3)+"\\ \\text{kip}"],
        vars:[["N_{cbg}",fmt((Ncbg)*forceFactor(),3)+" "+forceUnit(),"group breakout used for pryout"],
-             ["tension N_{cbg}",fmt((tb.Ncbg)*forceFactor(),3)+" "+forceUnit(),"the tension-breakout value, which also includes \\psi_{ec,N}="+fmt(tb.psi_ec,4)]]},
+             ["tension N_{cbg}",fmt((tb.Ncbg)*forceFactor(),3)+" "+forceUnit(),"the tension-breakout value, which also includes \\psi_{ec,N}="+fmt(tb.psi_ec,4)]]
+             .concat(tb.alt? [["alternative",fmt(kcp*0.70*tb.alt.ANcRatioAll*tb.alt.psi_edAll*tb.psi_c*tb.psi_cp*tb.alt.Nb,3)+" kip","φV_cpg "+(tb.alt.applies?"with":"without")+" the §17.6.2.1.2 analogy for the circular pier (shown for comparison; the user setting governs)"]] : [])},
 
       {title:"Step 5 — Pryout strength of the group",ref:"ACI 318-19 §17.7.3.1b, Eq.(17.7.3.1b); \\phi per Table 17.5.3",
@@ -2975,5 +3274,5 @@ function computeAll(){
 
     return {ci,name:cb.name,raw:cb,Pc,resX,resY,fx,fy,nTx,nTy,TuX,TuY,Tu_perX,Tu_perY,uplift,
-      vCase,vCaseOffset,vRowMask:(bpCircPattern()? frontSet : undefined),   /* BC-1: only for a bolt circle (a grid result object is unchanged) */
+      vCase,vCaseOffset,vRowMask:((bpCircPattern()||bpCircPier())? frontSet : undefined),   /* BC-1: only for a bolt circle (a grid result object is unchanged) */
       Tu_per,nT,nV,Tu_group,Vres,Vu_per,frontDesc,eccN,eccN_x,eccN_y,perAnchor,Tmax_anchor,nT_dist,
       na:naRes, naUsed, openSO, Ixx, Iyy, nAll,
@@ -2983,5 +3282,5 @@ function computeAll(){
   /* capacities are geometry/material based (same every combo) */
   const stT=steelTension(1), stV=steelShear(1);
-  const ca_minT=Math.min(g.ca_x_pos,g.ca_x_neg,g.ca_y_pos,g.ca_y_neg);
+  const ca_minT=bpCircPier()? g.circ.caRadMin : Math.min(g.ca_x_pos,g.ca_x_neg,g.ca_y_pos,g.ca_y_neg);   /* BC-2: radial c_a,min to the circle */
   return {combos,g,bc,nTot,sp,stT,stV,ca_minT};
 }
@@ -3059,5 +3358,5 @@ function comboCapacities(cc, combo){
   const tb = tensionBreakoutGroup(nT, ca_minT, combo.eccN_x, combo.eccN_y, tensPts, condAT);
   const ca1 = Math.min(g.ca_x_pos,g.ca_x_neg,g.ca_y_pos,g.ca_y_neg);
-  const sfb = sideFaceBlowout(nT, ca1, condAT);
+  const sfb = bpCircPier()? sideFaceBlowoutCirc(combo, condAT) : sideFaceBlowout(nT, ca1, condAT);   /* BC-2 */
   /* ---- enveloped tension capacity -------------------------------------------
      THE DEMAND BASIS DIFFERS BY MODE, and ACI 318-19 Table 17.5.2 separates
@@ -3107,5 +3406,5 @@ function comboCapacities(cc, combo){
      separate mode at the head and stays checked with or without anchor reinforcement. */
   if(!sfb.na) tensionModes.push({label:"Side-face blowout (φNsb)", ref:"§17.6.4", per:"group",
-    phiN:sfb.phiNsb, obj:sfb,
+    phiN:sfb.phiNsb, obj:sfb, dem:(sfb.circ? sfb.demand : undefined),   /* BC-2: circular pier — the governing edge chain's ΣT */
     why:"Blowout is evaluated for the anchors near the edge acting together."});
   /* plain rod with no head/nut and no JUSTIFIED anchor reinforcement → no
@@ -3125,5 +3424,6 @@ function comboCapacities(cc, combo){
   /* the critical row is whichever the governing case selected, so the breakout
      must be projected from THAT row's axis (§17.7.2.1.1) */
-  const sbk = shearBreakout(nV, ca1v, C.H, shearDir, combo.vCaseOffset||0, condAV, combo.vRowMask? g.pts.filter((p,i)=>combo.vRowMask[i]) : null);
+  const sbk = bpCircPier()? shearBreakoutCirc(nV, combo.vRowMask? g.pts.filter((p,i)=>combo.vRowMask[i]) : null, shearDir, C.H, condAV)   /* BC-2 */
+            : shearBreakout(nV, ca1v, C.H, shearDir, combo.vCaseOffset||0, condAV, combo.vRowMask? g.pts.filter((p,i)=>combo.vRowMask[i]) : null);
   const pry = pryout(nV, tb);
   /* Shear bases mirror the tension ones: steel rupture and stand-off bending are
@@ -3157,5 +3457,5 @@ function comboCapacities(cc, combo){
      tension group for group modes. Returning the demand alongside the DCR lets
      the report state exactly what was compared. */
-  const tDemand=(c,mode)=> (mode.per==="anchor")
+  const tDemand=(c,mode)=> (mode.dem!==undefined)? mode.dem : (mode.per==="anchor")
       ? (c.Tmax_anchor!==undefined? c.Tmax_anchor : c.Tu_per)
       : c.Tu_group;
@@ -5117,6 +5417,17 @@ function buildInputPanel(){
   mkSection("inConc","5. Concrete Pedestal",body=>{
     fRow(body,"f'c",numInput(()=>S.conc.fc,v=>S.conc.fc=v,0.5),"ksi");
+    /* BC-2 (2026-11-01): rectangular pedestal (default) or circular pier / drilled shaft */
+    fRow(body,"Pier shape",selInput([["rect","Rectangular Bx × By"],["circle","Circular (drilled shaft / round pier)"]],
+      ()=>S.conc.shape||"rect",v=>{ S.conc.shape=v; if(v==="circle"){ if(!(+S.conc.D>0)) S.conc.D=Math.max(S.conc.Bx,S.conc.By); S.conc.Bx=S.conc.D; S.conc.By=S.conc.D;
+        S.conc.ca_override=false; S.tRebar.present=false; S.vRebar.present=false; S.ped.present=false; } },o=>o[1],o=>o[0]),"");
+    if(bpCircPier()){
+      fRow(body,"Pier diameter D",numInput(()=>S.conc.D,v=>{ S.conc.D=v; S.conc.Bx=v; S.conc.By=v; },1),"in");
+      fRow(body,"Apply §17.6.2.1.2 h_ef reduction to the circle",chkInput(()=>S.conc.circHefReduce!==false,v=>S.conc.circHefReduce=v),"",
+        "ACI 318-19 §17.6.2.1.2 is written for anchors within 1.5h<sub>ef</sub> of three or more <b>straight</b> edges. Applied here by analogy: the circle counts when it lies within 1.5h<sub>ef</sub> of the anchor group over at least 270° of its circumference; h′<sub>ef</sub> = max(c<sub>a,max</sub>/1.5, s/3). <b>By ticking this you accept that analogy.</b> It lowers N<sub>b</sub> and A<sub>Nco</sub> and raises A<sub>Nc</sub>/A<sub>Nco</sub>; the net effect on φN<sub>cbg</sub> (usually an increase, i.e. the less conservative result — R17.6.2.1.2 calls the unreduced result overly conservative) is shown with both values in the Concrete Embedment tab. Engineer decision 2026-11-01: applied by default.");
+      body.appendChild(el("div","note","Circular pier: A_Nc / A_Vc are the projected areas clipped by the circle (exact), c_a is measured to the circle (radial for ψ_ed,N and side-face blowout), and shear breakout uses the tangent-edge model (the edge is the tangent to the circle where the shear direction meets it). Anchor and pedestal reinforcement are not available for a circular pier in this version (plain concrete, Condition B)."));
+    } else {
     fRow(body,"Pedestal width Bx",numInput(()=>S.conc.Bx,v=>S.conc.Bx=v,1),"in");
     fRow(body,"Pedestal depth By",numInput(()=>S.conc.By,v=>S.conc.By=v,1),"in");
+    }
     fRow(body,"Pedestal height H",numInput(()=>S.conc.H,v=>S.conc.H=v,1),"in");
     fRow(body,"Concrete condition",selInput([["cr","Cracked"],["un","Uncracked"]],
@@ -5144,10 +5455,11 @@ function buildInputPanel(){
     const g=anchorGeom();
     const caNote=el("div","note");
+    if(bpCircPier()) caNote.innerHTML="Radial edge distances to the circle, c<sub>a,i</sub> = R − r<sub>i</sub>: "+g.circ.caRad.map((c,i)=>(i+1)+": "+fmt(c,2)+"″").join(", ")+" (c<sub>a,min</sub> = "+fmt(g.circ.caRadMin,2)+"″). Along ±x / ±y to the circle: "+fmt(g.ca_x_pos,2)+"″ / "+fmt(g.ca_x_neg,2)+"″ / "+fmt(g.ca_y_pos,2)+"″ / "+fmt(g.ca_y_neg,2)+"″."; else
     caNote.innerHTML="Resulting anchor edge distances to concrete: "+
       "c<sub>a,+x</sub>="+fmt(g.ca_x_pos,2)+'″, c<sub>a,−x</sub>='+fmt(g.ca_x_neg,2)+'″, '+
       "c<sub>a,+y</sub>="+fmt(g.ca_y_pos,2)+'″, c<sub>a,−y</sub>='+fmt(g.ca_y_neg,2)+'″.';
     body.appendChild(caNote);
-    fRow(body,"Manually override edge distances",chkInput(()=>S.conc.ca_override,v=>S.conc.ca_override=v),"");
-    if(S.conc.ca_override){
+    if(!bpCircPier()) fRow(body,"Manually override edge distances",chkInput(()=>S.conc.ca_override,v=>S.conc.ca_override=v),"");
+    if(S.conc.ca_override && !bpCircPier()){
       body.appendChild(el("div","note","Enter edge distances directly (0 = use geometric value). Useful when the pedestal is irregular or the controlling edge isn't a simple rectangle."));
       fRow(body,"c_a to +x edge",numInput(()=>S.conc.ca_x_pos,v=>S.conc.ca_x_pos=v,0.5),"in");
@@ -7129,4 +7441,8 @@ function buildConcTab(pg){
     mkSection("coSFB","4. Side-Face Blowout",body=>{ renderSteps(body,cap.sfb.steps);
       if(cap.sfb.na){ body.appendChild(el("div","warnBox","Not applicable — see condition above.")); }
+      else if(cap.sfb.circ) dcrBox(body,cap.sfb.demand/cap.sfb.phiNsb,false,   /* BC-2: the governing edge chain */
+        {load:cap.sfb.demand*forceFactor(),cap:cap.sfb.phiNsb*forceFactor(),unit:forceUnit(),
+         loadSym:"N_ua,edge",capSym:"\u03c6N_sbg",
+         basis:"edge-row anchors in tension at the circular edge, chain "+cap.sfb.chain.join(", ")+" (\u00a717.6.4.2)"});
       else dcrBox(body,c.Tu_group/cap.sfb.phiNsb,false,
         {load:c.Tu_group*forceFactor(),cap:cap.sfb.phiNsb*forceFactor(),unit:forceUnit(),
@@ -8088,7 +8404,11 @@ function drawPlan(body){
   const X=x=>cx+x*sc, Y=y=>cy-y*sc;                 /* pedestal coords */
   const XP=x=>cx+(x+px)*sc, YP=y=>cy-(y+py)*sc;     /* plate coords (offset onto pedestal) */
-  /* pedestal (below plate — dashed outline, light fill) */
+  /* pedestal (below plate — dashed outline, light fill); BC-2: circular pier as a circle */
+  if(bpCircPier()){ const pc=circ(s,X(0),Y(0),(C.D/2)*sc,"#f2efe8","#8a8577",1.2); pc.setAttribute("stroke-dasharray","6 4");
+    txt(s,X(C.D/2*0.72)+4,Y(C.D/2*0.72)-4,"circular pier Ø"+fmt(C.D,2)+"\u2033","lblTxt","start",9,"#8a8577"); }
+  else {
   rect(s,X(-C.Bx/2),Y(C.By/2),C.Bx*sc,C.By*sc,"#f2efe8","#8a8577",1.2,"6 4");
   txt(s,X(C.Bx/2)-4,Y(C.By/2)+13,"concrete pedestal","lblTxt","end",9,"#8a8577");
+  }
   /* plate (shifted); BC-1: circular plate as a circle */
   if(bpCircPlate()) circ(s,XP(0),YP(0),(P.D/2)*sc,"#f6f4ee","#333",1.6);
@@ -8116,8 +8436,13 @@ function drawPlan(body){
 
   /* pedestal (outermost lanes) */
+  if(bpCircPier()){
+    clickableDim(s,"h",X(-C.D/2),X(C.D/2),topLane(1),"D = "+fmt(C.D,2)+'" (pier)',
+      {onEdit:()=>editNum("Pier diameter D (in)",C.D,applyGeomEdit(v=>{S.conc.D=v;S.conc.Bx=v;S.conc.By=v;}),'"')});
+  } else {
   clickableDim(s,"h",X(-C.Bx/2),X(C.Bx/2),topLane(1),"Bx = "+fmt(C.Bx,2)+'"',
     {onEdit:()=>editNum("Pedestal width Bx (in)",C.Bx,applyGeomEdit(v=>S.conc.Bx=v),'"')});
   clickableDim(s,"v",Y(C.By/2),Y(-C.By/2),rgtLane(1),"By = "+fmt(C.By,2)+'"',
     {onEdit:()=>editNum("Pedestal depth By (in)",C.By,applyGeomEdit(v=>S.conc.By=v),'"')});
+  }
 
   /* plate (inner lanes) */
@@ -8256,8 +8581,10 @@ function drawPlan(body){
       {onEdit:()=>ledgeEdit(side)});
   }
+  if(!bpCircPier()){
   ledgeDim("h",XP(P.B/2),X(C.Bx/2),topLane(2),"xpos",C.Bx/2-(P.B/2+px));
   ledgeDim("h",X(-C.Bx/2),XP(-P.B/2),topLane(2),"xneg",C.Bx/2-(P.B/2-px));
   ledgeDim("v",YP(P.N/2),Y(C.By/2),rgtLane(2),"ypos",C.By/2-(P.N/2+py));
   ledgeDim("v",Y(-C.By/2),YP(-P.N/2),rgtLane(2),"yneg",C.By/2-(P.N/2-py));
+  }
 
   /* ---- clickable concrete edge distances (ca) on all four sides ---- */
@@ -8326,4 +8653,10 @@ function drawPlan(body){
      ride just inside the left/right anchor columns, each nudged clear of the others. */
   const caGap=15;
+  if(bpCircPier()){   /* BC-2: radial c_a,min from the critical anchor to the circle */
+    const k=g.circ.caRad.indexOf(g.circ.caRadMin), p0=g.pts[k], qx=p0.x+px, qy=p0.y+py, r0=Math.hypot(qx,qy)||1, R=C.D/2;
+    const ex=qx/r0*R, ey=qy/r0*R; line(s,X(qx),Y(qy),X(ex),Y(ey),"#00427a",1.2);
+    const t=txt(s,X((qx+ex)/2)+6,Y((qy+ey)/2)-4,"c_a,min = "+fmt(g.circ.caRadMin,2)+'" (radial)',"dimTxt","start",11,"#00427a");
+    t.setAttribute("paint-order","stroke"); t.setAttribute("stroke","#fff"); t.setAttribute("stroke-width","3");
+  } else {
   /* +x edge (right): along a row below the top anchor row */
   caDim("h", XP(g.xmax), YP(g.ymax)-caGap, X(C.Bx/2), 0, "ca_x_pos", g.ca_x_pos);
@@ -8334,4 +8667,5 @@ function drawPlan(body){
   /* -y edge (bottom): along a column left of the right anchor column */
   caDim("v", XP(g.xmax)-caGap, YP(g.ymin), 0, Y(-C.By/2), "ca_y_neg", g.ca_y_neg);
+  }
 
   /* plate offset annotation */
@@ -9459,5 +9793,6 @@ function drawBreakout(body,c){
       "The concrete edges cut this down to the solid area.");
   }
-  /* pedestal */
+  /* pedestal (BC-2: circular pier as a circle) */
+  if(ext.circ) circ(s,X(ext.circ.cx),Y(ext.circ.cy),ext.circ.R*sc,"#f2efe8","#555",1.2); else
   rect(s,X(-C.Bx/2-pxo),Y(C.By/2-pyo),C.Bx*sc,C.By*sc,"#f2efe8","#555",1.2);
   /* A_Nco reference square, centred on the tension-anchor cluster centroid */
@@ -9468,5 +9803,13 @@ function drawBreakout(body,c){
     "The capacity scales by A_Nc/A_Nco.");
   txt(s,X(gcx-side/2)+3,Y(gcy+side/2)+11,"A_Nco = 9h²ef","lblTxt","start",8.5,"#1f4e79");
-  /* the actual clipped group area */
+  /* the actual clipped group area (BC-2: circular pier — the union of the squares clipped by the circle) */
+  if(ext.circ){ const host=svgHost(s), id="bpclip"+(window.__bpClipN=(window.__bpClipN||0)+1);
+    const cp=document.createElementNS(SVGNS,"clipPath"); cp.setAttribute("id",id);
+    const cc=document.createElementNS(SVGNS,"circle"); cc.setAttribute("cx",X(ext.circ.cx)); cc.setAttribute("cy",Y(ext.circ.cy)); cc.setAttribute("r",ext.circ.R*sc); cp.appendChild(cc); host.appendChild(cp);
+    const gg=document.createElementNS(SVGNS,"g"); gg.setAttribute("clip-path","url(#"+id+")"); host.appendChild(gg);
+    ext.circ.squares.forEach(q=>{ const r=document.createElementNS(SVGNS,"rect"); r.setAttribute("x",X(q[0])); r.setAttribute("y",Y(q[3])); r.setAttribute("width",(q[1]-q[0])*sc); r.setAttribute("height",(q[3]-q[2])*sc);
+      r.setAttribute("fill","#f0c8c8"); r.setAttribute("stroke","none"); gg.appendChild(r); });
+    tip(circ(s,X(ext.circ.cx),Y(ext.circ.cy),ext.circ.R*sc,"none","#555",1.2),"A_Nc = "+fmt(ANc,1)+" in\u00b2 \u2014 the union of the anchors' 1.5h_ef squares clipped by the pier circle (exact).");
+  } else
   tip(rect(s,X(x1),Y(y2),(x2-x1)*sc,(y2-y1)*sc,"rgba(183,28,28,.14)","#b71c1c",1.6),
     "A_Nc = "+fmt(ANc,1)+" in\u00b2 \u2014 the projected failure area of the anchors in tension (§17.6.2.1).\n"+
@@ -9522,4 +9865,5 @@ function drawBreakout(body,c){
     if(y1>uy1+1e-6) tags.push("−y");
     if(y2<uy2-1e-6) tags.push("+y");
+    if(ext.circ) txt(s,cx,H-40,"Union of the anchors' 1.5·h_ef squares clipped by the pier circle (exact area; dashed ghost = un-clipped extent)","lblTxt","middle",9,"#b71c1c"); else   /* BC-2 */
     txt(s,cx,H-40,"Projection clipped by the "+tags.join(", ")+" edge"+(tags.length>1?"s":"")+
       " (dashed ghost = un-clipped 1.5·h_ef extent)","lblTxt","middle",9,"#b71c1c");
@@ -10997,4 +11341,5 @@ function build3D(container){
   const pxo=C.plate_off_x||0, pyo=C.plate_off_y||0;
   let z=0;
+  if(bpCircPier()) cyl(groups.concrete,concMat,C.D,C.H,0,0,z+C.H/2); else   /* BC-2 */
   box(groups.concrete,concMat,C.Bx,C.By,C.H,0,0,z+C.H/2); z+=C.H/2+C.H/2;
   let top=C.H;
@@ -11620,5 +11965,5 @@ function installLimits(){
     const d=Math.hypot(pts[j].x-pts[i].x, pts[j].y-pts[i].y);
     if(d<sMin-1e-9){ sMin=d; pair=[pts[i],pts[j]]; } }
-  const edges=[["+x",g.ca_x_pos],["\u2212x",g.ca_x_neg],["+y",g.ca_y_pos],["\u2212y",g.ca_y_neg]];
+  const edges=bpCircPier()? [["pier (radial)",g.circ.caRadMin]] : [["+x",g.ca_x_pos],["\u2212x",g.ca_x_neg],["+y",g.ca_y_pos],["\u2212y",g.ca_y_neg]];   /* BC-2 */
   const ce=edges.reduce((m,e)=>(e[1]<m[1])?e:m, edges[0]);
   const kS=tq?6:4, sReq=kS*da, cReq=tq?6*da:null, has2=isFinite(sMin);
@@ -11672,4 +12017,16 @@ function validateInputs(){
   if(!bpCircPattern() && !bpCircPlate() && (A.edx<=0||A.edy<=0)) errs.push({block:true, code:"geometry",
     msg:"Anchor edge distance places bolts outside the plate — check edge distances vs. plate size."});
+  /* BC-2 (2026-11-01): circular pier */
+  if(bpCircPier()){
+    if(!(+C.D>0)) errs.push({block:true, code:"input", msg:"Pier diameter D must be positive."});
+    else {
+      if(!(g.circ.caRadMin>0)) errs.push({block:true, code:"geometry", msg:"An anchor lies on or outside the pier circle (c_a,min = "+fmt(g.circ.caRadMin,2)+"″)."});
+      const ox=C.plate_off_x||0, oy=C.plate_off_y||0, R=bpPierR();
+      const over=bpCircPlate()? (Math.hypot(ox,oy)+P.D/2>R+1e-9) : [[1,1],[1,-1],[-1,1],[-1,-1]].some(([a,b])=>Math.hypot(ox+a*P.B/2,oy+b*P.N/2)>R+1e-9);
+      if(over) warns.push("The base plate extends beyond the pier circle (overhang).");
+    }
+    if(S.tRebar.present || S.vRebar.present || (S.ped&&S.ped.present)) errs.push({block:true, code:"model", msg:"Anchor reinforcement and pedestal reinforcement are not available for a circular pier in this version (the layouts are rectangular). Turn them off: concrete breakout is then checked as plain concrete, Condition B."});
+    if(!window.SharedAnchorGeom) errs.push({block:true, code:"files", msg:"shared/anchor-geom.js is not loaded: keep the shared folder next to this file (needed for a circular pier)."});
+  }
   /* BC-1 (2026-11-01): bolt circle and circular plate */
   if(bpCircPattern()||bpCircPlate()){
@@ -12988,5 +13345,5 @@ function buildVCaseTab(pg){
     body.appendChild(eqBlock({title:"Row set-out toward the loaded edge",
       ref:"ACI 318-19 §17.7.2.1.1",
-      lines:["\\text{shear resultant pushes toward the }"+r.edgeName+"\\text{ edge}",
+      lines:["\\text{shear resultant pushes toward the }"+(r.circ? "\\text{"+r.edgeName+"}" : r.edgeName)+"\\text{ edge}",   /* BC-2: circular pier name as text */
              "c_{a1,1}="+fmt(r.ca11,2)+"\\ \\text{in}\\quad(\\text{edge to the FRONT row})",
              "s="+fmt(r.s,2)+"\\ \\text{in}\\quad(\\text{front row to the next row})",
@@ -14869,5 +15226,9 @@ function profisBuildPe(opts){
   /* BP-X5 (2026-10-16): PROFIS stores Edge* from the plate (anchor-layout) origin, not from the nearest anchor
      (MeasureBaseMaterialEdgeFrom only changes how PROFIS displays them) -> c_a + outer anchor offset */
-  const eg=[g.ca_x_pos+g.xmax, g.ca_x_neg-g.xmin, g.ca_y_pos+g.ymax, g.ca_y_neg-g.ymin];
+  /* BC-2: a circular pier is written as its circumscribing square (edges at ±D/2 from the pier centre); PROFIS's own
+     member is rectangular, which is NOT conservative for a circle — say so */
+  const eg=bpCircPier()? [C.D/2-(C.plate_off_x||0), C.D/2+(C.plate_off_x||0), C.D/2-(C.plate_off_y||0), C.D/2+(C.plate_off_y||0)]
+                       : [g.ca_x_pos+g.xmax, g.ca_x_neg-g.xmin, g.ca_y_pos+g.ymax, g.ca_y_neg-g.ymin];
+  if(bpCircPier()) verify.push("Circular pier Ø"+fmt(C.D,2)+" in is written as the circumscribing "+fmt(C.D,2)+" × "+fmt(C.D,2)+" in square (PROFIS base material edges are straight). A square stand-in overstates the breakout areas of a round pier (unconservative): use this tool's circular-pier results.");
   fill(bm,{EdgeXPositive:mm(eg[0]), EdgeXNegative:mm(eg[1]), EdgeYPositive:mm(eg[2]), EdgeYNegative:mm(eg[3])});
   row("Concrete edges +x / −x / +y / −y from the plate centre (c_a "+[g.ca_x_pos,g.ca_x_neg,g.ca_y_pos,g.ca_y_neg].map(v=>fmt(v,2)).join(" / ")+" in from the outer anchors)",
```

## 2026-11-01 — BC-3: torsion T in the load combinations (vector-sum anchor shear), anchor-group picker (several groups per project), `anchorGroup` hand-off receiver and `anchorGroupResult` sender (calculation change only for combinations with T ≠ 0; every existing project unchanged) (PR #606: https://github.com/mlococo88/All-Structural/pull/606)

- **Engineer / coordinator decisions (2026-11-01):** pole-type load rows (P, V_x, V_y, M_x, M_y, T per combination); two-post signs = one project with an anchor-group picker; per-anchor shear with torsion = the vector sum of the direct shear and the torsion shear (elastic, polar), stated; the existing interaction (worse of trilinear / parabolic) and the steel-shear share are unchanged for existing geometries; the receiver for `bridgeSuite.v1.anchorGroup` with the sign mapping M_y = +M_x,LP, M_x = −M_y,LP, P = −P_LP, and the optional result channel `anchorGroupResult`; both documented in HANDOFF.md (§4.11, §4.12); JSON file import fallback.
- **New saved fields (optional; absent = before):** a combination's `T` (kip-in, + counter-clockwise about +z seen from above; the load editor writes it only when a value is entered); `S.groups`, `S.groupActive`; `S.bxSrc.anchorGroup`. No key or format change.
- **Where (anchor texts):**
  - `computeAll()`: `/* BC-3 (2026-11-01): TORSION T` … `tors={T:Tz, J, xb, yb, vi, vmax, sumV, shareV, …}`; `let Vu_per=` (was `const`).
  - `comboCapacities()`: `/* BC-3: torsion — concrete breakout toward EVERY direction` (`sbkUse`, `sbkDem`, `pryDem`), breakout / pryout modes `dem:`, `vDemand` `(mode.dem!==undefined)? mode.dem :`, return `sbk:sbkUse, …, sbkDem, pryDem`.
  - `allChecks()`, `dcrMatrix()`, `buildConcTab()`: breakout and pryout demand `(cap.sbkDem!==undefined?cap.sbkDem:c.Vres)` / `(cap.pryDem!==undefined?cap.pryDem:c.Vres)`.
  - Load editor (T column; paste accepts an optional 7th column T), Input Summary load table (T column only when a combination has T), PROFIS export (MomentZ = T, with a verify note when T ≠ 0).
  - Anchor groups: `BP_GROUP_KEYS`, `bpGroupSnap()`, `bpGroupState()`, `bpGroupsOn()`, `bpGroupSync()`, `bpGroupSwitch()`, `bpGroupAdd()`, `bpGroupRename()`, `bpGroupDelete()`, `bpGroupBar()`, `bpGroupResultFor()`; header `<div id="bpGroupBar">`; `refreshAll()` (draws the bar); `autosave()` (keeps the active group's entry current); Summary "Anchor Groups in this Project" (when there are ≥ 2).
  - Receiver / sender IIFE `window.bxAg` (`check`, `apply`, `openDialog`, `resultPayload`, `sendResult`), `bxPullAnchorGroup()`, `bxImportHandoff()` (routes an `anchorGroup` file to this dialog, any other to the `memberReactions` one as before); header button "Pull from Light Pole", source line `#bxAgSrc`, report cover line, Input Summary rows.
- **Calculation callouts (CLAUDE.md §4).** With T = 0 (every existing combination) nothing changes: the torsion code runs only for |T| > 1e-9 (proved: `tests/bpad-circle.mjs` §1, 31 projects identical to origin/main; `tests/bpad-profis.mjs`).
  1. *Anchor shear with torsion (ACI 318-19 §17.7.1 steel; R17.7.2.1).* Before: no torsion input. After: V_i = (V_x/n − T(y_i − ȳ)/J, V_y/n + T(x_i − x̄)/J), J = Σr_i². Steel shear and the stand-off lever arm take max(the existing share, max|V_i|) per anchor; the anchor table shows |V_i|.
  2. *Concrete breakout in shear with torsion (§17.7.2, Fig. R17.7.2.1b).* For û every 15° and along V: D(û) = Σ max(0, V_i·û), checked by the existing case logic and breakout model (rectangle or circular pier) as a shear D(û)·û; the worst ratio governs (worked step "Torsion — governing breakout direction"). Since Σ of the torsion vectors is 0, D(û_V) ≥ V: never less than the check without torsion.
  3. *Pryout (§17.7.3) with torsion.* Demand Σ|V_i| (conservative) on the same φV_cpg.
  4. *Interaction (§17.8)* unchanged (worse of trilinear and parabolic), with the demands above.
- **Check case H4 (comparison case C6 geometry):** 8 × 1 in Gr 55 on BC 20 in (θ₀ 22.5°), 120 in block, h_ef 24, V_x = 5 kip, T = 72 kip·in, Hilti V/n option. J = 8·10² = 800 in²; T·r/J = 0.900 kip; V/n = 0.625 kip; the anchors at 247.5° / 292.5° (torsion vector 22.5° off +x): |V| = √(0.625² + 0.9² + 2·0.625·0.9·cos 22.5°) = **1.4967 kip** (tool 1.49665; the Light Pole tool adds magnitudes, 1.525). Steel shear D/C rises from 0.625/17.72 to 1.4967/17.72.
- **Hand-off check case H5:** a `lightPole-v1` payload with a push toward +x (LP M_x = +40 kip·ft, P = 5 kip compression, T = 2 kip·ft) imports as P = −5 kip, M_y = +480 kip·in, M_x = 0, T = 24 kip·in, and the anchors in tension are all at x < 0 (the windward side); a second group with LP M_y = +25 kip·ft imports as M_x = −300 kip·in (tension at y < 0). Both groups go into the picker; switching keeps each group's inputs; the result payload carries both groups and echoes `inputsHash`. A payload with an unknown `signConvention` or `basis.factored` ≠ true is refused.
- **Other copies:** `BridgeXfer` unchanged (already in this file).
- **Open items:** (a) the Light Pole export (sender) and its D/C chip (a later PR, LP side); (b) the generator (ASCE 7-22 service loads) has no T: enter torsion in the factored combinations or import it.

## 2026-11-01 — BC-4: anchor parity suite Light Pole ↔ Base Plate (38 pole anchor groups) and one bolt-circle fix: shear breakout c_a2 and A_Vc width measured from the critical row's outer anchors (calculation change for bolt circles on rectangular piers only, new since BC-1; grids unchanged) (PR #608: https://github.com/mlococo88/All-Structural/pull/608)

- **Purpose (engineer direction 2026-11-01):** the Light Pole anchor tab is retired once this tool covers 4 / 6 / 8 / 12-bolt circles on round and square shafts, with torsion and a stand-off. New test `tests/anchor-parity.mjs` runs the Light Pole tool's own `anchorBolts()` (Node, `tests/engine/lp-source.mjs`) and this tool on the comparison cases C1–C6 and the matrix 4 / 6 / 8 / 12 bolts × round / square × T 0 / 6 kip·ft × clear stand-off 0 / 1.5 in (38 cases). `tests/README.md` documents it and `tests/bpad-circle.mjs`.
- **Parity result (all 38 pass):** T_max and ΣT identical to 1e-9 (elastic group, double nut); φN_sa, φN_pn, φV_sa within 0.042 % / 0.030 % / 0.042 % (A_se: AISC / ASME table 0.606 in² here vs the formula 0.6057 in² in the Light Pole tool); shear per bolt with torsion = the vector sum (e.g. 3.226 vs the Light Pole's 3.250 kip for 4 bolts, T 6 kip·ft), never more than the Light Pole's sum of magnitudes. Concrete modes are listed with their known causes (Light Pole: square shaft clipped by its inscribed circle, no §17.6.2.1.2, 24-form N_b only, T_max vs φN_cbg/n_T; no shear breakout, side-face blowout or stand-off rod bending). Examples: C2 (round Ø36) φN_cbg LP 22.82, this tool 28.22 (24.63 without §17.6.2.1.2); C6 (8 bolts, round Ø42, T) LP 25.62, this tool 38.34 (29.00 without); stand-off bending with a 1.5 in clear stand-off governs most 4-bolt cases (not checked by the Light Pole tool).
- **Fix found by the parity run (bolt circle on a rectangular pier).** `shearBreakout()` `evalEdge()`: BC-1 took the A_Vc width from the critical row's spread but still measured the perpendicular edge distances (c_a2 for ψ_ed,V, the width limits and the §17.7.2.1.2 narrow-member test) from the whole pattern's outer anchors. For a row narrower than the pattern that understates c_a2 (conservative but inconsistent).
  - **Before:** `const pP = isX ? g.ca_y_pos : g.ca_x_pos, pN = isX ? g.ca_y_neg : g.ca_x_neg;` … `const perpPos = isX ? g.ca_y_pos : g.ca_x_pos; const perpNeg = isX ? g.ca_y_neg : g.ca_x_neg;` … `let psi_edV=(e.ca2>=1.5*c1)?…`
  - **After:** `const shP = rp? ((isX? g.ymax : g.xmax) - alongMax) : 0, shN = rp? (alongMin - (isX? g.ymin : g.xmin)) : 0; const pP = (…) + shP, pN = (…) + shN;` `const perpPos = pP; const perpNeg = pN;` `const ca2e = rp? Math.min(perpPos,perpNeg) : e.ca2; let psi_edV=(ca2e>=1.5*c1)?…`; the result's `ca2:ca2e`. `rp` (the row) exists only for a bolt circle and only for the edge the shear pushes toward, so a grid and every other edge are unchanged.
  - **Governing provision:** ACI 318-19 §17.7.2.1.3 (A_Vc), §17.7.2.4 (ψ_ed,V, c_a2 = the distance from the anchor(s) to the perpendicular edge), §17.7.2.1.2.
  - **Check case** (parity case n6-square-T0-z0): 6 × 1 in Gr 55 on BC 16 (θ₀ 0), 36 in square pier, h_ef 18, V = 4 kip at 30°. Rows along x: x = 8 (1 anchor), 4, −4, −8; s = 4 < c_a1,1 = 18 − 8 = 10 in → Case 3, the full V on the front anchor (8, 0). V_b = min(7·(8)^0.2·√1·√4000·10^1.5 = 21.22, 9·√4000·10^1.5 = 18.00) = 18.00 kip; A_Vco = 450 in².
    - Before: c_a2 = 18 − 6.928 = 11.07 in (from the anchors at y = ±6.93); width = 2·min(15, 11.07) = 22.14 in; A_Vc = 22.14·15 = 332.1 in²; ψ_ed,V = 0.7 + 0.3·11.07/15 = 0.9214; φV_cbg = 0.70·0.738·0.9214·18.00 = **8.57 kip**.
    - After: c_a2 = 18 in (from the row's anchor at y = 0); width = 2·min(15, 18) = 30 in; A_Vc = 450 in²; ψ_ed,V = 1.0; φV_cbg = 0.70·1.0·1.0·18.00 = **12.60 kip** (tool 12.60).
  - Grids: unchanged (`tests/bpad-circle.mjs` §1, 31 / 31 identical to origin/main; the 4-bolt circle = 2×2 grid check passes, its rows span the whole pattern).
- **Complete hand check, round pier (comparison case C2; tool values from `tests/bpad-circle.mjs` H3):** 4 × 1 in F1554 Gr 55, heavy hex (A_brg = 1.501 in²), at (±6, ±6) (BC = 16.971 in, θ₀ 45°); Ø36 in pier (R = 18 in), centred; h_ef = 18 in; f′c = 4,000 psi, cracked; M_x = 480 kip·in (tension +y), P = 5 kip compression, V_y = 3 kip; elastic group.
  1. Forces: Σy² = 4·36 = 144 in²; T = −5/4 + 480·6/144 = 18.75 kip on (±6, +6), compression on (±6, −6); N_ua = ΣT = 37.50 kip; e′_N = 0 → ψ_ec,N = 1.0.
  2. §17.6.2.1.2 by analogy: c(θ) = 18 − 8.485·cos δ (δ = angle to the nearest bolt, ≤ 45°) ∈ [9.515, 12.000] in < 1.5·18 = 27 in over 360° (≥ 270°) → applies. c_a,max = 12.000 in; s = the largest extent across = 2·8.485 = 16.971 in; h′_ef = max(12/1.5, 16.971/3) = max(8.000, 5.657) = **8.000 in**.
  3. N_b (h′_ef = 8 < 11 in → §17.6.2.2.1 form): 24·1.0·√4000·8^1.5 = 24·63.246·22.627 = **34.346 kip**.
  4. A_Nco = 9·8² = **576 in²**.
  5. A_Nc: squares 1.5h′_ef = 12 in around the tension anchors: [−6, 18] × [−6, 18] and [−18, 6] × [−6, 18]; union [−18, 18] × [−6, 18]; ∩ disc R = 18: the half disc above y = 0, πR²/2 = 508.938 in², plus the strip −6 < y < 0, 2∫₀⁶√(324 − u²)du = 6·16.971 + 324·asin(1/3) = 101.823 + 110.107 = 211.930 in²; **A_Nc = 720.868 in²** (tool 720.86855); A_Nc/A_Nco = 1.2515 (≤ n = 2).
  6. ψ_ed,N: c_a,min = 18 − 8.485 = 9.515 in < 1.5·8 = 12 → 0.7 + 0.3·9.515/12 = **0.93787**; ψ_c,N = 1.0 (cracked); ψ_cp,N = 1.0 (cast-in).
  7. N_cbg = 1.2515·1.0·0.93787·1.0·1.0·34.346 = 40.314 kip; φ = 0.70 (Condition B) → **φN_cbg = 28.22 kip** (tool 28.21952); D/C = 37.50/28.22 = **1.329** (tool's Summary 1.329).
  8. Without the reduction (option off): h_ef = 18 in → §17.6.2.2.3 (headed, 11 ≤ h_ef ≤ 25) N_b = 16·√4000·18^(5/3) = 125.08 kip; squares 27 in cover the disc → A_Nc = π·18² = 1017.876 in²; A_Nco = 2916 in²; ψ_ed,N = 0.7 + 0.3·9.515/27 = 0.80572; φN_cbg = 0.70·0.34907·0.80572·125.08 = **24.63 kip** (tool 24.62974); D/C 1.523.
- **How verified:** `node tests/anchor-parity.mjs` PASS (38 cases), `node tests/bpad-circle.mjs` PASS (31 / 31 identical, H1–H5), `node tests/bpad-profis.mjs` PASS, `node tests/engine/run.mjs anchor-geom` 4 / 4.
- **Observation for the engineer (not changed):** with shear inclined to the axes, the tangent-edge model on a round pier can give a slightly larger φV_cbg than the same bolt circle on the circumscribing square pier (n6, V at 30°: round 13.15 kip, square 12.60 kip), because the square takes the full V perpendicular to the most-aligned straight edge (c_a1 = 10 in) while the round takes it perpendicular to the tangent where the shear direction meets the circle (c_a1 = 10.36 in). Both follow the decided models.

```diff
diff --git a/BasePlateAnchorDesigner.html b/BasePlateAnchorDesigner.html
index c70f37b..c4454e3 100644
--- a/BasePlateAnchorDesigner.html
+++ b/BasePlateAnchorDesigner.html
@@ -2750,5 +2750,15 @@ function shearBreakout(nV, ca1, ha, shearDir, caOffset, condA, rowPts){
        limited to the largest of c_a2,max/1.5, h_a/1.5 and s/3, where s is the
        maximum spacing perpendicular to the shear between anchors in the group. */
-    const pP = isX ? g.ca_y_pos : g.ca_x_pos, pN = isX ? g.ca_y_neg : g.ca_x_neg;
+    /* BC-1 (2026-11-01): for a bolt circle the width is that of the critical row (rowPts, the anchors the case puts
+       the shear on), not the whole pattern; a grid row spans the whole pattern, so a grid is unchanged.
+       BC-4 (2026-11-01): the perpendicular edge distances (narrow-member limit, A_Vc width, ψ_ed,V) are measured from
+       that row's outer anchors too (before: from the whole pattern's outer anchors — conservative but inconsistent) */
+    const alT = !shearDir? 0 : (e.name==="+x"?shearDir.x : e.name==="-x"?-shearDir.x : e.name==="+y"?shearDir.y : -shearDir.y);
+    const domX = !!shearDir && Math.abs(shearDir.x)>=Math.abs(shearDir.y);   /* shearCases builds the rows along the dominant shear axis */
+    const rp = (bpCircPattern() && rowPts && rowPts.length && !parallel && alT>0.05 && isX===domX)? rowPts : null;   /* the row is defined for the edge the shear pushes toward */
+    const alongMin = rp? Math.min(...rp.map(p=>isX?p.y:p.x)) : (isX ? g.ymin : g.xmin);
+    const alongMax = rp? Math.max(...rp.map(p=>isX?p.y:p.x)) : (isX ? g.ymax : g.xmax);
+    const shP = rp? ((isX? g.ymax : g.xmax) - alongMax) : 0, shN = rp? (alongMin - (isX? g.ymin : g.xmin)) : 0;
+    const pP = (isX ? g.ca_y_pos : g.ca_x_pos) + shP, pN = (isX ? g.ca_y_neg : g.ca_x_neg) + shN;
     let c1=c1raw, narrow=null;
     if(pP<1.5*c1raw && pN<1.5*c1raw && ha<1.5*c1raw){
@@ -2776,15 +2786,8 @@ function shearBreakout(nV, ca1, ha, shearDir, caOffset, condA, rowPts){
        edge × depth (1.5c1), clipped by 1.5c1 beyond the outer anchors, by the perpendicular
        concrete edges, and by member thickness ha. §17.7.2.1, Fig. R17.7.2.1b Case 3. */
-    /* extent of anchors ALONG the edge (perpendicular to shear direction) */
-    /* BC-1 (2026-11-01): for a bolt circle the width is that of the critical row (rowPts, the anchors the case puts
-       the shear on), not the whole pattern; a grid row spans the whole pattern, so a grid is unchanged */
-    const alT = !shearDir? 0 : (e.name==="+x"?shearDir.x : e.name==="-x"?-shearDir.x : e.name==="+y"?shearDir.y : -shearDir.y);
-    const domX = !!shearDir && Math.abs(shearDir.x)>=Math.abs(shearDir.y);   /* shearCases builds the rows along the dominant shear axis */
-    const rp = (bpCircPattern() && rowPts && rowPts.length && !parallel && alT>0.05 && isX===domX)? rowPts : null;   /* the row is defined for the edge the shear pushes toward */
-    const alongMin = rp? Math.min(...rp.map(p=>isX?p.y:p.x)) : (isX ? g.ymin : g.xmin);
-    const alongMax = rp? Math.max(...rp.map(p=>isX?p.y:p.x)) : (isX ? g.ymax : g.xmax);
-    /* perpendicular concrete edges bounding the width */
-    const perpPos = isX ? g.ca_y_pos : g.ca_x_pos;   /* distance from outer anchor to +edge */
-    const perpNeg = isX ? g.ca_y_neg : g.ca_x_neg;
+    /* extent of anchors ALONG the edge (perpendicular to shear direction): alongMin / alongMax above */
+    /* perpendicular concrete edges bounding the width (BC-4: from the row's outer anchors for a bolt circle) */
+    const perpPos = pP;   /* distance from outer anchor to +edge */
+    const perpNeg = pN;
     /* width = anchor span + min(1.5c1, perp edge) on each side */
     const wLeft  = Math.min(1.5*c1, perpNeg);
@@ -2796,5 +2799,6 @@ function shearBreakout(nV, ca1, ha, shearDir, caOffset, condA, rowPts){
     const AVc = Math.min(AVc_geom, AVco*nV);   /* cannot exceed n × single-anchor area */
     const AVcRatio=Math.min(AVc/AVco,nV);
-    let psi_edV=(e.ca2>=1.5*c1)?1.0:(0.7+0.3*e.ca2/(1.5*c1));
+    const ca2e = rp? Math.min(perpPos,perpNeg) : e.ca2;   /* BC-4: row-based c_a2 for a bolt circle */
+    let psi_edV=(ca2e>=1.5*c1)?1.0:(0.7+0.3*ca2e/(1.5*c1));
     /* §17.7.2.1(c): shear PARALLEL to an edge — evaluate as if perpendicular with
        psi_ed,V = 1.0, and twice the resulting Vcbg is permitted. */
@@ -2806,5 +2810,5 @@ function shearBreakout(nV, ca1, ha, shearDir, caOffset, condA, rowPts){
     const psi_hV_e = (ha<1.5*c1)? Math.sqrt(1.5*c1/ha) : 1.0;
     const Vcbg=AVcRatio*1.0*psi_edV*psi_cV*psi_hV_e*Vb*(parallel?2:1);
-    return {name:e.name+(parallel?" (parallel)":""),parallel:!!parallel,ca1:c1,ca2:e.ca2,Vb,VbA,VbB,VbGov,castInHeaded,AVco,AVc,AVcRatio,psi_edV,psi_hV:psi_hV_e,narrow,width,depth,Vcbg,phiVcbg:phi*Vcbg};
+    return {name:e.name+(parallel?" (parallel)":""),parallel:!!parallel,ca1:c1,ca2:ca2e,Vb,VbA,VbB,VbGov,castInHeaded,AVco,AVc,AVcRatio,psi_edV,psi_hV:psi_hV_e,narrow,width,depth,Vcbg,phiVcbg:phi*Vcbg};
   }
   /* CRITICAL-ROW SET-BACK (ACI Fig. R17.7.2.1b Case 2). §17.7.2.1.1 lets the
```

## 2026-11-01 — BC-5: the pier cage of a circular pier credited as anchor reinforcement — longitudinal bars for tension (§17.5.2.1(a)), ties / spiral for shear (§17.5.2.1(b)), φ = 0.75, Condition A where it qualifies (calculation change for circular piers with the new cage input only; rectangular pedestals unchanged) (PR #611: https://github.com/mlococo88/All-Structural/pull/611)

- **Engineer decision (2026-11-01):** credit the shaft / pier cage as anchor reinforcement for bolt circles on round piers: cage inputs (longitudinal bar size / count / cover, tie or spiral size and pitch), the effective bars (within 0.5h_ef of the anchor for tension per R17.5.2.1, ℓ_d on both sides of the failure plane; shear ties near the top), φ = 0.75, Condition A where the reinforcement qualifies, worked steps. Also (same answers): round vs square shear breakout difference accepted, no change; the LRFDLTS rod-bending waiver, bending-line article and b_eff stay flagged "verify", the rod-bending check stays on.
- **New saved field:** `conc.cage = { present:false, nBars, barSize, grade, cover, angle0, topCover, topHook, tieType:"tie"|"spiral", tieSize, tieGrade, tieTop, pitch, ackDetail:false }` (default off; used only when `conc.shape === "circle"`).
- **Where (anchor texts):** `bpCageOn()`, `bpCageGeom()`, `bpCageTension()`, `bpCageShear()`, `bpCageQual()` (new, before `function conditionA(kind, cc){`); `conditionA()` `if(bpCircPier()){ const q=bpCageQual(cc)` (circular piers: the cage decides Condition A; the rectangular branch below is unchanged); `comboCapacities()` `/* BC-5: circular pier — the cage replaces the concrete breakout` (`cageT`, `cageTSub`, `cageV`, `cageVSub`, the modes "Anchor reinforcement — pier cage (φNr)" / "… ties (φVr)", return fields); `allChecks()` / `dcrMatrix()` (`!cap.cageTSub`, `!cap.cageVSub`, rows `cgT` / `cgV`); `buildConcTab()` (section "Pier Cage as Anchor Reinforcement (§17.5.2.1)", side-face blowout kept when substituted); Pedestal input "Pier cage" rows; `validateInputs()` (cage fits, spacing, cover, anchor clearance); plan and breakout drawings (cage bars, effective ones in green).
- **Method (stated on screen and in the steps):**
  - *Tension (§17.5.2.1(a), R17.5.2.1(a)):* bars on a circle R_b = R − c_c − d_b,tie − d_b/2. A bar is effective when its plan distance to an anchor in tension is ≤ 0.5h_ef, it crosses the breakout surface (GB-1 body: z_c = h_ef − d_s/1.5, d_s = distance to the tension anchors' hull) and it is developed above (z_c − top of bar ≥ ℓ_d, or ℓ_dh with a top hook) and below ((H − 3 in) − z_c ≥ ℓ_d). ℓ_d by §25.4.2.4 (K_tr = 0, c_b = min(cover + d_b/2, s/2), ψ_t = 1.0 vertical, ψ_e = 1.0, ψ_s, ψ_g), ℓ_dh by §25.4.3.1 with ψ_r = 1.6, ψ_o = 1.0, ψ_c (the existing `tensionDevLengths()`). φN_r = 0.75·n_eff·A_b·f_y vs ΣT; per anchor T_i ≤ 0.75·n_i·A_b·f_y (bars within 0.5h_ef of that anchor); DCR = the larger.
  - *Shear (§17.5.2.1(b), R17.5.2.1(b)):* each tie / spiral turn at depth z is a closed hoop of radius R_t = R − c_c − d_b,tie/2. In the governing shear breakout case (same row, direction and tangent-edge c_a1; with torsion, the governing sweep direction) a hoop is effective with 2 legs when z ≤ 0.5c_a1, it passes through the breakout body (x > 0 ahead of the row and max(lateral beyond the row, z) ≤ 1.5x) and its length outside the body is ≥ ℓ_d of the tie bar. φV_r = 0.75·n_legs·A_b·f_yt vs the case's V.
  - *Use:* where at least one bar / leg qualifies (in the combination with the largest ΣT / V), the concrete breakout and side-face blowout are Condition A, φ = 0.75 (Table 17.5.3). When the engineer ticks "Cage detailing confirmed" (deformed bars, closed ties per §25.7.2 or spiral per §25.7.3, bars continuous through the failure surface), the cage strength replaces the concrete breakout in that combination (§17.5.2.1); side-face blowout and pryout stay checked (pryout φ 0.70).
- **§4 callout.** Before (BC-2): a circular pier was plain concrete, Condition B (φ 0.70), with no anchor reinforcement. After: as above when the cage is entered; nothing changes when it is not, or for a rectangular pedestal.
- **Check case H6** (C2 geometry with h_ef 36 in; `tests/bpad-circle.mjs`): 4 × 1 in at (±6, ±6), Ø36 pier, H 120, M_x = 480 kip·in, P = 5 kip compression, V_y = 3 kip; cage 8 #8 Gr 60 at 45° + k·45°, clear cover 3 in to #4 Gr 60 ties (first at max(3, 3 + 0.25) = 3.25 in, then every 4 in), bar tops 3 in below the surface, straight.
  - R_b = 18 − 3 − 0.5 − 0.5 = 14 in; chord s = 2·14·sin 22.5° = 10.716 in; c_b = min(3.5 + 0.5, 5.358) = 4.0 → (c_b + K_tr)/d_b = 4.0 → 2.5; ℓ_d = 0.075·60000·1.0/(63.246·2.5)·1.0 = **28.46 in** (tool 28.4605).
  - Tension anchors (±6, +6) (T = −1.25 + 480·6/144 = 18.75 kip each, ΣT = 37.5 kip). Bar 1 (45°) at (9.899, 9.899): 5.515 in from (6, 6) ≤ 18; z_c = 36 − 5.515/1.5 = 32.32 in; above 29.32 ≥ 28.46, below 117 − 32.32 = 84.7 → **effective**; bar 3 (135°) the same. Bar 2 (90°, (0, 14)): 8 in from the hull, z_c = 30.67, above 27.67 < 28.46 → not; bars 8 and 4 (0°, 180°): 10 in from the nearest anchor, z_c = 29.33, above 26.33 → not; the others farther or deeper.
  - n_eff = 2: φN_r = 0.75·2·0.79·60 = **71.10 kip**; group 37.5/71.10 = **0.527**; per anchor 18.75/71.10 = 0.264 → DCR 0.527 (tool 0.52743).
  - Shear: Case 2 governs (rear row y = −6, tangent-edge c_a1 = 21.657 in) → ties at z = 3.25 and 7.25 in (≤ 0.5c_a1 = 10.83) both cross the body, 2 legs each; length outside the body ≫ ℓ_d,#4 = 12 in → 4 legs: φV_r = 0.75·4·0.20·60 = **36.00 kip**; V = 3 kip → **0.083**.
  - Not confirmed: tension breakout φ = 0.75 (Condition A) and still checked; confirmed: the Summary lists "Anchor Reinf. Tension (pier cage)" and "Anchor Reinf. Shear (cage ties)" instead of the two concrete breakouts.
- **Existing projects:** `tests/bpad-circle.mjs` §1, 31 / 31 rectangular projects identical to origin/main (computeAll, capacities, checks, validation, report text, Report-tab model); `tests/bpad-profis.mjs` PASS; `tests/anchor-parity.mjs` PASS (38 cases; no cage there).
- **Open items:** the 3-D view and the DXF do not draw the cage yet (plan and breakout drawings do); bars below the anchor heads are assumed to run the full shaft length (H − 3 in).

```diff
diff --git a/BasePlateAnchorDesigner.html b/BasePlateAnchorDesigner.html
index c4454e3..b73cbd5 100644
--- a/BasePlateAnchorDesigner.html
+++ b/BasePlateAnchorDesigner.html
@@ -1024,5 +1024,8 @@ function defaultState(){
               diameter D, centred at the pedestal origin; the plate offset places the anchors on it). circHefReduce: apply
               the §17.6.2.1.2 h_ef reduction to a circular pier by analogy (engineer decision 2026-11-01: applied by default). */
-           shape:"rect", D:36, circHefReduce:true },
+           shape:"rect", D:36, circHefReduce:true,
+           /* BC-5 (2026-11-01): the pier cage of a circular pier as anchor reinforcement (bpCageTension / bpCageShear) */
+           cage:{ present:false, nBars:8, barSize:"#8", grade:"gr60", cover:3.0, angle0:0, topCover:3.0, topHook:false,
+                  tieType:"tie", tieSize:"#4", tieGrade:"gr60", tieTop:3.0, pitch:4.0, ackDetail:false } },
     /* shear distribution model */
     shear:{ dist:"equal",     /* equal | frontrow — legacy demand split */
@@ -3339,5 +3342,130 @@ function computeAll(){
    and c_a1, which do not depend on φ. Cached per computeAll() result. */
 let __condAGuard=false;
+/* ---------------------------------------------------------------
+   BC-5 (2026-11-01, engineer decision): the PIER CAGE of a circular pier as ANCHOR REINFORCEMENT
+   (ACI 318-19 §17.5.2.1(a) tension, §17.5.2.1(b) shear; φ = 0.75 for the anchor reinforcement, Table 17.5.3).
+   Input S.conc.cage: n longitudinal bars (size, grade) on a circle inside the ties, clear cover to the ties,
+   ties or a spiral (size, grade, depth of the first, spacing / pitch), the depth of the top of the bars and an
+   optional standard hook at the top; ackDetail = the engineer confirms what the program cannot see (deformed bars,
+   ties / spiral detailed per §25.7.2 / §25.7.3 with closed ends, bars continuous through the failure surface).
+   TENSION (§17.5.2.1(a), R17.5.2.1(a)): a longitudinal bar is effective for the anchors in tension when it is within
+   0.5h_ef of one of them (plan distance to the anchor centreline), it crosses the breakout surface (GB-1 body: flat
+   at h_ef under the tension anchors' hull, rising 1:1.5: z_c = h_ef − d_s/1.5) and it is developed on both sides of
+   the crossing: above, z_c − (top of the bar) ≥ ℓ_d (ℓ_dh with a top hook); below, (H − 3 in) − z_c ≥ ℓ_d
+   (§25.4.2.4 general equation, K_tr = 0, c_b from the cover and the bar spacing; §25.4.3.1 for the hook, ψ_r = 1.6).
+   φN_r = 0.75·n_eff·A_b·f_y against ΣT (group), and per anchor T_i ≤ 0.75·n_i·A_b·f_y with the effective bars within
+   0.5h_ef of that anchor.
+   SHEAR (§17.5.2.1(b), R17.5.2.1(b)): each tie (or spiral turn) at depth z is a closed hoop; where it passes through the
+   shear breakout body in front of the critical row (same row, direction and tangent-edge c_a1 as the shear breakout
+   check), its two crossings with the failure surface are two legs. A leg is effective when z ≤ 0.5c_a1 (as VT-1 for
+   ties), the hoop crosses the body (inside: x > 0 ahead of the row, max(lateral beyond the row, z) ≤ 1.5x) and the
+   hoop length outside the body (continuous behind the crossings) is ≥ ℓ_d of the tie bar. φV_r = 0.75·n_legs·A_b·f_yt
+   against the V of the governing case.
+   USE: where at least one bar (leg) is effective, the concrete breakout (and side-face blowout) is Condition A,
+   φ = 0.75 (Table 17.5.3); once the detailing is confirmed (ackDetail) the anchor-reinforcement strength replaces the
+   concrete breakout strength (§17.5.2.1) — tension breakout by φN_r, shear breakout by φV_r. Side-face blowout and
+   pryout stay checked (pryout φ 0.70). Rectangular pedestals: none of this runs.
+   --------------------------------------------------------------- */
+function bpCageOn(){ return bpCircPier() && !!(S.conc.cage && S.conc.cage.present); }
+function bpCageGeom(){
+  const C=S.conc, K=C.cage||{}, R=bpPierR(), rbL=rebarOf(K.barSize), rbT=rebarOf(K.tieSize);
+  const cover=Math.max(+K.cover||0,0);
+  const Rt=R-cover-rbT.db/2, Rb=R-cover-rbT.db-rbL.db/2;
+  const n=Math.max(4,Math.round(+K.nBars||0)), a0=(+K.angle0||0)*Math.PI/180;
+  const bars=[]; for(let k=0;k<n;k++){ const a=a0+2*Math.PI*k/n; bars.push({n:k+1,x:Rb*Math.cos(a),y:Rb*Math.sin(a)}); }
+  const chord=2*Rb*Math.sin(Math.PI/n);
+  const dev=tensionDevLengths({size:K.barSize,grade:K.grade,cover:cover+rbT.db,spacing:chord,epoxy:false,topbar:false,Ktr:0,
+    pieceType:"bar",hookTop:!!K.topHook,hookBot:false,hookConfined:false,hookAtEdge:false});
+  const devT=tensionDevLengths({size:K.tieSize,grade:K.tieGrade||K.grade,cover:cover,spacing:0,epoxy:false,topbar:false,Ktr:0,pieceType:"bar"});
+  return {R,Rt,Rb,rbL,rbT,cover,n,bars,chord,clear:chord-rbL.db,dev,devT,fy:rgrade(K.grade).fy,fyt:rgrade(K.tieGrade||K.grade).fy};
+}
+function bpCageTension(combo){
+  const K=S.conc.cage, G=bpCageGeom(), hef=S.anchor.hef, H=+S.conc.H||0, phi=0.75;
+  const per=(combo&&combo.perAnchor)||[], q=bpPierPts(anchorGeom().pts);
+  const ten=q.map((p,i)=>({x:p.x,y:p.y,t:(per[i]&&per[i].t)||0,n:i+1})).filter(o=>o.t>1e-9);
+  const topC=Math.max(+K.topCover||0,0), bot=H-3.0;
+  const ldTop=K.topHook? G.dev.ldh : G.dev.ld, ldBot=G.dev.ld;
+  if(!ten.length) return {none:true,nEff:0,dem:0,phiNr:0,dcr:0,G,bars:[],steps:[]};
+  const hulls=breakoutHulls(ten,hef);
+  const bars=G.bars.map(b=>{
+    const dA=Math.min(...ten.map(a=>Math.hypot(b.x-a.x,b.y-a.y))), ds=breakoutDist(b.x,b.y,hulls), zc=hef-ds/1.5;
+    const above=zc-topC, below=bot-zc, near=dA<=0.5*hef+1e-9, cross=zc>topC+1e-9;
+    const o={n:b.n,x:b.x,y:b.y,dA,ds,zc,above,below,near,cross,aboveOK:above>=ldTop-1e-9,belowOK:below>=ldBot-1e-9};
+    o.eff=near&&cross&&o.aboveOK&&o.belowOK;
+    o.why=o.eff? "" : (!near? "farther than 0.5h_ef = "+fmt(0.5*hef,2)+"″ from every anchor in tension ("+fmt(dA,2)+"″)"
+      : !cross? "the failure surface reaches the top of the bar (z_c = "+fmt(zc,2)+"″ ≤ "+fmt(topC,2)+"″)"
+      : !o.aboveOK? "above the crossing "+fmt(above,2)+"″ < "+(K.topHook?"ℓ_dh":"ℓ_d")+" "+fmt(ldTop,2)+"″"
+      : "below the crossing "+fmt(below,2)+"″ < ℓ_d "+fmt(ldBot,2)+"″");
+    return o; });
+  const Ab=G.rbL.Ab, fy=G.fy, nEff=bars.filter(b=>b.eff).length, dem=ten.reduce((a,o)=>a+o.t,0);
+  const phiNr=phi*nEff*Ab*fy;
+  const perA=ten.map(a=>{ const ni=bars.filter(b=>b.eff && Math.hypot(b.x-a.x,b.y-a.y)<=0.5*hef+1e-9).length;
+    return {n:a.n,t:a.t,ni,phi:phi*ni*Ab*fy,dcr:ni? a.t/(phi*ni*Ab*fy) : Infinity}; });
+  const dGrp=nEff? dem/phiNr : Infinity, dAnc=Math.max(...perA.map(o=>o.dcr));
+  const dcr=Math.max(dGrp,dAnc);
+  const effList=bars.filter(b=>b.eff).map(b=>b.n);
+  return {none:false,G,bars,nEff,Ab,fy,phi,dem,phiNr,perA,dGrp,dAnc,dcr,ldTop,ldBot,topC,bot,
+    phiEq:(isFinite(dcr)&&dcr>0)? dem/dcr : 0,
+    steps:[{title:"Pier cage as anchor reinforcement — tension",ref:"ACI 318-19 §17.5.2.1(a), R17.5.2.1(a); development §25.4.2.4"+(K.topHook?", §25.4.3.1":""),
+      lines:[
+        "\\text{bars: }n="+G.n+"\\ "+K.barSize+"\\ \\text{on a circle of radius }R_b=R-c_c-d_{b,t}-d_b/2="+fmt(G.R,3)+"-"+fmt(G.cover,3)+"-"+fmt(G.rbT.db,3)+"-"+fmt(G.rbL.db/2,3)+"="+fmt(G.Rb,3)+"\\ \\text{in}",
+        "\\text{effective: within }0.5h_{ef}="+fmt(0.5*hef,2)+"\\ \\text{in of an anchor in tension, crossing at }z_c=h_{ef}-\\frac{d_s}{1.5},\\ \\text{developed above and below}",
+        "\\ell_d="+fmt(G.dev.ld,2)+"\\ \\text{in}"+(K.topHook? ",\\ \\ell_{dh}="+fmt(G.dev.ldh,2)+"\\ \\text{in (top hook)}" : "")+";\\quad \\text{above: }z_c-"+fmt(topC,2)+"\\ge"+fmt(ldTop,2)+",\\ \\text{below: }("+fmt(H,1)+"-3)-z_c\\ge"+fmt(ldBot,2),
+        "n_{eff}="+nEff+"\\ \\text{(bars "+(effList.length? effList.join(", ") : "none")+")}",
+        "\\phi N_r=\\phi\\,n_{eff}A_bf_y="+fmt(phi,2)+"\\times"+nEff+"\\times"+fmt(Ab,2)+"\\times"+fmt(fy,0)+"="+fmt(phiNr,2)+"\\ \\text{kip}\\quad\\text{vs }N_{ua}=\\sum T="+fmt(dem,2)+"\\ \\text{kip}\\Rightarrow "+fmtDCR(dGrp,3),
+        "\\text{per anchor: }"+perA.map(o=>"T_{"+o.n+"}="+fmt(o.t,2)+"/(\\phi\\,"+o.ni+"A_bf_y="+fmt(o.phi,2)+")="+fmtDCR(o.dcr,3)).join(";\\ "),
+        "\\text{DCR}=\\max="+fmtDCR(dcr,3)],
+      vars:[["\\phi","0.75","anchor reinforcement, Table 17.5.3 / §17.5.2.1(a)"],["A_b",fmt(Ab,2)+" in^2",K.barSize],["f_y",fmt(fy,0)+" ksi",rgrade(K.grade).name],
+        ["\\ell_d","","§25.4.2.4 with K_tr = 0, c_b = min(cover + d_b/2, s/2) = "+fmt(G.dev.cb,3)+" in, ψ_t = 1.0 (vertical bars), ψ_e = 1.0, ψ_s = "+fmt(G.dev.psi_s,1)+", ψ_g = "+fmt(G.dev.psi_g,2)],
+        ["bars",bars.map(b=>b.n+": "+(b.eff?"effective":"not — "+b.why)).join("; "),"d_A = distance to the nearest anchor in tension, z_c = depth where the bar crosses the breakout surface"]]}]};
+}
+function bpCageShear(combo, dirOv, demOv){
+  const K=S.conc.cage, G=bpCageGeom(), phi=0.75;
+  const cb=(combo&&combo.raw)||combo||{};
+  const vc=dirOv? shearCasesCirc({Vx:demOv*dirOv.x,Vy:demOv*dirOv.y,Vres:demOv}) : shearCasesCirc(cb);
+  if(!vc || !vc.applicable || !vc.used) return {na:true,nEff:0,dem:0,phiVr:0,dcr:0,steps:[]};
+  const used=vc.used, sb=used.sb, perp=sb.evals[0], u=sb.dir, ca1=perp.ca1, t={x:-u.y,y:u.x};
+  const gp=anchorGeom().pts, rowP=bpPierPts(gp.filter((p,i)=>used.mask[i]));
+  const pc=Math.max(...rowP.map(p=>p.x*u.x+p.y*u.y)), tv=rowP.map(p=>p.x*t.x+p.y*t.y), tMin=Math.min(...tv), tMax=Math.max(...tv);
+  const z0=Math.max(+K.tieTop||0, G.cover+G.rbT.db/2), dz=Math.max(+K.pitch||3, G.rbT.db+0.5);
+  const hoops=[], N=1440;
+  for(let k=0;k<200;k++){ const z=z0+k*dz; if(z>1.5*ca1+1e-9) break;
+    let nIn=0, xc=[];
+    let prev=null;
+    for(let j=0;j<=N;j++){ const a=2*Math.PI*j/N, qx=G.Rt*Math.cos(a), qy=G.Rt*Math.sin(a);
+      const x=qx*u.x+qy*u.y-pc, s=qx*t.x+qy*t.y, d=Math.max(0,tMin-s,s-tMax);
+      const ins=(x>1e-9)&&(Math.max(d,z)<=1.5*x); if(ins&&j<N) nIn++;
+      if(prev!==null && ins!==prev) xc.push(x); prev=ins; }
+    const cross=nIn>0, Lout=(1-nIn/N)*2*Math.PI*G.Rt;
+    const near=z<=0.5*ca1+1e-9, devOK=Lout>=G.devT.ld-1e-9;
+    const eff=near&&cross&&devOK;
+    hoops.push({k:k+1,z,cross,near,devOK,Lout,xCross:xc.length? Math.max(...xc.map(v=>Math.max(v,0))) : null,legs:eff?2:0,
+      why:eff? "" : (!near? "deeper than 0.5c_a1 = "+fmt(0.5*ca1,2)+"″" : !cross? "does not reach the breakout body" : "length beyond the crossings "+fmt(Lout,2)+"″ < ℓ_d "+fmt(G.devT.ld,2)+"″")});
+  }
+  const nLegs=hoops.reduce((a,h)=>a+h.legs,0), Ab=G.rbT.Ab, fyt=G.fyt, phiVr=phi*nLegs*Ab*fyt;
+  const dem=dirOv? used.V : used.V, dcr=nLegs? dem/phiVr : Infinity;
+  return {na:false,G,hoops,nEff:nLegs,Ab,fyt,phi,dem,phiVr,dcr,ca1,dir:u,caseId:used.id,
+    steps:[{title:"Pier cage ties / spiral as anchor reinforcement — shear",ref:"ACI 318-19 §17.5.2.1(b), R17.5.2.1(b)",
+      lines:[
+        "\\text{hoop radius }R_t=R-c_c-d_{b,t}/2="+fmt(G.Rt,3)+"\\ \\text{in};\\ "+(K.tieType==="spiral"?"\\text{spiral, pitch }":"\\text{ties at }")+fmt(dz,2)+"\\ \\text{in from }z_1="+fmt(z0,2)+"\\ \\text{in}",
+        "\\text{critical row (same as the shear breakout check, "+(used.id==="single"?"single row":"Case "+used.id)+"): }c_{a1}="+fmt(ca1,3)+"\\ \\text{in};\\ \\text{effective: }z\\le0.5c_{a1}="+fmt(0.5*ca1,2)+"\\ \\text{in, crossing the body, }L_{out}\\ge\\ell_d="+fmt(G.devT.ld,2)+"\\ \\text{in}",
+        "\\text{hoops: }"+hoops.filter(h=>h.near).map(h=>"z="+fmt(h.z,2)+(h.legs?"\\ (2\\ \\text{legs})":"\\ (0)")).join(",\\ ")+(hoops.some(h=>!h.near)? "\\ \\text{(+ "+hoops.filter(h=>!h.near).length+" deeper than }0.5c_{a1}\\text{, not counted)}" : ""),
+        "\\phi V_r=\\phi\\,n_{legs}A_bf_{yt}="+fmt(phi,2)+"\\times"+nLegs+"\\times"+fmt(Ab,2)+"\\times"+fmt(fyt,0)+"="+fmt(phiVr,2)+"\\ \\text{kip}\\quad\\text{vs }V_{ua}="+fmt(dem,2)+"\\ \\text{kip}\\Rightarrow\\text{DCR}="+fmtDCR(dcr,3)],
+      vars:[["\\phi","0.75","anchor reinforcement, §17.5.2.1(b)"],["A_b",fmt(Ab,2)+" in^2",K.tieSize+" "+(K.tieType==="spiral"?"spiral":"ties")],
+        ["hoops",hoops.map(h=>h.k+" (z "+fmt(h.z,2)+"): "+(h.legs?"2 legs":"not — "+h.why)).join("; "),"each closed hoop crossing the breakout body gives two legs across the failure surface, anchored by the continuous hoop behind them"]]}]};
+}
+/* Condition A / substitution for the circular-pier cage: the combination with the largest ΣT (tension) and the
+   largest V (shear) decides whether the cage qualifies (as tensionRebarIntercept / shearRebarIntercept do) */
+function bpCageQual(cc){
+  if(!bpCageOn() || !cc) return {t:false,v:false};
+  if(cc.__cageQ) return cc.__cageQ;
+  let cT=null, cV=null;
+  cc.combos.forEach(c=>{ if(!cT || (c.Tu_group||0)>(cT.Tu_group||0)) cT=c; if(!cV || (c.Vres||0)>(cV.Vres||0)) cV=c; });
+  const qt=cT&&(cT.Tu_group||0)>1e-9? bpCageTension(cT) : null, qv=cV&&(cV.Vres||0)>1e-9? bpCageShear(cV) : null;
+  cc.__cageQ={t:!!(qt&&qt.nEff>0), v:!!(qv&&qv.nEff>0)};
+  return cc.__cageQ;
+}
 function conditionA(kind, cc){
+  if(bpCircPier()){ const q=bpCageQual(cc); return !!(kind==="tension"? q.t : q.v); }   /* BC-5: the pier cage (rectangular: below, unchanged) */
   const R=(kind==="tension")? S.tRebar : S.vRebar;
   if(!R || !R.present || !cc || __condAGuard) return false;
@@ -3422,6 +3550,13 @@ function comboCapacities(cc, combo){
      JUSTIFIED, not merely claimed — see substitutionJustified() above */
   const __J=substitutionJustified(cc);
-  const tSubst = S.tRebar.present && (__J? __J.t.justified : true);
-  const vSubst = S.vRebar.present && (__J? __J.v.justified : true);
+  /* BC-5: circular pier — the cage replaces the concrete breakout once it is effective in this combination and its
+     detailing is confirmed (§17.5.2.1); rectangular pedestals unchanged */
+  const cageT = bpCageOn()? bpCageTension(combo) : null;
+  const cageTSub = !!(cageT && !cageT.none && cageT.nEff>0 && S.conc.cage.ackDetail);
+  const tSubst = cageTSub || (S.tRebar.present && (__J? __J.t.justified : true));
+  let vSubst = S.vRebar.present && (__J? __J.v.justified : true);
+  if(cageTSub) tensionModes.push({label:"Anchor reinforcement — pier cage (φNr)", ref:"§17.5.2.1(a)", per:"group",
+    phiN:cageT.phiEq, obj:cageT, dem:cageT.dem,
+    why:"The longitudinal bars of the pier cage within 0.5h_ef of the anchors in tension, developed on both sides of the breakout surface, carry the tension (concrete breakout replaced, §17.5.2.1)."});
   if(!tSubst){
     tensionModes.push({label:"Concrete breakout (φNcbg)", ref:"§17.6.2", per:"group",
@@ -3495,4 +3630,14 @@ function comboCapacities(cc, combo){
       why:"Bending of the exposed rod is resisted by each anchor individually."});
   }
+  /* BC-5: the cage ties / spiral for shear, in the governing breakout direction (with torsion: the sweep's) */
+  let cageV=null, cageVSub=false;
+  if(bpCageOn()){
+    cageV = (sbkUse.torsion)? bpCageShear(combo, sbkUse.torsion.dir, sbkUse.torsion.D) : bpCageShear(combo);
+    cageVSub = !!(cageV && !cageV.na && cageV.nEff>0 && S.conc.cage.ackDetail);
+    if(cageVSub){ vSubst=true;
+      shearModes.push({label:"Anchor reinforcement — pier cage ties (φVr)", ref:"§17.5.2.1(b)", per:"group",
+        phiV:cageV.phiVr, obj:cageV, dem:cageV.dem,
+        why:"The cage ties / spiral crossing the shear breakout body carry the shear (concrete breakout replaced, §17.5.2.1)."}); }
+  }
   if(!vSubst){
     shearModes.push({label:"Concrete breakout (φVcbg)", ref:"§17.7.2", per:"group",
@@ -3523,4 +3668,5 @@ function comboCapacities(cc, combo){
 
   return {nT,nV,st,po,tb,sfb,sv,sbk:sbkUse,pry,la,tensionModes,shearModes,sbkDem,pryDem,
+    cageT:cageT||undefined, cageV:cageV||undefined, cageTSub:cageTSub||undefined, cageVSub:cageVSub||undefined,   /* BC-5 (circular pier only) */
     tDemand,vDemand,tDCR,vDCR,govTfor,govVfor,
     Tu_group:combo.Tu_group, Vu_group:combo.Vres};
@@ -5478,5 +5624,29 @@ function buildInputPanel(){
       fRow(body,"Apply §17.6.2.1.2 h_ef reduction to the circle",chkInput(()=>S.conc.circHefReduce!==false,v=>S.conc.circHefReduce=v),"",
         "ACI 318-19 §17.6.2.1.2 is written for anchors within 1.5h<sub>ef</sub> of three or more <b>straight</b> edges. Applied here by analogy: the circle counts when it lies within 1.5h<sub>ef</sub> of the anchor group over at least 270° of its circumference; h′<sub>ef</sub> = max(c<sub>a,max</sub>/1.5, s/3). <b>By ticking this you accept that analogy.</b> It lowers N<sub>b</sub> and A<sub>Nco</sub> and raises A<sub>Nc</sub>/A<sub>Nco</sub>; the net effect on φN<sub>cbg</sub> (usually an increase, i.e. the less conservative result — R17.6.2.1.2 calls the unreduced result overly conservative) is shown with both values in the Concrete Embedment tab. Engineer decision 2026-11-01: applied by default.");
-      body.appendChild(el("div","note","Circular pier: A_Nc / A_Vc are the projected areas clipped by the circle (exact), c_a is measured to the circle (radial for ψ_ed,N and side-face blowout), and shear breakout uses the tangent-edge model (the edge is the tangent to the circle where the shear direction meets it). Anchor and pedestal reinforcement are not available for a circular pier in this version (plain concrete, Condition B)."));
+      body.appendChild(el("div","note","Circular pier: A_Nc / A_Vc are the projected areas clipped by the circle (exact), c_a is measured to the circle (radial for ψ_ed,N and side-face blowout), and shear breakout uses the tangent-edge model (the edge is the tangent to the circle where the shear direction meets it). The rectangular anchor / pedestal reinforcement inputs do not apply; enter the pier cage below to credit it (§17.5.2.1)."));
+      /* BC-5 (2026-11-01): the pier cage as anchor reinforcement */
+      const K=S.conc.cage;
+      body.appendChild(el("h3",null,"Pier cage (anchor reinforcement, §17.5.2.1)"));
+      fRow(body,"Credit the pier cage",chkInput(()=>!!K.present,v=>K.present=v),"",
+        "Longitudinal bars within 0.5h<sub>ef</sub> of the anchors in tension and developed on both sides of the breakout surface (§17.5.2.1(a)); ties / spiral turns within 0.5c<sub>a1</sub> of the top crossing the shear breakout body (§17.5.2.1(b)); φ = 0.75. Worked on the Concrete Embedment tab.");
+      if(K.present){
+        fRow(body,"Longitudinal bars n",numInput(()=>K.nBars,v=>K.nBars=Math.max(4,Math.round(v)),1),"");
+        fRow(body,"Bar size",selInput(LIB.rebar,()=>K.barSize,v=>K.barSize=v,o=>o.size,o=>o.size),"");
+        fRow(body,"Bar grade",selInput(LIB.rebarGrades,()=>K.grade,v=>K.grade=v,o=>o.name,o=>o.id),"");
+        fRow(body,"Rotation of bar 1",numInput(()=>K.angle0,v=>K.angle0=v,7.5),"deg","Counter-clockwise from +x, pier coordinates.");
+        fRow(body,"Clear cover to ties / spiral",numInput(()=>K.cover,v=>K.cover=v,0.25),"in");
+        fRow(body,"Top of bars below the surface",numInput(()=>K.topCover,v=>K.topCover=v,0.25),"in");
+        fRow(body,"Standard hook at the top of the bars",chkInput(()=>!!K.topHook,v=>K.topHook=v),"","Development above the breakout surface by ℓ<sub>dh</sub> (§25.4.3.1) instead of ℓ<sub>d</sub>.");
+        fRow(body,"Transverse reinforcement",selInput([["tie","Circular ties (hoops)"],["spiral","Spiral"]],()=>K.tieType||"tie",v=>K.tieType=v,o=>o[1],o=>o[0]),"");
+        fRow(body,"Tie / spiral bar size",selInput(LIB.rebar,()=>K.tieSize,v=>K.tieSize=v,o=>o.size,o=>o.size),"");
+        fRow(body,"Tie / spiral grade",selInput(LIB.rebarGrades,()=>K.tieGrade||K.grade,v=>K.tieGrade=v,o=>o.name,o=>o.id),"");
+        fRow(body,"First tie / turn below the surface",numInput(()=>K.tieTop,v=>K.tieTop=v,0.25),"in","To the bar centreline.");
+        fRow(body,(K.tieType==="spiral"?"Spiral pitch":"Tie spacing"),numInput(()=>K.pitch,v=>K.pitch=v,0.25),"in");
+        fRow(body,"Cage detailing confirmed",chkInput(()=>!!K.ackDetail,v=>K.ackDetail=v),"",
+          "I confirm: deformed bars; ties closed per §25.7.2 (or spiral per §25.7.3, with its anchorage); longitudinal bars continuous through the breakout surface over the lengths shown. <b>Until ticked</b>, the cage only makes the concrete checks Condition A (φ = 0.75) where it qualifies; <b>when ticked</b>, its strength replaces the concrete breakout (§17.5.2.1).");
+        const G=bpCageGeom(); const n=el("div","note");
+        n.innerHTML="Bars on a circle of radius "+fmt(G.Rb,2)+"″ (chord "+fmt(G.chord,2)+"″, clear "+fmt(G.clear,2)+"″); ties at radius "+fmt(G.Rt,2)+"″. ℓ<sub>d</sub> = "+fmt(G.dev.ld,1)+"″"+(K.topHook?", ℓ<sub>dh</sub> = "+fmt(G.dev.ldh,1)+"″":"")+" (bars), ℓ<sub>d</sub> = "+fmt(G.devT.ld,1)+"″ (ties).";
+        body.appendChild(n);
+      }
     } else {
     fRow(body,"Pedestal width Bx",numInput(()=>S.conc.Bx,v=>S.conc.Bx=v,1),"in");
@@ -6420,15 +6590,18 @@ function allChecks(){
     push("po","Pullout","§17.6.3",(c.Tmax_anchor!==undefined?c.Tmax_anchor:c.Tu_per)/cap.po.phiNpn,"tabAnchor");
     const _J=substitutionJustified(CC)||{t:{justified:false},v:{justified:false}};
-    if(!(S.tRebar.present && _J.t.justified))
+    if(!(S.tRebar.present && _J.t.justified) && !cap.cageTSub)
       push("tb","Concrete Breakout (T)","§17.6.2",c.Tu_group/cap.tb.phiNcbg,"tabConc");
+    /* BC-5: the pier cage (circular pier) */
+    if(cap.cageT && !cap.cageT.none) push("cgT","Anchor Reinf. Tension (pier cage)","§17.5.2.1(a)",cap.cageT.dcr,"tabConc");
+    if(cap.cageV && !cap.cageV.na) push("cgV","Anchor Reinf. Shear (cage ties)","§17.5.2.1(b)",cap.cageV.dcr,"tabConc");
     /* SFB-1: side-face blowout is not replaced by anchor reinforcement */
     if(!cap.sfb.na) push("sfb","Side-Face Blowout","§17.6.4",sfbEdgeDemand(c,CC.g)/cap.sfb.phiNsb,"tabConc");
     push("stV","Steel Shear","§17.7.1",c.Vu_per/(cap.sv.phi*cap.sv.Vsa1*cap.sv.groutFac),"tabAnchor");
-    if(!(S.vRebar.present && _J.v.justified)) push("sbk","Concrete Breakout (V)","§17.7.2",(cap.sbkDem!==undefined?cap.sbkDem:c.Vres)/cap.sbk.phiVcbg,"tabConc");
+    if(!(S.vRebar.present && _J.v.justified) && !cap.cageVSub) push("sbk","Concrete Breakout (V)","§17.7.2",(cap.sbkDem!==undefined?cap.sbkDem:c.Vres)/cap.sbk.phiVcbg,"tabConc");
     push("pry","Pryout","§17.7.3",(cap.pryDem!==undefined?cap.pryDem:c.Vres)/cap.pry.phiVcpg,"tabConc");
     const it=interaction(cap.tDCR(c,cap.govTfor(c)),1,cap.vDCR(c,cap.govVfor(c)),1);
     push("int","Combined T–V Interaction","§17.8",it.dcr,"tabAnchor");
   });
-  ["stT","po","tb","sfb","stV","sbk","pry","int"].forEach(k=>{ if(modes[k]) checks.push(modes[k]); });
+  ["stT","po","tb","cgT","sfb","stV","sbk","cgV","pry","int"].forEach(k=>{ if(modes[k]) checks.push(modes[k]); });
   /* BP-T1 (2026-10-21): torqued anchors — ACI 318-19 Table 17.9.2a minimum spacing and edge distance (6dₐ) */
   installRows().forEach(r=>checks.push(Object.assign({combo:"\u2014",tab:"tabAnchor"},r)));
@@ -6463,10 +6636,12 @@ function dcrMatrix(){
     if(!cap.po.na) put("po","Pullout","§17.6.3", (c.Tmax_anchor!==undefined?c.Tmax_anchor:c.Tu_per)/cap.po.phiNpn);
     const _J=substitutionJustified(CC)||{t:{justified:false},v:{justified:false}};
-    if(!(S.tRebar.present && _J.t.justified))
+    if(!(S.tRebar.present && _J.t.justified) && !cap.cageTSub)
       put("tb","Breakout (T)","§17.6.2", c.Tu_group/cap.tb.phiNcbg);
+    if(cap.cageT && !cap.cageT.none) put("cgT","Cage (T)","§17.5.2.1(a)", cap.cageT.dcr);   /* BC-5 */
+    if(cap.cageV && !cap.cageV.na) put("cgV","Cage ties (V)","§17.5.2.1(b)", cap.cageV.dcr);
     /* SFB-1: side-face blowout is not replaced by anchor reinforcement */
     if(!cap.sfb.na) put("sfb","Side-face blowout","§17.6.4", sfbEdgeDemand(c,CC.g)/cap.sfb.phiNsb);
     put("stV","Steel shear","§17.7.1", c.Vu_per/(cap.sv.phi*cap.sv.Vsa1*cap.sv.groutFac));
-    if(!(S.vRebar.present && _J.v.justified)) put("sbk","Breakout (V)","§17.7.2", (cap.sbkDem!==undefined?cap.sbkDem:c.Vres)/cap.sbk.phiVcbg);
+    if(!(S.vRebar.present && _J.v.justified) && !cap.cageVSub) put("sbk","Breakout (V)","§17.7.2", (cap.sbkDem!==undefined?cap.sbkDem:c.Vres)/cap.sbk.phiVcbg);
     put("pry","Pryout","§17.7.3", (cap.pryDem!==undefined?cap.pryDem:c.Vres)/cap.pry.phiVcpg);
     const la=standoffLeverArm(c);
@@ -7495,6 +7670,20 @@ function buildConcTab(pg){
      is skipped only for a JUSTIFIED substitution; a provisional one keeps the
      full check on the page with a note explaining its status. */
-  const tJust = S.tRebar.present && rebarJustified("tension",CC).justified;
-  const vJust = S.vRebar.present && rebarJustified("shear",CC).justified;
+  const tJust = (S.tRebar.present && rebarJustified("tension",CC).justified) || !!cap.cageTSub;   /* BC-5: or the pier cage */
+  const vJust = (S.vRebar.present && rebarJustified("shear",CC).justified) || !!cap.cageVSub;
+  if(bpCageOn()) mkSection("coCage","Pier Cage as Anchor Reinforcement (§17.5.2.1)",body=>{   /* BC-5 */
+    const K=S.conc.cage;
+    body.appendChild(el("div",K.ackDetail?"note":"warnBox",K.ackDetail
+      ? "Detailing confirmed: where bars / ties are effective, the anchor reinforcement replaces the concrete breakout (§17.5.2.1); side-face blowout and pryout stay checked. Where at least one bar (tie leg) is effective the concrete checks are Condition A (φ = 0.75, Table 17.5.3)."
+      : "Detailing NOT yet confirmed (Pedestal input, pier cage): the cage is counted as supplementary reinforcement only — Condition A (φ = 0.75) on the concrete breakout and side-face blowout where it qualifies — and the concrete breakout stays checked. Confirm the detailing to use the cage instead of the concrete breakout."));
+    if(cap.cageT && !cap.cageT.none){ renderSteps(body,cap.cageT.steps);
+      dcrBox(body,cap.cageT.dcr,false,{load:cap.cageT.dem*forceFactor(),cap:cap.cageT.phiNr*forceFactor(),unit:forceUnit(),loadSym:"N_ua",capSym:"\u03c6N_r",
+        basis:"tension anchors of this combination; the larger of the group ratio and the per-anchor ratios"}); }
+    else body.appendChild(el("div","note","No anchor in tension in this combination."));
+    if(cap.cageV && !cap.cageV.na){ renderSteps(body,cap.cageV.steps);
+      dcrBox(body,cap.cageV.dcr,false,{load:cap.cageV.dem*forceFactor(),cap:cap.cageV.phiVr*forceFactor(),unit:forceUnit(),loadSym:"V_ua",capSym:"\u03c6V_r",
+        basis:"the critical row of the governing shear breakout case"}); }
+    else body.appendChild(el("div","note","No shear in this combination."));
+  },pg);
   if(!tJust){
     mkSection("coTB","3. Concrete Breakout — Tension",body=>{
@@ -7518,6 +7707,9 @@ function buildConcTab(pg){
   } else {
     mkSection("coTBna","3. Concrete Breakout — Tension",body=>{
-      body.appendChild(el("div","warnBox","Tension anchor reinforcement is present and the \u00a717.5.2.1.1 substitution is justified: concrete breakout in tension is replaced by the anchor-reinforcement steel check (see Tension Rebar tab)."));
+      body.appendChild(el("div","warnBox",cap.cageTSub? "The pier cage replaces the concrete breakout in tension (§17.5.2.1(a)): see “Pier Cage as Anchor Reinforcement” above." : "Tension anchor reinforcement is present and the \u00a717.5.2.1.1 substitution is justified: concrete breakout in tension is replaced by the anchor-reinforcement steel check (see Tension Rebar tab)."));
     },pg);
+    if(cap.cageTSub) mkSection("coSFB","4. Side-Face Blowout",body=>{ renderSteps(body,cap.sfb.steps);   /* BC-5: stays checked with the cage */
+      if(cap.sfb.na) body.appendChild(el("div","warnBox","Not applicable — see condition above."));
+      else dcrBox(body,cap.sfb.demand/cap.sfb.phiNsb,false,{load:cap.sfb.demand*forceFactor(),cap:cap.sfb.phiNsb*forceFactor(),unit:forceUnit(),loadSym:"N_ua,edge",capSym:"\u03c6N_sbg",basis:"edge-row anchors in tension at the circular edge (\u00a717.6.4.2)"}); },pg);
   }
   if(!vJust){
@@ -7533,5 +7725,5 @@ function buildConcTab(pg){
   } else {
     mkSection("coVBna","5. Concrete Breakout — Shear",body=>{
-      body.appendChild(el("div","warnBox",(S.vRebar.pieceType==="closedtie")?   /* RPT-1: ties are not hairpins */
+      body.appendChild(el("div","warnBox",cap.cageVSub? "The pier cage ties / spiral replace the concrete breakout in shear (§17.5.2.1(b)): see “Pier Cage as Anchor Reinforcement” above." : (S.vRebar.pieceType==="closedtie")?   /* RPT-1: ties are not hairpins */
         "Shear anchor reinforcement is present and the \u00a717.5.2.1(b) substitution is justified: concrete breakout in shear is replaced by the closed-tie steel check (see Shear Rebar tab)." :
         "Shear anchor reinforcement is present and the \u00a717.5.2.1.2 substitution is justified: concrete breakout in shear is replaced by the hairpin steel check (see Shear Rebar tab)."));
@@ -8475,5 +8667,7 @@ function drawPlan(body){
   /* pedestal (below plate — dashed outline, light fill); BC-2: circular pier as a circle */
   if(bpCircPier()){ const pc=circ(s,X(0),Y(0),(C.D/2)*sc,"#f2efe8","#8a8577",1.2); pc.setAttribute("stroke-dasharray","6 4");
-    txt(s,X(C.D/2*0.72)+4,Y(C.D/2*0.72)-4,"circular pier Ø"+fmt(C.D,2)+"\u2033","lblTxt","start",9,"#8a8577"); }
+    txt(s,X(C.D/2*0.72)+4,Y(C.D/2*0.72)-4,"circular pier Ø"+fmt(C.D,2)+"\u2033","lblTxt","start",9,"#8a8577");
+    if(bpCageOn()){ const G=bpCageGeom(); const tc=circ(s,X(0),Y(0),G.Rt*sc,"none","#2e7d32",1); tc.setAttribute("stroke-dasharray","3 3");   /* BC-5: pier cage */
+      G.bars.forEach(b=>circ(s,X(b.x),Y(b.y),Math.max(2,G.rbL.db/2*sc),"#2e7d32","#1b5e20",0.8)); } }
   else {
   rect(s,X(-C.Bx/2),Y(C.By/2),C.Bx*sc,C.By*sc,"#f2efe8","#8a8577",1.2,"6 4");
@@ -9879,4 +10073,7 @@ function drawBreakout(body,c){
     ext.circ.squares.forEach(q=>{ const r=document.createElementNS(SVGNS,"rect"); r.setAttribute("x",X(q[0])); r.setAttribute("y",Y(q[3])); r.setAttribute("width",(q[1]-q[0])*sc); r.setAttribute("height",(q[3]-q[2])*sc);
       r.setAttribute("fill","#f0c8c8"); r.setAttribute("stroke","none"); gg.appendChild(r); });
+    if(bpCageOn()){ const ct=bpCageTension(c||{perAnchor:[]}), G=bpCageGeom();   /* BC-5: cage bars, effective ones in green */
+      (ct.bars&&ct.bars.length? ct.bars : G.bars).forEach(b=>tip(circ(s,X(b.x+ext.circ.cx),Y(b.y+ext.circ.cy),Math.max(2.5,G.rbL.db/2*sc),b.eff?"#2e7d32":"#bdbdbd",b.eff?"#1b5e20":"#757575",0.8),
+        "Cage bar "+b.n+(b.eff===undefined? "" : (b.eff? " — effective anchor reinforcement (§17.5.2.1(a))" : " — not effective: "+b.why)))); }
     tip(circ(s,X(ext.circ.cx),Y(ext.circ.cy),ext.circ.R*sc,"none","#555",1.2),"A_Nc = "+fmt(ANc,1)+" in\u00b2 \u2014 the union of the anchors' 1.5h_ef squares clipped by the pier circle (exact).");
   } else
@@ -12095,5 +12292,15 @@ function validateInputs(){
       if(over) warns.push("The base plate extends beyond the pier circle (overhang).");
     }
-    if(S.tRebar.present || S.vRebar.present || (S.ped&&S.ped.present)) errs.push({block:true, code:"model", msg:"Anchor reinforcement and pedestal reinforcement are not available for a circular pier in this version (the layouts are rectangular). Turn them off: concrete breakout is then checked as plain concrete, Condition B."});
+    if(S.tRebar.present || S.vRebar.present || (S.ped&&S.ped.present)) errs.push({block:true, code:"model", msg:"The rectangular anchor / pedestal reinforcement inputs do not apply to a circular pier (the layouts are rectangular). Turn them off and enter the pier cage (Pedestal input) instead."});
+    if(bpCageOn()){ const G=bpCageGeom(), K=S.conc.cage;   /* BC-5 */
+      if(!(G.Rb>0)) errs.push({block:true, code:"geometry", msg:"Pier cage: the bars do not fit inside the pier (radius "+fmt(G.Rb,2)+"″)."});
+      else {
+        if(G.clear<G.rbL.db) warns.push("Pier cage: clear spacing of the longitudinal bars "+fmt(G.clear,2)+"″ < d_b (§25.2.3 / §25.4.2.3 conditions).");
+        if(K.cover<1.5) warns.push("Pier cage: clear cover "+fmt(K.cover,2)+"″ is below 1.5 in (§20.5.1.3); for a drilled shaft cast against earth 3 in is typical.");
+        const q=bpPierPts(anchorGeom().pts), dmin=Math.min(...q.map(p=>Math.abs(Math.hypot(p.x,p.y)-G.Rb)));
+        if(dmin<(S.anchor.dia+G.rbL.db)/2+1.0) warns.push("Pier cage: an anchor is within "+fmt(dmin,2)+"″ (radially) of the bar circle; check the clearance between the anchors and the cage.");
+      }
+      if(!(+K.pitch>0)) errs.push({block:true, code:"input", msg:"Pier cage: tie spacing / spiral pitch must be positive."});
+    }
     if(!window.SharedAnchorGeom) errs.push({block:true, code:"files", msg:"shared/anchor-geom.js is not loaded: keep the shared folder next to this file (needed for a circular pier)."});
   }
```

## 2026-11-01 — BC-6: the pier cage drawn in the 3-D view, the elevations and the DXF (display only; no result changes) (PR: claude/bp-cage-draw, PR #613: https://github.com/mlococo88/All-Structural/pull/613)

- **Where (anchor texts):** `bpCageTieDepths()` (new, before `function bpCageTension(combo){`: the depth of every tie / spiral turn, z₁ = max(tieTop, cover + d_b,t/2), then every pitch, to H − 3 in; used only by the drawings); `build3D()` `/* BC-6 (display only): the pier cage` (bars as rods from 3 in above the bottom to the bar top; ties as circles of radius R_t, a spiral as one helix; layer "Pedestal reinforcement"); `bpExportDxf()` plan: bar circles on BP-PED-BARS and the tie circle on BP-PED-TIES, section: the cage outline (bars at ±R_b, every tie / spiral turn) with a note in the export warnings; `drawElevation()` `/* BC-6 (display only): pier cage outline` (bars at ±R_b, tie lines, a label).
- **No calculation change.** `tests/bpad-circle.mjs` §1 now also compares two round-pier projects with the cage (supplementary only, and substituted) on the computed results (computeAll, comboCapacities, allChecks, validation): identical to origin/main; the 31 rectangular projects stay identical in every field including the report text. `tests/bpad-profis.mjs` PASS.
- **Check:** the H6 design exports 8 bar circles, 1 tie circle, 2 bar lines and 29 tie lines (H = 120 in: z = 3.25 + 4k ≤ 117 in → 29 ties).

## 2026-11-02 — OWN-1: optional Owner / Structure supported inputs and a CTDOT note on adhesive anchors for sign, signal and luminaire foundations (display only; no result changes) (PR: claude/bp-ctdot-adhesive, PR #626: https://github.com/mlococo88/All-Structural/pull/626)

- **Where (anchor texts):** `defaultState()` `proj:{name:"Untitled"` (two new fields `owner:""`, `supports:""`); new functions `bpOwner()`, `bpOwnerNoteHtml()`, `bpOwnerNote()` just before `function buildSummary(pg){`; `buildSummary()` first lines `/* OWN-1: the owner warning`; input section `mkSection("inAnchor","2. Anchors (cast-in headed)"` (two selects + the note, above "Diameter").
- **Saved data (CLAUDE.md §5):** new optional fields `S.proj.owner` (`""` | `"ctdot"`) and `S.proj.supports` (`""` | `"sign"` | `"other"`), default `""` = not stated. `mergeState()` already deep-merges `proj` with the defaults, so a project saved before OWN-1 loads with both `""`: no note, and the two rows are left out of the printed report while both are unset. No key or format changed.
- **What it shows:** Owner = CTDOT and the structure is a sign, traffic signal or luminaire structure (selected, or not stated and the anchor group was imported from the Light Pole and Sign Post tool, `S.bxSrc.anchorGroup`) → a warning box in section 2 and at the top of the Summary (printed with it; screen-only link "Open 2. Anchors"). CTDOT without that structure → a short note in section 2 (adhesive limits of the same article); a sign / luminaire structure without an owner → a short note suggesting the Owner field. Nothing else.
- **Governing provision (cited, not copied):** CTDOT Bridge & Roadway Structures Design Manual (2024), Vol. 2, §5.13.5.2CT (limitations on post-installed adhesive bonded anchors, including the prohibition, with three listed exceptions, for sign, traffic control and luminaire structures on foundations).
- **Decision recorded (§9):** the tool designs cast-in headed anchors only and has no "adhesive" anchor type, so the condition "anchor type is adhesive" can never be met in the tool. The warning is therefore shown whenever the owner and structure match, worded as "specify cast-in anchors; do not substitute post-installed adhesive anchors". If an adhesive anchor type is ever added, gate the warning on it as well.
- **No calculation change.** `tests/bpad-circle.mjs` §1: 33 rectangular projects identical to origin/main in computed results and report text (PASS); `tests/bpad-profis.mjs` PASS; `tests/check-syntax.mjs` pass. Browser: old state without the fields merges to `owner:""`, `supports:""`; with CTDOT + sign the warning appears in section 2, the Summary and the Report tab; LP-imported group with structure not stated → warning. Screenshots at 1280 and 390 px.
- **Check case:** default project → no note (unchanged). Set Owner = CTDOT, Structure supported = "Sign, signal or luminaire" → warning box "CTDOT: adhesive anchors not permitted for this structure." in 2. Anchors and on the Summary; all DCRs unchanged (default project max DCR 1.33 before and after).

## 2026-11-02 — PR: claude/phone-print-bpad — Tablet: the title fields no longer overrun the window (PHN; display only, no calculation change)

Engineer-approved overnight job (2026-11-02): phone layout at 390 / 768 px and report print polish, one PR per tool. Code site tagged `PHN`.

### PHN-1   [display only]
- **Problem:** between 601 and 899 px the title block `#projGrid` keeps its six columns of at least 120 px. Only the ≤600 px rule reduces them to two. At 768 px the last field ("Checked date") ended at 784 px, and the page scrolled 16 px sideways on every tab.
- **Where:** after `@media (max-width:600px){ #projGrid{grid-template-columns:repeat(2,minmax(0,1fr));} }`.
- **Added:**
```css
@media screen and (min-width:600.02px) and (max-width:899.98px){ #projGrid{grid-template-columns:repeat(3,minmax(0,1fr));} }
```
- Screen and 601–899 px only. Phone (≤600 px), desktop and print are unchanged.

### Checked, no change
- At 390 px no tab scrolls sideways; the existing 900 px layout stacks the panels.
- Report → Print report: 53 pages, with the running header and page numbers. Nothing extends past the text width.

### Smoke test
- `tests/smoke/phone-layout.mjs`: new key `bpad`. It fails on origin/main at 768 px (16 px) and passes on this branch.

### How verified (no computed result, saved key or hand-off changed)
- origin/main vs this branch, headless Chromium, file://, at 1280 px: the page text on load and on every tab, the whole-document `textContent` and localStorage after load are identical.
- Screenshots at 900 and 1280 px are pixel-identical (0 differing pixels).

## 2026-11-02 — LPAS: the `anchorGroup` import accepts square and rectangular HSS posts (round {D}, square {B}, rectangular {Bx, By}) on a circular or a square plate; clear refusals for what is still unsupported (hand-off import only; no calculation change; every existing project unchanged) (PR #666: https://github.com/mlococo88/All-Structural/pull/666)

### LPAS-R1. Post shapes in the anchorGroup receiver   [bug] [import only]
- **Reported (engineer, live site):** a sign with square HSS posts sent from Light Pole and Sign Post was refused: "Post 1: a circular plate needs base.pole {shape:"round", D}. Post 1: base.pole.shape "square" is not supported (round)."
- **Root cause:** `check()` in the anchorGroup receiver (block `/* ---- anchorGroup receiver`) accepted only `pole.shape === "round"`, although this tool's circular-plate check (`plateBendingLTS()`, BC-1) already handles a column that is not a round HSS (D_pole = the smaller of the column width and depth, with its warning) and the rectangular plate has its own check (`plateBending()`, AISC DG1). Light Pole designs square and rectangular HSS posts on its circular plate.
- **Where:** `check()`, anchor text `if(base.type==='doubleNut' && pl.shape==='circle' && !(pole.shape==='round'` (removed).
- **Before:**
  ```js
  if(base.type==='doubleNut' && pl.shape==='circle' && !(pole.shape==='round' && isNum(pole.D)&&pole.D>0)) E('a circular plate needs base.pole {shape:"round", D}.');
  if(pole.shape==='round' && isNum(pole.D)){ …round HSS or custom D × D… }
  else if(pole.shape) E('base.pole.shape "'+pole.shape+'" is not supported (round).');
  ```
- **After:** round `{D}` (as before); square `{B}` (a square payload sent before 2026-11-02 carries `D`: read as B); rectangular `{Bx, By}` (Bx along x, By along y). Square / rectangular: the listed rectangular HSS with b = Bx (along x) and d = By (along y) when one matches (e.g. Bx 6, By 8 → HSS8X6), else a custom Bx × By column with a warning. On a circular plate: a warning that the bending line uses D_pole = min(Bx, By), and, when By > Bx, that Light Pole uses the width along y. A rectangular (square) plate on a double-nut base: a warning that it is checked by this tool's rectangular-plate method (AISC DG1 with the stand-off), not Light Pole's bending line. Refused, each with "Send the anchors again from the current Light Pole and Sign Post tool, or edit the file: base.pole = {shape:"round", D} | {shape:"square", B} | {shape:"rect", Bx, By} (in).": a non-positive / missing dimension, a rectangular post with only D ("… from a Light Pole version before 2026-11-02"), any other shape ("not supported (round, square, rect)"), a circular plate without a pole.
- **Calculation (§4):** none changed. The column of a circular plate enters only `plateBendingLTS()` (D_pole = round OD, else min(b, d), unchanged since BC-1); a rectangular plate uses `plateBending()` unchanged. Check case (`tests/bpad-circle.mjs` H7): 6 × 1 in on BC 16, Ø22 × 1.5 in A36 plate, M_y = −600 kip·in → |T|max = 25.0 kip; square post 8 in: m = 4, b_eff = π·8/6 = 4.18879 in, M_u = 100 kip·in, t_req = √(400/(0.90·36·4.18879)) = 1.71678 in (tool 1.71677); rectangular 8 (x) × 6 (y): D_pole 6, m = 5, b_eff = π, t_req = √(500/(0.90·36·π)) = 2.21634 in (tool 2.21635).
- **How verified:** `node tests/bpad-circle.mjs`: PASS — §1 identity origin/main vs this branch on the 31 rectangular projects (computeAll, comboCapacities, allChecks, validation, report text) identical; H1–H6 unchanged; new H7 (above, plus square plate under a square / round post imported as a rectangular plate with no blocking message, and the three refusals). `node tests/bpad-profis.mjs` PASS; `node tests/anchor-parity.mjs` PASS; `tests/smoke/lightpole-anchor-handoff.mjs` ALL PASS (17 cases, see fixlog/Light Pole and Sign Post.md LPAS).
- **Open item (engineer):** a square plate under a pole on a double-nut base is checked here by AISC DG1 (this tool's rectangular-plate method), in Light Pole by the bending line at the pole face; should this tool use the bending line (`plateBendingLTS()`) for a square plate on a double-nut pole base? Not changed (it would route an existing method to a new case: needs your decision).

## 2026-11-02 — PR: [#670](https://github.com/mlococo88/All-Structural/pull/670) — PLIB: saved-project list (Open / Rename / Duplicate / Delete) and Undo / Redo   [display and storage only]
- **Before:** header: drop-down with Load / Save / Save As… / Delete (`bpad_projects_v1`, `{ name: S }`), Export / Import JSON, Compare,
  Backup All / Restore All. No rename, no duplicate, no undo.
- **Where:**
  - after `<script src="shared/anchor-geom.js"></script>`: `<script src="shared/projects.js"></script>` and `<script src="shared/projects-ui.js"></script>`.
  - `autosave()`, anchor `function autosave(){`: first statement `if(window.BPPL) BPPL.soon();   /* PLIB: one undo step per change (debounced) */`.
  - `init()`: last statement `bpPlibInit();   /* PLIB */`; new `function bpPlibInit()` right after the `DOMContentLoaded` line (anchor
    `/* PLIB (2026-11-02)`): history over `S` without `S.ui` (tabs, display units, collapse and print options are not steps);
    `set` = `S=mergeState(step with the current S.ui); buildProjHeader(); refreshAll();` (as Load does); `mapStore(localStorage, LS_PROJ)`;
    dialog `open` = the Load path for that name; a rename moves `bpad_lastproject_v1` and, when Project name equals the old name, sets it to
    the new one (Save uses Project name as the list name); a delete clears the pointer as Delete does; the drop-down is redrawn after every
    change. Buttons Undo, Redo, Saved projects… in `#hdrBtns` before Export JSON.
- **Saved data:** keys `bpad_projects_v1`, `bpad_autosave_v1`, `bpad_lastproject_v1` and their formats unchanged; no new key. Backup All /
  Restore All unchanged (they read and write the same list).
- **How verified:** `node tests/smoke/project-library.mjs --tool baseplate`: ALL PASS (`computeAll()` identical to origin/main on load,
  after an input change, reopened on main's storage and opened from the dialog; Undo / Redo / Ctrl+Z / Ctrl+Y exact; dialog byte-identical;
  quota; 390 px; no new console errors). `node tests/bpad-circle.mjs` (31 projects, origin/main vs branch): PASS.
  `node tests/check-syntax.mjs`: pass.
- **Formulas, factors, units, code references:** none changed (§4 does not apply).
- **Entered demands:** already entered directly (load combinations P, V_x, V_y, M_x, M_y, T, and the hand-offs). Nothing added.

## 2026-11-02 — BC-6: the §17.6.2.1.2 h_ef reduction by analogy for a round pier is NOT applied by default (engineer decision 2026-11-02); older saves keep it applied (migration) (PR: claude/bpad-roundpier-default, PR #673: https://github.com/mlococo88/All-Structural/pull/673)

### BC-6. Default of `conc.circHefReduce`   [§4: default that feeds a result] [saved data: migration]
- **Decision (engineer, 2026-11-02):** the option "Apply §17.6.2.1.2 h_ef reduction to the circle" (BC-2, 2026-11-01, default on) is off by default. Independent audit (Nov 2026), section C, item #4: the analogy raised φN_cbg by 52 % in the audit case; the provision's "three or more edges" trigger is applied to a circle only by analogy.
- **Governing provision:** ACI 318-19 §17.6.2.1.2 and R17.6.2.1.2 (reduced h_ef for anchors near three or more edges); §17.6.2.1 (A_Nc, A_Nco), §17.6.2.2.1 and §17.6.2.2.3 (N_b), §17.6.2.4 (ψ_ed,N). No equation changed: only which branch a new project takes.
- **1. Default.** `defaultState()`, anchor text `shape:"rect", D:36, circHefReduce:`. Before `circHefReduce:true`, after `circHefReduce:false` (comment extended).
- **2. Migration (saved data, CLAUDE.md §5).** `mergeState()`, after `if(oldHead) out.anchor.head=oldHead;`. Added:
  ```js
  const hefMig=c=>{ if(c && typeof c==="object" && c.circHefReduce===undefined){ c.circHefReduce=true; return c.shape==="circle"; } return false; };
  let hefMigCirc=false;
  if(st && st.conc && typeof st.conc==="object" && st.conc.circHefReduce===undefined){ out.conc.circHefReduce=true; hefMigCirc=out.conc.shape==="circle"; }
  if(Array.isArray(out.groups)) out.groups.forEach(g=>{ if(g && g.data && hefMig(g.data.conc)) hefMigCirc=true; });
  if(hefMigCirc) __bpHefMig=(out.proj&&out.proj.name)||"";
  ```
  plus `let __bpHefMig=null;` before `function mergeState`. A save without the field (every save before this change: the active design and each anchor group's data) gets `true` written explicitly, so it keeps its old results; a stored `true` or `false` is kept. Keys and format unchanged (the field already existed; it is only filled in).
- **3. Notice.** Pedestal input (`buildInputPanel`, after the "Apply §17.6.2.1.2 h_ef reduction to the circle" row): a warning box "This project was saved before 2026-11-02 … keeps the reduction applied … Untick the box above to use the new default", shown while the migrated project (by name) is open with a round pier and the box still ticked. The row's help text and the worked step's "accepted" line now read "engineer decision 2026-11-02: not applied by default".
- **4. Light Pole hand-off (`bridgeSuite.v1.anchorGroup`).** `dataFor()` in the anchorGroup receiver, anchor text `var d=bpGroupSnap(), wasCirc=`. Added `if(!wasCirc) d.conc.circHefReduce=false;`. Rule: the imported group takes the new default (not applied) unless the receiving design is already a round pier, whose stored choice is kept. A rectangular receiving design (a new project, or an older save migrated to `true` where the option is hidden and has no effect) does not count as a choice. Reason: the migration exists to keep old results, and a rectangular design had no round-pier result to keep.
- **5. Pier shape input.** A design switched from rectangular to circular takes the new default: `if(v==="circle" && S.conc.shape!=="circle") S.conc.circHefReduce=false;` in the "Pier shape" setter (same reason as 4; a round pier switched to rectangular and back also comes back unticked: the box is right below).
- **Check case (audit case C):** 4 × 1 in F1554 Gr 55 on BC 13 (θ0 0), Ø36 in pier, h_ef 18 in, f'c 4 ksi cracked, heavy hex, tension group (ψ_ec = ψ_c,N = ψ_cp,N = 1).
  - Before (applied): c_a,max = 18 − 6.5·cos45° = 13.404 in, s = 13 → h'_ef = max(13.404/1.5, 13/3) = 8.936 in; N_b = 24·√4000·8.936^1.5 = 40.546 kip; A_Nc = π·18² = 1017.88 in² (full disc), A_Nco = 9·8.936² = 718.65 in², ratio 1.4164; ψ_ed,N = 0.7 + 0.3·11.5/13.404 = 0.9574; N_cbg = 1.4164·0.9574·40.546 = 54.98 kip; φN_cbg = 0.70·54.98 = **38.49 kip**.
  - After (not applied): h_ef = 18; N_b = 16·√4000·18^(5/3) = 125.10 kip (§17.6.2.2.3; the 24-form gives 115.92); A_Nco = 2916, ratio 1017.88/2916 = 0.3491; ψ_ed,N = 0.7 + 0.3·11.5/27 = 0.8278; N_cbg = 0.3491·0.8278·125.10 = 36.15 kip; φN_cbg = **25.30 kip** (−34 %, more conservative). Pryout (k_cp 2) follows N_cbg. Shear breakout unchanged (ℓ_e = 8d_a = 8 in < h'_ef either way).
  - Comparison case C2 (H3: 4 at (±6, ±6), Ø36, h_ef 18): before 28.22, after 24.63 kip for a new project.
- **How verified:** `node tests/bpad-circle.mjs`: identity origin/main vs this branch on 33 projects — every result identical; only the two round-pier cage cases differ, and only in the "accepted" sentence (decision date / wording) after their `circHefReduce` was pinned to `true` (before pinning they differed exactly in h_ef / A_Nco / N_b of the default, as intended). H1–H7 unchanged; new H8: new-project default false; audit case C hand values above (tool 25.30405 / alternative 38.48681); an older save without the field keeps h'_ef 8.93587 and φN_cbg 38.487 (active design and groups migrated; a stored false kept); the input notice shows; stored false / true kept; hand-off into a new project → false, into a migrated rectangular save → false, into a round pier applying it → true; switching a migrated rectangular save to circular → false. The suite exits FAIL against origin/main only because of that sentence. `node tests/bpad-profis.mjs` PASS; `node tests/anchor-parity.mjs` PASS (38 cases); `node tests/engine/run.mjs anchor-geom` / `handoffs` / `lightpole` PASS; `tests/smoke/lightpole-anchor-handoff.mjs` ALL PASS; `node tests/check-syntax.mjs` passes.
- **Other copies:** none (the option exists only in this tool). ENGINEER_CHECKS.md Light Pole line updated ("off by default since 2026-11-02").

## 2026-11-02 — PR: claude/list-input-bpad, PR #707: https://github.com/mlococo88/All-Structural/pull/707 — Reinforcement: "Depths of the stacked pieces" is a table with one box per depth (LIST)   [display only]
- **Why:** engineer decision 2026-11-02: no comma-separated inputs (`shared/list-input.js`, `fixlog/shared-list-input.md`, #681).
- **Where (1):** script tags, anchor `<script src="shared/projects-ui.js"></script>`. **Added after it:** `<script src="shared/list-input.js"></script>`
- **Where (2):** `rebuildInputs()` (vertical rebar, group hairpins), anchor `fRow(body,"Depths of the stacked pieces (optional)"`.
  The hint "Top down, comma-separated (e.g. 3, 6.5, 10)" reads "Top down, one per row (e.g. 3, 6.5, 10)". **Added after the fRow:**
```js
       if(window.SharedListInput){ let was=dt.value;
         const lt=SharedListInput.bindInput(dt,{label:"Depths of the stacked pieces",rowSplit:/[,;\s]+/,events:["input"],
           columns:[{label:"Depth",min:0,lenient:true,width:"6em",placeholder:"auto"}]});
         lt.el.addEventListener("focusout",()=>setTimeout(()=>{ if(!lt.el.isConnected||lt.el.contains(document.activeElement))return;
           if(dt.value!==was){ was=dt.value; dt.dispatchEvent(new Event("change",{bubbles:true})); } },0)); }
```
- **Behaviour:** the text input stays, hidden, as `S.vRebar.vDepths`: a table edit writes the rows joined by ", " and fires its
  `input` (store + autosave, as typing); when the focus leaves the table its `change` fires (`refreshAll()`), as the old box did on
  blur. Blank table = automatic depths, as a blank box.
- **Load-combination paste box:** unchanged. "Import pasted rows" fills the load-combination table above it, which shows what
  was read and can be edited (the decision's table), as before.
- **Saved data:** `S.vRebar.vDepths` stays text; "3, 6.5, 10" is unchanged by the table; older "3 6.5 10" / "3;6.5;10" become
  "3, 6.5, 10" only when edited, and the reader `String(R.vDepths).split(/[,;\s]+/).map(parseFloat)…` reads the same depths
  (`tests/engine/list-input.test.mjs`).
- **Check case:** default project, vertical rebar present, group hairpins, 3 stacked: depths 3 ↵ 6.5 ↵ 10 → `vDepths` = "3, 6.5, 10";
  every output tab identical to typing "3, 6.5, 10" in the old box on origin/main.
- **How verified:** `node tests/smoke/list-input.mjs --part bpad`: origin/main vs this branch, default project and the case above:
  `S`, the stored autosave and the text of every output tab identical; 0 console errors; 390 px no sideways scroll; screenshots at
  1400 and 390 px looked at. `node tests/check-syntax.mjs` passes.
- **Formulas, factors, units, code references:** none (§4 does not apply).

## 2026-11-05 — PR: claude/github-sync-rollout (PR #811: https://github.com/mlococo88/All-Structural/pull/811) (GHS: saved projects copied to a private GitHub repository; storage only, no result change)
- **Engineer:** the same saved projects on every device (`docs/github-sync-setup.md`; shared code `shared/github-sync.js`, fix log `shared-github-sync.md`; pilot Spread Footing, PR #808).
- **Where:** after `<script src="shared/projects-ui.js"></script>`, new `<script src="shared/github-sync.js"></script>`; in the PLIB block, `SharedProjectsUI.libraryDialog({` gets a first property `cloud:{tool:'base-plate-anchor', …}` (anchor `GHS (2026-11-05): GitHub sync of this list`).
- **File on GitHub:** `projects/base-plate-anchor/<name>.json`: the export tags the state: `toFile` = `Object.assign({_bpad:'project',_bpadVersion:1}, item)`, indent 2. **Download (fromFile):** tag `_bpad:'project'`, or no tag with plate / anchor / conc (the Import JSON test); the tags are removed before storing; Open then goes through the dialog's existing `open`.
- **Saved data:** `bpad_projects_v1` and the autosave unchanged (key and format). With sync off nothing is written and no request is made.
- **How verified:** `node tests/smoke/project-library.mjs` for this tool (origin/main vs branch, sync off): ALL PASS. `node tests/smoke/github-sync-tools.mjs`: Save → file on GitHub; update with sha; a GitHub-only copy opened gives the same results as the saved project; 0 console errors.
- **Formulas, factors, units, code references:** none.

## 2026-11-05 — PR: claude/header-bpad (PR #813: https://github.com/mlococo88/All-Structural/pull/813) (BPHD: compact header; title block, project files, hand-offs and PROFIS / DXF buttons moved to a new Project input tab; display only, no result change)
- **Engineer:** clean up the top of the page: the title-block inputs and the project / hand-off buttons go into the Project input tab; the header keeps the title, a read-only project line and the global actions.
- **Where / before → after** (nodes moved, not copied: every id, `onclick`, handler and saved field is the same):
  - `#hdrBtns`: before projSelect, Load, Save, Save As…, Delete, (Undo, Redo, Saved projects…), Export JSON, Import JSON, Compare, Backup All, Restore All, Import PROFIS PDF, Export to Hilti PROFIS (.pe), Export DXF, Print / PDF Report; then `#projGrid` (6 fields), `#projMetaBtns` (Use / Share project info, Pull from Steel Beam, Pull from Light Pole, Import hand-off (JSON)) and `#restoreStatus`. After: `#hdrProj` "Project: <name> · <number>" (link), Undo, Redo, Saved projects…, Print / PDF Report. `#bpGroupBar` (anchor-group picker) stays in the header.
  - `#inputPanel` starts with `<div id="prjPane" data-secid="prjPane">`, four cards: "Title block" (`#projGrid`, 2 columns); "Saved projects and files" (projSelect, Load, Save, Save As…, Delete; Export / Import JSON, Backup All, Restore All, their file inputs; `#restoreStatus`; Compare); "Shared project info and hand-offs" (`#projMetaBtns`, grouped: Project info; Loads and anchor groups from other tools, with `#bxMrSrc` / `#bxAgSrc`); "Hilti PROFIS and DXF" (Import PROFIS PDF, Export to Hilti PROFIS (.pe), Export DXF). Each group has a one-line hint.
  - `buildInputPanel()`: `const PJ=document.getElementById("prjPane")` before `P.innerHTML=""`, re-appended first (survives every rebuild).
  - `BPAD_IN_TABS`: `['project','Project']` first; `BPAD_IN_SEC`: `prjPane:'project'`; the fallback tab (none remembered): `.find(k=>panes[k].childNodes.length)` → `.find(k=>k!=='project'&&panes[k].childNodes.length)` so a first open is still on Plate & Anchors (`bpad_inputTab_v1` unchanged).
  - `bpPlibInit()`: `ref=document.getElementById("btnExport")` → `ref=document.getElementById("btnPrint")` (Undo, Redo, Saved projects… before Print).
  - New `bpHdrProj()` (anchor `function bpHdrProj(){`): `S.proj.name · S.proj.num` or "(untitled: enter it in the Project tab)"; called at the end of `buildProjHeader()`, from `buildInputPanel()` and on `input` in `#projGrid`. `#hdrProj` click: `bpadSetInTab("project",true)`, focus Project name (below 900 px the card is scrolled into view first).
  - CSS (anchor `/* BPHD (2026-11-05)`): `#projMetaBtns` header rules replaced by `#hdrProj`, `#prjPane` and `#inputPanel #projGrid` rules; print hides `#hdrProj`.
  - `tests/bpad-profis.mjs`: opens the Project tab before clicking `#btnExportProfis` (a hidden tab's button cannot be clicked).
- **Decisions (pending engineer review):**
  - Export DXF, Export to Hilti PROFIS and Import PROFIS PDF are per-project file actions, so they moved to the Project tab with Export / Import JSON and Backup / Restore All. The header keeps Undo, Redo, Saved projects… and Print.
  - The restore notice ("Restored last session…" / "No saved work found…") moved with the saved-project buttons.
  - The anchor-group picker (`#bpGroupBar`) switches the design every tab shows, so it stays in the header.
  - First open stays on Plate & Anchors.
- **Governing provision:** none (layout only).
- **Check case / how verified** (headless Chromium, origin/main vs branch, title typed "Route 6 Bridge", "P-1234", "MJL", "2026-11-05", "ABC", "2026-11-06"):
  - `computeAll()`, every localStorage key, the Report model `bprModel()` (title block) and the DXF text `bpExportDxf().text`: identical; every typed value in the Report model (the DXF carries the project name, as before);
  - Share project info: `bridgeSuite.v1.projectMeta` identical; Use shared project info fills the fields; reload on the autosave identical;
  - header shows "Project: Route 6 Bridge · P-1234"; the link opens the Project tab with Project name focused;
  - `phone-layout --tool bpad`, `project-library --tool baseplate`, `bpad-profis`, `bpad-circle`, `lightpole-anchor-handoff`, `check-syntax`: pass; 0 console errors;
  - before / after screenshots at 1920 and 390 px looked at.
- **Saved data:** no change.

## 2026-11-05 — PR: claude/standard-save-bpad (PR #839: https://github.com/mlococo88/All-Structural/pull/839) (STDS) — the standard save: header chip + Save + Saved projects…, "Save and open" card first in the Project tab, Save as, Ctrl+S   [display / save controls only; no result change]
- **Why:** engineer decision 2026-11-05 (standard save roll-out after the Spread Footing pilot #837). Uses `SharedProjectsUI.projectBar`.
- **Header (`#hdrBtns`):** before: `Project: <name · number>` link · Undo · Redo · Saved projects… · Print / PDF Report. After: chip · Undo · Redo · **Save (Ctrl+S)** · Saved projects… · Print / PDF Report; `#hdrProj` kept with `hidden`.
- **Project tab:** "Saved projects and files" (after the title block) → **"Save and open"** (`#bpSaveCard`), first: status line; Save · Save as… · Saved projects… · New; Export JSON · Import JSON (same buttons / handlers); Backup All · Restore All · Compare (same buttons / handlers, extras row); one note line; `#restoreStatus` kept. Removed: the drop-down `#projSelect`, Load, Save, Save As…, Delete and their handlers in `wireHeader` (anchor `/* STDS (2026-11-05): Save / Save As… / Load / Delete`). `refreshProjSelect` returns when the drop-down is absent.
- **Code (`bpPlibInit`, anchor `/* STDS (2026-11-05): the standard save`):** `projectBar({ store: mapStore(localStorage,'bpad_projects_v1'), omit: ['ui'], current / setCurrent: bpad_lastproject_v1 (as Load / Save wrote it), save(n): S.proj.name = n when different (as Save As did), p[n] = copy of S, open: the old Load path, newProject: S = mergeState({}) (defaults), exportFile: the Export JSON text ({ _bpad:'project', _bpadVersion:1, ...S }), importFile: #fileImport, cloud: <unchanged GHS ctx.cloud> })`. Import clears the open name (`pb.setCurrent(null)`). `window.BPPL` gains `pb`.
- **Behaviour changes (asked for):** Save no longer asks "No saved project named … exists" and no alert "Created / Overwrote project"; Save to the open name never asks; a new duplicate name at Save as is blocked ("Replace it"); Delete only in Saved projects… (asks about GitHub); Open / New / Import ask first on unsaved changes; Ctrl+S / Ctrl+Shift+S. New "New" button (defaults; not in the tool before).
- **Saved data (§5):** `bpad_projects_v1`, `bpad_autosave_v1`, `bpad_lastproject_v1` unchanged in format; Backup All / Restore All format unchanged; GitHub file unchanged; no new key.
- **Formulas, factors, units, code references:** none (§4 does not apply).
- **How verified:** main vs branch after the same input change: results identical, localStorage keys identical (`bpad_autosave_v1` byte-identical), Export JSON text identical (5,643 chars), print report text `buildPrintReport` identical (114,198 chars), output panel text identical, no console errors beyond main. `project-library.mjs --tool baseplate` ALL PASS; `github-sync-tools.mjs --tool baseplate` ALL PASS; 390 px page 390 / 390, dialog 355 / 355; screenshots looked at.

## 2026-11-06 — BC-7: the §17.6.2.1.2 h_ef reduction by analogy for a round pier is APPLIED by default again (engineer decision 2026-11-06); a saved project keeps its stored choice (PR: claude/round-hef-default, PR #886: https://github.com/mlococo88/All-Structural/pull/886)

### BC-7. Default of `conc.circHefReduce`   [§4: default that feeds a result] [saved data: no format change]
- **Decision (engineer, 2026-11-06):** "change the h_ef for circular piers to use the reduced value". The option "Apply §17.6.2.1.2 h_ef reduction to the circle" (BC-2 default on; BC-6 / #673 default off) is ticked by default for new designs.
- **What the option does (unchanged):** `bpHefCirc()`: when the pier circle is within 1.5h_ef of the anchor group over ≥ 270° of directions, h′_ef = min(h_ef, max(c_a,max/1.5, s/3)) is used in the tension breakout equations only: N_b (§17.6.2.2.1 / §17.6.2.2.3), A_Nco = 9h′_ef², the 1.5h′_ef squares of A_Nc, ψ_ed,N (1.5h′_ef), ψ_ec,N (3h′_ef), and through N_cbg the pryout (§17.7.3). Not affected: steel, pullout, side-face blowout, shear breakout (ℓ_e = min(h_ef, 8d_a) with the actual h_ef), the anchor reinforcement / pier cage (actual h_ef, TR-H1), installation limits.
- **Which way it goes (sweep of 1,234 round-pier cases, D 24–72 in, 4/6/8 bolts, BC 0.3–0.7D, h_ef 12–36 in, centred and offset, scratch run):** pure uplift (every anchor in tension, A_Nc = the whole disc both ways): the reduction never lowers φN_cbg (ratio 1.00 to 3.71). Moment with only part of the group in tension: in 153 of 617 cases the reduction LOWERS φN_cbg (down to 0.59×), because the tension anchors' 1.5h′_ef squares no longer cover the disc and A_Nc shrinks faster than A_Nco. Pryout (all anchors) follows the uplift pattern. The worked step on the Concrete Embedment tab states, for the current design, which value is the less conservative (unchanged).
- **Governing provision:** ACI 318-19 §17.6.2.1.2 and R17.6.2.1.2 (applied to a circle by analogy); §17.6.2.1, §17.6.2.2.1, §17.6.2.2.3, §17.6.2.3, §17.6.2.4, §17.7.3. No equation changed: only which branch a new design takes.
- **1. Default.** `defaultState()`, anchor text `shape:"rect", D:36, circHefReduce:`. Before `circHefReduce:false`, after `circHefReduce:true` (comment extended with BC-7).
- **2. Saved data (CLAUDE.md §5).** No key or format change. Every save made 2026-11-02 … 2026-11-06 stores the field explicitly (`defaultState()` had it, `JSON.stringify(S)` writes it): `mergeState()` keeps it — a stored `false` stays `false`, a stored `true` stays `true`. A save without the field (made before 2026-11-02) is still set to `true` by the BC-6 migration in `mergeState()` (kept unchanged; it now writes the same value the default gives): it keeps the results it had when saved. So no migration is needed and none was added. The BC-6 input notice ("This project was saved before 2026-11-02 … Untick the box above to use the new default (not applied)") is removed: it pointed to "not applied" as the new default. Before (in `buildInputPanel`, after the option row):
  ```js
  if(__bpHefMig && __bpHefMig===((S.proj&&S.proj.name)||"") && S.conc.circHefReduce===true)
    body.appendChild(el("div","warnBox","This project was saved before 2026-11-02, when the reduction was applied by default. It keeps the reduction applied, as it was designed. Untick the box above to use the new default (not applied)."));
  ```
  After: removed. `__bpHefMig` is still set by `mergeState()` but no longer read (comment added there).
- **3. Light Pole hand-off (`bridgeSuite.v1.anchorGroup`).** `dataFor()`, anchor text `if(!wasCirc) d.conc.circHefReduce=`. Before `=false`, after `=true`. The payload carries no such choice. Rule (unchanged otherwise): an imported group takes the default (now applied) unless the receiving design is already a round pier, whose stored choice is kept (so re-pulling updated loads into a round pier where the user unticked the box does not silently re-tick it).
- **4. Pier shape input.** Setter anchor text `if(v==="circle" && S.conc.shape!=="circle") S.conc.circHefReduce=`. Before `=false`, after `=true`: a design switched from rectangular to circular takes the default (applied).
- **5. Wording.** Option help text: "By ticking this you accept that analogy." → "The box is ticked by default: with it ticked you accept that analogy; untick it to use the full h_ef." and "Engineer decision 2026-11-02: not applied by default (projects saved before that keep it applied)." → "Engineer decision 2026-11-06: applied by default (a saved project keeps the choice it was saved with)." Worked step (`tensionBreakoutGroup`, `hefCircStep`, "accepted" line, also in the report): "engineer decision 2026-11-02: not applied by default." → "engineer decision 2026-11-06: applied by default." User manual §4B.4: new note on the circular pier (the analogy, ticked by default, both values shown, which way it usually goes, saved projects keep their choice). The on-screen statement with both values and the "by analogy" wording are unchanged. ENGINEER_CHECKS.md Light Pole line updated.
- **Check case 1 (audit case C, pure uplift):** 4 × 1 in F1554 Gr 55 on BC 13 (θ0 0), Ø36 in pier, h_ef 18 in, f'c 4 ksi cracked, heavy hex, P = 20 kip uplift (all four anchors in tension, e′_N = 0, ψ_ec = ψ_c,N = ψ_cp,N = 1), c_a,min = 18 − 6.5 = 11.5 in (radial).
  - Before (new project, not applied): h_ef 18; A_Nc = π·18² = 1017.88 in² (full disc); A_Nco = 9·18² = 2916; ratio 0.3491; N_b = 16·√4000·18^(5/3) = 125.10 kip (§17.6.2.2.3); ψ_ed,N = 0.7 + 0.3·11.5/27 = 0.8278; N_cbg = 36.15; φN_cbg = 0.70·36.15 = **25.30 kip**; D/C 20/25.30 = **0.790**.
  - After (new project, applied): c(θ) < 27 in all round (360°) → applies; c_a,max = 18 − 6.5·cos45° = 13.404, s = 13 → h′_ef = max(13.404/1.5, 13/3) = 8.936 in; A_Nc = 1017.88 (full disc); A_Nco = 9·8.936² = 718.65; ratio 1.4164; N_b = 24·√4000·8.936^1.5 = 40.546 kip; ψ_ed,N = 0.7 + 0.3·11.5/13.404 = 0.9574; N_cbg = 54.98; φN_cbg = **38.49 kip**; D/C 20/38.49 = **0.520** (less conservative).
- **Check case 2 (same geometry, moment):** P = 5 kip compression, M_y = 480 kip·in, V_x = 3 kip, elastic: T = −5/4 + 480·6.5/(2·6.5²) = 35.673 kip on the single anchor at (6.5, 0) (the other three in compression or zero), e′_N = 0.
  - Before (not applied): the 1.5h_ef = 27 in square covers the disc → A_Nc = 1017.88, A_Nco 2916, N_b 125.10, ψ_ed,N 0.8278 → φN_cbg = **25.30 kip**, D/C 35.673/25.30 = **1.410**.
  - After (applied): h′_ef 8.936; A_Nc = ([6.5 ± 13.404] × [±13.404]) ∩ disc = 618.28 in² (numerical check 618.275); A_Nco 718.65, ratio 0.8603; N_b 40.546; ψ_ed,N 0.9574 → N_cbg = 0.8603·0.9574·40.546 = 33.40; φN_cbg = **23.38 kip**, D/C **1.526** (MORE conservative here). Pryout D/C 0.059 → 0.039.
- **Check case 3 (default project, Pier shape switched to circular):** D 36, 2 × 2 at (±6, ±6), h_ef 12, governing tension combination 0.9D+1.0W (two anchors in tension, ΣT 5.328 kip). Before: h_ef 12, A_Nc 906.37, A_Nco 1296, N_b 63.648 (16-form), ψ_ed,N 0.8586, ψ_ec,N 0.8730 → φN_cbg 23.354, D/C 0.2281. After: h′_ef = max(12/1.5, 16.971/3) = 8.0; A_Nc 720.87, A_Nco 576, N_b 34.346, ψ_ed,N 0.9379, ψ_ec,N 0.8209 → φN_cbg 23.164, D/C 0.2300. Pryout D/C 0.2689 → 0.2027; interaction 1.9926 → 1.9937.
- **How verified:** `node tests/bpad-circle.mjs` PASS: identity origin/main vs this branch on 40 projects (all rectangular cases, the two round-pier cage cases, and new round-pier saved-data cases — audit case C uplift and moment with the field stored `false`, stored `true` and absent — plus a rectangular save without the field): every computed result and report text identical, with the worked step's decision sentence normalised (it names the decision date). H8 updated for BC-7: new default true, audit case C 38.487 / alternative 25.304, older save without the field 38.487 (migration as before), stored false / true kept, input notice gone, hand-off into a new project / a pre-BC-6 rectangular save / a rectangular save storing false → true, into a round pier applying it → true, into a round pier not applying it → false; a rectangular save storing false switched to circular → true. `node tests/anchor-parity.mjs` PASS (38 cases; round piers now show the reduced breakout, listed not failures); `node tests/bpad-profis.mjs` PASS; `node tests/smoke/project-library.mjs --tool baseplate` ALL PASS; `node tests/smoke/standard-save.mjs` ALL PASS; `tests/smoke/lightpole-anchor-handoff.mjs` ALL PASS; `node tests/engine/run.mjs anchor-geom` / `handoffs` / `lightpole` PASS; `node tests/check-syntax.mjs` passes. Console errors 0.
- **Other copies:** none (the option exists only in this tool).
- **Open items:** (a) saves made 2026-11-02 … 2026-11-06 with a round pier store `false`, most likely only because it was the default then; they keep it (CLAUDE.md §5). The engineer may want those re-ticked by hand. (b) With moment, where only part of the group is in tension, the reduction can lower φN_cbg (case 2); the engineer may want to confirm "applied" is still intended there or prefer "the less conservative of the two" / "the more conservative of the two".
## 2026-11-06 — PR: claude/hdrs-bpad (PR #887: https://github.com/mlococo88/All-Structural/pull/887) (HDRS) — header: Save and Saved projects… removed (in the "Save and open" card only); the chip opens the Project tab   [display only; no result change]
- **Why:** engineer 2026-11-06: every app's header as in Spread Footing (#884): no Save (Ctrl+S) and Saved projects… buttons in the header; they stay in the "Save and open" card. The header keeps the project chip (click = the Project tab), Undo, Redo, the app's other global actions and Print. Ctrl+S and Ctrl+Shift+S work from anywhere. No "Recent projects" start strip (Spread Footing only).
- **Where:** the `SharedProjectsUI.projectBar({...})` call, right after the line `header:host, chipBefore:bu, headerBefore:ref, card:$("bpSaveCard"),` (a comment `/* HDRS (2026-11-06, …) */` and one line).
  Before: nothing. After:
  `headerSave:false, chipClick:()=>{ const a=document.getElementById("hdrProj"); if(a) a.click(); }, chipHint:"the Project tab (Save and open)",`
  Uses the projectBar options of `shared/projects-ui.js` (HDRS, #884; `fixlog/shared-projects.md`): `headerSave:false` (the chip only in the header), `chipClick`, `chipHint` (the chip tooltip's "Click: …").
- **Header before:** chip · Undo · Redo · Save · Saved projects… · Print / PDF Report; chip click = Saved projects… dialog. **After:** chip · Undo · Redo · Print / PDF Report; chip click = the Project input tab (the "Save and open" card on screen), through the click handler of the hidden header link `#hdrProj` (reused). The card's buttons are unchanged.
- **Problem:** none (layout request). **Governing provision:** none (§4 does not apply).
- **Check case:** default project, another tab open: click the chip → the Project tab, the "Save and open" card on screen, no dialog; Ctrl+S on another tab (nothing saved yet) → Save as dialog; Ctrl+Shift+S → Save as dialog.
- **How verified:** main vs branch on the default project: every localStorage key (0), page text (20227 chars), Export JSON (5641 chars identical) and the printed report text (print media, 102246 chars) identical (clock times normalised); 0 console errors; chip click → card on screen, no dialog; Ctrl+S / Ctrl+Shift+S → Save as; header at 1280 / 1400 / 1920 / 390 px (390: no sideways scroll), screenshots looked at. `node tests/check-syntax.mjs "BasePlateAnchorDesigner.html"`; `node tests/smoke/project-library.mjs --tool baseplate`; `node tests/smoke/github-sync-tools.mjs --tool baseplate`; `node tests/smoke/home-projects.mjs --tool baseplate`; `node tests/smoke/phone-layout.mjs --tool bpad`: pass. node tests/bpad-profis.mjs (main vs branch results on the default and every VALIDATION_CASES project, PROFIS export): PASS.
- **Saved data:** no key or format changed (§5).
- **Other copies:** none. **Open items:** none.

## 2026-11-06 — BC-8: circular pier h_ef — third choice "Lesser of reduced / not reduced", the new default (engineer decision 2026-11-06, after BC-7); saved choices kept (PR: claude/round-hef-lesser, PR #906: https://github.com/mlococo88/All-Structural/pull/906)

### BC-8. `conc.circHefReduce` = "lesser" | true | false   [§4: default that feeds a result] [saved data: same field, one new value]
- **Decision (engineer, 2026-11-06, after the BC-7 report):** the default for circular piers is "use the lesser capacity": work the tension breakout with and without the §17.6.2.1.2 h_ef reduction (by analogy) and use the smaller φN_cbg, with the pryout that follows from the same choice. Implemented as a third choice of the existing option.
- **Governing provision:** ACI 318-19 §17.6.2.1.2 / R17.6.2.1.2 (by analogy for a circle), §17.6.2.1, §17.6.2.2.1, §17.6.2.2.3, §17.6.2.3, §17.6.2.4, §17.7.3 (pryout, k_cp·N_cpg). No equation changed.
- **Saved data (CLAUDE.md §5).** Same field, no key change: `conc.circHefReduce` now takes the string `"lesser"` besides the booleans (JSON stores a string as easily; one field keeps one source of truth, and every saved boolean keeps its meaning). `true` → Reduced, `false` → Not reduced, `"lesser"` → Lesser (new default). A save without the field (before 2026-11-02) is still set to `true` by the BC-6 migration in `mergeState()` (unchanged): Reduced, its saved results unchanged. A saved true / false is kept. Note: an older copy of this tool opening a save made with "lesser" reads it as reduced (it tests `!== false`); the value is kept in the file.
- **1. Default.** `defaultState()`, anchor `shape:"rect", D:36, circHefReduce:` — before `true`, after `"lesser"`.
- **2. Mode helper and pick.** New, before `function bpHefCirc(hef){`:
  ```js
  let __bpHefPick=null;
  function bpHefMode(){ const v=S.conc.circHefReduce; return v==="lesser"? "lesser" : (v===false? "full" : "reduced"); }
  ```
  In `bpHefCirc()`: before `const opt=(S.conc.circHefReduce!==false); const applies=geomApplies && (__bpHefForce===null? opt : __bpHefForce);` after
  ```js
  const mode=bpHefMode(), opt=(mode!=="full");
  const choose=(__bpHefForce!==null)? __bpHefForce : (mode==="lesser"? (__bpHefPick!==null? __bpHefPick : true) : opt);
  const applies=geomApplies && choose;
  ```
  and `mode` added to the returned object.
- **3. Lesser.** `tensionBreakoutGroup()`, at the top (anchor `function tensionBreakoutGroup(nT, ca_min, eccX, eccY, tensPts, condA){`): when the pier is circular, the mode is "lesser" and the analogy applies geometrically, the function works itself forced reduced and forced full (same tension anchors, eccentricity, condition A/B), sets `__bpHefPick = (φN_cbg,reduced < φN_cbg,full)` (a tie keeps the full h_ef) and returns the normal result under that pick, so the other value is still worked as `alt` and shown.
- **4. Pryout.** `pryout(nV, tb)` builds N_cpg from the same `tb` (A_Nc,all / A_Nco, ψ_ed,N,all, N_b), so the pryout of a combination uses the h_ef the tension breakout of that combination picked (stated in the worked step and the pryout "alternative" line). It is not separately minimised.
- **5. Drawing.** `drawBreakout(body,c)`: with "lesser", h_ef is the one `comboCapacities(CC,c).tb` picked (anchor `/* BC-8 (2026-11-06): circular pier, "lesser"`).
- **6. Worked step.** Title "(lesser of the two: REDUCED h'_ef governs / full h_ef governs)"; new line φN_cbg = min(with, without); new var "governs" (which h_ef and that pryout uses it); "accepted" sentence ends "engineer decision 2026-11-06: the default is the lesser of the two." The Reduced / Not reduced choices print as before.
- **7. Input.** The checkbox "Apply §17.6.2.1.2 h_ef reduction to the circle" becomes the select "h_ef for a circular pier": Lesser of reduced / not reduced (default) | Reduced (§17.6.2.1.2 by analogy) | Not reduced. Help text updated. Pier-shape setter rect→circle and the anchorGroup hand-off into a non-round design set `"lesser"`; a receiving round pier keeps its stored choice (rule accepted by the engineer). Manual §4B.4 note updated (adds that the reduction can lower φN_cbg under moment). ENGINEER_CHECKS.md line updated.
- **Check cases (before = BC-7 default Reduced, after = Lesser):**
  1. Audit case C, uplift 20 kip (4 × 1 in Gr 55, BC 13, Ø36, h_ef 18, f'c 4): reduced h′_ef 8.936, A_Nc 1017.88, A_Nco 718.65, N_b 40.546, ψ_ed,N 0.9574 → 38.49 kip; full h_ef 18, A_Nco 2916, N_b 125.10, ψ_ed,N 0.8278 → 25.30 kip. Before 38.49 (D/C 0.520) → after min = **25.30 kip, full h_ef governs** (D/C 0.790).
  2. Same, moment (P 5 compression, M_y 480, V 3; one anchor, T 35.673): reduced A_Nc 618.28 → 23.38 kip; full → 25.30. Before 23.38 → after **23.38, reduced governs** (D/C 1.526 both).
  3. Default project switched to a round pier (D 36, 2 × 2 at ±6, h_ef 12), governing 0.9D+1.0W: reduced h′_ef 8.0, A_Nc 720.87, A_Nco 576, N_b 34.346, ψ_ed,N 0.9379, ψ_ec,N 0.8209 → 23.164; full 23.354. Before 23.164 → after **23.164, reduced governs** (D/C 0.2300 both); Summary D/Cs unchanged.
- **How verified:** `node tests/bpad-circle.mjs` PASS: identity origin/main (BC-7) vs this branch on 40 projects (rectangular, cage cases, round-pier saves stored true / false / without the field, rectangular save without the field) — identical results and report text (decision sentence and the new internal `hefEff.mode` normalised); H8 for BC-8 (default "lesser"; audit case 25.304 with 38.487 shown; older save 38.487; stored kept; hand-off new / migrated rect. / rect. storing false → "lesser", round pier true / false kept; rect.→circle → "lesser"); new H9: in all 1,234 sweep cases φN_cbg(lesser) = min(reduced, full) (reduced governs 155, full 1079) and the pryout equals that of the same branch in 1,234/1,234; cases 2 and 3 hand values; TeX typesets. `anchor-parity.mjs` PASS (38), `bpad-profis.mjs` PASS, `project-library --tool baseplate` ALL PASS, `standard-save` ALL PASS, `lightpole-anchor-handoff` ALL PASS, engine `anchor-geom` / `handoffs` / `lightpole` PASS, `check-syntax` passes, console errors 0.
- **Other copies:** none.
- **Open items:** pryout follows the tension-breakout pick of the same combination (as decided), so with "lesser" it is not itself the lesser of the two pryout values (in the uplift audit case pryout uses the full h_ef).

## 2026-11-06 — BC-9: circular pier, "Lesser": pryout takes its own minimum of reduced / not reduced (engineer decision 2026-11-06, after BC-8) (PR: claude/round-hef-pryout, PR #909: https://github.com/mlococo88/All-Structural/pull/909)

### BC-9. Pryout with `conc.circHefReduce === "lesser"`   [§4: calculation choice] [saved data: none]
- **Decision (engineer, 2026-11-06):** with "Lesser", pryout also takes its own minimum: V_cpg with N_cpg from the reduced and from the not-reduced breakout, the smaller φV_cpg used, independently of the h_ef that governs the tension breakout. "Reduced" / "Not reduced" unchanged.
- **Governing provision:** ACI 318-19 §17.7.3 (Eq. 17.7.3.1b, V_cpg = k_cp·N_cpg), §17.6.2 (N_cpg from the group breakout), §17.6.2.1.2 / R17.6.2.1.2 by analogy for a circle. No equation changed.
- **Where:** `comboCapacities()`, anchor `const pry = pryout(nV, tb);`. Before:
  ```js
  const pry = pryout(nV, tb);
  ```
  After:
  ```js
  let pry = pryout(nV, tb);
  if(tb.alt && tb.hefEff && tb.hefEff.mode==="lesser"){
    let tbO=null; __bpHefForce=!tb.hefEff.applies;
    try{ tbO=tensionBreakoutGroup(nT, ca_minT, combo.eccN_x, combo.eccN_y, tensPts, condAT); } finally{ __bpHefForce=null; }
    const pryO=pryout(nV, tbO), useO=(pryO.phiVcpg < pry.phiVcpg);
    ... rd.lesser={reducedPhi, fullPhi, reducedHef, fullHef, governsReduced, tensionReduced, otherPhi};
    rd.steps = rd.steps.concat([ step "Pryout — lesser of the two h_ef" ]);  pry=rd;
  }
  ```
  A tie keeps the tension breakout's h_ef. The new last pryout step shows φV_cpg = min(φV_cpg(h′_ef), φV_cpg(h_ef)), which governs, and whether the tension breakout picked the same or the other h_ef. The tension step's "governs" note and the pryout "alternative" note now say pryout takes its own minimum. Option help text and manual §4B.4 updated; ENGINEER_CHECKS.md line updated.
- **Check cases (before = BC-8: pryout followed the tension pick; after = own minimum).** k_cp = 2, φ = 0.70, all anchors' cone (ψ_ec = 1).
  1. Audit case C, uplift 20 kip (4 × 1 in Gr 55, BC 13, Ø36, h_ef 18, f'c 4): full h_ef: A_Nc,all 1017.88 / 2916 = 0.3491, ψ_ed 0.8278, N_b 125.10 → N_cpg 36.15, φV_cpg = 0.70·2·36.15 = 50.61 kip; reduced h′ 8.936: 1.4164·0.9574·40.546 = 54.98 → 76.97 kip. Tension picks full; pryout min = 50.61 (full). **No change** (pryout demand 0).
  2. Same, moment (P 5 compression, M_y 480, V_x 3): tension picks reduced (23.38 kip). Before pryout 76.97 kip (reduced) → after **50.61 kip (full h_ef governs; tension and pryout pick different h_ef)**; pryout D/C 3/76.97 = 0.039 → 3/50.61 = **0.059**.
  3. Default project switched to a round pier (D 36, 2 × 2 at ±6, h_ef 12), pryout governing combination 1.2D+1.0W (demand 16.155 kip): full h_ef 12: A_Nc,all 1017.88/1296 = 0.7854, ψ_ed 0.7 + 0.3·9.515/18 = 0.8586, N_b 63.648 → N_cpg 42.92 → φV_cpg 60.09; reduced h′ 8: 1017.88/576 = 1.7671, ψ_ed 0.9379, N_b 34.346 → 56.92 → 79.69. Tension picks reduced. Before 79.69 (D/C 0.2027) → after **60.09, full governs (D/C 0.2689)**.
  4. Largest pryout D/C change in the sweep: D 24, 4 bolts, BC 14.4, h_ef 24, moment (P 5 compression, M_y 600, V 2): tension picks reduced (h′ 4.8); pryout 42.66 kip (reduced) → 18.27 kip (full), D/C 0.047 → 0.109. Pryout differs from BC-8 in 153 of 1,234 sweep cases (all more conservative: the minimum can only lower it).
- **How verified:** `node tests/bpad-circle.mjs` PASS: identity origin/main (BC-8) vs this branch on 40 projects (rectangular, cage cases, round-pier saves stored true / false / absent): identical; H9: φN_cbg(lesser) = min in 1,234/1,234 and **pryout φV_cpg(lesser) = min(reduced, full) in 1,234/1,234** (differs from the tension pick's branch in 153); cases 1–3 pryout values above; TeX typesets. `anchor-parity.mjs` PASS (38), `bpad-profis.mjs` PASS, `project-library --tool baseplate` ALL PASS, `standard-save` ALL PASS, `lightpole-anchor-handoff` ALL PASS, engine `anchor-geom` / `handoffs` / `lightpole` PASS, `check-syntax` passes, console errors 0.
- **Other copies:** none.

## 2026-11-06 — BPDW: Drawings tab (DXF sheets, preview, print) (PR: claude/bp-drawings, PR #917: https://github.com/mlococo88/All-Structural/pull/917)

### BPDW. A "Drawings" output tab, as Spread Footing / Light Pole / Section Property / Bridge Geometry / Concrete Beam Capacity   [display only] [saved data: one new per-browser key]
- **Request (engineer, 2026-11-06):** "the baseplate and anchor bolt app could use the same DXF output and sheet preview like other recent apps".
- **What:** a new output tab **Drawings** after Detail Sheet: four B-size sheets (17 × 11 in) at a standard plot scale, border 0.25 in inside the paper edge (`SharedDxf.sheetBorder`) and the title block of the other tools (no owner cell; Project, Project No., Calculated by, Date, Checked by, Checked date from the Project tab; Anchor group; Drawn by; Sheet n of N), one DXF R12 file (`SharedDxf.drawing` → `toDXF`, validated by `SharedDxf.validate` before the download), the preview from the same entities (`SharedDxf.sheetSVG`, `SharedDxf.viewer`: wheel zoom about the cursor, drag pan, pinch, double-click fit, + / − / Fit), **Print sheet / Print all sheets** (`SharedDxf.printSheets`, one 11 × 17 landscape page per sheet at its plot scale) with `SharedDxf.PRINT_NOTE`, a sheet index with "Worked in" links.
  1. **BASE PLATE PLAN** — pedestal (rect) or pier (circle), plate (rect / circle), column (W I-shape, HSS rectangle, round HSS circle, custom rectangle; `colShape`), anchors (rod, heavy hex nut, washer, plate hole hidden), bolt circle (centre line) with "n ANCHORS EQ. SP. ON BC DIA." and the angle of anchor 1, reinforcement in plan (pedestal bars and ties, pier cage, tension bars, shear legs: the same data as the Export DXF), centre lines, section cuts A-A (y = plate centre, looking +y) and B-B (x = plate centre, looking −x), x / y axes; dimensions: c_a to the concrete edges and the anchor spacing (top, right), plate edge distances and spacing (bottom, left), plate B / N or diameter, pedestal Bx / By or pier diameter, radial c_a,min of a circular pier; the anchor coordinate table (from the plate centre, and the pedestal centre when the plate is offset); the c_a override note when overrides are active.
  2. **SECTIONS A-A AND B-B** — every anchor and bar projected: pedestal, grout pad (1:1 taper when `grout.taper === "1to1"`), stand-off gap, plate, column stub with a break line (W: web hidden in A-A, flanges in B-B), anchors with nuts / washers / leveling nut / embedded head, pedestal bars and ties, pier cage, tension bars, shear legs; dimensions H, h_ef, t_p, t_g, e_b, pedestal, plate and anchor spacing.
  3. **ANCHOR DETAIL AND SCHEDULES** — one anchor at a larger scale (thread lines at the true pitch where they are at least 0.025 paper in apart), dimensions t_p / t_g / e_b, h_ef, projection above concrete, rod length L; callouts; schedules: anchor rod (qty, dia. and UNC, ASTM grade, F_y / F_u, embedded end, h_ef, L rounded up to 1/4 in, projection, torqued / untorqued), base plate (size, grade, F_y, holes, bearing), reinforcement (`bpRebarSchedule`, as the Detail Sheet).
  4. **GENERAL NOTES AND DESIGN LOADS** (NTS) — code basis (ACI 318-19 Ch. 17 and 22.8, 10.7.6.1.6 when the pedestal is reinforced; AISC DG1 2nd Ed. or the LRFDLTS bending line for a circular plate; AISC 360-16 J3.10, E3 with a stand-off), materials (f'c, cracked / uncracked, anchor grade, nuts / washers, plate grade, grout, rebar grade), installation (torqued, stand-off type, holes, weld note), the factored combinations (first 14, the governing one marked) and the check summary (`allChecks`: D/C, PASS / FAIL, governing combination).
- **Where:** new block after `bpPrintSheet()` (anchor `/* BPHW (2026-11-06, display only)`): `bpHw()`, `bpHwStack()`, `bpdwIn()`, `BPDW_SC`, `BPDW`, `bpdwBuild()`, `buildDrawingsTab()`. `TABS()`: `t.push(["tabDrawings","Drawings"]);` after Detail Sheet. `buildOutput()`: `case "tabDrawings": buildDrawingsTab(pg); break;`. CSS `.bpdwBar`, `.bpdwHead`, `.bpdwBox`, `.bpdwScroll`, `.bpdwIdx` after `.bpSheet`. Head: `<script src="shared/dxf.js"></script>` after `shared/list-input.js`.
- **The Report is unchanged:** the Drawings tab is left out wherever the Report and its contents list walk `TABS()` (anchors `const chips=TABS().filter(([id])=>!(id==="tabVisual"||id==="tabReport"||id==="tabDetail"||id==="tabDrawings"))`, `if(id==="tabVisual"||id==="tabReport"||id==="tabDrawings") return;`, `id!=="tabDrawings" &&` in `nOther`, `if(id==="tabVisual"||id==="tabDrawings") return; /* skip live 3D in print`). The page's `beforeprint` handler (anchor `/* BPDW: the Drawings tab prints its sheets`) returns while `SharedDxf.printSheets` prints (`body.sdx-printing`), so it does not build the Report or set its letter @page then; Ctrl+P prints the Report as before.
- **Hardware sizes (drawing only; no check uses them; `bpHw`):** heavy hex nuts by the ASME B18.2.2 heavy hex nut proportions (across flats 1.5 d + 1/8 in; thickness d − 1/64, − 1/32 or − 3/64 in by size); heads of headed bolts by the ASME B18.2.1 proportions (hex / square 1.5 d, heavy 1.5 d + 1/8 in; height about 5/8 d heavy hex, 2/3 d otherwise); headed studs by typical AWS D1.1 Type B head sizes; top washer: the minimum plate washer of AISC DG1 Table 2.3 (AISC Manual Table 14-2) when the hole is the DG1 oversized hole (plate `holeDia` 0 or at least the DG1 hole), else a round hardened washer (OD about 2 d, 5/32 in, ASTM F436 nominal); embedded plate washer: the model's `washer_od` with the DG1 Table 2.3 thickness, and a heavy hex nut under it; thread pitch 1/n (UNC, `LIB.anchorDias`), minor diameter about d − 1.299/n. Sizes are entered from the dimension rules, not copied table text. Leveling nut under the plate with any stand-off (open, clamped or grouted), top nut + washer on the plate, projection 3 thread pitches (min 1/4 in) above the nut, top thread to 1 d below the leveling nut or the plate underside.
- **Decisions (pending engineer review):**
  1. A new tab **Drawings**; the GFX-D **Detail Sheet** (letter page) and the Project tab's **Export DXF** (DX-1 plan and section for drafting) and the PROFIS import / export are unchanged (the new Download DXF does not supersede the old export: different content and purpose).
  2. Anchor groups (BC-3): the sheets show the **active group** (the group picker); its name in the title block's Anchor group cell. Other groups: switch the picker.
  3. Sections are projected through the plate centre (A-A along x looking +y, B-B along y looking −x), every anchor and bar projected; the on-screen section cuts (GFX-G, `S.ui.secCut`) are not used on the sheets.
  4. The breakout surfaces (analysis graphics) are not drawn on the sheets.
  5. The model has no column-to-plate weld and no rod length / projection inputs: the plan and notes say the weld is not designed in this tool (by the EOR); the rod length L and projection are drawn from the nominal hardware (h_ef + grout / gap + plate + washer + nut + 3 threads), the schedule rounds L up to 1/4 in, both marked nominal for the detailer to confirm.
  6. Plot scales from the architectural list (full size to 1/8" = 1'-0", with 4" and 2" = 1'-0" added): each sheet takes the largest that fits its drawing area; the notes sheet is NTS.
  7. Hardware sizes as listed above (ASME / AISC DG1 rules, see Open items).
- **Saved data:** the chosen sheet per browser in `bpad_dwgSheet_v1` (tool-prefixed; not in the project, the autosave, the export or the project list). Opening the tab stores `S.ui.tab = "tabDrawings"` as for any tab; main opens such a save on Input & Schematics (unknown tab → default, existing `buildTabs` rule).
- **Check case (default project):** plan at 1 1/2" = 1'-0": pedestal 30 × 30 in → 3.75 × 3.75 paper in (measured on the printed PDF: 270 × 270 pt, `tests/smoke/dxf-print-sheets.mjs --tool bp`); c_a 9 / 12 / 9 in = 30 in; plate chain 3 / 12 / 3 = B 18 in; anchors (±6, ±6); 1 in rod: heavy hex nut 1 5/8 in across flats × 63/64 in, plate washer 3 in sq. × 3/8 in, hole 1 13/16 in (DG1); sections H 36, h_ef 12, t_p 1 1/2, t_g 1 in; L = 12 + 1 + 1.5 + 0.375 + 0.984 + 0.375 = 16.23 in → schedule 16 1/4 in; projection above concrete 4.23 in.
- **How verified:** `node tests/check-syntax.mjs` (all); `node tests/smoke/dxf-print-sheets.mjs --tool bp` (new entry): one 1224 × 792 pt page, border at 18 pt, pedestal 270 × 270 pt to scale, 4 pages for Print all, print box removed, Ctrl+P still prints the Report (letter pages, no sheet), 0 console errors; main vs branch results identical (`tests/bpad-circle.mjs`, `tests/anchor-parity.mjs`, `tests/bpad-profis.mjs`, `tests/smoke/project-library.mjs --tool baseplate`, `tests/smoke/standard-save.mjs`); 390 px: no sideways scroll on the Drawings tab; the four sheets looked at for the default project and a round pier / round plate / bolt circle / round HSS / open stand-off / embedded plate washer / pier cage case.
- **Other copies:** none (the sheet frame and title block follow SPDW / CBDW; each tool keeps its own builder).
- **Open items:** (1) the hardware dimension rules were entered without a licensed ASME B18.2.1 / B18.2.2 or AISC Manual Table 14-2 copy in `/home/user/structural_references` (the DG1 Table 2.3 washer sizes entered from the published table values, not read from a copy here): engineer to spot-check one size against the printed tables. (2) A DXF round trip in AutoCAD (engineer check, as the other tools' sheets).

## 2026-11-06 — BPAL: realistic anchor rods in the on-screen drawings and the 3-D view (PR: claude/bp-anchor-look, PR #918: https://github.com/mlococo88/All-Structural/pull/918)

### BPAL. Anchor rods drawn to scale with their hardware   [display only] [saved data: none]
- **Request (engineer, 2026-11-06):** "The existing graphics show the anchor bolts but they look a little goofy. Can we make them a little more realistic looking." The on-screen 2-D plan and elevation views and the 3-D view get the look the Drawings sheets already use (BPDW, #917).
- **What:** the rods are drawn to scale from the model, with the hardware of `bpHw()` / `bpHwStack()` (added with BPDW: heavy hex nuts by the ASME B18.2.2 heavy hex nut proportions, heads of headed bolts by the ASME B18.2.1 proportions, headed studs by typical AWS D1.1 Type B head sizes, top plate washers by the AISC DG1 Table 2.3 / Manual Table 14-2 minimum size and thickness when the hole is the DG1 oversized hole, else a round hardened washer about 2 d OD × 5/32 in (ASTM F436 nominal); the embedded plate washer by the model's `washer_od` with the DG1 thickness and a heavy hex nut; thread pitch 1/n UNC from `LIB.anchorDias`. See the BPDW entry for the rules; no table text is copied):
  - **elevations** (`bpAnchorElevSvg`): a rod of the true diameter with thread lines over the threaded lengths (true pitch when it is at least 2.5 px apart, else every 2.5 px), heavy hex nut seen across the corners (face lines at ±C/4) on a plate or round washer, a leveling nut under the plate with any stand-off (open, clamped or grouted; was: open stand-off only, with a fixed 12 × 3.5 px bar), the projection 3 pitches (min 1/4 in) above the top nut, and the embedded end of the model's head type (hex / heavy hex / square head, headed stud, plate washer + nut, plain rod). Was: a line of width max(2.2, 0.5 d·sc) px, a 14 px bar head and a 10 px bar nut.
  - **plans** (`bpAnchorPlanSvg`): the plate hole (dashed), the washer, the hex nut (flats parallel to x), the rod and its thread root (3/4 circle). Was: a white circle of radius max(4, d/2·sc) px (input plan) or max(5, min(11, 0.6 d·sc)) px with the number inside (Detail Sheet plan, hairpin plan); the number is now written beside the washer.
  - **3-D** (anchor layer): the rod from its end to above the top nut, the threaded lengths banded at the pitch (one shared 4 × 16 px canvas texture repeated length/pitch times), heavy hex nuts as hexagonal prisms, plate washers as boxes (round ones as discs), the leveling nut, the embedded head of the model's type. Was: one 16-sided cylinder from the head to the plate top and a hexagon 1.7 d across, 0.6 in thick.
- **Where:** helpers after `bpdwIn()` (anchor `/* BPAL (2026-11-06, engineer: "the anchor bolts look a little goofy`): `BPAL` (colours), `bpGrp`, `bpPoly`, `bpAnchorPlanSvg`, `bpAnchorElevSvg`. Call sites:
  - `drawPlan()`: before `const ar=Math.max(4,A.dia/2*sc);\n  g.pts.forEach(p=>{ circ(s,XP(p.x),YP(p.y),ar,"#fff","#000"); });` → after `g.pts.forEach(p=>bpAnchorPlanSvg(s,XP(p.x),YP(p.y),sc));` (`ar` kept, unused elsewhere); the bolt-circle numbers sit clear of the washer (`bpHw().top.W/2*sc` in place of `A.dia/2*sc`).
  - `drawElevation()`: the `coords.sort((a,b)=>a-b).forEach(cval=>{ ... shank ... head ... nut atop plate ... G1: leveling nut ... });` block → `coords.sort((a,b)=>a-b).forEach(cval=>bpAnchorElevSvg(s,XP(cval),z=>baseY-z*sc,sc));`.
  - `drawSheetPlan()` (Detail Sheet): `circ(...ar...)` + centred number → `bpAnchorPlanSvg` + number at `(XP+aw+2, YP-aw-1)`, `aw = max(5, washer/2·sc)`.
  - `drawSheetElev()`: `hs.forEach(h=>{ line(... shank ...); line(... head ...); });` → `hs.forEach(h=>bpAnchorElevSvg(s,X(h),Z,sc));`.
  - `drawHairpinPlan()`: as `drawSheetPlan`.
  - `drawRebar()` `drawAnchorAt`: `r1`/`r2` lines → `bpAnchorElevSvg(s,X(axp),z=>Yv(z),sc,{embedOnly:true})` (the concrete top down; faint = the group's opacity).
  - `drawShearFace()`: both anchor loops → `bpAnchorElevSvg(s,T(t),Z,sc,{embedOnly:true})` (beyond the cut: opacity 0.25 on the group).
  - 3-D (`buildVisualTab` scene, anchor `/* anchors (plate coords → shifted by plate offset) */`): the per-anchor cylinder + hexagon → the BPAL block.
- **Unchanged:** the analysis plans that colour the anchors by their tension state (breakout plan, anchor force map, numbered anchor plan) keep their markers (Decision 1). No check, value or text changes; the Report's figures show the new anchors (its text is identical).
- **Decisions (pending engineer review):** (1) anchors keep their state-coloured markers in the analysis plans (breakout / force / numbered anchor plans), where colour encodes tension; the schematic plans and every elevation get the hardware; (2) a leveling nut under the plate with every stand-off type, including the grouted stand-off; (3) the thread lines are spaced at the true pitch only when at least 2.5 px apart on screen; (4) no hooked (J / L) anchors: the model's head types have none, so none is drawn.
- **Check case (default project, 1 in F1554 rod, heavy hex head, h_ef 12, grout 1, plate 1 1/2):** nut 1 5/8 in across flats (1.876 in across corners) × 63/64 in; plate washer 3 in sq. × 3/8 in; hole 1 13/16 in; projection 3/8 in above the nut; rod top 36 + 1 + 1.5 + 0.375 + 0.984 + 0.375 = 40.23 in from the pedestal bottom; head 0.625 in deep under z = 24 in. Measured on the input elevation (sc = 5.591 px/in): rod 5.591 px (1 in), nut 10.492 px (ratio to the rod 1.876 = across corners / d), plate washer 16.774 px (ratio 3.000).
- **How verified:** before / after screenshots (device scale 2) of the input plan and elevations, the Detail Sheet, the 3-D view, the Tension and Shear Rebar sections (default project; clamped stand-off with an embedded plate washer and reinforcement); `node tests/check-syntax.mjs`; `tests/bpad-circle.mjs` identity on 40 projects: computed results, capacities, checks, validation and Report text identical; the Report viewer model (`bprModel`) differs on 32 projects only inside the figures' SVG markup (checked with every `<svg>…</svg>` blanked: 0 other differences), which is this change (the script reports FAIL for it); `tests/anchor-parity.mjs`, `tests/bpad-profis.mjs`, `tests/smoke/project-library.mjs --tool baseplate`, `tests/smoke/dxf-print-sheets.mjs --tool bp`, `tests/smoke/phone-layout.mjs --tool bpad` pass; main vs branch: `allChecks`, `computeAll`, Report text, Export JSON and every localStorage key identical on three projects; 0 console errors.
- **Other copies:** none.
- **Open items:** as BPDW (the hardware rules to spot-check against the printed ASME / AISC tables).

## 2026-11-06 — BPHT: anchor HOLE TYPE selector (oversized DG1 / standard J3.3 / custom); the top washer follows it (PR: claude/bp-holetype, PR #919: https://github.com/mlococo88/All-Structural/pull/919)

### BPHT. Hole type of the base-plate anchor holes   [result change only when "Standard" (or a custom diameter) is picked; saved projects unchanged] [saved data: one optional field `plate.holeType`]
- **Request (engineer, 2026-11-06):** a hole-type selector for the base plate anchor holes: oversized anchor-rod hole (AISC DG1 Table 2.3 / Manual Table 14-2, default), standard hole (AISC 360-16 Table J3.3), custom diameter (the existing input). The hole used by the tearout / bearing check and the drawn top washer follow it.
- **What:**
  1. Input tab, "1. Plate & Column Geometry": the row **Anchor hole diameter d_h** (`numInput(()=>S.plate.holeDia||0, …)`, hint "0 = AISC DG1 Table 2.3 oversized hole …") → a select **Anchor hole type** (`BP_HOLE_TYPES`) with a hint giving d_h for the rod and its source; the **Anchor hole dia. d_h** input shows only for "Custom diameter" (choosing Custom with d_h 0 fills in the current hole). Standard: the hint says the rods must be set to a tight tolerance, DG1 recommends the oversized holes and AISC 360-16 J3.2(a) permits them (paraphrased).
  2. New helpers after `anchorHoleDG1()` (anchor `/* BPHT (2026-11-06, engineer): HOLE TYPE`): `anchorHoleStdJ33(d)` (d + 1/16 in below 1 in, d + 1/8 in from 1 in), `anchorHoleOvsJ33(d)` (Table J3.3 oversize column, used only for the washer rule), `bpHoleTypeOf(P)`, `bpHole(P,d)` → `{type, sel, dh, dg, std, exact, src}`, `bpHoleTypeFix(dst,src)`.
  3. Every use of d_h goes through `bpHole` (all found with `grep holeDia`): `plateTearout()` (the check and its `d_h` description), `bpExportDxf()` (Project tab DXF, layer BP-HOLE), `bpHw()` (on-screen plan / elevations / Detail Sheet / 3-D / Drawings sheets: hole circle, washer, schedule, callouts, notes).
- **Before / after (code):**
  - `plateTearout`: before `const hs=anchorHoleDG1(sp.d);\n  const dh=(P.holeDia>0)? P.holeDia : hs.dh;` → after `const hs=bpHole(P,sp.d);\n  const dh=hs.dh;`; `d_h` description: before `(P.holeDia>0)?"hole diameter (user input)":("hole diameter, AISC DG1 …` → after `(hs.type==="custom")?"hole diameter (user input)":(hs.type==="std")?"hole diameter, AISC 360-16 Table J3.3 standard hole":("hole diameter, AISC DG1 …`.
  - `bpExportDxf`: before `const hs=anchorHoleDG1(anchorSpec(A.dia).d), dh=(P.holeDia>0)? P.holeDia : hs.dh;` → after `const hs=bpHole(P,anchorSpec(A.dia).d), dh=hs.dh;`.
  - `bpHw`: before `const wr=near(BPHW_WASH), dgHole=anchorHoleDG1(d).dh, dh=(P.holeDia>0)? P.holeDia : dgHole;\n  const plateW=dh>=dgHole-1e-6;` and the round washer `{kind:"round",W:2*d,t:0.15625,…}` → after `const ho=bpHole(P,d), wr=near(BPHW_WASH), dgHole=ho.dg, dh=ho.dh;\n  const plateW=(ho.type==="dg1") || (ho.type==="custom" && dh>anchorHoleOvsJ33(d)+1e-6);` and the round washer `{kind:"round",W:f4OD,t:(d<=1.5+1e-9? 0.15625 : 0.21875),…}` with `f4OD` from the new `BPHW_F436` (ASTM F436 nominal OD by size; over 2 in, 2 d − 1/2 in); `hole:ho` added to the returned object.
  - Drawings sheet 3 (base plate schedule, HOLES): before `(Pl.holeDia>0?'':' (DG1 TABLE 2.3)')` → after `(hw.hole.type==='std'?' STD. (AISC 360-16 TABLE J3.3)':hw.hole.type==='custom'?'':' (DG1 TABLE 2.3)')`; sheet 3 note: before `'PLATE WASHER: AISC DG1 TABLE 2.3 MINIMUM SIZE AND THICKNESS.'` (also printed with a round washer) → after `(hw.top.kind==='plate'? <same> : 'WASHER: ROUND HARDENED, ASTM F436, <OD> OD.')`; sheet 4 general note 6: `'HARDENED (ASTM F436)'` → `'ROUND HARDENED (ASTM F436)'`; note 11: before `(Pl.holeDia>0?'(AS ENTERED)':'(AISC DG1 TABLE 2.3)')` → after `(hw.hole.type==='std'?'(STANDARD, AISC 360-16 TABLE J3.3)':hw.hole.type==='custom'?'(AS ENTERED)':'(AISC DG1 TABLE 2.3)')`.
  - Snapshots (compare dialog): `checksForState()` and the snapshot **Load** button copy plate fields onto the live `S.plate` with `Object.assign`; after the copy `bpHoleTypeFix(S.plate, <snapshot>.plate)` removes a live `holeType` the snapshot does not have, so an older snapshot keeps its own hole.
  - User Manual 4A.6: one paragraph on the hole type and the washer (Manual appendix only).
- **Top washer rule (drawing only; no check uses it):** oversized (DG1) → plate washer, DG1 Table 2.3 minimum size and thickness (as before); standard → round hardened ASTM F436 washer, nominal OD for the rod size, drawn 5/32 in thick up to 1 1/2 in and 7/32 in above (inside the F436 thickness ranges); custom → the round F436 washer while d_h is not larger than the AISC 360-16 Table J3.3 **oversized** hole for that diameter (the largest round bolt hole that table gives for the size, over which a hardened round washer is the usual bolting practice), otherwise the DG1 plate washer. Was: plate washer when holeDia was 0 or ≥ the DG1 hole, else a round washer 2 d OD × 5/32 in. Changes for existing saves (display only): a custom hole between the J3.3 oversized hole and the DG1 hole now draws the plate washer (was round); the F436 OD replaces 2 d (same for 1 in; e.g. 3/4 in: 1.47 in, was 1.5 in); the sheet-3 note no longer says "plate washer" under a round washer (it did on main).
- **Slotted holes:** not offered. Anchor-rod holes in base plates are round (DG1 Table 2.3 lists round holes only), and AISC 360-16 J3.10 needs the slot direction relative to the force for a long slot (J3-6e/f) while l_c depends on it; the tool has no slot orientation, so adding them would need a new input and a direction-dependent l_c. Engineer to say if they are wanted.
- **Saved data (§5):** `plate.holeType` ("dg1" | "std" | "custom") is stored only when the user picks a type; it is **not** in `defaultState()`. A plate without it (every save before BPHT, every anchor group's data, every compare snapshot and every new project) is read by `bpHoleTypeOf` as holeDia 0 → "dg1", holeDia > 0 → "custom" with that diameter — exactly what holeDia meant before — so no stored migration is needed and the saved / exported JSON of an existing project is unchanged. New projects: oversized (unchanged behaviour). Opened in an older copy of the tool, a project saved with "std" reads as its holeDia (0 → DG1), i.e. falls back to the old behaviour.
- **PROFIS (.pe) export / import:** unchanged. The export never used the plate hole: `<HoleSize>` is the fastener catalogue's calculated hole (`holeSizeMM`, d + 1/16 in, from the engineer's PROFIS files); the template's hole-related fields (`SlottedHoles` nil, `HoleType` Dry = drilling condition of post-installed anchors, `HoleCondition`, `FilledHoleType` None = Hilti filling set) are not a base-plate hole type, so nothing is mapped. The import reads no hole field.
- **Governing provisions:** AISC 360-16 Table J3.3 (nominal hole dimensions; standard column) and J3.2(a) (larger holes permitted for anchor rods in column bases); AISC 360-16 J3.10 Eq. J3-6a / J3-6c (unchanged; apply to standard and oversized holes alike); AISC Design Guide 1, 2nd Ed., Table 2.3 (AISC Manual 15th Ed. Table 14-2) for the oversized holes and plate washers; ASTM F436 (round hardened washers, drawing only). No text copied; values entered from the table rules.
- **Hole sizes (in):** rod d | J3.3 standard (checked against the AISC 360-16 PDF in /home/user/structural_references) | J3.3 oversize | DG1 (as in `DG1_HOLE`, unchanged) | F436 OD drawn
  1/2 | 9/16 | 5/8 | 1 1/16 (interp.) | 1 1/16 · 5/8 | 11/16 | 13/16 | 1 3/16 (interp.) | 1 5/16 · 3/4 | 13/16 | 15/16 | 1 5/16 | 1.47 · 7/8 | 15/16 | 1 1/16 | 1 9/16 | 1 3/4 · 1 | 1 1/8 | 1 1/4 | 1 13/16 | 2 · 1 1/8 | 1 1/4 | 1 7/16 | 1 15/16 (interp.) | 2 1/4 · 1 1/4 | 1 3/8 | 1 9/16 | 2 1/16 | 2 1/2 · 1 3/8 | 1 1/2 | 1 11/16 | 2 3/16 (interp.) | 2 3/4 · 1 1/2 | 1 5/8 | 1 13/16 | 2 5/16 | 3 · 1 3/4 | 1 7/8 | 2 1/16 | 2 3/4 | 3 3/8 · 2 | 2 1/8 | 2 5/16 | 3 1/4 | 3 3/4 · 2 1/4 | 2 3/8 | 2 9/16 | 3 1/2 (interp.) | 4 · 2 1/2 | 2 5/8 | 2 13/16 | 3 3/4 | 4 1/2.
- **Check case (default project: 1 in F1554 Gr. 36 rods, A36 plate F_u = 58 ksi, t = 1.5 in, plate edge distances e_x = e_y = 3 in, governing combination 1.2D+1.0W, V_u = 8.078 kip per anchor):**
  - Oversized (default, = main): d_h = 1 13/16 = 1.8125 in; l_c = 3 − 1.8125/2 = 2.094 in; 1.2 l_c t F_u = 1.2 × 2.094 × 1.5 × 58 = 218.59 kip; 2.4 d t F_u = 2.4 × 1 × 1.5 × 58 = 208.80 kip; φR_n = 0.75 × 208.80 = 156.60 kip (bearing governs); D/C = 8.078 / 156.60 = 0.052.
  - Standard: d_h = 1 1/8 = 1.125 in; l_c = 3 − 0.5625 = 2.4375 in; tearout 1.2 × 2.4375 × 1.5 × 58 = 254.48 kip; bearing 208.80 kip; φR_n = 156.60 kip; D/C = 0.052 (unchanged: bearing governs).
  - Tearout-governing variant (default with e_x = e_y = 1.5 in): oversized l_c = 1.5 − 0.906 = 0.594 in, tearout 61.99 kip, φR_n = 46.49 kip, D/C = 0.174; standard l_c = 1.5 − 0.5625 = 0.9375 in, tearout 97.88 kip, φR_n = 73.41 kip, D/C = 0.110 (less conservative, as the smaller hole leaves more edge material).
- **How verified:** `node tests/check-syntax.mjs` (all); `tests/bpad-circle.mjs`, `tests/bpad-profis.mjs`, `tests/anchor-parity.mjs` PASS (main vs branch identical on their 40+ projects); `tests/smoke/project-library.mjs --tool baseplate`, `tests/smoke/standard-save.mjs`, `tests/smoke/dxf-print-sheets.mjs --tool bp`, `tests/smoke/phone-layout.mjs --tool bpad --w 390`; main vs branch on seeded saves without the field (holeDia 0; holeDia 1.5 with e = 1.75 in; holeDia 2.25 with a second anchor group at holeDia 0, switched both ways; a compare snapshot with holeDia 1.5 re-run through `checksForState`): `computeAll`, `allChecks`, every combination's `plateTearout`, Report text, the Export JSON text and every localStorage key after load identical; screenshots of the oversized default pixel-identical to main (input plan and elevations, Detail Sheet, 3-D, the four sheets); standard / custom 1.25 / custom 1.5 looked at (round F436 washer 2 in OD in plan, elevation and anchor detail; schedule "4 x 1 1/8" DIA. STD. (AISC 360-16 TABLE J3.3)"; note 11; note 6); 0 console errors.
- **Other copies:** none.
- **Open items:** (1) the washer rule for a custom hole (round F436 up to the J3.3 oversized size, plate washer above) is a drawing convention chosen here: engineer to confirm or give another limit; (2) ASTM F436 ODs entered from the standard's dimension table without a copy in /home/user/structural_references (spot-check one size); the DG1 Table 2.3 values are the existing `DG1_HOLE` / `BPHW_WASH` rows (no DG1 copy here either); (3) slotted holes left out (see above); (4) the shear distribution choice ("Front row only" for oversized holes, §4.9) is not tied to the hole type: unchanged, engineer's choice.

## 2026-11-07 — BPH1: concrete breakout in shear, inclined shear checked for each component (PR: claude/bp-h1-shear-edges, PR #962: https://github.com/mlococo88/All-Structural/pull/962)

### BPH1. Inclined shear: every edge that receives a shear component is checked   [calculation change, more conservative; saved data: none]
- **Problem (review H1, 2026-11-07):** with both V_x and V_y, `shearBreakout()` checked only the edge the resultant points at most directly plus the edges exactly parallel to V. An edge that takes the other component was never checked, so adding a component could LOWER the breakout ratio (1.932 for V_y = 8 alone, 0.905 for V_x = 10 and V_y = 8 together). Unconservative.
- **Governing provision:** ACI 318-19 §17.7.2.1(c) (shear parallel to an edge: perpendicular check with ψ_ed,V = 1.0, twice V_cb / V_cbg permitted), §17.7.2.1(d) (anchors at a corner: each edge, the lesser governs) and R17.7.2.1 (anchors near a corner with components normal to each edge: check each component independently). Read in /home/user/structural_references/ACI-318-19-2019.pdf, printed pp. 262–263 (PDF pp. 264–265).
- **Where:** `comboCapacities()`, new block after the torsion sweep (anchor `/* BPH1 (2026-11-07): INCLINED SHEAR`); returns `sbkComp`. Display: `profisResultsTable()` concrete edge row (anchor `/* BPH1: a governing component check's demand */`) and the per-anchor group table (anchor `grows.push(["Concrete breakout (shear)"` … `/* BPH1 */`) use the governing component's demand. User Manual: new 4C.3.6.
- **Before:** `let sbkUse=sbk, sbkDem, pryDem;` then only the torsion sweep could replace `sbkUse`; the resultant check (`shearBreakout(nV, ca1v, C.H, shearDir, …)`) was the only breakout check of a combination without torsion.
- **After:** for a rectangular pedestal, no torsion, |V_x| > 1e-9 and |V_y| > 1e-9: `shearCases({Vx:V_x,Vy:0,Vres:|V_x|}, condAV)` and `shearCases({Vx:0,Vy:V_y,Vres:|V_y|}, condAV)` (full Fig. R17.7.2.1b Case 1 / 2 / 3 logic toward the edge that component pushes toward, and the §17.7.2.1(c) parallel check of that component on the two side edges inside `shearBreakout`). Ratio of each = |V_component| / φV_cbg of its governing case (the same demand basis as the resultant check, which uses V_res). If the larger component ratio exceeds the resultant ratio, `sbkUse` = that component's breakout and `sbkDem` = |V_component|. A step "Inclined shear — each edge for its own component" (all three ratios) is put first in the Breakout (V) steps either way.
- **Decisions (pending engineer review):**
  1. The resultant check is kept as a third candidate (conservative). Without it, a few inclined cases would read lower than before on the dominant edge.
  2. Perpendicular and parallel components on the same edge are not combined by an interaction (PROFIS uses (V⊥/φV⊥)² + (V∥/φV∥)² ≤ 1, not verified here; ACI 318-19 states no such rule). Each is checked alone, as R17.7.2.1 describes.
  3. Circular pier (tangent-edge model, BC-2) and torsion (BC-3 sweep, which already includes 0°, 90°, 180° and 270°) are unchanged.
- **Check case (review H1):** default project, pedestal B_x = 72, B_y = 30, plate offset y = +6 (edge distances +x 30, −x 30, +y 3, −y 15), P = −20.
  - V_y = 8 alone: 1.932 before and after. Hand: front row (2 anchors) c_a1 = 3, c_a2 = 30 ≥ 4.5; A_Vc = min((12 + 4.5 + 4.5) × 4.5 = 94.5, 2 × 40.5) = 81, A_Vco = 4.5 × 3² = 40.5; V_b = min(7(8/1)^0.2·√1·√4000·3^1.5 = 3.487, 9√4000·3^1.5 = 2.958) = 2.958 kip; φV_cbg = 0.70 × 2.0 × 2.958 = 4.141 kip; 8 / 4.141 = 1.932.
  - V_x = 10 alone: 1.208 before and after (Case 3 toward +x; the +y parallel check governs: 2 × 4.141 = 8.282 kip; 10 / 8.282 = 1.208).
  - V_x = 10 and V_y = 8: **before 0.905** (resultant 12.81 kip on +x, c_a1 limited by §17.7.2.1.2, φV_cbg = 14.152 kip) → **after 1.932** (V_y alone governs, +y edge, φV_cbg = 4.141 kip). Interaction 0.905 → 2.997. Now ≥ the worst single component.
  - PROFIS msa3a (V_x = V_y = 2 kip): φV_cbg **18,057 lb → 9,109 lb** (+y edge, c_a1 = 6, A_Vc = 270 in², ψ_ed,V = 0.933); PROFIS 7,962 lb (tool +14.4%, was +127%). Breakout (V) ratio 0.157 → 0.220.
- **How verified:** `node tests/check-syntax.mjs`; `node tests/bpad-circle.mjs` (40 projects, main vs branch): every DCR identical except msa3a Breakout (V) 0.157 → 0.220; the default, C3 (45° shear) variants and the other inclined-shear projects change only by the added step text; `node tests/bpad-profis.mjs`: only msa3a's breakout values differ (and the added step on the default, struct2v1/v2, torqued); `node tests/anchor-parity.mjs` PASS; `tests/smoke/project-library.mjs --tool baseplate`, `tests/smoke/standard-save.mjs`, `tests/smoke/dxf-print-sheets.mjs --tool bp`; 0 console errors.
- **Other copies:** none.
- **Open items:** the per-anchor detail table of a torsion combination still shows V_res against the sweep's φV_cbg (pre-existing; the Summary uses the sweep's demand). The interaction of perpendicular and parallel components on one edge (decision 2).

## 2026-11-07 — BPH2: column eccentricity e_x / e_y enters the calculation (PR: claude/bp-h2-col-ecc, PR #964: https://github.com/mlococo88/All-Structural/pull/964)

### BPH2. Loads at the column centroid moved to the plate centre; plate cantilever per side   [calculation change, more conservative; saved data: none (old saves with e ≠ 0 change, which is the fix)]
- **Problem (review H2, 2026-11-07):** `plate.exc_x` / `plate.exc_y` ("Column eccentricity ex / ey") were read only by the drawings, the 3-D view and the PROFIS export. The Manual (4A) said the loads act at the column centroid and that the eccentricity is reflected in the bending calculation; no check used it. Unconservative.
- **Governing provision:** statics (the loads act at the column centroid); AISC Design Guide 1 (2nd Ed., as cited by the tool) §3.1 cantilevers m, n measured from the column faces, §3.3 bearing block (Eq. 3.3.14 / 3.3.15). DG1 is not in /home/user/structural_references; the cantilever rule (each side from its own column face) is the DG1 definition applied per side.
- **Where:**
  - new `bpColEccCombo(cb)` before `computeAll()` (anchor `/* BPH2 (2026-11-07): COLUMN ECCENTRICITY`);
  - `computeAll()`: before `const combos=S.combos.map((cb,ci)=>{` → after `const combos=S.combos.map((cb0,ci)=>{\n    const cb=bpColEccCombo(cb0);` (so `raw`, the DG1 solves, the neutral-axis / elastic anchor forces, the torsion and every check use the moved loads);
  - `validateInputs()` DG1 no-solution check (`(S.combos||[]).forEach(cb0=>{ const cb=bpColEccCombo(cb0);`) and the foundation-depth sensitivity table (`cb=bpColEccCombo(S.combos[gi])`), so they see the same loads;
  - `plateBending()`: new block after `let cM=tComp(qY,Ymx,m), cN=tComp(qX,Ynx,n);` (was `const`), anchor `/* BPH2 (2026-11-07): column eccentric on the plate`; the tension-side arm: before `hx=Math.abs(pa.x);hy=Math.abs(pa.y);` → after `hx=Math.abs(pa.x-ecx);hy=Math.abs(pa.y-ecy);`; `cant` includes the per-side cantilevers; a first worked step "Column eccentric on the plate — loads moved to the plate centre, cantilever per side"; `govC` names the side;
  - circular-plate warning text; User Manual 4A (two sentences).
- **Before / after (expressions):**
  - M_x: M_x → **M_x + P·e_y**; M_y: M_y → **M_y − P·e_x**; T: T → **T + e_x·V_y − e_y·V_x** (P tension-positive; +M_x tension on +y, +M_y tension on −x, as the tool's convention; T counter-clockwise).
  - Plate compression side: one cantilever per axis, m = (N − 0.95d)/2, n = (B − 0.80b_f)/2 → **one per side**: ℓ(±y) = m ∓ e_y, ℓ(±x) = n ∓ e_x. Each side is loaded by the DG1 block of its axis (q over Y from the compressed edge, the edge given by the sign of the moved moment): M_side = q·[(ℓ − a)² − (ℓ − b)²]/2, [a, b] = the block inside that cantilever measured from that plate edge; t = √(4M_side/(φF_y)). On the compressed side a = 0, so this is Eq. 3.3.14 (Y ≥ ℓ) or 3.3.15 (Y < ℓ), as before.
  - Plate tension side: anchor arm measured from the column centre (|x − e_x|, |y − e_y|) to the column face.
- **e_x = e_y = 0:** `bpColEccCombo` returns the same object and the per-side block does not run, so every result is unchanged (proved below).
- **Decisions (pending engineer review):**
  1. The shear at the column centroid also twists the anchor group: T + e_x·V_y − e_y·V_x (conservative; this turns on the BC-3 torsion model for an eccentric column with shear).
  2. For e ≤ N/6 the tool's DG1 solve gives the trapezoid PEAK q over the full length (Y = N). The far side is loaded by that same q (conservative; the elastic trapezoid is lower there).
  3. The cross-axis use of the bearing (the n-side strips under the M_x block) is unchanged here; it is review item M3 (separate PR).
  4. Circular plate: the moved loads reach the anchors and the bearing; the LRFDLTS bending line stays concentric (warning updated).
- **Check case (review H2):** default project (18 × 18 × 1.5 plate A36, W12X65 d = 12.1, b_f = 12.0), one combination P = −300 kip (compression), e_y = 3 in.
  - Before: plate DCR **0.669**, bearing **0.335** (same as e_y = 0).
  - After: M_x = 0 + (−300)(3) = −900 kip-in; e = 900/300 = 3.0 = N/6 → trapezoid peak q = 300/(18 × 18) × (1 + 6 × 3/18) = 0.926 × 2 = **1.852 ksi**; bearing 1.852/2.763 = **0.670**.
  - m = (18 − 0.95 × 12.1)/2 = 3.253 in; ℓ(−y) = 3.253 + 3 = 6.253 in (far side, block over the whole cantilever); M = 1.852 × 6.253²/2 = 36.21 kip-in/in; t = √(4 × 36.21/(0.9 × 36)) = **2.114 in → DCR 1.409** (review: ~1.41 ✓). ℓ(+y) = 0.253 in → t = 0.085 in; n sides 4.2 in, q 0.926 → 1.004 in.
  - Shear eccentricity: e_x = 2, P = −100, V_y = 5 → M_y = +200 kip-in (compression on +x, the column side), T = 2 × 5 = 10 kip-in.
- **How verified:** probe (default, e_y = 0 and 3, e_x = 2 with V_y); `node tests/check-syntax.mjs`; `node tests/bpad-circle.mjs` (40 projects, all e = 0): results identical to main; `node tests/bpad-profis.mjs`, `node tests/anchor-parity.mjs`; `tests/smoke/project-library.mjs --tool baseplate`, `tests/smoke/standard-save.mjs`, `tests/smoke/dxf-print-sheets.mjs --tool bp`; 0 console errors.
- **Other copies:** none.
- **Open items:** decisions 1–4. The PROFIS export still writes the offset as Profile OffsetX/Y (unchanged, unconfirmed mapping, ENGINEER_CHECKS A10).

## 2026-11-07 — BPM1: side-face blowout checked at every edge within 0.4h_ef (PR: claude/bp-m1-sfb-edges, PR #965: https://github.com/mlococo88/All-Structural/pull/965)

### BPM1. Side-face blowout: each near edge with its own row demand   [calculation change, more conservative; saved data: none]
- **Problem (review M1):** `sfbEdgeDemand()` took the tension of the anchor row at the edge with the SMALLEST c_a1, and `sideFaceBlowout(nT, ca1 = min of four)` the capacity there. A tension row at another edge with c_a1 < 0.4h_ef was not checked: the Summary row read 0.00. The tension envelope (Σ T / φN_sb at the nearest edge) protected pass/fail in the review case, but the check itself was missing.
- **Governing provision:** ACI 318-19 §17.6.4.1 (single headed anchor, c_a1 < 0.4h_ef; Eq. (17.6.4.1); corner §17.6.4.1.1) and §17.6.4.2 (multiple anchors along the edge, Eq. (17.6.4.2)). Unchanged equations; what changes is which edges are checked.
- **Where:**
  - new `sfbRowAt()` and `sideFaceBlowoutEdges()` before the shear-breakout section (anchor `/* BPM1 (2026-11-07): SIDE-FACE BLOWOUT AT EVERY EDGE`);
  - `sideFaceBlowout(nT, ca1, condA, edgeOv)` takes an optional edge (`nearIsX`, side) instead of picking the nearest; `bpSfbRowSpread(g, nearIsX, posOv)` likewise;
  - `comboCapacities()`: before `sideFaceBlowout(nT, ca1, condAT)` → after `sideFaceBlowoutEdges(combo, nT, condAT)`; the tension-envelope mode's demand (`sfbEnvDem`);
  - `allChecks()` (Summary and the DCR matrix), the per-anchor group table and the PROFIS-style table: demand `cap.sfb.demand` (falls back to `sfbEdgeDemand`); the Concrete tab box shows the governing edge row when a farther edge governs.
  - User Manual 4B.6: one paragraph.
- **Before / after:**
  - Summary ratio: before `sfbEdgeDemand(c)/φN_sb(c_a1,min)` → after **max over the edges with c_a1 < 0.4h_ef of ΣT(row nearest that edge)/φN_sbg(that edge's c_a1, c_a2, s)**. When the nearest edge governs, or every ratio is 0, the old object and numbers are returned.
  - Tension envelope (interaction): before ΣT_group/φN_sb(nearest) → after **max(ΣT_group/φN_sb(nearest), N_row/φN_sbg(governing edge))** (as a demand on the governing edge's φN_sbg). Unchanged when the nearest edge governs.
- **Decision (pending engineer review):** the envelope keeps its old group basis as a floor (conservative), as before this fix.
- **Check case (review M1):** default project, pedestal B_x = 20, plate offset x = −1, plate B = 16, e_dx = 2.5, h_ef = 15 (0.4h_ef = 6), one combination M_y = −600 kip-in, P = 0. Edge distances: −x 3.5, +x 5.5.
  - Before: Side-Face Blowout **0.00** (−x edge, no tension in that row).
  - After: +x row T = 2 × 24.048 = 48.10 kip; N_sb = 160 × 5.5 × √1.501 × √4000 / 1000 = 68.19 kip; group α = 1 + 12/(6 × 5.5) = 1.364; φN_sbg = 0.70 × 1.364 × 68.19 = 65.09 kip; **48.10 / 65.09 = 0.739** (review 0.74 ✓). The −x edge: 0 / 47.73.
  - Envelope ratio (interaction input) 1.008, unchanged (48.10 / 47.73 at the nearest edge).
  - Mirror (M_y = +600): 1.008 before and after (the −x row at the nearest edge).
- **How verified:** probe on main and branch; `node tests/check-syntax.mjs`; `node tests/bpad-circle.mjs`, `bpad-profis.mjs`, `anchor-parity.mjs`; `tests/smoke/project-library.mjs --tool baseplate`, `standard-save.mjs`, `dxf-print-sheets.mjs --tool bp`; 0 console errors (results in the PR).
- **Other copies:** none.
- **Open items:** none new.
- **Correction to BPH2 (same PR, display only):** the worked step "Column eccentric on the plate — …" in `plateBending()` (anchor `let eccStep=null;`) was written with single backslashes in its JavaScript strings (`"\ \text{kip-in}"`), so `\t` became a tab and the KaTeX text was wrong. Every backslash in that block is now doubled (`"\\ \\text{kip-in}"`), as in the rest of the file. No value changes. The new BPM1 step was corrected the same way before commit. Checked: every line of the plate-bending, Breakout (V) and side-face blowout steps of an eccentric-column case and of the M1 case typesets in KaTeX 0.16.9 with throwOnError.

## 2026-11-07 — BPM2: shear breakout demand = the V of the case the check uses (PR: claude/bp-m2-case1-demand, PR #968: https://github.com/mlococo88/All-Structural/pull/968)

### BPM2. Case 1 demand in the Summary, the DCR matrix and the interaction   [calculation change, LESS conservative where Case 1 governs; saved data: none]
- **Problem (review M2):** the case table (Fig. R17.7.2.1b) picks the governing case by each case's own V (Case 1: the front row's tributary share), and the breakout capacity is that case's. But the Summary, the DCR matrix and the interaction divided V_res, the full shear, by that capacity. When Case 1 governs, the result was twice the case table's ratio for a 2 × 2 group, and inconsistent with it. The torsion sweep already used the case's V.
- **Governing provision:** ACI 318-19 §17.7.2.1 and Fig. R17.7.2.1b (printed p. 264): Case 1, half (the tributary share) of the shear is critical on the front row with c_a1 = c_a1,1; Case 2, the full V on the rear row; Case 3, the full V on the front row; for s ≥ c_a1,1 both Case 1 and Case 2 are evaluated.
- **Where:**
  - `computeAll()`: `vCase` also stores `V:u.V, nRes:u.nRes` (anchor `/* BPM2: V of the case`);
  - `comboCapacities()`: before the BPH1 block, `if(!combo.tors && sbkDem===undefined && combo.vCase && isFinite(combo.vCase.V)) sbkDem=combo.vCase.V;` (anchor `/* BPM2 (2026-11-07): the breakout demand`); in the BPH1 component block, the resultant ratio uses that V (`baseV`) and each component's ratio uses `vc.used.V` (before: `combo.Vres` and `Math.abs(o.V)`);
  - the per-anchor group table and the PROFIS-style table: `(cap.sbkDem!==undefined)? cap.sbkDem : …` (before only for a governing BPH1 component; now also for torsion, whose sweep demand was already used by the Summary).
- **Before / after:** breakout demand V_res → **V of the governing (or forced) case**: Case 1 V·n_front/n; Cases 2, 3 and a single row V. Pryout (V_res) and steel shear (per anchor) unchanged.
- **Check case (review M2):** default project, plate offset y = +5, V_y = 9 kip only (P = −20). Case table: Case 1 V = 9 × 2/4 = 4.5 kip on φV_cbg = 6.375 kip → 0.706; Case 2 V = 9 on 12.95 → 0.695; Case 1 governs. Summary Breakout (V): **before 1.412 → after 0.706** (= the case table); interaction 1.777 → 0.706.
- **Effect on BPH1 (#962):** V_x = 10, V_y = 8 case: 1.932 → **1.208** (V_y alone is now Case 1, 4/4.141 = 0.966; V_x alone, +y parallel check, 10/8.282 = 1.208 governs) = max of the single-component results (review: "at least max(1.208, 0.966) = 1.21" ✓). PROFIS msa3a: the +y component is now Case 1 (1/9.109 = 0.110) and the resultant Case 2 (2.828/18.057 = 0.157) governs again: the reported φV_cbg goes back to 18,057 lb (PROFIS 7,962 lb; the +y edge check, 9,109 lb, is in the step). See the L6 note.
- **Proof against the case table:** for every combination of the default project the Summary ratio equals `shearCases(c).used.dcr` (0.5576, 1.1261, 1.1261: Case 2 governs, unchanged); for the check case both are 0.7059.
- **How verified:** probe; `node tests/check-syntax.mjs`; `node tests/bpad-circle.mjs`, `bpad-profis.mjs`, `anchor-parity.mjs`; `tests/smoke/project-library.mjs --tool baseplate`, `standard-save.mjs`, `dxf-print-sheets.mjs --tool bp`; 0 console errors (results in the PR).
- **Other copies:** none.
- **Open items:** none new.

## 2026-11-07 — BPM4: tension-side plate bending uses the anchor forces of the anchor checks (PR: claude/bp-m4-tension-plate, PR #970: https://github.com/mlococo88/All-Structural/pull/970)

### BPM4. Tension side: largest T_i·x_i from the anchor force model   [calculation change, generally more conservative; saved data: none]
- **Problem (review M4):** `plateBending()` took the tension-side anchor force from `combo.Tu_per`: the DG1 per-axis tensions combined by SRSS. The anchors are designed with the neutral-axis (or elastic bolt-group) model in `combo.perAnchor`. In the biaxial review case that was 17.68 kip against 22.44 kip. In a DG1 "small e" case it was 0, so the tension side was skipped although an anchor carries 1.56 kip.
- **Governing provision:** AISC Design Guide 1 (2nd Ed., as the tool cites) §3.4.3: the tension-side plate is checked for the anchor pull times its lever arm to the critical section. The equation t = √(4M_u/(φF_y b_eff)) is unchanged. DG1 is not in /home/user/structural_references.
- **Where:** `plateBending()`, the tension-side block (anchor `/* BPM4 (2026-11-07): the anchor forces of the SAME force model`).
  - **Before:** `const Tu_per=combo.Tu_per;`, the arm of the highest-tension anchor, `Mu_t=Tu_per*armT`.
  - **After:** for every anchor in tension in `combo.perAnchor`, x_i = its arm to the nearest DG1 critical section (the same rule as before, from the column centre; an anchor inside the column footprint falls back to the edge distance as before), M_i = T_i·x_i. The anchor with the largest M_i governs: `Tu_per` = its T_i, `armT` = its x_i, `Mu_t` = M_i. No anchor in tension → M_u = 0 (the note says so).
- **Check cases (review M4):**
  - Plate 22 × 22, W8X31, e = 2 in, pedestal 36 × 36, P = −10, M_x = M_y = 600 kip-in.
    - T: 17.68 → **22.44 kip**; arm 5.2 in; t_T = √(4 × 22.44 × 5.2/(0.9 × 36 × 11)) = **1.144 in** (was 1.016).
    - The compression side (1.215 in) still governs the plate DCR.
  - Plate 24 × 24, W8X31, P = −40, M_y = 400 (DG1 small e).
    - T: 0 → **1.556 kip** (anchor 1); arm = 9 − 0.95 × 8.0/2 = 5.2 in.
    - t_T = √(4 × 1.556 × 5.2/(0.9 × 36 × 12)) = **0.289 in** (was 0). The compression side governs.
  - Default project: the tension-side t is now 0.059 in (1.2D+1.0W) and 0.115 in (0.9D+1.0W), against 0 before. The compression side governs, so the plate DCR is unchanged.
- **Decision (pending engineer review):** the new force replaces the old one; it is not the larger of the two, as the request specified ("not the 1-axis DG1 SRSS force"). Where the DG1 SRSS force was larger than every anchor force, the tension-side demand is now lower. In the 40 test projects no plate DCR decreased (see How verified).
- **How verified:** probe on main and branch; `node tests/check-syntax.mjs`; `node tests/bpad-circle.mjs` (40 projects, DCR comparison), `bpad-profis.mjs`, `anchor-parity.mjs`; `tests/smoke/project-library.mjs --tool baseplate`, `standard-save.mjs`, `dxf-print-sheets.mjs --tool bp`; 0 console errors.
- **Other copies:** none.
- **Open items:** b_eff = max(B, N)/2 is still the tool's assumption (review M9, DG1 edition).

## 2026-11-07 — BPM3: biaxial bearing and compression-side plate bending from the rigid-plate solve (PR: claude/bp-m3-biax-bearing, PR #971: https://github.com/mlococo88/All-Structural/pull/971)

### BPM3. Both moments: the larger of DG1 and the biaxial solve   [calculation change, more conservative for combinations with both M_x and M_y; saved data: none]
- **Problem (review M3):** with M_x and M_y together, bearing and the compression side of the plate used two independent uniaxial DG1 solves (`resX`, `resY`), each with the full P and the full plate width. This understates the corner pressure: in the review case the NA peak is 1.244 ksi against a DG1 q of 0.511 ksi; in the default project's 0.9D+1.0W it is 1.017 against 0.741 ksi. DG1 does not cover biaxial moment.
- **Governing provisions:** ACI 318-19 §22.8.3.2 / AISC 360-16 J8 (φ = 0.65 bearing; the φf_p limit is unchanged); AISC DG1 §3.1 cantilevers and the plate-strip moment t = √(4M/(φF_y)) (2nd Ed., as cited). The biaxial pressure field is statics of a rigid plate on an elastic bed: the same solve (`naAnchorForces`, inclined neutral axis, K_c = E_conc/D) that gives the anchor forces.
- **Where:** new `bpBiaxBearing(c)` (cached in a WeakMap, so no result object changes) and `bpBiaxStrips()` before `plateBending()` (anchor `/* BPM3 (2026-11-07): BIAXIAL BEARING`). `plateBending()`: after the λn′ line, the biaxial strip thickness is a further candidate for `tReqC`, with a new step "Compression side — biaxial bearing (rigid-plate solve, both moments)". `bearingCheck()`: σ_max/φf_p of each combination with both moments is a candidate for the DCR (basis "biaxial"), one line per such combination. User Manual: one paragraph after the column-eccentricity paragraph.
- **Applies when:** |M_x| > 0 and |M_y| > 0 (after the BPH2 transfer), rectangular plate, the plate bears (no open stand-off). The NA solve of the combination is reused when it exists; with the "elastic" force model it is run here for the bearing only. Otherwise nothing changes.
- **Before / after:**
  - Bearing: max over combinations and axes of the DG1 ratio → **max(DG1 ratio, σ_max/φf_p)**.
  - Compression-side thickness: max(t_m, t_n, t_λn′) from DG1 → **max(DG1 thickness, √(4M_strip,max/(φF_y)))**. M_strip = ∫₀^ℓ σ(u)·u du along a strip perpendicular to a column face (u from the face). The strip with the largest moment on each of the four sides is used (80 strips, 200 points).
- **Decision (pending engineer review):** the larger of the two methods (conservative), as requested. The elastic field has no stress cap, so σ_max can exceed φf_p where DG1 would redistribute plastically. That is conservative for both checks.
- **Check cases:**
  - **Review M3:** plate 22 × 22 × 1.5, W8X31, e 2 in, pedestal 36 × 36, P = −60, M_x = M_y = 500 kip-in.
    - DG1 q = 0.511 ksi on both axes.
    - Biaxial σ_max = **1.244 ksi** (review ✓). Bearing **0.185 → 0.450** (1.244/2.763).
    - Strip moments: +x ℓ 7.8 in, 32.51 kip-in/in; −y ℓ 7.2 in, 28.06.
    - t = √(4 × 32.51/(0.9 × 36)) = 2.003 in, so **plate DCR 0.877 → 1.336**.
  - **Default project (changes):** 0.9D+1.0W (M_x = 180, M_y = 300 kip-in).
    - σ_max = 1.017 ksi → bearing **0.268 → 0.368**.
    - Strip +x (ℓ = n = 4.2 in): M = 7.99 kip-in/in (≤ σ_max ℓ²/2 = 8.97) → t = 0.993 in → plate **0.574 → 0.662**.
    - 1.2D+1.0W: t 0.670 → 0.905 in.
- **How verified:** probe on main and branch (KaTeX of the new steps: all typeset); `node tests/check-syntax.mjs`; `node tests/bpad-circle.mjs` (40 projects: the changes are exactly the combinations with both moments; listed in the PR), `bpad-profis.mjs`, `anchor-parity.mjs`; `tests/smoke/project-library.mjs --tool baseplate`, `standard-save.mjs`, `dxf-print-sheets.mjs --tool bp`; 0 console errors.
- **Other copies:** none.
- **Open items:** the λn′ inner panel still uses the DG1 q. The bedding modulus (E_conc = 3600 ksi constant, D) is the existing NA-solve setting (Anchor Bolts tab).

## 2026-11-07 — BPM7: ψ_ec,V applied in the torsion breakout sweep (PR: claude/bp-m7-torsion-psiec, PR #973: https://github.com/mlococo88/All-Structural/pull/973)

### BPM7. Torsion: eccentric shear on the critical row   [calculation change, more conservative with torsion; saved data: none]
- **Problem (review M7):** the BC-3 torsion sweep checked shear breakout in every direction û with the Fig. R17.7.2.1b case logic, but with ψ_ec,V = 1.0. Torsion makes the shear on the critical row unequal (more on one end), so the row's shear resultant is eccentric along the edge.
- **Governing provision:** ACI 318-19 §17.7.2.3.1, Eq. (17.7.2.3.1): ψ_ec,V = 1/(1 + e′_V/(1.5c_a1)) ≤ 1.0. §17.7.2.3.2: only the anchors in shear in the same direction count for e′_V. Read in the PDF, printed p. 268.
- **Where:** `comboCapacities()`, torsion sweep (anchor `/* BPM7 (2026-11-07): ψ_ec,V`).
  - **Before:** `const sb=vc.used.sb, dcr=…vc.used.V/sb.phiVcbg`.
  - **After:** for the case's critical-row anchors with V_i·û > 0: t_i = their coordinate along the edge (t̂ ⊥ û), f_i = V_i·û. Then e′_V = |Σf_i t_i/Σf_i − mean(t_i)|, ψ = 1/(1 + e′_V/(1.5c_a1)), and V_cbg, φV_cbg of that direction are multiplied by ψ before the ratio. Fewer than two loaded row anchors → ψ = 1.
  - `sbk.torsion` carries `eV` and `psi_ecV`. A line in the torsion step works ψ_ec,V; the inner Step 4 of the breakout still prints the concentric factors, and the torsion line states that φV_cbg includes ψ_ec,V.
- **Check case (review M7):** default project (2 × 2 at ±6 in, pedestal 30 × 30), V_x = 5 kip, T = 120 kip-in, P = −20.
  - V_i = (3.75, ∓2.5) at x = +6 and (−1.25, ∓2.5) at x = −6.
  - **Before:** 0° governs, Case 2, D = 7.5, φV_cbg = 14.346, DCR **0.523**.
  - **After:** 330° governs, Case 2, D = 6.663 kip, c_a1 = 21 in, e′_V = 4.823 in.
    - ψ = 1/(1 + 4.823/31.5) = 0.8672.
    - φV_cbg = 12.441 kip, DCR **0.536**.
- **How verified:** probe on main and branch (KaTeX of the steps: all typeset); `node tests/check-syntax.mjs`; `node tests/bpad-circle.mjs` (40 projects), `bpad-profis.mjs`, `anchor-parity.mjs` (torsion cases T = 6 kip·ft); `tests/smoke/project-library.mjs --tool baseplate`, `standard-save.mjs`, `dxf-print-sheets.mjs --tool bp`; 0 console errors.
- **Other copies:** none.
- **Open items:** without torsion, ψ_ec,V stays 1.0: the elastic plate gives equal shares to the row anchors.

## 2026-11-07 — BPM5: Seismic Design Category input and ACI 318-19 §17.10 (PR: claude/bp-m5-seismic, PR #976: https://github.com/mlococo88/All-Structural/pull/976)

### BPM5. SDC A–F; with C–F: 0.75 on concrete-governed tension, the §17.10.5.3 / §17.10.6.3 options, ductility check   [calculation change only when SDC C–F is picked; saved data: three optional fields]
- **Problem (review M5):** §17.10 was not implemented. The banner (F14) fired only when the generator's seismic / Ω₀ boxes were ticked, not for E combinations typed in or imported.
- **Governing provisions (read in the PDF, printed pp. 272–276):**
  - §17.10.1: anchors in SDC C–F meet §17.10. R17.10.1 says this applies whether or not E is in the controlling combination.
  - §17.10.5.1: tension 20 % exemption. §17.10.5.3: options (a)–(d). §17.10.5.4: (a) φN_sa; (b) 0.75φN_cbg; (c) 0.75φN_pn; (d) 0.75φN_sbg; concrete assumed cracked unless shown otherwise. §17.10.5.5: no further reduction with anchor reinforcement.
  - §17.10.6: shear. §17.10.6.1: 20 % exemption. §17.10.6.2: strength per §17.7. §17.10.6.3: options (a)–(c).
- **What:**
  - **Input → 10. Load Combinations:**
    - "Seismic Design Category" (A or B / C / D / E / F).
    - With C–F, also "§17.10.5.3 tension option" ((a)–(d), default **(d)**, E with E_h × Ω₀) and "§17.10.6.3 shear option" ((a)–(c), default **(c)**, E with E_h × Ω₀).
  - **Helpers** (anchor `/* BPM5 (2026-11-07): SEISMIC DESIGN CATEGORY`): `bpSeis()`, `bpComboHasE()`, `bpSeisEPresent()`, `bpSeisScale()`, `bpSeisDuct()`, `bpSeisBannerText()`, `bpSeisBanner()`.
  - **`comboCapacities()`:**
    - Before: `const po = pullout(); …`, `const tb = tensionBreakoutGroup(…)`, `const sfb = …`, `let pry = pryout(nV, tb);`.
    - After: `po` / `tb` / `sfb` = `bpSeisScale(…)` of the unchanged objects: × 0.75 on φN_pn, φN_cbg, φN_sbg, with a worked step "Seismic Design Category X — 0.75 …". Pryout takes the unreduced `tb0`. With option (a), `sdu` is the ductility check, worked as a step under Steel tension.
  - **`allChecks()`:** a "Seismic Ductility (§17.10.5.3(a))" row with option (a).
  - **Summary banner and validation message:**
    - **SDC C–F:** a warning box stating what is applied and what the engineer must supply.
    - **E combinations with SDC A/B:** an error box asking for the category. E is detected from the generator's seismic / Ω₀ boxes OR any combination name containing E, Eh, Ev, EQ, Ω or "seismic", so typed and imported combinations count.
  - **Also:** the PROFIS export note and the User Manual seismic paragraph.
- **Before / after:**
  - SDC A/B (default; every older save): **unchanged**.
  - SDC C–F: φN_pn, φN_cbg, φN_sbg → **0.75×** in every combination. φN_sa, φV (all shear modes), anchor reinforcement and pryout are unchanged.
  - Option (a): DCR = (largest of ΣT/N_cbg, T_max/N_pn, ΣT_edge/N_sbg) / (T_max/(1.2N_sa)), all nominal.
- **Decisions (pending engineer review):**
  1. Default options are (d) for tension and (c) for shear, the Ω₀ load options (conservative). The tool cannot amplify the E part of a typed combination, so the banner tells the engineer the entered combinations must be those loads.
  2. The 20 % exemptions (§17.10.5.1, §17.10.6.1) are not taken (conservative): E cannot be separated from a typed combination.
  3. 0.75 is applied to every combination under C–F (R17.10.1).
  4. §17.10.5.3(a)(iii)–(vi) detailing and §17.10.4 (deformed anchor reinforcement) are stated, not checked.
- **Check case (default project, SDC D, 0.9D+1.0W):**
  - Breakout: φN_cbg = 20.16 → 0.75 × 20.16 = **15.12 kip**; DCR 5.328/15.12 = **0.352** (was 0.264).
  - Pullout: φN_pn = 33.62 → 25.22 kip; DCR 3.827/25.22 = **0.152** (was 0.114).
  - Interaction 1.328 → 1.395.
  - Option (a):
    - T_max/(1.2N_sa) = 3.827/(1.2 × 0.606 × 58 = 42.18) = 0.0907.
    - Breakout ΣT/N_cbg = 5.328/(20.16/0.70 = 28.80) = 0.185; pullout 3.827/48.03 = 0.080.
    - DCR = 0.185/0.0907 = **2.04 → FAIL**: the concrete governs before the steel yields, so option (a) cannot be used; choose (b)–(d).
- **Saved data (§5):** `serviceLoads.sdc`, `serviceLoads.seisT`, `serviceLoads.seisV` are stored only once picked; they are not in `defaultState()`. A save without them reads A/B: no change. Keys and other fields are unchanged.
- **How verified:** probe (default, SDC D, SDC D + (a), a typed "1.2D+1.0E+L" combination → error banner; KaTeX of the new steps OK); `node tests/check-syntax.mjs`; `node tests/bpad-circle.mjs`, `bpad-profis.mjs`, `anchor-parity.mjs` (all A/B: identical); `tests/smoke/project-library.mjs --tool baseplate`, `standard-save.mjs`, `dxf-print-sheets.mjs --tool bp`; 0 console errors.
- **Other copies:** none.
- **Open items:** decisions 1–4. Post-installed anchors (§17.10.3) do not arise (cast-in only).

## 2026-11-07 — BPL2 / BPL3 / BPL5 / BPL6: review LOW items (PR: claude/bp-low-items, PR #978: https://github.com/mlococo88/All-Structural/pull/978)

### BPL2. Interaction: the §17.8.2 cut-offs before either form   [calculation change, LESS conservative only where the code permits; saved data: none]
- **Problem (review L2):** `interaction()` applied the 0.2 cut-offs to the trilinear form only and then took max(parabolic, trilinear). So (β_N, β_V) = (1.0, 0.2) read 1.068 FAIL, although §17.8.2(b) permits neglecting the interaction there.
- **Governing provision:** ACI 318-19 §17.8.1–§17.8.3 (read in the PDF, printed p. 270). The interaction may be neglected if N_ua/φN_n ≤ 0.2 (Eq. 17.8.2a) or V_ua/φV_n ≤ 0.2 (Eq. 17.8.2b). Eq. (17.8.3) applies when both exceed 0.2. The 5/3 parabolic form is commentary R17.8, permitted through §17.5.2.3.
- **Where:** `interaction()`.
  - Before: `const dcr=Math.max(para,triDCR);`.
  - After: `const dcr=(rV<=0.2)? rN : (rN<=0.2)? rV : Math.max(para,triDCR);`. `governingForm` reads "§17.8.2 (interaction neglected)" below a cut-off, `formsDisagree` is false there, and the interaction note states the cut-off.
- **Check:** (1.0, 0.2) **1.068 → 1.000**; (0.2, 1.0) 1.068 → 1.000; (0.6, 0.6) 1.000 unchanged; (1.0, 0.21) 1.074 unchanged.
- **Effect:** less conservative only below a 0.2 cut-off, exactly where §17.8.2 permits it.

### BPL3. "Small edge distance" warning tests all four edges   [warning only]
- `validateInputs()`: before `if(g.ca_x_pos<1.5*A.dia||g.ca_y_pos<1.5*A.dia)` → after `if(Math.min(g.ca_x_pos,g.ca_x_neg,g.ca_y_pos,g.ca_y_neg)<1.5*A.dia)`.

### BPL5. Stand-off lever-arm citation   [text only]
- `levelingNutCheck` Step 6 `ref`: before "ACI 318-19 Table 17.5.2; φ = 0.65" → after "lever-arm method of EN 1992-4 / ETAG 001 Annex C as used by Hilti PROFIS (not an ACI 318 equation); φ = 0.65 per ACI 318-19 Table 17.5.3 (steel, shear)". The method (M⁰_s = 1.2W_el f_u, α_M, ℓ_b) is PROFIS's, not ACI's. EN 1992-4 and ETAG are not in /home/user/structural_references, so the source is named as PROFIS uses it.

### BPL6. Validation tab: an explanation for each amber / red row   [text only]
- `VALIDATION_CASES`: new optional `rowNotes` on msa3a, struct2v1 and struct2v2. The case section prints them under its table ("Why these rows differ").
- msa3a: the shear row explains BPH1 (+y edge 9,109 lb, +14 %) and BPM2 (Case 1 on the y component, so the resultant's Case 2, 18,057 lb, governs).
- struct2v1 / v2: the shear row is the tool's Case 2 against PROFIS's front row. The tension breakout row is the reconstructed pedestal outline. The lever-arm, anchor-force, compression and e′_N rows are the BP-C1 open-stand-off model.
- Each note is marked "probable cause, not confirmed" where it was not checked against the PROFIS settings.

- **How verified (all four):** probe of `interaction()`; `node tests/check-syntax.mjs`; `node tests/bpad-circle.mjs` (40 projects), `bpad-profis.mjs`, `anchor-parity.mjs`; `tests/smoke/project-library.mjs --tool baseplate`, `standard-save.mjs`, `dxf-print-sheets.mjs --tool bp`; 0 console errors.
- **Other copies:** none.
- **Open items:** L1, L4, L7 of the review are not changed (L1 conservative; L4 reading stated in the step; L7 = open item N1).

## 2026-11-07 — PR: fix/report-plaintext-tex (PR #1138: https://github.com/mlococo88/All-Structural/pull/1138) — the plain text this tool compares keeps its pre-TXP form (shared/steps.js TXP; no change on screen or in print)
### Where
- the worked-equation step notes ("where …", `$…$` as text). Anchor text: `legacy` next to the call below.
- Before: `'+vars.join('; ').replace(/\$([^$]+)\$/g,(m,t)=>SharedSteps.toText(t))).replace(/\u00A7(?=[A-Za-z])/g,'\u00A7\u2060'):''};`
- After: `'+vars.join('; ').replace(/\$([^$]+)\$/g,(m,t)=>SharedSteps.toText(t,{legacy:true}))).replace(/\u00A7(?=[A-Za-z])/g,'\u00A7\u2060'):''};`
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

## 2026-11-08 — PR: fix/bp-escaped-bold (PR #1171: https://github.com/mlococo88/All-Structural/pull/1171) — markup shown as literal text (display only)
### BPMK-1. Four notes showed `<b>`, `<i>`, `<br>` and `&plusmn;` as text   [display only; saved data: none]
- **Problem:** `el(tag,cls,txt)` sets `textContent`, so markup in its text argument was printed literally. Found by a headless scan of every text node (all input panes and all output tabs; default, pedestal-reinforcement, fixed-D, elastic-model and tension-reinforcement states). Four places, all on origin/main; after the fix the scan finds none.
- **Where / Before / After:**
  - New helper next to `el()`: `function elH(tag,cls,html){ const e=el(tag,cls); if(html!==undefined)e.innerHTML=html; return e; }` — app-written markup only, never user text.
  - `mkSection("inForceModel","7. Anchor Force Distribution"…)` warning, anchor text `"<b>D is a calibrated modeling assumption`: before `body.appendChild(el("div","warnBox",` → after `body.appendChild(elH("div","warnBox",`. (Its `<i>single</i>`, `<br><br>` and `&plusmn;` now render too.)
  - `mkSection("inPed","7a. Pedestal Reinforcement"…)` first note, anchor text `"Longitudinal bars on the pedestal perimeter`: before `body.appendChild(el("div","note",` → after `body.appendChild(elH("div","note",`.
  - `mkSection("coPedTie","8. Pedestal Ties at Anchor Bolts"…)`, anchor text `"Not checked: enter the pedestal longitudinal bars`: `el("div","note",…` → `elH("div","note",…`.
  - Tension Reinforcement tab, note anchor text `"§17.5.2.1.1 credits a bar only where"`: the text up to `…for combination "+ic.govCombo+"."` stays in `el("div","note",…)` (now `const icNote=`); when `ic.hefReduced`, a text node `" "`, a `<b>` element "h_ef here is the ACTUAL embedment, <h_ef>″." and a text node with the rest of the sentence are appended (no innerHTML, because the combination name is user text), then `body.appendChild(icNote)`.
- **Report:** the Report reads these notes by `textContent`, so its text loses only the literal tags (e.g. "under <b>Pedestal Reinforcement</b>" → "under Pedestal Reinforcement").
- **Governing provision:** none (display only).
- **Check case:** default project and the four states above, origin/main vs branch, headless: `CC` (all results) JSON identical; input panel and every tab's `textContent` identical after removing `<b>`/`</b>`/`<i>`/`</i>`/`<br><br>` and `&plusmn;`→`±` from main's text; digit sequences identical in all 71 texts compared.
- **How verified:** `node tests/check-syntax.mjs`; `tests/smoke/phone-layout.mjs --tool bpad`; `tests/smoke/project-library.mjs --tool baseplate`; `tests/smoke/lightpole-anchor-handoff.mjs`; 0 console errors.
- **Other copies:** none.

## 2026-11-08 — PR: nl/bp-notes-1 (PR #1176: https://github.com/mlococo88/All-Structural/pull/1176) — BPNL-1: long input notes as a bold lead and a list (display only, no result change)
### BPNL-1. Input panel: long notes split into a lead line and a list   [display only] [no result change]
- **Request (engineer, 2026-11-07):** "Can we split this up into a numbered list or bullets or some other way so it's not just a text that will likely get overlooked because it's too long." Part 1 of 2 for this tool: the input panel. The output tabs and the Report are BPNL-2.
- **Rule used:** a note is long if it is over ~300 characters, has 3 or more sentences, or carries several facts in one paragraph. Short 3-sentence hints under ~230 characters (for example the hairpin plan-offset hint) are left as they are. Every sentence, number, citation and link is kept, in the same order. Only the lead words, list-start capitals and end punctuation are new.
- **New helpers** (after `function elH(`), anchor `/* BPNL (2026-11-08, engineer`:
  ```js
  function bpNL(lead,items,o){ o=o||{}; const L=o.ol?"ol":"ul";
    const li=(items||[]).filter(Boolean).map(x=>"<li>"+(Array.isArray(x)?'<b class="bpNLk">'+x[0]+"</b> "+x[1]:x)+"</li>").join(" ");
    return (o.act||[]).filter(Boolean).map(a=>'<div class="warnBox bpNLa">'+a+"</div>").join(" ")+
      (lead?' <div class="bpNLl">'+lead+"</div>":"")+(li?" <"+L+' class="bpNLu">'+li+"</"+L+">":""); }
  function bpNLdiv(tag,cls,lead,items,o){ return elH(tag,(cls?cls+" ":"")+"bpNL",bpNL(lead,items,o)); }
  function bpNLhint(lead,items,o){ return '<div class="bpNL">'+bpNL(lead,items,o)+"</div>"; }   /* fRow hint */
  ```
  A note becomes `bpNLdiv("div","note",lead,[[leadWords,text],…])` (`"warnBox"` for a warning box); an `fRow` hint becomes `bpNLhint(lead,[…])`. The parts are joined with spaces, so `textContent` still reads as sentences. Text that came from `el()` (textContent) is now HTML: the one `<` in it ("side cover < 2.5 in.") is written `&lt;`.
- **CSS** (after `.okBox{…}`), tool-scoped, no new colours (inherits the note / warnBox colours):
  ```css
  .bpNL .bpNLl{font-weight:bold;margin:0 0 1px;}
  .bpNL .bpNLu{margin:2px 0 3px;padding-left:18px;}
  .bpNL .bpNLu>li{margin:1px 0;}
  .bpNL .bpNLa{font-style:normal;margin:2px 0 4px;}
  @media print{ .bpNL .bpNLu>li{break-inside:avoid;} }
  ```
- **Notes changed** (section → old opening text → new lead → item lead words). Exact before / after: the PR diff.
  1. 5 Concrete Pedestal, cracked: "ACI 318-19 §17.7.2.5 — applies to CONCRETE BREAKOUT IN SHEAR only" (lead unchanged) → Values / PROFIS / Confirm.
  2. 5, plate position: "Offset of the plate center from the pedestal center." → Origin / Sign / Edge distances.
  3. 6 Shear Distribution, hint "Anchors welded to a common plate": "Headed studs welded to an embed plate." → Per R17.7.2.1 / Base plates.
  4. 6, hint "Anchor shear share": "Default: each anchor's steel shear…" → lead "The share of V each anchor's steel checks use:" → Default / Hilti PROFIS / Breakout and pryout.
  5. 6, "This selection now governs the shear check itself, not just the report." → Old model removed / Why.
  6. 7 Anchor Force Distribution: "The neutral-axis model treats the plate as rigid…" → Springs / Tension side / Basis / Legacy model.
  7. 7, warning (BPMK-1): "D is a calibrated modeling assumption, not a code value." → Bedding modulus / Calibration / Sensitivity / Second-order / Direction (the `<br><br>` paragraph break is now the list).
  8. 7a Pedestal Reinforcement: "Longitudinal bars on the pedestal perimeter… Used for:" → the three uses as items, then Eligibility.
  9. 8 Tension Reinforcement: "Anchor reinforcement is vertical rebar (usually stirrups)." → Purpose / To count / Fields below.
  10. 8, hint "Piece type": "How many effective LEGS each piece gives and how they develop." → Bar / Stirrup / tie.
  11. 8, hint "Layout": "<b>Per-row</b>: …" → lead "Where the pieces go:" → Per-row / Enclose / Wide U per row/column.
  12. 8, "Each piece contributes TWO legs at their true plan positions." → Compression side / Capacity.
  13. 8, set-out off: "The whole piece set is translated rigidly…" → Drawings / Zero / Re-check.
  14. 8, set-out on: "Automatic set-out:" → ENCLOSING run / PER-ROW run / Explicit.
  15. 8, Vertical extent: "These two lengths fix where the top and bottom of each bar sit in elevation." → Available length / Geometry, not a claim / Not a direct input.
  16. 8, Hooks: "Anchor reinforcement must be developed on BOTH sides of the breakout surface, per ACI Fig. R17.5.2.1a:" → Hooked or bent end / Straight end / Each side / Note / Consequence.
  17. 8, closed tie (`dv`): "Closed tie:" → Bends / Standard hooks.
  18. 8, hook factors: "A hooked or bent end develops the bar in ℓ_dh per Eq.(25.4.3.1a)…" → Each side / Straight top / Confinement / Edge / Measured.
  19. 8, "Concrete breakout (tension) is replaced … only once the §17.5.2.1.1 substitution is JUSTIFIED." → Justified / Until then / Development.
  20. 9 Shear Reinforcement: "Hairpins are horizontal bars laid across the shear breakout body." → Purpose / To count / Fields below.
  21. 9, hint "Piece type": lead "What each piece type gives:" → Hairpin / Single bar / Closed ties.
  22. 9, closed ties: "The tie follows the pedestal outline. For each set and side the app checks:" → the three checks as items, then Results.
  23. 9, hint "Layout": lead "Where the pieces go:" → Per-anchor / Group.
  24. 9, "Development available is NOT an input." → Plane / Not credited.
  25. 9, "Concrete breakout (shear) is replaced … only once the §17.5.2.1.2 substitution is JUSTIFIED." → Justified / Until then / Pryout.
  26. 10 Load Combinations: "⚠ Hilti PROFIS reports forces in 'lb' and moments in 'lb-in'." → Typed by hand / PDF import / Check.
- **Decision (pending engineer review):** cautions inside a note ("confirm it against the actual reinforcing drawings…") stay in their place as an item rather than moving to an action line at the top, so the note keeps its order of facts.
- **Governing provision:** none (display only).
- **Check case:** origin/main vs branch, headless, 10 input states (default; pedestal reinforcement; fixed D; elastic + uncracked; tension reinforcement bar / U-stirrup with offset set-out and hooks / closed tie enclosing; hairpins welded plate; group; closed ties): `CC` (all results) JSON identical; the digit sequence of the input panel, every output tab, the Report tab and the printed report (`buildPrintReport`) identical in all 159 texts; only the input panel's text differs (wording/structure).
- **How verified:** `node tests/check-syntax.mjs`; `tests/smoke/phone-layout.mjs --tool bpad`; `tests/smoke/project-library.mjs --tool baseplate`; `tests/smoke/lightpole-anchor-handoff.mjs`; 0 console errors. Screenshots before / after at 1440 and 390 px (neutral-axis note, hook factors, anchor reinforcement).
- **Other copies:** none.

## 2026-11-08 — PR: nl/bp-notes-2 (PR #1186: https://github.com/mlococo88/All-Structural/pull/1186) — BPNL-2: long notes on the output tabs (Summary, Base Plate, Anchor Design, Shear Distribution, Drawings, 3D View, Validation, Manual) and in the Report (display only, no result change)
### BPNL-2. Output tabs: long notes as a lead line and a list; the Report prints them as one note per part   [display only] [no result change]
- **Request / rule / helper:** as BPNL-1 (`bpNL`, `bpNLdiv`, `bpNLhint`). The Tension Rebar and Shear Rebar tabs are BPNL-3.
- **CSS:** the BPNL-1 rules no longer need a `.bpNL` ancestor (`.bpNLl`, `.bpNLu`, `.bpNLu>li`, `.bpNLa`, print `break-inside:avoid`), because the printed report copies a note's inner HTML into its "Note:" boxes, the Summary's "Note n." list and the "Notes / basis" B.n items, where the outer class is lost.
- **Report viewer** (`bprModel`, `walk`, before `if(cl.contains('cr-bn'))`, anchor `/* BPNL (2026-11-08): a lead-and-list note`): an element whose child is a `.bpNLu` list (directly, or inside a `.bpNL` child) becomes one Report note per part: any text before it ("Note:", "B.1") joined to the first part, then the lead, then each list item as "• lead words text". A "Note:" box stays a warning note. An element that only contains such a note deeper down (a figure and its caption) is walked into. Before, every note was one Report note (`linkText` of the element).
- **Notes changed** (tab → old opening text → new lead → item lead words). Exact before / after: the PR diff.
  1. Summary, All Combinations × Limit States: "Every combination against every limit state." → Column / Row / Why both.
  2. Summary, "Tension / Shear anchor reinforcement is present but the §17.5.2.1 substitution is not yet justified" → Outstanding (the reasons) / Effect / To take the credit.
  3. Summary, "Shear hairpins / closed ties: only n of m claimed legs are effective" → Why / Capacity / Breakout.
  4. Summary, Per-Anchor Forces: "Why some checks use one anchor and others the group." → Basis / One anchor / The group / Mixing them / Hilti PROFIS.
  5. Base Plate 1: "Rigid base plate, iterative neutral-axis solution." → Axes / Plate length.
  6. Anchor Design 1: "Tension positive, compression negative (sign convention matches Hilti PROFIS)." → Resultants / Highlighted row / Shear distribution (`c.frontDesc`, now escaped as it is HTML).
  7. Anchor Design 1: "Anchor forces are from a rigid-plate neutral-axis solve…" → Anchors / Concrete / Tension side / Biaxial.
  8. Anchor Design, Governing Tension Capacity: "Why the basis differs by mode." → Basis / One anchor / The group / Mixing them / Hilti PROFIS.
  9. Anchor Design, interaction: "Both forms are permitted by ACI 318-19 §17.8…" (was one `pre-line` paragraph) → Commentary / Governing / §17.8.2 (when a cut-off applies) / Comparing against Hilti PROFIS / Lower PROFIS values / Confirm.
  10. Anchor Design, interaction: "⚠ The two permitted interaction forms DISAGREE on pass/fail here:" → Forms / Reported / Engineer of record.
  11. Anchor Design, Installation Limits: "Anchor installation: TORQUED/UNTORQUED (input 2. Anchors)." → Spacing / Edge distance / Combinations.
  12. Shear Distribution 1: "ACI 318-19 Fig. R17.7.2.1b gives three assumptions… chosen by GEOMETRY, not preference:" (the `<br>&nbsp;&nbsp;` lines) → Case 1 / Case 2 / Case 3 / The figure's Note / Controlling case.
  13. Shear Distribution 1: "Welded to a common plate." → Per R17.7.2.1 / Applies to / Base plates / Changing it.
  14. Shear Distribution 1, figure caption: "Figure — ACI 318-19 Fig. R17.7.2.1b… Note the two different spacings:" → s₁ / s / Not shown / Reference only.
  15. Drawings: "One DXF file (AutoCAD R12, model space, full size in inches)." → Sheets / Layers / Export DXF / Title block. (The shared `SharedDxf.PRINT_NOTE` above it is not changed.)
  16. 3D View: lead "How to use this view:" → Mouse / Load arrows (combination name now escaped) / Anchors / Triad.
  17. 3D View: "Reinforcement, coloured as in the plans and the per-leg tables:" → Green / Red / Grey / Sphere / Blue-grey / Breakout bodies.
  18. Validation: "Each case reproduces a Hilti PROFIS 3.1.34 run (uploaded reports)." → Method / Colours / Units.
  19. Validation: "Important: the pedestal dimensions in these cases are reconstructed…" → Exact matches / May differ / Your project.
  20. Validation, CB Plaza Struct 2 v1 and v2 case box: new display-only `noteNL` next to the unchanged `note` (the `note` string is kept byte-identical; `noteNL` is drawn when present) → This tool / Expect.
  21. Validation, every case: "Why these rows differ:" as a real list (was `&bull; <b>k</b>: …<br>` lines).
  22. Validation, Foundation depth D: lead "The foundation depth D of the neutral-axis solver:" → What it is. / D = (5/6)·h_ef / Why that form. / Physically / Still an assumption.
  23. Validation, Foundation depth D: "Superseded: earlier versions used a fixed D = 10″ calibrated to CB Plaza alone." → Why it matched / Error / Legacy mode.
  24. Manual 0.2, list items: Post-installed anchors → Why not / Covered; Seismic design per ACI 318-19 §17.10 → Input / SDC C–F / Not computed / Engineer's; Anchor reinforcement design → Checked / Not done.
  25. Manual 0.3.1, warning: "The foundation depth D is a calibrated modeling assumption, not a code-specified value." → Calibration / Sensitivity / Input.
  26. Manual 0.6, note: "A DCR is only meaningful alongside the assumptions that produced it." → Example / Confirm.
- **Decision (pending engineer review):** the Manual's prose paragraphs (`{p:…}`) are document text and are left as paragraphs; only its notes, warnings and long list items are split. The PROFIS footnote lines ("* PROFIS reports this mode…") stay as footnotes. Notes under ~250 characters with short sentences are left as they are.
- **Governing provision:** none (display only).
- **Check case:** origin/main vs branch, headless, the 10 BPNL-1 states: `CC` (all results) JSON identical; the digit sequence of the input panel, every output tab, the Report tab and the printed report identical in all 159 texts; the "Notes / basis" appendix has the same B.n notes (13 in the default project).
- **How verified:** `node tests/check-syntax.mjs`; `tests/smoke/phone-layout.mjs --tool bpad`; `tests/smoke/project-library.mjs --tool baseplate`; `tests/smoke/lightpole-anchor-handoff.mjs`; 0 console errors. Screenshots before / after at 1440 and 390 px (Summary basis note, interaction note, foundation depth D, Report).
- **Other copies:** none.

## 2026-11-08 — PR: nl/bp-notes-3 (PR #1191: https://github.com/mlococo88/All-Structural/pull/1191) — BPNL-3: long notes on the Tension Rebar and Shear Rebar tabs (display only, no result change)
### BPNL-3. Tension Rebar / Shear Rebar tabs: long notes as a lead line and a list   [display only] [no result change]
- **Request / rule / helpers / Report handling:** as BPNL-1 and BPNL-2. Last part of the long-notes work for this tool.
- **Notes changed** (old opening text → new lead → item lead words). Exact before / after: the PR diff.
  1. Tension Rebar, figure caption: "Figure — ACI 318-19 Fig. R17.5.2.1a… both are dimensioned on it." → Placement / Development / Cone / Reference only.
  2. "Wide-U layout: n interior anchor(s) not restrained." → Why / Fix.
  3. "n of m anchors in tension have no effective leg within 0.5·h_ef" → Share / Pooling / Confirm / Wide-U layout (when it applies).
  4. "§17.5.2.1.1 credits a bar only where…" (BPMK-1 note) → Zone / Not credited / Distances below / "h_ef here is the ACTUAL embedment …″." (when h_ef is reduced). The combination name is escaped (`sbdEscB`) now that the note is HTML.
  5. "Limitation." → Lightly loaded / Load path / Review.
  6. "Piece set-out (enclosing layout)." / "Piece set-out (per-row layout)." → Set-out / Datum or Under moment / Creditable / Drawings.
  7. "Elevations are measured UP from the BOTTOM of the member…" (lead unchanged, so the Report's "Basis: see Note B.n" pointer still quotes it) → z_cross / Available / Required / Both sides / "worst DCR" / Effective.
  8. "n of m bars do not qualify as anchor reinforcement." → Outside the zone / Do not fit / Overstated / Fix.
  9. §17.5.2.1 compliance (`rebarCompliance`, both tabs): "Anchor reinforcement may replace the concrete breakout check only when…" → Automatic / Your confirmation.
  10. §17.5.2.1 compliance error box: "n geometric requirement(s) not satisfied and m detailing requirement(s) unconfirmed." → Not justified / Meanwhile.
  11. Development: "Development is N/A — no leg reaches the breakout cone." → Why / Not a pass / Fix.
  12. Development: "Per ACI Fig. R17.5.2.1a, anchor reinforcement is developed on BOTH sides of the breakout surface:" → Hooked or bent end / Straight end / Bends / Below.
  13. Rebar Layout: "n leg(s) violate cover or fall outside the pedestal." / "No tension reinforcement leg fits inside cover." → Limit / Driver / Capacity.
  14. Shear Rebar, figure caption: "Figure — application of hairpin reinforcement to concrete edges for shear load…" → Development / Note on the figure number / Reference only.
  15. "The leg-to-leg gauge is too wide for any leg to count." → Why / Fix.
  16. Closed ties: "Closed ties enclosing the anchor group (ACI 318-19 R17.5.2.1(b), Fig. R17.5.2.1b). Governing edge …" → Legs / (1) / (2) / (3) / Capacity.
  17. Hairpins: "Governing edge … taken from the same shear-breakout solve as the capacity check." → "lateral offset" / "behind" / Effective.
  18. "The hairpin bend is not marked as engaging the anchor rod." → Requirement / Without engagement / Confirm.
  19. Layout: "A hairpin is a DIRECTIONAL detail:" → Credit / Plan / Elevation; closed ties: "Closed ties enclosing the anchor group (§17.5.2.1(b), R17.5.2.1(b), Fig. R17.5.2.1b):" → Legs / Drawings. The combination name is escaped.
- **Decision (pending engineer review):** the "Why none / only n of the m bars are creditable" banner (`ineffCauseBanner`) is already a list of causes with their fixes and is left as it is. A "Fix:" item stays in its place in the list (not moved to the top), so each box keeps its order of facts.
- **Governing provision:** none (display only).
- **Check case:** origin/main vs branch, headless, the 10 BPNL-1 states: `CC` (all results) JSON identical; the digit sequence of the input panel, every output tab, the Report tab and the printed report identical in all 159 texts. One exception, not from this change: the 3D View text in one state differs only by the Plotly chart's axis labels, which had not finished drawing in the main run; the text before the chart is identical.
- **How verified:** `node tests/check-syntax.mjs`; `tests/smoke/phone-layout.mjs --tool bpad`; `tests/smoke/project-library.mjs --tool baseplate`; `tests/smoke/lightpole-anchor-handoff.mjs`; 0 console errors. Screenshots before / after at 1440 and 390 px (elevations note, tension figure caption, §17.5.2.1.1 crediting note).
- **Other copies:** none.

## 2026-11-08 — PR: nl/bp-leftpanel (PR #1199: https://github.com/mlococo88/All-Structural/pull/1199) — BPLS: the check summary as a left column from 1200 px (display only, no result change)
### BPLS. Check summary column on the left at 1200 px and wider   [display only]
- **Request (engineer, 2026-11-07/08):** add the left summary panel to the tools that have summary / result cards, as in Retaining Wall (RWDL #959, RWLB #984), Spread Footing (SFLB #988), Light Pole and Sign Post (LPLB #991, #994/#997) and Shear and Moment Diagrams (SMLS #1130).
- **What changed (screen only):**
  - At **1200 px and wider** a new left column `#bpadDashCol` (left of the input panel; **240 px** from 1200 to 1499 px, **280 px** from 1500 px) lists every check of the Summary tab (`allChecks()`): one compact chip per check: status dot, name, D/C (`fmtDCR`, as the Summary chips) and PASS / FAIL / N/A. Head: « button, "Checks", and "n FAIL" (red) or "max D/C" (green).
  - The input panel is 33 % of the width left beside the column (`calc((100% − column) × .33)`); the output panel takes the rest.
  - **Click a chip** (or Enter / Space: chips are buttons): opens and scrolls to the card that works the value, exactly as a Summary chip does (`bpadCardFor` → `bpadGoto`, D11), or the check's tab when no card is mapped.
  - « shrinks the column to a 42 px strip (vertical title and the count); » opens it.
  - When the output is withheld (validation blockers) the column says "No results: the output is withheld. See the message on the output tab."
  - **Below 1200 px nothing changes** (no column; tablet and phone layouts and order as before). The column is `noPrint` and hidden in print; the Summary tab, the Report and Print / PDF are unchanged.
- **Where (`BasePlateAnchorDesigner.html`):**
  - CSS: after the LAY-1 `@media screen and (max-width:899.98px){…}` block, the block starting `/* BPLS (2026-11-08, engineer: the check summary in a left panel` (`#bpadDashCol{display:none;}`, `@media screen and (min-width:1200px){…}`, `@media screen and (min-width:1200px) and (max-width:1499.98px){…}`, `@media print{ #bpadDashCol{display:none!important;} }`).
  - HTML: before `<div id="inputPanel">` inside `<div id="main">`: `<aside id="bpadDashCol" class="noPrint" aria-label="Check summary">` with `#bpadDashHead` (`#bpadDashTgl`, `#bpadDashTtl`, `#bpadDashCnt`) and `#bpadDash`.
  - JS, `buildOutput()`: `bpDashRender(true);` before the `return` of the blockers branch, and `bpDashRender(false);` after `if(window.katex) renderAllTex(pg);`. New after `buildOutput`: `const BPLS={key:"bpad_dashCollapsed_v1",…}`, `bpDashColl(v,save)`, `bpDashRender(blocked)` and a start-up IIFE that reads the key and wires «.
- **Formulas, factors, units, code references:** none changed (§4 does not apply). The column shows the same `allChecks()` values as the Summary chips.
- **Saved data (§5):** no key or format changed. New per-browser UI key **`bpad_dashCollapsed_v1`** ('1' = shrunk, '0' = open), tool-prefixed, written only when « / » is clicked, not part of the project, the autosave or the export.
- **Decisions (pending engineer review):**
  1. Breakpoints and widths as SFLB / SMLS: column from 1200 px, 240 px to 1499 px, 280 px from 1500 px.
  2. The Summary tab keeps its own chips and tables (it is a tab, not an always-visible block, so nothing is hidden when the column is open).
  3. The chips list what the Summary chips list (one per check, enveloped over the combinations); the governing combination and reference are in each chip's tooltip, not on the chip.
  4. Phone and tablet (below 1200 px) are unchanged, including the order (inputs first, then the output tabs).
- **Check case (default project):** 10 chips: Base Plate Bending 0.66 PASS, Bolt Bearing / Tearout (plate) 0.05 PASS, Concrete Bearing 0.37 PASS, Steel Tension 0.15 PASS, Pullout 0.11 PASS, Concrete Breakout (T) 0.26 PASS, Steel Shear 0.74 PASS, Concrete Breakout (V) 1.13 FAIL, Pryout 0.19 PASS, Combined T–V Interaction 1.33 FAIL; head "2 FAIL" — the same values as the Summary tab chips. Clicking Concrete Breakout (V) opens the Concrete Embedment tab at the card that works it.
- **How verified:** origin/main vs branch, headless, the 10 BPNL-1 states: input panel, every output tab, the Report tab and the printed report text identical; `CC` identical apart from the existing `__subJust` memo, which `allChecks()` fills on the Summary tab in main too. Layout at 1920 / 1440 / 1280 / 1024 / 390 px: no sideways scroll; column 280 / 240 / 240 / none / none px; at 1024 and 390 px the panels sit exactly as on main. Collapse writes `bpad_dashCollapsed_v1` = '1' and survives a reload. `node tests/check-syntax.mjs`; `tests/smoke/phone-layout.mjs --tool bpad`; `tests/smoke/project-library.mjs --tool baseplate`; `tests/smoke/lightpole-anchor-handoff.mjs`; 0 console errors.
- **Other copies:** none.

## 2026-11-08 — PR: claude/nl-bp (PR #1248: https://github.com/mlococo88/All-Structural/pull/1248) — BPNL-4: Report "where …" step notes over 300 characters as a list (display only, no result change)
### BPNL-4. Report worked steps: a long "where …" note as a lead and bullets   [display only] [no result change]
- **Request:** the open item of `fixlog/shared-report.md` (SNL, PR #1240): BasePlateAnchorDesigner "where …" lists, 8 over 300 characters, made from the tab's own variable lists, were one italic line in the Report. SNL made a step's note a list note `{ lead, items: [[lead, text] | text, …], action? }` (shared/steps.js), drawn by shared/report.js as a bold lead and bullets.
- **Where:** `bprStep(eb,id)` (Report, anchor `function bprStep(eb,id){`), its `note:`; new `bprWhere(vars)` right after it (anchor `/* BPNL-4 (2026-11-08): the "where …" note of a worked step`).
  - Before: `note:vars.length?('where '+vars.join('; ').replace(/\$([^$]+)\$/g,(m,t)=>SharedSteps.toText(t,{legacy:true}))).replace(/§(?=[A-Za-z])/g,'§⁠'):''`
  - After: `note:bprWhere(vars)`, with
    ```js
    function bprWhere(vars){
      const fix=t=>t.replace(/\$([^$]+)\$/g,(m,x)=>SharedSteps.toText(x,{legacy:true})).replace(/§(?=[A-Za-z])/g,'§⁠');
      if(!vars.length)return '';
      const str=fix('where '+vars.join('; '));
      if(str.length<=300)return str;
      const items=vars.map(fix);
      return 'where '+items.join('; ')===str?{lead:'where',items}:str;
    }
    ```
    A note of 300 characters or less is the same string as before. A longer one becomes lead "where" and one bullet per variable; the bullets are checked to rebuild the string exactly ("where " + bullets joined with "; "), else the string is kept.
- **Notes converted (default project, every combination worked):** Concrete bearing capacity; Effective embedment reduction; Step 2 — Basic single-anchor breakout strength V_b; Step 3 — Projected areas; Step 3 — Modification factors; Projected areas & modification factors (3 variants): 8 different notes in 18 steps. The other 41 different "where" notes (all ≤ 300 characters) are unchanged.
- **Governing provision:** none changed (the citations in the variable lists are the same text).
- **Check case:** default project, Report, "Concrete bearing capacity" (φ f_p = 0.65×0.85×4.00×1.50 = 2.76 ksi; DCR 1.017/2.76 = 0.368). Before (plain text): the step line, then ` (where A_1 = 400.0 in^2 (loaded area (grout footprint)); A_2 = 900.0 in^2 (largest supporting area …, 1V:2H frustum within the pedestal height H); √(A_2/A_1) = 1.50 (≤ 2.0); φ = 0.65 (bearing on concrete); basis = f_p / φf_p (small eccentricity: …; DG1 uniform block f_p = P/(B(N−2e)) for e > N/6))` on the same line. After: the step line ends at "= 0.368"; then the indented lines `where`, `• A_1 = 400.0 in^2 (loaded area (grout footprint))`, `• A_2 = 900.0 in^2 (…)`, `• √(A_2/A_1) = 1.50 (≤ 2.0)`, `• φ = 0.65 (bearing on concrete)`, `• basis = f_p / φf_p (…)`.
- **How verified:** origin/main vs branch, headless Chromium, default project: `computeAll()` JSON identical; the text of every tab identical; the Report `.rp-doc` textContent, `SharedReport.text(doc)` and `text(doc, { legacy: true })` with the same digit sequence; of the 100 `.rp-step` elements 18 differ, each only in its note markup; 0 console errors, 0 KaTeX errors. `tests/bpad-circle.mjs` section 1 (40 projects): `computeAll`, every combination's capacities, `allChecks()`, validation and the print-report text identical; the Report-tab model differs only in the converted notes (577 list notes; each, written back as "where " + bullets joined with "; ", equals main's string; the model is then identical in all 40); sections 2a / 2b pass. Tests: `node tests/check-syntax.mjs`, `node tests/engine/run.mjs`, `tests/bpad-profis.mjs` (results same), `tests/smoke/phone-layout.mjs --tool bpad`, `tests/smoke/project-library.mjs --tool baseplate`.
- **Other copies:** none.

## 2026-11-10 — PR: claude/bpad-asm-notes (PR #1300: https://github.com/mlococo88/All-Structural/pull/1300) (BPASM) — assumptions and decisions stated as notes on the tabs and in the Report (CLAUDE.md §6, engineer's rule 2026-11-10)   [display / text only; no result, saved key or format change]
- **Engineer (2026-11-10, #1284):** every assumption or decision is stated in the tool where it applies (the tab card and the matching Report section), saying what the code does and citing the provision, without "pending engineer review".
- **Audit:** every "Decision(s) (pending engineer review)" and every engineer's decision / definition in this file (F7, rod compression basis, BP-X4, BP-X9, BP-C1–C3, BP-M1, BP-H1, TR-H1, SFB-1, BC-1–BC-9, OWN-1, BPDW, BPAL, BPHT, BPH1, BPH2, BPM1–BPM7, BPL2–6, BPHD, BPLS, BPNL-1–4) and the PR bodies they link (#917–#978 read for the decisions), checked against the tool's notes and the code. The table is in the PR. The Report is built from the output tabs (`buildPrintReport` → `renderTab`), so a note on an output-tab card or worked step is also in that card's Report section; the Drawings tab is never in the Report.
- **Where (anchor = the text before the change; exact before / after in the PR diff):**
  1. `plateBending()`, BPM3 step "Compression side — biaxial bearing", var `rule`. Before: `… the larger of the per-axis DG1 thickness and this one (decision pending engineer review)`. After: `… and this one (conservative); the elastic bearing field has no stress cap, so σ_max may exceed φf_p where DG1 would spread the pressure plastically` (pending wording removed; BPM3 decision stated).
  2. `plateBendingLTS()`, step "Circular base plate — bending line at the pole face", `ref`. Before: `AASHTO LRFDLTS 2nd Ed., base plates of double-nut connections (bending-line method; article to be confirmed)`. After: `bending-line method at the pole face, double-nut base: an engineering method (common practice), not an AASHTO LRFDLTS article; LRFDLTS 1st Ed. (2015, 2017 Interim) Art. 5.6.3 only requires the base-plate thickness to be considered` (the wording the engineer chose for the same method in Light Pole, 2026-11-02, LP fixlog; Art. 5.6.3 read in the LRFDLTS PDF in /home/user/structural_references, p. 5-7). **Code-reference text change, called out (§4); no value changes.**
  3. `comboCapacities()`, BPH1 step "Inclined shear — each edge for its own component", var `rule`: + `The perpendicular and parallel components on one edge are not combined by an interaction: each is checked alone, as R17.7.2.1 describes` (BPH1 decision 2).
  4. `plateBending()`, BPH2 step "Column eccentric on the plate" (`eccStep`), vars: + `q`: the DG1 bearing stress of that axis; with e ≤ N/6 the trapezoid peak over the full length, so the far side is loaded by the peak as well (conservative) (BPH2 decision 2; `dg1Uniaxial()` sets Y = L and q = peak for e ≤ L/6); + `T`: the shear at the column centroid also twists the anchor group (e_xV_y − e_yV_x added to T) (BPH2 decision 1; `bpColEccCombo()`).
  5. `buildPlateTab()`, card "1. Circular Base Plate — Model": with e_x or e_y ≠ 0, + ` Column eccentricity: the moment P·e and the torsion from the shear reach the anchor rods; the bending line is taken with the pole concentric with the bolt circle.` (BPH2 decision 4). `validateInputs()` warning: `is carried to the anchors and the bearing, but` → `is carried to the anchor rods (a circular plate has no bearing block), but` (**wrong wording corrected**: a circular plate requires an open stand-off and has no bearing check).
  6. `sideFaceBlowoutEdges()`, step "Side-face blowout — every edge closer than 0.4h_ef", var `rule`: + `In the tension envelope of the T–V interaction the side-face blowout ratio is not taken below the whole group's ΣT on the nearest edge's φN_sb (conservative)` (BPM1 decision; `sfbEnvDem` in `comboCapacities()`).
  7. `bpSeisBannerText()` (Summary banner, Report Summary notes), shear sentence: `(no reduction).` → `(no reduction; the §17.10.6.1 20 % exemption is not taken). Anchor reinforcement in SDC C–F (§17.10.4) is not checked by this tool: it is the engineer's.` (BPM5 decisions 2 and 4).
  8. `shearBreakout()`, Step 4 var ψ_ec,V. Before: `shear eccentricity (e'_V = 0 for this model)`. After: `shear eccentricity: e'_V = 0, the anchors of the row take equal shares of the shear (with torsion the torsion step applies ψ_ec,V, §17.7.2.3, to φV_cbg)` (BPM7 open item stated; the old "for this model" was not true under torsion, where BPM7 applies ψ_ec,V after this step).
  9. `tensionBreakoutGroup()` and `shearBreakout()`, var φ (Condition A): `(intercept check passes)` → `(the intercept check credits at least one bar)` / `(… at least one leg)` (F7 "Decision taken").
  10. `levelingNutCheck()`, Step 5 var `n`. Before: `restraint level of the anchor plate (PROFIS default 0.5)` (also shown for a clamped stand-off, where n = 0). After: entered override → `(entered)`; clamped → `restraint level of the anchor plate: 0 for a clamped stand-off, as PROFIS 3.1.36 (engineer decision 2026-10-16)`; otherwise as before (**wording corrected** to what `standoffParams()` does, BP-C1).
  11. `buildDrawingsTab()`, DXF note list: + item `Sections:` A-A and B-B are cut through the plate centre with every anchor and bar projected; the movable section cuts of the input drawings are not used; the breakout surfaces are not drawn (BPDW decisions 3, 4).
- **Formulas, factors, units, code references in calculations, saved data:** none changed (§4, §5). Item 2 changes the cited basis text of a step only.
- **Check case:** default project with e_y = 3 in, e_x = 2 in, P = −300 kip: Base Plate tab, step "Column eccentric on the plate": the vars now list q and T; plate DCR and every value as before. Default project with SDC D: Summary banner ends "… (no reduction; the §17.10.6.1 20 % exemption is not taken). Anchor reinforcement in SDC C–F (§17.10.4) is not checked by this tool: it is the engineer's."; breakout 0.352 as before.
- **How verified:** main vs branch, headless (`tests/lib.mjs openPage`), 11 projects (default; eccentric column; inclined shear; side-face blowout case of BPM1; SDC D; tension rebar; hairpins; torsion; clamped and unclamped stand-off; round pier + circular plate + bolt circle with e_x = 1 in): `computeAll()` and `allChecks()` JSON identical; the text of every tab (3-D excepted), the input panel, the printed report and the Report model `bprModel()`: the digit sequence of main is kept in order in the branch (about 193,000 digit groups), the only added digits being the note text (17.7.2.1, 17.7.2.3, 17.10.6.1, 20 %, 17.10.4, DG1, N/6; clamped: 0, 3.1.36, 2026-10-16; circular plate: 1st Ed., 2015, 2017, 5.6.3) and the only removed ones "2" of "2nd Ed." and "0.5" of the clamped-stand-off n note; 0 console errors. `node tests/check-syntax.mjs`; `tests/bpad-circle.mjs` and `tests/bpad-profis.mjs` (identity sections report only the changed step texts; every other section passes); `tests/anchor-parity.mjs` PASS; smoke `phone-layout --tool bpad`, `project-library --tool baseplate`, `lightpole-anchor-handoff`: pass. 390 px: no sideways scroll on the Base Plate and Drawings tabs.
- **Other copies:** none.
- **Open items:** none new.

## 2026-11-10 — PR: claude/handoffs-card-baseplate (PR #1369: https://github.com/mlococo88/All-Structural/pull/1369) — Project tab: "Shared project info and hand-offs" becomes "Hand-offs" with Receive / Send groups, status and last received / sent; "Send result to Light Pole" moves there from the anchor-group bar (HOC; engineer decision 2026-11-10: the hand-off card on the Project tab in every tool)   [display only; no computed value, payload, storage key or saved-data format change]
- **Where:** `BasePlateAnchorDesigner.html`, `<div class="sec" id="projMetaBtns">`: title `Shared project info and hand-offs` → `Hand-offs`; a note; "Receive from other tools": Shared project info (`#btnUseProjMeta`), Support reactions from Steel Beam Design (`#btnPullMemberReactions` with `#bxMrNew`; new `<span id="bxMrSt">`; `#bxMrSrc` as Last received), Anchor groups from Light Pole and Sign Post (`#btnPullAnchorGroup` with `#bxAgNew`; new `#bxAgSt`; `#bxAgSrc`), Hand-off file (`#btnImportMemberReactions`, `#bxMrFile`: either channel, as before); "Send to other tools": Shared project info (`#btnShareProjMeta`), Anchor group results to Light Pole and Sign Post (new host `#bxAgResHost`, new `#bxAgResSent`). Every button keeps its id, markup and handler.
- `bpGroupBar()`: the block `if(S.bxSrc && S.bxSrc.anchorGroup){ const b=el("button",null,"Send result to Light Pole"); … host.appendChild(b); }` → `if(bpHoRes(host) && document.getElementById("bxAgResHost")){ …link "Send/receive data: Project tab → Hand-offs" (data-go-ho) in the bar… }`. New `bpHoRes(fallback)` creates the same button (same id, title, `bxAg.sendResult(true)`) in `#bxAgResHost` when an anchor-group hand-off was imported, else the note "Not available: …"; called at load (setTimeout 0) as well. New `bpHoSent()` ("Last sent": read only, `bridgeSuite.v1.anchorGroupResult` when its producer is this tool) and a click listener for `[data-go-ho]` (`bpadSetInTab("project",true)` and the card scrolled into view).
- Both `refreshBar()` (memberReactions, anchorGroup): `sl.textContent=sourceLine();` → `sourceLine()+'.'` or `'none.'`, plus the status line ("new data available." = `BridgeXfer.isNew(CH,RID)`, the marker's test / "no new data since the last pull." / "nothing available (…)").
- CSS after `#prjPane .prjGrp button{…}`: `#projMetaBtns .prjGrp`, `.prjGrp>b`, `.hoFrom`, `.hoGrp`.
- **HANDOFF.md** §4.12: the button's place.
- **Provisions:** none. **Check case:** main vs branch probe (Steel Beam sends member reactions, Light Pole sends anchors; Base Plate: Use shared project info → Pull from Steel Beam → Import → Pull from Light Pole (all groups) → Import → Send result to Light Pole → Share project info): all 15 localStorage keys byte-identical (ISO times normalised), incl. `anchorGroupResult`, `anchorGroup.adopted.basePlate`, `memberReactions.adopted.basePlate`, `projectMeta.adopted.basePlateAnchor` and the saved project; the three dialog texts and the review identical.
- **Saved data (§5):** none.
- **Decisions (pending engineer review):** (1) "Send result to Light Pole" moves from the anchor-group bar under the header to the card; the bar keeps a link "Send/receive data: Project tab → Hand-offs" while the button exists. (2) The one "Import hand-off (JSON)" (either channel) is its own row. (3) "Last sent" is read from the channel key in this browser (no new record).
- **Other copies:** none.

## 2026-11-18 — BCSQ: circular pier — selectable model "Exact circle" (default) | "Equivalent square — chord through the anchor row" | "Inscribed square (0.707D)", with derivation, plan figure and a three-way comparison (engineer request 2026-11-18) (PR: claude/bp-circ-square, PR #1638: https://github.com/mlococo88/All-Structural/pull/1638)

### BCSQ. `conc.circModel` = "exact" | "chord" | "inscribed"   [§4: new calculation option; existing projects unchanged (default "exact")] [saved data: one new optional field]
- **Request (engineer, 2026-11-18):** for a circular pier (conc.shape "circle", diameter D) a per-project choice of how the pier is modelled for the anchor concrete checks: (a) the exact circle (current behaviour, default); (b) the engineer's method from a sketch: the side of an equivalent square is the chord of the pier circle drawn through the anchor row nearest the edge being checked (the red line); (c) the inscribed square, side D/√2. Show the worked derivation, a plan figure and a comparison of the three; the selected method drives the checks.
- **Governing provision:** ACI 318-19 §17.6.2.1 (A_Nc, Fig. R17.6.2.1(b)), §17.6.2.1.2 (h_ef reduction, three or more edges within 1.5h_ef), §17.6.2.4 (ψ_ed,N), §17.6.4 (side-face blowout), §17.7.2.1 / §17.7.2.1.2 / Fig. R17.7.2.1(b) (A_Vc, narrow member, Cases 1–3), §17.7.2.4 (ψ_ed,V), §17.7.3 (pryout). **No equation, factor or unit changed**: the squares go through the existing rectangular-pedestal code with a pedestal s × s; the exact circle keeps the BC-2 … BC-9 code.
- **Interpretation of (b), recorded as Decision BCSQ-1, pending engineer review** (the sketch shows one chord; this is how it is applied to every edge):
  ```
            +y edge of the square for +y (side s_+y)
        ┌───────────────────────┐            o_d  = signed offset, from the pier centre, of the outermost
       /│      ●─────────●      │\                  anchor row parallel to edge d (max x for +x, min x for -x, ...)
      | │      │         │      │ |          s_d  = 2·√(R² − o_d²) = the chord of the circle along that row
      | │      │    +    │      │ |   ← red: chord through the row nearest the +x edge (x = o_+x), length s_+x
      | │      │         │      │ |          the square s_d × s_d is CONCENTRIC with the pier, so at that row the
       \│      ●─────────●      │/           side edge distances equal the true ones (chord ends on the circle)
        └───────────────────────┘            c_a,d = s_d/2 − o_d (toward +x / +y), s_d/2 + o_d (toward −x / −y)
  ```
  - BCSQ-1a: a check toward one edge — shear breakout toward +x, −x, +y or −y (every Fig. R17.7.2.1b case, the §17.7.2.1(c) parallel check of that edge, the BPH1 component checks and the BC-3 torsion sweep, which all go through `shearCases` / `shearBreakout`) — uses the square of that edge's direction, s_d (its c_a1 and its side distances c_a2).
  - BCSQ-1b: the checks that involve every edge at once — tension breakout (A_Nc, ψ_ed,N, the rectangular §17.6.2.1.2), pryout (from the same cone) and side-face blowout — and the c_a values reported for the group use the **smallest** s_d (conservative).
  - BCSQ-2 (both squares): the circHefReduce option (§17.6.2.1.2 by analogy, BC-6 … BC-9) governs the exact circle only; for a square the rectangular §17.6.2.1.2 rule applies normally (three or more edges within 1.5h_ef → h′_ef = max(c_a,max/1.5, s/3)), as for any rectangular pedestal. The selector stays visible ("h_ef for a circular pier (exact circle only)") because it drives the exact-circle column of the comparison.
  - BCSQ-3 (both squares): concrete bearing A_2 (§22.8), the installation edge distance (§17.9) and the pier cage (BC-5: bars and ties on the true circle, Condition A / substitution) stay on the true circle.
  - BCSQ-4 (both squares): every anchor must lie strictly inside the square used for the tension checks; otherwise the input is blocked with a message to use "Exact circle".
  - **Finding for review:** in the worked case below the chord square (s² = 1152 in²) is LARGER than the pier cross-section (πR² = 1017.9 in²), and the rectangular §17.6.2.1.2 rule then raises A_Nc/A_Nco: the chord square gives φN_cbg 50.29 kip against 30.04 kip for the exact circle (+67 %, less conservative). The card shows a warning whenever s_T² > πR².
- **Saved data (CLAUDE.md §5).** New optional field `conc.circModel`, NOT added to `defaultState()`: it is written only when the user picks a method in the select, so a project that never picks one saves exactly as before (tests/smoke/list-input.mjs --part bpad vs origin/main: saved data identical). `bpCircModel()` reads a missing field (every save before BCSQ) or anything but "chord" / "inscribed" as "exact": results unchanged (tests/bpad-circsq.mjs §1, 6 round-pier saves, origin/main vs this branch). No key renamed, no format changed. The shape setter rect → circle and the `anchorGroup` hand-off into a design that was not a round pier delete the field (= "exact"; as they set `circHefReduce = "lesser"`); a receiving round pier keeps its stored choice.
- **Where (anchor text → change):**
  1. `defaultState()`, conc, after `shape:"rect", D:36, circHefReduce:"lesser",` — a comment describing `circModel` (the field itself is not a default).
  2. New helpers after `function bpPierPts(pts){` (anchor `BCSQ (2026-11-18, engineer request): CIRCULAR PIER MODELLING METHOD`): `bpCircModel()`, `bpCircCalc()` (= circular pier AND "exact"), `__bpSqDir`, `bpEqSquares()` (o_d, s_d, c_a,d, smallest s, inscribed s, `inside(s)`), `bpSqSteps(kind, dir)` (worked step), `bpSqSide()`, `bpPedDims()` ({Bx,By} or {s,s}), `bpWithSqDir(nm, fn)`.
  3. `anchorGeom()`: before `let ca_x_pos = C.Bx/2 - (xmax + px);` (and the three others with C.Bx / C.By) — after `const PD=bpPedDims(); let ca_x_pos = PD.Bx/2 - (xmax + px);` …; the ray-to-circle c_a block `ca_x_pos=ray(1,0); …` now runs only `if(bpCircCalc())` (g.circ, the radial c_a, is still computed for every circular pier).
  4. Exact-circle gates `bpCircPier()` → `bpCircCalc()` in: `hefEffective()` (`return bpHefCirc(...)`), `tensionBreakoutGroup()` (the BC-8 "lesser" branch and `const cir=…`), `breakoutExtents()` (the disc branch), `sfbEdgeDemand`-style demand (`sideFaceBlowoutCirc(combo,false)`), `shearCases()` (`return shearCasesCirc`), `computeAll()` (`const ca_minT=`), `comboCapacities()` (`sideFaceBlowoutCirc` / `shearBreakoutCirc` choices and the BPH1 `if(!combo.tors && !bpCircCalc())`), `drawBreakout()` (BC-8 pick). Not changed (stay on the true circle): `bearingCheck` kFit, `bpCageOn`, `conditionA`, `installLimits`, the validation circle check, drawings, DXF, 3-D, PROFIS export.
  5. `breakoutExtents()`: before `let ex1=-C.Bx/2 - pxo, ex2=C.Bx/2 - pxo, ey1=-C.By/2 - pyo, ey2=C.By/2 - pyo; if(C.ca_override){` — after `const PD=bpPedDims(); let ex1=-PD.Bx/2 - pxo, …; if(C.ca_override && !bpCircPier()){` (the c_a override never applies to a circular pier, as in `anchorGeom`).
  6. `shearCases()`: before `const caLead = edgeName==="+x"? g.ca_x_pos : …` — after `const gL = bpWithSqDir(edgeName, anchorGeom); const caLead = edgeName==="+x"? gL.ca_x_pos : …`.
  7. `shearBreakout()`: before `const edgeList=[ {name:"+x", ca1:g.ca_x_pos, ca2:Math.min(g.ca_y_pos,g.ca_y_neg)}, …` — after `const gOf = bpCircModel()==="chord"? (nm=>bpWithSqDir(nm, anchorGeom)) : (()=>g); const gE={…}; const edgeList=[ {name:"+x", ca1:gE["+x"].ca_x_pos, ca2:Math.min(gE["+x"].ca_y_pos,gE["+x"].ca_y_neg)}, …` and `function evalEdge(e, parallel){ const g=gE[e.name]; …` (for every other case gE[·] is the same object as g). Steps: `steps:[ {title:"Step 1 — …` → `steps:bpSqSteps("V",String(gov.name).split(" ")[0]).concat([ … ])`.
  8. `tensionBreakoutGroup()`: `const circSteps=!cir? [] : [...]` → `const circSteps=!cir? bpSqSteps("T") : [...]`.
  9. `drawBreakout()`: the pedestal rectangle uses `bpPedDims()` and, for a circular pier on a square, the true circle is drawn dashed.
  10. Input (Pedestal, anchor `fRow(body,"Pier diameter D"`): new select "Circular pier modelled as" (Exact circle (default) | Equivalent square — chord through the anchor row | Inscribed square (0.707 D)); edge-distance readout and the circular-pier note per method. Validation (anchor `An anchor lies on or outside the pier circle`): BCSQ-4 block.
  11. Input & Schematics tab: new card `iePierModel` "Circular Pier — Modelling Method" (`bpCircModelCard`): the selection and decisions, the worked derivation of both squares (R, o_d, s_d, c_a,d, s_T; s = D/√2 and its c_a), the plan figure (`bpCircModelFigure`: circle, anchors, red chords, chord square(s), inscribed square, selected one solid), and the comparison table (`bpCircCompare`: the whole design worked once per method — s, c_a,min, h_ef, A_Nc/A_Nco, ψ_ed,N, N_cbg, φN_cbg, c_a1/A_Vc, φV_cbg of the combination with the largest breakout ratio, governing DCR of all checks; the state and CC are restored). The Report prints it with the Input & Schematics tab; the Concrete Embedment breakout cards link to it ("Worked in: → Input & Schematics · Circular Pier — Modelling Method"), and their worked steps start with the equivalent-square step.
- **Check case (hand-checked; tests/bpad-circsq.mjs §2):** Ø36 in pier (R = 18), 4 × 1 in F1554 Gr 55 heavy-hex headed anchors at (±6, ±6) (12 in square pattern centred), h_ef = 12 in, f′c = 4 ksi cracked, H 60 in, no supplementary reinforcement, uplift 40 kip (10 kip per anchor, e′_N = 0), V_x = 10 kip.
  - **Exact circle (default; unchanged):** c_a,min = 18 − 6√2 = 9.5147 in; the 1.5h_ef squares cover the disc → A_Nc = π·18² = 1017.88 in². h_ef "lesser" (BC-8): full h_ef = 12: A_Nco = 1296, N_b = 16·√4000·12^(5/3) = 63.648 kip (§17.6.2.2.3), ψ_ed,N = 0.7 + 0.3·9.5147/18 = 0.85858, N_cbg = (1017.88/1296)·0.85858·63.648 = 42.920 kip, **φN_cbg = 0.70·42.920 = 30.04 kip**; reduced (c_a,max 12, s 16.97 → h′_ef 8): A_Nco 576, N_b 34.346, ψ_ed,N 0.93787 → φN_cbg 39.85 kip; lesser → 30.04 kip (full governs).
  - **Chord square:** o = ±6 for all four edges → s = 2√(18² − 6²) = 2√288 = 33.941 in (all equal); c_a = 33.941/2 − 6 = 10.971 in on every side (= the true distance along the row to the circle). Four edges within 1.5·12 = 18 → §17.6.2.1.2: h′_ef = max(10.971/1.5, 12/3) = 7.314 in; A_Nc = (12 + 2·10.971)² = 33.941² = 1152.0 in²; A_Nco = 9·7.314² = 481.41 in²; ψ_ed,N = 0.7 + 0.3·10.971/10.971 = 1.000; N_b = 24·√4000·7.314^1.5 = 30.023 kip; N_cbg = (1152.0/481.41)·1.0·30.023 = 71.843 kip, **φN_cbg = 50.29 kip**. Shear toward +x: Case 1 c_a1 = 10.971 (front row), Case 2 c_a1 = 22.971 (rear row) → φV_cbg 17.19 kip (Case 2).
  - **Inscribed square:** s = 36/√2 = 25.456 in; c_a = 12.728 − 6 = 6.728 in; h′_ef = max(6.728/1.5, 4) = 4.485 in; A_Nc = 25.456² = 648.0 in²; A_Nco = 9·4.485² = 181.06 in²; ψ_ed,N = 1.000; N_b = 24·√4000·4.485^1.5 = 14.419 kip; N_cbg = (648.0/181.06)·14.419 = 51.603 kip, **φN_cbg = 36.12 kip**. Shear toward +x: Case 1 c_a1 6.728, Case 2 18.728 → φV_cbg 11.29 kip.
  - Governing DCR of all checks (this one combination; combined T–V interaction governs): exact 2.041, chord 1.148, inscribed 2.002 — the comparison table on the card.
  - Per-direction squares (plate offset x = +3 in; rows at x = +9, −3, y = ±6): s_+x = 2√(324 − 81) = 31.177, s_−x = 2√(324 − 9) = 35.496, s_±y = 33.941 in; tension square s_T = 31.177 (c_a,+x = 6.588, c_a,−x = 12.588); shear toward +x: c_a1 = 6.588, c_a2 = 9.588 (square 31.177); toward −x: c_a1 = 35.496/2 − 3 = 14.748, c_a2 = 11.748 (square 35.496).
- **How verified:** `node tests/bpad-circsq.mjs` (new) PASS: §1 6 round-pier saves without the field, origin/main vs this branch, identical computed results; a save without the field = "exact"; §2 the hand case above for all three methods (c_a, h_ef, A_Nc, A_Nco, ψ_ed,N, N_b, N_cbg, φN_cbg to 1e-6; shear Case 1/2 c_a1); §3 the per-direction squares; §4 the card renders, restores S and CC, the comparison computes all three, the Report contains the card and the worked step, the BCSQ-4 block, every worked line typesets in KaTeX. `node tests/bpad-circle.mjs`, `node tests/bpad-profis.mjs`, `node tests/anchor-parity.mjs`, the tool's smokes and `node tests/check-syntax.mjs` PASS (results in the PR).
- **Other copies:** none (shared/anchor-geom.js not changed).
- **Open items:** Decisions BCSQ-1 … BCSQ-4 pending engineer review (PENDING.md §1); the finding that the chord square can be less conservative than the exact circle.

## 2026-12-08 — BPDW2: Drawings tab — dimension and leader arrowheads (LDRA), dimensions to 1/16 in with closing runs (DIM16), no leader through a text (LDRO), section fills (SFIL), sheet selection for print and DXF (SBSEL); the Steel Bridge drawing upgrades carried over (note from the steel-bridge chat, 2026-12-08)   [display and export only; no computed result changes]
- **Request:** the two 2026-12-08 notes from the steel-bridge chat in `pending/BasePlateAnchorDesigner.md` (drawing upgrades (1)–(4); sheet selection). Done with the opt-in flags already in `shared/dxf.js` (not changed). Not applicable here: SBTB (this tool's title block is already 1.0 in on its 17 × 11 sheets); (5) DXUN (nothing to do, as the note says). The bookmarked PDF (7) is a separate item (see Open items).
- **Where (all in `BasePlateAnchorDesigner.html`, the Drawings tab code, anchor `DRAWINGS tab (BPDW, 2026-11-06`):**
  1. New helpers after `function bpdwIn(v){` (anchor `/* BPDW2 (2026-12-08, DIM16`): `bpdwIn16(v)` = `SharedDxf.frac(Math.round(Math.abs(v)*16)/16,16)+'"'` (dimension text, inches to 1/16); `bpdwArrow(D,l,tip,from)` (a copy of Steel Bridge's `SBDDrawings.arrow`: an opaque SOLID triangle `D.solid(l,[tip, base ± w·n],{opaque:true})`, 0.75 h long, 0.3 h each side, never longer than the leader); `BPDW_FILL` (concrete `#8f9aa5` ACI 8, grout `#b9935a` ACI 43, plate `#2f6db3` ACI 152: the Steel Bridge concrete / appurtenance / steel colours) and `bpdwFillMode()` (localStorage `bpad_dwgFill_v1`: `'off'`, else `'color'`).
  2. `bpdwBuild`: before `const D=SharedDxf.drawing({prefix:'BP-',fmt:bpdwIn}), SH=[], p=S.proj||{};` → after `const D=SharedDxf.drawing({prefix:'BP-',fmt:bpdwIn16,close:true,dimArrows:true}), SH=[], p=S.proj||{};` plus `fillOn` and `fillQ(kind,pts)` (one bg SOLID `{bg:true,color,opacity:0.5}` on `BP-<CONCRETE|GROUT|PLATE>-FILL`).
  3. `dimVs` (a short vertical dimension with its text beside it): `lab+' = '+bpdwIn(Math.abs(y2-y1))` → `lab+' = '+D.fmt(Math.abs(y2-y1))`.
  4. Leader arrowheads (each leader line unchanged; `bpdwArrow(...)` added after it, tip on the part): plan bolt-circle leader (tip on the bolt circle), plan circular-pier c_a,min line (both ends: anchor and pier edge), plan column leader (tip on the column), Section B-B nut / washer and head callouts, anchor-detail callouts (anchor `D.line(L.ldr,xa,z,lx,yl);`).
  5. LDRO: the bolt-circle callout (plan) had its second line "ANCHOR 1 AT θ° CCW FROM +X" under the shelf, where the sloped leader crossed it: both lines now above the shelf: `y2+0.04*P` → `y2+0.21*P` (main line), `y2-0.13*P` → `y2+0.05*P` (second line). The other leaders crossed no text in the five layouts of the new smoke (default; bolt circle; circular pier; round HSS column on a circular plate with eight anchors and a clamped stand-off; a 24 × 24 plate on a 40 × 40 pedestal).
  6. SFIL: in `section(view,x0,P)` before `D.rect(L.conc,X(-span/2),0,X(span/2),zc);` the fills of the concrete rectangle, the grout (the same 1:1-tapered or vertical outline) and the plate; in the anchor detail sheet after `const zc=C.H, zBot=st.zEnd-3, …` the concrete (to the break line), grout and plate pieces. Written before the outlines (behind them in the DXF too). The plan and the notes sheet are not filled (no cut).
  7. SBSEL: `BPDW` gains `sel:new Set()` (in memory, not saved); new `bpdwRange(t)`, `bpdwRuns(ns)`, `bpdwSubsetDXF(D,list)` (as Steel Bridge `subsetDXF`: the sheets' own entity ranges into a fresh `SharedDxf.drawing()` with the full set's layers, linetypes and dimension styles; each sheet at its model-space place and its "n OF N" of the full set). `buildDrawingsTab`: buttons "Print selected (n)" `#bpdwPrintSel`, "Download DXF of selected (n)" `#bpdwDxfSel` (file `<project>_sheets_1_3.dxf`), the "Section fills" select `#bpdwFill`; above the sheet index a bar (n of N selected · All · None · Sheets [range] Tick); a checkbox column in the index (header box all / none); a click on a box or label no longer previews the row's sheet. Print sheet / Print all sheets / Download DXF (full set) unchanged.
  8. The Drawings tab note (BPNL list) gains "Dimensions:", "Leaders:", "Section fills:", "Selection:" lines (CLAUDE.md §6: the choices stated in the tool).
- **Judgment calls (stated on the tab):** dimensions in inches (not feet-inches as the bridge sheets: base plate and pedestal sizes are detailed in inches) to the nearest 1/16 in; texts, tables and schedules keep `bpdwIn` (exact 1/16 as a fraction, else two decimals), so a dimension can read 4 1/4" where the schedule reads 4.23"; fills Colour / Off only (no hatch mode), default Colour, remembered per browser (key `bpad_dwgFill_v1`, prefixed, written only for Off; not in the project file); the sheet selection is not saved.
- **DXF output changes (deliberate):** every DIMENSION has the arrow style `SDA<k>` (DIMASZ 0.75 h / k, DIMTSZ 0) and SOLID arrowheads in its block; dimension texts to 1/16 in (default project: `PROJ. = 4.23"` → `PROJ. = 4 1/4"`, `L = 16.23"` → `L = 16 1/4"`); 9 leader-arrow SOLIDs on BP-LEADER (default project); with fills on, 6 SOLIDs on the new layers BP-CONCRETE-FILL, BP-GROUT-FILL, BP-PLATE-FILL (sheets 2 and 3). No DXF baseline exists for this tool. The Project tab's Export DXF (DX-1) is a different drawing and is unchanged.
- **Governing provision:** none (drawing only; no value computed or changed).
- **Check case (default project):** sheet 3 at 4" = 1'-0" (k = 3, h = 0.3 in): leader arrowheads 0.225 in long (0.075 in plotted); rod projection above the concrete 4.23 in (shown as 4.23" in the schedule) → × 16 = 67.7 → 68/16 = **4 1/4"** on the `PROJ.` dimension. Sheet 2: plate 18" chain `3" | 12" | 3"` (no repeated run, so no sum note).
- **How verified:** `node tests/smoke/bpad-drawings.mjs` (new): arrowheads on every dimension and leader, no decimal dimension text, no leader in or through a text in five layouts, fills on / off (off = on minus the fill SOLIDs), selection (print exactly sheets 1 and 3, DXF of selected valid with only those sheets, kept across a redraw, range, None, full-set DXF unchanged), no console errors. Before / after sheet screenshots checked. `node tests/smoke/dxf-print-sheets.mjs --tool bp` passes (print pages, scale measured on the PDF). `node tests/smoke/list-input.mjs --part bpad`: results and saved data identical; the page text of the Drawings tab differs (the new buttons and note), a display-text difference as RLI; the baseline is not edited here.
- **Saved data (§5):** none of the project / autosave / export changed; one new per-browser key `bpad_dwgFill_v1` (prefixed for this tool).
- **Other copies:** none.
- **Open items:** the bookmarked PDF of the calculation report (shared/report-pdf.js) stays in the pending log.

## 2026-12-08 — BPPDF: Report tab "Save PDF" — the calculation report as a bookmarked PDF (shared/report-pdf.js, as Steel and PS Bridge PDFX; note (7) from the steel-bridge chat, 2026-12-08)   [display only; no computed result changes]
- **Where (`BasePlateAnchorDesigner.html`):**
  1. Script tags: after `<script src="shared/report.js"></script>` added `<script src="shared/report-pdf.js"></script>` (jsPDF 2.5.1, svg2pdf.js 2.2.3, MathJax 3.2.2 and the fonts are loaded by that file on the first click only, pinned there; the libraries approved for the report PDF 2026-11-30).
  2. `bprReportTab`, after `BPRP.doc=BPRP.api.doc; bprWire(host);`: `if(window.SharedReportPdf) SharedReportPdf.attach(host,M,{file:((S.proj&&S.proj.name)||'baseplate')+'-report'});` — a "Save PDF" button in the report bar after Print report (Print report and the header's Print / PDF Report are kept in this tool: judgment call, nothing removed).
- **What it writes:** the Report tab's model (the same § numbering): cover, Contents with page numbers, bookmarks of the 14 § sections and their subsections, "see §" links, the worked steps set by MathJax.
- **Known (shared file, not changed; note in pending/BasePlateAnchorDesigner.md):** the multi-line steps of this tool (`bprStep`, `\begin{gathered}…\end{gathered}`: the base-plate thickness steps) are cut by `splitTex` and written as text in the PDF (4 in the default project); ∝ and ⇒ are not in the embedded fonts ("?").
- **Governing provision:** none (output format).
- **Check case (default project):** Save PDF → `Untitled-report.pdf`, 56 pages, 79 equations (75 set by MathJax, 4 multi-line steps as text), outline 14 sections / 86 subsections, PageMode UseOutlines.
- **How verified:** `node tests/smoke/bpad-report-pdf.mjs` (new: the button, the download, the outline = the § sections in order with every subsection, each bookmark's page holds its title, only the known warnings, no console errors).
- **Saved data (§5):** none (no key; report-pdf.js writes none). **Other copies:** none.

## 2026-12-08 — BCSQ-CAP: circular pier, "Equivalent square — chord through the anchor row": each square side limited to √π·R = 0.886D (equal area to the pier) (engineer decision 2026-12-08; closes pending item BCSQ)   [§4: calculation change, chord method only; more conservative where it applies]

### BCSQ-CAP. `bpEqSquares()`: s_d = min(2√(R² − o_d²), √π·R)
- **Engineer decision (2026-12-08):** for a circular pier modelled by the chord (equivalent-square) method, limit each equivalent square side to √π·R = 0.886D (the square of equal area to the circle). "Exact circle" stays the default and is unchanged. This closes pending item BCSQ (the finding that the chord square could be larger than the pier, Ø36 / anchors ±6: s² = 1152 > πR² = 1017.9 in²); Decisions BCSQ-1 … BCSQ-4 otherwise stay as built (overnight proposal 2026-12-08: "accept BCSQ-1 … BCSQ-4 otherwise as built").
- **Governing provision:** ACI 318-19 §17.6.2.1 (A_Nc, the projected concrete failure area, limited by the edges of the member; Fig. R17.6.2.1(b)) and §17.7.2.1 (A_Vc, likewise; Fig. R17.7.2.1(b)). The limit applies those provisions to the equivalent square: the square that stands for the pier may not be larger in area than the pier. No equation, factor or unit of Ch. 17 changed; only the side of the chord square fed to the existing rectangular-pedestal code.
- **Before / after expression:**
  - before: s_d = 2·√(R² − o_d²)
  - after: s_d = min(2·√(R² − o_d²), √π·R), √π·R = 1.7725·R = 0.8862·D (s_d² ≤ πR²). The limit acts when the outermost anchor row toward edge d lies within |o_d| < R·√(1 − π/4) = 0.4633R of the pier centre. c_a,d = s_d/2 ∓ o_d as before, now from the limited s_d (so where the limit acts the chord ends no longer lie on the square's sides).
- **Where (all in `BasePlateAnchorDesigner.html`):**
  1. `bpEqSquares()`, anchor `const chord=o=>{ const r=R*R-o*o; return r>0? 2*Math.sqrt(r) : 0; };`.
     Before:
     ```js
       const xs=q.map(p=>p.x), ys=q.map(p=>p.y);
       const dirs=[["+x","x",Math.max(...xs)],["-x","x",Math.min(...xs)],["+y","y",Math.max(...ys)],["-y","y",Math.min(...ys)]]
         .map(([name,ax,o])=>{ const s=chord(o), sg=name[0]==="+"? 1 : -1;
           return {name,ax,o,s,ca:s/2-sg*o}; });   /* ca: the row's distance to that edge of its own square */
     ...
       return {R,D,q,dirs,by,sMin:gov.s,govDir:gov.name,sIns,inside};
     ```
     After:
     ```js
       const sCap=Math.sqrt(Math.PI)*R;   /* BCSQ-CAP (engineer decision 2026-12-08): the equal-area square, √π·R = 0.886D */
       const xs=q.map(p=>p.x), ys=q.map(p=>p.y);
       const dirs=[["+x","x",Math.max(...xs)],["-x","x",Math.min(...xs)],["+y","y",Math.max(...ys)],["-y","y",Math.min(...ys)]]
         .map(([name,ax,o])=>{ const sc=chord(o), s=Math.min(sc,sCap), sg=name[0]==="+"? 1 : -1;
           return {name,ax,o,sc,s,capped:sc>sCap,ca:s/2-sg*o}; });   /* sc: the chord; s: the square side (≤ √π·R); ca: the row's distance to that edge of its own square */
     ...
       return {R,D,q,dirs,by,sMin:gov.s,govDir:gov.name,sIns,sCap,inside};
     ```
     Every chord-method check takes its square from here (`bpSqSide` → `bpPedDims` → `anchorGeom`, `breakoutExtents`, `shearCases`, `shearBreakout`; the BCSQ-4 validation; the comparison), so the limit reaches tension breakout, pryout, side-face blowout and shear breakout alike.
  2. `bpSqSteps()` (the worked step at the top of the Concrete Embedment breakout cards, also in the Report), anchor `const chordLine=o=>`: before `s_{d}=2\sqrt{R^2-o_{d}^2}=2\sqrt{18.000^2-(6.000)^2}=33.941 in`; after a line `\sqrt{\pi}\,R=\sqrt{\pi}\times18.000=31.904 in=0.886D (equal-area square: s^2=\pi R^2=1017.9 in^2)` and per edge `s_{d}=\min(2\sqrt{R^2-o_{d}^2},\ \sqrt{\pi}\,R)=\min(2\sqrt{18.000^2-(6.000)^2},\ 31.904)=\min(33.941,\ 31.904)=31.904 in (limited to \sqrt{\pi}\,R)` (symbolic → values → result); a new "where" row `s_max = √π·R` stating the limit and its basis.
  3. `bpCircModelCard()` (Input & Schematics, card "Circular Pier — Modelling Method", printed in the Report): the derivation gains `s_max = √π·R = …` and per edge `s_d = min(2√(R² − o²), s_max) = min(…, …) = …`; a "where" row `s_max`; the warning box "The chord square for the tension checks (s² = …) is LARGER than the pier cross-section …" (anchor `if(E.sMin*E.sMin>Math.PI*R*R)`) is replaced by a note "Limit on the chord square: …" that names the edges where the chord exceeds the limit (the warning can no longer occur).
  4. `bpCircModelFigure()`: the red chord is drawn at its true length (`d.sc`, to the circle); the green square at the limited side; legend "green: chord square (side ≤ √π·R = …)".
  5. Notes (CLAUDE.md §6): Pedestal input, the help of the select "Circular pier modelled as" ("…, s = 2√(R² − o²), limited to the equal-area square √π·R = 0.886D; …"); the note under it for the chord method (the limit, its reason and ACI 318-19 §17.6.2.1, §17.7.2.1); the edge-distance readout ("(each ≤ √π·R = …″)"); the BCSQ helpers' header comment and the `defaultState()` comment.
- **Check case (the logged BCSQ case; tests/bpad-circsq.mjs §2 and §5):** Ø36 in pier (R = 18), 4 × 1 in F1554 Gr 55 heavy-hex headed anchors at (±6, ±6), h_ef = 12 in, f′c = 4 ksi cracked (λ_a = 1), H = 60 in, no supplementary reinforcement, uplift 40 kip (e′_N = 0), V_x = 10 kip, chord method.
  - √π·R = 1.77245 × 18 = **31.904 in**; chord 2√(18² − 6²) = 2√288 = 33.941 in > 31.904 → limited on all four edges.
  - **Before:** s = 33.941 in; c_a = 33.941/2 − 6 = 10.971 in; four edges within 1.5h_ef = 18 → §17.6.2.1.2: h′_ef = max(10.971/1.5, 12/3) = 7.314 in; A_Nc = (12 + 2·10.971)² = 1152.0 in²; A_Nco = 9·7.314² = 481.41 in²; ψ_ed,N = 1.000; N_b = 24·√4000·7.314^1.5 = 30.023 kip; N_cbg = (1152.0/481.41)·1.0·30.023 = 71.843 kip; **φN_cbg = 0.70·71.843 = 50.29 kip**. Shear toward +x (governing Case 2, rear row): c_a1 = 22.971 in, A_Vc = 1169.47 in², **φV_cbg = 17.19 kip**.
  - **After:** s = 31.904 in; c_a = 31.904/2 − 6 = 9.952 in; h′_ef = max(9.952/1.5, 4) = 6.635 in; A_Nc = (12 + 2·9.952)² = 31.904² = 1017.88 in² (= πR²); A_Nco = 9·6.635² = 396.18 in²; ψ_ed,N = 1.000 (c_a = 1.5h′_ef); N_b = 24·√4000·6.635^1.5 = 25.940 kip; N_cbg = (1017.88/396.18)·1.0·25.940 = 66.647 kip; **φN_cbg = 0.70·66.647 = 46.65 kip** (−7.2 %). Shear toward +x (Case 2): c_a1 = 9.952 + 12 = 21.952 in, A_Vc = 31.904 × 1.5·21.952 = 1050.54 in², **φV_cbg = 15.70 kip** (−8.7 %).
  - Exact circle (default), same case: φN_cbg = 30.04 kip before and after (unchanged). Inscribed square (0.707D = 25.456 in < 31.904): unchanged, φN_cbg = 36.12 kip.
  - **Finding for the engineer (not changed):** with the limit, A_Nc of the chord square equals the circle's (1017.88 in²), but the chord square still gives a higher φN_cbg than the exact circle (46.65 vs 30.04 kip, +55 %), because on the square the rectangular §17.6.2.1.2 rule reduces h_ef (h′_ef = 6.635 in, A_Nco 396 in²) while the exact circle under BC-8 "lesser" keeps the full h_ef = 12 in here (A_Nco 1296 in²). That is BCSQ-2 as built.
  - Per-direction case (plate offset x = +3; tests/bpad-circsq.mjs §3): s_+x = 2√(324 − 81) = 31.177 in (below the limit, unchanged, governs tension); s_−x = 35.496 → 31.904 in, s_±y = 33.941 → 31.904 in; shear toward −x: c_a1 = 31.904/2 − 3 = 12.952 in (before 35.496/2 − 3 = 14.748 in).
- **Unchanged: exact circle and non-circular piers, and how checked.** `bpEqSquares()` acts on the checks only through `bpSqSide()`, which returns null unless `bpCircModel()` is "chord" or "inscribed"; `bpCircModel()` is "exact" for every rectangular pedestal (`!bpCircPier()`) and for every round pier that has not picked a square (the default; every save without `conc.circModel`). The inscribed square takes `E.sIns`, not the chords. Checked: tests/bpad-circsq.mjs §1 (6 round-pier saves without the field: computeAll, comboCapacities, allChecks and validation identical, origin/main vs this branch; a save without the field = "exact") and §2/§5 (exact circle 30.04 kip, inscribed 36.12 kip, as before); `node tests/smoke/list-input.mjs --part bpad` (default and custom rectangular projects: results, page text and saved data identical); tests/bpad-circle.mjs (exact-circle cases), tests/bpad-profis.mjs, tests/anchor-parity.mjs PASS.
- **Saved data (§5):** none changed (no key, no field, no format).
- **How verified:** `node tests/bpad-circsq.mjs` PASS (§2 and §3 hand values with the limit; new §5 pins the case above with literal values, including the worked-step line `min(33.941, 31.904) = 31.904`; the same test with `--b origin/main` fails §2 and §5, as it should). `node tests/check-syntax.mjs`, the smokes bpad-circle, bpad-profis, anchor-parity, bpad-drawings, bpad-report-pdf, lightpole-anchor-handoff, list-input --part bpad and the engine tests from tests/engine/affected.mjs pass.
- **Other copies:** none (shared/anchor-geom.js not involved).
- **Open items:** none for BCSQ (removed from pending/BasePlateAnchorDesigner.md). The existing BCSQ-1 notes still read "decision pending engineer review" (text left as built).
- **Follow-up (2026-12-08, wording only; no computed result changed):** BCSQ is closed, so the BCSQ texts in the tool no longer say "pending engineer review" (CLAUDE.md §6). Changed: in `bpSqSteps()`, the "where" row of s for tension, `(decision pending engineer review: conservative)` → `, so the smallest square is used (conservative)`; in `bpCircModelCard()`, the step reference `ref:"engineer's method (2026-11-18); interpretation pending engineer review"` → `ref:"engineer's method (2026-11-18); each edge checked on its own chord square, the all-edge checks on the smallest"`, and the "rule" row `(decision pending engineer review: conservative)` → `(conservative)`; code comments `Decisions pending engineer review (2026-11-18), "chord":` → `Decisions (2026-11-18; accepted by the engineer 2026-12-08 with the √π·R limit, BCSQ-CAP), "chord":` and, in `shearBreakout()`, `(decision pending engineer review)` → `(BCSQ-1a)`. The two other "pending engineer review" texts in the tool (BPH1 resultant shear candidate; plate cantilever-strip thickness) belong to other items and were not touched. Verified: check-syntax, tests/bpad-circsq.mjs and list-input --part bpad pass.

## 2026-12-08 — BCSQ-W: circular pier, chord method — warning when the chord-square φN_cbg / φV_cbg exceeds the exact circle by more than 10 % (engineer decision 2026-12-08, BCSQ-2 follow-up)   [display only; no computed capacity, DCR or verdict changes]

### BCSQ-W. `bpChordExactCmp()`, `bpChordWarnTexts()`, `bpChordWarnAll()`
- **Engineer decision (2026-12-08):** keep the chord-method results as they are (BCSQ-2 as built: the rectangular §17.6.2.1.2 rule on the square), but when the pier is round and "Equivalent square — chord through the anchor row" is selected, also work the exact circle and WARN where the chord value exceeds the exact-circle value by more than 10 %: on the Concrete Embedment card, in the warnings list and on the Summary, and in the Report.
- **Governing provision:** none changed. The warning compares two results the tool already computes (ACI 318-19 §17.6.2 φN_cbg and §17.7.2 φV_cbg, chord square vs exact circle); its text cites §17.6.2.1.2 (the h′_ef reduction on the square) as the usual reason.
- **Where (all in `BasePlateAnchorDesigner.html`):**
  1. New, after `function bpCircCompare(){ … }` (anchor `BCSQ-W (engineer decision 2026-12-08, BCSQ-2 follow-up)`): `BP_CHORD_WARN = 0.10`; `bpChordExactCmp()` (null unless `bpCircModel()==="chord"`; runs `computeAll()` with the chord square and again with `S.conc.circModel = "exact"`, per combination φN_cbg (combinations with tension) and the governing φV_cbg (combinations with shear), excess r = chord/exact − 1; S.conc.circModel and CC restored in `finally`); `bpChordWarnTexts(row)` (texts for r > 0.10); `bpChordWarnAll(cmp)` (the combination with the largest excess, for N and for V); `BP_CHORD_WARN_NOTE` (the §6 note).
  2. `buildConcTab()`: after `const c=CC.combos[S.detailCombo], cap=comboCapacities(CC,c);` the comparison for the shown combination; in card "3. Concrete Breakout — Tension" after its `dcrBox(…)` and in "5. Concrete Breakout — Shear" after its `dcrBox(…)`: `bpCWshow(body,"N")` / `bpCWshow(body,"V")` — the warning box (if > 10 %) and a note "Exact circle, same combination: φN_cbg = … (chord square …, +…%). " + `BP_CHORD_WARN_NOTE`. Before: nothing after the DCR box.
  3. `validateInputs()`: after `const blockers=norm.filter(e=>e.block);` → `if(!blockers.length && bpCircModel()==="chord") bpChordWarnAll(bpChordExactCmp()).forEach(t=>warns.push(t));` (the warning banner above the output and `VALIDATION.warns`).
  4. `buildSummary()`: before `if(Array.isArray(S.groups) && S.groups.length>1 …`: the same warnings as warn boxes with a button "Open Concrete Embedment ↗" (not printed), and `BP_CHORD_WARN_NOTE`. Printed with the Summary in the Report (warn boxes print as "Note:" boxes).
  5. `bpCircModelCard()`: `BP_CHORD_WARN_NOTE` after the comparison table's note.
- **Text before / after:** before: no warning (the comparison table on the Input & Schematics card was the only place both values appeared). After, check case: "Chord-square φN_cbg = 46.65 kip is 55% above the exact-circle 30.04 kip (combination U; the square's §17.6.2.1.2 h′_ef reduction (6.63 in against 12.00 in) shrinks A_Nco); consider the Exact circle method." For shear: "Chord-square φV_cbg = … is …% above the exact-circle … (combination …; the square's straight edges against the circle's tangent-edge model); consider the Exact circle method." Where the square's h′_ef is not below the circle's, the N reason reads "the square's projected area and edge distances differ from the circle's". Note (§6): "Chord method check against the exact circle: with “Equivalent square — chord through the anchor row” selected, the design is also worked with the exact circle and a warning is shown wherever the chord-square φN_cbg or φV_cbg exceeds the exact-circle value of the same combination by more than 10 % (engineer decision 2026-12-08). The square can give more than the circle because the rectangular §17.6.2.1.2 rule (ACI 318-19) reduces h_ef on the square, which shrinks A_Nco. The warning changes no capacity, DCR or verdict: the selected method governs."
- **Check case (tests/bpad-circsq.mjs §6):** the BCSQ-CAP case (Ø36 pier, 4 × 1 in anchors at (±6, ±6), h_ef 12, f′c 4 ksi cracked, uplift 40 kip, V_x 10 kip, combination U). Chord: φN_cbg = 46.65 kip; exact circle: 30.04 kip; 46.65/30.04 − 1 = +55.3 % > 10 % → **warning shown** (Concrete Embedment card, warnings list, Summary, Report). Shear: chord φV_cbg 15.70 vs exact 16.60 kip (−5.5 %) → no shear warning. Exact circle (30.04 kip) and inscribed square (36.12 kip; +20 % over the circle, but the decision covers the chord method only) → **no warning**, no comparison computed. φN_cbg of each method unchanged by the comparison; S restored.
- **How verified:** `node tests/bpad-circsq.mjs` (new §6) PASS; `node tests/check-syntax.mjs`, `node tests/bpad-circle.mjs`, `node tests/smoke/bpad-report-pdf.mjs` and `node tests/smoke/list-input.mjs --part bpad` (results, page text and saved data identical) pass.
- **Saved data (§5):** none. **Other copies:** none.

## 2026-12-08 — verification against a published worked example (BPVER) — AISC Design Examples J.6 pinned in a smoke   [tests only; no tool change]
- **Request:** engineer 2026-12-08 (verify all apps against the local reference PDFs); pending note "Verification against published worked examples".
- **Source:** AISC, "Design Examples", V16.0 Companion to the Steel Construction Manual, Vol. 1 (local licensed copy), Example J.6 (base plate bearing on concrete, pages J-20 to J-23), LRFD. Numbers and citations only.
- **Test:** new `tests/smoke/bpad-published.mjs` (drives the page: `bearingCap`, `computeAll`, `plateBending`). Inputs: W12X96, Pu = 690 kips axial only, plate 22 × 22 in A572 Gr. 50, t = 1.75 in, pedestal 24 × 24 in, f′c = 3 ksi, grout off (the example neglects it).
- **Compared (published → tool):** A2 576 → 576 in²; φcPp 875 → 875.16 kips (J8-2); f_pu 1.43 → 1.4256 ksi; m 4.97 → 4.9675 in; n 6.12 → 6.12 in; n′ 3.11 → 3.1119 in; X 0.788 (LRFD) → 0.7881; λ 1.22 → 1 (capped); ℓ = n = 6.12 in; t_min 1.54 → 1.5405 in. **All match** to the example's rounding. (The example takes the ASD X = 0.789 for both methods; λ is capped at 1 either way.)
- No difference: no [CALC] item. Anchor checks (ACI 318-19 Ch. 17) not covered: no ACI 318-19 Ch. 17 anchor example in the local AISC or ACI copies, and no ACI 355.3R / DG1 copy locally.
- **Formulas, factors, units, code references, saved data:** none changed.

## 2026-12-13 — BP-1: Save PDF smoke tightened to no warnings   [tests only; no tool change]
- **Request:** pending item (overnight run 2026-12-08, BPPDF): the shared causes of the two known Save PDF warnings were fixed in RPFIX (2026-12-08, fixlog/shared-report-pdf.md), so the smoke no longer needs to allow them.
- **Where:** `tests/smoke/bpad-report-pdf.mjs`, anchor `const warns = await p.evaluate(() => [...document.querySelectorAll('.rp-pdfx li')]`.
- **Before:** `const other = warns.filter(w => !(/equation not set by MathJax/.test(w) && /gathered/.test(w)) && !/^characters not in the embedded fonts \(written as \?\): [∝⇒ ]+$/.test(w)); assert.deepEqual(other, [], 'only the known warnings'); assert.ok(r.eqErrors <= warns.filter(w => /gathered/.test(w)).length, …);`
- **After:** `assert.deepEqual(warns, [], 'no warnings'); assert.equal(r.eqErrors, 0, 'every equation set by MathJax');`
- **Check case:** default project, Save PDF: before and after the change the PDF has 56 pages, 59 equations (all set by MathJax), 0.47 MB, 14 sections / 86 subsections in the outline, and no warnings (already none on main at 67a1566d; the smoke now requires that).
- **Governing provision / formulas / units / saved data:** none changed (test only). **Other copies:** none.

## 2026-12-13 — PR: claude/a1213-popout-b5 (OPOP, pending-log item X-1) — output pop-out windows (shared/popout.js)   [DISPLAY ONLY; no computed value, key or saved-data format changed]
- **Request:** pending/BasePlateAnchorDesigner.md, note of 2026-12-10 from the steel-bridge chat (engineer: "make that standard across all my apps"; approved for every tool 2026-12-10), closed.
- **Where / before / after:**
  1. After the line (anchor) `<title>Base Plate &amp; Anchor Bolt Designer</title>` added:
     ```
     <script src="shared/popout.js"></script>   <!-- OPOP (2026-12-13): output pop-out windows (?popout=<tab>: results only, read only); first script: it guards storage in a pop-out window -->
     ```
  2. Before:
     ```
         const b=el("button",null,label); if(id===S.ui.tab)b.classList.add("active");
     ```
     After:
     ```
         const b=el("button",null,label); if(id===S.ui.tab)b.classList.add("active"); b.dataset.bppop=id;   /* OPOP: the key of its pop-out arrow (not data-tab: that is the sub-tab attribute the phone-layout test selects) */
     ```
  3. After the line (anchor) `bpPlibInit();   /* PLIB */` added:
     ```
       /* OPOP (2026-12-13; the Steel Bridge app's, engineer: "make that standard across all my apps"; shared/popout.js): the arrow beside each output tab opens it in a results-only window (?popout=<tab>) that hides the inputs, writes nothing to storage and reloads when the main window's autosave changes. Display only. */
       if(window.SharedPopout){SharedPopout.tabs({bar:'#tabBar',tab:'button[data-bppop]',key:t=>t.dataset.bppop});
         SharedPopout.init({tool:'Base Plate & Anchor Bolt Designer',keys:[LS_AUTO,LS_LAST],hide:'#inputPanel,#hdrBtns,#bpGroupBar',banner:{before:document.getElementById('main')},scroll:'#outputPanel'});}
     ```
- **Behaviour:** an arrow (↗) after each output tab name opens that tab in a new results-only window (`?popout=<tab>`, any number of them): the input panel, the header buttons and the group bar (#inputPanel, #hdrBtns, #bpGroupBar) hidden, a "Results window (read only)" banner, the title "<tab> — <tool> (results window)". The window runs the tool's own start-up on what the main window saved, writes nothing to storage (shared/popout.js keeps its writes in memory) and reloads, scroll kept, when the autosave bpad_autosave_v1 (or bpad_lastproject_v1) changes in the main window. The main window is unchanged except the arrows.
- **Governing provision:** none (display only).
- **Check case:** `node tests/smoke/bpad-popout.mjs`: an arrow after every output tab; the Base Plate window hides the inputs, shows that tab, makes 0 real localStorage writes, reloads and reads the main window's new value after a change there; 0 console errors.
- **How verified:** the smoke above; `node tests/check-syntax.mjs`.
- **Other copies:** none (the shared file: fixlog/shared-popout.md).

## 2026-12-15 — PR: claude/bp-phone-1215 (BPPH) — phone width: wide result tables in the output tabs scroll sideways in their card   [DISPLAY ONLY; no computed value, key or saved-data format changed]
- **Request:** pending/BasePlateAnchorDesigner.md, note of 2026-12-14 from the pop-out roll-out (#2066) ("Phone width: the sub-tab rows inside the output tabs are cut off at 390 px"); engineer: "Fix it now" (2026-12-15). Closed.
- **Finding:** the items the note called sub-tab rows are the "Worked in" links (`a.wkA`, which carry `data-tab`) in the last column of result tables (`table.tbl`, e.g. Summary `#sumTable`, Anchor Bolts `#anEnvT`). At 390 px these tables are wider than their card (`.sec`, `overflow:hidden`), so their right edge (about 25–30 px) was clipped with no way to scroll to it. At 768 px nothing was clipped.
- **Where / before / after:** in the narrow-screen block (anchor `/* LAY-1: narrow screens`, `@media screen and (max-width:899.98px){`).
  Before:
  ```
      #bpadInTabs{top:0;}
    }
  ```
  After:
  ```
      #bpadInTabs{top:0;}
      #tabPages .sec:not(.crdoc .sec)>.secBody{overflow-x:auto;}   /* BPPH (2026-12-15): a result table wider than the window (e.g. Summary, Anchor Bolts at 390 px) scrolls sideways in its card instead of being clipped by the card's overflow:hidden */
    }
  ```
  Screens 900 px and wider (desktop) and print are unchanged; the calculation-report document (`.crdoc`) is excluded.
- **Test:** `tests/smoke/phone-layout.mjs`, bpad entry: `tabs` now also has `#tabBar button[data-bppop]` (the main output tab buttons; the pop-out arrows `span.spPopBtn` are not selected), so the test opens every output tab and checks it at 390 and 768 px (9 → 21 views). Before the fix it failed at 390 px (Summary and Anchor Bolts: links cut off at the right edge); after, all 21 views pass at both widths.
- **Governing provision:** none (display only).
- **Check case:** `node tests/smoke/phone-layout.mjs --tool bpad` (ok 390 / 768, 21 views each); `node tests/smoke/bpad-popout.mjs` (ok); `node tests/smoke/list-input.mjs --part bpad` (results, page text and saved data identical, default and custom); `node tests/check-syntax.mjs`.
- **Other copies:** none.

## 2026-12-22 — PR: claude/bp-fea-tool-1222 (BPFEA PR 2) — plate finite element analysis (3D shell) as an option; with it on, the higher of FEA and rigid-plate anchor forces governs   [CALC; off by default: nothing changes until it is turned on]
- **Why (engineer, 2026-12-22):** "Can a full 3d fea analysis be added for the backplate analysis?" → "Build, FEA governs"; "Will it auto mesh?" → yes, fully automatic, with an optional size.
- **Where:** `BasePlateAnchorDesigner.html`, block "BPFEA" after `drawForceMap` (`bpFeaIn`, `bpFeaJob`, `bpFeaState`, `bpFeaAttach`, `bpFeaChecks`, `bpFeaFlag`, `bpFeaRun`, `bpFeaTick`, `bpFeaInputs`, `buildFeaTab`, `bpFeaPlot`, `bpFea3D`); `shared/plate-fea.js` (new `run` / `runSteps`: all loads on one mesh with the mesh check and automatic refinement; the washer ring is cut down to the edge distance; worker message handler). Smoke `tests/smoke/bpad-fea.mjs`. Manual 0.3.1, 4A.2, new 4A.7. HANDOFF.md §4.12 comment.
- **Input:** Distribution → 7. Anchor Force Distribution: on / off, mesh (Automatic, or an element size kept between max(t/4, L/60) and L/8), column wall thickness for HSS and custom columns (their list has none; 0.233 in, 1/4 in nominal, is assumed and flagged until entered).
- **Saved data:** one new optional object `S.forceModel.fea = { on, mesh, hf, tw }`, written only when the engineer touches the option; absent = off. Results are never saved. Old saves open unchanged.

### Governing rule (how the checks use it)
- `computeAll()` ends with `bpFeaAttach(combos)`. With the option on and a result for the current inputs, every combination c gets a twin after the rigid-plate ones: `{ ...c, name: c.name + " (FEA)", ci: its index in CC.combos, baseCi: the index in S.combos, fea: result, na: null, perAnchor with the FEA tensions, Tu_group, Tmax_anchor, nT_dist, eccN… }`. All checks loop over `CC.combos` and keep the largest ratio, so the higher set governs and turning the option on can never lower a ratio (smoke test).
- Before (inside `computeAll`): the tension-group lines `const tens = perAnchor.filter(p=>p.t>1e-9); … nT_dist=tens.length`. After: the same lines in `bpTensGroup(perAnchor)`, called for both sets. Before (inside `naAnchorForces`): `Ka=Es*Ase/hef`, `Kc=Econc/D`, `D` from the input. After: the same expressions in `bpKaKc(S_)`, used by the rigid solve and the FEA. Both are moves without change (identity runs below).
- `standoffCompressionCheck`: the elastic bolt group `P/n ± M·c/Σc²` stays for the rigid combinations; a twin uses its own rod forces (`c.fea? c.perAnchor[i].t`).
- Consumers that index `S.combos` by the governing combination now use `bpGovBase()` (load editor table, input echo, elevations, 3-D view, drawings, Validation, PROFIS export). The report's "identical factored actions" collapse treats a twin as different from its rigid combination.
- Shear per anchor, shear cases and torsion: unchanged, not from the FEA. DG1 bearing: unchanged (same loads); DG1 plate thickness: also run with the FEA tension.
- New rows with the option on: **Plate FEA: plastic strain** = peak ε_p / 5 % (over every combination, and the governing one on the finer mesh); **Plate FEA: mesh check** = change of the largest anchor tension to the next finer mesh / 5 %.
- **Never silent:** not run, stale, cancelled, impossible (circular plate, column beyond the plate, file missing) or failed → no twins, a row "Plate FEA: no result — NOT RUN", a red box on the Summary, FEA tab and Report ("The anchor checks shown use the rigid-plate forces only"), the overall line "NOT a complete pass", the check column "FEA not run", and an `error` instead of ratios to Light Pole and Sign Post. A combination that does not converge gets no twin and fails the strain row. The sensitivity study runs on the rigid forces and says so.

### Model passed to the solver
Plate B × N × t at its centre, F_yd = 0.9·F_y, E = 29,000 ksi, ν = 0.3; column at (e_x, e_y) with the ENTERED loads at its centroid (not `bpColEccCombo`'s, so the eccentricity counts once); K_a, K_c as above, K_c = 0 and two-way anchors for an open stand-off; washer ring: outside radius min(W/2, F/2 + t_w), inside radius d_h/2; W8 flange and web thicknesses from AISC v16.0 (as `shared/aisc-w.js`). Runs in a Web Worker made from a Blob (works from file://), else step by step in the page; starts 0.7 s after the last input change; Cancel; cached in memory by the inputs that matter.

### Governing provisions
- ACI 318-19 §17.2.1 and R17.2.1 (p. 234): anchor forces by elastic analysis, the usual distribution assumes a stiff attachment. AISC 360-16 App. 1 §1.3.3a (p. 16.1-191): 0.9·F_y in an inelastic analysis. AISC 360-16 Commentary K (p. 16.1-462): peak strain 0.02/T for T × T × T shell elements in HSS connections; shown for comparison (amber), not a check. All three read in the references folder.
- 5 % strain limit: EN 1993-1-5 Annex C practice, labelled as not an AISC limit. EN 1993-1-5 and AISC DG1 are not in the references folder: not verified there.

### Check case (22 × 22 in A36 plate, W12X65, 4 anchors 1 in F1554-36 at ±8.5 in, h_ef = 12 in, 40 × 40 pedestal, P = −20 kip, M_x = 1200 kip-in)
| | option off (= before) | on, t = 1.5 in | on, t = 1.0 in |
|---|---|---|---|
| T_max, kip | 27.68 | 31.62 | 42.18 |
| Steel tension (φN_sa = 0.75 × 0.606 × 58 = 26.36 kip) | 1.050 | 1.199 | 1.600 |
| Pullout | 0.823 | 0.940 | 1.255 |
| Concrete breakout, tension | 1.411 | 1.612 | 2.151 |
| Interaction | 1.411 | 1.612 | 2.151 |
| Plate bending (DG1) | 0.917 (1.376 at t = 1.0) | 0.917 | 1.376 |
| Plastic strain / mesh change | – | 0.06 % / 0.02 % | 1.4 % / 2.2 % |
- **Hand, t = 1.5:** ΣT − C = 2(31.62) − 83.24 = −20.00 kip = P. ΣT·y − C·y_C = 2(31.62)(8.5) − 83.24(−7.959) = 537.5 + 662.5 = 1200.0 kip-in = M_x. Steel ratio 31.62/26.36 = 1.199.
- **Thick-plate limit** (stiffness × 1000): the tool's own rigid solve within 0.1 % for W, rectangular, round and custom columns, biaxial, uplift, eccentric, grouted and open stand-off (smoke test).
- **Second OpenSees comparison** (20 × 20 × 1.5, P = −70, V = 15/6, M = 180/300, point anchors at ±8/±7.5): 0.873 / 0 / 3.593 / 0 kip, here 0.876 / 0 / 3.611 / 0; the rigid plate gives far less there, so in nearly fully bearing cases the relative change is large while the forces are small.
### How verified
- Option off: `node tests/bpad-circle.mjs`, `bpad-circsq.mjs`, `bpad-profis.mjs` (computed results and report text of the default, the PROFIS cases and the comparison cases in several variants, origin/main against this branch): identical.
- `tests/smoke/bpad-fea.mjs` (above), `tests/engine/plate-fea.test.mjs` with new cases for `run`; Save PDF with the option on (46 pages, every equation set, chapter "Plate FEA" with tables, equations and contour figures).
### Open items
- Circular plates: next PR; until then the option says it cannot analyse them and the design does not read as passing.
- Column stiffeners: pending log. The combinations double in the Report while "Every combination worked" is chosen.
- Not touched: in the Save PDF, the Summary's "Worked in" column prints the tab id ("tabPlate") instead of the link text (already so on main; pending log).

## 2026-12-22 — PR: claude/bp-fea-circle-1222 (BPFEA PR 3) — plate finite element analysis for circular plates (double-nut pole base)   [CALC with the option on; option off unchanged]
- **Where:** `bpFeaJob()`: `const circ=bpCircPlate();`, plate `{shape:"circle", D}` instead of the message "covers rectangular plates only"; the column must lie inside the plate circle; `bpFeaPlot` / `bpFea3D` draw the circle; wording on the tab and in Manual 4A.7. Everything else (twins, checks, flags, mesh check, Report) as for rectangular plates. A circular plate always has an open stand-off in this tool, so there is no bedding and the rods take tension and compression.
- **Governing provisions:** as BPFEA PR 2. The bending-line check of the plate (`plateBendingLTS`) stays and also runs with the FEA rod forces.
- **What to expect:** with a round pole at the centre and equally spaced rods, symmetry makes the elastic FEA rod forces equal to the bolt group for any plate thickness; the analysis then adds the plate's stress and plastic strain. The rod forces change when the plate yields, or for a column that is not round or not at the centre.
- **Check case:** Ø24 in plate, HSS10.750 round (t = 0.349 in), 8 rods 1 in on BC 19 in, θ₀ = 22.5°, clamped stand-off, P = −10 kip, M_x = 900, M_y = 300 kip-in. By hand rod 1 at (8.777, 3.635): −10/8 + 900·3.635/361 − 300·8.777/361 = 0.519 kip. t = 2 in: FEA = bolt group. t = 1 in (yields from 40 % of the load; default wall 0.233 in): T_max 23.65 → 22.35 kip on rod 3, rod 4 15.11 → 17.26 kip, ΣT 56.89 → 58.86 kip; plastic strain 2.8 % on the mesh used, 5.5 % on the finer one → the strain check FAILS.
- **How verified:** engine tests (`fixlog/shared-plate-fea.md`), `tests/smoke/bpad-fea.mjs` (circular cases), option off: the identity scripts `tests/bpad-*.mjs`.

## 2026-12-22 — PR: claude/bp-default-1222 (BPDEF, BPFEA PR 4) — the default project can be built; warning for an anchor under the column   [default of NEW projects changes; saved projects and formulas unchanged]
- **Problem:** the default 18 × 18 plate has its anchors at ±6 in (edge distances 3 in), and the default column was a W12X65 (b = 12.0, d = 12.1, t_f = 0.605): the flange tips end at x = ±6.0 and the flanges run from y = 5.445 to 6.05, so every anchor stood on a flange tip. That cannot be built, and nothing in the tool said so.
- **Before / after** (`defaultState()`, anchor text `/* d along y, b along x */`): `col:{ shapeType:"W", shape:"W12X65", custom:false, d:12.1, b:12.0 }` → `col:{ shapeType:"W", shape:"W10X33", custom:false, d:9.73, b:7.96 }`. Only the column changes: the plate, anchors, pedestal and loads stay, so every anchor result stays. Clearance: the 3 × 3 in plate washers (AISC DG1 Table 2.3 size for a 1 in rod, as the drawings use) start at 4.5 in, the flange tips end at 3.98 in: 0.52 in.
- **Default project, results:** Base Plate Bending 0.662 → **0.894** (t_req 0.993 → 1.341 in of 1.5 in); every other check identical (bearing 0.368, steel tension 0.145, pullout 0.114, breakout T 0.264, steel shear 0.737, breakout V 1.126, pryout 0.186, interaction 1.328).
- **By hand** (AISC DG1 cantilevers): m = (N − 0.95d)/2 = (18 − 0.95·9.73)/2 = 4.378 in; n = (B − 0.8b_f)/2 = (18 − 0.8·7.96)/2 = 5.816 in (before: 3.253 and 4.200). 0.9D+1.0W governs (P = 40 kip compression, M_x = 180, M_y = 300 kip-in), side +x. The rigid plane of the tool gives 1.029 ksi at the compressed corner (9, −9), falling 0.0837 ksi/in along x: M = 1.029·5.816²/2 − 0.0837·5.816³/6 = 14.66 kip-in/in, t = √(4·14.66/(0.9·36)) = 1.345 in (before, ℓ = 4.200: 8.04 kip-in/in, 0.996 in). The tool takes its strip at the centre of the outer row of its 100 × 100 bearing grid: 14.57 and 1.341 in (before 7.99 and 0.993 in).
- **Saved data (§5):** `mergeState()`: a save (anything but `{}`, a new project) that lacks a `col` field gets the old default for it (`W12X65`, 12.1, 12.0), so no saved or imported project changes column. No key or format change.
- **Warning (new):** `bpColClash()`, called in `validateInputs()`: the nut / washer over each anchor (`bpHw().top`: square plate washer or round F436 washer, as drawn) against the column in plan: W = two flanges and the web (anchors between the flanges are fine), round tube = circle, rectangular tube and custom outline = the outline including its inside. Text: "Anchors 1, 2, … overlap the column (…) in plan …: it cannot be installed like this." Geometry only; no result uses it. Saved projects with such a layout now show the warning, their results are unchanged.
- **How verified:** new `tests/smoke/bpad-default.mjs`: the new default, saved projects with and without a column, 11 overlap cases by hand. origin/main against this branch with the old column on both sides: `tests/bpad-circle.mjs` (40 projects), `bpad-circsq.mjs`, `bpad-profis.mjs`: identical. Those three scripts built their projects from `defaultState()`; they now set the old column, and leave the new overlap warning out of the comparison (their ±6 in anchors do stand on the W12X65 flange tips, so it appears). `tests/smoke/bpad-fea.mjs` names its W12X65 explicitly. Two shared smokes compare the default project with an older commit, so both sides now start with the W10X33: `tests/smoke/list-input.mjs` (RLI18, `fixlog/shared-list-input.md`) and `tests/smoke/project-library.mjs --tool baseplate` (`seed`).
- **Code:** `mergeState()`, after `if(oldHead) out.anchor.head=oldHead;`; `bpColClash()`, before `let VALIDATION=`; the warning in `validateInputs()`, before `if(Math.min(g.ca_x_pos,…)<1.5*A.dia)`:
```js
  /* BPDEF (2026-12-22): the default column changed; a save (anything but a new project, {}) that lacks a column field was designed with the old one */
  if(st && Object.keys(st).length){ const oc={shapeType:"W",shape:"W12X65",custom:false,d:12.1,b:12.0}, sc=(st.col&&typeof st.col==="object")? st.col : {};
    Object.keys(oc).forEach(k=>{ if(sc[k]===undefined) out.col[k]=oc[k]; }); }

function bpColClash(){
  const hw=bpHw(), r=hw.top.W/2, sq=hw.top.kind==="plate" && !bpCircPattern(), cd=colDims(), ex=+S.plate.exc_x||0, ey=+S.plate.exc_y||0, w=wshapeOf(S.col.shape), isW=!S.col.custom && S.col.shapeType==="W", q=isW? ((w.tf&&w.tw)? [w.tf,w.tw] : BPFEA_W8[w.name]) : null;
  const round=!S.col.custom && !isW && hssOf(S.col.shape).kind==="HSSround", rects=q? [[-cd.b/2,cd.b/2,cd.d/2-q[0],cd.d/2],[-cd.b/2,cd.b/2,-cd.d/2,-cd.d/2+q[0]],[-q[1]/2,q[1]/2,-cd.d/2,cd.d/2]] : [[-cd.b/2,cd.b/2,-cd.d/2,cd.d/2]], tol=1e-6;
  /* distance from (x, y) to a rectangle or, for a square washer, whether the two rectangles overlap */
  const hit=(x,y,[x0,x1,y0,y1])=>{ const dx=Math.max(x0-x,0,x-x1), dy=Math.max(y0-y,0,y-y1); return sq? dx<r-tol && dy<r-tol : Math.hypot(dx,dy)<r-tol; };
  return anchorCoords().map((p,i)=>{ const x=p.x-ex, y=p.y-ey; if(!round) return rects.some(k=>hit(x,y,k))? i+1 : 0;
    const nx=sq? Math.max(Math.abs(x)-r,0) : 0, ny=sq? Math.max(Math.abs(y)-r,0) : 0; return (sq? Math.hypot(nx,ny) : Math.hypot(x,y)-r)<cd.b/2-tol? i+1 : 0; }).filter(n=>n);
}

  { const cl=bpColClash(), hw=bpHw();   /* BPDEF */
    if(cl.length) warns.push("Anchor"+(cl.length>1?"s ":" ")+cl.join(", ")+" with "+(cl.length>1?"their ":"its ")+fmt(hw.top.W,2)+" in "+(hw.top.kind==="plate"?"plate washer":"washer")+" overlap"+(cl.length>1?"":"s")+" the column ("+colDims().label+") in plan"+(S.col.custom||S.col.shapeType!=="W"?", or stand"+(cl.length>1?"":"s")+" inside its outline":"")+": it cannot be installed like this. Move the anchors (edge distances), enlarge the plate or change the column. The calculations do not account for it."); }
```

## 2026-12-22 — PR: claude/bp-profis-check-1222 (PFCK) — built-in PROFIS check tab: msa3a edges, front-row shear, notes   [check cases and text only; no design calculation changes]
- **Where:** `VALIDATION_CASES` (msa3a, struct2v1, struct2v2), `runValidationCase()`, `buildValidationTab()`, Manual 0.35 and 5.2 (text).
- **1. msa3a `setup()`, wrong edges.** The PROFIS coordinate table prints, for each anchor, its distance to all four edges (the importer's format example, `/* --- anchor coordinates table --- */`, is this very row: `1 -7.000 -7.000 7.000 21.000 6.000 20.000`). The case had taken anchor 1's row 7 / 21 / 6 / 20 as the edge distances of the group. 7 + 21 = 28 and 6 + 20 = 26 is the pedestal; with s = 14 in the other anchors are at 21 / 7 and 20 / 6: the group is centred, c_a = 7 / 7 / 6 / 6.
  - Before: `s.conc.plate_off_x=7; s.conc.plate_off_y=7;` / `s.conc.ca_override=true; s.conc.ca_x_pos=7; s.conc.ca_x_neg=21; s.conc.ca_y_pos=6; s.conc.ca_y_neg=20;` / `s.conc.hefReduce=true;`
  - After: the three lines removed (offset 0, no override, §17.6.2.1.2 applies by itself: all four edges are within 1.5h_ef = 18 in).
- **2. Shear edge breakout row.** PROFIS reports the anchor row next to the edge; the tab compared it with the tool's governing Fig. R17.7.2.1b case, usually the rear row (Case 2).
  - Before: `out["Shear edge breakout φVcbg"] = cap.sbk.phiVcbg*K;`
  - After: `const condV=…, front=[{Vx:c.raw.Vx,Vy:0},{Vx:0,Vy:c.raw.Vy}]….map(v=>shearCases(v,condV))….r.cases.find(k=>k.row.index===0)…` (the lowest φV_cbg of the front row over the edges the two shear components point to; the larger component first when equal); `out["Shear edge breakout φVcbg (front row)"] = front? front.k.phiVcbg*K : null;`. The target rows have the same new name. `__aux.shear` carries the governing case, and `buildValidationTab()` prints it under the table: the row compared, the tool's own check (case, demand, φV_cbg, ratio), and the ratio with the whole shear on the front row.
- **3. Notes.** msa3a has none (every row within 0.1 %). struct2v1: φN_cbg is explained by ψ_ec,N instead of the pedestal outline (pryout uses the whole outline and matches); the stand-off bending note no longer says that bearing under the plate explains the gap, since the PROFIS value is above what n = 0.5 can give. struct2v1 / v2: the shear note is gone (the row matches). struct2v2: the anchor-force note also names φN_cbg (with the PROFIS e′_N = 2.657 in and six anchors in tension: 0.70 × 3.61 × 0.653 × 0.97 × 9,238 = 14,786 lb = PROFIS). The box at the top of the tab and Manual 5.2 / 0.35 reworded to match.
- **4.** `s.shear.dist="frontrow"` removed from the three cases (read nowhere).
- **Provisions:** ACI 318-19 §17.6.2.1.1, §17.6.2.1.2, §17.6.2.3, §17.6.2.4, §17.7.2.1, Fig. R17.7.2.1b, §17.7.2.1.2, §17.7.3.
- **Results (lb), before → after, PROFIS 3.1.34:**

| Case, row | Before | After | PROFIS |
|---|---|---|---|
| msa3a φN_cbg | 39,545 (+3.8 %) | 38,080 | 38,080 |
| msa3a φV_cpg | 79,090 (+3.8 %) | 76,161 | 76,161 |
| msa3a φV_cbg | 18,057 (+127 %, rear row) | 7,962 (front row) | 7,962 |
| struct2v1, v2 φV_cbg | 10,252 (+52 %, rear row) | 6,745 (front row) | 6,745 |
| struct2v1 φN_cbg | 13,971 (+10 %) | unchanged | 12,680 |
| struct2v1 φV_s^M | 967 (−14 %) | unchanged | 1,119 |

- **By hand, msa3a** (f′_c 4,000 psi, cracked, φ 0.70): h_ef′ = max(7/1.5, 14/3) = 4.667 in; A_Nc = 28 × 26 = 728, A_Nco = 9 × 4.667² = 196 in²; ψ_ed,N = 0.7 + 0.3 × 6/7 = 0.957; N_b = 24√4000 × 4.667^1.5 = 15,302 lb; φN_cbg = 0.70 × 728/196 × 0.957 × 15,302 = 38,080 lb; φV_cpg = 2 × 38,080 = 76,161 lb. Front row toward +x: c_a1 = 7, A_Vc = 26 × 10.5 = 273, A_Vco = 4.5 × 49 = 220.5, ψ_ed,V = 0.7 + 0.3 × 6/10.5 = 0.871, V_b = 9√4000 × 7^1.5 = 10,542 lb, φV_cbg = 7,962 lb. Toward +y (c_a1 = 6): 8,502 lb. Rear row: c_a1 = 21 → h_a/1.5 = 20 (§17.7.2.1.2), A_Vc = 26 × 30 = 780, A_Vco = 1,800, ψ_ed,V = 0.76, V_b = 50,912 lb, φV_cbg = 11,737 lb.
- **By hand, struct2v1:** front row c_a1 = 4.5, A_Vc = 19 × 6.75 = 128.25, A_Vco = 91.125, ψ_ed,V = 0.90, ψ_c,V = 1.4, V_b = 5,434 lb: φV_cbg = 6,745 lb. T = 5/6 ± 30 × 5/100 = 2.333 / 0.833 / −0.667 kip, e′_N = 5 × 2.333/3.167 − 2.5 = 1.184 in, ψ_ec,N = 0.809, A_Nc = 14.5 × 19 = 275.5: φN_cbg = 13,971 lb; 12,680 lb needs ψ_ec,N = 0.734 (e′_N = 1.814 in). Stand-off: M⁰_s = 2,337 lb-in, ℓ_b = 2.75 in (n = 0.5): 0.65 × 2 × 2,337/2.75 = 1,105 lb without any axial force; n = 0: ℓ_b = 2.375 in, × (1 − 2,333/18,788) = 1,120 lb.
- **Not resolved:** struct2v1 needs its source report (Open item in `pending/BasePlateAnchorDesigner.md`).
- **How verified:** new `tests/smoke/bpad-profis-check.mjs` (the hand values above worked in the test, every PROFIS target, the text on the tab). Design results unchanged: `tests/bpad-circle.mjs`, `bpad-profis.mjs`, origin/main against this branch, identical (they build msa3a from the tool's own case, so they now put its old entries back to compare the same project).

## 2026-12-22 — PR: claude/bp-grout-input-1222 (BPGI) — blank, zero and negative inputs that could lower a ratio without a message   [input checks only; no formula, valid projects unchanged]
- **Found by:** `tests/smoke/decimal-entry.mjs --tool bpad`: 6 console errors on main, `<rect> attribute height: A negative value is not valid`. The field Grout thickness takes −1.5 in (a minus sign, or the down arrow below 0) and the elevation's grout pad got a negative height, so the pad vanished and the plate was drawn too low. The same kind of value also ran through the checks.
- **Sweep:** every number input of the input panel in 18 designs (flush, grouted, clamped and unclamped stand-off, custom column / edge override / fixed D, pole base, pier cage, chord square, tension bars per row / enclosing / wide / pedestal bars, hairpins per anchor / group / total length, shear bars, closed ties, strong grout, seismic, plate FEA), 540 field checks, each blank, 0 and negative; every ratio that fell without a new message:

| Input (where it is used) | Bad value | Ratio that fell (sweep design) | Now |
|---|---|---|---|
| Grout f′c (grout on, plate bears) | negative | Concrete Bearing 0.368 → 0.000 | blocked, also for 0 and blank |
| Grout thickness (grouted stand-off) | blank, 0, negative | Stand-off Bending 5.88 → 2.26, Interaction 19.28 → 4.01 | blocked |
| Grout thickness (flush plate, grout f′c 10, concrete 6 ksi) | blank, 0, negative | Concrete Bearing 0.205 → 0.184 | negative blocked, 0 or blank a warning |
| Stand-off air gap e_b (clamped / not clamped / pole base) | blank, 0, negative | Stand-off Bending 8.73 → 2.38 / 20.64 → 7.94 / 21.97 → 5.99 | negative blocked, 0 or blank a warning (the Light Pole hand-off sends 0 when its clear stand-off is not entered) |
| Foundation depth D (fixed value) | blank, 0, negative (0.1 was used) | Steel Tension 0.145 → 0.007, Pullout 0.021 → 0.001, Breakout T 0.264 → 0.013 | blocked |
| Tension bars, spacing | blank, 0, negative | Anchor Reinf. Tension 0.032 → 0.024, Development 0.985 → 0.909 | blocked |
| Tension bars, clear cover | negative | Anchor Reinf. Tension ∞ → 0.382, Development 1.423 → 0.857 | blocked; 0 or blank a warning |
| Tension bars, top cover to bar end | blank, 0, negative | Development 1.624 → 1.327 | negative blocked, 0 or blank a warning |
| Pedestal ties, clear cover | blank, 0, negative (0 was used) | Pedestal Ties 2.000 → 1.000, Anchor Reinf. Shear 0.449 → 0.299 | warning |
| Pedestal bars, top below the surface | blank, 0, negative (0 was used) | Development 0.623 → 0.568 | warning |
| Pedestal ties, vertical spacing | blank, 0, negative (1 was used) | Pedestal Ties 2.000 → 1.000, Anchor Reinf. Shear 0.449 → 0.299 | warning names the value used |
| Tension bars, quantity and gauge | blank, 0, negative (1 and 0.5 were used) | Development 0.985 → 0.844; 1.556 → 1.479 | warning names the value used |
| Shear hairpins, quantity | blank, 0, negative (1 was used) | Hairpin Shear 0.898 → 0.449 | warning names the value used |
| Bolts along x, y | blank, 0, negative (1 was used) | Breakout T 0.264 → 0.173, Breakout V 1.126 → 1.050 | warning names the value used |

- **Left as they are:** signed inputs (column eccentricities, plate offsets, bar set offsets, loads, bolt rotation 0°), and the plate FEA inputs: the element size is kept between its limits (effect on a ratio below 0.001) and a column wall of 0 means the stated default.
- **Where:** new `bpInputGuard(bad,warns)`, called in `validateInputs()` after the list of the eight inputs always needed, so its sizes join "Missing, zero or negative input: … A blank field is read as 0." (blocking). New `BPTYPED` / `bpTyped()` and the input / blur listeners of `numInput()`; the messages are added in `validateInputs()` before the chord-square warning. Elevation: `tgD=max(t_g,0)`. Load generator: S_DS ≤ 0 and Ω₀ < 1 are refused when a set uses them; a cleared S_DS or Ω₀ shows the value in use again; a cleared load is 0 (before: the field was blank and the old load stayed in use).
- **Only what the design uses:** an air gap on a flush plate, a grout f′c with the grout off or an open stand-off, D with "D from h_ef", and reinforcement inputs with the reinforcement off say nothing.
- **Saved data (§5):** no change; `BPTYPED` is not saved. Results are not changed: the check adds messages, and a blocked design shows no results, as for the other missing inputs.
- **Provisions:** ACI 318-19 §17.7.1.2.1 (grout pad factor), §20.5.1.3 (specified cover), §25.4.2.4 (c_b), §10.7.6.1.6 (ties at anchors); AISC DG1 (bearing on grout).
- **Check case (by hand):** default project, grout f′c = −5 ksi: φf_p = 0.65 × 0.85 × (−5) = −2.76 ksi, so every bearing ratio was negative and the summary kept its start value 0.000 (with +5 ksi: 1.017/2.7625 = 0.368). Now: "Missing, zero or negative input: grout f'c = -5 ksi."
- **How verified:** new `tests/smoke/bpad-input-guard.mjs` (keyboard entry, unused inputs, leaving a field, unfinished numbers, the generator); the sweep repeated: only signed inputs, the bolt rotation and the FEA element size are left; `decimal-entry --tool bpad` passes for the first time. Valid projects unchanged: `tests/bpad-circle.mjs`, `bpad-circsq.mjs`, `bpad-profis.mjs`, `list-input --part bpad`, `project-library --tool baseplate`, and the other smokes that load the page.
- **Code:**
```js
/* BPGI (2026-12-22): a number field that was left blank, or whose own limit changed the typed value ("Bolts along y" 0 → 1), says so in the
   input messages until a usable value is typed. Not saved; dropped when another project or an undo replaces S. */
const BPTYPED={};
function bpTyped(i,k,v){ const used=i.__bpadGet(); if(!isNaN(v) && Math.abs(v-used)<=1e-9*Math.max(1,Math.abs(v))){ delete BPTYPED[k]; return; }
  const l=i.closest(".fRow"), b=l&&l.querySelector("label"); BPTYPED[k]={S,lab:b? b.textContent : "A number field",txt:i.value.trim(),used,get:i.__bpadGet}; }

/* numInput() */
  i.__bpadSet=set; i.__bpadGet=get;   /* refreshAll() may keep this node and hand it the setter of its rebuilt twin */
  i.addEventListener("input",()=>{
    window.__editingKey=k; window.__editingRaw=i.value;
    const v=parseFloat(i.value); i.__bpadSet(isNaN(v)?0:v); bpTyped(i,k,v); refreshAll();
  });
  i.addEventListener("blur",()=>{ if(window.__editingKey===k){ window.__editingKey=null; window.__editingRaw=null; }
    /* BPGI: on leaving, the field shows the value in use (not a blank or a value it did not accept). Not during a rebuild, which moves this node. */
    setTimeout(()=>{ if(document.activeElement===i || !i.isConnected) return; const g=i.__bpadGet(), q=BPTYPED[k];
      if(g!=null && parseFloat(i.value)!==+g) i.value=g; if(q && q.txt==="" && !q.used){ delete BPTYPED[k]; validateInputs(); } },0); });

/* BPGI (2026-12-22): inputs that only some designs use. Before, a blank, zero or negative value ran through the checks without a message and
   could LOWER a ratio (a stand-off gap ≤ 0 is a zero lever arm, a negative grout f'c a bearing ratio of 0, a rebar spacing ≤ 0 is left out of c_b).
   Only what the design uses is checked: sizes that must be positive block, a zero cover is a warning. Signed inputs (offsets, eccentricities,
   loads) are not touched. Results are not changed. */
function bpInputGuard(bad,warns){
  const G=S.grout||{}, so=S.standoff||{}, F=S.forceModel||{}, T=S.tRebar||{}, D=S.ped||{}, K=(S.conc&&S.conc.cage)||{}, open=so.type==="clamp"||so.type==="noclamp";
  const pos=(n,v,u)=>{ if(!(isFinite(v) && +v>0)) bad.push(n+" = "+(v===undefined||v===null||v===""?"(blank)":v)+" "+u); };
  const cover=(n,v,why)=>{ if(+v<0) bad.push(n+" = "+v+" in"); else if(!(+v>0)) warns.push(n+" is 0 or blank: "+why); };
  if(open){   /* 0 is a warning: the Light Pole hand-off sends 0 when its clear stand-off is not entered */
    if(+so.z<0) pos("stand-off air gap e_b",so.z,"in");
    else if(!(+so.z>0)) warns.push("Stand-off air gap e_b is 0 or blank: the exposed rods are checked with a lever arm without any gap"+((so.zBasis||"mid")==="mid"?" (half the plate thickness only)":"")+", which gives a low Stand-off Bending ratio. Enter the clear distance from the concrete to the underside of the plate.");
  }
  else {
    if(so.type==="grout" || (G.present && +G.tg<0)) pos("grout thickness t_g",G.tg,"in");
    else if(G.present && !(+G.tg>0)) warns.push("Grout is turned on with a thickness of 0 or blank. The 0.80 factor on steel shear and the grout strength stay in the checks, but the load does not spread through the pad. Enter the thickness, or turn the grout off.");
    if(G.present) pos("grout f'c",G.fc_grout,"ksi");
    if(F.method!=="elastic" && F.foundDepthMode==="fixed" && !(+F.foundDepth>0.1)) pos("equivalent foundation depth D",0,"in");   /* the field's own limit is 0.1 */
  }
  if(bpCircPier()){
    if(K.present){ cover("pier cage clear cover",K.cover,"the bars have no concrete cover."); cover("pier cage, top of bars below the surface",K.topCover,"the bar ends have no concrete cover."); if(+K.tieTop<0) bad.push("pier cage, first tie below the surface = "+K.tieTop+" in"); }
    return; }
  if(D.present){ cover("Pedestal tie clear cover",D.cover,"the ties have no concrete cover."); cover("Pedestal bars, top below the surface",D.barTop,"the bar ends have no concrete cover."); }
  if(T.present){ pos("tension reinforcement bar spacing",T.spacing,"in");
    if(!(T.pieceType==="pedbars" && D.present && !D.barsUnconfirmed)){ cover("Tension reinforcement clear cover",T.cover,"the bars have no concrete cover."); cover("Tension reinforcement, top cover to bar end",T.topCover,"the bar ends have no concrete cover."); } }
}
```

## 2026-12-22 — PR: claude/bp-fea-colors-1222 (BPFC) — Plate FEA plots: red shows uplift; new colours for stress, displacement and bearing   [display only; no computed result changes]
- **Why (engineer, 2026-12-22):** "the stress contour and displacement colors should be changed, maybe something to indicate uplifting of the plate (red?)". One scale (viridis, dark = low) was used for every quantity, so a displacement of 0 had no colour of its own and uplift at the free edge could not be seen.
- **Where:** `BasePlateAnchorDesigner.html`, block BPFEA: `BPFEA_CM`, `bpFeaCol`, new `bpFeaMix`, `bpFeaRange`, `bpFeaRgb`, `bpFeaContactEdge`; `bpFeaPlot`; `bpFea3D` (`draw`); the note under the contour plots; Manual 4A.7.
- **Before:** `bpFeaCol(f)`, f = (v − lo)/(hi − lo), one table of nine viridis colours for all plots; lifted-off elements of the bearing plot white (`"#ffffff"`), grey in the 3D view.
- **After:** `bpFeaCol(q, x, lo, hi)` by quantity:
  - displacement `w`: red (light → dark) for x > 0, blue for x < 0, both by |x| / max(|lo|, |hi|), so one scale on both sides; light tint already at the smallest value; the legend marks 0, "up" and "down" (`bpFeaRange` always includes 0);
  - bearing `p`: blue for p > 0, light red (251, 222, 217) = lifted off, with its own legend box;
  - stress `vm` and plastic strain `ep`: amber → brown from 0 to the maximum.
- **Edge of contact:** `bpFeaContactEdge(F)`, the line where w changes sign, linear along each element edge (the bedding is compression-only, so w < 0 is the same as p > 0). Drawn dashed on every flat plot and as a dark red line on the visible face in the 3D view. On the stress and strain plots a red dot marks every element whose four nodes are up. An open stand-off has no bedding: no line, no dots, no "lifted off".
- **Not changed:** the solver, every force, stress, ratio and table, saved data. The values shown by the pointer on an element are as before.
- **Check case (by hand, sign of w against p):** 22 × 22 × 1.5 in A36, W12X65, four 1 in anchors at ±8.5 in, h_ef 12 in, P = −20 kip, M_x = 1200 kip-in: legend 0.0519 up, 0.0036 down; the tension side is red, the strip under the compression flange blue, with p = K_c·|w| = (3600/10)·0.0036 = 1.3 ksi, the top of the bearing scale.
- **How verified:** `tests/smoke/bpad-fea.mjs`, new block "colours": every element of the three plots has the colour of its sign, w < 0 ⇔ p > 0 at every node, line and dots present, none with an open stand-off, each ramp gets steadily darker (black-and-white prints). Screenshots of the flat plots and the 3D view looked at.

## 2026-12-22 — PR: claude/bp-zero-cap-1222 (BPZC) — a design strength of zero (or less) is an infinite ratio, not 0.00 or a negative "pass"   [§4: DCR of failed states only; every ratio with a positive strength unchanged]
- **Found by** the BPGI sweep (e_y = −1.5 in lowered Stand-off Bending from 8.73 to 0.00).
- **New helper** `bpRatio(d,c)`, after `fmtDCR()`: `c>0? d/c : ((d>0||isNaN(d)||isNaN(c))? Infinity : 0)`. For a positive strength it is the plain division, so no such ratio changes.
- **1. Stand-off bending** (`levelingNutCheck()`): before `const dcrC=(la.phiVMs>0)? (c.Vu_per||0)/la.phiVMs : 0;`, after `const dcrC=bpRatio(c.Vu_per||0,la.phiVMs);`. The bending strength left is M_s = M⁰_s(1 − N_ua/φN_sa), so for N_ua ≥ φN_sa nothing is left; the row showed 0.00 in green. `dcrMatrix()`: before `if(la && la.phiVMs>1e-12) put("so",…)` left the row out of the combination table; now `if(la) put("so",…,bpRatio(…))`. The worked steps 4 and 7 give the reason. With several combinations the failed one was hidden behind the largest finite ratio: in the test project C5.hilti the row read 1.00 PASS (combination "C5 rev") while in C5 the rod had no strength left. The overall verdict did not change: the T–V interaction already used an infinite ratio.
- **2. Plate tearout** (`plateTearout()`): before `const Rn=Math.min(Rn_to,Rn_br); … const dcr=Vu/(phi*Rn);`, after `const Rn=Math.max(0,Math.min(Rn_to,Rn_br)); … const dcr=bpRatio(Vu,phi*Rn);`. With l_c = edge distance − d_h/2 ≤ 0 the hole reaches the plate edge; R_n was negative and the ratio too (−1.00 at 0.90 in), which read as a pass. **This one changed the verdict:** a design whose other checks pass was shown as passing. The step now says so.
- **3. Side-face blowout** (`sideFaceBlowoutEdges()` base and edge ratios, `allChecks()`, `dcrMatrix()`, the tab): an anchor on or outside the pedestal face has c_a1 ≤ 0; the ratio was −4.61, 0.00 or NaN, now infinite. Breakout already failed there.
- **4. Same rule, no reachable wrong result found:** `standoffCompressionCheck()` (`(phiPn>0)?Cmax/phiPn:0`), `bearingCheck()` (a negative grout strength, blocked since BPGI), every division in `allChecks()`, `dcrMatrix()` and the result boxes, and the two capacity tables of the anchor details (`r[3]>1e-12? r[2]/r[3] : 0`), which showed stand-off bending as 0.00 OK.
- **5. Combination table** (`buildDcrMatrix()`): "Governed by →" and the outline left infinite ratios out and named another combination; the "Worst" column printed "—". Now ∞ governs its column, in red. **Compare designs** (dialog): an infinite ratio was printed "—" without colour and a not-a-number ratio was left out of "Worst DCR"; now ∞ in red.
- **6. Light Pole hand-off:** an infinite ratio is `null` in the JSON of `anchorGroupResult` (format unchanged), with `ok:false`. The Light Pole marked it as failing but printed "D/C ERR"; it now prints "D/C ∞" (`fixlog/Light Pole and Sign Post.md`, HANDOFF.md §4.12).
- **Checked and right already:** steel, pullout, breakout, pryout, anchor and shear reinforcement, pier cage, development length, pedestal ties, spacing and edge distance (each infinite or failing for a zero strength), the interaction, the summary chips (a not-a-number ratio fails), the group results, the plate FEA rows.
- **Provisions:** ACI 318-19 §17.5.2 and Table 17.5.2 (design strength at least the factored load in every failure mode), §17.8.1 to §17.8.3 (interaction); AISC 360-16 §J3.10 (l_c, clear distance to the edge of the material); ACI 318-19 §17.6.4.1 (c_a1). The lever-arm method with its (1 − N/φN) reduction is not an ACI 318 provision: the tool takes it from EN 1992-4 / ETAG 001 Annex C as used by Hilti PROFIS. Neither is in the local references; the method itself is not changed.
- **Check case 1** (default project, clamped stand-off, e_b = 2 in, e_y = −0.5 in, 1.2D+1.6L: P = −120, V_x = 8 kip, M_y = 240 kip-in): M_x = 120 × 0.5 = 60; rod 4 × 1 in at ±6 in, Σx² = Σy² = 144: N = 120/4 + 240 × 6/144 + 60 × 6/144 = 30 + 10 + 2.5 = 42.5 kip; φN_sa = 0.75 × 0.606 × 58 = 26.36 kip; 1 − 42.5/26.36 < 0, so M_s = 0 and φV_s^M = 0: V = 4 kip/0 → infinite (before 0.000). With e_y = 0: N of the governing row 30 − 10 = 20 kip, φV = 0.458 kip, 4/0.458 = 8.73 (before and after).
- **Check case 2, just below and just above** (one combination, P = 4N, V = 4 kip, 2 kip on each rod of the governing row; root diameter 0.8376 in, M⁰_s = 1.2 × π × 0.8376³/32 × 58 = 4.016 kip-in, ℓ_b = 2 + 0.75 = 2.75 in): N = 26.30: φV = 0.65 × 2 × 4.016 × (1 − 26.30/26.361)/2.75 = 0.00439 kip, 2/0.00439 = 455.3 (before and after); N = 26.36: 27,773 (before and after); N = 26.37: before 0.000, after infinite.
- **Check case 3** (tearout, 1 in rod, d_h = 1.8125 in, t = 1.5 in, A36): edge 0.95 in: l_c = 0.044 in, φR_n = 0.75 × 1.2 × 0.044 × 1.5 × 58 = 3.43 kip, 8.08/3.43 = 2.358 (before and after); edge 0.90 in: l_c = −0.006 in, before −1.000 (pass), after infinite.
- **Plate FEA combinations:** the same function works them; each "(FEA)" combination uses its own rod force and is infinite exactly when that force reaches φN_sa.
- **How verified:** new `tests/smoke/bpad-zero-capacity.mjs` (the cases above by hand; 180 cases with N below φN_sa: the ratio is exactly V/φV_s^M; the worked steps typeset; FEA on; the Light Pole chip). origin/main against this branch: `tests/bpad-circsq.mjs` and `bpad-profis.mjs` identical. `tests/bpad-circle.mjs` (40 projects): every computed result and capacity identical; in six projects a check has no strength left and its row changes as intended (C5.dn 2.000 → ∞, C5.hilti 1.000 → ∞, three round-pier moment projects 0.000 → ∞, all stand-off bending; cage-supp tearout −0.017 → ∞). The script now accepts exactly that: a row whose strength, worked from the strengths on both sides, is used up, and only a change to infinite.

## 2026-12-22 — PR: claude/bp-hilti-springs-1222 (HSPR) — Plate FEA: Hilti-type anchor and concrete stiffness, the default   [CALC with the FEA option on; option off unchanged]
- **Why (engineer, 2026-12-22):** a PROFIS CBFEM run of one of the engineer's base plates gave a largest anchor force 16 % above this tool's FEA. "Yes, add the Hilti stiffness, I want results to match hilti where possible."
- **Where:** `BasePlateAnchorDesigner.html`: new `bpFeaSpr(open)` (used by `bpFeaJob` in place of `bpKaKc(S)`), `bpFeaIn` (`spr`, `la`), `bpFeaInputs` (two inputs), new `bpFeaRigidH`, `naAnchorForces(g, cb, S_, K_)` (optional other springs), `buildFeaTab` (worked springs, comparison column), `bpFeaAssume` (was the constant `BPFEA_ASSUME`), Manual 4A.7.
- **Anchor spring, before:** K_a = E_s·A_se/h_ef. **After:** K_a = E_s·A_se/L_a, L_a = L + z: L = the "Elongation Length L" of PROFIS, 4.725 in unless another length is entered; z = stand-off gap, grouted or open (0 for a flush plate).
- **Concrete bedding, before:** K_c = E_conc/D = 3600/(5/6·h_ef). **After:** K_c = E_c/(39.37·(1.65+ν)·√(A/1550))·(1/(h/(0.5·d)+0.3)+1) in ksi/in, E_c = 57√f'c (f'c in psi, ksi out), ν = 0.2, A = B·N, d = shorter plate side, h = pedestal height.
- **Basis:** no code provision fixes these stiffnesses; ACI 318-19 §17.2.1 / R17.2.1 asks for an elastic analysis. K_c: the published formula of the CBFEM method that PROFIS uses (IDEA StatiCa support center, "Structural model of a concrete block"; A_ref = 1 m²). E_c: ACI 318-19 Eq. (19.2.2.1.b). K_a: PROFIS shows "Stiffness K = Es*Ase/L" with Es = 29,007.548 ksi, A_se and the editable "Elongation Length L" = 4.725 in (engineer's screen, 1 1/4 in anchor, 2026-12-22). The same 120.015 mm is in every PROFIS file on hand (1/2 and 3/4 in anchors, h_ef 10 and 12 in), and the engineer's run with h_ef 14 → 20 in gave the same anchor forces: L does not follow the diameter or the embedment. That PROFIS adds the grout gap to L is **inferred** from the match below, not stated by Hilti.
- **Match with that run:** PROFIS "Rigid Anchor Plate" against a rigid plate on these springs: largest anchor −35 % before, −2 % after (within 0.25 kip on all eight). "Non-Rigid Anchor Plate" against the FEA: largest anchor −16 % before, −3 % after; sum of tensions −3 % before, 0 % after; peak concrete pressure +74 % before, +5 % after.
- **Not changed:** the rigid-plate solve, its springs and every check made with it (it follows three standard PROFIS reports, which are not CBFEM runs). With the option on the larger ratio of both sets still governs, so no ratio is below its rigid-plate value.
- **Export to PROFIS (.pe):** an entered L is written to `ElongationLength`; otherwise the template's 120.015 mm stays, as before.
- **Comparison column (new):** "rigid plate on the FEA springs" in "Each anchor", to compare with the "Rigid Anchor Plate" column of PROFIS. No check uses it.
- **Saved data:** two optional fields in `S.forceModel.fea`: `spr` ("app" = as the rigid-plate method; absent = Hilti type), `la` = L (in, 0 or absent = 4.725). Projects saved with the option on (it exists since this morning) use the Hilti type when opened: their FEA forces change.
- **Check case (by hand):** plate 22 × 22 × 1.5 in A36, W12X65, four 1 in F1554-36 anchors at ±8.5 in, h_ef 12 in, f'c 4 ksi, pedestal height 36 in, P = −20 kip, M_x = 1200 kip-in.
  - K_a: 29000·0.606/12 = 1464.5 → flush plate, L_a = 4.725 in, 29000·0.606/4.725 = **3719.4 kip/in**.
  - K_c: 3600/10 = 360 → E_c = 57√4000 = 3605 ksi; √(484/1550) = 0.5588; 39.37·1.85·0.5588 = 40.70; 1/(36/11 + 0.3) + 1 = 1.2799; 3605/40.70·1.2799 = **113.4 ksi/in**.
  - Tension per anchor: rigid plate 27.68 kip (unchanged); FEA 31.62 → **33.57 kip**; comparison column 31.57 kip.
  - Statics of the comparison column: 2·31.57 = 63.14 = C − 20, so C = 83.14 kip; 63.14·8.5 + 83.14·y_C = 1200 → y_C = 7.98 in, inside the plate (11 in).
- **How verified:** `tests/smoke/bpad-fea.mjs`, new block "Hilti-type springs" (default; both springs by hand, K_c in SI units separately; a 12 in plate gives the comparison column within 0.01 %; no check lower than with the option off; "As the rigid-plate method" gives the old forces; entered length = h_ef gives the old K_a; gap added for open and grouted stand-offs; saved fields). The earlier checks of that file keep the old springs.

## 2026-12-22 — PR: claude/bp-fea-hilti-colors-1222 (HCOL) — Plate FEA plots in the colours of the Hilti PROFIS plots, drawn as smooth bands   [display only; no computed result changes]
- **Why (engineer, 2026-12-22):** "Can the contour colors be updated to match hilti". Replaces the red / blue uplift colours of BPFC (same day).
- **Where:** `BasePlateAnchorDesigner.html`, block BPFEA: `BPFEA_CM` (now the 20 PROFIS bands), `BPFEA_OVER`, new `bpFeaTop`, `bpFeaBands`, `bpFeaBandCol`; removed `bpFeaMix`, `bpFeaRange`, `bpFeaCol`; `bpFeaPlot`; `bpFea3D` (`draw`); the notes under the plots; Manual 4A.7.
- **Colours:** read from the engineer's PROFIS CBFEM screens (three legends, the same 20 bands): gray (0) → violet → blue → cyan → green → yellow → orange → red → dark red. Equal bands from 0 to the largest value; plastic strain on a fixed 0 to 5 % with a black band above, as in PROFIS.
- **Before:** each element one flat colour (mean of its four nodes); displacement red up / blue down; stress amber to brown; bearing blue, lifted off light red; red dots on the stress plot.
- **After:** `bpFeaBands` cuts every element into four triangles about its centre and divides them at the band limits (linear in each triangle), so the bands are smooth; the same polygons colour the 3D view. Deformation is drawn by its size, up or down, as in PROFIS (vertical part only); the largest values up and down are printed under the plot. Bearing is drawn from K_c·(−w), so it ends at the edge of contact; lifted off is gray.
- **Kept:** the dashed edge of contact (now black) on every plot, the anchor forces, the value under the pointer.
- **3D view:** the band colours are converted for three.js r160's sRGB output, so they are the same as in the flat plots.
- **Note:** the PROFIS scale is not in order of lightness, so in a black-and-white print the plots cannot be read by shade; the tables can.
- **How verified:** `tests/smoke/bpad-fea.mjs`, block "colours": the bands cover the plate exactly once for every quantity, rectangular and circular plate (area ratio 1.000000); every node lies in the band of its own value; scale and colours of the drawn paths; no edge of contact for an open stand-off. One plate compared by eye with the PROFIS screens of the same load.

## 2026-12-22 — PR: claude/bp-fea-signed-def-1222 (SGND) — Plate FEA, vertical deformation: the direction is back, in the PROFIS colours   [display only; no computed result changes]
- **Why (engineer, 2026-12-22):** "This shows that one flange is pulling up on the plate and the other is pushing down. But the deformation only show positive." HCOL (same day) drew the size of the movement, as PROFIS does, so up and down had the same colours.
- **Where:** `BasePlateAnchorDesigner.html`, block BPFEA: new `BPFEA_CMW`, `bpFeaCm`, `bpFeaScale`, `bpFeaSg`; `bpFeaBands` (levels of `w`), `bpFeaBandCol(k, q)`; legends of `bpFeaPlot` and `bpFea3D`; the note under the plots; Manual 4A.7.
- **Before:** 20 bands of |w| from 0 to the largest movement; the largest values up and down in the caption.
- **After:** 21 equal bands from −M to +M, M = the largest movement either way: gray for the middle band (|w| ≤ M/21), green-blue to dark blue below it (down), yellow to dark red above it (up). The scale shows the part used, with its ends signed ("+0.0375 up", "−0.0079 down" for the 22 × 22 in example) and the zero marked.
- **Not changed:** bearing pressure, stress and plastic strain plots (PROFIS bands from 0); all forces, stresses and ratios; saved data.
- **How verified:** `tests/smoke/bpad-fea.mjs`, block "colours": every node in the band of its signed value, blue bands only below zero and yellow to red only above, the signed ends of the scale, full cover of the plate (rectangular and circular).

## 2026-12-23 — OPOP3: pop-out window shows its own tab only   [DISPLAY ONLY; no computed value, key or saved-data format changed]
- **Request:** engineer 2026-12-23, first for the abutment calculator ("I just want to see that tab"), then "Yes, fix both gaps and the other pop-out windows".
- **Where:** `BasePlateAnchorDesigner.html`, the start-up lines with the anchor `SharedPopout.init(`.
- **Before:**
     ```
     SharedPopout.init({tool:'Base Plate & Anchor Bolt Designer',keys:[LS_AUTO,LS_LAST],hide:'#inputPanel,#hdrBtns,#bpGroupBar',banner:{before:document.getElementById('main')},scroll:'#outputPanel'});}
     ```
- **After:**
     ```
     SharedPopout.init({tool:'Base Plate & Anchor Bolt Designer',keys:[LS_AUTO,LS_LAST],hide:'#hdr,#bpadDashCol,#inputPanel,#bpGroupBar',banner:{before:document.getElementById('main')},scroll:'#outputPanel'});}
     ```
- **Behaviour:** the window of an output tab shows that tab alone, over the full width, under the "Results window (read only)" line. Hidden besides the inputs: the page header (#hdr), the checks column (#bpadDashCol). The tab bar is hidden by `shared/popout.js`; a link that shows another tab opens it in the same window with "← Back to <its tab>" in that line (fixlog/shared-popout.md, OPOP3). The main window is unchanged.
- **Governing provision:** none (display only).
- **Check case:** `node tests/smoke/bpad-popout.mjs`: nothing visible beside the tab, no tab bar, the tab at least 90 % of the window's width; another tab opens with the Back button in view, Back returns to the tab at the scroll it had; 0 storage writes, follows the main window; 0 console errors. On the code before, it fails ("hidden in the window").
- **How verified:** the smoke above; every output tab opened in its window and its content compared with the same tab of the main window; `node tests/check-syntax.mjs`.
- **Other copies:** none (the shared file: fixlog/shared-popout.md).

## 2026-12-24 — PR: claude/quirky-galileo-umm1n3 (BPTXT) — manual and PROFIS export dialog: shear settings and torsion described as the tool works   [TEXT ONLY; no computed value, key or saved-data format changed]
- **Request:** engineer 2026-12-24, "do the three text fixes and merge" (two pending-log items, and one found the same day).
- **1. Shear distribution (manual §0.3.4, §2.1, §2.2.4, §4C.3.4, §6.2):** the text still described the "equal / front row" option that was replaced by the cases of ACI 318-19 Fig. R17.7.2.1b, and said that edge breakout always uses the front row. It now describes what `shearCases()` and `computeAll()` do: Cases 1, 2 and 3, the three settings of Input section 6, and the "Hilti PROFIS: equal share V/n" option.
- **2. Torsion (manual §0.5, §1.3, §1.5, §2.1; comment "SIGN CONVENTION"):** T has been an input since BC-3 and is exported as MomentZ; the text said there was none. The other load signs are given as confirmed (BP-X7, 2026-10-16).
- **3. PROFIS export dialog:** two lines said "MomentZ = 0 (confirmed)" also when a torsion was exported, next to the note that its sign is not confirmed. With a torsion in any combination they now say "MomentZ = T", not confirmed, and the row reads "mapped — check". The file's report notes and every exported load are unchanged. Without a torsion the dialog reads as before.
- **Exact changes** (`BasePlateAnchorDesigner.html`; "-" before, "+" after):

- **comment "SIGN CONVENTION" (heading):**
  ```diff
  
  -   SIGN CONVENTION (assumed, NOT yet confirmed by a PROFIS test file):
  +   SIGN CONVENTION (confirmed against PROFIS reports, 2026-10-16, BP-X7; MomentZ is NOT yet confirmed by a PROFIS test file):
  
  ```
- **comment "SIGN CONVENTION" (MomentZ):**
  ```diff
  
  -       MomentZ = 0   (this tool has no torsion input)
  +       MomentZ = T   (BC-3: torsion, + counter-clockwise about +z; 0 when a combination has none)
  
  ```
- **`profisBuildPe()`, row "Load signs":**
  ```diff
  
  -  row("Load signs","P (+ tension), Vx, Vy, Mx, My","ForceZ = P, ForceX = Vx, ForceY = Vy, MomentX = Mx, MomentY = My, MomentZ = 0 (confirmed against PROFIS reports)","ok");
  +  const hasT=S.combos.some(c=>Math.abs(+c.T||0)>1e-12);   /* BPTXT (2026-12-24): MomentZ = T is named when a combination has a torsion */
  +  row("Load signs","P (+ tension), Vx, Vy, Mx, My"+(hasT?", T":""),"ForceZ = P, ForceX = Vx, ForceY = Vy, MomentX = Mx, MomentY = My"+(hasT?" (confirmed against PROFIS reports), MomentZ = T (sign not confirmed)":", MomentZ = 0 (confirmed against PROFIS reports)"),hasT?"check":"ok");
  
  ```
- **`profisBuildPe()`, torsion note:**
  ```diff
  
  -  if(S.combos.some(c=>Math.abs(+c.T||0)>1e-12)) verify.push("Torsion T is written as MomentZ (+ counter-clockwise about +z). The PROFIS sign of MomentZ is not confirmed by a test file: check the anchor shear forces in PROFIS.");
  +  if(hasT) verify.push("Torsion T is written as MomentZ (+ counter-clockwise about +z). The PROFIS sign of MomentZ is not confirmed by a test file: check the anchor shear forces in PROFIS.");
  
  ```
- **`openProfisExport()`, sign mapping line:**
  ```diff
  
  -      "Sign mapping (confirmed against PROFIS reports, 2026-10-16): ForceZ = P (+ tension), ForceX = Vx, ForceY = Vy, MomentX = Mx, MomentY = My, MomentZ = 0.";
  +      "Sign mapping (confirmed against PROFIS reports, 2026-10-16): ForceZ = P (+ tension), ForceX = Vx, ForceY = Vy, MomentX = Mx, MomentY = My, MomentZ = "+(res.combos.some(c=>c.MomentZ)?"T (+ counter-clockwise about +z; this sign is not confirmed).":"0.");
  
  ```
- **Manual §0.3.4:**
  ```diff
  
  -{p:"How shear divides among anchors is a modelling choice, not a settled matter of code. The program offers two options and the choice can change results substantially — see §4.9. Neither is universally correct; the appropriate one depends on hole tolerance, whether the anchors are welded or clamped, and on your own judgement about load sharing."},
  +{p:"Two things are decided separately. <b>Concrete edge breakout:</b> which anchor row is critical, and how much of the shear acts on it, follows Cases 1, 2 and 3 of ACI 318-19 Fig. R17.7.2.1b. The geometry selects the cases, not a preference (§4C.3.4). <b>Steel shear and stand-off bending:</b> by default each anchor takes its share of the governing breakout case; an option shares the shear equally among all anchors, as Hilti PROFIS does. That option can change these two checks by a factor of up to the number of rows (§2.2.4)."},
  
  ```
- **Manual §0.5 (sign table, new row):**
  ```diff
  
  + ["Torsion","T","About the z axis, counter-clockwise seen from above; adds a shear perpendicular to its radius on every anchor"],
  
  ```
- **Manual §1.3:**
  ```diff
  
  -{p:"Loads are entered as a table of combinations, each with a name and the five components P, V<sub>x</sub>, V<sub>y</sub>, M<sub>x</sub>, M<sub>y</sub>. <b>Every combination is evaluated for every check.</b> The Summary tab reports the worst case across all of them, and identifies which combination governs each check."},
  +{p:"Loads are entered as a table of combinations, each with a name and the six components P, V<sub>x</sub>, V<sub>y</sub>, M<sub>x</sub>, M<sub>y</sub> and T (torsion; 0 if left out). <b>Every combination is evaluated for every check.</b> The Summary tab reports the worst case across all of them, and identifies which combination governs each check."},
  
  ```
- **Manual §1.5, "Load signs":**
  ```diff
  
  -{p:"<b>Load signs (assumed, not yet confirmed by a PROFIS test file):</b> ForceZ = P (+ = tension), ForceX = V<sub>x</sub>, ForceY = V<sub>y</sub>, MomentX = M<sub>x</sub>, MomentY = M<sub>y</sub>, MomentZ = 0 (this tool has no torsion). Compare the anchor forces in PROFIS with the Anchor Bolts tab before relying on the PROFIS results."},
  +{p:"<b>Load signs:</b> ForceZ = P (+ = tension), ForceX = V<sub>x</sub>, ForceY = V<sub>y</sub>, MomentX = M<sub>x</sub>, MomentY = M<sub>y</sub> (confirmed against PROFIS reports, 2026-10-16) and MomentZ = T (+ = counter-clockwise about +z; this sign is <b>not</b> yet confirmed by a PROFIS file). Compare the anchor forces in PROFIS with the Anchor Bolts tab before relying on the PROFIS results; with a torsion, compare the anchor shears as well."},
  
  ```
- **Manual §2.1 (quick reference):**
  ```diff
  
  - ["Shear distribution","—","—","How many anchors carry shear"],
  - ["Load combinations","P, V, M","kip, kip-in","Everything"]
  + ["Shear distribution","—","—","Breakout case (ACI Fig. R17.7.2.1b) and the shear on each anchor"],
  + ["Load combinations","P, V, M, T","kip, kip-in","Everything"]
  
  ```
- **Manual §2.2.4:**
  ```diff
  
  -{tbl:{head:["Option","Assumption","When appropriate"],rows:[
  - ["<b>Equal to all anchors</b>","Total shear divided equally among all anchors.","Anchors are welded, or holes are snug and load sharing can be relied on. Less conservative per anchor."],
  - ["<b>Front row only</b>","Only the row nearest the edge the shear pushes toward carries shear.","Oversized holes, where slip means the front anchors bear first. More conservative per anchor."]
  +{p:"Input section <i>6. Shear Distribution</i> has three settings:"},
  +{tbl:{head:["Input","What it does","When to change it"],rows:[
  + ["<b>Case selection</b>","<b>Automatic</b> (default) works every case of ACI 318-19 Fig. R17.7.2.1b that applies to the geometry (§4C.3.4); the largest DCR governs. <b>Force Case 1, 2 or 3</b> uses that case only. A forced case that does not apply to the geometry is ignored.","Only with a justification. The Shear Distribution tab says when a forced case is less conservative than the automatic one, or was ignored."],
  + ["<b>Anchors welded to a common plate</b>","Off by default. On: only Case 2 is used, the full shear on a rear row (R17.7.2.1).","Headed studs welded to an embed plate. Anchor rods with nuts through a base plate are not welded to a common plate."],
  + ["<b>Anchor shear share</b>","Sets the shear on each anchor for steel shear and stand-off bending. <b>Governing breakout case</b> (default): the shear of the governing case divided among the anchors of its row, e.g. V/2 each for a rear row of two anchors in Case 2. <b>Hilti PROFIS:</b> V/n on every anchor.","To compare with a PROFIS report, or where a rigid plate can be relied on to share the shear equally."]
  
  ```
- **Manual §2.2.4 (closing paragraph):**
  ```diff
  
  -{p:"This choice can change per-anchor shear demand by a factor equal to the number of rows. It is a judgement call about your detail, not a code requirement. Note that the concrete <b>edge breakout</b> check always uses the front row regardless of this setting, because that is what ACI Fig. R17.7.2.1(b) Case 3 requires."},
  +{p:"In Cases 2 and 3 the default puts the full shear on one row, so the shear per anchor is higher than V/n by a factor equal to the number of rows (equal rows). The equal share changes steel shear and stand-off bending only; concrete breakout and pryout are the same either way. With a torsion T each anchor also gets V/n plus its torsion part, added as vectors, and the larger of that and the share above is used."},
  
  ```
- **Manual §4C.3.4:**
  ```diff
  
  -{p:"Only the anchors in the <b>row nearest the edge</b> the shear pushes toward participate — ACI Fig. R17.7.2.1(b), Case 3. Anchors farther from the edge are shielded: the front row fails first and the concrete behind it is already gone. The program identifies the front row automatically based on the dominant shear direction and reports which anchors it used."},
  +{p:"The critical anchor row, and the shear that acts on it, follow ACI 318-19 Fig. R17.7.2.1b. The loaded edge is the one the larger shear component pushes toward. The <b>front row</b> is the row nearest that edge, at c<sub>a1,1</sub>; s is the spacing from the front row to the next row."},
  +{tbl:{head:["Case","Applies when","Shear on the row","Critical row and its edge distance"],rows:[
  + ["<b>Case 1</b>","s &ge; c<sub>a1,1</sub>","The front row's share, V &times; n<sub>front</sub>/n","Front row, c<sub>a1,1</sub>"],
  + ["<b>Case 2</b>","s &ge; c<sub>a1,1</sub>, or anchors welded to a common plate","The full V","A rear row, with that row's own (larger) c<sub>a1</sub>"],
  + ["<b>Case 3</b>","s &lt; c<sub>a1,1</sub>","The full V","Front row, c<sub>a1,1</sub>"]
  +]}},
  +{p:"Where s &ge; c<sub>a1,1</sub>, <b>both Case 1 and Case 2</b> are worked and the larger DCR governs. Neither governs in advance: Case 2 carries all of the shear, but V<sub>b</sub> grows with c<sub>a1</sub><sup>1.5</sup>. A single row takes the full shear. The figure shows two rows only; with three or more rows and s &ge; c<sub>a1,1</sub> every row behind the front one is checked as the critical row, which is this program's reading of §17.7.2.1.1. The Shear Distribution tab works each case that applies and names the governing one; §2.2.4 describes the settings."},
  
  ```
- **Manual §6.2:**
  ```diff
  
  -{p:"The resultant shear and its per-anchor share, with the equal-distribution model:"},
  +{p:"The resultant shear and its per-anchor share, with <i>Anchor shear share</i> set to <i>Hilti PROFIS: equal share V/n</i> (§2.2.4), as in the PROFIS report:"},
  
  ```
- **Governing provision:** ACI 318-19 §17.7.2.1, R17.7.2.1 and Fig. R17.7.2.1b (described, not changed).
- **Check case (default project, V_x = 8 kip, 2 × 2 anchors, s = 12 in, c_a1,1 = 9 in):** s ≥ c_a1,1, so Cases 1 and 2 are worked and Case 2 governs: 8/2 = 4 kip on each rear anchor, 0 on the front ones; with the Hilti option 8/4 = 2 kip on every anchor, breakout still Case 2. Same before and after; the text now says so. Export with T = 60 kip-in: MomentZ = 60 × 112984.829 = 6,779,090 N·mm, before and after.
- **How verified:** `node tests/bpad-profis.mjs`: computed results, capacities and report text identical to origin/main on the default project, the three PROFIS cases and the torqued case; new section 5 (the dialog with and without a torsion). That test did not start before: the page it extracts from a git ref had no `shared/` folder next to it; it now extracts the folder, as `bpad-circle.mjs` does. All nine `tests/smoke/bpad-*.mjs` and `lightpole-anchor-handoff.mjs` pass; the changed manual sections looked at in the app.
- **Found, not changed (pending log):** the sign of M_y in manual §0.5, the numbers of the worked example (manual Part 6), the export dialog's load table without T, the "Not exported at all" list of manual §1.5.

## 2026-12-24 — PR: claude/quirky-galileo-umm1n3 (BPSM) — peak bearing pressure of the rigid-plate solve taken at the plate corner   [CALC] [more conservative]
- **Where:** function `naAnchorForces` (≈ line 3440), anchor text `let C=0,Cx=0,Cy=0,`; `bpBiaxBearing` (≈ 4312); the step "Compression side — biaxial bearing" of `plateBending` (≈ 4409); manual, "Both moments at once (biaxial)".
- **Problem:** σ_max was the largest pressure at the centres of the 100 × 100 cells used to integrate the bearing. The pressure plane has its peak at a plate corner, half a cell further out each way, so σ_max was low: 0.4 to 2.1 % in the ten cases below, up to 3.2 % in the comparison projects. It is used by the biaxial bearing ratio σ_max/φf_p (both moments, rectangular plate, plate bearing on concrete or grout) and quoted on the anchor plan, the force map and in the report.
- **Not changed:** the anchor forces, C and its location, the bearing area, the strip moments and the plate thickness (they integrate the plane itself), φf_p, the DG1 ratios.
- **Governing provision:** ACI 318-19 §22.8.3.2 and AISC 360-16 J8 (φf_p, unchanged); the pressure is statics of the rigid plate on an elastic bedding, σ = K_c·max(0, −(a + b·x + c·y)).
- **Before:**
  ```js
  let C=0,Cx=0,Cy=0,smax=0,Abear=0;
  …
      if(w<0){ const sg=Kc*(-w), P=sg*dA; C+=P; Cx+=P*xi; Cy+=P*gy[j]; Abear+=dA;
               if(sg>smax) smax=sg; }
  …
          C, xc:(C>0?Cx/C:0), yc:(C>0?Cy/C:0), smax, Abear,
  ```
- **After:**
  ```js
  /* BPSM: the peak pressure is at the plate corner, not at the centre of the last grid cell (up to about 3 % low before) */
  const pk=[[B/2,Nl/2],[B/2,-Nl/2],[-B/2,Nl/2],[-B/2,-Nl/2]].reduce((m,q)=>a+b*q[0]+c*q[1]<a+b*m[0]+c*m[1]? q : m), smax=Kc*Math.max(0,-(a+b*pk[0]+c*pk[1]));
  let C=0,Cx=0,Cy=0,Abear=0;
  …
      if(w<0){ const sg=Kc*(-w), P=sg*dA; C+=P; Cx+=P*xi; Cy+=P*gy[j]; Abear+=dA; }
  …
          C, xc:(C>0?Cx/C:0), yc:(C>0?Cy/C:0), smax, pk, Abear,
  ```
  `bpBiaxBearing` passes `pk:na.pk` on; the step prints σ_max with the plane's numbers at that corner (before: the value only) and names a, b, c and σ_max.
- **Check case 1 (full contact, by hand):** 18 × 18 in plate, P = −60 kip, M_x = M_y = 80 kip-in, no anchor in tension. A = 324 in², S = 18·18²/6 = 972 in³. σ_max = 60/324 + 80/972 + 80/972 = 0.18519 + 0.08230 + 0.08230 = **0.3498 ksi**. Before 0.3482, after 0.3498.
- **Check case 2 (the peak governs bearing):** same plate, P = −60 kip, M_x = 400, M_y = 900 kip-in; φf_p = 0.65·0.85·4·√(A₂/A₁) = 2.21·(30/24) = 2.7625 ksi. Before σ_max = 3.3573 ksi, D/C = 3.3573/2.7625 = 1.215; after σ_max = 3.4104 ksi, D/C = 3.4104/2.7625 = **1.235**.
- **Check case 3 (DG1 governs):** P = −60, M_x = 180, M_y = 480: a = 0.000631273, b = −0.000372564, c = 0.000130104, K_c = 360 kci; at (9, −9): 360·0.00389275 = 1.4014 ksi (before 1.3851); biaxial ratio 0.507 (before 0.501). The bearing D/C stays 0.603 (DG1).
- **Governing bearing D/C, before → after (P, M_x, M_y):** (−60, 300, 300) 0.412 → 0.417; (−100, 300, 300) 0.360 → 0.363; (−100, 400, 400) 0.501 → 0.505; (−150, 300, 300) 0.392 → 0.394; (−20, 200, 200) 0.370 → 0.375; (+10, 200, 200) 0.490 → 0.501; (−200, 500, 500) 0.613 → 0.617.
- **Default project:** the governing bearing D/C goes from 0.368 to 0.372 (pinned in `tests/smoke/bpad-zero-capacity.mjs`, updated).
- **How verified:** new `tests/smoke/bpad-bearing-peak.mjs` (cases 1 to 3); every `tests/smoke/bpad-*.mjs`; `tests/bpad-circle.mjs` and `tests/bpad-profis.mjs` against main, all fields of 40 projects: only σ_max, the new field `pk`, the bearing D/C (+1.0 to +1.8 %, never lower) and the texts that quote them differ (these two scripts and `tests/bpad-circsq.mjs` compare with main and report the difference until the merge).
- **Other copies of this code:** none.

## 2026-12-24 — PR: claude/quirky-galileo-umm1n3 (GFX-E) — figures of the plate bending and shear breakout checks, anchor key, manual text   [DISPLAY AND TEXT ONLY; no computed value, key or saved-data format changed]
- **Why (engineer, 2026-12-24):** "see what improvements we can make to the graphics to make them easier to follow and more detailed, both the 2D and 3D". This is the first of two updates: the figures that were missing in 2D. The Base Plate tab had no figure at all, and the Shear Distribution tab showed only the figure of the code, not the project's own cases.
- **New block** (search `GFX-E (2026-12-24): FIGURES OF THE PLATE BENDING`, before `drawForceMap`): `polyg`, `txtHalo`, `bpFigRow`, `bpPlateGov`, `drawPlateBending`, `bpShearRowTxt`, `bpShearCaseGeom`, `drawShearCase`. They read the results of `plateBending()` and `shearCases()`; nothing feeds a check.
  - **Base Plate tab, "2. Base Plate Bending":** plan with the DG1 critical sections (0.95d, 0.80b_f; 0.95 for HSS, 0.80D for round), the bearing pressure used by the check (rigid-plate field or DG1 block), the governing strip or anchor arm and the anchor forces; a section with the load on the cantilever, M and t; a table of every candidate thickness with the governing one marked. Circular plate: the bending line and b_eff of the governing rod.
  - **Shear Distribution tab, "3. Every Applicable Case, Worked":** one figure per case (at most four plus the governing one): the critical row, its share of V, c_a1, the breakout body cut by the concrete faces, the projected area on the edge face, and V_b, ψ_ed,V, ψ_c,V, ψ_h,V, φV_cbg and D/C. The faces come from the edge distances of the check (overrides, equivalent squares and the §17.7.2.1.2 limit included); a circular pier is drawn with its tangent plane.
  - Both sets print in the calculation report with captions.
- **`txt()`**: before `t.textContent=str; svgHost(s).appendChild(t);`; after: a label holding `_{…}` is split into `<tspan>`s, the part in braces at 72 % size and 0.32 em lower; every other label is unchanged.
- **`axisTriad()`**: after `/* origin note */` added `if(noteAbove===false) return;` (no other caller passes `false`).
- **`buildPlateTab`**: before `const pb=plateBending(c,CC); renderSteps(body,pb.steps);`; after `const pb=plateBending(c,CC); drawPlateBending(body,c,pb);` then `renderSteps(body,pb.steps);`.
- **`buildVCaseTab`**, after `body.appendChild(tb);` of "vcCases": `{const put=bpFigRow(body), show=r.cases.filter((q,i)=>i<4||q===r.gov||q===r.used); show.forEach(q=>drawShearCase(put,r,q,cb.name)); …note…}`.
- **Anchor key (`drawAnchorPlan`, `openAnchorDetail`)**: it said "carries shear (leading row)" also when the ringed anchors are the rear row (Case 2), and listed "compression" when no anchor is in compression.
  - Before: `const legend=[["#b71c1c","tension"],["#1e7d32","compression"],["#1f4e79","carries shear (leading row)"]];`
  - After: "tension" always, "compression" only when an anchor is in compression, and `bpShearRowTxt(c)` when an anchor carries shear: "carries shear (rear row, Case 2)", "(front row, Case 1 / Case 3)", "(single row)", "(equal share V/n)" with the Hilti option, "(V/n and torsion)" with a torsion. With a torsion every anchor that carries shear is ringed: `if((p.inFront||c&&c.tors) && p.V>1e-9)` (before `if(p.inFront && p.V>1e-9)`).
- **`plateBending`, biaxial step**: "(at the plate corner x = …, y = …)" is its own line; the single line was wider than the card.
- **PROFIS export dialog**: the load table has the columns T and MomentZ (N·mm) (before: a torsion was exported but not in the table).
- **Manual:** §0.5, positive M_y "produces tension on the −x anchors" (was "+x"; the tool and PROFIS lift the −x side); §1.5, what is and is not exported; §3.5, §4C.6.1, §4C.6.3, §5.4: the interaction as the tool works since BPL2 (§17.8.2 cut-offs first, then the larger form); §3.6: the new figures; Part 6 (worked example): shear breakout with Cases 1 and 2, interaction by §17.8.2, results table.
- **Governing provisions (described, not changed):** AISC DG1 2nd Ed. §3.1, §3.3; ACI 318-19 §17.7.2.1, §17.7.2.1.2, Fig. R17.7.2.1b, §17.8.2.
- **Check case 1 (figure, by hand):** default project, P = −60 kip, M_x = 300 kip-in: Y = 8 in, q = 60/(18·8) = 0.4167 ksi, m = (18 − 0.95·9.73)/2 = 4.378 in, M = 0.4167·4.378²/2 = 3.994 kip-in/in, t = √(4·3.994/(0.9·36)) = **0.702 in**, as the step below the figure. V_y = −6 kip: Case 1, c_a1 = 9 in, 30 × 13.5 in; Case 2, c_a1 = 21 in, 30 × 31.5 = 945 in², governs.
- **Check case 2 (manual Part 6, shear breakout Case 2):** c_a1 = 21 in, both side edges 6 in and h_a = 30 in are less than 1.5·21 = 31.5 in, so c_a1 = max(6/1.5, 30/1.5, 14/3) = 20 in; V_b = 9√4000·20^1.5 = 50.91 kip; A_Vc/A_Vco = 26·30/(4.5·20²) = 780/1800; ψ_ed,V = 0.7 + 0.3·6/30 = 0.76; φV_cbg = 0.70·0.4333·0.76·50.91 = **11.74 kip**, D/C = 2.828/11.74 = 0.24, as the tool.
- **How verified:** new `tests/smoke/bpad-figures.mjs`: over 160 generated projects (W, HSS, round, eccentric columns, uplift, circular plates and piers, bolt circles, 3 rows) the drawn pressure integrates to the drawn moment and gives t_req back, and the 257 drawn shear cases have the width, depth and c_a1 of the check. All fields of the 40 comparison projects of `tests/bpad-circle.mjs` against main: only the report text differs. Every `tests/smoke/bpad-*.mjs`, `lightpole-anchor-handoff`, `anchor-parity`, `bpad-circsq`, `phone-layout --tool bpad`, `dxf-print-sheets`, `decimal-entry`, `project-library` pass; `bpad-circle` and `bpad-profis` report the report-text difference against main until the merge. Captures looked at on screen, at 390 px and in the report.
- **Other copies of this code:** none.

## 2026-12-24 — PR: claude/quirky-galileo-umm1n3 (GFX-H) — 3-D view: anchor forces, bearing pressure, breakout bodies without reinforcement, torsion, readable labels, view buttons   [DISPLAY ONLY; no computed value changed]
- **Why (engineer, 2026-12-24):** "see what improvements we can make to the graphics to make them easier to follow and more detailed, both the 2D and 3D". Second of the graphics updates (after GFX-E).
- **Problem:** labels were blurred, small and lay over each other; raw "h_ef", "c_a"; the load arrows were as long as the pedestal; the torsion was not drawn; "Breakout bodies" was empty without anchor reinforcement; nothing showed the anchor forces or the bearing pressure; the widths were dimensioned on the back face; no plan or elevation view.
- **New function `bpBearField(c)`** (before `let three3D=null;`): the pressure the checks use, as polygons with σ at the corners: the plate FEA (`c.fea.fields`), the rigid-plate solve σ = K_c·max(0, −(a + b·x + c·y)) (`bpBiaxBearing(c)` with both moments, else `c.na`) cut at the neutral axis, or C over the plate without a moment. None for an open stand-off, a circular plate, or the elastic model with one moment.
- **`build3D`:**
  - renderer `setPixelRatio(Math.min(2,devicePixelRatio))`; hemisphere light 2.1 and directional 1.7 (were ambient 0.75, directional 0.5); lighter plate and column; the concrete no longer writes depth, so it does not hide what is inside it; the old renderer is disposed of on a rebuild; no drawing while another tab is open.
  - groups `breakoutV` (shear body) and `forces` added. Tension body: `const bT=icT||(tPts.length? {hulls:breakoutHulls(tPts,A.hef),hef:A.hef,coneZ:C.H-A.hef} : null)` for the governing combination (before: `if(icT)` only), stopped at the round face of a circular pier. Shear body without reinforcement: the outline of `bpShearCaseGeom(shearCases(cGov).used)`, 1.5 deep per 1 forward from the critical row (the figure of the Shear Distribution tab); with reinforcement as before.
  - forces: per anchor a sleeve and an arrow (red tension, green compression) and the label "n: T = …, V = …" from `perAnchor`; the bearing solid with "σ_max = …".
  - torsion: an arc about the column axis, +T counter-clockwise from above.
  - `makeLabel`: constant size on screen, white box with a coloured edge, "_x" as a subscript; `declutter()` moves labels that would overlap up or down.
  - load arrows: longest 0.42 (was 0.85), shortest 0.22 (was 0.28) of the largest concrete dimension.
  - dimensions: widths on the front (−y) and right (+x) faces (were on the back face, `zF=C.By/2+…`), B_y and N added, c_a with the plate offset (`xmaxA` + `pxo`; before, the line ignored it), "D" for circular shapes; a dimension seen end-on is left out.
  - `fit(v)` turns to 3D (30°, 45° as before), plan, front or side; the last three are drawn without visible perspective (field of view 4°). "Fit view" keeps the direction (it returned to 3D before).
- **`buildVisualTab`:** buttons *Show* (Model, Anchor forces, Tension breakout, Shear breakout: set the layer boxes and the opacities) and *View* (3D, Plan, Front, Side, Fit view); boxes "Tension breakout", "Shear breakout", "Anchor forces and bearing"; the picture directly below its controls, the notes after it; a "Worked in" line to the anchor demands, plate bending, tension breakout and shear case cards (`BPAD_CARDS.anDemand`, `.vcCases` added).
- **c_a in the picture, before → after:** only with a plate offset in x. Offset +1.5 in, B_x = 30 in, last anchor at +6 in: before 15 − 6 = 9.00 in, after 15 − 6 − 1.5 = **7.50 in**, as the edge distance of the checks.
- **Saved data:** `S.ui.layers3d` gets the keys `breakoutV` and `forces`. New projects open with `breakout`, `breakoutV` and `forces` off (`breakout` was on). `mergeState`: a project saved before keeps every switch; `breakoutV` takes the value of `breakout`, the one switch both bodies had. No key renamed or removed.
- **Governing provisions (drawn, not changed):** ACI 318-19 Fig. R17.6.2.1, Fig. R17.7.2.1b.
- **Check case (by hand):** P = −60 kip on an 18 × 18 in plate, no moment: σ = 60/324 = 0.1852 ksi over the whole plate, label "uniform bearing, C = 60.00 kip". P = −60, V_x = 8, V_y = 3 kip, M_x = 180, M_y = 480, T = 60 kip-in: labels "3: T = 5.34, V = 0.90 kip" and "σ_max = 1.40 ksi", as the Anchor Bolts and Base Plate tabs.
- **How verified:** new `tests/smoke/bpad-3d.mjs`: over 40 projects the labels are the T and V of the anchor table, the drawn pressure integrates to C at (x_c, y_c), the shear body has the depth and width of the case used, the tension body starts at the heads, every body stays inside the concrete; buttons, switches, saved values and an older project. Captures of 20 projects looked at (square and circular piers, circular plate, 14 in deep pedestal, reinforcement, axial load only, phone width).
- **Other copies of this code:** none.

## 2026-12-24 — PR: claude/quirky-galileo-umm1n3 (GFX-I) — 2D drawings: subscripts, larger elevations, loads on the plan, M_y arrow the right way round   [DISPLAY ONLY; no computed value changed]
- **Why (engineer, 2026-12-24):** "see what improvements we can make to the graphics to make them easier to follow and more detailed, both the 2D and 3D". Last of the graphics updates (after GFX-E, GFX-H).
- **Drawing errors corrected (the checks were right):**
  1. **M_y arrow drawn backwards** on the elevation "looking along +y". +M_y puts the −x anchors in tension (manual §0.5, PROFIS export), the arrow lifted the +x side. `drawElevation`, anchor `if(rM){ const r=rM;`. **Before:** `const sgn=Mval>=0?1:-1;` **After:** `const sgn=(Mval>=0?1:-1)*(view==="x"?1:-1);`. M_x was right.
  2. **View direction** of the other elevation: y to the right and z up is seen looking along −x. **Before:** `"ELEVATION looking along +"+view` **After:** `"ELEVATION looking along "+(view==="x"?"−x":"+y")`.
  3. **Ledge dimension without the plate offset.** **Before:** `const off=(spanPed-spanPlate)/2;`, one ledge, at the right. **After:** `const offL=spanPed/2-spanPlate/2+hoff, offR=spanPed/2-spanPlate/2-hoff`, both ledges in one chain with the plate (`hoff` = the plate offset along the drawn axis).
  4. **e_b with grout under the gap:** the dimension was drawn over the grout (`pedTopY-openGap*sc` to `pedTopY`). **After:** from the grout top up, `pedTopY-(tgD+openGap)*sc`, length `openGap*sc`.
- **Subscripts:** new `BP_SUB` (before `txt`): a list of the symbols a label may hold (h_ef, c_a, c_a1, c_a,max, s_x, e_y, V_x, M_y, B_x, σ_max, T_i, A_Nc, ℓ_d …). `txt()` starts with `str=String(str).replace(BP_SUB,"$1$2_{$3}")`, which GFX-E draws as a real subscript. Any other underscore (a combination name "DL_1") stays as typed. "9h²ef" is now "9·h_ef²".
- **`drawPlan`:** `pad` 160 → 112 (larger drawing); dimension lanes outside the plate too where it overhangs the pedestal; new: V_x, V_y and T of the governing combination (`bpFigCombo()`) at the column with their signs (+x right, +y up, +T counter-clockwise from above), click to edit; the column name clear of them; the plate offset note below the plan (it was on the column); one hint line (two before, the lower one cut off).
- **`drawElevation`:** canvas 900 × 600, drawing about 1.45 times larger or more. A pedestal deeper than 1.3 times the larger of 1.6·h_ef and h_ef + 8 in is drawn broken at that depth (`bpBreakLine`), with the note "Pedestal drawn broken: its height is H = …"; all dimensions are the real ones. P above the moment arc, V just above the rods, t_p / e_b / t_g on one line with their names beside it, h_ef + below head in one chain, H outside. A circular pier or plate is dimensioned "D = …"; editing D there sets B_x = B_y = D (or B = N = D), as the plan does.
- **`drawAnchorPlan`, `drawForceMap`, `drawBreakout`, `drawHairpinPlan`, `drawRebarPlan`, `bpPlanCutLines`:** labels moved off each other and off arrows (N.A., σ_max, C, e′_N, V, anchor numbers, reference row, section markers, origin note), white edges; no "0.00 kip" on an anchor without a force (the legend says so).
- **Report (`bpRptPolishDoc`):** a figure can give its caption (`data-cap`; the plan does: its title is below it) and a dimension is no longer taken as a caption; subscripts stay subscripts in captions, on screen and in the saved PDF (`$A_{Nc}$` in the report model).
- **Notes in the tool:** Input & Schematics (which loads are drawn, the sense of the moment arrows, broken pedestals), manual §1.2.
- **Saved data:** none changed.
- **Governing provisions:** none changed (sign convention of the tool, manual §0.5).
- **Check case (by hand):** B_x = 36 in, B = 18 in, plate offset +1.5 in: ledges 18 − 9 + 1.5 = **10.50 in** at −x and 18 − 9 − 1.5 = **7.50 in** at +x (before: 9.00). P = −10 kip, M_y = +480 kip-in: tension in the anchors at x = −6 in; the arrow now lifts the left (−x) side.
- **How verified:** `tests/smoke/bpad-figures.mjs`, new item 5: the four signs of M_x and M_y against the side of the anchors in tension; the directions of V_x, V_y, T; the ledges; a 180 in pedestal; 40 generated projects, 5 to 7 drawings each, without a raw subscript or NaN. Against main, 40 projects of `tests/bpad-circle.mjs`: every computed field identical; only figures, their labels and captions and the one note differ in the report. Every tab scanned for overlapping labels: 7 pairs before, 0 after. Screens of 10 varied projects and the saved PDF looked at. The PDF needs RPFIG (`fixlog/shared-report-pdf.md`).
- **Other copies of this code:** none.

## 2026-12-25 — PR: claude/drawing-sheet-arrows-1225 (SHNAV) — Drawings tab: previous / next sheet arrows on the preview   [display only; no result changes]
- **Why (engineer, 2026-12-25):** the Steel Bridge app's sheet arrows in every app with drawings.
- **Where:** `SharedDxf.viewer(T.querySelector('.bpdwBox'), …)` in the Drawings tab.
- **After:** the options gain `nav:{list:B.S,cur,go:id=>pick(id)}`.
- **Behaviour:** ▲ previous and ▼ next sheet after +, − and Fit; a click shows the sheet as the Sheet list does. Details: `fixlog/shared-dxf.md` (SHNAV). No key, saved format, DXF or print output changes.
- **How verified:** `tests/smoke/drawings-nav.mjs --tool bpad`.

## 2026-12-29 — PR: claude/fraction-input — number fields take fractions (FRAC)   [data entry]
- **Before:** Chrome and Edge drop "/" and a space typed in a number field, without a message: 3/4 was read as 34, 1/8 as 18, 1 3/4 as 134.
- **After:** 3/4, 1 3/4, 1-3/4 and -1/2 are read as 0.75, 1.75, 1.75 and -0.5; the field shows the decimal once it is left. Decimals are entered as before.
- **To re-apply:** `<script src="shared/fraction-input.js"></script>` in the head, before the tool's own scripts (right after `shared/popout.js` where the page loads it).
- No formula, factor, unit or saved format changed (governing provision: none, data entry). **Check:** type `1 3/4` in a dimension field and press Tab: it shows 1.75. Tests: `tests/smoke/fraction-entry.mjs`, `tests/engine/shared-fraction-input.test.mjs`. The script itself: `fixlog/shared-fraction-input.md`.
